import { Coins, Droplets, Heart, Maximize2, Minimize2, Sparkles, Store, Utensils, Volume2, VolumeX, Zap } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  ASSETS,
  getStageLabel,
  getXpNeededForLevel,
  type CatStage,
} from '../game/types';

interface TopHudProps {
  hunger: number;
  happiness: number;
  energy: number;
  cleanliness: number;
  xp: number;
  stage: CatStage;
  level: number;
  coins: number;
  muted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenShop: () => void;
}

export function TopHud({
  hunger,
  happiness,
  energy,
  cleanliness,
  xp,
  stage,
  level,
  coins,
  muted,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onOpenShop,
}: TopHudProps) {
  const xpNeeded = getXpNeededForLevel(level);
  const xpPercent = Math.min(100, Math.round((xp / xpNeeded) * 100));
  const portrait = stage === 3 ? ASSETS.adultPortrait : ASSETS.kittenPortrait;
  const stageName = getStageLabel(stage);
  const stageLabel = `${stageName} · Nv.${level}`;

  return (
    <header
      className="absolute top-1 left-1 right-1 lg:top-2.5 lg:left-3 lg:right-3 z-20 flex items-center justify-between gap-1 lg:gap-2 pointer-events-none max-w-full"
      style={{
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {/* Left: Cat Portrait + Stage + Level + XP Bar (compact on landscape phone) */}
      <div className="watercolor-panel pointer-events-auto rounded-full lg:rounded-2xl pl-1 pr-2 py-0.5 lg:px-2.5 lg:py-1.5 flex items-center gap-1.5 lg:gap-2 shrink-0 min-w-0">
        <div className="w-6 h-6 lg:w-9 lg:h-9 rounded-full overflow-hidden border-[1.5px] lg:border-2 border-[#e7be89] bg-[#fff5e7] shrink-0 shadow-xs">
          <img
            src={portrait}
            alt={`Miel ${stageName}`}
            className={`w-full h-full object-cover ${stage === 2 ? 'scale-120' : 'scale-108'}`}
            draggable={false}
          />
        </div>
        <div className="w-[82px] sm:w-[96px] lg:w-[132px] shrink-0">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display font-semibold text-[8.5px] lg:text-xs text-[#5a4232] leading-none whitespace-nowrap">
              Miel
            </span>
            <span
              className="inline-flex items-center gap-0.5 text-[7.5px] lg:text-[10px] font-bold text-[#a9721b] tabular-nums leading-none shrink-0"
              title={`${coins} monedas`}
            >
              <Coins className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-[#e0a232]" strokeWidth={2.5} />
              {coins}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1 mt-0.5">
            <span className="text-[7px] lg:text-[9.5px] font-semibold text-[#856752] leading-none whitespace-nowrap truncate min-w-0">
              {stageLabel}
            </span>
            <span className="text-[6.8px] lg:text-[9px] font-bold text-[#856752] tabular-nums leading-none whitespace-nowrap shrink-0">
              {xp}/{xpNeeded}
            </span>
          </div>
          <div
            className="mt-0.5 lg:mt-1 h-1 lg:h-2 w-full rounded-full bg-[#efe1ce] overflow-hidden border border-[#8a664c]/15"
            role="progressbar"
            aria-label={`Experiencia XP ${xp} de ${xpNeeded}`}
            aria-valuenow={xpPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${Math.max(2, xpPercent)}%`,
                background: 'linear-gradient(90deg, #f3be72 0%, #eb9982 100%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Center: Four Core Stats (slim, zero text overlap on Android APK!) */}
      <div className="watercolor-panel pointer-events-auto rounded-full lg:rounded-2xl px-2 py-1 lg:px-3 lg:py-1.5 flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 flex-1 max-w-[440px] lg:max-w-[600px] justify-around min-w-0 overflow-hidden">
        <StatBar
          label="Hambre"
          value={Math.round(hunger)}
          barColor="#e8947c"
          iconBg="#fae1d8"
          iconColor="#b95d46"
          icon={<Utensils className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.4} />}
        />
        <StatBar
          label="Felicidad"
          value={Math.round(happiness)}
          barColor="#eab861"
          iconBg="#fbf0d4"
          iconColor="#ad7926"
          icon={<Heart className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.4} />}
        />
        <StatBar
          label="Energía"
          value={Math.round(energy)}
          barColor="#7cb697"
          iconBg="#d9efe2"
          iconColor="#3e7e5e"
          icon={<Zap className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.4} />}
        />
        <StatBar
          label="Limpieza"
          value={Math.round(cleanliness)}
          barColor="#72bdd6"
          iconBg="#dcf0f7"
          iconColor="#377c97"
          icon={<Droplets className="w-2.5 h-2.5 lg:w-3 lg:h-3" strokeWidth={2.4} />}
        />
      </div>

      {/* Right: Install, Sound & Tienda (replaces Reset to prevent accidental resets) */}
      <div className="flex items-center gap-1 lg:gap-1.5 pointer-events-auto shrink-0">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="watercolor-btn w-7 h-7 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-[#5a4232] cursor-pointer touch-none"
          aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#7d5e48]" strokeWidth={2.2} />
          ) : (
            <Maximize2 className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#5a4232]" strokeWidth={2.2} />
          )}
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="watercolor-btn w-7 h-7 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-[#5a4232] cursor-pointer touch-none"
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          title={muted ? 'Activar sonido' : 'Silenciar'}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#9b7b66]" strokeWidth={2.2} />
          ) : (
            <Volume2 className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#5a4232]" strokeWidth={2.2} />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenShop}
          className="inline-flex items-center justify-center gap-1 h-7 lg:h-9 px-2 lg:px-3 rounded-full bg-[#f8d7e4] hover:bg-[#f3c3d6] border-[1.5px] border-[#c96f93]/55 text-[#7a3f5c] font-display font-bold text-[9.5px] lg:text-xs shadow-[0_3px_10px_rgba(166,78,118,0.2)] active:scale-95 transition-all cursor-pointer touch-none whitespace-nowrap"
          aria-label="Abrir Tienda"
          title="Tienda: Comida y Ropa"
        >
          <Store className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#b95781] shrink-0" strokeWidth={2.4} />
          <span>Tienda</span>
        </button>
      </div>
    </header>
  );
}

interface StatBarProps {
  label: string;
  value: number;
  barColor: string;
  iconBg: string;
  iconColor: string;
  icon: React.ReactNode;
}

function StatBar({ label, value, barColor, iconBg, iconColor, icon }: StatBarProps) {
  const isLow = value < 30;
  return (
    <div className="flex-1 min-w-0 max-w-[138px] overflow-hidden">
      <div className="flex items-center justify-between gap-0.5 mb-0.5 lg:mb-1 min-w-0">
        <div className="flex items-center gap-0.5 lg:gap-1 min-w-0 overflow-hidden">
          <span
            className="hidden lg:flex w-4 h-4 rounded-full items-center justify-center shrink-0"
            style={{ backgroundColor: iconBg, color: iconColor }}
          >
            {icon}
          </span>
          <span className="font-display font-semibold text-[7.5px] sm:text-[8.5px] lg:text-[11px] text-[#5a4232] leading-none whitespace-nowrap truncate">
            {label}
          </span>
        </div>
        <span
          className={`hidden xl:inline text-[10px] font-bold tabular-nums leading-none shrink-0 ${
            isLow ? 'text-[#c05442]' : 'text-[#856752]'
          }`}
        >
          {value}%
        </span>
      </div>
      <div
        className="h-1 lg:h-2 w-full rounded-full bg-[#efe1ce] overflow-hidden border border-[#8a664c]/15"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{
            width: `${Math.max(4, value)}%`,
            backgroundColor: isLow ? '#dc7361' : barColor,
          }}
        />
      </div>
    </div>
  );
}

/** Optional tiny legend helper kept exported for clean reuse */
export function GrowthSparkBadge({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8a6448]">
      <Sparkles className="w-3.5 h-3.5 text-[#e4a652]" />
      {text}
    </span>
  );
}
