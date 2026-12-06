import { clean, minor, ensure, balance, today, dateOnly } from "./rules.mjs";
import { id, admin } from "./academic.mjs";
const getCharge = (tx, v) =>
  tx.charge.findUniqueOrThrow({
    where: { id: id(v) },
    include: { entries: true },
  });
export async function payment(tx, a, f, c) {
  const charge = await getCharge(tx, f.chargeId);
  const amount = minor(f.amount, c.currency),
    date = dateOnly(f.date),
    reference = clean(
      f.reference?.trim?.() || f.generatedReference,
      "payment reference",
      80,
    ).toUpperCase();
  ensure(date <= today(c.zone), "Payment date cannot be in the future.");
  const old = charge.entries.find((e) => e.reference === reference);
  if (old) {
    ensure(
      old.amount === amount && old.date === date && old.kind === "Payment",
      "This reference already exists with different details.",
    );
    return { message: "This payment was already recorded.", receiptId: old.id };
  }
  const payer = await tx.student.findUniqueOrThrow({
    where: { id: charge.studentId },
    select: { account: { select: { name: true } } },
  });
  const entry = await tx.entry.create({
    data: {
      chargeId: charge.id,
      amount,
      date,
      reference,
      kind: "Payment",
      author: a.name,
      receiptName: payer.account.name,
    },
  });
  return { message: "Payment recorded.", receiptId: entry.id };
}
export async function charge(tx, a, f, c) {
  admin(a);
  await tx.charge.create({
    data: {
      studentId: id(f.studentId),
      label: clean(f.label, "charge description"),
      amount: minor(f.amount, c.currency),
      due: dateOnly(f.due),
    },
  });
}
export async function applyCredit(tx, a, f, c) {
  const source = await getCharge(tx, f.chargeId),
    dest = await getCharge(tx, f.target);
  const amount = minor(f.amount, c.currency);
  ensure(
    source.studentId === dest.studentId && source.id !== dest.id,
    "Select another charge for the same student.",
  );
  ensure(
    amount <= -balance(source) && amount <= balance(dest),
    "Amount exceeds available credit or the receiving balance.",
  );
  const reference = "MOVE-" + crypto.randomUUID(),
    date = today(c.zone);
  await tx.entry.createMany({
    data: [
      [source, -amount],
      [dest, amount],
    ].map(([r, n]) => ({
      chargeId: r.id,
      amount: n,
      kind: "Credit transfer",
      date,
      reference,
      author: a.name,
    })),
  });
}
export async function requestReview(tx, a, f, c) {
  const ch = await getCharge(tx, f.chargeId);
  const refund = f.kind === "Refund";
  ensure(
    refund || ["Increase charge", "Reduce charge"].includes(f.kind),
    "Choose a review type.",
  );
  const amount = minor(f.amount, c.currency);
  if (refund)
    ensure(amount <= -balance(ch), "Refund exceeds available credit.");
  const detail = clean(f.reason, "reason", 500);
  await tx.review.create({
    data: {
      studentId: ch.studentId,
      chargeId: ch.id,
      kind: f.kind,
      amount,
      detail,
      author: a.name,
    },
  });
}
export async function resolveReview(tx, a, f, c) {
  const r = await tx.review.findUniqueOrThrow({
    where: { id: id(f.reviewId) },
  });
  ensure(!r.resolved, "This case is already closed.");
  const reason = clean(f.reason, "decision reason", 500);
  ensure(["close", "approve"].includes(f.mode), "Select a decision.");
  if (f.mode === "approve") {
    admin(a);
    const ch = await getCharge(tx, r.chargeId);
    const refund = r.kind === "Refund";
    if (refund)
      ensure(
        r.amount <= -balance(ch),
        "Available credit changed. Review this request again.",
      );
    const amount = r.kind === "Reduce charge" ? r.amount : -r.amount;
    await tx.entry.create({
      data: {
        chargeId: ch.id,
        amount,
        date: today(c.zone),
        reference: "CASE-" + r.id,
        kind: refund ? "Refund" : r.kind + " adjustment",
        author: a.name,
      },
    });
  } else if (r.kind !== "Transfer") admin(a);
  await tx.review.update({
    where: { id: r.id },
    data: {
      resolved: true,
      reviewer: a.name,
      decision:
        (f.mode === "approve" ? "Approved" : "Closed without change") +
        " · " +
        reason,
    },
  });
}

export async function dueDate(tx, actor, fields) {
  admin(actor);
  const ch = await getCharge(tx, fields.chargeId);
  const due = dateOnly(fields.due);
  ensure(due !== ch.due, "Choose a different due date.");
  const reason = clean(fields.reason, "reason", 500);
  await tx.charge.update({ where: { id: ch.id }, data: { due } });
  await tx.review.create({
    data: {
      kind: "Due date change",
      studentId: ch.studentId,
      chargeId: ch.id,
      detail: ch.label + " · " + ch.due + " → " + due,
      author: actor.name,
      reviewer: actor.name,
      resolved: true,
      decision: reason,
    },
  });
}
