export const MINIGAME_DURATION = 60; // seconds
export const POINTS_PER_MOUSE = 50;
export const COINS_PER_MOUSE = 5;

export interface MouseHole {
  id: number;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  side: 'left' | 'back' | 'right';
}

export const MOUSE_ARENA = {
  minX: 165,
  maxX: 1115,
  minY: 488,
  maxY: 652,
};

/** Five cozy arched baseboard holes around the Living Room arena */
export const MOUSE_HOLES: MouseHole[] = [
  { id: 0, x: 185, y: 526, spawnX: 232, spawnY: 540, side: 'left' },
  { id: 1, x: 376, y: 492, spawnX: 390, spawnY: 525, side: 'back' },
  { id: 2, x: 642, y: 472, spawnX: 646, spawnY: 512, side: 'back' },
  { id: 3, x: 874, y: 486, spawnX: 866, spawnY: 524, side: 'back' },
  { id: 4, x: 1122, y: 562, spawnX: 1072, spawnY: 576, side: 'right' },
];

export type MousePhase = 'emerge' | 'scurry' | 'escape';

export interface LiveMouse {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  phase: MousePhase;
  phaseTimer: number;
  targetX: number;
  targetY: number;
  escapeHoleId: number;
  furColor: string;
  earColor: string;
  speed: number;
  wobblePhase: number;
  caughtFlash: number;
}

export interface MinigameRating {
  title: string;
  stars: number;
  accent: string;
}

export function getMouseRating(score: number): MinigameRating {
  if (score >= 900) {
    return { title: '¡Eres el mejor!', stars: 5, accent: '#d98d28' };
  }
  if (score >= 600) {
    return { title: '¡Asombroso!', stars: 4, accent: '#cf6f61' };
  }
  if (score >= 350) {
    return { title: '¡Sorprendente!', stars: 3, accent: '#5a9b7b' };
  }
  if (score >= 150) {
    return { title: '¡Muy bien!', stars: 2, accent: '#5697b5' };
  }
  return { title: '¡Buen intento!', stars: 1, accent: '#9d7a62' };
}

export const MOUSE_PALETTES = [
  { fur: '#b9b8c7', ear: '#f4c6c8' }, // soft lavender-gray
  { fur: '#cbb9a7', ear: '#f3c1bd' }, // warm taupe
  { fur: '#d9cbb8', ear: '#f6cdc6' }, // creamy oat
  { fur: '#a6b1bc', ear: '#f0bcc3' }, // pastel slate
];

/** Hand-painted watercolor mouse hole along the baseboard/wall */
export function drawMouseHole(
  ctx: CanvasRenderingContext2D,
  hole: MouseHole,
  time: number,
  alertPulse: boolean,
) {
  ctx.save();
  ctx.translate(hole.x, hole.y);

  const rx = hole.side === 'back' ? 25 : 22;
  const ry = hole.side === 'back' ? 28 : 30;

  // Soft warning halo when a mouse is escaping straight into this hole
  if (alertPulse) {
    const p = 0.35 + Math.sin(time * 9) * 0.25;
    const glow = ctx.createRadialGradient(0, -6, 8, 0, -6, 46);
    glow.addColorStop(0, `rgba(242, 132, 108, ${p})`);
    glow.addColorStop(1, 'rgba(242, 132, 108, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -6, 46, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer carved wooden molding rim
  ctx.fillStyle = '#c59d74';
  ctx.strokeStyle = '#654632';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-rx - 5, 10);
  ctx.lineTo(-rx - 5, -6);
  ctx.arc(0, -6, rx + 5, Math.PI, 0, false);
  ctx.lineTo(rx + 5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark cozy inner arch
  const innerGrad = ctx.createLinearGradient(0, -ry, 0, 10);
  innerGrad.addColorStop(0, '#2e2018');
  innerGrad.addColorStop(0.7, '#463226');
  innerGrad.addColorStop(1, '#584133');
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.moveTo(-rx, 10);
  ctx.lineTo(-rx, -6);
  ctx.arc(0, -6, rx, Math.PI, 0, false);
  ctx.lineTo(rx, 10);
  ctx.closePath();
  ctx.fill();

  // Tiny wooden floor threshold shadow
  ctx.fillStyle = 'rgba(72, 48, 32, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 11, rx + 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Cute animated pastel watercolor mouse */
export function drawLiveMouse(ctx: CanvasRenderingContext2D, m: LiveMouse, time: number) {
  ctx.save();
  ctx.translate(m.x, m.y);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(82, 56, 38, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 22, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const bounce = Math.abs(Math.sin(m.wobblePhase)) * -4.2;
  ctx.translate(0, bounce);

  // Tiny "!" alert bubble when fleeing toward a hole so kids can intercept it!
  if (m.phase === 'escape') {
    const alertY = -36 + Math.sin(time * 14 + m.id) * 2.5;
    ctx.save();
    ctx.fillStyle = '#fff5ee';
    ctx.strokeStyle = '#df6f5c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, alertY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d45a46';
    ctx.font = '700 13px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, alertY + 0.5);
    ctx.restore();
  }

  ctx.scale(m.facing, 1);

  const ink = '#5c4132';

  // Wiggling curly tail
  const tailWave = Math.sin(m.wobblePhase * 1.15) * 6;
  ctx.strokeStyle = '#e6aaa9';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.quadraticCurveTo(-30, -2 + tailWave * 0.6, -40, 4 - tailWave * 0.5);
  ctx.stroke();

  // Back ear
  ctx.fillStyle = m.furColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(10, -14, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = m.earColor;
  ctx.beginPath();
  ctx.arc(10.5, -13.5, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Scurrying tiny feet
  const footSwing = Math.sin(m.wobblePhase) * 3.5;
  ctx.fillStyle = '#ecc2c0';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-9 + footSwing, 8, 5, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(9 - footSwing, 8, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plump teardrop body
  ctx.fillStyle = m.furColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(-1, -1, 19, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft cream belly highlight
  ctx.fillStyle = 'rgba(255, 250, 242, 0.48)';
  ctx.beginPath();
  ctx.ellipse(1, 3, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front ear
  ctx.fillStyle = m.furColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(4, -15, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = m.earColor;
  ctx.beginPath();
  ctx.arc(4.5, -14.5, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Snout tip + pink nose
  ctx.fillStyle = '#eb9598';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(19, -2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive shiny dark eye
  ctx.fillStyle = '#332018';
  ctx.beginPath();
  ctx.arc(11.5, -4.5, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(12.2, -5.3, 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny whiskers
  ctx.strokeStyle = 'rgba(92, 65, 50, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.lineTo(26, -5);
  ctx.moveTo(16, 0);
  ctx.lineTo(26, 2);
  ctx.stroke();

  ctx.restore();
}

/** Soft golden-peach touch target ring guiding Miel across the floor */
export function drawTargetRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  locked: boolean,
) {
  ctx.save();
  const pulse = Math.sin(time * 9) * 3.5;
  ctx.translate(x, y);
  ctx.strokeStyle = locked ? '#e88b68' : '#ebb85b';
  ctx.lineWidth = locked ? 3.5 : 3;
  ctx.globalAlpha = 0.85;
  ctx.setLineDash(locked ? [8, 5] : []);
  ctx.beginPath();
  ctx.ellipse(0, 0, (locked ? 30 : 24) + pulse, (locked ? 16 : 12) + pulse * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Little soft paw dot center
  if (!locked) {
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(247, 206, 118, 0.65)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
