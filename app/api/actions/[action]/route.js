import { db } from "@/lib/db.mjs";
import { account, sessionDigest, signIn, signOut } from "@/lib/auth.mjs";
import { verifyPassword } from "@/lib/password.mjs";
import { RuleError } from "@/lib/rules.mjs";
import * as academic from "@/lib/academic.mjs";
import * as finance from "@/lib/finance.mjs";
import { upload, grade, importGrades } from "@/lib/submissions.mjs";
import { configureRegistry } from "@/lib/registry-setup.mjs";
const operations = {
  student: academic.student,
  createStaff: academic.createStaff,
  resetStudentPassword: academic.resetStudentPassword,
  catalogue: academic.catalogue,
  settings: academic.settings,
  assessment: academic.assessment,
  assessmentDeadline: academic.assessmentDeadline,
  publish: academic.publish,
  payment: finance.payment,
  charge: finance.charge,
  dueDate: finance.dueDate,
  applyCredit: finance.applyCredit,
  requestReview: finance.requestReview,
  resolveReview: finance.resolveReview,
  upload,
  grade,
  importGrades,
};
const reply = (value, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request, { params }) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host"))
      return reply({ error: "Origin mismatch." }, 403);
    if (Number(request.headers.get("content-length")) > 4 * 1024 * 1024)
      return reply({ error: "Request exceeds 4 MB." }, 413);
    const { action } = await params;
    const f = Object.fromEntries(await request.formData()),
      received = new Date();
    if (action === "login") {
      const email = String(f.email ?? "")
          .trim()
          .toLowerCase(),
        password = String(f.password ?? "");
      const u = await db.account.findUnique({ where: { email } });
      if (
        !u ||
        password.length > 128 ||
        !(await verifyPassword(password, u.hash))
      )
        return reply({ error: "Check the email address and password." }, 401);
      await signOut();
      const signedIn = await signIn(
        u,
        new URL(request.url).protocol === "https:" ||
          process.env.VERCEL === "1",
      );
      if (!signedIn)
        return reply({ error: "Check the email address and password." }, 401);
      return reply({ go: u.role === "STUDENT" ? "/student" : "/desk" });
    }
    if (action === "logout") {
      await signOut();
      return reply({ go: "/login" });
    }
    const a = await account();
    if (!a)
      return reply({ error: "Your session expired. Sign in again." }, 401);
    const setup = action === "configureRegistry";
    if (setup && a.role !== "ADMIN")
      return reply(
        { error: "Only administrators can change registry data." },
        403,
      );
    if (!setup && !Object.hasOwn(operations, action))
      return reply({ error: "Unknown action." }, 404);
    if ((a.role === "STUDENT") !== (action === "upload"))
      return reply({ error: "Your account cannot perform this action." }, 403);
    if (action === "createStaff" && a.role !== "ADMIN")
      return reply(
        { error: "Only administrators can create staff accounts." },
        403,
      );
    const digest = setup ? await sessionDigest() : null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await db.$transaction(
          async (tx) => {
            const settings = await tx.settings.findUniqueOrThrow({
              where: { id: 1 },
            });
            if (setup) return configureRegistry(tx, a, f, settings, digest);
            if (!settings.setupComplete)
              throw new RuleError("Finish registry setup first.");
            await tx.account.findUniqueOrThrow({ where: { id: a.id } });
            return operations[action](tx, a, f, settings, received);
          },
          { isolationLevel: "Serializable", timeout: setup ? 120000 : 15000 },
        );
        return reply(result ?? { message: "Changes saved." });
      } catch (e) {
        const conflictingReceipt = action === "payment" && e.code === "P2002";
        if ((e.code === "P2034" || conflictingReceipt) && attempt < 2) continue;
        throw e;
      }
    }
  } catch (e) {
    if (e instanceof RuleError) return reply({ error: e.message }, 422);
    if (e.code === "P2002")
      return reply(
        {
          error: "A matching record already exists. Check the existing entry.",
        },
        409,
      );
    if (e.code === "P2025" || e.code === "P2003")
      return reply({ error: "The referenced record is unavailable." }, 404);
    if (e.code === "P2034")
      return reply(
        { error: "Another change was made. Refresh and try again." },
        409,
      );
    console.error("Registry action failed", e.code ?? e.name);
    return reply({ error: "Unable to save. Try again." }, 500);
  }
}
