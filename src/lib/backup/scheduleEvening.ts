import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { loadHizalamaPrefs, saveHizalamaPrefs } from './prefs'
import { writeEveningBackupFile } from './native'
import type { HizalamaPrefs } from './types'

const NOTIF_ID = 21001

function nextTriggerDate(hour: number, minute: number): Date {
  const d = new Date()
  d.setSeconds(0, 0)
  d.setHours(hour, minute, 0, 0)
  if (d.getTime() <= Date.now()) {
    d.setDate(d.getDate() + 1)
  }
  return d
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification === 'undefined') return false
    if (Notification.permission === 'granted') return true
    const p = await Notification.requestPermission()
    return p === 'granted'
  }
  const perm = await LocalNotifications.checkPermissions()
  if (perm.display === 'granted') return true
  const req = await LocalNotifications.requestPermissions()
  return req.display === 'granted'
}

export async function scheduleEveningHizalama(prefs?: HizalamaPrefs) {
  const p = prefs ?? loadHizalamaPrefs()
  saveHizalamaPrefs(p)
  if (!p.enabled) {
    await cancelEveningHizalama()
    return
  }

  const ok = await ensureNotificationPermission()
  if (!ok) {
    saveHizalamaPrefs({ ...p, pendingBanner: true })
    return
  }

  const at = nextTriggerDate(p.hour, p.minute)

  if (!Capacitor.isNativePlatform()) {
    // Best-effort web: cannot reliably schedule; mark for banner near time handled on launch
    return
  }

  await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: NOTIF_ID,
        title: 'LayerUp — Hizalama yedeği',
        body: 'Akşam yedeğin hazır. Paylaşmak için dokun.',
        schedule: { at },
        extra: { kind: 'hizalama' },
      },
    ],
  })
}

export async function cancelEveningHizalama() {
  if (!Capacitor.isNativePlatform()) return
  await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] })
}

function isHizalamaExtra(extra: unknown): boolean {
  return (
    !!extra &&
    typeof extra === 'object' &&
    (extra as { kind?: string }).kind === 'hizalama'
  )
}

export async function registerHizalamaListeners() {
  if (!Capacitor.isNativePlatform()) return

  await LocalNotifications.addListener(
    'localNotificationReceived',
    async (notification) => {
      if (!isHizalamaExtra(notification.extra)) return
      try {
        await writeEveningBackupFile()
      } catch (e) {
        console.warn('evening backup write failed', e)
        const prefs = loadHizalamaPrefs()
        saveHizalamaPrefs({ ...prefs, pendingBanner: true })
      }
    },
  )

  await LocalNotifications.addListener(
    'localNotificationActionPerformed',
    async (event) => {
      if (!isHizalamaExtra(event.notification?.extra)) return
      try {
        await writeEveningBackupFile()
      } catch {
        /* ignore */
      }
    },
  )
}

/** On app launch: if past due window today and no export, set banner + try write. */
export async function checkEveningDueOnLaunch() {
  const prefs = loadHizalamaPrefs()
  if (!prefs.enabled) return

  const now = new Date()
  const due = new Date()
  due.setHours(prefs.hour, prefs.minute, 0, 0)

  if (now < due) return

  const last = prefs.lastExportAt ? new Date(prefs.lastExportAt) : null
  const alreadyToday =
    last &&
    last.getFullYear() === now.getFullYear() &&
    last.getMonth() === now.getMonth() &&
    last.getDate() === now.getDate()

  if (alreadyToday) return

  try {
    await writeEveningBackupFile()
  } catch {
    saveHizalamaPrefs({ ...prefs, pendingBanner: true })
  }
}
