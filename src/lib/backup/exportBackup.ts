import { format } from 'date-fns'
import { db } from '../db/dexie'
import { getProfile } from '../workshop'
import { ensurePrimaryPrinter } from '../printers'
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  type BackupFile,
} from './types'

export async function buildBackup(includePhotos: boolean): Promise<BackupFile> {
  const profile = await getProfile()
  const workshopId = profile.workshopId
  await ensurePrimaryPrinter(workshopId)

  const [
    workshops,
    members,
    costSettings,
    spools,
    templates,
    customers,
    jobs,
    jobPlates,
    stockMovements,
    failures,
    maintenance,
    machine,
    workplaces,
    customerOrders,
    reminders,
    jobPhotos,
    consumables,
    printers,
  ] = await Promise.all([
    db.workshops.where('id').equals(workshopId).toArray(),
    db.members.where('workshopId').equals(workshopId).toArray(),
    db.costSettings.where('workshopId').equals(workshopId).toArray(),
    db.spools.where('workshopId').equals(workshopId).toArray(),
    db.templates.where('workshopId').equals(workshopId).toArray(),
    db.customers.where('workshopId').equals(workshopId).toArray(),
    db.jobs.where('workshopId').equals(workshopId).toArray(),
    db.jobPlates.toArray().then(async (plates) => {
      const jobIds = new Set(
        (await db.jobs.where('workshopId').equals(workshopId).primaryKeys()) as string[],
      )
      return plates.filter((p) => jobIds.has(p.jobId))
    }),
    db.stockMovements.where('workshopId').equals(workshopId).toArray(),
    db.failures.where('workshopId').equals(workshopId).toArray(),
    db.maintenance.where('workshopId').equals(workshopId).toArray(),
    db.machine.where('workshopId').equals(workshopId).toArray(),
    db.workplaces.where('workshopId').equals(workshopId).toArray(),
    db.customerOrders.where('workshopId').equals(workshopId).toArray(),
    db.reminders.where('workshopId').equals(workshopId).toArray(),
    includePhotos
      ? db.jobPhotos.where('workshopId').equals(workshopId).toArray()
      : Promise.resolve([]),
    db.consumables.where('workshopId').equals(workshopId).toArray(),
    db.printers.where('workshopId').equals(workshopId).toArray(),
  ])

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    workshopId,
    includePhotos,
    tables: {
      profile,
      workshops: workshops as unknown as Record<string, unknown>[],
      members: members as unknown as Record<string, unknown>[],
      costSettings: costSettings as unknown as Record<string, unknown>[],
      spools: spools as unknown as Record<string, unknown>[],
      templates: templates as unknown as Record<string, unknown>[],
      customers: customers as unknown as Record<string, unknown>[],
      jobs: jobs as unknown as Record<string, unknown>[],
      jobPlates: jobPlates as unknown as Record<string, unknown>[],
      stockMovements: stockMovements as unknown as Record<string, unknown>[],
      failures: failures as unknown as Record<string, unknown>[],
      maintenance: maintenance as unknown as Record<string, unknown>[],
      machine: machine as unknown as Record<string, unknown>[],
      workplaces: workplaces as unknown as Record<string, unknown>[],
      customerOrders: customerOrders as unknown as Record<string, unknown>[],
      reminders: reminders as unknown as Record<string, unknown>[],
      jobPhotos: jobPhotos as unknown as Record<string, unknown>[],
      consumables: consumables as unknown as Record<string, unknown>[],
      printers: printers as unknown as Record<string, unknown>[],
    },
  }
}

export function backupFilename(date = new Date()): string {
  return `layerup-backup-${format(date, 'yyyy-MM-dd')}.json`
}

export function backupToJson(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}
