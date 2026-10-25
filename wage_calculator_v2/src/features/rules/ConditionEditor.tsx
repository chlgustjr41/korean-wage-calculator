import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, type Condition, type CustomDayType, type DayType } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import { WEEKDAY_LABELS } from "@/lib/format";
import { CONDITION_KINDS, defaultCondition } from "./defaults";

interface Props {
  conditions: Condition[];
  customTypes: CustomDayType[];
  onChange: (next: Condition[]) => void;
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function ConditionEditor({ conditions, customTypes, onChange }: Props) {
  const update = (i: number, c: Condition) => onChange(conditions.map((x, j) => (j === i ? c : x)));
  const remove = (i: number) => onChange(conditions.filter((_, j) => j !== i));
  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];

  return (
    <div className="flex flex-col gap-2">
      {conditions.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 border rounded-md p-2 bg-white">
          <Select value={c.kind} onValueChange={(k) => update(i, defaultCondition(k as Condition["kind"]))}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>{CONDITION_KINDS.map((k) => <SelectItem key={k.kind} value={k.kind}>{k.label}</SelectItem>)}</SelectContent>
          </Select>

          {c.kind === "timeOfDay" && (
            <>
              <Input type="time" step={900} className="w-28" value={c.from} onChange={(e) => update(i, { ...c, from: e.target.value })} />
              <span>~</span>
              <Input type="time" step={900} className="w-28" value={c.to} onChange={(e) => update(i, { ...c, to: e.target.value })} />
              <span className="text-xs text-muted-foreground">자정을 넘겨도 됩니다</span>
            </>
          )}
          {c.kind === "dayType" && allTypes.map((t) => (
            <label key={t} className="flex items-center gap-1 text-sm">
              <Checkbox checked={c.in.includes(t)} onCheckedChange={() => update(i, { ...c, in: toggle(c.in, t) })} />
              {dayTypeLabel(t, customTypes)}
            </label>
          ))}
          {c.kind === "weekday" && WEEKDAY_LABELS.map((l, wd) => (
            <label key={wd} className="flex items-center gap-1 text-sm">
              <Checkbox checked={c.in.includes(wd)} onCheckedChange={() => update(i, { ...c, in: toggle(c.in, wd) })} />
              {l}
            </label>
          ))}
          {(c.kind === "beyondHoursDaily" || c.kind === "withinHoursDaily" || c.kind === "beyondHoursWeekly") && (
            <>
              <Input type="number" min={0.25} step={0.25} className="w-24" value={c.hours} onChange={(e) => update(i, { ...c, hours: Number(e.target.value) })} />
              <span className="text-sm">시간</span>
            </>
          )}
          {c.kind === "weeklyContractedHours" && (
            <>
              <Input type="number" min={0} step={0.5} className="w-24" value={c.hours} onChange={(e) => update(i, { ...c, hours: Number(e.target.value) })} />
              <Select value={c.op} onValueChange={(op) => update(i, { ...c, op: op as ">=" | "<" })}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value=">=">이상</SelectItem><SelectItem value="<">미만</SelectItem></SelectContent>
              </Select>
            </>
          )}
          {(c.kind === "beyondContractDaily" || c.kind === "beyondContractWeekly") && (
            <span className="text-xs text-muted-foreground">직원의 계약 근무시간을 넘긴 부분에 적용</span>
          )}
          <Button size="icon" variant="ghost" className="ml-auto text-destructive" onClick={() => remove(i)} aria-label="조건 삭제"><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <div>
        <Button variant="outline" size="sm" onClick={() => onChange([...conditions, defaultCondition("timeOfDay")])}>조건 추가</Button>
        <span className="text-xs text-muted-foreground ml-2">조건이 없으면 모든 근무시간에 적용됩니다. 여러 조건은 모두 만족해야 합니다.</span>
      </div>
    </div>
  );
}
