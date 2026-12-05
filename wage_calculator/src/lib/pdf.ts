/**
 * A very small PDF writer (v1.6): each page is one picture that fills the sheet.
 *
 * The export page is drawn on a canvas (see exportPage.ts) and stored here as a JPEG, which a PDF
 * can hold as it is. Writing real text into a PDF would need a Korean font file inside it, which
 * would mean shipping several megabytes of font or a PDF library; a picture needs neither and looks
 * exactly like the preview and the print. The price: the text in the file cannot be selected or searched.
 */

export interface PdfImage {
  /** the bytes of a JPEG file */
  jpeg: Uint8Array;
  /** its size in pixels */
  width: number;
  height: number;
}

/** A4 in points (1/72 inch), the unit a PDF measures in. */
export const A4_POINTS = { width: 595.28, height: 841.89 };

const ascii = (text: string): Uint8Array => {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 0xff;
  return bytes;
};

/** Text for the document's properties. Hangul needs UTF-16, written as hex after the FEFF mark. */
const hexText = (text: string): string => {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
};

/**
 * Builds the file. Layout of the numbered objects: 1 the catalog, 2 the list of pages,
 * 3 the properties, then three per page: the page, what to draw on it, the picture.
 */
export const buildImagePdf = (images: PdfImage[], title = "", page = A4_POINTS): Uint8Array => {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (part: Uint8Array | string) => {
    const bytes = typeof part === "string" ? ascii(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  /** Starts object `id`, remembering where it is for the table at the end. */
  const object = (id: number, body: string) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${body}`);
  };

  const pageId = (i: number) => 4 + i * 3;
  const size = `${page.width.toFixed(2)} ${page.height.toFixed(2)}`;

  // The second line holds bytes above 127, which tells programs the file is not plain text.
  write("%PDF-1.4\n");
  write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  object(1, "<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  object(
    2,
    `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>\nendobj\n`
  );
  object(3, `<< /Title ${hexText(title)} /Producer (wage calculator) >>\nendobj\n`);

  images.forEach((image, i) => {
    const id = pageId(i);
    // Scale the picture (1 x 1 by definition) up to the whole page.
    const draw = `q ${size.replace(" ", " 0 0 ")} 0 0 cm /Im0 Do Q`;
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size}] /Contents ${id + 1} 0 R /Resources << /XObject << /Im0 ${
        id + 2
      } 0 R >> >> >>\nendobj\n`
    );
    object(id + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>\nstream\n`
    );
    write(image.jpeg);
    write("\nendstream\nendobj\n");
  });

  // The table of where every object starts, which is how a reader finds them.
  const count = 4 + images.length * 3;
  const tableStart = length;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) write(`${offsets[id].toString().padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  parts.forEach((part) => {
    file.set(part, at);
    at += part.length;
  });
  return file;
};
