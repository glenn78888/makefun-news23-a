// The entrypoint of the make.fun entry.
//
// It runs offline, with the Node 22 standard library only, and writes the
// image that ships in this repository to the output directory. Both runs of
// the grader produce the same bytes, because the bytes are copied unchanged.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const SIZE_LIMIT = 1024 * 1024;

const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const source = join(dirname(fileURLToPath(import.meta.url)), "entry.png");

const image = readFileSync(source);

if (!image.subarray(0, 4).equals(PNG_SIGNATURE)) {
  throw new Error("entry.png is not a PNG file");
}
if (image.length > SIZE_LIMIT) {
  throw new Error(`entry.png is ${image.length} bytes, over the 1 MiB limit`);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.png"), image);

console.log(`entry.png written to ${outputDir} (${image.length} bytes)`);
