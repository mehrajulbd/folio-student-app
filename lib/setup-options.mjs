import { ensure, integer } from "./rules.mjs";

export const seedLimits = { courses: 24, students: 72, staff: 23 };
// The complete fixture includes the named demo cases and multi-page ledgers.
export const defaultCounts = { ...seedLimits };

export function seedOptions(fields) {
  const currency = String(fields.currency ?? "");
  ensure(
    Intl.supportedValuesOf("currency").includes(currency),
    "Choose a supported currency.",
  );
  const counts = {};
  for (const [key, max] of Object.entries(seedLimits)) {
    counts[key] = integer(fields[key], 0, max, key);
  }
  ensure(
    counts.courses > 0 || counts.students === 0,
    "Choose a course before adding students.",
  );
  return { counts, currency };
}
