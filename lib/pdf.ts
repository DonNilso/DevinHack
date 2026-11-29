import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import at from "./form-coordinates.json";
export async function fillBandhan(
  values: Record<string, string>,
  interest: boolean,
  today = new Date(),
) {
  const doc = await PDFDocument.load(
    await readFile(
      path.join(process.cwd(), "public/forms/bandhan-packing-credit.pdf"),
    ),
  );
  const pages = doc.getPages(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  const draw = (n: number, x: number, top: number, s: string, size: number) =>
    pages[n].drawText(s, { x, y: pages[n].getHeight() - top, font, size });
  for (const [key, [n, x, y, width, count]] of Object.entries(at.fields)) {
    const text = (values[key] ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    let fits = false;
    for (let size = 9; size >= 4; size -= 0.25) {
      const lines = [""];
      for (const word of text.split(" ")) {
        const i = lines.length - 1,
          s = [lines[i], word].filter(Boolean).join(" ");
        if (lines[i] && font.widthOfTextAtSize(s, size) > width)
          lines.push(word);
        else lines[i] = s;
      }
      if (
        lines.length > count ||
        lines.some((l) => font.widthOfTextAtSize(l, size) > width)
      )
        continue;
      lines.forEach((l, i) => draw(n, x, y + i * (size + 1), l, size));
      fits = true;
      break;
    }
    if (!fits)
      throw new Error(`Text is too long for the bank form field: ${key}.`);
  }
  const digits = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(today)
    .replaceAll("/", "");
  for (const [i, d] of [...digits].entries()) {
    const box = at.date,
      x = box.x + i * box.width;
    pages[0].drawRectangle({
      x: x + 1,
      y: pages[0].getHeight() - box.top - box.height + 1,
      width: box.width - 2,
      height: box.height - 2,
      color: rgb(1, 1, 1),
    });
    draw(0, x + 5, box.top + 11, d, 9);
  }
  const [x, y] = interest ? at.interest.yes : at.interest.no;
  draw(0, x, y, "X", 10);
  for (const [x1, y1, x2, y2] of at.strike) {
    pages[1].drawLine({
      start: { x: x1, y: pages[1].getHeight() - y1 },
      end: { x: x2, y: pages[1].getHeight() - y2 },
      thickness: 0.7,
    });
  }
  return Buffer.from(await doc.save());
}
