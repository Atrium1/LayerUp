export type JobStatus = 'queued' | 'printing' | 'done' | 'failed' | 'delivered'
export type PaymentStatus = 'unpaid' | 'deposit' | 'paid'
export type DeliveryMethod = 'pickup' | 'cargo'
export type MinPriceMode = 'warn' | 'block'
export type MachineStatus = 'idle' | 'printing' | 'maintenance'
export type StockReason = 'reserve' | 'finalize' | 'fail_waste' | 'purchase' | 'adjust' | 'release'
export type PhotoKind = 'finish' | 'fail'
export type VisitCadence = 'weekly' | 'monthly' | 'as_needed'
export type MemberRole = 'owner' | 'operator'
export type CustomerOrderStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type CalendarOutboxOp = 'create' | 'update' | 'delete'

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
}

export interface PlateGramLine {
  material: string
  color: string
  grams: number
  spoolId?: string
  costPerKg?: number
}

export interface TemplatePlate {
  name: string
  hours: number
  grams: PlateGramLine[]
}

export interface CostSettings {
  id: string
  workshopId: string
  electricityPrice: number
  a1Kw: number
  hourlyOverhead: number
  defaultMarginPct: number
  fixedMarkup: number
  rushPct: number
  minPriceFloor: number
  minPriceMode: MinPriceMode
  workHoursPerDay: number
  continuousPrinting: boolean
  plateChangeoverMin: number
  defaultAmsWastePct: number
  laborHourlyRate: number
  failureBufferPct: number
  maintenanceEveryHours: number
  packingBufferDays: number
  updatedAt: string
}

export interface Workshop {
  id: string
  name: string
  inviteCode: string
  createdAt: string
  updatedAt: string
}

export interface WorkshopMember {
  id: string
  workshopId: string
  userId: string
  email: string
  role: MemberRole
  updatedAt: string
}

export interface FilamentSpool {
  id: string
  workshopId: string
  material: string
  color: string
  brand?: string
  remainingGrams: number
  costPerKg: number
  lowStockGrams: number
  notes?: string
  archivedAt?: string | null
  updatedAt: string
}

export interface ProductTemplate {
  id: string
  workshopId: string
  name: string
  notes?: string
  plates: TemplatePlate[]
  amsWastePct: number
  packagingCost: number
  laborMinutes: number
  marginOverride?: number | null
  checklistDefault: ChecklistItem[]
  isCatalogVisible: boolean
  catalogPrice?: number | null
  archivedAt?: string | null
  updatedAt: string
}

export interface Customer {
  id: string
  workshopId: string
  name: string
  phone?: string
  notes?: string
  updatedAt: string
}

export interface QuoteBreakdown {
  filamentNetG: number
  filamentBillG: number
  filamentCost: number
  printHours: number
  electricityCost: number
  overheadCost: number
  laborCost: number
  packagingCost: number
  baseCost: number
  marginPct: number
  fixedMarkup: number
  priceMargined: number
  rushApplied: boolean
  rushPct: number
  priceRushed: number
  minPriceFloor: number
  belowFloor: boolean
  finalQuote: number
  lines: { label: string; amount: number }[]
}

export interface JobPlate {
  id: string
  jobId: string
  index: number
  name: string
  hours: number
  grams: PlateGramLine[]
  gramsEstimated: number
  gramsActual?: number | null
  status: JobStatus
  checklist: ChecklistItem[]
  scheduledDay?: string | null
  scheduledStart?: string | null
  scheduledEnd?: string | null
}

export interface Job {
  id: string
  workshopId: string
  customerId?: string | null
  templateId?: string | null
  title: string
  status: JobStatus
  payment: PaymentStatus
  delivery: DeliveryMethod
  address?: string
  notes?: string
  quoteSnapshot: QuoteBreakdown
  rushApplied: boolean
  finalPrice: number
  scheduledStart?: string | null
  scheduledEnd?: string | null
  calendarEventId?: string | null
  machineId: string
  customerOrderId?: string | null
  createdAt: string
  updatedAt: string
}

export interface JobPhoto {
  id: string
  jobId: string
  workshopId: string
  kind: PhotoKind
  dataUrl: string
  storagePath?: string | null
  createdAt: string
}

export interface StockMovement {
  id: string
  workshopId: string
  spoolId: string
  jobId?: string | null
  deltaGrams: number
  reason: StockReason
  note?: string
  createdAt: string
}

export interface FailureLog {
  id: string
  workshopId: string
  jobId: string
  wastedGrams: number
  wastedHours: number
  note?: string
  createdAt: string
}

export interface MaintenanceLog {
  id: string
  workshopId: string
  hoursAtService: number
  note?: string
  createdAt: string
}

export interface MachineState {
  id: string
  workshopId: string
  /** Matches Printer.id when multi-printer is enabled. */
  printerId?: string | null
  status: MachineStatus
  activeJobId?: string | null
  cumulativePrintHours: number
  lastMaintenanceHours: number
  updatedAt: string
}

export type ConsumableCategory = 'packaging' | 'spare' | 'other'

export interface Consumable {
  id: string
  workshopId: string
  name: string
  category: ConsumableCategory
  qty: number
  unit: 'pcs'
  lowStockQty: number
  unitCost?: number | null
  notes?: string
  /** When true, mark-delivered decrements qty by 1 if job had packaging cost. */
  defaultPackaging?: boolean
  archivedAt?: string | null
  updatedAt: string
}

export interface PrinterBambuLan {
  host: string
  accessCode: string
  serial: string
}

export interface Printer {
  id: string
  workshopId: string
  name: string
  model?: string
  isPrimary: boolean
  bambu?: PrinterBambuLan | null
  archivedAt?: string | null
  updatedAt: string
}

export interface Workplace {
  id: string
  workshopId: string
  name: string
  phone?: string
  address?: string
  notes?: string
  cadence: VisitCadence
  suppliesNotes?: string
  lastContactAt?: string | null
  archivedAt?: string | null
  updatedAt: string
}

export interface CustomerOrder {
  id: string
  workshopId: string
  templateId: string
  customerName: string
  customerPhone?: string
  quantity: number
  notes?: string
  status: CustomerOrderStatus
  createdAt: string
  updatedAt: string
}

export interface CalendarOutboxItem {
  id: string
  workshopId: string
  jobId: string
  op: CalendarOutboxOp
  payload: Record<string, unknown>
  createdAt: string
  attempts: number
  lastError?: string | null
}

export interface AppReminder {
  id: string
  workshopId: string
  kind: 'plate_end' | 'low_stock' | 'message_customer' | 'maintenance' | 'workplace_visit'
  title: string
  body: string
  dueAt: string
  read: boolean
  refId?: string
  createdAt: string
}

export interface LocalProfile {
  id: 'profile'
  userId: string
  email: string
  displayName: string
  workshopId: string
  role: MemberRole
}
