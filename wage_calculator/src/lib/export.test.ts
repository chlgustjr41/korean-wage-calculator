import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerInfo } from "../database/component/WorkerInfo";
import { excelRows } from "./excel";
import { columnWidths, paginate } from "./exportPage";
import {
  ALL_EXPORT_COLUMNS,
  buildExportTable,
  buildRecordExportTable,
  exportBasisLines,
  exportCellText,
} from "./exportTable";
import { buildImagePdf } from "./pdf";
import {
  cleanSheetTitle,
  defaultSheetTitle,
  loadSheetRecord,
  makeSheetRecord,
  MAX_SHEET_TITLE,
  readSheetRecords,
  sheetHasHours,
  sheetRecordTitle,
} from "./sheetHistory";
import { grandTotal, workerTotal } from "./wage";
import { withoutHours } from "./workers";

// Made-up settings and people.
const basicInfo: BasicInfo = {
  minimumWage: 10000,
  lateNightWorkMultiplier: 1.5,
  holidayAllowanceMinimumWorkTime: 15,
  weeklyWorkingDays: 5,
};

const person = (name: string, wage: number, weeks: string[], day: string, night: string, holiday = ""): WorkerInfo => ({
  name,
  wage,
  weeklyHours: [...weeks, "", "", "", "", "", ""].slice(0, 6),
  dayNightHours: [day, night],
  holidayHour: [holiday],
});

const workers = [
  person("한여름", 11000, ["20:00"], "10:00", "10:00", "04:00"),
  person("서가을", 12000, ["08:30", "15:00"], "23:30", ""),
  person("봄이", 10000, [], "", ""),
];

describe("export table", () => {
  test("has one row per person and the chosen columns only", () => {
    const table = buildExportTable(workers, basicInfo, { ...ALL_EXPORT_COLUMNS, note: false, holidayWageHour: false }, "  11월 급여 ");
    expect(table.title).toBe("11월 급여");
    expect(table.columns.map((column) => column.key)).toEqual(["index", "name", "wage", "holidayWage", "extraWage", "totalWage"]);
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0].slice(0, 2)).toEqual(["1", "한여름"]);
  });

  test("its totals are the calculator's totals", () => {
    const table = buildExportTable(workers, basicInfo, ALL_EXPORT_COLUMNS);
    const totalColumn = table.columns.findIndex((column) => column.key === "totalWage");
    table.rows.forEach((row, i) => expect(row[totalColumn]).toBeCloseTo(workerTotal(workers[i], basicInfo)));
    expect(table.sums[totalColumn]).toBeCloseTo(grandTotal(workers, basicInfo));
    expect(table.grandTotal).toBeCloseTo(grandTotal(workers, basicInfo));
    // 한여름: day 10h x 11,000 + night 10h x 10,000 x 1.5, then 20h / 5 x 10,000, then 4h x 10,000 x 0.5.
    expect(table.rows[0][totalColumn]).toBe(110000 + 150000 + 40000 + 20000);
  });

  test("sums only money columns, and shows the grand total only when it can be checked on the page", () => {
    const table = buildExportTable(workers, basicInfo, { ...ALL_EXPORT_COLUMNS, totalWage: false, extraWage: false });
    expect(table.sums.map((sum) => sum !== null)).toEqual([false, false, false, true, true, false]);
    expect(table.grandTotal).toBeNull();
    const parts = buildExportTable(workers, basicInfo, { ...ALL_EXPORT_COLUMNS, totalWage: false });
    expect(parts.grandTotal).toBeCloseTo(grandTotal(workers, basicInfo));
  });

  test("prints hours with two decimals and money in whole won", () => {
    expect(exportCellText("hours", 4)).toBe("4.00");
    expect(exportCellText("money", 264800.4)).toBe("264,800");
    expect(exportCellText("name", "봄이")).toBe("봄이");
    expect(exportCellText("money", null)).toBe("");
  });
});

describe("excel sheet", () => {
  test("without a title starts with the header, as it always did", () => {
    const rows = excelRows(buildExportTable(workers, basicInfo, ALL_EXPORT_COLUMNS));
    expect((rows[0][1] as { value: string }).value).toBe("이름");
    // header, three people, a gap, the total's label and the total
    expect(rows).toHaveLength(7);
  });

  test("with a title puts it on top across the table, then an empty row", () => {
    const table = buildExportTable(workers, basicInfo, ALL_EXPORT_COLUMNS, "11월 급여");
    const rows = excelRows(table);
    expect(rows[0][0]).toMatchObject({ value: "11월 급여", span: table.columns.length });
    expect(rows[0].slice(1).every((cell) => cell === null)).toBe(true);
    expect((rows[2][1] as { value: string }).value).toBe("이름");
    expect(rows).toHaveLength(9);
  });
});

describe("pages", () => {
  test("fills the first page, then the next ones", () => {
    const heights = Array.from({ length: 10 }, () => 10);
    expect(paginate(heights, 35, 40)).toEqual([[0, 1, 2], [3, 4, 5, 6], [7, 8, 9]]);
    expect(paginate([10, 10], 100, 100)).toEqual([[0, 1]]);
    expect(paginate([], 100, 100)).toEqual([[]]);
  });

  test("does not leave the totals line alone on a page", () => {
    expect(paginate([10, 10, 10, 10], 30, 30)).toEqual([[0, 1, 2], [3]]);
    expect(paginate([10, 10, 10, 10], 30, 30, true)).toEqual([[0, 1], [2, 3]]);
  });

  test("columns always fill the width of the page", () => {
    const sum = (columns: Parameters<typeof columnWidths>[0]) => columnWidths(columns, 682).reduce((a, b) => a + b, 0);
    expect(sum(buildExportTable(workers, basicInfo, ALL_EXPORT_COLUMNS).columns)).toBeCloseTo(682);
    expect(sum(buildExportTable(workers, basicInfo, { ...ALL_EXPORT_COLUMNS, note: false }).columns)).toBeCloseTo(682);
    const none = { holidayWageHour: false, wage: false, holidayWage: false, extraWage: false, totalWage: false, note: false };
    expect(sum(buildExportTable(workers, basicInfo, none).columns)).toBeCloseTo(682);
  });
});

describe("pdf file", () => {
  const text = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const file = text(buildImagePdf([{ jpeg, width: 30, height: 40 }, { jpeg, width: 30, height: 40 }], "11월 급여"));

  test("is a PDF with one page per picture", () => {
    expect(file.startsWith("%PDF-1.4")).toBe(true);
    expect(file.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(file).toContain("/Count 2");
    expect(file.match(/\/Type \/Page /g)).toHaveLength(2);
    expect(file).toContain("/Filter /DCTDecode /Length 7");
  });

  test("points at every object where it really starts", () => {
    const tableStart = +(/startxref\n(\d+)/.exec(file) as RegExpExecArray)[1];
    expect(file.slice(tableStart, tableStart + 4)).toBe("xref");
    const entries = file.slice(tableStart).match(/\d{10} 00000 n /g) as string[];
    expect(entries).toHaveLength(9);
    entries.forEach((entry, i) => {
      const at = +entry.slice(0, 10);
      expect(file.slice(at, at + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
  });

  test("stores a Korean title as UTF-16", () => {
    // 1 = U+0031, 월 = U+C6D4
    expect(file).toContain("/Title <FEFF00310031C6D4");
  });
});

describe("past timesheets", () => {
  const now = new Date(2026, 11, 4, 15, 20).getTime();

  test("an empty timesheet has nothing to keep", () => {
    expect(sheetHasHours([workers[2]], basicInfo)).toBe(false);
    expect(sheetHasHours(workers, basicInfo)).toBe(true);
    expect(sheetHasHours([person("새벽", 10000, [], "", "", "02:00")], basicInfo)).toBe(true);
  });

  test("a record holds the hours and the amounts of that day", () => {
    const record = makeSheetRecord(workers, basicInfo, " 11월 급여 ", now);
    expect(record.title).toBe("11월 급여");
    expect(record.savedAt).toBe(now);
    expect(record.rows.map((row) => row.name)).toEqual(["한여름", "서가을", "봄이"]);
    expect(record.rows[0]).toMatchObject({
      wage: 11000,
      weeklyHours: ["20:00", "", "", "", "", ""],
      dayNightHours: ["10:00", "10:00"],
      check: "match",
      holidayHours: 4,
      pay: 260000,
      holidayPay: 40000,
      extraPay: 20000,
      total: 320000,
    });
    expect(record.rows[0].extras).toEqual([
      { id: "holiday", name: "공휴일", rate: 1.5, base: "minimum", hours: "04:00", pay: 20000 },
    ]);
    expect(record.rows[1].extras).toEqual([]);
    expect(record.rows[2].check).toBe("empty");
    expect(record.total).toBeCloseTo(grandTotal(workers, basicInfo));
    expect(record.basis.minimumWage).toBe(10000);
  });

  test("a record leaves out everything but pay data, and can always be stored", () => {
    const withMore = { ...workers[0], fields: { phone: "010-0000-0000" }, history: [{ at: 1, type: "added" as const }] };
    // A setting still at 0 makes a division by zero; Firebase cannot store the result.
    const record = makeSheetRecord([withMore], { ...basicInfo, weeklyWorkingDays: 0 }, "", now);
    expect(JSON.stringify(record)).not.toContain("010-0000-0000");
    expect(Number.isFinite(record.rows[0].holidayHours)).toBe(true);
    expect(Number.isFinite(record.total)).toBe(true);
  });

  test("the stored list is read back newest first, whatever shape Firebase gives it", () => {
    const older = makeSheetRecord(workers, basicInfo, "10월", now - 1000);
    const newer = makeSheetRecord(workers, basicInfo, "", now);
    // As Firebase returns it: keyed by id, empty lists gone, a list with gaps as an object.
    const stored = JSON.parse(JSON.stringify({ [older.id]: older, [newer.id]: newer }));
    delete stored[older.id].rows[1].extras;
    stored[older.id].rows[2].weeklyHours = { 1: "05:00" };
    stored.broken = { title: "no id" };

    const read = readSheetRecords(stored);
    expect(read.map((record) => record.id)).toEqual([newer.id, older.id]);
    expect(read[1].rows[1].extras).toEqual([]);
    expect(read[1].rows[2].weeklyHours).toEqual(["", "05:00", "", "", "", ""]);
    expect(read[1].rows[0]).toEqual(older.rows[0]);
    expect(readSheetRecords(null)).toEqual([]);
  });

  test("a record without a title is called by its day", () => {
    expect(sheetRecordTitle({ title: "11월 급여", savedAt: now })).toBe("11월 급여");
    expect(sheetRecordTitle({ title: "", savedAt: now })).toBe("2026년 12월 4일에 보관한 근무표");
  });

  test("titles are trimmed and limited", () => {
    expect(cleanSheetTitle("  가  ")).toBe("가");
    expect(cleanSheetTitle("가".repeat(MAX_SHEET_TITLE + 5))).toHaveLength(MAX_SHEET_TITLE);
    expect(cleanSheetTitle(undefined)).toBe("");
  });

  test("a timesheet without a title is offered last month's name", () => {
    expect(defaultSheetTitle(new Date(2026, 11, 4).getTime())).toBe("11월 급여");
    expect(defaultSheetTitle(new Date(2027, 0, 2).getTime())).toBe("12월 급여");
    expect(defaultSheetTitle(new Date(2027, 1, 28).getTime())).toBe("1월 급여");
  });

  test("a past timesheet exports the amounts it was stored with", () => {
    const record = makeSheetRecord(workers, basicInfo, "11월 급여", now);
    const fromRecord = buildRecordExportTable(record, ALL_EXPORT_COLUMNS, record.title);
    // Put away and exported straight after, it is the same table as the live one.
    expect(fromRecord).toEqual(buildExportTable(workers, basicInfo, ALL_EXPORT_COLUMNS, "11월 급여"));

    // Later changes to the settings do not reach it: the stored amounts are used as they are.
    const stored = { ...record, rows: record.rows.map((row, i) => (i === 0 ? { ...row, pay: 1, holidayPay: 2, extraPay: 3 } : row)) };
    const table = buildRecordExportTable(stored, ALL_EXPORT_COLUMNS);
    const total = table.columns.findIndex((column) => column.key === "totalWage");
    expect(table.rows[0][total]).toBe(6);
    expect(table.title).toBe("");
  });

  test("the calculation basis is printed as four short lines", () => {
    expect(exportBasisLines(makeSheetRecord(workers, basicInfo, "", now).basis)).toEqual([
      "최저 시급 10,000원",
      "야간 수당 1.5배",
      "주휴 수당 주 15시간 이상",
      "주 근무 5일",
    ]);
  });

  test("a past timesheet is loaded back onto an empty roster with the hours it had", () => {
    const record = makeSheetRecord(workers, basicInfo, "11월 급여", now);
    const empty = workers.map(withoutHours);
    const plan = loadSheetRecord(record, empty, basicInfo);
    expect(plan.loaded).toBe(3);
    expect(plan.missing).toEqual([]);
    expect(plan.missingKinds).toEqual([]);
    // Put away again, it is the same timesheet.
    expect(makeSheetRecord(plan.workers, basicInfo, "11월 급여", now).rows).toEqual(record.rows);
    // The roster it was given is not touched.
    expect(sheetHasHours(empty, basicInfo)).toBe(false);
  });

  test("loading keeps today's wage, and says who and what it had to leave out", () => {
    const record = makeSheetRecord(workers, basicInfo, "", now);
    // 서가을 has left, 한여름 got a raise, 봄이 (no hours that month) has left too, and 새벽 is new.
    const roster = [{ ...withoutHours(workers[0]), wage: 12000 }, person("새벽", 10000, [], "", "")];
    const plan = loadSheetRecord(record, roster, basicInfo);
    expect(plan.loaded).toBe(1);
    expect(plan.missing).toEqual(["서가을"]);
    expect(plan.workers[0].wage).toBe(12000);
    expect(plan.workers[0].weeklyHours).toEqual(workers[0].weeklyHours);
    expect(plan.workers[0].holidayHour).toEqual(["04:00"]);
    expect(sheetHasHours([plan.workers[1]], basicInfo)).toBe(false);

    // A kind that was removed from the settings since: its hours cannot be placed.
    const stored = {
      ...record,
      rows: record.rows.map((row, i) =>
        i === 0 ? { ...row, extras: [{ id: "gone", name: "연장", rate: 1.5, base: "minimum" as const, hours: "02:00", pay: 10000 }] } : row
      ),
    };
    expect(loadSheetRecord(stored, roster, basicInfo).missingKinds).toEqual(["연장"]);
  });

  test("two people with one name are each loaded once", () => {
    const twins = [person("하늘", 10000, ["10:00"], "10:00", ""), person("하늘", 10000, ["05:00"], "05:00", "")];
    const record = makeSheetRecord(twins, basicInfo, "", now);
    const plan = loadSheetRecord(record, twins.map(withoutHours), basicInfo);
    expect(plan.workers.map((worker) => worker.weeklyHours[0])).toEqual(["10:00", "05:00"]);
  });
});
