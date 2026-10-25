import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, type CustomDayType, type DayType, type PaidHolidayRule } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: PaidHolidayRule;
  customTypes: CustomDayType[];
  minimumWage: number;
  onChange: (next: PaidHolidayRule) => void;
}

export default function PaidHolidayForm({ value, customTypes, minimumWage, onChange }: Props) {
  const set = (p: Partial<PaidHolidayRule>) => onChange({ ...value, ...p });
  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];
  const toggleType = (t: DayType) => set({ dayTypes: value.dayTypes.includes(t) ? value.dayTypes.filter((x) => x !== t) : [...value.dayTypes, t] });
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label>유급으로 보장할 날짜 유형</Label>
        <div className="flex flex-wrap gap-3 mt-1">
          {allTypes.map((t) => (
            <label key={t} className="flex items-center gap-1 text-sm">
              <Checkbox checked={value.dayTypes.includes(t)} onCheckedChange={() => toggleType(t)} />
              {dayTypeLabel(t, customTypes)}
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireScheduledDay} onCheckedChange={(c) => set({ requireScheduledDay: c === true })} />
        그 날이 직원의 계약 근무일일 때만 지급
      </label>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label>최소 주 소정근로시간 (비우면 없음)</Label>
          <Input type="number" min={0} value={value.minWeeklyContractedHours ?? ""} onChange={(e) => set({ minWeeklyContractedHours: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>지급 시간</Label>
          <Select value={value.hoursBasis} onValueChange={(h) => set({ hoursBasis: h as PaidHolidayRule["hoursBasis"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contractedThatDay">그날 계약시간</SelectItem>
              <SelectItem value="fixed">고정 시간</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {value.hoursBasis === "fixed" && (
          <div className="flex flex-col gap-1">
            <Label>고정 시간</Label>
            <Input type="number" min={0} step={0.5} value={value.fixedHours ?? ""} onChange={(e) => set({ fixedHours: e.target.value === "" ? null : Number(e.target.value) })} />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <Label>배율</Label>
          <Input type="number" min={0} step={0.1} value={value.multiplier} onChange={(e) => set({ multiplier: Number(e.target.value) })} />
        </div>
      </div>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => set({ rateBase })} />
      <p className="text-xs text-muted-foreground">쉬어도 지급되는 금액입니다. 그날 일하면 근무시간은 휴일 규칙으로 따로 계산되어 더해집니다. 같은 날 여러 유급휴일 규칙이 맞으면 가장 큰 금액 하나만 지급됩니다.</p>
    </div>
  );
}
