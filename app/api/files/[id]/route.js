import { db } from "@/lib/db.mjs";
import { account } from "@/lib/auth.mjs";
import { assessmentDownloadName, attachmentHeader, downloadAssessmentSelect } from "@/lib/download-names.mjs";
export async function GET(req, { params }) {
  const a = await account();
  if (!a) return new Response(null, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) return new Response(null, { status: 404 });
  const row = await db.submission.findFirst({
    where: { id, ...(a.role === "STUDENT" ? { studentId: a.student.id } : {}) },
    select: {
      content: true, mime: true, received: true, revision: true,
      assessment: { select: downloadAssessmentSelect },
      student: { select: { id: true, entryYear: true, account: { select: { name: true } } } },
    },
  });
  if (!row) return new Response(null, { status: 404 });
  const extension = row.mime === "application/pdf" ? "pdf" : "docx";
  const name = assessmentDownloadName(row.assessment, extension, row);
  return new Response(row.content, {
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": attachmentHeader(name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
