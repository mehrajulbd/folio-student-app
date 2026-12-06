import { CourseworkInput, SubmissionFile } from "@/components/file-preview";
import { Pagination } from "@/components/pagination";
import { pageInfo, PAGE_SIZE } from "@/lib/pagination.mjs";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config } from "@/lib/views.mjs";
import { moment, studentCode } from "@/lib/rules.mjs";
import { Head, Section, Tag, Empty, Fold, Hidden } from "@/components/ui";
import { Form } from "@/components/forms";
export const metadata = { title: "My assessments" };

export default async function Page({ searchParams }) {
  const u = await guard(true),
    c = await config(),
    s = await db.student.findUniqueOrThrow({
      where: { id: u.student.id },
      include: { batch: { include: { programme: true } } },
    });
  const where = {
    OR: [
      { offering: { batchId: s.batchId } },
      { submissions: { some: { studentId: s.id } } },
    ],
  };
  const include = {
    offering: { include: { course: true } },
    submissions: {
      where: { studentId: s.id },
      select: {
        id: true,
        filename: true,
        revision: true,
        late: true,
        received: true,
      },
    },
  };
  const now = new Date();
  const upcoming = { ...where, deadline: { gte: now } };
  const past = { ...where, deadline: { lt: now } };
  const [total, upcomingCount] = await Promise.all([
    db.assessment.count({ where }),
    db.assessment.count({ where: upcoming }),
  ]);
  const info = pageInfo(total, (await searchParams).page);
  const upcomingSize = Math.min(
    PAGE_SIZE,
    Math.max(0, upcomingCount - info.offset),
  );
  const orderBy = [{ deadline: "asc" }, { id: "asc" }];
  const [first, rest] = await Promise.all([
    upcomingSize
      ? db.assessment.findMany({
          where: upcoming,
          include,
          orderBy,
          skip: info.offset,
          take: upcomingSize,
        })
      : [],
    upcomingSize < PAGE_SIZE
      ? db.assessment.findMany({
          where: past,
          include,
          orderBy,
          skip: Math.max(0, info.offset - upcomingCount),
          take: PAGE_SIZE - upcomingSize,
        })
      : [],
  ]);
  const rows = [...first, ...rest];
  return (
    <>
      <Head
        title="My assessments"
        sub={
          s.batch.programme.name + " · " + s.batch.name + " · " + studentCode(s)
        }
      />
      <div className="student-summary">
        <span>{u.name}</span>
        <Tag active={s.status === "Enrolled"}>{s.status}</Tag>
      </div>
      {!rows.length && <Empty>Your batch has no assessments yet.</Empty>}
      {rows.map((r) => {
        const sub = r.submissions[0],
          past = now >= r.deadline,
          eligible =
            s.status === "Enrolled" && s.batchId === r.offering.batchId;
        return (
          <article className="assignment" key={r.id}>
            <div className="assignment-heading">
              <div>
                <p>{r.offering.course.name}</p>
                <h2>{r.title}</h2>
              </div>
              <Tag active={!sub || sub.late}>
                {sub
                  ? sub.late
                    ? "Submitted late"
                    : "Submitted"
                  : !eligible
                    ? "Read only"
                    : past
                      ? "Late submission open"
                      : "Open"}
              </Tag>
            </div>
            <p className="deadline">
              Due <strong>{moment(r.deadline, c.zone)}</strong>
            </p>
            {sub && (
              <div className="receipt">
                <SubmissionFile
                  id={sub.id}
                  filename={sub.filename}
                  revision={sub.revision}
                />
                <small>
                  Received {moment(sub.received, c.zone)} · Version{" "}
                  {sub.revision}
                </small>
              </div>
            )}
            {eligible && (!past || !sub) ? (
              <Fold title={sub ? "Replace file" : "Submit coursework"}>
                <Form
                  action="upload"
                  reset
                  submit={sub ? "Replace submission" : "Submit file"}
                >
                  <Hidden name="assessmentId" value={r.id} />
                  <CourseworkInput />
                  {past && <p>This first submission will be marked late.</p>}
                </Form>
              </Fold>
            ) : (
              <p className="muted">
                {!eligible
                  ? "Read-only for this enrolment."
                  : "The deadline has passed. Your submission is retained."}
              </p>
            )}
          </article>
        );
      })}
      <Pagination info={info} label="My assessments" />
    </>
  );
}
