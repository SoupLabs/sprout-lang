import { SproutError } from "./errors.js";
import { COMMANDS, tokenize } from "./lexer.js";

// Higher numbers bind tighter, so 1 + 2 * 3 parses as 1 + (2 * 3).
const PRECEDENCE = {
  or: 1, and: 2,
  "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4,
  "+": 5, "-": 5, "*": 6, "/": 6, "%": 6,
};
const MAX_NESTING = 200;

/**
 * Recursive-descent parser for statements, precedence climbing for expressions.
 * Returns a plain-object syntax tree.
 */
export function parse(source) {
  const tokens = tokenize(source);
  let index = 0;
  let nesting = 0;

  const peek = () => tokens[index];
  const next = () => tokens[index++];
  const at = (text) => peek().text === text && peek().type !== "end";
  const fail = (token, message, hint) => {
    throw new SproutError(message, token.line, token.col, hint);
  };
  const expect = (text, context) => {
    if (!at(text)) fail(peek(), `Expected "${text}" ${context}, but found "${peek().text}"`);
    return next();
  };
  const expectName = (context) => {
    if (peek().type !== "name") fail(peek(), `Expected a name ${context}, but found "${peek().text}"`);
    return next();
  };
  const nested = (parseInner) => {
    if (++nesting > MAX_NESTING) fail(peek(), "This program is nested too deeply");
    const result = parseInner();
    nesting--;
    return result;
  };

  function block() {
    return nested(() => {
      const open = expect("{", "to start a block");
      const body = [];
      while (!at("}")) {
        if (peek().type === "end") fail(open, 'This "{" is never closed');
        body.push(statement());
      }
      next();
      return body;
    });
  }

  function list(parseItem) {
    expect("(", "before the list");
    const items = [];
    while (!at(")")) {
      items.push(parseItem());
      if (!at(")")) expect(",", "between items");
    }
    next();
    return items;
  }

  function statement() {
    const { line, col } = peek();
    const node = (type, fields) => ({ type, line, col, ...fields });

    if (at("plant")) fail(peek(), "Plants can only be defined at the top level");
    if (at("let")) {
      next();
      const name = expectName('after "let"').text;
      expect("=", "after the variable name");
      return node("let", { name, value: expression() });
    }
    if (at("if")) {
      next();
      const test = expression();
      const then = block();
      let otherwise = [];
      if (at("else")) {
        next();
        otherwise = at("if") ? [nested(statement)] : block();
      }
      return node("if", { test, then, otherwise });
    }
    if (at("repeat")) {
      next();
      return node("repeat", { count: expression(), body: block() });
    }
    if (at("branch")) {
      next();
      return node("branch", { body: block() });
    }
    if (at("stop")) {
      next();
      return node("stop", {});
    }

    const name = expectName("to start a statement").text;
    if (at("=")) {
      next();
      return node("assign", { name, value: expression() });
    }
    // "grow (a + b) * 2" is a command with a value, not a call to a plant.
    if (at("(") && !COMMANDS.includes(name)) return node("call", { name, args: list(expression) });
    if (peek().type === "color") return node("command", { name, arg: node("color", { value: next().text.slice(1, -1) }) });
    return node("command", { name, arg: expression() });
  }

  function expression(minimum = 1) {
    let left = unary();
    while (PRECEDENCE[peek().text] >= minimum) {
      const op = next();
      const right = expression(PRECEDENCE[op.text] + 1);
      left = { type: "binary", op: op.text, left, right, line: op.line, col: op.col };
    }
    return left;
  }

  function unary() {
    return nested(() => {
      const token = peek();
      if (at("-")) {
        next();
        return { type: "negate", value: unary(), line: token.line, col: token.col };
      }
      if (at("not")) {
        next();
        return { type: "not", value: expression(PRECEDENCE["=="]), line: token.line, col: token.col };
      }
      return primary();
    });
  }

  function primary() {
    const token = next();
    const { line, col } = token;
    if (token.type === "number") return { type: "number", value: Number(token.text), line, col };
    if (token.type === "name") {
      return at("(")
        ? { type: "function", name: token.text, args: list(expression), line, col }
        : { type: "variable", name: token.text, line, col };
    }
    if (token.text === "(") {
      const inner = expression();
      expect(")", "to close the parentheses");
      return inner;
    }
    return fail(token, `Expected a value, but found "${token.text}"`);
  }

  const plants = new Map();
  const body = [];
  while (peek().type !== "end") {
    if (!at("plant")) {
      body.push(statement());
      continue;
    }
    const { line, col } = next();
    const name = expectName('after "plant"');
    if (COMMANDS.includes(name.text)) fail(name, `"${name.text}" is already a command, so a plant can't use that name`);
    if (plants.has(name.text)) fail(name, `There is already a plant called "${name.text}"`);
    const params = list(() => expectName("for the parameter").text);
    plants.set(name.text, { name: name.text, params, body: block(), line, col });
  }
  return { plants, body };
}
