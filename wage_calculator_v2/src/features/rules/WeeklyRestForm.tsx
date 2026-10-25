import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WeeklyRestRule } from "@/engine";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: WeeklyRestRule;
  minimumWage: number;
  onChange: (next: WeeklyRestRule) => void;
}

export default function WeeklyRestForm({ value, minimumWage, onChange }: Props) {
  const set = (p: Partial<WeeklyRestRule>) => onChange({ ...value, ...p });
  const capText = value.capHours == null ? "주 시간" : `min(주 시간, ${value.capHours})`;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label>주 시간 기준</Label>
          <Select value={value.basis} onValueChange={(b) => set({ basis: b as WeeklyRestRule["basis"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contracted">계약 근무시간 (법정)</SelectItem>
              <SelectItem value="actual">실제 근무시간 (기존 계산기)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label>최소 주 시간</Label>
          <Input type="number" min={0} step={0.5} value={value.minWeeklyHours} onChange={(e) => set({ minWeeklyHours: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>상한 시간 (비우면 없음)</Label>
          <Input type="number" min={1} value={value.capHours ?? ""} onChange={(e) => set({ capHours: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>나누는 값</Label>
          <Input type="number" min={0.1} step={0.5} value={value.divisor} onChange={(e) => set({ divisor: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>곱하는 시간</Label>
          <Input type="number" min={0.1} step={0.5} value={value.unitHours} onChange={(e) => set({ unitHours: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>배율</Label>
          <Input type="number" min={0} step={0.1} value={value.multiplier} onChange={(e) => set({ multiplier: Number(e.target.value) })} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireAttendance} onCheckedChange={(c) => set({ requireAttendance: c === true })} />
        개근해야 지급 (계약 근무일에 빠지면 그 주는 없음)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireEmployedThroughRestDay} onCheckedChange={(c) => set({ requireEmployedThroughRestDay: c === true })} />
        그 주 마지막 날까지 재직해야 지급
      </label>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => set({ rateBase })} />
      <p className="text-sm bg-green-50 border border-green-200 rounded p-2">
        주휴시간 = {capText} ÷ {value.divisor} × {value.unitHours} · 지급액 = 주휴시간 × R × {value.multiplier}
      </p>
    </div>
  );
}
