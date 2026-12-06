import { Pagination } from "@/components/pagination";
import { queryPage } from "@/lib/pagination.mjs";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config, person } from "@/lib/views.mjs";
import {
  money,
  balance,
  studentCode,
  receiptNumber,
  today,
} from "@/lib/rules.mjs";
import { Head, Section, Ledger, Empty } from "@/components/ui";
import { FeePayment } from "@/components/fee-payment";
import { StudentLookup } from "@/components/student-lookup";
import { SectionTabs } from "@/components/section-tabs";

export const metadata = { title: "Fees" };

export default async function Fees({ searchParams }) {
  await guard();
  const { student, receipts, charge } = await searchParams;
  const id = Number(student);
  if (
    student !== undefined &&
    (!Number.isInteger(id) || id < 1 || id > 2147483647)
  )
    notFound();
  const [c, selected, recent] = await Promise.all([
    config(),
    id
      ? db.student.findUnique({
          where: { id },
          include: {
            account: person,
            batch: { include: { programme: true } },
            charges: {
              orderBy: [{ due: "asc" }, { id: "asc" }],
              include: { entries: { select: { amount: true } } },
            },
          },
        })
      : null,
    queryPage(
      db.entry,
      {
        where: { kind: "Payment" },
        orderBy: { id: "desc" },
        include: {
          charge: { include: { student: { include: { account: person } } } },
        },
      },
      receipts,
    ),
  ]);
  if (id && !selected) notFound();
  const charges = selected?.charges
    .map((ch) => {
      const due = balance(ch);
      const balanceLabel =
        due === 0
          ? "Settled"
          : money(Math.abs(due), c.currency) + (due > 0 ? " due" : " credit");
      return { id: ch.id, label: ch.label, due, balanceLabel };
    })
    .sort((a, b) => Number(b.due > 0) - Number(a.due > 0));
  const initialCharge = charges?.find((ch) => String(ch.id) === charge);
  if (charge !== undefined && !initialCharge) notFound();
  return (
    <>
      <Head title="Fees" sub="Collect student payments and reprint receipts." />
      <SectionTabs
        key={id || "search"}
        label="Fees workspace"
        tabs={["Collect fees", "Recent receipts"]}
      >
        <section className="collection-area">
          {selected ? (
            <>
              <header className="payer">
                <div>
                  <h2>{selected.account.name}</h2>
                  <p>
                    {studentCode(selected)} · {selected.batch.programme.name} /{" "}
                    {selected.batch.name}
                  </p>
                </div>
                <Link href="/desk/fees">Change student</Link>
              </header>
              {charges.length ? (
                <FeePayment
                  key={id + "-" + (charge ?? "")}
                  initialCharge={initialCharge}
                  charges={charges}
                  currency={c.currency}
                  day={today(c.zone)}
                  generatedReference={"PAY-" + randomUUID()}
                />
              ) : (
                <Empty>This student has no assigned charges.</Empty>
              )}
            </>
          ) : (
            <StudentLookup />
          )}
        </section>
        <Section
          title="Recent receipts"
          detail="Payments across the registry, newest first."
        >
          <Ledger
            headers={["Receipt", "Student", "Payment date", "Amount"]}
            rows={recent.rows.map((e) => [
              <Link href={"/desk/fees/receipts/" + e.id}>
                {receiptNumber(e.id)}
              </Link>,
              e.receiptName ?? e.charge.student.account.name,
              e.date,
              money(e.amount, c.currency),
            ])}
            empty="No payments recorded yet."
          />
          <Pagination info={recent.info} param="receipts" label="Receipts" />
        </Section>
      </SectionTabs>
    </>
  );
}
