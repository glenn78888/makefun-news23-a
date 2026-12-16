// Runs the repository entrypoint with the output directory set, so the two
// runs can be compared without a shell that accepts an environment prefix.
//
//   node build/run-entry.mjs out
//   node build/run-entry.mjs out2

process.env.MAKEFUN_OUTPUT_DIR = process.argv[2] ?? "out";
await import("../main.ts");
