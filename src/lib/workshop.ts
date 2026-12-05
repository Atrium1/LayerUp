import { db } from './db/dexie'
import { defaultCostSettings, inviteCode } from './defaults'
import { id, nowIso } from './id'
import type { LocalProfile, MachineState, Workshop } from '../types'
import { ensurePrimaryPrinter } from './printers'

export async function ensureLocalWorkshop(
  displayName = 'Operatör',
  workshopName = 'LayerUp Atölye',
): Promise<LocalProfile> {
  const existing = await db.profile.get('profile')
  if (existing) return existing

  const workshopId = id()
  const userId = id()
  const ts = nowIso()

  const workshop: Workshop = {
    id: workshopId,
    name: workshopName,
    inviteCode: inviteCode(),
    createdAt: ts,
    updatedAt: ts,
  }

  const machine: MachineState = {
    id: id(),
    workshopId,
    status: 'idle',
    activeJobId: null,
    cumulativePrintHours: 0,
    lastMaintenanceHours: 0,
    updatedAt: ts,
  }

  const profile: LocalProfile = {
    id: 'profile',
    userId,
    email: `${userId.slice(0, 8)}@local.layerup`,
    displayName,
    workshopId,
    role: 'owner',
  }

  await db.transaction(
    'rw',
    [
      db.workshops,
      db.members,
      db.costSettings,
      db.machine,
      db.profile,
      db.spools,
    ],
    async () => {
      await db.workshops.add(workshop)
      await db.members.add({
        id: id(),
        workshopId,
        userId,
        email: profile.email,
        role: 'owner',
        updatedAt: ts,
      })
      await db.costSettings.add(defaultCostSettings(workshopId))
      await db.machine.add(machine)
      await db.profile.put(profile)

      // Seed a couple of spools
      await db.spools.bulkAdd([
        {
          id: id(),
          workshopId,
          material: 'PLA',
          color: 'Siyah',
          brand: 'Bambu Lab',
          remainingGrams: 900,
          costPerKg: 400,
          lowStockGrams: 200,
          updatedAt: ts,
        },
        {
          id: id(),
          workshopId,
          material: 'PLA',
          color: 'Beyaz',
          brand: 'Bambu Lab',
          remainingGrams: 850,
          costPerKg: 400,
          lowStockGrams: 200,
          updatedAt: ts,
        },
        {
          id: id(),
          workshopId,
          material: 'PETG',
          color: 'Şeffaf',
          brand: 'Bambu Lab',
          remainingGrams: 700,
          costPerKg: 450,
          lowStockGrams: 200,
          updatedAt: ts,
        },
      ])
    },
  )

  return profile
}

export async function getProfile(): Promise<LocalProfile> {
  const profile = await ensureLocalWorkshop()
  await ensureSeedSpools(profile.workshopId)
  await ensurePrimaryPrinter(profile.workshopId)
  return profile
}

async function ensureSeedSpools(workshopId: string) {
  const count = await db.spools.where('workshopId').equals(workshopId).count()
  if (count > 0) return
  const ts = nowIso()
  await db.spools.bulkAdd([
    {
      id: id(),
      workshopId,
      material: 'PLA',
      color: 'Siyah',
      brand: 'Bambu Lab',
      remainingGrams: 900,
      costPerKg: 400,
      lowStockGrams: 200,
      updatedAt: ts,
    },
    {
      id: id(),
      workshopId,
      material: 'PLA',
      color: 'Beyaz',
      brand: 'Bambu Lab',
      remainingGrams: 850,
      costPerKg: 400,
      lowStockGrams: 200,
      updatedAt: ts,
    },
    {
      id: id(),
      workshopId,
      material: 'PETG',
      color: 'Şeffaf',
      brand: 'Bambu Lab',
      remainingGrams: 700,
      costPerKg: 450,
      lowStockGrams: 200,
      updatedAt: ts,
    },
  ])
}

export async function getCostSettings(workshopId: string) {
  const row = await db.costSettings.where('workshopId').equals(workshopId).first()
  if (!row) {
    const s = defaultCostSettings(workshopId)
    await db.costSettings.add(s)
    return s
  }
  return row
}

export async function getMachine(workshopId: string, printerId?: string | null) {
  if (printerId) {
    const byPrinter = await db.machine
      .where('workshopId')
      .equals(workshopId)
      .filter((row) => row.printerId === printerId)
      .first()
    if (byPrinter) return byPrinter
  }

  let m = await db.machine.where('workshopId').equals(workshopId).first()
  if (!m) {
    m = {
      id: id(),
      workshopId,
      printerId: printerId ?? 'a1',
      status: 'idle',
      activeJobId: null,
      cumulativePrintHours: 0,
      lastMaintenanceHours: 0,
      updatedAt: nowIso(),
    }
    await db.machine.add(m)
  } else if (printerId && !m.printerId) {
    await db.machine.update(m.id, { printerId, updatedAt: nowIso() })
    m = { ...m, printerId }
  }
  return m
}

export async function joinWorkshopByCode(code: string, email: string, displayName: string) {
  const workshop = await db.workshops.where('inviteCode').equals(code.toUpperCase()).first()
  if (!workshop) throw new Error('Davet kodu bulunamadı (bu cihazda kayıtlı değil).')

  const userId = id()
  const ts = nowIso()
  await db.members.add({
    id: id(),
    workshopId: workshop.id,
    userId,
    email,
    role: 'operator',
    updatedAt: ts,
  })
  const profile: LocalProfile = {
    id: 'profile',
    userId,
    email,
    displayName,
    workshopId: workshop.id,
    role: 'operator',
  }
  await db.profile.put(profile)
  return profile
}
