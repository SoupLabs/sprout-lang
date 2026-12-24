/** An error that knows where in the source it happened. */
export class SproutError extends Error {
  constructor(message, line, col, hint = "") {
    super(message);
    this.name = "SproutError";
    this.line = line;
    this.col = col;
    this.hint = hint;
  }

  /** Render the message with the offending line and a caret under the problem. */
  format(source) {
    const text = source.split("\n")[this.line - 1] ?? "";
    const gutter = `${this.line} | `;
    const caret = " ".repeat(gutter.length + this.col - 1) + "^";
    const hint = this.hint ? `\n${this.hint}` : "";
    return `Line ${this.line}: ${this.message}\n\n${gutter}${text}\n${caret}${hint}`;
  }
}

/** Edit distance, used to suggest a fix for a misspelled name. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, swap);
    }
    row = next;
  }
  return row[b.length];
}

export function suggest(name, candidates) {
  const best = [...candidates]
    .map((c) => [distance(name, c), c])
    .sort((x, y) => x[0] - y[0])[0];
  return best && best[0] <= 2 && best[0] < name.length ? `Did you mean "${best[1]}"?` : "";
}
