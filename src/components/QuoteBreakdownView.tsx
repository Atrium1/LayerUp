import type { QuoteBreakdown } from '../types'
import { formatTry } from '../lib/costing'
import { useI18n } from '../i18n/I18nProvider'
import type { EnMessages } from '../i18n/locales/en'

export function QuoteBreakdownView({ quote }: { quote: QuoteBreakdown }) {
  const { t } = useI18n()

  function lineLabel(label: string) {
    const key = label as keyof EnMessages
    try {
      return t(key)
    } catch {
      return label
    }
  }

  return (
    <div className="card-panel space-y-3 p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
            {t('quoteLabel')}
          </p>
          <p className="text-3xl font-bold text-moss">{formatTry(quote.finalQuote)}</p>
        </div>
        <div className="text-right text-sm text-ink/70">
          <div>
            {quote.printHours.toFixed(1)} {t('quoteHours')}
          </div>
          <div>
            {quote.filamentBillG.toFixed(0)} {t('gramsShort')} · {t('profitFilament')}
          </div>
        </div>
      </div>
      {quote.belowFloor && (
        <p className="chip warn">
          {t('quoteBelowMin')} ({formatTry(quote.minPriceFloor)})
        </p>
      )}
      {quote.rushApplied && (
        <p className="chip">
          {t('quoteRushChip')} +%{Math.round(quote.rushPct * 100)}
        </p>
      )}
      <ul className="space-y-1.5 text-sm">
        {quote.lines.map((l) => (
          <li key={l.label} className="flex justify-between gap-2">
            <span className="text-ink/70">{lineLabel(l.label)}</span>
            <span className="font-medium">{formatTry(l.amount)}</span>
          </li>
        ))}
        <li className="flex justify-between border-t border-line pt-2 font-semibold">
          <span>{t('costLineTotal')}</span>
          <span>{formatTry(quote.baseCost)}</span>
        </li>
      </ul>
    </div>
  )
}
