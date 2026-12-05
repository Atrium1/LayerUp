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
    const perG = job ? job.quoteSnapshot.filamentCost / Math.max(job.quoteSnapshot.filamentNetG, 1) : 0.4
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
