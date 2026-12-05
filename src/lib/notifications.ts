import type { AppReminder } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'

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
