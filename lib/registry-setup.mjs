import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { ensure } from "./rules.mjs";
import { hashPassword } from "./password.mjs";
import { generateRegistry } from "../prisma/generate-registry.mjs";
import { initialSettings } from "./initial-settings.mjs";
import { seedOptions } from "./setup-options.mjs";

async function clearRecords(tx, accountId, sessionDigest) {
  await tx.submission.deleteMany();
  await tx.review.deleteMany();
  await tx.entry.deleteMany();
  await tx.charge.deleteMany();
  await tx.assessment.deleteMany();
  await tx.student.deleteMany();
  await tx.offering.deleteMany();
  await tx.course.deleteMany();
  await tx.batch.deleteMany();
  await tx.programme.deleteMany();
  await tx.session.deleteMany({ where: { digest: { not: sessionDigest } } });
  await tx.account.deleteMany({ where: { id: { not: accountId } } });
  await tx.demoFixture.deleteMany();
}

export async function configureRegistry(
  tx,
  actor,
  fields,
  settings,
  sessionDigest,
) {
  const { mode } = fields;
  ensure(
    actor.role === "ADMIN",
    "Only administrators can change registry data.",
  );
  ensure(
    ["initialize", "clear", "reseed"].includes(mode),
    "Select a registry operation.",
  );
  ensure(
    String(settings.setupRevision) === fields.revision,
    "The registry changed. Reload before continuing.",
  );
  ensure(
    (mode === "initialize") === !settings.setupComplete,
    "Setup has changed. Reload before continuing.",
  );
  const session = await tx.session.findUnique({
    where: { digest: sessionDigest },
  });
  ensure(
    session?.accountId === actor.id && session.expires > new Date(),
    "Sign in again to continue.",
  );

  const options = mode === "clear" ? null : seedOptions(fields);
  if (mode !== "initialize") {
    const phrase = mode === "clear" ? "CLEAR" : "RESEED";
    ensure(fields.confirmation === phrase, "Type " + phrase + " to confirm.");
  }

  // Claim this form version before changing any records. Everything commits together.
  await tx.settings.update({
    where: { id: 1, setupRevision: settings.setupRevision },
    data: {
      setupRevision: { increment: 1 },
      setupComplete: true,
      ...(options ? { currency: options.currency } : initialSettings()),
      seedCounts: options?.counts ?? Prisma.DbNull,
    },
  });
  if (mode !== "initialize") await clearRecords(tx, actor.id, sessionDigest);
  if (options && Object.values(options.counts).some((count) => count > 0)) {
    const demo = process.env.DEMO_MODE === "true" && settings.demoSeeded;
    const password = demo
      ? process.env.DEMO_PASSWORD
      : randomBytes(32).toString("hex");
    ensure(
      !demo || password?.length >= 12,
      "Configure the demo password before generating sample accounts.",
    );
    const hash = await hashPassword(password);
    await generateRegistry(
      tx,
      options.counts,
      { ...settings, currency: options.currency },
      hash,
    );
  }
  return mode === "initialize"
    ? { go: "/desk" }
    : { go: "/desk/settings?result=" + mode + "#database" };
}
