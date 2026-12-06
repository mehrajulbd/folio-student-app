"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "./ui/button";
import { Form } from "./forms";
import { seedLimits } from "@/lib/setup-options.mjs";

const steps = ["Currency", "Sample records", "Review"];
const labels = {
  courses: "Courses",
  students: "Students",
  staff: "Staff accounts",
};
const descriptions = {
  courses: "Each course comes with a programme and a batch.",
  students: "Students receive enrolment records and a fee ledger.",
  staff: "Staff can manage enrolment, payments and coursework.",
};

function RecordSliders({ counts, setCounts }) {
  function update(key, value) {
    setCounts((current) => ({
      ...current,
      [key]: value,
      ...(key === "courses" && !value ? { students: 0 } : {}),
    }));
  }
  return (
    <div className="setup-sliders">
      {Object.entries(labels).map(([key, label]) => {
        const disabled = key === "students" && !counts.courses;
        return (
          <div className="setup-slider" key={key}>
            <div>
              <label htmlFor={"range-" + key}>{label}</label>
              <output htmlFor={"range-" + key}>{counts[key]}</output>
            </div>
            <p id={"hint-" + key}>
              {disabled
                ? "Add a course to enrol sample students."
                : descriptions[key]}
            </p>
            <input
              id={"range-" + key}
              aria-describedby={"hint-" + key}
              type="range"
              min="0"
              max={seedLimits[key]}
              value={counts[key]}
              disabled={disabled}
              onChange={(e) => update(key, Number(e.target.value))}
            />
            <div className="setup-scale" aria-hidden="true">
              <span>0</span>
              <span>{seedLimits[key]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RegistryWizard({
  replace,
  revision,
  currency,
  initialCounts,
  currencies,
}) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState(currency);
  const [counts, setCounts] = useState(initialCounts);
  const heading = useRef(null);
  const previousStep = useRef(0);
  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);
  const title = [
    "Choose a currency",
    "Size your registry",
    replace ? "Review replacement" : "Review your registry",
  ][step];
  const back = (
    <Button variant="secondary" type="button" onClick={() => setStep(step - 1)}>
      <ArrowLeft size={16} /> Back
    </Button>
  );
  return (
    <div className="setup-layout">
      <aside className="setup-rail">
        <h1>{replace ? "Reset sample data" : "Set up your registry"}</h1>
        <ol aria-label="Setup progress">
          {steps.map((name, i) => (
            <li key={name} aria-current={i === step ? "step" : undefined}>
              <span aria-hidden="true">
                {i < step ? <Check size={16} /> : i + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
      </aside>
      <section className="setup-content" aria-labelledby="setup-heading">
        <h2 id="setup-heading" ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {step === 0 && (
          <>
            <p>
              Fees, payments and receipts will use this currency. Programme fees
              lock the choice once created.
            </p>
            <label>
              Registry currency
              <select value={code} onChange={(e) => setCode(e.target.value)}>
                {currencies.map(([value, name]) => (
                  <option key={value} value={value}>
                    {value} · {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="setup-example">
              <span>Example tuition fee</span>
              <strong>
                {new Intl.NumberFormat("en", {
                  style: "currency",
                  currency: code,
                  currencyDisplay: "code",
                }).format(1200)}
              </strong>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Choose how many sample records to generate. Set all three to zero
              for an empty registry.
            </p>
            <RecordSliders counts={counts} setCounts={setCounts} />
          </>
        )}
        {step === 2 && (
          <>
            <p>
              {replace
                ? "Generating this seed permanently replaces the current catalogue, accounts, fees and coursework. Your administrator account stays active."
                : "Check the figures before creating your workspace."}
            </p>
            <dl className="setup-review">
              <div>
                <dt>Registry currency</dt>
                <dd>{code}</dd>
              </div>
              {Object.entries(labels).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{counts[key]}</dd>
                </div>
              ))}
            </dl>
            <Form
              action="configureRegistry"
              className="setup-submit"
              submit={replace ? "Replace registry data" : "Create registry"}
            >
              <input
                type="hidden"
                name="mode"
                value={replace ? "reseed" : "initialize"}
              />
              <input type="hidden" name="revision" value={revision} />
              <input type="hidden" name="currency" value={code} />
              {Object.entries(counts).map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value} />
              ))}
              {replace && (
                <label>
                  Type RESEED to replace the current data
                  <input
                    name="confirmation"
                    required
                    pattern="RESEED"
                    autoComplete="off"
                    spellCheck="false"
                  />
                </label>
              )}
              {back}
            </Form>
          </>
        )}
        {step < 2 && (
          <div className="setup-actions">
            {step > 0 && back}
            <Button type="button" onClick={() => setStep(step + 1)}>
              {step === 0 ? "Continue" : "Review setup"}{" "}
              <ArrowRight size={16} />
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
