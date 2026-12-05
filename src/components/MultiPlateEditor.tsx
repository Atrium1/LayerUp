import type { FilamentSpool, PlateGramLine, TemplatePlate } from '../types'
import { spoolLabel } from '../lib/stockPricing'
import { useI18n } from '../i18n/I18nProvider'

type Props = {
  plates: TemplatePlate[]
  spools: FilamentSpool[]
  onChange: (plates: TemplatePlate[]) => void
}

function emptyGram(spools: FilamentSpool[]): PlateGramLine {
  const first = spools[0]
  if (first) {
    return {
      material: first.material,
      color: first.color,
      grams: 50,
      spoolId: first.id,
      costPerKg: first.costPerKg,
    }
  }
  return { material: 'PLA', color: 'Black', grams: 50 }
}

export function emptyPlate(index: number, spools: FilamentSpool[]): TemplatePlate {
  return {
    name: `Plate ${index + 1}`,
    hours: 3,
    grams: [emptyGram(spools)],
  }
}

export function MultiPlateEditor({ plates, spools, onChange }: Props) {
  const { t } = useI18n()

  function updatePlate(i: number, patch: Partial<TemplatePlate>) {
    const next = plates.map((p, idx) => (idx === i ? { ...p, ...patch } : p))
    onChange(next)
  }

  function updateGram(plateIdx: number, gramIdx: number, patch: Partial<PlateGramLine>) {
    const plate = plates[plateIdx]
    const grams = plate.grams.map((g, gi) => (gi === gramIdx ? { ...g, ...patch } : g))
    updatePlate(plateIdx, { grams })
  }

  function selectSpool(plateIdx: number, gramIdx: number, spoolId: string) {
    const spool = spools.find((s) => s.id === spoolId)
    if (!spool) return
    updateGram(plateIdx, gramIdx, {
      spoolId: spool.id,
      material: spool.material,
      color: spool.color,
      costPerKg: spool.costPerKg,
    })
  }

  return (
    <div className="space-y-3">
      {plates.map((plate, pi) => {
        const plateGrams = plate.grams.reduce((s, g) => s + (g.grams || 0), 0)
        return (
          <section key={pi} className="card-panel space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-moss">
                {plate.name || `Plate ${pi + 1}`}
              </h3>
              {plates.length > 1 && (
                <button
                  type="button"
                  className="text-xs font-semibold text-clay"
                  onClick={() => onChange(plates.filter((_, i) => i !== pi))}
                >
                  {t('plateRemove')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="field !mb-0">
                <label>{t('plateName')}</label>
                <input
                  value={plate.name}
                  onChange={(e) => updatePlate(pi, { name: e.target.value })}
                  placeholder={`Plate ${pi + 1}`}
                />
              </div>
              <div className="field !mb-0">
                <label>{t('plateHours')}</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={plate.hours}
                  onChange={(e) => updatePlate(pi, { hours: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
                {t('plateFilamentStock')}
              </p>
              {plate.grams.map((g, gi) => (
                <div
                  key={gi}
                  className="space-y-2 rounded-xl border border-line bg-[var(--app-panel)]/70 p-3"
                >
                  <div className="field !mb-0">
                    <label>{t('plateFilamentStock')}</label>
                    {spools.length === 0 ? (
                      <p className="text-sm text-clay">{t('plateNoFilament')}</p>
                    ) : (
                      <select
                        value={g.spoolId ?? ''}
                        onChange={(e) => selectSpool(pi, gi, e.target.value)}
                      >
                        <option value="">{t('quoteSelect')}</option>
                        {spools.map((s) => (
                          <option key={s.id} value={s.id}>
                            {spoolLabel(s)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                    <div className="field !mb-0">
                      <label>{t('stockGrams')}</label>
                      <input
                        type="number"
                        min={0}
                        value={g.grams}
                        onChange={(e) =>
                          updateGram(pi, gi, { grams: Number(e.target.value) })
                        }
                      />
                    </div>
                    {plate.grams.length > 1 && (
                      <button
                        type="button"
                        className="btn-secondary !w-auto !py-2 text-xs"
                        onClick={() =>
                          updatePlate(pi, {
                            grams: plate.grams.filter((_, i) => i !== gi),
                          })
                        }
                      >
                        {t('plateRemoveColor')}
                      </button>
                    )}
                  </div>
                  {g.costPerKg != null && (
                    <p className="text-xs text-ink/60">
                      {[spools.find((s) => s.id === g.spoolId)?.brand, g.material, g.color]
                        .filter(Boolean)
                        .join(' · ')}{' '}
                      · {g.costPerKg} ₺/kg {t('fromStock')}
                    </p>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn-secondary !py-2 text-sm"
                onClick={() =>
                  updatePlate(pi, { grams: [...plate.grams, emptyGram(spools)] })
                }
              >
                {t('plateAddColor')}
              </button>
            </div>

            <p className="text-xs text-ink/50">
              {t('plateThis')} {plate.hours}
              {t('hoursShort')} · {plateGrams.toFixed(0)} {t('gramsShort')}
            </p>
          </section>
        )
      })}

      <button
        type="button"
        className="btn-secondary"
        onClick={() => onChange([...plates, emptyPlate(plates.length, spools)])}
      >
        {t('plateAdd')}
      </button>
    </div>
  )
}
