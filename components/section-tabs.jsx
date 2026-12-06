"use client";
import { Children, useEffect, useId, useRef, useState } from "react";

export function SectionTabs({ label, tabs, children }) {
  const [active, setActive] = useState(0);
  const prefix = useId();
  const buttons = useRef([]);
  const panels = Children.toArray(children);
  const slugs = tabs.map((name) => name.toLowerCase().replaceAll(" ", "-"));
  const slugKey = slugs.join("|");
  useEffect(() => {
    const sync = () => {
      const slug = location.hash.slice(1);
      const index = slug ? slugKey.split("|").indexOf(slug) : 0;
      if (index >= 0) setActive(index);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [slugKey]);

  function select(index) {
    setActive(index);
    window.history.replaceState(window.history.state, "", "#" + slugs[index]);
  }
  function navigate(event, index) {
    const keys = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const next = keys[event.key];
    select(next);
    buttons.current[next].focus();
  }
  return (
    <div className="section-tabs">
      <div role="tablist" aria-label={label} className="section-tab-list">
        {tabs.map((name, index) => (
          <button
            key={name}
            type="button"
            role="tab"
            ref={(el) => {
              buttons.current[index] = el;
            }}
            id={prefix + "-tab-" + index}
            aria-selected={active === index}
            aria-controls={prefix + "-panel-" + index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(e) => navigate(e, index)}
          >
            {name}
          </button>
        ))}
      </div>
      {panels.map((panel, index) => (
        <div
          key={tabs[index]}
          role="tabpanel"
          hidden={active !== index}
          tabIndex={0}
          id={prefix + "-panel-" + index}
          aria-labelledby={prefix + "-tab-" + index}
        >
          {panel}
        </div>
      ))}
    </div>
  );
}
