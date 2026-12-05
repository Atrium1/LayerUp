import { useEffect, useState } from 'react'
import { useProfile } from '../hooks/useWorkshop'
import {
  failureRateMonth,
  filamentMonthStats,
  monthlyProfit,
  topTemplatesByProfit,
  weeklyProfit,
  type FailureRateStats,
  type FilamentMonthStats,
  type ProfitSummary,
  type TopTemplateRow,
} from '../lib/profit'
import { formatTry } from '../lib/costing'
import { useI18n } from '../i18n/I18nProvider'

function SummaryCard({ title, data }: { title: string; data?: ProfitSummary }) {
  const { t } = useI18n()
  if (!data) return null
  const max = Math.max(
    data.revenue,
    data.filamentCost + data.electricityCost + data.laborCost,
    1,
  )
  return (
    <section className="card-panel space-y-3 p-4">
      <h3 className="font-semibold text-moss break-words">{title}</h3>
      <p className="text-3xl font-bold">{formatTry(data.profit)}</p>
      <p className="text-xs text-ink/60">
        {data.jobCount} {t('profitJobs')} {formatTry(data.revenue)}
      </p>
      <Bar label={t('profitFilament')} value={data.filamentCost} max={max} />
      <Bar label={t('profitElectricity')} value={data.electricityCost} max={max} />
      <Bar label={t('profitLabor')} value={data.laborCost} max={max} />
      <Bar label={t('profitOverhead')} value={data.overheadCost} max={max} />
      <Bar label={t('profitWaste')} value={data.failureWasteValue} max={max} warn />
    </section>
  )
}

function Bar({
  label,
  value,
  max,
  warn,
}: {
  label: string
  value: number
  max: number
  warn?: boolean
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span>{label}</span>
        <span>{formatTry(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-mint/60">
        <div
          className={`h-2 rounded-full ${warn ? 'bg-clay' : 'bg-leaf'}`}
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  )
}

export function KarPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const [week, setWeek] = useState<ProfitSummary>()
  const [month, setMonth] = useState<ProfitSummary>()
  const [filament, setFilament] = useState<FilamentMonthStats>()
  const [top, setTop] = useState<TopTemplateRow[]>([])
  const [failure, setFailure] = useState<FailureRateStats>()

  useEffect(() => {
    if (!profile) return
    void weeklyProfit(profile.workshopId).then(setWeek)
    void monthlyProfit(profile.workshopId).then(setMonth)
    void filamentMonthStats(profile.workshopId).then(setFilament)
    void topTemplatesByProfit(profile.workshopId).then(setTop)
    void failureRateMonth(profile.workshopId).then(setFailure)
  }, [profile])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss break-words">{t('profitTitle')}</h2>
      <SummaryCard title={t('profitWeek')} data={week} />
      <SummaryCard title={t('profitMonth')} data={month} />

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold text-moss">{t('reportsFilament')}</h3>
        {filament ? (
          <>
            <p className="text-2xl font-bold">
              {filament.filamentBillG.toFixed(0)}{' '}
              <span className="text-sm font-semibold text-ink/60">
                {t('reportsFilamentG')}
              </span>
            </p>
            <p className="text-sm text-ink/70">{formatTry(filament.filamentCost)}</p>
          </>
        ) : (
          <p className="text-sm text-ink/60">{t('reportsNoData')}</p>
        )}
      </section>

      <section className="card-panel space-y-3 p-4">
        <h3 className="font-semibold text-moss">{t('reportsTopProducts')}</h3>
        {top.length === 0 && (
          <p className="text-sm text-ink/60">{t('reportsNoData')}</p>
        )}
        {top.map((row) => {
          const max = Math.max(...top.map((x) => x.profit), 1)
          return (
            <div key={row.templateId}>
              <div className="mb-1 flex justify-between gap-2 text-xs">
                <span className="break-words font-semibold">
                  {row.name} · {row.jobCount}
                </span>
                <span>{formatTry(row.profit)}</span>
              </div>
              <div className="h-2 rounded-full bg-mint/60">
                <div
                  className="h-2 rounded-full bg-leaf"
                  style={{ width: `${Math.min(100, (row.profit / max) * 100)}%` }}
                />
              </div>
            </div>
          )
        })}
      </section>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold text-moss">{t('reportsFailureRate')}</h3>
        {failure && failure.finished > 0 ? (
          <>
            <p className="text-2xl font-bold">
              {(failure.rate * 100).toFixed(0)}%
            </p>
            <p className="text-xs text-ink/60">
              {failure.failed} / {failure.finished}
            </p>
            <Bar
              label={t('profitWaste')}
              value={failure.wasteValue}
              max={Math.max(failure.wasteValue, 1)}
              warn
            />
          </>
        ) : (
          <p className="text-sm text-ink/60">{t('reportsNoData')}</p>
        )}
      </section>
    </div>
  )
}
