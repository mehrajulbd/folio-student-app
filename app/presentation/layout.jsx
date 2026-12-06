import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "@/components/ui";
import "./presentation.css";

export const metadata = { title: "Reviewer presentation" };

export default function PresentationLayout({ children }) {
  return (
    <div className="presentation">
      <a className="skip" href="#presentation-content">Skip to content</a>
      <header className="presentation-bar">
        <Link href="/presentation" aria-label="Folio Registry presentation home"><Brand /></Link>
        <Link href="/" prefetch={false}>Open registry <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </header>
      <main id="presentation-content" tabIndex={-1}>{children}</main>
    </div>
  );
}
