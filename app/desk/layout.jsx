import { guard } from "@/lib/auth.mjs";
import { redirect } from "next/navigation";
import { config } from "@/lib/views.mjs";
import { Shell } from "@/components/shell";
export const dynamic = "force-dynamic";
export default async function Layout({ children }) {
  const u = await guard();
  if (!(await config()).setupComplete) redirect("/setup");
  return <Shell user={u}>{children}</Shell>;
}
