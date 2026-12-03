import type { SVGProps } from 'react';
import {
  Compass,
  Crosshair,
  Flame,
  Gamepad2,
  Gift,
  Palette,
  Shield,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';

function SteamGlyph({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="15.5" cy="8.5" r="3.5" />
      <circle cx="8.5" cy="15.5" r="2.5" />
      <path d="M12.7 10.6 9.8 13.4" />
      <path d="M3 12.5 6.2 14.3" />
      <circle cx="12" cy="12" r="9.5" />
    </svg>
  );
}

function PlayStationGlyph({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M12 4.5 14.8 9.5H9.2L12 4.5Z" />
      <circle cx="17.5" cy="12" r="2.3" />
      <path d="m6.5 10.2 3.2 3.2m0-3.2-3.2 3.2" />
      <rect x="9.8" y="15.2" width="4.4" height="4.4" rx="0.5" />
    </svg>
  );
}

function XboxGlyph({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m7.2 7.4 9.6 9.2" />
      <path d="m16.8 7.4-9.6 9.2" />
    </svg>
  );
}

function NintendoGlyph({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <rect x="4" y="4.5" width="6.5" height="15" rx="3" />
      <rect x="13.5" y="4.5" width="6.5" height="15" rx="3" />
      <circle cx="7.25" cy="9.5" r="1.1" fill="currentColor" />
      <circle cx="16.75" cy="14.5" r="1.1" fill="currentColor" />
    </svg>
  );
}

function PCKeyGlyph({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8" />
      <path d="M12 16v4" />
      <path d="M9.5 10h4.5m0 0v2m-2-2v1.5" />
      <circle cx="8.5" cy="10" r="1.3" />
    </svg>
  );
}

export function CategoryIcon({ iconKey, className = 'h-5 w-5' }: { iconKey: string; className?: string }) {
  const key = iconKey.toLowerCase();

  if (key === 'steam') return <SteamGlyph className={className} />;
  if (key === 'playstation') return <PlayStationGlyph className={className} />;
  if (key === 'xbox') return <XboxGlyph className={className} />;
  if (key === 'nintendo') return <NintendoGlyph className={className} />;
  if (key === 'pc') return <PCKeyGlyph className={className} />;
  if (key === 'gift' || key.includes('gift')) return <Gift className={className} />;
  if (key === 'deals' || key.includes('deal')) return <Flame className={className} />;
  if (key === 'games' || key === 'all') return <Gamepad2 className={className} />;

  // Genre-specific unique icons
  if (key === 'action') return <Swords className={className} />;
  if (key === 'adventure') return <Compass className={className} />;
  if (key === 'indie') return <Palette className={className} />;
  if (key === 'rpg') return <Shield className={className} />;
  if (key === 'shooter') return <Crosshair className={className} />;
  if (key === 'sports') return <Trophy className={className} />;

  return <Zap className={className} />;
}
