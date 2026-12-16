import React from 'react';
import type { FestivalCrestType, FestivalThemeConfig } from '../../lib/festivalThemes';

interface FestivalSidebarDecorProps {
  festival: FestivalThemeConfig;
  isBlackTheme: boolean;
  reducedMotion: boolean;
  collapsed?: boolean;
  variant?: 'sidebar' | 'screen';
}

interface ParticleSpec {
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  kind?: 'dot' | 'star' | 'petal';
}

const PARTICLES: ParticleSpec[] = [
  { left: '10%', top: '8%', size: 3.0, duration: '9.5s', delay: '-1.2s', opacity: 0.78, kind: 'dot' },
  { left: '26%', top: '14%', size: 2.2, duration: '11.4s', delay: '-5.8s', opacity: 0.58, kind: 'star' },
  { left: '44%', top: '22%', size: 3.4, duration: '10.2s', delay: '-3.1s', opacity: 0.8, kind: 'dot' },
  { left: '64%', top: '31%', size: 2.3, duration: '12.4s', delay: '-8.4s', opacity: 0.54, kind: 'dot' },
  { left: '84%', top: '18%', size: 2.8, duration: '9.8s', delay: '-4.2s', opacity: 0.72, kind: 'star' },
  { left: '18%', top: '46%', size: 2.1, duration: '8.6s', delay: '-6.4s', opacity: 0.5, kind: 'dot' },
  { left: '72%', top: '52%', size: 2.7, duration: '10.8s', delay: '-2.1s', opacity: 0.64, kind: 'petal' },
  { left: '36%', top: '60%', size: 2.4, duration: '11.2s', delay: '-9.3s', opacity: 0.56, kind: 'star' },
  { left: '88%', top: '68%', size: 2.2, duration: '12.8s', delay: '-7.1s', opacity: 0.52, kind: 'dot' },
  { left: '15%', top: '76%', size: 3.0, duration: '9.2s', delay: '-4.9s', opacity: 0.62, kind: 'petal' },
  { left: '54%', top: '84%', size: 2.5, duration: '11.6s', delay: '-10.2s', opacity: 0.56, kind: 'star' },
  { left: '78%', top: '90%', size: 2.9, duration: '10.0s', delay: '-1.8s', opacity: 0.68, kind: 'dot' },
];

const renderTopCrest = (
  crestType: FestivalCrestType,
  collapsed: boolean,
  variant: 'sidebar' | 'screen'
) => {
  const isScreen = variant === 'screen';
  const idPfx = variant;
  switch (crestType) {
    case 'snow_drift':
      return (
        <svg
          viewBox="0 0 160 28"
          preserveAspectRatio="none"
          className={`w-full block festival-crest-glow-snow ${isScreen ? 'h-8 sm:h-10' : 'h-5'}`}
        >
          <defs>
            <linearGradient id={`${idPfx}-fest-snow-rim`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.96" />
              <stop offset="55%" stopColor="#e0f2fe" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id={`${idPfx}-fest-snow-sub`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.32" />
            </linearGradient>
          </defs>
          {/* Soft frost dome shelf along top bar */}
          <path
            d="M0,0 L160,0 L160,9 C140,14 128,6 108,11 C88,16 74,7 52,12 C32,17 16,8 0,11 Z"
            fill={`url(#${idPfx}-fest-snow-sub)`}
          />
          <path
            d="M0,0 L160,0 L160,6 C143,10 124,4 104,8 C85,12 69,4 48,8 C28,12 14,5 0,7 Z"
            fill={`url(#${idPfx}-fest-snow-rim)`}
          />
          {!collapsed && (
            <>
              <circle cx="24" cy="4" r="1.1" fill="#ffffff" opacity="0.9" />
              <circle cx="96" cy="4.5" r="1.2" fill="#e0f2fe" opacity="0.85" />
              <circle cx="136" cy="3.8" r="1" fill="#ffffff" opacity="0.9" />
            </>
          )}
        </svg>
      );

    case 'diya_toran':
      return (
        <svg viewBox="0 0 160 26" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-8 sm:h-9' : 'h-5'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-diya-garland`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#ea580c" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M0,2 Q20,12 40,2 Q60,12 80,2 Q100,12 120,2 Q140,12 160,2"
            fill="none"
            stroke={`url(#${idPfx}-fest-diya-garland)`}
            strokeWidth="2.2"
          />
          {[20, 60, 100, 140].map((cx) => (
            <g key={cx} className="festival-diya-flame">
              <circle cx={cx} cy="9" r="3.4" fill="#f59e0b" opacity="0.28" />
              <circle cx={cx} cy="9" r="1.6" fill="#fef08a" opacity="0.95" />
            </g>
          ))}
        </svg>
      );

    case 'gulal_splash':
      return (
        <svg viewBox="0 0 160 26" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-8 sm:h-9' : 'h-5'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-holi-ridge`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ec4899" stopOpacity="0.85" />
              <stop offset="33%" stopColor="#facc15" stopOpacity="0.8" />
              <stop offset="66%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L160,0 L160,7 C138,14 118,5 96,10 C75,15 56,5 34,11 C18,15 8,7 0,9 Z"
            fill={`url(#${idPfx}-fest-holi-ridge)`}
          />
        </svg>
      );

    case 'crescent_lantern':
      return (
        <svg viewBox="0 0 160 26" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-8 sm:h-9' : 'h-5'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-eid-arch`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#fcd34d" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L160,0 L160,5 Q80,14 0,5 Z"
            fill={`url(#${idPfx}-fest-eid-arch)`}
            opacity="0.72"
          />
          <circle cx="80" cy="8" r="2.1" fill="#fde68a" opacity="0.9" />
          <circle cx="40" cy="6" r="1.1" fill="#a7f3d0" opacity="0.8" />
          <circle cx="120" cy="6" r="1.1" fill="#a7f3d0" opacity="0.8" />
        </svg>
      );

    case 'firework_crown':
      return (
        <svg viewBox="0 0 160 24" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-7 sm:h-8' : 'h-4'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-ny-rim`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#818cf8" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#fde047" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0,0 L160,0 L160,5 Q80,12 0,5 Z" fill={`url(#${idPfx}-fest-ny-rim)`} />
        </svg>
      );

    case 'tricolor_wave':
      return (
        <svg viewBox="0 0 160 20" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-6 sm:h-7' : 'h-3.5'}`}>
          <path d="M0,0 L160,0 L160,4 Q80,9 0,4 Z" fill="#ff9933" opacity="0.9" />
          <path d="M0,3.5 Q80,8.5 160,3.5 L160,6 Q80,11 0,6 Z" fill="#ffffff" opacity="0.88" />
          <path d="M0,5.5 Q80,10.5 160,5.5 L160,8.2 Q80,13.2 0,8.2 Z" fill="#138808" opacity="0.9" />
        </svg>
      );

    case 'rose_garland':
      return (
        <svg viewBox="0 0 160 22" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-7 sm:h-8' : 'h-4'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-rose-rim`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fb7185" stopOpacity="0.7" />
              <stop offset="50%" stopColor="#f43f5e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L160,0 L160,5 C120,11 100,4 80,9 C60,4 40,11 0,5 Z"
            fill={`url(#${idPfx}-fest-rose-rim)`}
          />
        </svg>
      );

    case 'kite_sun':
    case 'marigold_arch':
      return (
        <svg viewBox="0 0 160 22" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-7 sm:h-8' : 'h-4'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-marigold-rim`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.82" />
              <stop offset="50%" stopColor="#facc15" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.8" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L160,0 L160,5 Q120,10 80,5 Q40,10 0,5 Z"
            fill={`url(#${idPfx}-fest-marigold-rim)`}
          />
        </svg>
      );

    case 'spooky_mist':
      return (
        <svg viewBox="0 0 160 24" preserveAspectRatio="none" className={`w-full block ${isScreen ? 'h-7 sm:h-8' : 'h-4'}`}>
          <defs>
            <linearGradient id={`${idPfx}-fest-spooky-rim`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.72" />
              <stop offset="50%" stopColor="#ea580c" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.72" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L160,0 L160,6 C134,12 110,4 80,10 C50,4 26,12 0,6 Z"
            fill={`url(#${idPfx}-fest-spooky-rim)`}
          />
        </svg>
      );
  }
};

const FestivalSidebarDecor: React.FC<FestivalSidebarDecorProps> = ({
  festival,
  isBlackTheme,
  reducedMotion,
  collapsed = false,
  variant = 'sidebar',
}) => {
  const particleClass =
    festival.animationKind === 'snow'
      ? 'festival-particle-snow'
      : festival.animationKind === 'sparks'
      ? 'festival-particle-sparks'
      : festival.animationKind === 'twinkle'
      ? 'festival-particle-twinkle'
      : festival.animationKind === 'petals'
      ? 'festival-particle-petals'
      : 'festival-particle-confetti';

  const isScreen = variant === 'screen';
  const visibleParticles = isScreen
    ? PARTICLES
    : collapsed
    ? PARTICLES.slice(0, 5)
    : PARTICLES.slice(0, 8);
  const sizeScale = isScreen ? 1.35 : 1;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
    >
      {/* Full-height festival atmospheric backdrop */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: isBlackTheme ? festival.sidebarBlackBgGradient : festival.sidebarBgGradient,
          opacity: isScreen ? 0.72 : 1,
        }}
      />

      {/* Top curved crest / frost dome ridge */}
      <div className="absolute top-0 left-0 right-0 z-20">
        {renderTopCrest(festival.crestType, collapsed, variant)}
      </div>

      {/* Subtle ambient animated particles */}
      {!reducedMotion && (
        <div className="absolute inset-0">
          {visibleParticles.map((p, idx) => {
            const color = festival.particleColors[idx % festival.particleColors.length];
            const isStar = p.kind === 'star';
            const isPetal = p.kind === 'petal' && festival.animationKind === 'petals';
            const isRising = festival.animationKind === 'sparks';
            const isTwinkle = festival.animationKind === 'twinkle';
            const scaledSize = p.size * sizeScale;
            return (
              <span
                key={idx}
                className={`absolute rounded-full ${particleClass}`}
                style={{
                  left: p.left,
                  ...(isTwinkle
                    ? { top: p.top }
                    : isRising
                    ? { bottom: '-8px' }
                    : { top: '-8px' }),
                  width: `${isPetal ? scaledSize * 1.4 : scaledSize}px`,
                  height: `${isPetal ? scaledSize * 0.85 : scaledSize}px`,
                  backgroundColor: color,
                  opacity: p.opacity,
                  borderRadius: isPetal ? '999px 2px 999px 2px' : isStar ? '1px' : '9999px',
                  animationDuration: p.duration,
                  animationDelay: p.delay,
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FestivalSidebarDecor;
