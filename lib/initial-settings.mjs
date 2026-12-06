import { ensure, validateZone } from "./rules.mjs";

export function initialSettings() {
  const currency = process.env.REGISTRY_CURRENCY || "USD";
  ensure(
    Intl.supportedValuesOf("currency").includes(currency),
    "Set a supported currency.",
  );
  return {
    currency,
    zone: validateZone(process.env.REGISTRY_TIMEZONE || "UTC"),
    dueDays: 30,
  };
}
