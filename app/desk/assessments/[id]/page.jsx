import { SubmissionFile } from "@/components/file-preview";
import { Pagination } from "@/components/pagination";
import { queryPage } from "@/lib/pagination.mjs";
import { guard } from "@/lib/auth.mjs";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import { db } from "@/lib/db.mjs";
import { config } from "@/lib/views.mjs";
import { rosterQuery } from "@/lib/submissions.mjs";
import { deadlineInput, moment, studentCode, band } from "@/lib/rules.mjs";
import {
  Head,
  Back,
  Fold,
  Field,
  Hidden,
  Ledger,
  Section,
  Tag,
} from "@/components/ui";
import { Form, ImportForm } from "@/components/forms";
import { SectionTabs } from "@/components/section-tabs";
export const metadata = { title: "Assessment details" };

export default async function Page({ params, searchParams }) {
  await guard();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const c = await config();
  const r = await db.assessment.findUnique({
    where: { id },
    include: { offering: { include: { course: true, batch: true } } },
  });
  if (!r) notFound();
  const roster = await queryPage(
    db.student,
    rosterQuery(r),
    (await searchParams).page,
  );
  return (
    <>
      <Back href="/desk/assessments">Assessments</Back>
      <Head
        title={r.title}
        sub={r.offering.course.name + " · " + r.offering.batch.name}
      />
      <p className="deadline">
        Submission deadline <strong>{moment(r.deadline, c.zone)}</strong>
      </p>
      <Fold title="Edit deadline">
        <Form action="assessmentDeadline" submit="Save deadline">
          <Hidden name="assessmentId" value={r.id} />
          <Field
            label={"Submission deadline (" + c.zone + ")"}
            name="deadline"
            type="datetime-local"
            defaultValue={deadlineInput(r.deadline, c.zone)}
          />
        </Form>
      </Fold>
      <SectionTabs
        label="Assessment"
        tabs={["Submissions", "Bulk grade import"]}
      >
        <Section title="Submissions and grades">
          <Ledger
            headers={["Student", "Receipt", "File", "Grade"]}
            rows={roster.rows.map((s) => {
              const sub = s.submissions[0];
              return [
                <Link href={"/desk/students/" + s.id + "#marksheet"}>
                  {s.account.name}
                  <small>{studentCode(s)}</small>
                </Link>,
                sub ? (
                  <>
                    <Tag active={sub.late}>{sub.late ? "Late" : "On time"}</Tag>
                    <small>
                      {moment(sub.received, c.zone)} · v{sub.revision}
                    </small>
                  </>
                ) : (
                  "Awaiting submission"
                ),
                sub ? (
                  <SubmissionFile
                    id={sub.id}
                    filename={sub.filename}
                    revision={sub.revision}
                  />
                ) : (
                  "—"
                ),
                sub ? (
                  <Fold
                    title={
                      sub.grade == null
                        ? "Enter grade"
                        : sub.grade + " · " + band(sub.grade)
                    }
                  >
                    <Form action="grade" submit="Save grade">
                      <Hidden name="submissionId" value={sub.id} />
                      <Hidden name="revision" value={sub.revision} />
                      <Field
                        label={"Grade for " + s.account.name}
                        name="grade"
                        type="number"
                        min="0"
                        max="100"
                        defaultValue={sub.grade ?? ""}
                      />
                    </Form>
                  </Fold>
                ) : (
                  "Pending"
                ),
              ];
            })}
          />
          <Pagination info={roster.info} label="Roster" />
        </Section>
        <div className="grade-import">
          <Section title="Start with the assessment roster">
            <p>
              {roster.info.total
                ? `Both files include the names and IDs of all ${roster.info.total} ${roster.info.total === 1 ? "student" : "students"} on this assessment’s roster. The grade column is blank for you to fill in.`
                : "This assessment has no students on its roster yet. Both files contain column headings only."}
            </p>
            <div className="actions roster-downloads">
              <Button asChild>
                <a href={"/api/templates/" + id} download>
                  <Download size={16} aria-hidden="true" /> Download roster as CSV
                </a>
              </Button>
              <Button asChild variant="secondary">
                <a href={"/api/templates/" + id + "?format=xlsx"} download>
                  <Download size={16} aria-hidden="true" /> Download roster as Excel
                </a>
              </Button>
            </div>
          </Section>
          <Section
            title="Upload your completed roster"
            detail="Enter whole-number grades from 0 to 100. Leave a grade blank to keep its current value. You can review the changes before confirming."
          >
            <ImportForm id={id} />
          </Section>
        </div>
      </SectionTabs>
    </>
  );
}
