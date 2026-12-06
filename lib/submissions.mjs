import { unzipSync, strFromU8 } from "fflate";
import { readGradeRows } from "./grade-files.mjs";
import { ensure, integer, studentCode, submissionState } from "./rules.mjs";
import { id } from "./academic.mjs";
export const fileMeta = {
  id: true,
  studentId: true,
  assessmentId: true,
  filename: true,
  received: true,
  revision: true,
  late: true,
  grade: true,
};
export async function upload(tx, a, f, c, received) {
  ensure(a.role === "STUDENT", "Use a student account to submit work.");
  const row = await tx.assessment.findUniqueOrThrow({
    where: { id: id(f.assessmentId) },
    include: { offering: true },
  });
  const student = await tx.student.findUniqueOrThrow({
    where: { accountId: a.id },
  });
  ensure(
    student.status === "Enrolled" && student.batchId === row.offering.batchId,
    "This assessment is unavailable for your enrolment.",
  );
  const where = {
    assessmentId_studentId: { assessmentId: row.id, studentId: student.id },
  };
  const previous = await tx.submission.findUnique({ where, select: fileMeta });
  const state = submissionState(previous, received, row.deadline),
    file = f.file;
  ensure(
    file?.size > 0 && file.size <= 3 * 1024 * 1024,
    "Choose a PDF or DOCX up to 3 MB.",
  );
  const content = Buffer.from(await file.arrayBuffer());
  const filename = file.name.replace(/[\x00-\x1f/\\]/g, "_").slice(-180);
  let mime;
  if (
    filename.toLowerCase().endsWith(".pdf") &&
    content.subarray(0, 5).toString() === "%PDF-" &&
    content.subarray(-1024).includes(Buffer.from("%%EOF"))
  )
    mime = "application/pdf";
  if (filename.toLowerCase().endsWith(".docx")) {
    try {
      let doc = false;
      const parts = unzipSync(content, {
        filter: (x) => {
          if (x.name === "word/document.xml") doc = true;
          return x.name === "[Content_Types].xml" && x.originalSize < 131072;
        },
      });
      if (
        doc &&
        parts["[Content_Types].xml"] &&
        strFromU8(parts["[Content_Types].xml"]).includes(
          "wordprocessingml.document.main+xml",
        )
      )
        mime =
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    } catch {}
  }
  ensure(mime, "File contents must match a PDF or DOCX document.");
  const data = { filename, mime, content, received, ...state };
  await tx.submission.upsert({
    where,
    create: { ...where.assessmentId_studentId, ...data },
    update: { ...data, grade: null },
    select: { id: true },
  });
}
export async function grade(tx, a, f) {
  const value = integer(f.grade, 0, 100, "a grade");
  const result = await tx.submission.updateMany({
    where: { id: id(f.submissionId), revision: id(f.revision) },
    data: { grade: value },
  });
  ensure(
    result.count === 1,
    "The file has changed. Review its current version before grading.",
  );
}
export async function roster(tx, assessmentId) {
  const row = await tx.assessment.findUniqueOrThrow({
    where: { id: id(assessmentId) },
    include: { offering: true },
  });
  return tx.student.findMany(rosterQuery(row));
}
export function rosterQuery(row) {
  return {
    where: {
      OR: [
        { batchId: row.offering.batchId },
        { submissions: { some: { assessmentId: row.id } } },
      ],
    },
    include: {
      account: { select: { name: true } },
      submissions: { where: { assessmentId: row.id }, select: fileMeta },
    },
    orderBy: { id: "asc" },
  };
}
export async function importGrades(tx, a, f) {
  const rows = await readGradeRows(f);
  const students = new Map(
    (await roster(tx, f.assessmentId)).map((s) => [studentCode(s), s]),
  );
  const seen = new Set(),
    changes = [],
    errors = [];
  rows.forEach(({ cells: [code, , raw], number }) => {
    try {
      const s = students.get(code);
      ensure(s, "Unknown student for this assessment.");
      ensure(!seen.has(code), "Duplicate student ID.");
      seen.add(code);
      if (raw === "") return;
      const sub = s.submissions[0];
      ensure(sub, "No submission to grade.");
      const grade = integer(raw, 0, 100, "a grade");
      if (sub.grade !== grade)
        changes.push({
          id: sub.id,
          revision: sub.revision,
          code,
          name: s.account.name,
          before: sub.grade,
          grade,
        });
    } catch (e) {
      errors.push("Row " + number + ": " + e.message);
    }
  });
  if (f.mode === "confirm") {
    ensure(!errors.length, "Fix the row errors before importing.");
    ensure(
      f.preview === JSON.stringify(changes),
      "Grades changed since preview. Preview again.",
    );
    for (const v of changes)
      await tx.submission.update({
        where: { id: v.id },
        data: { grade: v.grade },
        select: { id: true },
      });
  }
  return {
    changes,
    errors,
    message:
      f.mode === "confirm"
        ? "Grades imported. Publication is separate."
        : "Preview ready.",
  };
}
