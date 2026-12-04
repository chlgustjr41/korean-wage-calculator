import * as React from "react";

const STORAGE_KEY = "wageCalculator.entryPanelWidth";

/** Until the user drags the edge, the panel takes this share of the page width... */
export const DEFAULT_ENTRY_SHARE = 1 / 3;
/** ...but never less than what all six week fields need to stay in one row. */
export const DEFAULT_ENTRY_FLOOR = 420;
export const MIN_ENTRY_WIDTH = 380;
/** Side menu (200px) plus the least room the roster needs (384px). */
export const RESERVED_WIDTH = 584;
/** How far one arrow key press moves the edge. */
const KEY_STEP = 16;

const maxEntryWidth = () => Math.max(MIN_ENTRY_WIDTH, window.innerWidth - RESERVED_WIDTH);
const clampWidth = (width: number) => Math.round(Math.min(Math.max(width, MIN_ENTRY_WIDTH), maxEntryWidth()));
const defaultWidth = () => clampWidth(Math.max(window.innerWidth * DEFAULT_ENTRY_SHARE, DEFAULT_ENTRY_FLOOR));

/** null means "no width chosen yet": the panel follows the default share of the page. */
const readSavedWidth = (): number | null => {
  try {
    const saved = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(saved) && saved >= MIN_ENTRY_WIDTH ? saved : null;
  } catch {
    return null;
  }
};

const saveWidth = (width: number | null) => {
  try {
    if (width === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, String(width));
  } catch {
    // Private mode: the width still works for this visit.
  }
};

/**
 * Lets the user change the width of the worker entry panel by dragging its left edge,
 * or with the arrow keys while the edge has focus. The width is remembered on this device.
 */
export const usePanelResize = (panel: React.RefObject<HTMLElement>) => {
  const [width, setWidth] = React.useState<number | null>(readSavedWidth);
  const [resizing, setResizing] = React.useState(false);
  const drag = React.useRef<{ startX: number; startWidth: number } | null>(null);
  const latest = React.useRef(width);

  // The width on screen: a narrow window can show the panel smaller than the saved width.
  const shownWidth = () => panel.current?.getBoundingClientRect().width ?? latest.current ?? defaultWidth();

  const apply = (next: number, persist: boolean) => {
    const clamped = clampWidth(next);
    latest.current = clamped;
    setWidth(clamped);
    if (persist) saveWidth(clamped);
  };

  /** Back to the default share of the page, which again follows the window size. */
  const reset = () => {
    latest.current = null;
    setWidth(null);
    saveWidth(null);
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setResizing(false);
    saveWidth(latest.current);
  };

  const handleProps = {
    role: "separator" as const,
    tabIndex: 0,
    "aria-orientation": "vertical" as const,
    "aria-label": "입력 칸 너비 조절",
    "aria-valuenow": width ?? defaultWidth(),
    "aria-valuemin": MIN_ENTRY_WIDTH,
    "aria-valuemax": maxEntryWidth(),
    title: "끌어서 너비 조절. 두 번 누르면 기본 너비",
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.focus();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { startX: e.clientX, startWidth: shownWidth() };
      setResizing(true);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag.current) return;
      // The handle is the panel's left edge, so moving it left makes the panel wider.
      apply(drag.current.startWidth + drag.current.startX - e.clientX, false);
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onDoubleClick: reset,
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowLeft") apply(shownWidth() + KEY_STEP, true);
      else if (e.key === "ArrowRight") apply(shownWidth() - KEY_STEP, true);
      else if (e.key === "Home") apply(MIN_ENTRY_WIDTH, true);
      else if (e.key === "End") apply(maxEntryWidth(), true);
      else if (e.key === "Enter") reset();
      else return;
      e.preventDefault();
    },
  };

  /** CSS variables read by `.ws-entry` in style.css. */
  const panelStyle = {
    "--ws-entry-width":
      width === null ? `max(${(DEFAULT_ENTRY_SHARE * 100).toFixed(3)}vw, ${DEFAULT_ENTRY_FLOOR}px)` : `${width}px`,
    "--ws-entry-min": `${MIN_ENTRY_WIDTH}px`,
    "--ws-entry-reserved": `${RESERVED_WIDTH}px`,
  } as React.CSSProperties;

  return { width, resizing, handleProps, panelStyle };
};
