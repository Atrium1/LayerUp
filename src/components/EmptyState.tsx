import { Link } from 'react-router-dom'

export function EmptyState({
  title,
  body,
  ctaTo,
  ctaLabel,
  onCta,
}: {
  title: string
  body?: string
  ctaTo?: string
  ctaLabel?: string
  onCta?: () => void
}) {
  return (
    <div className="card-panel space-y-3 p-5 text-center">
      <p className="font-semibold text-moss break-words">{title}</p>
      {body && <p className="text-sm text-ink/60 break-words">{body}</p>}
      {ctaLabel && ctaTo && (
        <Link to={ctaTo} className="btn-primary inline-flex !w-auto min-h-11 items-center px-5">
          {ctaLabel}
        </Link>
      )}
      {ctaLabel && onCta && !ctaTo && (
        <button type="button" className="btn-primary !w-auto min-h-11 px-5" onClick={onCta}>
          {ctaLabel}
        </button>
      )}
    </div>
  )
}
