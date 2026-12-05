import { useCallback, useEffect, useRef, useState } from 'react'
import { getBambuStatusClient } from '../lib/bambu/client'
import {
  bambuPrefsComplete,
  loadBambuPrefs,
  syncBambuPrefsFromPrimaryPrinter,
} from '../lib/bambu/prefs'
import {
  EMPTY_SNAPSHOT,
  type BambuLiveSnapshot,
} from '../lib/bambu/types'

export type BambuPhase = 'off' | 'incomplete' | 'connecting' | 'live' | 'offline'

/** Subscribe to live Bambu status while mounted (Home). */
export function useBambuLive(active: boolean, workshopId?: string) {
  const [snap, setSnap] = useState<BambuLiveSnapshot>(EMPTY_SNAPSHOT)
  const [phase, setPhase] = useState<BambuPhase>('off')
  const [tick, setTick] = useState(0)
  const unsubRef = useRef<(() => void) | null>(null)

  const refresh = useCallback(async () => {
    setTick((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!active) return
    let cancelled = false

    void (async () => {
      let prefs = loadBambuPrefs()
      if (prefs.enabled && workshopId) {
        prefs = await syncBambuPrefsFromPrimaryPrinter(workshopId)
      }
      if (cancelled) return

      if (!prefs.enabled) {
        setPhase('off')
        setSnap(EMPTY_SNAPSHOT)
        return
      }
      if (!bambuPrefsComplete(prefs)) {
        setPhase('incomplete')
        setSnap({ ...EMPTY_SNAPSHOT, status: 'offline' })
        return
      }

      setPhase('connecting')
      const client = getBambuStatusClient()
      unsubRef.current?.()
      unsubRef.current = client.subscribe((s) => {
        setSnap(s)
        if (s.connected) setPhase('live')
        else setPhase('offline')
      })
      try {
        await client.disconnect()
        await client.connect(prefs)
        if (!cancelled) setPhase(client.isConnected() ? 'live' : 'offline')
      } catch {
        if (!cancelled) setPhase('offline')
      }
    })()

    return () => {
      cancelled = true
      unsubRef.current?.()
      unsubRef.current = null
      void getBambuStatusClient().disconnect()
    }
  }, [active, workshopId, tick])

  const live = phase === 'connecting' || phase === 'live' || phase === 'offline'

  return { snap, phase, live, refresh }
}
