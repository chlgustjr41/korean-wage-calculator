import * as React from "react";
import { Archive, ArchiveRestore, GripVertical, History, Pencil, Plus, Settings2, Trash2 } from "lucide-react";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerField } from "../../database/component/WorkerField";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  createWorker,
  daysEmployed,
  deactivateWorker,
  editWorker,
  fieldText,
  moveItem,
  orderWorkers,
  Placed,
  reactivateWorker,
  WorkerDraft,
  workerFields,
  WorkerOrder,
} from "../../lib/workers";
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
import { SegmentedSwitch } from "./SegmentedSwitch";
import { WorkerFieldsDialog } from "./WorkerFieldsDialog";
import { WorkerFormDialog } from "./WorkerFormDialog";
import { WorkerHistoryDialog } from "./WorkerHistoryDialog";
import { actionButton, formatDay, formatDays, plainButton, won } from "./workerUi";

interface WorkersViewProps {
  /** the people working now, in the saved order the timesheet also uses */
  workers: WorkerInfo[];
  /** the people who were deactivated */
  archived: WorkerInfo[];
  /** false when the archive could not be read; nothing may be moved into it then */
  archiveReady: boolean;
  basicInfo: BasicInfo;
  /** a change to the active list only */
  onChange(next: WorkerInfo[]): void;
  /** a change that moves someone into or out of the archive */
  onRosterChange(workers: WorkerInfo[], archived: WorkerInfo[]): void;
  onFieldsChange(fields: WorkerField[]): void;
}

type Tab = "active" | "archive";
type Form = { mode: "add" } | { mode: "edit"; index: number } | null;

const ORDER_KEY = "wageCalculator.workerOrder";
const ORDERS: { value: WorkerOrder; label: string; title: string }[] = [
  { value: "default", label: "기본 순서", title: "저장해 둔 순서. 근무표도 이 순서입니다." },
  { value: "name", label: "이름순", title: "가나다 순서로 보기" },
  { value: "wage", label: "시급순", title: "시급이 높은 사람부터 보기" },
];
const savedOrder = (): WorkerOrder => {
  try {
    const stored = window.localStorage.getItem(ORDER_KEY);
    return stored === "name" || stored === "wage" ? stored : "default";
  } catch {
    return "default";
  }
};

const identity = (count: number) => Array.from({ length: count }, (_, i) => i);

const SLIDE: KeyframeAnimationOptions = { duration: 190, easing: "cubic-bezier(0.2, 0, 0, 1)" };
const calm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How far a row is drawn from its place in the list right now, by a drag or a slide still running. */
const shiftOf = (el: HTMLElement) => new DOMMatrixReadOnly(window.getComputedStyle(el).transform).m42;
/** Draws a row `from` pixels away from its place and lets it glide home. */
const slideHome = (el: HTMLElement, from: number) => {
  if (Math.abs(from) < 0.5 || calm() || typeof el.animate !== "function") return null;
  return el.animate([{ transform: `translateY(${from}px)` }, { transform: "translateY(0)" }], SLIDE);
};
const rowKey = (worker: WorkerInfo, index: number) => worker.id ?? `${worker.name}-${index}`;

/** Filled custom fields of a worker, as short text for the list. */
const FieldSummary: React.FC<{ worker: WorkerInfo; fields: WorkerField[] }> = ({ worker, fields }) => {
  const filled = fields.map((field) => ({ field, text: fieldText(field, worker.fields) })).filter((item) => item.text);
  if (filled.length === 0) return null;
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#3D4943]">
      {filled.map(({ field, text }) =>
        field.kind === "check" ? (
          <span key={field.id} className="rounded-full border border-[#0B5A20] bg-[#E3F0E5] px-2 text-xs font-semibold leading-5 text-[#0B5A20]">
            {field.label}
          </span>
        ) : (
          <span key={field.id} className="min-w-0 break-all">
            {field.label} {text}
          </span>
        )
      )}
    </span>
  );
};

/**
 * Who works here: name, wage and the shop's own fields. The saved order is the timesheet's order
 * and is changed by dragging; the other orders only change what this screen shows.
 * Nobody is deleted by accident: a worker who leaves goes to the archive with the whole record.
 */
export const WorkersView: React.FC<WorkersViewProps> = ({
  workers,
  archived,
  archiveReady,
  basicInfo,
  onChange,
  onRosterChange,
  onFieldsChange,
}) => {
  const fields = workerFields(basicInfo);
  const [tab, setTab] = React.useState<Tab>("active");
  const [order, setOrder] = React.useState<WorkerOrder>(savedOrder);
  const [form, setForm] = React.useState<Form>(null);
  const [fieldsOpen, setFieldsOpen] = React.useState(false);
  const [historyOf, setHistoryOf] = React.useState<WorkerInfo | null>(null);
  const [deactivating, setDeactivating] = React.useState<number | null>(null);
  const [purging, setPurging] = React.useState<number | null>(null);
  const [message, setMessage] = React.useState("");

  const changeOrder = (next: WorkerOrder) => {
    setOrder(next);
    try {
      window.localStorage.setItem(ORDER_KEY, next);
    } catch {
      // Private browsing: the choice lasts until the page closes.
    }
  };

  // ---- reordering the default order ---------------------------------------
  // The new order is only a draft, a list of positions in the saved order, until 순서 저장.
  const [draft, setDraft] = React.useState<number[] | null>(null);
  const usableDraft = draft && draft.length === workers.length ? draft : null;
  const reordered = !!usableDraft && usableDraft.some((index, position) => index !== position);

  const [dragging, setDragging] = React.useState<number | null>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const handles = React.useRef<Record<number, HTMLButtonElement | null>>({});
  const drag = React.useRef<{
    el: HTMLLIElement;
    position: number;
    y: number;
    frame: number;
    waiting: boolean;
    place(): void;
    end(): void;
  } | null>(null);
  const refocus = React.useRef<number | null>(null);
  /** where each row sat after the last render, to know how far it has to slide after the next one */
  const tops = React.useRef(new WeakMap<Element, number>());
  const lastOrder = React.useRef("");

  // Leaving the screen in the middle of a drag ends it.
  React.useEffect(() => () => drag.current?.end(), []);

  const move = (from: number, to: number) => setDraft((current) => moveItem(current ?? identity(workers.length), from, to));

  const startDrag = (position: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget.closest("li");
    if (!el) return;
    e.preventDefault();
    // Only the pointer that took the handle moves the row: a second finger or another mouse is ignored.
    const pointer = e.pointerId;
    // Taken while it was still gliding from an earlier move: it stays where it is on the screen.
    const held = shiftOf(el);
    el.getAnimations?.().forEach((animation) => animation.cancel());
    el.style.transform = held ? `translateY(${held}px)` : "";
    /** from the pointer up to the card's top edge, so the card does not jump when it is taken */
    const grip = e.clientY - el.getBoundingClientRect().top;
    const state = { el, position, y: e.clientY, frame: 0, waiting: false, place: () => {}, end: () => {} };
    drag.current = state;
    setDragging(position);

    // The card is drawn under the pointer: its own place in the list, shifted by how far it was pulled.
    // It may leave the list by a few pixels only, so it never floats over the heading.
    state.place = () => {
      const box = list.current?.getBoundingClientRect();
      if (!box || !list.current) return;
      const home = box.top + list.current.clientTop + el.offsetTop;
      const top = Math.min(Math.max(state.y - grip, box.top - 6), box.bottom - el.offsetHeight + 6);
      el.style.transform = `translateY(${top - home}px)`;
    };

    // Runs every frame while the button is held: scrolls near the edges, keeps the card under the
    // pointer, and trades places with a neighbour once the card covers half of it.
    const tick = () => {
      if (state.y < 96) window.scrollBy(0, -10);
      else if (state.y > window.innerHeight - 72) window.scrollBy(0, 10);
      state.place();
      if (!state.waiting && list.current) {
        const base = list.current.getBoundingClientRect().top + list.current.clientTop;
        const card = el.getBoundingClientRect();
        const below = el.nextElementSibling as HTMLElement | null;
        const above = el.previousElementSibling as HTMLElement | null;
        // The neighbours are measured where the list has them, not where a slide is still drawing them.
        let to = state.position;
        if (below && card.bottom > base + below.offsetTop + below.offsetHeight / 2) to = state.position + 1;
        else if (above && card.top < base + above.offsetTop + above.offsetHeight / 2) to = state.position - 1;
        if (to !== state.position) {
          move(state.position, to);
          state.position = to;
          state.waiting = true;
          setDragging(to);
        }
      }
      state.frame = window.requestAnimationFrame(tick);
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerId === pointer) state.y = event.clientY;
    };
    const stop = (event: PointerEvent) => {
      if (event.pointerId === pointer) state.end();
    };
    state.end = () => {
      window.cancelAnimationFrame(state.frame);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      // Let go: the card glides the last bit into its slot, above its neighbours until it is there.
      const left = shiftOf(el);
      el.style.transform = "";
      const settling = slideHome(el, left);
      if (settling) {
        el.style.position = "relative";
        el.style.zIndex = "1";
        const rest = () => {
          el.style.position = "";
          el.style.zIndex = "";
        };
        settling.onfinish = rest;
        settling.oncancel = rest;
      }
      drag.current = null;
      setDragging(null);
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    state.frame = window.requestAnimationFrame(tick);
  };

  const onHandleKey = (position: number, item: Placed) => (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const to = position + (e.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= workers.length) return;
    refocus.current = item.index;
    move(position, to);
    setMessage(`${item.worker.name} 님을 ${to + 1}번째로 옮겼습니다. 순서 저장을 눌러야 저장됩니다.`);
  };

  const saveOrder = () => {
    if (!usableDraft) return;
    onChange(usableDraft.map((index) => workers[index]));
    setDraft(null);
    setMessage("순서를 저장했습니다.");
  };

  // ---- what the list shows --------------------------------------------------
  const shown: Placed[] =
    order === "default"
      ? (usableDraft ?? identity(workers.length)).map((index) => ({ worker: workers[index], index }))
      : orderWorkers(workers, order);
  const canDrag = order === "default" && workers.length > 1;

  // Runs after every render, before the screen is drawn. When the order changed, each row is first
  // drawn where it was and then glides to where it now is, so the eye can follow who moved where.
  const orderKey = tab === "active" ? shown.map((item) => rowKey(item.worker, item.index)).join("|") : "";
  React.useLayoutEffect(() => {
    const state = drag.current;
    if (state) {
      // The rows are in their new places: the card is put back under the pointer, and the next move may be measured.
      state.place();
      state.waiting = false;
    }
    if (refocus.current !== null) {
      handles.current[refocus.current]?.focus();
      refocus.current = null;
    }
    const moved = lastOrder.current !== "" && lastOrder.current !== orderKey;
    lastOrder.current = orderKey;
    Array.from(list.current?.children ?? []).forEach((child) => {
      const row = child as HTMLElement;
      const top = row.offsetTop;
      const before = tops.current.get(row);
      tops.current.set(row, top);
      // The card in the hand follows the pointer instead.
      if (!moved || before === undefined || before === top || row === state?.el) return;
      // A row still gliding from the move before starts from where it is on the screen now.
      const gliding = shiftOf(row);
      row.getAnimations?.().forEach((animation) => animation.cancel());
      slideHome(row, before + gliding - top);
    });
  });
  const shownArchive = archived
    .map((worker, index) => ({ worker, index }))
    .sort((a, b) => (b.worker.deactivatedAt ?? 0) - (a.worker.deactivatedAt ?? 0));

  // ---- changes --------------------------------------------------------------
  const submitForm = (values: WorkerDraft) => {
    if (!form) return;
    const now = Date.now();
    if (form.mode === "add") {
      onChange([...workers, createWorker(values, fields, now)]);
      if (usableDraft) setDraft([...usableDraft, workers.length]);
      setMessage(`${values.name.trim()} 님을 추가했습니다.`);
    } else {
      onChange(workers.map((worker, i) => (i === form.index ? editWorker(worker, values, fields, now) : worker)));
    }
    setForm(null);
  };

  const deactivate = () => {
    if (deactivating === null || !workers[deactivating]) return;
    const leaving = workers[deactivating];
    onRosterChange(
      workers.filter((_, i) => i !== deactivating),
      [...archived, deactivateWorker(leaving, Date.now())]
    );
    if (usableDraft) {
      setDraft(usableDraft.filter((index) => index !== deactivating).map((index) => (index > deactivating ? index - 1 : index)));
    }
    setMessage(`${leaving.name} 님을 보관함으로 옮겼습니다.`);
    setDeactivating(null);
  };

  const reactivate = (archiveIndex: number) => {
    const returning = archived[archiveIndex];
    onRosterChange(
      [...workers, reactivateWorker(returning, Date.now())],
      archived.filter((_, i) => i !== archiveIndex)
    );
    if (usableDraft) setDraft([...usableDraft, workers.length]);
    setMessage(`${returning.name} 님을 다시 활성화했습니다. 명단의 맨 아래에 있습니다.`);
  };

  const purge = () => {
    if (purging === null) return;
    onRosterChange(
      workers,
      archived.filter((_, i) => i !== purging)
    );
    setPurging(null);
  };

  const dangerButton = `${actionButton} border-[#9A3412] bg-white text-[#9A3412] hover:bg-[#FFEDD5]`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-5 pb-5 pt-2 duration-200 animate-in fade-in lg:px-8 lg:pb-8 lg:pt-5">
      {/*
        Stays at the top while the list scrolls, so adding a person never needs a trip to the end of the list.
        A wide screen keeps the whole heading there. A phone has no room for that, so only the two buttons stay:
        "contents" lets them stick to the screen instead of to this heading.
      */}
      <div className="contents lg:sticky lg:top-0 lg:z-10 lg:-mx-8 lg:flex lg:flex-col lg:gap-3 lg:bg-[#EEF1EE] lg:px-8 lg:py-3">
        <div className="contents lg:flex lg:flex-wrap lg:items-end lg:justify-between lg:gap-x-4 lg:gap-y-3">
          <div className="min-w-0 pt-3 lg:pt-0">
            <h1 className="text-2xl font-bold">근로자 정보</h1>
            <p className="mt-1 text-sm text-[#3D4943]">일하는 사람과 시급입니다. 낮 근무 시간에는 각자의 시급이 곱해집니다.</p>
          </div>
          <div className="sticky top-14 z-10 -mx-5 flex flex-wrap gap-2 bg-[#EEF1EE] px-5 py-2 lg:static lg:mx-0 lg:bg-transparent lg:p-0">
            <button
              type="button"
              data-tour="worker-settings"
              onClick={() => setFieldsOpen(true)}
              className="flex h-12 items-center justify-center gap-2 rounded-lg border border-[#1C2321] bg-white px-4 font-bold transition-colors hover:bg-[#F1F2F1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
            >
              <Settings2 aria-hidden="true" className="h-5 w-5" />
              정보 설정
            </button>
            <button
              type="button"
              data-tour="worker-add"
              onClick={() => setForm({ mode: "add" })}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-[#0B6B25] px-5 font-bold text-white transition-all duration-150 hover:bg-[#095A1F] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
            >
              <Plus aria-hidden="true" className="h-5 w-5" />
              근로자 추가
            </button>
          </div>
        </div>
        <div data-tour="worker-tabs" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <SegmentedSwitch<Tab>
            label="보여 줄 사람"
            options={[
              { value: "active", label: `일하는 사람 ${workers.length}` },
              { value: "archive", label: `보관함 ${archived.length}` },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "active" && workers.length > 1 && (
            <div className="flex items-center gap-2 text-sm text-[#3D4943]">
              <span aria-hidden="true">정렬</span>
              <SegmentedSwitch<WorkerOrder> label="정렬" options={ORDERS} value={order} onChange={changeOrder} />
            </div>
          )}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {message}
      </p>

      {tab === "active" && (
        <>
          {workers.length > 1 && (
            <p className="text-[13px] text-[#3D4943]">
              {order === "default"
                ? "왼쪽 손잡이를 끌거나, 손잡이에서 ↑ ↓ 키를 눌러 순서를 바꿀 수 있습니다."
                : "보는 순서만 바뀐 것입니다. 저장해 둔 기본 순서와 근무표의 순서는 그대로입니다."}
            </p>
          )}

          {workers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#8A968E] bg-white p-8 text-center">
              <p className="font-semibold">아직 등록된 사람이 없습니다.</p>
              <p className="mt-1 text-sm text-[#3D4943]">
                위의 근로자 추가 버튼으로 한 사람을 넣으면 근무표에서 시간을 입력할 수 있습니다.
              </p>
            </div>
          ) : (
            <ul ref={list} className="relative flex flex-col divide-y divide-[#E1E6E2] rounded-xl border border-[#C9D1CB] bg-white">
              {shown.map((item, position) => {
                const { worker, index } = item;
                const lifted = dragging === position;
                return (
                  <li
                    key={rowKey(worker, index)}
                    className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 transition-shadow first:rounded-t-xl last:rounded-b-xl ${
                      lifted ? "relative z-[2] select-none rounded-xl bg-[#F1F8F2] shadow-[0_10px_24px_rgba(28,35,33,0.28)] ring-2 ring-[#0B6B25]" : "bg-white"
                    }`}
                  >
                    {canDrag ? (
                      <button
                        type="button"
                        ref={(el) => (handles.current[index] = el)}
                        onPointerDown={startDrag(position)}
                        onKeyDown={onHandleKey(position, item)}
                        aria-label={`${worker.name}, ${position + 1}번째. 위아래 화살표 키로 순서를 바꿉니다.`}
                        title="끌어서 순서 바꾸기"
                        className={`flex h-11 w-8 shrink-0 touch-none items-center justify-center rounded-md text-[#4A5650] transition-colors hover:bg-[#EEF1EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321] ${
                          lifted ? "cursor-grabbing" : "cursor-grab"
                        }`}
                      >
                        <GripVertical aria-hidden="true" className="h-5 w-5" />
                      </button>
                    ) : (
                      <span className="w-8 shrink-0" />
                    )}
                    <span className="w-5 shrink-0 text-center text-sm text-[#3D4943]">{position + 1}</span>
                    <span className="min-w-0 flex-1 basis-40">
                      <span className="block truncate text-lg font-bold leading-6">{worker.name}</span>
                      <FieldSummary worker={worker} fields={fields} />
                    </span>
                    <span className="whitespace-nowrap">시급 {won(worker.wage)}</span>
                    <span className="ml-auto flex gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryOf(worker)}
                        aria-label={`${worker.name} 기록 보기`}
                        className={plainButton}
                      >
                        <History aria-hidden="true" className="h-4 w-4" />
                        기록
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm({ mode: "edit", index })}
                        aria-label={`${worker.name} 수정`}
                        className={plainButton}
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeactivating(index)}
                        disabled={!archiveReady}
                        title={archiveReady ? undefined : "보관함을 불러오지 못해 지금은 쓸 수 없습니다."}
                        aria-label={`${worker.name} 비활성화`}
                        className={`${dangerButton} disabled:cursor-not-allowed disabled:border-[#8A968E] disabled:text-[#4A5650] disabled:hover:bg-white`}
                      >
                        <Archive aria-hidden="true" className="h-4 w-4" />
                        비활성화
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Under the list and stuck to the bottom edge: when it appears no row moves, so a second drag starts where the pointer is. */}
          {reordered && (
            <div
              role="status"
              className="sticky bottom-[4.75rem] z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border-2 border-[#0B6B25] bg-[#E3F0E5] px-4 py-2.5 shadow-[0_6px_18px_rgba(28,35,33,0.22)] duration-200 animate-in fade-in slide-in-from-bottom-1 lg:bottom-3"
            >
              <span className="min-w-0 flex-1 basis-56 text-sm font-semibold text-[#0B5A20]">
                순서를 바꿨습니다. 저장하면 근무표도 이 순서가 됩니다.
              </span>
              <button type="button" onClick={() => setDraft(null)} className={plainButton}>
                되돌리기
              </button>
              <button
                type="button"
                onClick={saveOrder}
                className={`${actionButton} border-[#0B6B25] bg-[#0B6B25] font-bold text-white hover:bg-[#095A1F]`}
              >
                순서 저장
              </button>
            </div>
          )}
        </>
      )}

      {tab === "archive" && (
        <>
          <p className="text-[13px] text-[#3D4943]">
            비활성화한 사람입니다. 근무표와 급여에는 나오지 않고, 기록과 함께 남아 있습니다. 다시 일하게 되면 활성화하세요.
          </p>
          {!archiveReady ? (
            <div role="alert" className="rounded-xl border border-[#B42318] bg-[#FDECEA] p-6 text-center text-[#7A1A12]">
              <p className="font-semibold">보관함을 불러오지 못했습니다.</p>
              <p className="mt-1 text-sm">인터넷 연결을 확인하고 페이지를 새로 고쳐 주세요. 그 전에는 비활성화를 할 수 없습니다.</p>
            </div>
          ) : archived.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#8A968E] bg-white p-8 text-center">
              <p className="font-semibold">보관함이 비어 있습니다.</p>
              <p className="mt-1 text-sm text-[#3D4943]">그만둔 사람을 비활성화하면 지워지지 않고 여기로 옮겨집니다.</p>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-[#E1E6E2] rounded-xl border border-[#C9D1CB] bg-white">
              {shownArchive.map(({ worker, index }) => {
                const days = daysEmployed(worker);
                return (
                  <li key={rowKey(worker, index)} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 duration-200 animate-in fade-in">
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block truncate text-lg font-bold leading-6">{worker.name}</span>
                      <span className="mt-0.5 block text-[13px] text-[#3D4943]">
                        {worker.deactivatedAt ? `${formatDay(worker.deactivatedAt)} 비활성화` : "비활성화"}
                        {days !== null && `, 명단에 있던 기간 ${formatDays(days)}`}
                      </span>
                      <FieldSummary worker={worker} fields={fields} />
                    </span>
                    <span className="whitespace-nowrap">마지막 시급 {won(worker.wage)}</span>
                    <span className="ml-auto flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setHistoryOf(worker)}
                        aria-label={`${worker.name} 기록 보기`}
                        className={plainButton}
                      >
                        <History aria-hidden="true" className="h-4 w-4" />
                        기록
                      </button>
                      <button
                        type="button"
                        onClick={() => reactivate(index)}
                        aria-label={`${worker.name} 다시 활성화`}
                        className={`${actionButton} border-[#0B6B25] bg-white font-bold text-[#0B6B25] hover:bg-[#F1F8F2]`}
                      >
                        <ArchiveRestore aria-hidden="true" className="h-4 w-4" />
                        다시 활성화
                      </button>
                      <button
                        type="button"
                        onClick={() => setPurging(index)}
                        aria-label={`${worker.name} 완전히 삭제`}
                        className={dangerButton}
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                        완전히 삭제
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <WorkerFormDialog
        open={form !== null}
        worker={form?.mode === "edit" ? workers[form.index] : undefined}
        fields={fields}
        minimumWage={basicInfo.minimumWage}
        onSubmit={submitForm}
        onClose={() => setForm(null)}
      />

      <WorkerFieldsDialog
        open={fieldsOpen}
        fields={fields}
        onSave={(next) => {
          onFieldsChange(next);
          setFieldsOpen(false);
        }}
        onClose={() => setFieldsOpen(false)}
      />

      <WorkerHistoryDialog worker={historyOf} onClose={() => setHistoryOf(null)} />

      <AlertDialog open={deactivating !== null} onOpenChange={(open) => !open && setDeactivating(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deactivating !== null && workers[deactivating] ? `${workers[deactivating].name} 님을 비활성화할까요?` : "비활성화할까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              근무표와 급여 합계에서 빠지고 보관함으로 옮겨집니다. 이름, 시급, 기록은 그대로 남아 언제든 다시 활성화할 수 있습니다.
              이번 달 시간을 이미 입력했다면 엑셀로 먼저 내려받으세요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={deactivate}>
              비활성화
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={purging !== null} onOpenChange={(open) => !open && setPurging(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {purging !== null && archived[purging] ? `${archived[purging].name} 님의 정보를 완전히 삭제할까요?` : "완전히 삭제할까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              이름, 시급, 적어 둔 항목, 기록이 모두 지워지며 되돌릴 수 없습니다. 더 보관할 이유가 없는 사람의 정보는 이렇게 지워
              주세요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={purge}>
              완전히 삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
