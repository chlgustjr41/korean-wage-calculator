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
import { Hint } from "./Hint";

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
/** A bold total line's name with the rule behind it one hover away. */
const Named: React.FC<{ name: React.ReactNode; hint: string; children: React.ReactNode }> = ({ name, hint, children }) => (
  <span className="flex items-center gap-1">
    {name}
    <Hint label={hint} skipTab className="h-5 w-5">
      {children}
    </Hint>
  </span>
);

/**
 * Shows every step from the typed hours to the worker's pay. Display only: nothing is typed or chosen here.
 * Only lines with hours in them are listed. Each part ends in a bold total, and the rule behind it sits behind its ⓘ.
 */
export const PaySlip: React.FC<PaySlipProps> = ({ worker, basicInfo }) => {
  const extraCheck = checkExtraHours(worker, basicInfo);
  const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
  const weeks = worker.weeklyHours
    .map((time, i) => ({ time, week: i + 1 }))
    .filter(({ time }) => timeToHours(time) > 0);
  const extras = extraPayItems(basicInfo).filter((item) => timeToHours(extraHours(worker, item)) > 0);

  return (
    <section
      aria-label="급여 명세"
      className="flex flex-col gap-2.5 rounded border border-dashed border-[#1C2321] bg-[#FAFBFA] px-4 py-3"
    >
      <div className="flex items-center gap-1">
        <h3 className="text-[15px] font-bold">급여 명세</h3>
        <Hint label="급여 명세 설명" skipTab>
          입력한 시간이 급여가 되는 과정입니다. 시간을 입력하는 대로 다시 계산되고, 여기에서는 고칠 수 없습니다. 시간이
          있는 줄만 나옵니다.
        </Hint>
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
        <Line
          strong
          left={
            <Named name="월급" hint="월급 계산 방법">
              낮 시간에는 이 사람의 시급을, 야간 시간에는 최저 시급에 야간 배율 {basicInfo.lateNightWorkMultiplier}을 곱합니다.
            </Named>
          }
          right={<AnimatedWon amount={dayNightWage(worker, basicInfo)} />}
        />
      </div>

      <div className={sectionClass}>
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
          left={
            <Named
              name={`주휴 수당 ${holidayAllowanceHours(worker, basicInfo).toFixed(2)}시간 × ${won(basicInfo.minimumWage)}`}
              hint="주휴 수당 계산 방법"
            >
              {basicInfo.holidayAllowanceMinimumWorkTime}시간 이상 일한 주만 주휴 수당을 받습니다. 그 주의 근무 시간을{" "}
              {basicInfo.weeklyWorkingDays}일로 나눈 시간을 모두 더해 최저 시급을 곱합니다.
            </Named>
          }
          right={<AnimatedWon amount={holidayAllowance(worker, basicInfo)} />}
        />
      </div>

      <div className={sectionClass}>
        {extras.map((item) => {
          const hours = timeToHours(extraHours(worker, item));
          return (
            <Line
              key={item.id}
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
            시간이 주별 합계보다 {formatHours(extraCheck.over)} 많습니다.
          </p>
        )}
        <Line
          strong
          left={
            <Named name="추가 수당 합계" hint="추가 수당 계산 방법">
              이 시간은 낮과 야간 합계에도 들어 있어, 1배는 이미 월급으로 받았습니다. 그래서 배율에서 1을 뺀 만큼만 더합니다.
              1.5배라면 0.5배입니다. 색이 있는 표시는 기준이 최저 시급인지 본인 시급인지 알려 줍니다.
            </Named>
          }
          right={<AnimatedWon amount={extraPayTotal(worker, basicInfo)} />}
        />
      </div>

      <div className="flex flex-wrap justify-between gap-x-3 border-t-2 border-[#1C2321] pt-2.5 text-lg font-bold">
        <span>{TOTAL_PAY_LABEL}</span>
        <AnimatedWon amount={workerTotal(worker, basicInfo)} className="ml-auto" />
      </div>
    </section>
  );
};
