#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { SproutError } from "./src/errors.js";
import { run } from "./src/interpreter.js";
import { toSvg } from "./src/svg.js";

const USAGE = "Usage: node cli.js <file.sprout> [--seed 1] [--out plant.svg]";

let source = "";
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { seed: { type: "string", default: "1" }, out: { type: "string" } },
  });
  const seed = Number(values.seed);
  if (positionals.length !== 1 || !Number.isInteger(seed)) throw new Error(USAGE);
  source = readFileSync(positionals[0], "utf8");
  const svg = toSvg(run(source, { seed }));
  if (values.out) writeFileSync(values.out, svg);
  else process.stdout.write(svg);
} catch (error) {
  console.error(error instanceof SproutError ? error.format(source) : error.message);
  process.exitCode = 1;
}
