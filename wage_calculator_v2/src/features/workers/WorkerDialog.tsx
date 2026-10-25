import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { ContractDay, Worker } from "@/engine";
import { contractMinutes } from "@/engine";
import { WEEKDAY_LABELS, hours } from "@/lib/format";
import { newId } from "@/lib/ids";

interface Props {
  open: boolean;
  initial: Worker | null;
  minimumWage: number;
  onClose: () => void;
  onSave: (worker: Worker) => void;
}

type Row = { enabled: boolean; start: string; end: string; breakMinutes: string };

const emptyRow = (): Row => ({ enabled: false, start: "10:00", end: "16:00", breakMinutes: "30" });

function toRows(contract: Worker["contract"]): Row[] {
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => {
    const day = contract[wd];
    return day ? { enabled: true, start: day.start, end: day.end, breakMinutes: String(day.breakMinutes) } : emptyRow();
  });
}

export default function WorkerDialog({ open, initial, minimumWage, onClose, onSave }: Props) {
  const [name, setName] = useState("");
  const [wage, setWage] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [restWeekday, setRestWeekday] = useState<string>("none");
  const [rows, setRows] = useState<Row[]>(toRows({}));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setWage(initial ? String(initial.hourlyWage) : String(minimumWage));
    setStartDate(initial?.startDate ?? "");
    setEndDate(initial?.endDate ?? "");
    setRestWeekday(initial?.restWeekday == null ? "none" : String(initial.restWeekday));
    setRows(toRows(initial?.contract ?? {}));
    setError(null);
  }, [open, initial, minimumWage]);

  const updateRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  const weeklyMinutes = rows.reduce((n, r) => n + (r.enabled ? contractMinutes({ start: r.start, end: r.end, breakMinutes: Number(r.breakMinutes) || 0 }) : 0), 0);

  const submit = () => {
    const hourlyWage = Number(wage);
    if (!name.trim()) return setError("이름을 입력하세요.");
    if (!(hourlyWage > 0)) return setError("시급은 0보다 커야 합니다.");
    if (startDate && endDate && endDate < startDate) return setError("퇴사일이 입사일보다 앞설 수 없습니다.");
    const rest = restWeekday === "none" ? null : Number(restWeekday);
    if (rest !== null && rows[rest].enabled) return setError(`${WEEKDAY_LABELS[rest]}요일은 주휴일이므로 계약 근무일이 될 수 없습니다.`);
    const contract: Record<number, ContractDay | null> = {};
    for (let wd = 0; wd < 7; wd++) {
      const r = rows[wd];
      if (!r.enabled) continue;
      if (r.start === r.end) return setError(`${WEEKDAY_LABELS[wd]}요일의 시작과 종료 시각이 같습니다.`);
      contract[wd] = { start: r.start, end: r.end, breakMinutes: Number(r.breakMinutes) || 0 };
    }
    onSave({
      id: initial?.id ?? newId(),
      name: name.trim(),
      hourlyWage,
      startDate: startDate || null,
      endDate: endDate || null,
      restWeekday: rest,
      contract,
      active: initial?.active ?? true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{initial ? "직원 수정" : "직원 추가"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Label>이름</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>시급 (원)</Label>
            <Input type="number" step={10} value={wage} onChange={(e) => setWage(e.target.value)} />
            {Number(wage) > 0 && Number(wage) < minimumWage && (
              <span className="text-xs text-destructive">설정된 최저시급 {minimumWage.toLocaleString()}원보다 낮습니다.</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <Label>입사일 (선택)</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>퇴사일 (선택)</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        <div className="mt-2">
          <Label className="font-semibold">계약 근무시간 (소정근로)</Label>
          <p className="text-xs text-muted-foreground mb-2">주휴수당·연장·유급휴일 판단의 기준입니다. 주 {hours(weeklyMinutes / 60)}</p>
          <div className="grid grid-cols-[2rem_3rem_1fr_1fr_5rem] gap-2 items-center text-sm">
            <span />
            <span />
            <span className="text-muted-foreground">시작</span>
            <span className="text-muted-foreground">종료</span>
            <span className="text-muted-foreground">휴게(분)</span>
            {rows.map((row, wd) => (
              <div key={wd} className="contents">
                <Checkbox checked={row.enabled} onCheckedChange={(v) => updateRow(wd, { enabled: v === true })} />
                <span>{WEEKDAY_LABELS[wd]}</span>
                <Input type="time" step={900} disabled={!row.enabled} value={row.start} onChange={(e) => updateRow(wd, { start: e.target.value })} />
                <Input type="time" step={900} disabled={!row.enabled} value={row.end} onChange={(e) => updateRow(wd, { end: e.target.value })} />
                <Input type="number" min={0} step={5} disabled={!row.enabled} value={row.breakMinutes} onChange={(e) => updateRow(wd, { breakMinutes: e.target.value })} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2">
          <Label className="font-semibold">주휴일</Label>
          <RadioGroup className="flex flex-wrap gap-3 mt-1" value={restWeekday} onValueChange={setRestWeekday}>
            <div className="flex items-center gap-1"><RadioGroupItem value="none" id="rest-none" /><Label htmlFor="rest-none">없음</Label></div>
            {WEEKDAY_LABELS.map((label, wd) => (
              <div key={wd} className="flex items-center gap-1">
                <RadioGroupItem value={String(wd)} id={`rest-${wd}`} />
                <Label htmlFor={`rest-${wd}`}>{label}</Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>취소</Button>
          <Button onClick={submit}>저장</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
