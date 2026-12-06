"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function StudentLookup() {
  const router = useRouter();
  const listId = useId();
  const input = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState(null);
  const term = query.trim();
  const current = result?.term === term ? result : null;
  const options = current?.rows || [];
  const expanded = Boolean(open && term);

  useEffect(() => {
    if (location.hash !== "#recent-receipts") input.current.focus();
  }, []);
  useEffect(() => {
    if (!term || !open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          "/api/fees/students?q=" + encodeURIComponent(term),
          { signal: controller.signal, cache: "no-store" },
        );
        if (!response.ok) throw Error();
        const rows = await response.json();
        if (!controller.signal.aborted) setResult({ term, rows });
      } catch {
        if (!controller.signal.aborted) setResult({ term, error: true });
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);
  function choose(s) {
    setOpen(false);
    router.push("/desk/fees?student=" + s.id);
  }
  function keyDown(e) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      setActive(-1);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const next =
        e.key === "ArrowDown"
          ? (active + 1) % options.length
          : active <= 0
            ? options.length - 1
            : active - 1;
      setActive(next);
      document
        .getElementById(listId + "-" + next)
        ?.scrollIntoView({ block: "nearest" });
    } else if (expanded && e.key === "Enter" && options.length) {
      e.preventDefault();
      choose(options[active] || options[0]);
    }
  }
  return (
    <div className="student-lookup">
      <label htmlFor={listId + "-input"}>Find a student</label>
      <div className="lookup-input">
        <Search aria-hidden="true" size={18} />
        <input
          ref={input}
          id={listId + "-input"}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-describedby={listId + "-hint"}
          aria-activedescendant={
            expanded && options[active] ? listId + "-" + active : undefined
          }
          placeholder="Type a name or student ID"
          maxLength={160}
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={keyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
      </div>
      <small id={listId + "-hint"}>
        Use the arrow keys to choose a student and Enter to select.
      </small>
      <div className="lookup-menu" hidden={!expanded}>
        <ul role="listbox" aria-label="Matching students" id={listId}>
          {options.map((s, i) => (
            <li
              key={s.id}
              id={listId + "-" + i}
              role="option"
              aria-selected={active === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <strong>{s.name}</strong>
              <span>
                {s.code} · {s.programme} / {s.batch}
              </span>
            </li>
          ))}
        </ul>
        {!options.length && (
          <p role="status">
            {!current
              ? "Searching…"
              : current.error
                ? "Search unavailable. Try again."
                : "No students match this search."}
          </p>
        )}
      </div>
    </div>
  );
}
