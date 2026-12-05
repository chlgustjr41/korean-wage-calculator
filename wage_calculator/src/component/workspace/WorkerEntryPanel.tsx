import * as React from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleDashed, Keyboard, RotateCcw } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  checkExtraHours,
  checkTotals,
  dayNightTotal,
  EMPTY_DAY_NIGHT_HOURS,
  EMPTY_WEEKLY_HOURS,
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
  withoutExtraHours,
} from "../../lib/wage";
import { BASE_WAGE_TONE } from "./baseWageTone";
import { Hint } from "./Hint";
import { FLOW_TIPS, KeyTipList, NUMPAD_TIPS } from "./KeyTips";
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

/**
 * One worker's month: weekly totals, day and night totals, the check between
 * them and the resulting pay. Built to be typed without leaving the keyboard:
 * digits, then Space for the next person, then digits again.
 * Only what is read every time is on the screen; explanations sit behind the small ⓘ marks.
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
      text: "입력 전",
    },
    match: {
      icon: <CircleCheck aria-hidden="true" className="h-5 w-5 shrink-0" />,
      sign: "=",
      box: "border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]",
      text: "일치",
    },
    mismatch: {
      icon: <CircleAlert aria-hidden="true" className="h-5 w-5 shrink-0" />,
      sign: "≠",
      box: "border-[#9A3412] bg-[#FFEDD5] text-[#9A3412]",
      text: `${check.difference > 0 ? "주별 합계가" : "낮+야간 합계가"} ${gap} 더 많습니다.`,
    },
  }[check.status];

  const mismatch = check.status === "mismatch";
  // Something on this person still needs a look: the button says so and changes colour, but does not block.
  const problem = extraCheck.exceeds ? "추가 수당 시간이 너무 많습니다." : mismatch ? "합계가 다릅니다." : "";
  // The button only names where it goes; what is wrong is said by its colour, its mark and the notices above.
  const nextLabel = isLast ? "급여 결과 보기" : `다음 사람: ${nextName}`;

  /**
   * Space in a time field: the whole person is left as it is and the next one opens (Shift: the one before).
   * After the last person the cursor goes to the results button.
   */
  const skipWorker = (direction: 1 | -1) => {
    // The key is still down while the cursor moves: letting go of it must not press the button it lands on.
    window.addEventListener("keyup", (e) => e.key === " " && e.preventDefault(), { capture: true, once: true });
    if (direction < 0) {
      if (index > 0) onPrevWorker();
    } else if (isLast) nextButton.current?.focus();
    else onNextWorker();
  };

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

  const groupTitle = "text-[15px] font-bold leading-6";
  // Each group of fields has air above and below it and a thin line between it and the one before.
  const group = "min-w-0 border-t border-[#DDE3DE] py-3.5";
  const groupHead = "mb-1.5 flex items-center gap-1";
  /**
   * The small button at the right end of a group's title: empties that group's time fields for this person.
   * Outside the Tab order, like the ⓘ marks, so the typing run does not stop on it.
   */
  const groupReset = (name: string, filled: boolean, cleared: () => WorkerInfo, focusAfter: () => void) => (
    <button
      type="button"
      tabIndex={-1}
      disabled={!filled}
      aria-label={`${name} 지우기`}
      title={`${name} 지우기`}
      onClick={() => {
        onChange(cleared());
        focusAfter();
      }}
      className="ml-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#4A5650] transition-colors hover:bg-[#FFEDD5] hover:text-[#9A3412] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321] disabled:pointer-events-none disabled:opacity-30"
    >
      <RotateCcw aria-hidden="true" className="h-4 w-4" />
    </button>
  );
  /** A group's explanation: behind the ⓘ for the eye, always in the page for a screen reader. */
  /** `lead` is the one sentence that must not be missed; it is shown in bold above the rest. */
  const groupHelp = (id: string, label: string, text: string, lead?: string) => (
    <>
      <Hint label={label} skipTab>
        {lead && <strong className="mb-1 block font-bold">{lead}</strong>}
        {text}
      </Hint>
      <span id={id} className="sr-only">
        {lead ? `${lead} ${text}` : text}
      </span>
    </>
  );

  return (
    <div
      key={index}
      onKeyDown={onPanelKeyDown}
      className="ws-panel flex flex-col p-4 lg:pr-2 lg:pt-3 duration-200 animate-in fade-in slide-in-from-right-3"
    >
      <div className="flex items-center gap-3 pb-3">
        <button
          type="button"
          onClick={onClose}
          className="-ml-2 flex h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-[#0B6B25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321] lg:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          명단
        </button>
        <h2 className="min-w-0 truncate text-xl font-bold leading-tight">{worker.name}</h2>
        <span className="whitespace-nowrap text-sm text-[#3D4943]">시급 {worker.wage.toLocaleString("ko-KR")}원</span>
        <Hint
          label="키보드로 입력하는 방법"
          skipTab
          side="bottom"
          className="ml-auto hidden h-7 rounded-md border border-[#8A968E] bg-white px-2 text-xs font-semibold text-[#26332B] lg:inline-flex"
          contentClassName="max-w-[24rem] p-3"
          trigger={
            <>
              <Keyboard aria-hidden="true" className="h-4 w-4" />
              키보드
            </>
          }
        >
          <p className="mb-2 font-bold">숫자만 이어서 치면 됩니다</p>
          <KeyTipList tips={NUMPAD_TIPS} />
          <p className="mb-2 mt-3 font-bold">건너뛰기와 돌아가기</p>
          <KeyTipList tips={FLOW_TIPS} />
        </Hint>
        <span className="ml-auto whitespace-nowrap text-sm text-[#3D4943] lg:ml-0">
          {index + 1} / {total}
        </span>
      </div>

      <div data-tour="entry-weeks" role="group" aria-labelledby={`weeks-title-${index}`} aria-describedby={`weeks-help-${index}`} className={group}>
        <div className={groupHead}>
          <span id={`weeks-title-${index}`} className={`${groupTitle} text-[#0B5A20]`}>
            주별 합계
          </span>
          {groupHelp(
            `weeks-help-${index}`,
            "주별 합계 설명",
            "기록지를 한 주씩 더한 시간입니다. 주휴 수당을 정하는 데 씁니다. 그 달에 없는 주는 비워 두세요."
          )}
          {groupReset(
            "주별 합계",
            worker.weeklyHours.some(Boolean),
            () => ({ ...worker, weeklyHours: [...EMPTY_WEEKLY_HOURS] }),
            () => focusField(0)
          )}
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
              onSkipWorker={skipWorker}
            />
          ))}
        </div>
      </div>

      <div data-tour="entry-daynight" role="group" aria-labelledby={`daynight-title-${index}`} aria-describedby={`daynight-help-${index}`} className={group}>
        <div className={groupHead}>
          <span id={`daynight-title-${index}`} className={`${groupTitle} text-[#2C2A86]`}>
            낮과 야간 합계
          </span>
          {groupHelp(
            `daynight-help-${index}`,
            "낮과 야간 합계 설명",
            "같은 근무 시간을 낮과 야간으로 나눠 더한 한 달 합계입니다. 낮은 본인 시급, 야간은 최저 시급에 야간 배율로 계산합니다. 이 두 칸은 시간이 세 자리입니다."
          )}
          {groupReset(
            "낮과 야간 합계",
            worker.dayNightHours.some(Boolean),
            () => ({ ...worker, dayNightHours: [...EMPTY_DAY_NIGHT_HOURS] }),
            () => focusField(DAY)
          )}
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
            onSkipWorker={skipWorker}
          />
          <TimeField
            id={`night-${index}`}
            label="야간"
            // The night rate, small and to the side: 야간 itself stays centred over its field like 낮.
            labelAside={basicInfo.lateNightWorkMultiplier > 0 ? `×${basicInfo.lateNightWorkMultiplier}` : undefined}
            tone="night"
            maxHourDigits={3}
            reserveNote={false}
            value={worker.dayNightHours[1] ?? ""}
            hourRef={(el) => (hourRefs.current[NIGHT] = el)}
            onCommit={(value) => setDayNight(1, value)}
            onNext={() => focusField(NIGHT + 1)}
            onPrev={() => focusField(NIGHT - 1)}
            onSkipWorker={skipWorker}
          />
        </div>
      </div>

      {/* Extra allowances: one monthly total per kind, each with its own rate.
          Not part of the typing run: most people have none, so the cursor goes from 야간
          straight to the next-worker button. Tab from 야간, or Shift+Tab from that button, lands here. */}
      <div data-tour="entry-extras" role="group" aria-labelledby={`extra-title-${index}`} aria-describedby={`extra-help-${index}`} className={group}>
        <div className={groupHead}>
          <span id={`extra-title-${index}`} className={`${groupTitle} text-[#7A4A00]`}>
            추가 수당 합계
          </span>
          {groupHelp(
            `extra-help-${index}`,
            "추가 수당 합계 설명",
            "주별 합계에 이미 들어 있는 시간 중에서 공휴일처럼 추가 수당이 붙는 시간만 한 달 합계로 다시 적습니다. 그래서 배율을 통째로 곱하지 않고 추가분만 더합니다. ×1.5라면 0.5배입니다. 없으면 비워 두고, 기준 시급은 칸 아래에서 고릅니다.",
            "더 일한 시간이 아닙니다."
          )}
          {/* The hours only: which hourly wage this person is paid on is a standing choice, as with 초기화. */}
          {groupReset(
            "추가 수당 합계",
            extraItems.some((item) => !!extraHours(worker, item)),
            () => withoutExtraHours(worker),
            () => extraRefs.current[0]?.focus()
          )}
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
                  onSkipWorker={skipWorker}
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
            className="ws-pop mt-2.5 flex items-center gap-2 rounded-lg border-2 border-[#B42318] bg-[#FDECEA] px-3 py-1.5 text-[#8F1D14]"
          >
            <CircleAlert aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className="min-w-0 text-lg font-bold leading-6">
              추가 수당 {formatHours(extraCheck.total)} &gt; 주별 합계 {formatHours(extraCheck.limit)}
            </span>
            <span className="sr-only">
              추가 수당 시간은 일한 시간의 일부라서 주별 합계보다 많을 수 없습니다. {formatHours(extraCheck.over)}을 줄이거나
              주별 합계를 확인하세요.
            </span>
            <Hint label="추가 수당 시간 오류 설명" skipTab className="ml-auto text-[#8F1D14] hover:text-[#5F130D]">
              추가 수당 시간은 일한 시간의 일부라서 주별 합계보다 많을 수 없습니다. {formatHours(extraCheck.over)}을 줄이거나
              주별 합계를 확인하세요.
            </Hint>
          </div>
        )}
      </div>

      <div
        data-tour="entry-check"
        role="status"
        aria-live="polite"
        key={check.status}
        className={`ws-pop flex items-center gap-2.5 rounded-lg border-2 px-3 py-2 transition-colors duration-300 ${status.box}`}
      >
        {status.icon}
        <span className="whitespace-nowrap text-lg font-bold leading-6">
          {formatHours(weeklyTotal(worker))} {status.sign} {formatHours(dayNightTotal(worker))}
        </span>
        <span className={`min-w-0 text-[13px] leading-4 ${mismatch ? "font-semibold" : ""}`}>{status.text}</span>
        <Hint label="두 합계 비교 설명" skipTab className="ml-auto text-current">
          왼쪽은 주별 합계 여섯 칸을 더한 값, 오른쪽은 낮과 야간을 더한 값입니다. 같은 근무 시간을 두 번 더한 것이라 같아야
          합니다. 다르면 기록지를 다시 더해 보세요. 15분보다 작은 차이는 같은 것으로 봅니다.
        </Hint>
      </div>

      <div data-tour="entry-next" className="mt-3 flex flex-wrap items-center gap-2">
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
          aria-label={problem ? `${problem} 그래도 ${nextLabel}` : undefined}
          title={problem || undefined}
          onKeyDown={(e) => {
            // One key back to the 추가 수당 fields, which the typing run skips (it would otherwise stop at 이전 first).
            const lastExtra = extraRefs.current[extraItems.length - 1];
            if (e.key === "Tab" && e.shiftKey && lastExtra) {
              e.preventDefault();
              lastExtra.focus();
            }
            // Space alone presses this button as any button; with Shift it goes back a person, as in the fields.
            if (e.key === " " && e.shiftKey) {
              e.preventDefault();
              skipWorker(-1);
            }
          }}
          className={`flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-left font-bold leading-tight text-white transition-all duration-200 lg:min-h-[40px] ${
            problem ? "bg-[#9A3412] hover:bg-[#7C2D12]" : "bg-[#0B6B25] hover:bg-[#095A1F]"
          } focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] focus-visible:ring-4 focus-visible:ring-[#9CC7A5] active:scale-[0.98]`}
        >
          {problem && <CircleAlert aria-hidden="true" className="h-4 w-4 shrink-0" />}
          <span className="min-w-0 truncate">{nextLabel}</span>
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>
      </div>

      <div data-tour="pay-slip" className="mt-3">
        <PaySlip worker={worker} basicInfo={basicInfo} />
      </div>
    </div>
  );
};
