import Link from "next/link";
import { Brand } from "@/components/ui";
import { LoginForm } from "@/components/forms";
import { account } from "@/lib/auth.mjs";
import { db } from "@/lib/db.mjs";
import { demoAccounts } from "@/lib/rules.mjs";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function Login() {
  const a = await account();
  if (a) redirect(a.role === "STUDENT" ? "/student" : "/desk");
  const demo =
    process.env.DEMO_MODE === "true" &&
    (await db.settings.findFirst())?.demoSeeded;
  const available = demo
    ? await db.account.findMany({
        where: { email: { in: demoAccounts.map((a) => a.email) } },
        select: { email: true, role: true },
      })
    : [];
  const accounts = demoAccounts.flatMap((preset) => {
    const match = available.find((a) => a.email === preset.email);
    return match ? [{ ...preset, role: match.role }] : [];
  });
  return (
    <main className="login">
      <div className="login-brand">
        <Brand />
      </div>
      <section className="login-art" aria-label="Student registry">
        <div className="art-title">
          Student
          <br />
          registry<span>.</span>
        </div>
        <div className="folio-art" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <i key={n} style={{ "--i": n }} />
          ))}
        </div>
        <div className="art-foot">
          Enrolment <span>/</span> Finance <span>/</span> Assessment
        </div>
      </section>
      <section className="login-panel">
        <div>
          <h1>Sign in</h1>
          <p className="intro">Access your registry workspace.</p>
          <LoginForm
            accounts={accounts}
            password={demo ? process.env.DEMO_PASSWORD : ""}
          />
          <Link className="login-presentation" href="/presentation">Reviewer presentation</Link>
        </div>
      </section>
    </main>
  );
}
