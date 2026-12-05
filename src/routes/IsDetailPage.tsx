import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { enUS, tr as trLocale } from 'date-fns/locale'
import { db } from '../lib/db/dexie'
import { QuoteBreakdownView } from '../components/QuoteBreakdownView'
import {
  cancelJob,
  completeJob,
  failJob,
  markJobDelivered,
  reorderJob,
  startJob,
} from '../lib/jobs'
import { id, nowIso } from '../lib/id'
import type { PaymentStatus } from '../types'
import { pushReminder } from '../lib/notifications'
import { useI18n } from '../i18n/I18nProvider'
import { checklistLabel } from '../lib/checklistI18n'

export function IsDetailPage() {
  const { t, locale } = useI18n()
  const dateLocale = locale === 'tr' ? trLocale : enUS
  const { id: jobId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [failNote, setFailNote] = useState('')
  const [flash, setFlash] = useState(
    () => (location.state as { flash?: string } | null)?.flash === 'created',
  )

  const job = useLiveQuery(async () => (jobId ? db.jobs.get(jobId) : undefined), [jobId])
  const plates = useLiveQuery(
    async () =>
      jobId
        ? (await db.jobPlates.where('jobId').equals(jobId).toArray()).sort(
            (a, b) => a.index - b.index,
          )
        : [],
    [jobId],
  )
  const photos = useLiveQuery(
    async () => (jobId ? db.jobPhotos.where('jobId').equals(jobId).toArray() : []),
    [jobId],
  )
  const customer = useLiveQuery(
    async () => (job?.customerId ? db.customers.get(job.customerId) : undefined),
    [job?.customerId],
  )

  if (!job) {
    return <p className="text-sm text-ink/60">{t('loading')}</p>
  }

  async function onStart() {
    setError(null)
    try {
      await startJob(job!.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function onPhoto(file: File, kind: 'finish' | 'fail') {
    const dataUrl = await compressImage(file)
    await db.jobPhotos.add({
      id: id(),
      jobId: job!.id,
      workshopId: job!.workshopId,
      kind,
      dataUrl,
      createdAt: nowIso(),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-moss">{job.title}</h2>
          <p className="text-sm text-ink/60">
            {job.status} · {job.payment} · {job.delivery}
          </p>
        </div>
        <Link to="/isler" className="text-sm text-leaf">
          {t('list')}
        </Link>
      </div>

      {flash && (
        <button
          type="button"
          className="chip"
          onClick={() => setFlash(false)}
          aria-label={t('quoteJobCreated')}
        >
          {t('quoteJobCreated')} ×
        </button>
      )}
      {error && <p className="chip danger">{error}</p>}
      {job.quoteSnapshot.belowFloor && (
        <p className="chip warn">{t('jobMinPriceWarn')}</p>
      )}
      {job.customerId && (
        <p className="text-sm">
          <Link className="font-semibold text-leaf" to={`/musteriler/${job.customerId}`}>
            {customer?.name ?? t('customersTitle')}
          </Link>
        </p>
      )}

      <QuoteBreakdownView quote={job.quoteSnapshot} />

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">{t('jobPayment')}</h3>
        <select
          value={job.payment}
          onChange={(e) =>
            void db.jobs.update(job.id, {
              payment: e.target.value as PaymentStatus,
              updatedAt: nowIso(),
            })
          }
        >
          <option value="unpaid">{t('jobUnpaid')}</option>
          <option value="deposit">{t('jobDeposit')}</option>
          <option value="paid">{t('jobPaid')}</option>
        </select>
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            void pushReminder({
              workshopId: job.workshopId,
              kind: 'message_customer',
              title: t('jobNudgeCustomer'),
              body: job.title,
              dueAt: nowIso(),
              refId: job.id,
            })
          }
        >
          {t('jobNudgeCustomer')}
        </button>
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-moss">{t('jobPlatePlan')}</h3>
        <div className="space-y-2">
          {(plates ?? []).map((p) => (
            <div key={p.id} className="card-panel p-3">
              <div className="font-semibold">
                {p.name} · {p.hours}
                {t('hoursShort')}
              </div>
              <div className="text-xs text-ink/60">
                {p.scheduledStart
                  ? format(parseISO(p.scheduledStart), 'd MMM HH:mm', { locale: dateLocale })
                  : '—'}{' '}
                →{' '}
                {p.scheduledEnd
                  ? format(parseISO(p.scheduledEnd), 'HH:mm', { locale: dateLocale })
                  : '—'}
              </div>
              <ul className="mt-2 space-y-1">
                {p.checklist.map((c, idx) => (
                  <li key={c.id}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={(e) => {
                          const checklist = [...p.checklist]
                          checklist[idx] = { ...c, done: e.target.checked }
                          void db.jobPlates.update(p.id, { checklist })
                        }}
                      />
                      {checklistLabel(c.id, c.label, t)}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold text-moss">{t('jobPhotos')}</h3>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onPhoto(f, job.status === 'failed' ? 'fail' : 'finish')
          }}
        />
        <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
          {t('jobAddPhoto')}
        </button>
        <div className="grid grid-cols-3 gap-2">
          {(photos ?? []).map((ph) => (
            <img
              key={ph.id}
              src={ph.dataUrl}
              alt=""
              className="aspect-square rounded-xl object-cover"
            />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        {job.status === 'queued' && (
          <button type="button" className="btn-primary col-span-2" onClick={() => void onStart()}>
            {t('jobStart')}
          </button>
        )}
        {job.status === 'printing' && (
          <>
            <button type="button" className="btn-primary" onClick={() => void completeJob(job.id)}>
              {t('jobComplete')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void failJob(job.id, failNote)}
            >
              {t('jobFail')}
            </button>
            <input
              className="col-span-2"
              placeholder={t('jobFailNote')}
              value={failNote}
              onChange={(e) => setFailNote(e.target.value)}
            />
          </>
        )}
        {(job.status === 'done' || job.status === 'delivered') && (
          <button
            type="button"
            className="btn-primary col-span-2"
            onClick={async () => {
              const { job: next } = await reorderJob(job.id)
              navigate(`/isler/${next.id}`, { state: { flash: 'created' } })
            }}
          >
            {t('jobReorder')}
          </button>
        )}
        {job.status === 'done' && (
          <button
            type="button"
            className="btn-secondary col-span-2"
            onClick={() => void markJobDelivered(job.id)}
          >
            {t('jobMarkDelivered')}
          </button>
        )}
        <button
          type="button"
          className="btn-secondary col-span-2 text-clay"
          onClick={async () => {
            await cancelJob(job.id)
            navigate('/isler')
          }}
        >
          {t('jobCancelDelete')}
        </button>
      </div>
    </div>
  )
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const max = 1280
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.72))
    }
    img.onerror = reject
    img.src = url
  })
}
