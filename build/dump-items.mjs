import { readFileSync } from "node:fs";

const data = JSON.parse(readFileSync("data/day.json", "utf8"));
const all = [...data.cards, ...data.briefs];
const counts = {};
for (const item of all) counts[item.region] = (counts[item.region] ?? 0) + 1;

console.log("total", all.length, JSON.stringify(counts));
for (const item of all) {
  console.log(
    `${item.n}. ${item.region} | ${item.place} | ${item.field} | ${item.status} | ${item.source}\n` +
    `   H: ${item.headline}\n   F: ${item.fact}\n   U: ${item.url}`);
}
