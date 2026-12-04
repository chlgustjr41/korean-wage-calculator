import * as React from "react";
import { WorkerEvent, WorkerInfo } from "../../database/component/WorkerInfo";
import { daysEmployed, wageTrend } from "../../lib/workers";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { dialogButton, formatDay, formatDays, formatMoment, won } from "./workerUi";

interface WorkerHistoryDialogProps {
  /** the worker whose record is shown; none closes the pop-up */
  worker: WorkerInfo | null;
  onClose(): void;
}

const quoted = (text: string | undefined) => (text ? `"${text}"` : "빈칸");

/** One log line as a sentence. */
const describe = (event: WorkerEvent): { text: string; tone: string } => {
  if (event.type === "added") return { text: "근로자로 추가했습니다.", tone: "bg-[#0B6B25]" };
  if (event.type === "deactivated") return { text: "비활성화해 보관함으로 옮겼습니다.", tone: "bg-[#9A3412]" };
  if (event.type === "reactivated") return { text: "다시 활성화했습니다.", tone: "bg-[#0B6B25]" };
  if (event.field === "wage") {
    const from = +(event.from ?? 0);
    const to = +(event.to ?? 0);
    const diff = to - from;
    return {
      text: `시급 ${won(from)} → ${won(to)} (${diff >= 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("ko-KR")}원)`,
      tone: "bg-[#7B2D8E]",
    };
  }
  return {
    text: `${event.label ?? "항목"}: ${quoted(event.from)} → ${quoted(event.to)}`,
    tone: "bg-[#4A5650]",
  };
};

/** What happened to one worker's record: dates, the wage over time, and every logged change. */
export const WorkerHistoryDialog: React.FC<WorkerHistoryDialogProps> = ({ worker, onClose }) => {
  // Keep showing the last worker while the pop-up fades out.
  const [shown, setShown] = React.useState<WorkerInfo | null>(worker);
  React.useEffect(() => {
    if (worker) setShown(worker);
  }, [worker]);

  const events = [...(shown?.history ?? [])].sort((a, b) => b.at - a.at);
  const trend = shown ? wageTrend(shown) : [];
  const top = Math.max(...trend.map((point) => point.wage), 1);
  const days = shown ? daysEmployed(shown) : null;
  const first = trend[0]?.wage ?? 0;
  const last = trend[trend.length - 1]?.wage ?? 0;

  return (
    <Dialog open={worker !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="ws-font max-h-[calc(100vh-2rem)] max-w-lg overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>{shown?.name} 님의 기록</DialogTitle>
          <DialogDescription>추가, 비활성화, 다시 활성화한 때와 이름, 시급, 그 밖의 항목을 고친 내용입니다.</DialogDescription>
        </DialogHeader>

        {shown && (
          <div className="flex flex-col gap-5">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-lg border border-[#C9D1CB] bg-[#FAFBFA] px-4 py-3 text-sm">
              <dt className="text-[#3D4943]">추가한 날</dt>
              <dd className="font-semibold">{shown.createdAt ? formatDay(shown.createdAt) : "기록을 시작하기 전"}</dd>
              {shown.deactivatedAt && (
                <>
                  <dt className="text-[#3D4943]">비활성화한 날</dt>
                  <dd className="font-semibold">{formatDay(shown.deactivatedAt)}</dd>
                </>
              )}
              {days !== null && (
                <>
                  <dt className="text-[#3D4943]">명단에 있던 기간</dt>
                  <dd className="font-semibold">{formatDays(days)}</dd>
                </>
              )}
              <dt className="text-[#3D4943]">지금 시급</dt>
              <dd className="font-semibold">{won(shown.wage)}</dd>
            </dl>

            <section aria-labelledby="history-wage">
              <h3 id="history-wage" className="font-bold">
                시급 변화
              </h3>
              {trend.length < 2 ? (
                <p className="mt-1 text-sm text-[#3D4943]">
                  아직 시급을 고친 기록이 없습니다. 시급을 바꾸면 여기에 날짜와 함께 쌓입니다.
                </p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-[#3D4943]">
                    {won(first)}에서 {won(last)}으로, 모두 {last - first >= 0 ? "+" : "−"}
                    {Math.abs(last - first).toLocaleString("ko-KR")}원
                    {first > 0 && ` (${(((last - first) / first) * 100).toFixed(1)}%)`} 바뀌었습니다.
                  </p>
                  <ol className="mt-2 flex flex-col gap-1.5">
                    {trend.map((point, i) => {
                      // A raise is a few percent, too little to see in bars drawn from zero, so each step also says its size.
                      const step = i > 0 ? point.wage - trend[i - 1].wage : 0;
                      return (
                        <li key={i} className="grid grid-cols-[7.5rem_minmax(0,1fr)_5.25rem_4.25rem] items-center gap-2 text-sm">
                          <span className="text-[#3D4943]">{point.at ? formatDay(point.at) : "처음"}</span>
                          <span className="h-4 overflow-hidden rounded bg-[#F3E6F7]">
                            <span className="block h-full rounded bg-[#7B2D8E]" style={{ width: `${(point.wage / top) * 100}%` }} />
                          </span>
                          <span className="text-right font-semibold">{won(point.wage)}</span>
                          <span className={`text-right text-[13px] font-semibold ${step < 0 ? "text-[#B42318]" : "text-[#0B5A20]"}`}>
                            {i === 0 ? "" : `${step >= 0 ? "+" : "−"}${Math.abs(step).toLocaleString("ko-KR")}`}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
            </section>

            <section aria-labelledby="history-all">
              <h3 id="history-all" className="font-bold">
                전체 기록
              </h3>
              {events.length === 0 ? (
                <p className="mt-1 text-sm text-[#3D4943]">
                  이 사람은 기록을 남기기 전에 추가되어 아직 기록이 없습니다. 지금부터 고치는 내용은 여기에 남습니다.
                </p>
              ) : (
                <ol className="mt-2 flex flex-col">
                  {events.map((event, i) => {
                    const { text, tone } = describe(event);
                    return (
                      <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
                        {i < events.length - 1 && (
                          <span aria-hidden="true" className="absolute bottom-0 left-[5px] top-3 w-px bg-[#C9D1CB]" />
                        )}
                        <span aria-hidden="true" className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${tone}`} />
                        <span className="min-w-0">
                          <span className="block break-words text-[15px] leading-snug">{text}</span>
                          <span className="block text-xs text-[#3D4943]">{formatMoment(event.at)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        )}

        <DialogFooter>
          <button type="button" onClick={onClose} className={`${dialogButton} border-[#1C2321] bg-white`}>
            닫기
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
