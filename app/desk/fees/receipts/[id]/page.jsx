import Link from "next/link";
import { notFound } from "next/navigation";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config, person } from "@/lib/views.mjs";
import { money, receiptNumber, studentCode } from "@/lib/rules.mjs";
import { Brand } from "@/components/ui";
import { PrintReceipt } from "@/components/fee-payment";

export async function generateMetadata({ params }) {
  const id = Number((await params).id);
  return {
    title:
      Number.isInteger(id) && id > 0
        ? "Payment receipt " + receiptNumber(id)
        : "Payment receipt",
  };
}

export default async function Receipt({ params }) {
  await guard();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const [entry, c] = await Promise.all([
    db.entry.findFirst({
      where: { id, kind: "Payment" },
      include: {
        charge: { include: { student: { include: { account: person } } } },
      },
    }),
    config(),
  ]);
  if (!entry) notFound();
  const student = entry.charge.student;
  const amount = money(entry.amount, c.currency);
  const paymentDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(entry.date + "T00:00:00Z"));
  return (
    <div className="receipt-page">
      <div className="receipt-tools">
        <PrintReceipt />
        <Link href="/desk/fees">Collect another payment</Link>
        <Link href="/desk/fees#recent-receipts">Recent receipts</Link>
      </div>
      <article className="payment-receipt">
        <header className="receipt-letterhead">
          <Brand />
          <div className="receipt-number">
            <span>Receipt number</span>
            <strong>{receiptNumber(id)}</strong>
          </div>
        </header>
        <div className="receipt-title">
          <h1>Payment receipt</h1>
          <p>
            Payment date <time dateTime={entry.date}>{paymentDate}</time>
          </p>
        </div>
        <dl className="receipt-payer">
          <div>
            <dt>Received from</dt>
            <dd>{entry.receiptName ?? student.account.name}</dd>
          </div>
          <div>
            <dt>Student ID</dt>
            <dd>{studentCode(student)}</dd>
          </div>
        </dl>
        <table className="receipt-items" aria-label="Payment details">
          <thead>
            <tr>
              <th scope="col">Charge description</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-label="Charge description">{entry.charge.label}</td>
              <td data-label="Amount">{amount}</td>
            </tr>
          </tbody>
        </table>
        <div className="receipt-total">
          <span>Amount received</span>
          <strong>{amount}</strong>
        </div>
        <footer className="receipt-record">
          <dl>
            <div>
              <dt>Received by</dt>
              <dd>{entry.author}</dd>
            </div>
            <div>
              <dt>Payment reference</dt>
              <dd>{entry.reference}</dd>
            </div>
          </dl>
        </footer>
      </article>
    </div>
  );
}
