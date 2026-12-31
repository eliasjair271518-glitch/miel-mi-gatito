export const STAGE_W = 1280;
export const STAGE_H = 720;

export const ASSETS = {
  livingRoom: '/assets/aistudio/1798676565040_2d6c5f69.jpg',
  kitchen: '/assets/aistudio/1798676611257_0fc79e69.jpg',
  bathroom: '/assets/aistudio/1798678561299_f9ba096a.jpg',
  stoveTop: '/assets/aistudio/1798685324828_75656751.jpg',
  kittenPortrait: '/assets/aistudio/1798676467057_a66e222e.jpg',
  adultPortrait: '/assets/aistudio/1798676497333_42795a7b.jpg',
} as const;

export type RoomId = 'living' | 'kitchen' | 'bath';

export type BathToolId = 'sponge' | 'shampoo';

export type CatStage = 1 | 2 | 3;

export const STAGE_ADOLESCENT_LEVEL = 15;
export const STAGE_ADULT_LEVEL = 30;

export const XP_REWARDS = {
  feed: 15,
  play: 12,
  bath: 25,
  minigame: 40,
  cookGood: 0,
  cookMaster: 50,
} as const;

export type CookingVerdict = 'raw' | 'good' | 'master' | 'burned';

export function getStageForLevel(level: number): CatStage {
  if (level >= STAGE_ADULT_LEVEL) return 3;
  if (level >= STAGE_ADOLESCENT_LEVEL) return 2;
  return 1;
}

export function getStageLabel(stage: CatStage): string {
  if (stage === 1) return 'Bebé';
  if (stage === 2) return 'Adolescente';
  return 'Adulto';
}

export function getXpNeededForLevel(level: number): number {
  return 50 + Math.max(0, Math.floor(level) - 1) * 15;
}

export function getGrowthRatioForLevel(level: number, xp: number): number {
  const needed = getXpNeededForLevel(level);
  const frac = Math.max(0, Math.min(1, xp / needed));
  if (level >= STAGE_ADULT_LEVEL) return 1;
  if (level >= STAGE_ADOLESCENT_LEVEL) {
    const sub = (level - STAGE_ADOLESCENT_LEVEL + frac) / (STAGE_ADULT_LEVEL - STAGE_ADOLESCENT_LEVEL);
    return 0.5 + sub * 0.44;
  }
  const sub = (Math.max(1, level) - 1 + frac) / (STAGE_ADOLESCENT_LEVEL - 1);
  return sub * 0.42;
}

export type CatActionState =
  | 'idle'
  | 'walking'
  | 'playing'
  | 'sleeping'
  | 'eating'
  | 'drinking'
  | 'happy'
  | 'watching'
  | 'bathing';

export type ToyId = 'yarn' | 'wand' | 'mouse';

export type FoodId = 'milk' | 'salmon' | 'tuna' | 'kibble' | 'sardine' | 'chicken';

export interface FoodItem {
  id: FoodId;
  name: string;
  hunger: number;
  happiness: number;
  growth: number;
  energy: number;
  babyBonus?: number;
  tint: string;
}

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: 'milk',
    name: 'Leche tibia',
    hunger: 22,
    happiness: 10,
    energy: 8,
    growth: 16,
    babyBonus: 8,
    tint: '#fff6e8',
  },
  {
    id: 'salmon',
    name: 'Salmón fresco',
    hunger: 30,
    happiness: 16,
    energy: 5,
    growth: 20,
    tint: '#f9d4c4',
  },
  {
    id: 'tuna',
    name: 'Atún suave',
    hunger: 26,
    happiness: 14,
    energy: 4,
    growth: 18,
    tint: '#d9ebf0',
  },
  {
    id: 'kibble',
    name: 'Croquetas',
    hunger: 24,
    happiness: 8,
    energy: 6,
    growth: 15,
    tint: '#eedac0',
  },
  {
    id: 'sardine',
    name: 'Sardinitas',
    hunger: 20,
    happiness: 18,
    energy: 4,
    growth: 16,
    tint: '#d8e7ee',
  },
  {
    id: 'chicken',
    name: 'Pollo tierno',
    hunger: 28,
    happiness: 15,
    energy: 6,
    growth: 19,
    tint: '#f6e7c9',
  },
];

export interface PetSaveData {
  version: number;
  hunger: number;
  happiness: number;
  energy: number;
  cleanliness: number;
  growthXp: number;
  xp: number;
  stage: CatStage;
  level: number;
  room: RoomId;
  tvOn: boolean;
  bowlWater: number; // 0..100
  bowlDirty: boolean;
  mealsSinceWash: number;
  muted: boolean;
  hasSeenIntro: boolean;
  hasCelebratedAdolescent: boolean;
  hasCelebratedAdult: boolean;
  totalActions: number;
  coins: number;
  bestMouseScore: number;
  lastSavedAt: number;
}

export const STORAGE_KEY = 'miel_mi_gatito_save_v1';

// Legacy aliases kept exported to avoid breaking any external imports
export const GROWTH_TO_ADULT = 400;
export const GROWTH_PER_LEVEL = 450;

export const DEFAULT_SAVE: PetSaveData = {
  version: 1,
  hunger: 72,
  happiness: 78,
  energy: 82,
  cleanliness: 84,
  growthXp: 0,
  xp: 0,
  stage: 1,
  level: 1,
  room: 'living',
  tvOn: true,
  bowlWater: 85,
  bowlDirty: false,
  mealsSinceWash: 0,
  muted: false,
  hasSeenIntro: false,
  hasCelebratedAdolescent: false,
  hasCelebratedAdult: false,
  totalActions: 0,
  coins: 0,
  bestMouseScore: 0,
  lastSavedAt: Date.now(),
};

export function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, val));
}

export function loadSaveData(): PetSaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, lastSavedAt: Date.now() };
    const parsed = JSON.parse(raw) as Partial<PetSaveData>;
    const now = Date.now();
    const elapsedMin = Math.min(
      180,
      Math.max(0, (now - (typeof parsed.lastSavedAt === 'number' ? parsed.lastSavedAt : now)) / 60000),
    );
    // Gentle decay while away so returning feels cozy, never punishing
    const hunger = clamp((typeof parsed.hunger === 'number' ? parsed.hunger : DEFAULT_SAVE.hunger) - elapsedMin * 0.18, 28, 100);
    const happiness = clamp((typeof parsed.happiness === 'number' ? parsed.happiness : DEFAULT_SAVE.happiness) - elapsedMin * 0.14, 30, 100);
    const energy = clamp((typeof parsed.energy === 'number' ? parsed.energy : DEFAULT_SAVE.energy) + elapsedMin * 0.25, 35, 100);
    const cleanliness = clamp((typeof parsed.cleanliness === 'number' ? parsed.cleanliness : DEFAULT_SAVE.cleanliness) - elapsedMin * 0.12, 30, 100);
    const savedRoom: RoomId = parsed.room === 'kitchen' ? 'kitchen' : parsed.room === 'bath' ? 'bath' : 'living';

    const rawLevel = typeof parsed.level === 'number' ? Math.max(1, Math.floor(parsed.level)) : 1;
    const rawXp =
      typeof parsed.xp === 'number'
        ? Math.max(0, Math.floor(parsed.xp))
        : typeof parsed.growthXp === 'number'
          ? Math.max(0, Math.floor(parsed.growthXp))
          : 0;
    const derivedStage = getStageForLevel(rawLevel);
    const neededForCurrent = getXpNeededForLevel(rawLevel);
    const clampedXp = Math.min(rawXp, Math.max(0, neededForCurrent - 1));

    return {
      version: 2,
      hunger,
      happiness,
      energy,
      cleanliness,
      growthXp: clampedXp,
      xp: clampedXp,
      stage: derivedStage,
      level: rawLevel,
      room: savedRoom,
      tvOn: typeof parsed.tvOn === 'boolean' ? parsed.tvOn : true,
      bowlWater: typeof parsed.bowlWater === 'number' ? clamp(parsed.bowlWater) : 85,
      bowlDirty: Boolean(parsed.bowlDirty),
      mealsSinceWash: typeof parsed.mealsSinceWash === 'number' ? parsed.mealsSinceWash : 0,
      muted: Boolean(parsed.muted),
      hasSeenIntro: Boolean(parsed.hasSeenIntro),
      hasCelebratedAdolescent:
        typeof parsed.hasCelebratedAdolescent === 'boolean'
          ? parsed.hasCelebratedAdolescent
          : rawLevel >= STAGE_ADOLESCENT_LEVEL,
      hasCelebratedAdult:
        typeof parsed.hasCelebratedAdult === 'boolean'
          ? parsed.hasCelebratedAdult
          : rawLevel >= STAGE_ADULT_LEVEL,
      totalActions: typeof parsed.totalActions === 'number' ? parsed.totalActions : 0,
      coins: typeof parsed.coins === 'number' ? Math.max(0, Math.floor(parsed.coins)) : 0,
      bestMouseScore: typeof parsed.bestMouseScore === 'number' ? Math.max(0, Math.floor(parsed.bestMouseScore)) : 0,
      lastSavedAt: now,
    };
  } catch {
    return { ...DEFAULT_SAVE, lastSavedAt: Date.now() };
  }
}

export function persistSaveData(data: PetSaveData): void {
  try {
    const payload: PetSaveData = { ...data, xp: data.xp, growthXp: data.xp, lastSavedAt: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export interface RectZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SurfaceId =
  | 'floor'
  | 'sofa'
  | 'windowBed'
  | 'coffeeTable'
  | 'tvStand'
  | 'leftShelf'
  | 'wallBridge'
  | 'rightShelf'
  | 'catTree1'
  | 'catTree2'
  | 'catTree3'
  | 'donut'
  | 'stool'
  | 'kitchenTable'
  | 'bathStool'
  | 'pinkTub';

/** Exact logical 1280×720 coordinates matching the attached watercolor rooms */
export const LIVING_ZONES = {
  sofa: { x: 165, y: 315, w: 365, h: 150 } as RectZone,
  sofaSleepSpot: { x: 350, y: 412 },
  sofaTakeoffSpot: { x: 342, y: 512 },
  coffeeTable: { x: 405, y: 472, w: 280, h: 86 } as RectZone,
  coffeeTableSpot: { x: 486, y: 512 },
  coffeeTableTakeoffSpot: { x: 482, y: 584 },
  donutBed: { x: 60, y: 545, w: 150, h: 105 } as RectZone,
  donutSleepSpot: { x: 135, y: 598 },
  windowBed: { x: 355, y: 266, w: 112, h: 64 } as RectZone,
  windowBedSpot: { x: 412, y: 306 },
  catTree: { x: 645, y: 120, w: 215, h: 375 } as RectZone,
  catTreeSpot: { x: 715, y: 518 },
  catTreeLevels: {
    catTree1: { x: 724, y: 422 },
    catTree2: { x: 734, y: 326 },
    catTree3: { x: 736, y: 178 },
  },
  // Wall-mounted cat bridge & shelves above the TV
  wallBridge: { x: 862, y: 120, w: 334, h: 110 } as RectZone,
  wallBridgeSpots: {
    leftShelf: { x: 920, y: 202 },
    wallBridge: { x: 1026, y: 204 },
    rightShelf: { x: 1134, y: 172 },
  },
  tvStand: { x: 878, y: 422, w: 260, h: 52 } as RectZone,
  tvStandSpot: { x: 968, y: 438 },
  tvStandTakeoffSpot: { x: 962, y: 538 },
  tvHit: { x: 904, y: 256, w: 214, h: 156 } as RectZone,
  tvWatchSpot: { x: 935, y: 562 },
  // Exact pixel-measured inner TV bezel corners (zero bleed, zero gap)
  tvScreen: [
    { x: 915.5, y: 267.0 },
    { x: 1107.5, y: 263.5 },
    { x: 1107.5, y: 403.5 },
    { x: 915.5, y: 388.5 },
  ],
  floorBounds: { minX: 225, maxX: 1010, minY: 505, maxY: 640 },
  catStart: { x: 615, y: 565 },
};

export const KITCHEN_ZONES = {
  fridge: { x: 452, y: 156, w: 222, h: 446 } as RectZone,
  sink: { x: 780, y: 295, w: 255, h: 145 } as RectZone,
  stove: { x: 130, y: 265, w: 300, h: 198 } as RectZone,
  stool: { x: 1068, y: 560, w: 118, h: 90 } as RectZone,
  stoolSpot: { x: 1126, y: 582 },
  stoolTakeoffSpot: { x: 958, y: 618 },
  kitchenTable: { x: 1005, y: 425, w: 250, h: 105 } as RectZone,
  kitchenTableSpot: { x: 1076, y: 472 },
  bowlSpot: { x: 600, y: 612 },
  bowlHit: { x: 542, y: 572, w: 118, h: 78 } as RectZone,
  catBowlDrinkSpot: { x: 678, y: 602 },
  floorBounds: { minX: 395, maxX: 980, minY: 525, maxY: 642 },
  catStart: { x: 775, y: 582 },
};

export const BATH_ZONES = {
  // Large thumb-friendly hitboxes for mobile touch-first bathroom play
  bigTub: { x: 190, y: 350, w: 345, h: 210 } as RectZone,
  showerNozzle: { x: 292, y: 325 },
  bigTubWaterCenter: { x: 405, y: 462 },
  pinkTub: { x: 536, y: 458, w: 204, h: 158 } as RectZone,
  pinkTubSpot: { x: 634, y: 546 },
  pinkTubTakeoffSpot: { x: 505, y: 616 },
  bathStool: { x: 40, y: 482, w: 178, h: 162 } as RectZone,
  bathStoolSpot: { x: 128, y: 514 },
  bathStoolTakeoffSpot: { x: 245, y: 626 },
  sponge: { x: 896, y: 446, w: 132, h: 108 } as RectZone,
  spongeCenter: { x: 960, y: 506 },
  shampoo: { x: 1030, y: 398, w: 86, h: 124 } as RectZone,
  shampooCenter: { x: 1076, y: 472 },
  towel: { x: 1106, y: 352, w: 162, h: 146 } as RectZone,
  dryer: { x: 1138, y: 480, w: 134, h: 106 } as RectZone,
  dryerCenter: { x: 1208, y: 524 },
  floorBounds: { minX: 255, maxX: 830, minY: 575, maxY: 646 },
  catStart: { x: 492, y: 620 },
};

export function pointInRect(px: number, py: number, r: RectZone): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export interface ToyState {
  id: ToyId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  dragged: boolean;
  bouncePhase: number;
  // For feather wand tip physics
  tipX: number;
  tipY: number;
  facing: 1 | -1;
}

export type ParticleKind = 'heart' | 'sparkle' | 'zzz' | 'bubble' | 'crumb' | 'drop' | 'note' | 'steam';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  spin: number;
  text?: string;
}

export interface FloatingLabel {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}
