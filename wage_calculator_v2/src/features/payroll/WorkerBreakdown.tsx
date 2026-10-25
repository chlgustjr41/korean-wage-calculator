import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PayLine, RuleCategory, WorkerPayResult } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";
import { hours, won } from "@/lib/format";

const CATS: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

function groupLines(lines: PayLine[]): { key: string; title: string; lines: PayLine[]; total: number }[] {
  const map = new Map<string, PayLine[]>();
  for (const l of lines) {
    const key = `${l.category}|${l.ruleId}`;
    map.set(key, [...(map.get(key) ?? []), l]);
  }
  return [...map.entries()].map(([key, ls]) => {
    // A shift cut by a break or a time boundary yields several lines for one date and rate; show them as one.
    const merged = new Map<string, PayLine>();
    for (const l of ls) {
      const k = `${l.date ?? ""}|${l.weekId ?? ""}|${l.ratePerHour}`;
      const prev = merged.get(k);
      merged.set(k, prev ? { ...prev, hours: prev.hours + l.hours, amount: prev.amount + l.amount } : { ...l });
    }
    return {
      key,
      title: `${CATEGORY_LABELS[ls[0].category]} · ${ls[0].ruleName}`,
      lines: [...merged.values()].sort((a, b) => (a.date ?? a.weekId ?? "").localeCompare(b.date ?? b.weekId ?? "")),
      total: ls.reduce((n, l) => n + l.amount, 0),
    };
  });
}

export default function WorkerBreakdown({ name, result }: { name: string; result: WorkerPayResult }) {
  const [open, setOpen] = useState(false);
  const groups = groupLines(result.lines);
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">{name}</h3>
        <span className="text-lg font-semibold">{won(result.gross)}</span>
      </div>
      {result.warnings.map((w, i) => <Badge key={i} variant="destructive" className="w-fit">{w}</Badge>)}
      <table className="text-sm w-full">
        <thead><tr className="text-left text-xs text-muted-foreground"><th>구분</th><th>시간</th><th className="text-right">금액</th></tr></thead>
        <tbody>
          {CATS.map((c) => (
            <tr key={c} className="border-t">
              <td className="py-1">{CATEGORY_LABELS[c]}</td>
              <td>{c === "BASE" || c === "OVERTIME" || c === "NIGHT" || c === "HOLIDAY" ? hours(result.hours[c]) : ""}</td>
              <td className="text-right">{won(result.totals[c])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="ghost" size="sm" className="w-fit" onClick={() => setOpen(!open)}>{open ? "내역 닫기" : `내역 보기 (${result.lines.length}건)`}</Button>
      {open && (
        <div className="flex flex-col gap-2">
          {groups.map((g) => (
            <div key={g.key} className="border rounded p-2">
              <div className="flex justify-between text-sm font-medium"><span>{g.title}</span><span>{won(g.total)}</span></div>
              <table className="text-xs w-full mt-1">
                <tbody>
                  {g.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="w-28">{l.date ?? `주 ${l.weekId}`}</td>
                      <td>{hours(l.hours)}</td>
                      <td>× {won(l.ratePerHour)}</td>
                      <td className="text-right">{won(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
