import type { CookingIngredientId, OutfitId } from '../game/types';

export function OutfitIcon({ id, className = 'w-10 h-10' }: { id: OutfitId; className?: string }) {
  switch (id) {
    case 'peach_bow':
      return (
        <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
          <path d="M32 24 C18 8, 6 12, 8 24 C6 36, 18 40, 32 24 Z" fill="#f3a688" stroke="#8a4e36" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M32 24 C46 8, 58 12, 56 24 C58 36, 46 40, 32 24 Z" fill="#f3a688" stroke="#8a4e36" strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="32" cy="24" r="7.5" fill="#ffd9c7" stroke="#8a4e36" strokeWidth="2.6" />
        </svg>
      );
    case 'mint_scarf':
      return (
        <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
          <rect x="20" y="22" width="12" height="24" rx="5" fill="#89c7b4" stroke="#3c6b5e" strokeWidth="2.6" />
          <ellipse cx="32" cy="20" rx="22" ry="9.5" fill="#9fd6c5" stroke="#3c6b5e" strokeWidth="2.6" />
          <path d="M22 38 h8 M20 14 l2 12 M34 12 l2 14 M45 14 l1 10" stroke="#e9f7f1" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'straw_hat':
      return (
        <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
          <ellipse cx="32" cy="31" rx="26" ry="8.5" fill="#edd08f" stroke="#8b6830" strokeWidth="2.6" />
          <path d="M16 30 A16 14 0 0 1 48 30 Z" fill="#f5de9f" stroke="#8b6830" strokeWidth="2.6" />
          <path d="M16 28 Q32 32 48 28" stroke="#eb9aa4" strokeWidth="5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'golden_bell':
      return (
        <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
          <ellipse cx="32" cy="18" rx="22" ry="8" fill="#d46672" stroke="#75333a" strokeWidth="2.6" />
          <circle cx="32" cy="32" r="10.5" fill="#f9d463" stroke="#996a14" strokeWidth="2.6" />
          <circle cx="28" cy="29" r="3" fill="#fff6cd" />
          <line x1="25" y1="36" x2="39" y2="36" stroke="#996a14" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'berry_beret':
      return (
        <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
          <ellipse cx="32" cy="26" rx="23" ry="12" transform="rotate(-10 32 26)" fill="#ca749c" stroke="#6f3751" strokeWidth="2.6" />
          <path d="M30 14 L33 6" stroke="#6f3751" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="24" cy="22" rx="10" ry="4.5" transform="rotate(-10 24 22)" fill="#e7a4c4" />
        </svg>
      );
    case 'strawberry_sweater':
      return (
        <svg viewBox="0 0 64 54" className={className} aria-hidden="true">
          <path d="M18 14 L10 28 L18 32 L20 26 V46 H44 V26 L46 32 L54 28 L46 14 Z" fill="#f8bccb" stroke="#9a4f62" strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="20" y="10" width="24" height="7" rx="3.5" fill="#fff5ea" stroke="#9a4f62" strokeWidth="2.4" />
          <circle cx="26" cy="29" r="3.4" fill="#df687e" />
          <circle cx="38" cy="34" r="3.4" fill="#df687e" />
          <circle cx="31" cy="23" r="3" fill="#df687e" />
        </svg>
      );
    case 'royal_cape':
      return (
        <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
          <path d="M22 12 L42 12 L54 46 Q32 52 10 46 Z" fill="#6d94c4" stroke="#3f5a7e" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M20 12 Q32 20 44 12" stroke="#fff8ee" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M14 43 Q32 48 50 43" stroke="#f2c85e" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="32" cy="17" r="4.5" fill="#f6ce62" stroke="#996a14" strokeWidth="2" />
        </svg>
      );
    case 'royal_crown':
      return (
        <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
          <path d="M12 36 L8 14 L22 25 L32 8 L42 25 L56 14 L52 36 Z" fill="#f9d764" stroke="#996a14" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="32" cy="27" r="4.2" fill="#eb6c7d" />
          <circle cx="19" cy="28" r="3" fill="#6eb8d4" />
          <circle cx="45" cy="28" r="3" fill="#6eb8d4" />
        </svg>
      );
  }
}

export function IngredientIcon({
  id,
  className = 'w-8 h-6 sm:w-10 sm:h-7 shrink-0',
}: {
  id: CookingIngredientId;
  className?: string;
}) {
  if (id === 'fish') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <path d="M44 22 L60 10 L56 22 L60 34 Z" fill="#e99a89" stroke="#6f4e37" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="26" cy="22" rx="22" ry="13" fill="#f7b3a4" stroke="#6f4e37" strokeWidth="2.6" />
        <path d="M18 13 Q22 22 18 31 M28 11 Q32 22 28 33 M38 14 Q41 22 38 30" stroke="#fff0e8" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <circle cx="14" cy="19" r="2.2" fill="#4a3527" />
      </svg>
    );
  }
  if (id === 'meat') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <path d="M10 22 C8 8, 34 4, 52 14 C60 20, 56 36, 36 38 C18 40, 10 34, 10 22 Z" fill="#cf6c66" stroke="#6f4e37" strokeWidth="2.6" />
        <ellipse cx="32" cy="22" rx="16" ry="9" fill="#eb8f88" />
        <ellipse cx="22" cy="20" rx="5.5" ry="4" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'chicken') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <rect x="37" y="18" width="18" height="8" rx="4" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.4" />
        <circle cx="55" cy="18" r="4.5" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.2" />
        <circle cx="55" cy="26" r="4.5" fill="#fff4e7" stroke="#6f4e37" strokeWidth="2.2" />
        <path d="M40 16 C32 4, 8 4, 7 22 C6 38, 30 40, 40 28 Z" fill="#df9b55" stroke="#6f4e37" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="21" cy="16" rx="9" ry="4" fill="#f3c582" />
      </svg>
    );
  }
  if (id === 'tomato') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <ellipse cx="32" cy="25" rx="19" ry="15" fill="#eb6c5f" stroke="#6f362c" strokeWidth="2.6" />
        <ellipse cx="25" cy="20" rx="5" ry="3" fill="#ffaba2" opacity="0.8" />
        <path d="M32 12 L27 7 M32 12 L37 7 M32 12 L32 4" stroke="#4f8c47" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 13 Q32 17 40 13" stroke="#4f8c47" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (id === 'chili') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <path d="M16 18 C24 36, 44 38, 55 24 C44 26, 32 20, 24 12 Z" fill="#63aa53" stroke="#365c2e" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M20 14 L12 8" stroke="#4c7a3e" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M28 21 Q38 28 46 25" stroke="#9be084" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.75" />
      </svg>
    );
  }
  if (id === 'salsa') {
    return (
      <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
        <path d="M10 18 Q12 39 32 39 Q52 39 54 18 Z" fill="#a87051" stroke="#5b3a29" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="32" cy="18" rx="22" ry="8.5" fill="#d94e3f" stroke="#5b3a29" strokeWidth="2.6" />
        <ellipse cx="30" cy="17" rx="16" ry="5" fill="#ee6c5a" />
        <circle cx="24" cy="16" r="2" fill="#63aa53" />
        <circle cx="36" cy="19" r="1.8" fill="#518f43" />
        <circle cx="31" cy="14" r="1.4" fill="#ffe1c4" />
        <path d="M40 15 L52 4" stroke="#d9a675" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 15 L52 4" stroke="#6f4e37" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 44" className={className} aria-hidden="true">
      <rect x="26" y="21" width="6" height="12" rx="3" fill="#a9d48d" stroke="#536b42" strokeWidth="2" />
      <circle cx="22" cy="18" r="8" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <circle cx="31" cy="14" r="8" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <circle cx="37" cy="19" r="7" fill="#77bc69" stroke="#4f6c3f" strokeWidth="2.2" />
      <ellipse cx="16" cy="30" rx="8" ry="6" fill="#f59c54" stroke="#6f4e37" strokeWidth="2.2" />
      <ellipse cx="45" cy="29" rx="9" ry="6.5" fill="#ee6c5f" stroke="#6f4e37" strokeWidth="2.2" />
      <ellipse cx="45" cy="29" rx="4" ry="2.8" fill="#f9d8aa" />
    </svg>
  );
}
