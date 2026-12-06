import { db } from "./db.mjs";
export const config = () => db.settings.findUniqueOrThrow({ where: { id: 1 } });
export const person = { select: { name: true, email: true } };
export const batches = () =>
  db.batch.findMany({
    include: { programme: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
export const batchName = (b) =>
  b.programme.name + " / " + b.name + " · " + b.year;
