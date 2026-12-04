import * as React from "react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  dayNightWage,
  dayPay,
  extraPayTotal,
  formatHours,
  formatWon,
  HOLIDAY_PAY_RATE,
  holidayAllowance,
  holidayAllowanceHours,
  holidayExtraPay,
  holidayWorkHours,
  nightPay,
  timeToHours,
  TOTAL_PAY_LABEL,
  weekEarnsHolidayAllowance,
  weekHolidayHours,
  workerTotal,
} from "../../lib/wage";
import { AnimatedWon } from "./AnimatedNumber";

interface PaySlipProps {
  worker: WorkerInfo;
  basicInfo: BasicInfo;
}

const Line: React.FC<{ left: React.ReactNode; right: React.ReactNode; strong?: boolean; muted?: boolean }> = ({
  left,
  right,
  strong,
  muted,
}) => (
  <div
    className={`flex justify-between gap-3 text-[13px] leading-5 ${strong ? "font-bold" : ""} ${
      muted ? "text-[#4A5650]" : ""
    }`}
  >
    <span className="min-w-0">{left}</span>
    <span className="whitespace-nowrap">{right}</span>
  </div>
);

const sectionClass = "border-t border-dashed border-[#8A968E] pt-1";

/** Shows every step from the typed hours to the worker's pay. Display only: nothing is typed here. */
export const PaySlip: React.FC<PaySlipProps> = ({ worker, basicInfo }) => {
  const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
  const weeks = worker.weeklyHours
    .map((time, i) => ({ time, week: i + 1 }))
    .filter(({ time }) => timeToHours(time) > 0);

  return (
    <section
      aria-label="급여 명세"
      className="flex flex-col gap-1 rounded border border-dashed border-[#1C2321] bg-[#FAFBFA] px-3.5 py-2"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-bold">급여 명세</h3>
        <span className="text-xs text-[#3D4943]">입력하는 대로 다시 계산됩니다</span>
      </div>

      <div className={sectionClass}>
        <Line
          left={`낮 ${formatHours(timeToHours(worker.dayNightHours[0]))} × ${won(worker.wage)}`}
          right={formatWon(dayPay(worker))}
        />
        <Line
          left={`야간 ${formatHours(timeToHours(worker.dayNightHours[1]))} × ${won(basicInfo.minimumWage)} × ${
            basicInfo.lateNightWorkMultiplier
          }`}
          right={formatWon(nightPay(worker, basicInfo))}
        />
        <Line strong left="월급" right={<AnimatedWon amount={dayNightWage(worker, basicInfo)} />} />
      </div>

      <div className={sectionClass}>
        <p className="text-[13px] font-semibold leading-5">
          주휴 시간 ({basicInfo.holidayAllowanceMinimumWorkTime}시간 이상인 주만, 근무 시간 ÷{" "}
          {basicInfo.weeklyWorkingDays}일)
        </p>
        {weeks.length === 0 && <Line muted left="입력된 주가 없습니다" right="" />}
        {/* Two columns read top to bottom when the panel is wide enough. */}
        <div className="ws-slip-weeks" style={{ gridTemplateRows: `repeat(${Math.ceil(weeks.length / 2)}, auto)` }}>
          {weeks.map(({ time, week }) =>
            weekEarnsHolidayAllowance(time, basicInfo) ? (
              <Line
                key={week}
                left={`${week}주 ${formatHours(timeToHours(time))} ÷ ${basicInfo.weeklyWorkingDays}일`}
                right={`${weekHolidayHours(time, basicInfo).toFixed(2)}시간`}
              />
            ) : (
              <Line
                key={week}
                muted
                left={`${week}주 ${formatHours(timeToHours(time))}`}
                right={`${basicInfo.holidayAllowanceMinimumWorkTime}시간 미만`}
              />
            )
          )}
        </div>
        <Line
          strong
          left={`주휴 수당 ${holidayAllowanceHours(worker, basicInfo).toFixed(2)}시간 × ${won(basicInfo.minimumWage)}`}
          right={<AnimatedWon amount={holidayAllowance(worker, basicInfo)} />}
        />
      </div>

      <div className={sectionClass}>
        <p className="text-[13px] font-semibold leading-5">
          추가 수당 (월급에 이미 든 1배를 빼고, 배율의 나머지만 더합니다)
        </p>
        <Line
          left={`공휴일 ${formatHours(holidayWorkHours(worker))} × 최저 시급 ${won(basicInfo.minimumWage)} × (${HOLIDAY_PAY_RATE} − 1)`}
          right={formatWon(holidayExtraPay(worker, basicInfo))}
        />
        <Line strong left="추가 수당 합계" right={<AnimatedWon amount={extraPayTotal(worker, basicInfo)} />} />
      </div>

      <div className="flex flex-wrap justify-between gap-x-3 border-t-2 border-[#1C2321] pt-1 text-[17px] font-bold">
        <span>{TOTAL_PAY_LABEL}</span>
        <AnimatedWon amount={workerTotal(worker, basicInfo)} className="ml-auto" />
      </div>
    </section>
  );
};
