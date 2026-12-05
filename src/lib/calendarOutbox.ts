import type { CalendarOutboxOp } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'

const GCAL_TOKEN_KEY = 'layerup_gcal_token'
const GCAL_ENABLED_KEY = 'layerup_gcal_enabled'
const MAX_ATTEMPTS = 8

let flushing: Promise<void> | null = null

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

export function disconnectGoogleCalendar() {
  setGoogleCalendarEnabled(false)
  setGoogleAccessToken(null)
}

export function isGoogleClientConfigured(): boolean {
  return !!(import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)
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
  if (flushing) return flushing
  flushing = doFlush().finally(() => {
    flushing = null
  })
  return flushing
}

async function doFlush() {
  if (!isGoogleCalendarEnabled()) return
  const token = getGoogleAccessToken()
  if (!token) return

  const items = await db.calendarOutbox.orderBy('createdAt').toArray()
  for (const item of items) {
    if (item.attempts >= MAX_ATTEMPTS) continue
    try {
      if (item.op === 'create' || item.op === 'update') {
        const job = await db.jobs.get(item.jobId)
        const eventId = await upsertCalendarEvent(token, {
          eventId:
            (item.payload.calendarEventId as string | undefined) ??
            job?.calendarEventId,
          summary: String(item.payload.title ?? job?.title ?? 'LayerUp'),
          start: String(item.payload.start ?? job?.scheduledStart ?? nowIso()),
          end: String(item.payload.end ?? job?.scheduledEnd ?? nowIso()),
          description: `LayerUp job ${item.jobId}`,
        })
        if (job && eventId) {
          await db.jobs.update(job.id, { calendarEventId: eventId })
        }
      } else if (item.op === 'delete') {
        const eventId =
          (item.payload.calendarEventId as string | undefined) ??
          (await db.jobs.get(item.jobId))?.calendarEventId
        if (eventId) {
          await deleteCalendarEvent(token, eventId)
        }
      }
      await db.calendarOutbox.delete(item.id)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (msg.includes('401')) {
        disconnectGoogleCalendar()
      }
      await db.calendarOutbox.update(item.id, {
        attempts: item.attempts + 1,
        lastError: msg,
      })
    }
  }
}

export async function latestOutboxError(): Promise<string | null> {
  const items = await db.calendarOutbox.orderBy('createdAt').reverse().toArray()
  return items.find((i) => i.lastError)?.lastError ?? null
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
    if (res.status === 401) throw new Error('401')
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
  if (res.status === 401) throw new Error('401')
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
  if (res.status === 401) throw new Error('401')
  if (!res.ok && res.status !== 404) throw new Error(`Calendar delete ${res.status}`)
}
