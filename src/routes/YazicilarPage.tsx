import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useProfile } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'
import {
  addPrinter,
  ensurePrimaryPrinter,
  listPrinters,
  setPrimaryPrinter,
} from '../lib/printers'
import { db } from '../lib/db/dexie'
import { nowIso } from '../lib/id'
import type { PrinterBambuLan } from '../types'
import { loadBambuPrefs, saveBambuPrefs } from '../lib/bambu/prefs'
import { EmptyState } from '../components/EmptyState'

export function YazicilarPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const printers = useLiveQuery(async () => {
    if (!profile) return []
    await ensurePrimaryPrinter(profile.workshopId)
    return listPrinters(profile.workshopId)
  }, [profile?.workshopId])

  const [name, setName] = useState('')
  const [model, setModel] = useState('Bambu Lab A1 Combo')

  async function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    await addPrinter({ workshopId: profile.workshopId, name, model })
    setName('')
  }

  async function saveBambu(printerId: string, bambu: PrinterBambuLan | null) {
    await db.printers.update(printerId, { bambu, updatedAt: nowIso() })
    const p = await db.printers.get(printerId)
    if (p?.isPrimary && bambu) {
      saveBambuPrefs({
        ...loadBambuPrefs(),
        host: bambu.host,
        accessCode: bambu.accessCode,
        serial: bambu.serial,
      })
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-moss">{t('printersTitle')}</h2>
        <p className="text-sm text-ink/60">{t('printersHint')}</p>
      </div>

      <div className="space-y-2">
        {(printers ?? []).length === 0 && (
          <EmptyState
            title={t('printersTitle')}
            body={t('emptyPrintersBody')}
            ctaLabel={t('emptyPrintersCta')}
            onCta={() =>
              document.getElementById('printers-add')?.scrollIntoView({ behavior: 'smooth' })
            }
          />
        )}
        {(printers ?? []).map((p) => (
          <PrinterCard
            key={p.id}
            printer={p}
            onPrimary={() =>
              profile && void setPrimaryPrinter(profile.workshopId, p.id)
            }
            onSaveBambu={(b) => void saveBambu(p.id, b)}
            onArchive={() =>
              void db.printers.update(p.id, {
                archivedAt: nowIso(),
                updatedAt: nowIso(),
              })
            }
          />
        ))}
      </div>

      <form id="printers-add" className="card-panel space-y-2 p-4" onSubmit={onAdd}>
        <h3 className="font-semibold">{t('printersAdd')}</h3>
        <div className="field">
          <label>{t('printersName')}</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label>{t('printersModel')}</label>
          <input value={model} onChange={(e) => setModel(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary">
          {t('save')}
        </button>
      </form>
    </div>
  )
}

function PrinterCard({
  printer,
  onPrimary,
  onSaveBambu,
  onArchive,
}: {
  printer: {
    id: string
    name: string
    model?: string
    isPrimary: boolean
    bambu?: PrinterBambuLan | null
  }
  onPrimary: () => void
  onSaveBambu: (b: PrinterBambuLan | null) => void
  onArchive: () => void
}) {
  const { t } = useI18n()
  const [host, setHost] = useState(printer.bambu?.host ?? '')
  const [code, setCode] = useState(printer.bambu?.accessCode ?? '')
  const [serial, setSerial] = useState(printer.bambu?.serial ?? '')

  return (
    <div className="card-panel space-y-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{printer.name}</div>
          <div className="text-xs text-ink/60">{printer.model}</div>
        </div>
        {printer.isPrimary && <span className="chip">{t('printersPrimary')}</span>}
      </div>
      {!printer.isPrimary && (
        <button type="button" className="btn-secondary !py-2 text-sm" onClick={onPrimary}>
          {t('printersMakePrimary')}
        </button>
      )}
      <div className="field !mb-0">
        <label>{t('bambuHost')}</label>
        <input value={host} onChange={(e) => setHost(e.target.value)} />
      </div>
      <div className="field !mb-0">
        <label>{t('bambuAccessCode')}</label>
        <input value={code} onChange={(e) => setCode(e.target.value)} />
      </div>
      <div className="field !mb-0">
        <label>{t('bambuSerial')}</label>
        <input value={serial} onChange={(e) => setSerial(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn-primary !py-2 text-sm"
          onClick={() =>
            onSaveBambu(
              host && code && serial
                ? { host: host.trim(), accessCode: code.trim(), serial: serial.trim() }
                : null,
            )
          }
        >
          {t('save')}
        </button>
        <button type="button" className="btn-secondary !py-2 text-sm" onClick={onArchive}>
          {t('delete')}
        </button>
      </div>
    </div>
  )
}
