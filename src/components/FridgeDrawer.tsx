import { X } from 'lucide-react';
import { FOOD_ITEMS, type CatStage, type FoodItem } from '../game/types';
import { FoodIcon } from './FoodIcons';

interface FridgeDrawerProps {
  open: boolean;
  stage: CatStage;
  onClose: () => void;
  onPickFood: (food: FoodItem) => void;
  onStartDragFood: (food: FoodItem, clientX: number, clientY: number) => void;
}

export function FridgeDrawer({
  open,
  stage,
  onClose,
  onPickFood,
  onStartDragFood,
}: FridgeDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-start pl-2 sm:pl-3 lg:pl-4 py-9 sm:py-10 lg:py-14 pointer-events-none"
      aria-label="Nevera"
    >
      <div className="pointer-events-auto animate-pop-in w-[min(92vw,360px)] lg:w-[390px] max-h-full flex flex-col rounded-[22px] lg:rounded-[26px] border-2 border-[#7ea99a]/55 bg-[#e6f3ee]/95 backdrop-blur-md shadow-[0_14px_38px_rgba(74,92,82,0.22)] overflow-hidden">
        {/* Pastel mint fridge header */}
        <div className="flex items-center justify-between px-3 py-1.5 lg:px-4 lg:py-2.5 bg-[#d1e8e0]/95 border-b border-[#7ea99a]/35 shrink-0">
          <div>
            <h2 className="font-display font-semibold text-sm lg:text-lg text-[#456157] leading-tight">
              Nevera
            </h2>
            <p className="text-[9.5px] lg:text-xs font-semibold text-[#5b7a6f] leading-tight">
              Toca cualquier comida o arrástrala a Miel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-[#fbf4ea]/95 hover:bg-white border border-[#7ea99a]/40 flex items-center justify-center text-[#527065] cursor-pointer transition-transform active:scale-95 shrink-0"
            aria-label="Cerrar nevera"
          >
            <X className="w-3.5 h-3.5 lg:w-4 lg:h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* 3x2 compact horizontal shelf grid so ALL 6 foods are immediately visible & scrollable on Android */}
        <div className="p-2 lg:p-3 grid grid-cols-3 gap-1.5 lg:gap-2 overflow-y-auto overscroll-contain touch-pan-y">
          {FOOD_ITEMS.map((food) => {
            const isBabyFav = stage === 1 && food.id === 'milk';
            return (
              <button
                key={food.id}
                type="button"
                onClick={() => onPickFood(food)}
                onPointerDown={(e) => {
                  // Only initiate mouse/touch drag; keep vertical scroll working seamlessly
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  onStartDragFood(food, e.clientX, e.clientY);
                }}
                style={{ backgroundColor: food.tint }}
                className="group relative flex flex-col items-center justify-center rounded-xl lg:rounded-2xl border border-[#8a664c]/22 px-1.5 py-1.5 lg:px-2 lg:py-2.5 shadow-[0_2px_6px_rgba(90,66,50,0.08)] hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer touch-pan-y select-none"
              >
                <FoodIcon
                  id={food.id}
                  className="w-8 h-8 sm:w-9 sm:h-9 lg:w-12 lg:h-12 transition-transform group-hover:scale-105 pointer-events-none"
                />
                <span className="font-display font-semibold text-[9.5px] sm:text-[10.5px] lg:text-xs text-[#5a4232] mt-0.5 leading-tight text-center pointer-events-none">
                  {food.name}
                </span>
                <span className="text-[8.5px] sm:text-[9px] lg:text-[10px] font-bold text-[#8a6a53] leading-tight tabular-nums pointer-events-none">
                  +{food.hunger} Hambre{isBabyFav ? ' ★' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
