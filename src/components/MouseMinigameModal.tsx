import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Clock, Coins, MousePointerClick, Play, RotateCcw, Star, Trophy } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { drawCat } from '../game/catRenderer';
import {
  COINS_PER_MOUSE,
  MINIGAME_DURATION,
  MOUSE_ARENA,
  MOUSE_HOLES,
  MOUSE_PALETTES,
  POINTS_PER_MOUSE,
  drawLiveMouse,
  drawMouseHole,
  drawTargetRing,
  getMouseRating,
  type LiveMouse,
} from '../game/mouseMinigame';
import { drawFloatingLabels, drawParticles, drawTvAquarium } from '../game/sceneRenderer';
import {
  ASSETS,
  STAGE_H,
  STAGE_W,
  XP_REWARDS,
  type CatStage,
  type EquippedOutfits,
  type FloatingLabel,
  type Particle,
} from '../game/types';

interface MouseMinigameModalProps {
  stage: CatStage;
  growthRatio: number;
  bestScore: number;
  tvOn: boolean;
  equippedOutfits?: EquippedOutfits;
  onClose: () => void;
  onFinish: (result: { score: number; caught: number; escaped: number; coinsEarned: number }) => void;
}

type GamePhase = 'ready' | 'playing' | 'finished';

export function MouseMinigameModal({
  stage,
  growthRatio,
  bestScore,
  tvOn,
  equippedOutfits,
  onClose,
  onFinish,
}: MouseMinigameModalProps) {
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [timeLeft, setTimeLeft] = useState(MINIGAME_DURATION);
  const [score, setScore] = useState(0);
  const [caught, setCaught] = useState(0);
  const [escaped, setEscaped] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLImageElement | null>(null);
  const phaseRef = useRef<GamePhase>('ready');
  const propsRef = useRef({ stage, growthRatio, bestScore, tvOn, equippedOutfits, onFinish });
  propsRef.current = { stage, growthRatio, bestScore, tvOn, equippedOutfits, onFinish };

  // Simulation refs
  const simRef = useRef({
    timeLeft: MINIGAME_DURATION,
    lastUiSec: MINIGAME_DURATION,
    score: 0,
    caught: 0,
    escaped: 0,
    spawnTimer: 0.4,
    nextMouseId: 1,
    mice: [] as LiveMouse[],
    particles: [] as Particle[],
    labels: [] as FloatingLabel[],
    cat: {
      x: 640,
      y: 590,
      facing: 1 as 1 | -1,
      targetX: 640,
      targetY: 590,
      lockedMouseId: null as number | null,
      pointerActive: false,
      bounceOffset: 0,
      bounceVel: 0,
      squashX: 1,
      squashY: 1,
      blinkTimer: 2.2,
      blinkAmount: 0,
      state: 'idle' as 'idle' | 'walking' | 'playing' | 'happy',
      happyTimer: 0,
      dustTimer: 0,
    },
    hasTargetRing: false,
    ringX: 640,
    ringY: 590,
  });

  const spawnMouse = useCallback(() => {
    const sim = simRef.current;
    const hole = MOUSE_HOLES[Math.floor(Math.random() * MOUSE_HOLES.length)];
    const palette = MOUSE_PALETTES[Math.floor(Math.random() * MOUSE_PALETTES.length)];
    const targetX = MOUSE_ARENA.minX + 60 + Math.random() * (MOUSE_ARENA.maxX - MOUSE_ARENA.minX - 120);
    const targetY = MOUSE_ARENA.minY + 18 + Math.random() * (MOUSE_ARENA.maxY - MOUSE_ARENA.minY - 36);
    const escapeHole = MOUSE_HOLES[Math.floor(Math.random() * MOUSE_HOLES.length)];
    const elapsedFrac = Math.min(1, (MINIGAME_DURATION - sim.timeLeft) / MINIGAME_DURATION);
    const baseSpeed = 98 + elapsedFrac * 62 + Math.random() * 28;

    sim.mice.push({
      id: sim.nextMouseId++,
      x: hole.x,
      y: hole.y + 8,
      vx: 0,
      vy: 0,
      facing: targetX >= hole.x ? 1 : -1,
      phase: 'emerge',
      phaseTimer: 0.42,
      targetX,
      targetY,
      escapeHoleId: escapeHole.id,
      furColor: palette.fur,
      earColor: palette.ear,
      speed: baseSpeed,
      wobblePhase: Math.random() * Math.PI * 2,
      caughtFlash: 0,
    });
  }, []);

  const resetRound = useCallback(() => {
    const sim = simRef.current;
    sim.timeLeft = MINIGAME_DURATION;
    sim.lastUiSec = MINIGAME_DURATION;
    sim.score = 0;
    sim.caught = 0;
    sim.escaped = 0;
    sim.spawnTimer = 0.25;
    sim.mice = [];
    sim.particles = [];
    sim.labels = [];
    sim.hasTargetRing = false;
    sim.cat = {
      x: 640,
      y: 590,
      facing: 1,
      targetX: 640,
      targetY: 590,
      lockedMouseId: null,
      pointerActive: false,
      bounceOffset: 0,
      bounceVel: 0,
      squashX: 1,
      squashY: 1,
      blinkTimer: 2.2,
      blinkAmount: 0,
      state: 'idle',
      happyTimer: 0,
      dustTimer: 0,
    };
    setTimeLeft(MINIGAME_DURATION);
    setScore(0);
    setCaught(0);
    setEscaped(0);
    setIsNewBest(false);

    // Populate the room right away so it looks lively immediately!
    for (let i = 0; i < 4; i++) {
      spawnMouse();
    }
  }, [spawnMouse]);

  const startRound = () => {
    soundEngine.unlock();
    soundEngine.playMeow(stage === 3);
    resetRound();
    phaseRef.current = 'playing';
    setPhase('playing');
  };

  useEffect(() => {
    const img = new Image();
    img.src = ASSETS.livingRoom;
    img.onload = () => {
      bgRef.current = img;
    };
  }, []);

  const clientToLogical = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: STAGE_W / 2, y: STAGE_H / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_W,
      y: ((clientY - rect.top) / rect.height) * STAGE_H,
    };
  }, []);

  const guideToward = (x: number, y: number, tryLockMouse: boolean) => {
    const sim = simRef.current;
    const cx = Math.max(MOUSE_ARENA.minX, Math.min(MOUSE_ARENA.maxX, x));
    const cy = Math.max(MOUSE_ARENA.minY - 12, Math.min(MOUSE_ARENA.maxY, y));

    if (tryLockMouse) {
      // Generous thumb-friendly lock radius onto any tapped mouse!
      let closest: LiveMouse | null = null;
      let bestDist = 72;
      for (const m of sim.mice) {
        const d = Math.hypot(m.x - x, m.y - y);
        if (d < bestDist) {
          bestDist = d;
          closest = m;
        }
      }
      if (closest) {
        sim.cat.lockedMouseId = closest.id;
        sim.cat.targetX = closest.x;
        sim.cat.targetY = closest.y;
        sim.hasTargetRing = true;
        sim.ringX = closest.x;
        sim.ringY = closest.y;
        return;
      }
    }

    sim.cat.lockedMouseId = null;
    sim.cat.targetX = cx;
    sim.cat.targetY = cy;
    sim.hasTargetRing = true;
    sim.ringX = cx;
    sim.ringY = cy;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing') return;
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = clientToLogical(e.clientX, e.clientY);
    simRef.current.cat.pointerActive = true;
    guideToward(pt.x, pt.y, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'playing' || !simRef.current.cat.pointerActive) return;
    const pt = clientToLogical(e.clientX, e.clientY);
    guideToward(pt.x, pt.y, false);
  };

  const handlePointerUp = () => {
    simRef.current.cat.pointerActive = false;
  };

  // Main 60fps canvas animation & minigame loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = STAGE_W * dpr;
      canvas.height = STAGE_H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const spawnBurst = (
      kind: Particle['kind'],
      x: number,
      y: number,
      count: number,
      colors: string[],
      speed: number,
      size: number,
    ) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = speed * (0.55 + Math.random() * 0.6);
        sim.particles.push({
          kind,
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 36,
          size: size * (0.75 + Math.random() * 0.5),
          life: 0,
          maxLife: 0.6 + Math.random() * 0.35,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 4,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const sim = simRef.current;
      const cat = sim.cat;

      // Update active gameplay
      if (phaseRef.current === 'playing') {
        sim.timeLeft = Math.max(0, sim.timeLeft - dt);
        const ceilSec = Math.ceil(sim.timeLeft);
        if (ceilSec !== sim.lastUiSec) {
          sim.lastUiSec = ceilSec;
          setTimeLeft(ceilSec);
        }

        // End of 1-minute timer!
        if (sim.timeLeft <= 0) {
          phaseRef.current = 'finished';
          setPhase('finished');
          const coinsEarned = sim.caught * COINS_PER_MOUSE;
          setIsNewBest(sim.score > propsRef.current.bestScore);
          soundEngine.playMinigameEnd();
          propsRef.current.onFinish({
            score: sim.score,
            caught: sim.caught,
            escaped: sim.escaped,
            coinsEarned,
          });
        } else {
          // Dynamic spawn keeping the room lively & full of mice
          sim.spawnTimer -= dt;
          const elapsedFrac = (MINIGAME_DURATION - sim.timeLeft) / MINIGAME_DURATION;
          const desiredMice = Math.min(8, 4 + Math.floor(elapsedFrac * 4));
          if (sim.spawnTimer <= 0 && sim.mice.length < desiredMice) {
            spawnMouse();
            sim.spawnTimer = 0.95 - elapsedFrac * 0.35 + Math.random() * 0.4;
          } else if (sim.spawnTimer <= 0) {
            sim.spawnTimer = 0.45;
          }

          // Update locked mouse target if active
          if (cat.lockedMouseId !== null) {
            const locked = sim.mice.find((m) => m.id === cat.lockedMouseId);
            if (locked) {
              cat.targetX = locked.x;
              cat.targetY = locked.y;
              sim.ringX = locked.x;
              sim.ringY = locked.y;
              sim.hasTargetRing = true;
            } else {
              cat.lockedMouseId = null;
            }
          }

          // Move Miel swiftly toward player's tap / locked mouse
          const cdx = cat.targetX - cat.x;
          const cdy = cat.targetY - cat.y;
          const cdist = Math.hypot(cdx, cdy);
          const catSpeed = 355;
          if (cdist > 10) {
            cat.x += (cdx / cdist) * Math.min(cdist, catSpeed * dt);
            cat.y += (cdy / cdist) * Math.min(cdist, catSpeed * dt);
            cat.facing = cdx >= 0 ? 1 : -1;
            cat.state = cat.happyTimer > 0 ? 'happy' : 'walking';
            cat.dustTimer -= dt;
            if (cat.dustTimer <= 0) {
              cat.dustTimer = 0.14;
              sim.particles.push({
                kind: 'crumb',
                x: cat.x - cat.facing * 20,
                y: cat.y + 4,
                vx: -cat.facing * (20 + Math.random() * 20),
                vy: -14 - Math.random() * 14,
                size: 4 + Math.random() * 2.5,
                life: 0,
                maxLife: 0.42,
                color: '#eddac4',
                rotation: 0,
                spin: 0,
              });
            }
          } else {
            if (!cat.pointerActive && cat.lockedMouseId === null) {
              sim.hasTargetRing = false;
            }
            cat.state = cat.happyTimer > 0 ? 'happy' : 'idle';
          }

          // Update mice + check catches & escapes
          const catchRadius = propsRef.current.stage === 3 ? 68 : propsRef.current.stage === 2 ? 64 : 58;
          for (let i = sim.mice.length - 1; i >= 0; i--) {
            const m = sim.mice[i];
            m.wobblePhase += dt * (m.phase === 'escape' ? 22 : 14);

            if (m.phase === 'emerge') {
              m.phaseTimer -= dt;
              const hole = MOUSE_HOLES.find((h) => h.id === m.escapeHoleId) || MOUSE_HOLES[0];
              const dx = m.targetX - m.x;
              const dy = m.targetY - m.y;
              const d = Math.hypot(dx, dy);
              if (d > 6) {
                m.x += (dx / d) * (m.speed * 0.85) * dt;
                m.y += (dy / d) * (m.speed * 0.85) * dt;
                m.facing = dx >= 0 ? 1 : -1;
              }
              if (m.phaseTimer <= 0 || d <= 12) {
                m.phase = 'scurry';
                m.phaseTimer = 3.2 + Math.random() * 2.8;
                m.escapeHoleId = hole.id;
                m.targetX = MOUSE_ARENA.minX + 55 + Math.random() * (MOUSE_ARENA.maxX - MOUSE_ARENA.minX - 110);
                m.targetY = MOUSE_ARENA.minY + 18 + Math.random() * (MOUSE_ARENA.maxY - MOUSE_ARENA.minY - 36);
              }
            } else if (m.phase === 'scurry') {
              m.phaseTimer -= dt;
              // Mildly dart away if Miel gets very close
              const distCat = Math.hypot(m.x - cat.x, m.y - cat.y);
              if (distCat < 150 && distCat > 1) {
                const fx = (m.x - cat.x) / distCat;
                const fy = (m.y - cat.y) / distCat;
                m.x = Math.max(MOUSE_ARENA.minX, Math.min(MOUSE_ARENA.maxX, m.x + fx * 65 * dt));
                m.y = Math.max(MOUSE_ARENA.minY, Math.min(MOUSE_ARENA.maxY, m.y + fy * 45 * dt));
                m.facing = fx >= 0 ? 1 : -1;
              } else {
                const dx = m.targetX - m.x;
                const dy = m.targetY - m.y;
                const d = Math.hypot(dx, dy);
                if (d > 10) {
                  m.x += (dx / d) * m.speed * dt;
                  m.y += (dy / d) * m.speed * dt;
                  m.facing = dx >= 0 ? 1 : -1;
                } else {
                  m.targetX = MOUSE_ARENA.minX + 55 + Math.random() * (MOUSE_ARENA.maxX - MOUSE_ARENA.minX - 110);
                  m.targetY = MOUSE_ARENA.minY + 18 + Math.random() * (MOUSE_ARENA.maxY - MOUSE_ARENA.minY - 36);
                }
              }

              if (m.phaseTimer <= 0) {
                // Pick the nearest wall hole and sprint to escape!
                let nearest = MOUSE_HOLES[0];
                let nd = Infinity;
                for (const h of MOUSE_HOLES) {
                  const hd = Math.hypot(h.x - m.x, h.y - m.y);
                  if (hd < nd) {
                    nd = hd;
                    nearest = h;
                  }
                }
                m.escapeHoleId = nearest.id;
                m.phase = 'escape';
              }
            } else {
              // Escape sprint straight into the chosen wall hole!
              const hole = MOUSE_HOLES.find((h) => h.id === m.escapeHoleId) || MOUSE_HOLES[0];
              const dx = hole.x - m.x;
              const dy = hole.y + 4 - m.y;
              const d = Math.hypot(dx, dy);
              if (d > 14) {
                m.x += (dx / d) * (m.speed * 1.18) * dt;
                m.y += (dy / d) * (m.speed * 1.18) * dt;
                m.facing = dx >= 0 ? 1 : -1;
              } else {
                // Escaped into the hole!
                sim.mice.splice(i, 1);
                sim.escaped += 1;
                setEscaped(sim.escaped);
                soundEngine.playMouseEscape();
                spawnBurst('crumb', hole.x, hole.y + 2, 4, ['#e6d2bc', '#d4bfaa'], 45, 4);
                sim.labels.push({
                  text: '¡Escapó!',
                  x: hole.x,
                  y: hole.y - 30,
                  vy: -28,
                  life: 0,
                  maxLife: 0.78,
                  color: '#a36c59',
                });
                if (cat.lockedMouseId === m.id) cat.lockedMouseId = null;
                continue;
              }
            }

            // Check if Miel caught this mouse!
            if (Math.hypot(m.x - cat.x, m.y - cat.y) < catchRadius) {
              sim.mice.splice(i, 1);
              sim.caught += 1;
              sim.score += POINTS_PER_MOUSE;
              setCaught(sim.caught);
              setScore(sim.score);
              cat.happyTimer = 0.55;
              cat.bounceVel = -165;
              cat.squashX = 1.18;
              cat.squashY = 0.84;
              if (cat.lockedMouseId === m.id) {
                cat.lockedMouseId = null;
                sim.hasTargetRing = false;
              }
              soundEngine.playMouseCatch();
              spawnBurst('sparkle', m.x, m.y - 12, 8, ['#f8dc82', '#f7b9b5', '#fff4cc'], 95, 10);
              spawnBurst('heart', m.x, m.y - 26, 3, ['#f2989e', '#f8d27c'], 58, 10);
              sim.labels.push({
                text: `+${POINTS_PER_MOUSE} · +${COINS_PER_MOUSE}🪙`,
                x: m.x,
                y: m.y - 36,
                vy: -42,
                life: 0,
                maxLife: 0.95,
                color: '#b8761f',
              });
            }
          }
        }
      }

      // Cat bounce/squash/blink smoothing
      if (cat.happyTimer > 0) cat.happyTimer = Math.max(0, cat.happyTimer - dt);
      if (cat.bounceOffset < 0 || cat.bounceVel < 0) {
        cat.bounceOffset += cat.bounceVel * dt;
        cat.bounceVel += 780 * dt;
        if (cat.bounceOffset >= 0) {
          cat.bounceOffset = 0;
          cat.bounceVel = 0;
        }
      }
      cat.squashX += (1 - cat.squashX) * Math.min(1, dt * 10);
      cat.squashY += (1 - cat.squashY) * Math.min(1, dt * 10);
      cat.blinkTimer -= dt;
      if (cat.blinkTimer <= 0) {
        cat.blinkAmount = Math.min(1, cat.blinkAmount + dt * 9);
        if (cat.blinkAmount >= 1) cat.blinkTimer = 2.6 + Math.random() * 2.4;
      } else {
        cat.blinkAmount = Math.max(0, cat.blinkAmount - dt * 8);
      }

      // Particles & floating labels
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          sim.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.spin * dt;
        if (pt.kind === 'crumb') pt.vy += 170 * dt;
      }
      for (let i = sim.labels.length - 1; i >= 0; i--) {
        const lbl = sim.labels[i];
        lbl.life += dt;
        if (lbl.life >= lbl.maxLife) {
          sim.labels.splice(i, 1);
          continue;
        }
        lbl.y += lbl.vy * dt;
        lbl.vy *= Math.pow(0.45, dt);
      }

      // ---------------- RENDER FRAME ----------------
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      if (bgRef.current) {
        ctx.drawImage(bgRef.current, 0, 0, STAGE_W, STAGE_H);
      }
      drawTvAquarium(ctx, propsRef.current.tvOn, elapsed, false);

      // Soft warm floor tint so mice & target ring pop crisply against the rug
      ctx.save();
      ctx.fillStyle = 'rgba(255, 245, 228, 0.14)';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      ctx.restore();

      // Determine which holes have a fleeing mouse heading inside
      const alertHoles = new Set<number>();
      for (const m of sim.mice) {
        if (m.phase === 'escape') alertHoles.add(m.escapeHoleId);
      }
      MOUSE_HOLES.forEach((h) => drawMouseHole(ctx, h, elapsed, alertHoles.has(h.id)));

      // Draw gentle target ring & optional dashed chase line
      if (phaseRef.current === 'playing' && sim.hasTargetRing) {
        if (cat.lockedMouseId !== null) {
          ctx.save();
          ctx.strokeStyle = 'rgba(232, 139, 104, 0.45)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(cat.x, cat.y - 10);
          ctx.lineTo(sim.ringX, sim.ringY);
          ctx.stroke();
          ctx.restore();
        }
        drawTargetRing(ctx, sim.ringX, sim.ringY, elapsed, cat.lockedMouseId !== null);
      }

      // Depth-sort mice & Miel by y so foreground overlapping looks natural!
      type Drawable = { y: number; draw: () => void };
      const drawables: Drawable[] = sim.mice.map((m) => ({
        y: m.y,
        draw: () => drawLiveMouse(ctx, m, elapsed),
      }));
      drawables.push({
        y: cat.y,
        draw: () =>
          drawCat(ctx, {
            x: cat.x,
            y: cat.y,
            stage: propsRef.current.stage,
            growthRatio: propsRef.current.growthRatio,
            state: cat.state,
            facing: cat.facing,
            time: elapsed,
            blinkAmount: cat.blinkAmount,
            bounceOffset: cat.bounceOffset,
            squashX: cat.squashX,
            squashY: cat.squashY,
            purrPhase: elapsed,
            lookTargetX: cat.targetX,
            lookTargetY: cat.targetY,
            headTilt: 0,
            jumpTilt: 0,
            equippedOutfits: propsRef.current.equippedOutfits,
          }),
      });
      drawables.sort((a, b) => a.y - b.y);
      drawables.forEach((d) => d.draw());

      drawParticles(ctx, sim.particles);
      drawFloatingLabels(ctx, sim.labels);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
    };
  }, [spawnMouse]);

  const rating = getMouseRating(score);
  const coinsEarned = caught * COINS_PER_MOUSE;
  const formattedTime = `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`;
  const isLowTime = phase === 'playing' && timeLeft <= 10;

  return (
    <div className="absolute inset-0 z-40 overflow-hidden bg-[#f6ecde]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className="w-full h-full block touch-none select-none cursor-pointer"
        aria-label="Minijuego Atrapa Ratones"
      />

      {/* Compact Top Minigame HUD */}
      <header className="absolute top-1.5 left-1.5 right-1.5 sm:top-2.5 sm:left-3 sm:right-3 z-20 flex items-center justify-between gap-1.5 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            soundEngine.playSoftClick();
            onClose();
          }}
          className="watercolor-btn pointer-events-auto inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full font-display font-semibold text-[10px] sm:text-sm text-[#5a4232] cursor-pointer touch-none"
        >
          <ArrowLeft className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2.4} />
          Volver
        </button>

        <div className="watercolor-panel pointer-events-auto rounded-full px-2.5 sm:px-4 py-1 sm:py-1.5 flex items-center gap-2 sm:gap-4">
          <div
            className={`inline-flex items-center gap-1 font-display font-bold text-[10px] sm:text-sm tabular-nums ${
              isLowTime ? 'text-[#cf4f40] animate-pulse' : 'text-[#5a4232]'
            }`}
          >
            <Clock className="w-3 h-3 sm:w-4 sm:h-4" strokeWidth={2.3} />
            {formattedTime}
          </div>
          <div className="inline-flex items-center gap-1 font-display font-bold text-[10px] sm:text-sm text-[#a86a2a] tabular-nums">
            <Trophy className="w-3 h-3 sm:w-4 sm:h-4 text-[#d99732]" strokeWidth={2.3} />
            {score}
          </div>
          <div className="inline-flex items-center gap-1 font-display font-bold text-[10px] sm:text-sm text-[#b37e1e] tabular-nums">
            <Coins className="w-3 h-3 sm:w-4 sm:h-4 text-[#e1a634]" strokeWidth={2.3} />
            +{coinsEarned}
          </div>
        </div>
      </header>

      {/* Ready Intro Card */}
      {phase === 'ready' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-[#4d3728]/25 backdrop-blur-[2px]">
          <div className="animate-pop-in watercolor-panel max-w-[380px] w-full rounded-[28px] px-5 py-4 sm:px-6 sm:py-5 text-center">
            <div className="mx-auto w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#fcebd2] border-2 border-[#e7be89] flex items-center justify-center text-[#c97a46] shadow-xs">
              <MousePointerClick className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.3} />
            </div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#5a4232] mt-2 leading-tight">
              ¡Atrapa Ratones!
            </h2>
            <p className="text-[11px] sm:text-sm font-semibold text-[#7b5d47] mt-1 leading-snug">
              Toca o desliza la pantalla para guiar a Miel y atrapar a los ratones antes de que escapen por los agujeros.
            </p>
            <div className="mt-2.5 flex items-center justify-center gap-3 text-[10.5px] sm:text-xs font-bold text-[#8b6343]">
              <span>⏱ 1 minuto</span>
              <span>•</span>
              <span>1 ratón = 50 pts = 5 monedas</span>
            </div>
            <button
              type="button"
              onClick={startRound}
              className="mt-3.5 inline-flex items-center justify-center gap-1.5 px-7 py-2 sm:py-2.5 rounded-full font-display font-semibold text-sm sm:text-base text-white bg-[#e49274] hover:bg-[#d88161] border border-[#b9674b]/30 shadow-[0_6px_16px_rgba(196,104,74,0.28)] active:scale-95 transition-all cursor-pointer touch-none"
            >
              <Play className="w-4 h-4 fill-current" />
              ¡Comenzar!
            </button>
          </div>
        </div>
      )}

      {/* Results Modal after 60s */}
      {phase === 'finished' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-[#4d3728]/35 backdrop-blur-[3px]">
          <div className="animate-pop-in watercolor-panel max-w-[390px] w-full rounded-[30px] px-5 py-4 sm:px-6 sm:py-5 text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`w-5 h-5 sm:w-6 sm:h-6 ${
                    idx < rating.stars ? 'text-[#e8a838] fill-[#f6c858]' : 'text-[#dccbb6] fill-[#efe4d6]'
                  }`}
                />
              ))}
            </div>
            <h2
              className="font-display font-bold text-xl sm:text-2xl leading-tight"
              style={{ color: rating.accent }}
            >
              {rating.title}
            </h2>
            {isNewBest && (
              <div className="text-[10.5px] sm:text-xs font-bold text-[#c97e2a] mt-0.5">
                ¡Nuevo récord!
              </div>
            )}

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[#fbf2e5] border border-[#e7d3b8] px-2 py-2">
                <div className="text-[9.5px] sm:text-[11px] font-bold text-[#8d6d55]">Puntos</div>
                <div className="font-display font-bold text-base sm:text-lg text-[#5a4232] tabular-nums">{score}</div>
              </div>
              <div className="rounded-2xl bg-[#eff8f2] border border-[#c5e3d1] px-2 py-2">
                <div className="text-[9.5px] sm:text-[11px] font-bold text-[#4a7f64]">Atrapados</div>
                <div className="font-display font-bold text-base sm:text-lg text-[#366b51] tabular-nums">{caught}</div>
              </div>
              <div className="rounded-2xl bg-[#fef6e2] border border-[#edd59c] px-2 py-2">
                <div className="text-[9.5px] sm:text-[11px] font-bold text-[#9e7426]">Monedas</div>
                <div className="font-display font-bold text-base sm:text-lg text-[#b37b16] tabular-nums">+{coinsEarned}</div>
              </div>
            </div>

            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fdf1da] border border-[#e9c888] text-[10.5px] sm:text-xs font-bold text-[#b87122]">
              ✨ +{XP_REWARDS.minigame} XP ganados
            </div>

            <div className="mt-1.5 text-[10px] sm:text-xs font-semibold text-[#856752]">
              Escapados: {escaped} · Récord: {Math.max(bestScore, score)} pts
            </div>

            <div className="mt-3.5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={startRound}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-white bg-[#e49274] hover:bg-[#d88161] border border-[#b9674b]/30 shadow-xs active:scale-95 transition-all cursor-pointer touch-none"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.3} />
                Jugar otra vez
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSoftClick();
                  onClose();
                }}
                className="watercolor-btn px-5 py-2 rounded-full font-display font-semibold text-xs sm:text-sm text-[#5a4232] cursor-pointer touch-none"
              >
                Volver a casa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
