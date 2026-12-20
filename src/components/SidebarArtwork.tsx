import React, { useId } from 'react';

export const MiraAvatar: React.FC<{ className?: string }> = ({ className = 'h-16 w-16' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Mira portrait"
    >
      <defs>
        <radialGradient id={`mira-bg-${uid}`} cx="50%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#463126" />
          <stop offset="62%" stopColor="#261913" />
          <stop offset="100%" stopColor="#160e0a" />
        </radialGradient>
        <linearGradient id={`mira-hair-${uid}`} x1="20" y1="12" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2e211c" />
          <stop offset="55%" stopColor="#1a120f" />
          <stop offset="100%" stopColor="#100b09" />
        </linearGradient>
        <linearGradient id={`mira-skin-${uid}`} x1="30" y1="26" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f0cfb5" />
          <stop offset="100%" stopColor="#d8b092" />
        </linearGradient>
        <linearGradient id={`mira-top-${uid}`} x1="40" y1="54" x2="40" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#261c18" />
          <stop offset="100%" stopColor="#120d0b" />
        </linearGradient>
        <clipPath id={`mira-clip-${uid}`}>
          <circle cx="40" cy="40" r="38" />
        </clipPath>
      </defs>

      <circle
        cx="40"
        cy="40"
        r="38.5"
        fill={`url(#mira-bg-${uid})`}
        stroke="rgba(255,232,214,0.2)"
        strokeWidth="1.2"
      />

      <g clipPath={`url(#mira-clip-${uid})`}>
        <circle cx="40" cy="34" r="21" fill="rgba(255,168,108,0.08)" />
        <path
          d="M21 37C21 22.5 29.2 14.5 40 14.5C50.8 14.5 59 22.5 59 37C59 47.2 56.2 55.6 54.4 61H25.6C23.8 55.6 21 47.2 21 37Z"
          fill={`url(#mira-hair-${uid})`}
        />
        <path
          d="M14 80C15.5 64.5 25.2 56.5 40 56.5C54.8 56.5 64.5 64.5 66 80H14Z"
          fill={`url(#mira-top-${uid})`}
        />
        <path
          d="M31.5 57.5C34 61.2 46 61.2 48.5 57.5"
          stroke="rgba(255,224,198,0.14)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <rect x="35.2" y="48" width="9.6" height="11" rx="4.5" fill="#cfa485" />
        <path
          d="M35.2 50.5C37.5 53 42.5 53 44.8 50.5V53C42.5 54.6 37.5 54.6 35.2 53V50.5Z"
          fill="#b78969"
          opacity="0.55"
        />
        <circle cx="26.8" cy="39.5" r="2.8" fill="#dfb89b" />
        <circle cx="53.2" cy="39.5" r="2.8" fill="#dfb89b" />
        <path
          d="M27.2 35.5C27.2 27.6 32.8 23 40 23C47.2 23 52.8 27.6 52.8 35.5C52.8 44.1 47.3 51.2 40 51.2C32.7 51.2 27.2 44.1 27.2 35.5Z"
          fill={`url(#mira-skin-${uid})`}
        />
        <ellipse cx="32.2" cy="41.8" rx="2.6" ry="1.4" fill="#d98c72" opacity="0.22" />
        <ellipse cx="47.8" cy="41.8" rx="2.6" ry="1.4" fill="#d98c72" opacity="0.22" />
        <path
          d="M25.2 35.5C25.4 24.8 31.8 18.2 40.5 18.2C48.8 18.2 54.8 24.5 54.8 35.5C52.2 31.4 48.2 28.4 43.2 27C40.8 29.8 35.2 32 28.8 32.6C27.2 32.8 26 34 25.2 35.5Z"
          fill={`url(#mira-hair-${uid})`}
        />
        <path
          d="M31.5 23.2C34.8 20.5 41.2 19.8 46.2 22"
          stroke="rgba(255,214,182,0.16)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path d="M32.4 35.2C33.6 34.4 35.2 34.4 36.4 35" stroke="#2a1d17" strokeWidth="1.15" strokeLinecap="round" />
        <path d="M43.6 35C44.8 34.4 46.4 34.4 47.6 35.2" stroke="#2a1d17" strokeWidth="1.15" strokeLinecap="round" />
        <circle cx="34.5" cy="38.2" r="1.45" fill="#1e1410" />
        <circle cx="45.5" cy="38.2" r="1.45" fill="#1e1410" />
        <circle cx="35" cy="37.7" r="0.45" fill="#fff6ee" />
        <circle cx="46" cy="37.7" r="0.45" fill="#fff6ee" />
        <path d="M40 39.2V42C40 42.4 39.5 42.7 39.1 42.7" stroke="#b98b6c" strokeWidth="0.95" strokeLinecap="round" />
        <path d="M37 45.4C38.6 46.7 41.4 46.7 43 45.4" stroke="#9e6450" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const SaturnPlanet: React.FC<{ className?: string }> = ({ className = 'h-24 w-24' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 116 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`saturn-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff9b4a" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#ff7e29" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#ff7e29" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`saturn-body-${uid}`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffe1bc" />
          <stop offset="32%" stopColor="#ffb363" />
          <stop offset="68%" stopColor="#d96b27" />
          <stop offset="100%" stopColor="#5c240c" />
        </radialGradient>
        <linearGradient id={`saturn-ring-${uid}`} x1="8" y1="68" x2="108" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff9447" stopOpacity="0.12" />
          <stop offset="22%" stopColor="#ffd3a3" stopOpacity="0.82" />
          <stop offset="50%" stopColor="#fff1df" stopOpacity="0.95" />
          <stop offset="78%" stopColor="#ff9e4f" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#ff8a3d" stopOpacity="0.1" />
        </linearGradient>
        <clipPath id={`saturn-sphere-${uid}`}>
          <circle cx="58" cy="52" r="24" />
        </clipPath>
      </defs>

      <circle cx="58" cy="52" r="46" fill={`url(#saturn-glow-${uid})`} />

      <g transform="rotate(-22 58 52)">
        <path
          d="M 11 52 A 47 13 0 0 1 105 52"
          stroke={`url(#saturn-ring-${uid})`}
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d="M 19 52 A 39 9.5 0 0 1 97 52"
          stroke="#ffcf9e"
          strokeWidth="1.2"
          strokeOpacity="0.38"
        />
      </g>

      <circle cx="58" cy="52" r="24" fill={`url(#saturn-body-${uid})`} />

      <g clipPath={`url(#saturn-sphere-${uid})`} transform="rotate(-22 58 52)">
        <ellipse cx="58" cy="43" rx="28" ry="4.5" fill="#fff0dc" opacity="0.22" />
        <ellipse cx="58" cy="54" rx="28" ry="3.2" fill="#8f3810" opacity="0.28" />
        <ellipse cx="58" cy="63" rx="28" ry="5" fill="#3c1506" opacity="0.35" />
      </g>

      <path
        d="M 40 37 A 22.8 22.8 0 0 1 68 31.5"
        stroke="#fff7ed"
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.62"
      />

      <g transform="rotate(-22 58 52)">
        <path
          d="M 105 52 A 47 13 0 0 1 11 52"
          stroke={`url(#saturn-ring-${uid})`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M 97 52 A 39 9.5 0 0 1 19 52"
          stroke="#fff3e3"
          strokeWidth="1.1"
          strokeOpacity="0.65"
        />
      </g>

      <path d="M22 26L23.1 28.9L26 30L23.1 31.1L22 34L20.9 31.1L18 30L20.9 28.9L22 26Z" fill="#ffe7cc" opacity="0.88" />
      <path d="M92 22L92.7 23.8L94.5 24.5L92.7 25.2L92 27L91.3 25.2L89.5 24.5L91.3 23.8L92 22Z" fill="#ffd1a1" opacity="0.8" />
      <circle cx="88" cy="76" r="1.4" fill="#ffe5c8" opacity="0.72" />
      <circle cx="30" cy="79" r="1.1" fill="#ffb86c" opacity="0.6" />
      <circle cx="77" cy="17" r="0.9" fill="#fff2e2" opacity="0.65" />
    </svg>
  );
};
