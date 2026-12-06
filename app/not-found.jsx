import Link from "next/link";
import { Brand } from "@/components/ui";
export const metadata = { title: "Record unavailable" };

export default function Missing() {
  return (
    <main className="content flow">
      <Brand />
      <h1>Record unavailable</h1>
      <p>The link may have changed or the record no longer exists.</p>
      <Link href="/">Return to workspace</Link>
    </main>
  );
}
