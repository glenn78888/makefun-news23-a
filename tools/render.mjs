// Renders the day's page.
//
//   node tools/render.mjs
//
// The page is a template (news.html) plus one data file (data/day.json); this
// script fills the template in, renders it with the Chrome that ships with
// macOS in headless mode, and re-encodes the screenshot as an indexed-colour
// PNG so the file stays well under 1 MiB. Every step is deterministic.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { decodePNG, encodeIndexedPNG, quantise } from "./png.mjs";
import { mapSvg } from "./map.mjs";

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

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const findChrome = () => {
  for (const candidate of CHROME_CANDIDATES) if (existsSync(candidate)) return candidate;
  throw new Error("no Chrome binary found");
};

function loadIcons() {
  const path = join(ASSETS, "icons.json");
  if (!existsSync(path)) return { sheets: [], unusable: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}

/** The glyph used when a generated icon cell cannot be used. */
function fallbackGlyph(item, colour) {
  const shapes = [
    "M8 30 C20 18, 30 42, 42 30 C54 18, 64 42, 76 30",
    "M42 10 C24 26, 60 34, 42 54 C34 44, 20 40, 42 10 Z",
    "M20 46 L42 12 L64 46 Z",
    "M42 12 A22 22 0 1 1 41.9 12 Z M42 24 A10 10 0 1 0 42.1 24 Z",
    "M42 8 L50 28 L70 28 L54 42 L61 62 L42 50 L23 62 L30 42 L14 28 L34 28 Z",
    "M14 20 L70 20 M14 32 L70 32 M14 44 L70 44 M14 20 L14 44 M70 20 L70 44",
    "M14 44 C24 20, 60 20, 70 44",
    "M42 10 L42 54 M20 26 L64 26 M26 18 L58 46 M58 18 L26 46",
  ];
  const shape = shapes[item.n % shapes.length];
  return (
    `<svg class="glyph" viewBox="0 0 84 72" preserveAspectRatio="xMidYMid slice" ` +
    `xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="84" height="72" fill="${colour}"/>` +
    `<path d="${shape}" fill="none" stroke="#fdfaf2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

/** Builds the stylesheet rules that hold the generated icon sheets. */
function iconSheetStyles(sheets) {
  return sheets
    .map((sheet, index) => {
      const bytes = readFileSync(join(ASSETS, sheet.file));
      const mime = sheet.file.endsWith(".png") ? "image/png" : "image/jpeg";
      return `--sheet${index}:url(data:${mime};base64,${bytes.toString("base64")});`;
    })
    .join("\n");
}

// The crop boxes of the generated icon sheets, in sheet pixels. The sheets are
// 1024x1024; each entry names the sheet it comes from and the rectangle that
// holds one flat scene.
const ICON_BOXES = {
  // sheet A: 4 columns of scenes over 5 rows
  aTug:      { src: 0, x: 70,  y: 60,  w: 180, h: 130 },
  aBoat:     { src: 0, x: 295, y: 75,  w: 180, h: 110 },
  aSunSea:   { src: 0, x: 530, y: 55,  w: 165, h: 115 },
  aVillage:  { src: 0, x: 740, y: 70,  w: 200, h: 110 },
  aTable:    { src: 0, x: 75,  y: 245, w: 180, h: 110 },
  aValley:   { src: 0, x: 300, y: 245, w: 200, h: 120 },
  aWaves:    { src: 0, x: 535, y: 265, w: 165, h: 105 },
  aTower:    { src: 0, x: 740, y: 240, w: 190, h: 120 },
  aBurst:    { src: 0, x: 70,  y: 430, w: 175, h: 115 },
  aCranes:   { src: 0, x: 295, y: 435, w: 190, h: 110 },
  aBridge:   { src: 0, x: 530, y: 430, w: 195, h: 115 },
  aDome:     { src: 0, x: 740, y: 430, w: 185, h: 120 },
  aCapitol:  { src: 0, x: 75,  y: 635, w: 185, h: 115 },
  aDomeTree: { src: 0, x: 295, y: 635, w: 190, h: 115 },
  aGoldDome: { src: 0, x: 530, y: 630, w: 185, h: 120 },
  aCraneShip:{ src: 0, x: 740, y: 625, w: 200, h: 120 },
  aCargo:    { src: 0, x: 70,  y: 830, w: 185, h: 125 },
  aBarge:    { src: 0, x: 300, y: 855, w: 190, h: 95 },
  // sheet B: 5 columns of scenes over 4 rows
  bHouse:    { src: 1, x: 95,  y: 85,  w: 115, h: 180 },
  bTowers:   { src: 1, x: 455, y: 100, w: 120, h: 165 },
  bDomeCrane:{ src: 1, x: 620, y: 90,  w: 120, h: 175 },
  bBuildings:{ src: 1, x: 795, y: 120, w: 120, h: 145 },
  bExplosion:{ src: 1, x: 95,  y: 320, w: 115, h: 150 },
  bDomeFlag: { src: 1, x: 265, y: 320, w: 115, h: 150 },
  bSail:     { src: 1, x: 440, y: 320, w: 130, h: 155 },
  bPalmHouse:{ src: 1, x: 620, y: 320, w: 120, h: 150 },
  bTrees:    { src: 1, x: 790, y: 320, w: 125, h: 150 },
  bShell:    { src: 1, x: 95,  y: 540, w: 120, h: 150 },
  bHut:      { src: 1, x: 255, y: 540, w: 120, h: 150 },
  bTower:    { src: 1, x: 440, y: 540, w: 120, h: 150 },
  bSunTrees: { src: 1, x: 630, y: 540, w: 115, h: 145 },
  bDish:     { src: 1, x: 800, y: 540, w: 120, h: 150 },
  bSea:      { src: 1, x: 95,  y: 760, w: 120, h: 150 },
  bGlobe:    { src: 1, x: 255, y: 755, w: 125, h: 160 },
  bPlinth:   { src: 1, x: 440, y: 760, w: 120, h: 150 },
  bFlame:    { src: 1, x: 630, y: 755, w: 120, h: 160 },
  bHouseFig: { src: 1, x: 800, y: 775, w: 120, h: 130 },
  // sheet C: four scenes in a 2 by 2 grid
  cRack:     { src: 2, x: 95,  y: 105, w: 300, h: 320 },
  cBars:     { src: 2, x: 615, y: 135, w: 300, h: 275 },
  cRefinery: { src: 2, x: 95,  y: 590, w: 300, h: 320 },
  cCabinet:  { src: 2, x: 635, y: 640, w: 265, h: 270 },
};

// Which crop each (sheet, cell) pair of the data file points at.
const ICON_CELLS = {
  0: { 0: ICON_BOXES.cRack, 1: ICON_BOXES.aBoat, 2: ICON_BOXES.cRefinery, 4: ICON_BOXES.aTable,
       5: ICON_BOXES.aValley, 6: ICON_BOXES.cCabinet, 7: ICON_BOXES.aCapitol,
       9: ICON_BOXES.cBars, 10: ICON_BOXES.aCranes, 11: ICON_BOXES.aBurst },
  1: { 1: ICON_BOXES.bHut, 2: ICON_BOXES.bExplosion, 3: ICON_BOXES.aTower, 5: ICON_BOXES.aCranes,
       6: ICON_BOXES.aSunSea, 7: ICON_BOXES.bDomeFlag },
};

function cardHtml(item, region, tileW, tileH, icons) {
  const colour = region.color;
  const box = item.icon ? ICON_CELLS[item.icon.sheet]?.[item.icon.cell] : undefined;
  const sheetIndex = box ? box.src : null;

  let tile_;
  if (!box || !icons.sheets[sheetIndex]) {
    tile_ = `<div class="ic">${fallbackGlyph(item, colour)}</div>`;
  } else {
    const scale = Math.min(tileW / box.w, tileH / box.h);
    const drawn = 1024 * scale;
    const offsetX = -box.x * scale + (tileW - box.w * scale) / 2;
    const offsetY = -box.y * scale + (tileH - box.h * scale) / 2;
    const style =
      `background-image:var(--sheet${sheetIndex});` +
      `background-size:${drawn.toFixed(1)}px ${drawn.toFixed(1)}px;` +
      `background-position:${offsetX.toFixed(1)}px ${offsetY.toFixed(1)}px;`;
    tile_ = `<div class="ic" style="${style}"></div>`;
  }

  const place = item.big
    ? `<div class="place">${escapeHtml(item.place)}</div>`
    : "";

  return (
    `<article class="card ${item.big ? "big" : "small"}" style="--c:${colour}">` +
    `<div class="icon">${tile_}` +
    `<div class="figure">${escapeHtml(item.figure)}</div>${place}` +
    `<span class="badge ${item.status}">${item.status}</span></div>` +
    `<div class="body">` +
    `<div class="tagline"><span>${escapeHtml(item.n)}. ${escapeHtml(item.place.toUpperCase())} · ${escapeHtml(item.field.toUpperCase())}</span></div>` +
    `<div class="head"><h3>${escapeHtml(item.headline)}</h3></div>` +
    `<p>${escapeHtml(item.fact)}</p>` +
    `<div class="srcrow">${escapeHtml(item.source)}</div>` +
    `</div></article>`
  );
}

function briefHtml(item, region) {
  // The section heading already carries the date, so only the outlet is shown.
  const outlet = String(item.source).split("·")[0].trim();
  return (
    `<div class="brief" style="--c:${region.color}">` +
    `<span class="n">${item.n}</span>` +
    `<span class="txt"><span class="place">${escapeHtml(item.place)}</span> — ${escapeHtml(item.headline)} ` +
    `<span class="src">· ${escapeHtml(outlet)}</span></span></div>`
  );
}

function buildHtml(data, icons) {
  const regionOf = Object.fromEntries(data.regions.map((r) => [r.id, r]));
  const all = [...data.cards, ...data.briefs];
  const counts = {};
  for (const item of all) counts[item.region] = (counts[item.region] ?? 0) + 1;

  const total = all.length;
  const regionTotal = data.regions.filter((r) => counts[r.id]).length;

  const subtitle = data.subtitle
    .map((s, i) =>
      (i ? `<span class="dot">●</span>` : "") +
      `<span style="color:${regionOf[s.region].color}">${escapeHtml(s.text)}</span>`)
    .join("");

  const timeline = data.timeline
    .map((point, i) => {
      const [hours, minutes] = point.time.split(":").map(Number);
      const fraction = (hours * 60 + minutes) / 1440;
      const up = i % 2 === 1;
      const colour = regionOf[point.region].color;
      const edge = i === 0 ? " first" : i === data.timeline.length - 1 ? " last" : "";
      return (
        `<div class="pin ${up ? "up" : "down"}${edge}" style="left:${(fraction * 100).toFixed(2)}%">` +
        `<div class="dot" style="background:${colour}"></div>` +
        `<div class="text">` +
        `<div class="time" style="color:${colour}">${point.time} UTC</div>` +
        `<div class="what">${escapeHtml(point.label)}</div>` +
        `<div class="src">${escapeHtml(point.note)}</div>` +
        `</div></div>`
      );
    })
    .join("");

  const ticks = [0, 6, 12, 18, 24]
    .map((hour) => {
      const fraction = (hour * 60) / 1440;
      return `<div class="tick" style="left:${(fraction * 100).toFixed(2)}%"></div>`;
    })
    .join("");

  const numbers = data.numbers
    .map((n) =>
      `<div class="num" style="--c:${regionOf[n.region].color}">` +
      `<div class="v">${escapeHtml(n.value)}</div><div class="l">${escapeHtml(n.label)}</div></div>`)
    .join("");

  const regions = data.regions
    .filter((r) => counts[r.id])
    .map((r) =>
      `<div class="region-chip" style="--c:${r.color}"><span>${r.name}</span><b>${counts[r.id]}</b></div>`)
    .join("");

  const big = data.cards.filter((c) => c.big);
  const small = data.cards.filter((c) => !c.big);
  const half = Math.ceil(small.length / 2);

  const bigCards = big
    .map((c) => cardHtml(c, regionOf[c.region], 76, 58, icons))
    .join("");
  const smallRow = (list) =>
    list.map((c) => cardHtml(c, regionOf[c.region], 50, 38, icons)).join("");

  const briefs = data.briefs;
  const perColumn = Math.ceil(briefs.length / 2);
  const briefColumns = [briefs.slice(0, perColumn), briefs.slice(perColumn)]
    .map((column) => `<div class="brief-col">${column.map((b) => briefHtml(b, regionOf[b.region])).join("")}</div>`)
    .join("");

  const map = mapSvg(all, Object.fromEntries(data.regions.map((r) => [r.id, r.color])));

  const excluded = data.excluded
    .map((e) => `${escapeHtml(e.text)} <b>(${escapeHtml(e.date)})</b>`)
    .join(" · ");

  const legendKeys = data.statuses
    .map((s) => `<span><b>${s.id}</b> = ${escapeHtml(s.text)}</span>`)
    .join("");

  const replacements = {
    KICKER: escapeHtml(data.meta.kicker),
    STRIP_NOTE: escapeHtml(
      `${total} STORIES · ${regionTotal} REGIONS · ALL FROM ${data.meta.dateStrip}`),
    DATE: escapeHtml(data.meta.date),
    SUBTITLE: subtitle,
    TIMELINE: ticks + timeline,
    NUMBERS: numbers,
    REGIONS: regions,
    BIG_CARDS: bigCards,
    SMALL_CARDS_1: smallRow(small.slice(0, half)),
    SMALL_CARDS_2: smallRow(small.slice(half)),
    MAP: map,
    BRIEFS: briefColumns,
    DATE_CHECK_1: escapeHtml(
      `Every item on this page happened, or was first reported, on 23 November 2026 (UTC) — ${total} of them, across ${regionTotal} regions.`),
    DATE_CHECK_2: `Deliberately excluded, because they belong to another date: ${excluded}`,
    LEGEND_KEYS: legendKeys,
    LEGEND_NOTE: escapeHtml(`${data.meta.legendNote}. ${data.meta.sourceNote}`),
  };

  let html = readFileSync(join(ROOT, "news.html"), "utf8");
  html = html.replace("</head>", `<style>:root{${iconSheetStyles(icons.sheets)}}</style>\n</head>`);
  for (const [key, value] of Object.entries(replacements)) {
    html = html.replaceAll(`{{${key}}}`, value);
  }
  return html;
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
  if (result.status !== 0) throw new Error(`chrome exited ${result.status}: ${result.stderr || ""}`);
  if (!existsSync(shotPath)) throw new Error(`chrome wrote no screenshot: ${result.stderr || ""}`);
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
    if (encoded.length <= SIZE_LIMIT) return { encoded, colors };
    if (!best) best = { encoded, colors };
  }
  return best;
}

/**
 * Runs the page in Chrome and checks it.
 *
 * Reports the height of the page and, for every card, whether its kicker
 * line, headline, fact and source each sit wholly inside the card and do not
 * overlap one another. Anything that fails is a hard error: no image is
 * written.
 */
function measure(chrome, htmlPath) {
  const probe = htmlPath.replace(/\.html$/, "-measure.html");
  const script =
    "<script>addEventListener('load',()=>{const p=document.querySelector('.page');" +
    "const o=[];for(const el of document.querySelectorAll('.page > *')){" +
    "o.push(Math.round(el.getBoundingClientRect().bottom));}" +
    "const probs=[];" +
    "const hit=(a,b)=>a.left<b.right-0.5&&b.left<a.right-0.5&&a.top<b.bottom-0.5&&b.top<a.bottom-0.5;" +
    "for(const card of document.querySelectorAll('.card')){" +
    "const n=(card.querySelector('.tagline span')||{}).textContent||card.textContent.slice(0,16);" +
    "const cr=card.getBoundingClientRect();" +
    "const parts=[['tag',card.querySelector('.tagline')],['head',card.querySelector('h3')]," +
    "['fact',card.querySelector('p')],['src',card.querySelector('.srcrow')]];const rects=[];" +
    "for(const part of parts){const el=part[1];const name=part[0];" +
    "if(!el){probs.push(n+': missing '+name);continue;}" +
    "const r=el.getBoundingClientRect();" +
    "if(r.height<1){probs.push(n+': empty '+name);continue;}" +
    "if(r.top<cr.top-0.6||r.bottom>cr.bottom+0.6||r.left<cr.left-0.6||r.right>cr.right+0.6){" +
    "probs.push(n+': '+name+' outside the card');}" +
    "if(name==='src'&&!el.textContent.trim()){probs.push(n+': no source');}" +
    "if(name==='tag'&&el.scrollWidth>el.clientWidth+1){probs.push(n+': the tag line is truncated');}" +
    "const lh=parseFloat(getComputedStyle(el).lineHeight)||10;" +
    "if(name==='head'&&r.height>2.5*lh){probs.push(n+': the headline runs to more than two lines');}" +
    "if(name==='fact'&&r.height>2.5*lh){probs.push(n+': the fact runs to more than two lines');}" +
    "rects.push([name,r]);}" +
    "for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){" +
    "if(hit(rects[i][1],rects[j][1])){probs.push(n+': '+rects[i][0]+' overlaps '+rects[j][0]);}}}" +
    "const clipped=[];for(const el of document.querySelectorAll('.brief,.num,.datecheck,.legend')){" +
    "if(el.scrollHeight>el.clientHeight+1){clipped.push(el.className);}}" +
    "document.title='MEASURE '+(p.scrollHeight)+' '+o.join(',')+' PROB:'+probs.join('|')+' CLIP:'+clipped.join('|');});</script>";
  writeFileSync(probe, readFileSync(htmlPath, "utf8").replace("</body>", `${script}</body>`));

  const result = spawnSync(chrome, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
    "--window-size=1024,1024", "--virtual-time-budget=3000", "--dump-dom",
    `file://${probe}`,
  ], { encoding: "utf8" });

  const match = /<title>MEASURE ([^<]*)<\/title>/.exec(result.stdout || "");
  if (!match) return { metrics: "unknown", problems: ["the page did not report its layout"] };

  const metrics = match[1];
  const problems = [];
  const problemPart = /PROB:(.*?) CLIP:/.exec(metrics);
  if (problemPart && problemPart[1].trim()) problems.push(...problemPart[1].split("|"));
  const clipPart = /CLIP:(.*)$/.exec(metrics);
  if (clipPart && clipPart[1].trim()) problems.push(...clipPart[1].split("|").map((c) => `clipped ${c}`));
  const height = Number(/^MEASURE (\d+)/.exec(metrics)?.[1] ?? 0);
  if (height > 1024) problems.push(`the page is ${height} px tall, over the 1024 px frame`);

  return { metrics, problems };
}

function main() {
  mkdirSync(BUILD, { recursive: true });

  const data = JSON.parse(readFileSync(join(ROOT, "data", "day.json"), "utf8"));
  const icons = loadIcons();

  const html = buildHtml(data, icons);
  const htmlPath = join(BUILD, "news.html");
  writeFileSync(htmlPath, html);

  const check = measure(findChrome(), htmlPath);
  console.log(`layout: ${check.metrics}`);
  if (check.problems.length) {
    throw new Error(`the page does not fit: ${check.problems.join("; ")}`);
  }

  const shotPath = join(BUILD, "shot.png");
  if (existsSync(shotPath)) unlinkSync(shotPath);
  renderScreenshot(findChrome(), htmlPath, shotPath);

  const { encoded, colors } = encodeWithinLimit(readFileSync(shotPath));
  writeFileSync(OUT, encoded);

  const total = data.cards.length + data.briefs.length;
  console.log(`entry.png: 1024x1024, ${colors} colours, ${encoded.length} bytes, ${total} stories`);
}

main();
