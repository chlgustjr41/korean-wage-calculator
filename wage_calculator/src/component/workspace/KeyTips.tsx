import * as React from "react";

export interface KeyTip {
  /** where the keys are pressed, when that is not obvious */
  when?: string;
  /** the keys in order, separated by spaces; "Shift+Tab" is two keys held together */
  press: string;
  result: string;
}

/**
 * Typing one person's month with the number pad alone. Every line here follows
 * TimeField and timeEntryRules: change them together.
 */
export const NUMPAD_TIPS: KeyTip[] = [
  { press: "8 . 3 0", result: "8:30. 시간, 점, 분 순서는 어느 칸에서나 통합니다." },
  { press: "2 0 Enter", result: "20:00. 정각은 시간만 치고 Enter." },
  { when: "빈 칸에서", press: "Enter", result: "그 달에 없는 주는 건너뜁니다." },
  { press: "2 0 3 0", result: "20:30. 주별 칸은 점 없이 네 자리로도 됩니다." },
  { press: "6 8 . 3 0", result: "68:30. 낮과 야간 칸은 꼭 점을 찍습니다. 점 없이는 06830." },
];

/** Moving between people and going back, still without the mouse. */
export const FLOW_TIPS: KeyTip[] = [
  { when: "다음 사람 버튼에서", press: "Enter", result: "다음 사람의 1주 칸으로 갑니다." },
  { press: "Shift+Tab", result: "앞 칸으로 돌아가 다시 칩니다." },
  { when: "다음 사람 버튼에서", press: "Shift+Tab", result: "추가 수당 칸으로 갑니다." },
  { press: "Alt+↓", result: "다음 사람으로 건너뜁니다. Alt+↑는 이전 사람." },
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
          {tip.when && <span className="text-xs text-[#3D4943]">{tip.when}</span>}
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
