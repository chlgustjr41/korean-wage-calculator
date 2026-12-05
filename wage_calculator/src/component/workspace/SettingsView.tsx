import * as React from "react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { ExtraPayItem } from "../../database/component/ExtraPayItem";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { extraPayItems } from "../../lib/wage";
import { ExtraPaySettings, RATE_STEP } from "./ExtraPaySettings";
import { NO_AUTOFILL } from "./noAutofill";

interface SettingsViewProps {
  basicInfo: BasicInfo;
  workers: WorkerInfo[];
  onChange(next: BasicInfo): void;
  /** deleting a 추가 수당 kind also removes its hours from the workers */
  onWorkersChange(next: WorkerInfo[]): void;
}

type NumberKey = "minimumWage" | "lateNightWorkMultiplier" | "holidayAllowanceMinimumWorkTime" | "weeklyWorkingDays";

interface FieldSpec {
  key: NumberKey;
  label: string;
  unit: string;
  step: string;
  help: string;
}

const FIELDS: FieldSpec[] = [
  {
    key: "minimumWage",
    label: "최저 시급",
    unit: "원",
    step: "100",
    help: "야간 근무 수당과 주휴 수당은 이 금액으로 계산합니다. 해마다 바뀌니 새해에 확인하세요.",
  },
  {
    key: "lateNightWorkMultiplier",
    label: "야간 수당 비율",
    unit: "배",
    // The same quarter steps as the rate of a 추가 수당 kind.
    step: String(RATE_STEP),
    help: "야간 근무 한 시간에 최저 시급의 몇 배를 줄지 정합니다. 예: 1.5",
  },
  {
    key: "holidayAllowanceMinimumWorkTime",
    label: "주휴 수당 최소 근무 시간",
    unit: "시간",
    step: "1",
    help: "한 주에 이 시간 이상 일한 주에만 주휴 수당이 붙습니다. 예: 15",
  },
  {
    key: "weeklyWorkingDays",
    label: "주 근무 일수",
    unit: "일",
    step: "1",
    help: "주휴 시간은 그 주 근무 시간을 이 일수로 나눈 값입니다. 예: 5",
  },
];

const toText = (info: BasicInfo): Record<NumberKey, string> => ({
  minimumWage: info.minimumWage.toString(),
  lateNightWorkMultiplier: info.lateNightWorkMultiplier.toString(),
  holidayAllowanceMinimumWorkTime: info.holidayAllowanceMinimumWorkTime.toString(),
  weeklyWorkingDays: info.weeklyWorkingDays.toString(),
});

/**
 * The four numbers every calculation uses, saved as they are typed, as before.
 * The last row lists the kinds of 추가 수당, which are made and changed in a pop-up.
 */
export const SettingsView: React.FC<SettingsViewProps> = ({ basicInfo, workers, onChange, onWorkersChange }) => {
  const [text, setText] = React.useState(() => toText(basicInfo));
  const loaded = React.useRef(false);

  // Fill the fields once the saved values arrive; after that the fields lead.
  React.useEffect(() => {
    if (loaded.current) return;
    if (FIELDS.some((field) => basicInfo[field.key] !== 0)) loaded.current = true;
    setText(toText(basicInfo));
  }, [basicInfo]);

  /** The whole settings record as the fields show it. The kinds are left out until there are some to save. */
  const record = (numbers: Record<NumberKey, string>, items = basicInfo.extraPayItems): BasicInfo => ({
    // Whatever else is kept in the settings (the worker fields of 근로자 정보) travels along untouched.
    ...basicInfo,
    minimumWage: +numbers.minimumWage,
    lateNightWorkMultiplier: +numbers.lateNightWorkMultiplier,
    holidayAllowanceMinimumWorkTime: +numbers.holidayAllowanceMinimumWorkTime,
    weeklyWorkingDays: +numbers.weeklyWorkingDays,
    ...(items ? { extraPayItems: items } : {}),
  });

  const change = (key: NumberKey, value: string) => {
    loaded.current = true;
    const next = { ...text, [key]: value };
    setText(next);
    onChange(record(next));
  };

  const changeItems = (items: ExtraPayItem[]) => {
    loaded.current = true;
    onChange(record(text, items));
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-5 duration-200 animate-in fade-in slide-in-from-bottom-2 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold">기본 설정</h1>
        <p className="mt-1 text-sm text-[#3D4943]">
          모든 계산에 쓰이는 기준입니다. 고치는 즉시 저장되고 근무표의 금액도 바로 바뀝니다.
        </p>
      </div>
      <div className="flex flex-col divide-y divide-[#E1E6E2] rounded-xl border border-[#C9D1CB] bg-white">
        {FIELDS.map((field) => (
          <div key={field.key} data-tour="settings-number" className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
            <label htmlFor={`setting-${field.key}`} className="min-w-0 flex-1 basis-64">
              <span className="font-bold">{field.label}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-[#3D4943]">{field.help}</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                {...NO_AUTOFILL}
                id={`setting-${field.key}`}
                type="number"
                inputMode="decimal"
                step={field.step}
                value={text[field.key]}
                onChange={(e) => change(field.key, e.target.value)}
                onFocus={(e) => {
                  if (e.target.value === "0") setText({ ...text, [field.key]: "" });
                }}
                onBlur={(e) => {
                  if (e.target.value === "") setText({ ...text, [field.key]: "0" });
                }}
                className="h-12 w-32 rounded-md border border-[#8A968E] bg-white px-3 text-right text-lg transition-shadow focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]"
              />
              <span className="w-8 whitespace-nowrap">{field.unit}</span>
            </div>
          </div>
        ))}
        <ExtraPaySettings
          items={extraPayItems(basicInfo)}
          workers={workers}
          minimumWage={basicInfo.minimumWage}
          onChange={changeItems}
          onWorkersChange={onWorkersChange}
        />
      </div>
    </div>
  );
};
