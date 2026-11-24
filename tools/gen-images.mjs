// Generates the flat vector icon sheets used by the card headers.
//
// The API key is read from process.env.MINIMAX_API_KEY and is only ever sent
// in an Authorization header. It is never printed, logged or written to disk.
//
//   node tools/gen-images.mjs
//
// Each sheet is one 1024x1024 image holding a 4x4 grid of small flat vector
// scenes; the renderer crops the cells it wants. A sheet whose file already
// exists is left alone, so the script can be re-run without spending more of
// the weekly image allowance.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");

const API_URL = "https://api.minimax.io/v1/image_generation";
const MODEL = "image-01";

const STYLE =
  "a 4 by 4 grid of sixteen small flat vector illustrations on a plain cream " +
  "background, one simple scene per cell, drawn with flat geometric shapes and a " +
  "limited palette of deep teal, ochre, brick red, sand and off-white, thin clean " +
  "outlines, no gradients, no shading, no texture, no text, no letters, no " +
  "numbers, no logos, no people, no faces, editorial infographic icon style. ";

const SPECS = [
  {
    name: "sheet-a",
    file: "icons-a.jpg",
    prompt:
      STYLE +
      "Top row: a data centre aisle of server racks; an oil tanker on the open sea; " +
      "an oil refinery at night with one orange flame; a parliament chamber with curved " +
      "rows of empty seats. Second row: a long conference table with empty chairs; " +
      "a wide brown flood river with half-submerged houses; a padlocked server cabinet; " +
      "a neoclassical courthouse with tall columns. Third row: a hillside town of white " +
      "houses with a domed mosque; a row of rising solid bars like a market chart; a " +
      "cargo port with cranes; an earthquake cracking a row of city blocks. Fourth row: " +
      "a rocket standing on a launch pad; a tanker truck on a road; a barn beside a " +
      "grain field; a round clock without any numbers beside a weather radar swirl.",
  },
  {
    name: "sheet-b",
    file: "icons-b.jpg",
    prompt:
      STYLE +
      "Top row: a small police station building with a lamp above the door; an " +
      "explosion burst over low rooftops; an ambulance parked outside a building; a " +
      "fishing boat with nets on deck. Second row: a harbour with a moored ship and " +
      "cranes; a spiral cyclone over a small island; a domed conference hall with wide " +
      "steps; a rugby ball on grass. Third row: a football stadium seen from above; " +
      "a ballot box with a plain slot; a hospital ward with simple beds; a school " +
      "building. Fourth row: a satellite above a curved Earth; a judge's gavel on a " +
      "block; a grain field with a single tree; a radio telescope dish pointing at " +
      "the sky.",
  },
  {
    name: "sheet-c",
    file: "icons-c.jpg",
    prompt:
      "Four small flat vector illustrations in a 2 by 2 grid on a plain cream background, " +
      "one simple scene per cell, drawn with flat geometric shapes and a limited palette of " +
      "deep teal, ochre, brick red, sand and off-white, thin clean outlines, no gradients, " +
      "no shading, no text, no letters, no numbers, no logos, no people, no faces, editorial " +
      "infographic icon style. Top left: a row of server racks in a data centre aisle. " +
      "Top right: a simple bar chart of rising solid bars on a plain background. " +
      "Bottom left: an oil refinery at night, a flare stack and one orange flame. " +
      "Bottom right: a padlocked tall computer cabinet.",
  },
];

async function generate(spec, key) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: MODEL,
      prompt: spec.prompt,
      aspect_ratio: "1:1",
      response_format: "base64",
      n: 1,
    }),
  });

  const body = await res.json().catch(() => null);
  // Only the status code and the base_resp are reported; nothing else.
  console.log(`${spec.name}: HTTP ${res.status} base_resp=${JSON.stringify(body?.base_resp ?? null)}`);

  if (!res.ok || !body?.data?.image_base64?.[0]) {
    throw new Error(`${spec.name}: image generation failed (HTTP ${res.status})`);
  }

  const bytes = Buffer.from(body.data.image_base64[0], "base64");
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (!isJpeg && !isPng) throw new Error(`${spec.name}: unrecognised image format`);

  const file = isJpeg ? spec.file.replace(/\.png$/, ".jpg") : spec.file.replace(/\.jpg$/, ".png");
  writeFileSync(join(ASSETS, file), bytes);
  return { file, bytes: bytes.length };
}

async function main() {
  const key = process.env.MINIMAX_API_KEY;
  if (!key) {
    console.error("MINIMAX_API_KEY is not set; nothing to do.");
    process.exitCode = 1;
    return;
  }

  mkdirSync(ASSETS, { recursive: true });
  const sheets = [];

  for (const spec of SPECS) {
    const path = join(ASSETS, spec.file);
    if (existsSync(path)) {
      const size = readFileSync(path).length;
      sheets.push({ name: spec.name, file: spec.file });
      console.log(`${spec.name}: assets/${spec.file} already present (${size} bytes), skipped`);
      continue;
    }
    const { file, bytes } = await generate(spec, key);
    sheets.push({ name: spec.name, file });
    console.log(`${spec.name}: wrote assets/${file} (${bytes} bytes)`);
  }

  // The cells that turned out unusable are listed here and drawn in code.
  const manifestPath = join(ASSETS, "icons.json");
  const manifest = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, "utf8"))
    : { sheets, unusable: [] };
  manifest.sheets = sheets;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

await main();
