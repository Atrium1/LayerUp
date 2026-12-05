import { useEffect, useState } from 'react'
import { loadHizalamaPrefs, saveHizalamaPrefs } from '../lib/backup/prefs'
import { exportAndShare } from '../lib/backup/native'
import { useI18n } from '../i18n/I18nProvider'

export function HizalamaBanner() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)

  useEffect(() => {
    const prefs = loadHizalamaPrefs()
    setShow(prefs.pendingBanner)
  }, [])

  if (!show) return null

  return (
    <div className="hizalama-banner mb-4 rounded-xl border p-3">
      <p className="text-sm font-semibold text-clay">{t('hizalamaReady')}</p>
      <p className="mt-1 text-xs text-ink/70">{t('hizalamaReadyHint')}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn-primary !py-2 text-sm"
          onClick={async () => {
            try {
              await exportAndShare()
              setShow(false)
            } catch (e) {
              console.warn(e)
            }
          }}
        >
          {t('hizalamaShare')}
        </button>
        <button
          type="button"
          className="btn-secondary !py-2 text-sm"
          onClick={() => {
            const prefs = loadHizalamaPrefs()
            saveHizalamaPrefs({ ...prefs, pendingBanner: false })
            setShow(false)
          }}
        >
          {t('hizalamaDismiss')}
        </button>
      </div>
    </div>
  )
}
