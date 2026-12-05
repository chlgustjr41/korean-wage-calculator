import * as React from "react";
import { signOut } from "firebase/auth";
import { CircleHelp, ClipboardList, History, LogOut, Settings, Users } from "lucide-react";
import { auth } from "../../database/authentication/firebaseAuthentifcation";
import { SheetRecord } from "../../database/component/SheetRecord";
import { WorkerField } from "../../database/component/WorkerField";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { makeSheetRecord, sheetHasHours } from "../../lib/sheetHistory";
import { extraPayItems } from "../../lib/wage";
import { withoutHours, withoutRemovedFields } from "../../lib/workers";
import { HelpView } from "./HelpView";
import { HistoryView } from "./HistoryView";
import { RosterList, RosterView } from "./RosterList";
import { SegmentedSwitch } from "./SegmentedSwitch";
import { SettingsView } from "./SettingsView";
import { SummaryBar } from "./SummaryBar";
import { markTourSeen, Tour, TOUR_STEPS, tourSeen, WorkspaceView } from "./Tour";
import { usePanelResize } from "./usePanelResize";
import { useWorkspaceData } from "./useWorkspaceData";
import { WorkerEntryPanel } from "./WorkerEntryPanel";
import { WorkersView } from "./WorkersView";

type View = WorkspaceView;

interface WorkspaceProps {
  /** back to the original screens */
  onSwitchToClassic(): void;
}

const NAV: { view: View; label: string; icon: React.ReactNode }[] = [
  { view: "sheet", label: "근무표", icon: <ClipboardList aria-hidden="true" className="h-5 w-5" /> },
  { view: "workers", label: "근로자 정보", icon: <Users aria-hidden="true" className="h-5 w-5" /> },
  { view: "settings", label: "기본 설정", icon: <Settings aria-hidden="true" className="h-5 w-5" /> },
  { view: "help", label: "도움말", icon: <CircleHelp aria-hidden="true" className="h-5 w-5" /> },
];

const isDesktop = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(min-width: 1024px)").matches;

const ROSTER_VIEW_KEY = "wageCalculator.rosterView";
const ROSTER_VIEWS: { value: RosterView; label: string }[] = [
  { value: "totals", label: "합계" },
  { value: "inputs", label: "입력한 시간" },
];
const savedRosterView = (): RosterView => {
  try {
    return window.localStorage.getItem(ROSTER_VIEW_KEY) === "inputs" ? "inputs" : "totals";
  } catch {
    return "totals";
  }
};

/** Inside the 근무표 tab: the timesheet being filled in, or the ones put away by 초기화. */
type SheetMode = "current" | "history";
const SHEET_MODES: { value: SheetMode; label: string }[] = [
  { value: "current", label: "이번 달 근무표" },
  { value: "history", label: "지난 근무표" },
];

const logout = () => signOut(auth).then(() => (window.location.href = "/"));

/**
 * The v1.1 screen: roster in the middle, the selected worker's entry and pay slip beside it.
 * Same data and formulas as the original screens, which stay available through the toggle.
 */
export const Workspace: React.FC<WorkspaceProps> = ({ onSwitchToClassic }) => {
  const {
    basicInfo,
    workers,
    archived,
    archiveReady,
    loading,
    saving,
    saveWorkers,
    saveRoster,
    saveBasicInfo,
    sheetTitle,
    saveSheetTitle,
    resetSheet,
  } = useWorkspaceData();
  const [view, setView] = React.useState<View>("sheet");
  const [selected, setSelected] = React.useState(0);
  const [entryOpen, setEntryOpen] = React.useState(false);
  const [sheetMode, setSheetMode] = React.useState<SheetMode>("current");
  const changeSheetMode = (next: SheetMode) => {
    setSheetMode(next);
    // On a phone the selected person's panel covers the page; it belongs to the current timesheet only.
    if (next === "history") setEntryOpen(false);
  };
  /** The menu: 근무표 always opens on the timesheet being filled in. */
  const openView = (next: View) => {
    setView(next);
    if (next === "sheet") setSheetMode("current");
  };
  // The page title is the switch: both names stay where they are, and the one in force is underlined.
  const titleSwitch = (
    <div data-tour="sheet-mode" className="shrink-0">
      <h1 className="sr-only">{SHEET_MODES.find((mode) => mode.value === sheetMode)?.label}</h1>
      <div role="group" aria-label="볼 근무표" className="-ml-1 flex h-11 items-stretch gap-3">
        {SHEET_MODES.map((mode) => {
          const on = mode.value === sheetMode;
          return (
            <button
              key={mode.value}
              type="button"
              aria-pressed={on}
              onClick={() => !on && changeSheetMode(mode.value)}
              className={`whitespace-nowrap rounded-t-md border-b-[3px] px-1 text-[22px] font-bold leading-none transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] sm:text-2xl sm:leading-none ${
                on
                  ? "border-[#0B6B25] text-[#1C2321]"
                  : "border-transparent text-[#5C6861] hover:border-[#AEB8B1] hover:text-[#1C2321]"
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
    </div>
  );
  const [focusToken, setFocusToken] = React.useState(0);
  const [rosterView, setRosterView] = React.useState<RosterView>(savedRosterView);
  const changeRosterView = (next: RosterView) => {
    setRosterView(next);
    try {
      window.localStorage.setItem(ROSTER_VIEW_KEY, next);
    } catch {
      // Private browsing: the choice lasts until the page closes.
    }
  };
  const resultButton = React.useRef<HTMLButtonElement>(null);
  const entryPanel = React.useRef<HTMLElement>(null);
  const { resizing, handleProps, panelStyle } = usePanelResize(entryPanel);

  const current = Math.min(selected, Math.max(0, workers.length - 1));
  const worker: WorkerInfo | undefined = workers[current];

  const selectWorker = (index: number, moveCursor: boolean) => {
    setSelected(index);
    setEntryOpen(true);
    if (moveCursor) setFocusToken((token) => token + 1);
  };

  const updateWorker = (next: WorkerInfo) => saveWorkers(workers.map((w, i) => (i === current ? next : w)));

  /** 초기화: every hour is cleared; with `keep` the timesheet is first put away in 지난 근무표 under `title`. */
  const resetSchedule = (title: string, keep: boolean) =>
    resetSheet({
      // Every 추가 수당 kind's hours go too; each person's base wage choice stays.
      workers: workers.map(withoutHours),
      // People in the archive start the new month empty as well, so nobody comes back with old hours.
      archived: archiveReady && archived.length > 0 ? archived.map(withoutHours) : undefined,
      // An empty timesheet leaves no record, and neither does one the user chose not to keep.
      record: keep && sheetHasHours(workers, basicInfo) ? makeSheetRecord(workers, basicInfo, title, Date.now()) : undefined,
    });

  /** 지난 근무표의 불러오기: the record's hours, already put on the roster, become the current timesheet. */
  const loadRecord = (record: SheetRecord, loaded: WorkerInfo[]) => {
    // Loading over typed hours would lose them: the timesheet has to be reset (and so put away) first.
    if (sheetHasHours(workers, basicInfo)) return;
    saveWorkers(loaded);
    // It was put away under this title, so the title is on record again.
    if (record.title) saveSheetTitle(record.title);
    setSelected(0);
    setSheetMode("current");
  };

  /** 정보 설정: the new template, and what was typed into removed fields leaves every record. */
  const saveWorkerFields = (fields: WorkerField[]) => {
    saveBasicInfo({ ...basicInfo, workerFields: fields, workerFieldsSet: true });
    const nextWorkers = workers.map((w) => withoutRemovedFields(w, fields));
    const nextArchived = archived.map((w) => withoutRemovedFields(w, fields));
    if (archiveReady && nextArchived.some((w, i) => w !== archived[i])) saveRoster(nextWorkers, nextArchived);
    else if (nextWorkers.some((w, i) => w !== workers[i])) saveWorkers(nextWorkers);
  };

  const finish = () => {
    setEntryOpen(false);
    // Wait for the roster to be visible again on small screens before moving the cursor.
    window.setTimeout(() => resultButton.current?.focus(), 50);
  };

  const settingsMissing = !loading && basicInfo.minimumWage === 0;
  const showHistory = sheetMode === "history";

  // The guided look around: null while it is closed, else the step it is on.
  const [tour, setTour] = React.useState<number | null>(null);
  const viewBeforeTour = React.useRef<View>("sheet");
  const modeBeforeTour = React.useRef<SheetMode>("current");
  const showTourStep = (index: number) => {
    const step = TOUR_STEPS[index];
    setView(step.view);
    setSheetMode(step.history ? "history" : "current");
    setEntryOpen(!!step.entry);
    setTour(index);
  };
  const startTour = () => {
    viewBeforeTour.current = view;
    modeBeforeTour.current = sheetMode;
    showTourStep(0);
  };
  const closeTour = () => {
    markTourSeen();
    setTour(null);
    setEntryOpen(false);
    setView(viewBeforeTour.current);
    setSheetMode(modeBeforeTour.current);
  };
  // First visit: start it once the saved data is on the screen, so it points at real things.
  const tourOffered = React.useRef(false);
  React.useEffect(() => {
    if (loading || tourOffered.current) return;
    tourOffered.current = true;
    if (!tourSeen()) showTourStep(0);
    // showTourStep only sets state; it need not restart this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const classicButton = (className: string) => (
    <button type="button" onClick={onSwitchToClassic} className={className}>
      <History aria-hidden="true" className="h-4 w-4" />
      기존 화면
    </button>
  );

  return (
    <div
      className={`ws-root flex min-h-screen flex-col bg-[#EEF1EE] text-[#1C2321] lg:flex-row ${
        resizing ? "cursor-col-resize select-none" : ""
      }`}
    >
      {/* Side menu on wide screens */}
      <nav
        aria-label="메뉴"
        data-tour="nav"
        className="sticky top-0 hidden h-screen w-[200px] shrink-0 flex-col gap-1 overflow-y-auto bg-[#14301C] px-3.5 py-5 text-white lg:flex"
      >
        <span className="px-2.5 pb-4 text-[19px] font-bold">급여 계산기</span>
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            aria-current={view === item.view ? "page" : undefined}
            onClick={() => openView(item.view)}
            className={`flex h-12 items-center gap-2.5 rounded-lg px-3 text-left transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
              view === item.view ? "bg-white font-bold text-[#14301C]" : "text-[#E3EDE5] hover:bg-[#1F4429]"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
        <div className="mt-4 border-t border-[#3F5A47] px-2.5 pt-3 text-[13px] leading-7 text-[#E3EDE5]">
          <div className="font-semibold text-white">현재 계산 기준</div>
          <div>최저 시급 {basicInfo.minimumWage.toLocaleString("ko-KR")}원</div>
          <div>야간 수당 {basicInfo.lateNightWorkMultiplier}배</div>
          <div>주휴 수당 주 {basicInfo.holidayAllowanceMinimumWorkTime}시간 이상</div>
          <div>주 근무 {basicInfo.weeklyWorkingDays}일</div>
          {extraPayItems(basicInfo).map((item) => (
            <div key={item.id} className="truncate" title={`${item.name} 추가 수당 ${item.rate}배`}>
              {item.name} 추가 수당 {item.rate}배
            </div>
          ))}
        </div>
        <span className="flex-1" />
        <span
          aria-live="polite"
          className={`px-2.5 text-xs text-[#E3EDE5] transition-opacity duration-300 ${saving ? "opacity-100" : "opacity-60"}`}
        >
          {saving ? "저장하는 중" : "변경 내용은 자동으로 저장됩니다"}
        </span>
        {classicButton(
          "flex h-11 items-center justify-center gap-2 rounded-md border border-[#7E9A86] text-sm transition-colors hover:bg-[#1F4429] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        )}
        <button
          type="button"
          onClick={logout}
          className="flex h-11 items-center justify-center gap-2 rounded-md border border-[#7E9A86] text-sm transition-colors hover:bg-[#1F4429] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          로그아웃
        </button>
      </nav>

      {/* Top bar on small screens */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 bg-[#14301C] px-4 text-white lg:hidden">
        <span className="mr-auto text-lg font-bold">급여 계산기</span>
        {classicButton(
          "flex h-10 items-center gap-1.5 rounded-md border border-[#7E9A86] px-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        )}
        <button
          type="button"
          onClick={logout}
          aria-label="로그아웃"
          className="flex h-10 w-10 items-center justify-center rounded-md border border-[#7E9A86] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
        </button>
      </header>

      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {loading ? (
          <div className="flex flex-col gap-3 p-6" aria-busy="true" aria-label="불러오는 중">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-white" />
            ))}
          </div>
        ) : view === "settings" ? (
          <SettingsView basicInfo={basicInfo} workers={workers} onChange={saveBasicInfo} onWorkersChange={saveWorkers} />
        ) : view === "workers" ? (
          <WorkersView
            workers={workers}
            archived={archived}
            archiveReady={archiveReady}
            basicInfo={basicInfo}
            onChange={saveWorkers}
            onRosterChange={saveRoster}
            onFieldsChange={saveWorkerFields}
          />
        ) : view === "help" ? (
          <HelpView
            basicInfo={basicInfo}
            onStartTour={startTour}
            onOpenSettings={() => setView("settings")}
            onOpenWorkers={() => setView("workers")}
          />
        ) : (
          <div className="flex min-w-0 flex-1 duration-200 animate-in fade-in">
            <main className="flex min-w-0 flex-1 flex-col">
              <div className="flex flex-1 flex-col gap-4 p-4 xl:p-6">
                {/* One row for both sides of the switch, so the title never moves. */}
                <div data-tour="roster-head" className="flex min-h-[2.75rem] flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  {titleSwitch}
                  {!showHistory && workers.length > 0 && (
                    <div className="flex items-center gap-2 text-sm text-[#3D4943]">
                      <span aria-hidden="true">명단에 보일 것</span>
                      <SegmentedSwitch<RosterView>
                        label="명단에 보일 것"
                        options={ROSTER_VIEWS}
                        value={rosterView}
                        onChange={changeRosterView}
                      />
                    </div>
                  )}
                </div>

                {showHistory && (
                  <HistoryView
                    workers={workers}
                    basicInfo={basicInfo}
                    onLoad={loadRecord}
                    onOpenSheet={() => changeSheetMode("current")}
                  />
                )}

                {!showHistory && settingsMissing && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-[#9A3412] bg-[#FFEDD5] px-4 py-3 text-[#7C2D12] duration-300 animate-in fade-in slide-in-from-top-2"
                  >
                    <span className="min-w-0 flex-1 basis-64">
                      최저 시급이 0원입니다. 기본 설정을 먼저 입력해야 급여가 계산됩니다.
                    </span>
                    <button
                      type="button"
                      onClick={() => setView("settings")}
                      className="h-11 rounded-md bg-[#9A3412] px-4 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
                    >
                      기본 설정 열기
                    </button>
                  </div>
                )}

                {showHistory ? null : workers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#8A968E] bg-white p-8 text-center">
                    <p className="font-semibold">아직 등록된 근로자가 없습니다.</p>
                    <p className="mt-1 text-sm text-[#3D4943]">사람을 추가하면 여기에서 근무 시간을 입력할 수 있습니다.</p>
                    <button
                      type="button"
                      onClick={() => setView("workers")}
                      className="mt-4 h-12 rounded-lg bg-[#0B6B25] px-5 font-bold text-white transition-colors hover:bg-[#095A1F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
                    >
                      근로자 추가하러 가기
                    </button>
                  </div>
                ) : (
                  <section data-tour="roster" className="rounded-xl border border-[#C9D1CB] bg-white p-3">
                    <RosterList
                      workers={workers}
                      basicInfo={basicInfo}
                      selected={current}
                      view={rosterView}
                      onSelect={(index) => selectWorker(index, isDesktop())}
                    />
                  </section>
                )}
              </div>

              {!showHistory && workers.length > 0 && (
                <div data-tour="summary" className="sticky bottom-16 z-20 lg:bottom-0">
                  <SummaryBar
                    workers={workers}
                    basicInfo={basicInfo}
                    title={sheetTitle}
                    onTitleChange={saveSheetTitle}
                    onReset={resetSchedule}
                    resultButtonRef={resultButton}
                  />
                </div>
              )}
            </main>

            {!showHistory && worker && (
              // The panel's left edge: drag it, or focus it and use the arrow keys.
              <div
                {...handleProps}
                className="group sticky top-0 z-10 hidden h-screen w-2.5 shrink-0 cursor-col-resize touch-none items-center justify-center border-l border-[#C9D1CB] bg-white outline-none lg:flex"
              >
                <span
                  aria-hidden="true"
                  className={`w-1 rounded-full transition-all duration-150 ${
                    resizing
                      ? "h-24 bg-[#0B6B25]"
                      : "h-10 bg-[#AEB8B1] group-hover:h-24 group-hover:bg-[#0B6B25] group-focus-visible:h-24 group-focus-visible:bg-[#0B6B25]"
                  }`}
                />
              </div>
            )}

            {!showHistory && worker && (
              <aside
                ref={entryPanel}
                aria-label="선택한 사람의 근무 시간"
                style={panelStyle}
                className={`ws-entry ${
                  entryOpen ? "fixed inset-0 z-40 overflow-y-auto pb-6 duration-300 animate-in slide-in-from-right" : "hidden"
                } bg-white lg:sticky lg:top-0 lg:z-auto lg:block lg:h-screen lg:shrink-0 lg:animate-none lg:overflow-y-auto lg:pb-0 lg:transition-none`}
              >
                <WorkerEntryPanel
                  worker={worker}
                  index={current}
                  total={workers.length}
                  basicInfo={basicInfo}
                  nextName={workers[current + 1]?.name}
                  focusToken={focusToken}
                  onChange={updateWorker}
                  onNextWorker={() => selectWorker(Math.min(current + 1, workers.length - 1), true)}
                  onPrevWorker={() => selectWorker(Math.max(current - 1, 0), true)}
                  onFinish={finish}
                  onClose={() => setEntryOpen(false)}
                />
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Bottom tabs on small screens */}
      <nav
        aria-label="메뉴"
        data-tour="nav"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t border-[#AEB8B1] bg-white lg:hidden"
      >
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            aria-current={view === item.view ? "page" : undefined}
            onClick={() => {
              openView(item.view);
              setEntryOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-xs transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1C2321] ${
              view === item.view ? "font-bold text-[#0B6B25]" : "text-[#3D4943]"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {tour !== null && <Tour steps={TOUR_STEPS} index={tour} onIndex={showTourStep} onClose={closeTour} />}
    </div>
  );
};
