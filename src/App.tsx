import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bath,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  Gamepad2,
  Menu,
  Moon,
  Refrigerator,
  Sofa,
  Sparkles,
  Tv,
  UtensilsCrossed,
  Wind,
} from 'lucide-react';
import { CookingModal, type CookingResult } from './components/CookingModal';
import { FridgeDrawer } from './components/FridgeDrawer';
import { GrowthModal } from './components/GrowthModal';
import { MouseMinigameModal } from './components/MouseMinigameModal';
import { PetCanvas, type PetCanvasHandle } from './components/PetCanvas';
import { ShopModal, type ShopSection } from './components/ShopModal';
import { TopHud } from './components/TopHud';
import { soundEngine } from './game/audio';
import {
  ASSETS,
  COOKING_INGREDIENTS,
  FOOD_ITEMS,
  STAGE_ADOLESCENT_LEVEL,
  STAGE_ADULT_LEVEL,
  XP_REWARDS,
  clamp,
  getGrowthRatioForLevel,
  getStageForLevel,
  getXpNeededForLevel,
  loadSaveData,
  persistSaveData,
  type CookingIngredientId,
  type FoodId,
  type FoodItem,
  type OutfitItem,
  type PetSaveData,
  type RoomId,
} from './game/types';

function saveCurrentXp(data: PetSaveData): number {
  return typeof data.xp === 'number' ? data.xp : data.growthXp;
}

export default function App() {
  const [save, setSave] = useState<PetSaveData>(() => loadSaveData());
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const [cookingOpen, setCookingOpen] = useState(false);
  const [minigameOpen, setMinigameOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopSection, setShopSection] = useState<ShopSection>('hub');
  const [controlsOpen, setControlsOpen] = useState(true);
  const [growthModalStage, setGrowthModalStage] = useState<2 | 3 | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const fridgeInventoryRef = useRef(save.fridgeInventory);
  fridgeInventoryRef.current = save.fridgeInventory;

  const showToast = useCallback((msg: string, duration = 4200) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, duration);
  }, []);
  const [draggingFood, setDraggingFood] = useState<{
    food: FoodItem;
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const canvasRef = useRef<PetCanvasHandle | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const justDraggedRef = useRef(false);

  // Attach DOM <audio src="./assets/bg-music.mp3"> element & sync mute state
  useEffect(() => {
    soundEngine.attachBgmElement(bgmAudioRef.current);
  }, []);

  useEffect(() => {
    soundEngine.setMuted(save.muted);
  }, [save.muted]);

  // Track fullscreen state (including Safari webkit prefix)
  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const enterImmersiveFullscreen = useCallback(async () => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    if (document.fullscreenElement || doc.webkitFullscreenElement) return;
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen({ navigationUI: 'hide' });
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Blocked by iframe policy or WebView wrapper; keep silent and continue cleanly
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: 'landscape') => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock only allowed inside fullscreen / supported mobile browsers
    }
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    soundEngine.unlock();
    soundEngine.playSoftClick();
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore
      }
    } else {
      await enterImmersiveFullscreen();
    }
  }, [enterImmersiveFullscreen]);

  // Start background music & request immersive fullscreen on the very first touch on mobile devices
  useEffect(() => {
    const startOnce = (e: PointerEvent) => {
      soundEngine.unlock();
      if (e.pointerType === 'touch' || window.matchMedia('(pointer: coarse)').matches) {
        void enterImmersiveFullscreen();
      }
      window.removeEventListener('pointerdown', startOnce);
    };
    window.addEventListener('pointerdown', startOnce, { passive: true });
    return () => window.removeEventListener('pointerdown', startOnce);
  }, [enterImmersiveFullscreen]);

  // Persist progress automatically to localStorage whenever save state updates
  useEffect(() => {
    persistSaveData(save);
  }, [save]);

  // Gentle real-time stat decay while playing (paused during the mouse minigame)
  useEffect(() => {
    if (!save.hasSeenIntro || minigameOpen) return;
    const interval = window.setInterval(() => {
      setSave((prev) => ({
        ...prev,
        hunger: clamp(prev.hunger - 0.55),
        happiness: clamp(prev.happiness - 0.4),
        energy: clamp(prev.energy - 0.35),
        cleanliness: clamp(prev.cleanliness - 0.28),
      }));
    }, 5000);
    return () => window.clearInterval(interval);
  }, [save.hasSeenIntro, minigameOpen]);

  // Unified stat & growth update handler
  const handleStatDelta = useCallback(
    (delta: {
      hunger?: number;
      happiness?: number;
      energy?: number;
      cleanliness?: number;
      growth?: number;
      bowlWater?: number;
      bowlDirty?: boolean;
      incrementMeal?: boolean;
      resetMeals?: boolean;
    }) => {
      setSave((prev) => {
        const nextHunger = delta.hunger !== undefined ? clamp(prev.hunger + delta.hunger) : prev.hunger;
        const nextHappiness = delta.happiness !== undefined ? clamp(prev.happiness + delta.happiness) : prev.happiness;
        const nextEnergy = delta.energy !== undefined ? clamp(prev.energy + delta.energy) : prev.energy;
        const nextClean = delta.cleanliness !== undefined ? clamp(prev.cleanliness + delta.cleanliness) : prev.cleanliness;

        let nextMeals = prev.mealsSinceWash;
        let nextDirty = prev.bowlDirty;
        if (delta.resetMeals) {
          nextMeals = 0;
          nextDirty = false;
        } else if (delta.incrementMeal) {
          nextMeals += 1;
          if (nextMeals >= 3) nextDirty = true;
        }
        if (delta.bowlDirty !== undefined) nextDirty = delta.bowlDirty;

        const nextWater = delta.bowlWater !== undefined ? clamp(delta.bowlWater) : prev.bowlWater;

        let nextXp = saveCurrentXp(prev) + Math.max(0, Math.round(delta.growth ?? 0));
        let nextLevel = prev.level;
        let nextStage = getStageForLevel(nextLevel);
        let celebratedTeen = prev.hasCelebratedAdolescent;
        let celebratedAdult = prev.hasCelebratedAdult;
        let leveledUp = false;
        let evolvedTo: 2 | 3 | null = null;

        while (nextXp >= getXpNeededForLevel(nextLevel)) {
          nextXp -= getXpNeededForLevel(nextLevel);
          nextLevel += 1;
          leveledUp = true;
          nextStage = getStageForLevel(nextLevel);

          if (nextLevel >= STAGE_ADOLESCENT_LEVEL && !celebratedTeen) {
            celebratedTeen = true;
            evolvedTo = 2;
          }
          if (nextLevel >= STAGE_ADULT_LEVEL && !celebratedAdult) {
            celebratedAdult = true;
            evolvedTo = 3;
          }
        }

        if (evolvedTo !== null) {
          const target = evolvedTo;
          window.setTimeout(() => {
            soundEngine.playGrowthFanfare();
            setGrowthModalStage(target);
            showToast(
              target === 3
                ? '¡Tu gatito ha crecido y ahora es un gato adulto!'
                : '¡Tu gatito ahora es un joven adolescente!',
              5200,
            );
          }, 260);
        } else if (leveledUp) {
          const lvl = nextLevel;
          window.setTimeout(() => {
            soundEngine.playGrowthFanfare();
            showToast(`¡Nivel ${lvl}!`, 2800);
          }, 120);
        }

        return {
          ...prev,
          hunger: nextHunger,
          happiness: nextHappiness,
          energy: nextEnergy,
          cleanliness: nextClean,
          xp: nextXp,
          growthXp: nextXp,
          stage: nextStage,
          level: nextLevel,
          bowlWater: nextWater,
          bowlDirty: nextDirty,
          mealsSinceWash: nextMeals,
          hasCelebratedAdolescent: celebratedTeen,
          hasCelebratedAdult: celebratedAdult,
          totalActions: prev.totalActions + 1,
        };
      });
    },
    [showToast],
  );

  const ROOM_ORDER: RoomId[] = ['living', 'kitchen', 'bath'];
  const currentRoomIdx = ROOM_ORDER.indexOf(save.room);

  const switchRoom = (next: RoomId) => {
    if (next === save.room) return;
    soundEngine.unlock();
    soundEngine.playRoomSwitch();
    setFridgeOpen(false);
    setCookingOpen(false);
    setSave((prev) => ({ ...prev, room: next }));
  };

  const handleToggleTv = useCallback(() => {
    setSave((prev) => ({ ...prev, tvOn: !prev.tvOn }));
  }, []);

  const handleToggleMute = () => {
    soundEngine.unlock();
    setSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.playSoftClick();
      return { ...prev, muted: nextMuted };
    });
  };

  const handleStartGame = () => {
    soundEngine.unlock();
    soundEngine.playMeow(save.stage === 3);
    void enterImmersiveFullscreen();
    setSave((prev) => ({ ...prev, hasSeenIntro: true }));
  };

  const handleMinigameFinish = useCallback(
    (result: { score: number; caught: number; escaped: number; coinsEarned: number }) => {
      setSave((prev) => {
        let nextXp = saveCurrentXp(prev) + XP_REWARDS.minigame;
        let nextLevel = prev.level;
        let nextStage = getStageForLevel(nextLevel);
        let celebratedTeen = prev.hasCelebratedAdolescent;
        let celebratedAdult = prev.hasCelebratedAdult;
        let leveledUp = false;
        let evolvedTo: 2 | 3 | null = null;

        while (nextXp >= getXpNeededForLevel(nextLevel)) {
          nextXp -= getXpNeededForLevel(nextLevel);
          nextLevel += 1;
          leveledUp = true;
          nextStage = getStageForLevel(nextLevel);

          if (nextLevel >= STAGE_ADOLESCENT_LEVEL && !celebratedTeen) {
            celebratedTeen = true;
            evolvedTo = 2;
          }
          if (nextLevel >= STAGE_ADULT_LEVEL && !celebratedAdult) {
            celebratedAdult = true;
            evolvedTo = 3;
          }
        }

        if (evolvedTo !== null) {
          const target = evolvedTo;
          window.setTimeout(() => {
            soundEngine.playGrowthFanfare();
            setGrowthModalStage(target);
            showToast(
              target === 3
                ? '¡Tu gatito ha crecido y ahora es un gato adulto!'
                : '¡Tu gatito ahora es un joven adolescente!',
              5200,
            );
          }, 350);
        } else if (leveledUp) {
          const lvl = nextLevel;
          window.setTimeout(() => {
            showToast(`+${XP_REWARDS.minigame} XP · ¡Subiste a Nivel ${lvl}!`, 3600);
          }, 220);
        } else {
          window.setTimeout(() => {
            showToast(`+${XP_REWARDS.minigame} XP por completar el minijuego`, 3000);
          }, 220);
        }

        return {
          ...prev,
          coins: prev.coins + result.coinsEarned,
          bestMouseScore: Math.max(prev.bestMouseScore, result.score),
          happiness: clamp(prev.happiness + Math.min(20, 6 + result.caught)),
          energy: clamp(prev.energy - 6),
          xp: nextXp,
          growthXp: nextXp,
          stage: nextStage,
          level: nextLevel,
          hasCelebratedAdolescent: celebratedTeen,
          hasCelebratedAdult: celebratedAdult,
          totalActions: prev.totalActions + 1,
        };
      });
    },
    [showToast],
  );

  const handleCompleteCooking = useCallback(
    (result: CookingResult) => {
      const xpAward = result.verdict === 'master' ? result.xpEarned : 0;
      handleStatDelta({
        hunger: result.hungerDelta,
        happiness: result.happinessDelta,
        growth: xpAward,
      });
      canvasRef.current?.showCookingResult(result.verdict, xpAward);

      if (result.verdict === 'master') {
        showToast(`¡Gran cocinero! +${xpAward} XP`, 4200);
      } else if (result.verdict === 'good') {
        showToast('¡Está bueno! Miel comió feliz', 3200);
      } else {
        showToast(result.label, 2800);
      }
    },
    [handleStatDelta, showToast],
  );

  const openShop = useCallback((section: ShopSection = 'hub') => {
    soundEngine.unlock();
    soundEngine.playSoftClick();
    setFridgeOpen(false);
    setCookingOpen(false);
    setShopSection(section);
    setShopOpen(true);
  }, []);

  const feedFromFridge = useCallback(
    (food: FoodItem, x?: number, y?: number) => {
      const currentQty = fridgeInventoryRef.current[food.id] ?? 0;
      if (currentQty <= 0) {
        soundEngine.playSoftClick();
        showToast(`¡Sin ${food.name}! Cómpralo en el Mercado`, 3000);
        setFridgeOpen(false);
        setCookingOpen(false);
        setShopSection('food');
        setShopOpen(true);
        return;
      }
      fridgeInventoryRef.current = {
        ...fridgeInventoryRef.current,
        [food.id]: currentQty - 1,
      };
      setSave((prev) => ({
        ...prev,
        fridgeInventory: {
          ...prev.fridgeInventory,
          [food.id]: Math.max(0, (prev.fridgeInventory[food.id] ?? 0) - 1),
        },
      }));
      canvasRef.current?.feedFood(food, x, y);
      setFridgeOpen(false);
    },
    [showToast],
  );

  const handleBuyFood = useCallback(
    (id: FoodId) => {
      const item = FOOD_ITEMS.find((f) => f.id === id);
      if (!item) return;
      soundEngine.unlock();
      if (saveRef.current.coins < item.price) {
        soundEngine.playSoftClick();
        showToast('Te faltan monedas · ¡Juega Ratones!', 2600);
        return;
      }
      soundEngine.playMouseCatch();
      setSave((prev) => {
        if (prev.coins < item.price) return prev;
        return {
          ...prev,
          coins: prev.coins - item.price,
          fridgeInventory: {
            ...prev.fridgeInventory,
            [id]: (prev.fridgeInventory[id] ?? 0) + 1,
          },
        };
      });
      showToast(`Compraste ${item.name} (+1)`, 1800);
    },
    [showToast],
  );

  const handleBuyIngredient = useCallback(
    (id: CookingIngredientId) => {
      const item = COOKING_INGREDIENTS.find((i) => i.id === id);
      if (!item) return;
      soundEngine.unlock();
      if (saveRef.current.coins < item.price) {
        soundEngine.playSoftClick();
        showToast('Te faltan monedas · ¡Juega Ratones!', 2600);
        return;
      }
      soundEngine.playMouseCatch();
      setSave((prev) => {
        if (prev.coins < item.price) return prev;
        return {
          ...prev,
          coins: prev.coins - item.price,
          cookingInventory: {
            ...prev.cookingInventory,
            [id]: (prev.cookingInventory[id] ?? 0) + 1,
          },
        };
      });
      showToast(`Compraste ${item.name} (+1)`, 1800);
    },
    [showToast],
  );

  const handleConsumeIngredient = useCallback((id: CookingIngredientId) => {
    setSave((prev) => ({
      ...prev,
      cookingInventory: {
        ...prev.cookingInventory,
        [id]: Math.max(0, (prev.cookingInventory[id] ?? 0) - 1),
      },
    }));
  }, []);

  const handleCraftIngredient = useCallback(
    (id: CookingIngredientId, silent = false) => {
      setSave((prev) => ({
        ...prev,
        cookingInventory: {
          ...prev.cookingInventory,
          [id]: (prev.cookingInventory[id] ?? 0) + 1,
        },
      }));
      if (!silent) {
        const def = COOKING_INGREDIENTS.find((i) => i.id === id);
        if (def) {
          showToast(`¡Preparaste +1 ${def.name}! Úsala con Pollo, Pescado o Carne`, 3600);
        }
      }
    },
    [showToast],
  );

  const handleBuyOutfit = useCallback(
    (item: OutfitItem) => {
      soundEngine.unlock();
      if (saveRef.current.ownedOutfits.includes(item.id)) return;
      if (saveRef.current.coins < item.price) {
        soundEngine.playSoftClick();
        showToast('Te faltan monedas · ¡Juega Ratones!', 2600);
        return;
      }
      soundEngine.playGrowthFanfare();
      setSave((prev) => {
        if (prev.ownedOutfits.includes(item.id) || prev.coins < item.price) return prev;
        return {
          ...prev,
          coins: prev.coins - item.price,
          ownedOutfits: [...prev.ownedOutfits, item.id],
          equippedOutfits: {
            ...prev.equippedOutfits,
            [item.slot]: item.id,
          },
        };
      });
      showToast(`¡Compraste y pusiste ${item.name}!`, 2800);
    },
    [showToast],
  );

  const handleToggleEquipOutfit = useCallback((item: OutfitItem) => {
    soundEngine.unlock();
    soundEngine.playSoftClick();
    setSave((prev) => {
      if (!prev.ownedOutfits.includes(item.id)) return prev;
      const isEquipped = prev.equippedOutfits[item.slot] === item.id;
      const nextEquipped = { ...prev.equippedOutfits };
      if (isEquipped) {
        delete nextEquipped[item.slot];
      } else {
        nextEquipped[item.slot] = item.id;
      }
      return {
        ...prev,
        equippedOutfits: nextEquipped,
      };
    });
  }, []);

  // Global pointer tracking for dragging food from the open Fridge onto Miel!
  const draggingFoodRef = useRef(draggingFood);
  draggingFoodRef.current = draggingFood;

  useEffect(() => {
    if (!draggingFood) return;

    const onMove = (e: PointerEvent) => {
      setDraggingFood((prev) => {
        if (!prev) return null;
        const dx = e.clientX - prev.startX;
        const dy = e.clientY - prev.startY;
        // Let vertical finger swipes scroll the fridge freely; trigger drag only on clear horizontal/outward pull
        const moved = prev.moved || (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.15);
        return { ...prev, clientX: e.clientX, clientY: e.clientY, moved };
      });
    };

    const onUp = (e: PointerEvent) => {
      const current = draggingFoodRef.current;
      setDraggingFood(null);
      if (current && current.moved) {
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 140);
        const logical = canvasRef.current?.clientToLogical(e.clientX, e.clientY);
        if (logical && logical.x > 290) {
          feedFromFridge(current.food, logical.x, logical.y);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [Boolean(draggingFood), feedFromFridge]);

  // Continuous visual growth ratio (0 = newborn Bebé, 0.5 = Adolescente, 1 = full Adulto)
  const currentXp = saveCurrentXp(save);
  const growthRatio = getGrowthRatioForLevel(save.level, currentXp);

  return (
    <main className="storybook-backdrop w-screen h-[100dvh] flex items-center justify-center overflow-hidden p-0 lg:p-2">
      {/* Horizontal 16:9 responsive game stage (full-bleed edge-to-edge on landscape phones!) */}
      <div className="stage-frame relative overflow-hidden lg:rounded-[28px] lg:shadow-[0_18px_48px_rgba(92,62,40,0.2)] border-0 lg:border-2 lg:border-[#dfc8ab] bg-[#f8efe3]">
        {/* Interactive Watercolor Canvas */}
        <PetCanvas
          ref={canvasRef}
          room={save.room}
          stage={save.stage}
          growthRatio={growthRatio}
          tvOn={save.tvOn}
          bowlWater={save.bowlWater}
          bowlDirty={save.bowlDirty}
          energy={save.energy}
          equippedOutfits={save.equippedOutfits}
          draggingFood={draggingFood && draggingFood.moved ? draggingFood : null}
          onToggleTv={handleToggleTv}
          onOpenFridge={() => setFridgeOpen(true)}
          onOpenStove={() => {
            setFridgeOpen(false);
            setCookingOpen(true);
          }}
          onStatDelta={handleStatDelta}
          onFoodDropped={(food) => feedFromFridge(food)}
        />

        {/* Top Spanish HUD */}
        <TopHud
          hunger={save.hunger}
          happiness={save.happiness}
          energy={save.energy}
          cleanliness={save.cleanliness}
          xp={currentXp}
          stage={save.stage}
          level={save.level}
          coins={save.coins}
          muted={save.muted}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenShop={() => openShop('hub')}
        />

        {/* Left / Right Smooth Room Navigation Arrows */}
        {currentRoomIdx > 0 && (
          <button
            type="button"
            onClick={() => switchRoom(ROOM_ORDER[currentRoomIdx - 1])}
            className="watercolor-btn absolute left-1 lg:left-3.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 lg:w-11 lg:h-11 rounded-full flex items-center justify-center text-[#5a4232] cursor-pointer touch-none"
            aria-label="Habitación anterior"
            title={ROOM_ORDER[currentRoomIdx - 1] === 'living' ? 'Sala' : 'Cocina'}
          >
            <ChevronLeft className="w-4 h-4 lg:w-6 lg:h-6" strokeWidth={2.5} />
          </button>
        )}
        {currentRoomIdx < ROOM_ORDER.length - 1 && (
          <button
            type="button"
            onClick={() => switchRoom(ROOM_ORDER[currentRoomIdx + 1])}
            className="watercolor-btn absolute right-1 lg:right-3.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 lg:w-11 lg:h-11 rounded-full flex items-center justify-center text-[#5a4232] cursor-pointer touch-none"
            aria-label="Siguiente habitación"
            title={ROOM_ORDER[currentRoomIdx + 1] === 'kitchen' ? 'Cocina' : 'Baño'}
          >
            <ChevronRight className="w-4 h-4 lg:w-6 lg:h-6" strokeWidth={2.5} />
          </button>
        )}

        {/* Kitchen Fridge Picker Drawer */}
        <FridgeDrawer
          open={fridgeOpen && save.room === 'kitchen'}
          stage={save.stage}
          inventory={save.fridgeInventory}
          onClose={() => setFridgeOpen(false)}
          onOpenMarket={() => openShop('food')}
          onPickFood={(food) => {
            if (justDraggedRef.current) return;
            feedFromFridge(food);
          }}
          onStartDragFood={(food, clientX, clientY) => {
            soundEngine.unlock();
            setDraggingFood({
              food,
              clientX,
              clientY,
              startX: clientX,
              startY: clientY,
              moved: false,
            });
          }}
        />

        {/* Dedicated local background music hook (./assets/bg-music.mp3, looping, low volume, starts on first touch) */}
        <audio
          ref={bgmAudioRef}
          id="bg-music"
          src="./assets/bg-music.mp3"
          loop
          preload="auto"
          playsInline
          aria-hidden="true"
        />

        {/* Bottom Dock: Slim & Collapsible so floor toys stay completely open! */}
        {!controlsOpen ? (
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playSoftClick();
              setControlsOpen(true);
            }}
            style={{ left: 'max(0.375rem, env(safe-area-inset-left, 0px))' }}
            className="watercolor-btn absolute bottom-1.5 lg:bottom-3 z-20 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full font-display font-semibold text-[10px] lg:text-sm text-[#5a4232] opacity-90 hover:opacity-100 cursor-pointer touch-none"
            aria-label="Mostrar botones de control"
            title="Mostrar menú"
          >
            <Menu className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#d88668]" strokeWidth={2.4} />
            Menú
          </button>
        ) : (
          <nav
            className="absolute bottom-1 left-1 right-1 lg:bottom-3 lg:left-3 lg:right-3 z-20 flex items-center justify-between gap-1 lg:gap-2 overflow-x-auto no-scrollbar pointer-events-auto lg:pointer-events-none"
            style={{
              paddingLeft: 'env(safe-area-inset-left, 0px)',
              paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
            aria-label="Habitaciones y acciones"
          >
            {/* Room Tabs (Sala | Cocina | Baño) — compact pill, always visible */}
            <div className="watercolor-panel pointer-events-auto rounded-full p-0.5 lg:p-1 flex items-center gap-0.5 lg:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => switchRoom('living')}
                className={`inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3.5 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm whitespace-nowrap transition-all cursor-pointer touch-none ${
                  save.room === 'living'
                    ? 'bg-[#e6987c] text-white shadow-xs'
                    : 'text-[#6c503c] hover:bg-[#f4e6d3]'
                }`}
              >
                <Sofa className="w-3 h-3 lg:w-4 lg:h-4" strokeWidth={2.2} />
                Sala
              </button>
              <button
                type="button"
                onClick={() => switchRoom('kitchen')}
                className={`inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3.5 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm whitespace-nowrap transition-all cursor-pointer touch-none ${
                  save.room === 'kitchen'
                    ? 'bg-[#7db79f] text-white shadow-xs'
                    : 'text-[#6c503c] hover:bg-[#f4e6d3]'
                }`}
              >
                <UtensilsCrossed className="w-3 h-3 lg:w-4 lg:h-4" strokeWidth={2.2} />
                Cocina
              </button>
              <button
                type="button"
                onClick={() => switchRoom('bath')}
                className={`inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3.5 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm whitespace-nowrap transition-all cursor-pointer touch-none ${
                  save.room === 'bath'
                    ? 'bg-[#73b8d4] text-white shadow-xs'
                    : 'text-[#6c503c] hover:bg-[#f4e6d3]'
                }`}
              >
                <Bath className="w-3 h-3 lg:w-4 lg:h-4" strokeWidth={2.2} />
                Baño
              </button>
            </div>

            {/* Minigame Launcher Button (Ratones) — Tienda now sits prominently in the top bar */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playSoftClick();
                soundEngine.setMusicMode('minigame');
                setFridgeOpen(false);
                setCookingOpen(false);
                setShopOpen(false);
                setMinigameOpen(true);
              }}
              className="pointer-events-auto inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3.5 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#6b461f] bg-[#fbe3a6]/95 hover:bg-[#f7d887] border-[1.5px] border-[#d39c44]/40 shadow-[0_3px_10px_rgba(166,112,32,0.18)] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer touch-none"
              title="Minijuego: Atrapa Ratones"
            >
              <Gamepad2 className="w-3 h-3 lg:w-4 lg:h-4 text-[#b8761f]" strokeWidth={2.3} />
              Ratones
            </button>

            {/* Room-specific quick touch buttons + Hide Dock Toggle */}
            <div className="pointer-events-auto flex items-center gap-1 lg:gap-1.5 shrink-0">
              {save.room === 'living' ? (
                <>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.playWithToy('yarn')}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Sparkles className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#d98d99]" strokeWidth={2.3} />
                    Jugar
                  </button>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.sendToSleep()}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Moon className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#6987a7]" strokeWidth={2.3} />
                    Dormir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playTvToggle(!save.tvOn);
                      handleToggleTv();
                    }}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Tv className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#5b9cb8]" strokeWidth={2.3} />
                    {save.tvOn ? 'TV' : 'Acuario'}
                  </button>
                </>
              ) : save.room === 'kitchen' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playSoftClick();
                      setFridgeOpen(false);
                      setCookingOpen(true);
                    }}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Flame className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#df7c47]" strokeWidth={2.3} />
                    Cocinar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playSoftClick();
                      setCookingOpen(false);
                      setFridgeOpen((o) => !o);
                    }}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Refrigerator className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#5c9b86]" strokeWidth={2.3} />
                    Nevera
                  </button>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.washAndWater()}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Droplets className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#5aa5c4]" strokeWidth={2.3} />
                    {save.bowlDirty ? 'Lavar' : 'Agua'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.soapCat('sponge')}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Sparkles className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#d9a841]" strokeWidth={2.3} />
                    Espuma
                  </button>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.rinseCat()}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Droplets className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#4d9fbf]" strokeWidth={2.3} />
                    Bañar
                  </button>
                  <button
                    type="button"
                    onClick={() => canvasRef.current?.dryCat('dryer')}
                    className="watercolor-btn inline-flex items-center gap-0.5 lg:gap-1 px-2 lg:px-3 py-1 lg:py-2 rounded-full font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap cursor-pointer touch-none"
                  >
                    <Wind className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#9a72b5]" strokeWidth={2.3} />
                    Secar
                  </button>
                </>
              )}

              {/* One-tap Hide button so user can clear the entire floor to play freely with toys */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSoftClick();
                  setControlsOpen(false);
                }}
                className="watercolor-btn w-6 h-6 lg:w-8 lg:h-8 rounded-full inline-flex items-center justify-center text-[#7d5e48] cursor-pointer touch-none shrink-0"
                aria-label="Ocultar botones"
                title="Ocultar botones"
              >
                <ChevronDown className="w-3.5 h-3.5 lg:w-4 lg:h-4" strokeWidth={2.5} />
              </button>
            </div>
          </nav>
        )}

        {/* Cozy Welcome Overlay (First Visit Only) */}
        {!save.hasSeenIntro && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#f5eadc]/55 backdrop-blur-[4px]">
            <div className="animate-pop-in watercolor-panel max-w-[440px] w-full rounded-[32px] px-6 py-5 sm:px-7 sm:py-6 text-center">
              <div className="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-[3.5px] border-[#e7be89] shadow-lg bg-[#fff8ed] animate-float-gentle">
                <img
                  src={ASSETS.kittenPortrait}
                  alt="Miel, un gatito atigrado bebé durmiendo"
                  className="w-full h-full object-cover scale-105"
                />
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#5a4232] mt-3 leading-tight">
                Miel: Mi Gatito
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#7b5d47] mt-1.5 leading-relaxed">
                Cuida a tu gatito bebé en la Sala, la Cocina y el Baño. Juega con sus juguetes, dale comida de la nevera, agua fresca, báñalo y déjalo dormir para verlo crecer.
              </p>
              <button
                type="button"
                onClick={handleStartGame}
                className="mt-4 inline-flex items-center justify-center px-8 py-2.5 sm:py-3 rounded-full font-display font-semibold text-base text-white bg-[#e49274] hover:bg-[#d88161] border border-[#b9674b]/30 shadow-[0_6px_18px_rgba(196,104,74,0.28)] active:scale-95 transition-all cursor-pointer"
              >
                ¡Jugar ahora!
              </button>
            </div>
          </div>
        )}

        {/* Kitchen Cooking Stove Modal (tiered tasting & XP rewards) */}
        <CookingModal
          open={cookingOpen && save.room === 'kitchen'}
          stage={save.stage}
          inventory={save.cookingInventory}
          onConsumeIngredient={handleConsumeIngredient}
          onCraftIngredient={handleCraftIngredient}
          onOpenMarket={() => openShop('food')}
          onClose={() => setCookingOpen(false)}
          onCompleteTasting={handleCompleteCooking}
        />

        {/* Shop Modal (Comida -> Mercado, Ropa -> Boutique) */}
        <ShopModal
          open={shopOpen}
          initialSection={shopSection}
          coins={save.coins}
          stage={save.stage}
          growthRatio={growthRatio}
          fridgeInventory={save.fridgeInventory}
          cookingInventory={save.cookingInventory}
          ownedOutfits={save.ownedOutfits}
          equippedOutfits={save.equippedOutfits}
          onClose={() => setShopOpen(false)}
          onBuyFood={handleBuyFood}
          onBuyIngredient={handleBuyIngredient}
          onBuyOutfit={handleBuyOutfit}
          onToggleEquipOutfit={handleToggleEquipOutfit}
        />

        {/* Mouse-Catching Minigame (1 minute, 50 pts = 5 monedas) */}
        {minigameOpen && (
          <MouseMinigameModal
            stage={save.stage}
            growthRatio={growthRatio}
            bestScore={save.bestMouseScore}
            tvOn={save.tvOn}
            equippedOutfits={save.equippedOutfits}
            onClose={() => {
              soundEngine.setMusicMode('home');
              setMinigameOpen(false);
            }}
            onFinish={handleMinigameFinish}
          />
        )}

        {/* Evolution / Level-Up Spanish Toast Notification */}
        {toastMessage && (
          <div className="absolute top-12 sm:top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-2 max-w-[92%]">
            <div className="animate-pop-in watercolor-panel rounded-full px-4 py-1.5 sm:px-5 sm:py-2 flex items-center gap-1.5 shadow-lg border border-[#e5b96f]">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#dfa035] shrink-0" strokeWidth={2.4} />
              <span className="font-display font-semibold text-[10.5px] sm:text-sm text-[#5a4232] whitespace-nowrap truncate">
                {toastMessage}
              </span>
            </div>
          </div>
        )}

        {/* Evolution Celebration Modal (Level 15 -> Adolescente, Level 30 -> Adulto) */}
        <GrowthModal
          open={growthModalStage !== null}
          targetStage={growthModalStage ?? 2}
          onContinue={() => setGrowthModalStage(null)}
        />
      </div>
    </main>
  );
}
