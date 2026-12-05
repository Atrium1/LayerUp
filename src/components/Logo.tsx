type Props = {
  className?: string
  size?: number
  withWordmark?: boolean
  'aria-label'?: string
}

/** LayerUp mark — stacked print layers rising up */
export function LogoMark({ className = '', size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="64" height="64" rx="14" fill="#0f3d2e" />
      <path d="M12 44h40l-6 6H18l-6-6z" fill="#7fb89a" />
      <path d="M16 34h32l-4 6H20l-4-6z" fill="#c8e6d8" />
      <path d="M20 24h24l-4 6H24l-4-6z" fill="#eef6f1" />
      <path d="M24 14h16l-4 6H28l-4-6z" fill="#c45c26" />
      <path d="M32 8l4 4h-8l4-4z" fill="#c45c26" />
    </svg>
  )
}

export function Logo({
  className = '',
  size = 28,
  withWordmark = true,
  'aria-label': ariaLabel,
}: Props) {
  return (
    <div
      className={`flex items-center gap-2 ${className}`}
      aria-label={ariaLabel ?? (withWordmark ? undefined : 'LayerUp')}
      role={ariaLabel || !withWordmark ? 'img' : undefined}
    >
      <LogoMark size={size} />
      {withWordmark && (
        <span className="font-display text-xl font-bold tracking-tight text-moss">
          LayerUp
        </span>
      )}
    </div>
  )
}
