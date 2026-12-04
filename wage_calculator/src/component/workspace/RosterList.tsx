import * as React from "react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  checkExtraHours,
  checkTotals,
  dayNightTotal,
  formatHours,
  timeToHours,
  TOTAL_PAY_LABEL,
  weeklyTotal,
  workerTotal,
} from "../../lib/wage";
import { AnimatedWon } from "./AnimatedNumber";

/** What the middle of each row shows: the two totals, or every value as it was typed. */
export type RosterView = "totals" | "inputs";

interface RosterListProps {
  workers: WorkerInfo[];
  basicInfo: BasicInfo;
  selected: number;
  view: RosterView;
  onSelect(index: number): void;
}

const WEEK_LABELS = ["1주", "2주", "3주", "4주", "5주", "6주"];
/** 낮 and 야간 carry the colours of their entry fields. */
const dayCell = "rounded bg-[#FFF8E6]";
const nightCell = "rounded bg-[#E9EBFA]";

/** The eight typed values of one worker, or their names for the header, in the same cells. */
const InputCells: React.FC<{ worker?: WorkerInfo }> = ({ worker }) => {
  const cells = worker
    ? [...WEEK_LABELS.map((_, week) => worker.weeklyHours[week] ?? ""), worker.dayNightHours[0] ?? "", worker.dayNightHours[1] ?? ""]
    : [...WEEK_LABELS, "낮", "야간"];
  return (
    <span className="ws-roster-inputs">
      {cells.map((text, i) => (
        <span
          key={i}
          className={`px-0.5 ${i === WEEK_LABELS.length ? dayCell : i === WEEK_LABELS.length + 1 ? nightCell : ""} ${
            worker && !text ? "text-[#6B7770]" : ""
          }`}
        >
          {worker ? (text ? formatHours(timeToHours(text)) : "–") : text}
        </span>
      ))}
    </span>
  );
};

const badge = {
  empty: { text: "입력 전", className: "border-[#4A5650] bg-[#F1F2F1] text-[#4A5650]" },
  match: { text: "일치", className: "border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]" },
  mismatch: { text: "", className: "border-[#9A3412] bg-[#FFEDD5] text-[#9A3412]" },
};

/** Everyone at a glance: both totals (or the typed values), whether they agree, and the pay so far. */
export const RosterList: React.FC<RosterListProps> = ({ workers, basicInfo, selected, view, onSelect }) => {
  const inputs = view === "inputs";
  const columns = inputs ? "ws-roster-row ws-roster-row-inputs" : "ws-roster-row";
  const selectedRow = React.useRef<HTMLButtonElement | null>(null);

  // With 20+ people the selected row must follow the keyboard flow into view.
  React.useEffect(() => {
    selectedRow.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  return (
    <div className="ws-roster flex flex-col gap-1">
      <div className={`${columns} border-b border-[#1C2321] px-3 pb-2 text-right text-[13px] text-[#3D4943]`}>
        <span className="ws-roster-number" />
        <span className="ws-roster-name text-left">이름</span>
        {inputs ? (
          <InputCells />
        ) : (
          <>
            <span className="ws-roster-wide">주별 합계</span>
            <span className="ws-roster-wide">낮+야간 합계</span>
          </>
        )}
        <span className="ws-roster-check text-center">검산</span>
        <span className="ws-roster-amount">{TOTAL_PAY_LABEL}</span>
      </div>
      {workers.map((worker, i) => {
        const check = checkTotals(worker);
        const extraOver = checkExtraHours(worker, basicInfo).exceeds;
        const isSelected = i === selected;
        const label =
          check.status === "mismatch" ? `${formatHours(Math.abs(check.difference))} 차이` : badge[check.status].text;
        return (
          <button
            key={`${worker.name}-${i}`}
            ref={isSelected ? selectedRow : undefined}
            type="button"
            aria-current={isSelected ? "true" : undefined}
            onClick={() => onSelect(i)}
            className={`${columns} min-h-[54px] rounded-lg border-2 px-3 py-1.5 text-right text-base transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1C2321] ${
              isSelected ? "border-[#0B6B25] bg-[#F1F8F2]" : "border-transparent bg-white hover:bg-[#F4F6F4]"
            }`}
          >
            <span className="ws-roster-number text-center text-sm text-[#3D4943]">{i + 1}</span>
            <span className="ws-roster-name min-w-0 text-left">
              <span className="block truncate font-bold">{worker.name}</span>
              <span className="block whitespace-nowrap text-xs text-[#3D4943]">시급 {worker.wage.toLocaleString("ko-KR")}원</span>
            </span>
            {inputs ? (
              <InputCells worker={worker} />
            ) : (
              <>
                <span className="ws-roster-wide">{formatHours(weeklyTotal(worker))}</span>
                <span className="ws-roster-wide">{formatHours(dayNightTotal(worker))}</span>
              </>
            )}
            <span className="ws-roster-check flex flex-col items-center gap-0.5 text-center">
              {/* With the 추가 수당 error, "일치" would read as "all fine", so only a mismatch stays next to it. */}
              {(!extraOver || check.status === "mismatch") && (
                <span
                  key={check.status}
                  className={`ws-pop inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[13px] font-bold ${badge[check.status].className}`}
                >
                  {label}
                </span>
              )}
              {extraOver && (
                <span className="ws-pop inline-block whitespace-nowrap rounded-full border border-[#B42318] bg-[#FDECEA] px-2 py-0.5 text-[13px] font-bold text-[#8F1D14]">
                  추가 수당 초과
                </span>
              )}
            </span>
            <AnimatedWon amount={workerTotal(worker, basicInfo)} className="ws-roster-amount whitespace-nowrap font-bold" />
          </button>
        );
      })}
    </div>
  );
};
