import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const bytes = readFileSync("entry.png");
console.log("sha256", createHash("sha256").update(bytes).digest("hex"));
console.log("bytes", bytes.length);
console.log("header", [...bytes.subarray(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join(" "));
console.log("ihdr", bytes.readUInt32BE(16), "x", bytes.readUInt32BE(20));
