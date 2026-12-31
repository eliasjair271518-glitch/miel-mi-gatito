import type { FoodId } from '../game/types';

interface FoodIconProps {
  id: FoodId;
  className?: string;
}

export function FoodIcon({ id, className = 'w-12 h-12' }: FoodIconProps) {
  switch (id) {
    case 'milk':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="20" y="18" width="24" height="34" rx="8" fill="#fffaf2" stroke="#6f4c34" strokeWidth="2.4" />
          <path d="M23 18 V12 a4 4 0 0 1 4-4 h10 a4 4 0 0 1 4 4 v6 z" fill="#ebb0aa" stroke="#6f4c34" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="22" y="30" width="20" height="10" rx="2" fill="#bfe4f0" />
          <circle cx="32" cy="35" r="2.8" fill="#fffaf2" />
          <path d="M25 24 v4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case 'salmon':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="8" y="20" width="48" height="26" rx="13" fill="#f3a086" stroke="#6f4c34" strokeWidth="2.4" />
          <path d="M20 22 L28 44 M32 21 L40 45 M44 23 L49 38" stroke="#fff2e8" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="16" cy="31" r="2" fill="#fff2e8" opacity="0.8" />
        </svg>
      );
    case 'tuna':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="40" rx="22" ry="9" fill="#9bc3d5" stroke="#6f4c34" strokeWidth="2.4" />
          <path d="M10 26 v14 a22 9 0 0 0 44 0 v-14 z" fill="#b9d8e6" stroke="#6f4c34" strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="26" rx="22" ry="9" fill="#e8eff2" stroke="#6f4c34" strokeWidth="2.4" />
          <ellipse cx="32" cy="26" rx="17" ry="6.2" fill="#eba59e" stroke="#6f4c34" strokeWidth="1.6" />
          <path d="M24 25 q8 -3 16 0" stroke="#ffd8d1" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'kibble':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M11 32 l3 16 q18 9 36 0 l3 -16 z" fill="#cfe6d9" stroke="#6f4c34" strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="32" rx="21" ry="8" fill="#fbf3e6" stroke="#6f4c34" strokeWidth="2.4" />
          <circle cx="24" cy="29" r="5" fill="#b37b50" stroke="#6f4c34" strokeWidth="1.6" />
          <circle cx="32" cy="25" r="5.2" fill="#a26d45" stroke="#6f4c34" strokeWidth="1.6" />
          <circle cx="40" cy="29" r="5" fill="#be8659" stroke="#6f4c34" strokeWidth="1.6" />
          <circle cx="29" cy="33" r="4.8" fill="#c58d5f" stroke="#6f4c34" strokeWidth="1.6" />
          <circle cx="37" cy="34" r="4.6" fill="#a87249" stroke="#6f4c34" strokeWidth="1.6" />
        </svg>
      );
    case 'sardine':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="29" cy="32" rx="20" ry="11" fill="#9dbbd4" stroke="#6f4c34" strokeWidth="2.4" />
          <path d="M47 32 L57 22 V42 Z" fill="#84a4c0" stroke="#6f4c34" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M22 21 q6 -6 14 -1" fill="#84a4c0" stroke="#6f4c34" strokeWidth="2" strokeLinejoin="round" />
          <path d="M21 25 q-4 7 0 14" stroke="#6f4c34" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="17" cy="30" r="2.2" fill="#3a281c" />
          <path d="M26 30 q8 -2 14 2" stroke="#dfeef7" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'chicken':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="34" y="29" width="16" height="8" rx="4" fill="#fbf2e4" stroke="#6f4c34" strokeWidth="2.2" />
          <circle cx="51" cy="29" r="4.4" fill="#fbf2e4" stroke="#6f4c34" strokeWidth="2.2" />
          <circle cx="51" cy="37" r="4.4" fill="#fbf2e4" stroke="#6f4c34" strokeWidth="2.2" />
          <ellipse cx="25" cy="33" rx="16" ry="12" transform="rotate(-12 25 33)" fill="#e8b882" stroke="#6f4c34" strokeWidth="2.4" />
          <path d="M18 26 q7 -3 12 0" stroke="#fff2d8" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
  }
}
