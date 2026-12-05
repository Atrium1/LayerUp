import type { ChecklistItem, CostSettings } from '../types'
import { id, nowIso } from './id'

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'bed', label: 'Yatak temizliği', done: false },
  { id: 'filament', label: 'Filament / AMS yüklü', done: false },
  { id: 'support', label: 'Destek tipi kontrol', done: false },
  { id: 'plate', label: 'Plate hazır', done: false },
]

export function defaultCostSettings(workshopId: string): CostSettings {
  return {
    id: id(),
    workshopId,
    electricityPrice: 3.5,
    a1Kw: 0.12,
    hourlyOverhead: 25,
    defaultMarginPct: 0.35,
    fixedMarkup: 0,
    rushPct: 0.25,
    minPriceFloor: 100,
    minPriceMode: 'warn',
    workHoursPerDay: 14,
    continuousPrinting: true,
    plateChangeoverMin: 20,
    defaultAmsWastePct: 0.08,
    laborHourlyRate: 150,
    failureBufferPct: 0.05,
    maintenanceEveryHours: 100,
    packingBufferDays: 1,
    updatedAt: nowIso(),
  }
}

export function inviteCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}
