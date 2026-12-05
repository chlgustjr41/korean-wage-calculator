import * as React from "react";
import { ArrowDown, ArrowRight, ChevronDown, PlayCircle, Search } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { extraMultiplier, extraPayItems, formatHours, timeToHours } from "../../lib/wage";
import { BASE_WAGE_LABEL, BASE_WAGE_TONE } from "./baseWageTone";
import { FLOW_TIPS, KeyTipList, NUMPAD_TIPS } from "./KeyTips";
import { PaySlip } from "./PaySlip";
import { NO_AUTOFILL } from "./noAutofill";

interface HelpViewProps {
  basicInfo: BasicInfo;
  onStartTour(): void;
  onOpenSettings(): void;
  onOpenWorkers(): void;
}

const won = (amount: number) => `${Math.round(amount).toLocaleString("ko-KR")}원`;

const SECTIONS = [
  { id: "help-overview", label: "한눈에 보기" },
  { id: "help-setup", label: "처음 설정" },
  { id: "help-entry", label: "매달 입력" },
  { id: "help-formula", label: "계산 방법" },
  { id: "help-signs", label: "표시 읽는 법" },
  { id: "help-faq", label: "자주 묻는 질문" },
];

/** A made-up month, used for the pictures and the worked example. Its two totals agree: 80:30. */
const EXAMPLE_WEEKS = ["00:00", "20:00", "18:30", "22:00", "16:00", "04:00"];
const EXAMPLE_DAY = "68:30";
const EXAMPLE_NIGHT = "12:00";
const EXAMPLE_HOLIDAY = "08:00";

const card = "rounded-xl border border-[#C9D1CB] bg-white p-4 sm:p-5";
const h2 = "scroll-mt-32 text-xl font-bold lg:scroll-mt-[4.5rem]";
const lead = "mt-1 text-[15px] leading-relaxed text-[#3D4943]";
const slipBox = "rounded border border-dashed border-[#1C2321] bg-[#FAFBFA] px-4 py-3";

type Tone = "week" | "day" | "night" | "minimum" | "worker" | "rate" | "plain";
const tokenTone: Record<Tone, string> = {
  week: "border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]",
  day: "border-[#8A6A00] bg-[#FFF8E6] text-[#5C4300]",
  night: "border-[#2C2A86] bg-[#E9EBFA] text-[#2C2A86]",
  minimum: BASE_WAGE_TONE.minimum.chip,
  worker: BASE_WAGE_TONE.worker.chip,
  rate: "border-[#14301C] bg-[#14301C] text-white",
  plain: "border-[#8A968E] bg-white text-[#1C2321]",
};

/** One named part of a formula. The colour says what kind of number it is. */
const Token: React.FC<{ tone?: Tone; children: React.ReactNode }> = ({ tone = "plain", children }) => (
  <span className={`whitespace-nowrap rounded border px-1.5 py-0.5 text-sm font-semibold ${tokenTone[tone]}`}>{children}</span>
);
const Op: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span aria-hidden={children === "→"} className="px-0.5 text-lg font-bold text-[#3D4943]">
    {children}
  </span>
);

const Formula: React.FC<{ name: string; children: React.ReactNode; note: React.ReactNode }> = ({ name, children, note }) => (
  <div className={slipBox}>
    <h3 className="text-base font-bold">{name}</h3>
    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-2">{children}</p>
    <p className="mt-2 text-sm leading-relaxed text-[#3D4943]">{note}</p>
  </div>
);

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="rounded border border-[#8A968E] bg-white px-1.5 py-0.5 text-xs font-semibold text-[#1C2321]">{children}</kbd>
);

const badgeBase = "inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[13px] font-bold";

interface Faq {
  q: string;
  a: string[];
}

const faqs = (basicInfo: BasicInfo): Faq[] => [
  {
    q: "합계가 다르다고 나옵니다. 어떻게 하나요?",
    a: [
      "주별 합계 여섯 칸을 더한 값과, 낮과 야간을 더한 값이 다르다는 뜻입니다. 둘은 같은 근무 시간을 다르게 더한 것이라 같아야 합니다.",
      "화면에 어느 쪽이 얼마나 더 많은지 나오니, 기록지에서 그만큼 차이 나는 날을 찾아 다시 더해 보세요. 15분보다 작은 차이는 같은 것으로 봅니다.",
      "합계가 달라도 다음 사람으로 넘어가거나 내보낼 수는 있습니다. 다만 그 사람의 급여는 믿을 수 없습니다.",
    ],
  },
  {
    q: "공휴일에 일한 시간은 낮·야간 합계에도 넣나요?",
    a: [
      "네. 공휴일에 일한 시간도 일한 시간이므로 주별 합계와 낮·야간 합계에 모두 들어 있어야 합니다.",
      "추가 수당 칸에는 그중에서 공휴일에 해당하는 시간만 한 번 더 적습니다. 그래서 추가 수당은 배율에서 1을 뺀 만큼만 더합니다.",
      "같은 이유로 추가 수당 시간을 모두 더한 값은 주별 합계보다 클 수 없습니다. 더 크면 빨간 경고가 나옵니다.",
    ],
  },
  {
    q: "야간 수당과 주휴 수당은 왜 본인 시급으로 계산하지 않나요?",
    a: [
      "이 계산기는 낮 근무에만 본인 시급을 쓰고, 야간 근무와 주휴 수당은 최저 시급으로 계산하도록 만들어져 있습니다.",
      "추가 수당만 종류마다, 또 사람마다 최저 시급과 본인 시급 중에서 고를 수 있습니다.",
    ],
  },
  {
    q: "한 사람만 추가 수당을 본인 시급으로 주고 싶습니다.",
    a: [
      "근무표에서 그 사람을 고르고, 추가 수당 합계의 칸 아래에 있는 최저 | 본인 스위치를 바꾸면 됩니다.",
      "기본 설정과 다르게 고른 사람은 스위치에 노란 테두리가 생기고, 급여 명세에 '이 사람만'이라고 표시됩니다.",
    ],
  },
  {
    q: "세금이나 4대 보험도 계산되나요?",
    a: ["아니요. 이 계산기는 세금과 보험료를 빼기 전 금액만 계산합니다."],
  },
  {
    q: "입력한 내용은 언제 저장되나요?",
    a: [
      "칸을 벗어나는 순간 자동으로 저장됩니다. 저장 버튼은 없습니다. 왼쪽 메뉴 아래에 저장 중인지 표시됩니다.",
      "내용은 로그인한 계정에 저장되므로 다른 컴퓨터에서 같은 계정으로 들어와도 그대로 보입니다.",
    ],
  },
  {
    q: "다음 달에는 어떻게 시작하나요?",
    a: [
      "근무표 아래의 초기화를 누르세요. 그때의 근무표와 급여 결과가 지난 근무표에 보관된 다음, 보관함에 있는 사람까지 모든 사람의 시간이 지워집니다. 이름, 시급, 기록, 기본 설정은 남습니다.",
      "초기화할 때 보관할 제목을 적을 수 있습니다. 내보낸 적이 있으면 그때의 제목이, 없으면 지난달 이름이 먼저 들어가 있고, 비워 두면 그날 날짜로 보관됩니다.",
      "남길 필요가 없는 근무표라면 같은 창에서 보관하지 않고 초기화를 누르세요. 시간만 지워지고 지난 근무표에는 아무것도 남지 않습니다. 되돌릴 수 없습니다.",
      "입력한 시간이 하나도 없는 근무표는 보관되지 않습니다.",
    ],
  },
  {
    q: "지난달 근무표를 다시 볼 수 있나요?",
    a: [
      "근무표 화면의 제목에서 지난 근무표를 누르세요. 이번 달 근무표를 누르면 돌아옵니다. 초기화할 때마다 보관된 근무표가 최근 것부터 쌓여 있습니다. 하나를 누르면 그때 입력한 시간과 급여 결과, 그때의 계산 기준을 볼 수 있습니다.",
      "금액은 보관한 날 계산된 그대로입니다. 나중에 최저 시급이나 시급을 바꿔도 지난 근무표의 금액은 달라지지 않습니다.",
      "열어 둔 지난 근무표는 내보내기로 엑셀이나 PDF를 다시 받거나 인쇄할 수 있습니다. 금액과 제목은 보관된 그대로 나가고, 제목은 바꿀 수 없습니다.",
      "지난 근무표를 여기서 고칠 수는 없습니다. 필요 없는 것은 열어서 삭제할 수 있고, 삭제는 되돌릴 수 없습니다.",
      "이 기능이 생기기 전에 초기화한 달과, 기존 화면에서 초기화한 달은 남아 있지 않습니다.",
    ],
  },
  {
    q: "지난 근무표를 다시 불러와 고칠 수 있나요?",
    a: [
      "지난 근무표를 열고 이번 달로 불러오기를 누르면, 그때 입력한 시간이 이번 달 근무표에 들어갑니다. 지난 근무표는 그대로 남습니다.",
      "이번 달 근무표가 비어 있어야 합니다. 입력한 시간이 있으면 불러올 수 없다는 안내가 나오니, 이번 달 근무표를 먼저 초기화한 다음 다시 불러오세요.",
      "들어가는 것은 시간뿐입니다. 금액은 지금의 시급과 기본 설정으로 다시 계산되므로, 그 사이 시급이나 최저 시급을 바꿨다면 보관된 금액과 다를 수 있습니다.",
      "사람은 이름으로 찾습니다. 지금 명단에 없는 사람과 지금 설정에 없는 추가 수당은 빠지고, 불러오기 전에 누가 빠지는지 알려 줍니다.",
    ],
  },
  {
    q: "한 묶음의 칸만 비울 수 있나요?",
    a: [
      "주별 합계, 낮과 야간 합계, 추가 수당 합계의 제목 오른쪽 끝에 있는 작은 되돌리기 버튼을 누르면 그 사람의 그 묶음만 비워집니다.",
      "추가 수당 합계에서는 시간만 지워지고, 최저 | 본인 스위치로 고른 기준 시급은 그대로 남습니다.",
    ],
  },
  {
    q: "주별 합계가 왜 여섯 칸인가요?",
    a: [
      "달력에서 한 달은 많으면 여섯 주에 걸칩니다. 그 달에 없는 주는 비워 두면 됩니다.",
      `주별 합계는 주휴 수당을 정하는 데 씁니다. ${basicInfo.holidayAllowanceMinimumWorkTime}시간 이상 일한 주에만 주휴 수당이 붙습니다.`,
    ],
  },
  {
    q: "시간은 어떻게 적나요? 분은 몇 분 단위인가요?",
    a: [
      "시간과 분을 숫자로 적습니다. 8시간 30분은 8:30입니다. 분은 0부터 60까지 아무 값이나 넣을 수 있습니다.",
      "숫자만 이어서 칩니다. 시간 두 자리와 분 두 자리를 채우면 다음 칸으로 넘어갑니다. 8시간 30분은 0830, 20시간은 2000입니다.",
      "낮과 야간 칸은 한 달 합계라 시간이 세 자리입니다. 68시간 30분은 06830으로 칩니다.",
      "칸을 건너뛰려면 Tab, 다음 사람으로 가려면 Space를 누르세요.",
    ],
  },
  {
    q: "급여 결과를 파일로 받거나 인쇄하려면 어떻게 하나요?",
    a: [
      "근무표 아래의 내보내기를 누르세요. 먼저 넣을 내용을 고르고, 다음 화면에서 엑셀 파일, PDF 파일, 인쇄 중 하나를 고릅니다. 고른 형식으로 어떻게 나올지 미리 볼 수 있습니다.",
      "이름은 항상 들어가고, 주휴 수당 시간, 월급, 주휴 수당, 추가 수당, 합계, 비고 중에서 고른 열이 들어갑니다. 추가 수당은 종류를 모두 더한 한 칸으로 들어갑니다.",
      "PDF와 인쇄는 같은 모양입니다. A4 세로 한 장에 총 급여와 계산 기준, 사람별 표가 들어가고 사람이 많으면 다음 장으로 넘어갑니다. PDF는 그림으로 저장되어 글자를 마우스로 긁어 복사할 수는 없습니다.",
    ],
  },
  {
    q: "내보내기의 제목은 어디에 쓰이나요?",
    a: [
      "적은 제목은 PDF와 엑셀의 맨 위에 들어갑니다. 파일 이름은 바뀌지 않습니다. 비워 두면 PDF에는 '급여 계산 결과'라고 나오고 엑셀에는 제목 줄이 없습니다.",
      "아직 내보낸 적이 없는 근무표는 지난달 이름으로 '11월 급여'처럼 미리 채워져 있습니다. 칸 오른쪽 끝의 × 를 누르면 한 번에 지워집니다.",
      "제목은 내보낼 때 저장됩니다. 그 뒤로는 내보내기를 열 때마다 그 제목이 나오고, 초기화하면 지난 근무표에서 그 근무표의 이름이 됩니다. 내보내지 않고 닫으면 고친 제목은 남지 않습니다.",
    ],
  },
  {
    q: "그만둔 사람은 어떻게 하나요?",
    a: [
      "근로자 정보에서 그 사람의 비활성화를 누르세요. 근무표와 급여 합계에서 빠지고 보관함으로 옮겨집니다. 이름, 시급, 기록은 그대로 남습니다.",
      "다시 일하게 되면 보관함에서 다시 활성화를 누르면 됩니다. 명단의 맨 아래로 돌아옵니다.",
      "이번 달에 입력한 시간이 있다면 비활성화하기 전에 내보내기로 받아 두세요. 비활성화한 사람은 내보낸 파일과 지난 근무표에 나오지 않습니다.",
      "더 보관할 이유가 없는 사람의 정보는 보관함의 완전히 삭제로 지울 수 있습니다. 이것은 되돌릴 수 없습니다.",
    ],
  },
  {
    q: "명단의 순서를 바꾸고 싶습니다.",
    a: [
      "근로자 정보에서 정렬이 기본 순서일 때, 줄 왼쪽의 손잡이를 끌어 옮기세요. 손잡이에 커서를 두고 ↑ ↓ 키를 눌러도 됩니다.",
      "옮기고 나면 순서 저장 버튼이 나타납니다. 저장해야 근무표의 순서도 바뀝니다. 되돌리기를 누르면 원래대로 돌아갑니다.",
      "이름순과 시급순은 근로자 정보에서 보는 순서만 바꿉니다. 저장해 둔 기본 순서는 그대로입니다.",
    ],
  },
  {
    q: "이름과 시급 말고 다른 것도 적어 둘 수 있나요?",
    a: [
      "근로자 정보의 정보 설정에서 항목을 만들 수 있습니다. 한 줄로 적는 글자 항목과, 예/아니오로 표시하는 체크 항목이 있습니다. 전화번호가 기본으로 들어 있습니다.",
      "글자 항목은 꼭 적기를 켜면 비워 둔 채로 저장할 수 없습니다. 켜지 않으면 비워 두어도 됩니다.",
      "항목을 빼면 사람마다 적어 둔 그 내용도 함께 지워집니다. 이 항목들은 내보낸 파일과 지난 근무표에는 들어가지 않습니다.",
    ],
  },
  {
    q: "계좌번호나 주민등록번호를 적어 두어도 되나요?",
    a: [
      "적지 않는 것이 좋습니다. 계좌번호와 주민등록번호는 암호화해서 보관해야 하는 정보인데, 이 계산기는 적은 내용을 따로 암호화하지 않고 그대로 저장합니다.",
      "그런 정보는 따로 안전하게 보관하고, 여기에는 이름, 시급, 연락처처럼 급여 계산과 연락에 필요한 것만 적으세요.",
    ],
  },
  {
    q: "시급을 언제 얼마나 올렸는지 볼 수 있나요?",
    a: [
      "근로자 정보에서 그 사람의 기록을 누르세요. 시급을 고친 날짜와 금액이 차례로 나오고, 추가한 날, 비활성화한 날, 다시 활성화한 날도 함께 나옵니다.",
      "기록은 이 기능이 생긴 뒤에 고친 내용부터 남습니다. 그 전에 등록한 사람은 추가한 날이 비어 있을 수 있습니다.",
    ],
  },
  {
    q: "예전 화면으로 돌아갈 수 있나요?",
    a: [
      "왼쪽 메뉴 아래의 기존 화면을 누르면 됩니다. 두 화면은 같은 자료를 쓰고 계산 결과도 같습니다.",
      "다만 직접 만든 추가 수당 종류의 시간은 새 화면에서만 입력할 수 있습니다. 또 기존 화면에서 사람을 삭제하면 보관함으로 가지 않고 바로 지워지며, 고친 내용도 기록에 남지 않습니다.",
    ],
  },
  {
    q: "최저 시급이 바뀌면 어떻게 하나요?",
    a: ["기본 설정에서 최저 시급을 고치면 됩니다. 고치는 즉시 모든 사람의 급여가 새 금액으로 다시 계산됩니다."],
  },
];

/** Two bars of the same length: the month added by week, and added by day and night. */
const TotalsPicture: React.FC = () => {
  const weeks = EXAMPLE_WEEKS.map((time, i) => ({ label: `${i + 1}주`, hours: timeToHours(time) })).filter((w) => w.hours > 0);
  const total = weeks.reduce((sum, w) => sum + w.hours, 0);
  const bar = "flex h-12 w-full overflow-hidden rounded-md border border-[#1C2321]";
  const segment = "flex min-w-0 flex-col items-center justify-center border-r border-[#1C2321] px-1 text-xs leading-4 last:border-r-0";
  return (
    <figure className="mt-4">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-bold text-[#0B5A20]">주별 합계</span>
        <div className={bar}>
          {weeks.map((w) => (
            <div key={w.label} style={{ flexGrow: w.hours, flexBasis: 0 }} className={`${segment} bg-[#E3F0E5]`}>
              <span className="font-semibold">{w.label}</span>
              <span className="hidden sm:inline">{formatHours(w.hours)}</span>
            </div>
          ))}
        </div>
        <span className="text-right font-bold">{formatHours(total)}</span>

        <span />
        <span aria-hidden="true" className="text-center text-2xl font-bold leading-6 text-[#0B5A20]">
          =
        </span>
        <span />

        <span className="font-bold text-[#2C2A86]">낮 + 야간</span>
        <div className={bar}>
          <div style={{ flexGrow: timeToHours(EXAMPLE_DAY), flexBasis: 0 }} className={`${segment} bg-[#FFF8E6]`}>
            <span className="font-semibold">낮</span>
            <span>{formatHours(timeToHours(EXAMPLE_DAY))}</span>
          </div>
          <div style={{ flexGrow: timeToHours(EXAMPLE_NIGHT), flexBasis: 0 }} className={`${segment} bg-[#E9EBFA]`}>
            <span className="font-semibold">야간</span>
            <span>{formatHours(timeToHours(EXAMPLE_NIGHT))}</span>
          </div>
        </div>
        <span className="text-right font-bold">{formatHours(timeToHours(EXAMPLE_DAY) + timeToHours(EXAMPLE_NIGHT))}</span>
      </div>
      <figcaption className="mt-2 text-sm text-[#3D4943]">
        같은 한 달을 위에서는 주마다, 아래에서는 낮과 야간으로 나눠 더했습니다. 길이가 같아야 맞게 더한 것입니다.
      </figcaption>
    </figure>
  );
};

/** Where to find answers about the calculator: what it does, how to use it and how every amount comes about. */
export const HelpView: React.FC<HelpViewProps> = ({ basicInfo, onStartTour, onOpenSettings, onOpenWorkers }) => {
  const [query, setQuery] = React.useState("");
  const items = extraPayItems(basicInfo);
  const settingsReady = basicInfo.minimumWage > 0;

  // The worked example follows the user's own settings, so it always matches what the timesheet shows.
  const example: WorkerInfo = {
    name: "예시",
    wage: basicInfo.minimumWage + 1000,
    weeklyHours: EXAMPLE_WEEKS,
    dayNightHours: [EXAMPLE_DAY, EXAMPLE_NIGHT],
    holidayHour: [EXAMPLE_HOLIDAY],
  };

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const allFaqs = faqs(basicInfo);
  const shownFaqs = words.length
    ? allFaqs.filter((faq) => words.every((word) => `${faq.q} ${faq.a.join(" ")}`.toLowerCase().includes(word)))
    : allFaqs;

  const jump = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  };

  const linkButton =
    "inline-flex h-11 items-center gap-1.5 rounded-md border border-[#0B6B25] bg-white px-3 text-sm font-bold text-[#0B6B25] transition-colors hover:bg-[#F1F8F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 pb-10 pt-5 duration-200 animate-in fade-in lg:px-8 lg:pt-8">
      {/* Only the list of sections stays in view while reading; the heading scrolls away. */}
      <div className="-mb-5 flex flex-col">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">도움말</h1>
            <p className="mt-1 text-sm text-[#3D4943]">이 계산기가 하는 일, 쓰는 방법, 금액이 나오는 과정을 모았습니다.</p>
          </div>
          <button
            type="button"
            data-tour="help-tour"
            onClick={onStartTour}
            className="flex h-12 items-center justify-center gap-2 rounded-lg bg-[#0B6B25] px-4 font-bold text-white transition-all duration-150 hover:bg-[#095A1F] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
          >
            <PlayCircle aria-hidden="true" className="h-5 w-5" />
            화면 안내 다시 보기
          </button>
        </div>
      </div>
      <nav
        aria-label="도움말 목차"
        className="sticky top-14 z-10 -mx-5 flex gap-1.5 overflow-x-auto bg-[#EEF1EE] px-5 py-2.5 lg:top-0 lg:-mx-8 lg:px-8"
      >
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => jump(section.id)}
            className="h-10 shrink-0 rounded-full border border-[#8A968E] bg-white px-3.5 text-sm font-semibold transition-colors hover:bg-[#F1F8F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1C2321]"
          >
            {section.label}
          </button>
        ))}
      </nav>

      {/* 1 */}
      <section aria-labelledby="help-overview">
        <h2 id="help-overview" tabIndex={-1} className={h2}>
          한눈에 보기
        </h2>
        <p className={lead}>
          손으로 적은 한 달 근무 기록지를 사람마다의 급여로 바꿔 주는 계산기입니다. 근무 일정을 짜는 도구가 아니라, 이미 일한 시간을
          옮겨 적고 맞는지 확인하는 도구입니다.
        </p>
        <ol className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] sm:items-stretch">
          {[
            ["기록지", "날마다 적어 둔 출근과 퇴근 시간"],
            ["두 번 더하기", "주별로 한 번, 낮과 야간으로 한 번"],
            ["근무표에 입력", "두 합계가 같은지 계산기가 확인"],
            ["급여 확인", "명세를 보고 엑셀, PDF, 인쇄로 내보내기"],
          ].map(([title, text], i, all) => (
            <React.Fragment key={title}>
              <li className="flex gap-3 rounded-xl border border-[#C9D1CB] bg-white p-3 sm:flex-col sm:gap-1.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#14301C] text-sm font-bold text-white">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{title}</span>
                  <span className="block text-sm leading-snug text-[#3D4943]">{text}</span>
                </span>
              </li>
              {i < all.length - 1 && (
                <li aria-hidden="true" className="flex items-center justify-center text-[#4A5650]">
                  <ArrowRight className="hidden h-5 w-5 sm:block" />
                  <ArrowDown className="h-5 w-5 sm:hidden" />
                </li>
              )}
            </React.Fragment>
          ))}
        </ol>
        <div className={`${card} mt-4`}>
          <h3 className="font-bold">왜 두 번 더하나요?</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
            주별 합계는 주휴 수당을 정하는 데, 낮과 야간 합계는 시급을 다르게 곱하는 데 씁니다. 둘 다 같은 근무 시간이라 합계가
            같아야 하고, 계산기는 이것으로 덧셈 실수를 잡아냅니다.
          </p>
          <TotalsPicture />
        </div>
      </section>

      {/* 2 */}
      <section aria-labelledby="help-setup">
        <h2 id="help-setup" tabIndex={-1} className={h2}>
          처음 설정
        </h2>
        <p className={lead}>처음 한 번, 그리고 최저 시급이나 사람이 바뀔 때만 손보면 됩니다.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className={`${card} flex flex-col gap-3`}>
            <h3 className="font-bold">기본 설정</h3>
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-[#3D4943]">최저 시급</dt>
              <dd className="text-right font-semibold">{won(basicInfo.minimumWage)}</dd>
              <dt className="text-[#3D4943]">야간 수당 비율</dt>
              <dd className="text-right font-semibold">{basicInfo.lateNightWorkMultiplier}배</dd>
              <dt className="text-[#3D4943]">주휴 수당 최소 근무 시간</dt>
              <dd className="text-right font-semibold">주 {basicInfo.holidayAllowanceMinimumWorkTime}시간</dd>
              <dt className="text-[#3D4943]">주 근무 일수</dt>
              <dd className="text-right font-semibold">{basicInfo.weeklyWorkingDays}일</dd>
              <dt className="text-[#3D4943]">추가 수당 종류</dt>
              <dd className="text-right font-semibold">{items.map((item) => `${item.name} ${item.rate}배`).join(", ")}</dd>
            </dl>
            {!settingsReady && (
              <p className="rounded-md border-2 border-[#9A3412] bg-[#FFEDD5] px-3 py-2 text-sm font-semibold text-[#7C2D12]">
                최저 시급이 아직 0원입니다. 기본 설정을 먼저 입력해야 급여가 계산됩니다.
              </p>
            )}
            <p className="text-sm leading-relaxed text-[#3D4943]">지금 저장된 값입니다. 숫자는 고치는 즉시 저장되고 모든 급여가 다시 계산됩니다.</p>
            <button type="button" onClick={onOpenSettings} className={`${linkButton} mt-auto self-start`}>
              기본 설정 열기
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className={`${card} flex flex-col gap-3`}>
            <h3 className="font-bold">근로자 정보</h3>
            <p className="text-sm leading-relaxed text-[#3D4943]">
              일하는 사람의 이름과 시급을 등록합니다. 시급은 낮 근무 시간에 곱해지고, 추가 수당의 기준을 본인 시급으로 골랐을 때도
              쓰입니다. 정보 설정에서 전화번호 같은 항목을 더 만들 수 있습니다.
            </p>
            <p className="text-sm leading-relaxed text-[#3D4943]">
              이름이나 시급을 고쳐도 입력해 둔 시간은 그대로 남고, 고친 내용은 그 사람의 기록에 날짜와 함께 쌓입니다. 그만둔 사람은
              비활성화하면 보관함으로 옮겨져 언제든 다시 활성화할 수 있습니다.
            </p>
            <button type="button" onClick={onOpenWorkers} className={`${linkButton} mt-auto self-start`}>
              근로자 정보 열기
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 3 */}
      <section aria-labelledby="help-entry">
        <h2 id="help-entry" tabIndex={-1} className={h2}>
          매달 입력
        </h2>
        <p className={lead}>근무표에서 사람을 한 명씩 고르고, 기록지에서 더해 둔 숫자를 옮겨 적습니다.</p>
        <div className={`${card} mt-4`}>
          <ol className="flex flex-col gap-3 text-[15px] leading-relaxed">
            {[
              ["명단에서 사람을 고릅니다.", "오른쪽에 그 사람의 입력 칸과 급여 명세가 열립니다."],
              ["주별 합계 여섯 칸을 채웁니다.", "그 달에 없는 주는 Tab으로 건너뜁니다. 주휴 수당이 붙는 주에는 칸 아래에 '주휴'가 표시됩니다."],
              ["낮과 야간 합계를 채웁니다.", "같은 시간을 낮과 야간으로 나눠 더한 값입니다."],
              ["두 합계가 같은지 봅니다.", "초록색이면 맞게 더한 것이고, 주황색이면 차이만큼 다시 더해 봐야 합니다."],
              ["추가 수당이 있으면 종류별 한 달 합계를 넣습니다.", "대부분의 사람은 비워 둡니다. 칸 아래 스위치로 이 사람의 기준 시급을 고를 수 있습니다."],
              ["Space로 다음 사람으로 넘어갑니다.", "모두 끝나면 근무표 아래의 내보내기로 엑셀이나 PDF를 받거나 인쇄합니다."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#14301C] text-sm font-bold">
                  {i + 1}
                </span>
                <span>
                  <span className="font-bold">{title}</span> <span className="text-[#3D4943]">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className={`${card} mt-3`}>
          <h3 className="font-bold">숫자만으로 빠르게 입력하기</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
            명단에서 첫 사람을 누른 다음에는 숫자와 Space만으로 스무 명이 넘는 근무표도 끝낼 수 있습니다. 한 사람은 여섯 주,
            낮, 야간, Space 순서입니다. 칸이 차면 커서가 저절로 다음 칸으로 넘어갑니다.
          </p>
          <div className="mt-3 grid gap-x-6 gap-y-4 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-bold">시간 치기와 다음 사람</h4>
              <KeyTipList tips={NUMPAD_TIPS} />
            </div>
            <div>
              <h4 className="mb-2 text-sm font-bold">건너뛰기와 돌아가기</h4>
              <KeyTipList tips={FLOW_TIPS} />
            </div>
          </div>
          <p className="mt-3 rounded-md bg-[#F4F6F4] px-3 py-2 text-sm leading-relaxed text-[#26332B]">
            칸은 자릿수를 다 채워야 넘어갑니다. 8시간은 08, 5분은 05처럼 앞에 0을 붙이세요. 빈 칸의 흐린 0이 쳐야 할
            자릿수입니다. 분이 60을 넘으면 칸이 빨갛게 흔들리고 넘어가지 않습니다.
          </p>
        </div>

        <div className={`${card} mt-3`}>
          <h3 className="font-bold">쓸 수 있는 키 모두 보기</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
            숫자, Tab, Space 세 가지가 기본입니다. Enter는 여느 화면처럼 쓸 수 있습니다.
          </p>
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">근무표에서 쓰는 키</caption>
            <thead>
              <tr className="border-b border-[#1C2321] text-left">
                <th scope="col" className="w-2/5 py-2 pr-3 font-semibold">
                  누르는 키
                </th>
                <th scope="col" className="py-2 font-semibold">
                  하는 일
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6E2]">
              {(
                [
                  [<>숫자 이어 치기 (예: 0830)</>, "주별 칸에 8:30이 입력되고 다음 칸으로 넘어갑니다. 낮과 야간 칸은 06830."],
                  [<><Key>Tab</Key></>, "칸 하나를 건너뜁니다."],
                  [<><Key>Shift</Key> + <Key>Tab</Key></>, "앞 칸으로 돌아갑니다."],
                  [<><Key>Space</Key></>, "다음 사람의 첫 칸으로 갑니다. 치던 칸의 내용은 저장됩니다. 마지막 사람에서는 급여 결과 버튼으로 갑니다."],
                  [<><Key>Shift</Key> + <Key>Space</Key></>, "이전 사람으로 돌아갑니다."],
                  [<><Key>Enter</Key></>, "칸에서는 칸을 끝내고 다음 칸으로 갑니다. 버튼에서는 그 버튼을 누릅니다."],
                  [<>분 칸이 비었을 때 <Key>Backspace</Key></>, "시간으로 돌아갑니다."],
                  [<>야간 칸에서 <Key>Tab</Key></>, "추가 수당 칸으로 갑니다. 숫자를 다 채워 넘어가면 추가 수당 칸은 건너뜁니다."],
                ] as [React.ReactNode, string][]
              ).map(([keys, text], i) => (
                <tr key={i}>
                  <td className="py-2 pr-3 align-top leading-7">{keys}</td>
                  <td className="py-2 align-top leading-7 text-[#3D4943]">{text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className={card}>
            <h3 className="font-bold">명단에 보일 것 바꾸기</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
              근무표 위의 스위치에서 합계를 고르면 두 합계만, 입력한 시간을 고르면 주별 여섯 칸과 낮, 야간 값이 사람마다 모두
              보입니다. 기록지와 한 줄씩 대조할 때 편합니다.
            </p>
          </div>
          <div className={card}>
            <h3 className="font-bold">오른쪽 칸 넓이 바꾸기</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
              명단과 입력 칸 사이의 세로 손잡이를 끌면 넓이가 바뀝니다. 손잡이를 두 번 누르면 처음 넓이로 돌아갑니다. 키보드로는
              손잡이에서 <Key>←</Key> <Key>→</Key>를 씁니다.
            </p>
          </div>
        </div>
      </section>

      {/* 4 */}
      <section aria-labelledby="help-formula">
        <h2 id="help-formula" tabIndex={-1} className={h2}>
          계산 방법
        </h2>
        <p className={lead}>
          한 사람이 받는 금액은 월급, 주휴 수당, 추가 수당 세 가지를 더한 값입니다. 아래 숫자는 지금 기본 설정에 저장된 값입니다.
        </p>

        <div className="mt-4 flex flex-col gap-3">
          <Formula
            name="월급"
            note={
              <>
                낮에 일한 시간에는 그 사람의 시급을, 야간에 일한 시간에는 최저 시급에 야간 수당 비율을 곱합니다.
              </>
            }
          >
            <Token tone="day">낮 시간</Token>
            <Op>×</Op>
            <Token tone="worker">본인 시급</Token>
            <Op>+</Op>
            <Token tone="night">야간 시간</Token>
            <Op>×</Op>
            <Token tone="minimum">최저 시급 {won(basicInfo.minimumWage)}</Token>
            <Op>×</Op>
            <Token tone="rate">{basicInfo.lateNightWorkMultiplier}배</Token>
          </Formula>

          <Formula
            name="주휴 수당"
            note={
              <>
                주 {basicInfo.holidayAllowanceMinimumWorkTime}시간 이상 일한 주만 셉니다. 그 주에 일한 시간을 주 근무 일수{" "}
                {basicInfo.weeklyWorkingDays}일로 나눈 것이 그 주의 주휴 시간이고, 주휴 시간을 모두 더해 최저 시급을 곱합니다.
              </>
            }
          >
            <Token tone="week">{basicInfo.holidayAllowanceMinimumWorkTime}시간 이상인 주의 시간</Token>
            <Op>÷</Op>
            <Token>{basicInfo.weeklyWorkingDays}일</Token>
            <Op>→</Op>
            <span className="sr-only">을 주마다 구해 더한 값이</span>
            <Token tone="week">주휴 시간</Token>
            <Op>×</Op>
            <Token tone="minimum">최저 시급 {won(basicInfo.minimumWage)}</Token>
          </Formula>

          <Formula
            name="추가 수당"
            note={
              <>
                공휴일 근무처럼 시급의 몇 배를 주는 시간입니다. 그 시간은 낮과 야간 합계에 이미 한 번(1배) 들어 있으므로, 배율에서 1을
                뺀 만큼만 더합니다. 기준 시급은 종류마다 정하고, 사람마다 바꿀 수 있습니다.
              </>
            }
          >
            <Token>종류별 시간</Token>
            <Op>×</Op>
            <Token tone="minimum">최저 시급</Token>
            <span className="text-sm text-[#3D4943]">또는</span>
            <Token tone="worker">본인 시급</Token>
            <Op>×</Op>
            <Token tone="rate">배율 − 1</Token>
          </Formula>

          <div className={card}>
            <h3 className="font-bold">지금 쓰는 추가 수당 종류</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
              막대 전체가 그 시간에 주는 배율입니다. 회색 부분은 월급에 이미 들어 있고, 색이 있는 부분만 추가 수당으로 더해집니다.
            </p>
            <ul className="mt-3 flex flex-col gap-3">
              {items.map((item) => {
                const extra = +extraMultiplier(item).toFixed(2);
                return (
                  <li key={item.id}>
                    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-bold">{item.name}</span>
                      <span className="rounded bg-[#14301C] px-1.5 font-semibold leading-6 text-white">×{item.rate}</span>
                      <span className={`rounded border px-1.5 font-semibold leading-[22px] ${BASE_WAGE_TONE[item.base].chip}`}>
                        {BASE_WAGE_LABEL[item.base]} 기준
                      </span>
                    </div>
                    <div className="flex h-10 overflow-hidden rounded-md border border-[#1C2321] text-xs font-semibold leading-4 sm:text-sm">
                      <div style={{ flexGrow: 1, flexBasis: 0 }} className="flex min-w-[7.5rem] items-center justify-center bg-[#E1E6E2] px-2 text-center">
                        1배: 월급에 이미 포함
                      </div>
                      <div
                        style={{ flexGrow: extra, flexBasis: 0 }}
                        className={`flex min-w-[5.5rem] items-center justify-center border-l border-[#1C2321] px-2 text-center ${BASE_WAGE_TONE[item.base].on}`}
                      >
                        +{extra}배: 추가
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`${slipBox} flex flex-wrap items-center gap-x-1.5 gap-y-2`}>
            <h3 className="mr-2 text-base font-bold">받는 금액</h3>
            <Token>월급</Token>
            <Op>+</Op>
            <Token>주휴 수당</Token>
            <Op>+</Op>
            <Token>추가 수당</Token>
            <span className="basis-full text-sm text-[#3D4943]">세금과 보험료를 빼기 전 금액입니다.</span>
          </div>
        </div>

        <h3 className="mt-6 text-lg font-bold">예시로 따라가 보기</h3>
        <p className="mt-1 text-sm leading-relaxed text-[#3D4943]">
          시급이 {won(example.wage)}인 사람이 한 달에 {formatHours(timeToHours(EXAMPLE_DAY) + timeToHours(EXAMPLE_NIGHT))} 일했고, 그중{" "}
          {formatHours(timeToHours(EXAMPLE_HOLIDAY))}이 공휴일이었다고 해 봅니다. 근무표에 아래 값을 입력하면 이런 명세가 나옵니다.
        </p>
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className={card}>
            <h4 className="text-sm font-bold">입력한 값</h4>
            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
              <dt className="font-semibold text-[#0B5A20]">주별 합계</dt>
              <dd className="flex flex-wrap gap-1">
                {EXAMPLE_WEEKS.map((time, i) => (
                  <Token key={i} tone="week">
                    {i + 1}주 {formatHours(timeToHours(time))}
                  </Token>
                ))}
              </dd>
              <dt className="font-semibold text-[#2C2A86]">낮과 야간</dt>
              <dd className="flex flex-wrap gap-1">
                <Token tone="day">낮 {formatHours(timeToHours(EXAMPLE_DAY))}</Token>
                <Token tone="night">야간 {formatHours(timeToHours(EXAMPLE_NIGHT))}</Token>
              </dd>
              <dt className="font-semibold text-[#7A4A00]">추가 수당</dt>
              <dd className="flex flex-wrap gap-1">
                <Token>
                  {items[0].name} {formatHours(timeToHours(EXAMPLE_HOLIDAY))}
                </Token>
              </dd>
            </dl>
            {!settingsReady && (
              <p className="mt-3 text-sm font-semibold text-[#7C2D12]">기본 설정이 비어 있어 금액이 0원으로 나옵니다.</p>
            )}
          </div>
          {/* ws-panel: the slip lays itself out by the width of the box it is in. */}
          <div className="ws-panel min-w-0">
            <PaySlip worker={example} basicInfo={basicInfo} />
          </div>
        </div>
      </section>

      {/* 5 */}
      <section aria-labelledby="help-signs">
        <h2 id="help-signs" tabIndex={-1} className={h2}>
          표시 읽는 법
        </h2>
        <p className={lead}>근무표의 명단과 입력 칸에 나오는 표시입니다. 색과 함께 항상 글자로도 알려 줍니다.</p>
        <dl className={`${card} mt-4 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-center`}>
          <dt>
            <span className={`${badgeBase} border-[#4A5650] bg-[#F1F2F1] text-[#4A5650]`}>입력 전</span>
          </dt>
          <dd className="text-sm leading-relaxed">아직 시간을 하나도 넣지 않은 사람입니다.</dd>
          <dt>
            <span className={`${badgeBase} border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]`}>일치</span>
          </dt>
          <dd className="text-sm leading-relaxed">주별 합계와 낮+야간 합계가 같습니다. 맞게 더한 것입니다.</dd>
          <dt>
            <span className={`${badgeBase} border-[#9A3412] bg-[#FFEDD5] text-[#9A3412]`}>0:30 차이</span>
          </dt>
          <dd className="text-sm leading-relaxed">두 합계가 그만큼 다릅니다. 기록지를 다시 더해 보세요.</dd>
          <dt>
            <span className={`${badgeBase} border-[#B42318] bg-[#FDECEA] text-[#8F1D14]`}>추가 수당 초과</span>
          </dt>
          <dd className="text-sm leading-relaxed">
            추가 수당 시간을 모두 더한 값이 주별 합계보다 많습니다. 일한 시간보다 많을 수는 없으니 고쳐야 합니다.
          </dd>
          <dt>
            <span className="text-xs font-semibold text-[#0B5A20]">주휴</span>
          </dt>
          <dd className="text-sm leading-relaxed">
            주별 칸 아래에 나옵니다. 그 주는 {basicInfo.holidayAllowanceMinimumWorkTime}시간 이상이라 주휴 수당이 붙습니다.
          </dd>
          <dt className="flex flex-wrap gap-1.5">
            <span className={`rounded border px-1.5 text-sm font-semibold leading-[22px] ${BASE_WAGE_TONE.minimum.chip}`}>최저 시급</span>
            <span className={`rounded border px-1.5 text-sm font-semibold leading-[22px] ${BASE_WAGE_TONE.worker.chip}`}>본인 시급</span>
          </dt>
          <dd className="text-sm leading-relaxed">추가 수당을 어느 시급으로 계산하는지 나타내는 색입니다. 스위치와 급여 명세에서 같은 색을 씁니다.</dd>
          <dt>
            <span className="whitespace-nowrap rounded-full border border-[#7A4A00] bg-[#FFF4DC] px-1.5 text-xs font-semibold leading-5 text-[#7A4A00]">
              이 사람만
            </span>
          </dt>
          <dd className="text-sm leading-relaxed">이 사람의 추가 수당 기준 시급이 기본 설정과 다릅니다. 입력 칸의 스위치에는 노란 테두리가 생깁니다.</dd>
        </dl>
      </section>

      {/* 6 */}
      <section aria-labelledby="help-faq">
        <h2 id="help-faq" tabIndex={-1} className={h2}>
          자주 묻는 질문
        </h2>
        <label className="relative mt-3 block">
          <span className="sr-only">질문에서 찾기</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4A5650]" />
          <input
            {...NO_AUTOFILL}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="궁금한 낱말로 찾기 (예: 초기화, PDF, 야간)"
            className="h-12 w-full rounded-md border border-[#8A968E] bg-white pl-10 pr-3 text-base transition-shadow placeholder:text-[#5A6660] focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]"
          />
        </label>
        <p aria-live="polite" className="mt-2 text-sm text-[#3D4943]">
          {words.length > 0 && `${shownFaqs.length}개를 찾았습니다.`}
          {words.length > 0 && shownFaqs.length === 0 && " 다른 낱말로 찾아보거나, 위의 계산 방법을 살펴보세요."}
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {shownFaqs.map((faq) => (
            <details key={faq.q} className="group rounded-xl border border-[#C9D1CB] bg-white open:border-[#0B6B25]">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1C2321] [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{faq.q}</span>
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="flex flex-col gap-2 px-4 pb-4 text-[15px] leading-relaxed text-[#26332B]">
                {faq.a.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <p className="rounded-xl border border-[#C9D1CB] bg-white p-4 text-sm leading-relaxed text-[#3D4943]">
        이 계산기는 기본 설정에 넣은 기준대로 계산하는 도구입니다. 그 기준이 법과 근로 계약에 맞는지는 직접 확인해 주세요.
      </p>
    </div>
  );
};
