import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { formatTry } from '../lib/costing'
import { calculateQuote } from '../lib/costing'
import { useLiveCost } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'

export function UrunlerPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const settings = useLiveCost(profile?.workshopId)
  const templates = useLiveQuery(
    async () =>
      profile
        ? db.templates
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((t) => !t.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-moss">{t('productsTitle')}</h2>
          <p className="text-sm text-ink/60">{t('productsHint')}</p>
        </div>
        <Link to="/urunler/yeni" className="btn-primary !w-auto px-4 py-2 text-sm">
          {t('new')}
        </Link>
      </div>

      <div className="space-y-2">
        {(templates ?? []).length === 0 && (
          <p className="card-panel p-4 text-sm text-ink/60">{t('productsEmpty')}</p>
        )}
        {(templates ?? []).map((t) => {
          const quote =
            settings &&
            calculateQuote({
              plates: t.plates,
              amsWastePct: t.amsWastePct,
              packagingCost: t.packagingCost,
              laborMinutes: t.laborMinutes,
              marginPct: t.marginOverride ?? settings.defaultMarginPct,
              settings,
            })
          return (
            <Link key={t.id} to={`/urunler/${t.id}`} className="card-panel block p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-xs text-ink/60">
                    {t.plates.length} plate ·{' '}
                    {t.plates.reduce((s, p) => s + p.hours, 0).toFixed(1)} saat
                    {t.isCatalogVisible ? ' · katalogda' : ''}
                  </div>
                </div>
                {quote && (
                  <div className="text-sm font-bold text-moss">{formatTry(quote.finalQuote)}</div>
                )}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
