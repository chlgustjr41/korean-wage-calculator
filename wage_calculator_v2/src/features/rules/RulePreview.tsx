import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, calculateMonth, type CustomDayType, type DayType, type Rule } from "@/engine";
import { CATEGORY_LABELS, dayTypeLabel } from "@/lib/describeRule";
import { hours, won } from "@/lib/format";
import { buildPreviewInput, type PreviewSample } from "./preview";

interface Props {
  rule: Rule;
  customTypes: CustomDayType[];
  minimumWage: number;
}

export default function RulePreview({ rule, customTypes, minimumWage }: Props) {
  const [s, setS] = useState<PreviewSample>({
    hourlyWage: minimumWage || 10320, weeklyContractedHours: 20, contractedHoursThatDay: 5,
    date: "2026-10-05", start: "18:00", end: "00:00", breakMinutes: 0, dayType: "weekday",
  });
  const set = (p: Partial<PreviewSample>) => setS({ ...s, ...p });

  const result = useMemo(() => {
    try {
      return calculateMonth(buildPreviewInput(rule, s, minimumWage)).workers[0];
    } catch {
      return null;
    }
  }, [rule, s, minimumWage]);

  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];
  const ruleLines = result?.lines.filter((l) => l.ruleId === rule.id) ?? [];

  return (
    <div className="flex flex-col gap-3 bg-white rounded-md border p-3 text-sm">
      <h4 className="font-semibold">미리보기</h4>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">직원 시급</Label><Input type="number" value={s.hourlyWage} onChange={(e) => set({ hourlyWage: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">주 소정근로시간</Label><Input type="number" step={0.5} value={s.weeklyContractedHours} onChange={(e) => set({ weeklyContractedHours: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">그날 계약시간</Label><Input type="number" step={0.5} value={s.contractedHoursThatDay} onChange={(e) => set({ contractedHoursThatDay: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">날짜</Label><Input type="date" value={s.date} onChange={(e) => set({ date: e.target.value })} /></div>
        <div><Label className="text-xs">출근</Label><Input type="time" step={900} value={s.start} onChange={(e) => set({ start: e.target.value })} /></div>
        <div><Label className="text-xs">퇴근</Label><Input type="time" step={900} value={s.end} onChange={(e) => set({ end: e.target.value })} /></div>
        <div><Label className="text-xs">휴게(분)</Label><Input type="number" step={5} value={s.breakMinutes} onChange={(e) => set({ breakMinutes: Number(e.target.value) })} /></div>
        <div>
          <Label className="text-xs">날짜 유형</Label>
          <Select value={s.dayType} onValueChange={(t) => set({ dayType: t })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{allTypes.map((t) => <SelectItem key={t} value={t}>{dayTypeLabel(t, customTypes)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t pt-2">
        {!result && <p className="text-destructive">미리보기를 계산할 수 없습니다. 입력값을 확인하세요.</p>}
        {result && ruleLines.length === 0 && <p className="text-muted-foreground">이 규칙은 예시 근무에 적용되지 않습니다.</p>}
        {result && ruleLines.length > 0 && (
          <table className="w-full">
            <thead><tr className="text-left text-xs text-muted-foreground"><th>항목</th><th>시간</th><th>시간당</th><th className="text-right">금액</th></tr></thead>
            <tbody>
              {ruleLines.map((l, i) => (
                <tr key={i}>
                  <td>{CATEGORY_LABELS[l.category]} · {l.ruleName}{l.weekId ? ` (주 ${l.weekId})` : ""}</td>
                  <td>{hours(l.hours)}</td>
                  <td>{won(l.ratePerHour)}</td>
                  <td className="text-right">{won(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {result && <p className="text-xs text-muted-foreground mt-2">예시 근무 전체 지급액(기본 시급 포함): {won(result.gross)}</p>}
      </div>
    </div>
  );
}
