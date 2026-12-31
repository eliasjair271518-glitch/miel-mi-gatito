import {
  KITCHEN_ZONES,
  LIVING_ZONES,
  type FloatingLabel,
  type FoodId,
  type Particle,
  type ToyState,
} from './types';

const INK = '#6f4c34';

/** Draws the animated watercolor aquarium inside the exact TV screen trapezoid */
export function drawTvAquarium(
  ctx: CanvasRenderingContext2D,
  tvOn: boolean,
  time: number,
  hovered: boolean,
) {
  const pts = LIVING_ZONES.tvScreen;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();
  ctx.clip();

  const x0 = 914;
  const y0 = 262;
  const w = 196;
  const h = 144;

  if (!tvOn) {
    // Cozy sleepy standby screen with soft reflection
    const offGrad = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
    offGrad.addColorStop(0, '#363a42');
    offGrad.addColorStop(0.5, '#2b2e35');
    offGrad.addColorStop(1, '#202227');
    ctx.fillStyle = offGrad;
    ctx.fillRect(x0, y0, w, h);

    // Subtle glass sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(x0 + 18, y0);
    ctx.lineTo(x0 + 68, y0);
    ctx.lineTo(x0 + 14, y0 + h);
    ctx.lineTo(x0 - 10, y0 + h);
    ctx.closePath();
    ctx.fill();

    // Small muted standby light & gentle moon icon
    ctx.fillStyle = 'rgba(255, 232, 198, 0.45)';
    ctx.beginPath();
    ctx.arc(x0 + w / 2, y0 + h / 2, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2f36';
    ctx.beginPath();
    ctx.arc(x0 + w / 2 + 6, y0 + h / 2 - 4, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bright pastel watercolor aquarium water
    const waterGrad = ctx.createLinearGradient(x0, y0, x0, y0 + h);
    waterGrad.addColorStop(0, '#b9e3f0');
    waterGrad.addColorStop(0.55, '#9ed4e8');
    waterGrad.addColorStop(1, '#84c2d9');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x0, y0, w, h);

    // Gentle sunlit caustic rays from top
    for (let i = 0; i < 3; i++) {
      const rx = x0 + 28 + i * 56 + Math.sin(time * 0.7 + i) * 10;
      const rayGrad = ctx.createLinearGradient(rx, y0, rx + 20, y0 + h);
      rayGrad.addColorStop(0, 'rgba(255, 255, 240, 0.34)');
      rayGrad.addColorStop(1, 'rgba(255, 255, 240, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx, y0);
      ctx.lineTo(rx + 26, y0);
      ctx.lineTo(rx + 42, y0 + h);
      ctx.lineTo(rx + 4, y0 + h);
      ctx.closePath();
      ctx.fill();
    }

    // Soft sandy bottom
    ctx.fillStyle = '#e7d5ab';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h - 18);
    ctx.quadraticCurveTo(x0 + 60, y0 + h - 25, x0 + 120, y0 + h - 15);
    ctx.quadraticCurveTo(x0 + 165, y0 + h - 10, x0 + w, y0 + h - 19);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.lineTo(x0, y0 + h);
    ctx.closePath();
    ctx.fill();

    // Pastel coral pebbles
    ctx.fillStyle = '#dfb0b6';
    ctx.beginPath();
    ctx.ellipse(x0 + 65, y0 + h - 14, 11, 7, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#b9a6d6';
    ctx.beginPath();
    ctx.ellipse(x0 + 148, y0 + h - 13, 9, 6, 0, Math.PI, 0);
    ctx.fill();

    // Swaying watercolor seaweed
    const drawWeed = (wx: number, wh: number, color: string, phase: number) => {
      const sway = Math.sin(time * 2.1 + phase) * 6;
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx, y0 + h - 12);
      ctx.quadraticCurveTo(wx + sway * 0.7, y0 + h - 12 - wh * 0.5, wx + sway, y0 + h - 12 - wh);
      ctx.stroke();
    };
    drawWeed(x0 + 22, 48, '#7ab992', 0);
    drawWeed(x0 + 34, 34, '#92c9a2', 1.2);
    drawWeed(x0 + 166, 56, '#71b08a', 2.4);
    drawWeed(x0 + 154, 36, '#8ac39a', 3.1);

    // Cute animated swimming fish helper
    const drawFish = (
      fx: number,
      fy: number,
      size: number,
      dir: 1 | -1,
      body: string,
      fin: string,
      phase: number,
    ) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(dir, 1);
      const tailWag = Math.sin(time * 7 + phase) * 2.6;

      // Tail fin
      ctx.fillStyle = fin;
      ctx.strokeStyle = 'rgba(92, 66, 48, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-size * 0.75, 0);
      ctx.lineTo(-size * 1.45, -size * 0.52 + tailWag);
      ctx.lineTo(-size * 1.45, size * 0.52 + tailWag);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Body
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, size, size * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top fin
      ctx.fillStyle = fin;
      ctx.beginPath();
      ctx.ellipse(-size * 0.1, -size * 0.65, size * 0.38, size * 0.22, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#3b2b20';
      ctx.beginPath();
      ctx.arc(size * 0.48, -size * 0.12, Math.max(1.6, size * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(size * 0.53, -size * 0.18, Math.max(0.8, size * 0.06), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    // 4 cheerful swimming fish matching the storybook palette
    const f1x = x0 + ((time * 24 + 40) % (w + 60)) - 30;
    const f1y = y0 + 68 + Math.sin(time * 2.2) * 8;
    drawFish(f1x, f1y, 13, 1, '#f4ba67', '#ec9a55', 0);

    const f2x = x0 + w - ((time * 19 + 20) % (w + 60)) + 30;
    const f2y = y0 + 44 + Math.sin(time * 1.9 + 1.5) * 6;
    drawFish(f2x, f2y, 10, -1, '#f1a7a9', '#e5868b', 1.7);

    const f3x = x0 + w - ((time * 28 + 110) % (w + 70)) + 35;
    const f3y = y0 + 96 + Math.sin(time * 2.5 + 3.0) * 6;
    drawFish(f3x, f3y, 11.5, -1, '#7fb4e2', '#6498ca', 2.9);

    const f4x = x0 + ((time * 32 + 120) % (w + 50)) - 25;
    const f4y = y0 + 104 + Math.sin(time * 3.1 + 0.7) * 4;
    drawFish(f4x, f4y, 8, 1, '#f4df83', '#e2c157', 4.1);

    // Rising bubbles
    for (let i = 0; i < 8; i++) {
      const bx = x0 + 24 + ((i * 23) % (w - 36)) + Math.sin(time * 2 + i * 1.3) * 4;
      const by = y0 + h - 18 - ((time * (22 + (i % 3) * 9) + i * 32) % (h - 22));
      const br = 2 + (i % 3) * 1.3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();

  // Gentle hover glow frame so player sees TV is clickable
  if (hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 244, 198, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

/** Draws draggable living room toys matching the watercolor storybook style */
export function drawToy(ctx: CanvasRenderingContext2D, toy: ToyState, time: number, hovered: boolean) {
  ctx.save();

  // Soft ground shadow
  ctx.fillStyle = 'rgba(104, 70, 44, 0.16)';
  ctx.beginPath();
  ctx.ellipse(toy.x, toy.y + 12, toy.radius * 0.9, toy.radius * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hovered && !toy.dragged) {
    ctx.strokeStyle = 'rgba(255, 232, 165, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(toy.x, toy.y, toy.radius + 7 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (toy.id === 'yarn') {
    // Trailing curly yarn thread
    ctx.strokeStyle = '#d98996';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(toy.x - toy.radius * 0.6, toy.y + 8);
    ctx.bezierCurveTo(
      toy.x - toy.radius - 16,
      toy.y + 18 + Math.sin(time * 3) * 4,
      toy.x - toy.radius - 28,
      toy.y + 4,
      toy.x - toy.radius - 40,
      toy.y + 14 + Math.cos(time * 2.5) * 3,
    );
    ctx.stroke();

    ctx.translate(toy.x, toy.y);
    ctx.rotate(toy.rotation);

    const grad = ctx.createRadialGradient(-6, -6, 3, 0, 0, toy.radius);
    grad.addColorStop(0, '#f8cdd4');
    grad.addColorStop(0.65, '#e89eaa');
    grad.addColorStop(1, '#cf7d8a');

    ctx.fillStyle = grad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, toy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crossed yarn strands
    ctx.strokeStyle = 'rgba(138, 66, 78, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, -2, toy.radius * 0.72, -0.7, 1.5);
    ctx.moveTo(-toy.radius * 0.85, -4);
    ctx.quadraticCurveTo(0, 8, toy.radius * 0.85, -6);
    ctx.moveTo(-toy.radius * 0.65, 11);
    ctx.quadraticCurveTo(2, -10, toy.radius * 0.72, 8);
    ctx.moveTo(-9, -toy.radius * 0.85);
    ctx.quadraticCurveTo(6, 0, -4, toy.radius * 0.85);
    ctx.stroke();
  } else if (toy.id === 'mouse') {
    ctx.translate(toy.x, toy.y);
    ctx.scale(toy.facing, 1);
    ctx.rotate(toy.rotation * 0.35);

    // Tail
    ctx.strokeStyle = '#d89fa4';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 3);
    ctx.bezierCurveTo(-30, 8, -36, -6, -45, 2 + Math.sin(time * 5) * 3);
    ctx.stroke();

    // Body
    const mGrad = ctx.createRadialGradient(4, -5, 2, 0, 0, 22);
    mGrad.addColorStop(0, '#c6d6ee');
    mGrad.addColorStop(0.7, '#99b2d8');
    mGrad.addColorStop(1, '#7993bd');
    ctx.fillStyle = mGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little round ears
    ctx.fillStyle = '#99b2d8';
    ctx.beginPath();
    ctx.arc(8, -12, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2bcc0';
    ctx.beginPath();
    ctx.arc(8, -12, 4, 0, Math.PI * 2);
    ctx.fill();

    // Pink nose & eye
    ctx.fillStyle = '#e58e93';
    ctx.beginPath();
    ctx.arc(21, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2b20';
    ctx.beginPath();
    ctx.arc(13, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy.id === 'wand') {
    // Handle position (toy.x, toy.y) -> fluttering tip (toy.tipX, toy.tipY)
    const handleEndX = toy.x - 28;
    const handleEndY = toy.y + 30;
    const tipX = toy.tipX;
    const tipY = toy.tipY;

    // Wooden stick
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handleEndX, handleEndY);
    ctx.lineTo(toy.x + 12, toy.y - 26);
    ctx.stroke();

    ctx.strokeStyle = '#c89b6e';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Curved twine string
    ctx.strokeStyle = 'rgba(130, 96, 68, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toy.x + 12, toy.y - 26);
    ctx.quadraticCurveTo((toy.x + tipX) * 0.5 + 10, (toy.y + tipY) * 0.5 - 12, tipX, tipY);
    ctx.stroke();

    // Colorful fluttering feathers cluster
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(Math.sin(time * 7) * 0.28 + 0.35);

    const drawFeather = (angle: number, len: number, fill: string) => {
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = fill;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-7, len * 0.45, 0, len);
      ctx.quadraticCurveTo(7, len * 0.45, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawFeather(-0.45, 24, '#f29e9a');
    drawFeather(0, 29, '#f6d47d');
    drawFeather(0.45, 23, '#88c5b4');

    // Tiny golden bell
    ctx.fillStyle = '#f2c96b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/** Draws the cozy ceramic cat bowl in the Kitchen */
export function drawCatBowl(
  ctx: CanvasRenderingContext2D,
  waterLevel: number,
  dirty: boolean,
  hovered: boolean,
  time: number,
) {
  const { x, y } = KITCHEN_ZONES.bowlSpot;
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow
  ctx.fillStyle = 'rgba(104, 70, 44, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 44, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hovered) {
    ctx.strokeStyle = 'rgba(255, 236, 178, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 49, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ceramic dish outer body (mint-cream matching kitchen fridge!)
  const bowlGrad = ctx.createLinearGradient(-38, -8, 38, 18);
  bowlGrad.addColorStop(0, '#c6e8dc');
  bowlGrad.addColorStop(0.55, '#a8d5c6');
  bowlGrad.addColorStop(1, '#8cbda9');

  ctx.fillStyle = bowlGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.lineTo(-42, 12);
  ctx.quadraticCurveTo(0, 26, 42, 12);
  ctx.lineTo(36, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny cute painted paw emblem on front of bowl
  ctx.fillStyle = 'rgba(255, 249, 238, 0.8)';
  ctx.beginPath();
  ctx.arc(0, 9, 4.2, 0, Math.PI * 2);
  ctx.arc(-5, 4.2, 2, 0, Math.PI * 2);
  ctx.arc(0, 2.2, 2, 0, Math.PI * 2);
  ctx.arc(5, 4.2, 2, 0, Math.PI * 2);
  ctx.fill();

  // Bowl interior rim
  ctx.fillStyle = '#faf3e6';
  ctx.beginPath();
  ctx.ellipse(0, -6, 36, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (dirty) {
    // Little harmless crumb smudges indicating it wants a wash!
    ctx.fillStyle = 'rgba(166, 122, 82, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-10, -5, 8, 3.8, 0.2, 0, Math.PI * 2);
    ctx.ellipse(12, -3, 7, 3.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(2, -9, 5, 2.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (waterLevel > 12) {
    // Fresh shimmering pastel blue water
    const fillScale = 0.68 + (waterLevel / 100) * 0.24;
    ctx.fillStyle = 'rgba(155, 214, 238, 0.82)';
    ctx.beginPath();
    ctx.ellipse(0, -5, 34 * fillScale, 9.8 * fillScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gentle water shimmer ripple
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(
      Math.sin(time * 2.2) * 3,
      -5,
      (12 + Math.sin(time * 3) * 3) * fillScale,
      3.5 * fillScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.restore();
}

/** Running faucet water stream in the kitchen sink when washing / filling */
export function drawSinkWater(ctx: CanvasRenderingContext2D, activeTimer: number, time: number) {
  if (activeTimer <= 0) return;
  const alpha = Math.min(1, activeTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha;

  const fx = 916;
  const fy = 336;
  const wobble = Math.sin(time * 22) * 1.8;

  const streamGrad = ctx.createLinearGradient(fx, fy, fx, fy + 66);
  streamGrad.addColorStop(0, 'rgba(218, 246, 255, 0.92)');
  streamGrad.addColorStop(1, 'rgba(156, 218, 242, 0.72)');

  ctx.fillStyle = streamGrad;
  ctx.beginPath();
  ctx.moveTo(fx - 4.5, fy);
  ctx.quadraticCurveTo(fx - 6 + wobble, fy + 34, fx - 5.5, fy + 64);
  ctx.lineTo(fx + 5.5, fy + 64);
  ctx.quadraticCurveTo(fx + 6 + wobble, fy + 34, fx + 4.5, fy);
  ctx.closePath();
  ctx.fill();

  // Splash ripples inside sink
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  const r = 10 + ((time * 36) % 24);
  ctx.globalAlpha = alpha * Math.max(0, 1 - (r - 10) / 24);
  ctx.beginPath();
  ctx.ellipse(fx, fy + 64, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/** Draws a subtle glowing watercolor ring around hovered interactive zones */
export function drawZoneHoverHint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  time: number,
) {
  ctx.save();
  const pulse = 0.55 + Math.sin(time * 4) * 0.15;
  ctx.strokeStyle = `rgba(255, 245, 210, ${pulse})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // Clean small rounded storybook label
  ctx.font = '600 16px "Fredoka", sans-serif';
  const tw = ctx.measureText(label).width;
  const lx = Math.max(70, Math.min(1210, x + w / 2));
  const ly = Math.max(92, y - 14);
  ctx.fillStyle = 'rgba(255, 250, 242, 0.94)';
  ctx.strokeStyle = 'rgba(138, 102, 76, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(lx - tw / 2 - 14, ly - 16, tw + 28, 30, 15);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5a4232';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx, ly - 0.5);
  ctx.restore();
}

/** Draws a floating dragged food item on the canvas */
export function drawDraggedFood(ctx: CanvasRenderingContext2D, foodId: FoodId, x: number, y: number, time: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 8) * 3);

  // Soft warm glow behind food so it's unmistakable while dragging
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 38);
  glow.addColorStop(0, 'rgba(255, 248, 224, 0.9)');
  glow.addColorStop(1, 'rgba(255, 248, 224, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (foodId === 'milk') {
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.roundRect(-14, -12, 28, 32, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7a9a5';
    ctx.beginPath();
    ctx.roundRect(-11, -22, 22, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b9e0ec';
    ctx.fillRect(-10, -2, 20, 10);
  } else if (foodId === 'salmon') {
    ctx.fillStyle = '#f29f85';
    ctx.beginPath();
    ctx.roundRect(-24, -14, 48, 28, 12);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fff0e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -11);
    ctx.lineTo(-4, 11);
    ctx.moveTo(2, -12);
    ctx.lineTo(10, 12);
    ctx.stroke();
  } else if (foodId === 'tuna') {
    ctx.fillStyle = '#9ac4d6';
    ctx.beginPath();
    ctx.ellipse(0, 8, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d3e4ea';
    ctx.beginPath();
    ctx.roundRect(-24, -8, 48, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eba49c';
    ctx.beginPath();
    ctx.ellipse(0, -8, 21, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (foodId === 'sardine') {
    ctx.fillStyle = '#9dbad4';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(27, -9);
    ctx.lineTo(27, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#31231b';
    ctx.beginPath();
    ctx.arc(-15, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (foodId === 'chicken') {
    ctx.fillStyle = '#e7b57c';
    ctx.beginPath();
    ctx.ellipse(-3, 0, 20, 14, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8f0e0';
    ctx.beginPath();
    ctx.roundRect(11, -5, 16, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(27, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(27, 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // kibble bowl
    ctx.fillStyle = '#d9b998';
    ctx.beginPath();
    ctx.ellipse(0, 6, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a8744c';
    [
      [-9, 1],
      [0, -3],
      [10, 1],
      [-4, 6],
      [6, 6],
    ].forEach(([kx, ky]) => {
      ctx.beginPath();
      ctx.arc(kx, ky, 5.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  particles.forEach((pt) => {
    const t = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    const alpha = t < 0.2 ? t / 0.2 : Math.max(0, (1 - t) / 0.8);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);

    if (pt.kind === 'heart') {
      const s = pt.size * (0.75 + 0.35 * Math.sin(t * Math.PI));
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = 'rgba(130, 74, 72, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.4);
      ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.6, -s, 0, -s * 0.35);
      ctx.bezierCurveTo(s * 0.6, -s, s, -s * 0.3, 0, s * 0.4);
      ctx.fill();
      ctx.stroke();
    } else if (pt.kind === 'sparkle') {
      const s = pt.size * (0.6 + 0.6 * Math.sin(t * Math.PI));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(0, 0, s, 0);
      ctx.quadraticCurveTo(0, 0, 0, s);
      ctx.quadraticCurveTo(0, 0, -s, 0);
      ctx.quadraticCurveTo(0, 0, 0, -s);
      ctx.fill();
    } else if (pt.kind === 'zzz') {
      const s = pt.size * (0.8 + t * 0.45);
      ctx.font = `700 ${s}px "Fredoka", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(255, 252, 245, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(pt.text || 'Z', 0, 0);
      ctx.fillStyle = pt.color;
      ctx.fillText(pt.text || 'Z', 0, 0);
    } else if (pt.kind === 'bubble') {
      ctx.fillStyle = 'rgba(224, 248, 255, 0.45)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(-pt.size * 0.3, -pt.size * 0.3, pt.size * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'steam') {
      ctx.fillStyle = 'rgba(255, 252, 248, 0.65)';
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (0.7 + t * 1.1), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'drop') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * 0.65, pt.size, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // crumb
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });
}

export function drawFloatingLabels(ctx: CanvasRenderingContext2D, labels: FloatingLabel[]) {
  labels.forEach((lbl) => {
    const t = lbl.life / lbl.maxLife;
    const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 20px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.96)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeText(lbl.text, lbl.x, lbl.y);
    ctx.fillStyle = lbl.color;
    ctx.fillText(lbl.text, lbl.x, lbl.y);
    ctx.restore();
  });
}

/** Fluffy soap foam puffs & glistening water droplets rendered around Miel during bath time */
export function drawBathCatEffects(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  soapLevel: number,
  wetLevel: number,
  time: number,
) {
  if (soapLevel > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, soapLevel);
    const puffs = [
      { ox: -28, oy: -46, r: 14 },
      { ox: -8, oy: -72, r: 16 },
      { ox: 14, oy: -66, r: 13 },
      { ox: 28, oy: -42, r: 15 },
      { ox: -16, oy: -28, r: 13 },
      { ox: 12, oy: -24, r: 14 },
      { ox: 0, oy: -90, r: 11 },
    ];
    puffs.forEach((pf, i) => {
      const wobble = Math.sin(time * 3.5 + i * 1.1) * 1.8;
      const r = pf.r * (0.7 + 0.35 * soapLevel);
      ctx.fillStyle = 'rgba(246, 252, 255, 0.9)';
      ctx.strokeStyle = 'rgba(138, 186, 208, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + pf.ox + wobble, y + pf.oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny glossy bubble shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(x + pf.ox + wobble - r * 0.3, y + pf.oy - r * 0.3, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  if (wetLevel > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.9, wetLevel);
    for (let i = 0; i < 6; i++) {
      const fall = ((time * 55 + i * 19) % 42);
      const dx = x - 28 + i * 11 + Math.sin(time * 2 + i) * 3;
      const dy = y - 62 + fall;
      ctx.fillStyle = 'rgba(155, 218, 240, 0.85)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3.2, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Cozy front water surface & porcelain lip rendered in front of Miel's lower body when soaking inside the pink tub */
export function drawPinkTubWaterOverlay(
  ctx: CanvasRenderingContext2D,
  time: number,
  soapLevel: number,
  isBathing: boolean,
) {
  ctx.save();
  const cx = 634;
  const cy = 516;

  // Soft translucent warm bath water hugging Miel's paws
  const waterGrad = ctx.createLinearGradient(cx, cy - 10, cx, cy + 28);
  waterGrad.addColorStop(0, 'rgba(182, 232, 248, 0.72)');
  waterGrad.addColorStop(1, 'rgba(136, 206, 232, 0.85)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 74, 24, 0, 0, Math.PI);
  ctx.fill();

  // Gentle water ripple lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const rShift = Math.sin(time * 2.8) * 6;
  ctx.beginPath();
  ctx.ellipse(cx + rShift * 0.4, cy + 8, 46 + Math.sin(time * 3.1) * 4, 8, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Fluffy watercolor soap bubbles resting along the front rim
  const bubbles = [
    { ox: -54, oy: 4, r: 10 },
    { ox: -36, oy: 12, r: 13 },
    { ox: -16, oy: 14, r: 11 },
    { ox: 4, oy: 16, r: 14 },
    { ox: 26, oy: 13, r: 12 },
    { ox: 46, oy: 8, r: 11 },
    { ox: 60, oy: 1, r: 9 },
  ];
  const foamBoost = isBathing ? 1.15 : 0.9 + soapLevel * 0.25;
  bubbles.forEach((b, i) => {
    const bob = Math.sin(time * 3.2 + i * 0.95) * 1.6;
    const r = b.r * foamBoost;
    ctx.fillStyle = 'rgba(248, 253, 255, 0.92)';
    ctx.strokeStyle = 'rgba(138, 186, 208, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx + b.ox, cy + b.oy + bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.arc(cx + b.ox - r * 0.3, cy + b.oy + bob - r * 0.3, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft curved pink porcelain front lip so Miel sits snugly INSIDE the small pink tub
  const rimGrad = ctx.createLinearGradient(cx, cy + 20, cx, cy + 72);
  rimGrad.addColorStop(0, '#f4bcc8');
  rimGrad.addColorStop(0.55, '#eab0be');
  rimGrad.addColorStop(1, '#d898a8');
  ctx.fillStyle = rimGrad;
  ctx.strokeStyle = 'rgba(128, 86, 78, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 80, cy + 8);
  ctx.quadraticCurveTo(cx, cy + 40, cx + 80, cy + 4);
  ctx.quadraticCurveTo(cx + 78, cy + 52, cx + 52, cy + 68);
  ctx.quadraticCurveTo(cx, cy + 78, cx - 52, cy + 68);
  ctx.quadraticCurveTo(cx - 78, cy + 52, cx - 80, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft glossy highlight along the top porcelain lip
  ctx.strokeStyle = 'rgba(255, 240, 244, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 68, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 36, cx + 68, cy + 8);
  ctx.stroke();

  ctx.restore();
}

/** Animated shower rinse arc spraying gently from above onto Miel in the pink tub */
export function drawBathShowerSpray(
  ctx: CanvasRenderingContext2D,
  activeTimer: number,
  time: number,
  targetX = 634,
  targetY = 508,
) {
  if (activeTimer <= 0) return;
  const alpha = Math.min(1, activeTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  const sx = targetX - 42;
  const sy = targetY - 122;
  for (let i = 0; i < 14; i++) {
    const spread = (i - 6.5) * 9;
    const progress = ((time * 3.8 + i * 0.14) % 1);
    const dx = sx + spread * progress + progress * 42;
    const dy = sy + progress * 124;
    ctx.strokeStyle = 'rgba(200, 242, 255, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dx - 4, dy - 7);
    ctx.lineTo(dx + 2, dy + 6);
    ctx.stroke();
  }
  // Sparkling cloud puff at spray source
  ctx.fillStyle = 'rgba(225, 246, 255, 0.85)';
  ctx.strokeStyle = 'rgba(128, 178, 200, 0.7)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 18, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Warm cozy breeze waves rendered when drying Miel with the hair dryer */
export function drawBathDryerWind(
  ctx: CanvasRenderingContext2D,
  activeTimer: number,
  targetX: number,
  targetY: number,
  time: number,
) {
  if (activeTimer <= 0) return;
  const alpha = Math.min(1, activeTimer * 1.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) {
    const p = ((time * 2.2 + i * 0.25) % 1);
    const rx = targetX + 185 - p * 185;
    const ry = targetY - 68 + i * 18 + Math.sin(time * 9 + i) * 5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 246, 224, 0.92)' : 'rgba(255, 218, 200, 0.82)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx - 22, ry - 9, rx - 44, ry + 3);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draggable yellow sponge or mint paw shampoo bottle following touch/mouse */
export function drawDraggedBathTool(
  ctx: CanvasRenderingContext2D,
  tool: 'sponge' | 'shampoo',
  x: number,
  y: number,
  time: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 10) * 0.14);

  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 44);
  glow.addColorStop(0, 'rgba(255, 252, 232, 0.88)');
  glow.addColorStop(1, 'rgba(255, 252, 232, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  if (tool === 'sponge') {
    ctx.fillStyle = '#f8d879';
    ctx.beginPath();
    ctx.roundRect(-26, -18, 52, 36, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e5b853';
    [
      [-12, -5, 4],
      [6, -7, 3.2],
      [14, 4, 4.2],
      [-5, 8, 3.5],
      [-18, 6, 2.8],
    ].forEach(([px, py, r]) => {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Mint shampoo bottle with cute paw icon
    ctx.fillStyle = '#b9dfd2';
    ctx.beginPath();
    ctx.roundRect(-19, -16, 38, 46, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f6efe4';
    ctx.beginPath();
    ctx.roundRect(-8, -28, 16, 13, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-12, -32, 28, 7, 3);
    ctx.fill();
    ctx.stroke();
    // Little label & paw dot
    ctx.fillStyle = '#fff8ee';
    ctx.beginPath();
    ctx.roundRect(-13, -4, 26, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#7ea696';
    ctx.beginPath();
    ctx.arc(0, 9, 4.5, 0, Math.PI * 2);
    ctx.arc(-5.5, 3, 2.1, 0, Math.PI * 2);
    ctx.arc(0, 1, 2.1, 0, Math.PI * 2);
    ctx.arc(5.5, 3, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Gentle pulsing touch-friendly cue rings on Bathroom interactive tools (no hover needed!) */
export function drawBathCueRings(
  ctx: CanvasRenderingContext2D,
  time: number,
  soapLevel: number,
  wetLevel: number,
  inPinkTub = false,
) {
  const pulse = 0.28 + Math.sin(time * 3.5) * 0.16;
  const drawRing = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + Math.sin(time * 3.5) * 3, ry + Math.sin(time * 3.5) * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  if (soapLevel >= 0.25) {
    drawRing(634, 526, 92, 48, '#62bddb');
  } else if (wetLevel >= 0.25) {
    drawRing(1188, 424, 68, 60, '#f3b79c');
    drawRing(1206, 526, 58, 38, '#c5a1e0');
  } else {
    if (!inPinkTub) {
      drawRing(634, 526, 86, 44, '#ea9ab2');
    }
    drawRing(960, 506, 52, 34, '#f5d26d');
    drawRing(1076, 468, 36, 50, '#7cc0ab');
  }
}
