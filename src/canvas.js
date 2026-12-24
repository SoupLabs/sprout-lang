import { bounds } from "./svg.js";

/** Draw shapes grown so far. `progress` runs from 0 (a seed) to 1 (fully grown). */
export function draw(canvas, shapes, progress = 1) {
  const ratio = globalThis.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  const box = bounds(shapes);
  const scale = Math.min(width / box.width, height / box.height, 3);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  // Centered sideways, standing on the bottom edge.
  ctx.translate(width / 2 - (box.x + box.width / 2) * scale, height - (box.y + box.height) * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";

  const deepest = shapes.reduce((most, s) => Math.max(most, s.depth), 0) || 1;
  const reach = progress * deepest * 1.15;
  for (const s of shapes) {
    const grown = Math.min(1, Math.max(0, (reach - s.depth) / (deepest * 0.15)));
    if (grown > 0) drawShape(ctx, s, grown);
  }
}

function drawShape(ctx, s, grown) {
  if (s.type === "stem") {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x1 + (s.x2 - s.x1) * grown, s.y1 + (s.y2 - s.y1) * grown);
    ctx.stroke();
    return;
  }
  const r = s.size * grown;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate((s.angle * Math.PI) / 180);
  ctx.fillStyle = s.color;
  if (s.type === "leaf") {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.5, 0, -r);
    ctx.quadraticCurveTo(-r * 0.45, -r * 0.5, 0, 0);
    ctx.fill();
  } else {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.5, r * 0.28, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate((Math.PI * 2) / 5);
    }
    ctx.fillStyle = "#f4c95d";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
