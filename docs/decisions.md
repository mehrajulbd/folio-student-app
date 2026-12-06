# Product decisions and edge cases

The four workflows share a student record. Start at **Overview** for exceptions, **Students** for an individual, and **Assessments** for a cohort. The student portal only exposes that account’s own submissions and released marksheet.

| Decision | Rule | Where to see it |
| --- | --- | --- |
| Identity | A database sequence plus admission year produces a stable ID. Names may repeat. Email is unique after normalization. | Enrol a student, then search by the displayed ID. |
| Access | Admin manages rules and catalogue, Registry Staff operates the register, and each Student has a private portal. Session cookies hold a random token. PostgreSQL stores its digest and expiry, and scrypt protects passwords. | Use the login presets. Staff cannot approve a refund. Students cannot retrieve another student’s file. |
| Academic structure | A programme has batches with academic years. Course offerings attach a course to a batch. Enrolled students in that batch may submit. Deferred, Withdrawn and Completed records retain history, financial obligations and released results. | Settings → Course offerings. Iris, Leo and Ada illustrate the three inactive statuses. |
| Fee assignment | Enrolment snapshots the programme’s fee and a calendar due date. Later fee or due-rule edits affect future assignments. An admin can change an individual due date with a recorded reason. The currency locks after the first programme fee. | Edit the default fee, then compare a new enrolment with an existing charge. |
| Overdue | Positive balance on a charge becomes overdue the day after its due date in the institutional timezone. Other students’ credits never cancel it out. | Maya is overdue. Ada has an outstanding fee due today at seed time. |
| Payments | Amounts use integer minor units with ISO currency precision. Accept partial and excess payments. Reject zero, negative and future-dated payments. Repeating the same reference and details on a charge is idempotent. Conflicting details are rejected. | Open Maya and record a partial payment. Retry the same reference. |
| Credits | Negative charge balances appear as available credit. Registry staff can move credit to a later charge for the same student. Both ledger entries share a reference and commit together. | Eli has excess tuition credit and an unpaid materials charge. |
| Reconciliation | Transfers preserve the existing charge and create a case. Staff may close a transfer without changing money. Admin approval posts a fee adjustment or records an externally completed refund. Each decision keeps its author and reason. | Resolve Iris’s transfer or request a refund from Eli’s tuition. |
| Uploads | The server timestamps a complete upload. Before the deadline, replacement increments the revision and clears any draft grade on that work. The previous receipt survives a failed replacement. At the exact cutoff a first upload is late and replacements close. | Maya can upload to Portfolio study. Eli has a late Typography critique and a version-two Portfolio study. |
| Files | PDF and DOCX, up to 3 MiB. Check file structure and extension. Store bytes transactionally in PostgreSQL with protected download routes. The assessment-sized limit keeps local and serverless storage behavior identical. | Download a receipt file or try an invalid replacement. |
| Grades | Whole numbers from 0–100. Below 40 is Fail, 40–59 Pass, 60–69 Merit, and 70–100 Distinction. A missing grade is Pending. Only a submitted assessment can be graded. | Noor has both a legitimate zero and a pending assessment. |
| CSV entry | Export a per-assessment roster. Empty cells preserve current grades. Duplicate IDs, unknown students, out-of-range marks and grades without submissions produce row errors. Confirm the validated preview to apply all changes together. | Assessments → Portfolio study → Bulk grade import. |
| Release | Publish a snapshot of all grades for one student. An incomplete marksheet is valid. Draft corrections stay private until republished. Withholding immediately removes access on subsequent requests. | Noor sees 65 in Typography critique while staff see 72. Republish, then withhold. |
| Time and installation | Deadlines store instants, with institutional timezone displayed. Ambiguous or nonexistent local times at daylight-saving changes are rejected. The PWA caches only a generic offline page. Uploads require an online receipt. | Student → Install app. Automated tests cover the exact cutoff, DST and offline fallback. |

## Data model

Account → Student → Batch → Programme. Batch + Course → Offering → Assessment. Student + Assessment → one current Submission with an optional draft grade. Student → published marksheet snapshot. Student → Charge → signed ledger entries. A review case records the reason and author of a financial decision.

## Scope

This registry records incoming payments and externally completed refunds. Actual money movement happens outside the application. Files stay in PostgreSQL for atomic replacement and simple reviewer setup. Larger deployments could move file bytes to private object storage. Demo records use fictional identities and a shared, locally generated reviewer password.
