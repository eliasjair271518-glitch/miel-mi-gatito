import type { CatActionState, CatStage, EquippedOutfits, OutfitId } from './types';

export interface CatRenderParams {
  x: number;
  y: number;
  stage: CatStage;
  /** Continuous morph 0 (baby) -> 1 (adult) for smooth growth visual */
  growthRatio: number;
  state: CatActionState;
  facing: 1 | -1;
  time: number;
  blinkAmount: number; // 0 = open, 1 = closed
  bounceOffset: number; // negative lifts cat up
  squashX: number;
  squashY: number;
  purrPhase: number;
  lookTargetX: number;
  lookTargetY: number;
  headTilt: number;
  jumpTilt?: number;
  equippedOutfits?: EquippedOutfits;
}

const INK = '#7a5439';
const INK_SOFT = 'rgba(122, 84, 57, 0.55)';
const PINK_NOSE = '#e59291';
const PINK_EAR = '#f2c1bc';
const PINK_PAW = '#edb0ae';
const CREAM = '#fff6ea';
const CREAM_SHADE = '#f2e0c8';
const GINGER_LIGHT = '#f6d4a6';
const GINGER_MID = '#e7ae71';
const GINGER_DARK = '#cf8d52';
const STRIPE = 'rgba(182, 110, 56, 0.52)';
const STRIPE_STRONG = 'rgba(170, 96, 46, 0.62)';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawRoundedShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.16) {
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
  grad.addColorStop(0, `rgba(110, 74, 48, ${alpha})`);
  grad.addColorStop(0.7, `rgba(110, 74, 48, ${alpha * 0.45})`);
  grad.addColorStop(1, 'rgba(110, 74, 48, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTabbyStripe(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  width: number,
  color = STRIPE,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawCurledSleepingCat(ctx: CanvasRenderingContext2D, p: CatRenderParams, adultT: number) {
  const scale = lerp(0.78, 1.06, adultT);
  const breathe = Math.sin(p.time * 2.1) * 0.032;

  // Soft watercolor ground pillow aura + shadow
  drawRoundedShadow(ctx, 0, 12, 68 * scale, 22 * scale, 0.2);

  ctx.save();
  ctx.scale(p.facing * scale, scale * (1 + breathe));
  ctx.translate(0, -breathe * 12);

  // Body curled oval
  const bodyGrad = ctx.createRadialGradient(-10, -24, 8, 2, -6, 62);
  bodyGrad.addColorStop(0, GINGER_LIGHT);
  bodyGrad.addColorStop(0.65, GINGER_MID);
  bodyGrad.addColorStop(1, GINGER_DARK);

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(6, -10, lerp(43, 52, adultT), lerp(28, 33, adultT), -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft back watercolor stripes
  drawTabbyStripe(ctx, -4, -34, 4, -22, 0, -10, 5.5);
  drawTabbyStripe(ctx, 10, -36, 18, -22, 13, -7, 6);
  drawTabbyStripe(ctx, 25, -33, 33, -19, 27, -5, 5.5);
  drawTabbyStripe(ctx, 38, -26, 44, -15, 38, -4, 4.5);

  // Cozy cream tail curled snugly in front
  const tailWag = Math.sin(p.time * 1.1) * 2.5;
  ctx.fillStyle = GINGER_MID;
  ctx.beginPath();
  ctx.moveTo(42, -2);
  ctx.bezierCurveTo(60, 12, 42, 22 + tailWag * 0.3, 12, 19);
  ctx.bezierCurveTo(2, 18, 2, 8, 14, 8);
  ctx.bezierCurveTo(30, 8, 34, 3, 32, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawTabbyStripe(ctx, 38, 10, 35, 16, 30, 19, 3.8);
  drawTabbyStripe(ctx, 25, 11, 22, 16, 18, 18, 3.6);
  // White tail tip
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(12, 13.5, 6.5, 5, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Head resting on tucked paws
  ctx.save();
  ctx.translate(-26, -12 + Math.sin(p.time * 2.1) * 1.2);
  ctx.rotate(-0.18);

  // Tiny tucked cream front paws underneath chin
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(4, 21, 13, 8, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cute pink toe beans peeking out
  ctx.fillStyle = PINK_PAW;
  ctx.beginPath();
  ctx.arc(0, 22, 2.2, 0, Math.PI * 2);
  ctx.arc(5, 20.5, 2.2, 0, Math.PI * 2);
  ctx.arc(9, 22, 2, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  const earScale = lerp(0.86, 1.05, adultT);
  drawEar(ctx, -18, -18, -0.52, earScale);
  drawEar(ctx, 14, -20, 0.34, earScale);

  // Head silhouette
  const headW = lerp(31, 30, adultT);
  const headH = lerp(25, 24, adultT);
  const headGrad = ctx.createRadialGradient(-4, -8, 4, 0, 2, headW + 4);
  headGrad.addColorStop(0, GINGER_LIGHT);
  headGrad.addColorStop(0.7, GINGER_MID);
  headGrad.addColorStop(1, GINGER_DARK);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, headW, headH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cheek fluff
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(-2, 10, 17, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Forehead M stripes
  drawTabbyStripe(ctx, -8, -18, -6, -12, -3, -8, 2.8, STRIPE_STRONG);
  drawTabbyStripe(ctx, 0, -20, 0, -13, 0, -7, 3, STRIPE_STRONG);
  drawTabbyStripe(ctx, 8, -18, 6, -12, 3, -8, 2.8, STRIPE_STRONG);
  // Cheek stripes
  drawTabbyStripe(ctx, -26, 2, -20, 3, -15, 5, 2.2);
  drawTabbyStripe(ctx, 25, 0, 19, 2, 14, 4, 2.2);

  // Peaceful closed sleeping eyes
  ctx.strokeStyle = '#5c3b27';
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-11, 2, 6.2, 0.18 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(10, 1, 6.2, 0.15 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Soft pastel rosy cheeks
  ctx.fillStyle = 'rgba(241, 162, 158, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-18, 8, 5.5, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(16, 7.5, 5.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pink nose & contented smile
  ctx.fillStyle = PINK_NOSE;
  ctx.beginPath();
  ctx.moveTo(-3.5, 7);
  ctx.quadraticCurveTo(0, 6.2, 3.5, 7);
  ctx.quadraticCurveTo(0, 11.2, -3.5, 7);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 9.8);
  ctx.quadraticCurveTo(-3.5, 13.8, -7, 11.4);
  ctx.moveTo(0, 9.8);
  ctx.quadraticCurveTo(3.5, 13.8, 7, 11.4);
  ctx.stroke();

  // Delicate whiskers
  drawWhiskers(ctx, -20, 9, -1);
  drawWhiskers(ctx, 18, 8, 1);

  if (p.equippedOutfits?.hat) {
    drawEquippedHat(ctx, p.equippedOutfits.hat, adultT);
  }

  ctx.restore();
  ctx.restore();
}

function drawEquippedOutfit(ctx: CanvasRenderingContext2D, id: OutfitId | undefined, adultT: number) {
  if (!id) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const bodyY = lerp(-26, -32, adultT);
  const bodyW = lerp(31, 37, adultT);
  const bodyH = lerp(29, 36, adultT);

  if (id === 'strawberry_sweater') {
    ctx.fillStyle = '#f8bccb';
    ctx.strokeStyle = '#9a4f62';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(3, bodyY + 1, bodyW * 0.94, bodyH * 0.72, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream knitted collar & hem
    ctx.fillStyle = '#fff5ea';
    ctx.beginPath();
    ctx.roundRect(-24, bodyY - bodyH * 0.56, 48, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Tiny strawberry motifs
    ctx.fillStyle = '#df687e';
    for (const [sx, sy] of [
      [-10, bodyY + 3],
      [6, bodyY - 2],
      [20, bodyY + 4],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6da65f';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 3.6, 2.5, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#df687e';
    }
  } else if (id === 'royal_cape') {
    // Flowing royal dusty-blue velvet cape
    ctx.fillStyle = '#6d94c4';
    ctx.strokeStyle = '#3f5a7e';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-22, bodyY - bodyH * 0.48);
    ctx.bezierCurveTo(6, bodyY - bodyH * 0.62, 38, bodyY - 10, 44, bodyY + 24);
    ctx.quadraticCurveTo(18, bodyY + 30, -10, bodyY + 20);
    ctx.quadraticCurveTo(-24, bodyY + 4, -22, bodyY - bodyH * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream royal fur trim along neckline & hem
    ctx.strokeStyle = '#fff8ee';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-18, bodyY - bodyH * 0.42);
    ctx.quadraticCurveTo(6, bodyY - bodyH * 0.34, 24, bodyY - bodyH * 0.28);
    ctx.stroke();

    ctx.strokeStyle = '#f2c85e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, bodyY + 17);
    ctx.quadraticCurveTo(16, bodyY + 26, 41, bodyY + 21);
    ctx.stroke();

    // Golden clasp
    ctx.fillStyle = '#f6ce62';
    ctx.strokeStyle = '#996a14';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-8, bodyY - bodyH * 0.4, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawEquippedCollar(ctx: CanvasRenderingContext2D, id: OutfitId | undefined, adultT: number) {
  if (!id) return;
  ctx.save();
  const neckX = lerp(-8, -9, adultT);
  const neckY = lerp(-36, -46, adultT);
  ctx.translate(neckX, neckY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (id === 'peach_bow') {
    ctx.fillStyle = '#f2a486';
    ctx.strokeStyle = '#9c563d';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -10, -14, 0);
    ctx.quadraticCurveTo(-12, 10, 0, 0);
    ctx.quadraticCurveTo(12, -10, 14, 0);
    ctx.quadraticCurveTo(12, 10, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd6c4';
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'mint_scarf') {
    ctx.fillStyle = '#89c7b4';
    ctx.strokeStyle = '#407063';
    ctx.lineWidth = 2;
    // Scarf tail hanging down front
    ctx.beginPath();
    ctx.roundRect(-14, 2, 11, 20, 4);
    ctx.fill();
    ctx.stroke();
    // Wrapped knit collar band
    ctx.beginPath();
    ctx.ellipse(2, 0, 21, 7.5, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cozy knit stripes
    ctx.strokeStyle = '#e5f5ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.lineTo(-5, 14);
    ctx.moveTo(-8, -4);
    ctx.lineTo(-6, 4);
    ctx.moveTo(4, -5);
    ctx.lineTo(6, 4);
    ctx.moveTo(14, -4);
    ctx.lineTo(15, 3);
    ctx.stroke();
  } else if (id === 'golden_bell') {
    // Velvet crimson collar
    ctx.fillStyle = '#d46672';
    ctx.strokeStyle = '#75333a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(2, 0, 20, 5.5, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gleaming golden bell
    ctx.fillStyle = '#f8d264';
    ctx.strokeStyle = '#996a14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-6, 8, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5c8';
    ctx.beginPath();
    ctx.arc(-8, 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEquippedHat(ctx: CanvasRenderingContext2D, id: OutfitId | undefined, _adultT: number) {
  if (!id) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (id === 'straw_hat') {
    // Wide sunny straw brim
    ctx.fillStyle = '#edd08f';
    ctx.strokeStyle = '#8b6830';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -23, 27, 8.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dome crown
    ctx.fillStyle = '#f4dc9e';
    ctx.beginPath();
    ctx.ellipse(0, -27, 15, 11, -0.08, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pastel pink ribbon
    ctx.strokeStyle = '#eb9aa4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -26);
    ctx.quadraticCurveTo(0, -22, 14, -27);
    ctx.stroke();
  } else if (id === 'berry_beret') {
    ctx.translate(-3, -24);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#ca749c';
    ctx.strokeStyle = '#6f3751';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(2, -16);
    ctx.stroke();
    ctx.fillStyle = '#e7a4c4';
    ctx.beginPath();
    ctx.ellipse(-6, -3, 9, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'royal_crown') {
    ctx.translate(0, -23);
    ctx.fillStyle = '#f9d764';
    ctx.strokeStyle = '#996a14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.lineTo(-18, -14);
    ctx.lineTo(-7, -5);
    ctx.lineTo(0, -18);
    ctx.lineTo(7, -5);
    ctx.lineTo(18, -14);
    ctx.lineTo(15, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Little pastel jewels
    ctx.fillStyle = '#eb6c7d';
    ctx.beginPath();
    ctx.arc(0, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6eb8d4';
    ctx.beginPath();
    ctx.arc(-9, -2, 2.2, 0, Math.PI * 2);
    ctx.arc(9, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEar(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const outerGrad = ctx.createLinearGradient(0, -24, 0, 8);
  outerGrad.addColorStop(0, GINGER_DARK);
  outerGrad.addColorStop(1, GINGER_MID);

  ctx.fillStyle = outerGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.quadraticCurveTo(-11, -14, -1, -22);
  ctx.quadraticCurveTo(10, -14, 12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner soft pink ear
  ctx.fillStyle = PINK_EAR;
  ctx.beginPath();
  ctx.moveTo(-6.8, 4);
  ctx.quadraticCurveTo(-5.8, -9, -0.5, -14.5);
  ctx.quadraticCurveTo(5.8, -9, 6.8, 4);
  ctx.closePath();
  ctx.fill();

  // Soft white ear fluff tuft
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.5, 3);
  ctx.lineTo(-1.5, -2);
  ctx.moveTo(2.5, 3.5);
  ctx.lineTo(1.5, -1.5);
  ctx.stroke();

  ctx.restore();
}

function drawWhiskers(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1) {
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 96, 70, 0.5)';
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 2);
  ctx.quadraticCurveTo(x + dir * 11, y - 4.5, x + dir * 19, y - 3);
  ctx.moveTo(x, y + 1);
  ctx.quadraticCurveTo(x + dir * 12, y + 1, x + dir * 20, y + 3);
  ctx.moveTo(x, y + 4);
  ctx.quadraticCurveTo(x + dir * 10, y + 5.5, x + dir * 17, y + 8);
  ctx.stroke();
  ctx.restore();
}

function drawAwakeCat(ctx: CanvasRenderingContext2D, p: CatRenderParams, adultT: number) {
  const scale = lerp(0.76, 1.07, adultT);
  const purrJitterX = p.state === 'happy' ? Math.sin(p.purrPhase * 34) * 1.4 : 0;
  const purrJitterY = p.state === 'happy' ? Math.cos(p.purrPhase * 28) * 0.9 : 0;
  const breathe = Math.sin(p.time * 2.9) * 0.02;
  const isWalking = p.state === 'walking';
  const walkCycle = isWalking ? p.time * 10.5 : 0;
  const bobY = isWalking ? Math.abs(Math.sin(walkCycle)) * -5.5 : 0;

  // Soft watercolor ground shadow (shrinks when jumping/bouncing)
  const lift = Math.max(0, -p.bounceOffset - bobY);
  const shadowFactor = Math.max(0.55, 1 - lift / 120);
  drawRoundedShadow(ctx, 0, 8, 52 * scale * shadowFactor, 16 * scale * shadowFactor, 0.2 * shadowFactor);

  ctx.save();
  ctx.translate(purrJitterX, p.bounceOffset + bobY + purrJitterY);
  ctx.scale(p.facing * scale * p.squashX, scale * p.squashY);
  if (p.jumpTilt) {
    ctx.rotate(p.jumpTilt);
  }

  // Expressive fluffy tail
  const tailSpeed = p.state === 'playing' || p.state === 'happy' || p.state === 'bathing' ? 5.0 : 2.3;
  const tailAmp = p.state === 'playing' || p.state === 'happy' ? 16 : p.state === 'bathing' ? 12 : 9;
  const tailSwing = Math.sin(p.time * tailSpeed) * tailAmp;
  ctx.save();
  ctx.translate(lerp(24, 30, adultT), -22);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lerp(12, 15.5, adultT);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(22, -4, 34 + tailSwing * 0.4, -28, 22 + tailSwing, -54 - adultT * 10);
  ctx.stroke();

  ctx.strokeStyle = GINGER_MID;
  ctx.lineWidth = lerp(8.5, 11.5, adultT);
  ctx.stroke();

  // Tail cream tip
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(22 + tailSwing, -54 - adultT * 10, lerp(4.6, 6.2, adultT), 0, Math.PI * 2);
  ctx.fill();

  // Tail rings
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(16, -15);
  ctx.lineTo(24, -12);
  ctx.moveTo(22 + tailSwing * 0.35, -31);
  ctx.lineTo(30 + tailSwing * 0.35, -29);
  ctx.moveTo(21 + tailSwing * 0.65, -43);
  ctx.lineTo(29 + tailSwing * 0.65, -42);
  ctx.stroke();
  ctx.restore();

  // Back hind leg (subtle sitting/standing haunch)
  const backLegSwing = isWalking ? Math.sin(walkCycle + Math.PI) * 7 : 0;
  ctx.fillStyle = GINGER_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(22 + backLegSwing, -18, lerp(16, 20, adultT), lerp(18, 22, adultT), 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back paw
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(20 + backLegSwing, 1, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso (cozy rounded pear shape, taller/sleeker in adult stage)
  const bodyW = lerp(31, 37, adultT);
  const bodyH = lerp(29, 36, adultT) * (1 + breathe);
  const bodyGrad = ctx.createRadialGradient(-8, -36, 6, 4, -24, 48);
  bodyGrad.addColorStop(0, GINGER_LIGHT);
  bodyGrad.addColorStop(0.68, GINGER_MID);
  bodyGrad.addColorStop(1, GINGER_DARK);

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(4, lerp(-26, -32, adultT), bodyW, bodyH, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body tabby stripes along the side
  drawTabbyStripe(ctx, 18, -42, 26, -36, 31, -28, 4.8);
  drawTabbyStripe(ctx, 22, -30, 30, -24, 34, -17, 4.8);
  drawTabbyStripe(ctx, 14, -50, 22, -45, 28, -38, 4.2);

  // Soft cream chest & belly ruff
  const chestGrad = ctx.createRadialGradient(-10, lerp(-32, -39, adultT), 3, -8, lerp(-25, -30, adultT), 24);
  chestGrad.addColorStop(0, CREAM);
  chestGrad.addColorStop(1, CREAM_SHADE);
  ctx.fillStyle = chestGrad;
  ctx.beginPath();
  ctx.ellipse(-8, lerp(-26, -32, adultT), lerp(16, 20, adultT), lerp(20, 26, adultT), -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy adult chest fur scallops
  if (adultT > 0.25) {
    ctx.strokeStyle = INK_SOFT;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-10, -24, 6, 0.2 * Math.PI, 0.85 * Math.PI);
    ctx.arc(-1, -25, 6, 0.2 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Front legs & cute cream paws
  const frontLeftSwing = isWalking ? Math.sin(walkCycle) * 8 : 0;
  const frontRightSwing = isWalking ? Math.sin(walkCycle + Math.PI) * 8 : 0;
  const legTopY = lerp(-24, -29, adultT);

  // Far front leg
  ctx.fillStyle = GINGER_MID;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-2 + frontRightSwing, legTopY, lerp(11.5, 13.5, adultT), lerp(24, 31, adultT), 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(3 + frontRightSwing, 1.5, 8.2, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Near front leg
  ctx.fillStyle = GINGER_LIGHT;
  ctx.beginPath();
  ctx.roundRect(-17 + frontLeftSwing, legTopY + 1, lerp(12, 14, adultT), lerp(24, 31, adultT), 6);
  ctx.fill();
  ctx.stroke();
  // Little paw stripes
  drawTabbyStripe(ctx, -16 + frontLeftSwing, legTopY + 9, -11 + frontLeftSwing, legTopY + 8, -7 + frontLeftSwing, legTopY + 10, 2.5);
  // Paw sock
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(-12 + frontLeftSwing, 2.5, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tiny toe divider lines
  ctx.strokeStyle = INK_SOFT;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-14.5 + frontLeftSwing, 2);
  ctx.lineTo(-14.5 + frontLeftSwing, 7);
  ctx.moveTo(-9.5 + frontLeftSwing, 2);
  ctx.lineTo(-9.5 + frontLeftSwing, 7);
  ctx.stroke();

  // Equipped torso outfit (sweater / royal cape) rendered neatly over torso and behind paws!
  if (p.equippedOutfits?.outfit) {
    drawEquippedOutfit(ctx, p.equippedOutfits.outfit, adultT);
  }

  // Eating / drinking head dip
  const dipY =
    p.state === 'eating' || p.state === 'drinking'
      ? 14 + Math.abs(Math.sin(p.time * 8.5)) * 7
      : 0;
  const dipRot = p.state === 'eating' || p.state === 'drinking' ? -0.35 : p.headTilt;

  // Equipped neck collar/scarf/bow
  if (p.equippedOutfits?.collar) {
    drawEquippedCollar(ctx, p.equippedOutfits.collar, adultT);
  }

  // Head group
  ctx.save();
  ctx.translate(lerp(-10, -11, adultT), lerp(-58, -72, adultT) + dipY + Math.sin(p.time * 2.9 - 0.5) * 1.4);
  ctx.rotate(dipRot);

  // Ears with subtle cute twitch
  const twitch = Math.sin(p.time * 1.3) > 0.96 ? Math.sin(p.time * 32) * 0.14 : 0;
  const earScale = lerp(0.84, 1.08, adultT);
  drawEar(ctx, -20, -21, -0.34 + twitch, earScale);
  drawEar(ctx, 18, -21, 0.34, earScale);

  // Head shape (newborn = slightly wider & cuter chibi-round; adult = fuller cheeks)
  const headW = lerp(33, 32, adultT);
  const headH = lerp(27, 26, adultT);
  const headGrad = ctx.createRadialGradient(-5, -10, 4, 0, 2, headW + 8);
  headGrad.addColorStop(0, GINGER_LIGHT);
  headGrad.addColorStop(0.68, GINGER_MID);
  headGrad.addColorStop(1, GINGER_DARK);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, headW, headH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tabby forehead "M" markings matching attached ginger tabby portraits
  drawTabbyStripe(ctx, -10, -20, -8, -13, -4, -9, 3.1, STRIPE_STRONG);
  drawTabbyStripe(ctx, 0, -22, 0, -14, 0, -8, 3.4, STRIPE_STRONG);
  drawTabbyStripe(ctx, 10, -20, 8, -13, 4, -9, 3.1, STRIPE_STRONG);
  // Subtle forehead brow lines
  drawTabbyStripe(ctx, -19, -13, -15, -9, -12, -5, 2.3);
  drawTabbyStripe(ctx, 19, -13, 15, -9, 12, -5, 2.3);
  // Side cheek tabby lines
  drawTabbyStripe(ctx, -31, 0, -24, 1, -18, 4, 2.5);
  drawTabbyStripe(ctx, -29, 7, -23, 8, -18, 9, 2.2);
  drawTabbyStripe(ctx, 30, 0, 23, 1, 17, 4, 2.5);
  drawTabbyStripe(ctx, 28, 7, 22, 8, 17, 9, 2.2);

  // Cream muzzle pads
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(-6, 9, 9.5, 7.2, 0, 0, Math.PI * 2);
  ctx.ellipse(6, 9, 9.5, 7.2, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 12.5, 9, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye look offset (gentle tracking toward toys/food)
  const dx = (p.lookTargetX - p.x) * p.facing;
  const dy = p.lookTargetY - (p.y - 60);
  const lookLen = Math.hypot(dx, dy) || 1;
  const lookX = Math.max(-2.6, Math.min(2.6, (dx / lookLen) * 2.6));
  const lookY = Math.max(-2.0, Math.min(2.0, (dy / lookLen) * 2.0));

  const eyeY = lerp(1.5, -1.5, adultT);
  const eyeXOff = lerp(13, 12.5, adultT);
  const showHappyEyes = p.state === 'happy' || p.state === 'eating' || p.state === 'drinking' || p.state === 'bathing';
  const closed = showHappyEyes || p.blinkAmount > 0.72;

  if (closed) {
    ctx.strokeStyle = '#533522';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    if (showHappyEyes) {
      // Joyful smiling crescent eyes ^ ^
      ctx.beginPath();
      ctx.arc(-eyeXOff, eyeY + 2, 6.2, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eyeXOff, eyeY + 2, 6.2, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else {
      // Soft blink line
      ctx.beginPath();
      ctx.moveTo(-eyeXOff - 6, eyeY + 1);
      ctx.quadraticCurveTo(-eyeXOff, eyeY + 4, -eyeXOff + 6, eyeY + 1);
      ctx.moveTo(eyeXOff - 6, eyeY + 1);
      ctx.quadraticCurveTo(eyeXOff, eyeY + 4, eyeXOff + 6, eyeY + 1);
      ctx.stroke();
    }
  } else {
    const eyeR = lerp(7.4, 6.8, adultT);
    const openScale = Math.max(0.18, 1 - p.blinkAmount * 1.1);
    const irisColor = adultT > 0.45 ? '#c69948' : '#734f34';

    [-eyeXOff, eyeXOff].forEach((ex) => {
      ctx.save();
      ctx.translate(ex, eyeY);
      ctx.scale(1, openScale);

      // Warm cream eye rim
      ctx.fillStyle = '#fffcf7';
      ctx.strokeStyle = '#5b3c27';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeR + 0.6, eyeR, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden/warm brown iris
      ctx.fillStyle = irisColor;
      ctx.beginPath();
      ctx.arc(lookX * 0.65, lookY * 0.65, eyeR - 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Pupil (rounder for baby kitten & excited playing!)
      const pupilR = p.state === 'playing' ? eyeR * 0.68 : lerp(eyeR * 0.64, eyeR * 0.5, adultT);
      ctx.fillStyle = '#311f15';
      ctx.beginPath();
      ctx.ellipse(lookX * 0.85, lookY * 0.85, pupilR * (adultT > 0.5 && p.state !== 'playing' ? 0.8 : 1), pupilR, 0, 0, Math.PI * 2);
      ctx.fill();

      // Storybook glossy catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lookX * 0.4 - 2.3, lookY * 0.4 - 2.4, 2.5, 0, Math.PI * 2);
      ctx.arc(lookX * 0.4 + 2.1, lookY * 0.4 + 2.0, 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  // Soft peach-pink blush cheeks
  ctx.fillStyle = p.state === 'happy' || p.state === 'bathing' ? 'rgba(241, 148, 146, 0.56)' : 'rgba(241, 162, 158, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-18.5, 7.5, 5.5, 3.3, 0, 0, Math.PI * 2);
  ctx.ellipse(18.5, 7.5, 5.5, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute triangle pink nose
  ctx.fillStyle = PINK_NOSE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, 5.5);
  ctx.quadraticCurveTo(0, 4.5, 4, 5.5);
  ctx.quadraticCurveTo(0, 10.6, -4, 5.5);
  ctx.fill();
  ctx.stroke();

  // Mouth (animated little open smile when eating, drinking, or playing!)
  if (p.state === 'eating' || p.state === 'drinking') {
    const chew = Math.abs(Math.sin(p.time * 10));
    ctx.fillStyle = p.state === 'drinking' ? '#e59a9a' : '#b76d5f';
    ctx.beginPath();
    ctx.ellipse(0, 12.2 + chew * 1.5, 3.6, 2.5 + chew * 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 9.2);
    ctx.quadraticCurveTo(-3.8, 14, -7.8, 11.1);
    ctx.moveTo(0, 9.2);
    ctx.quadraticCurveTo(3.8, 14, 7.8, 11.1);
    ctx.stroke();

    if (p.state === 'playing' || p.state === 'happy') {
      ctx.fillStyle = '#e79d9e';
      ctx.beginPath();
      ctx.ellipse(0, 12.8, 2.8, 2.2, 0, 0, Math.PI);
      ctx.fill();
    }
  }

  // Soft whiskers
  drawWhiskers(ctx, -18, 7.5, -1);
  drawWhiskers(ctx, 18, 7.5, 1);

  // Equipped hat / crown perched gently between ears!
  if (p.equippedOutfits?.hat) {
    drawEquippedHat(ctx, p.equippedOutfits.hat, adultT);
  }

  ctx.restore();
  ctx.restore();
}

export function drawCat(ctx: CanvasRenderingContext2D, params: CatRenderParams) {
  ctx.save();
  ctx.translate(params.x, params.y);
  const adultT = Math.max(0, Math.min(1, params.growthRatio));

  if (params.state === 'sleeping') {
    drawCurledSleepingCat(ctx, params, adultT);
  } else {
    drawAwakeCat(ctx, params, adultT);
  }

  ctx.restore();
}
