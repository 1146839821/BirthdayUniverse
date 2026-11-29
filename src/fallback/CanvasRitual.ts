import type { ContentConfig } from '../config/ContentConfig';
import type { SceneFrame } from '../core/SceneController';
import { randomFrom } from '../effects/random';
import { candleLayout, numberCandleColors } from '../objects/candleLayout';

const colors = ['#ffdda5', '#ef9dcb', '#c2adf5', '#f5a684'];
const random = randomFrom(194);
const sparks = Array.from({ length: 280 }, (_, index) => ({
  cluster: index % 4, angle: random() * Math.PI * 2, power: .45 + random() * .92, size: .5 + random() * 1.7,
}));

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function rosette(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ellipse(ctx, x, y, radius, radius * .63, '#d989ab');
  ctx.beginPath();
  for (let step = 0; step <= 35; step++) {
    const progress = step / 35, spin = progress * Math.PI * 5.1;
    const ruffle = .89 + .11 * Math.sin(spin * 3);
    ctx.lineTo(x + Math.cos(spin) * progress * radius * ruffle,
      y + Math.sin(spin) * progress * radius * .58 * ruffle);
  }
  ctx.lineWidth = radius * .26;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffe1cf';
  ctx.stroke();
}

function berry(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ellipse(ctx, x, y, size * .9, size, '#da4468');
  ellipse(ctx, x, y - size * .77, size * .58, size * .22, '#84975e');
  ellipse(ctx, x - size * .23, y + size * .19, size * .13, size * .12, '#ffbf9a');
}

function flameGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, strength: number, height: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, '#ffdb90e9');
  light.addColorStop(1, '#ffb28600');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ellipse(ctx, x, y, 2.4 * strength, height * strength, '#fff0be');
}

function cake(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, wish: ContentConfig['wish'], frame: SceneFrame) {
  const { state, elapsed, reduced } = frame;
  const r = size * .64, top = y + size * .022, base = y + size * .45;
  const platter = ctx.createLinearGradient(x - size, base, x + size, base + size * .34);
  platter.addColorStop(0, '#9b5888');
  platter.addColorStop(.54, '#ce90b2');
  platter.addColorStop(1, '#e6adc7');
  ellipse(ctx, x, base + size * .188, size, size * .14, platter);
  ctx.fillStyle = platter;
  ctx.fillRect(x - size, base + size * .058, 2 * size, size * .13);
  ellipse(ctx, x, base + size * .058, size, size * .14, '#f0c4d6');
  ellipse(ctx, x, base + size * .043, size * .97, size * .134, '#f9dce6');
  for (let i = 0; i < 19; i++) {
    const angle = Math.PI * i / 18;
    const px = x + Math.cos(angle) * size * .98;
    const py = base + size * (.151 + .132 * Math.sin(angle));
    const drop = size * (.07 + .33 * ((i * 7) % 11) / 10), lip = size * .038;
    ctx.beginPath();
    ctx.moveTo(px - lip, py);
    ctx.bezierCurveTo(px - lip * .14, py + drop * .22, px - lip * .26, py + drop, px, py + drop);
    ctx.bezierCurveTo(px + lip * .26, py + drop, px + lip * .14, py + drop * .22, px + lip, py);
    ctx.fillStyle = '#d988ac';
    ctx.fill();
    ellipse(ctx, px, py, lip, size * .031, '#f6d5e5');
  }
  const cream = ctx.createLinearGradient(x - r, top, x + r, base);
  cream.addColorStop(0, '#9d6b9d');
  cream.addColorStop(.42, '#f9dbe6');
  cream.addColorStop(.64, '#f1cbe0');
  cream.addColorStop(1, '#b17eaa');
  ellipse(ctx, x, base, r, size * .13, cream);
  ctx.fillStyle = cream;
  ctx.fillRect(x - r, top, r * 2, base - top);
  const icing = ctx.createLinearGradient(x - r, top, x + r, top + size * .35);
  icing.addColorStop(0, '#a44d85');
  icing.addColorStop(.51, '#f38db3');
  icing.addColorStop(1, '#bf538e');
  ctx.beginPath();
  ctx.moveTo(x - r, top);
  ctx.lineTo(x + r, top);
  ctx.lineTo(x + r, top + size * .072);
  const drips = [.10, .17, .08, .105, .195, .088, .145, .20, .106, .168, .075];
  for (let i = 0; i < drips.length; i++) {
    const angle = Math.PI * i / drips.length, step = Math.PI / drips.length;
    const left = x + Math.cos(angle + step) * r;
    const right = x + Math.cos(angle) * r;
    const middle = (left + right) / 2;
    const bottom = top + size * (.072 + .128 * Math.sin(angle + step));
    const low = bottom + size * drips[i];
    ctx.bezierCurveTo(middle, bottom, right - (right - left) * .18, low, middle, low);
    ctx.bezierCurveTo(left + (right - left) * .22, low, middle, bottom, left, bottom);
  }
  ctx.closePath();
  ctx.fillStyle = icing;
  ctx.fill();
  ellipse(ctx, x, top, r, size * .15, '#f29bbe');
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI * (.04 + i * .92 / 11);
    const px = x + Math.cos(angle) * size * .73;
    const py = base + Math.sin(angle) * size * .13;
    rosette(ctx, px, py, size * .052);
    berry(ctx, px + Math.cos(angle) * size * .066, py + Math.sin(angle) * size * .065, size * .019);
  }
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * (1.12 + i * .19);
    const px = x + Math.cos(angle) * size * .60, py = top + Math.sin(angle) * size * .105;
    rosette(ctx, px, py, size * .041);
    berry(ctx, px + size * .026, py + size * .045, size * .017);
  }
  for (const [offsetX, offsetY] of [[-.49, .052], [-.39, .09], [.38, .09], [.49, .045]]) {
    berry(ctx, x + offsetX * size, top + offsetY * size, size * .015);
  }
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.399, radius = Math.sqrt((i + .5) / 22);
    ellipse(ctx, x + Math.cos(angle) * r * radius * .84, top + Math.sin(angle) * size * .13 * radius,
      size * .009, size * .005, i % 3 === 0 ? '#f8dba5' : '#c95c84');
  }
  const flame = state.wish === 'lit' ? 1 : state.wish === 'extinguishing' ? Math.max(0, 1 - elapsed / .4) : 0;
  const sortedCandles = [...candleLayout(wish.candleCount)].sort((left, right) => left.z - right.z);
  for (const [i, candle] of sortedCandles.entries()) {
    const tx = x + candle.x * size * .37;
    const bottom = top + candle.z * size * .085;
    const ty = bottom - size * candle.height * .40;
    const wax = size * .038;
    ctx.fillStyle = '#d75083';
    ctx.fillRect(tx - wax / 2, ty, wax, bottom - ty);
    ctx.strokeStyle = '#f69db7';
    ctx.lineWidth = size * .005;
    ctx.beginPath();
    for (let line = ty + size * .02; line < bottom - wax; line += size * .029) {
      ctx.moveTo(tx - wax / 2, line + wax * .42);
      ctx.lineTo(tx + wax / 2, line);
    }
    ctx.stroke();
    if (!flame) continue;
    flameGlow(ctx, tx, ty - 3, Math.max(1, size * .14 * flame), flame,
      reduced ? 5 : 4.8 + Math.sin(elapsed * 8 + i) * 1.3);
  }
  if (wish.numberCandle !== null) {
    const digits = String(wish.numberCandle), bottom = top + size * .117;
    ctx.font = `bold ${size * .27}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = size * .021;
    ctx.strokeStyle = '#a13c67';
    const width = ctx.measureText(digits).width / digits.length;
    for (const [i, digit] of [...digits].entries()) {
      const fx = x + (i - (digits.length - 1) / 2) * width;
      ctx.fillStyle = numberCandleColors[i % numberCandleColors.length];
      ctx.strokeText(digit, fx, bottom);
      ctx.fillText(digit, fx, bottom);
      if (flame) flameGlow(ctx, fx, bottom - size * .225, Math.max(1, size * .085 * flame), flame, 3.6);
    }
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

export function drawCanvasRitual(ctx: CanvasRenderingContext2D, width: number, height: number, wish: ContentConfig['wish'], frame: SceneFrame) {
  const { state, elapsed, reduced } = frame;
  const reading = state.act === 'letter' && state.letter === 'open';
  const shortWish = state.act === 'wish' && width >= height * 1.45 && height <= 520;
  const x = width * (shortWish ? .36 : reading && width >= 770 ? .28 : .50);
  const y = height * (shortWish ? .46 : reading && width < 770 ? .23 : height < 520 ? .30 : .37);
  const size = Math.min(width * .29, height * .18, 162);
  if (state.act === 'wish') cake(ctx, x, y, size, wish, frame);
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
