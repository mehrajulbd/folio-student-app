import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import net from "node:net";
const require = createRequire(import.meta.url);
const schema = "folio_test_" + randomBytes(6).toString("hex");
function scoped(key) {
  const u = new URL(process.env[key]);
  u.searchParams.set("schema", schema);
  return u.toString();
}
if (!process.env.DATABASE_URL || !process.env.DIRECT_URL)
  throw Error("Configure an isolated local database in .env first.");
for (const key of ["DATABASE_URL", "DIRECT_URL"])
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env[key]).hostname,
    )
  )
    throw Error("Walkthrough uses a local PostgreSQL database only.");
const port = await new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once("error", reject);
  s.listen(0, "127.0.0.1", () => {
    const p = s.address().port;
    s.close(() => resolve(p));
  });
});
const env = {
  ...process.env,
  DATABASE_URL: scoped("DATABASE_URL"),
  DIRECT_URL: scoped("DIRECT_URL"),
  DEMO_MODE: "true",
  DEMO_PASSWORD: randomBytes(20).toString("hex"),
  REGISTRY_CURRENCY: "USD",
  REGISTRY_TIMEZONE: "UTC",
  E2E_URL: "http://127.0.0.1:" + port,
};
const run = (args) => {
  const r = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (r.status !== 0) throw Error("Verification step failed: " + args[0]);
};
let server;
try {
  run([require.resolve("prisma/build/index.js"), "migrate", "deploy"]);
  run(["prisma/seed.mjs"]);
  server = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    { env, stdio: "inherit" },
  );
  let ready = false;
  for (let n = 0; n < 80; n++) {
    try {
      if ((await fetch(env.E2E_URL + "/login")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!ready)
    throw Error("Production server did not start. Run npm run build first.");
  run([require.resolve("@playwright/test/cli"), "test"]);
} finally {
  if (server) {
    const done = new Promise((r) => server.once("exit", r));
    if (server.exitCode === null) {
      server.kill("SIGTERM");
      await done;
    }
  }
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ datasources: { db: { url: env.DIRECT_URL } } });
  try {
    await db.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    );
  } finally {
    await db.$disconnect();
  }
}
