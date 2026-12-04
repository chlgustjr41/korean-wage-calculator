import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { EMPTY_DAY_NIGHT_HOURS, EMPTY_HOLIDAY_HOUR, EMPTY_WEEKLY_HOURS } from "../../lib/wage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";

interface WorkersViewProps {
  workers: WorkerInfo[];
  minimumWage: number;
  onChange(next: WorkerInfo[]): void;
}

type Editing = { mode: "add" } | { mode: "edit"; index: number } | null;

const actionButton =
  "flex h-11 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";
const fieldClass =
  "h-12 w-full rounded-md border border-[#8A968E] bg-white px-3 text-lg transition-shadow focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]";

/** Who works here and at what hourly wage. Hours typed for a worker are kept when the worker is edited. */
export const WorkersView: React.FC<WorkersViewProps> = ({ workers, minimumWage, onChange }) => {
  const [editing, setEditing] = React.useState<Editing>(null);
  const [name, setName] = React.useState("");
  const [wage, setWage] = React.useState("");
  const [deleting, setDeleting] = React.useState<number | null>(null);

  const openAdd = () => {
    setName("");
    setWage("");
    setEditing({ mode: "add" });
  };
  const openEdit = (index: number) => {
    setName(workers[index].name);
    setWage(workers[index].wage.toString());
    setEditing({ mode: "edit", index });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.mode === "add") {
      if (!name) return;
      onChange([
        ...workers,
        {
          name,
          wage: +wage,
          weeklyHours: [...EMPTY_WEEKLY_HOURS],
          dayNightHours: [...EMPTY_DAY_NIGHT_HOURS],
          holidayHour: [...EMPTY_HOLIDAY_HOUR],
        },
      ]);
    } else {
      onChange(workers.map((worker, i) => (i === editing.index ? { ...worker, name, wage: +wage } : worker)));
    }
    setEditing(null);
  };

  const remove = () => {
    if (deleting === null) return;
    onChange(workers.filter((_, i) => i !== deleting));
    setDeleting(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-5 pb-5 pt-2 duration-200 animate-in fade-in lg:px-8 lg:pb-8 lg:pt-5">
      {/* Stays at the top while the list scrolls, so adding a person never needs a trip to the end of the list. */}
      <div className="sticky top-14 z-10 -mx-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 bg-[#EEF1EE] px-5 py-3 lg:top-0 lg:-mx-8 lg:px-8">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">근로자 정보</h1>
          <p className="mt-1 text-sm text-[#3D4943]">
            이번 달에 일한 사람과 시급입니다. 낮 근무 시간에는 각자의 시급이 곱해집니다.
            {workers.length > 0 && ` 지금 ${workers.length}명.`}
          </p>
        </div>
        <button
          type="button"
          data-tour="worker-add"
          onClick={openAdd}
          className="flex h-12 items-center justify-center gap-2 rounded-lg bg-[#0B6B25] px-5 font-bold text-white transition-all duration-150 hover:bg-[#095A1F] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
        >
          <Plus aria-hidden="true" className="h-5 w-5" />
          근로자 추가
        </button>
      </div>

      {workers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#8A968E] bg-white p-8 text-center">
          <p className="font-semibold">아직 등록된 사람이 없습니다.</p>
          <p className="mt-1 text-sm text-[#3D4943]">위의 근로자 추가 버튼으로 한 사람을 넣으면 근무표에서 시간을 입력할 수 있습니다.</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-[#E1E6E2] rounded-xl border border-[#C9D1CB] bg-white">
          {workers.map((worker, i) => (
            <li
              key={`${worker.name}-${i}`}
              className="flex flex-wrap items-center gap-3 px-4 py-2.5 duration-200 animate-in fade-in"
            >
              <span className="w-6 text-center text-sm text-[#3D4943]">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-lg font-bold">{worker.name}</span>
              <span className="whitespace-nowrap">시급 {worker.wage.toLocaleString("ko-KR")}원</span>
              <button
                type="button"
                onClick={() => openEdit(i)}
                className={`${actionButton} border-[#8A968E] bg-white hover:bg-[#F4F6F4]`}
              >
                <Pencil aria-hidden="true" className="h-4 w-4" />
                수정
              </button>
              <button
                type="button"
                onClick={() => setDeleting(i)}
                className={`${actionButton} border-[#9A3412] bg-white text-[#9A3412] hover:bg-[#FFEDD5]`}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                삭제
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="ws-font max-w-md bg-white">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{editing?.mode === "edit" ? "근로자 정보 변경" : "근로자 추가"}</DialogTitle>
              <DialogDescription>
                {editing?.mode === "edit"
                  ? "이름과 시급만 바뀌고, 입력해 둔 근무 시간은 그대로 남습니다."
                  : "이름과 시급을 적으세요. 시간은 근무표에서 입력합니다."}
              </DialogDescription>
            </DialogHeader>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              이름
              <input
                autoFocus
                autoComplete="off"
                className={fieldClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              시급 (원)
              <input
                type="number"
                inputMode="numeric"
                step={100}
                autoComplete="off"
                className={fieldClass}
                value={wage}
                onChange={(e) => setWage(e.target.value)}
              />
            </label>
            <button
              type="button"
              onClick={() => setWage(minimumWage.toString())}
              className="self-start rounded text-sm font-semibold text-[#0B6B25] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321]"
            >
              최저 시급 {minimumWage.toLocaleString("ko-KR")}원으로 설정
            </button>
            <DialogFooter className="gap-2 sm:space-x-0">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className={`${actionButton} h-12 justify-center border-[#1C2321] bg-white px-5 text-base`}
              >
                취소
              </button>
              <button
                type="submit"
                className={`${actionButton} h-12 justify-center border-[#0B6B25] bg-[#0B6B25] px-5 text-base font-bold text-white hover:bg-[#095A1F]`}
              >
                {editing?.mode === "edit" ? "변경" : "추가"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleting !== null && workers[deleting] ? `${workers[deleting].name} 님을 삭제할까요?` : "삭제할까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              이름, 시급, 입력한 근무 시간이 모두 지워지며 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={remove}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
