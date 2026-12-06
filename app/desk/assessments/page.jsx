import { Pagination } from "@/components/pagination";
import { queryPage } from "@/lib/pagination.mjs";
import { guard } from "@/lib/auth.mjs";
import Link from "next/link";
import { db } from "@/lib/db.mjs";
import { config } from "@/lib/views.mjs";
import { moment } from "@/lib/rules.mjs";
import { Head, Ledger, Fold, Field } from "@/components/ui";
import { BatchFields } from "@/components/batch-fields";
import { Form } from "@/components/forms";
export const metadata = { title: "Assessments" };

export default async function Page({ searchParams }) {
  await guard();
  const { page } = await searchParams;
  const [c, offerings, rows] = await Promise.all([
    config(),
    db.offering.findMany({
      include: { batch: { include: { programme: true } }, course: true },
    }),
    queryPage(
      db.assessment,
      {
        include: {
          offering: { include: { course: true, batch: true } },
          _count: { select: { submissions: true } },
        },
        orderBy: [{ deadline: "asc" }, { id: "asc" }],
      },
      page,
    ),
  ]);
  return (
    <>
      <Head
        title="Assessments"
        sub="Manage deadlines, review coursework and enter grades."
      />
      <Fold title="Create assessment">
        {offerings.length ? (
          <Form
            action="assessment"
            submit="Create assessment"
            className="grid-form"
          >
            <Field label="Assessment title" name="title" />
            <Field
              label={"Submission deadline (" + c.zone + ")"}
              name="deadline"
              type="datetime-local"
            />
            <BatchFields
              batches={[
                ...new Map(offerings.map((o) => [o.batchId, o.batch])).values(),
              ]}
              offerings={offerings.map(({ id, batchId, course }) => ({
                id,
                batchId,
                course,
              }))}
            />
          </Form>
        ) : (
          <p>Create a course offering in Settings first.</p>
        )}
      </Fold>
      <Ledger
        headers={["Assessment", "Batch", "Deadline", "Submissions"]}
        rows={rows.rows.map((r) => [
          <Link href={"/desk/assessments/" + r.id}>
            {r.title}
            <small>{r.offering.course.name}</small>
          </Link>,
          r.offering.batch.name,
          moment(r.deadline, c.zone),
          r._count.submissions,
        ])}
      />
      <Pagination info={rows.info} label="Assessments" />
    </>
  );
}
