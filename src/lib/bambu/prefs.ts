import { DEFAULT_BAMBU_PREFS, type BambuLanPrefs } from './types'

export const BAMBU_PREFS_KEY = 'layerup_bambu_lan'

export function loadBambuPrefs(): BambuLanPrefs {
  try {
    const raw = localStorage.getItem(BAMBU_PREFS_KEY)
    if (!raw) return { ...DEFAULT_BAMBU_PREFS }
    const parsed = JSON.parse(raw) as Partial<BambuLanPrefs>
    return {
      ...DEFAULT_BAMBU_PREFS,
      ...parsed,
      enabled: !!parsed.enabled,
      host: String(parsed.host ?? ''),
      accessCode: String(parsed.accessCode ?? ''),
      serial: String(parsed.serial ?? ''),
      lastSeenAt: parsed.lastSeenAt ?? null,
      lastError: parsed.lastError ?? null,
    }
  } catch {
    return { ...DEFAULT_BAMBU_PREFS }
  }
}

export function saveBambuPrefs(prefs: BambuLanPrefs) {
  localStorage.setItem(BAMBU_PREFS_KEY, JSON.stringify(prefs))
}

export function bambuPrefsComplete(prefs: BambuLanPrefs): boolean {
  return (
    prefs.enabled &&
    prefs.host.trim().length > 0 &&
    prefs.accessCode.trim().length > 0 &&
    prefs.serial.trim().length > 0
  )
}
