import { SproutError } from "./errors.js";

export const KEYWORDS = new Set([
  "plant", "let", "if", "else", "repeat", "branch", "stop", "and", "or", "not",
]);

/** Built-in drawing commands. Each takes one value. */
export const COMMANDS = ["grow", "jump", "turn", "width", "color", "leaf", "flower"];

// Order matters: two-character operators must be tried before one-character ones.
const RULES = [
  ["space", /[ \t\r\n]+/y],
  ["comment", /#[^\n]*/y],
  ["number", /\d+(\.\d+)?|\.\d+/y],
  ["color", /'#[0-9a-fA-F]{6}'/y],
  ["name", /[A-Za-z_]\w*/y],
  ["symbol", /==|!=|<=|>=|[-+*/%<>=(){},]/y],
];

/** Turn source text into a flat list of tokens, each tagged with line and column. */
export function tokenize(source) {
  const tokens = [];
  let pos = 0;
  let line = 1;
  let lineStart = 0;

  while (pos < source.length) {
    const col = pos - lineStart + 1;
    let matched = false;
    for (const [type, regex] of RULES) {
      regex.lastIndex = pos;
      const text = regex.exec(source)?.[0];
      if (text === undefined) continue;
      matched = true;
      if (type === "space") {
        for (let i = 0; i < text.length; i++) {
          if (text[i] === "\n") {
            line++;
            lineStart = pos + i + 1;
          }
        }
      } else if (type !== "comment") {
        tokens.push({ type: KEYWORDS.has(text) ? "keyword" : type, text, line, col });
      }
      pos += text.length;
      break;
    }
    if (!matched) {
      const hint = source[pos] === "'" ? "Colors look like '#3a7d44'." : "";
      throw new SproutError(`I don't recognize "${source[pos]}"`, line, col, hint);
    }
  }
  tokens.push({ type: "end", text: "end of program", line, col: pos - lineStart + 1 });
  return tokens;
}
