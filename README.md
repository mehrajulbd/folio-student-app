# Folio Registry

Folio Registry connects enrolment, fees, coursework and published results in a single student record. It uses Next.js App Router, React, Prisma and PostgreSQL.

> **Try it live, no setup needed.** A demo deployment is running at **[folio-student.vercel.app](https://folio-student.vercel.app/login)**. On the sign-in screen, pick a demo account. The email and password fill in automatically, so you can go straight to the [reviewer walkthrough](#three-minute-reviewer-walkthrough). The [reviewer presentation](https://folio-student.vercel.app/presentation) is live too.
>
> The live demo is shared, so other visitors may have changed records. To get a clean copy you control, run it locally with the quick start below.

## Quick start

To run your own copy: with **Node.js 22.13+** and **Docker Compose** running, open a terminal in the folder containing `package.json`. These commands work in PowerShell, macOS and Linux.

```sh
node scripts/configure.mjs
docker compose up --build
```

When the app prints **Ready**, leave it running. In a second terminal in the same folder, load the default reviewer data.

```sh
docker compose exec app npm run seed:demo
```

Open [Folio Registry](http://localhost:3000). The default demo includes **72 students, 24 programmes, 23 staff accounts**, tuition charges, payments and sample grades. Running the seed command again preserves your edits.

**Prefer to seed through the UI?** After **Ready**, open the app and sign in as **Admin**. The setup wizard lets you choose the currency and record counts. Keep USD and the default counts for the walkthrough. Existing installations can use **Settings → Database → Configure seed** to replace sample data. For a local PostgreSQL installation, see [Setup without Docker](#setup-without-docker).

## Three-minute reviewer walkthrough

Start with the default USD demo. On the sign-in screen, select a demo account and then **Sign in**. For this walkthrough, use **Registry staff** in one window and **Student · Noor** in a private window so both sessions stay open.

| Step | Try it | What you should see |
| --- | --- | --- |
| 1. Compare Noor’s marks | As staff, open **Students → Noor Ali → Marksheet**. Find **Typography critique**. | **Staff grade** shows **72 · Distinction**. **Student sees** shows **65 · update pending**. |
| 2. Check the student view | As Noor, open **My results**. | Typography critique is **65 · Merit**, Portfolio study is **0 · Fail**, and Research reflection is **Pending**. |
| 3. Release the correction | In the staff window, select **Republish marksheet**. Refresh Noor’s results in the private window. | Typography critique changes to **72 · Distinction**. The zero and the pending result retain their meanings. |
| 4. Collect a partial payment | As staff, open **Fees**, select **Maya Chen** and her tuition charge, enter **50**, and select **Record payment and issue receipt**. Open **Students → Maya Chen → Fees** to check her ledger. | Her **USD 750** balance falls to **USD 700**. The printable receipt shows **USD 50**, a receipt number and a payment reference. |

![Noor’s marksheet before republication, showing a released 65, a zero and a pending result](docs/screenshots/marksheet.png)

The reviewer presentation ([local](http://localhost:3000/presentation) · [live](https://folio-student.vercel.app/presentation)) explains the business rules, schema and development decisions. Open it from sign-in or the staff sidebar.

## Explore the other workflows

Use **Sign out** to switch accounts. Each demo preset fills the credentials for that role. The examples below work with the default seed.

| Sign in as | Try this | What to look for |
| --- | --- | --- |
| **Admin** | Open **Students**, search for **Iris Park**, then clear the search and browse to the next page. Try **Enrol student** to add a record. | Iris is deferred. A newly enrolled student gets a student ID, batch and tuition charge. |
| **Registry staff** | Open **Students → Eli Morgan → Fees**. Apply **30** of his tuition credit to **Studio materials**. | Tuition credit falls from USD 100 to **USD 70**, and the materials balance falls from USD 150 to **USD 120**. |
| **Admin** | Open **Reconciliation → Open cases**. Open a case, choose **Review case**, enter a decision and reason, then select **Record decision**. | The case moves to **Decision history** with its reviewer and reason. Approving a financial adjustment also updates the student ledger. |
| **Student · Maya** | Open **My assessments → Portfolio study → Submit coursework**. Upload a PDF or DOCX under 3 MiB. Replace it once before the deadline. | The receipt shows the filename, time and revision. The second upload is revision 2. |
| **Registry staff**, then **Student · Maya** | In **Assessments → Portfolio study**, save a grade of **70** for Maya’s submission. Open **Students → Maya Chen → Marksheet** and select **Publish marksheet**. Sign in as Maya and open **My results**. | Maya sees **70 · Distinction**. Ungraded work appears as **Pending**. |

![Admin overview after setup showing 72 students, 24 programmes and fee totals](docs/screenshots/overview.png)



<details>
<summary>More features to review</summary>

- **Bulk grading.** As staff, open **Assessments → Portfolio study → Bulk grade import**. Download the CSV or Excel roster, change a grade for a student who has submitted, upload it, preview the change and confirm. Publication is a separate action.
- **Course catalogue and rules.** As admin, open **Settings** to manage staff, programmes, batches, courses and offerings. Change the default due days, then enrol a student to see the new rule on their charge.
- **Pagination.** As **Student · Asha**, browse multiple pages in **My assessments** and **My results**. As staff, open Asha Sen’s record to page through charges and payments.
- **Mobile and offline.** As a student, open **Install app** for platform-specific steps. After the portal registers its service worker on localhost or HTTPS, going offline and refreshing a student page displays the offline screen.

For exact rules on transfers, refunds, deadlines, files and grade release, see [Product decisions and edge cases](docs/decisions.md).

</details>

## Setup without Docker

1. **Install Node.js and start PostgreSQL.** Install Node.js 22.13 or later, then run `node --version` in a new terminal to check the installation. [Node.js installer](https://nodejs.org/en/download)

   | Your system | Install and start PostgreSQL |
   | --- | --- |
   | macOS with Homebrew | Run `brew install postgresql@16`, then `brew services start postgresql@16`. |
   | Ubuntu | Run `sudo apt update`, then `sudo apt install postgresql postgresql-client`, then `sudo service postgresql start`. |
   | Windows | Run the PostgreSQL installer with **PostgreSQL Server** and **Command Line Tools** selected. Remember the administrator password and accept port `5432`. In **Services**, check that the PostgreSQL service shows **Running**. |

   Other platforms can use the [PostgreSQL installation guide for their operating system](https://www.postgresql.org/download/).

2. **Install the app dependencies.** In the project terminal, run:

   ```sh
   npm ci
   ```

3. **Generate the local configuration.** Run:

   ```sh
   node scripts/configure.mjs
   ```

   Open the generated `.env` in your editor. The helper sets up demo sign-in and generates a `POSTGRES_PASSWORD`. You’ll use that value in the next step.

4. **Create the local database.** Open a PostgreSQL administrator session using the instruction for your system.

   | Your system | How to open the PostgreSQL prompt |
   | --- | --- |
   | macOS with Homebrew | Run `"$(brew --prefix postgresql@16)/bin/psql" -d postgres`. |
   | Ubuntu | Run `sudo -u postgres psql`. |
   | Windows | Open **SQL Shell (psql)** from the Start menu. Press Enter to accept the defaults for server, database, port and username, then enter the administrator password you chose during installation. |

   On a Mac, a prompt ending in `%` usually means you are in Terminal’s shell. After opening `psql`, look for `postgres=#` or `postgres=>`. First enter `\conninfo` and press **Return**. It should identify the database, user and port you connected to.

   At the PostgreSQL prompt, enter **one row at a time** and press **Return**. Wait for each result before entering the next row.

   | Enter | What you should see |
   | --- | --- |
   | `CREATE ROLE registry LOGIN;` | `CREATE ROLE` confirms success. Enter `\du registry` to see the role. |
   | `\password registry` | Two password prompts. Enter the value of `POSTGRES_PASSWORD` from `.env` at each one. The characters stay hidden while you type or paste. |
   | `CREATE DATABASE registry OWNER registry;` | `CREATE DATABASE` confirms success. Enter `\l registry` to see the database and its owner. |
   | `\q` | You return to your regular terminal prompt, ready for step 5. |

   If the prompt changes to `postgres-#` or `postgres->`, PostgreSQL is waiting for the rest of a SQL statement. For a missing terminator, enter `;` and press **Return**. To discard an unfinished statement, press **Ctrl+C**. Backslash commands such as `\conninfo` run as soon as you press **Return**. [PostgreSQL prompt reference](https://www.postgresql.org/docs/16/app-psql.html#APP-PSQL-PROMPTING)

   The generated `DATABASE_URL` and `DIRECT_URL` already match this database on port `5432`. If your server listens on another port, update the port in both URLs.

5. **Create the tables and first administrator.** Back in the **project terminal**, run:

   ```sh
   npm run setup
   ```

   On a fresh database, wait for **Sign in as the administrator to finish registry setup**. If a previous attempt stopped after applying migrations, you can safely run `npm run setup` again. It applies any remaining migrations and creates the administrator if the registry is still empty.

6. **Start the app.** Run:

   ```sh
   npm run dev
   ```

   Keep this terminal open and open the **Local** URL it prints (usually [localhost:3000](http://localhost:3000)). For the default reviewer data, run `npm run seed:demo` in a second project terminal. For custom counts and currency, open the app and follow the [UI setup](#seed-through-the-ui).

## Seed through the UI

1. On the sign-in screen, select **Admin** under **Demo accounts**, then **Sign in**. The preset fills both fields.
2. Choose your currency. Keep **USD** to match the examples below.
3. Select **Continue**. Leave the sliders at **24 courses, 72 students and 23 staff accounts** for the full walkthrough. Smaller counts and an empty registry are also supported.
4. Select **Review setup → Create registry**. The overview should show **72 registered students** and **24 programmes**. Sample deadlines and due dates are relative to the day you create the registry.

![First sign-in showing the Admin demo account button beneath the credentials](docs/screenshots/sign-in.png)

![Setup with the default sliders at 24 courses, 72 students and 23 staff accounts](docs/screenshots/setup.png)

## Environment variables

Run `node scripts/configure.mjs` to create the local demo configuration. It preserves an existing `.env`. The [example configuration](.env.example) lists the keys with placeholders for credentials.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection used by the app. Compose sets the host to its database service. |
| `DIRECT_URL` | Connection used for Prisma migrations. Point it at the same database and schema as the app. |
| `POSTGRES_PASSWORD` | Generated password for the local `registry` database role. Compose uses it automatically. |
| `DEMO_MODE` | The setup helper selects `true` for local reviewer presets. Use `false` for a private installation. |
| `DEMO_PASSWORD` | Generated demo account password. Keep the same value across seed runs and app restarts. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial administrator credentials for private mode. Use a password of at least 12 characters. |
| `REGISTRY_CURRENCY` | Initial accounting currency. The default is `USD`. |
| `REGISTRY_TIMEZONE` | Institutional timezone for due dates and deadlines. The default is `UTC`. |

## Stop or repeat the review

Press **Ctrl+C** in the terminal running Compose or the dev server. Running the same startup command again keeps your records.

To repeat the walkthrough, sign in as **Admin** and open **Settings → Database**.

| Action | Result |
| --- | --- |
| **Configure seed** | Choose new counts and currency, review them, then type `RESEED` to replace operational records. Use the full default counts to restore every example above. |
| **Clear database** | Type `CLEAR` to remove operational records, uploads, other accounts and sessions. The signed-in administrator keeps access to the empty workspace. |

For a **fresh Docker installation**, stop the launcher, run `docker compose down -v` in this project folder, then run the launcher again. This deletes the project’s PostgreSQL volume, including the administrator and migration history. The next launch returns to the first sign-in and setup wizard.

<details>
<summary>Automated tests and deployment notes</summary>

The app uses Next.js App Router, React, Prisma and PostgreSQL. With Node.js dependencies installed, run `npm test` for the rule tests. To run the full browser walkthrough, point `DATABASE_URL` and `DIRECT_URL` at a local PostgreSQL database whose role can create schemas, then run:

```sh
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite creates and removes its own test schema. You can set `CHROME_PATH` to use an existing Chrome executable.

For a private deployment, set `DEMO_MODE=false` and supply `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) before the first setup. Demo presets use the locally generated `DEMO_PASSWORD` when demo mode is enabled. `REGISTRY_CURRENCY` and `REGISTRY_TIMEZONE` provide the initial currency and institutional timezone.

For Vercel with Supabase, point both database URLs at the same private registry schema. Use the pooled connection for `DATABASE_URL` and a migration-compatible direct or session connection for `DIRECT_URL`. Run `npm run setup` once for a new environment, `npm run db:migrate` on subsequent releases, and `npm run build` for the app. The step-by-step guide is in [docs/deploy-vercel-supabase.md](docs/deploy-vercel-supabase.md), and the connection-string formats are in [`.env.supabase.example`](.env.supabase.example).

</details>

## How I used AI to build Folio Registry

I used Codex throughout the project. I set the product direction and acceptance criteria, used AI to explore alternatives and implement the workflows, and revised the experience around what a reviewer could actually observe.

| Stage | How I used AI and what I decided |
| --- | --- |
| 1. Interpret the assignment | I discussed the work from each role’s perspective. I chose a single student record that an administrator, staff member and student could follow from enrolment through grade release. [Product brief](PRODUCT.md) |
| 2. Discover edge cases | I used questions with concrete outcomes to pin down ambiguous rules. What if a payment is retried? What if an upload finishes at the deadline? What if the grade is zero? Those became a reusable receipt, a late first submission and a genuine failing grade. [Decision log](docs/decisions.md) |
| 3. Plan the data model | I worked through which values could change and which had to survive later edits. Enrolment copies the tuition amount, ledger entries record movements, and publication takes a snapshot of the marksheet. [Prisma schema](prisma/schema.prisma) |
| 4. Implement across roles | I used Codex to connect database changes, server-side rules and forms into complete workflows. One acceptance case starts with a student upload, continues through staff grading and ends with the student seeing the published mark. [Browser walkthrough](tests/browser/registry.spec.js) |
| 5. Improve the UI | I used frontend-design skills to refine the dense staff ledger, labelled mobile rows and keyboard focus. I kept the student portal centred on the next submission and the receipt after upload. [Interface decisions](DESIGN.md) |
| 6. Design the automatic seeder | I wanted the reviewer’s first session to demonstrate real decisions. I used AI to build a setup wizard and named examples, including Eli’s excess credit and Noor’s published 65 alongside a draft 72. [Sample registry generator](prisma/generate-registry.mjs) |
| 7. Revise for flexibility | I revisited assumptions about demo size and currency. A reviewer can start empty, choose a smaller sample or recreate the full walkthrough. Reseeding requires an explicit confirmation. [Setup rules](lib/registry-setup.mjs) |
| 8. Verify and document | I used rule tests for precise boundaries and browser tests with PostgreSQL and separate role sessions for the full workflows. I used the same cases in the README so reviewers could reproduce the expected results. [Rule tests](tests/rules.test.mjs) · [Browser tests](tests/browser) |

