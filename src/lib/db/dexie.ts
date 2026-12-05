import Dexie, { type EntityTable } from 'dexie'
import type {
  AppReminder,
  CalendarOutboxItem,
  Consumable,
  CostSettings,
  Customer,
  CustomerOrder,
  FailureLog,
  FilamentSpool,
  Job,
  JobPhoto,
  JobPlate,
  LocalProfile,
  MachineState,
  MaintenanceLog,
  Printer,
  ProductTemplate,
  StockMovement,
  Workplace,
  Workshop,
  WorkshopMember,
} from '../../types'

export class LayerUpDB extends Dexie {
  workshops!: EntityTable<Workshop, 'id'>
  members!: EntityTable<WorkshopMember, 'id'>
  costSettings!: EntityTable<CostSettings, 'id'>
  spools!: EntityTable<FilamentSpool, 'id'>
  templates!: EntityTable<ProductTemplate, 'id'>
  customers!: EntityTable<Customer, 'id'>
  jobs!: EntityTable<Job, 'id'>
  jobPlates!: EntityTable<JobPlate, 'id'>
  jobPhotos!: EntityTable<JobPhoto, 'id'>
  stockMovements!: EntityTable<StockMovement, 'id'>
  failures!: EntityTable<FailureLog, 'id'>
  maintenance!: EntityTable<MaintenanceLog, 'id'>
  machine!: EntityTable<MachineState, 'id'>
  workplaces!: EntityTable<Workplace, 'id'>
  customerOrders!: EntityTable<CustomerOrder, 'id'>
  calendarOutbox!: EntityTable<CalendarOutboxItem, 'id'>
  reminders!: EntityTable<AppReminder, 'id'>
  profile!: EntityTable<LocalProfile, 'id'>
  consumables!: EntityTable<Consumable, 'id'>
  printers!: EntityTable<Printer, 'id'>

  constructor() {
    super('layerup')
    this.version(1).stores({
      workshops: 'id, inviteCode, updatedAt',
      members: 'id, workshopId, userId, email',
      costSettings: 'id, workshopId',
      spools: 'id, workshopId, material, color, archivedAt',
      templates: 'id, workshopId, name, archivedAt, isCatalogVisible',
      customers: 'id, workshopId, name',
      jobs: 'id, workshopId, status, customerId, templateId, updatedAt, customerOrderId',
      jobPlates: 'id, jobId, scheduledDay, index',
      jobPhotos: 'id, jobId, workshopId',
      stockMovements: 'id, workshopId, spoolId, jobId, createdAt',
      failures: 'id, workshopId, jobId, createdAt',
      maintenance: 'id, workshopId, createdAt',
      machine: 'id, workshopId',
      workplaces: 'id, workshopId, cadence, archivedAt',
      customerOrders: 'id, workshopId, status, templateId, createdAt',
      calendarOutbox: 'id, workshopId, jobId, createdAt',
      reminders: 'id, workshopId, dueAt, read, kind',
      profile: 'id',
    })
    this.version(2).stores({
      consumables: 'id, workshopId, category, archivedAt',
    })
    this.version(3).stores({
      printers: 'id, workshopId, isPrimary, archivedAt',
      machine: 'id, workshopId, printerId',
      jobs: 'id, workshopId, status, customerId, templateId, updatedAt, customerOrderId, machineId',
    })
  }
}

export const db = new LayerUpDB()
