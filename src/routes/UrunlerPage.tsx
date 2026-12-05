import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { formatTry } from '../lib/costing'
import { calculateQuote } from '../lib/costing'
import { useLiveCost } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'
import { EmptyState } from '../components/EmptyState'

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
          <EmptyState
            title={t('productsTitle')}
            body={t('emptyProductsBody')}
            ctaTo="/urunler/yeni"
            ctaLabel={t('emptyProductsCta')}
          />
        )}
        {(templates ?? []).map((tpl) => {
          const quote =
            settings &&
            calculateQuote({
              plates: tpl.plates,
              amsWastePct: tpl.amsWastePct,
              packagingCost: tpl.packagingCost,
              laborMinutes: tpl.laborMinutes,
              marginPct: tpl.marginOverride ?? settings.defaultMarginPct,
              settings,
            })
          return (
            <Link key={tpl.id} to={`/urunler/${tpl.id}`} className="card-panel block p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold break-words">{tpl.name}</div>
                  <div className="text-xs text-ink/60">
                    {tpl.plates.length} plate ·{' '}
                    {tpl.plates.reduce((s, p) => s + p.hours, 0).toFixed(1)} saat
                    {tpl.isCatalogVisible ? ' · katalogda' : ''}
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
