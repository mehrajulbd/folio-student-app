"use client";
import { useState } from "react";
import { Select } from "./ui";

export function BatchFields({ batches, initialBatchId, offerings }) {
  const initial = batches.find((b) => b.id === initialBatchId);
  const [programmeId, setProgrammeId] = useState(initial?.programmeId ?? "");
  const [batchName, setBatchName] = useState(initial?.name ?? "");
  const [batchId, setBatchId] = useState(initial?.id ?? "");

  const programmes = new Map(
    batches.map((b) => [b.programmeId, b.programme.name]),
  );
  const inProgramme = batches.filter((b) => b.programmeId === programmeId);
  const names = [...new Set(inProgramme.map((b) => b.name))];
  const years = inProgramme
    .filter((b) => b.name === batchName)
    .sort((a, b) => b.year - a.year);
  const courses = offerings?.filter((o) => o.batchId === batchId);

  return (
    <div className="batch-fields">
      <Select
        label="Programme"
        placeholder="Choose programme"
        options={[...programmes].sort((a, b) => a[1].localeCompare(b[1]))}
        value={programmeId}
        onChange={(e) => {
          setProgrammeId(Number(e.target.value));
          setBatchName("");
          setBatchId("");
        }}
      />
      <Select
        label="Batch"
        placeholder="Choose batch"
        disabled={!programmeId}
        options={names
          .sort((a, b) => a.localeCompare(b))
          .map((name) => [name, name])}
        value={batchName}
        onChange={(e) => {
          setBatchName(e.target.value);
          setBatchId("");
        }}
      />
      <Select
        label="Academic year"
        name="batchId"
        placeholder="Choose year"
        disabled={!batchName}
        options={years.map((b) => [b.id, b.year])}
        value={batchId}
        onChange={(e) => setBatchId(Number(e.target.value))}
      />
      {courses && (
        <Select
          key={batchId}
          label="Course"
          name="offeringId"
          placeholder="Choose course"
          disabled={!batchId}
          value=""
          options={courses
            .map((o) => [o.id, o.course.name])
            .sort((a, b) => a[1].localeCompare(b[1]))}
        />
      )}
    </div>
  );
}
