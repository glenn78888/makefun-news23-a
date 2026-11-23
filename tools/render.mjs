// Renders news.html into the entry image.
//
//   node tools/render.mjs
//
// The page is rendered with the Chrome that ships with macOS, in headless
// mode, and the screenshot is then re-encoded as an indexed-colour PNG so
// that the file fits under 1 MiB. Every step is deterministic.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { decodePNG, encodeIndexedPNG, quantise } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = join(ROOT, "build");
const ASSETS = join(ROOT, "assets");
const OUT = join(ROOT, "entry.png");

const SIZE_LIMIT = 1048576;
const PALETTE_SIZES = [256, 224, 192, 160, 128, 96, 64, 48];

const CHROME_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("no Chrome binary found");
}

function loadManifest() {
  const path = join(ASSETS, "manifest.json");
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Puts an <img> into every .ph box that names an illustration we have. */
function inlineIllustrations(html, manifest) {
  return html.replace(
    /<div class="([^"]*)" data-img="([^"]+)"><\/div>/g,
    (_match, classes, name) => {
      const entry = manifest[name];
      if (!entry || !existsSync(join(ASSETS, entry.file))) {
        return `<div class="${classes} pending"></div>`;
      }
      const bytes = readFileSync(join(ASSETS, entry.file));
      const mime = entry.file.endsWith(".png") ? "image/png" : "image/jpeg";
      return `<div class="${classes}"><img src="data:${mime};base64,${bytes.toString("base64")}" alt=""></div>`;
    },
  );
}

function renderScreenshot(chrome, htmlPath, shotPath) {
  const profile = mkdtempSync(join(tmpdir(), "makefun-chrome-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1024,1024",
    "--virtual-time-budget=4000",
    `--user-data-dir=${profile}`,
    `--screenshot=${shotPath}`,
    `file://${htmlPath}`,
  ];

  const result = spawnSync(chrome, args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`chrome exited ${result.status}: ${result.stderr || ""}`);
  }
  if (!existsSync(shotPath)) {
    throw new Error(`chrome wrote no screenshot: ${result.stderr || ""}`);
  }
}

function encodeWithinLimit(png) {
  const { width, height, rgb } = decodePNG(png);
  if (width !== 1024 || height !== 1024) {
    throw new Error(`screenshot is ${width}x${height}, expected 1024x1024`);
  }

  let best = null;
  for (const colors of PALETTE_SIZES) {
    const { palette, indices } = quantise(rgb, width, height, colors);
    const encoded = encodeIndexedPNG(width, height, palette, indices);
    if (encoded.length <= SIZE_LIMIT) {
      best = { encoded, colors };
      break;
    }
    if (!best) best = { encoded, colors };
  }

  return { ...best, width, height };
}

function main() {
  mkdirSync(BUILD, { recursive: true });

  const manifest = loadManifest();
  const html = inlineIllustrations(readFileSync(join(ROOT, "news.html"), "utf8"), manifest);
  const htmlPath = join(BUILD, "news.html");
  writeFileSync(htmlPath, html);

  const shotPath = join(BUILD, "shot.png");
  if (existsSync(shotPath)) rmFile(shotPath);
  renderScreenshot(findChrome(), htmlPath, shotPath);

  const { encoded, colors, width, height } = encodeWithinLimit(readFileSync(shotPath));
  writeFileSync(OUT, encoded);

  const missing = [...html.matchAll(/<div class="ph pending"><\/div>/g)].length;
  console.log(`entry.png: ${width}x${height}, ${colors} colours, ${encoded.length} bytes`);
  console.log(`illustrations used: ${Object.keys(manifest).length}, placeholders left: ${missing}`);
}

function rmFile(path) {
  try {
    unlinkSync(path);
  } catch {
    // nothing to remove
  }
}

main();
