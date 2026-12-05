import * as React from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { FLOW_TIPS, KeyTip, KeyTipList, NUMPAD_TIPS } from "./KeyTips";

/** The tabs of the workspace. */
export type WorkspaceView = "sheet" | "workers" | "settings" | "help";

export interface TourStep {
  /** the tab this step is about; the workspace shows it before the step appears */
  view: WorkspaceView;
  /** the step is about the selected person's panel, which a phone shows over the roster */
  entry?: boolean;
  /** the step is about 지난 근무표, the other side of the switch in the 근무표 tab */
  history?: boolean;
  /** `data-tour` names to light up together; none means a card in the middle of the screen */
  targets?: string[];
  title: string;
  body: string[];
  /** keys to press and what each does, shown under the text */
  keys?: KeyTip[];
  /** said in place of pointing, when the part is not on the screen yet */
  whenMissing?: string;
}

/** One pass over the whole screen, in the order a new user sets it up and then uses it every month. */
export const TOUR_STEPS: TourStep[] = [
  {
    view: "sheet",
    title: "급여 계산기 둘러보기",
    body: [
      "손으로 적은 한 달 근무 기록지를 사람마다의 급여로 바꿔 주는 도구입니다.",
      "1분이면 화면을 한 바퀴 둘러볼 수 있습니다. 언제든 건너뛸 수 있고, 도움말에서 다시 볼 수 있습니다.",
    ],
  },
  {
    view: "sheet",
    targets: ["nav"],
    title: "메뉴는 네 가지입니다",
    body: [
      "근무표는 매달 시간을 입력하고 급여를 확인하는 곳입니다.",
      "근로자 정보와 기본 설정은 처음 한 번 채워 두는 곳이고, 도움말에는 사용법과 계산 방법이 있습니다.",
    ],
  },
  {
    view: "settings",
    targets: ["settings-number"],
    title: "기본 설정: 계산 기준",
    body: [
      "최저 시급, 야간 수당 비율, 주휴 수당 기준을 넣습니다.",
      "고치는 즉시 저장되고, 모든 사람의 급여가 새 기준으로 다시 계산됩니다.",
    ],
  },
  {
    view: "settings",
    targets: ["settings-extra"],
    title: "기본 설정: 추가 수당 종류",
    body: [
      "공휴일 근무처럼 시급의 몇 배를 주는 근무를 등록합니다. 공휴일 1.5배가 기본으로 들어 있습니다.",
      "종류 추가를 누르면 이름, 배율, 기준 시급을 정해 더 만들 수 있습니다.",
    ],
  },
  {
    view: "workers",
    targets: ["worker-settings", "worker-add"],
    title: "근로자 정보: 사람과 시급",
    body: [
      "근로자 추가를 눌러 이름과 시급을 등록합니다.",
      "정보 설정에서는 전화번호처럼 사람마다 더 적어 둘 항목을 정합니다. 여기서 정한 항목이 추가하는 창에 나옵니다.",
    ],
  },
  {
    view: "workers",
    targets: ["worker-tabs"],
    title: "근로자 정보: 순서와 보관함",
    body: [
      "기본 순서가 근무표의 순서입니다. 줄 왼쪽의 손잡이를 끌어 바꾼 다음 순서 저장을 누르세요. 이름순과 시급순은 보는 순서만 바꿉니다.",
      "그만둔 사람은 비활성화하면 지워지지 않고 보관함으로 옮겨집니다. 기록을 보거나 다시 활성화할 수 있습니다.",
      "줄마다 있는 기록 버튼에서 추가한 날과 시급이 오른 내역을 볼 수 있습니다.",
    ],
  },
  {
    view: "sheet",
    targets: ["roster-head", "roster"],
    title: "근무표: 한 달의 명단",
    body: [
      "사람마다 두 합계, 검산 결과, 받는 금액이 한 줄로 보입니다. 줄을 누르면 그 사람의 입력 칸이 열립니다.",
      "위의 스위치로 합계 대신 입력한 시간을 모두 볼 수도 있습니다.",
    ],
    whenMissing: "근로자를 추가하면 이 자리에 명단이 생깁니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["entry-weeks", "entry-daynight"],
    title: "시간은 두 가지로 입력합니다",
    body: [
      "기록지를 주마다 더한 주별 합계 여섯 칸, 그리고 낮과 야간으로 나눠 더한 두 칸입니다.",
      "명단에서 사람을 누르면 커서가 1주 칸에 놓입니다. 거기서부터는 마우스가 필요 없습니다.",
      "제목 옆의 ⓘ 표시에 마우스를 올리면 그 칸의 설명이 나옵니다. 오른쪽 끝의 작은 되돌리기 버튼은 그 묶음의 칸만 비웁니다.",
    ],
    whenMissing: "근로자를 추가하고 명단에서 고르면 입력 칸이 열립니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["entry-weeks", "entry-daynight"],
    title: "숫자만 이어서 칩니다",
    body: [
      "시간 두 자리, 분 두 자리를 치면 커서가 저절로 다음 칸으로 넘어갑니다. 한 자리 숫자는 앞에 0을 붙입니다.",
      "한 사람을 다 쳤으면 Space로 다음 사람에게 갑니다.",
    ],
    keys: NUMPAD_TIPS,
    whenMissing: "근로자를 추가하고 명단에서 고르면 입력 칸이 열립니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["entry-next"],
    title: "다음 사람은 Space",
    body: [
      "야간 칸까지 채우면 커서가 이 버튼에 옵니다. Space를 누르면 다음 사람의 1주 칸에서 바로 이어집니다.",
      "Space는 입력 칸 안에서도 통합니다. 남은 칸은 그대로 두고 다음 사람으로 넘어갑니다.",
      "칸이나 사람을 건너뛰고 돌아갈 때는 아래 키를 씁니다.",
    ],
    keys: FLOW_TIPS,
    whenMissing: "입력 칸 아래에 있는 초록색 버튼입니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["entry-check"],
    title: "두 합계가 같은지 확인합니다",
    body: [
      "같은 근무 시간을 두 번 더한 것이라 두 합계는 같아야 합니다.",
      "같으면 초록색, 다르면 주황색으로 얼마나 차이 나는지 알려 줍니다. 덧셈 실수를 여기서 잡습니다.",
    ],
    whenMissing: "입력 칸 바로 아래에 나옵니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["entry-extras"],
    title: "추가 수당 시간",
    body: [
      "더 일한 시간이 아닙니다. 주별 합계에 이미 들어 있는 시간 중에서 공휴일처럼 추가 수당이 붙는 시간만 종류별 한 달 합계로 다시 적습니다. 없는 사람은 비워 둡니다.",
      "그래서 배율을 통째로 곱하지 않고 추가분만 더합니다. ×1.5라면 0.5배입니다.",
      "칸 아래 스위치로 이 사람의 추가 수당만 최저 시급이나 본인 시급 기준으로 바꿀 수 있습니다.",
    ],
    whenMissing: "입력 칸의 세 번째 줄에 있습니다.",
  },
  {
    view: "sheet",
    entry: true,
    targets: ["pay-slip"],
    title: "급여 명세",
    body: ["입력하는 대로 월급, 주휴 수당, 추가 수당이 어떻게 계산됐는지 식과 함께 보여 줍니다."],
    whenMissing: "입력 칸 아래에 나옵니다.",
  },
  {
    view: "sheet",
    targets: ["summary"],
    title: "한 달 마무리",
    body: [
      "몇 명이 일치하는지와 총 급여가 항상 아래에 보입니다.",
      "다 끝나면 내보내기를 누르세요. 제목과 넣을 열을 고른 다음 엑셀, PDF, 인쇄 중에서 고르고, 나올 모습을 미리 볼 수 있습니다.",
      "다음 달을 시작할 때 초기화를 누르면 그 달의 근무표가 지난 근무표에 보관되고 시간이 비워집니다.",
    ],
    whenMissing: "근로자를 추가하면 화면 아래에 생깁니다.",
  },
  {
    view: "sheet",
    history: true,
    targets: ["sheet-mode", "history-list"],
    title: "지난 근무표",
    body: [
      "화면 제목에서 지난 근무표를 누르면, 초기화할 때마다 보관된 근무표가 최근 것부터 나옵니다. 이번 달 근무표를 누르면 돌아옵니다.",
      "하나를 열면 그때 입력한 시간과 급여 결과를 볼 수 있고, 보관한 제목 그대로 엑셀이나 PDF로 내보내거나 인쇄할 수 있습니다.",
      "이번 달 근무표가 비어 있을 때는 그 시간을 이번 달 근무표로 다시 불러올 수도 있습니다.",
    ],
    whenMissing: "초기화를 한 번 하면 이 자리에 목록이 생깁니다.",
  },
  {
    view: "help",
    targets: ["help-tour"],
    title: "도움말",
    body: [
      "계산 방법, 표시 읽는 법, 자주 묻는 질문이 여기 모여 있습니다.",
      "이 안내는 화면 안내 다시 보기를 누르면 언제든 다시 볼 수 있습니다.",
    ],
  },
];

const SEEN_KEY = "wageCalculator.tutorialSeen";

export const tourSeen = (): boolean => {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    // Without storage the answer cannot be kept, so do not start it on every visit.
    return true;
  }
};

export const markTourSeen = () => {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Nothing to do: see tourSeen.
  }
};

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const visible = (el: Element) => el.getClientRects().length > 0;

const targetElements = (names: string[] | undefined): HTMLElement[] =>
  (names ?? []).flatMap((name) =>
    Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)).filter(visible)
  );

/** The smallest box around all the elements, in window coordinates. */
const unionBox = (elements: HTMLElement[]): Box | null => {
  if (elements.length === 0) return null;
  const rects = elements.map((el) => el.getBoundingClientRect());
  const top = Math.min(...rects.map((r) => r.top));
  const left = Math.min(...rects.map((r) => r.left));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const right = Math.max(...rects.map((r) => r.right));
  return { top, left, width: right - left, height: bottom - top };
};

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5);

const MARGIN = 12;
const GAP = 14;
const PAD = 6;

/** Where the card goes: under the lit part if there is room, else over it, beside it, or in a corner on top of it. */
const placeCard = (box: Box | null, card: { width: number; height: number }): { top: number; left: number } => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), Math.max(MARGIN, vw - card.width - MARGIN));
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), Math.max(MARGIN, vh - card.height - MARGIN));
  if (!box) return { top: clampY((vh - card.height) / 2), left: clampX((vw - card.width) / 2) };

  const centreX = clampX(box.left + box.width / 2 - card.width / 2);
  const centreY = clampY(box.top + box.height / 2 - card.height / 2);
  const bottom = box.top + box.height;
  const right = box.left + box.width;
  if (bottom + GAP + card.height <= vh - MARGIN) return { top: bottom + GAP, left: centreX };
  if (box.top - GAP - card.height >= MARGIN) return { top: box.top - GAP - card.height, left: centreX };
  if (right + GAP + card.width <= vw - MARGIN) return { top: centreY, left: right + GAP };
  if (box.left - GAP - card.width >= MARGIN) return { top: centreY, left: box.left - GAP - card.width };
  return { top: clampY(vh), left: clampX(vw) };
};

interface TourProps {
  steps: TourStep[];
  index: number;
  onIndex(index: number): void;
  /** skipped or finished */
  onClose(): void;
}

/**
 * The guided look around the screen. It only points and explains: while it is open,
 * nothing under it can be clicked, so a first-time user cannot change data by accident.
 */
export const Tour: React.FC<TourProps> = ({ steps, index, onIndex, onClose }) => {
  const step = steps[index];
  const last = index === steps.length - 1;
  const [box, setBox] = React.useState<Box | null>(null);
  // Some part the step talks about is not on the screen (no workers yet, for example).
  const [partMissing, setPartMissing] = React.useState(false);
  const [position, setPosition] = React.useState<{ top: number; left: number } | null>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const nextButton = React.useRef<HTMLButtonElement>(null);
  const returnFocus = React.useRef<Element | null>(null);

  // Find the step's part of the screen. The tab it is on has just been switched and may still be
  // sliding in, so keep measuring for a moment, and again whenever the window scrolls or changes size.
  React.useLayoutEffect(() => {
    let frame = 0;
    let scrolled = false;
    const started = performance.now();
    const measure = () => {
      const elements = targetElements(step.targets);
      if (elements.length > 0 && !scrolled) {
        scrolled = true;
        const found = unionBox(elements)!;
        const inView = found.top >= 0 && found.top + found.height <= window.innerHeight;
        if (!inView) elements[0].scrollIntoView({ block: found.height > window.innerHeight * 0.7 ? "start" : "center" });
      }
      const next = unionBox(elements);
      setBox((previous) => (sameBox(previous, next) ? previous : next));
      setPartMissing((step.targets ?? []).some((name) => targetElements([name]).length === 0));
    };
    const settle = () => {
      measure();
      if (performance.now() - started < 600) frame = window.requestAnimationFrame(settle);
    };
    settle();
    // Animation frames stop while the window is in the background, so also measure on a clock
    // and whenever something on the page finishes moving.
    const timers = [150, 400, 800].map((delay) => window.setTimeout(measure, delay));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    document.addEventListener("animationend", measure, true);
    document.addEventListener("transitionend", measure, true);
    return () => {
      window.cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      document.removeEventListener("animationend", measure, true);
      document.removeEventListener("transitionend", measure, true);
    };
  }, [step]);

  // The first placement is a jump; only later moves, from one part of the screen to the next, glide.
  const [glides, setGlides] = React.useState(false);
  React.useEffect(() => {
    if (!position || glides) return;
    const frame = window.requestAnimationFrame(() => setGlides(true));
    return () => window.cancelAnimationFrame(frame);
  }, [position, glides]);

  React.useLayoutEffect(() => {
    if (!card.current) return;
    const size = card.current.getBoundingClientRect();
    const next = placeCard(box, { width: size.width, height: size.height });
    setPosition((previous) => (previous && previous.top === next.top && previous.left === next.left ? previous : next));
  }, [box, index]);

  // The cursor goes into the card, and back to where it was when the tour ends.
  React.useEffect(() => {
    returnFocus.current = document.activeElement;
    return () => {
      const element = returnFocus.current;
      if (element instanceof HTMLElement && element.isConnected) element.focus();
    };
  }, []);
  React.useEffect(() => {
    nextButton.current?.focus({ preventScroll: true });
  }, [index]);

  const go = (next: number) => {
    if (next < 0) return;
    if (next >= steps.length) onClose();
    else onIndex(next);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(index - 1);
    } else if (e.key === "Tab") {
      // The cursor stays among the card's buttons.
      const buttons = Array.from(card.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      if (buttons.length === 0) return;
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    }
  };

  // The lit area, a little larger than the part itself and never outside the window.
  const lit = box && {
    top: Math.max(box.top - PAD, 4),
    left: Math.max(box.left - PAD, 4),
    right: Math.min(box.left + box.width + PAD, window.innerWidth - 4),
    bottom: Math.min(box.top + box.height + PAD, window.innerHeight - 4),
  };

  const textButton =
    "h-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

  return (
    <div className="ws-font fixed inset-0 z-[60]" onKeyDown={onKeyDown}>
      {/* Catches every click, so the screen under the tour cannot be changed. */}
      <div aria-hidden="true" className={`absolute inset-0 ${lit ? "" : "bg-[#0E1A12]/65"}`} />
      {lit && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-lg outline outline-[3px] outline-white"
          style={{
            top: lit.top,
            left: lit.left,
            width: lit.right - lit.left,
            height: lit.bottom - lit.top,
            boxShadow: "0 0 0 200vmax rgba(14, 26, 18, 0.65)",
          }}
        />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? "visible" : "hidden" }}
        className={`absolute flex max-h-[calc(100vh-1.5rem)] w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-y-auto gap-3 rounded-xl border border-[#1C2321] bg-white p-4 text-[#1C2321] shadow-[0_12px_32px_rgba(14,26,18,0.35)] ${
          glides ? "transition-[top,left] duration-200" : ""
        }`}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0B5A20]">
              화면 안내 {index + 1} / {steps.length}
            </p>
            <h2 id="tour-title" className="mt-0.5 text-lg font-bold leading-snug">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="화면 안내 닫기"
            className="-mr-1.5 -mt-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#3D4943] transition-colors hover:bg-[#EEF1EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321]"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div id="tour-body" aria-live="polite" className="flex flex-col gap-2 text-[15px] leading-relaxed">
          {step.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {step.keys && <KeyTipList tips={step.keys} className="rounded-md bg-[#F4F6F4] p-2.5" />}
          {partMissing && step.whenMissing && (
            <p className="rounded-md bg-[#EEF1EE] px-3 py-2 text-sm text-[#26332B]">{step.whenMissing}</p>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="화면 안내 진행"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
          className="h-1.5 overflow-hidden rounded-full bg-[#E1E6E2]"
        >
          <div
            className="h-full rounded-full bg-[#0B6B25] transition-[width] duration-300"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </div>
        <div className="flex items-center gap-2">
          {!last && (
            <button type="button" onClick={onClose} className={`${textButton} -ml-3 text-[#3D4943] hover:bg-[#EEF1EE]`}>
              건너뛰기
            </button>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className={`${textButton} flex items-center gap-1 border border-[#1C2321] bg-white hover:bg-[#F1F2F1] disabled:opacity-40`}
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            이전
          </button>
          <button
            ref={nextButton}
            type="button"
            onClick={() => go(index + 1)}
            className={`${textButton} flex items-center gap-1 bg-[#0B6B25] px-4 text-white hover:bg-[#095A1F]`}
          >
            {last ? "시작하기" : "다음"}
            {!last && <ChevronRight aria-hidden="true" className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
