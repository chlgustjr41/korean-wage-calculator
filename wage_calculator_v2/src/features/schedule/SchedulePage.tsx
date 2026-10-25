import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActiveConfig, useDeleteShift, useSaveShift, useShifts, useWorkers } from "@/data/hooks";
import { computePeriod, type Shift } from "@/engine";
import { neighborMonths } from "@/lib/format";
import MonthGrid from "./MonthGrid";
import ShiftDialog from "./ShiftDialog";
import WeekSummary from "./WeekSummary";
import { fillFromContract } from "./shiftUtils";

export function useMonthState() {
  const now = new Date();
  const [ym, setYm] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const prev = () => setYm(ym.month === 1 ? { year: ym.year - 1, month: 12 } : { ...ym, month: ym.month - 1 });
  const next = () => setYm(ym.month === 12 ? { year: ym.year + 1, month: 1 } : { ...ym, month: ym.month + 1 });
  return { ...ym, prev, next };
}

export default function SchedulePage() {
  const { year, month, prev, next } = useMonthState();
  const { config } = useActiveConfig();
  const { data: workers = [] } = useWorkers();
  const months = neighborMonths(year, month);
  const { data: shifts = [] } = useShifts(months);
  const saveShift = useSaveShift();
  const deleteShift = useDeleteShift();
  const [filter, setFilter] = useState("all");
  const [dialog, setDialog] = useState<{ open: boolean; date: string; shift: Shift | null }>({ open: false, date: "", shift: null });

  const period = useMemo(() => (config ? computePeriod(config.week, year, month) : null), [config, year, month]);
  const visibleWorkers = filter === "all" ? workers : workers.filter((w) => w.id === filter);
  const visibleShifts = filter === "all" ? shifts : shifts.filter((s) => s.workerId === filter);

  if (!config || !period) return <p className="text-muted-foreground">먼저 설정에서 사용할 설정을 고르세요.</p>;

  const onSave = (s: Shift) =>
    saveShift.mutate(s, {
      onSuccess: () => setDialog({ open: false, date: "", shift: null }),
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });

  const onDelete = (s: Shift) => {
    if (!window.confirm("이 근무 기록을 삭제할까요?")) return;
    deleteShift.mutate(s, { onSuccess: () => setDialog({ open: false, date: "", shift: null }) });
  };

  const fill = async () => {
    const created = fillFromContract(workers, shifts, period);
    if (created.length === 0) { toast.info("추가할 근무가 없습니다."); return; }
    if (!window.confirm(`계약 근무표대로 ${created.length}건을 추가할까요?`)) return;
    for (const s of created) await saveShift.mutateAsync(s);
    toast.success(`${created.length}건을 추가했습니다.`);
  };

  return (
    <div className="flex flex-col gap-4 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
          <h2 className="text-xl font-semibold">{year}년 {month}월</h2>
          <Button size="icon" variant="outline" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">급여 기간 {period.start} ~ {period.end} · {config.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">전체 직원</SelectItem>
              {workers.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={fill}>계약대로 채우기</Button>
        </div>
      </div>

      <MonthGrid
        config={config} period={period} year={year} month={month} shifts={visibleShifts} workers={workers}
        onCellClick={(date) => setDialog({ open: true, date, shift: null })}
        onShiftClick={(shift) => setDialog({ open: true, date: shift.date, shift })}
      />

      <WeekSummary config={config} period={period} shifts={shifts} workers={visibleWorkers} />

      <ShiftDialog
        open={dialog.open} date={dialog.date} initial={dialog.shift} workers={workers}
        others={shifts.filter((s) => s.id !== dialog.shift?.id)}
        onClose={() => setDialog({ open: false, date: "", shift: null })}
        onSave={onSave} onDelete={onDelete}
      />
    </div>
  );
}
