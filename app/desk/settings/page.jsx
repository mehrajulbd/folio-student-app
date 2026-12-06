import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/pagination";
import { queryPage, slicePage } from "@/lib/pagination.mjs";
import { redirect } from "next/navigation";
import { guard } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { config, batches, batchName } from "@/lib/views.mjs";
import { currencyDigits, money } from "@/lib/rules.mjs";
import {
  Head,
  Section,
  Fold,
  Hidden,
  Field,
  Select,
  Ledger,
} from "@/components/ui";
import { Form } from "@/components/forms";
import { BatchFields } from "@/components/batch-fields";
import { SectionTabs } from "@/components/section-tabs";
export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }) {
  const u = await guard();
  if (u.role !== "ADMIN") redirect("/desk");
  const pages = await searchParams;
  const [c, programmes, groups, courses, offerings, staff, studentCount] =
    await Promise.all([
      config(),
      db.programme.findMany({ orderBy: { id: "asc" } }),
      batches(),
      db.course.findMany({ orderBy: { id: "asc" } }),
      queryPage(
        db.offering,
        {
          orderBy: { id: "desc" },
          include: { course: true, batch: { include: { programme: true } } },
        },
        pages.offerings,
      ),
      queryPage(
        db.account,
        {
          where: { role: "STAFF" },
          select: { name: true, email: true },
          orderBy: { id: "desc" },
        },
        pages.staff,
      ),
      db.student.count(),
    ]);
  const programmePage = slicePage(programmes, pages.programmes);
  const batchPage = slicePage(groups, pages.batches);
  const coursePage = slicePage(courses, pages.courses);
  const pr = programmes.map((x) => [x.id, x.name]),
    co = courses.map((x) => [x.id, x.name]);
  function catalogue(type, fields, row) {
    return (
      <Form
        action="catalogue"
        submit={row ? "Save changes" : "Create " + type}
        reset={!row}
        className="grid-form"
      >
        <Hidden name="type" value={type} />
        {row && <Hidden name="record" value={row.id} />} {fields}
      </Form>
    );
  }
  const programme = (r) =>
    catalogue(
      "programme",
      <>
        <Field name="name" label="Programme name" defaultValue={r?.name} />
        <Field
          name="fee"
          label={"Default fee (" + c.currency + ")"}
          inputMode="decimal"
          defaultValue={
            r ? r.fee / 10 ** currencyDigits(c.currency) : undefined
          }
        />
      </>,
      r,
    );
  const batch = (r) =>
    catalogue(
      "batch",
      <>
        <Field label="Batch name" name="name" defaultValue={r?.name} />
        <Select
          label="Programme"
          name="programmeId"
          options={pr}
          value={r?.programmeId}
        />
        <Field
          label="Academic year"
          name="year"
          type="number"
          min="1900"
          max="2200"
          defaultValue={r?.year ?? new Date().getFullYear()}
        />
      </>,
      r,
    );
  const course = (r) =>
    catalogue(
      "course",
      <Field label="Course name" name="name" defaultValue={r?.name} />,
      r,
    );
  return (
    <>
      <Head
        title="Registry settings"
        sub="Manage institutional rules, staff accounts and the academic catalogue."
      />
      <SectionTabs
        label="Registry settings"
        tabs={[
          "Rules",
          "Staff",
          "Programmes",
          "Batches",
          "Courses",
          "Offerings",
          "Database",
        ]}
      >
        <Section
          title="Institutional rules"
          detail="Due days apply to new charges. Currency locks when the first programme fee is created."
        >
          <Form action="settings" submit="Save rules" className="grid-form">
            <Field
              label="ISO currency"
              name="currency"
              defaultValue={c.currency}
              readOnly={!!programmes.length}
              maxLength={3}
            />
            <Field label="IANA timezone" name="zone" defaultValue={c.zone} />
            <Field
              label="Default due days"
              name="dueDays"
              defaultValue={c.dueDays}
              type="number"
              min="0"
              max="365"
            />
          </Form>
        </Section>
        <Section title="Staff accounts">
          <Ledger
            headers={["Name", "Email address"]}
            rows={staff.rows.map((member) => [member.name, member.email])}
            empty="No staff accounts yet."
          />
          <Pagination info={staff.info} label="Staff" param="staff" />
          <Fold title="Add staff account">
            <Form
              action="createStaff"
              submit="Create staff account"
              className="grid-form"
              reset
            >
              <Field label="Full name" name="name" maxLength={160} />
              <Field
                label="Email address"
                type="email"
                name="email"
                maxLength={254}
              />
              <Field
                label="Staff password (12+ characters)"
                type="password"
                name="password"
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </Form>
          </Fold>
        </Section>
        <Section title="Programmes">
          {programmePage.rows.map((r) => (
            <Fold key={r.id} title={r.name + " · " + money(r.fee, c.currency)}>
              {programme(r)}
            </Fold>
          ))}
          <Pagination
            info={programmePage.info}
            label="Programmes"
            param="programmes"
          />
          <Fold title="Add programme">{programme()}</Fold>
        </Section>
        <Section title="Batches">
          {batchPage.rows.map((r) => (
            <Fold key={r.id} title={batchName(r)}>
              {batch(r)}
            </Fold>
          ))}
          <Pagination info={batchPage.info} label="Batches" param="batches" />
          {pr.length > 0 && <Fold title="Add batch">{batch()}</Fold>}
        </Section>
        <Section title="Courses">
          {coursePage.rows.map((r) => (
            <Fold key={r.id} title={r.name}>
              {course(r)}
            </Fold>
          ))}
          <Pagination info={coursePage.info} label="Courses" param="courses" />
          <Fold title="Add course">{course()}</Fold>
        </Section>
        <Section
          title="Course offerings"
          detail="All enrolled students in the selected batch can submit to its assessments."
        >
          <Ledger
            headers={["Course", "Batch"]}
            rows={offerings.rows.map((x) => [
              x.course.name,
              batchName(x.batch),
            ])}
          />
          <Pagination
            info={offerings.info}
            label="Course offerings"
            param="offerings"
          />
          {groups.length > 0 && co.length > 0 && (
            <Fold title="Add offering">
              {catalogue(
                "offering",
                <>
                  <Select label="Course" name="courseId" options={co} />
                  <BatchFields batches={groups} />
                </>,
              )}
            </Fold>
          )}
        </Section>
        <Section title="Database" detail="Manage the records in this registry.">
          {["clear", "reseed"].includes(pages.result) && (
            <p className="feedback" role="status">
              {pages.result === "clear"
                ? "Registry data cleared."
                : "Sample data generated."}
            </p>
          )}
          <div className="database-counts">
            <span>
              <strong>{courses.length}</strong> courses
            </span>
            <span>
              <strong>{studentCount}</strong> students
            </span>
            <span>
              <strong>{staff.info.total}</strong> staff accounts
            </span>
          </div>
          <div className="database-operation">
            <h3>Reset sample data</h3>
            <p>
              Replace the current records with a new seed. Choose the currency
              and the number of courses, students and staff.
            </p>
            <Button asChild variant="secondary">
              <Link href="/setup?mode=reseed">Configure seed</Link>
            </Button>
          </div>
          <div className="database-operation">
            <h3>Clear registry data</h3>
            <p>
              Permanently delete all other accounts, sessions, catalogue
              records, fees, coursework and results. Your administrator account
              stays signed in.
            </p>
            <Fold title="Clear database">
              <Form
                action="configureRegistry"
                submit="Permanently clear database"
                className="clear-registry"
                variant="secondary"
              >
                <Hidden name="mode" value="clear" />
                <Hidden name="revision" value={c.setupRevision} />
                <Field
                  label="Type CLEAR to confirm"
                  name="confirmation"
                  pattern="CLEAR"
                  autoComplete="off"
                  spellCheck="false"
                />
              </Form>
            </Fold>
          </div>
        </Section>
      </SectionTabs>
    </>
  );
}
