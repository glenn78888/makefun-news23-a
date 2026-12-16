import { readFileSync, writeFileSync } from "node:fs";
import { decodePNG, encodeIndexedPNG, quantise } from "../tools/png.mjs";

const buffer = readFileSync("build/shot.png");
const { width, height, rgb } = decodePNG(buffer);
const { palette, indices } = quantise(rgb, width, height, 256);

const at = (x, y) => {
  const i = (y * width + x) * 3;
  return [rgb[i], rgb[i + 1], rgb[i + 2]];
};

for (const [x, y] of [[100, 250], [200, 180], [760, 160], [600, 300], [40, 700]]) {
  const i = (y * width + x) * 3;
  const idx = indices[i];
  console.log(`(${x},${y}) rgb=${at(x, y)} -> index ${idx} palette ${palette[idx]}`);
}

console.log("palette size", palette.length);
console.log("first 8 palette entries", palette.slice(0, 8));

const counts = new Map();
for (const v of indices) counts.set(v, (counts.get(v) ?? 0) + 1);
console.log("distinct indices used", counts.size);
const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log("most used", top.map(([i, n]) => [i, n, palette[i]]));

const encoded = encodeIndexedPNG(width, height, palette, indices);
writeFileSync("build/quant.png", encoded);
console.log("wrote build/quant.png", encoded.length, "bytes");
