/**
 * What an export contains (v1.6): the title, the chosen columns, one row per person and the totals.
 * The Excel file, the PDF, the print and the preview are all made from this one table,
 * so they cannot disagree about a number.
 */
import { BasicInfo } from "../database/component/BasicInfo";
import { SheetRecord } from "../database/component/SheetRecord";
import { WorkerInfo } from "../database/component/WorkerInfo";
import { cleanSheetTitle } from "./sheetHistory";
import { dayNightWage, extraPayTotal, holidayAllowance, holidayAllowanceHours, TOTAL_PAY_LABEL } from "./wage";

/** Which optional columns go into an export. */
export interface ExportColumns {
  holidayWageHour: boolean;
  wage: boolean;
  holidayWage: boolean;
  extraWage: boolean;
  totalWage: boolean;
  note: boolean;
}

export const ALL_EXPORT_COLUMNS: ExportColumns = {
  holidayWageHour: true,
  wage: true,
  holidayWage: true,
  extraWage: true,
  totalWage: true,
  note: true,
};

export const EXPORT_COLUMN_LABELS: Record<keyof ExportColumns, string> = {
  holidayWageHour: "주휴 수당 시간",
  wage: "월급",
  holidayWage: "주휴 수당",
  extraWage: "추가 수당",
  totalWage: TOTAL_PAY_LABEL,
  note: "비고",
};

/** What a document is called when it was given no title. */
export const DEFAULT_EXPORT_TITLE = "급여 계산 결과";

export type ExportCellKind = "index" | "name" | "hours" | "money" | "note";

export interface ExportColumn {
  key: "index" | "name" | keyof ExportColumns;
  label: string;
  kind: ExportCellKind;
}

export type ExportValue = string | number;

export interface ExportTable {
  /** the title typed by the user; "" when none was given */
  title: string;
  columns: ExportColumn[];
  /** one list per person, one value per column */
  rows: ExportValue[][];
  /** per column: the sum of a money column, null for the others */
  sums: (number | null)[];
  /** 총 급여. null unless the table shows the total, or all of its parts. */
  grandTotal: number | null;
}

const KIND: Record<keyof ExportColumns, ExportCellKind> = {
  holidayWageHour: "hours",
  wage: "money",
  holidayWage: "money",
  extraWage: "money",
  totalWage: "money",
  note: "note",
};

/** One person's amounts, wherever they come from. */
interface ExportPerson {
  name: string;
  holidayHours: number;
  pay: number;
  holidayPay: number;
  extraPay: number;
}

const tableOf = (people: ExportPerson[], shown: ExportColumns, title: string): ExportTable => {
  const optional = (Object.keys(EXPORT_COLUMN_LABELS) as (keyof ExportColumns)[]).filter((key) => shown[key]);
  const columns: ExportColumn[] = [
    { key: "index", label: "#", kind: "index" },
    { key: "name", label: "이름", kind: "name" },
    ...optional.map((key) => ({ key, label: EXPORT_COLUMN_LABELS[key], kind: KIND[key] })),
  ];

  let grand = 0;
  const rows = people.map((person, i) => {
    const total = person.pay + person.holidayPay + person.extraPay;
    grand += total;
    const values: Record<ExportColumn["key"], ExportValue> = {
      index: (i + 1).toString(),
      name: person.name,
      holidayWageHour: person.holidayHours,
      wage: person.pay,
      holidayWage: person.holidayPay,
      extraWage: person.extraPay,
      totalWage: total,
      note: "",
    };
    return columns.map((column) => values[column.key]);
  });

  const sums = columns.map((column, c) =>
    column.kind === "money" ? rows.reduce((sum, row) => sum + (row[c] as number), 0) : null
  );

  return {
    title: cleanSheetTitle(title),
    columns,
    rows,
    sums,
    grandTotal: shown.totalWage || (shown.wage && shown.holidayWage && shown.extraWage) ? grand : null,
  };
};

/** The timesheet being filled in, calculated now. */
export const buildExportTable = (
  workers: WorkerInfo[],
  basicInfo: BasicInfo,
  shown: ExportColumns,
  title = ""
): ExportTable =>
  tableOf(
    workers.map((worker) => ({
      name: worker.name,
      holidayHours: holidayAllowanceHours(worker, basicInfo),
      pay: dayNightWage(worker, basicInfo),
      holidayPay: holidayAllowance(worker, basicInfo),
      extraPay: extraPayTotal(worker, basicInfo),
    })),
    shown,
    title
  );

/** A past timesheet, with the amounts that were stored when it was put away. */
export const buildRecordExportTable = (record: SheetRecord, shown: ExportColumns, title = ""): ExportTable =>
  tableOf(record.rows, shown, title);

/** The settings the amounts were calculated with, as the short lines printed on an export. */
export const exportBasisLines = (basis: SheetRecord["basis"]): string[] => [
  `최저 시급 ${basis.minimumWage.toLocaleString("ko-KR")}원`,
  `야간 수당 ${basis.lateNightWorkMultiplier}배`,
  `주휴 수당 주 ${basis.holidayAllowanceMinimumWorkTime}시간 이상`,
  `주 근무 ${basis.weeklyWorkingDays}일`,
];

/**
 * Everything an export window needs to know about what it is exporting,
 * so the same window serves the current timesheet and a past one.
 */
export interface ExportSource {
  table(shown: ExportColumns, title: string): ExportTable;
  basis: string[];
  /** printed under the title, for example "2026년 12월 4일 작성" */
  dateLine: string;
}

/** A value as it is printed: hours with two decimals, money in whole won with commas. */
export const exportCellText = (kind: ExportCellKind, value: ExportValue | null): string => {
  if (value === null) return "";
  if (typeof value === "string") return value;
  if (!Number.isFinite(value)) return "";
  if (kind === "hours") return value.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return Math.round(value).toLocaleString("ko-KR");
};
