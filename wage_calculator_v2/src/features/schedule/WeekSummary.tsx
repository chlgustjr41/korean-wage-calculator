import { paidMinutes, type Config, type PayPeriod, type Shift, type Worker } from "@/engine";
import { hours } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Props {
  config: Config;
  period: PayPeriod;
  shifts: Shift[];
  workers: Worker[];
}

export default function WeekSummary({ config, period, shifts, workers }: Props) {
  const limit = config.week.hourLimitWarning;
  return (
    <div className="bg-white rounded-md border p-3 overflow-x-auto">
      <h3 className="font-semibold mb-2 text-sm">주차 요약 {limit ? `(경고 기준 ${limit}시간)` : ""}</h3>
      <table className="text-sm w-full">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="pr-3">주차</th>
            {workers.map((w) => <th key={w.id} className="pr-3">{w.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {period.weeks.map((week, i) => (
            <tr key={week.id} className="border-t">
              <td className="pr-3 py-1 whitespace-nowrap">{i + 1}주차 <span className="text-muted-foreground">{week.start.slice(5)}~{week.end.slice(5)}</span></td>
              {workers.map((w) => {
                const h = shifts
                  .filter((s) => s.workerId === w.id && s.kind === "work" && s.date >= week.start && s.date <= week.end)
                  .reduce((n, s) => n + paidMinutes(s), 0) / 60;
                const over = limit != null && h > limit;
                return <td key={w.id} className={cn("pr-3 py-1", over && "text-destructive font-semibold")}>{h > 0 ? hours(h) : "-"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
