const round = (n) => Math.round(n * 100) / 100;

/** The smallest box that contains every shape, with a margin. */
export function bounds(shapes, margin = 12) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const include = (x, y, pad) => {
    left = Math.min(left, x - pad);
    right = Math.max(right, x + pad);
    top = Math.min(top, y - pad);
    bottom = Math.max(bottom, y + pad);
  };
  for (const s of shapes) {
    if (s.type === "stem") {
      include(s.x1, s.y1, s.width / 2);
      include(s.x2, s.y2, s.width / 2);
    } else {
      include(s.x, s.y, s.size);
    }
  }
  if (left === Infinity) return { x: -50, y: -50, width: 100, height: 100 };
  return { x: left - margin, y: top - margin, width: right - left + 2 * margin, height: bottom - top + 2 * margin };
}

function shapeToSvg(s) {
  if (s.type === "stem") {
    return `<line x1="${round(s.x1)}" y1="${round(s.y1)}" x2="${round(s.x2)}" y2="${round(s.y2)}" stroke="${s.color}" stroke-width="${round(s.width)}"/>`;
  }
  const place = `transform="translate(${round(s.x)} ${round(s.y)}) rotate(${round(s.angle)})"`;
  const r = s.size;
  if (s.type === "leaf") {
    return `<path ${place} fill="${s.color}" d="M0 0Q${round(r * 0.45)} ${round(-r * 0.5)} 0 ${round(-r)}Q${round(-r * 0.45)} ${round(-r * 0.5)} 0 0"/>`;
  }
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse rx="${round(r * 0.28)}" ry="${round(r * 0.45)}" cy="${round(-r * 0.5)}" transform="rotate(${a})"/>`)
    .join("");
  return `<g ${place} fill="${s.color}">${petals}<circle r="${round(r * 0.22)}" fill="#f4c95d"/></g>`;
}

export function toSvg(shapes) {
  const b = bounds(shapes);
  const box = [b.x, b.y, b.width, b.height].map(round).join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" stroke-linecap="round">\n${shapes.map(shapeToSvg).join("\n")}\n</svg>\n`;
}
