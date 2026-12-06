import { DateTime, IANAZone } from "luxon";
export function ensure(condition, message) {
  if (!condition) throw new RuleError(message);
}
export class RuleError extends Error {}
export function clean(value, label, max = 160) {
  const s = String(value ?? "").trim();
  ensure(s.length > 0 && s.length <= max, "Enter a valid " + label + ".");
  return s;
}
export function integer(value, min, max, label) {
  const s = String(value ?? "").trim();
  ensure(
    /^\d+$/.test(s) && Number(s) >= min && Number(s) <= max,
    "Enter " + label + " between " + min + " and " + max + ".",
  );
  return Number(s);
}
export function currencyDigits(currency) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits;
}
export function minor(value, currency, allowZero = false) {
  const s = String(value ?? "").trim();
  const d = currencyDigits(currency);
  ensure(
    /^\d+(\.\d+)?$/.test(s) && (s.split(".")[1]?.length ?? 0) <= d,
    "Enter an amount with up to " + d + " decimal places.",
  );
  const [whole, frac = ""] = s.split(".");
  const n = Number(whole + frac.padEnd(d, "0"));
  ensure(
    Number.isSafeInteger(n) && n < 2000000000 && (allowZero ? n >= 0 : n > 0),
    "Enter a positive amount within the supported range.",
  );
  return n;
}
export function amountInput(amount, currency) {
  const digits = currencyDigits(currency);
  return (amount / 10 ** digits).toFixed(digits);
}
export function money(n, c) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: c,
    currencyDisplay: "code",
  }).format(n / 10 ** currencyDigits(c));
}
export function balance(c) {
  return c.amount - c.entries.reduce((sum, e) => sum + e.amount, 0);
}
export function today(zone) {
  return DateTime.now().setZone(zone).toISODate();
}
export function dateOnly(s) {
  ensure(
    /^\d{4}-\d\d-\d\d$/.test(s) && DateTime.fromISO(s).isValid,
    "Enter a valid calendar date.",
  );
  return s;
}
export function validateZone(zone) {
  ensure(
    IANAZone.isValidZone(zone) || zone === "UTC",
    "Enter a valid IANA timezone.",
  );
  return zone;
}
const deadlineFormat = "yyyy-MM-dd'T'HH:mm";
export function deadlineInput(date, zone) {
  return DateTime.fromJSDate(date, { zone }).toFormat(deadlineFormat);
}
export function cutoff(s, zone) {
  const t = DateTime.fromISO(s, { zone });
  ensure(
    t.isValid &&
      t.toFormat(deadlineFormat) === s &&
      t.getPossibleOffsets().length === 1,
    "Choose an unambiguous local deadline.",
  );
  return t.toJSDate();
}
export function moment(d, z) {
  return (
    DateTime.fromJSDate(new Date(d))
      .setZone(z)
      .toFormat("dd LLL yyyy · HH:mm") +
    " " +
    z
  );
}
export function studentCode(s) {
  return "SMS-" + s.entryYear + "-" + String(s.id).padStart(4, "0");
}
export function receiptNumber(id) {
  return "RCPT-" + String(id).padStart(6, "0");
}
export function band(g) {
  return g == null
    ? "Pending"
    : g >= 70
      ? "Distinction"
      : g >= 60
        ? "Merit"
        : g >= 40
          ? "Pass"
          : "Fail";
}
export function submissionState(existing, received, deadline) {
  const late = received >= deadline;
  ensure(
    !(existing && late),
    "The deadline has passed. Your existing submission is retained.",
  );
  return { late, revision: (existing?.revision ?? 0) + 1 };
}
export const demoAccounts = [
  ["Admin", "admin"],
  ["Registry staff", "staff"],
  ["Maya Chen", "maya"],
  ["Eli Morgan", "eli"],
  ["Noor Ali", "noor"],
  ["Asha Sen", "demo.cohort.01"],
].map(([name, key]) => ({ name, email: key + "@folio.example" }));
