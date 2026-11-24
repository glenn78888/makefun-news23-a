// Writes a magnified crop of the rendered page, so the small print of the
// cards can be checked by eye.
//
//   node tools/zoom.mjs <x> <y> <w> <h> <scale> [out.png]
//
// The crop is taken from build/shot.png, the unquantised screenshot, so the
// zoom shows the page as the browser drew it.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { decodePNG, encodeTruecolorPNG } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const [, , xArg, yArg, wArg, hArg, scaleArg, outArg] = process.argv;
const x = Number(xArg ?? 0);
const y = Number(yArg ?? 0);
const width = Number(wArg ?? 1024);
const height = Number(hArg ?? 1024);
const scale = Number(scaleArg ?? 2);
const out = join(ROOT, outArg ?? "out/zoom.png");

mkdirSync(dirname(out), { recursive: true });

const source = readFileSync(join(ROOT, "build", "shot.png"));
const { width: pageWidth, height: pageHeight, rgb } = decodePNG(source);

const outWidth = width * scale;
const outHeight = height * scale;
const pixels = Buffer.alloc(outWidth * outHeight * 3);

for (let row = 0; row < outHeight; row++) {
  const sourceY = Math.min(pageHeight - 1, y + Math.floor(row / scale));
  for (let column = 0; column < outWidth; column++) {
    const sourceX = Math.min(pageWidth - 1, x + Math.floor(column / scale));
    const from = (sourceY * pageWidth + sourceX) * 3;
    const to = (row * outWidth + column) * 3;
    pixels[to] = rgb[from];
    pixels[to + 1] = rgb[from + 1];
    pixels[to + 2] = rgb[from + 2];
  }
}

writeFileSync(out, encodeTruecolorPNG(outWidth, outHeight, pixels));
console.log(`wrote ${out} (${outWidth}x${outHeight})`);
