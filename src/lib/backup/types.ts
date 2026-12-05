import { z } from 'zod'

export const BACKUP_FORMAT = 'layerup-backup' as const
export const BACKUP_VERSION = 1 as const

const rowArray = z.array(z.record(z.string(), z.unknown()))

export const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  workshopId: z.string(),
  includePhotos: z.boolean(),
  tables: z.object({
    profile: z.unknown().nullable(),
    workshops: rowArray,
    members: rowArray,
    costSettings: rowArray,
    spools: rowArray,
    templates: rowArray,
    customers: rowArray,
    jobs: rowArray,
    jobPlates: rowArray,
    stockMovements: rowArray,
    failures: rowArray,
    maintenance: rowArray,
    machine: rowArray,
    workplaces: rowArray,
    customerOrders: rowArray,
    reminders: rowArray,
    jobPhotos: rowArray,
  }),
})

export type BackupFile = z.infer<typeof backupFileSchema>

export interface HizalamaPrefs {
  hour: number
  minute: number
  includePhotos: boolean
  enabled: boolean
  lastExportAt: string | null
  pendingBanner: boolean
}

export const DEFAULT_HIZALAMA: HizalamaPrefs = {
  hour: 21,
  minute: 0,
  includePhotos: false,
  enabled: true,
  lastExportAt: null,
  pendingBanner: false,
}

export const HIZALAMA_STORAGE_KEY = 'layerup_hizalama_prefs'
