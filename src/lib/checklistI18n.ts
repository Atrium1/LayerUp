import type { EnMessages } from '../i18n/locales/en'

const KEYS: Record<string, keyof EnMessages> = {
  bed: 'checklistBed',
  filament: 'checklistFilament',
  support: 'checklistSupport',
  plate: 'checklistPlate',
}

export function checklistLabel(
  id: string,
  storedLabel: string,
  t: (key: keyof EnMessages) => string,
): string {
  const key = KEYS[id]
  if (key) return t(key)
  return storedLabel
}
