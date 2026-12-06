import { Form } from "./forms";
import { Field, Hidden, Select } from "./ui";
import { statuses } from "@/lib/academic.mjs";
import { BatchFields } from "./batch-fields";
export function StudentPasswordField({ label }) {
  return (
    <Field
      label={label + " (6+ characters, including a number)"}
      name="password"
      type="password"
      minLength={6}
      maxLength={128}
      pattern=".*[0-9].*"
      autoComplete="new-password"
    />
  );
}
export function StudentForm({ student: s, batches }) {
  if (!batches.length)
    return (
      <p>
        Create a programme and batch in Settings before enrolling a student.
      </p>
    );
  return (
    <Form
      action="student"
      submit={s ? "Save student" : "Create student"}
      className="grid-form"
    >
      {s && <Hidden name="studentId" value={s.id} />}
      <Field
        label="Full name"
        name="name"
        defaultValue={s?.account.name}
        maxLength={160}
      />
      <Field
        label="Email address"
        type="email"
        name="email"
        defaultValue={s?.account.email}
      />
      <Field
        label="Date of birth"
        type="date"
        name="birthDate"
        defaultValue={s?.birthDate}
      />
      <Select
        label="Enrolment status"
        name="status"
        options={statuses.map((x) => [x, x])}
        value={s?.status}
      />
      <BatchFields batches={batches} initialBatchId={s?.batchId} />
      {!s && <StudentPasswordField label="Initial sign-in password" />}
    </Form>
  );
}
