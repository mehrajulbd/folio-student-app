import { Pagination } from "@/components/pagination";
import { slicePage } from "@/lib/pagination.mjs";
import { guard } from "@/lib/auth.mjs";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  GraduationCap,
  Inbox,
  Plus,
  ReceiptText,
  Users,
} from "lucide-react";
import { db } from "@/lib/db.mjs";
import { config, person } from "@/lib/views.mjs";
import { money, today, studentCode } from "@/lib/rules.mjs";
import { Head, Section, Ledger } from "@/components/ui";
import { SectionTabs } from "@/components/section-tabs";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Registry overview" };

export default async function Overview({ searchParams }) {
  await guard();
  const c = await config();
  const day = today(c.zone);
  const [
    charges,
    totals,
    reviews,
    count,
    enrolled,
    programmes,
    batches,
    assessments,
    pending,
    collected,
  ] = await Promise.all([
    db.charge.findMany({
      include: {
        student: { select: { id: true, entryYear: true, account: person } },
      },
      orderBy: [{ due: "asc" }, { id: "asc" }],
    }),
    db.entry.groupBy({ by: ["chargeId"], _sum: { amount: true } }),
    db.review.count({ where: { resolved: false } }),
    db.student.count(),
    db.student.count({ where: { status: "Enrolled" } }),
    db.programme.count(),
    db.batch.count(),
    db.assessment.count({ where: { deadline: { gt: new Date() } } }),
    db.submission.count({ where: { grade: null } }),
    db.entry.aggregate({
      where: { kind: "Payment", date: day },
      _sum: { amount: true },
    }),
  ]);
  const posted = new Map(totals.map((e) => [e.chargeId, e._sum.amount]));
  const balance = (charge) => charge.amount - (posted.get(charge.id) ?? 0);
  const owed = charges.filter((x) => balance(x) > 0),
    overdue = owed.filter((x) => x.due < day),
    credits = charges.filter((x) => balance(x) < 0);
  const sum = (arr) => arr.reduce((s, ch) => s + balance(ch), 0),
    m = (n) => money(n, c.currency);
  const p = await searchParams;
  const overduePage = slicePage(overdue, p.overdue);
  const creditPage = slicePage(credits, p.credits);
  const todayPage = slicePage(
    owed.filter((x) => x.due === day),
    p.today,
  );
  const list = (arr) =>
    arr.map((ch) => [
      <Link href={"/desk/students/" + ch.studentId + "#fees"}>
        {ch.student.account.name}
        <small>{studentCode(ch.student)}</small>
      </Link>,
      ch.label,
      ch.due,
      <strong>{m(Math.abs(balance(ch)))}</strong>,
      <Link
        className="row-action"
        href={
          balance(ch) < 0
            ? `/desk/students/${ch.studentId}?credit=${ch.id}#fees`
            : `/desk/fees?student=${ch.studentId}&charge=${ch.id}`
        }
      >
        {balance(ch) < 0 ? "Manage credit" : "Collect payment"}
        <ArrowUpRight size={14} aria-hidden="true" />
      </Link>,
    ]);
  return (
    <>
      <Head
        title="Registry overview"
        sub={
          new Intl.DateTimeFormat("en-GB", {
            dateStyle: "full",
            timeZone: c.zone,
          }).format(new Date()) +
          " · " +
          c.zone
        }
        action={
          <div className="overview-actions">
            <Button asChild variant="secondary">
              <Link href="/desk/students/new">
                <Plus size={16} aria-hidden="true" />
                Enrol student
              </Link>
            </Button>
            <Button asChild>
              <Link href="/desk/fees">
                <ReceiptText size={16} />
                Collect fees
              </Link>
            </Button>
          </div>
        }
      />
      <SectionTabs
        label="Registry overview"
        tabs={["Summary", "Overdue", "Credits", "Due today"]}
      >
        <section aria-label="Summary">
          <h2 className="summary-heading">Registry activity</h2>
          <div className="registry-kpis" aria-label="Registry activity">
            {[
              [
                "Registered students",
                count,
                enrolled + " enrolled",
                "/desk/students?status=Enrolled",
                Users,
              ],
              [
                "Programmes",
                programmes,
                batches + " batches",
                null,
                GraduationCap,
              ],
              [
                "Open assessments",
                assessments,
                pending + " submissions awaiting grades",
                "/desk/assessments",
                BookOpen,
              ],
              [
                "Open review cases",
                reviews,
                "Reconciliation",
                "/desk/review",
                Inbox,
              ],
            ].map(([label, value, detail, href, Icon]) => (
              <div key={label}>
                <span className="metric-label">
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </span>
                <strong>{value}</strong>
                {href ? (
                  <Link href={href}>
                    {detail}
                    <ArrowUpRight size={14} />
                  </Link>
                ) : (
                  <small>{detail}</small>
                )}
              </div>
            ))}
          </div>
          <div className="financial-summary">
            <h2 className="fee-summary-title">Fee summary</h2>
            <div className="balance-strip financial-kpis">
              {[
                ["Collected today", collected._sum.amount ?? 0],
                ["Outstanding", sum(owed)],
                ["Overdue", sum(overdue)],
                ["Available credit", -sum(credits)],
              ].map(([l, v]) => (
                <div key={l}>
                  <span>{l}</span>
                  <strong>{m(v)}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>
        <Section
          title="Overdue balances"
          detail="Charges past their due date with a balance still to pay."
        >
          <Ledger
            headers={["Student", "Charge", "Due date", "Outstanding", "Action"]}
            rows={list(overduePage.rows)}
            empty="All overdue balances are settled."
          />
          <Pagination info={overduePage.info} label="Overdue" param="overdue" />
        </Section>
        <Section
          title="Credits to reconcile"
          detail="Open a student record to apply credit or request a refund."
        >
          <Ledger
            headers={["Student", "Charge", "Due date", "Credit", "Action"]}
            rows={list(creditPage.rows)}
            empty="No unapplied credit."
          />
          <Pagination info={creditPage.info} label="Credits" param="credits" />
        </Section>
        <Section title="Due today">
          <Ledger
            headers={["Student", "Charge", "Due date", "Outstanding", "Action"]}
            rows={list(todayPage.rows)}
            empty="No outstanding charges due today."
          />
          <Pagination info={todayPage.info} label="Due today" param="today" />
        </Section>
      </SectionTabs>
    </>
  );
}
