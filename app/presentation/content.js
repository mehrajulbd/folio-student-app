export const chapters = [
  { slug: "rules", title: "Business rules", summary: "What happens at the deadline, on a payment retry and after a grade changes." },
  { slug: "scope", title: "Scope decisions", summary: "Where the registry’s responsibility ends, and what that means for the reviewer." },
  { slug: "schema", title: "Database design", summary: "Follow the relationships, then inspect every model, field and constraint." },
  { slug: "ai", title: "How I used AI", summary: "From interpreting the brief to revising the reviewer’s first five minutes." },
];

export const rules = [
  {
    title: "Identity and enrolment",
    rows: [
      ["Two students share a name", "Each account has a unique, normalized email. The student ID combines entry year with a database sequence and survives a transfer."],
      ["A student changes programme", "Keep the original charge and payments. Open a transfer case for the fee difference. Resolve it before another programme transfer."],
      ["A student leaves active study", "Deferred, withdrawn and completed students keep their history, fees and released results. Only enrolled students can submit to their current batch’s offerings."],
      ["Someone needs more access", "Admins manage institutional settings, catalogue and staff. Registry staff operate records and grades. Students can access their own work and published results."],
    ],
  },
  {
    title: "Fees and reconciliation",
    rows: [
      ["The tuition rate changes", "Enrolment copies the programme fee and due date onto the charge. New defaults apply to future charges. An admin can revise an existing due date with a recorded reason."],
      ["A fee is due today", "An unpaid balance becomes overdue the following calendar day in the institution’s timezone. Credit on a different charge stays separate."],
      ["A payment is retried", "The same charge, reference, date and amount return the original receipt. A conflicting reuse of the reference is rejected. Zero, negative and future-dated payments are rejected."],
      ["A student pays too little or too much", "A partial payment leaves a balance. Excess becomes credit. Staff can move up to the available credit and receiving balance between the same student’s charges. Both entries commit together."],
      ["Currencies use different precision", "Amounts use integer minor units. JPY accepts whole units, USD two decimal places and KWD three. Creating a programme locks the registry currency."],
      ["Credit changes during a refund review", "Approval rechecks the available credit. An admin records the financial decision and reason. Staff can close a transfer without posting a financial change."],
    ],
  },
  {
    title: "Coursework and deadlines",
    rows: [
      ["The upload completes at the cutoff", "The server marks a first submission late at the exact deadline. Replacements close at that instant. A valid earlier replacement increments the revision and clears its draft grade."],
      ["The replacement file is invalid", "A PDF or DOCX must pass extension, structure and size checks, up to 3 MiB. A rejected replacement preserves the previous file and receipt."],
      ["A deadline falls in a clock change", "Deadlines store an instant. The editor rejects local times that occur twice or are skipped during a daylight-saving change."],
    ],
  },
  {
    title: "Grading and release",
    rows: [
      ["A marker has an older file open", "Saving a grade checks the submission revision. If the file changed, the marker must review the current version."],
      ["A student earns zero", "A zero is Fail. An ungraded item is Pending. Whole-number grades use four bands: 0–39 Fail, 40–59 Pass, 60–69 Merit and 70–100 Distinction."],
      ["A roster import is incomplete", "Blank CSV or Excel cells preserve existing grades. Duplicate or unknown IDs, invalid grades and grades without submissions produce row errors. Confirmation checks the preview is current before applying changes together."],
      ["A grade changes after publication", "Staff can publish once at least one grade exists. Pending items can appear in the snapshot. Students see corrections after republication. Withholding removes access on their next request."],
    ],
  },
];

export const boundaries = [
  ["Money movement", "Staff record payments, issue receipts and reconcile credit.", "Banks or payment providers collect funds and execute refunds outside the app."],
  ["File storage and history", "PostgreSQL holds one current PDF or DOCX per student and assessment, with its revision and receipt.", "Large media, object storage and an archive of earlier file versions are outside this delivery."],
  ["Offline access", "The installed student portal can display a generic offline page.", "Private records and uploads require a connection. Coursework is received when the server accepts it."],
  ["Institution and currency", "One registry has one institutional timezone and one accounting currency.", "Multiple institutions in one workspace and exchange-rate accounting are outside the model."],
];

export const process = [
  ["Interpret the brief", "I used Codex to discuss what each role needed to accomplish. I chose one student record as the thread connecting enrolment, fees, coursework and results.", "The product brief and the three role-specific workspaces."],
  ["Discover edge cases", "I asked what would happen if a cashier retried a payment, a file arrived at the exact deadline, or a student earned zero. I turned those questions into expected outcomes before using AI to implement them.", "The decision log, deadline tests and grade-boundary tests."],
  ["Plan the application", "I mapped each decision to a place where a reviewer could observe it. Fees needed a ledger, coursework needed a revision and results needed an explicit release step.", "Signed entries, a unique submission per student and assessment, and a published marksheet snapshot."],
  ["Implement complete workflows", "I used Codex across the Prisma models, server rules and forms so that an action in one role had a visible consequence in another. Saving a draft and publishing it became separate staff actions.", "A student can submit a file, staff can grade it, and the student can open the released result."],
  ["Refine the interface", "I used frontend-design skills to work through the same tasks on a staff desktop and a student phone. I focused on labelled mobile rows, visible focus and keeping the next submission easy to find.", "The registry’s aligned ledgers, mobile layouts and submission receipts."],
  ["Design the reviewer setup", "I wanted someone opening a fresh install to encounter a meaningful decision quickly. I used AI to turn the seed into a guided setup with currency, sample counts and a preview.", "The default seed gives Maya an overdue balance, Eli credit to move and Noor a draft correction to compare."],
  ["Revise for flexibility", "I revisited the defaults for reviewers who want an empty registry, a smaller cohort or a different currency. I kept the full demonstration reproducible and made destructive resets explicit.", "Configurable counts, currency-aware amounts and administrator-confirmed reseeding."],
  ["Verify the decisions", "I used focused rule tests for precise boundaries and browser walkthroughs for actions that cross roles. The expected result lives alongside the steps so a reviewer can check it independently.", "Unit checks for cutoff and currency precision, plus a walkthrough that compares a staff draft with a student’s released marksheet."],
];
