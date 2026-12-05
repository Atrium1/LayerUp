import type { QuoteBreakdown } from '../types'
import { formatTry } from '../lib/costing'

export function QuoteBreakdownView({ quote }: { quote: QuoteBreakdown }) {
  return (
    <div className="card-panel space-y-3 p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
            Teklif
          </p>
          <p className="text-3xl font-bold text-moss">{formatTry(quote.finalQuote)}</p>
        </div>
        <div className="text-right text-sm text-ink/70">
          <div>{quote.printHours.toFixed(1)} saat</div>
          <div>{quote.filamentBillG.toFixed(0)} g filament</div>
        </div>
      </div>
      {quote.belowFloor && (
        <p className="chip warn">Minimum fiyatın altında ({formatTry(quote.minPriceFloor)})</p>
      )}
      {quote.rushApplied && (
        <p className="chip">Ekspres +%{Math.round(quote.rushPct * 100)}</p>
      )}
      <ul className="space-y-1.5 text-sm">
        {quote.lines.map((l) => (
          <li key={l.label} className="flex justify-between gap-2">
            <span className="text-ink/70">{l.label}</span>
            <span className="font-medium">{formatTry(l.amount)}</span>
          </li>
        ))}
        <li className="flex justify-between border-t border-line pt-2 font-semibold">
          <span>Maliyet</span>
          <span>{formatTry(quote.baseCost)}</span>
        </li>
      </ul>
    </div>
  )
}
