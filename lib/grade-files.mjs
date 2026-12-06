import ExcelJS from "exceljs";
import { parse } from "csv-parse/sync";
import { unzipSync } from "fflate";
import { ensure, RuleError, studentCode } from "./rules.mjs";

const header = ["student_id", "name", "grade"];
const sizeMessage = "Choose a CSV or XLSX file up to 256 KB.";

export async function gradeTemplate(students, format) {
  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Grades");
    sheet.columns = [{ width: 22 }, { width: 36 }, { width: 12 }];
    sheet.addRow(header);
    sheet.getRow(1).font = { bold: true };
    for (const student of students)
      sheet.addRow([studentCode(student), student.account.name]);
    return workbook.xlsx.writeBuffer();
  }

  const rows = students.map((student) => {
    const name = student.account.name
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""');
    return studentCode(student) + ',"' + name + '",';
  });
  return [header.join(","), ...rows].join("\r\n");
}

async function workbookRows(file) {
  const workbook = new ExcelJS.Workbook();
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let expanded = 0;
    unzipSync(bytes, {
      filter(entry) {
        expanded += entry.originalSize;
        ensure(expanded <= 16 * 1024 * 1024, "This workbook is too large to import.");
        return false;
      },
    });
    await workbook.xlsx.load(bytes);
  } catch (error) {
    if (error instanceof RuleError) throw error;
    throw new RuleError("This XLSX file could not be read.");
  }

  const sheet = workbook.worksheets[0];
  ensure(sheet, "The workbook needs a grade worksheet.");
  const rows = [];
  sheet.eachRow((row, number) => {
    ensure(row.cellCount <= header.length, "Unexpected columns in row " + number + ".");
    const cells = [1, 2, 3].map((column) => row.getCell(column).value ?? "");
    rows.push({ number, cells });
  });
  return rows;
}

export async function readGradeRows({ file, csv }) {
  let rows;
  if (file) {
    ensure(typeof file.name === "string" && file.size <= 256000, sizeMessage);
    if (/\.xlsx$/i.test(file.name)) rows = await workbookRows(file);
    else {
      ensure(/\.csv$/i.test(file.name), "Choose a CSV or XLSX file.");
      csv = await file.text();
    }
  }
  if (!rows) {
    ensure(typeof csv === "string" && csv.length <= 256000, sizeMessage);
    try {
      rows = parse(csv, { bom: true, skip_empty_lines: true, trim: true })
        .map((cells, i) => ({ cells, number: i + 1 }));
    } catch {
      throw new RuleError("CSV contains invalid quoting or uneven columns.");
    }
  }
  const columns = rows.shift()?.cells;
  ensure(
    columns?.length === header.length && header.every((key, i) => columns[i] === key),
    "Use the downloaded template header: student_id,name,grade.",
  );
  return rows;
}
