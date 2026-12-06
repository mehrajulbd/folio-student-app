import { readFile } from "node:fs/promises";
import path from "node:path";

const domains = [
  ["Identity and setup", {
    Account: "A sign-in identity with a unique email and a role.",
    Session: "An expiring token digest belonging to an account.",
    Settings: "Registry-wide currency, timezone, due-date defaults and setup state.",
    DemoFixture: "A key-only table reserved for demo fixture bookkeeping.",
  }],
  ["Enrolment and catalogue", {
    Student: "Connects an account to a batch and holds its published marksheet snapshot.",
    Programme: "The default tuition amount and the parent of its batches.",
    Batch: "A programme cohort identified by name and academic year.",
    Course: "A catalogue course that can be offered to several batches.",
    Offering: "Pairs one course with one batch. Each pair is unique.",
  }],
  ["Coursework and results", {
    Assessment: "A titled piece of work with a deadline for one offering.",
    Submission: "The current file, receipt, revision and optional draft grade.",
  }],
  ["Student finance", {
    Charge: "An assigned amount and due date for one student.",
    Entry: "A signed movement on a charge. Payment entries also retain the payer’s receipt name.",
    Review: "A decision trail linked to a student. The optional chargeId is an application reference without a database foreign key.",
  }],
];

const relationships = [
  ["Account", "zero or one student profile · many sessions"],
  ["Programme", "many batches"],
  ["Batch", "many students · many offerings"],
  ["Course", "many offerings"],
  ["Offering", "many assessments"],
  ["Assessment", "many submissions"],
  ["Student", "many submissions · many charges · many review cases"],
  ["Charge", "many ledger entries"],
];

export async function Schema() {
  // Render the actual schema declarations so field lists and constraints stay in sync.
  const source = await readFile(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");
  const declarations = [...source.matchAll(/^(model|enum) (\w+) \{\n([\s\S]*?)^\}/gm)];
  const fields = new Map(declarations.map(([, , name, body]) => [name, body.trimEnd()]));
  return (
    <>
      <section className="chapter-section">
        <h2>Relationship map</h2>
        <p>Read each row from parent to related records. Offering joins a course to a batch. Submission joins a student to an assessment.</p>
        <dl className="relationship-map">{relationships.map(([parent, children]) => (
          <div key={parent}><dt>{parent}</dt><dd>{children}</dd></div>
        ))}</dl>
      </section>
      <section className="chapter-section">
        <h2>Model reference</h2>
        <p>Open a model for its exact Prisma declaration, including keys, defaults, indexes and relations. A question mark marks an optional field. Square brackets mark a collection of related records.</p>
        {domains.map(([domain, models]) => (
          <div className="model-group" key={domain}>
            <h3>{domain}</h3>
            {Object.entries(models).map(([name, purpose]) => (
              <details key={name}>
                <summary><strong>{name}</strong><span>{purpose}</span></summary>
                <pre tabIndex={0} aria-label={name + " schema"}><code>{'model ' + name + ' {\n' + fields.get(name) + '\n}'}</code></pre>
              </details>
            ))}
          </div>
        ))}
        <h3 className="enum-title">Enumerated values</h3>
        <dl className="relationship-map">{declarations.filter(([ , kind]) => kind === "enum").map(([, , name, body]) => (
          <div key={name}><dt>{name}</dt><dd>{body.trim().split(/\s+/).join(" · ")}</dd></div>
        ))}</dl>
      </section>
    </>
  );
}
