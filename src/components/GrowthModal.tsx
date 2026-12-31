import { Sparkles } from 'lucide-react';
import { ASSETS } from '../game/types';

interface GrowthModalProps {
  open: boolean;
  targetStage: 2 | 3;
  onContinue: () => void;
}

export function GrowthModal({ open, targetStage, onContinue }: GrowthModalProps) {
  if (!open) return null;

  const isAdult = targetStage === 3;
  const title = isAdult ? '¡Miel es un gato adulto!' : '¡Miel es un adolescente!';
  const message = isAdult
    ? '¡Tu gatito ha crecido y ahora es un gato adulto!'
    : '¡Tu gatito ahora es un joven adolescente!';
  const subcopy = isAdult
    ? 'Gracias a todo tu cuidado, alcanzó el Nivel 30 y luce majestuoso.'
    : 'Alcanzó el Nivel 15 y sigue creciendo feliz gracias a ti.';

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#4d3728]/35 backdrop-blur-[3px]">
      <div className="animate-pop-in watercolor-panel max-w-[460px] w-full rounded-[30px] p-5 sm:p-6 text-center">
        <div className="flex items-center justify-center gap-3 sm:gap-4 mb-3">
          <div className="flex flex-col items-center gap-1">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-[3px] border-[#eed0a8] shadow-md bg-[#fff8ed]">
              <img
                src={isAdult ? ASSETS.kittenPortrait : ASSETS.kittenPortrait}
                alt={isAdult ? 'Gatito adolescente' : 'Gatito bebé'}
                className={`w-full h-full object-cover ${isAdult ? 'scale-115' : 'scale-95'}`}
              />
            </div>
            <span className="text-[11px] font-bold text-[#8c6b53]">{isAdult ? 'Adolescente' : 'Bebé'}</span>
          </div>

          <Sparkles className="w-6 h-6 text-[#e4a348] shrink-0 animate-pulse" strokeWidth={2.2} />

          <div className="flex flex-col items-center gap-1">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-[3.5px] border-[#e69e80] shadow-lg bg-[#fff8ed] animate-float-gentle">
              <img
                src={isAdult ? ASSETS.adultPortrait : ASSETS.kittenPortrait}
                alt={isAdult ? 'Gato adulto' : 'Joven gatito adolescente'}
                className={`w-full h-full object-cover ${isAdult ? 'scale-105' : 'scale-120'}`}
              />
            </div>
            <span className="text-[11px] font-bold text-[#b8654b]">{isAdult ? 'Adulto' : 'Adolescente'}</span>
          </div>
        </div>

        <h2 className="font-display font-bold text-xl sm:text-2xl text-[#5a4232] leading-tight">
          {title}
        </h2>
        <p className="text-sm sm:text-base font-bold text-[#b86446] mt-1">
          {message}
        </p>
        <p className="text-xs sm:text-sm font-semibold text-[#7b5d47] mt-1 leading-relaxed">
          {subcopy}
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="mt-4 inline-flex items-center justify-center px-7 py-2.5 rounded-full font-display font-semibold text-sm sm:text-base text-white bg-[#e39274] hover:bg-[#d88161] border border-[#b9674b]/30 shadow-[0_6px_16px_rgba(196,104,74,0.28)] active:scale-95 transition-all cursor-pointer touch-none"
        >
          ¡Seguir jugando!
        </button>
      </div>
    </div>
  );
}
