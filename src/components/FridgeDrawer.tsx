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
      className="absolute inset-y-0 left-0 z-30 flex items-center pl-2.5 sm:pl-4 py-14 sm:py-16 pointer-events-none"
      aria-label="Nevera"
    >
      <div className="pointer-events-auto animate-pop-in w-[240px] sm:w-[292px] max-h-full flex flex-col rounded-[26px] border-2 border-[#7ea99a]/55 bg-[#e6f3ee]/95 backdrop-blur-md shadow-[0_14px_38px_rgba(74,92,82,0.22)] overflow-hidden">
        {/* Pastel mint fridge header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#d1e8e0]/90 border-b border-[#7ea99a]/35">
          <div>
            <h2 className="font-display font-semibold text-base sm:text-lg text-[#456157] leading-tight">
              Nevera
            </h2>
            <p className="text-[10.5px] sm:text-xs font-semibold text-[#5b7a6f] leading-tight mt-0.5">
              Toca o arrastra hasta Miel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#fbf4ea]/90 hover:bg-white border border-[#7ea99a]/40 flex items-center justify-center text-[#527065] cursor-pointer transition-transform active:scale-95"
            aria-label="Cerrar nevera"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Fridge shelves grid */}
        <div className="p-2.5 sm:p-3 grid grid-cols-2 gap-2 overflow-y-auto">
          {FOOD_ITEMS.map((food) => {
            const isBabyFav = stage === 1 && food.id === 'milk';
            return (
              <button
                key={food.id}
                type="button"
                onClick={() => onPickFood(food)}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  onStartDragFood(food, e.clientX, e.clientY);
                }}
                style={{ backgroundColor: food.tint }}
                className="group relative flex flex-col items-center justify-center rounded-2xl border border-[#8a664c]/22 px-2 py-2 sm:py-2.5 shadow-[0_3px_8px_rgba(90,66,50,0.08)] hover:-translate-y-0.5 hover:shadow-[0_6px_14px_rgba(90,66,50,0.14)] active:scale-95 transition-all cursor-grab active:cursor-grabbing touch-none"
              >
                <FoodIcon
                  id={food.id}
                  className="w-10 h-10 sm:w-12 sm:h-12 transition-transform group-hover:scale-105 pointer-events-none"
                />
                <span className="font-display font-semibold text-[11px] sm:text-xs text-[#5a4232] mt-1 leading-tight whitespace-nowrap pointer-events-none">
                  {food.name}
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-bold text-[#8a6a53] leading-tight mt-0.5 tabular-nums pointer-events-none">
                  +{food.hunger} Hambre{isBabyFav ? ' · ideal' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
