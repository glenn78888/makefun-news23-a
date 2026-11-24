// A small PNG reader/writer with deterministic colour quantisation.
//
// Everything here is standard library only and fully deterministic: the same
// input bytes always produce the same output bytes, so the entry image can be
// rebuilt byte for byte.

import zlib from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/** Decodes an 8-bit PNG into { width, height, rgb } with rgb as RGB triples. */
export function decodePNG(buffer) {
  if (!buffer.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG file");

  let offset = 8;
  let header = null;
  let palette = null;
  const idat = [];

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === "IHDR") {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === "PLTE") {
      palette = Buffer.from(data);
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }
  }

  if (!header) throw new Error("PNG without IHDR");
  if (header.bitDepth !== 8) throw new Error(`unsupported bit depth ${header.bitDepth}`);
  if (header.interlace !== 0) throw new Error("interlaced PNG is not supported");

  const channelsFor = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsFor[header.colorType];
  if (!channels) throw new Error(`unsupported colour type ${header.colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const { width, height } = header;
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);

  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const current = pixels.subarray(y * stride, (y + 1) * stride);
    const previous = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;

    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? current[x - channels] : 0;
      const b = previous ? previous[x] : 0;
      const c = previous && x >= channels ? previous[x - channels] : 0;
      let value = line[x];
      switch (filter) {
        case 0: break;
        case 1: value = (value + a) & 0xff; break;
        case 2: value = (value + b) & 0xff; break;
        case 3: value = (value + ((a + b) >> 1)) & 0xff; break;
        case 4: value = (value + paeth(a, b, c)) & 0xff; break;
        default: throw new Error(`unknown PNG filter ${filter}`);
      }
      current[x] = value;
    }
  }

  // Flatten to RGB, compositing any alpha over white.
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0, p = 0; i < width * height; i++) {
    const s = i * channels;
    if (channels === 1 && palette) {
      const e = pixels[s] * 3;
      rgb[p++] = palette[e];
      rgb[p++] = palette[e + 1];
      rgb[p++] = palette[e + 2];
    } else if (channels === 1) {
      rgb[p++] = pixels[s]; rgb[p++] = pixels[s]; rgb[p++] = pixels[s];
    } else if (channels === 2) {
      const v = pixels[s];
      rgb[p++] = v; rgb[p++] = v; rgb[p++] = v;
    } else if (channels === 3) {
      rgb[p++] = pixels[s]; rgb[p++] = pixels[s + 1]; rgb[p++] = pixels[s + 2];
    } else {
      const alpha = pixels[s + 3] / 255;
      rgb[p++] = Math.round(pixels[s] * alpha + 255 * (1 - alpha));
      rgb[p++] = Math.round(pixels[s + 1] * alpha + 255 * (1 - alpha));
      rgb[p++] = Math.round(pixels[s + 2] * alpha + 255 * (1 - alpha));
    }
  }

  return { width, height, rgb };
}

/**
 * Median-cut quantisation over a 5-bit histogram.
 *
 * Every pixel is bucketed at 5 bits per channel; each bucket belongs to
 * exactly one box and therefore to exactly one palette entry, so the mapping
 * is a table lookup and always the same for the same image.
 */
export function quantise(rgb, width, height, maxColors) {
  const histogram = new Map();
  for (let i = 0; i < width * height; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let bucket = histogram.get(key);
    if (!bucket) {
      bucket = { count: 0, r: 0, g: 0, b: 0, key };
      histogram.set(key, bucket);
    }
    bucket.count++;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
  }

  const buckets = [...histogram.values()];
  for (const bucket of buckets) {
    bucket.r = Math.round(bucket.r / bucket.count);
    bucket.g = Math.round(bucket.g / bucket.count);
    bucket.b = Math.round(bucket.b / bucket.count);
  }

  let boxes = [makeBox(buckets)];
  while (boxes.length < maxColors) {
    let target = -1;
    let bestScore = 0;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.buckets.length < 2) continue;
      const score = box.count * box.range;
      if (score > bestScore) { bestScore = score; target = i; }
    }
    if (target < 0) break;
    boxes.splice(target, 1, ...splitBox(boxes[target]));
  }

  const palette = boxes.map((box) => [box.r, box.g, box.b]);
  const bucketToIndex = new Map();
  boxes.forEach((box, index) => {
    for (const bucket of box.buckets) bucketToIndex.set(bucket.key, index);
  });

  const indices = Buffer.alloc(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    indices[i] = bucketToIndex.get(key) ?? 0;
  }

  return { palette, indices };
}

function makeBox(buckets) {
  let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
  let count = 0, rSum = 0, gSum = 0, bSum = 0;
  for (const bucket of buckets) {
    rMin = Math.min(rMin, bucket.r); rMax = Math.max(rMax, bucket.r);
    gMin = Math.min(gMin, bucket.g); gMax = Math.max(gMax, bucket.g);
    bMin = Math.min(bMin, bucket.b); bMax = Math.max(bMax, bucket.b);
    count += bucket.count;
    rSum += bucket.r * bucket.count;
    gSum += bucket.g * bucket.count;
    bSum += bucket.b * bucket.count;
  }
  const ranges = [rMax - rMin, gMax - gMin, bMax - bMin];
  const axis = ranges.indexOf(Math.max(...ranges));
  return {
    buckets,
    count,
    range: Math.max(...ranges),
    axis,
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
  };
}

function splitBox(box) {
  const axis = box.axis;
  const sorted = [...box.buckets].sort((x, y) =>
    axis === 0 ? x.r - y.r : axis === 1 ? x.g - y.g : x.b - y.b);

  // Cut at the bucket that leaves the two halves closest in size. A plain
  // median cut can put the whole cut at one end when a single bucket holds
  // most of the pixels, which would leave an empty half.
  let bestCut = 1;
  let bestDifference = Infinity;
  let running = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    running += sorted[i].count;
    const difference = Math.abs(running - (box.count - running));
    if (difference < bestDifference) {
      bestDifference = difference;
      bestCut = i + 1;
    }
  }

  return [makeBox(sorted.slice(0, bestCut)), makeBox(sorted.slice(bestCut))];
}

/** Encodes 8-bit RGB (three bytes per pixel) as a PNG, with no filtering. */
export function encodeTruecolorPNG(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Encodes 8-bit indexed RGB as a PNG with an adaptive filter per scanline. */
export function encodeIndexedPNG(width, height, palette, indices) {
  const plte = Buffer.alloc(palette.length * 3);
  palette.forEach(([r, g, b], i) => {
    plte[i * 3] = r;
    plte[i * 3 + 1] = g;
    plte[i * 3 + 2] = b;
  });

  const stride = width;
  const raw = Buffer.alloc(height * (stride + 1));
  const current = Buffer.alloc(stride);
  const previous = Buffer.alloc(stride);
  const candidate = Buffer.alloc(stride);

  for (let y = 0; y < height; y++) {
    indices.copy(current, 0, y * stride, (y + 1) * stride);

    let bestFilter = 0;
    let bestScore = Infinity;
    let bestLine = null;

    for (let filter = 0; filter <= 4; filter++) {
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const a = x >= 1 ? current[x - 1] : 0;
        const b = previous[x];
        const c = x >= 1 ? previous[x - 1] : 0;
        let value;
        switch (filter) {
          case 0: value = current[x]; break;
          case 1: value = current[x] - a; break;
          case 2: value = current[x] - b; break;
          case 3: value = current[x] - ((a + b) >> 1); break;
          default: value = current[x] - paeth(a, b, c); break;
        }
        value &= 0xff;
        candidate[x] = value;
        score += value < 128 ? value : 256 - value;
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = filter;
        bestLine = Buffer.from(candidate);
      }
    }

    raw[y * (stride + 1)] = bestFilter;
    bestLine.copy(raw, y * (stride + 1) + 1);
    current.copy(previous);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 3;   // colour type: indexed
  ihdr[10] = 0;  // compression
  ihdr[11] = 0;  // filter
  ihdr[12] = 0;  // interlace

  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("PLTE", plte),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
