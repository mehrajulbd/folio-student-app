import { account } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { studentCode } from "@/lib/rules.mjs";

export async function GET(request) {
  const actor = await account();
  const reply = (body, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!actor || actor.role === "STUDENT")
    return reply({ error: "Staff sign-in required." }, actor ? 403 : 401);
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length > 160) return reply([]);
  // strpos treats wildcard characters as literal search text.
  const rows = await db.$queryRaw`
    SELECT s.id, s."entryYear", a.name, p.name AS programme, b.name AS batch
    FROM "Student" s JOIN "Account" a ON a.id = s."accountId"
    JOIN "Batch" b ON b.id = s."batchId" JOIN "Programme" p ON p.id = b."programmeId"
    WHERE strpos(lower(a.name), lower(${query})) > 0
       OR strpos('sms-' || s."entryYear" || '-' || lpad(s.id::text, greatest(4, length(s.id::text)), '0'), lower(${query})) > 0
    ORDER BY lower(a.name) = lower(${query}) DESC, a.name, s.id LIMIT 10
  `;
  return reply(
    rows.map((s) => ({
      id: s.id,
      name: s.name,
      code: studentCode(s),
      programme: s.programme,
      batch: s.batch,
    })),
  );
}
