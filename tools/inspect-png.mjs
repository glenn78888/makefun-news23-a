// Prints the PNG header fields and a few sampled pixels of an image, and
// writes a true-colour re-encode so the reader can be checked against the
// original.
//
//   node tools/inspect-png.mjs build/shot.png build/truecolor.png

import { readFileSync, writeFileSync } from "node:fs";
import zlib from "node:zlib";

import { decodePNG } from "./png.mjs";

const [, , input, output] = process.argv;
const buffer = readFileSync(input);

const ihdr = buffer.subarray(16, 29);
console.log({
  width: ihdr.readUInt32BE(0),
  height: ihdr.readUInt32BE(4),
  bitDepth: ihdr[8],
  colorType: ihdr[9],
  compression: ihdr[10],
  filter: ihdr[11],
  interlace: ihdr[12],
});

const chunks = [];
for (let offset = 8; offset + 8 <= buffer.length; ) {
  const length = buffer.readUInt32BE(offset);
  const type = buffer.toString("ascii", offset + 4, offset + 8);
  chunks.push(`${type}(${length})`);
  offset += 12 + length;
}
console.log("chunks:", chunks.join(" "));

const { width, height, rgb } = decodePNG(buffer);
const at = (x, y) => {
  const i = (y * width + x) * 3;
  return `${rgb[i]},${rgb[i + 1]},${rgb[i + 2]}`;
};
console.log("sample (100,250) inside the lead photo:", at(100, 250));
console.log("sample (200,180):", at(200, 180));
console.log("sample (600,300) inside the lead text:", at(600, 300));
console.log("sample (760,160) inside the tanker photo:", at(760, 160));

if (output) {
  // A true-colour PNG, written the same way as the indexed one but with three
  // bytes per pixel, to check the reader against the original picture.
  const stride = width * 3;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, "ascii");
    data.copy(out, 8);
    let crc = 0xffffffff;
    for (const byte of out.subarray(4, 8 + data.length)) {
      crc ^= byte;
      for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = 2;
  writeFileSync(output, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]));
  console.log("wrote", output);
}
