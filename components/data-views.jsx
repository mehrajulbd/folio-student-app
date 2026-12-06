"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Columns3, Grid2X2, Rows3 } from "lucide-react";

export function useDataViews(accountId) {
  const storageKey = "folio:data-view:" + accountId;
  const [preferences, setPreferences] = useState({});
  const [phoneLayout, setPhoneLayout] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 700px)");
    const resize = () => setPhoneLayout(phone.matches);
    function load() {
      try {
        setPreferences(JSON.parse(localStorage.getItem(storageKey)) || {});
      } catch {
        setPreferences({});
      }
    }
    function sync(event) {
      if (event.key === storageKey || event.key === null) load();
    }
    load();
    resize();
    window.addEventListener("storage", sync);
    phone.addEventListener("change", resize);
    return () => {
      window.removeEventListener("storage", sync);
      phone.removeEventListener("change", resize);
    };
  }, [storageKey]);
  function change(values) {
    const next = { ...preferences, ...values };
    setPreferences(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  }
  return {
    layout: ["table", "grid"].includes(preferences.layout)
      ? preferences.layout
      : phoneLayout
        ? "grid"
        : "table",
    sidebarCollapsed: preferences.sidebarCollapsed === true,
    density: preferences.density === "compact" ? "compact" : "comfortable",
    change,
  };
}

export const DataViewContext = createContext(null);

export function ScrollableLedger({ label, children }) {
  const container = useRef(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = container.current;
    const measure = () =>
      setOverflow(element.scrollWidth > element.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(element.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={container}
      className="data-scroll"
      tabIndex={overflow ? 0 : undefined}
      role={overflow ? "region" : undefined}
      aria-label={overflow ? label : undefined}
    >
      {children}
    </div>
  );
}

export function DataViewControls() {
  const { layout, density, change } = useContext(DataViewContext);
  return (
    <div className="view-controls" role="group" aria-label="Display options">
      <div className="view-switch" role="group" aria-label="Record layout">
        {[
          ["table", "Table", Columns3],
          ["grid", "Grid", Grid2X2],
        ].map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={layout === value}
            onClick={() => change({ layout: value })}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={density === "compact"}
        onClick={() =>
          change({ density: density === "compact" ? "comfortable" : "compact" })
        }
      >
        <Rows3 size={15} aria-hidden="true" />
        Compact
      </button>
    </div>
  );
}
