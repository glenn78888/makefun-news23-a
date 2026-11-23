// Generates the illustrations used by news.html with MiniMax image-01.
//
// The API key is read from process.env.MINIMAX_API_KEY and is only ever sent
// in an Authorization header. It is never printed, logged or written to disk.
//
//   node tools/gen-images.mjs
//
// Images that already exist in assets/ are left alone, so the script can be
// re-run after adding a new entry to SPECS.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
    name: "lead-cop31",
    aspect_ratio: "3:4",
    prompt:
      "Empty modern conference centre on a Mediterranean seafront at blue hour, long glass facade reflecting a deep blue dusk sky, low mountains on the horizon behind the bay, a few palm trees, wide empty plaza in front, no people anywhere, no text, no signage, no flags, no logos, documentary photojournalism, 35mm film grain, natural available light, slightly off-centre imperfect composition, muted colours",
  },
  {
    name: "hormuz-tanker",
    aspect_ratio: "16:9",
    prompt:
      "A large crude oil tanker moving slowly through a narrow sea strait at dusk, dark wake trailing across the water, hazy orange and grey sky, distant rocky headlands on both sides, no people on deck, no flags, no text, no logos, long lens documentary photograph, 35mm film grain, natural low light, imperfect asymmetric framing",
  },
  {
    name: "perm-refinery",
    aspect_ratio: "16:9",
    prompt:
      "A sprawling oil refinery at night seen from a distance, one tank farm glowing orange with fire, black smoke drifting sideways, pipe racks and a flare stack in silhouette against a cold blue night sky, no people, no text, no logos, documentary photograph, 35mm film grain, natural light, raw and gritty",
  },
  {
    name: "khartoum-dust",
    aspect_ratio: "16:9",
    prompt:
      "Wide view of a low-rise city on a dusty riverbank at dusk, flat ochre haze hanging in the air, drifting smoke from a distant fire, acacia trees and an empty road in the foreground, no people, no text, no logos, documentary photograph, 35mm film grain, natural light, imperfect off-balance composition",
  },
];

function manifestPath() {
  return join(ASSETS, "manifest.json");
}

function readManifest() {
  const p = manifestPath();
  if (!existsSync(p)) return {};
  return JSON.parse(readFileSync(p, "utf8"));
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

  const file = `${spec.name}.${isJpeg ? "jpg" : "png"}`;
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
  const manifest = readManifest();

  for (const spec of SPECS) {
    const existing = manifest[spec.name];
    if (existing && existsSync(join(ASSETS, existing.file))) {
      console.log(`${spec.name}: already present, skipped`);
      continue;
    }
    const { file, bytes } = await generate(spec, key);
    manifest[spec.name] = { file, bytes };
    console.log(`${spec.name}: wrote assets/${file} (${bytes} bytes)`);
  }

  writeFileSync(manifestPath(), `${JSON.stringify(manifest, null, 2)}\n`);
}

await main();
