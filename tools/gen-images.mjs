// Generates the illustrations used by news.html with MiniMax image-01.
//
// The API key is read from process.env.MINIMAX_API_KEY and is only ever sent
// in an Authorization header. It is never printed, logged or written to disk.
//
//   node tools/gen-images.mjs
//
// An illustration whose file is already in assets/ is left alone, so the
// script can be re-run after adding an entry to SPECS without spending more
// of the weekly image allowance.

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = join(ROOT, "assets");

const API_URL = "https://api.minimax.io/v1/image_generation";
const MODEL = "image-01";

// Every prompt asks for a scene that can stand for the event without showing
// real people, real photographs or any lettering in the picture itself.
const SPECS = [
  {
    name: "lead-nvidia",
    file: "lead-nvidia.jpg",
    aspect_ratio: "3:4",
    prompt:
      "The interior of a modern data centre at night, long rows of tall server racks receding into the distance, small blue and white status lights, polished dark floor, cold air, one empty aisle, no people, no lettering, no signage, no logos, documentary photograph, 35mm film grain, natural low light, imperfect off-centre composition",
  },
  {
    name: "hormuz-tanker",
    file: "hormuz-tanker.jpg",
    aspect_ratio: "16:9",
    prompt:
      "A large ocean-going crude oil tanker seen broadside on open sea at dusk, long flat tank deck, white superstructure and funnel at the stern, dark hull, a long wake trailing behind, distant low headland on the horizon, warm hazy sky, no people on deck, no flags, no lettering, no logos, long lens documentary photograph, 35mm film grain, natural light",
  },
  {
    name: "us-capitol",
    file: "us-capitol.jpg",
    aspect_ratio: "16:9",
    prompt:
      "The interior of an empty parliamentary debating chamber in the evening, curved rows of wooden desks and green leather seats, warm lamps above, tall windows with the last dusk light coming through, no people, no lettering, no signage, no logos, 35mm photograph, natural light, film grain, imperfect off-centre viewpoint",
  },
  {
    name: "nepal-floods",
    file: "nepal-floods.jpg",
    aspect_ratio: "16:9",
    prompt:
      "A wide brown floodwater river in a Himalayan valley, muddy water washing around half-submerged houses on the bank, green terraced hillsides behind, grey overcast monsoon light, no people, no lettering, no logos, documentary photograph, 35mm film grain, natural light",
  },
  {
    name: "madrid-court",
    file: "madrid-court.jpg",
    aspect_ratio: "16:9",
    prompt:
      "A grand neoclassical courthouse facade in Madrid, tall stone columns and a broad flight of steps, an empty stone plaza, bright winter morning light, no people, no lettering, no signage, no flags, no logos, documentary photograph, 35mm film grain, natural light",
  },
  {
    name: "tajikistan",
    file: "tajikistan.jpg",
    aspect_ratio: "16:9",
    prompt:
      "A small Central Asian mountain town at dawn, low whitewashed houses, a mosque with a turquoise dome and a minaret, snow-capped peaks rising behind, warm first light on the walls, no people, no lettering, no logos, documentary photograph, 35mm film grain, natural light",
  },
  {
    // Kept from the first draft: a refinery at night for the drone attacks on
    // the Perm and Novoshakhtinsk refineries.
    name: "perm-refinery",
    file: "perm-refinery.jpg",
    aspect_ratio: "16:9",
    prompt:
      "A sprawling oil refinery at night seen from a distance, one tank farm glowing orange with fire, black smoke drifting sideways, pipe racks and a flare stack in silhouette against a cold blue night sky, no people, no lettering, no logos, documentary photograph, 35mm film grain, natural light, raw and gritty",
  },
];

function manifestPath() {
  return join(ASSETS, "manifest.json");
}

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
      aspect_ratio: spec.aspect_ratio,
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
  const manifest = {};

  for (const spec of SPECS) {
    const existing = join(ASSETS, spec.file);
    if (existsSync(existing)) {
      const size = readFileSync(existing).length;
      manifest[spec.name] = { file: spec.file, bytes: size };
      console.log(`${spec.name}: assets/${spec.file} already present (${size} bytes), skipped`);
      continue;
    }
    const { file, bytes } = await generate(spec, key);
    manifest[spec.name] = { file, bytes };
    console.log(`${spec.name}: wrote assets/${file} (${bytes} bytes)`);
  }

  writeFileSync(manifestPath(), `${JSON.stringify(manifest, null, 2)}\n`);
}

await main();
