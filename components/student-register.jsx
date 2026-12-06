"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Ledger, Tag } from "./ui";
import { Button } from "./ui/button";

import { Pagination } from "./pagination";

const typingDelay = 250;

export function StudentRegister({ students, info, programmes, statuses }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const params = useSearchParams();
  const query = params.get("q") || "";
  const programme = params.get("programme") || "";
  const status = statuses.includes(params.get("status"))
    ? params.get("status")
    : "";
  const form = useRef(null);
  const timer = useRef(null);
  const composing = useRef(false);
  const lastApplied = useRef(null);
  const searchString = params.toString();

  // Restore controls when navigating to a bookmarked filter or using Back.
  useEffect(() => {
    if (pending || lastApplied.current === searchString) return;
    clearTimeout(timer.current);
    form.current.elements.q.value = query;
    form.current.elements.programme.value = programme;
    form.current.elements.status.value = status;
    lastApplied.current = searchString;
  }, [searchString, query, programme, status, pending]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply() {
    clearTimeout(timer.current);
    const url = new URL(window.location.href);
    for (const name of ["q", "programme", "status"]) {
      const value = form.current.elements[name].value.trim();
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    url.searchParams.delete("page");
    if (lastApplied.current === url.searchParams.toString() && !pending) return;
    lastApplied.current = url.searchParams.toString();
    startTransition(() =>
      router.replace(url.pathname + url.search, { scroll: false }),
    );
  }
  function scheduleSearch() {
    clearTimeout(timer.current);
    if (composing.current) return;
    if (form.current.elements.q.value.trim())
      timer.current = setTimeout(apply, typingDelay);
    else apply();
  }
  function reset() {
    for (const name of ["q", "programme", "status"])
      form.current.elements[name].value = "";
    apply();
  }

  return (
    <>
      <form
        ref={form}
        className="filters"
        role="search"
        aria-label="Filter students"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <label>
          Search students
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Name or student ID"
            onChange={scheduleSearch}
            onCompositionStart={() => {
              composing.current = true;
              clearTimeout(timer.current);
            }}
            onCompositionEnd={() => {
              composing.current = false;
              scheduleSearch();
            }}
          />
        </label>
        <label>
          Programme
          <select name="programme" defaultValue={programme} onChange={apply}>
            <option value="">All programmes</option>
            {programmes.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={status} onChange={apply}>
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <Button type="button" variant="quiet" onClick={reset}>
          Reset
        </Button>
      </form>
      <span className="sr-only" role="status">
        {info.total} {info.total === 1 ? "student" : "students"} found
      </span>
      <Ledger
        headers={["Student", "Programme", "Batch / year", "Status"]}
        rows={students.map((s) => [
          <Link href={"/desk/students/" + s.id}>
            {s.name}
            <small>{s.code}</small>
          </Link>,
          s.programme,
          s.batchYear,
          <Tag active={s.status === "Enrolled"}>{s.status}</Tag>,
        ])}
        empty="No students match. Clear the filters or enrol a new student."
      />
      <Pagination info={info} label="Student register" />
    </>
  );
}
