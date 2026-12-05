/**
 * Getting the drawn export pages out of the browser (v1.6): as a PDF file, or to the printer.
 */
import { buildImagePdf, PdfImage } from "./pdf";

export const PDF_FILE_NAME = "급여 계산 결과.pdf";

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The page could not be turned into a picture."))), type, quality)
  );

/** A page as a PNG address, for the preview and the print. Free it with URL.revokeObjectURL. */
export const pageImageUrl = async (canvas: HTMLCanvasElement): Promise<string> =>
  URL.createObjectURL(await blobOf(canvas, "image/png"));

const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The download has its own copy by the time this runs.
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
};

/** Saves the pages as one PDF file. */
export const savePagesAsPdf = async (pages: HTMLCanvasElement[], title: string): Promise<void> => {
  const images: PdfImage[] = [];
  for (const canvas of pages) {
    const jpeg = new Uint8Array(await (await blobOf(canvas, "image/jpeg", 0.93)).arrayBuffer());
    images.push({ jpeg, width: canvas.width, height: canvas.height });
  }
  saveBlob(new Blob([buildImagePdf(images, title)], { type: "application/pdf" }), PDF_FILE_NAME);
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/**
 * Opens the browser's print window with exactly these pages: one picture per sheet of A4,
 * without the browser's own margins, header or footer. They are put in a hidden frame so
 * nothing of the app itself is printed.
 */
export const printPages = (imageUrls: string[], title: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(frame);

    const page = frame.contentDocument;
    const view = frame.contentWindow;
    if (!page || !view) {
      frame.remove();
      reject(new Error("The print frame could not be made."));
      return;
    }

    page.open();
    page.write(
      `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>` +
        "@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0;background:#fff}" +
        "img{display:block;width:210mm;height:296.8mm;break-after:page;page-break-after:always}" +
        "img:last-child{break-after:auto;page-break-after:auto}" +
        `</style></head><body>${imageUrls.map((url) => `<img src="${url}" alt="">`).join("")}</body></html>`
    );
    page.close();

    // The frame has done its job once the print window closes; the timer is for browsers that never say so.
    const done = () => window.setTimeout(() => frame.remove(), 500);
    view.addEventListener("afterprint", done);
    window.setTimeout(() => frame.remove(), 10 * 60 * 1000);

    const pictures = Array.from(page.images);
    Promise.all(
      pictures.map((picture) =>
        picture.complete
          ? Promise.resolve()
          : new Promise<void>((loaded) => {
              picture.onload = () => loaded();
              picture.onerror = () => loaded();
            })
      )
    ).then(() => {
      view.focus();
      view.print();
      resolve();
    });
  });
