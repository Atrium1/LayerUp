import { useEffect, useState } from 'react'
import { useProfile } from '../hooks/useWorkshop'
import { monthlyProfit, weeklyProfit, type ProfitSummary } from '../lib/profit'
import { formatTry } from '../lib/costing'
import { useI18n } from '../i18n/I18nProvider'

function SummaryCard({ title, data }: { title: string; data?: ProfitSummary }) {
  const { t } = useI18n()
  if (!data) return null
  const max = Math.max(data.revenue, data.filamentCost + data.electricityCost + data.laborCost, 1)
  return (
    <section className="card-panel space-y-3 p-4">
      <h3 className="font-semibold text-moss">{title}</h3>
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

  useEffect(() => {
    if (!profile) return
    void weeklyProfit(profile.workshopId).then(setWeek)
    void monthlyProfit(profile.workshopId).then(setMonth)
  }, [profile])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">{t('profitTitle')}</h2>
      <SummaryCard title={t('profitWeek')} data={week} />
      <SummaryCard title={t('profitMonth')} data={month} />
    </div>
  )
}
