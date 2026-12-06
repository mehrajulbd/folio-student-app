import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, createHash } from "node:crypto";
import { db } from "./db.mjs";
const digest = (s) => createHash("sha256").update(s).digest("hex");
export async function sessionDigest() {
  const token = (await cookies()).get("folio_session")?.value;
  return token ? digest(token) : null;
}
export async function account() {
  const key = await sessionDigest();
  if (!key) return null;
  const s = await db.session.findUnique({
    where: { digest: key },
    include: {
      account: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          student: { select: { id: true } },
        },
      },
    },
  });
  return s && s.expires > new Date() ? s.account : null;
}
export async function guard(student = false) {
  const a = await account();
  if (!a) redirect("/login");
  if (student !== (a.role === "STUDENT"))
    redirect(student ? "/desk" : "/student");
  return a;
}
export async function signIn(account, secure) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 8 * 3600000);
  // A password reset and a sign-in using the old password must serialize.
  const created = await db.$transaction(
    async (tx) => {
      const current = await tx.account.findUnique({
        where: { id: account.id },
        select: { hash: true },
      });
      if (current?.hash !== account.hash) return false;
      await tx.session.create({
        data: { digest: digest(token), accountId: account.id, expires },
      });
      return true;
    },
    { isolationLevel: "Serializable" },
  );
  if (!created) return false;
  (await cookies()).set("folio_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
  return true;
}
export async function signOut() {
  const jar = await cookies();
  const t = jar.get("folio_session")?.value;
  if (t) await db.session.deleteMany({ where: { digest: digest(t) } });
  jar.delete("folio_session");
}
