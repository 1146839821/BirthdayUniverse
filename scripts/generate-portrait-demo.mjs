import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const input = new URL('../public/demo/photos/03-detail.jpg', import.meta.url);
const source = (await readFile(input)).toString('base64');
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
try {
  const page = await browser.newPage();
  const encoded = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (value) => value.charCodeAt(0));
    const backdrop = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(backdrop, 0, 0);
    backdrop.close();
    const light = ctx.createRadialGradient(425, 420, 30, 425, 420, 395);
    light.addColorStop(0, '#eeb6d0b3');
    light.addColorStop(.37, '#d999b579');
    light.addColorStop(1, '#b68aa900');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 760, 960);

    const figure = new Path2D('M 90 960 C 110 789 214 730 275 686 C 239 652 214 550 228 470 C 247 351 310 302 399 315 C 456 323 474 352 489 382 C 498 404 496 425 509 445 L 528 481 Q 531 491 515 495 Q 503 498 505 508 L 509 519 Q 510 527 500 532 Q 505 539 499 549 L 493 565 Q 481 590 447 589 C 426 595 434 647 459 674 C 489 705 571 743 615 797 C 652 842 672 912 681 960 Z');
    const hair = new Path2D('M 405 318 C 319 277 235 360 220 463 C 203 561 231 632 194 707 C 177 741 189 793 214 820 C 212 763 260 743 278 724 C 333 660 286 621 317 564 C 345 512 366 474 391 429 C 410 399 441 380 469 376 C 451 351 439 331 405 318 Z');
    const mantle = new Path2D('M 94 960 C 114 805 206 735 276 685 C 338 799 431 780 458 675 C 497 715 576 742 620 802 C 655 851 669 918 681 960 Z');
    const skin = ctx.createLinearGradient(286, 539, 534, 440);
    skin.addColorStop(0, '#271932');
    skin.addColorStop(.65, '#583b57');
    skin.addColorStop(1, '#bd7990');
    ctx.fillStyle = skin;
    ctx.fill(figure);
    const fabric = ctx.createLinearGradient(480, 720, 294, 960);
    fabric.addColorStop(0, '#78668d');
    fabric.addColorStop(.31, '#372b56');
    fabric.addColorStop(1, '#121428');
    ctx.fillStyle = fabric;
    ctx.fill(mantle);
    const ink = ctx.createLinearGradient(201, 552, 493, 310);
    ink.addColorStop(0, '#0c1230');
    ink.addColorStop(.69, '#26203a');
    ink.addColorStop(1, '#865568');
    ctx.fillStyle = ink;
    ctx.fill(hair);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e8acaa85';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M 412 322 C 463 338 480 359 489 385 C 500 430 493 419 509 445 L 528 481 Q 530 490 515 494 M 498 551 C 493 567 486 583 468 585 M 445 598 Q 430 635 462 676 C 503 716 571 745 615 796'));

    let seed = 97;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    ctx.save();
    ctx.clip(hair);
    for (let i = 0; i < 160; i++) {
      const start = 258 + rng() * 165, extent = rng() * 119;
      ctx.beginPath();
      ctx.moveTo(start + 33, 312 + rng() * 60);
      ctx.bezierCurveTo(start + extent, 418 + rng() * 57, start - extent, 535, 181 + rng() * 110, 740 + rng() * 74);
      ctx.strokeStyle = i % 4 === 0 ? '#d692ad18' : '#a98bc615';
      ctx.lineWidth = .45 + rng() * 1.3;
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 205; i++) {
      const x = rng() * 760, y = 130 + rng() * 695;
      if (ctx.isPointInPath(figure, x, y)) continue;
      ctx.fillStyle = i % 7 === 0 ? '#ffe2baad' : '#ffe5f25c';
      const size = .5 + rng() ** 5 * 3;
      ctx.fillRect(x, y, size, size);
    }
    ctx.fillStyle = '#ffe1b7';
    ctx.fill(new Path2D('M 466 525 Q 468 539 475 541 Q 468 543 466 554 Q 464 544 458 541 Q 464 538 466 525 Z'));
    const thumb = document.createElement('canvas');
    thumb.width = 400;
    thumb.height = 506;
    thumb.getContext('2d').drawImage(canvas, 0, 0, 400, 506);
    return [canvas, thumb].map((surface) => surface.toDataURL('image/jpeg', .89).split(',')[1]);
  }, source);
  for (const [index, name] of ['portrait-detail', 'portrait'].entries()) {
    await writeFile(new URL(`../public/demo/photos/${name}.jpg`, import.meta.url), Buffer.from(encoded[index], 'base64'));
  }
} finally {
  await browser.close();
}
