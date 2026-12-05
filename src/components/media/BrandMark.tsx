/**
 * The Abele mark: a side-on snare drum with a stick across the head. Original
 * artwork (also public/icons/icon.svg). Kept as drawn art on purpose: the
 * Pexels licence doesn't allow photos to be used as a logo.
 */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={className} role="img" aria-label="Abele Drums Coach">
      <rect width="512" height="512" rx="112" fill="#17191E" />
      <path d="M84 236 L84 372 A172 50 0 0 0 428 372 L428 236 Z" fill="#D4A94F" />
      <path d="M84 352 A172 50 0 0 0 428 352 L428 372 A172 50 0 0 1 84 372 Z" fill="#A87B2C" />
      {[128, 192, 256, 320, 384].map((x) => (
        <g key={x} fill="#17191E">
          <rect x={x - 4.5} y={268} width={9} height={110} rx={4.5} />
          <rect x={x - 11} y={306} width={22} height={34} rx={8} />
        </g>
      ))}
      <ellipse cx="256" cy="236" rx="172" ry="50" fill="#A87B2C" />
      <ellipse cx="256" cy="233" rx="158" ry="40" fill="#F4F1EA" />
      <line x1="446" y1="86" x2="262" y2="214" stroke="#E2B86B" strokeWidth="18" strokeLinecap="round" />
      <ellipse cx="256" cy="219" rx="15" ry="11" fill="#E2B86B" transform="rotate(-34 256 219)" />
    </svg>
  );
}
