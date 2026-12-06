import { marksheet } from "../lib/academic.mjs";

const subjects = [
  "Environmental Science",
  "Applied Statistics",
  "Urban Planning",
  "Film Studies",
  "Public Policy",
  "Marine Science",
  "Music Technology",
  "Architecture",
  "Linguistics",
  "Materials Science",
  "Digital Media",
  "Geography",
  "Civil Engineering",
  "Economics",
  "Textile Design",
  "Creative Writing",
  "Food Science",
  "Mathematics",
  "History",
  "Industrial Design",
  "Education",
  "Information Systems",
];
const firstNames = [
  "Asha",
  "Ben",
  "Clara",
  "Dev",
  "Esme",
  "Farah",
  "Hugo",
  "Imani",
  "Jules",
  "Kiran",
  "Lina",
];
const lastNames = ["Sen", "Bennett", "Chowdhury", "Costa", "Rahman", "Patel"];

export async function seedFieldwork(
  tx,
  counts,
  { now, day, amount, hash, samplePdf },
  fallback,
) {
  const pdf = samplePdf("Field study - sample submission");
  for (let i = 0; i < counts.staff - 1; i++) {
    await tx.account.create({
      data: {
        name:
          firstNames[i % firstNames.length] +
          " " +
          ["Walker", "Diaz"][Math.floor(i / firstNames.length)],
        email: "demo.staff." + (i + 1) + "@folio.example",
        role: "STAFF",
        hash,
      },
    });
  }
  const groups = [];
  for (const [i, subject] of subjects
    .slice(0, Math.max(0, counts.courses - 2))
    .entries()) {
    const programme = await tx.programme.create({
      data: { name: subject, fee: amount(1200) },
    });
    const batch = await tx.batch.create({
      data: {
        programmeId: programme.id,
        name: "Field cohort",
        year: now.year,
      },
    });
    const name = subject + " Methods";
    const course = await tx.course.create({
      data: { name },
    });
    const offering = await tx.offering.create({
      data: { batchId: batch.id, courseId: course.id },
    });
    groups.push({ batch, offering, programme });
  }
  const tasks = [];
  for (let i = 1; i <= groups.length; i++) {
    tasks.push(
      await tx.assessment.create({
        data: {
          title: "Field study " + String(i).padStart(2, "0"),
          offeringId: groups[0].offering.id,
          deadline: now.plus({ days: 30 + i }).toJSDate(),
        },
      }),
    );
  }
  for (let i = 0; i < counts.students - 6; i++) {
    const sequence = String(i + 1).padStart(2, "0");
    const name =
      firstNames[i % firstNames.length] +
      " " +
      lastNames[Math.floor(i / firstNames.length)];
    const group =
      i < 24 || groups.length < 2
        ? (groups[0] ?? fallback)
        : groups[1 + ((i - 24) % (groups.length - 1))];
    const account = await tx.account.create({
      data: {
        name,
        email: "demo.cohort." + sequence + "@folio.example",
        role: "STUDENT",
        hash,
      },
    });
    const student = await tx.student.create({
      data: {
        accountId: account.id,
        batchId: group.batch.id,
        entryYear: now.year,
        birthDate: "2003-05-" + String(1 + (i % 28)).padStart(2, "0"),
        status: "Enrolled",
      },
    });
    const charge = await tx.charge.create({
      data: {
        studentId: student.id,
        label: group.programme.name + " tuition",
        amount: group.programme.fee,
        due: day([-7, 0, 7][i % 3]),
      },
    });
    const paid = i % 3 === 2 ? group.programme.fee + amount(50) : amount(200);
    await tx.entry.create({
      data: {
        chargeId: charge.id,
        reference: "FIELD-" + sequence,
        date: day(-7),
        author: "Alex Rivera",
        kind: "Payment",
        receiptName: name,
        amount: paid,
      },
    });
    if (i === 0 && tasks.length) {
      await tx.charge.createMany({
        data: tasks.map((t) => ({
          studentId: student.id,
          label: t.title + " materials",
          amount: amount(15),
          due: day(21),
        })),
      });
      await tx.entry.createMany({
        data: tasks.map((t, j) => ({
          chargeId: charge.id,
          reference: "FIELD-INST-" + (j + 1),
          date: day(-1),
          author: "Alex Rivera",
          kind: "Payment",
          receiptName: name,
          amount: amount(5),
        })),
      });
    }
    if (i < 44) {
      const resolved = i >= 22;
      await tx.review.create({
        data: {
          studentId: student.id,
          chargeId: charge.id,
          kind: "Reduce charge",
          amount: amount(15),
          detail: "Fieldwork materials waiver requested.",
          author: "Alex Rivera",
          resolved,
          ...(resolved
            ? {
                reviewer: "Registry Administrator",
                decision: "Closed without change · Materials were issued.",
              }
            : {}),
        },
      });
    }
    if (i < 24 && tasks.length) {
      const submitted = i === 0 ? tasks : tasks.slice(0, 1);
      await tx.submission.createMany({
        data: submitted.map((task, j) => ({
          assessmentId: task.id,
          studentId: student.id,
          grade: 60 + ((i + j) % 30),
          filename: "field-study.pdf",
          mime: "application/pdf",
          content: pdf,
          received: now.toJSDate(),
          late: false,
        })),
      });
      if (i === 0)
        await tx.student.update({
          where: { id: student.id },
          data: {
            release: await marksheet(tx, student),
            publishedAt: now.toJSDate(),
          },
        });
    }
  }
}
