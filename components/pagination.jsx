"use client";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { PAGE_SIZE, pageNumbers } from "@/lib/pagination.mjs";

export function Pagination({ info, label, param = "page", onPage }) {
  const router = useRouter();
  if (info.pages <= 1) return null;
  const numbers = pageNumbers(info.page, info.pages);
  function go(page) {
    if (page === info.page) return;
    if (onPage) return onPage(page);
    const url = new URL(window.location.href);
    if (page === 1) url.searchParams.delete(param);
    else url.searchParams.set(param, String(page));
    router.push(url.pathname + url.search + url.hash, { scroll: false });
  }

  return (
    <nav className="pagination" aria-label={label + " pagination"}>
      <div className="pagination-line">
        <span
          className="pagination-count"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="sr-only">
            Page {info.page} of {info.pages}.{" "}
          </span>
          {info.offset + 1}–{Math.min(info.offset + PAGE_SIZE, info.total)} of{" "}
          {info.total}
        </span>
        <div className="pagination-controls">
          <button
            type="button"
            aria-label="Previous"
            disabled={info.page === 1}
            onClick={() => go(info.page - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Previous</span>
          </button>
          <div className="pagination-numbers">
            {numbers.map((number) =>
              typeof number === "number" ? (
                <button
                  type="button"
                  key={number}
                  aria-label={"Page " + number}
                  aria-current={number === info.page ? "page" : undefined}
                  onClick={() => go(number)}
                >
                  {number}
                </button>
              ) : (
                <span key={number} aria-hidden="true">
                  …
                </span>
              ),
            )}
          </div>
          <button
            type="button"
            aria-label="Next"
            disabled={info.page === info.pages}
            onClick={() => go(info.page + 1)}
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {info.pages > 7 && (
        <details className="pagination-jump">
          <summary>Jump to page</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const destination = form.elements.destination.valueAsNumber;
              form.reset();
              const details = form.closest("details");
              details.open = false;
              details.querySelector("summary").focus();
              go(destination);
            }}
          >
            <label>
              Page
              <input
                name="destination"
                type="number"
                inputMode="numeric"
                min={1}
                max={info.pages}
                required
              />
            </label>
            <span>of {info.pages}</span>
            <Button type="submit" variant="secondary">
              Go
            </Button>
          </form>
        </details>
      )}
    </nav>
  );
}
