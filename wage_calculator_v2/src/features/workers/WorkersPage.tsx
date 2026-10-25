import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useActiveConfig, useDeleteWorker, useSaveWorker, useWorkers } from "@/data/hooks";
import { buildWorkerContext, type Worker } from "@/engine";
import { hours, won } from "@/lib/format";
import WorkerDialog from "./WorkerDialog";

export default function WorkersPage() {
  const { data: workers = [], isLoading } = useWorkers();
  const { config } = useActiveConfig();
  const save = useSaveWorker();
  const del = useDeleteWorker();
  const [editing, setEditing] = useState<Worker | null>(null);
  const [open, setOpen] = useState(false);
  const minimumWage = config?.minimumWage ?? 0;

  const onSave = (w: Worker) => {
    save.mutate(w, {
      onSuccess: () => { toast.success("저장했습니다."); setOpen(false); },
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });
  };

  const onDelete = (w: Worker) => {
    if (!window.confirm(`${w.name} 직원을 삭제할까요? 근무 기록은 남지만 급여 계산에서 제외됩니다.`)) return;
    del.mutate(w.id, { onError: (e) => toast.error(`삭제 실패: ${(e as Error).message}`) });
  };

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">직원</h2>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>직원 추가</Button>
      </div>
      {isLoading ? null : (
        <Table className="bg-white rounded-md">
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead>시급</TableHead>
              <TableHead>주 소정근로</TableHead>
              <TableHead>주휴일</TableHead>
              <TableHead>재직</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {workers.map((w) => {
              const ctx = buildWorkerContext(w);
              return (
                <TableRow key={w.id}>
                  <TableCell className="font-medium">{w.name}</TableCell>
                  <TableCell>
                    {won(w.hourlyWage)}
                    {w.hourlyWage < minimumWage && <Badge variant="destructive" className="ml-2">최저시급 미만</Badge>}
                  </TableCell>
                  <TableCell>{ctx.uncontracted ? <span className="text-muted-foreground">계약 없음</span> : hours(ctx.contractedWeeklyMinutes / 60)}</TableCell>
                  <TableCell>{w.restWeekday == null ? "-" : ["일", "월", "화", "수", "목", "금", "토"][w.restWeekday]}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{w.startDate ?? "-"} ~ {w.endDate ?? ""}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => { setEditing(w); setOpen(true); }}>수정</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onDelete(w)}>삭제</Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {workers.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">직원을 추가하세요.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      )}
      <WorkerDialog open={open} initial={editing} minimumWage={minimumWage} onClose={() => setOpen(false)} onSave={onSave} />
    </div>
  );
}
