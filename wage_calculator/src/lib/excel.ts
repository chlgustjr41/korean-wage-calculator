import writeXlsxFile from "write-excel-file";
import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerInfo } from "../database/component/WorkerInfo";
import {
  dayNightWage,
  extraPayTotal,
  grandTotal,
  holidayAllowance,
  holidayAllowanceHours,
  TOTAL_PAY_LABEL,
} from "./wage";

/** Which optional columns go into the Excel file. The same choices are offered by both designs. */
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

const border = { borderColor: "#C0C0C0", borderStyle: "thin" };
const headerCell = (value: string) => ({ value, fontWeight: "bold", align: "center", ...border });

/** Builds the result sheet: one row per worker and the grand total. */
export const exportWageExcel = async (
  workers: WorkerInfo[],
  basicInfo: BasicInfo,
  shown: ExportColumns
): Promise<void> => {
  const columns: { width: number }[] = [{ width: 5 }, { width: 10 }];
  const header: object[] = [headerCell("#"), headerCell("이름")];

  (Object.keys(EXPORT_COLUMN_LABELS) as (keyof ExportColumns)[]).forEach((key) => {
    if (!shown[key]) return;
    columns.push({ width: key === "totalWage" ? 24 : 15 });
    header.push(headerCell(EXPORT_COLUMN_LABELS[key]));
  });
  const optionalCount = columns.length - 2;

  const rows: object[][] = workers.map((worker, i) => {
    const row: object[] = [
      { value: (i + 1).toString(), align: "center", ...border },
      { value: worker.name, align: "center", ...border },
    ];
    const pay = dayNightWage(worker, basicInfo);
    const allowance = holidayAllowance(worker, basicInfo);
    const extra = extraPayTotal(worker, basicInfo);
    if (shown.holidayWageHour)
      row.push({ value: holidayAllowanceHours(worker, basicInfo), align: "center", format: "#,##0.00", ...border });
    if (shown.wage) row.push({ value: pay, align: "right", format: "#,##0", ...border });
    if (shown.holidayWage) row.push({ value: allowance, align: "right", format: "#,##0", ...border });
    if (shown.extraWage) row.push({ value: extra, align: "right", format: "#,##0", ...border });
    if (shown.totalWage) row.push({ value: pay + allowance + extra, align: "right", format: "#,##0", ...border });
    if (shown.note) row.push({ value: "", ...border });
    return row;
  });

  // Blank cells that push the total under the last column.
  const spacing: object[] = [{}, {}];
  for (let i = 0; i < optionalCount - 1; i++) spacing.push({});

  const data: object[][] = [header, ...rows, [...spacing, {}]];

  // The total appears only when the sheet shows the total, or all of its parts.
  if (shown.totalWage || (shown.wage && shown.holidayWage && shown.extraWage)) {
    data.push([...spacing, headerCell("총 급여")]);
    data.push([...spacing, { value: grandTotal(workers, basicInfo), align: "right", format: "#,##0", ...border }]);
  }

  await writeXlsxFile(data as any, {
    columns,
    fileName: "급여 계산 결과.xlsx",
    orientation: "landscape",
  } as any);
};
