/**
 * The export as A4 pages (v1.6), drawn on canvases.
 * The same pages are shown as the preview, saved as the PDF and sent to the printer.
 */
import { DEFAULT_EXPORT_TITLE, ExportColumn, exportCellText, ExportTable } from "./exportTable";

/** A4 at 96 pixels per inch: the unit everything below is laid out in. */
export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

const MARGIN_X = 56;
const TOP = 58;
const BOTTOM = 66;
const CONTENT = PAGE_WIDTH - MARGIN_X * 2;

const ROW_HEIGHT = 28;
const SUM_HEIGHT = 34;
const CELL_PAD = 9;
/** Where the table starts on the first page (under the heading) and on the pages after it. */
const FIRST_TABLE_TOP = 222;
const NEXT_TABLE_TOP = 86;

const INK = "#1C2321";
const SOFT = "#3D4943";
const MUTED = "#6B7770";
const RULE = "#DDE3DE";
const GREEN = "#0B6B25";
const BAND = "#F1F5F2";

/** The screen's own font list, so the page looks like the app. */
const FAMILY = '"IBM Plex Sans KR", system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const font = (size: number, weight = 400) => `${weight} ${size}px ${FAMILY}`;

export interface ExportPageInfo {
  /** when, as a whole phrase: "2026년 12월 4일 작성" or "2026년 11월 2일 보관" */
  dateLine: string;
  /** the settings the amounts were calculated with, at most four short lines */
  basis: string[];
}

/**
 * Splits a run of items of the given heights over pages: the first page has `firstRoom`
 * of height for them, every later page `nextRoom`. Returns the item indexes of each page.
 * With `keepLastCompany`, the last item (the totals line) never stands alone on a page.
 */
export const paginate = (
  heights: number[],
  firstRoom: number,
  nextRoom: number,
  keepLastCompany = false
): number[][] => {
  const pages: number[][] = [[]];
  let room = firstRoom;
  heights.forEach((height, i) => {
    const page = pages[pages.length - 1];
    // An item taller than a whole page still gets a page, rather than looping for ever.
    if (height > room && page.length > 0) {
      pages.push([i]);
      room = nextRoom - height;
    } else {
      page.push(i);
      room -= height;
    }
  });
  const last = pages[pages.length - 1];
  const before = pages[pages.length - 2];
  if (keepLastCompany && last.length === 1 && before && before.length > 1) last.unshift(before.pop() as number);
  return pages;
};

/** How wide each column is drawn. Spare width goes to 비고 first (room to write), then to the name. */
export const columnWidths = (columns: ExportColumn[], content = CONTENT): number[] => {
  const base = columns.map((column) =>
    column.key === "index"
      ? 34
      : column.key === "name"
      ? 96
      : column.key === "totalWage"
      ? 110
      : column.kind === "hours"
      ? 78
      : column.kind === "note"
      ? 80
      : 88
  );
  let spare = content - base.reduce((sum, width) => sum + width, 0);
  const grow = (c: number, most: number) => {
    if (c < 0 || spare <= 0) return;
    const add = Math.min(spare, most);
    base[c] += add;
    spare -= add;
  };
  grow(columns.findIndex((column) => column.kind === "note"), 150);
  grow(columns.findIndex((column) => column.key === "name"), 130);
  // Whatever is left is shared by the number columns, or by the name when there are none.
  const numbers = columns.map((column, c) => (column.kind === "hours" || column.kind === "money" ? c : -1)).filter((c) => c >= 0);
  if (spare > 0 && numbers.length > 0) {
    const each = spare / numbers.length;
    numbers.forEach((c) => (base[c] += each));
  } else if (spare > 0) {
    base[columns.findIndex((column) => column.key === "name")] += spare;
  }
  return base;
};

type Context = CanvasRenderingContext2D;

/** Text cut to fit, with … where it was cut. */
const fit = (ctx: Context, text: string, width: number): string => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut}…`;
};

/**
 * Breaks a label at its spaces into lines no wider than `width`.
 * A label that needs two lines is broken where the two come out most alike in length,
 * so a long first line is not followed by a single stray word.
 */
const wrap = (ctx: Context, text: string, width: number): string[] => {
  const words = text.split(" ");
  const lines: string[] = [];
  words.forEach((word) => {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(joined).width <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  });
  if (lines.length !== 2) return lines;
  let best = lines;
  let bestLongest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  for (let cut = 1; cut < words.length; cut++) {
    const pair = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
    const longest = Math.max(...pair.map((line) => ctx.measureText(line).width));
    if (longest <= width && longest < bestLongest) {
      best = pair;
      bestLongest = longest;
    }
  }
  return best;
};

const roundedBox = (ctx: Context, x: number, y: number, width: number, height: number, radius: number) => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
};

const alignOf = (column: ExportColumn): CanvasTextAlign =>
  column.kind === "index" ? "center" : column.kind === "hours" || column.kind === "money" ? "right" : "left";

/** Draws one cell's text inside its column, aligned by what the column holds. */
const cellText = (ctx: Context, text: string, column: ExportColumn, x: number, width: number, y: number) => {
  const align = alignOf(column);
  // The narrow # column is centred and needs no air at its sides.
  const pad = column.kind === "index" ? 2 : CELL_PAD;
  ctx.textAlign = align;
  const at = align === "center" ? x + width / 2 : align === "right" ? x + width - pad : x + pad;
  ctx.fillText(fit(ctx, text, width - pad * 2), at, y);
};

/**
 * Draws the pages. `scale` is how many canvas pixels one layout pixel takes:
 * 3 gives about 290 dots per inch on paper.
 */
export const renderExportPages = (table: ExportTable, info: ExportPageInfo, scale = 3): HTMLCanvasElement[] => {
  const heading = table.title || DEFAULT_EXPORT_TITLE;
  const widths = columnWidths(table.columns);
  const lefts = widths.map((_, c) => MARGIN_X + widths.slice(0, c).reduce((sum, width) => sum + width, 0));
  const hasSums = table.sums.some((sum) => sum !== null);

  // The header's height depends on how its longest label wraps, so measure before laying out.
  const probe = document.createElement("canvas").getContext("2d") as Context;
  probe.font = font(11.5, 600);
  const labels = table.columns.map((column, c) => wrap(probe, column.label, widths[c] - CELL_PAD * 2));
  const headerHeight = Math.max(...labels.map((lines) => lines.length)) * 15 + 16;

  const heights = [...table.rows.map(() => ROW_HEIGHT), ...(hasSums ? [SUM_HEIGHT] : [])];
  const room = (tableTop: number) => PAGE_HEIGHT - BOTTOM - tableTop - headerHeight;
  const pages = paginate(heights, room(FIRST_TABLE_TOP), room(NEXT_TABLE_TOP), hasSums);

  return pages.map((items, pageIndex) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PAGE_WIDTH * scale);
    canvas.height = Math.round(PAGE_HEIGHT * scale);
    const ctx = canvas.getContext("2d") as Context;
    ctx.scale(scale, scale);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
    ctx.textBaseline = "alphabetic";

    let y: number;
    if (pageIndex === 0) {
      // The title, shrunk a little if it is long.
      let size = 27;
      ctx.font = font(size, 700);
      while (size > 18 && ctx.measureText(heading).width > CONTENT) ctx.font = font(--size, 700);
      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.fillText(fit(ctx, heading, CONTENT), MARGIN_X, TOP + 26);

      // Under it: what the document is, when it was made, how many people.
      ctx.font = font(12.5);
      ctx.fillStyle = SOFT;
      const facts = [...(table.title ? [DEFAULT_EXPORT_TITLE] : []), info.dateLine, `${table.rows.length}명`];
      let x = MARGIN_X;
      facts.forEach((fact, i) => {
        if (i > 0) {
          ctx.fillStyle = RULE;
          ctx.fillRect(x + 9, TOP + 40, 1, 12);
          ctx.fillStyle = SOFT;
          x += 19;
        }
        ctx.fillText(fact, x, TOP + 51);
        x += ctx.measureText(fact).width;
      });

      // The band: the one number the page is about on the left, what it was calculated with on the right.
      const bandTop = TOP + 68;
      ctx.fillStyle = BAND;
      roundedBox(ctx, MARGIN_X, bandTop, CONTENT, 74, 8);
      ctx.fill();
      ctx.fillStyle = SOFT;
      ctx.font = font(12);
      ctx.fillText(table.grandTotal !== null ? "총 급여" : "인원", MARGIN_X + 20, bandTop + 27);
      ctx.fillStyle = GREEN;
      ctx.font = font(25, 700);
      ctx.fillText(
        table.grandTotal !== null ? `${exportCellText("money", table.grandTotal)}원` : `${table.rows.length}명`,
        MARGIN_X + 20,
        bandTop + 58
      );
      ctx.font = font(12);
      info.basis.slice(0, 4).forEach((line, i) => {
        const column = i % 2;
        const row = Math.floor(i / 2);
        ctx.fillStyle = SOFT;
        ctx.fillText(fit(ctx, line, 178), MARGIN_X + CONTENT - 388 + column * 196, bandTop + 31 + row * 23);
      });
      y = FIRST_TABLE_TOP;
    } else {
      ctx.font = font(12, 600);
      ctx.fillStyle = SOFT;
      ctx.textAlign = "left";
      ctx.fillText(fit(ctx, heading, CONTENT), MARGIN_X, TOP + 10);
      y = NEXT_TABLE_TOP;
    }

    // Column labels between two dark rules, repeated on every page.
    ctx.fillStyle = INK;
    ctx.fillRect(MARGIN_X, y, CONTENT, 1.5);
    ctx.fillRect(MARGIN_X, y + headerHeight - 1, CONTENT, 1);
    ctx.font = font(11.5, 600);
    ctx.fillStyle = SOFT;
    table.columns.forEach((column, c) => {
      const lines = labels[c];
      const first = y + (headerHeight - lines.length * 15) / 2 + 11.5;
      lines.forEach((line, l) => cellText(ctx, line, column, lefts[c], widths[c], first + l * 15));
    });
    y += headerHeight;

    items.forEach((item) => {
      const isSum = item >= table.rows.length;
      const height = isSum ? SUM_HEIGHT : ROW_HEIGHT;
      if (isSum) {
        ctx.fillStyle = BAND;
        ctx.fillRect(MARGIN_X, y, CONTENT, height);
        ctx.fillStyle = INK;
        ctx.fillRect(MARGIN_X, y, CONTENT, 1.5);
      }
      const baseline = y + height / 2 + 4.5;
      table.columns.forEach((column, c) => {
        const value = isSum ? (column.key === "name" ? "합계" : table.sums[c]) : table.rows[item][c];
        const strong = isSum || column.key === "totalWage";
        ctx.font = font(12.5, strong ? 700 : 400);
        ctx.fillStyle = INK;
        cellText(ctx, exportCellText(column.kind, value), column, lefts[c], widths[c], baseline);
      });
      if (!isSum) {
        ctx.fillStyle = RULE;
        ctx.fillRect(MARGIN_X, y + height - 1, CONTENT, 1);
      }
      y += height;
    });

    // The foot of every page: which document, which page.
    ctx.font = font(11);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, heading, CONTENT - 80), MARGIN_X, PAGE_HEIGHT - 34);
    ctx.textAlign = "right";
    ctx.fillText(`${pageIndex + 1} / ${pages.length}`, MARGIN_X + CONTENT, PAGE_HEIGHT - 34);

    return canvas;
  });
};
