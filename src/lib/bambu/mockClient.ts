import {
  EMPTY_SNAPSHOT,
  type BambuLanPrefs,
  type BambuLiveSnapshot,
  type BambuStatusClient,
  type BambuStatusListener,
} from './types'

/** Browser/dev client — simulates a short connection without a printer. */
export function createMockBambuClient(): BambuStatusClient {
  let connected = false
  let snap: BambuLiveSnapshot = { ...EMPTY_SNAPSHOT }
  const listeners = new Set<BambuStatusListener>()

  function emit() {
    for (const l of listeners) l(snap)
  }

  return {
    async connect(prefs: BambuLanPrefs) {
      connected = true
      snap = {
        connected: true,
        status: 'idle',
        progressPct: 0,
        remainingMinutes: null,
        printName: null,
        rawGcodeState: 'IDLE',
        lastSeenAt: new Date().toISOString(),
        lastError: null,
      }
      emit()
      // Demo: after 2s pretend printing so UI can be checked in browser
      window.setTimeout(() => {
        if (!connected) return
        snap = {
          ...snap,
          status: 'printing',
          progressPct: 18,
          remainingMinutes: 95,
          printName: `Demo · ${prefs.serial || 'A1'}`,
          rawGcodeState: 'RUNNING',
          lastSeenAt: new Date().toISOString(),
        }
        emit()
      }, 2000)
    },
    async disconnect() {
      connected = false
      snap = {
        ...EMPTY_SNAPSHOT,
        status: 'offline',
        lastError: null,
        lastSeenAt: snap.lastSeenAt,
      }
      emit()
    },
    isConnected() {
      return connected
    },
    getSnapshot() {
      return snap
    },
    subscribe(listener) {
      listeners.add(listener)
      listener(snap)
      return () => listeners.delete(listener)
    },
  }
}
