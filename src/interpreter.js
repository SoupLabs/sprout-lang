import { SproutError, suggest } from "./errors.js";
import { COMMANDS } from "./lexer.js";
import { parse } from "./parser.js";

const RADIANS = Math.PI / 180;

export const FUNCTIONS = {
  random: { arity: 2, run: ([low, high], rng) => low + rng() * (high - low) },
  sin: { arity: 1, run: ([degrees]) => Math.sin(degrees * RADIANS) },
  cos: { arity: 1, run: ([degrees]) => Math.cos(degrees * RADIANS) },
  sqrt: { arity: 1, run: ([x]) => Math.sqrt(x) },
  abs: { arity: 1, run: ([x]) => Math.abs(x) },
  floor: { arity: 1, run: ([x]) => Math.floor(x) },
  min: { arity: 2, run: ([a, b]) => Math.min(a, b) },
  max: { arity: 2, run: ([a, b]) => Math.max(a, b) },
};

/** Small seeded generator (mulberry32), so a seed always grows the same plant. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Unwinds the JavaScript stack back to the plant that said "stop". */
class StopSignal {}

/**
 * Run a program and return the shapes it drew.
 * Each shape has a `depth`: how far along the stem it grew. Renderers use it
 * to animate growth from the root outwards.
 */
export function run(source, { seed = 1, maxSteps = 400_000, maxShapes = 40_000, maxCalls = 400 } = {}) {
  const program = parse(source);
  const rng = seededRandom(seed);
  const shapes = [];
  let steps = 0;
  let calls = 0;
  let pen = { x: 0, y: 0, angle: 0, width: 3, color: "#3a7d44", depth: 0 };

  const fail = (node, message, hint) => {
    throw new SproutError(message, node.line, node.col, hint);
  };
  const tick = (node) => {
    if (++steps > maxSteps) fail(node, "This plant never stops growing", "Check that every recursive plant reaches a stop.");
  };
  const add = (node, shape) => {
    if (shapes.length >= maxShapes) fail(node, `This plant has more than ${maxShapes} parts`, "Try stopping the recursion sooner.");
    shapes.push({ ...shape, color: pen.color, depth: pen.depth });
  };

  function evaluate(node, scope) {
    tick(node);
    const value = compute(node, scope);
    if (!Number.isFinite(value)) fail(node, "This calculation does not give a usable number", "Look for a division by zero.");
    return value;
  }

  function compute(node, scope) {
    switch (node.type) {
      case "number":
        return node.value;
      case "variable":
        if (!scope.has(node.name)) fail(node, `I don't know "${node.name}"`, suggest(node.name, scope.keys()));
        return scope.get(node.name);
      case "negate":
        return -evaluate(node.value, scope);
      case "not":
        return evaluate(node.value, scope) === 0 ? 1 : 0;
      case "function": {
        const fn = Object.hasOwn(FUNCTIONS, node.name) ? FUNCTIONS[node.name] : null;
        if (!fn) fail(node, `There is no function called "${node.name}"`, suggest(node.name, Object.keys(FUNCTIONS)));
        checkCount(node, node.name, fn.arity, node.args.length);
        return fn.run(node.args.map((arg) => evaluate(arg, scope)), rng);
      }
      default:
        return binary(node, scope);
    }
  }

  function binary(node, scope) {
    const left = evaluate(node.left, scope);
    // "and" and "or" skip the right side when the left already decides the answer.
    if (node.op === "and") return left !== 0 && evaluate(node.right, scope) !== 0 ? 1 : 0;
    if (node.op === "or") return left !== 0 || evaluate(node.right, scope) !== 0 ? 1 : 0;
    const right = evaluate(node.right, scope);
    switch (node.op) {
      case "+": return left + right;
      case "-": return left - right;
      case "*": return left * right;
      case "/": return left / right;
      case "%": return left % right;
      case "<": return Number(left < right);
      case ">": return Number(left > right);
      case "<=": return Number(left <= right);
      case ">=": return Number(left >= right);
      case "==": return Number(left === right);
      default: return Number(left !== right);
    }
  }

  function checkCount(node, name, wanted, got) {
    if (wanted !== got) fail(node, `"${name}" needs ${wanted} value${wanted === 1 ? "" : "s"}, but got ${got}`);
  }

  function execute(body, scope) {
    for (const node of body) {
      tick(node);
      switch (node.type) {
        case "let":
          scope.set(node.name, evaluate(node.value, scope));
          break;
        case "assign":
          if (!scope.has(node.name)) fail(node, `"${node.name}" has not been created yet`, `Use "let ${node.name} = ..." the first time.`);
          scope.set(node.name, evaluate(node.value, scope));
          break;
        case "if":
          execute(evaluate(node.test, scope) !== 0 ? node.then : node.otherwise, scope);
          break;
        case "repeat": {
          const count = Math.floor(evaluate(node.count, scope));
          for (let i = 0; i < count; i++) {
            tick(node);
            execute(node.body, scope);
          }
          break;
        }
        case "branch": {
          const saved = { ...pen };
          try {
            execute(node.body, scope);
          } finally {
            pen = saved; // also when "stop" leaves the branch early
          }
          break;
        }
        case "stop":
          throw new StopSignal();
        case "call":
          call(node, scope);
          break;
        default:
          command(node, scope);
      }
    }
  }

  function call(node, scope) {
    const plant = program.plants.get(node.name);
    if (!plant) fail(node, `There is no plant called "${node.name}"`, suggest(node.name, program.plants.keys()));
    checkCount(node, node.name, plant.params.length, node.args.length);
    if (calls >= maxCalls) fail(node, `"${node.name}" keeps calling itself`, 'Add an "if" with a "stop" so it can finish.');
    const local = new Map(plant.params.map((name, i) => [name, evaluate(node.args[i], scope)]));
    calls++;
    try {
      execute(plant.body, local);
    } catch (signal) {
      if (!(signal instanceof StopSignal)) throw signal;
    } finally {
      calls--;
    }
  }

  function command(node, scope) {
    if (!COMMANDS.includes(node.name)) fail(node, `I don't know how to "${node.name}"`, suggest(node.name, [...COMMANDS, ...program.plants.keys()]));
    if (node.name === "color") {
      if (node.arg.type !== "color") fail(node.arg, "color needs a color", "Colors look like '#3a7d44'.");
      pen.color = node.arg.value;
      return;
    }
    if (node.arg.type === "color") fail(node.arg, `"${node.name}" needs a number, not a color`);
    const value = evaluate(node.arg, scope);
    switch (node.name) {
      case "turn":
        pen.angle += value;
        break;
      case "width":
        pen.width = Math.max(0, value);
        break;
      case "grow":
      case "jump": {
        // Angle 0 points straight up, and y grows downwards as on a screen.
        const x = pen.x + Math.sin(pen.angle * RADIANS) * value;
        const y = pen.y - Math.cos(pen.angle * RADIANS) * value;
        if (node.name === "grow") add(node, { type: "stem", x1: pen.x, y1: pen.y, x2: x, y2: y, width: pen.width });
        pen.x = x;
        pen.y = y;
        pen.depth += Math.abs(value);
        break;
      }
      default:
        add(node, { type: node.name, x: pen.x, y: pen.y, angle: pen.angle, size: Math.abs(value) });
    }
  }

  try {
    execute(program.body, new Map());
  } catch (signal) {
    if (!(signal instanceof StopSignal)) throw signal;
  }
  return shapes;
}
