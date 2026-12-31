import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Flame, RotateCcw, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { ASSETS, XP_REWARDS, type CatStage, type CookingVerdict } from '../game/types';

export interface CookingResult {
  verdict: CookingVerdict;
  label: string;
  xpEarned: number;
  hungerDelta: number;
  happinessDelta: number;
  dishName: string;
}

interface CookingModalProps {
  open: boolean;
  stage: CatStage;
  onClose: () => void;
  onCompleteTasting: (result: CookingResult) => void;
}

type CookwareId = 'pan' | 'pot';
type IngredientId = 'fish' | 'meat' | 'chicken' | 'veggies';
type ModalPhase = 'idle' | 'cooking' | 'tasting' | 'result';

interface IngredientDef {
  id: IngredientId;
  name: string;
  cookDuration: number; // seconds from 0% to 100%
  panDish: string;
  potDish: string;
  accent: string;
  bgTint: string;
}

const INGREDIENTS: readonly IngredientDef[] = [
  {
    id: 'fish',
    name: 'Pescado',
    cookDuration: 7.4,
    panDish: 'Pescado a la sartén',
    potDish: 'Caldo de pescado',
    accent: '#d97862',
    bgTint: '#fdebe4',
  },
  {
    id: 'meat',
    name: 'Carne',
    cookDuration: 8.4,
    panDish: 'Carne sellada',
    potDish: 'Estofado de carne',
    accent: '#b95c4e',
    bgTint: '#f9e3df',
  },
  {
    id: 'chicken',
    name: 'Pollo',
    cookDuration: 7.9,
    panDish: 'Pollo dorado',
    potDish: 'Sopa de pollo',
    accent: '#c9883a',
    bgTint: '#fdf0dc',
  },
  {
    id: 'veggies',
    name: 'Verduras',
    cookDuration: 6.8,
    panDish: 'Verduras salteadas',
    potDish: 'Crema de verduras',
    accent: '#598d5c',
    bgTint: '#e7f4e4',
  },
] as const;

// Logical 1280x720 coordinates matching /assets/aistudio/1798685324828_75656751.jpg
const STAGE_W = 1280;
const STAGE_H = 720;
const COOK_CENTER = { x: 618, y: 365 };
const DROP_RX = 225;
const DROP_RY = 148;
const FLAME_CENTER = { x: 612, y: 546 };

// Doneness thresholds (0..1)
const RAW_END = 0.38;
const SWEET_START = 0.54;
const SWEET_END = 0.64;
const BURN_START = 0.82;

interface StoveParticle {
  kind: 'steam' | 'smoke' | 'bubble' | 'sparkle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, c));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, c));
  const bl = Math.round(lerp(a & 255, b & 255, c));
  return `rgb(${r}, ${g}, ${bl})`;
}

/** Smooth raw -> golden cooked -> dark charred color blend */
function cookTint(rawHex: string, cookedHex: string, burnedHex: string, doneness: number): string {
  if (doneness < RAW_END) {
    return lerpColor(rawHex, cookedHex, (doneness / RAW_END) * 0.35);
  }
  if (doneness < BURN_START) {
    const t = (doneness - RAW_END) / (BURN_START - RAW_END);
    return lerpColor(lerpColor(rawHex, cookedHex, 0.35), cookedHex, Math.min(1, t * 1.15));
  }
  const b = (doneness - BURN_START) / (1 - BURN_START);
  return lerpColor(cookedHex, burnedHex, Math.min(1, 0.48 + b * 0.52));
}

function evaluateCook(progress: number, dishName: string): CookingResult {
  if (progress >= BURN_START) {
    return {
      verdict: 'burned',
      label: 'Sabe feo',
      xpEarned: 0,
      hungerDelta: 0,
      happinessDelta: -5,
      dishName,
    };
  }
  if (progress < RAW_END) {
    return {
      verdict: 'raw',
      label: 'Está crudo',
      xpEarned: 0,
      hungerDelta: 3,
      happinessDelta: -2,
      dishName,
    };
  }
  if (progress >= SWEET_START && progress <= SWEET_END) {
    return {
      verdict: 'master',
      label: 'Gran cocinero',
      xpEarned: XP_REWARDS.cookMaster,
      hungerDelta: 38,
      happinessDelta: 18,
      dishName,
    };
  }
  return {
    verdict: 'good',
    label: 'Está bueno',
    xpEarned: XP_REWARDS.cookGood, // Strictly 0 XP
    hungerDelta: 26,
    happinessDelta: 8,
    dishName,
  };
}

function drawIngredientArt(
  ctx: CanvasRenderingContext2D,
  id: IngredientId,
  cx: number,
  cy: number,
  scale: number,
  doneness: number,
  time: number,
  sizzling: boolean,
) {
  ctx.save();
  const jiggleX = sizzling && doneness < BURN_START ? Math.sin(time * 22) * 1.4 : 0;
  const jiggleY = sizzling && doneness < BURN_START ? Math.cos(time * 19) * 0.9 : 0;
  ctx.translate(cx + jiggleX, cy + jiggleY);
  ctx.scale(scale, scale);

  const line = doneness >= BURN_START ? '#2f241f' : '#6f4e37';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft shadow beneath food in oil/broth
  ctx.fillStyle = doneness >= BURN_START ? 'rgba(30, 20, 15, 0.35)' : 'rgba(130, 82, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(2, 16, 78, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'fish') {
    const body = cookTint('#f7b2a4', '#df9b62', '#3f322c', doneness);
    const belly = cookTint('#fde4da', '#f3c993', '#52423a', doneness);
    const stripe = cookTint('#fff0e8', '#b86f38', '#251d1a', doneness);

    // Tail fin
    ctx.fillStyle = cookTint('#f2a596', '#c6834c', '#332924', doneness);
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(58, -4);
    ctx.quadraticCurveTo(96, -34, 100, -18);
    ctx.quadraticCurveTo(86, 2, 98, 22);
    ctx.quadraticCurveTo(88, 32, 56, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main fish body / fillet
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 74, 38, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(-10, 12, 52, 16, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Salmon sear lines
    ctx.strokeStyle = stripe;
    ctx.lineWidth = 4;
    for (let i = -3; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 18 - 10, -24);
      ctx.quadraticCurveTo(i * 18 - 2, -2, i * 18 - 12, 20);
      ctx.stroke();
    }

    // Outline
    ctx.strokeStyle = line;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 74, 38, -0.06, 0, Math.PI * 2);
    ctx.stroke();

    // Little eye + smile if whole fish feel
    ctx.fillStyle = doneness >= BURN_START ? '#1c1512' : '#4a3527';
    ctx.beginPath();
    ctx.arc(-52, -7, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (doneness < BURN_START) {
      ctx.fillStyle = '#fffaf4';
      ctx.beginPath();
      ctx.arc(-53.5, -8.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'meat') {
    const outer = cookTint('#d76f6a', '#8c5338', '#332824', doneness);
    const inner = cookTint('#ee8f88', '#b8764e', '#453630', doneness);
    const bone = cookTint('#fff5ea', '#f0dec4', '#6b5f58', doneness);

    ctx.fillStyle = outer;
    ctx.strokeStyle = line;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-66, -12);
    ctx.bezierCurveTo(-70, -48, -8, -54, 42, -34);
    ctx.bezierCurveTo(86, -16, 82, 34, 36, 42);
    ctx.bezierCurveTo(-20, 50, -64, 32, -66, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 56, 28, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Sear marks
    ctx.strokeStyle = cookTint('#f7cbc4', '#5c311d', '#1c1512', doneness);
    ctx.lineWidth = 4.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 26 - 18, -19);
      ctx.lineTo(i * 26 + 10, 19);
      ctx.stroke();
    }

    // Little round bone
    ctx.fillStyle = bone;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-28, -4, 14, 10, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'chicken') {
    const bone = cookTint('#fff6eb', '#ead5b8', '#685b52', doneness);
    const skin = cookTint('#f7c6a8', '#d38a42', '#3a2d25', doneness);
    const glaze = cookTint('#fde2cf', '#f0b868', '#524137', doneness);

    // Drumstick bone handle
    ctx.fillStyle = bone;
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(38, -8, 48, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(88, -7, 10, 0, Math.PI * 2);
    ctx.arc(88, 7, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Plump drumstick meat
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(46, -12);
    ctx.bezierCurveTo(22, -46, -58, -50, -70, -4);
    ctx.bezierCurveTo(-76, 36, 4, 48, 46, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden highlight
    ctx.fillStyle = glaze;
    ctx.beginPath();
    ctx.ellipse(-18, -11, 32, 13, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Tiny crispy dots
    ctx.fillStyle = cookTint('#eec0a4', '#a85f24', '#221915', doneness);
    for (const [dx, dy] of [
      [-36, 8],
      [-10, 14],
      [14, 3],
      [-8, -18],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Veggies medley (carrots, broccoli, bell pepper, zucchini)
    const carrot = cookTint('#f7a15c', '#e07a32', '#3d2c22', doneness);
    const brocTop = cookTint('#78be6a', '#5b8c3b', '#2b3222', doneness);
    const brocStem = cookTint('#b2d99a', '#86a562', '#3d3e2e', doneness);
    const pepper = cookTint('#f26e63', '#c8503c', '#3c2520', doneness);
    const zuc = cookTint('#95c879', '#a6b65e', '#343025', doneness);

    ctx.strokeStyle = line;
    ctx.lineWidth = 2.8;

    // Zucchini slice
    ctx.fillStyle = zuc;
    ctx.beginPath();
    ctx.ellipse(-34, 16, 26, 20, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = cookTint('#d7eec2', '#c8cf82', '#4c4637', doneness);
    ctx.beginPath();
    ctx.ellipse(-34, 16, 17, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Red bell pepper ring
    ctx.fillStyle = pepper;
    ctx.beginPath();
    ctx.ellipse(38, -8, 28, 21, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = doneness >= BURN_START ? '#261b17' : 'rgba(250, 224, 165, 0.72)';
    ctx.beginPath();
    ctx.ellipse(38, -8, 15, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Broccoli floret
    ctx.fillStyle = brocStem;
    ctx.beginPath();
    ctx.roundRect(-12, -4, 14, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = brocTop;
    for (const [bx, by, br] of [
      [-18, -16, 17],
      [-2, -24, 18],
      [14, -14, 16],
      [-4, -8, 14],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Carrot coins
    for (const [cx2, cy2] of [
      [18, 22],
      [-48, -16],
      [48, 20],
    ]) {
      ctx.fillStyle = carrot;
      ctx.beginPath();
      ctx.ellipse(cx2, cy2, 16, 12, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cookTint('#ffc894', '#f2a15a', '#523a2c', doneness);
      ctx.beginPath();
      ctx.ellipse(cx2, cy2, 7, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fresh green herb garnish when cooked nicely (not burned)
  if (doneness >= RAW_END && doneness < BURN_START) {
    ctx.fillStyle = '#6aa85c';
    ctx.strokeStyle = '#3f6338';
    ctx.lineWidth = 1.6;
    for (const [hx, hy, rot] of [
      [-20, -24, -0.5],
      [22, 16, 0.8],
      [6, -6, 0.2],
    ]) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Charred dark spots once burned
  if (doneness >= BURN_START) {
    ctx.fillStyle = 'rgba(22, 16, 14, 0.62)';
    for (const [cx2, cy2, rx, ry] of [
      [-24, -8, 18, 11],
      [14, 8, 22, 12],
      [-6, 14, 15, 9],
      [22, -16, 12, 8],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx2, cy2, rx, ry, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawOllaOverlay(
  ctx: CanvasRenderingContext2D,
  time: number,
  boiling: boolean,
  burned: boolean,
) {
  const cx = COOK_CENTER.x;
  const cy = COOK_CENTER.y;

  ctx.save();

  // Gently cover the protruding pan handle so switching to Olla feels unmistakably authentic
  const handlePatch = ctx.createRadialGradient(935, 495, 25, 935, 495, 210);
  handlePatch.addColorStop(0, 'rgba(250, 240, 222, 0.94)');
  handlePatch.addColorStop(0.62, 'rgba(246, 232, 206, 0.72)');
  handlePatch.addColorStop(1, 'rgba(246, 232, 206, 0)');
  ctx.fillStyle = handlePatch;
  ctx.beginPath();
  ctx.ellipse(945, 498, 220, 112, 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Soft pot shadow on stove grates
  ctx.fillStyle = 'rgba(72, 52, 38, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 132, 238, 66, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden side loop handles (left & right)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(cx + side * 246, cy + 14);
    ctx.scale(side, 1);

    ctx.strokeStyle = '#6c4d38';
    ctx.fillStyle = '#c89563';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-10, -24);
    ctx.bezierCurveTo(58, -30, 68, 28, -8, 30);
    ctx.lineTo(-10, 12);
    ctx.bezierCurveTo(38, 12, 36, -12, -10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rivet bracket
    ctx.fillStyle = '#89ada4';
    ctx.beginPath();
    ctx.roundRect(-18, -22, 18, 48, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Pot cylindrical ceramic body (pastel mint matching the watercolor kitchen!)
  const bodyGrad = ctx.createLinearGradient(cx - 245, cy, cx + 245, cy);
  bodyGrad.addColorStop(0, '#7eada2');
  bodyGrad.addColorStop(0.28, '#a9d3c6');
  bodyGrad.addColorStop(0.68, '#95c4b7');
  bodyGrad.addColorStop(1, '#6f9c91');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#654a37';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 242, cy - 6);
  ctx.lineTo(cx - 224, cy + 106);
  ctx.bezierCurveTo(cx - 208, cy + 188, cx + 208, cy + 188, cx + 224, cy + 106);
  ctx.lineTo(cx + 242, cy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gentle cream polka highlights on pot front for storybook charm
  ctx.fillStyle = 'rgba(255, 249, 236, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - 115, cy + 115, 28, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Outer pot lip/rim (warm cream ceramic)
  ctx.fillStyle = '#f3e7d5';
  ctx.strokeStyle = '#654a37';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 6, 244, 148, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner pot wall shadow
  ctx.fillStyle = '#d9c6ad';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 6, 222, 130, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Simmering broth surface inside the Olla
  const brothGrad = ctx.createRadialGradient(cx - 32, cy - 18, 22, cx, cy + 4, 220);
  if (burned) {
    brothGrad.addColorStop(0, '#5d4a3d');
    brothGrad.addColorStop(0.72, '#3d2f27');
    brothGrad.addColorStop(1, '#2a201b');
  } else {
    brothGrad.addColorStop(0, '#fcecc3');
    brothGrad.addColorStop(0.6, '#f2ca82');
    brothGrad.addColorStop(1, '#d99e4e');
  }
  ctx.fillStyle = brothGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 212, 118, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle simmering concentric ripples inside the broth
  ctx.strokeStyle = burned ? 'rgba(90, 74, 64, 0.35)' : 'rgba(255, 250, 232, 0.62)';
  ctx.lineWidth = 2.6;
  const rippleCount = boiling ? 3 : 2;
  for (let i = 0; i < rippleCount; i++) {
    const ph = ((time * (boiling ? 0.9 : 0.45) + i * (1 / rippleCount)) % 1);
    ctx.globalAlpha = (1 - ph) * (boiling ? 0.65 : 0.38);
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 48 + ph * 145, 26 + ph * 78, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function IngredientIcon({ id }: { id: IngredientId }) {
  if (id === 'fish') {
    return (
      <svg viewBox="0 0 64 44" className="w-8 h-6 sm:w-10 sm:h-7 shrink-0" aria-hidden="true">
        <path d="M44 22 L60 10 L56 22 L60 34 Z" fill="#e99a89" stroke="#6f4e37" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="26" cy="22" rx="22" ry="13" fill="#f7b3a4" stroke="#6f4e37" strokeWidth="2.6" />
        <path d="M18 13 Q22 22 18 31 M28 11 Q32 22 28 33 M38 14 Q41 22 38 30" stroke="#fff0e8" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <circle cx="14" cy="19" r="2.2" fill="#4a3527" />
      </svg>
    );
  }
  if (id === 'meat') {
    return (
      <svg viewBox="0 0 64 44" className="w-8 h-6 sm:w-10 sm:h-7 shrink-0" aria-hidden="true">
        <path d="M10 22 C8 8, 34 4, 52 14 C60 20, 56 36, 36 38 C18 40, 10 34, 10 22 Z" fill="#cf6c66" stroke="#6f4e37" strokeWidth="2.6" />
        <ellipse cx="32" cy="22" rx="16" ry="9" fill="#eb8f88" />
        <ellipse cx="22" cy="20" rx="5.5" ry="4" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'chicken') {
    return (
      <svg viewBox="0 0 64 44" className="w-8 h-6 sm:w-10 sm:h-7 shrink-0" aria-hidden="true">
        <rect x="37" y="18" width="18" height="8" rx="4" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.4" />
        <circle cx="55" cy="18" r="4.5" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.2" />
        <circle cx="55" cy="26" r="4.5" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.2" />
        <path d="M40 16 C32 4, 8 4, 7 22 C6 38, 30 40, 40 28 Z" fill="#df9b55" stroke="#6f4e37" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="21" cy="16" rx="9" ry="4" fill="#f3c582" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 44" className="w-8 h-6 sm:w-10 sm:h-7 shrink-0" aria-hidden="true">
      <rect x="26" y="21" width="6" height="12" rx="3" fill="#a9d48d" stroke="#536b42" strokeWidth="2" />
      <circle cx="22" cy="18" r="8" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <circle cx="31" cy="14" r="8" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <circle cx="37" cy="19" r="7" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <ellipse cx="16" cy="30" rx="8" ry="6" fill="#f59c54" stroke="#6f4e37" strokeWidth="2.2" />
      <ellipse cx="45" cy="29" rx="9" ry="6.5" fill="#ee6c5f" stroke="#6f4e37" strokeWidth="2.2" />
      <ellipse cx="45" cy="29" rx="4" ry="2.8" fill="#f9d8aa" />
    </svg>
  );
}

export function CookingModal({ open, stage, onClose, onCompleteTasting }: CookingModalProps) {
  const [cookware, setCookware] = useState<CookwareId>('pan');
  const [phase, setPhase] = useState<ModalPhase>('idle');
  const [activeIngredient, setActiveIngredient] = useState<IngredientId | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<CookingResult | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const [dragging, setDragging] = useState<{
    id: IngredientId;
    startX: number;
    startY: number;
    clientX: number;
    clientY: number;
    moved: boolean;
    overCookware: boolean;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stoveImgRef = useRef<HTMLImageElement | null>(null);
  const particlesRef = useRef<StoveParticle[]>([]);
  const progressRef = useRef(0);
  const phaseRef = useRef<ModalPhase>('idle');
  const cookwareRef = useRef<CookwareId>('pan');
  const activeIngRef = useRef<IngredientId | null>(null);
  const draggingRef = useRef(dragging);
  const serveLockedRef = useRef(false);
  const rewardedRef = useRef(false);
  const burnedSoundRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const tasteTimerRef = useRef<number | null>(null);
  const dropPopRef = useRef(0);

  phaseRef.current = phase;
  cookwareRef.current = cookware;
  activeIngRef.current = activeIngredient;
  draggingRef.current = dragging;

  const showHint = useCallback((msg: string) => {
    setHint(msg);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setHint(null);
    }, 2200);
  }, []);

  const clientToLogical = useCallback((clientX: number, clientY: number) => {
    const el = canvasRef.current ?? containerRef.current;
    if (!el) return { x: STAGE_W / 2, y: STAGE_H / 2 };
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * STAGE_W;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * STAGE_H;
    return { x, y };
  }, []);

  const isPointInCookware = useCallback((clientX: number, clientY: number) => {
    const { x, y } = clientToLogical(clientX, clientY);
    const nx = (x - COOK_CENTER.x) / DROP_RX;
    const ny = (y - COOK_CENTER.y) / DROP_RY;
    return nx * nx + ny * ny <= 1;
  }, [clientToLogical]);

  // Preload top-down stove watercolor background once
  useEffect(() => {
    const img = new Image();
    img.src = ASSETS.stoveTop;
    img.onload = () => {
      stoveImgRef.current = img;
    };
  }, []);

  // Reset state cleanly whenever modal opens/closes
  useEffect(() => {
    if (!open) {
      if (tasteTimerRef.current !== null) {
        window.clearTimeout(tasteTimerRef.current);
        tasteTimerRef.current = null;
      }
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
      setPhase('idle');
      setActiveIngredient(null);
      setProgress(0);
      setResult(null);
      setHint(null);
      setDragging(null);
      progressRef.current = 0;
      particlesRef.current = [];
      serveLockedRef.current = false;
      rewardedRef.current = false;
      burnedSoundRef.current = false;
    }
  }, [open]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (tasteTimerRef.current !== null) window.clearTimeout(tasteTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const startCookingWithIngredient = useCallback((id: IngredientId) => {
    soundEngine.unlock();
    soundEngine.playSoftClick();
    soundEngine.playKettleSteam();
    setActiveIngredient(id);
    setProgress(0);
    progressRef.current = 0;
    setResult(null);
    setHint(null);
    serveLockedRef.current = false;
    rewardedRef.current = false;
    burnedSoundRef.current = false;
    dropPopRef.current = 1;
    setPhase('cooking');

    // Burst of playful steam/sizzle bubbles on drop
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.35;
      particlesRef.current.push({
        kind: 'steam',
        x: COOK_CENTER.x + Math.cos(ang) * (20 + Math.random() * 55),
        y: COOK_CENTER.y + Math.sin(ang) * (12 + Math.random() * 30),
        vx: Math.cos(ang) * (22 + Math.random() * 30),
        vy: -38 - Math.random() * 38,
        size: 14 + Math.random() * 14,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        color: '#fff9ef',
        alpha: 0.65,
      });
    }
  }, []);

  // Global pointer tracking for drag-and-drop ingredients (touch-first!)
  useEffect(() => {
    if (!open || !dragging) return;

    const onMove = (e: PointerEvent) => {
      const over = isPointInCookware(e.clientX, e.clientY);
      setDragging((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY) > 10;
        return { ...prev, clientX: e.clientX, clientY: e.clientY, moved, overCookware: over };
      });
    };

    const onUp = (e: PointerEvent) => {
      const cur = draggingRef.current;
      setDragging(null);
      if (!cur || phaseRef.current !== 'idle') return;
      const droppedIn = cur.moved && isPointInCookware(e.clientX, e.clientY);
      if (droppedIn) {
        startCookingWithIngredient(cur.id);
      } else {
        showHint(
          cookwareRef.current === 'pot'
            ? '¡Arrastra el ingrediente hasta la olla!'
            : '¡Arrastra el ingrediente hasta la sartén!',
        );
      }
    };

    const onCancel = () => {
      setDragging(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [open, dragging !== null, isPointInCookware, showHint, startCookingWithIngredient]);

  // Main live HTML5 Canvas animation & cooking progress loop
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    let last = performance.now();
    let emitAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const time = now / 1000;

      // Advance doneness meter only while cooking
      if (phaseRef.current === 'cooking' && activeIngRef.current) {
        const def = INGREDIENTS.find((item) => item.id === activeIngRef.current) ?? INGREDIENTS[0];
        const next = Math.min(1, progressRef.current + dt / def.cookDuration);
        progressRef.current = next;
        setProgress(next);

        if (next >= BURN_START && !burnedSoundRef.current) {
          burnedSoundRef.current = true;
          soundEngine.playMouseEscape();
        }
      }

      if (dropPopRef.current > 0) {
        dropPopRef.current = Math.max(0, dropPopRef.current - dt * 3.8);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.round(STAGE_W * dpr);
        const targetH = Math.round(STAGE_H * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, STAGE_W, STAGE_H);

          // 1. Background watercolor top-down stove
          const img = stoveImgRef.current;
          if (img && img.complete) {
            ctx.drawImage(img, 0, 0, STAGE_W, STAGE_H);
          } else {
            ctx.fillStyle = '#f6e7d1';
            ctx.fillRect(0, 0, STAGE_W, STAGE_H);
          }

          // 2. Live subtle blue gas flame glow beneath cookware
          const flamePulse = 0.85 + Math.sin(time * 13) * 0.12 + (phaseRef.current === 'cooking' ? 0.12 : 0);
          const flameGlow = ctx.createRadialGradient(
            FLAME_CENTER.x,
            FLAME_CENTER.y,
            10,
            FLAME_CENTER.x,
            FLAME_CENTER.y,
            148 * flamePulse,
          );
          flameGlow.addColorStop(0, 'rgba(116, 198, 255, 0.34)');
          flameGlow.addColorStop(0.55, 'rgba(90, 170, 240, 0.12)');
          flameGlow.addColorStop(1, 'rgba(90, 170, 240, 0)');
          ctx.fillStyle = flameGlow;
          ctx.beginPath();
          ctx.ellipse(FLAME_CENTER.x, FLAME_CENTER.y, 152 * flamePulse, 52 * flamePulse, 0, 0, Math.PI * 2);
          ctx.fill();

          const isBurned = progressRef.current >= BURN_START && (phaseRef.current === 'cooking' || phaseRef.current === 'tasting' || phaseRef.current === 'result');
          const isCooking = phaseRef.current === 'cooking';

          // 3. Cookware layer: Sartén uses the illustration directly; Olla renders a mint watercolor pot over the burner
          if (cookwareRef.current === 'pot') {
            drawOllaOverlay(ctx, time, isCooking, isBurned);
          } else {
            // Subtle live oil shimmer ripples inside the illustration's pan
            if (isBurned) {
              ctx.fillStyle = 'rgba(42, 30, 24, 0.45)';
              ctx.beginPath();
              ctx.ellipse(COOK_CENTER.x, COOK_CENTER.y, 192, 108, 0, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.save();
              ctx.strokeStyle = 'rgba(255, 250, 230, 0.52)';
              ctx.lineWidth = 2.4;
              for (let i = 0; i < 2; i++) {
                const ph = (time * (isCooking ? 0.85 : 0.42) + i * 0.5) % 1;
                ctx.globalAlpha = (1 - ph) * (isCooking ? 0.58 : 0.32);
                ctx.beginPath();
                ctx.ellipse(COOK_CENTER.x, COOK_CENTER.y, 44 + ph * 130, 22 + ph * 72, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              ctx.restore();
            }
          }

          // 4. Pulsing drop-target guide ring while idle
          if (phaseRef.current === 'idle') {
            const dragState = draggingRef.current;
            const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
            ctx.save();
            ctx.setLineDash([12, 10]);
            ctx.lineDashOffset = -time * 24;
            if (dragState?.overCookware) {
              ctx.strokeStyle = 'rgba(247, 200, 74, 0.95)';
              ctx.fillStyle = 'rgba(255, 238, 166, 0.24)';
              ctx.lineWidth = 5;
            } else if (dragState) {
              ctx.strokeStyle = 'rgba(255, 250, 236, 0.9)';
              ctx.fillStyle = 'rgba(255, 248, 224, 0.14)';
              ctx.lineWidth = 4;
            } else {
              ctx.strokeStyle = `rgba(255, 250, 235, ${0.42 + pulse * 0.34})`;
              ctx.fillStyle = 'rgba(255, 250, 235, 0)';
              ctx.lineWidth = 3;
            }
            ctx.beginPath();
            ctx.ellipse(COOK_CENTER.x, COOK_CENTER.y, 184 + (dragState?.overCookware ? 10 : 0), 104 + (dragState?.overCookware ? 6 : 0), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // 5. Ingredient rendered inside the active pan/pot
          if (activeIngRef.current && phaseRef.current !== 'idle') {
            const popScale = 1 + Math.sin(dropPopRef.current * Math.PI) * 0.18;
            const baseScale = cookwareRef.current === 'pot' ? 1.48 : 1.38;
            drawIngredientArt(
              ctx,
              activeIngRef.current,
              COOK_CENTER.x,
              COOK_CENTER.y + 4,
              baseScale * popScale,
              progressRef.current,
              time,
              isCooking,
            );
          }

          // 6. Emit cozy steam, sizzle bubbles, sparkles (sweet spot), or thick smoke (burned)
          emitAccum += dt;
          const emitRate = isBurned ? 0.055 : isCooking ? 0.085 : 0.26;
          if (emitAccum >= emitRate) {
            emitAccum = 0;
            if (isBurned) {
              particlesRef.current.push({
                kind: 'smoke',
                x: COOK_CENTER.x + (Math.random() - 0.5) * 185,
                y: COOK_CENTER.y + (Math.random() - 0.5) * 75,
                vx: (Math.random() - 0.5) * 34,
                vy: -58 - Math.random() * 44,
                size: 20 + Math.random() * 24,
                life: 0,
                maxLife: 1.4 + Math.random() * 0.7,
                color: Math.random() > 0.45 ? '#5e5652' : '#3e3835',
                alpha: 0.62,
              });
            } else {
              // Rising gentle steam
              particlesRef.current.push({
                kind: 'steam',
                x: COOK_CENTER.x + (Math.random() - 0.5) * 180,
                y: COOK_CENTER.y + (Math.random() - 0.5) * 60,
                vx: (Math.random() - 0.5) * 20,
                vy: -36 - Math.random() * 28,
                size: 16 + Math.random() * 18,
                life: 0,
                maxLife: 1.35 + Math.random() * 0.6,
                color: '#fffaf0',
                alpha: isCooking ? 0.48 : 0.28,
              });
              // Tiny oil/broth sizzle bubbles when cooking
              if (isCooking) {
                particlesRef.current.push({
                  kind: 'bubble',
                  x: COOK_CENTER.x + (Math.random() - 0.5) * 260,
                  y: COOK_CENTER.y + (Math.random() - 0.5) * 120,
                  vx: (Math.random() - 0.5) * 10,
                  vy: -8 - Math.random() * 14,
                  size: 4 + Math.random() * 6,
                  life: 0,
                  maxLife: 0.55 + Math.random() * 0.3,
                  color: '#fff7d6',
                  alpha: 0.75,
                });
              }
              // Golden sparkles inside sweet spot!
              if (isCooking && progressRef.current >= SWEET_START && progressRef.current <= SWEET_END) {
                particlesRef.current.push({
                  kind: 'sparkle',
                  x: COOK_CENTER.x + (Math.random() - 0.5) * 190,
                  y: COOK_CENTER.y + (Math.random() - 0.5) * 90,
                  vx: (Math.random() - 0.5) * 32,
                  vy: -42 - Math.random() * 34,
                  size: 8 + Math.random() * 6,
                  life: 0,
                  maxLife: 0.65,
                  color: '#ffdf6b',
                  alpha: 0.95,
                });
              }
            }
          }

          // Update & draw particles
          const parts = particlesRef.current;
          for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              parts.splice(i, 1);
              continue;
            }
            const t = p.life / p.maxLife;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === 'steam' || p.kind === 'smoke') {
              p.x += Math.sin(time * 3 + i) * 12 * dt;
              const grow = p.size * (0.75 + t * 1.15);
              ctx.globalAlpha = p.alpha * (1 - t);
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, grow, 0, Math.PI * 2);
              ctx.fill();
            } else if (p.kind === 'bubble') {
              ctx.globalAlpha = p.alpha * (1 - t);
              ctx.strokeStyle = p.color;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * (0.6 + t * 0.7), 0, Math.PI * 2);
              ctx.stroke();
            } else if (p.kind === 'sparkle') {
              ctx.save();
              ctx.globalAlpha = p.alpha * (1 - t);
              ctx.translate(p.x, p.y);
              ctx.rotate(t * 1.5);
              ctx.fillStyle = p.color;
              const r = p.size * (1 - t * 0.45);
              ctx.beginPath();
              ctx.moveTo(0, -r);
              ctx.quadraticCurveTo(0, 0, r, 0);
              ctx.quadraticCurveTo(0, 0, 0, r);
              ctx.quadraticCurveTo(0, 0, -r, 0);
              ctx.quadraticCurveTo(0, 0, 0, -r);
              ctx.fill();
              ctx.restore();
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open]);

  if (!open) return null;

  const activeDef = activeIngredient
    ? INGREDIENTS.find((item) => item.id === activeIngredient) ?? INGREDIENTS[0]
    : null;
  const draggedDef = dragging
    ? INGREDIENTS.find((item) => item.id === dragging.id) ?? INGREDIENTS[0]
    : null;
  const portrait = stage === 3 ? ASSETS.adultPortrait : ASSETS.kittenPortrait;
  const isBurnedNow = phase === 'cooking' && progress >= BURN_START;
  const inSweetSpot = phase === 'cooking' && progress >= SWEET_START && progress <= SWEET_END;

  const handleServe = () => {
    // Anti-double-tap guard: serve & XP reward execute strictly ONCE per dish
    if (phase !== 'cooking' || serveLockedRef.current || !activeDef) return;
    serveLockedRef.current = true;
    soundEngine.unlock();
    soundEngine.playEat();

    const dishName = cookware === 'pot' ? activeDef.potDish : activeDef.panDish;
    const evaluated = evaluateCook(progressRef.current, dishName);
    setResult(evaluated);
    setPhase('tasting');

    // Burst golden sparkles inside canvas if Gran cocinero!
    if (evaluated.verdict === 'master') {
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
        particlesRef.current.push({
          kind: 'sparkle',
          x: COOK_CENTER.x + Math.cos(ang) * 28,
          y: COOK_CENTER.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * (75 + Math.random() * 65),
          vy: Math.sin(ang) * (50 + Math.random() * 45) - 35,
          size: 11 + Math.random() * 7,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#ffe06b' : '#fff5c8',
          alpha: 1,
        });
      }
    }

    tasteTimerRef.current = window.setTimeout(() => {
      tasteTimerRef.current = null;
      if (!rewardedRef.current) {
        rewardedRef.current = true;
        onCompleteTasting(evaluated);
      }
      if (evaluated.verdict === 'master') {
        soundEngine.playGrowthFanfare();
      } else if (evaluated.verdict === 'good') {
        soundEngine.playPurr();
      } else {
        soundEngine.playMouseEscape();
      }
      setPhase('result');
    }, 900);
  };

  const resetForNextDish = () => {
    soundEngine.playSoftClick();
    setPhase('idle');
    setActiveIngredient(null);
    setProgress(0);
    progressRef.current = 0;
    setResult(null);
    setHint(null);
    serveLockedRef.current = false;
    rewardedRef.current = false;
    burnedSoundRef.current = false;
    particlesRef.current = [];
  };

  const verdictBadgeClass =
    result?.verdict === 'master'
      ? 'bg-gradient-to-r from-[#f8d77a] to-[#f4a57d] text-[#593616] border-[#cc8a29]/50 shadow-[0_6px_18px_rgba(224,158,52,0.38)]'
      : result?.verdict === 'good'
        ? 'bg-[#ddf2e6] text-[#2e6b4e] border-[#7fb599]/50'
        : result?.verdict === 'raw'
          ? 'bg-[#f4ece2] text-[#7c614c] border-[#cbb7a1]/55'
          : 'bg-[#f8dfd9] text-[#9b4437] border-[#d98574]/55';

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-40 overflow-hidden select-none touch-none bg-[#f5e7d2]"
    >
      {/* Top-down live watercolor stove Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        aria-label="Minijuego de cocina en la estufa"
      />

      {/* Top HUD: Title, Sartén/Olla switcher, Close button */}
      <header className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="watercolor-panel pointer-events-auto rounded-full px-2.5 py-1 sm:px-3.5 sm:py-1.5 flex items-center gap-1.5 shadow-sm">
          <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#e48653] shrink-0" strokeWidth={2.4} />
          <span className="font-display font-bold text-[10.5px] sm:text-sm text-[#5a4232] whitespace-nowrap">
            Estufa de Miel
          </span>
        </div>

        {/* Dynamic Cookware Selector (Sartén / Olla) */}
        <div
          className="watercolor-panel pointer-events-auto rounded-full p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1 shadow-sm"
          role="group"
          aria-label="Elegir utensilio"
        >
          <button
            type="button"
            disabled={phase !== 'idle'}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSoftClick();
              setCookware('pan');
            }}
            className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full font-display font-semibold text-[10px] sm:text-xs transition-all cursor-pointer touch-none disabled:opacity-60 disabled:cursor-default ${
              cookware === 'pan'
                ? 'bg-[#e49274] text-white shadow-xs'
                : 'text-[#6c4f3b] hover:bg-[#f2e2ce]/70'
            }`}
          >
            🍳 Sartén
          </button>
          <button
            type="button"
            disabled={phase !== 'idle'}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSoftClick();
              setCookware('pot');
            }}
            className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full font-display font-semibold text-[10px] sm:text-xs transition-all cursor-pointer touch-none disabled:opacity-60 disabled:cursor-default ${
              cookware === 'pot'
                ? 'bg-[#7db3a5] text-white shadow-xs'
                : 'text-[#6c4f3b] hover:bg-[#f2e2ce]/70'
            }`}
          >
            🍲 Olla
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playSoftClick();
            onClose();
          }}
          className="watercolor-btn pointer-events-auto w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[#7d5e48] cursor-pointer touch-none shrink-0"
          aria-label="Cerrar estufa"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.4} />
        </button>
      </header>

      {/* Drag Hint Toast (when player taps without dragging onto cookware) */}
      {phase === 'idle' && (
        <div className="absolute top-12 sm:top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-2 max-w-[92%]">
          <div
            className={`rounded-full px-3 py-1 sm:px-4 sm:py-1.5 font-display font-semibold text-[9.5px] sm:text-xs shadow-sm border transition-all whitespace-nowrap ${
              hint
                ? 'bg-[#fff2d6] text-[#9b5b1e] border-[#e6b35a] animate-pop-in'
                : 'watercolor-panel text-[#6e503a] border-[#d8bfa1]/60'
            }`}
          >
            {hint ?? (cookware === 'pot' ? 'Arrastra un ingrediente a la olla para cocinar' : 'Arrastra un ingrediente a la sartén para cocinar')}
          </div>
        </div>
      )}

      {/* Bottom Ingredient Tray (drag-and-drop ONLY) */}
      {phase === 'idle' && (
        <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[96%] max-w-[660px]">
          <div className="watercolor-panel rounded-[22px] sm:rounded-[26px] px-2 py-1.5 sm:px-3 sm:py-2 flex items-center justify-center gap-1.5 sm:gap-2.5 shadow-lg">
            {INGREDIENTS.map((item) => {
              const isBeingDragged = dragging?.id === item.id;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    soundEngine.playSoftClick();
                    setDragging({
                      id: item.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      moved: false,
                      overCookware: false,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      showHint(
                        cookware === 'pot'
                          ? '¡Arrastra el ingrediente hasta la olla!'
                          : '¡Arrastra el ingrediente hasta la sartén!',
                      );
                    }
                  }}
                  className={`flex-1 min-w-0 rounded-2xl px-1.5 py-1.5 sm:px-2.5 sm:py-2 border-2 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 cursor-grab active:cursor-grabbing touch-none transition-transform select-none ${
                    isBeingDragged ? 'opacity-40 scale-95' : 'hover:-translate-y-0.5 active:scale-95'
                  }`}
                  style={{
                    backgroundColor: item.bgTint,
                    borderColor: `${item.accent}66`,
                  }}
                  aria-label={`Arrastrar ${item.name}`}
                >
                  <IngredientIcon id={item.id} />
                  <span className="font-display font-bold text-[9.5px] sm:text-xs text-[#5a4232] leading-tight whitespace-nowrap">
                    {item.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Cooking Bar & Servir / Retirar button */}
      {phase === 'cooking' && (
        <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[96%] max-w-[740px]">
          <div className="watercolor-panel rounded-[22px] sm:rounded-[26px] px-2.5 py-2 sm:px-4 sm:py-2.5 flex items-center gap-2 sm:gap-3.5 shadow-lg">
            {/* Doneness Meter */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[8.5px] sm:text-[10.5px] font-bold mb-1 px-0.5">
                <span className="text-[#8a6b54]">Crudo</span>
                <span className={inSweetSpot ? 'text-[#c27a17] animate-pulse' : 'text-[#3c7b59]'}>
                  {inSweetSpot ? '★ ¡Centro exacto!' : 'Término medio'}
                </span>
                <span className={isBurnedNow ? 'text-[#b43c2c] animate-pulse' : 'text-[#b45a4a]'}>
                  {isBurnedNow ? '¡Quemado!' : 'Quemado'}
                </span>
              </div>

              <div className="relative h-5 sm:h-6 w-full rounded-full overflow-hidden border-2 border-[#7b573e]/40 shadow-inner flex">
                {/* Crudo (0..38%) */}
                <div className="h-full bg-[#e8d9c8]" style={{ width: `${RAW_END * 100}%` }} />
                {/* Término medio left (38..54%) */}
                <div className="h-full bg-[#9ad2b0]" style={{ width: `${(SWEET_START - RAW_END) * 100}%` }} />
                {/* Sweet spot center (54..64%) */}
                <div
                  className="h-full bg-gradient-to-r from-[#f6d05e] via-[#ffec99] to-[#f6d05e]"
                  style={{ width: `${(SWEET_END - SWEET_START) * 100}%` }}
                />
                {/* Término medio right (64..82%) */}
                <div className="h-full bg-[#9ad2b0]" style={{ width: `${(BURN_START - SWEET_END) * 100}%` }} />
                {/* Quemado (82..100%) */}
                <div className="h-full bg-[#d87c6a]" style={{ width: `${(1 - BURN_START) * 100}%` }} />

                {/* Moving Doneness Needle */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 sm:w-3 h-7 sm:h-8 rounded-full bg-[#fffaf2] border-2 border-[#5a3b27] shadow-md pointer-events-none"
                  style={{ left: `${Math.max(1.5, Math.min(98.5, progress * 100))}%` }}
                />
              </div>
            </div>

            {/* Servir / Retirar Button */}
            <button
              type="button"
              onClick={handleServe}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-full font-display font-bold text-[10.5px] sm:text-sm text-white border shadow-md active:scale-95 transition-all cursor-pointer touch-none whitespace-nowrap shrink-0 ${
                inSweetSpot
                  ? 'bg-[#e3a233] hover:bg-[#d29224] border-[#9e6612]/40 animate-pulse'
                  : isBurnedNow
                    ? 'bg-[#b75d4c] hover:bg-[#a64f3e] border-[#783123]/40'
                    : 'bg-[#e49274] hover:bg-[#d88161] border-[#b9674b]/35'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2.4} />
              Servir / Retirar
            </button>
          </div>
        </div>
      )}

      {/* Floating dragged ingredient following finger/cursor */}
      {dragging && draggedDef && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: dragging.clientX, top: dragging.clientY }}
        >
          <div
            className={`rounded-2xl px-3 py-2 border-2 shadow-xl flex flex-col items-center gap-0.5 transition-transform ${
              dragging.overCookware ? 'scale-125 ring-4 ring-[#f6d05e]/75' : 'scale-110'
            }`}
            style={{
              backgroundColor: draggedDef.bgTint,
              borderColor: draggedDef.accent,
            }}
          >
            <IngredientIcon id={draggedDef.id} />
            <span className="font-display font-bold text-[10px] text-[#5a4232] leading-none">
              {draggedDef.name}
            </span>
          </div>
        </div>
      )}

      {/* Tasting Reaction Overlay */}
      {phase === 'tasting' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#4d3728]/25 backdrop-blur-[2px] p-3">
          <div className="animate-pop-in watercolor-panel rounded-[28px] px-6 py-4 flex flex-col items-center gap-2 text-center shadow-xl">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-[3px] border-[#e7be89] bg-[#fff5e7] shadow-md animate-bounce">
              <img
                src={portrait}
                alt="Miel probando el platillo"
                className={`w-full h-full object-cover ${stage === 2 ? 'scale-120' : 'scale-108'}`}
              />
            </div>
            <div className="font-display font-bold text-sm sm:text-base text-[#5a4232]">
              Miel está probando...
            </div>
          </div>
        </div>
      )}

      {/* Verdict Result Overlay (STRICT XP: badge ONLY on "Gran cocinero"!) */}
      {phase === 'result' && result && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#4d3728]/30 backdrop-blur-[2px] p-3">
          <div className="animate-pop-in watercolor-panel max-w-[390px] w-full rounded-[28px] px-5 py-4 sm:px-6 sm:py-5 text-center shadow-xl flex flex-col items-center">
            {result.verdict === 'master' && (
              <div className="flex items-center gap-1 text-[#d99426] animate-bounce mb-1">
                <Sparkles className="w-5 h-5" />
                <Award className="w-6 h-6" />
                <Sparkles className="w-5 h-5" />
              </div>
            )}

            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-[3px] border-[#e7be89] bg-[#fff5e7] shadow-sm mb-2">
              <img
                src={portrait}
                alt="Reacción de Miel"
                className={`w-full h-full object-cover ${
                  result.verdict === 'burned' ? 'grayscale-[35%] scale-105' : stage === 2 ? 'scale-120' : 'scale-108'
                }`}
              />
            </div>

            <div className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full border font-display font-bold text-base sm:text-lg ${verdictBadgeClass}`}>
              {result.label}
            </div>

            <div className="mt-1 text-[10px] sm:text-xs font-semibold text-[#8c6e58]">
              {result.dishName}
            </div>

            {/* Strictly show XP badge ONLY when xpEarned > 0 ("Gran cocinero") */}
            <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
              {result.verdict === 'master' && result.xpEarned > 0 && (
                <span className="px-3 py-1 rounded-full font-display font-bold text-xs sm:text-sm bg-[#fdf1da] text-[#b87122] border border-[#e9c888] shadow-xs">
                  ✨ +{result.xpEarned} XP
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full font-display font-bold text-[11px] sm:text-xs bg-[#faeae4] text-[#a95a44] border border-[#e8c2b4]">
                Hambre {result.hungerDelta >= 0 ? `+${result.hungerDelta}` : result.hungerDelta}
              </span>
              <span className="px-2.5 py-1 rounded-full font-display font-bold text-[11px] sm:text-xs bg-[#fcf1d8] text-[#9e7426] border border-[#edd59c]">
                Felicidad {result.happinessDelta >= 0 ? `+${result.happinessDelta}` : result.happinessDelta}
              </span>
            </div>

            <p className="mt-2 text-[10.5px] sm:text-xs font-semibold text-[#7b5d47] leading-snug">
              {result.verdict === 'master'
                ? '¡Punto exacto! A Miel le encantó tu platillo.'
                : result.verdict === 'good'
                  ? '¡Buen término medio! Intenta el centro exacto para ganar XP.'
                  : result.verdict === 'raw'
                    ? 'Faltó un poquito de fuego. ¡Vuelve a intentarlo!'
                    : 'Se quemó un poco. ¡Retíralo antes la próxima vez!'}
            </p>

            <div className="mt-3.5 flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={resetForNextDish}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-white bg-[#e49274] hover:bg-[#d88161] border border-[#b9674b]/30 shadow-xs active:scale-95 transition-all cursor-pointer touch-none"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cocinar otra vez
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSoftClick();
                  onClose();
                }}
                className="watercolor-btn px-4 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-[#5a4232] cursor-pointer touch-none"
              >
                Volver a la cocina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
