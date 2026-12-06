"use client";
import { useState } from "react";
import { amountInput, money } from "@/lib/rules.mjs";
import { Field, Select } from "./ui";

export function CreditFields({ targets, available, currency, prefill }) {
  const [targetId, setTarget] = useState(targets[0].id);
  const target = targets.find((ch) => ch.id === targetId) ?? targets[0];
  return (
    <>
      <Select
        label="Receiving charge"
        name="target"
        value={target.id}
        onChange={(event) => setTarget(Number(event.target.value))}
        options={targets.map((ch) => [
          ch.id,
          ch.label + " · " + money(ch.balance, currency),
        ])}
      />
      <Field
        key={target.id}
        label={"Amount (" + currency + ")"}
        name="amount"
        inputMode="decimal"
        defaultValue={
          prefill
            ? amountInput(Math.min(available, target.balance), currency)
            : ""
        }
      />
    </>
  );
}
