import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO, addDays, isBefore } from 'date-fns'
import { enUS, tr as trLocale } from 'date-fns/locale'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { id, nowIso } from '../lib/id'
import type { VisitCadence } from '../types'
import { applyStockMovement } from '../lib/stock'
import { pushReminder } from '../lib/notifications'
import { useI18n } from '../i18n/I18nProvider'

function nextDue(last: string | null | undefined, cadence: VisitCadence): Date {
  const base = last ? parseISO(last) : new Date(0)
  if (cadence === 'weekly') return addDays(base, 7)
  if (cadence === 'monthly') return addDays(base, 30)
  return addDays(base, 14)
}

export function IsyerleriPage() {
  const { t, locale } = useI18n()
  const dateLocale = locale === 'tr' ? trLocale : enUS
  const { profile } = useProfile()
  const places = useLiveQuery(
    async () =>
      profile
        ? db.workplaces
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((w) => !w.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )
  const spools = useLiveQuery(
    async () =>
      profile
        ? db.spools
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((s) => !s.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [cadence, setCadence] = useState<VisitCadence>('weekly')
  const [supplies, setSupplies] = useState('PLA, PETG')

  const dueSoon = (places ?? []).filter((p) =>
    isBefore(nextDue(p.lastContactAt, p.cadence), addDays(new Date(), 7)),
  )

  async function addPlace(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    await db.workplaces.add({
      id: id(),
      workshopId: profile.workshopId,
      name,
      phone,
      address,
      cadence,
      suppliesNotes: supplies,
      lastContactAt: null,
      updatedAt: nowIso(),
    })
    setName('')
  }

  const cadenceLabel = (c: VisitCadence) => {
    if (c === 'weekly') return t('workplacesWeekly')
    if (c === 'monthly') return t('workplacesMonthly')
    return t('workplacesAsNeeded')
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">{t('workplacesTitle')}</h2>
      <p className="text-sm text-ink/60">{t('workplacesHint')}</p>

      {dueSoon.length > 0 && (
        <section className="card-panel p-4">
          <h3 className="font-semibold text-clay">{t('workplacesThisWeek')}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {dueSoon.map((p) => (
              <li key={p.id}>
                {p.name}
                {p.phone ? ` · ${p.phone}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-2">
        {(places ?? []).map((p) => (
          <div key={p.id} className="card-panel space-y-2 p-4">
            <div className="font-semibold">{p.name}</div>
            <div className="text-xs text-ink/60">
              {cadenceLabel(p.cadence)} · {p.suppliesNotes}
              {p.lastContactAt
                ? `${t('workplacesLast')} ${format(parseISO(p.lastContactAt), 'd MMM', { locale: dateLocale })}`
                : t('workplacesNoneYet')}
            </div>
            {p.phone && (
              <a className="text-sm font-semibold text-leaf" href={`tel:${p.phone}`}>
                {t('workplacesCall')}
              </a>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn-secondary !py-2 text-xs"
                onClick={async () => {
                  await db.workplaces.update(p.id, {
                    lastContactAt: nowIso(),
                    updatedAt: nowIso(),
                  })
                }}
              >
                {t('workplacesVisited')}
              </button>
              <button
                type="button"
                className="btn-secondary !py-2 text-xs"
                onClick={() =>
                  profile &&
                  void pushReminder({
                    workshopId: profile.workshopId,
                    kind: 'workplace_visit',
                    title: `${t('workplacesRemind')}: ${p.name}`,
                    body: p.suppliesNotes ?? '',
                    dueAt: nowIso(),
                    refId: p.id,
                  })
                }
              >
                {t('workplacesRemind')}
              </button>
            </div>
            {(spools ?? [])[0] && (
              <button
                type="button"
                className="btn-primary !py-2 text-xs"
                onClick={() =>
                  profile &&
                  void applyStockMovement({
                    workshopId: profile.workshopId,
                    spoolId: spools![0].id,
                    deltaGrams: 1000,
                    reason: 'purchase',
                    note: `${p.name}`,
                  })
                }
              >
                {t('workplacesBuy')}
              </button>
            )}
          </div>
        ))}
      </div>

      <form className="card-panel space-y-2 p-4" onSubmit={addPlace}>
        <h3 className="font-semibold">{t('workplacesNew')}</h3>
        <div className="field">
          <label>{t('workplacesName')}</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label>{t('workplacesPhone')}</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('workplacesAddress')}</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('workplacesCadence')}</label>
          <select
            value={cadence}
            onChange={(e) => setCadence(e.target.value as VisitCadence)}
          >
            <option value="weekly">{t('workplacesWeekly')}</option>
            <option value="monthly">{t('workplacesMonthly')}</option>
            <option value="as_needed">{t('workplacesAsNeeded')}</option>
          </select>
        </div>
        <div className="field">
          <label>{t('workplacesSupplies')}</label>
          <input value={supplies} onChange={(e) => setSupplies(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary">
          {t('save')}
        </button>
      </form>
    </div>
  )
}
