import { DateTime } from "luxon";
import { hashPassword } from "./password.mjs";
import {
  cutoff,
  clean,
  integer,
  minor,
  ensure,
  today,
  dateOnly,
  validateZone,
  money,
} from "./rules.mjs";
export const id = (v) => integer(v, 1, 2147483647, "a record ID");
export const statuses = ["Enrolled", "Deferred", "Withdrawn", "Completed"];
export function admin(a) {
  ensure(a.role === "ADMIN", "An administrator must complete this action.");
}
export async function settings(tx, a, f, c) {
  admin(a);
  const zone = validateZone(f.zone);
  const currency = clean(f.currency, "currency", 3).toUpperCase();
  ensure(
    Intl.supportedValuesOf("currency").includes(currency),
    "Choose a supported ISO currency.",
  );
  ensure(
    currency === c.currency || (await tx.programme.count()) === 0,
    "Currency is locked after programme fees are created.",
  );
  await tx.settings.update({
    where: { id: 1 },
    data: { zone, currency, dueDays: integer(f.dueDays, 0, 365, "due days") },
  });
}
export async function catalogue(tx, a, f, c) {
  admin(a);
  const name = f.name ? clean(f.name, "name") : undefined;
  const editing = f.record ? id(f.record) : null;
  let model, data;
  switch (f.type) {
    case "programme":
      model = tx.programme;
      data = {
        name: clean(name, "programme"),
        fee: minor(f.fee, c.currency, true),
      };
      break;
    case "batch":
      model = tx.batch;
      data = {
        name: clean(name, "batch"),
        programmeId: id(f.programmeId),
        year: integer(f.year, 1900, 2200, "academic year"),
      };
      if (editing) {
        const old = await model.findUniqueOrThrow({ where: { id: editing } });
        ensure(
          old.programmeId === data.programmeId,
          "Create a new batch to change programme.",
        );
      }
      break;
    case "course":
      model = tx.course;
      data = { name: clean(name, "course") };
      break;
    case "offering":
      model = tx.offering;
      data = { courseId: id(f.courseId), batchId: id(f.batchId) };
      ensure(!editing, "Create a new offering.");
      break;
    default:
      ensure(false, "Choose a catalogue type.");
  }
  if (editing) await model.update({ where: { id: editing }, data });
  else await model.create({ data });
}
function accountDetails(f) {
  const email = clean(f.email, "email", 254).toLowerCase();
  ensure(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Enter a valid email address.",
  );
  return { email, name: clean(f.name, "full name") };
}
function studentPassword(value) {
  ensure(
    typeof value === "string" &&
      value.length >= 6 &&
      value.length <= 128 &&
      /[0-9]/.test(value),
    "Use 6 to 128 characters with at least one number.",
  );
  return value;
}
export async function createStaff(tx, a, f) {
  admin(a);
  const details = accountDetails(f);
  ensure(
    typeof f.password === "string" &&
      f.password.length >= 12 &&
      f.password.length <= 128,
    "Use 12 to 128 characters for the staff password.",
  );
  await tx.account.create({
    data: { ...details, role: "STAFF", hash: await hashPassword(f.password) },
  });
  return { message: "Staff account created." };
}
export async function resetStudentPassword(tx, a, f) {
  ensure(
    ["ADMIN", "STAFF"].includes(a.role),
    "A registry staff member or administrator must reset the password.",
  );
  const password = studentPassword(f.password);
  const student = await tx.student.findUniqueOrThrow({
    where: { id: id(f.studentId) },
    select: { accountId: true },
  });
  await tx.account.update({
    where: { id: student.accountId, role: "STUDENT" },
    data: { hash: await hashPassword(password), sessions: { deleteMany: {} } },
  });
  return {
    message: "Password reset. The student can sign in with the new password.",
  };
}
export async function student(tx, a, f, c) {
  const { email, name } = accountDetails(f);
  const birthDate = dateOnly(f.birthDate);
  ensure(birthDate < today(c.zone), "Date of birth must be in the past.");
  ensure(statuses.includes(f.status), "Choose an enrolment status.");
  const batch = await tx.batch.findUniqueOrThrow({
    where: { id: id(f.batchId) },
    include: { programme: true },
  });
  const data = { birthDate, batchId: batch.id, status: f.status };
  if (f.studentId) {
    const old = await tx.student.findUniqueOrThrow({
      where: { id: id(f.studentId) },
      include: { batch: { include: { programme: true } } },
    });
    if (old.batch.programmeId !== batch.programmeId) {
      ensure(
        !(await tx.review.count({
          where: { studentId: old.id, kind: "Transfer", resolved: false },
        })),
        "Resolve the existing transfer case first.",
      );
      const charge = await tx.charge.findFirstOrThrow({
        where: { studentId: old.id },
        orderBy: { id: "asc" },
        include: { entries: true },
      });
      const assigned =
        charge.amount -
        charge.entries
          .filter((e) => e.kind.endsWith(" adjustment"))
          .reduce((n, e) => n + e.amount, 0);
      const payments = charge.entries
        .filter((e) => e.kind === "Payment")
        .reduce((n, e) => n + e.amount, 0);
      const previous = old.batch.programme;
      await tx.review.create({
        data: {
          studentId: old.id,
          kind: "Transfer",
          chargeId: charge?.id,
          amount: batch.programme.fee - assigned,
          detail:
            previous.name +
            " → " +
            batch.programme.name +
            " · existing charge " +
            money(assigned, c.currency) +
            " · payments " +
            money(payments, c.currency) +
            " · new fee " +
            money(batch.programme.fee, c.currency),
          author: a.name,
        },
      });
    }
    await tx.account.update({
      where: { id: old.accountId },
      data: { name, email },
    });
    await tx.student.update({ where: { id: old.id }, data });
    return { go: "/desk/students/" + old.id };
  }
  const password = studentPassword(f.password);
  const account = await tx.account.create({
    data: { email, name, role: "STUDENT", hash: await hashPassword(password) },
  });
  const s = await tx.student.create({
    data: { ...data, accountId: account.id, entryYear: batch.year },
  });
  await tx.charge.create({
    data: {
      studentId: s.id,
      amount: batch.programme.fee,
      label: batch.programme.name + " tuition",
      due: DateTime.now().setZone(c.zone).plus({ days: c.dueDays }).toISODate(),
    },
  });
  return { go: "/desk/students/" + s.id };
}
export async function assessment(tx, a, f, c) {
  const row = await tx.assessment.create({
    data: {
      title: clean(f.title, "assessment title"),
      offeringId: id(f.offeringId),
      deadline: cutoff(f.deadline, c.zone),
    },
  });
  return { go: "/desk/assessments/" + row.id };
}
export async function assessmentDeadline(tx, a, f, c) {
  await tx.assessment.update({
    where: { id: id(f.assessmentId) },
    data: { deadline: cutoff(f.deadline, c.zone) },
  });
  return { message: "Deadline updated." };
}
export function marksheetQuery(s) {
  return {
    where: {
      OR: [
        { offering: { batchId: s.batchId } },
        { submissions: { some: { studentId: s.id } } },
      ],
    },
    include: {
      offering: { include: { course: true } },
      submissions: { where: { studentId: s.id }, select: { grade: true } },
    },
    orderBy: { id: "asc" },
  };
}
export function markRow(x) {
  return {
    id: x.id,
    title: x.title,
    course: x.offering.course.name,
    grade: x.submissions[0]?.grade ?? null,
  };
}
export async function marksheet(tx, s) {
  return (await tx.assessment.findMany(marksheetQuery(s))).map(markRow);
}
export async function publish(tx, a, f) {
  const s = await tx.student.findUniqueOrThrow({
    where: { id: id(f.studentId) },
  });
  if (f.mode === "withhold") {
    await tx.student.update({
      where: { id: s.id },
      data: { publishedAt: null },
    });
    return;
  }
  const release = await marksheet(tx, s);
  ensure(
    release.some((x) => x.grade !== null),
    "Enter a grade before publishing.",
  );
  await tx.student.update({
    where: { id: s.id },
    data: { release, publishedAt: new Date() },
  });
}
