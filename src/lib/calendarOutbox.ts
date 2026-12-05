import type { CalendarOutboxOp } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'

const GCAL_TOKEN_KEY = 'layerup_gcal_token'
const GCAL_ENABLED_KEY = 'layerup_gcal_enabled'

export function isGoogleCalendarEnabled(): boolean {
  return localStorage.getItem(GCAL_ENABLED_KEY) === '1'
}

export function setGoogleCalendarEnabled(on: boolean) {
  localStorage.setItem(GCAL_ENABLED_KEY, on ? '1' : '0')
}

export function getGoogleAccessToken(): string | null {
  return localStorage.getItem(GCAL_TOKEN_KEY)
}

export function setGoogleAccessToken(token: string | null) {
  if (token) localStorage.setItem(GCAL_TOKEN_KEY, token)
  else localStorage.removeItem(GCAL_TOKEN_KEY)
}

export async function enqueueCalendarSync(
  workshopId: string,
  jobId: string,
  op: CalendarOutboxOp,
  payload: Record<string, unknown>,
) {
  await db.calendarOutbox.add({
    id: id(),
    workshopId,
    jobId,
    op,
    payload,
    createdAt: nowIso(),
    attempts: 0,
  })
  void flushCalendarOutbox()
}

/**
 * Google Identity Services token client flow.
 * Requires VITE_GOOGLE_CLIENT_ID. Safe no-op when unset/disabled.
 */
export async function connectGoogleCalendar(): Promise<boolean> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID tanımlı değil')
  }

  await loadGisScript()

  return new Promise((resolve, reject) => {
    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/calendar.events',
      callback: (resp: { access_token?: string; error?: string }) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'OAuth başarısız'))
          return
        }
        setGoogleAccessToken(resp.access_token)
        setGoogleCalendarEnabled(true)
        void flushCalendarOutbox()
        resolve(true)
      },
    })
    tokenClient.requestAccessToken()
  })
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.getElementById('gis')) {
      resolve()
      return
    }
    const s = document.createElement('script')
    s.id = 'gis'
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Google Identity yüklenemedi'))
    document.head.appendChild(s)
  })
}

export async function flushCalendarOutbox() {
  if (!isGoogleCalendarEnabled()) return
  const token = getGoogleAccessToken()
  if (!token) return

  const items = await db.calendarOutbox.orderBy('createdAt').toArray()
  for (const item of items) {
    try {
      if (item.op === 'create' || item.op === 'update') {
        const job = await db.jobs.get(item.jobId)
        const eventId = await upsertCalendarEvent(token, {
          eventId: job?.calendarEventId,
          summary: String(item.payload.title ?? job?.title ?? 'LayerUp iş'),
          start: String(item.payload.start ?? job?.scheduledStart ?? nowIso()),
          end: String(item.payload.end ?? job?.scheduledEnd ?? nowIso()),
          description: `LayerUp job ${item.jobId}`,
        })
        if (job && eventId) {
          await db.jobs.update(job.id, { calendarEventId: eventId })
        }
      } else if (item.op === 'delete') {
        const job = await db.jobs.get(item.jobId)
        if (job?.calendarEventId) {
          await deleteCalendarEvent(token, job.calendarEventId)
        }
      }
      await db.calendarOutbox.delete(item.id)
    } catch (e) {
      await db.calendarOutbox.update(item.id, {
        attempts: item.attempts + 1,
        lastError: e instanceof Error ? e.message : String(e),
      })
    }
  }
}

async function upsertCalendarEvent(
  token: string,
  opts: {
    eventId?: string | null
    summary: string
    start: string
    end: string
    description: string
  },
): Promise<string | null> {
  const body = {
    summary: opts.summary,
    description: opts.description,
    start: { dateTime: opts.start },
    end: { dateTime: opts.end },
  }

  if (opts.eventId) {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${opts.eventId}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    )
    if (!res.ok) throw new Error(`Calendar update ${res.status}`)
    const data = (await res.json()) as { id: string }
    return data.id
  }

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  )
  if (!res.ok) throw new Error(`Calendar create ${res.status}`)
  const data = (await res.json()) as { id: string }
  return data.id
}

async function deleteCalendarEvent(token: string, eventId: string) {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    },
  )
  if (!res.ok && res.status !== 404) throw new Error(`Calendar delete ${res.status}`)
}
