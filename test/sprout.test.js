import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { SproutError } from "../src/errors.js";
import { run } from "../src/interpreter.js";
import { tokenize } from "../src/lexer.js";
import { parse } from "../src/parser.js";
import { bounds, toSvg } from "../src/svg.js";

/** Evaluate an expression by growing a stem of that length. */
const evaluate = (code) => 0 - run(`grow ${code}`)[0].y2;
const errorOf = (code, options) => {
  try {
    run(code, options);
  } catch (error) {
    assert.ok(error instanceof SproutError, `expected a SproutError, got ${error}`);
    return error;
  }
  throw new assert.AssertionError({ message: "expected the program to fail" });
};

test("tokens carry their line and column", () => {
  const tokens = tokenize("# hi\n  grow 10");
  assert.deepEqual(tokens.map((t) => [t.text, t.line, t.col]).slice(0, 2), [["grow", 2, 3], ["10", 2, 8]]);
});

test("arithmetic follows normal precedence and associativity", () => {
  assert.equal(evaluate("1 + 2 * 3"), 7);
  assert.equal(evaluate("(1 + 2) * 3"), 9);
  assert.equal(evaluate("10 - 4 - 3"), 3);
  assert.equal(evaluate("10 - -2"), 12);
  assert.equal(evaluate("17 % 5"), 2);
});

test("logic returns 1 or 0 and skips work it does not need", () => {
  assert.equal(evaluate("not 1 == 2"), 1);
  assert.equal(evaluate("1 < 2 and 3 < 2"), 0);
  assert.equal(evaluate("1 or 1 / 0"), 1);
});

test("grow moves up at angle 0 and right after turning 90", () => {
  const [up, right] = run("grow 10 turn 90 grow 5");
  assert.equal(up.y2, -10);
  assert.ok(Math.abs(right.x2 - 5) < 1e-9);
});

test("branch puts the pen back, even when stop leaves it early", () => {
  const shapes = run("plant p() { branch { grow 10 stop } } p() grow 3");
  assert.equal(shapes[1].y1, 0);
  assert.equal(shapes[1].y2, -3);
});

test("stop only leaves the current plant", () => {
  assert.equal(run("plant a() { stop grow 1 } a() grow 2").length, 1);
});

test("plants cannot see each other's variables", () => {
  assert.match(errorOf("plant p() { grow size } let size = 4 p()").message, /don't know "size"/);
});

test("the same seed grows the same plant", () => {
  const code = "grow random(1, 100)";
  assert.deepEqual(run(code, { seed: 7 }), run(code, { seed: 7 }));
  assert.notDeepEqual(run(code, { seed: 7 }), run(code, { seed: 8 }));
});

test("mistakes point at the right place and suggest a fix", () => {
  const source = "let size = 4\ngrow sise";
  const error = errorOf(source);
  assert.equal(error.line, 2);
  assert.equal(error.col, 6);
  assert.equal(error.hint, 'Did you mean "size"?');
  assert.match(error.format(source), /2 \| grow sise\n {9}\^/);
});

test("runaway programs stop with a clear error", () => {
  assert.match(errorOf("plant p() { p() } p()").message, /keeps calling itself/);
  assert.match(errorOf("repeat 1000000000 { turn 1 }").message, /never stops growing/);
  assert.match(errorOf("repeat 100 { grow 1 }", { maxShapes: 10 }).message, /more than 10 parts/);
});

test("bad programs are rejected", () => {
  assert.match(errorOf("branch { grow 1").message, /never closed/);
  assert.match(errorOf("grow 1 / 0").message, /usable number/);
  assert.match(errorOf("plant grow() { stop }").message, /already a command/);
  assert.match(errorOf("color 5").message, /needs a color/);
  assert.match(errorOf("grow toString(1)").message, /no function/);
  assert.match(errorOf("plant p(a) { grow a } p()").message, /needs 1 value/);
  assert.match(errorOf(`grow ${"(".repeat(5000)}`).message, /nested too deeply/);
});

test("else if chains parse", () => {
  assert.equal(parse("if 1 { grow 1 } else if 2 { grow 2 } else { grow 3 }").body[0].otherwise[0].type, "if");
});

test("an empty program still renders", () => {
  assert.equal(bounds(run("")).width, 100);
  assert.match(toSvg([]), /^<svg/);
});

for (const file of readdirSync(new URL("../examples/", import.meta.url))) {
  test(`example ${file} grows for many seeds`, () => {
    const source = readFileSync(new URL(`../examples/${file}`, import.meta.url), "utf8");
    for (let seed = 1; seed <= 25; seed++) assert.ok(run(source, { seed }).length > 10);
  });
}
