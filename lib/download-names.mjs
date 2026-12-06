import { studentCode } from "./rules.mjs";

export const downloadAssessmentSelect = {
  id: true,
  title: true,
  offering: {
    select: {
      batchId: true,
      course: { select: { name: true } },
      batch: { select: { name: true, year: true, programme: { select: { name: true } } } },
    },
  },
};

function label(value) {
  return value.normalize("NFC")
    .replace(/[<>:"/\\|?*\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, "-")
    .replace(/\s+/g, " ").trim().replace(/^[. ]+|[. ]+$/g, "") || "-";
}

export function assessmentDownloadName(assessment, extension, submission) {
  const { course, batch } = assessment.offering;
  const parts = [course.name, batch.name, batch.programme.name, assessment.title].map(label);
  let suffix = "A" + assessment.id + "_grade-roster";
  if (submission) {
    parts.push(label(submission.student.account.name));
    const received = submission.received.toISOString().slice(0, 19).replaceAll(":", "-") + "Z";
    suffix = `A${assessment.id}_${studentCode(submission.student)}_v${submission.revision}_${received}`;
  }
  // Reserve space for the identifiers and extension even with long multilingual names.
  const ending = `_${suffix}.${extension}`;
  const year = String(batch.year);
  const join = ([courseName, batchName, ...rest]) =>
    [courseName, batchName, year, ...rest].join("_") + ending;
  const full = join(parts);
  if (Buffer.byteLength(full) <= 240) return full;
  const budget = Math.floor((240 - Buffer.byteLength(ending + year) - parts.length) / parts.length);
  const short = parts.map(part => {
    let result = "";
    for (const char of part) {
      if (Buffer.byteLength(result + char) > budget) break;
      result += char;
    }
    return result.trimEnd();
  });
  return join(short);
}

export function attachmentHeader(name) {
  const encoded = encodeURIComponent(name).replace(/['()*]/g, char =>
    "%" + char.charCodeAt(0).toString(16).toUpperCase(),
  );
  return "attachment; filename*=UTF-8''" + encoded;
}
