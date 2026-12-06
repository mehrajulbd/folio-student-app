import { db } from "../lib/db.mjs";
import { hashPassword } from "../lib/password.mjs";
import { initialSettings } from "../lib/initial-settings.mjs";
import { ensure } from "../lib/rules.mjs";
import { defaultCounts } from "../lib/setup-options.mjs";
import { generateRegistry } from "./generate-registry.mjs";

async function bootstrap() {
  if (await db.settings.findUnique({ where: { id: 1 } })) return;
  const demo = process.env.DEMO_MODE === "true";
  const pass = demo ? process.env.DEMO_PASSWORD : process.env.ADMIN_PASSWORD;
  ensure(
    pass?.length >= 12,
    "Set a password of at least 12 characters for the initial account.",
  );
  if (!demo)
    ensure(
      process.env.ADMIN_EMAIL,
      "Set ADMIN_EMAIL for non-demo initialization.",
    );
  const hash = await hashPassword(pass);
  await db.$transaction(async (tx) => {
    const created = await tx.settings.createMany({
      data: [{ ...initialSettings(), demoSeeded: demo, setupComplete: false }],
      skipDuplicates: true,
    });
    if (!created.count) return;
    await tx.account.create({
      data: {
        name: "Registry Administrator",
        role: "ADMIN",
        hash,
        email: demo
          ? "admin@folio.example"
          : process.env.ADMIN_EMAIL.trim().toLowerCase(),
      },
    });
  });
  return true;
}

async function seedReviewerDemo() {
  await db.$transaction(async (tx) => {
    const settings = await tx.settings.findUniqueOrThrow({ where: { id: 1 } });
    ensure(settings.demoSeeded, "This registry was initialized in private mode.");
    // Only the first initializer can claim the same setup revision as the UI.
    const claimed = await tx.settings.updateMany({
      where: { id: 1, setupComplete: false, setupRevision: settings.setupRevision },
      data: {
        setupComplete: true,
        setupRevision: { increment: 1 },
        seedCounts: defaultCounts,
      },
    });
    if (!claimed.count) return;
    const hash = await hashPassword(process.env.DEMO_PASSWORD);
    await generateRegistry(tx, defaultCounts, settings, hash);
  }, { timeout: 120000 });

  const [students, programmes, staff, charges, graded] = await db.$transaction([
    db.student.count(),
    db.programme.count(),
    db.account.count({ where: { role: "STAFF" } }),
    db.charge.count(),
    db.submission.count({ where: { grade: { not: null } } }),
  ]);
  console.log(`Registry ready: ${students} students, ${programmes} programmes, ${staff} staff accounts, ${charges} charges, ${graded} graded submissions.`);
}

try {
  const reviewerDemo = process.argv.includes("--demo");
  if (reviewerDemo) {
    ensure(process.env.DEMO_MODE === "true", "Enable DEMO_MODE to load the reviewer demo.");
    ensure(process.env.DEMO_PASSWORD?.length >= 12, "Set DEMO_PASSWORD to at least 12 characters.");
  }
  const initialized = await bootstrap();
  if (reviewerDemo) await seedReviewerDemo();
  else if (initialized) console.log("Sign in as the administrator to finish registry setup.");
} finally {
  await db.$disconnect();
}
