import * as React from "react";
import { RotateCcw, Share } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { buildExportTable, exportBasisLines, ExportSource } from "../../lib/exportTable";
import { defaultSheetTitle, formatDay, sheetHasHours } from "../../lib/sheetHistory";
import { checkExtraHours, checkTotals, grandTotal } from "../../lib/wage";
import { AnimatedWon } from "./AnimatedNumber";
import { ExportDialog } from "./ExportDialog";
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
import { TitleField } from "./TitleField";

interface SummaryBarProps {
  workers: WorkerInfo[];
  basicInfo: BasicInfo;
  /** the recorded title of this timesheet: on top of an export, and its name in 지난 근무표. null: never exported */
  title: string | null;
  onTitleChange(title: string): void;
  /** 초기화. keep: put the timesheet away in 지난 근무표 under the title first; without it the hours are simply gone */
  onReset(title: string, keep: boolean): void;
  /** the results button, so the keyboard flow can end on it */
  resultButtonRef: React.RefObject<HTMLButtonElement>;
}

const buttonBase =
  "flex h-12 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

/** Progress of the check, the total pay, and the two actions on the whole month: export and reset. */
export const SummaryBar: React.FC<SummaryBarProps> = ({
  workers,
  basicInfo,
  title,
  onTitleChange,
  onReset,
  resultButtonRef,
}) => {
  const [exportOpen, setExportOpen] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetTitle, setResetTitle] = React.useState("");
  // Only a timesheet with hours on it is worth keeping.
  const keeps = sheetHasHours(workers, basicInfo);
  // Filled in while no title is recorded: last month's pay, which is what is usually on the timesheet.
  const offeredTitle = defaultSheetTitle(Date.now());
  const openReset = () => {
    setResetTitle(title ?? offeredTitle);
    setResetOpen(true);
  };
  // One object for as long as the numbers stay the same: the export window redraws its pages when it changes.
  const exportSource = React.useMemo<ExportSource>(
    () => ({
      table: (shown, tableTitle) => buildExportTable(workers, basicInfo, shown, tableTitle),
      basis: exportBasisLines(basicInfo),
      dateLine: `${formatDay(Date.now())} 작성`,
    }),
    [workers, basicInfo]
  );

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
          onClick={openReset}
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
          <Share aria-hidden="true" className="h-4 w-4" />
          내보내기
        </button>
      </div>

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        source={exportSource}
        title={title}
        defaultTitle={offeredTitle}
        onTitleChange={onTitleChange}
        warning={[
          counts.mismatch > 0 ? `합계가 맞지 않는 사람이 ${counts.mismatch}명 있습니다.` : "",
          extraOver > 0 ? `추가 수당 시간이 주별 합계보다 많은 사람이 ${extraOver}명 있습니다.` : "",
        ]
          .filter(Boolean)
          .join(" ")}
      />

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>모든 사람의 근무 시간을 지울까요?</AlertDialogTitle>
            <AlertDialogDescription>
              {keeps
                ? "지금 근무표와 급여 결과를 지난 근무표에 보관한 다음, 입력한 시간을 모두 지웁니다. 이름과 시급은 남습니다. 보관한 근무표는 나중에 보고, 내보내고, 다시 불러올 수 있습니다."
                : "이름과 시급은 남습니다. 입력한 시간이 없어서 지난 근무표에는 남는 것이 없습니다."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {keeps && (
            <div className="flex flex-col gap-1.5 text-sm font-semibold">
              <label htmlFor="reset-title">
                보관할 제목 <span className="font-normal text-[#3D4943]">(선택, 비워 두면 오늘 날짜로 보관)</span>
              </label>
              <TitleField id="reset-title" value={resetTitle} onChange={setResetTitle} placeholder="예: 11월 급여" />
              <p className="font-normal leading-5 text-[#3D4943]">
                보관하지 않고 초기화하면 입력한 시간이 지난 근무표에 남지 않고, 되돌릴 수 없습니다.
              </p>
            </div>
          )}
          <AlertDialogFooter className="gap-y-2">
            <AlertDialogCancel>취소</AlertDialogCancel>
            {keeps && (
              // The way out for a timesheet that is not worth keeping: a test month, or one typed by mistake.
              <AlertDialogAction
                className="border border-[#B42318] bg-white text-[#B42318] hover:bg-[#FDECEA]"
                onClick={() => onReset("", false)}
              >
                보관하지 않고 초기화
              </AlertDialogAction>
            )}
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={() => onReset(resetTitle, true)}>
              {keeps ? "보관하고 초기화" : "근무 시간 초기화"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
