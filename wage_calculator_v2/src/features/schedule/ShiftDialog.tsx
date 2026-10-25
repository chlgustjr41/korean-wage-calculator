import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toMinutes, type Shift, type Worker } from "@/engine";
import { newId } from "@/lib/ids";
import { midBreak } from "@/features/rules/preview";
import { shiftFromContract, shiftsOverlap } from "./shiftUtils";

interface Props {
  open: boolean;
  date: string;
  initial: Shift | null;
  workers: Worker[];
  others: Shift[];
  onClose: () => void;
  onSave: (shift: Shift) => void;
  onDelete: (shift: Shift) => void;
}

export default function ShiftDialog({ open, date, initial, workers, others, onClose, onSave, onDelete }: Props) {
  const [workerId, setWorkerId] = useState("");
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("16:00");
  const [breaks, setBreaks] = useState<{ start: string; end: string }[]>([]);
  const [kind, setKind] = useState<Shift["kind"]>("work");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setWorkerId(initial?.workerId ?? workers[0]?.id ?? "");
    setStart(initial?.start ?? "10:00");
    setEnd(initial?.end ?? "16:00");
    setBreaks(initial?.breaks ?? []);
    setKind(initial?.kind ?? "work");
    setNote(initial?.note ?? "");
    setError(null);
  }, [open, initial, workers]);

  const crossesMidnight = toMinutes(end) <= toMinutes(start);

  const applyContract = () => {
    const w = workers.find((x) => x.id === workerId);
    if (!w) return;
    const s = shiftFromContract(w, date);
    if (!s) { setError("이 직원은 이 요일에 계약 근무가 없습니다."); return; }
    setStart(s.start); setEnd(s.end); setBreaks(s.breaks); setError(null);
  };

  const addBreak = () => setBreaks([...breaks, midBreak(start, end, 30)]);
  const updateBreak = (i: number, p: Partial<{ start: string; end: string }>) => setBreaks(breaks.map((b, j) => (j === i ? { ...b, ...p } : b)));

  const submit = () => {
    if (!workerId) return setError("직원을 고르세요.");
    if (kind === "work" && start === end) return setError("출근과 퇴근 시각이 같습니다.");
    const shift: Shift = { id: initial?.id ?? newId(), workerId, date, start, end, breaks: kind === "work" ? breaks : [], kind, note: note || undefined };
    if (kind === "work") {
      const s = toMinutes(start);
      let e = toMinutes(end);
      if (e <= s) e += 1440;
      for (const b of breaks) {
        let bs = toMinutes(b.start);
        let be = toMinutes(b.end);
        if (bs < s - 720) bs += 1440; // same next-day rule as the engine's paidIntervals
        if (be <= bs) be += 1440;
        if (bs < s || be > e) return setError("휴게시간이 근무시간 밖에 있습니다.");
      }
      const clash = others.find((o) => shiftsOverlap(shift, o));
      if (clash) return setError(`같은 직원의 다른 근무(${clash.date} ${clash.start}~${clash.end})와 겹칩니다.`);
    }
    onSave(shift);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{date} 근무 {initial ? "수정" : "추가"}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label>직원</Label>
            <Select value={workerId} onValueChange={setWorkerId}>
              <SelectTrigger><SelectValue placeholder="직원 선택" /></SelectTrigger>
              <SelectContent>{workers.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>구분</Label>
            <Select value={kind} onValueChange={(k) => setKind(k as Shift["kind"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="work">근무</SelectItem>
                <SelectItem value="leave">휴가 (출근 인정, 급여 없음)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {kind === "work" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1"><Label>출근</Label><Input type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} /></div>
                <div className="flex flex-col gap-1">
                  <Label>퇴근 {crossesMidnight && <span className="text-xs text-orange-600">(다음날)</span>}</Label>
                  <Input type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <Label>휴게 (무급)</Label>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={addBreak}>휴게 추가</Button>
                    <Button size="sm" variant="outline" onClick={applyContract}>계약대로</Button>
                  </div>
                </div>
                {breaks.map((b, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input type="time" step={300} value={b.start} onChange={(e) => updateBreak(i, { start: e.target.value })} />
                    <span>~</span>
                    <Input type="time" step={300} value={b.end} onChange={(e) => updateBreak(i, { end: e.target.value })} />
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setBreaks(breaks.filter((_, j) => j !== i))} aria-label="휴게 삭제"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="flex flex-col gap-1"><Label>메모</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter className="justify-between">
          {initial ? <Button variant="ghost" className="text-destructive" onClick={() => onDelete(initial)}>삭제</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>취소</Button>
            <Button onClick={submit}>저장</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
