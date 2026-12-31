import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../game/audio';
import { drawCat } from '../game/catRenderer';
import {
  drawBathCatEffects,
  drawBathCueRings,
  drawBathDryerWind,
  drawBathShowerSpray,
  drawCatBowl,
  drawDraggedBathTool,
  drawDraggedFood,
  drawFloatingLabels,
  drawParticles,
  drawPinkTubWaterOverlay,
  drawSinkWater,
  drawToy,
  drawTvAquarium,
  drawZoneHoverHint,
} from '../game/sceneRenderer';
import {
  ASSETS,
  BATH_ZONES,
  KITCHEN_ZONES,
  LIVING_ZONES,
  STAGE_H,
  STAGE_W,
  XP_REWARDS,
  pointInRect,
  type BathToolId,
  type CatActionState,
  type CatStage,
  type CookingVerdict,
  type EquippedOutfits,
  type FloatingLabel,
  type FoodItem,
  type Particle,
  type RoomId,
  type SurfaceId,
  type ToyId,
  type ToyState,
} from '../game/types';

export interface PetCanvasHandle {
  sendToSleep: () => void;
  playWithToy: (id: ToyId) => void;
  feedFood: (food: FoodItem, startX?: number, startY?: number) => void;
  washAndWater: () => void;
  petCat: () => void;
  soapCat: (tool?: BathToolId) => void;
  rinseCat: () => void;
  dryCat: (mode?: 'towel' | 'dryer') => void;
  showCookingResult: (verdict: CookingVerdict, xpEarned: number) => void;
  clientToLogical: (clientX: number, clientY: number) => { x: number; y: number };
}

interface PetCanvasProps {
  room: RoomId;
  stage: CatStage;
  growthRatio: number;
  tvOn: boolean;
  bowlWater: number;
  bowlDirty: boolean;
  energy: number;
  equippedOutfits?: EquippedOutfits;
  draggingFood: { food: FoodItem; clientX: number; clientY: number } | null;
  onToggleTv: () => void;
  onOpenFridge: () => void;
  onOpenStove: () => void;
  onStatDelta: (delta: {
    hunger?: number;
    happiness?: number;
    energy?: number;
    cleanliness?: number;
    growth?: number;
    bowlWater?: number;
    bowlDirty?: boolean;
    incrementMeal?: boolean;
    resetMeals?: boolean;
  }) => void;
  onFoodDropped: (food: FoodItem) => void;
}

type PathStep =
  | {
      kind: 'walk';
      x: number;
      y: number;
      surface: SurfaceId;
      speed?: number;
    }
  | {
      kind: 'jump';
      toX: number;
      toY: number;
      toSurface: SurfaceId;
      arcHeight: number;
      crouchDur: number;
      duration: number;
      facing?: 1 | -1;
    };

type ArrivalAction = 'idle' | 'sleep' | 'drink' | 'eat' | 'perch' | 'watchTv' | 'bath';

interface ActiveJump {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toSurface: SurfaceId;
  arcHeight: number;
  crouchDur: number;
  duration: number;
  phase: 'crouch' | 'air';
  timer: number;
}

interface CatSimState {
  x: number;
  y: number;
  surface: SurfaceId;
  facing: 1 | -1;
  state: CatActionState;
  stateTimer: number;
  idleTimer: number;
  blinkTimer: number;
  blinkAmount: number;
  bounceVel: number;
  bounceOffset: number;
  squashX: number;
  squashY: number;
  purrPhase: number;
  zzzTimer: number;
  lookX: number;
  lookY: number;
  headTilt: number;
  jumpTilt: number;
  playRewardCooldown: number;
  sleepTickTimer: number;
  pathQueue: PathStep[];
  activeJump: ActiveJump | null;
  onArrival: ArrivalAction;
  pendingFood: FoodItem | null;
  eatingXpPending: boolean;
  catTreeIndex: number; // cycles 1 -> 2 -> 3 -> floor
  wallBridgeIndex: number; // cycles leftShelf -> wallBridge -> rightShelf -> down
}

function createInitialToys(): ToyState[] {
  return [
    {
      id: 'yarn',
      x: 845,
      y: 530,
      homeX: 845,
      homeY: 530,
      vx: 0,
      vy: 0,
      radius: 23,
      rotation: 0,
      dragged: false,
      bouncePhase: 0,
      tipX: 845,
      tipY: 530,
      facing: 1,
    },
    {
      id: 'mouse',
      x: 420,
      y: 565,
      homeX: 420,
      homeY: 565,
      vx: 0,
      vy: 0,
      radius: 22,
      rotation: 0,
      dragged: false,
      bouncePhase: 0,
      tipX: 420,
      tipY: 565,
      facing: 1,
    },
    {
      id: 'wand',
      x: 690,
      y: 576,
      homeX: 690,
      homeY: 576,
      vx: 0,
      vy: 0,
      radius: 30,
      rotation: 0,
      dragged: false,
      bouncePhase: 0,
      tipX: 742,
      tipY: 534,
      facing: 1,
    },
  ];
}

export const PetCanvas = forwardRef<PetCanvasHandle, PetCanvasProps>(function PetCanvas(
  {
    room,
    stage,
    growthRatio,
    tvOn,
    bowlWater,
    bowlDirty,
    energy,
    equippedOutfits,
    draggingFood,
    onToggleTv,
    onOpenFridge,
    onOpenStove,
    onStatDelta,
  },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    room,
    stage,
    growthRatio,
    tvOn,
    bowlWater,
    bowlDirty,
    energy,
    equippedOutfits,
    draggingFood,
    onToggleTv,
    onOpenFridge,
    onOpenStove,
    onStatDelta,
  });
  propsRef.current = {
    room,
    stage,
    growthRatio,
    tvOn,
    bowlWater,
    bowlDirty,
    energy,
    equippedOutfits,
    draggingFood,
    onToggleTv,
    onOpenFridge,
    onOpenStove,
    onStatDelta,
  };

  const imagesRef = useRef<{
    living: HTMLImageElement | null;
    kitchen: HTMLImageElement | null;
    bath: HTMLImageElement | null;
  }>({
    living: null,
    kitchen: null,
    bath: null,
  });

  const catRef = useRef<CatSimState>({
    x: LIVING_ZONES.catStart.x,
    y: LIVING_ZONES.catStart.y,
    surface: 'floor',
    facing: 1,
    state: 'idle',
    stateTimer: 0,
    idleTimer: 2.8,
    blinkTimer: 2.4,
    blinkAmount: 0,
    bounceVel: 0,
    bounceOffset: 0,
    squashX: 1,
    squashY: 1,
    purrPhase: 0,
    zzzTimer: 0,
    lookX: LIVING_ZONES.catStart.x,
    lookY: LIVING_ZONES.catStart.y - 60,
    headTilt: 0,
    jumpTilt: 0,
    playRewardCooldown: 0,
    sleepTickTimer: 0,
    pathQueue: [],
    activeJump: null,
    onArrival: 'idle',
    pendingFood: null,
    eatingXpPending: false,
    catTreeIndex: 0,
    wallBridgeIndex: 0,
  });

  const toysRef = useRef<ToyState[]>(createInitialToys());
  const particlesRef = useRef<Particle[]>([]);
  const labelsRef = useRef<FloatingLabel[]>([]);
  const hoverRef = useRef<{ x: number; y: number; zone: string | null }>({ x: -100, y: -100, zone: null });
  const dragToyRef = useRef<{ id: ToyId; pointerId: number; offsetX: number; offsetY: number; lastX: number; lastY: number } | null>(null);
  const dragBathToolRef = useRef<{
    tool: BathToolId;
    pointerId: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
    scrubCooldown: number;
  } | null>(null);
  const bathStateRef = useRef({
    soapLevel: 0,
    wetLevel: 0,
    showerTimer: 0,
    dryerTimer: 0,
    soaped: false,
    rinsed: false,
    dried: false,
  });
  const playXpCooldownRef = useRef(0);
  const sinkTimerRef = useRef(0);
  const kettleSteamTimerRef = useRef(0);
  const roomTransitionRef = useRef<{ prev: RoomId; progress: number }>({ prev: room, progress: 1 });
  const lastRoomRef = useRef<RoomId>(room);
  const smoothGrowthRef = useRef(growthRatio);

  const spawnBurst = (
    kind: Particle['kind'],
    x: number,
    y: number,
    count: number,
    colors: string[],
    speed = 55,
    size = 10,
  ) => {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = speed * (0.45 + Math.random() * 0.85);
      particlesRef.current.push({
        kind,
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: size * (0.75 + Math.random() * 0.55),
        life: 0,
        maxLife: 0.9 + Math.random() * 0.65,
        color: colors[i % colors.length],
        rotation: (Math.random() - 0.5) * 0.4,
        spin: (Math.random() - 0.5) * 1.2,
      });
    }
  };

  const spawnLabel = (text: string, x: number, y: number, color = '#b86246') => {
    labelsRef.current.push({
      text,
      x,
      y,
      vy: -38,
      life: 0,
      maxLife: 1.45,
      color,
    });
  };

  const clientToLogical = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: STAGE_W / 2, y: STAGE_H / 2 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = STAGE_W / (rect.width || 1);
    const scaleY = STAGE_H / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const bounceCat = (impulse = -190) => {
    const cat = catRef.current;
    if (cat.activeJump) return;
    cat.bounceVel = Math.min(cat.bounceVel, impulse);
    cat.squashX = 0.88;
    cat.squashY = 1.14;
  };

  /**
   * Realistic multi-hop path planner:
   * Always jumps DOWN step-by-step off elevated furniture before walking on the floor,
   * and walks to the base before crouching & jumping UP onto tables, sofa, cat tree, stool, etc.
   */
  const buildPathDownToFloor = (from: SurfaceId): PathStep[] => {
    const steps: PathStep[] = [];
    if (from === 'floor' || from === 'donut') return steps;

    if (from === 'windowBed') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.sofaSleepSpot.x + 25,
        toY: LIVING_ZONES.sofaSleepSpot.y,
        toSurface: 'sofa',
        arcHeight: 46,
        crouchDur: 0.14,
        duration: 0.44,
        facing: -1,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.sofaTakeoffSpot.x,
        toY: LIVING_ZONES.sofaTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 44,
        crouchDur: 0.14,
        duration: 0.46,
        facing: 1,
      });
    } else if (from === 'sofa') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.sofaTakeoffSpot.x,
        toY: LIVING_ZONES.sofaTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 42,
        crouchDur: 0.14,
        duration: 0.46,
        facing: 1,
      });
    } else if (from === 'coffeeTable') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.coffeeTableTakeoffSpot.x,
        toY: LIVING_ZONES.coffeeTableTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 38,
        crouchDur: 0.13,
        duration: 0.42,
        facing: 1,
      });
    } else if (from === 'tvStand') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandTakeoffSpot.x,
        toY: LIVING_ZONES.tvStandTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 44,
        crouchDur: 0.14,
        duration: 0.45,
        facing: -1,
      });
    } else if (from === 'catTree3') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeLevels.catTree2.x,
        toY: LIVING_ZONES.catTreeLevels.catTree2.y,
        toSurface: 'catTree2',
        arcHeight: 34,
        crouchDur: 0.13,
        duration: 0.4,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeLevels.catTree1.x,
        toY: LIVING_ZONES.catTreeLevels.catTree1.y,
        toSurface: 'catTree1',
        arcHeight: 30,
        crouchDur: 0.12,
        duration: 0.36,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeSpot.x,
        toY: LIVING_ZONES.catTreeSpot.y,
        toSurface: 'floor',
        arcHeight: 38,
        crouchDur: 0.12,
        duration: 0.4,
      });
    } else if (from === 'catTree2') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeLevels.catTree1.x,
        toY: LIVING_ZONES.catTreeLevels.catTree1.y,
        toSurface: 'catTree1',
        arcHeight: 30,
        crouchDur: 0.12,
        duration: 0.36,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeSpot.x,
        toY: LIVING_ZONES.catTreeSpot.y,
        toSurface: 'floor',
        arcHeight: 38,
        crouchDur: 0.12,
        duration: 0.4,
      });
    } else if (from === 'catTree1') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeSpot.x,
        toY: LIVING_ZONES.catTreeSpot.y,
        toSurface: 'floor',
        arcHeight: 38,
        crouchDur: 0.13,
        duration: 0.4,
      });
    } else if (from === 'kitchenTable') {
      steps.push({
        kind: 'jump',
        toX: KITCHEN_ZONES.stoolSpot.x,
        toY: KITCHEN_ZONES.stoolSpot.y,
        toSurface: 'stool',
        arcHeight: 42,
        crouchDur: 0.14,
        duration: 0.44,
        facing: -1,
      });
      steps.push({
        kind: 'jump',
        toX: KITCHEN_ZONES.stoolTakeoffSpot.x,
        toY: KITCHEN_ZONES.stoolTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 46,
        crouchDur: 0.14,
        duration: 0.46,
        facing: -1,
      });
    } else if (from === 'stool') {
      steps.push({
        kind: 'jump',
        toX: KITCHEN_ZONES.stoolTakeoffSpot.x,
        toY: KITCHEN_ZONES.stoolTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 44,
        crouchDur: 0.14,
        duration: 0.46,
        facing: -1,
      });
    } else if (from === 'rightShelf') {
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.wallBridgeSpots.wallBridge.x,
        toY: LIVING_ZONES.wallBridgeSpots.wallBridge.y,
        toSurface: 'wallBridge',
        arcHeight: 34,
        crouchDur: 0.14,
        duration: 0.42,
        facing: -1,
      });
      steps.push({
        kind: 'walk',
        x: LIVING_ZONES.wallBridgeSpots.leftShelf.x,
        y: LIVING_ZONES.wallBridgeSpots.leftShelf.y,
        surface: 'leftShelf',
        speed: 135,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandSpot.x,
        toY: LIVING_ZONES.tvStandSpot.y,
        toSurface: 'tvStand',
        arcHeight: 40,
        crouchDur: 0.16,
        duration: 0.54,
        facing: 1,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandTakeoffSpot.x,
        toY: LIVING_ZONES.tvStandTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 44,
        crouchDur: 0.14,
        duration: 0.45,
        facing: -1,
      });
    } else if (from === 'wallBridge' || from === 'leftShelf') {
      if (from === 'wallBridge') {
        steps.push({
          kind: 'walk',
          x: LIVING_ZONES.wallBridgeSpots.leftShelf.x,
          y: LIVING_ZONES.wallBridgeSpots.leftShelf.y,
          surface: 'leftShelf',
          speed: 135,
        });
      }
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandSpot.x,
        toY: LIVING_ZONES.tvStandSpot.y,
        toSurface: 'tvStand',
        arcHeight: 40,
        crouchDur: 0.16,
        duration: 0.54,
        facing: 1,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandTakeoffSpot.x,
        toY: LIVING_ZONES.tvStandTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 44,
        crouchDur: 0.14,
        duration: 0.45,
        facing: -1,
      });
    } else if (from === 'bathStool') {
      steps.push({
        kind: 'jump',
        toX: BATH_ZONES.bathStoolTakeoffSpot.x,
        toY: BATH_ZONES.bathStoolTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 42,
        crouchDur: 0.14,
        duration: 0.45,
        facing: 1,
      });
    } else if (from === 'pinkTub') {
      steps.push({
        kind: 'jump',
        toX: BATH_ZONES.pinkTubTakeoffSpot.x,
        toY: BATH_ZONES.pinkTubTakeoffSpot.y,
        toSurface: 'floor',
        arcHeight: 48,
        crouchDur: 0.14,
        duration: 0.46,
        facing: -1,
      });
    }
    return steps;
  };

  const navigateTo = (targetSurface: SurfaceId, targetX: number, targetY: number, arrival: ArrivalAction) => {
    const cat = catRef.current;
    cat.activeJump = null;
    cat.jumpTilt = 0;
    cat.onArrival = arrival;

    // Already right on this surface? No need to climb down and back up!
    if (cat.surface === targetSurface) {
      if (Math.hypot(cat.x - targetX, cat.y - targetY) < 26) {
        cat.pathQueue = [];
        completeArrival(cat);
        return;
      }
      cat.pathQueue = [{ kind: 'walk', x: targetX, y: targetY, surface: targetSurface }];
      return;
    }

    // Special direct cozy hops between adjacent elevated surfaces
    if (cat.surface === 'sofa' && targetSurface === 'windowBed') {
      cat.pathQueue = [
        {
          kind: 'jump',
          toX: targetX,
          toY: targetY,
          toSurface: 'windowBed',
          arcHeight: 62,
          crouchDur: 0.18,
          duration: 0.5,
          facing: 1,
        },
      ];
      return;
    }
    if (cat.surface === 'windowBed' && targetSurface === 'sofa') {
      cat.pathQueue = [
        {
          kind: 'jump',
          toX: targetX,
          toY: targetY,
          toSurface: 'sofa',
          arcHeight: 42,
          crouchDur: 0.14,
          duration: 0.44,
          facing: -1,
        },
      ];
      return;
    }
    if (cat.surface === 'stool' && targetSurface === 'kitchenTable') {
      cat.pathQueue = [
        {
          kind: 'jump',
          toX: targetX,
          toY: targetY,
          toSurface: 'kitchenTable',
          arcHeight: 62,
          crouchDur: 0.18,
          duration: 0.5,
          facing: -1,
        },
      ];
      return;
    }
    if (cat.surface === 'catTree1' && targetSurface === 'catTree2') {
      cat.pathQueue = [
        { kind: 'jump', toX: targetX, toY: targetY, toSurface: 'catTree2', arcHeight: 54, crouchDur: 0.17, duration: 0.46 },
      ];
      return;
    }
    if (cat.surface === 'catTree2' && targetSurface === 'catTree3') {
      cat.pathQueue = [
        { kind: 'jump', toX: targetX, toY: targetY, toSurface: 'catTree3', arcHeight: 64, crouchDur: 0.18, duration: 0.52 },
      ];
      return;
    }
    // Fun direct hops across the wall cat bridge above the TV!
    if (cat.surface === 'catTree3' && (targetSurface === 'leftShelf' || targetSurface === 'wallBridge' || targetSurface === 'rightShelf')) {
      const steps: PathStep[] = [
        {
          kind: 'jump',
          toX: LIVING_ZONES.wallBridgeSpots.leftShelf.x,
          toY: LIVING_ZONES.wallBridgeSpots.leftShelf.y,
          toSurface: 'leftShelf',
          arcHeight: 58,
          crouchDur: 0.18,
          duration: 0.54,
          facing: 1,
        },
      ];
      if (targetSurface === 'wallBridge' || targetSurface === 'rightShelf') {
        steps.push({
          kind: 'walk',
          x: LIVING_ZONES.wallBridgeSpots.wallBridge.x,
          y: LIVING_ZONES.wallBridgeSpots.wallBridge.y,
          surface: 'wallBridge',
          speed: 120,
        });
      }
      if (targetSurface === 'rightShelf') {
        steps.push({
          kind: 'jump',
          toX: LIVING_ZONES.wallBridgeSpots.rightShelf.x,
          toY: LIVING_ZONES.wallBridgeSpots.rightShelf.y,
          toSurface: 'rightShelf',
          arcHeight: 38,
          crouchDur: 0.15,
          duration: 0.42,
          facing: 1,
        });
      }
      cat.pathQueue = steps;
      return;
    }
    if (cat.surface === 'tvStand' && (targetSurface === 'leftShelf' || targetSurface === 'wallBridge' || targetSurface === 'rightShelf')) {
      const steps: PathStep[] = [
        {
          kind: 'jump',
          toX: LIVING_ZONES.wallBridgeSpots.leftShelf.x,
          toY: LIVING_ZONES.wallBridgeSpots.leftShelf.y,
          toSurface: 'leftShelf',
          arcHeight: 74,
          crouchDur: 0.2,
          duration: 0.58,
          facing: -1,
        },
      ];
      if (targetSurface === 'wallBridge' || targetSurface === 'rightShelf') {
        steps.push({
          kind: 'walk',
          x: LIVING_ZONES.wallBridgeSpots.wallBridge.x,
          y: LIVING_ZONES.wallBridgeSpots.wallBridge.y,
          surface: 'wallBridge',
          speed: 120,
        });
      }
      if (targetSurface === 'rightShelf') {
        steps.push({
          kind: 'jump',
          toX: LIVING_ZONES.wallBridgeSpots.rightShelf.x,
          toY: LIVING_ZONES.wallBridgeSpots.rightShelf.y,
          toSurface: 'rightShelf',
          arcHeight: 38,
          crouchDur: 0.15,
          duration: 0.42,
          facing: 1,
        });
      }
      cat.pathQueue = steps;
      return;
    }
    if (cat.surface === 'leftShelf' && targetSurface === 'wallBridge') {
      cat.pathQueue = [{ kind: 'walk', x: targetX, y: targetY, surface: 'wallBridge', speed: 115 }];
      return;
    }
    if (cat.surface === 'wallBridge' && targetSurface === 'rightShelf') {
      cat.pathQueue = [
        { kind: 'jump', toX: targetX, toY: targetY, toSurface: 'rightShelf', arcHeight: 38, crouchDur: 0.15, duration: 0.42, facing: 1 },
      ];
      return;
    }
    if (cat.surface === 'leftShelf' && targetSurface === 'rightShelf') {
      cat.pathQueue = [
        { kind: 'walk', x: LIVING_ZONES.wallBridgeSpots.wallBridge.x, y: LIVING_ZONES.wallBridgeSpots.wallBridge.y, surface: 'wallBridge', speed: 120 },
        { kind: 'jump', toX: targetX, toY: targetY, toSurface: 'rightShelf', arcHeight: 38, crouchDur: 0.15, duration: 0.42, facing: 1 },
      ];
      return;
    }

    // Standard realistic path: jump down to floor first, then walk to base, then jump up!
    const steps: PathStep[] = buildPathDownToFloor(cat.surface);

    if (targetSurface === 'floor' || targetSurface === 'donut') {
      steps.push({ kind: 'walk', x: targetX, y: targetY, surface: targetSurface });
    } else if (targetSurface === 'sofa') {
      steps.push({ kind: 'walk', x: LIVING_ZONES.sofaTakeoffSpot.x, y: LIVING_ZONES.sofaTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'sofa',
        arcHeight: 64,
        crouchDur: 0.19,
        duration: 0.52,
        facing: -1,
      });
    } else if (targetSurface === 'windowBed') {
      steps.push({ kind: 'walk', x: LIVING_ZONES.sofaTakeoffSpot.x, y: LIVING_ZONES.sofaTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.sofaSleepSpot.x + 28,
        toY: LIVING_ZONES.sofaSleepSpot.y,
        toSurface: 'sofa',
        arcHeight: 62,
        crouchDur: 0.18,
        duration: 0.5,
        facing: 1,
      });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'windowBed',
        arcHeight: 62,
        crouchDur: 0.18,
        duration: 0.5,
        facing: 1,
      });
    } else if (targetSurface === 'coffeeTable') {
      steps.push({ kind: 'walk', x: LIVING_ZONES.coffeeTableTakeoffSpot.x, y: LIVING_ZONES.coffeeTableTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'coffeeTable',
        arcHeight: 56,
        crouchDur: 0.18,
        duration: 0.48,
        facing: 1,
      });
    } else if (targetSurface === 'tvStand') {
      steps.push({ kind: 'walk', x: LIVING_ZONES.tvStandTakeoffSpot.x, y: LIVING_ZONES.tvStandTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'tvStand',
        arcHeight: 68,
        crouchDur: 0.19,
        duration: 0.52,
        facing: 1,
      });
    } else if (targetSurface === 'catTree1' || targetSurface === 'catTree2' || targetSurface === 'catTree3') {
      steps.push({ kind: 'walk', x: LIVING_ZONES.catTreeSpot.x, y: LIVING_ZONES.catTreeSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.catTreeLevels.catTree1.x,
        toY: LIVING_ZONES.catTreeLevels.catTree1.y,
        toSurface: 'catTree1',
        arcHeight: 58,
        crouchDur: 0.17,
        duration: 0.48,
      });
      if (targetSurface === 'catTree2' || targetSurface === 'catTree3') {
        steps.push({
          kind: 'jump',
          toX: LIVING_ZONES.catTreeLevels.catTree2.x,
          toY: LIVING_ZONES.catTreeLevels.catTree2.y,
          toSurface: 'catTree2',
          arcHeight: 54,
          crouchDur: 0.16,
          duration: 0.46,
        });
      }
      if (targetSurface === 'catTree3') {
        steps.push({
          kind: 'jump',
          toX: LIVING_ZONES.catTreeLevels.catTree3.x,
          toY: LIVING_ZONES.catTreeLevels.catTree3.y,
          toSurface: 'catTree3',
          arcHeight: 66,
          crouchDur: 0.18,
          duration: 0.52,
        });
      }
    } else if (targetSurface === 'stool') {
      steps.push({ kind: 'walk', x: KITCHEN_ZONES.stoolTakeoffSpot.x, y: KITCHEN_ZONES.stoolTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'stool',
        arcHeight: 60,
        crouchDur: 0.18,
        duration: 0.5,
        facing: 1,
      });
    } else if (targetSurface === 'kitchenTable') {
      steps.push({ kind: 'walk', x: KITCHEN_ZONES.stoolTakeoffSpot.x, y: KITCHEN_ZONES.stoolTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: KITCHEN_ZONES.stoolSpot.x,
        toY: KITCHEN_ZONES.stoolSpot.y,
        toSurface: 'stool',
        arcHeight: 58,
        crouchDur: 0.17,
        duration: 0.48,
        facing: 1,
      });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'kitchenTable',
        arcHeight: 62,
        crouchDur: 0.18,
        duration: 0.5,
        facing: -1,
      });
    } else if (targetSurface === 'leftShelf' || targetSurface === 'wallBridge' || targetSurface === 'rightShelf') {
      // Jump up onto TV console first, then leap gracefully up onto the wall cat bridge!
      steps.push({ kind: 'walk', x: LIVING_ZONES.tvStandTakeoffSpot.x, y: LIVING_ZONES.tvStandTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.tvStandSpot.x,
        toY: LIVING_ZONES.tvStandSpot.y,
        toSurface: 'tvStand',
        arcHeight: 68,
        crouchDur: 0.18,
        duration: 0.5,
        facing: 1,
      });
      steps.push({
        kind: 'jump',
        toX: LIVING_ZONES.wallBridgeSpots.leftShelf.x,
        toY: LIVING_ZONES.wallBridgeSpots.leftShelf.y,
        toSurface: 'leftShelf',
        arcHeight: 74,
        crouchDur: 0.2,
        duration: 0.58,
        facing: -1,
      });
      if (targetSurface === 'wallBridge' || targetSurface === 'rightShelf') {
        steps.push({
          kind: 'walk',
          x: LIVING_ZONES.wallBridgeSpots.wallBridge.x,
          y: LIVING_ZONES.wallBridgeSpots.wallBridge.y,
          surface: 'wallBridge',
          speed: 120,
        });
      }
      if (targetSurface === 'rightShelf') {
        steps.push({
          kind: 'jump',
          toX: LIVING_ZONES.wallBridgeSpots.rightShelf.x,
          toY: LIVING_ZONES.wallBridgeSpots.rightShelf.y,
          toSurface: 'rightShelf',
          arcHeight: 38,
          crouchDur: 0.15,
          duration: 0.42,
          facing: 1,
        });
      }
    } else if (targetSurface === 'bathStool') {
      steps.push({ kind: 'walk', x: BATH_ZONES.bathStoolTakeoffSpot.x, y: BATH_ZONES.bathStoolTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'bathStool',
        arcHeight: 58,
        crouchDur: 0.17,
        duration: 0.48,
        facing: -1,
      });
    } else if (targetSurface === 'pinkTub') {
      steps.push({ kind: 'walk', x: BATH_ZONES.pinkTubTakeoffSpot.x, y: BATH_ZONES.pinkTubTakeoffSpot.y, surface: 'floor' });
      steps.push({
        kind: 'jump',
        toX: targetX,
        toY: targetY,
        toSurface: 'pinkTub',
        arcHeight: 62,
        crouchDur: 0.18,
        duration: 0.5,
        facing: 1,
      });
    }

    cat.pathQueue = steps;
  };

    const executeEatFood = (food: FoodItem) => {
    const cat = catRef.current;
    soundEngine.playEat();
    const isAlreadyEating = cat.state === 'eating' && cat.eatingXpPending;
    cat.state = 'eating';
    cat.stateTimer = 2.1;
    cat.idleTimer = 3.2;
    if (!isAlreadyEating) {
      cat.eatingXpPending = true;
    }
    bounceCat(-130);

    const hungerGain = food.hunger;
    const happyGain = food.happiness;

    spawnBurst('crumb', cat.x + cat.facing * 24, cat.y - 36, 7, ['#e7b57c', '#f5cfa0', '#fff0d4'], 72, 4.5);
    spawnBurst('heart', cat.x, cat.y - 98, 5, ['#f2989e', '#f7bdb8'], 62, 11);
    spawnBurst('sparkle', cat.x, cat.y - 84, 5, ['#fae08e', '#fff6d6'], 80, 9);
    spawnLabel(`+${hungerGain} Hambre`, cat.x, cat.y - 122, '#b95f44');

    propsRef.current.onStatDelta({
      hunger: hungerGain,
      happiness: happyGain,
      energy: food.energy,
      incrementMeal: true,
    });
  };

  const completeArrival = (cat: CatSimState) => {
    const action = cat.onArrival;
    cat.onArrival = 'idle';

    if (action === 'sleep') {
      cat.state = 'sleeping';
      cat.zzzTimer = 0.35;
      cat.sleepTickTimer = 0;
      cat.facing = cat.surface === 'donut' ? 1 : -1;
      spawnLabel('Zzz...', cat.x, cat.y - 62, '#6d829f');
    } else if (action === 'drink') {
      cat.state = 'drinking';
      cat.stateTimer = 2.1;
      cat.facing = -1;
      soundEngine.playDrink();
      spawnBurst('heart', cat.x, cat.y - 88, 3, ['#f2999e', '#9ed6ec'], 50, 10);
      spawnLabel('+Agua', cat.x, cat.y - 110, '#407e98');
    } else if (action === 'eat' && cat.pendingFood) {
      const f = cat.pendingFood;
      cat.pendingFood = null;
      executeEatFood(f);
    } else if (action === 'watchTv') {
      cat.state = 'idle';
      cat.idleTimer = 6.5;
      cat.lookX = 1010;
      cat.lookY = 335;
      cat.facing = 1;
      spawnBurst('sparkle', cat.x, cat.y - 70, 3, ['#bceaf7', '#fff6cf'], 45, 8);
    } else if (action === 'bath') {
      executeBathInPinkTub();
    } else if (action === 'perch') {
      cat.state = 'happy';
      cat.stateTimer = 1.4;
      cat.idleTimer = 7.5;
      soundEngine.playMeow(propsRef.current.stage === 3);
      spawnBurst('heart', cat.x, cat.y - 86, 3, ['#f2999e', '#f8d886'], 50, 10);
      propsRef.current.onStatDelta({ happiness: 5 });
    } else {
      cat.state = 'idle';
      cat.idleTimer = 3.2 + Math.random() * 2.5;
    }
  };

  const triggerPetCat = () => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (cat.activeJump) return;
    if (cat.state === 'sleeping') {
      soundEngine.playPurr();
      spawnBurst('heart', cat.x, cat.y - 42, 4, ['#f29fa2', '#f7b9b5'], 42, 11);
      spawnLabel('Mrr... ♥', cat.x, cat.y - 68, '#b9695b');
      propsRef.current.onStatDelta({ happiness: 4 });
      return;
    }
    cat.state = 'happy';
    cat.stateTimer = 1.65;
    bounceCat(-145);
    soundEngine.playPurr();
    if (Math.random() < 0.55) {
      soundEngine.playMeow(propsRef.current.stage === 3);
    }
    spawnBurst('heart', cat.x, cat.y - 95, 5, ['#f2999e', '#f8b9b3', '#f5d287'], 65, 11);
    spawnBurst('sparkle', cat.x, cat.y - 82, 4, ['#f8df8c', '#fff4c9', '#f6c2c4'], 78, 9);
    spawnLabel('+Felicidad', cat.x, cat.y - 118, '#b97a26');
    propsRef.current.onStatDelta({ happiness: 8 });
  };

  const sendToSleep = (spot: 'sofa' | 'donut' | 'windowBed' = 'sofa') => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (propsRef.current.room !== 'living') return;
    const dest =
      spot === 'donut'
        ? LIVING_ZONES.donutSleepSpot
        : spot === 'windowBed'
          ? LIVING_ZONES.windowBedSpot
          : LIVING_ZONES.sofaSleepSpot;

    if (cat.surface === spot && cat.state === 'sleeping') {
      cat.state = 'happy';
      cat.stateTimer = 1.2;
      soundEngine.playMeow(propsRef.current.stage === 2);
      spawnBurst('sparkle', cat.x, cat.y - 60, 4, ['#f8dc88', '#fff4cf'], 60, 9);
      return;
    }

    soundEngine.playSleepChime();
    navigateTo(spot, dest.x, dest.y, 'sleep');
    spawnLabel('A dormir...', dest.x, dest.y - 68, '#55876d');
  };

  const triggerPlayToy = (toyId: ToyId) => {
    const cat = catRef.current;
    const toy = toysRef.current.find((t) => t.id === toyId);
    if (!toy || propsRef.current.room !== 'living') return;
    soundEngine.unlock();
    soundEngine.playPlayBounce();

    const bounds = LIVING_ZONES.floorBounds;
    const nextX = bounds.minX + 60 + Math.random() * (bounds.maxX - bounds.minX - 120);
    const nextY = bounds.minY + 25 + Math.random() * (bounds.maxY - bounds.minY - 50);
    toy.vx = (nextX - toy.x) * 2.1;
    toy.vy = (nextY - toy.y) * 2.1;
    toy.facing = toy.vx >= 0 ? 1 : -1;

    if (cat.surface !== 'floor' && cat.surface !== 'donut') {
      navigateTo('floor', Math.max(bounds.minX, Math.min(bounds.maxX, nextX - 42)), nextY, 'perch');
    } else {
      cat.state = 'playing';
      cat.stateTimer = 2.2;
      cat.pathQueue = [
        {
          kind: 'walk',
          x: Math.max(bounds.minX, Math.min(bounds.maxX, nextX + (toy.vx >= 0 ? -48 : 48))),
          y: Math.max(bounds.minY, Math.min(bounds.maxY, nextY)),
          surface: 'floor',
          speed: 190,
        },
      ];
      bounceCat(-215);
    }

    spawnBurst('sparkle', toy.x, toy.y - 10, 5, ['#f8db82', '#f7b6b2', '#fff3cf'], 70, 9);
    spawnBurst('heart', cat.x, cat.y - 90, 3, ['#f2999e', '#f8b9b3'], 55, 10);
    if (playXpCooldownRef.current <= 0) {
      playXpCooldownRef.current = 4.5;
      spawnLabel(`+${XP_REWARDS.play} XP`, cat.x, cat.y - 122, '#cf7d24');
      propsRef.current.onStatDelta({ happiness: 12, energy: -4, growth: XP_REWARDS.play });
    } else {
      spawnLabel('+Felicidad', cat.x, cat.y - 115, '#b67d26');
      propsRef.current.onStatDelta({ happiness: 12, energy: -4 });
    }
  };

  const triggerFeedFood = (food: FoodItem) => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (cat.surface !== 'floor' && cat.surface !== 'donut') {
      // Realistically hop down from stool/table to eat!
      cat.pendingFood = food;
      navigateTo('floor', KITCHEN_ZONES.catStart.x, KITCHEN_ZONES.catStart.y, 'eat');
      spawnLabel('¡Yum! Bajando...', cat.x, cat.y - 78, '#b95f44');
      return;
    }
    executeEatFood(food);
  };

  const triggerWashAndWater = () => {
    soundEngine.unlock();
    if (propsRef.current.room !== 'kitchen') return;
    sinkTimerRef.current = 2.3;
    soundEngine.playWash();

    spawnBurst('bubble', 916, 378, 12, ['#d8f4ff'], 75, 10);
    spawnBurst('sparkle', 916, 360, 6, ['#fff8cf', '#d8f4ff'], 85, 9);

    const wasDirty = propsRef.current.bowlDirty;
    propsRef.current.onStatDelta({
      bowlWater: 100,
      bowlDirty: false,
      resetMeals: true,
      happiness: wasDirty ? 10 : 6,
      hunger: 8,
    });

    if (wasDirty) {
      spawnLabel('¡Plato limpio!', 916, 326, '#3d8270');
      spawnBurst('sparkle', KITCHEN_ZONES.bowlSpot.x, KITCHEN_ZONES.bowlSpot.y - 12, 8, ['#fff8cf', '#c9f0e2'], 70, 9);
    } else {
      spawnLabel('Agua fresca', 916, 326, '#407e98');
    }

    navigateTo('floor', KITCHEN_ZONES.catBowlDrinkSpot.x, KITCHEN_ZONES.catBowlDrinkSpot.y, 'drink');
  };

  const triggerSoapCat = (tool: BathToolId = 'sponge') => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (propsRef.current.room !== 'bath') return;
    bathStateRef.current.soapLevel = Math.min(1, bathStateRef.current.soapLevel + 0.55);
    bathStateRef.current.soaped = true;
    soundEngine.playSoapBubbles();
    cat.state = 'happy';
    cat.stateTimer = 1.4;
    bounceCat(-125);
    spawnBurst(
      'bubble',
      cat.x,
      cat.y - 68,
      10,
      tool === 'shampoo' ? ['#d4f6ed', '#e7f8ff'] : ['#fff9d6', '#e7f8ff'],
      78,
      11,
    );
    spawnLabel(tool === 'shampoo' ? '¡Espuma suave!' : '¡Enjabonado!', cat.x, cat.y - 116, '#3c859e');
    propsRef.current.onStatDelta({ cleanliness: 10, happiness: 5 });
  };

  const executeBathInPinkTub = () => {
    const cat = catRef.current;
    bathStateRef.current.showerTimer = 2.2;
    soundEngine.playShowerRinse();
    soundEngine.playSoapBubbles();

    // Splash bubbles and warm droplets right inside the pink tub!
    spawnBurst('drop', BATH_ZONES.pinkTubSpot.x, BATH_ZONES.pinkTubSpot.y - 36, 12, ['#9fd9ef', '#d6f4ff'], 95, 4.5);
    spawnBurst('bubble', BATH_ZONES.pinkTubSpot.x, BATH_ZONES.pinkTubSpot.y - 44, 10, ['#e6f8ff', '#ffdce4'], 72, 10);

    const hadSoap = bathStateRef.current.soapLevel > 0.1 || bathStateRef.current.soaped;
    bathStateRef.current.soapLevel = 0;
    bathStateRef.current.wetLevel = 1;
    bathStateRef.current.rinsed = true;
    cat.state = 'bathing';
    cat.stateTimer = 5.5;
    cat.idleTimer = 8.5;
    cat.facing = -1;
    bounceCat(-115);

    if (hadSoap) {
      spawnLabel('¡Enjuagado! Falta secar', cat.x, cat.y - 122, '#2f7fa0');
      propsRef.current.onStatDelta({ cleanliness: 24, happiness: 10 });
    } else {
      spawnLabel('¡Baño de burbujas!', cat.x, cat.y - 122, '#c86a87');
      propsRef.current.onStatDelta({ cleanliness: 16, happiness: 7 });
    }
  };

  const triggerRinseCat = () => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (propsRef.current.room !== 'bath') return;

    // Single-tap cozy bath flow just like sleeping on the sofa!
    if (cat.surface === 'pinkTub' && !cat.activeJump) {
      executeBathInPinkTub();
    } else {
      soundEngine.playSoapBubbles();
      navigateTo('pinkTub', BATH_ZONES.pinkTubSpot.x, BATH_ZONES.pinkTubSpot.y, 'bath');
      spawnLabel('¡Al bañito!', BATH_ZONES.pinkTubSpot.x, BATH_ZONES.pinkTubSpot.y - 98, '#c86a87');
    }
  };

  const triggerDryCat = (mode: 'towel' | 'dryer' = 'towel') => {
    const cat = catRef.current;
    soundEngine.unlock();
    if (propsRef.current.room !== 'bath') return;

    const wasWet = bathStateRef.current.wetLevel > 0.1;
    const completedBathRoutine = bathStateRef.current.soaped && bathStateRef.current.rinsed;
    bathStateRef.current.wetLevel = 0;
    bathStateRef.current.soapLevel = 0;

    if (mode === 'dryer') {
      bathStateRef.current.dryerTimer = 1.9;
      soundEngine.playHairDryer();
    } else {
      soundEngine.playPurr();
    }

    cat.state = 'happy';
    cat.stateTimer = 1.8;
    bounceCat(-170);
    spawnBurst('sparkle', cat.x, cat.y - 78, 8, ['#fae08e', '#fff5d4', '#f8c3bc'], 82, 10);
    spawnBurst('heart', cat.x, cat.y - 95, 4, ['#f2999e', '#f8b9b3'], 58, 10);

    if (completedBathRoutine) {
      bathStateRef.current.soaped = false;
      bathStateRef.current.rinsed = false;
      bathStateRef.current.dried = false;
      spawnLabel(`¡Baño completo! +${XP_REWARDS.bath} XP`, cat.x, cat.y - 122, '#cf7d24');
      propsRef.current.onStatDelta({
        cleanliness: 22,
        happiness: 14,
        growth: XP_REWARDS.bath,
      });
    } else {
      spawnLabel(mode === 'dryer' ? '¡Aire tibio!' : '¡Suave y sequito!', cat.x, cat.y - 116, mode === 'dryer' ? '#9462a6' : '#b9694c');
      propsRef.current.onStatDelta({
        cleanliness: wasWet ? 16 : 8,
        happiness: wasWet ? 10 : 6,
      });
    }
  };

  const triggerCookingResult = (verdict: CookingVerdict, xpEarned: number) => {
    const cat = catRef.current;
    if (verdict === 'master') {
      cat.state = 'happy';
      cat.stateTimer = 2.4;
      bounceCat(-190);
      spawnBurst('sparkle', cat.x, cat.y - 96, 14, ['#f8df7c', '#fff6d0', '#f7b9b5'], 105, 11);
      spawnBurst('heart', cat.x, cat.y - 108, 6, ['#f2989e', '#f8d878'], 78, 11);
      spawnLabel(`¡Gran cocinero! +${xpEarned} XP`, cat.x, cat.y - 134, '#c27018');
    } else if (verdict === 'good') {
      cat.state = 'happy';
      cat.stateTimer = 1.8;
      bounceCat(-140);
      spawnBurst('heart', cat.x, cat.y - 92, 4, ['#f2999e', '#f8b9b3'], 62, 9);
      spawnLabel('¡Está bueno!', cat.x, cat.y - 122, '#3b7e5f');
    } else if (verdict === 'raw') {
      cat.state = 'idle';
      spawnLabel('Está crudo', cat.x, cat.y - 116, '#8c6d56');
    } else {
      cat.state = 'idle';
      spawnBurst('steam', cat.x, cat.y - 80, 6, ['#6e635d', '#9e928b'], 48, 10);
      spawnLabel('Sabe feo', cat.x, cat.y - 116, '#a95144');
    }
  };

  useImperativeHandle(ref, () => ({
    sendToSleep: () => sendToSleep('sofa'),
    playWithToy: (id: ToyId) => triggerPlayToy(id),
    feedFood: (food: FoodItem) => triggerFeedFood(food),
    washAndWater: () => triggerWashAndWater(),
    petCat: () => triggerPetCat(),
    soapCat: (tool?: BathToolId) => triggerSoapCat(tool),
    rinseCat: () => triggerRinseCat(),
    dryCat: (mode?: 'towel' | 'dryer') => triggerDryCat(mode),
    showCookingResult: (verdict: CookingVerdict, xpEarned: number) => triggerCookingResult(verdict, xpEarned),
    clientToLogical,
  }));

  useEffect(() => {
    const imgLiving = new Image();
    imgLiving.src = ASSETS.livingRoom;
    imgLiving.onload = () => {
      imagesRef.current.living = imgLiving;
    };

    const imgKitchen = new Image();
    imgKitchen.src = ASSETS.kitchen;
    imgKitchen.onload = () => {
      imagesRef.current.kitchen = imgKitchen;
    };

    const imgBath = new Image();
    imgBath.src = ASSETS.bathroom;
    imgBath.onload = () => {
      imagesRef.current.bath = imgBath;
    };
  }, []);

  useEffect(() => {
    if (lastRoomRef.current !== room) {
      roomTransitionRef.current = { prev: lastRoomRef.current, progress: 0 };
      lastRoomRef.current = room;
      const cat = catRef.current;
      dragToyRef.current = null;
      dragBathToolRef.current = null;
      cat.pathQueue = [];
      cat.activeJump = null;
      cat.jumpTilt = 0;
      cat.surface = 'floor';
      cat.onArrival = 'idle';
      cat.pendingFood = null;
      cat.catTreeIndex = 0;
      cat.wallBridgeIndex = 0;
      bathStateRef.current.showerTimer = 0;
      bathStateRef.current.dryerTimer = 0;

      if (room === 'kitchen') {
        cat.x = KITCHEN_ZONES.catStart.x;
        cat.y = KITCHEN_ZONES.catStart.y;
        cat.facing = -1;
        cat.state = 'idle';
        cat.idleTimer = 3.0;
      } else if (room === 'bath') {
        cat.x = BATH_ZONES.catStart.x;
        cat.y = BATH_ZONES.catStart.y;
        cat.facing = 1;
        cat.state = 'idle';
        cat.idleTimer = 4.0;
      } else {
        cat.x = LIVING_ZONES.catStart.x;
        cat.y = LIVING_ZONES.catStart.y;
        cat.facing = 1;
        cat.state = 'idle';
        cat.idleTimer = 2.8;
      }
      spawnBurst('sparkle', cat.x, cat.y - 60, 4, ['#fae08e', '#fff5d4'], 50, 8);
    }
  }, [room]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(STAGE_W * dpr);
      canvas.height = Math.round(STAGE_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const drawRoomLayer = (roomId: RoomId, alpha: number) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const img =
        roomId === 'living'
          ? imagesRef.current.living
          : roomId === 'kitchen'
            ? imagesRef.current.kitchen
            : imagesRef.current.bath;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 0, 0, STAGE_W, STAGE_H);
      } else {
        const bg = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
        bg.addColorStop(0, '#fdf2e3');
        bg.addColorStop(1, '#f0dec9');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      if (roomId === 'living') {
        drawTvAquarium(ctx, propsRef.current.tvOn, elapsed, hoverRef.current.zone === 'tv' && alpha > 0.8);
      } else if (roomId === 'kitchen') {
        drawSinkWater(ctx, sinkTimerRef.current, elapsed);
        drawCatBowl(
          ctx,
          propsRef.current.bowlWater,
          propsRef.current.bowlDirty,
          hoverRef.current.zone === 'bowl' && alpha > 0.8,
          elapsed,
        );
      } else {
        drawBathCueRings(
          ctx,
          elapsed,
          bathStateRef.current.soapLevel,
          bathStateRef.current.wetLevel,
          catRef.current.surface === 'pinkTub',
        );
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const cur = propsRef.current;
      const cat = catRef.current;

      smoothGrowthRef.current += (cur.growthRatio - smoothGrowthRef.current) * Math.min(1, dt * 3.0);

      if (roomTransitionRef.current.progress < 1) {
        roomTransitionRef.current.progress = Math.min(1, roomTransitionRef.current.progress + dt * 3.6);
      }

      if (sinkTimerRef.current > 0) {
        sinkTimerRef.current = Math.max(0, sinkTimerRef.current - dt);
        if (Math.random() < dt * 10) {
          particlesRef.current.push({
            kind: 'drop',
            x: 916 + (Math.random() - 0.5) * 26,
            y: 396,
            vx: (Math.random() - 0.5) * 44,
            vy: -35 - Math.random() * 40,
            size: 3.5 + Math.random() * 2,
            life: 0,
            maxLife: 0.45,
            color: '#9fd7ed',
            rotation: 0,
            spin: 0,
          });
        }
      }
      if (kettleSteamTimerRef.current > 0) {
        kettleSteamTimerRef.current = Math.max(0, kettleSteamTimerRef.current - dt);
        if (Math.random() < dt * 8) {
          particlesRef.current.push({
            kind: 'steam',
            x: 245 + (Math.random() - 0.5) * 18,
            y: 300,
            vx: (Math.random() - 0.5) * 14,
            vy: -38 - Math.random() * 18,
            size: 8 + Math.random() * 6,
            life: 0,
            maxLife: 1.4,
            color: '#fff',
            rotation: 0,
            spin: 0,
          });
        }
      }
      if (bathStateRef.current.showerTimer > 0) {
        bathStateRef.current.showerTimer = Math.max(0, bathStateRef.current.showerTimer - dt);
      }
      if (cur.room === 'bath' && cat.surface === 'pinkTub' && !cat.activeJump && Math.random() < dt * 2.1) {
        particlesRef.current.push({
          kind: 'bubble',
          x: BATH_ZONES.pinkTubSpot.x + (Math.random() - 0.5) * 95,
          y: BATH_ZONES.pinkTubSpot.y - 34,
          vx: (Math.random() - 0.5) * 18,
          vy: -28 - Math.random() * 24,
          size: 5 + Math.random() * 5,
          life: 0,
          maxLife: 1.5,
          color: '#e6f8ff',
          rotation: 0,
          spin: 0,
        });
      }
      if (bathStateRef.current.dryerTimer > 0) {
        bathStateRef.current.dryerTimer = Math.max(0, bathStateRef.current.dryerTimer - dt);
      }
      if (playXpCooldownRef.current > 0) {
        playXpCooldownRef.current = Math.max(0, playXpCooldownRef.current - dt);
      }
      if (dragBathToolRef.current && dragBathToolRef.current.scrubCooldown > 0) {
        dragBathToolRef.current.scrubCooldown -= dt;
      }

      // Toy physics in Living Room
      if (cur.room === 'living') {
        const bounds = LIVING_ZONES.floorBounds;
        toysRef.current.forEach((toy) => {
          if (!toy.dragged) {
            toy.x += toy.vx * dt;
            toy.y += toy.vy * dt;
            toy.vx *= Math.pow(0.18, dt);
            toy.vy *= Math.pow(0.18, dt);

            if (toy.id === 'yarn') {
              toy.rotation += toy.vx * dt * 0.04;
            } else if (toy.id === 'mouse' && Math.abs(toy.vx) > 6) {
              toy.facing = toy.vx >= 0 ? 1 : -1;
            }

            if (toy.x < 170) {
              toy.x = 170;
              toy.vx = Math.abs(toy.vx) * 0.55;
            }
            if (toy.x > 1130) {
              toy.x = 1130;
              toy.vx = -Math.abs(toy.vx) * 0.55;
            }
            if (toy.y < bounds.minY - 25) {
              toy.y = bounds.minY - 25;
              toy.vy = Math.abs(toy.vy) * 0.55;
            }
            if (toy.y > 655) {
              toy.y = 655;
              toy.vy = -Math.abs(toy.vy) * 0.55;
            }
          }
          if (toy.id === 'wand') {
            const desiredTipX = toy.x + 56 + Math.sin(elapsed * 2.8) * 6;
            const desiredTipY = toy.y - 34 + Math.cos(elapsed * 2.2) * 5;
            toy.tipX += (desiredTipX - toy.tipX) * Math.min(1, dt * 8);
            toy.tipY += (desiredTipY - toy.tipY) * Math.min(1, dt * 8);
          }
        });
      }

      // Natural blinking
      cat.blinkTimer -= dt;
      if (cat.blinkTimer <= 0) {
        cat.blinkAmount = Math.min(1, cat.blinkAmount + dt * 9);
        if (cat.blinkAmount >= 1) {
          cat.blinkTimer = 2.6 + Math.random() * 2.8;
        }
      } else {
        cat.blinkAmount = Math.max(0, cat.blinkAmount - dt * 8);
      }

      // Bounce physics (when NOT mid-jump arc)
      if (!cat.activeJump) {
        if (cat.bounceOffset < 0 || cat.bounceVel < 0) {
          cat.bounceOffset += cat.bounceVel * dt;
          cat.bounceVel += 780 * dt;
          if (cat.bounceOffset >= 0) {
            cat.bounceOffset = 0;
            cat.bounceVel = 0;
            cat.squashX = 1.13;
            cat.squashY = 0.88;
          }
        }
        cat.squashX += (1 - cat.squashX) * Math.min(1, dt * 10);
        cat.squashY += (1 - cat.squashY) * Math.min(1, dt * 10);
        cat.jumpTilt += (0 - cat.jumpTilt) * Math.min(1, dt * 10);
      }
      cat.purrPhase += dt;
      if (cat.playRewardCooldown > 0) cat.playRewardCooldown -= dt;

      // Active parabolic jump physics (anticipation crouch -> leap arc -> soft landing squash!)
      if (cat.activeJump) {
        const j = cat.activeJump;
        j.timer += dt;
        if (j.phase === 'crouch') {
          const p = Math.min(1, j.timer / j.crouchDur);
          cat.state = 'idle';
          cat.squashX = 1 + 0.16 * p;
          cat.squashY = 1 - 0.18 * p;
          cat.bounceOffset = 0;
          cat.jumpTilt = -0.06 * p;
          cat.lookX = j.toX;
          cat.lookY = j.toY - 20;
          if (j.toX !== cat.x) cat.facing = j.toX >= cat.x ? 1 : -1;

          if (p >= 1) {
            j.phase = 'air';
            j.timer = 0;
            soundEngine.playPlayBounce();
            // Takeoff stretch!
            cat.squashX = 0.86;
            cat.squashY = 1.18;
            spawnBurst('crumb', cat.x, cat.y, 4, ['#e6d2bc', '#fff4e4'], 45, 3.8);
          }
        } else {
          const t = Math.min(1, j.timer / j.duration);
          cat.state = 'playing';
          // Smooth horizontal/vertical base interpolation + true parabolic jump height!
          cat.x = j.fromX + (j.toX - j.fromX) * t;
          cat.y = j.fromY + (j.toY - j.fromY) * t;
          const arc = 4 * j.arcHeight * t * (1 - t);
          cat.bounceOffset = -arc;

          // Stretch upward at takeoff, tuck gently at apex, lean forward landing
          const goingUp = j.toY < j.fromY;
          cat.jumpTilt = (t - 0.5) * (goingUp ? 0.28 : 0.34);
          cat.squashX = 0.9 + 0.12 * Math.sin(t * Math.PI);
          cat.squashY = 1.1 - 0.1 * Math.sin(t * Math.PI);

          if (t >= 1) {
            cat.x = j.toX;
            cat.y = j.toY;
            cat.surface = j.toSurface;
            cat.bounceOffset = 0;
            cat.jumpTilt = 0;
            // Soft realistic landing squash!
            cat.squashX = 1.18;
            cat.squashY = 0.82;
            cat.activeJump = null;
            spawnBurst('crumb', cat.x, cat.y + 4, 5, ['#eddac4', '#fff5e6'], 48, 3.6);
            if (cat.pathQueue.length === 0) {
              completeArrival(cat);
            }
          }
        }
      } else if (cat.pathQueue.length > 0) {
        // Execute next step along planned realistic path
        const step = cat.pathQueue[0];
        if (step.kind === 'jump') {
          cat.pathQueue.shift();
          cat.activeJump = {
            fromX: cat.x,
            fromY: cat.y,
            toX: step.toX,
            toY: step.toY,
            toSurface: step.toSurface,
            arcHeight: step.arcHeight,
            crouchDur: step.crouchDur,
            duration: step.duration,
            phase: 'crouch',
            timer: 0,
          };
          if (step.facing) cat.facing = step.facing;
        } else {
          const dx = step.x - cat.x;
          const dy = step.y - cat.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            const spd = step.speed ?? 155;
            cat.x += (dx / dist) * spd * dt;
            cat.y += (dy / dist) * spd * dt;
            cat.facing = dx >= 0 ? 1 : -1;
            cat.state = 'walking';
            cat.lookX = step.x;
            cat.lookY = step.y - 24;
          } else {
            cat.x = step.x;
            cat.y = step.y;
            cat.surface = step.surface;
            cat.pathQueue.shift();
            if (cat.pathQueue.length === 0) {
              completeArrival(cat);
            }
          }
        }
      } else if (cur.draggingFood) {
        const pt = clientToLogical(cur.draggingFood.clientX, cur.draggingFood.clientY);
        cat.lookX = pt.x;
        cat.lookY = pt.y;
        cat.facing = pt.x >= cat.x ? 1 : -1;
        cat.headTilt = Math.max(-0.18, Math.min(0.18, (pt.x - cat.x) * 0.0005));
      } else if (dragToyRef.current) {
        const toy = toysRef.current.find((t) => t.id === dragToyRef.current?.id);
        if (toy) {
          const tx = toy.id === 'wand' ? toy.tipX : toy.x;
          const ty = toy.id === 'wand' ? toy.tipY : toy.y;
          cat.lookX = tx;
          cat.lookY = ty;
          cat.facing = tx >= cat.x ? 1 : -1;
          if (cat.surface !== 'floor' && cat.surface !== 'donut' && cat.state !== 'sleeping') {
            // Hop down excitedly to chase dragged toy!
            navigateTo('floor', Math.max(240, Math.min(990, tx)), 565, 'idle');
          } else if (cat.state !== 'sleeping') {
            const bounds = LIVING_ZONES.floorBounds;
            const targetX = Math.max(bounds.minX, Math.min(bounds.maxX, tx));
            const targetY = Math.max(bounds.minY, Math.min(bounds.maxY, ty + 28));
            const dist = Math.hypot(targetX - cat.x, targetY - cat.y);
            if (dist > 34) {
              const spd = 160;
              cat.x += ((targetX - cat.x) / dist) * spd * dt;
              cat.y += ((targetY - cat.y) / dist) * spd * dt;
              cat.state = 'playing';
              cat.stateTimer = 0.8;
              if (cat.bounceOffset === 0 && Math.random() < dt * 2.2) {
                bounceCat(-145);
              }
            } else if (cat.playRewardCooldown <= 0) {
              cat.playRewardCooldown = 1.8;
              bounceCat(-175);
              soundEngine.playPlayBounce();
              spawnBurst('heart', cat.x, cat.y - 90, 3, ['#f2999e', '#f8d886'], 55, 10);
              if (playXpCooldownRef.current <= 0) {
                playXpCooldownRef.current = 4.5;
                spawnLabel(`+${XP_REWARDS.play} XP`, cat.x, cat.y - 122, '#cf7d24');
                cur.onStatDelta({ happiness: 8, energy: -3, growth: XP_REWARDS.play });
              } else {
                spawnLabel('+Felicidad', cat.x, cat.y - 116, '#b67d26');
                cur.onStatDelta({ happiness: 8, energy: -3 });
              }
            }
          }
        }
      } else {
        // Cozy idle behavior (including occasionally jumping onto tables/sofa by itself!)
        cat.headTilt *= Math.pow(0.08, dt);

        if (cat.state === 'sleeping') {
          cat.zzzTimer -= dt;
          if (cat.zzzTimer <= 0) {
            cat.zzzTimer = 1.35;
            particlesRef.current.push({
              kind: 'zzz',
              x: cat.x + cat.facing * -22,
              y: cat.y - 42,
              vx: 14,
              vy: -32,
              size: 20,
              life: 0,
              maxLife: 2.1,
              color: '#768ca8',
              rotation: (Math.random() - 0.5) * 0.16,
              spin: 0.08,
              text: Math.random() < 0.5 ? 'Z' : 'z',
            });
          }
          cat.sleepTickTimer += dt;
          if (cat.sleepTickTimer >= 1.8) {
            cat.sleepTickTimer = 0;
            cur.onStatDelta({ energy: 5 });
          }
        } else if (cat.state === 'eating' || cat.state === 'drinking' || cat.state === 'happy' || cat.state === 'playing') {
          cat.stateTimer -= dt;
          if (cat.stateTimer <= 0) {
            if (cat.state === 'eating' && cat.eatingXpPending) {
              cat.eatingXpPending = false;
              spawnBurst('sparkle', cat.x, cat.y - 90, 6, ['#f8df8c', '#fff4c9'], 70, 9);
              spawnLabel(`+${XP_REWARDS.feed} XP`, cat.x, cat.y - 122, '#cf7d24');
              cur.onStatDelta({ growth: XP_REWARDS.feed });
            }
            cat.state = 'idle';
            cat.idleTimer = 3.2 + Math.random() * 2.8;
          }
        } else {
          cat.idleTimer -= dt;
          if (cur.room === 'living' && cur.tvOn && Math.random() < 0.008) {
            cat.lookX = 1010;
            cat.lookY = 335;
          } else {
            cat.lookX = cat.x + cat.facing * 80;
            cat.lookY = cat.y - 52;
          }
          if (cat.idleTimer <= 0) {
            if (cur.room === 'living') {
              const roll = Math.random();
              if (roll < 0.16 && cat.surface === 'floor') {
                // Playfully hop onto the coffee table!
                navigateTo('coffeeTable', LIVING_ZONES.coffeeTableSpot.x, LIVING_ZONES.coffeeTableSpot.y, 'idle');
              } else if (roll < 0.28 && cat.surface === 'floor') {
                // Hop up onto the TV stand to watch fish!
                navigateTo('tvStand', LIVING_ZONES.tvStandSpot.x, LIVING_ZONES.tvStandSpot.y, 'watchTv');
              } else if (cat.surface !== 'floor' && roll < 0.55) {
                const b = LIVING_ZONES.floorBounds;
                navigateTo('floor', b.minX + 60 + Math.random() * (b.maxX - b.minX - 120), b.minY + 30 + Math.random() * 60, 'idle');
              } else if (cat.surface === 'floor') {
                const b = LIVING_ZONES.floorBounds;
                navigateTo('floor', b.minX + 45 + Math.random() * (b.maxX - b.minX - 90), b.minY + 20 + Math.random() * (b.maxY - b.minY - 40), 'idle');
              } else {
                cat.idleTimer = 4.0 + Math.random() * 2.5;
              }
            } else if (cur.room === 'kitchen') {
              const roll = Math.random();
              if (roll < 0.22 && cat.surface === 'floor') {
                navigateTo('stool', KITCHEN_ZONES.stoolSpot.x, KITCHEN_ZONES.stoolSpot.y, 'idle');
              } else if (cat.surface !== 'floor' && roll < 0.5) {
                navigateTo('floor', KITCHEN_ZONES.catStart.x, KITCHEN_ZONES.catStart.y, 'idle');
              } else if (cat.surface === 'floor') {
                const b = KITCHEN_ZONES.floorBounds;
                navigateTo('floor', b.minX + 45 + Math.random() * (b.maxX - b.minX - 90), b.minY + 20 + Math.random() * (b.maxY - b.minY - 40), 'idle');
              } else {
                cat.idleTimer = 4.2 + Math.random() * 2.5;
              }
            } else {
              const roll = Math.random();
              if (roll < 0.22 && cat.surface === 'floor') {
                navigateTo('pinkTub', BATH_ZONES.pinkTubSpot.x, BATH_ZONES.pinkTubSpot.y, 'idle');
              } else if (cat.surface !== 'floor' && roll < 0.5) {
                navigateTo('floor', BATH_ZONES.catStart.x, BATH_ZONES.catStart.y, 'idle');
              } else if (cat.surface === 'floor') {
                const b = BATH_ZONES.floorBounds;
                navigateTo('floor', b.minX + 35 + Math.random() * (b.maxX - b.minX - 70), b.minY + 12 + Math.random() * (b.maxY - b.minY - 24), 'idle');
              } else {
                cat.idleTimer = 4.2 + Math.random() * 2.5;
              }
            }
          }
        }
      }

      // Particles update
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.spin * dt;
        if (pt.kind === 'crumb' || pt.kind === 'drop') {
          pt.vy += 170 * dt;
        } else if (pt.kind === 'zzz') {
          pt.x += Math.sin(elapsed * 3 + i) * 14 * dt;
        }
      }

      // Floating labels update
      for (let i = labelsRef.current.length - 1; i >= 0; i--) {
        const lbl = labelsRef.current[i];
        lbl.life += dt;
        if (lbl.life >= lbl.maxLife) {
          labelsRef.current.splice(i, 1);
          continue;
        }
        lbl.y += lbl.vy * dt;
        lbl.vy *= Math.pow(0.45, dt);
      }

      // ---------------- RENDER FRAME ----------------
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      if (roomTransitionRef.current.progress < 1) {
        drawRoomLayer(roomTransitionRef.current.prev, 1);
        drawRoomLayer(cur.room, roomTransitionRef.current.progress);
      } else {
        drawRoomLayer(cur.room, 1);
      }

      const hZone = hoverRef.current.zone;
      if (!dragToyRef.current && !dragBathToolRef.current && !cur.draggingFood) {
        if (cur.room === 'living') {
          if (hZone === 'windowBed') {
            drawZoneHoverHint(ctx, 355, 268, 112, 60, 'Saltar a la ventana', elapsed);
          } else if (hZone === 'sofa') {
            drawZoneHoverHint(ctx, 185, 345, 330, 122, 'Saltar y dormir', elapsed);
          } else if (hZone === 'coffeeTable') {
            drawZoneHoverHint(ctx, 410, 474, 268, 76, 'Subir a la mesita', elapsed);
          } else if (hZone === 'tvStand') {
            drawZoneHoverHint(ctx, 882, 424, 250, 48, 'Ver acuario de cerca', elapsed);
          } else if (hZone === 'wallBridge') {
            drawZoneHoverHint(ctx, 868, 126, 322, 96, 'Subir arriba de la TV', elapsed);
          } else if (hZone === 'donut') {
            drawZoneHoverHint(ctx, 64, 548, 142, 98, 'Dormir aquí', elapsed);
          } else if (hZone === 'tv') {
            drawZoneHoverHint(ctx, 908, 258, 206, 150, cur.tvOn ? 'Apagar TV' : 'Encender acuario', elapsed);
          } else if (hZone === 'catTree') {
            drawZoneHoverHint(ctx, 650, 128, 202, 355, 'Subir al árbol', elapsed);
          }
        } else if (cur.room === 'kitchen') {
          if (hZone === 'fridge') {
            drawZoneHoverHint(ctx, 456, 162, 212, 434, 'Abrir nevera', elapsed);
          } else if (hZone === 'sink') {
            drawZoneHoverHint(
              ctx,
              784,
              298,
              246,
              136,
              cur.bowlDirty ? 'Lavar plato y agua' : 'Dar agua fresca',
              elapsed,
            );
          } else if (hZone === 'stool') {
            drawZoneHoverHint(ctx, 1070, 562, 112, 82, 'Subir al taburete', elapsed);
          } else if (hZone === 'kitchenTable') {
            drawZoneHoverHint(ctx, 1012, 432, 232, 88, 'Subir a la mesa', elapsed);
          } else if (hZone === 'stove') {
            drawZoneHoverHint(ctx, 175, 290, 225, 160, 'Cocinar para Miel', elapsed);
          } else if (hZone === 'bowl') {
            drawZoneHoverHint(
              ctx,
              545,
              576,
              112,
              68,
              cur.bowlDirty ? '¡Lavar en el lavabo!' : 'Beber agua',
              elapsed,
            );
          }
        } else {
          if (hZone === 'sponge') {
            drawZoneHoverHint(ctx, 900, 452, 122, 98, 'Arrastrar esponja', elapsed);
          } else if (hZone === 'shampoo') {
            drawZoneHoverHint(ctx, 1034, 404, 78, 116, 'Arrastrar champú', elapsed);
          } else if (hZone === 'bigTub') {
            drawZoneHoverHint(ctx, 200, 358, 330, 194, 'Llevar al baño', elapsed);
          } else if (hZone === 'pinkTub') {
            drawZoneHoverHint(ctx, 540, 464, 194, 146, '¡Darse un baño!', elapsed);
          } else if (hZone === 'bathStool') {
            drawZoneHoverHint(ctx, 45, 486, 168, 152, 'Subir al banquito', elapsed);
          } else if (hZone === 'towel') {
            drawZoneHoverHint(ctx, 1110, 358, 152, 136, 'Secar con toalla', elapsed);
          } else if (hZone === 'dryer') {
            drawZoneHoverHint(ctx, 1142, 484, 126, 98, 'Secador tibio', elapsed);
          }
        }
      }

      const drawLivingToysBehind = () => {
        if (cur.room !== 'living') return;
        toysRef.current
          .filter((t) => !t.dragged && t.y < cat.y)
          .forEach((t) => drawToy(ctx, t, elapsed, hZone === t.id));
      };
      const drawLivingToysFront = () => {
        if (cur.room !== 'living') return;
        toysRef.current
          .filter((t) => t.dragged || t.y >= cat.y)
          .forEach((t) => drawToy(ctx, t, elapsed, hZone === t.id));
      };

      drawLivingToysBehind();

      drawCat(ctx, {
        x: cat.x,
        y: cat.y,
        stage: cur.stage,
        growthRatio: smoothGrowthRef.current,
        state: cat.state,
        facing: cat.facing,
        time: elapsed,
        blinkAmount: cat.blinkAmount,
        bounceOffset: cat.bounceOffset,
        squashX: cat.squashX,
        squashY: cat.squashY,
        purrPhase: cat.purrPhase,
        lookTargetX: cat.lookX,
        lookTargetY: cat.lookY,
        headTilt: cat.headTilt,
        jumpTilt: cat.jumpTilt,
        equippedOutfits: cur.equippedOutfits,
      });

      if (cur.room === 'bath') {
        if (cat.surface === 'pinkTub' && !cat.activeJump) {
          drawPinkTubWaterOverlay(
            ctx,
            elapsed,
            bathStateRef.current.soapLevel,
            cat.state === 'bathing' || bathStateRef.current.showerTimer > 0,
          );
        }
        drawBathCatEffects(
          ctx,
          cat.x,
          cat.y + cat.bounceOffset,
          bathStateRef.current.soapLevel,
          bathStateRef.current.wetLevel,
          elapsed,
        );
        drawBathShowerSpray(
          ctx,
          bathStateRef.current.showerTimer,
          elapsed,
          BATH_ZONES.pinkTubSpot.x,
          BATH_ZONES.pinkTubSpot.y - 34,
        );
        drawBathDryerWind(ctx, bathStateRef.current.dryerTimer, cat.x, cat.y, elapsed);
      }

      drawLivingToysFront();

      if (dragBathToolRef.current && cur.room === 'bath') {
        drawDraggedBathTool(ctx, dragBathToolRef.current.tool, dragBathToolRef.current.x, dragBathToolRef.current.y, elapsed);
      }

      if (cur.draggingFood) {
        const pt = clientToLogical(cur.draggingFood.clientX, cur.draggingFood.clientY);
        drawDraggedFood(ctx, cur.draggingFood.food.id, pt.x, pt.y, elapsed);
      }

      drawParticles(ctx, particlesRef.current);
      drawFloatingLabels(ctx, labelsRef.current);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const hitTestToy = (x: number, y: number): ToyState | null => {
    if (propsRef.current.room !== 'living') return null;
    for (let i = toysRef.current.length - 1; i >= 0; i--) {
      const t = toysRef.current[i];
      if (t.id === 'wand') {
        if (Math.hypot(x - t.x, y - t.y) <= 44 || Math.hypot(x - t.tipX, y - t.tipY) <= 42) {
          return t;
        }
      } else if (Math.hypot(x - t.x, y - t.y) <= t.radius + 18) {
        return t;
      }
    }
    return null;
  };

  const hitTestCat = (x: number, y: number): boolean => {
    const cat = catRef.current;
    // Generous thumb-friendly hitbox for mobile touch-first controls
    const hitR = propsRef.current.stage === 2 ? 78 : 66;
    const cy = cat.state === 'sleeping' ? cat.y - 22 : cat.y - 48 + cat.bounceOffset;
    return Math.hypot(x - cat.x, y - cy) <= hitR;
  };

  const detectHoverZone = (x: number, y: number): string | null => {
    if (hitTestCat(x, y)) return 'cat';
    if (propsRef.current.room === 'living') {
      const toy = hitTestToy(x, y);
      if (toy) return toy.id;
      if (pointInRect(x, y, LIVING_ZONES.tvHit)) return 'tv';
      if (pointInRect(x, y, LIVING_ZONES.wallBridge)) return 'wallBridge';
      if (pointInRect(x, y, LIVING_ZONES.windowBed)) return 'windowBed';
      if (pointInRect(x, y, LIVING_ZONES.sofa)) return 'sofa';
      if (pointInRect(x, y, LIVING_ZONES.coffeeTable)) return 'coffeeTable';
      if (pointInRect(x, y, LIVING_ZONES.tvStand)) return 'tvStand';
      if (pointInRect(x, y, LIVING_ZONES.donutBed)) return 'donut';
      if (pointInRect(x, y, LIVING_ZONES.catTree)) return 'catTree';
    } else if (propsRef.current.room === 'kitchen') {
      if (pointInRect(x, y, KITCHEN_ZONES.fridge)) return 'fridge';
      if (pointInRect(x, y, KITCHEN_ZONES.sink)) return 'sink';
      if (pointInRect(x, y, KITCHEN_ZONES.bowlHit)) return 'bowl';
      if (pointInRect(x, y, KITCHEN_ZONES.stool)) return 'stool';
      if (pointInRect(x, y, KITCHEN_ZONES.kitchenTable)) return 'kitchenTable';
      if (pointInRect(x, y, KITCHEN_ZONES.stove)) return 'stove';
    } else {
      if (pointInRect(x, y, BATH_ZONES.sponge)) return 'sponge';
      if (pointInRect(x, y, BATH_ZONES.shampoo)) return 'shampoo';
      if (pointInRect(x, y, BATH_ZONES.pinkTub)) return 'pinkTub';
      if (pointInRect(x, y, BATH_ZONES.bigTub)) return 'bigTub';
      if (pointInRect(x, y, BATH_ZONES.bathStool)) return 'bathStool';
      if (pointInRect(x, y, BATH_ZONES.towel)) return 'towel';
      if (pointInRect(x, y, BATH_ZONES.dryer)) return 'dryer';
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    const { x, y } = clientToLogical(e.clientX, e.clientY);

    // Touch-first draggable bathroom tools (sponge / shampoo)
    if (propsRef.current.room === 'bath') {
      if (pointInRect(x, y, BATH_ZONES.sponge)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragBathToolRef.current = {
          tool: 'sponge',
          pointerId: e.pointerId,
          x,
          y,
          startX: x,
          startY: y,
          moved: false,
          scrubCooldown: 0,
        };
        soundEngine.playSoftClick();
        return;
      }
      if (pointInRect(x, y, BATH_ZONES.shampoo)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragBathToolRef.current = {
          tool: 'shampoo',
          pointerId: e.pointerId,
          x,
          y,
          startX: x,
          startY: y,
          moved: false,
          scrubCooldown: 0,
        };
        soundEngine.playSoftClick();
        return;
      }
    }

    const toy = hitTestToy(x, y);
    if (toy) {
      e.currentTarget.setPointerCapture(e.pointerId);
      toy.dragged = true;
      toy.vx = 0;
      toy.vy = 0;
      dragToyRef.current = {
        id: toy.id,
        pointerId: e.pointerId,
        offsetX: toy.x - x,
        offsetY: toy.y - y,
        lastX: x,
        lastY: y,
      };
      soundEngine.playSoftClick();
      return;
    }

    if (hitTestCat(x, y)) {
      triggerPetCat();
      return;
    }

    if (propsRef.current.room === 'living') {
      if (pointInRect(x, y, LIVING_ZONES.tvHit)) {
        const next = !propsRef.current.tvOn;
        soundEngine.playTvToggle(next);
        propsRef.current.onToggleTv();
        if (next) {
          spawnBurst('sparkle', 1010, 332, 6, ['#bceaf7', '#fff6cf'], 65, 8);
          spawnLabel('Acuario encendido', 1010, 250, '#3e7f98');
          if (catRef.current.state !== 'sleeping') {
            catRef.current.lookX = 1010;
            catRef.current.lookY = 335;
            catRef.current.facing = 1;
          }
          propsRef.current.onStatDelta({ happiness: 4 });
        } else {
          spawnLabel('TV apagada', 1010, 250, '#6c5a4d');
        }
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.wallBridge)) {
        const cat = catRef.current;
        soundEngine.playSoftClick();
        const nextIdx = (cat.wallBridgeIndex + 1) % 4;
        cat.wallBridgeIndex = nextIdx;
        if (nextIdx === 1) {
          navigateTo('leftShelf', LIVING_ZONES.wallBridgeSpots.leftShelf.x, LIVING_ZONES.wallBridgeSpots.leftShelf.y, 'perch');
        } else if (nextIdx === 2) {
          navigateTo('wallBridge', LIVING_ZONES.wallBridgeSpots.wallBridge.x, LIVING_ZONES.wallBridgeSpots.wallBridge.y, 'perch');
        } else if (nextIdx === 3) {
          navigateTo('rightShelf', LIVING_ZONES.wallBridgeSpots.rightShelf.x, LIVING_ZONES.wallBridgeSpots.rightShelf.y, 'perch');
        } else {
          navigateTo('floor', LIVING_ZONES.tvStandTakeoffSpot.x, LIVING_ZONES.tvStandTakeoffSpot.y, 'idle');
        }
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.windowBed)) {
        sendToSleep('windowBed');
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.sofa)) {
        sendToSleep('sofa');
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.coffeeTable)) {
        soundEngine.playSoftClick();
        navigateTo('coffeeTable', LIVING_ZONES.coffeeTableSpot.x, LIVING_ZONES.coffeeTableSpot.y, 'perch');
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.tvStand)) {
        soundEngine.playSoftClick();
        navigateTo('tvStand', LIVING_ZONES.tvStandSpot.x, LIVING_ZONES.tvStandSpot.y, 'watchTv');
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.donutBed)) {
        sendToSleep('donut');
        return;
      }
      if (pointInRect(x, y, LIVING_ZONES.catTree)) {
        const cat = catRef.current;
        soundEngine.playSoftClick();
        const nextIdx = (cat.catTreeIndex + 1) % 4;
        cat.catTreeIndex = nextIdx;
        if (nextIdx === 1) {
          navigateTo('catTree1', LIVING_ZONES.catTreeLevels.catTree1.x, LIVING_ZONES.catTreeLevels.catTree1.y, 'perch');
        } else if (nextIdx === 2) {
          navigateTo('catTree2', LIVING_ZONES.catTreeLevels.catTree2.x, LIVING_ZONES.catTreeLevels.catTree2.y, 'perch');
        } else if (nextIdx === 3) {
          navigateTo('catTree3', LIVING_ZONES.catTreeLevels.catTree3.x, LIVING_ZONES.catTreeLevels.catTree3.y, 'perch');
        } else {
          navigateTo('floor', LIVING_ZONES.catTreeSpot.x, LIVING_ZONES.catTreeSpot.y, 'idle');
        }
        return;
      }
      const b = LIVING_ZONES.floorBounds;
      if (y >= b.minY - 20 && y <= b.maxY + 25) {
        navigateTo('floor', Math.max(b.minX, Math.min(b.maxX, x)), Math.max(b.minY, Math.min(b.maxY, y)), 'idle');
      }
    } else if (propsRef.current.room === 'kitchen') {
      if (pointInRect(x, y, KITCHEN_ZONES.fridge)) {
        soundEngine.playSoftClick();
        propsRef.current.onOpenFridge();
        return;
      }
      if (pointInRect(x, y, KITCHEN_ZONES.sink)) {
        triggerWashAndWater();
        return;
      }
      if (pointInRect(x, y, KITCHEN_ZONES.bowlHit)) {
        if (propsRef.current.bowlDirty) {
          soundEngine.playSoftClick();
          spawnLabel('Lava el plato en el lavabo', KITCHEN_ZONES.bowlSpot.x, KITCHEN_ZONES.bowlSpot.y - 45, '#b6684f');
        } else if (propsRef.current.bowlWater > 12) {
          navigateTo('floor', KITCHEN_ZONES.catBowlDrinkSpot.x, KITCHEN_ZONES.catBowlDrinkSpot.y, 'drink');
          propsRef.current.onStatDelta({ hunger: 6, happiness: 5 });
        } else {
          spawnLabel('¡Llena agua en el lavabo!', KITCHEN_ZONES.bowlSpot.x, KITCHEN_ZONES.bowlSpot.y - 45, '#407e98');
        }
        return;
      }
      if (pointInRect(x, y, KITCHEN_ZONES.stool)) {
        soundEngine.playSoftClick();
        navigateTo('stool', KITCHEN_ZONES.stoolSpot.x, KITCHEN_ZONES.stoolSpot.y, 'perch');
        return;
      }
      if (pointInRect(x, y, KITCHEN_ZONES.kitchenTable)) {
        soundEngine.playSoftClick();
        navigateTo('kitchenTable', KITCHEN_ZONES.kitchenTableSpot.x, KITCHEN_ZONES.kitchenTableSpot.y, 'perch');
        return;
      }
      if (pointInRect(x, y, KITCHEN_ZONES.stove)) {
        kettleSteamTimerRef.current = 2.4;
        soundEngine.playKettleSteam();
        propsRef.current.onOpenStove();
        return;
      }
      const b = KITCHEN_ZONES.floorBounds;
      if (y >= b.minY - 20 && y <= b.maxY + 25) {
        navigateTo('floor', Math.max(b.minX, Math.min(b.maxX, x)), Math.max(b.minY, Math.min(b.maxY, y)), 'idle');
      }
    } else {
      // Bathroom tap interactions (mobile touch-first, single-tap bath like sleeping!)
      if (pointInRect(x, y, BATH_ZONES.pinkTub)) {
        triggerRinseCat();
        return;
      }
      if (pointInRect(x, y, BATH_ZONES.bigTub)) {
        triggerRinseCat();
        return;
      }
      if (pointInRect(x, y, BATH_ZONES.bathStool)) {
        soundEngine.playSoftClick();
        navigateTo('bathStool', BATH_ZONES.bathStoolSpot.x, BATH_ZONES.bathStoolSpot.y, 'perch');
        return;
      }
      if (pointInRect(x, y, BATH_ZONES.towel)) {
        triggerDryCat('towel');
        return;
      }
      if (pointInRect(x, y, BATH_ZONES.dryer)) {
        triggerDryCat('dryer');
        return;
      }
      const b = BATH_ZONES.floorBounds;
      if (y >= b.minY - 20 && y <= b.maxY + 25) {
        navigateTo('floor', Math.max(b.minX, Math.min(b.maxX, x)), Math.max(b.minY, Math.min(b.maxY, y)), 'idle');
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = clientToLogical(e.clientX, e.clientY);
    hoverRef.current.x = x;
    hoverRef.current.y = y;

    // Live scrubbing when dragging sponge or shampoo over Miel!
    if (dragBathToolRef.current && dragBathToolRef.current.pointerId === e.pointerId) {
      const drag = dragBathToolRef.current;
      drag.x = x;
      drag.y = y;
      if (Math.hypot(x - drag.startX, y - drag.startY) > 14) {
        drag.moved = true;
      }
      if (hitTestCat(x, y) && drag.scrubCooldown <= 0) {
        drag.scrubCooldown = 0.28;
        bathStateRef.current.soapLevel = Math.min(1, bathStateRef.current.soapLevel + 0.26);
        bathStateRef.current.soaped = true;
        soundEngine.playSoapBubbles();
        spawnBurst(
          'bubble',
          x,
          y,
          6,
          drag.tool === 'shampoo' ? ['#d4f6ed', '#e7f8ff'] : ['#fff9d6', '#e7f8ff'],
          70,
          10,
        );
        catRef.current.state = 'happy';
        catRef.current.stateTimer = 0.9;
        propsRef.current.onStatDelta({ cleanliness: 5, happiness: 2.5 });
      }
      return;
    }

    if (dragToyRef.current && dragToyRef.current.pointerId === e.pointerId) {
      const toy = toysRef.current.find((t) => t.id === dragToyRef.current?.id);
      if (toy) {
        const nx = x + dragToyRef.current.offsetX;
        const ny = y + dragToyRef.current.offsetY;
        toy.vx = (nx - dragToyRef.current.lastX) * 18;
        toy.vy = (ny - dragToyRef.current.lastY) * 18;
        toy.x = Math.max(120, Math.min(1160, nx));
        toy.y = Math.max(200, Math.min(668, ny));
        if (toy.id === 'mouse' && Math.abs(toy.vx) > 8) {
          toy.facing = toy.vx >= 0 ? 1 : -1;
        }
        if (toy.id === 'yarn') {
          toy.rotation += toy.vx * 0.0025;
        }
        dragToyRef.current.lastX = nx;
        dragToyRef.current.lastY = ny;
      }
      return;
    }

    hoverRef.current.zone = detectHoverZone(x, y);
    e.currentTarget.style.cursor = hoverRef.current.zone ? 'pointer' : 'default';
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragBathToolRef.current && dragBathToolRef.current.pointerId === e.pointerId) {
      const drag = dragBathToolRef.current;
      dragBathToolRef.current = null;
      // Single-tap fallback: tapping sponge or shampoo directly soaps Miel!
      if (!drag.moved) {
        triggerSoapCat(drag.tool);
      } else if (hitTestCat(drag.x, drag.y)) {
        spawnLabel('¡Espuma lista!', catRef.current.x, catRef.current.y - 116, '#3c859e');
      }
      return;
    }

    if (dragToyRef.current && dragToyRef.current.pointerId === e.pointerId) {
      const toy = toysRef.current.find((t) => t.id === dragToyRef.current?.id);
      if (toy) {
        toy.dragged = false;
        toy.vx = Math.max(-420, Math.min(420, toy.vx));
        toy.vy = Math.max(-320, Math.min(320, toy.vy));
        if (Math.hypot(toy.vx, toy.vy) > 40) {
          soundEngine.playPlayBounce();
          if (catRef.current.playRewardCooldown <= 0) {
            catRef.current.playRewardCooldown = 1.2;
            spawnBurst('sparkle', toy.x, toy.y - 10, 4, ['#fae08e', '#f7b9b5'], 60, 8);
            if (playXpCooldownRef.current <= 0) {
              playXpCooldownRef.current = 4.5;
              spawnLabel(`+${XP_REWARDS.play} XP`, catRef.current.x, catRef.current.y - 122, '#cf7d24');
              propsRef.current.onStatDelta({ happiness: 8, energy: -3, growth: XP_REWARDS.play });
            } else {
              spawnLabel('+Felicidad', toy.x, toy.y - 36, '#b67d26');
              propsRef.current.onStatDelta({ happiness: 8, energy: -3 });
            }
          }
        }
      }
      dragToyRef.current = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        hoverRef.current.zone = null;
      }}
      style={{ touchAction: 'none' }}
      className="w-full h-full block touch-none select-none"
      aria-label={
        room === 'living'
          ? 'Sala interactiva de Miel'
          : room === 'kitchen'
            ? 'Cocina interactiva de Miel'
            : 'Baño interactivo de Miel'
      }
    />
  );
});
