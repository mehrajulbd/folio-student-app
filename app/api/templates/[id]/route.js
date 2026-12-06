import { account } from "@/lib/auth.mjs";
import { id } from "@/lib/academic.mjs";
import { rosterQuery } from "@/lib/submissions.mjs";
import { assessmentDownloadName, attachmentHeader, downloadAssessmentSelect } from "@/lib/download-names.mjs";
import { gradeTemplate } from "@/lib/grade-files.mjs";
import { db } from "@/lib/db.mjs";
export async function GET(req, { params }) {
  const a = await account();
  if (!a || a.role === "STUDENT") return new Response(null, { status: 403 });
  try {
    const format = new URL(req.url).searchParams.get("format") ?? "csv";
    if (!["csv", "xlsx"].includes(format)) return new Response(null, { status: 400 });
    const assessment = await db.assessment.findUniqueOrThrow({
      where: { id: id((await params).id) },
      select: downloadAssessmentSelect,
    });
    const rows = await db.student.findMany(rosterQuery(assessment));
    return new Response(await gradeTemplate(rows, format), {
      headers: {
        "Content-Type": format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": attachmentHeader(assessmentDownloadName(assessment, format)),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
