BEGIN;
CREATE UNIQUE INDEX "Batch_programmeId_name_year_key" ON "Batch"("programmeId", "name", "year");
DROP INDEX "Batch_programmeId_name_key";
COMMIT;
