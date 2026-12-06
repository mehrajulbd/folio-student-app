import { Pagination } from "@/components/pagination";
import { slicePage } from "@/lib/pagination.mjs";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config } from "@/lib/views.mjs";
import { band, moment, studentCode } from "@/lib/rules.mjs";
import { Head, Empty, Ledger } from "@/components/ui";
export const metadata = { title: "My marksheet" };

export default async function Page({ searchParams }) {
  const u = await guard(true),
    c = await config(),
    s = await db.student.findUniqueOrThrow({
      where: { id: u.student.id },
      select: { id: true, entryYear: true, publishedAt: true, release: true },
    });
  const result = slicePage(s.release ?? [], (await searchParams).page);
  return (
    <>
      <Head title="My marksheet" sub={u.name + " · " + studentCode(s)} />
      {!s.publishedAt ? (
        <Empty>
          Your marksheet has not been released. Published grades will appear
          here.
        </Empty>
      ) : (
        <>
          <p className="deadline">
            Published <strong>{moment(s.publishedAt, c.zone)}</strong>
          </p>
          <Ledger
            headers={["Assessment", "Course", "Grade", "Classification"]}
            rows={result.rows.map((m) => [
              m.title,
              m.course,
              m.grade ?? "Pending",
              band(m.grade),
            ])}
          />
          <Pagination info={result.info} label="Published results" />
        </>
      )}
    </>
  );
}
