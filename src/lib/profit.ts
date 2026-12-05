import { endOfMonth, endOfWeek, startOfMonth, startOfWeek, isWithinInterval } from 'date-fns'
import { db } from './db/dexie'

export interface ProfitSummary {
  revenue: number
  filamentCost: number
  electricityCost: number
  laborCost: number
  overheadCost: number
  failureWasteValue: number
  profit: number
  jobCount: number
}

export interface FilamentMonthStats {
  filamentBillG: number
  filamentCost: number
}

export interface TopTemplateRow {
  templateId: string
  name: string
  revenue: number
  profit: number
  jobCount: number
}

export interface FailureRateStats {
  failed: number
  finished: number
  rate: number
  wasteValue: number
}

export async function profitForRange(
  workshopId: string,
  from: Date,
  to: Date,
): Promise<ProfitSummary> {
  const jobs = await db.jobs
    .where('workshopId')
    .equals(workshopId)
    .filter(
      (j) =>
        (j.status === 'done' || j.status === 'delivered' || j.status === 'failed') &&
        isWithinInterval(new Date(j.updatedAt), { start: from, end: to }),
    )
    .toArray()

  const failures = await db.failures
    .where('workshopId')
    .equals(workshopId)
    .filter((f) => isWithinInterval(new Date(f.createdAt), { start: from, end: to }))
    .toArray()

  let revenue = 0
  let filamentCost = 0
  let electricityCost = 0
  let laborCost = 0
  let overheadCost = 0

  for (const j of jobs) {
    if (j.status !== 'failed') revenue += j.finalPrice
    filamentCost += j.quoteSnapshot.filamentCost
    electricityCost += j.quoteSnapshot.electricityCost
    laborCost += j.quoteSnapshot.laborCost
    overheadCost += j.quoteSnapshot.overheadCost
  }

  const failureWasteValue = failures.reduce((s, f) => {
    const job = jobs.find((j) => j.id === f.jobId)
    const perG = job
      ? job.quoteSnapshot.filamentCost / Math.max(job.quoteSnapshot.filamentNetG, 1)
      : 0.4
    return s + f.wastedGrams * perG
  }, 0)

  const costs = filamentCost + electricityCost + laborCost + overheadCost
  return {
    revenue,
    filamentCost,
    electricityCost,
    laborCost,
    overheadCost,
    failureWasteValue,
    profit: revenue - costs,
    jobCount: jobs.length,
  }
}

export async function weeklyProfit(workshopId: string) {
  const now = new Date()
  return profitForRange(
    workshopId,
    startOfWeek(now, { weekStartsOn: 1 }),
    endOfWeek(now, { weekStartsOn: 1 }),
  )
}

export async function monthlyProfit(workshopId: string) {
  const now = new Date()
  return profitForRange(workshopId, startOfMonth(now), endOfMonth(now))
}

async function monthJobs(workshopId: string) {
  const now = new Date()
  const from = startOfMonth(now)
  const to = endOfMonth(now)
  return db.jobs
    .where('workshopId')
    .equals(workshopId)
    .filter((j) => isWithinInterval(new Date(j.updatedAt), { start: from, end: to }))
    .toArray()
}

export async function filamentMonthStats(workshopId: string): Promise<FilamentMonthStats> {
  const jobs = (await monthJobs(workshopId)).filter(
    (j) => j.status === 'done' || j.status === 'delivered',
  )
  let filamentBillG = 0
  let filamentCost = 0
  for (const j of jobs) {
    filamentBillG += j.quoteSnapshot.filamentBillG ?? 0
    filamentCost += j.quoteSnapshot.filamentCost
  }
  return { filamentBillG, filamentCost }
}

export async function topTemplatesByProfit(
  workshopId: string,
  limit = 5,
): Promise<TopTemplateRow[]> {
  const jobs = (await monthJobs(workshopId)).filter(
    (j) => j.status === 'done' || j.status === 'delivered',
  )
  const byTpl = new Map<
    string,
    { revenue: number; cost: number; jobCount: number; name: string }
  >()
  for (const j of jobs) {
    const key = j.templateId || j.title
    const snap = j.quoteSnapshot
    const cost =
      snap.filamentCost + snap.electricityCost + snap.laborCost + snap.overheadCost
    const cur = byTpl.get(key) ?? {
      revenue: 0,
      cost: 0,
      jobCount: 0,
      name: j.title,
    }
    cur.revenue += j.finalPrice
    cur.cost += cost
    cur.jobCount += 1
    byTpl.set(key, cur)
  }
  const templates = await db.templates.where('workshopId').equals(workshopId).toArray()
  const nameMap = new Map(templates.map((t) => [t.id, t.name]))
  return [...byTpl.entries()]
    .map(([templateId, v]) => ({
      templateId,
      name: nameMap.get(templateId) ?? v.name,
      revenue: v.revenue,
      profit: v.revenue - v.cost,
      jobCount: v.jobCount,
    }))
    .sort((a, b) => b.profit - a.profit)
    .slice(0, limit)
}

export async function failureRateMonth(workshopId: string): Promise<FailureRateStats> {
  const jobs = await monthJobs(workshopId)
  const failed = jobs.filter((j) => j.status === 'failed').length
  const finished = jobs.filter(
    (j) => j.status === 'done' || j.status === 'delivered' || j.status === 'failed',
  ).length
  const month = await profitForRange(
    workshopId,
    startOfMonth(new Date()),
    endOfMonth(new Date()),
  )
  return {
    failed,
    finished,
    rate: finished > 0 ? failed / finished : 0,
    wasteValue: month.failureWasteValue,
  }
}

export async function templatePriceSuggestion(templateId: string) {
  const template = await db.templates.get(templateId)
  if (!template) return null
  const jobs = await db.jobs
    .where('templateId')
    .equals(templateId)
    .filter((j) => j.status === 'done' || j.status === 'delivered')
    .toArray()
  if (jobs.length < 2) return null
  const avgActual = jobs.reduce((s, j) => s + j.quoteSnapshot.baseCost, 0) / jobs.length
  const avgQuote = jobs.reduce((s, j) => s + j.finalPrice, 0) / jobs.length
  return {
    sampleSize: jobs.length,
    avgActualCost: avgActual,
    avgQuote,
    suggestedCatalogPrice: Math.ceil(avgQuote / 10) * 10,
  }
}
