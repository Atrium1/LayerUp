import type { TemplatePlate } from '../types'
import { formatTry, sumPlateGrams } from '../lib/costing'

type Props = {
  plates: TemplatePlate[]
  amsWastePct: number
  failureBufferPct: number
}

export function PlateSummaryTable({ plates, amsWastePct, failureBufferPct }: Props) {
  const mult = (1 + amsWastePct) * (1 + failureBufferPct)

  return (
    <div className="card-panel overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h3 className="font-semibold text-moss">Plate özeti</h3>
        <p className="text-xs text-ink/60">Slicer verisi · fiyat stoktan</p>
      </div>
      <div className="divide-y divide-line">
        {plates.map((p, i) => {
          const net = sumPlateGrams(p.grams)
          const billed = net * mult
          const filCost = p.grams.reduce((s, g) => {
            const perKg = g.costPerKg ?? 0
            return s + ((g.grams * mult) / 1000) * perKg
          }, 0)
          const colors = p.grams
            .map((g) => `${g.color} ${g.grams}g`)
            .join(' · ')
          return (
            <div key={i} className="px-4 py-3 text-sm">
              <div className="flex justify-between gap-2 font-semibold">
                <span>{p.name || `Plate ${i + 1}`}</span>
                <span>{p.hours}s</span>
              </div>
              <p className="mt-1 text-xs text-ink/70">{colors || '—'}</p>
              <div className="mt-1 flex justify-between text-xs text-ink/60">
                <span>
                  {net.toFixed(0)} g net · ~{billed.toFixed(0)} g fire’li
                </span>
                <span>{formatTry(filCost)}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex justify-between border-t border-line bg-mint/30 px-4 py-3 text-sm font-semibold">
        <span>
          Toplam {plates.length} plate ·{' '}
          {plates.reduce((s, p) => s + p.hours, 0).toFixed(1)}s ·{' '}
          {plates.reduce((s, p) => s + sumPlateGrams(p.grams), 0).toFixed(0)} g
        </span>
      </div>
    </div>
  )
}
