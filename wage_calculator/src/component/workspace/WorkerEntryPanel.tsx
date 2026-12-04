import * as React from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleDashed } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  checkExtraHours,
  checkTotals,
  dayNightTotal,
  extraBase,
  extraHours,
  extraPayItems,
  formatHours,
  hasExtraBaseOverride,
  timeToHours,
  weekEarnsHolidayAllowance,
  weeklyTotal,
  withExtraBase,
  withExtraHours,
} from "../../lib/wage";
import { BASE_WAGE_TONE } from "./baseWageTone";
import { PaySlip } from "./PaySlip";
import { SegmentedSwitch } from "./SegmentedSwitch";
import { TimeField } from "./TimeField";

interface WorkerEntryPanelProps {
  worker: WorkerInfo;
  index: number;
  total: number;
  basicInfo: BasicInfo;
  nextName?: string;
  /** changes whenever the cursor should go to this worker's first field */
  focusToken: number;
  onChange(worker: WorkerInfo): void;
  onNextWorker(): void;
  onPrevWorker(): void;
  /** after the last worker: go to the results */
  onFinish(): void;
  /** small screens: back to the roster */
  onClose(): void;
}

const WEEK_COUNT = 6;
const DAY = WEEK_COUNT;
const NIGHT = WEEK_COUNT + 1;
const FIELD_COUNT = WEEK_COUNT + 2;

/** Under each 추가 수당 field: which hourly wage this person's hours of that kind are paid on. */
const BASE_CHOICES = [
  { value: "minimum" as const, label: "최저", title: "최저 시급으로 계산", onClass: BASE_WAGE_TONE.minimum.on, offClass: BASE_WAGE_TONE.minimum.off },
  { value: "worker" as const, label: "본인", title: "이 사람의 시급으로 계산", onClass: BASE_WAGE_TONE.worker.on, offClass: BASE_WAGE_TONE.worker.off },
];

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="rounded border border-[#8A968E] bg-white px-1.5 py-0.5 text-xs font-semibold text-[#1C2321]">
    {children}
  </kbd>
);

/**
 * One worker's month: weekly totals, day and night totals, the check between
 * them and the resulting pay. Built to be typed without leaving the keyboard:
 * digits, then Enter on "다음 사람", then digits again.
 */
export const WorkerEntryPanel: React.FC<WorkerEntryPanelProps> = ({
  worker,
  index,
  total,
  basicInfo,
  nextName,
  focusToken,
  onChange,
  onNextWorker,
  onPrevWorker,
  onFinish,
  onClose,
}) => {
  const hourRefs = React.useRef<(HTMLInputElement | null)[]>([]);
  const nextButton = React.useRef<HTMLButtonElement>(null);
  const extraRefs = React.useRef<(HTMLInputElement | null)[]>([]);
  const isLast = index === total - 1;

  React.useEffect(() => {
    if (focusToken > 0) hourRefs.current[0]?.focus();
  }, [focusToken]);

  /** Sends the cursor to a field by position; past the last field it lands on the next-worker button. */
  const focusField = (position: number) => {
    if (position < 0) return;
    if (position >= FIELD_COUNT) nextButton.current?.focus();
    else hourRefs.current[position]?.focus();
  };

  const setWeek = (week: number, value: string) => {
    const weeklyHours = [...worker.weeklyHours];
    weeklyHours[week] = value;
    onChange({ ...worker, weeklyHours });
  };
  const setDayNight = (slot: number, value: string) => {
    const dayNightHours = [...worker.dayNightHours];
    dayNightHours[slot] = value;
    onChange({ ...worker, dayNightHours });
  };

  // 추가 수당 inputs: 공휴일 and the kinds made in 기본 설정.
  const extraItems = extraPayItems(basicInfo);
  // These hours are part of the worked hours, so together they cannot be more than the weekly totals.
  const extraCheck = checkExtraHours(worker, basicInfo);

  const check = checkTotals(worker);
  const gap = formatHours(Math.abs(check.difference));
  const status = {
    empty: {
      icon: <CircleDashed aria-hidden="true" className="h-5 w-5 shrink-0" />,
      sign: "=",
      box: "border-[#8A968E] bg-[#F1F2F1] text-[#3D4943]",
      text: "시간을 입력하면 여기에서 두 합계를 비교합니다.",
    },
    match: {
      icon: <CircleCheck aria-hidden="true" className="h-5 w-5 shrink-0" />,
      sign: "=",
      box: "border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]",
      text: "주별 합계와 낮+야간 합계가 같습니다.",
    },
    mismatch: {
      icon: <CircleAlert aria-hidden="true" className="h-5 w-5 shrink-0" />,
      sign: "≠",
      box: "border-[#9A3412] bg-[#FFEDD5] text-[#9A3412]",
      text: `${check.difference > 0 ? "주별 합계가" : "낮+야간 합계가"} ${gap} 더 많습니다. 기록지를 다시 더해 보세요.`,
    },
  }[check.status];

  const mismatch = check.status === "mismatch";
  // Something on this person still needs a look: the button says so and changes colour, but does not block.
  const problem = extraCheck.exceeds ? "추가 수당 시간이 너무 많습니다." : mismatch ? "합계가 다릅니다." : "";
  const nextLabel = isLast
    ? problem
      ? `${problem} 그래도 급여 결과 보기`
      : "마지막 사람입니다. 급여 결과 보기"
    : problem
      ? `${problem} 그래도 다음: ${nextName}`
      : `다음 사람: ${nextName}`;

  const onPanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!e.altKey) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isLast) onNextWorker();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (index > 0) onPrevWorker();
    }
  };

  const groupTitle = "text-[15px] font-bold leading-5";
  const groupHelp = "text-xs leading-5 text-[#3D4943]";

  return (
    <div
      key={index}
      onKeyDown={onPanelKeyDown}
      className="ws-panel flex flex-col gap-2.5 p-4 lg:gap-2 lg:pr-2 lg:pt-3 duration-200 animate-in fade-in slide-in-from-right-3"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="-ml-2 flex h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-[#0B6B25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321] lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          명단
        </button>
        <h2 className="text-xl font-bold leading-tight">{worker.name}</h2>
        <span className="text-sm text-[#3D4943]">시급 {worker.wage.toLocaleString("ko-KR")}원</span>
        <span className="ml-auto text-sm text-[#3D4943]">
          {index + 1} / {total}
        </span>
      </div>

      <div data-tour="entry-weeks" role="group" aria-labelledby={`weeks-title-${index}`} aria-describedby={`weeks-help-${index}`} className="min-w-0">
        <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
          <span id={`weeks-title-${index}`} className={`${groupTitle} text-[#0B5A20]`}>
            주별 합계
          </span>
          <span id={`weeks-help-${index}`} className={groupHelp}>
            기록지를 한 주씩 더한 시간. 주휴 수당 계산에 씁니다.
          </span>
        </div>
        <div className="ws-fields">
          {Array.from({ length: WEEK_COUNT }, (_, week) => (
            <TimeField
              key={week}
              id={`week-${index}-${week}`}
              label={`${week + 1}주`}
              value={worker.weeklyHours[week] ?? ""}
              note={weekEarnsHolidayAllowance(worker.weeklyHours[week] ?? "", basicInfo) && worker.weeklyHours[week] ? "주휴" : ""}
              hourRef={(el) => (hourRefs.current[week] = el)}
              onCommit={(value) => setWeek(week, value)}
              onNext={() => focusField(week + 1)}
              onPrev={() => focusField(week - 1)}
            />
          ))}
        </div>
      </div>

      <div data-tour="entry-daynight" role="group" aria-labelledby={`daynight-title-${index}`} aria-describedby={`daynight-help-${index}`} className="min-w-0">
        <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
          <span id={`daynight-title-${index}`} className={`${groupTitle} text-[#2C2A86]`}>
            낮과 야간 합계
          </span>
          <span id={`daynight-help-${index}`} className={groupHelp}>
            같은 시간을 낮과 야간으로 나눠 더한 값. 시급 계산에 씁니다.
          </span>
        </div>
        <div className="ws-daynight">
          <TimeField
            id={`day-${index}`}
            label="낮"
            tone="day"
            maxHourDigits={3}
            reserveNote={false}
            value={worker.dayNightHours[0] ?? ""}
            hourRef={(el) => (hourRefs.current[DAY] = el)}
            onCommit={(value) => setDayNight(0, value)}
            onNext={() => focusField(DAY + 1)}
            onPrev={() => focusField(DAY - 1)}
          />
          <TimeField
            id={`night-${index}`}
            label="야간"
            tone="night"
            maxHourDigits={3}
            reserveNote={false}
            value={worker.dayNightHours[1] ?? ""}
            hourRef={(el) => (hourRefs.current[NIGHT] = el)}
            onCommit={(value) => setDayNight(1, value)}
            onNext={() => focusField(NIGHT + 1)}
            onPrev={() => focusField(NIGHT - 1)}
          />
        </div>
      </div>

      {/* Extra allowances: one monthly total per kind, each with its own rate.
          Not part of the typing run: most people have none, so the cursor goes from 야간
          straight to the next-worker button. Shift+Tab from that button lands here. */}
      <div data-tour="entry-extras" role="group" aria-labelledby={`extra-title-${index}`} aria-describedby={`extra-help-${index}`} className="min-w-0">
        <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
          <span id={`extra-title-${index}`} className={`${groupTitle} text-[#7A4A00]`}>
            추가 수당 합계
          </span>
          <span id={`extra-help-${index}`} className={groupHelp}>
            종류별 한 달 합계 시간. 칸 아래는 기준 시급입니다.
          </span>
        </div>
        <div className="ws-extras">
          {extraItems.map((item, i) => {
            const own = hasExtraBaseOverride(worker, item);
            return (
              <div key={item.id} className="flex min-w-0 flex-col gap-1">
                <TimeField
                  id={`extra-${item.id}-${index}`}
                  label={item.name}
                  labelSuffix={`×${item.rate}`}
                  tone="holiday"
                  reserveNote={false}
                  error={extraCheck.exceeds && timeToHours(extraHours(worker, item)) > 0}
                  value={extraHours(worker, item)}
                  hourRef={(el) => (extraRefs.current[i] = el)}
                  onCommit={(value) => onChange(withExtraHours(worker, item, value))}
                  onNext={() => (extraRefs.current[i + 1] ?? nextButton.current)?.focus()}
                  onPrev={() => (i === 0 ? focusField(NIGHT) : extraRefs.current[i - 1]?.focus())}
                />
                {/* Amber when this person differs from what 기본 설정 says for the kind. */}
                <SegmentedSwitch
                  size="sm"
                  fill
                  label={`${item.name} 기준 시급${own ? ", 이 사람만 기본 설정과 다름" : ""}`}
                  options={BASE_CHOICES}
                  value={extraBase(worker, item)}
                  onChange={(base) => onChange(withExtraBase(worker, item, base))}
                  className={own ? "border-[#7A4A00] bg-[#FFF4DC] ring-1 ring-[#7A4A00]" : undefined}
                />
              </div>
            );
          })}
        </div>
        {extraCheck.exceeds && (
          <div
            role="alert"
            className="ws-pop mt-2 flex items-start gap-2.5 rounded-lg border-2 border-[#B42318] bg-[#FDECEA] px-3 py-1.5 text-[#8F1D14]"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
              <span className="whitespace-nowrap text-lg font-bold leading-6">
                추가 수당 {formatHours(extraCheck.total)} &gt; 주별 합계 {formatHours(extraCheck.limit)}
              </span>
              <span className="text-xs leading-4">
                추가 수당 시간은 일한 시간의 일부라서 주별 합계보다 많을 수 없습니다. {formatHours(extraCheck.over)}을 줄이거나
                주별 합계를 확인하세요.
              </span>
            </div>
          </div>
        )}
      </div>

      <div
        data-tour="entry-check"
        role="status"
        aria-live="polite"
        key={check.status}
        className={`ws-pop flex items-center gap-2.5 rounded-lg border-2 px-3 py-1.5 transition-colors duration-300 ${status.box}`}
      >
        {status.icon}
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <span className="whitespace-nowrap text-lg font-bold leading-6">
            {formatHours(weeklyTotal(worker))} {status.sign} {formatHours(dayNightTotal(worker))}
          </span>
          <span className="text-xs leading-4 text-[#26332B]">{status.text}</span>
        </div>
      </div>

      <div data-tour="entry-next" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPrevWorker}
          disabled={index === 0}
          className="flex h-12 items-center gap-1 rounded-lg border border-[#1C2321] bg-white px-3 font-medium transition-colors hover:bg-[#F1F2F1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] disabled:opacity-40 lg:h-10"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          이전
        </button>
        <button
          ref={nextButton}
          type="button"
          onClick={isLast ? onFinish : onNextWorker}
          onKeyDown={(e) => {
            // One key back to the 추가 수당 fields, which the typing run skips (it would otherwise stop at 이전 first).
            const lastExtra = extraRefs.current[extraItems.length - 1];
            if (e.key === "Tab" && e.shiftKey && lastExtra) {
              e.preventDefault();
              lastExtra.focus();
            }
          }}
          className={`flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-left font-bold leading-tight text-white transition-all duration-200 lg:min-h-[40px] ${
            problem ? "bg-[#9A3412] hover:bg-[#7C2D12]" : "bg-[#0B6B25] hover:bg-[#095A1F]"
          } focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] focus-visible:ring-4 focus-visible:ring-[#9CC7A5] active:scale-[0.98]`}
        >
          <span className="min-w-0">{nextLabel}</span>
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>
      </div>

      <div data-tour="pay-slip">
        <PaySlip worker={worker} basicInfo={basicInfo} />
      </div>

      <div className="hidden flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3D4943] lg:flex">
        <span>숫자를 이어서 치면 다음 칸으로 넘어갑니다.</span>
        <span>
          <Key>Tab</Key> 건너뛰기
        </span>
        <span>
          <Key>Shift</Key>+<Key>Tab</Key> 뒤로
        </span>
        <span>
          <Key>Space</Key> 또는 <Key>Enter</Key> 칸 완료
        </span>
        <span>
          마지막 칸 다음에는 버튼에서 <Key>Enter</Key>
        </span>
        <span>
          추가 수당 칸은 버튼에서 <Key>Shift</Key>+<Key>Tab</Key>
        </span>
      </div>
    </div>
  );
};
