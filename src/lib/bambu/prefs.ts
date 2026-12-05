import { ensurePrimaryPrinter } from '../printers'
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

/** Copy LAN fields from primary printer when prefs host/serial empty. */
export async function syncBambuPrefsFromPrimaryPrinter(
  workshopId: string,
): Promise<BambuLanPrefs> {
  const prefs = loadBambuPrefs()
  const primary = await ensurePrimaryPrinter(workshopId)
  if (!primary.bambu) return prefs
  const next: BambuLanPrefs = {
    ...prefs,
    host: prefs.host.trim() || primary.bambu.host,
    accessCode: prefs.accessCode.trim() || primary.bambu.accessCode,
    serial: prefs.serial.trim() || primary.bambu.serial,
  }
  saveBambuPrefs(next)
  return next
}

export function pushBambuPrefsToStorage(partial: Partial<BambuLanPrefs>) {
  const next = { ...loadBambuPrefs(), ...partial }
  saveBambuPrefs(next)
  return next
}
