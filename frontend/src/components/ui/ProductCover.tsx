import { Gamepad2, Gift } from 'lucide-react';
import { useState } from 'react';

interface ProductCoverProps {
  src: string;
  title: string;
  platform: string;
  genre?: string;
  className?: string;
}

function giftCardTheme(platform: string): { bg: string; badge: string; accent: string } {
  switch (platform.toLowerCase()) {
    case 'steam':
      return {
        bg: 'from-[#1b2838] via-[#1f4263] to-[#0e1926]',
        badge: 'STEAM WALLET',
        accent: 'text-[#66c0f4]',
      };
    case 'playstation':
      return {
        bg: 'from-[#003791] via-[#0055cc] to-[#001d52]',
        badge: 'PLAYSTATION STORE',
        accent: 'text-[#9ec5ff]',
      };
    case 'xbox':
      return {
        bg: 'from-[#107c10] via-[#179917] to-[#083d08]',
        badge: 'XBOX LIVE',
        accent: 'text-[#9bf00b]',
      };
    case 'nintendo':
      return {
        bg: 'from-[#c40010] via-[#e60012] to-[#6e0009]',
        badge: 'NINTENDO eSHOP',
        accent: 'text-[#ffd4d8]',
      };
    default:
      return {
        bg: 'from-[#5825cc] via-[#351183] to-[#1f0a4d]',
        badge: 'DIGITAL GIFT CARD',
        accent: 'text-[#fad318]',
      };
  }
}

export function ProductCover({ src, title, platform, genre, className = '' }: ProductCoverProps) {
  const [failed, setFailed] = useState(false);

  if (genre === 'Gift Card') {
    const theme = giftCardTheme(platform);
    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br ${theme.bg} p-4 ${className}`}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-black/25 blur-xl" />

        <div className="relative z-10 flex items-center justify-between">
          <span className={`text-[10px] font-extrabold uppercase tracking-widest ${theme.accent}`}>
            {theme.badge}
          </span>
          <Gift className="h-5 w-5 text-white/85" />
        </div>

        <div className="relative z-10 my-auto pb-5 text-center">
          <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-md border border-white/25 bg-black/25">
            <Gift className="h-6 w-6 text-[#fad318]" />
          </div>
          <p className="font-display text-base font-extrabold leading-snug text-white drop-shadow">
            {title}
          </p>
        </div>

        <div className="h-5" />
      </div>
    );
  }

  if (failed || !src) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#5825cc] via-[#2c0e6c] to-[#1f0a4d] p-4 text-center ${className}`}
      >
        <Gamepad2 className="mb-3 h-10 w-10 text-[#fad318]/90" />
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#23c299]">{platform}</span>
        <span className="mt-1.5 line-clamp-3 font-display text-sm font-bold text-white">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${className}`}
    />
  );
}
