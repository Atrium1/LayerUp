import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { backupFilename, backupToJson, buildBackup } from './exportBackup'
import { loadHizalamaPrefs, saveHizalamaPrefs } from './prefs'

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform()
}

/** Build backup and share/download. Returns path or 'download'. */
export async function exportAndShare(includePhotos?: boolean): Promise<string> {
  const prefs = loadHizalamaPrefs()
  const include = includePhotos ?? prefs.includePhotos
  const backup = await buildBackup(include)
  const json = backupToJson(backup)
  const name = backupFilename()

  if (isNativeApp()) {
    const path = name
    await Filesystem.writeFile({
      path,
      data: json,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    })
    const uri = await Filesystem.getUri({
      path,
      directory: Directory.Documents,
    })
    await Share.share({
      title: 'LayerUp hizalama yedeği',
      text: 'Akşam hizalama yedeği',
      url: uri.uri,
      dialogTitle: 'Yedeği paylaş',
    })
    saveHizalamaPrefs({
      ...prefs,
      lastExportAt: new Date().toISOString(),
      pendingBanner: false,
    })
    return uri.uri
  }

  // Browser: download
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
  saveHizalamaPrefs({
    ...prefs,
    lastExportAt: new Date().toISOString(),
    pendingBanner: false,
  })
  return 'download'
}

/** Silent write for evening automation (native only). */
export async function writeEveningBackupFile(): Promise<string | null> {
  if (!isNativeApp()) return null
  const prefs = loadHizalamaPrefs()
  const backup = await buildBackup(prefs.includePhotos)
  const json = backupToJson(backup)
  const name = backupFilename()
  await Filesystem.writeFile({
    path: name,
    data: json,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
  })
  saveHizalamaPrefs({
    ...prefs,
    lastExportAt: new Date().toISOString(),
    pendingBanner: true,
  })
  return name
}
