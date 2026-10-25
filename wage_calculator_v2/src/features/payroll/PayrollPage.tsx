import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useActiveConfig, useShifts, useWorkers } from "@/data/hooks";
import { UNKNOWN_WORKER_ID, calculateMonth, paidMinutes } from "@/engine";
import { hours, neighborMonths, won } from "@/lib/format";
import { useMonthState } from "@/features/schedule/SchedulePage";
import WorkerBreakdown from "./WorkerBreakdown";
import { exportPayrollExcel } from "./exportExcel";

export default function PayrollPage() {
  const { year, month, prev, next } = useMonthState();
  const { config } = useActiveConfig();
  const { data: workers = [] } = useWorkers();
  const { data: shifts = [], isLoading } = useShifts(neighborMonths(year, month));

  const result = useMemo(
    () => (config ? calculateMonth({ config, workers: workers.filter((w) => w.active), shifts, year, month }) : null),
    [config, workers, shifts, year, month]
  );

  if (!config) return <p className="text-muted-foreground">먼저 설정에서 사용할 설정을 고르세요.</p>;
  if (isLoading || !result) return null;

  const nameOf = (id: string) => (id === UNKNOWN_WORKER_ID ? "알 수 없는 직원" : workers.find((w) => w.id === id)?.name ?? id);
  const label = `${year}-${String(month).padStart(2, "0")}`;

  // Counted from the shifts: category hours cannot be summed, because a night multiplier rule takes hours out of BASE.
  const activeIds = new Set(workers.filter((w) => w.active).map((w) => w.id));
  const totalHours =
    shifts
      .filter((s) => s.kind === "work" && activeIds.has(s.workerId) && s.date >= result.period.start && s.date <= result.period.end)
      .reduce((n, s) => n + paidMinutes(s), 0) / 60;
  const weeklyRestTotal = result.workers.reduce((n, w) => n + w.totals.WEEKLY_REST, 0);
  const summary = [
    { label: "총 지급액", value: won(result.totalGross) },
    { label: "직원 수", value: `${result.workers.length}명` },
    { label: "총 근무시간", value: hours(totalHours) },
    { label: "주휴수당 합계", value: won(weeklyRestTotal) },
  ];

  const onExport = () =>
    exportPayrollExcel(result, workers, label).catch((e) => toast.error(`내보내기 실패: ${(e as Error).message}`));

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
          <h2 className="text-xl font-semibold">{year}년 {month}월 급여</h2>
          <Button size="icon" variant="outline" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">{result.period.start} ~ {result.period.end} · {config.name}</span>
        </div>
        <Button variant="outline" onClick={onExport}>엑셀 내보내기</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="payroll-summary">
        {summary.map((s) => (
          <Card key={s.label} className="p-3 flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{s.label}</span>
            <span className="text-lg font-semibold">{s.value}</span>
          </Card>
        ))}
      </div>

      {result.workers.map((w) => <WorkerBreakdown key={w.workerId} name={nameOf(w.workerId)} result={w} />)}
      {result.workers.length === 0 && <p className="text-muted-foreground">직원과 근무 기록이 없습니다.</p>}

      <div className="flex items-center justify-between bg-white rounded-md border p-4">
        <span className="font-semibold">총 지급액</span>
        <span className="text-xl font-semibold">{won(result.totalGross)}</span>
      </div>
      <p className="text-xs text-muted-foreground">금액은 원 단위로 반올림해 표시하며 계산은 반올림 없이 합니다. 4대보험·소득세 공제는 포함하지 않습니다.</p>
    </div>
  );
}
