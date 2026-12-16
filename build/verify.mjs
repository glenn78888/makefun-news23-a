// Checks the entry image and the two runs of the entrypoint.
//
//   node build/verify.mjs

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const LIMIT = 1048576;

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function inspect(path) {
  const bytes = readFileSync(path);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const header = bytes.subarray(0, 8);
  const isPng = header.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  const ihdr = bytes.subarray(16, 29);
  const width = ihdr.readUInt32BE(0);
  const height = ihdr.readUInt32BE(4);

  // every chunk has to carry its own checksum
  let chunks = 0;
  let badCrc = 0;
  let sawEnd = false;
  for (let offset = 8; offset + 12 <= bytes.length; ) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const expected = bytes.readUInt32BE(offset + 8 + length);
    const actual = crc32(bytes.subarray(offset + 4, offset + 8 + length));
    if (expected !== actual) badCrc++;
    chunks++;
    offset += 12 + length;
    if (type === "IEND") { sawEnd = true; break; }
  }

  return { path, bytes: bytes.length, sha, isPng, width, height, chunks, badCrc, sawEnd };
}

const results = ["entry.png", "out/entry.png", "out2/entry.png"].map(inspect);
for (const r of results) {
  console.log(
    `${r.path}: ${r.bytes} bytes, ${r.width}x${r.height}, PNG=${r.isPng}, ` +
    `chunks=${r.chunks}, badCRC=${r.badCrc}, ended=${r.sawEnd}, sha256=${r.sha.slice(0, 16)}…`,
  );
}

const [entry, run1, run2] = results;
const problems = [];
if (!entry.isPng) problems.push("entry.png is not a PNG");
if (entry.width !== 1024 || entry.height !== 1024) problems.push("entry.png is not 1024x1024");
if (entry.bytes > LIMIT) problems.push(`entry.png is over 1 MiB (${entry.bytes})`);
if (entry.badCrc !== 0 || !entry.sawEnd) problems.push("entry.png has a broken chunk");
if (entry.sha !== run1.sha) problems.push("the two runs differ from entry.png");
if (run1.sha !== run2.sha) problems.push("the two runs differ from each other");

console.log(problems.length ? `PROBLEMS: ${problems.join("; ")}` : "all checks passed");
process.exitCode = problems.length ? 1 : 0;
