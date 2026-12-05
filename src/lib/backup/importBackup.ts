import { db } from '../db/dexie'
import { getProfile } from '../workshop'
import { mergeAppendById, mergeByIdLww, remapWorkshopId } from './merge'
import { backupFileSchema, type BackupFile } from './types'
import type {
  Consumable,
  CostSettings,
  Customer,
  CustomerOrder,
  FailureLog,
  FilamentSpool,
  Job,
  JobPhoto,
  JobPlate,
  MaintenanceLog,
  MachineState,
  Printer,
  ProductTemplate,
  StockMovement,
  Workplace,
  Workshop,
  WorkshopMember,
  AppReminder,
} from '../../types'

export function parseBackupJson(text: string): BackupFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Geçersiz JSON dosyası')
  }
  const result = backupFileSchema.safeParse(parsed)
  if (!result.success) {
    throw new Error('LayerUp yedek formatı tanınmadı (version/format)')
  }
  return result.data
}

export async function importBackup(backup: BackupFile): Promise<{ merged: number }> {
  const profile = await getProfile()
  const localWorkshopId = profile.workshopId
  const t = backup.tables

  const asId = <T extends { id: string }>(rows: Record<string, unknown>[]): T[] =>
    rows.filter((r) => typeof r.id === 'string') as unknown as T[]

  const [
    localWorkshops,
    localMembers,
    localSettings,
    localSpools,
    localTemplates,
    localCustomers,
    localJobs,
    localPlates,
    localMoves,
    localFailures,
    localMaint,
    localMachine,
    localPlaces,
    localOrders,
    localReminders,
    localPhotos,
    localConsumables,
    localPrinters,
  ] = await Promise.all([
    db.workshops.toArray(),
    db.members.where('workshopId').equals(localWorkshopId).toArray(),
    db.costSettings.where('workshopId').equals(localWorkshopId).toArray(),
    db.spools.where('workshopId').equals(localWorkshopId).toArray(),
    db.templates.where('workshopId').equals(localWorkshopId).toArray(),
    db.customers.where('workshopId').equals(localWorkshopId).toArray(),
    db.jobs.where('workshopId').equals(localWorkshopId).toArray(),
    db.jobPlates.toArray(),
    db.stockMovements.where('workshopId').equals(localWorkshopId).toArray(),
    db.failures.where('workshopId').equals(localWorkshopId).toArray(),
    db.maintenance.where('workshopId').equals(localWorkshopId).toArray(),
    db.machine.where('workshopId').equals(localWorkshopId).toArray(),
    db.workplaces.where('workshopId').equals(localWorkshopId).toArray(),
    db.customerOrders.where('workshopId').equals(localWorkshopId).toArray(),
    db.reminders.where('workshopId').equals(localWorkshopId).toArray(),
    db.jobPhotos.where('workshopId').equals(localWorkshopId).toArray(),
    db.consumables.where('workshopId').equals(localWorkshopId).toArray(),
    db.printers.where('workshopId').equals(localWorkshopId).toArray(),
  ])

  const workshops = mergeByIdLww(
    localWorkshops as unknown as (Workshop & Record<string, unknown>)[],
    asId(t.workshops),
    localWorkshopId,
  ).map((w) =>
    w.id === backup.workshopId || w.id === localWorkshopId
      ? ({ ...w, id: localWorkshopId } as Workshop)
      : (w as Workshop),
  )

  if (!workshops.some((w) => w.id === localWorkshopId)) {
    const fromBackup = t.workshops[0]
    if (fromBackup) {
      workshops.push({
        ...(remapWorkshopId(fromBackup, localWorkshopId) as unknown as Workshop),
        id: localWorkshopId,
      })
    }
  }

  const members = mergeByIdLww(
    localMembers as unknown as (WorkshopMember & Record<string, unknown>)[],
    asId(t.members),
    localWorkshopId,
  ) as WorkshopMember[]

  const costSettings = mergeByIdLww(
    localSettings as unknown as (CostSettings & Record<string, unknown>)[],
    asId(t.costSettings),
    localWorkshopId,
  ) as CostSettings[]

  const spools = mergeByIdLww(
    localSpools as unknown as (FilamentSpool & Record<string, unknown>)[],
    asId(t.spools),
    localWorkshopId,
  ) as FilamentSpool[]

  const templates = mergeByIdLww(
    localTemplates as unknown as (ProductTemplate & Record<string, unknown>)[],
    asId(t.templates),
    localWorkshopId,
  ) as ProductTemplate[]

  const customers = mergeByIdLww(
    localCustomers as unknown as (Customer & Record<string, unknown>)[],
    asId(t.customers),
    localWorkshopId,
  ) as Customer[]

  const jobs = mergeByIdLww(
    localJobs as unknown as (Job & Record<string, unknown>)[],
    asId(t.jobs),
    localWorkshopId,
  ) as Job[]

  const jobPlates = mergeByIdLww(
    localPlates as unknown as (JobPlate & Record<string, unknown>)[],
    asId(t.jobPlates),
    localWorkshopId,
  ) as JobPlate[]

  const stockMovements = mergeAppendById(
    localMoves,
    asId(t.stockMovements) as StockMovement[],
    (row) =>
      remapWorkshopId(
        row as unknown as Record<string, unknown>,
        localWorkshopId,
      ) as unknown as StockMovement,
  )

  const failures = mergeAppendById(
    localFailures,
    asId(t.failures) as FailureLog[],
    (row) =>
      remapWorkshopId(
        row as unknown as Record<string, unknown>,
        localWorkshopId,
      ) as unknown as FailureLog,
  )

  const maintenance = mergeAppendById(
    localMaint,
    asId(t.maintenance) as MaintenanceLog[],
    (row) =>
      remapWorkshopId(
        row as unknown as Record<string, unknown>,
        localWorkshopId,
      ) as unknown as MaintenanceLog,
  )

  const machine = mergeByIdLww(
    localMachine as unknown as (MachineState & Record<string, unknown>)[],
    asId(t.machine),
    localWorkshopId,
  ) as MachineState[]

  const workplaces = mergeByIdLww(
    localPlaces as unknown as (Workplace & Record<string, unknown>)[],
    asId(t.workplaces),
    localWorkshopId,
  ) as Workplace[]

  const customerOrders = mergeByIdLww(
    localOrders as unknown as (CustomerOrder & Record<string, unknown>)[],
    asId(t.customerOrders),
    localWorkshopId,
  ) as CustomerOrder[]

  const reminders = mergeByIdLww(
    localReminders as unknown as (AppReminder & Record<string, unknown>)[],
    asId(t.reminders),
    localWorkshopId,
  ) as AppReminder[]

  const jobPhotos = mergeAppendById(
    localPhotos,
    asId(t.jobPhotos) as JobPhoto[],
    (row) =>
      remapWorkshopId(
        row as unknown as Record<string, unknown>,
        localWorkshopId,
      ) as unknown as JobPhoto,
  )

  const consumables = mergeByIdLww(
    localConsumables as unknown as (Consumable & Record<string, unknown>)[],
    asId(t.consumables ?? []),
    localWorkshopId,
  ) as Consumable[]

  const printers = mergeByIdLww(
    localPrinters as unknown as (Printer & Record<string, unknown>)[],
    asId(t.printers ?? []),
    localWorkshopId,
  ) as Printer[]

  const merged =
    workshops.length +
    members.length +
    spools.length +
    templates.length +
    jobs.length +
    consumables.length +
    printers.length

  await db.transaction(
    'rw',
    [
      db.workshops,
      db.members,
      db.costSettings,
      db.spools,
      db.templates,
      db.customers,
      db.jobs,
      db.jobPlates,
      db.stockMovements,
      db.failures,
      db.maintenance,
      db.machine,
      db.workplaces,
      db.customerOrders,
      db.reminders,
      db.jobPhotos,
      db.consumables,
      db.printers,
    ],
    async () => {
      await db.workshops.bulkPut(workshops)
      await db.members.bulkPut(members)
      await db.costSettings.bulkPut(costSettings)
      await db.spools.bulkPut(spools)
      await db.templates.bulkPut(templates)
      await db.customers.bulkPut(customers)
      await db.jobs.bulkPut(jobs)
      await db.jobPlates.bulkPut(jobPlates)
      await db.stockMovements.bulkPut(stockMovements)
      await db.failures.bulkPut(failures)
      await db.maintenance.bulkPut(maintenance)
      await db.machine.bulkPut(machine)
      await db.workplaces.bulkPut(workplaces)
      await db.customerOrders.bulkPut(customerOrders)
      await db.reminders.bulkPut(reminders)
      if (jobPhotos.length) await db.jobPhotos.bulkPut(jobPhotos)
      if (consumables.length) await db.consumables.bulkPut(consumables)
      if (printers.length) await db.printers.bulkPut(printers)
    },
  )

  await db.profile.put(profile)

  return { merged }
}
