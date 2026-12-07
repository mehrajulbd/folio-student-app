# Deploying to Vercel with Supabase

This guide deploys Folio Registry to **Vercel** (the Next.js app) with **Supabase** (PostgreSQL). It doesn't need any code changes. The values you'll fill in are in [`.env.supabase.example`](../.env.supabase.example).

**How it fits together**

- The app talks to Supabase through Prisma. Runtime queries go through the **transaction pooler** (port 6543); migrations go through the **session pooler** (port 5432).
- All tables live in a private `registry` schema. Supabase automatically exposes the `public` schema through its REST API, and keeping the tables out of it keeps password hashes and sessions off that API.
- Vercel only builds and runs the app. You run migrations and the first seed **from your own machine**.

---

## 1. Prepare your machine

You need **Node.js 22.13 or newer** (`node -v`). From the project folder:

```bash
npm ci
```

## 2. Create the Supabase project

1. In [supabase.com](https://supabase.com), create a project and pick a **region** close to your users. Write the region down; Vercel will use the same one in step 6.
2. Set a strong **database password** and save it somewhere safe.
3. Wait until the project shows as healthy.

## 3. Build the two connection strings

In Supabase, click **Connect**, open the **ORMs** tab or the connection string list, and note:

- **Project ref**: the `postgres.<PROJECT_REF>` part of the user name
- **Pooler host**: something like `aws-0-<region>.pooler.supabase.com`

Copy the example file and fill it in:

```bash
cp .env.supabase.example .env.supabase
```

| Variable | Pooler | Port | Required query string |
| --- | --- | --- | --- |
| `DATABASE_URL` | Transaction | `6543` | `?pgbouncer=true&connection_limit=1&schema=registry` |
| `DIRECT_URL` | Session | `5432` | `?schema=registry` |

- **URL-encode the password** if it contains special characters (`@` → `%40`, `#` → `%23`, `/` → `%2F`, `:` → `%3A`).
- Don't use the direct `db.<PROJECT_REF>.supabase.co` host for `DIRECT_URL`. It's IPv6-only, and many home networks and CI runners can't reach it.
- `.env.supabase` is git-ignored. Never commit it.

## 4. Choose the first administrator

In `.env.supabase`, set:

```
DEMO_MODE=false
ADMIN_EMAIL=you@yourschool.edu
ADMIN_PASSWORD=<at least 12 characters>
```

Also check `REGISTRY_CURRENCY` (for example `USD`, `BDT`) and `REGISTRY_TIMEZONE` (an IANA name such as `Asia/Dhaka`). These are only the starting values; you can change them later in the app.

> **Demo deployment instead?** Set `DEMO_MODE=true` and `DEMO_PASSWORD` (12+ characters), leave the admin fields empty, and add `DEMO_MODE` and `DEMO_PASSWORD` to Vercel in step 6. Run `npm run seed:demo` after step 5 to load the demo records.

## 5. Create the schema and seed the database

Load the Supabase values into your shell and run setup. Shell variables take priority over the local Docker `.env`, so that file is left alone.

```bash
set -a; . ./.env.supabase; set +a
```

```bash
npm run setup
```

This runs `prisma generate`, `prisma migrate deploy` (which creates the `registry` schema and all tables), and the seed, which creates the administrator.

Check that it worked:

```bash
npx prisma migrate status
```

You should see `Database schema is up to date!` and the datasource listed as `schema "registry"`. In Supabase → **Table Editor**, switch the schema dropdown to `registry` to see the tables.

Close the terminal afterwards (or run `unset ADMIN_PASSWORD`) so the password doesn't stay in your shell.

## 6. Create the Vercel project

1. In [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository. Vercel detects Next.js automatically; leave the build command as `npm run build`.
2. **Settings → General → Node.js Version**: choose **22.x**.
3. **Function region**: the repo's [`vercel.json`](../vercel.json) pins functions to `hnd1` (Tokyo) to sit next to a Supabase project in `ap-northeast-1`. If your Supabase project is somewhere else, change `regions` to the matching Vercel region before deploying, for example `sin1` for `ap-southeast-1` (Singapore), `bom1` for `ap-south-1` (Mumbai), `iad1` for `us-east-1`, or `fra1` for `eu-central-1`. `vercel.json` overrides the dashboard setting.

   This matters a lot: registry setup runs hundreds of queries in one transaction, and with the database on another continent it goes past the 120-second limit and fails with `Unable to save. Try again.`
4. **Settings → Environment Variables**: add these for **Production** (and **Preview** if you want previews to work):

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the transaction-pooler URL (port 6543) |
   | `DIRECT_URL` | the session-pooler URL (port 5432) |
   | `DEMO_MODE` | `false` |
   | `REGISTRY_CURRENCY` | same as step 4 |
   | `REGISTRY_TIMEZONE` | same as step 4 |

   **Don't add** `ADMIN_EMAIL`, `ADMIN_PASSWORD` or `POSTGRES_PASSWORD`. They're only used for local setup and Docker.

   Preview deployments use the same database as production unless you give them their own Supabase project or branch.

## 7. Deploy and sign in

1. Trigger a deployment (push to the main branch, or **Deployments → Redeploy**).
2. Open the production URL. You'll be sent to `/login`.
3. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` and finish the setup wizard.

---

## Releasing schema changes later

Vercel does **not** run migrations. When a release includes a new folder in `prisma/migrations/`, apply it **before** (or right as) the new code goes live:

```bash
set -a; . ./.env.supabase; set +a
```

```bash
npm run db:migrate
```

Don't run `npm run setup` or `npm run db:seed` against production again unless you mean to re-seed.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `prepared statement "s0" already exists` | `DATABASE_URL` is missing `pgbouncer=true`. |
| `P1001: Can't reach database server` during setup | You're using the IPv6-only direct host, or the project is paused. Use the session pooler on port 5432 and check the project is active. |
| `Tenant or user not found` | The user name must be `postgres.<PROJECT_REF>`, not just `postgres`, when connecting through the pooler. |
| `P1000: Authentication failed` | Wrong password, or special characters that aren't URL-encoded. |
| Sign-in fails now and then with a transaction error | Sign-in uses a `Serializable` transaction. Check that `DATABASE_URL` points at port 6543 with `pgbouncer=true`. Retry once; repeated failures point to connection settings. |
| Setup (or reseed) returns 500 `Unable to save. Try again.`, and logs show `Registry action failed P2028` | The function region is far from Supabase, so the setup transaction runs past 120 s. Set `regions` in `vercel.json` to match the Supabase region and redeploy. Check the `x-vercel-id` response header: its last region code is where the function ran. |
| `Too many connections` | Keep `connection_limit=1` in `DATABASE_URL`. |
| Tables appear under `public` | One of the URLs is missing `schema=registry`. Fix both and run `npm run db:migrate` again. |
| First request after a quiet week is slow or fails | Free-tier Supabase projects pause when idle. Restore the project in the dashboard. |
| Upload rejected as too large | By design: one request is capped at 4 MB (Vercel's limit is 4.5 MB) and a submission file at 3 MB. |

## Limits worth knowing

- **Uploaded files are stored in PostgreSQL** (`Submission.content`). Supabase's free tier gives 500 MB of database space, so keep an eye on usage in Supabase → **Reports** if students upload often.
- **Sessions** are rows in the `Session` table that last 8 hours. Expired rows are ignored but not deleted; clearing them out now and then is optional.
