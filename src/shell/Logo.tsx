import mark from './logo-mark.json'

/** The "masked grid" mark, for the desktop sidebar; scripts/icons.mjs draws the favicon from the same shapes. */
export function Logo() {
  const { size, tileRadius, rects, path } = mark
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${size} ${size}`}
      className="size-8 shrink-0"
    >
      <rect width={size} height={size} rx={tileRadius} className="fill-accent" />
      <g className="fill-on-accent">
        {rects.map(([x, y, width, height, rx]) => (
          <rect key={`${x},${y}`} x={x} y={y} width={width} height={height} rx={rx} />
        ))}
        <path d={path} />
      </g>
    </svg>
  )
}

/**
 * The owner's illustration, the same file as the 192px app icon, which the service worker
 * already keeps for offline use. Decorative: the app's name is always written next to it.
 */
export function Illustration({ size, className = '' }: { size: number; className?: string }) {
  return (
    <img
      src="/icon-192.png"
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={`shrink-0 ${className}`}
    />
  )
}
