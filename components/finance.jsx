import { Form } from "./forms";
import { Field, Select, Hidden, Fold, Ledger, Tag } from "./ui";
import { CreditFields } from "./credit-fields";
import { amountInput, money, today } from "@/lib/rules.mjs";
import { Pagination } from "./pagination";
export function ChargeView({ ch, charges, c, admin, manageCredit }) {
  const due = ch.balance,
    targets = charges
      .filter((x) => x.id !== ch.id && x.balance > 0)
      .sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id);
  const state =
    due < 0
      ? "Available credit"
      : due === 0
        ? "Settled"
        : ch.due < today(c.zone)
          ? "Overdue"
          : ch.due === today(c.zone)
            ? "Due today"
            : "Outstanding";
  const reviewForm = (
    <Fold
      title={manageCredit ? "Request refund" : "Request financial review"}
      open={manageCredit && !targets.length}
    >
      <Form action="requestReview" reset submit="Send for admin approval">
        <Hidden name="chargeId" value={ch.id} />
        <Select
          name="kind"
          label="Request type"
          options={[
            ...(due < 0 ? ["Refund"] : []),
            ...(manageCredit ? [] : ["Increase charge", "Reduce charge"]),
          ].map((x) => [x, x])}
        />
        <Field
          label={"Amount (" + c.currency + ")"}
          name="amount"
          defaultValue={manageCredit ? amountInput(-due, c.currency) : ""}
          inputMode="decimal"
        />
        <Field label="Reason" name="reason" maxLength={500} />
      </Form>
    </Fold>
  );
  const applyForm = due < 0 && targets.length > 0 && (
    <Fold title="Apply credit" open={manageCredit}>
      <Form action="applyCredit" reset submit="Apply credit">
        <Hidden name="chargeId" value={ch.id} />
        <CreditFields
          targets={targets.map(({ id, label, balance }) => ({
            id,
            label,
            balance,
          }))}
          available={-due}
          currency={c.currency}
          prefill={manageCredit}
        />
      </Form>
    </Fold>
  );
  return (
    <article className="charge">
      <div className="charge-title">
        <div>
          <h3>{ch.label}</h3>
          <p>
            Assigned {money(ch.amount, c.currency)} · Due {ch.due}
          </p>
        </div>
        <div>
          <strong>{money(Math.abs(due), c.currency)}</strong>
          <Tag active={due !== 0}>{state}</Tag>
        </div>
      </div>
      {manageCredit && (
        <>
          {applyForm}
          {reviewForm}
        </>
      )}
      <Ledger
        headers={["Date", "Transaction", "Reference", "Amount"]}
        rows={ch.entries.map((e) => [
          e.date,
          e.kind,
          e.kind === "Payment" ? (
            <a
              href={"/desk/fees/receipts/" + e.id}
              title="View payment receipt"
            >
              {e.reference}
            </a>
          ) : (
            e.reference
          ),
          money(e.amount, c.currency),
        ])}
        empty="No transactions recorded."
      />
      <Pagination
        info={ch.info}
        label={ch.label + " transactions"}
        param={ch.param}
      />
      <Fold title="Record payment">
        <Form
          action="payment"
          reset
          submit="Record payment"
          className="grid-form"
        >
          <Hidden name="chargeId" value={ch.id} />
          <Field
            label={"Amount (" + c.currency + ")"}
            name="amount"
            inputMode="decimal"
          />
          <Field
            label="Payment date"
            type="date"
            name="date"
            defaultValue={today(c.zone)}
            max={today(c.zone)}
          />
          <Field label="Reference number" name="reference" maxLength={80} />
        </Form>
      </Fold>
      {!manageCredit && applyForm}
      {admin && (
        <Fold title="Change due date">
          <Form action="dueDate" submit="Update due date">
            <Hidden name="chargeId" value={ch.id} />
            <Field
              label="Revised due date"
              type="date"
              name="due"
              defaultValue={ch.due}
            />
            <Field
              label="Reason for changing due date"
              name="reason"
              maxLength={500}
            />
          </Form>
        </Fold>
      )}
      {!manageCredit && reviewForm}
    </article>
  );
}
