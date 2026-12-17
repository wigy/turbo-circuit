// Canvas drawing of obstacles; no images.
function drawOil(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.fillStyle = 'rgba(15, 15, 20, 0.75)';
  ctx.beginPath();
  ctx.ellipse(0, 0, o.radius, o.radius * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(-o.radius * 0.25, -o.radius * 0.2, o.radius * 0.4, o.radius * 0.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTornado(ctx, o, time) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const f = (i + 1) / layers;
    const r = o.radius * f;
    const shade = 150 + i * 25;
    ctx.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.beginPath();
    const a = time * (3 + i) + i;
    ctx.arc(0, (i - layers / 2) * 3, r, a, a + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawObstacles(ctx, obstacles, time) {
  for (const o of obstacles) {
    if (o.type === 'oil') drawOil(ctx, o);
    else if (o.type === 'tornado') drawTornado(ctx, o, time);
  }
}
