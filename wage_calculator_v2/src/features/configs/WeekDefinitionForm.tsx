import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WeekDefinition } from "@/engine";
import { WEEKDAY_LABELS } from "@/lib/format";

interface Props {
  value: WeekDefinition;
  readOnly: boolean;
  onChange: (next: WeekDefinition) => void;
}

export default function WeekDefinitionForm({ value, readOnly, onChange }: Props) {
  const set = (patch: Partial<WeekDefinition>) => onChange({ ...value, ...patch });
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="flex flex-col gap-1">
        <Label>주 계산 방식</Label>
        <Select value={value.mode} onValueChange={(v) => set({ mode: v as WeekDefinition["mode"] })} disabled={readOnly}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="weekday">요일 기준 (매주 같은 요일에 시작)</SelectItem>
            <SelectItem value="date">날짜 기준 (매월 같은 날짜부터 7일씩)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {value.mode === "weekday" ? (
        <>
          <div className="flex flex-col gap-1">
            <Label>주 시작 요일</Label>
            <Select value={String(value.startWeekday)} onValueChange={(v) => set({ startWeekday: Number(v) })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {WEEKDAY_LABELS.map((l, wd) => <SelectItem key={wd} value={String(wd)}>{l}요일</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>월에 걸친 주의 귀속</Label>
            <Select value={value.monthAttribution} onValueChange={(v) => set({ monthAttribution: v as WeekDefinition["monthAttribution"] })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weekEnd">주의 마지막 날이 속한 달</SelectItem>
                <SelectItem value="weekStart">주의 첫날이 속한 달</SelectItem>
                <SelectItem value="majority">날이 더 많이 속한 달</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <Label>시작 날짜 (1~28일)</Label>
            <Input type="number" min={1} max={28} value={value.startDayOfMonth} disabled={readOnly}
              onChange={(e) => set({ startDayOfMonth: Math.min(28, Math.max(1, Number(e.target.value) || 1)) })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>7일이 안 되는 마지막 구간</Label>
            <Select value={value.remainder} onValueChange={(v) => set({ remainder: v as WeekDefinition["remainder"] })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="separate">따로 한 주로 계산</SelectItem>
                <SelectItem value="merge">앞 주에 합침</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      <div className="flex flex-col gap-1">
        <Label>주당 근무시간 경고 기준 (시간, 비우면 없음)</Label>
        <Input type="number" min={1} value={value.hourLimitWarning ?? ""} disabled={readOnly}
          onChange={(e) => set({ hourLimitWarning: e.target.value === "" ? null : Number(e.target.value) })} />
      </div>
    </div>
  );
}
