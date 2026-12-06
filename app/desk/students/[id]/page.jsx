import { Pagination } from "@/components/pagination";
import {
  queryPage,
  slicePage,
  pageInfo,
  PAGE_SIZE,
} from "@/lib/pagination.mjs";
import { notFound } from "next/navigation";
import Link from "next/link";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config, batches, person } from "@/lib/views.mjs";
import { marksheetQuery, markRow } from "@/lib/academic.mjs";
import { studentCode, band, moment } from "@/lib/rules.mjs";
import { ChargeView } from "@/components/finance";
import { StudentForm, StudentPasswordField } from "@/components/student-form";
import { Form } from "@/components/forms";
import { SectionTabs } from "@/components/section-tabs";
import {
  Back,
  Head,
  Section,
  Ledger,
  Tag,
  Fold,
  Hidden,
  Field,
} from "@/components/ui";
export const metadata = { title: "Student record" };

export default async function Page({ params, searchParams }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [s, c, u, allBatches] = await Promise.all([
    db.student.findUnique({
      where: { id },
      include: {
        account: person,
        batch: { include: { programme: true } },
        charges: {
          orderBy: { id: "asc" },
        },
        _count: { select: { cases: { where: { resolved: false } } } },
      },
    }),
    config(),
    guard(),
    batches(),
  ]);
  if (!s) notFound();
  const p = await searchParams;
  const [marks, totals] = await Promise.all([
    queryPage(db.assessment, marksheetQuery(s), p.marks),
    db.entry.groupBy({
      by: ["chargeId"],
      where: { charge: { studentId: id } },
      _sum: { amount: true },
      _count: true,
    }),
  ]);
  const byCharge = new Map(totals.map((t) => [t.chargeId, t]));
  const charges = s.charges.map((ch) => ({
    ...ch,
    balance: ch.amount - (byCharge.get(ch.id)?._sum.amount ?? 0),
  }));
  const credit = charges.find((ch) => String(ch.id) === p.credit);
  if (p.credit !== undefined && !credit) notFound();
  const chargePage = slicePage(credit ? [credit] : charges, p.charges);
  const histories = await Promise.all(
    chargePage.rows.map(async (ch) => {
      const param = "entries" + ch.id;
      const info = pageInfo(byCharge.get(ch.id)?._count ?? 0, p[param]);
      const entries = info.total
        ? await db.entry.findMany({
            where: { chargeId: ch.id },
            orderBy: { id: "desc" },
            skip: info.offset,
            take: PAGE_SIZE,
          })
        : [];
      return { ...ch, entries, info, param };
    }),
  );
  const released = new Map((s.release ?? []).map((v) => [v.id, v.grade]));
  return (
    <>
      <Back href="/desk/students">Student register</Back>
      <Head
        title={s.account.name}
        sub={studentCode(s) + " · " + s.batch.programme.name}
        action={<Tag active={s.status === "Enrolled"}>{s.status}</Tag>}
      />
      {s._count.cases > 0 && (
        <p className="feedback">
          <Link href={"/desk/review?student=" + id}>
            {s._count.cases} open reconciliation case(s)
          </Link>
        </p>
      )}
      <SectionTabs
        label="Student record"
        tabs={["Enrolment", "Fees", "Marksheet"]}
      >
        <div>
          <div className="facts">
            {[
              ["Email", s.account.email],
              ["Date of birth", s.birthDate],
              ["Batch", s.batch.name + " / " + s.batch.year],
            ].map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <Fold title="Edit enrolment">
            <StudentForm student={s} batches={allBatches} />
          </Fold>
          <Fold title="Reset student password">
            <p>
              Resetting the password signs {s.account.name} out of all devices.
            </p>
            <Form
              action="resetStudentPassword"
              submit="Reset password"
              reset
              refresh={false}
            >
              <Hidden name="studentId" value={s.id} />
              <StudentPasswordField label="New password" />
            </Form>
          </Fold>
        </div>
        <Section title="Fees and payments">
          <Link className="inline-link" href={"/desk/fees?student=" + id}>
            Collect fees
          </Link>
          {credit && (
            <p className="feedback">
              {credit.balance < 0
                ? "Managing credit for "
                : "Credit is no longer available on "}
              {credit.label}.{" "}
              <Link href={`/desk/students/${id}#fees`}>Show all charges</Link>
            </p>
          )}
          {histories.map((ch) => (
            <ChargeView
              manageCredit={Boolean(credit && ch.balance < 0)}
              admin={u.role === "ADMIN"}
              key={ch.id}
              ch={ch}
              charges={charges}
              c={c}
            />
          ))}
          <Pagination info={chargePage.info} param="charges" label="Charges" />
          {u.role === "ADMIN" && (
            <Fold title="Assign additional charge">
              <Form
                action="charge"
                reset
                submit="Assign charge"
                className="grid-form"
              >
                <Hidden name="studentId" value={id} />
                <Field label="Charge description" name="label" />
                <Field
                  label={"Amount (" + c.currency + ")"}
                  name="amount"
                  inputMode="decimal"
                />
                <Field label="Due date" name="due" type="date" />
              </Form>
            </Fold>
          )}
        </Section>
        <Section
          title="Marksheet"
          detail={
            s.publishedAt
              ? "Published " + moment(s.publishedAt, c.zone)
              : "Withheld · visible only to staff"
          }
        >
          <Ledger
            headers={["Assessment", "Staff grade", "Student sees"]}
            rows={marks.rows
              .map(markRow)
              .map((m) => [
                <Link href={"/desk/assessments/" + m.id}>{m.title}</Link>,
                m.grade === null ? "Pending" : m.grade + " · " + band(m.grade),
                !s.publishedAt
                  ? "Withheld"
                  : !released.has(m.id)
                    ? "Not released"
                    : (released.get(m.id) ?? "Pending") +
                      (released.get(m.id) !== m.grade
                        ? " · update pending"
                        : ""),
              ])}
          />
          <Pagination info={marks.info} label="Marksheet" param="marks" />
          <div className="actions">
            <Form
              action="publish"
              submit={
                s.publishedAt ? "Republish marksheet" : "Publish marksheet"
              }
            >
              <Hidden name="studentId" value={id} />
            </Form>
            {s.publishedAt && (
              <Form
                action="publish"
                submit="Withhold marksheet"
                variant="secondary"
              >
                <Hidden name="studentId" value={id} />
                <Hidden name="mode" value="withhold" />
              </Form>
            )}
          </div>
        </Section>
      </SectionTabs>
    </>
  );
}
