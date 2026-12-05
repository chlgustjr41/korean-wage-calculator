import writeXlsxFile from "write-excel-file";
import { ExportTable } from "./exportTable";

const border = { borderColor: "#C0C0C0", borderStyle: "thin" };
const headerCell = (value: string) => ({ value, fontWeight: "bold", align: "center", ...border });

/**
 * The cells of the sheet: the title when there is one, a header, one row per worker and the grand total.
 * Without a title this is the sheet as it always was.
 */
export const excelRows = (table: ExportTable): (object | null)[][] => {
  const header = table.columns.map((column) => headerCell(column.label));

  const rows = table.rows.map((row) =>
    row.map((value, c) => {
      const kind = table.columns[c].kind;
      if (kind === "hours") return { value, align: "center", format: "#,##0.00", ...border };
      if (kind === "money") return { value, align: "right", format: "#,##0", ...border };
      if (kind === "note") return { value: "", ...border };
      return { value, align: "center", ...border };
    })
  );

  // Blank cells that push the total under the last column.
  const spacing: object[] = table.columns.slice(0, -1).map(() => ({}));
  const data: (object | null)[][] = [];

  if (table.title) {
    // One cell across the whole table, then an empty row before the header.
    data.push([
      { value: table.title, fontWeight: "bold", fontSize: 14, span: table.columns.length },
      ...table.columns.slice(1).map(() => null),
    ]);
    data.push(table.columns.map(() => ({})));
  }

  data.push(header, ...rows, [...spacing, {}]);

  if (table.grandTotal !== null) {
    data.push([...spacing, headerCell("총 급여")]);
    data.push([...spacing, { value: table.grandTotal, align: "right", format: "#,##0", ...border }]);
  }
  return data;
};

export const excelColumnWidths = (table: ExportTable): { width: number }[] =>
  table.columns.map((column) => ({
    width: column.key === "index" ? 5 : column.key === "name" ? 10 : column.key === "totalWage" ? 24 : 15,
  }));

export const EXCEL_FILE_NAME = "급여 계산 결과.xlsx";

/** Downloads the result sheet. */
export const exportWageExcel = async (table: ExportTable): Promise<void> => {
  await writeXlsxFile(excelRows(table) as any, {
    columns: excelColumnWidths(table),
    fileName: EXCEL_FILE_NAME,
    orientation: "landscape",
  } as any);
};
