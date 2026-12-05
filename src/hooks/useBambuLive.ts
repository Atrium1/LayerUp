import { useEffect, useState } from 'react'
import { getBambuStatusClient } from '../lib/bambu/client'
import { bambuPrefsComplete, loadBambuPrefs } from '../lib/bambu/prefs'
import {
  EMPTY_SNAPSHOT,
  type BambuLiveSnapshot,
} from '../lib/bambu/types'

/** Subscribe to live Bambu status while mounted (Home). */
export function useBambuLive(active: boolean) {
  const [snap, setSnap] = useState<BambuLiveSnapshot>(EMPTY_SNAPSHOT)
  const [prefsEnabled, setPrefsEnabled] = useState(false)

  useEffect(() => {
    if (!active) return
    const prefs = loadBambuPrefs()
    const ready = bambuPrefsComplete(prefs)
    setPrefsEnabled(ready)
    if (!ready) {
      setSnap(EMPTY_SNAPSHOT)
      return
    }

    const client = getBambuStatusClient()
    const unsub = client.subscribe(setSnap)
    void client.connect(prefs).catch(() => {
      /* error mirrored on snapshot */
    })

    return () => {
      unsub()
      void client.disconnect()
    }
  }, [active])

  return { snap, prefsEnabled, live: prefsEnabled }
}
