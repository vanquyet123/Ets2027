import React from 'react';

/**
 * Warm obsidian/espresso backdrop with sweeping amber/orange and restrained
 * top-right cyan bezier light ribbons. Uses layered feathered SVG strokes
 * and CSS radial gradients instead of heavy full-viewport SVG Gaussian blur
 * filters so compositing stays smooth on both integrated and software GPUs.
 */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0c0806]"
      style={{ transform: 'translateZ(0)', contain: 'strict' }}
    >
      {/* Warm obsidian / espresso radial base */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 68% 58% at 16% 24%, rgba(78, 40, 20, 0.74) 0%, rgba(34, 19, 12, 0.42) 45%, transparent 78%)',
            'radial-gradient(ellipse 46% 42% at 22% 78%, rgba(176, 78, 26, 0.28) 0%, rgba(68, 30, 12, 0.1) 52%, transparent 80%)',
            'radial-gradient(ellipse 52% 40% at 86% 18%, rgba(46, 170, 162, 0.14) 0%, rgba(28, 92, 88, 0.05) 52%, transparent 80%)',
            'radial-gradient(ellipse 60% 50% at 56% 42%, rgba(128, 58, 22, 0.15) 0%, transparent 72%)',
            'linear-gradient(155deg, #170e0a 0%, #0e0907 52%, #0c0806 100%)',
          ].join(', '),
        }}
      />

      {/* Sweeping amber/orange and thin cyan/teal bezier ribbons (feathered strokes) */}
      <svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="amber-band-a" x1="0%" y1="90%" x2="96%" y2="10%">
            <stop offset="0%" stopColor="#ff8a3d" stopOpacity="0" />
            <stop offset="18%" stopColor="#ff7b29" stopOpacity="0.9" />
            <stop offset="48%" stopColor="#ffb86c" stopOpacity="0.85" />
            <stop offset="76%" stopColor="#ff8a3d" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff8a3d" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="amber-band-b" x1="2%" y1="16%" x2="70%" y2="96%">
            <stop offset="0%" stopColor="#ffb86c" stopOpacity="0" />
            <stop offset="28%" stopColor="#ff8a3d" stopOpacity="0.85" />
            <stop offset="65%" stopColor="#ffb86c" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ff8a3d" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="amber-filament" x1="6%" y1="92%" x2="76%" y2="14%">
            <stop offset="0%" stopColor="#ff8a3d" stopOpacity="0" />
            <stop offset="26%" stopColor="#ffd4a8" stopOpacity="0.88" />
            <stop offset="56%" stopColor="#ff9a52" stopOpacity="0.65" />
            <stop offset="88%" stopColor="#ffb86c" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffb86c" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="cyan-band" x1="48%" y1="0%" x2="100%" y2="46%">
            <stop offset="0%" stopColor="#3de0d6" stopOpacity="0" />
            <stop offset="30%" stopColor="#3de0d6" stopOpacity="0.92" />
            <stop offset="66%" stopColor="#94f3ec" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#3de0d6" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Primary diagonal warm amber sweep */}
        <g stroke="url(#amber-band-a)" strokeLinecap="round">
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="300" opacity="0.025" />
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="210" opacity="0.036" />
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="140" opacity="0.048" />
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="84" opacity="0.06" />
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="42" opacity="0.072" />
          <path d="M -120 790 C 140 610, 290 420, 560 340 C 860 250, 1140 290, 1520 70" strokeWidth="18" opacity="0.075" />
        </g>

        {/* Fine glowing warm core filament */}
        <g stroke="url(#amber-filament)" strokeLinecap="round">
          <path d="M -40 830 C 190 610, 345 430, 625 330 C 895 234, 1175 246, 1490 88" strokeWidth="18" opacity="0.07" />
          <path d="M -40 830 C 190 610, 345 430, 625 330 C 895 234, 1175 246, 1490 88" strokeWidth="6" opacity="0.14" />
          <path d="M -40 830 C 190 610, 345 430, 625 330 C 895 234, 1175 246, 1490 88" strokeWidth="1.5" opacity="0.28" />
        </g>

        {/* Secondary warm arc sweeping behind the floating curved sidebar */}
        <g stroke="url(#amber-band-b)" strokeLinecap="round">
          <path d="M -90 150 C 120 260, 175 560, 420 700 C 660 835, 970 790, 1280 960" strokeWidth="250" opacity="0.025" />
          <path d="M -90 150 C 120 260, 175 560, 420 700 C 660 835, 970 790, 1280 960" strokeWidth="156" opacity="0.04" />
          <path d="M -90 150 C 120 260, 175 560, 420 700 C 660 835, 970 790, 1280 960" strokeWidth="88" opacity="0.055" />
          <path d="M -90 150 C 120 260, 175 560, 420 700 C 660 835, 970 790, 1280 960" strokeWidth="38" opacity="0.072" />
          <path d="M -90 150 C 120 260, 175 560, 420 700 C 660 835, 970 790, 1280 960" strokeWidth="2" opacity="0.18" />
        </g>

        {/* Subtle warm lower-left reflection curve */}
        <g stroke="url(#amber-filament)" strokeLinecap="round">
          <path d="M -60 540 C 85 520, 210 640, 260 930" strokeWidth="76" opacity="0.04" />
          <path d="M -60 540 C 85 520, 210 640, 260 930" strokeWidth="22" opacity="0.065" />
          <path d="M -60 540 C 85 520, 210 640, 260 930" strokeWidth="1.5" opacity="0.18" />
        </g>

        {/* Thin cyan/teal intersecting streak top-right */}
        <g stroke="url(#cyan-band)" strokeLinecap="round">
          <path d="M 690 -55 C 915 112, 1100 192, 1495 360" strokeWidth="128" opacity="0.024" />
          <path d="M 690 -55 C 915 112, 1100 192, 1495 360" strokeWidth="60" opacity="0.042" />
          <path d="M 730 -34 C 940 120, 1120 198, 1490 342" strokeWidth="22" opacity="0.072" />
          <path d="M 730 -34 C 940 120, 1120 198, 1490 342" strokeWidth="6.5" opacity="0.14" />
          <path d="M 736 -30 C 944 122, 1126 200, 1488 338" strokeWidth="1.5" opacity="0.38" />
        </g>
      </svg>

      {/* Subtle vignette to preserve crisp body text contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 88% at 56% 52%, transparent 35%, rgba(9, 6, 4, 0.56) 100%)',
        }}
      />
    </div>
  );
};
