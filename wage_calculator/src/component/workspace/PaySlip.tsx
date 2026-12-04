import * as React from "react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  checkExtraHours,
  dayNightWage,
  dayPay,
  extraBase,
  extraBaseWage,
  extraHours,
  extraPay,
  extraPayItems,
  extraPayTotal,
  formatHours,
  formatWon,
  hasExtraBaseOverride,
  holidayAllowance,
  holidayAllowanceHours,
  nightPay,
  timeToHours,
  TOTAL_PAY_LABEL,
  weekEarnsHolidayAllowance,
  weekHolidayHours,
  workerTotal,
} from "../../lib/wage";
import { AnimatedWon } from "./AnimatedNumber";
import { BASE_WAGE_LABEL, BASE_WAGE_TONE } from "./baseWageTone";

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
    className={`flex justify-between gap-3 text-sm leading-5 ${strong ? "font-bold" : ""} ${
      muted ? "text-[#4A5650]" : ""
    }`}
  >
    <span className="min-w-0">{left}</span>
    <span className="whitespace-nowrap">{right}</span>
  </div>
);

const sectionClass = "flex flex-col gap-0.5 border-t border-dashed border-[#8A968E] pt-2.5";

/** Shows every step from the typed hours to the worker's pay. Display only: nothing is typed or chosen here. */
export const PaySlip: React.FC<PaySlipProps> = ({ worker, basicInfo }) => {
  const extraCheck = checkExtraHours(worker, basicInfo);
  const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
  const weeks = worker.weeklyHours
    .map((time, i) => ({ time, week: i + 1 }))
    .filter(({ time }) => timeToHours(time) > 0);

  return (
    <section
      aria-label="급여 명세"
      className="flex flex-col gap-2.5 rounded border border-dashed border-[#1C2321] bg-[#FAFBFA] px-4 py-3"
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
        {extraPayItems(basicInfo).map((item) => {
          const hours = timeToHours(extraHours(worker, item));
          return (
            <Line
              key={item.id}
              muted={hours === 0}
              left={
                <span className="flex flex-wrap items-center gap-x-1.5">
                  <span>
                    {item.name} {formatHours(hours)} ×{" "}
                    <span
                      className={`whitespace-nowrap rounded border px-1 font-semibold ${BASE_WAGE_TONE[extraBase(worker, item)].chip}`}
                    >
                      {BASE_WAGE_LABEL[extraBase(worker, item)]}
                    </span>{" "}
                    {won(extraBaseWage(worker, item, basicInfo))} × ({item.rate} − 1)
                  </span>
                  {hasExtraBaseOverride(worker, item) && (
                    <span className="whitespace-nowrap rounded-full border border-[#7A4A00] bg-[#FFF4DC] px-1.5 text-xs font-semibold leading-[16px] text-[#7A4A00]">
                      이 사람만
                    </span>
                  )}
                </span>
              }
              right={formatWon(extraPay(worker, item, basicInfo))}
            />
          );
        })}
        {extraCheck.exceeds && (
          <p className="text-[13px] font-semibold leading-5 text-[#B42318]">
            추가 수당 시간이 주별 합계보다 {formatHours(extraCheck.over)} 많습니다. 아래 금액은 고치기 전 값입니다.
          </p>
        )}
        <Line strong left="추가 수당 합계" right={<AnimatedWon amount={extraPayTotal(worker, basicInfo)} />} />
      </div>

      <div className="flex flex-wrap justify-between gap-x-3 border-t-2 border-[#1C2321] pt-2.5 text-lg font-bold">
        <span>{TOTAL_PAY_LABEL}</span>
        <AnimatedWon amount={workerTotal(worker, basicInfo)} className="ml-auto" />
      </div>
    </section>
  );
};
