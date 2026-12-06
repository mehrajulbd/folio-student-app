import { PrismaClient } from "@prisma/client";
export const db = globalThis.folioDb ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalThis.folioDb = db;
