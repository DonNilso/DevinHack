import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument, StandardFonts } from "pdf-lib";
const source = JSON.parse(
  await readFile(new URL("../fixtures/mt700.json", import.meta.url)),
);
for (const typo of [false, true]) {
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Courier);
  const fields = structuredClone(source);
  delete fields._note;
  if (typo)
    fields["59_beneficiary"].name = fields["59_beneficiary"].name.replace(
      "SUNDARAM",
      "SUNDARAN",
    );
  let page, y;
  function next() {
    page = doc.addPage([595, 842]);
    page.drawText("SPECIMEN  /  FICTIONAL EXPORT LETTER OF CREDIT", {
      x: 32,
      y: 800,
      size: 14,
      font,
    });
    y = 768;
  }
  next();
  for (const [key, value] of Object.entries(fields)) {
    const line = `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`;
    for (const chunk of line.match(/.{1,92}(?:\s|$)|.{1,92}/g)) {
      if (y < 40) next();
      page.drawText(chunk.trim(), { x: 32, y, size: 9, font });
      y -= 13;
    }
    y -= 4;
  }
  await writeFile(
    new URL(
      `../public/samples/${typo ? "beneficiary-mismatch" : "clean"}-lc.pdf`,
      import.meta.url,
    ),
    await doc.save(),
  );
}
