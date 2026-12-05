export type BambuLiveUiStatus = 'idle' | 'printing' | 'offline' | 'unknown'

export interface BambuLanPrefs {
  enabled: boolean
  host: string
  accessCode: string
  serial: string
  lastSeenAt: string | null
  lastError: string | null
}

export interface BambuLiveSnapshot {
  connected: boolean
  status: BambuLiveUiStatus
  progressPct: number | null
  remainingMinutes: number | null
  printName: string | null
  rawGcodeState: string | null
  lastSeenAt: string | null
  lastError: string | null
}

export type BambuStatusListener = (snap: BambuLiveSnapshot) => void

export interface BambuStatusClient {
  connect(prefs: BambuLanPrefs): Promise<void>
  disconnect(): Promise<void>
  isConnected(): boolean
  getSnapshot(): BambuLiveSnapshot
  subscribe(listener: BambuStatusListener): () => void
  /** Request a full status push when the broker allows it. */
  requestPushAll?(): Promise<void>
}

export const DEFAULT_BAMBU_PREFS: BambuLanPrefs = {
  enabled: false,
  host: '',
  accessCode: '',
  serial: '',
  lastSeenAt: null,
  lastError: null,
}

export const EMPTY_SNAPSHOT: BambuLiveSnapshot = {
  connected: false,
  status: 'offline',
  progressPct: null,
  remainingMinutes: null,
  printName: null,
  rawGcodeState: null,
  lastSeenAt: null,
  lastError: null,
}
