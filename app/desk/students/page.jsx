import { guard } from "@/lib/auth.mjs";
import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db.mjs";
import { StudentRegister } from "@/components/student-register";
import { studentCode } from "@/lib/rules.mjs";
import { Prisma } from "@prisma/client";
import { pageInfo, PAGE_SIZE } from "@/lib/pagination.mjs";
import { statuses } from "@/lib/academic.mjs";
import { Head } from "@/components/ui";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Student register" };

export default async function Page({ searchParams }) {
  await guard();
  const params = await searchParams;
  const term = String(params.q ?? "").trim();
  const conditions = [];
  if (params.programme)
    conditions.push(
      Prisma.sql`b."programmeId"::text = ${String(params.programme)}`,
    );
  if (statuses.includes(params.status))
    conditions.push(Prisma.sql`s.status::text = ${params.status}`);
  if (term)
    conditions.push(Prisma.sql`strpos(lower(a.name || ' sms-' || s."entryYear" || '-' ||
    lpad(s.id::text, greatest(4, length(s.id::text)), '0')), lower(${term})) > 0`);
  const source = Prisma.sql`FROM "Student" s JOIN "Account" a ON a.id=s."accountId"
    JOIN "Batch" b ON b.id=s."batchId" JOIN "Programme" p ON p.id=b."programmeId"
    ${conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty}`;
  const [result, programmes] = await Promise.all([
    db.$transaction(
      async (tx) => {
        const [count] =
          await tx.$queryRaw`SELECT count(*)::int AS total ${source}`;
        const info = pageInfo(count.total, params.page);
        const rows =
          await tx.$queryRaw`SELECT s.id, s."entryYear", a.name, s.status::text AS status, p.name AS programme,
        b.name || ' / ' || b.year AS "batchYear" ${source}
        ORDER BY s.id LIMIT ${PAGE_SIZE} OFFSET ${info.offset}`;
        return {
          info,
          students: rows.map((s) => ({ ...s, code: studentCode(s) })),
        };
      },
      { isolationLevel: "RepeatableRead" },
    ),
    db.programme.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return (
    <>
      <Head
        title="Student register"
        sub="Enrolment records across programmes and batches."
        action={
          <Button asChild>
            <Link href="/desk/students/new">
              <Plus size={16} />
              Enrol student
            </Link>
          </Button>
        }
      />
      <StudentRegister
        students={result.students}
        info={result.info}
        programmes={programmes}
        statuses={statuses}
      />
    </>
  );
}
