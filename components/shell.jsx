"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Inbox,
  SlidersHorizontal,
  FileCheck2,
  Smartphone,
  LogOut,
  ReceiptText,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
} from "lucide-react";
import { DataViewContext, useDataViews } from "./data-views";
import { Form } from "./forms";
import { Brand } from "./ui";
const staff = [
  ["/desk", "Overview", LayoutDashboard],
  ["/desk/fees", "Fees", ReceiptText],
  ["/desk/students", "Students", Users],
  ["/desk/assessments", "Assessments", BookOpen],
  ["/desk/review", "Reconciliation", Inbox],
  ["/desk/settings", "Settings", SlidersHorizontal],
  ["/presentation", "Reviewer presentation", Presentation],
];
const student = [
  ["/student", "My assessments", BookOpen],
  ["/student/results", "My results", FileCheck2],
  ["/student/install", "Install app", Smartphone],
];
export function Shell({ user, children }) {
  const path = usePathname(),
    studentView = user.role === "STUDENT",
    links = studentView
      ? student
      : staff.filter(([p]) => user.role === "ADMIN" || !p.endsWith("settings"));
  const router = useRouter();
  const views = useDataViews(user.id);
  const collapsed = views.sidebarCollapsed;
  const toggleLabel = collapsed ? "Open sidebar" : "Collapse sidebar";
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  useEffect(() => {
    if (path !== "/desk" && path !== "/student/results") return;
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [path, router]);
  return (
    <div
      className="workspace"
      data-layout={views.layout}
      data-density={views.density}
      data-sidebar-collapsed={collapsed}
    >
      <a
        className="skip"
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content").focus();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="sidebar-head">
          <Link
            className="home-brand"
            href={links[0][0]}
            aria-label="Folio Registry"
          >
            <Brand markOnly={collapsed} />
          </Link>
          <button
            type="button"
            className="sidebar-toggle"
            aria-controls="workspace-navigation"
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={() => views.change({ sidebarCollapsed: !collapsed })}
          >
            <ToggleIcon size={19} aria-hidden="true" />
          </button>
        </div>
        <nav id="workspace-navigation" aria-label="Main navigation">
          {links.map(([p, label, Icon], i) => {
            const active = i === 0 ? path === p : path.startsWith(p);
            return (
              <Link
                key={p}
                href={p}
                aria-label={label}
                title={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="identity">
          <span className="avatar" aria-hidden="true">
            {user.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
          <b>{user.name}</b>
          <span>
            {studentView
              ? "Student"
              : user.role === "ADMIN"
                ? "Administrator"
                : "Registry staff"}
          </span>
          <Form
            action="logout"
            variant="quiet"
            submitTitle="Sign out"
            submit={
              <>
                <LogOut size={18} aria-hidden="true" />
                <span>Sign out</span>
              </>
            }
          />
        </div>
      </aside>
      <main id="content" tabIndex={-1} className="content">
        <DataViewContext.Provider value={views}>
          {children}
        </DataViewContext.Provider>
      </main>
    </div>
  );
}
