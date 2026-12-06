ALTER TABLE "Entry" ADD COLUMN "receiptName" TEXT;
UPDATE "Entry" e SET "receiptName" = a."name"
FROM "Charge" c JOIN "Student" s ON s."id" = c."studentId"
JOIN "Account" a ON a."id" = s."accountId"
WHERE e."chargeId" = c."id" AND e."kind" = 'Payment';
