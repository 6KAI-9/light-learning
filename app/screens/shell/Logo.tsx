// The Light Learning mark: a small lamp with three rays. It is our own drawing (docs/ASSETS.md).
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg className="ll-logo__mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="16" cy="14" r="8" className="ll-logo__glow" />
      <path d="M12 21h8v3a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" className="ll-logo__base" />
      <path d="M16 3v3M5.5 7.5l2.1 2.1M26.5 7.5l-2.1 2.1" className="ll-logo__rays" />
    </svg>
  );
}
