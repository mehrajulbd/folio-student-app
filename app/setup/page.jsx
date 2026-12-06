import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/ui";
import { RegistryWizard } from "@/components/registry-wizard";
import { guard } from "@/lib/auth.mjs";
import { config } from "@/lib/views.mjs";
import { defaultCounts } from "@/lib/setup-options.mjs";

export const metadata = { title: "Registry setup" };
export default async function Setup({ searchParams }) {
  const user = await guard();
  if (user.role !== "ADMIN") redirect("/desk");
  const settings = await config();
  const replace = settings.setupComplete;
  if (replace && (await searchParams).mode !== "reseed")
    redirect("/desk/settings#database");
  const names = new Intl.DisplayNames("en", { type: "currency" });
  const currencies = Intl.supportedValuesOf("currency").map((code) => [
    code,
    names.of(code),
  ]);
  return (
    <main className="setup-page">
      <header className="setup-top">
        <Brand />
        {replace && (
          <Link href="/desk/settings#database">
            <ArrowLeft size={16} /> Back to settings
          </Link>
        )}
      </header>
      <RegistryWizard
        replace={replace}
        revision={settings.setupRevision}
        currency={settings.currency}
        initialCounts={settings.seedCounts ?? defaultCounts}
        currencies={currencies}
      />
    </main>
  );
}
