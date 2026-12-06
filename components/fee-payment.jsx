"use client";
import { useEffect, useRef, useState } from "react";
import { amountInput } from "@/lib/rules.mjs";
import { Form } from "./forms";
import { Field, Hidden } from "./ui";
import { Button } from "./ui/button";
import { Printer } from "lucide-react";

export function FeePayment({
  initialCharge,
  charges,
  currency,
  day,
  generatedReference,
}) {
  const [chargeId, setChargeId] = useState(initialCharge?.id ?? charges[0].id);
  const selected = charges.find((ch) => ch.id === chargeId);
  const [reference] = useState(generatedReference);
  const formArea = useRef(null);
  useEffect(() => {
    const selector =
      !initialCharge && charges.length > 1 ? "select" : "input[name=amount]";
    formArea.current.querySelector(selector)?.focus();
  }, [charges.length, initialCharge?.id]);
  return (
    <div ref={formArea}>
      {initialCharge && initialCharge.due <= 0 && (
        <p className="feedback">
          This charge no longer has an outstanding balance.
        </p>
      )}
      <Form
        action="payment"
        submit="Record payment and issue receipt"
        openReceipt
        className="grid-form cashier-form"
      >
        <Hidden name="generatedReference" value={reference} />
        <label className="charge-picker">
          Charge
          <select
            name="chargeId"
            value={chargeId}
            onChange={(e) => setChargeId(Number(e.target.value))}
          >
            {charges.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.label} · {ch.balanceLabel}
              </option>
            ))}
          </select>
        </label>
        <Field
          label={"Amount received (" + currency + ")"}
          key={chargeId}
          name="amount"
          defaultValue={
            initialCharge && selected.due > 0
              ? amountInput(selected.due, currency)
              : ""
          }
          inputMode="decimal"
          autoComplete="off"
        />
        <Field
          label="Payment date"
          name="date"
          type="date"
          defaultValue={day}
          max={day}
        />
        <Field
          label="Payment reference (optional)"
          name="reference"
          maxLength={80}
          required={false}
          placeholder="Automatically assigned if blank"
        />
      </Form>
    </div>
  );
}
export function PrintReceipt() {
  return (
    <Button type="button" onClick={() => window.print()}>
      <Printer size={16} />
      Print receipt
    </Button>
  );
}
