import * as React from "react";
import { ArrowLeft, ChevronRight, FolderInput, Share, Trash2 } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { SheetRecord, SheetRecordRow } from "../../database/component/SheetRecord";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { buildRecordExportTable, exportBasisLines, ExportSource } from "../../lib/exportTable";
import { formatDay, loadSheetRecord, sheetHasHours, sheetRecordTitle } from "../../lib/sheetHistory";
import { formatHours, formatWon, sumHours, timeToHours } from "../../lib/wage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { ExportDialog } from "./ExportDialog";
import { SegmentedSwitch } from "./SegmentedSwitch";
import { useSheetHistoryData } from "./useWorkspaceData";

interface HistoryViewProps {
  /** the current roster and settings: what a past timesheet would be loaded onto */
  workers: WorkerInfo[];
  basicInfo: BasicInfo;
  /** 불러오기: the record, and the roster with its hours on it */
  onLoad(record: SheetRecord, loaded: WorkerInfo[]): void;
  onOpenSheet(): void;
}

type Shown = "results" | "hours";
const SHOWN: { value: Shown; label: string }[] = [
  { value: "results", label: "급여 결과" },
  { value: "hours", label: "입력한 시간" },
];

const savedWhen = (at: number): string =>
  `${formatDay(at)} ${new Date(at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}`;

/** A stored "HH:MM" as it is read on the timesheet; an empty slot stays empty. */
const hoursText = (time: string | undefined): string => (time ? formatHours(timeToHours(time)) : "");

const CHECK: Record<SheetRecordRow["check"], { text: string; className: string }> = {
  match: { text: "일치", className: "border-[#0B5A20] bg-[#E3F0E5] text-[#0B5A20]" },
  mismatch: { text: "불일치", className: "border-[#9A3412] bg-[#FFEDD5] text-[#9A3412]" },
  empty: { text: "입력 전", className: "border-[#8A968E] bg-[#F1F2F1] text-[#3D4943]" },
};

const th = "whitespace-nowrap border-b border-[#1C2321] px-3 py-2 text-[13px] font-semibold text-[#3D4943]";
const td = "whitespace-nowrap border-b border-[#E1E6E2] px-3 py-2";
const num = `${td} text-right tabular-nums`;

/** What each person was paid, as it was calculated on the day the timesheet was put away. */
const ResultsTable: React.FC<{ record: SheetRecord }> = ({ record }) => {
  const sum = (pick: (row: SheetRecordRow) => number) => record.rows.reduce((total, row) => total + pick(row), 0);
  return (
    <table className="w-full border-collapse text-[15px]">
      <thead>
        <tr className="border-t-2 border-[#1C2321]">
          <th scope="col" className={`${th} w-10 text-center`}>#</th>
          <th scope="col" className={`${th} text-left`}>이름</th>
          <th scope="col" className={`${th} text-right`}>시급</th>
          <th scope="col" className={`${th} text-right`}>주휴 시간</th>
          <th scope="col" className={`${th} text-right`}>월급</th>
          <th scope="col" className={`${th} text-right`}>주휴 수당</th>
          <th scope="col" className={`${th} text-right`}>추가 수당</th>
          <th scope="col" className={`${th} text-right`}>합계</th>
          <th scope="col" className={`${th} text-center`}>검산</th>
        </tr>
      </thead>
      <tbody>
        {record.rows.map((row, i) => (
          <tr key={i}>
            <td className={`${td} text-center text-[#3D4943]`}>{i + 1}</td>
            <th scope="row" className={`${td} text-left font-semibold`}>{row.name}</th>
            <td className={num}>{formatWon(row.wage)}</td>
            <td className={num}>{row.holidayHours.toFixed(2)}</td>
            <td className={num}>{formatWon(row.pay)}</td>
            <td className={num}>{formatWon(row.holidayPay)}</td>
            <td className={num}>{formatWon(row.extraPay)}</td>
            <td className={`${num} font-bold`}>{formatWon(row.total)}</td>
            <td className={`${td} text-center`}>
              <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${CHECK[row.check].className}`}>
                {CHECK[row.check].text}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-[#1C2321] bg-[#F1F5F2] font-bold">
          <td className="px-3 py-2.5" />
          <th scope="row" className="px-3 py-2.5 text-left">합계</th>
          <td />
          <td />
          <td className="px-3 py-2.5 text-right tabular-nums">{formatWon(sum((row) => row.pay))}</td>
          <td className="px-3 py-2.5 text-right tabular-nums">{formatWon(sum((row) => row.holidayPay))}</td>
          <td className="px-3 py-2.5 text-right tabular-nums">{formatWon(sum((row) => row.extraPay))}</td>
          <td className="px-3 py-2.5 text-right tabular-nums">{formatWon(record.total)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
};

/** The hours as they were typed: six weeks, day and night, and each kind of 추가 수당. */
const HoursTable: React.FC<{ record: SheetRecord }> = ({ record }) => {
  const kinds = record.extraKinds ?? [];
  const total = `${num} bg-[#F7F9F7] font-semibold`;
  return (
    <table className="w-full border-collapse text-[15px]">
      <thead>
        <tr className="border-t-2 border-[#1C2321]">
          <th scope="col" className={`${th} text-left`}>이름</th>
          {[1, 2, 3, 4, 5, 6].map((week) => (
            <th key={week} scope="col" className={`${th} text-right`}>{week}주</th>
          ))}
          <th scope="col" className={`${th} bg-[#F7F9F7] text-right text-[#0B5A20]`}>주별 합계</th>
          <th scope="col" className={`${th} text-right`}>낮</th>
          <th scope="col" className={`${th} text-right`}>야간</th>
          <th scope="col" className={`${th} bg-[#F7F9F7] text-right text-[#2C2A86]`}>낮 + 야간</th>
          {kinds.map((kind) => (
            <th key={kind.id} scope="col" className={`${th} text-right text-[#7A4A00]`}>
              {kind.name} ×{kind.rate}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {record.rows.map((row, i) => (
          <tr key={i}>
            <th scope="row" className={`${td} text-left font-semibold`}>{row.name}</th>
            {row.weeklyHours.map((time, week) => (
              <td key={week} className={num}>{hoursText(time)}</td>
            ))}
            <td className={total}>{formatHours(sumHours(row.weeklyHours))}</td>
            <td className={num}>{hoursText(row.dayNightHours[0])}</td>
            <td className={num}>{hoursText(row.dayNightHours[1])}</td>
            <td className={total}>{formatHours(sumHours(row.dayNightHours))}</td>
            {kinds.map((kind) => {
              const extra = (row.extras ?? []).find((item) => item.id === kind.id);
              return (
                <td
                  key={kind.id}
                  className={num}
                  title={extra ? `${extra.base === "worker" ? "본인 시급" : "최저 시급"} 기준, ${formatWon(extra.pay)}` : undefined}
                >
                  {hoursText(extra?.hours)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

interface RecordDetailProps extends HistoryViewProps {
  record: SheetRecord;
  onBack(): void;
  onRemove(): void;
}

const detailButton =
  "flex h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

/** One past timesheet: read it, export it, load it back, or delete it. It cannot be changed here. */
const RecordDetail: React.FC<RecordDetailProps> = ({ record, workers, basicInfo, onLoad, onOpenSheet, onBack, onRemove }) => {
  const [shown, setShown] = React.useState<Shown>("results");
  const [removeOpen, setRemoveOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  // 불러오기: refused while the current timesheet has hours on it, else asked once more.
  const [loadOpen, setLoadOpen] = React.useState<"blocked" | "confirm" | null>(null);
  const plan = React.useMemo(() => loadSheetRecord(record, workers, basicInfo), [record, workers, basicInfo]);
  const askLoad = () => setLoadOpen(sheetHasHours(workers, basicInfo) ? "blocked" : "confirm");
  const title = sheetRecordTitle(record);
  const basis = exportBasisLines(record.basis);
  // The same export as the current timesheet's, fed with the amounts stored in the record.
  const exportSource = React.useMemo<ExportSource>(
    () => ({
      // Always under the title it was put away with.
      table: (columns) => buildRecordExportTable(record, columns, record.title),
      basis: exportBasisLines(record.basis),
      dateLine: `${formatDay(record.savedAt)} 보관`,
    }),
    [record]
  );

  return (
    <div className="flex w-full flex-col gap-4 duration-200 animate-in fade-in slide-in-from-bottom-2">
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 flex h-11 items-center gap-1.5 self-start whitespace-nowrap rounded-md px-2 font-semibold text-[#0B6B25] hover:bg-[#E3F0E5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321]"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        지난 근무표 목록
      </button>

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold">{title}</h2>
          <p className="mt-1 text-sm text-[#3D4943]">{savedWhen(record.savedAt)}에 초기화하며 보관했습니다.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRemoveOpen(true)}
            className={`${detailButton} border border-[#B42318] bg-white text-[#B42318] hover:bg-[#FDECEA]`}
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            삭제
          </button>
          <button
            type="button"
            onClick={askLoad}
            className={`${detailButton} border border-[#1C2321] bg-white hover:bg-[#EEF1EE]`}
          >
            <FolderInput aria-hidden="true" className="h-4 w-4" />
            이번 달로 불러오기
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className={`${detailButton} bg-[#0B6B25] text-white hover:bg-[#095A1F]`}
          >
            <Share aria-hidden="true" className="h-4 w-4" />
            내보내기
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-10 gap-y-3 rounded-xl bg-[#E3F0E5] px-5 py-4">
        <div>
          <div className="text-sm text-[#3D4943]">총 급여</div>
          <div className="whitespace-nowrap text-[26px] font-bold leading-8 text-[#0B5A20]">{formatWon(record.total)}</div>
        </div>
        <div>
          <div className="text-sm text-[#3D4943]">인원</div>
          <div className="whitespace-nowrap text-[26px] font-bold leading-8">{record.rows.length}명</div>
        </div>
        <div className="min-w-0 text-sm leading-6 text-[#26332B]">
          <div className="font-semibold">그때의 계산 기준</div>
          <div className="flex flex-wrap gap-x-4">
            {basis.map((line) => (
              <span key={line} className="whitespace-nowrap">{line}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <SegmentedSwitch<Shown> label="볼 내용" options={SHOWN} value={shown} onChange={setShown} className="self-start" />
        <div className="overflow-x-auto rounded-xl border border-[#C9D1CB] bg-white p-3">
          {shown === "results" ? <ResultsTable record={record} /> : <HoursTable record={record} />}
        </div>
      </div>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} source={exportSource} title={record.title} />

      <AlertDialog open={loadOpen === "blocked"} onOpenChange={(open) => !open && setLoadOpen(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[#8F1D14]">지금은 불러올 수 없습니다</AlertDialogTitle>
            <AlertDialogDescription>
              이번 달 근무표에 입력한 시간이 있습니다. 이번 달 근무표를 먼저 초기화한 다음 다시 불러오세요. 지금 입력한 시간을
              지난 근무표에 보관할지는 초기화할 때 고를 수 있습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>닫기</AlertDialogCancel>
            <AlertDialogAction className="bg-[#0B6B25] hover:bg-[#095A1F]" onClick={onOpenSheet}>
              이번 달 근무표로 가기
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={loadOpen === "confirm"} onOpenChange={(open) => !open && setLoadOpen(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>이 근무표를 이번 달 근무표로 불러올까요?</AlertDialogTitle>
            <AlertDialogDescription>
              {plan.loaded > 0
                ? `"${title}"에 입력했던 ${plan.loaded}명의 근무 시간이 이번 달 근무표에 들어갑니다. 금액은 지금의 시급과 기본 설정으로 다시 계산되어, 보관된 금액과 다를 수 있습니다. 이 근무표는 지난 근무표에 그대로 남습니다.`
                : "지금 명단에 이 근무표의 사람이 한 명도 없어서 불러올 시간이 없습니다."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {plan.loaded > 0 && (plan.missing.length > 0 || plan.missingKinds.length > 0) && (
            <div data-load-skipped className="flex flex-col gap-1 rounded-lg bg-[#FFF4DC] px-3 py-2.5 text-sm leading-6 text-[#7A4A00]">
              {plan.missing.length > 0 && (
                <p>
                  <span className="font-semibold">지금 명단에 없어 빠지는 사람 {plan.missing.length}명:</span> {plan.missing.join(", ")}
                </p>
              )}
              {plan.missingKinds.length > 0 && (
                <p>
                  <span className="font-semibold">지금 설정에 없어 빠지는 추가 수당:</span> {plan.missingKinds.join(", ")}
                </p>
              )}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            {plan.loaded > 0 && (
              <AlertDialogAction className="bg-[#0B6B25] hover:bg-[#095A1F]" onClick={() => onLoad(record, plan.workers)}>
                불러오기
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>이 근무표를 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              "{title}"의 시간과 급여 결과가 완전히 지워집니다. 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#B42318] hover:bg-[#8F1D14]" onClick={onRemove}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

/**
 * 지난 근무표 (v1.6): every timesheet that was put away by 초기화, newest first.
 * The page title above it is the switch of the 근무표 tab, so this starts below the title.
 */
export const HistoryView: React.FC<HistoryViewProps> = (props) => {
  const { onOpenSheet } = props;
  const { records, loading, failed, remove } = useSheetHistoryData();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = records.find((record) => record.id === openId);

  if (open) {
    return (
      <RecordDetail
        {...props}
        key={open.id}
        record={open}
        onBack={() => setOpenId(null)}
        onRemove={() => {
          setOpenId(null);
          remove(open.id);
        }}
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 duration-200 animate-in fade-in slide-in-from-bottom-2">
      <p className="-mt-1 text-sm text-[#3D4943]">
        초기화할 때마다 그때의 근무표와 급여 결과가 여기에 남습니다. 열어서 보고, 내보내고, 비어 있는 이번 달 근무표로 다시 불러올
        수 있습니다.
      </p>

      {loading ? (
        <div className="flex max-w-3xl flex-col gap-3" aria-busy="true" aria-label="불러오는 중">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[72px] animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : failed ? (
        <p role="alert" className="rounded-xl border-2 border-[#B42318] bg-[#FDECEA] p-4 font-semibold text-[#8F1D14]">
          지난 근무표를 불러오지 못했습니다. 화면을 새로 고쳐 다시 시도해 주세요.
        </p>
      ) : records.length === 0 ? (
        <div className="max-w-3xl rounded-xl border border-dashed border-[#8A968E] bg-white p-8 text-center">
          <p className="font-semibold">아직 보관한 근무표가 없습니다.</p>
          <p className="mt-1 text-sm text-[#3D4943]">
            한 달을 마치고 이번 달 근무표 아래의 초기화를 누르면 여기에 첫 근무표가 생깁니다.
          </p>
          <button
            type="button"
            onClick={onOpenSheet}
            className="mt-4 h-12 rounded-lg bg-[#0B6B25] px-5 font-bold text-white transition-colors hover:bg-[#095A1F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
          >
            이번 달 근무표로 가기
          </button>
        </div>
      ) : (
        <ul data-tour="history-list" className="flex max-w-3xl flex-col gap-2.5">
          {records.map((record) => (
            <li key={record.id}>
              <button
                type="button"
                onClick={() => setOpenId(record.id)}
                className="group flex w-full items-center gap-4 rounded-xl border border-[#C9D1CB] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#0B6B25] hover:bg-[#F4F8F4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold">{sheetRecordTitle(record)}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-[#3D4943]">
                    <span>{savedWhen(record.savedAt)} 보관</span>
                    <span>{record.rows.length}명</span>
                  </span>
                </span>
                <span className="whitespace-nowrap text-lg font-bold tabular-nums">{formatWon(record.total)}</span>
                <ChevronRight
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 text-[#8A968E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B6B25]"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
