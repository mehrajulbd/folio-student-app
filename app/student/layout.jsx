import { guard } from "@/lib/auth.mjs";
import { Shell } from "@/components/shell";
import { InstallProvider } from "@/components/install";
export const metadata = {
  manifest: "/student/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Folio Student" },
  icons: { apple: "/icon-192.png" },
};
export const dynamic = "force-dynamic";
export default async function Layout({ children }) {
  const u = await guard(true);
  return (
    <Shell user={u}>
      <InstallProvider>{children}</InstallProvider>
    </Shell>
  );
}
