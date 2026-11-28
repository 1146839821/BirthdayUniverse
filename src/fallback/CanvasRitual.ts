import type { SceneFrame } from '../core/SceneController';
import { randomFrom } from '../effects/random';

const colors = ['#ffdda5', '#ef9dcb', '#c2adf5', '#f5a684'];
const random = randomFrom(194);
const sparks = Array.from({ length: 280 }, (_, index) => ({
  cluster: index % 4, angle: random() * Math.PI * 2, power: .45 + random() * .92, size: .5 + random() * 1.7,
}));

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function cake(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, candles: number, frame: SceneFrame) {
  const { state, elapsed, reduced } = frame;
  ellipse(ctx, x, y + size * .63, size * 1.07, size * .12, '#dcaa92');
  const layers = [[1, .25, '#b06185', '#ffe1d9'], [.76, -.03, '#d17c9d', '#fee0da'], [.53, -.27, '#e9aab2', '#fff0df']] as const;
  for (const [width, top, shade, edge] of layers) {
    const r = size * width, yy = y + size * top;
    const glaze = ctx.createLinearGradient(x - r, yy, x + r, yy);
    glaze.addColorStop(0, shade);
    glaze.addColorStop(.55, edge);
    glaze.addColorStop(1, shade);
    ellipse(ctx, x, yy + size * .25, r, size * .11, shade);
    ctx.fillStyle = glaze;
    ctx.fillRect(x - r, yy, r * 2, size * .25);
    ellipse(ctx, x, yy, r, size * .12, edge);
    for (let i = 0; i < 17; i++) {
      const k = i / 16 * Math.PI;
      ellipse(ctx, x + Math.cos(k) * r * .96, yy + size * (.05 + .10 * Math.sin(k)), size * .036, size * .055, edge);
    }
  }
  const flame = state.wish === 'lit' ? 1 : state.wish === 'extinguishing' ? Math.max(0, 1 - elapsed / .4) : 0;
  for (let i = 0; i < candles; i++) {
    const tx = x + (i - (candles - 1) / 2) * size * Math.min(.16, .76 / candles);
    const ty = y - size * (.45 + (i % 2) * .025);
    ctx.fillStyle = '#fbebed';
    ctx.fillRect(tx - 1.5, ty, 3, size * .19);
    if (!flame) continue;
    const radius = Math.max(1, size * .14 * flame);
    const light = ctx.createRadialGradient(tx, ty - 3, 0, tx, ty - 3, radius);
    light.addColorStop(0, '#ffdb90e9');
    light.addColorStop(1, '#ffb28600');
    ctx.fillStyle = light;
    ctx.fillRect(tx - radius, ty - radius - 3, radius * 2, radius * 2);
    ellipse(ctx, tx, ty - 3, 2.4 * flame, (reduced ? 5 : 4.8 + Math.sin(elapsed * 8 + i) * 1.3) * flame, '#fff0be');
  }
}

function gift(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, progress: number) {
  const w = size * 1.41, h = size * .76;
  const paper = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y + h);
  paper.addColorStop(0, '#b46f94');
  paper.addColorStop(.60, '#e5a0af');
  paper.addColorStop(1, '#8e456f');
  ctx.fillStyle = paper;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#583056';
  ctx.fillRect(x - w / 2 + 5, y - h / 2 + 3, w - 10, h * .25 * progress);
  ctx.fillStyle = '#f0bd91';
  ctx.fillRect(x - w * .072, y - h / 2, w * .144, h);
  ctx.save();
  ctx.translate(x + size * .22 * progress, y - h / 2 - size * .62 * progress);
  ctx.rotate(-progress * .29);
  ctx.fillStyle = '#d788a1';
  ctx.fillRect(-w * .55, -h * .12, w * 1.10, h * .26);
  ctx.fillStyle = '#f9cea2';
  ctx.fillRect(-w * .08, -h * .12, w * .16, h * .26);
  for (const direction of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -h * .13);
    ctx.bezierCurveTo(direction * w * .44, -h * .7, direction * w * .51, -h * .06, 0, -h * .13);
    ctx.lineWidth = Math.max(3, size * .055);
    ctx.strokeStyle = '#f0bb8f';
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCanvasRitual(ctx: CanvasRenderingContext2D, width: number, height: number, candles: number, frame: SceneFrame) {
  const { state, elapsed, reduced } = frame;
  const reading = state.act === 'letter' && state.letter === 'open';
  const x = width * (reading && width >= 770 ? .28 : .50);
  const y = height * (reading && width < 770 ? .23 : height < 520 ? .30 : .37);
  const size = Math.min(width * .29, height * .18, 162);
  if (state.act === 'wish') cake(ctx, x, y, size, candles, frame);
  const opening = state.act === 'letter' && state.letter === 'opening';
  if (state.act === 'letter') gift(ctx, x, y, size * (reading ? .80 : 1), reading ? 1 : opening ? Math.min(1, elapsed / (reduced ? .4 : 2.4)) : 0);
  const firework = state.act === 'wish' && (state.wish === 'fireworks' || state.wish === 'celebrated');
  if (!opening && !firework) return;
  const t = reduced || state.wish === 'celebrated' ? 1.4 : elapsed;
  for (const dot of sparks) {
    const age = t - dot.cluster * .35;
    if (age < 0 || age >= 2.7) continue;
    const px = x + (opening ? 0 : size * ((dot.cluster % 2) * 2 - 1) * (.93 - (dot.cluster > 1 ? .30 : 0)));
    const py = y - size * (.62 + dot.cluster * .23);
    const radius = age * dot.power * size * .50;
    ctx.globalAlpha = Math.max(0, 1 - age / 2.8);
    ellipse(ctx, px + Math.cos(dot.angle) * radius, py + Math.sin(dot.angle) * radius + age * age * size * .034, dot.size, dot.size, colors[dot.cluster]);
  }
  ctx.globalAlpha = 1;
}
