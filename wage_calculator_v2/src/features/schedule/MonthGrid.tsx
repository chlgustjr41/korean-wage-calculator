import { addDays, format, getDay, parseISO, subDays } from "date-fns";
import { resolveDayType, weekForDate, type Config, type PayPeriod, type Shift, type Worker } from "@/engine";
import { colorFor } from "@/features/calendar/dayTypeColors";
import { cn } from "@/lib/utils";

interface Props {
  config: Config;
  period: PayPeriod;
  year: number;
  month: number;
  shifts: Shift[];
  workers: Worker[];
  onCellClick: (date: string) => void;
  onShiftClick: (shift: Shift) => void;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const fmt = (d: Date) => format(d, "yyyy-MM-dd");

export default function MonthGrid({ config, period, year, month, shifts, workers, onCellClick, onShiftClick }: Props) {
  const columnStart = config.week.mode === "weekday" ? config.week.startWeekday : 1;
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  let gridStart = parseISO(period.start) < monthStart ? parseISO(period.start) : monthStart;
  while (getDay(gridStart) !== columnStart) gridStart = subDays(gridStart, 1);
  let gridEnd = parseISO(period.end) > monthEnd ? parseISO(period.end) : monthEnd;
  while (getDay(addDays(gridEnd, 1)) !== columnStart) gridEnd = addDays(gridEnd, 1);

  const rows: string[][] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 7)) rows.push(Array.from({ length: 7 }, (_, i) => fmt(addDays(d, i))));
  const headers = Array.from({ length: 7 }, (_, i) => WEEKDAYS[(columnStart + i) % 7]);
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "?";
  const weekIndex = new Map(period.weeks.map((w, i) => [w.id, i]));

  return (
    <div className="bg-white rounded-md border overflow-x-auto">
      <div className="grid grid-cols-7 text-center text-xs font-semibold border-b">
        {headers.map((h) => <div key={h} className="py-1">{h}</div>)}
      </div>
      {rows.map((row) => (
        <div key={row[0]} className="grid grid-cols-7 border-b last:border-b-0">
          {row.map((date) => {
            const week = weekForDate(period, date);
            const idx = week ? weekIndex.get(week.id) ?? 0 : 0;
            const inPeriod = !!week;
            const isWeekStart = week?.start === date;
            const type = resolveDayType(config.calendar, null, date);
            const dayShifts = shifts.filter((s) => s.date === date);
            return (
              <div
                key={date}
                role="button"
                tabIndex={0}
                onClick={() => onCellClick(date)}
                onKeyDown={(e) => e.key === "Enter" && onCellClick(date)}
                className={cn(
                  "min-h-[5.5rem] p-1 text-xs border-r last:border-r-0 cursor-pointer align-top",
                  inPeriod ? (idx % 2 === 0 ? "bg-green-50/60" : "bg-white") : "bg-gray-100 text-gray-400",
                  isWeekStart && "border-l-4 border-l-green-700"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{Number(date.slice(8))}</span>
                  {type !== "weekday" && <span className="w-2 h-2 rounded-full" style={{ background: colorFor(type, config.calendar.customTypes) }} />}
                </div>
                {isWeekStart && week && (
                  <div className="text-[10px] text-green-800">{idx + 1}주차 {week.start.slice(5).replace("-", "/")}~{week.end.slice(5).replace("-", "/")}</div>
                )}
                <div className="flex flex-col gap-0.5 mt-1">
                  {dayShifts.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onShiftClick(s); }}
                      className={cn("text-left rounded px-1 truncate", s.kind === "leave" ? "bg-yellow-100" : "bg-green-100 hover:bg-green-200")}
                    >
                      {nameOf(s.workerId)} {s.kind === "leave" ? "휴가" : `${s.start}~${s.end}`}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
