// Renders a PDF to PNG for visual QA.
// Usage: node scripts/pdf-to-png.mjs tmp/sample-proforma.pdf tmp/page1.png [scale]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas, DOMMatrix } from "@napi-rs/canvas";

const [, , input = "tmp/sample-proforma.pdf", output = "tmp/page1.png", scaleArg = "2"] =
  process.argv;
const scale = Number(scaleArg) || 2;

if (typeof globalThis.DOMMatrix === "undefined") globalThis.DOMMatrix = DOMMatrix;

const canvasFactory = {
  create(width, height) {
    const canvas = createCanvas(Math.ceil(width), Math.ceil(height));
    return { canvas, context: canvas.getContext("2d") };
  },
  reset(target, width, height) {
    target.canvas.width = Math.ceil(width);
    target.canvas.height = Math.ceil(height);
  },
  destroy(target) {
    target.canvas.width = 0;
    target.canvas.height = 0;
  },
};

const data = new Uint8Array(readFileSync(input));
const doc = await pdfjs.getDocument({
  data,
  canvasFactory,
  standardFontDataUrl: join(process.cwd(), "node_modules/pdfjs-dist/standard_fonts") + "/",
  disableFontFace: true,
  useSystemFonts: false,
  verbosity: 1,
}).promise;

console.log(`Pages: ${doc.numPages}`);

for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport, canvasFactory }).promise;
  const target =
    doc.numPages === 1
      ? output
      : output.replace(/\.png$/i, `-${pageNumber}.png`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, canvas.toBuffer("image/png"));
  console.log(`Wrote ${target}`);
}
