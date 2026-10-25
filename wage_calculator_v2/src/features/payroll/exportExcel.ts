import writeXlsxFile, { type Row } from "write-excel-file";
import type { MonthlyPayResult, RuleCategory, Worker } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";

const CATS: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

export async function exportPayrollExcel(result: MonthlyPayResult, workers: Worker[], label: string) {
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "알 수 없는 직원";
  const summary: Row[] = [
    [{ value: "직원", fontWeight: "bold" }, ...CATS.map((c) => ({ value: CATEGORY_LABELS[c], fontWeight: "bold" as const })), { value: "합계", fontWeight: "bold" }],
    ...result.workers.map((w) => [
      { value: nameOf(w.workerId) },
      ...CATS.map((c) => ({ value: Math.round(w.totals[c]), type: Number })),
      { value: Math.round(w.gross), type: Number },
    ]),
    [{ value: "총계", fontWeight: "bold" }, ...CATS.map(() => ({ value: "" })), { value: Math.round(result.totalGross), type: Number }],
  ];
  const lines: Row[] = [
    ["직원", "구분", "규칙", "날짜", "주", "시간", "시간당", "금액"].map((v) => ({ value: v, fontWeight: "bold" as const })),
    ...result.workers.flatMap((w) =>
      w.lines.map((l) => [
        { value: nameOf(w.workerId) },
        { value: CATEGORY_LABELS[l.category] },
        { value: l.ruleName },
        { value: l.date ?? "" },
        { value: l.weekId ?? "" },
        { value: Math.round(l.hours * 100) / 100, type: Number },
        { value: Math.round(l.ratePerHour), type: Number },
        { value: Math.round(l.amount), type: Number },
      ])
    ),
  ];
  await writeXlsxFile([summary, lines], { sheets: ["요약", "내역"], fileName: `급여_${label}.xlsx` });
}
