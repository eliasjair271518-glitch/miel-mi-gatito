import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Coins, Shirt, ShoppingBag, Store, X } from 'lucide-react';
import marketShopBg from '../assets/images/market_shop_1798731185526.jpg';
import boutiqueShopBg from '../assets/images/boutique_shop_1798731185282.jpg';
import { soundEngine } from '../game/audio';
import { drawCat } from '../game/catRenderer';
import {
  COOKING_INGREDIENTS,
  FOOD_ITEMS,
  OUTFIT_ITEMS,
  type CatStage,
  type CookingIngredientId,
  type EquippedOutfits,
  type FoodId,
  type OutfitId,
  type OutfitItem,
} from '../game/types';
import { FoodIcon } from './FoodIcons';
import { IngredientIcon, OutfitIcon } from './OutfitIcons';

export type ShopSection = 'hub' | 'food' | 'clothes';

interface ShopModalProps {
  open: boolean;
  initialSection?: ShopSection;
  coins: number;
  stage: CatStage;
  growthRatio: number;
  fridgeInventory: Record<FoodId, number>;
  cookingInventory: Record<CookingIngredientId, number>;
  ownedOutfits: OutfitId[];
  equippedOutfits: EquippedOutfits;
  onClose: () => void;
  onBuyFood: (id: FoodId) => void;
  onBuyIngredient: (id: CookingIngredientId) => void;
  onBuyOutfit: (item: OutfitItem) => void;
  onToggleEquipOutfit: (item: OutfitItem) => void;
}

type FoodTab = 'all' | 'fridge' | 'cooking';

export function ShopModal({
  open,
  initialSection = 'hub',
  coins,
  stage,
  growthRatio,
  fridgeInventory,
  cookingInventory,
  ownedOutfits,
  equippedOutfits,
  onClose,
  onBuyFood,
  onBuyIngredient,
  onBuyOutfit,
  onToggleEquipOutfit,
}: ShopModalProps) {
  const [section, setSection] = useState<ShopSection>(initialSection);
  const [foodTab, setFoodTab] = useState<FoodTab>('all');
  const [previewItem, setPreviewItem] = useState<OutfitItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setSection(initialSection);
      setPreviewItem(null);
      setFeedback(null);
    }
  }, [open, initialSection]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const flashFeedback = (msg: string) => {
    setFeedback(msg);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 1800);
  };

  // Live animated preview of Miel inside the Boutique wearing equipped (+ previewed!) outfits
  useEffect(() => {
    if (!open || section !== 'clothes') return;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const w = 200;
          const h = 190;
          if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
            canvas.width = w * dpr;
            canvas.height = h * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          // Soft cream rug pedestal under Miel
          const rug = ctx.createRadialGradient(w / 2, h - 24, 10, w / 2, h - 24, 68);
          rug.addColorStop(0, 'rgba(255, 248, 236, 0.92)');
          rug.addColorStop(1, 'rgba(245, 224, 198, 0)');
          ctx.fillStyle = rug;
          ctx.beginPath();
          ctx.ellipse(w / 2, h - 24, 68, 22, 0, 0, Math.PI * 2);
          ctx.fill();

          const mergedOutfits: EquippedOutfits = { ...equippedOutfits };
          if (previewItem) {
            mergedOutfits[previewItem.slot] = previewItem.id;
          }

          drawCat(ctx, {
            x: w / 2,
            y: h - 30,
            stage,
            growthRatio,
            state: 'happy',
            facing: 1,
            time: (now - start) / 1000,
            blinkAmount: 0,
            bounceOffset: Math.sin((now - start) / 380) * 3,
            squashX: 1,
            squashY: 1,
            purrPhase: (now - start) / 1000,
            lookTargetX: w / 2 + 12,
            lookTargetY: h / 2,
            headTilt: 0,
            jumpTilt: 0,
            equippedOutfits: mergedOutfits,
          });
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, section, stage, growthRatio, equippedOutfits, previewItem]);

  if (!open) return null;

  const ownedSet = new Set<OutfitId>(ownedOutfits);

  const bgImage =
    section === 'food'
      ? marketShopBg
      : section === 'clothes'
        ? boutiqueShopBg
        : marketShopBg;

  return (
    <div className="absolute inset-0 z-40 overflow-hidden select-none bg-[#f8eee0]">
      {/* Cozy Watercolor Shop Backdrop */}
      <img
        src={bgImage}
        alt={section === 'clothes' ? 'Tienda de ropa para Miel' : 'Mercado de comida para Miel'}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      <div
        className={`absolute inset-0 ${
          section === 'hub' ? 'bg-[#fbf2e6]/45 backdrop-blur-[3px]' : 'bg-[#fbf2e6]/22'
        }`}
      />

      {/* Top Bar: Back / Title / Coin Balance / Close */}
      <header className="absolute top-1.5 left-1.5 right-1.5 lg:top-3 lg:left-3 lg:right-3 z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {section !== 'hub' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playSoftClick();
                setPreviewItem(null);
                setSection('hub');
              }}
              className="watercolor-btn h-7 lg:h-9 px-2.5 lg:px-3.5 rounded-full inline-flex items-center gap-1 font-display font-semibold text-[10px] lg:text-xs text-[#5a4232] cursor-pointer touch-none"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.4} />
              Tienda
            </button>
          )}
          <div className="watercolor-panel h-7 lg:h-9 px-2.5 lg:px-3.5 rounded-full inline-flex items-center gap-1.5">
            {section === 'clothes' ? (
              <Shirt className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#c46a88]" strokeWidth={2.3} />
            ) : section === 'food' ? (
              <ShoppingBag className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#5f9c82]" strokeWidth={2.3} />
            ) : (
              <Store className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#cf8247]" strokeWidth={2.3} />
            )}
            <span className="font-display font-bold text-[10.5px] lg:text-sm text-[#5a4232] whitespace-nowrap">
              {section === 'clothes'
                ? 'Boutique de Ropa'
                : section === 'food'
                  ? 'Mercado'
                  : 'Tienda de Miel'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="watercolor-panel h-7 lg:h-9 px-2.5 lg:px-3.5 rounded-full inline-flex items-center gap-1 font-display font-bold text-[11px] lg:text-sm text-[#a66d18] tabular-nums">
            <Coins className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#e0a232]" strokeWidth={2.4} />
            {coins}
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSoftClick();
              onClose();
            }}
            className="watercolor-btn w-7 h-7 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-[#7d5e48] cursor-pointer touch-none"
            aria-label="Cerrar tienda"
          >
            <X className="w-4 h-4" strokeWidth={2.4} />
          </button>
        </div>
      </header>

      {/* Brief purchase / equip feedback toast */}
      {feedback && (
        <div className="absolute top-10 lg:top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="animate-pop-in watercolor-panel rounded-full px-3.5 py-1 font-display font-bold text-[10px] lg:text-xs text-[#4f6d52] border border-[#8cc2a1]">
            {feedback}
          </div>
        </div>
      )}

      {/* === SECTION 1: HUB (Two big cards: Comida & Ropa) === */}
      {section === 'hub' && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-3 pt-10">
          <div className="flex items-stretch justify-center gap-3 lg:gap-6 w-full max-w-[640px]">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playSoftClick();
                setSection('food');
              }}
              className="watercolor-panel group flex-1 rounded-[26px] lg:rounded-[32px] p-4 lg:p-6 flex flex-col items-center justify-center gap-2 border-2 border-[#7ea99a]/55 hover:-translate-y-1 active:scale-95 transition-all cursor-pointer touch-none shadow-xl"
            >
              <div className="w-14 h-14 lg:w-20 lg:h-20 rounded-full bg-[#e2f4ec] border-2 border-[#7ea99a]/50 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                <ShoppingBag className="w-7 h-7 lg:w-10 lg:h-10 text-[#4f8f76]" strokeWidth={2.2} />
              </div>
              <span className="font-display font-bold text-lg lg:text-2xl text-[#456157]">
                Comida
              </span>
              <span className="text-[10px] lg:text-xs font-semibold text-[#5b7a6f] text-center leading-tight">
                Mercado de leche, carnes y verduras desde 12 monedas
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playSoftClick();
                setSection('clothes');
              }}
              className="watercolor-panel group flex-1 rounded-[26px] lg:rounded-[32px] p-4 lg:p-6 flex flex-col items-center justify-center gap-2 border-2 border-[#d99fb3]/60 hover:-translate-y-1 active:scale-95 transition-all cursor-pointer touch-none shadow-xl"
            >
              <div className="w-14 h-14 lg:w-20 lg:h-20 rounded-full bg-[#fcebf1] border-2 border-[#d99fb3]/55 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                <Shirt className="w-7 h-7 lg:w-10 lg:h-10 text-[#b95e7d]" strokeWidth={2.2} />
              </div>
              <span className="font-display font-bold text-lg lg:text-2xl text-[#7a3f55]">
                Ropa
              </span>
              <span className="text-[10px] lg:text-xs font-semibold text-[#8c5a6c] text-center leading-tight">
                Boutique de moños, gorritos, suéteres y coronas
              </span>
            </button>
          </div>
        </div>
      )}

      {/* === SECTION 2: MERCADO (Comida de nevera + Ingredientes de estufa) === */}
      {section === 'food' && (
        <div className="absolute inset-x-2 top-10 bottom-2 lg:inset-x-6 lg:top-14 lg:bottom-4 z-10 flex flex-col items-center">
          {/* Category Filter Pills */}
          <div className="watercolor-panel rounded-full p-0.5 lg:p-1 flex items-center gap-0.5 lg:gap-1 mb-1.5 lg:mb-2.5 shrink-0">
            {(
              [
                ['all', 'Todo'],
                ['fridge', 'Nevera'],
                ['cooking', 'Cocina'],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  soundEngine.playSoftClick();
                  setFoodTab(tabId);
                }}
                className={`px-3 lg:px-4 py-0.5 lg:py-1 rounded-full font-display font-semibold text-[9.5px] lg:text-xs transition-all cursor-pointer touch-none ${
                  foodTab === tabId ? 'bg-[#7db79f] text-white shadow-xs' : 'text-[#6c503c] hover:bg-[#f4e6d3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Market Grid */}
          <div className="w-full max-w-[820px] flex-1 overflow-y-auto overscroll-contain touch-pan-y px-1 pb-1">
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 lg:gap-2.5">
              {(foodTab === 'all' || foodTab === 'fridge') &&
                FOOD_ITEMS.map((food) => {
                  const stock = fridgeInventory[food.id] ?? 0;
                  const canBuy = coins >= food.price;
                  return (
                    <div
                      key={`f-${food.id}`}
                      style={{ backgroundColor: food.tint }}
                      className="relative rounded-2xl border-[1.5px] border-[#8a664c]/25 p-1.5 lg:p-2 flex flex-col items-center text-center shadow-sm"
                    >
                      <span
                        aria-label={`Cantidad disponible: ${stock}`}
                        className={`absolute top-1 right-1 z-10 min-w-[19px] h-[19px] lg:min-w-[22px] lg:h-[22px] px-1 rounded-full flex items-center justify-center text-[10px] lg:text-[11px] font-extrabold leading-none tabular-nums shadow-sm border-[1.5px] ${
                          stock <= 0
                            ? 'bg-[#c94f3d] text-white border-[#fff5f2]'
                            : 'bg-[#3f7a64] text-white border-[#fffdf7]'
                        }`}
                      >
                        {stock}
                      </span>
                      <span className="self-start text-[7px] lg:text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#fffaf2]/90 text-[#5c8675] border border-[#84b3a1]/35 leading-none">
                        Nevera
                      </span>
                      <FoodIcon id={food.id} className="w-9 h-9 lg:w-12 lg:h-12 mt-0.5" />
                      <div className="font-display font-bold text-[9.5px] lg:text-xs text-[#5a4232] leading-tight mt-0.5">
                        {food.name}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          if (!canBuy) return;
                          soundEngine.playMouseCatch();
                          onBuyFood(food.id);
                          flashFeedback(`+1 ${food.name} guardado en la Nevera`);
                        }}
                        className={`mt-1.5 w-full py-1 rounded-full font-display font-bold text-[9px] lg:text-[11px] inline-flex items-center justify-center gap-0.5 transition-all cursor-pointer touch-none ${
                          canBuy
                            ? 'bg-[#6eae93] hover:bg-[#5f9d83] text-white active:scale-95 shadow-xs'
                            : 'bg-[#e3d9ce] text-[#9b8878] cursor-not-allowed'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.5} />
                        {food.price}
                      </button>
                    </div>
                  );
                })}

              {(foodTab === 'all' || foodTab === 'cooking') &&
                COOKING_INGREDIENTS.filter((ing) => !ing.craftOnly).map((ing) => {
                  const stock = cookingInventory[ing.id] ?? 0;
                  const canBuy = coins >= ing.price;
                  return (
                    <div
                      key={`i-${ing.id}`}
                      style={{ backgroundColor: ing.bgTint }}
                      className="relative rounded-2xl border-[1.5px] border-[#8a664c]/25 p-1.5 lg:p-2 flex flex-col items-center text-center shadow-sm"
                    >
                      <span
                        aria-label={`Cantidad disponible: ${stock}`}
                        className={`absolute top-1 right-1 z-10 min-w-[19px] h-[19px] lg:min-w-[22px] lg:h-[22px] px-1 rounded-full flex items-center justify-center text-[10px] lg:text-[11px] font-extrabold leading-none tabular-nums shadow-sm border-[1.5px] ${
                          stock <= 0
                            ? 'bg-[#c94f3d] text-white border-[#fff5f2]'
                            : 'bg-[#7b5233] text-white border-[#fffaf2]'
                        }`}
                      >
                        {stock}
                      </span>
                      <span className="self-start text-[7px] lg:text-[8.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#fffaf2]/90 text-[#b06a45] border border-[#d69872]/35 leading-none">
                        Cocina
                      </span>
                      <div className="h-9 lg:h-12 flex items-center justify-center mt-0.5">
                        <IngredientIcon id={ing.id} className="w-9 h-7 lg:w-11 lg:h-8" />
                      </div>
                      <div className="font-display font-bold text-[9.5px] lg:text-xs text-[#5a4232] leading-tight mt-0.5">
                        {ing.name}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          if (!canBuy) return;
                          soundEngine.playMouseCatch();
                          onBuyIngredient(ing.id);
                          flashFeedback(`+1 ${ing.name} para cocinar`);
                        }}
                        className={`mt-1.5 w-full py-1 rounded-full font-display font-bold text-[9px] lg:text-[11px] inline-flex items-center justify-center gap-0.5 transition-all cursor-pointer touch-none ${
                          canBuy
                            ? 'bg-[#e3936e] hover:bg-[#d4825d] text-white active:scale-95 shadow-xs'
                            : 'bg-[#e3d9ce] text-[#9b8878] cursor-not-allowed'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.5} />
                        {ing.price}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* === SECTION 3: BOUTIQUE DE ROPA (Live Miel preview + tiered outfits!) === */}
      {section === 'clothes' && (
        <div className="absolute inset-x-2 top-10 bottom-2 lg:inset-x-5 lg:top-14 lg:bottom-3 z-10 flex items-stretch gap-2 lg:gap-4 max-w-[920px] mx-auto">
          {/* Left: Live Miel Fitting Mirror Preview */}
          <div className="watercolor-panel hidden sm:flex flex-col items-center justify-center w-[170px] lg:w-[220px] rounded-[24px] p-2 shrink-0 border-2 border-[#d9a6b9]/50">
            <canvas
              ref={previewCanvasRef}
              className="w-[150px] h-[142px] lg:w-[196px] lg:h-[186px]"
              aria-label="Vista previa de Miel con su ropa"
            />
            <span className="font-display font-bold text-[10.5px] lg:text-xs text-[#7a3f55] mt-0.5 text-center leading-tight">
              {previewItem ? `Probando: ${previewItem.name}` : 'Así luce Miel'}
            </span>
          </div>

          {/* Right: Boutique Clothing Catalog */}
          <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-0.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 lg:gap-2.5">
              {OUTFIT_ITEMS.map((item) => {
                const owned = ownedSet.has(item.id);
                const equipped = equippedOutfits[item.slot] === item.id;
                const canBuy = coins >= item.price;

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setPreviewItem(item)}
                    onMouseLeave={() => setPreviewItem(null)}
                    onClick={() => setPreviewItem(item)}
                    style={{ backgroundColor: item.bgTint }}
                    className={`rounded-2xl border-2 p-2 flex flex-col items-center text-center shadow-sm transition-all ${
                      equipped
                        ? 'border-[#cf7d9a] ring-2 ring-[#f4bfd1]'
                        : previewItem?.id === item.id
                          ? 'border-[#c896a9]'
                          : 'border-[#8a664c]/22'
                    }`}
                  >
                    <span
                      className="self-start text-[7.5px] lg:text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#fffaf2]/90 leading-none"
                      style={{ color: item.accent }}
                    >
                      {item.tier}
                    </span>
                    <OutfitIcon id={item.id} className="w-11 h-9 lg:w-14 lg:h-11 mt-0.5" />
                    <div className="font-display font-bold text-[10px] lg:text-xs text-[#5a4232] leading-tight mt-0.5">
                      {item.name}
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundEngine.playSoftClick();
                          onToggleEquipOutfit(item);
                          flashFeedback(equipped ? `Quitaste ${item.name}` : `¡Miel usa ${item.name}!`);
                        }}
                        className={`mt-1.5 w-full py-1 rounded-full font-display font-bold text-[9.5px] lg:text-[11px] inline-flex items-center justify-center gap-1 transition-all cursor-pointer touch-none active:scale-95 ${
                          equipped
                            ? 'bg-[#c96f8e] hover:bg-[#b55e7c] text-white'
                            : 'bg-[#fffaf2] hover:bg-white text-[#6a4856] border border-[#c98da2]/50'
                        }`}
                      >
                        {equipped && <Check className="w-3 h-3" strokeWidth={2.8} />}
                        {equipped ? 'Puesto' : 'Equipar'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!canBuy) return;
                          soundEngine.playGrowthFanfare();
                          onBuyOutfit(item);
                          flashFeedback(`¡Compraste ${item.name}!`);
                        }}
                        className={`mt-1.5 w-full py-1 rounded-full font-display font-bold text-[9.5px] lg:text-[11px] inline-flex items-center justify-center gap-0.5 transition-all cursor-pointer touch-none ${
                          canBuy
                            ? 'bg-[#cf7c99] hover:bg-[#bc6a87] text-white active:scale-95 shadow-xs'
                            : 'bg-[#e3d9ce] text-[#9b8878] cursor-not-allowed'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.5} />
                        {item.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
