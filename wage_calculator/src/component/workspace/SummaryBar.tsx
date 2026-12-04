import * as React from "react";
import { Download, RotateCcw } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { ALL_EXPORT_COLUMNS, EXPORT_COLUMN_LABELS, ExportColumns, exportWageExcel } from "../../lib/excel";
import { checkExtraHours, checkTotals, grandTotal } from "../../lib/wage";
import { AnimatedWon } from "./AnimatedNumber";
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

interface SummaryBarProps {
  workers: WorkerInfo[];
  basicInfo: BasicInfo;
  onReset(): void;
  /** the results button, so the keyboard flow can end on it */
  resultButtonRef: React.RefObject<HTMLButtonElement>;
}

const buttonBase =
  "flex h-12 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

/** Progress of the check, the total pay, and the two actions on the whole month: Excel and reset. */
export const SummaryBar: React.FC<SummaryBarProps> = ({ workers, basicInfo, onReset, resultButtonRef }) => {
  const [exportOpen, setExportOpen] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [columns, setColumns] = React.useState<ExportColumns>(ALL_EXPORT_COLUMNS);

  const counts = workers.reduce(
    (acc, worker) => {
      acc[checkTotals(worker).status] += 1;
      return acc;
    },
    { empty: 0, match: 0, mismatch: 0 }
  );
  const extraOver = workers.filter((worker) => checkExtraHours(worker, basicInfo).exceeds).length;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#AEB8B1] bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(28,35,33,0.06)] lg:px-6">
      <div className="min-w-0 text-sm">
        <div className="font-semibold">
          {workers.length}명 중 {counts.match}명 일치, {counts.mismatch}명 불일치, {counts.empty}명 입력 전
        </div>
        {extraOver > 0 && (
          <div role="alert" className="text-[13px] font-semibold text-[#B42318]">
            {extraOver}명은 추가 수당 시간이 주별 합계보다 많습니다. 고쳐야 급여가 맞습니다.
          </div>
        )}
        {counts.mismatch > 0 && (
          <div className="hidden text-[13px] text-[#9A3412] sm:block">불일치한 사람은 기록지를 다시 더해 확인하세요.</div>
        )}
      </div>
      <div className="ml-auto flex items-baseline gap-2">
        <span className="text-sm">총 급여</span>
        <AnimatedWon amount={grandTotal(workers, basicInfo)} className="text-xl font-bold sm:text-2xl" />
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className={`${buttonBase} border border-[#9A3412] bg-white text-[#9A3412] hover:bg-[#FFEDD5]`}
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          초기화
        </button>
        <button
          ref={resultButtonRef}
          type="button"
          onClick={() => setExportOpen(true)}
          className={`${buttonBase} flex-1 bg-[#0B6B25] text-white hover:bg-[#095A1F] focus-visible:ring-4 focus-visible:ring-[#9CC7A5]`}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          엑셀로 내려받기
        </button>
      </div>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="ws-font max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>엑셀 파일 내려받기</DialogTitle>
            <DialogDescription>
              이름은 항상 들어갑니다. 함께 넣을 열을 고르세요.
              {counts.mismatch > 0 && ` 합계가 맞지 않는 사람이 ${counts.mismatch}명 있습니다.`}
              {extraOver > 0 && ` 추가 수당 시간이 주별 합계보다 많은 사람이 ${extraOver}명 있습니다.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {(Object.keys(EXPORT_COLUMN_LABELS) as (keyof ExportColumns)[]).map((key) => (
              <label
                key={key}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md border border-[#C9D1CB] px-3 transition-colors hover:bg-[#F4F6F4]"
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[#0B6B25]"
                  checked={columns[key]}
                  onChange={(e) => setColumns({ ...columns, [key]: e.target.checked })}
                />
                {EXPORT_COLUMN_LABELS[key]}
              </label>
            ))}
          </div>
          <DialogFooter className="gap-2 sm:space-x-0">
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              className={`${buttonBase} border border-[#1C2321] bg-white`}
            >
              닫기
            </button>
            <button
              type="button"
              onClick={() => exportWageExcel(workers, basicInfo, columns)}
              className={`${buttonBase} bg-[#0B6B25] text-white hover:bg-[#095A1F]`}
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              내려받기
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>모든 사람의 근무 시간을 지울까요?</AlertDialogTitle>
            <AlertDialogDescription>
              이름과 시급은 남고, 입력한 시간만 모두 지워집니다. 지운 시간은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={onReset}>
              근무 시간 초기화
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
