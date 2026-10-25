import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FIXED_DAY_TYPES, resolveDayType, type DayCalendar, type DayType } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import { newId } from "@/lib/ids";
import { cn } from "@/lib/utils";
import { colorFor } from "./dayTypeColors";
import { parseHolidayFile, SHIPPED_HOLIDAY_FILES } from "./holidayFile";

interface Props {
  calendar: DayCalendar;
  onChange: (next: DayCalendar) => void;
  initialYear?: number;
  initialMonth?: number;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function DayTypeCalendar({ calendar, onChange, initialYear, initialMonth }: Props) {
  const today = new Date();
  const [year, setYear] = useState(initialYear ?? today.getFullYear());
  const [month, setMonth] = useState(initialMonth ?? today.getMonth() + 1);
  const [brush, setBrush] = useState<DayType | "auto">("holiday");
  const [newLabel, setNewLabel] = useState("");
  const [newColor, setNewColor] = useState("#2563eb");
  const fileInput = useRef<HTMLInputElement>(null);

  const markable = (FIXED_DAY_TYPES.filter((t) => t !== "restday") as DayType[]).concat(calendar.customTypes.map((c) => c.id));

  const prev = () => (month === 1 ? (setYear(year - 1), setMonth(12)) : setMonth(month - 1));
  const next = () => (month === 12 ? (setYear(year + 1), setMonth(1)) : setMonth(month + 1));

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];

  const paint = (date: string) => {
    const overrides = { ...calendar.overrides };
    if (brush === "auto") delete overrides[date];
    else overrides[date] = brush;
    onChange({ ...calendar, overrides });
  };

  const toggleWeekend = (wd: number) => {
    const set = new Set(calendar.weekendWeekdays);
    set.has(wd) ? set.delete(wd) : set.add(wd);
    onChange({ ...calendar, weekendWeekdays: [...set].sort() });
  };

  const load = (days: Record<string, string>, label: string) => {
    onChange({ ...calendar, overrides: { ...calendar.overrides, ...days } });
    toast.success(`${label} ${Object.keys(days).length}일을 불러왔습니다.`);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const result = parseHolidayFile(await file.text());
    if (!result.ok) { toast.error(result.errors.join("\n")); return; }
    load(result.file.days, `${result.file.year}년 파일`);
  };

  const addCustom = () => {
    if (!newLabel.trim()) return;
    onChange({ ...calendar, customTypes: [...calendar.customTypes, { id: newId(), label: newLabel.trim(), color: newColor }] });
    setNewLabel("");
  };

  const removeCustom = (id: string) => {
    const overrides = Object.fromEntries(Object.entries(calendar.overrides).filter(([, t]) => t !== id));
    onChange({ ...calendar, overrides, customTypes: calendar.customTypes.filter((c) => c.id !== id) });
  };

  return (
    <div className="flex flex-col gap-3 bg-white rounded-md border p-3">
      <div className="flex items-center justify-between">
        <Button size="icon" variant="ghost" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="font-medium">{year}년 {month}월</span>
        <Button size="icon" variant="ghost" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">칠할 유형:</span>
        <button type="button" onClick={() => setBrush("auto")} className={cn("px-2 py-1 rounded border", brush === "auto" && "ring-2 ring-green-600")}>자동(지정 해제)</button>
        {markable.map((t) => (
          <button key={t} type="button" onClick={() => setBrush(t)} className={cn("px-2 py-1 rounded border flex items-center gap-1", brush === t && "ring-2 ring-green-600")}>
            <span className="inline-block w-3 h-3 rounded-sm border" style={{ background: colorFor(t, calendar.customTypes) }} />
            {dayTypeLabel(t, calendar.customTypes)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {WEEKDAYS.map((w, wd) => (
          <button key={w} type="button" onClick={() => toggleWeekend(wd)} title="클릭하면 주말 요일을 켜고 끕니다"
            className={cn("py-1 rounded", calendar.weekendWeekdays.includes(wd) ? "bg-gray-200 font-semibold" : "text-muted-foreground")}>
            {w}
          </button>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`e${i}`} />;
          const type = resolveDayType(calendar, null, date);
          const overridden = date in calendar.overrides;
          return (
            <button key={date} type="button" onClick={() => paint(date)}
              className={cn("h-10 rounded border flex flex-col items-center justify-center", overridden ? "border-gray-400" : "border-gray-100")}
              title={dayTypeLabel(type, calendar.customTypes)}>
              <span>{Number(date.slice(8))}</span>
              {type !== "weekday" && <span className="w-6 h-1 rounded" style={{ background: colorFor(type, calendar.customTypes) }} />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {SHIPPED_HOLIDAY_FILES.map((f) => (
          <Button key={f.year} size="sm" variant="outline" onClick={() => load(f.days, `${f.year}년 공휴일`)}>{f.year}년 공휴일 불러오기</Button>
        ))}
        <input ref={fileInput} type="file" accept=".json" className="hidden" onChange={onFile} />
        <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>파일에서 불러오기</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">사용자 유형:</span>
        {calendar.customTypes.map((c) => (
          <span key={c.id} className="flex items-center gap-1 px-2 py-1 rounded border">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ background: c.color }} />{c.label}
            <button type="button" className="text-destructive ml-1" onClick={() => removeCustom(c.id)} aria-label="삭제">×</button>
          </span>
        ))}
        <Input className="w-28 h-8" placeholder="유형 이름" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
        <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="h-8 w-10 p-0 border rounded" aria-label="색" />
        <Button size="sm" variant="outline" onClick={addCustom}>유형 추가</Button>
      </div>
    </div>
  );
}
