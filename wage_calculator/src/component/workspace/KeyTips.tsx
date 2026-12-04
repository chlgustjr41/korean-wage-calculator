import * as React from "react";

export interface KeyTip {
  /** where the keys are pressed, when that is not obvious */
  when?: string;
  /** the keys in order, separated by spaces; "Shift+Tab" is two keys held together */
  press: string;
  result: string;
}

/**
 * Typing one person's month with the number keys alone, then on to the next person.
 * Every line here follows TimeField and timeEntryRules: change them together.
 */
export const NUMPAD_TIPS: KeyTip[] = [
  { press: "0 8 3 0", result: "8:30. 시간 두 자리, 분 두 자리를 이어서 칩니다." },
  { press: "2 0 0 0", result: "20:00. 정각도 00까지 칩니다." },
  { when: "낮, 야간 칸", press: "0 6 8 3 0", result: "68:30. 이 두 칸만 시간이 세 자리입니다." },
  { press: "Space", result: "다음 사람으로 넘어갑니다." },
];

/** Skipping and going back, a field or a person at a time. */
export const FLOW_TIPS: KeyTip[] = [
  { press: "Tab", result: "칸 하나를 건너뜁니다. 그 달에 없는 주에 씁니다." },
  { press: "Shift+Tab", result: "앞 칸으로 돌아갑니다." },
  { press: "Shift+Space", result: "이전 사람으로 돌아갑니다." },
  { press: "Enter", result: "칸에서는 다음 칸으로 가고, 버튼에서는 버튼을 누릅니다." },
];

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded border border-[#8A968E] bg-white px-1.5 text-xs font-semibold text-[#1C2321] shadow-[0_1px_0_#8A968E]">
    {children}
  </kbd>
);

/** Keys on the left, what they do on the right. */
export const KeyTipList: React.FC<{ tips: KeyTip[]; className?: string }> = ({ tips, className }) => (
  <ul className={`flex flex-col gap-2 ${className ?? ""}`}>
    {tips.map((tip) => (
      <li key={`${tip.when ?? ""}${tip.press}`} className="flex flex-col gap-1 text-sm leading-snug sm:flex-row sm:items-start sm:gap-3">
        <span className="flex shrink-0 flex-wrap items-center gap-1 sm:w-[9.5rem]">
          {tip.when && <span className="w-full text-xs text-[#3D4943]">{tip.when}</span>}
          {tip.press.split(" ").map((chord, i) => (
            <span key={i} className="inline-flex items-center gap-0.5">
              {chord.split("+").map((key, j) => (
                <React.Fragment key={j}>
                  {j > 0 && <span aria-hidden="true">+</span>}
                  <Kbd>{key}</Kbd>
                </React.Fragment>
              ))}
            </span>
          ))}
        </span>
        <span className="min-w-0 text-[#26332B]">{tip.result}</span>
      </li>
    ))}
  </ul>
);
