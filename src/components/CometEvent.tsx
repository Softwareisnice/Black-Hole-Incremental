interface CometEventProps {
  id: number;
  direction: 'right' | 'left';
  startOffsetPct: number;
  onCatch: () => void;
}

export function CometEvent({ id, direction, startOffsetPct, onCatch }: CometEventProps) {
  // Tail points opposite to diagonal travel direction (~36 deg angle)
  const angleDeg = direction === 'right' ? 36 : 144;
  const gradIdIon = `comet-ion-${id}`;
  const gradIdDust = `comet-dust-${id}`;
  const gradIdCore = `comet-core-${id}`;

  return (
    <button
      key={id}
      type="button"
      onClick={onCatch}
      aria-label="Catch glowing comet"
      style={{
        left: direction === 'right' ? `${startOffsetPct - 18}%` : `${startOffsetPct - 35}%`,
        top: '0%',
      }}
      className={`${
        direction === 'right' ? 'animate-comet-diag-right' : 'animate-comet-diag-left'
      } fixed z-40 group focus:outline-none cursor-pointer`}
    >
      <div
        className="relative flex items-center justify-center transition-transform duration-150 group-hover:scale-110"
        style={{ transform: `rotate(${angleDeg}deg)` }}
      >
        {/* Crisp layered SVG comet: nucleus + coma + ion tail + dust tail */}
        <svg
          width="240"
          height="96"
          viewBox="0 0 240 96"
          fill="none"
          aria-hidden="true"
          className="overflow-visible drop-shadow-[0_0_14px_rgba(242,190,107,0.45)]"
        >
          <defs>
            <linearGradient id={gradIdIon} x1="196" y1="48" x2="0" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9be5ff" stopOpacity="0.88" />
              <stop offset="35%" stopColor="#59c0e6" stopOpacity="0.48" />
              <stop offset="78%" stopColor="#2e6b9e" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0b1829" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={gradIdDust} x1="196" y1="48" x2="18" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffe7b0" stopOpacity="0.9" />
              <stop offset="32%" stopColor="#f0b35e" stopOpacity="0.52" />
              <stop offset="75%" stopColor="#c47c3a" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#42220d" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={gradIdCore} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="28%" stopColor="#fff2cf" stopOpacity="0.95" />
              <stop offset="58%" stopColor="#72d2f5" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#59c0e6" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Curved warm dust tail */}
          <path
            d="M 196 48 Q 124 38 14 22 Q 112 52 196 52 Z"
            fill={`url(#${gradIdDust})`}
          />

          {/* Straight sharp blue ion tail */}
          <path
            d="M 198 44 L 0 47 L 0 51 L 198 53 Z"
            fill={`url(#${gradIdIon})`}
          />

          {/* Subtle inner plasma spine */}
          <line
            x1="196"
            y1="48.5"
            x2="52"
            y2="48.5"
            stroke="#e8f9ff"
            strokeOpacity="0.65"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Sparkle dust debris specks in tail */}
          <circle cx="154" cy="45" r="1.4" fill="#ffe7b0" opacity="0.85" />
          <circle cx="132" cy="41" r="1.1" fill="#ffffff" opacity="0.7" />
          <circle cx="110" cy="49" r="1.5" fill="#9be5ff" opacity="0.75" />
          <circle cx="88" cy="39" r="1" fill="#ffe7b0" opacity="0.6" />
          <circle cx="68" cy="46" r="1.2" fill="#9be5ff" opacity="0.55" />

          {/* Glowing outer coma */}
          <circle cx="196" cy="48" r="24" fill={`url(#${gradIdCore})`} />

          {/* Inner bright icy-rocky nucleus */}
          <circle cx="196" cy="48" r="9.5" fill="#fffaf0" />
          <ellipse cx="195" cy="46.5" rx="4.2" ry="3.2" fill="#ffffff" />
          <circle cx="199" cy="50" r="1.8" fill="#d9c6a3" opacity="0.55" />
        </svg>
      </div>
    </button>
  );
}
