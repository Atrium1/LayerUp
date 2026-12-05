import { useEffect, useState } from 'react'
import { loadHizalamaPrefs, saveHizalamaPrefs } from '../lib/backup/prefs'
import { exportAndShare } from '../lib/backup/native'

export function HizalamaBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const prefs = loadHizalamaPrefs()
    setShow(prefs.pendingBanner)
  }, [])

  if (!show) return null

  return (
    <div className="mb-4 rounded-xl border border-clay/40 bg-[#fde8d8] p-3">
      <p className="text-sm font-semibold text-clay">Akşam yedeğin hazır</p>
      <p className="mt-1 text-xs text-ink/70">
        Arkadaşına iletmek için paylaş — veya daha sonra Ayarlar’dan aktar.
      </p>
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
          Paylaş / Aktar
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
          Gizle
        </button>
      </div>
    </div>
  )
}
