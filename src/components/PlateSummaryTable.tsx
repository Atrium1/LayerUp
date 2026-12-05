import type { TemplatePlate } from '../types'
import { formatTry, sumPlateGrams } from '../lib/costing'
import { useI18n } from '../i18n/I18nProvider'

type Props = {
  plates: TemplatePlate[]
  amsWastePct: number
  failureBufferPct: number
}

export function PlateSummaryTable({ plates, amsWastePct, failureBufferPct }: Props) {
  const { t } = useI18n()
  const mult = (1 + amsWastePct) * (1 + failureBufferPct)

  return (
    <div className="card-panel overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h3 className="font-semibold text-moss">{t('plateSummary')}</h3>
        <p className="text-xs text-ink/60">{t('plateSummaryHint')}</p>
      </div>
      <div className="divide-y divide-line">
        {plates.map((p, i) => {
          const net = sumPlateGrams(p.grams)
          const billed = net * mult
          const filCost = p.grams.reduce((s, g) => {
            const perKg = g.costPerKg ?? 0
            return s + ((g.grams * mult) / 1000) * perKg
          }, 0)
          const colors = p.grams.map((g) => `${g.color} ${g.grams}g`).join(' · ')
          return (
            <div key={i} className="px-4 py-3 text-sm">
              <div className="flex justify-between gap-2 font-semibold">
                <span>{p.name || `Plate ${i + 1}`}</span>
                <span>
                  {p.hours}
                  {t('hoursShort')}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink/70">{colors || '—'}</p>
              <div className="mt-1 flex justify-between text-xs text-ink/60">
                <span>
                  {t('plateNetWaste', {
                    net: net.toFixed(0),
                    billed: billed.toFixed(0),
                  })}
                </span>
                <span>{formatTry(filCost)}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex justify-between border-t border-line bg-mint/30 px-4 py-3 text-sm font-semibold">
        <span>
          {t('plateTotalRow', {
            count: plates.length,
            hours: plates.reduce((s, p) => s + p.hours, 0).toFixed(1),
            grams: plates.reduce((s, p) => s + sumPlateGrams(p.grams), 0).toFixed(0),
          })}
        </span>
      </div>
    </div>
  )
}
