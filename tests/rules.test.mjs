import test from "node:test";
import assert from "node:assert/strict";
import {
  band,
  minor,
  money,
  balance,
  cutoff,
  deadlineInput,
  dateOnly,
  submissionState,
  studentCode,
} from "../lib/rules.mjs";
import ExcelJS from "exceljs";
import { gradeTemplate, readGradeRows } from "../lib/grade-files.mjs";
import { importGrades } from "../lib/submissions.mjs";
test("grade boundaries preserve zero and missing grades", () => {
  assert.deepEqual([null, 0, 39, 40, 59, 60, 69, 70, 100].map(band), [
    "Pending",
    "Fail",
    "Fail",
    "Pass",
    "Pass",
    "Merit",
    "Merit",
    "Distinction",
    "Distinction",
  ]);
});
test("currency precision follows the configured unit", () => {
  assert.equal(minor("0.29", "USD"), 29);
  assert.equal(minor("250", "JPY"), 250);
  assert.equal(minor("1.005", "KWD"), 1005);
  for (const value of ["0", "-1", "1e2", "0.001", "Infinity", ""])
    assert.throws(() => minor(value, "USD"));
  assert.equal(minor("0", "USD", true), 0);
});
test("credit is retained separately on its source charge", () => {
  assert.equal(balance({ amount: 50000, entries: [{ amount: 55000 }] }), -5000);
});
test("DST gaps and overlaps require an unambiguous deadline", () => {
  assert.throws(() => cutoff("2026-03-08T02:30", "America/New_York"));
  assert.throws(() => cutoff("2026-11-01T01:30", "America/New_York"));
  assert.equal(
    cutoff("2026-03-08T03:30", "America/New_York").toISOString(),
    "2026-03-08T07:30:00.000Z",
  );
  assert.throws(() => dateOnly("2026-02-30"));
});
test("the deadline editor round-trips an instant in the institution's timezone", () => {
  const original = new Date("2026-12-04T20:15:00Z");
  const local = deadlineInput(original, "Asia/Dhaka");
  assert.equal(local, "2026-12-05T02:15");
  assert.deepEqual(cutoff(local, "Asia/Dhaka"), original);
});
test("an exact-cutoff first upload is late and an exact-cutoff replacement fails", () => {
  const d = new Date(1000);
  assert.deepEqual(submissionState(null, d, d), { late: true, revision: 1 });
  assert.throws(() => submissionState({ revision: 1 }, d, d));
  assert.equal(submissionState({ revision: 1 }, new Date(999), d).revision, 2);
});
test("student identifiers do not change with batch transfers", () =>
  assert.equal(studentCode({ id: 42, entryYear: 2025 }), "SMS-2025-0042"));
const mock = {
  assessment: {
    findUniqueOrThrow: async () => ({ id: 1, offering: { batchId: 1 } }),
  },
  student: {
    findMany: async () => [
      {
        id: 1,
        entryYear: 2025,
        account: { name: "Test" },
        submissions: [{ id: 4, grade: null }],
      },
      { id: 2, entryYear: 2025, account: { name: "Test 2" }, submissions: [] },
    ],
  },
};
test("CSV checks duplicate, unknown, absent and invalid grades together", async () => {
  const r = await importGrades(mock, null, {
    assessmentId: 1,
    csv: "student_id,name,grade\nSMS-2025-0001,Test,101\nSMS-2025-0002,Test,10\nBAD,X,0\nSMS-2025-0001,Test,3",
  });
  assert.equal(r.errors.length, 4);
});
test("CSV blanks skip and a literal zero imports", async () => {
  const r = await importGrades(mock, null, {
    assessmentId: 1,
    csv: "student_id,name,grade\nSMS-2025-0001,Test,0\nSMS-2025-0002,Test,",
  });
  assert.equal(r.changes[0].grade, 0);
  assert.equal(r.errors.length, 0);
});

for (const format of ["csv", "xlsx"]) {
  test(format + " template lists every student with a blank grade and accepts partial entry", async () => {
    const students = await mock.student.findMany();
    students[0].account.name = 'Chen, "May"';
    students[0].submissions[0].grade = 88;
    const template = await gradeTemplate(students, format);
    const file = (contents) => new File([contents], "grades." + format);
    assert.deepEqual(
      (await readGradeRows({ file: file(template) })).map((row) => row.cells),
      students.map((s) => [studentCode(s), s.account.name, ""]),
    );
    const updates = [];
    const tx = {
      ...mock,
      student: { findMany: async () => students },
      submission: { update: async (args) => updates.push(args) },
    };
    const blank = await importGrades(tx, null, { assessmentId: 1, file: file(template) });
    assert.deepEqual(blank.changes, []);
    assert.deepEqual(blank.errors, []);

    let filled;
    if (format === "csv") filled = template.replace(/,(?=\r\nSMS-2025-0002)/, ",0");
    else {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(template);
      workbook.worksheets[0].getCell("C2").value = 0;
      filled = await workbook.xlsx.writeBuffer();
    }
    const input = { assessmentId: 1, file: file(filled) };
    const preview = await importGrades(tx, null, input);
    assert.deepEqual(preview.errors, []);
    assert.equal(preview.changes.length, 1);
    assert.equal(preview.changes[0].before, 88);
    assert.equal(preview.changes[0].grade, 0);
    assert.equal(updates.length, 0);
    await importGrades(tx, null, { ...input, mode: "confirm", preview: JSON.stringify(preview.changes) });
    assert.deepEqual(updates.map(({ where, data }) => [where.id, data.grade]), [[4, 0]]);
  });
}
