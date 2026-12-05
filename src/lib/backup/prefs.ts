import {
  DEFAULT_HIZALAMA,
  HIZALAMA_STORAGE_KEY,
  type HizalamaPrefs,
} from './types'

export function loadHizalamaPrefs(): HizalamaPrefs {
  try {
    const raw = localStorage.getItem(HIZALAMA_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_HIZALAMA }
    return { ...DEFAULT_HIZALAMA, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_HIZALAMA }
  }
}

export function saveHizalamaPrefs(prefs: HizalamaPrefs) {
  localStorage.setItem(HIZALAMA_STORAGE_KEY, JSON.stringify(prefs))
}
