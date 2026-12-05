import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { AppReminder, JobPlate } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'

/** Evening backup uses 21001. Plate-end: 30000–39999. Low-stock: 40000–40999. */
export const NOTIF_EVENING_ID = 21001

function hashToRange(key: string, min: number, max: number): number {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  const span = max - min + 1
  return min + (h % span)
}

export function plateNotificationId(plateId: string): number {
  return hashToRange(plateId, 30000, 39999)
}

export function lowStockNotificationId(key: string): number {
  return hashToRange(key, 40000, 40999)
}

export async function pushReminder(
  partial: Omit<AppReminder, 'id' | 'read' | 'createdAt'>,
) {
  const reminder: AppReminder = {
    ...partial,
    id: id(),
    read: false,
    createdAt: nowIso(),
  }
  await db.reminders.add(reminder)

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(reminder.title, { body: reminder.body })
    } catch {
      // ignore
    }
  }
  return reminder
}

export async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  return Notification.requestPermission()
}

export async function unreadReminders(workshopId: string) {
  return db.reminders
    .where('workshopId')
    .equals(workshopId)
    .filter((r) => !r.read)
    .toArray()
}

export async function markReminderRead(idValue: string) {
  await db.reminders.update(idValue, { read: true })
}

const LEAD_MS = 5 * 60 * 1000

export async function schedulePlateEndNotification(
  plate: JobPlate,
  jobTitle: string,
  titles: { title: string; body: string },
  workshopId: string,
) {
  if (!plate.scheduledEnd) return
  const end = Date.parse(plate.scheduledEnd)
  if (!Number.isFinite(end)) return
  const at = new Date(Math.max(Date.now() + 15_000, end - LEAD_MS))
  const nid = plateNotificationId(plate.id)

  if (workshopId) {
    await pushReminder({
      workshopId,
      kind: 'plate_end',
      title: titles.title,
      body: titles.body,
      dueAt: at.toISOString(),
      refId: plate.id,
    }).catch(() => undefined)
  }

  if (!Capacitor.isNativePlatform()) return

  await LocalNotifications.cancel({ notifications: [{ id: nid }] })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: nid,
        title: titles.title,
        body: titles.body || jobTitle,
        schedule: { at },
        extra: { kind: 'plate_end', plateId: plate.id, jobId: plate.jobId },
      },
    ],
  })
}

export async function scheduleJobPlateNotifications(
  jobId: string,
  jobTitle: string,
  copy: { title: string; bodyFor: (name: string) => string },
) {
  const job = await db.jobs.get(jobId)
  const plates = await db.jobPlates.where('jobId').equals(jobId).toArray()
  for (const p of plates) {
    await schedulePlateEndNotification(
      p,
      jobTitle,
      {
        title: copy.title,
        body: copy.bodyFor(p.name || jobTitle),
      },
      job?.workshopId ?? '',
    )
  }
}

export async function cancelPlateNotifications(jobId: string) {
  const plates = await db.jobPlates.where('jobId').equals(jobId).toArray()
  if (!Capacitor.isNativePlatform()) return
  await LocalNotifications.cancel({
    notifications: plates.map((p) => ({ id: plateNotificationId(p.id) })),
  })
}

const LOW_STOCK_DEBOUNCE_PREFIX = 'layerup_lowstock_'

export async function notifyLowStockOnce(key: string, label: string) {
  const day = new Date().toISOString().slice(0, 10)
  const storageKey = `${LOW_STOCK_DEBOUNCE_PREFIX}${key}:${day}`
  if (localStorage.getItem(storageKey)) return
  localStorage.setItem(storageKey, '1')

  const title = 'Low stock'
  const body = label
  const nid = lowStockNotificationId(key)

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: nid,
            title,
            body,
            schedule: { at: new Date(Date.now() + 2000) },
            extra: { kind: 'low_stock', key },
          },
        ],
      })
    } catch {
      /* ignore */
    }
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body })
    } catch {
      /* ignore */
    }
  }
}
