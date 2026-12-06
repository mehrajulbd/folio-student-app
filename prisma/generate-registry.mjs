import { DateTime } from "luxon";
import { minor } from "../lib/rules.mjs";
import { marksheet } from "../lib/academic.mjs";
import { seedFieldwork } from "./pagination-seed.mjs";

function samplePdf(title) {
  const stream = "BT /F1 18 Tf 48 730 Td (" + title + ") Tj ET";
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  const start = pdf.length;
  return Buffer.from(
    pdf +
      "xref\n0 6\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((v) => String(v).padStart(10, "0") + " 00000 n \n")
        .join("") +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
}

export async function generateRegistry(tx, counts, settings, hash) {
  const { currency, zone } = settings;
  const now = DateTime.now().setZone(zone);
  const day = (n) => now.plus({ days: n }).toISODate();
  const amount = (n) => minor(String(n), currency, true);
  const user = (name, email, role) =>
    tx.account.create({ data: { name, email, role, hash } });
  if (counts.staff > 0)
    await user("Alex Rivera", "staff@folio.example", "STAFF");
  const programmes = await Promise.all(
    ["Design Studies", "Computing"]
      .slice(0, counts.courses)
      .map((name, i) =>
        tx.programme.create({ data: { name, fee: amount(i ? 1500 : 1200) } }),
      ),
  );
  const batches = [],
    offerings = [],
    year = now.year;
  for (const [i, p] of programmes.entries()) {
    const batch = await tx.batch.create({
      data: {
        name: i ? "Computing A" : "Design A",
        year,
        programmeId: p.id,
      },
    });
    batches.push(batch);
    const course = await tx.course.create({
      data: { name: i ? "Software Engineering" : "Visual Communication" },
    });
    offerings.push(
      await tx.offering.create({
        data: { courseId: course.id, batchId: batch.id },
      }),
    );
  }
  const students = [],
    charges = [];
  const people = [
    ["Maya Chen", "maya", 0, "Enrolled", -8, 450],
    ["Eli Morgan", "eli", 0, "Enrolled", 0, 1300],
    ["Noor Ali", "noor", 0, "Enrolled", 3, 1200],
    ["Iris Park", "iris", 1, "Deferred", -3, 700],
    ["Leo Silva", "leo", 1, "Completed", -15, 1500],
    ["Ada Brooks", "ada", 1, "Withdrawn", 0, 200],
  ];
  for (const [i, [name, email, preferred, status, due, paid]] of people
    .slice(0, counts.students)
    .entries()) {
    const b = preferred % batches.length;
    const u = await user(name, email + "@folio.example", "STUDENT");
    const s = await tx.student.create({
      data: {
        accountId: u.id,
        batchId: batches[b].id,
        birthDate: "2002-04-" + String(10 + i),
        entryYear: year,
        status,
      },
    });
    students.push(s);
    const ch = await tx.charge.create({
      data: {
        studentId: s.id,
        amount: programmes[b].fee,
        due: day(due),
        label: programmes[b].name + " tuition",
      },
    });
    charges.push(ch);
    await tx.entry.create({
      data: {
        chargeId: ch.id,
        kind: "Payment",
        receiptName: name,
        amount: amount(paid),
        reference: "REG-" + (1001 + i),
        date: day(-10),
        author: "Alex Rivera",
      },
    });
  }
  if (students[1])
    await tx.charge.create({
      data: {
        studentId: students[1].id,
        label: "Studio materials",
        amount: amount(150),
        due: day(7),
      },
    });
  if (students[3] && batches[1]) {
    await tx.review.create({
      data: {
        studentId: students[3].id,
        chargeId: charges[3].id,
        amount: amount(300),
        kind: "Transfer",
        detail:
          "Design Studies → Computing. Original tuition " +
          1200 +
          " " +
          currency +
          "; new fee 1500 " +
          currency +
          ".",
        author: "Alex Rivera",
      },
    });
    await tx.charge.update({
      where: { id: charges[3].id },
      data: { label: "Design Studies tuition", amount: amount(1200) },
    });
  }
  const tasks = [];
  for (const [title, o, d] of [
    ["Portfolio study", 0, 7],
    ["Typography critique", 0, -2],
    ["Research reflection", 0, 12],
    ["Systems review", 1, 5],
  ]) {
    if (!offerings[o]) continue;
    tasks.push(
      await tx.assessment.create({
        data: {
          title,
          offeringId: offerings[o].id,
          deadline: now.plus({ days: d }).toJSDate(),
        },
      }),
    );
  }
  const sub = (s, t, grade, d, rev = 1) =>
    tx.submission.create({
      data: {
        studentId: students[s].id,
        assessmentId: tasks[t].id,
        grade,
        received: now.plus({ days: d }).toJSDate(),
        late: now.plus({ days: d }).toJSDate() >= tasks[t].deadline,
        revision: rev,
        filename: "coursework.pdf",
        mime: "application/pdf",
        content: samplePdf("Folio Registry - example coursework"),
      },
    });
  if (students[0]) await sub(0, 1, 62, -3);
  if (students[1]) {
    await sub(1, 1, 48, -1);
    await sub(1, 0, null, -1, 2);
  }
  if (students[2]) {
    const changed = await sub(2, 1, 65, -3);
    await sub(2, 0, 0, -1);
    await tx.student.update({
      where: { id: students[2].id },
      data: {
        release: await marksheet(tx, students[2]),
        publishedAt: now.minus({ hours: 2 }).toJSDate(),
      },
    });
    await tx.submission.update({
      where: { id: changed.id },
      data: { grade: 72 },
    });
  }
  await seedFieldwork(
    tx,
    counts,
    { now, day, amount, hash, samplePdf },
    {
      batch: batches[0],
      programme: programmes[0],
      offering: offerings[0],
    },
  );
}
