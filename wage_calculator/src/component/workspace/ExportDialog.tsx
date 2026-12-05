import * as React from "react";
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { exportWageExcel } from "../../lib/excel";
import { pageImageUrl, printPages, savePagesAsPdf } from "../../lib/exportOutput";
import { renderExportPages } from "../../lib/exportPage";
import {
  ALL_EXPORT_COLUMNS,
  DEFAULT_EXPORT_TITLE,
  EXPORT_COLUMN_LABELS,
  exportCellText,
  ExportColumns,
  ExportSource,
  ExportTable,
} from "../../lib/exportTable";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Hint } from "./Hint";
import { TitleField } from "./TitleField";

interface ExportDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  /** what is exported: the current timesheet or a past one. Keep it the same object between renders. */
  source: ExportSource;
  /** the title recorded for this timesheet; null while it was never exported */
  title: string | null;
  /** filled in while there is no recorded title */
  defaultTitle?: string;
  /**
   * Called with the title when an export is made, to record it. Without it the title is fixed:
   * a past timesheet always goes out under the title it was put away with.
   */
  onTitleChange?(title: string): void;
  /** who still needs a look, said under the heading */
  warning?: string;
}

type Format = "excel" | "pdf" | "print";

const FORMATS: { value: Format; label: string; use: string; action: string; icon: React.ReactNode }[] = [
  {
    value: "excel",
    label: "엑셀 파일",
    use: "숫자를 고치거나 더 계산할 때",
    action: "엑셀 내려받기",
    icon: <FileSpreadsheet aria-hidden="true" className="h-5 w-5" />,
  },
  {
    value: "pdf",
    label: "PDF 파일",
    use: "그대로 보관하거나 보낼 때",
    action: "PDF 내려받기",
    icon: <FileText aria-hidden="true" className="h-5 w-5" />,
  },
  {
    value: "print",
    label: "인쇄",
    use: "PDF와 같은 모양으로 바로 뽑을 때",
    action: "인쇄 창 열기",
    icon: <Printer aria-hidden="true" className="h-5 w-5" />,
  },
];

const buttonBase =
  "flex h-12 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] disabled:pointer-events-none disabled:opacity-50";

const columnLetter = (index: number) => String.fromCharCode(65 + index);

/** The sheet as Excel will show it: lettered columns, numbered rows, the same cells as the file. */
const SheetPreview: React.FC<{ table: ExportTable }> = ({ table }) => {
  const last = table.columns.length - 1;
  const faint = "h-7 border border-[#E1E6E2] px-2";
  const boxed = "h-7 border border-[#C0C0C0] px-2";
  const blank = () => table.columns.map((_, c) => <td key={c} className={faint} />);
  /** A row with something only under the last column, as the total is placed. */
  const underLast = (content: string, className: string) =>
    table.columns.map((_, c) => (
      <td key={c} className={c === last ? `${boxed} ${className}` : faint}>
        {c === last ? content : null}
      </td>
    ));

  // Each entry is the cells of one sheet row, top to bottom.
  const lines: React.ReactNode[] = [];
  if (table.title) {
    lines.push(
      <td colSpan={table.columns.length} className={`${faint} text-[15px] font-bold`}>
        {table.title}
      </td>,
      blank()
    );
  }
  lines.push(
    table.columns.map((column) => (
      <td key={column.key} className={`${boxed} text-center font-bold`}>
        {column.label}
      </td>
    )),
    ...table.rows.map((row) =>
      row.map((value, c) => {
        const kind = table.columns[c].kind;
        return (
          <td key={c} className={`${boxed} ${kind === "money" ? "text-right" : "text-center"}`}>
            {exportCellText(kind, value)}
          </td>
        );
      })
    ),
    blank()
  );
  if (table.grandTotal !== null) {
    lines.push(
      underLast("총 급여", "text-center font-bold"),
      underLast(exportCellText("money", table.grandTotal), "text-right")
    );
  }

  const edge = "border border-[#C9D1CB] bg-[#EEF1EE] text-xs font-normal text-[#3D4943]";
  return (
    <table className="w-full border-collapse whitespace-nowrap bg-white text-[13px] text-[#1C2321]">
      <thead>
        <tr>
          <th className={`${edge} w-8 min-w-[2rem]`} />
          {table.columns.map((column, c) => (
            <th
              key={column.key}
              className={`${edge} px-2 py-0.5`}
            >
              {columnLetter(c)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((cells, i) => (
          <tr key={i}>
            <td className={`${edge} px-1 text-center`}>{i + 1}</td>
            {cells}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/**
 * 내보내기: first what goes in (a title and the columns), then how it leaves
 * (Excel, PDF or the printer), with a preview of exactly what will come out.
 */
export const ExportDialog: React.FC<ExportDialogProps> = ({
  open,
  onOpenChange,
  source,
  title,
  defaultTitle = "",
  onTitleChange,
  warning,
}) => {
  const [step, setStep] = React.useState<"content" | "format">("content");
  const [columns, setColumns] = React.useState<ExportColumns>(ALL_EXPORT_COLUMNS);
  const [draft, setDraft] = React.useState("");
  const [format, setFormat] = React.useState<Format>("excel");
  const [pages, setPages] = React.useState<HTMLCanvasElement[]>([]);
  const [pageUrls, setPageUrls] = React.useState<string[]>([]);
  const [shownPage, setShownPage] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const nextButton = React.useRef<HTMLButtonElement>(null);
  const titleFixed = !onTitleChange;

  // Every opening starts at the first step, with the recorded title or, without one, the offered one.
  React.useEffect(() => {
    if (!open) return;
    setStep("content");
    setDraft(title ?? defaultTitle);
    setFailed(false);
    // The title is read once per opening; while the window is open the field leads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const table = React.useMemo(() => source.table(columns, draft), [source, columns, draft]);

  // Draw the pages when the second step opens: the preview, the PDF and the print all use them.
  React.useEffect(() => {
    if (!open || step !== "format") return;
    let stale = false;
    let urls: string[] = [];
    const drawn = renderExportPages(table, { dateLine: source.dateLine, basis: source.basis });
    setPages(drawn);
    setShownPage(0);
    Promise.all(drawn.map(pageImageUrl))
      .then((made) => {
        urls = made;
        if (stale) made.forEach((url) => URL.revokeObjectURL(url));
        else setPageUrls(made);
      })
      .catch(() => !stale && setFailed(true));
    return () => {
      stale = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
      setPageUrls([]);
    };
  }, [open, step, table, source]);

  const chosen = FORMATS.find((item) => item.value === format) ?? FORMATS[0];
  const heading = table.title || DEFAULT_EXPORT_TITLE;
  const page = Math.min(shownPage, Math.max(pageUrls.length - 1, 0));

  const run = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if (format === "excel") await exportWageExcel(table);
      else if (format === "pdf") await savePagesAsPdf(pages, heading);
      else await printPages(pageUrls, heading);
      // The title is recorded by exporting, not by typing: until then the offered one comes back.
      onTitleChange?.(draft);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // The cursor starts on the way forward, not on the first ⓘ (which would open its text).
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          nextButton.current?.focus();
        }}
        className={`ws-font max-h-[94vh] overflow-y-auto bg-white ${step === "format" ? "max-w-[min(72rem,calc(100vw-1.5rem))]" : "max-w-md"}`}
      >
        {step === "content" ? (
          <>
            <DialogHeader>
              <DialogTitle>내보내기</DialogTitle>
              <DialogDescription>
                넣을 내용을 고르세요. 형식은 다음에 고릅니다.
                {warning && <span className="mt-1 block font-semibold text-[#9A3412]">{warning}</span>}
              </DialogDescription>
            </DialogHeader>

            {titleFixed ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">제목</span>
                <p data-export-fixed-title className="break-words rounded-md bg-[#F1F5F2] px-3 py-2.5 font-semibold">
                  {draft || <span className="font-normal text-[#3D4943]">제목 없이 보관한 근무표</span>}
                </p>
                <p className="text-[13px] leading-5 text-[#3D4943]">보관할 때의 제목 그대로 나갑니다. 여기서는 바꿀 수 없습니다.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1">
                  <label htmlFor="export-title" className="text-sm font-semibold">
                    제목 <span className="font-normal text-[#3D4943]">(선택)</span>
                  </label>
                  <Hint label="제목 설명">
                    PDF와 엑셀의 맨 위에 들어갑니다. 파일 이름은 바뀌지 않습니다. 내보내면 이 제목이 저장되어, 초기화한 뒤에는 지난
                    근무표에서 이 근무표의 이름이 됩니다.
                  </Hint>
                </div>
                <TitleField id="export-title" value={draft} onChange={setDraft} placeholder="예: 11월 급여" />
              </div>
            )}

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-semibold">
                넣을 열 <span className="font-normal text-[#3D4943]">(이름은 항상 들어갑니다)</span>
              </legend>
              {(Object.keys(EXPORT_COLUMN_LABELS) as (keyof ExportColumns)[]).map((key) => (
                <label
                  key={key}
                  className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md border border-[#C9D1CB] px-3 transition-colors hover:bg-[#F4F6F4]"
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#0B6B25]"
                    checked={columns[key]}
                    onChange={(e) => setColumns({ ...columns, [key]: e.target.checked })}
                  />
                  {EXPORT_COLUMN_LABELS[key]}
                </label>
              ))}
            </fieldset>

            <DialogFooter className="gap-2 sm:space-x-0">
              <button type="button" onClick={() => onOpenChange(false)} className={`${buttonBase} border border-[#1C2321] bg-white`}>
                닫기
              </button>
              <button
                ref={nextButton}
                type="button"
                onClick={() => setStep("format")}
                className={`${buttonBase} bg-[#0B6B25] text-white hover:bg-[#095A1F]`}
              >
                다음: 형식 고르기
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>어떤 형식으로 내보낼까요?</DialogTitle>
              <DialogDescription>오른쪽은 지금 고른 형식으로 나올 모습입니다.</DialogDescription>
            </DialogHeader>

            <div className="grid min-w-0 gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
              <div role="radiogroup" aria-label="내보낼 형식" className="flex flex-col gap-2">
                {FORMATS.map((item) => {
                  const on = item.value === format;
                  return (
                    <label
                      key={item.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 px-3 py-2.5 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1C2321] ${
                        on ? "border-[#0B6B25] bg-[#E3F0E5]" : "border-[#C9D1CB] bg-white hover:bg-[#F4F6F4]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="export-format"
                        className="sr-only"
                        checked={on}
                        onChange={() => {
                          setFormat(item.value);
                          setFailed(false);
                        }}
                      />
                      <span className={on ? "text-[#0B5A20]" : "text-[#3D4943]"}>{item.icon}</span>
                      <span className="min-w-0">
                        <span className="block font-bold">{item.label}</span>
                        <span className="block text-[13px] leading-5 text-[#3D4943]">{item.use}</span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex min-h-[2rem] items-center gap-2 text-sm">
                  <span className="font-semibold">미리 보기</span>
                  {format !== "excel" && pageUrls.length > 1 && (
                    <span className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="앞 쪽"
                        disabled={page === 0}
                        onClick={() => setShownPage(page - 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#8A968E] bg-white disabled:opacity-40"
                      >
                        <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <span aria-live="polite" className="min-w-[3.5rem] text-center">
                        {page + 1} / {pageUrls.length}쪽
                      </span>
                      <button
                        type="button"
                        aria-label="다음 쪽"
                        disabled={page >= pageUrls.length - 1}
                        onClick={() => setShownPage(page + 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#8A968E] bg-white disabled:opacity-40"
                      >
                        <ChevronRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </span>
                  )}
                  {format !== "excel" && pageUrls.length === 1 && <span className="ml-auto text-[#3D4943]">A4 1쪽</span>}
                </div>
                <div
                  data-export-preview={format}
                  className="h-[52vh] min-h-[16rem] overflow-auto rounded-lg border border-[#C9D1CB] bg-[#E4E8E5] p-3"
                >
                  {format === "excel" ? (
                    <SheetPreview table={table} />
                  ) : pageUrls[page] ? (
                    <img
                      src={pageUrls[page]}
                      alt={`${heading} ${page + 1}쪽 미리 보기`}
                      className="mx-auto block w-full max-w-[600px] bg-white shadow-[0_2px_10px_rgba(28,35,33,0.18)]"
                    />
                  ) : (
                    <div className="mx-auto aspect-[794/1123] w-full max-w-[600px] animate-pulse bg-white" aria-label="그리는 중" />
                  )}
                </div>
              </div>
            </div>

            {failed && (
              <p role="alert" className="text-sm font-semibold text-[#B42318]">
                내보내지 못했습니다. 다시 눌러 보세요.
              </p>
            )}

            <DialogFooter className="gap-2 sm:space-x-0">
              <button type="button" onClick={() => setStep("content")} className={`${buttonBase} border border-[#1C2321] bg-white sm:mr-auto`}>
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                이전
              </button>
              <button type="button" onClick={() => onOpenChange(false)} className={`${buttonBase} border border-[#1C2321] bg-white`}>
                닫기
              </button>
              <button
                type="button"
                disabled={busy || (format !== "excel" && pageUrls.length === 0)}
                onClick={run}
                className={`${buttonBase} min-w-[10rem] bg-[#0B6B25] text-white hover:bg-[#095A1F]`}
              >
                {format === "print" ? (
                  <Printer aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Download aria-hidden="true" className="h-4 w-4" />
                )}
                {chosen.action}
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
