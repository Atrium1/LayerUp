import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n/I18nProvider'

const STORAGE_KEY = 'layerup_onboarding_done'

export function OnboardingModal() {
  const { t } = useI18n()
  const [open, setOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== '1')
  const [step, setStep] = useState(0)

  if (!open) return null

  const steps = [
    {
      title: t('onboardStep1Title'),
      body: t('onboardStep1Body'),
      to: '/stok',
      cta: t('emptyStockCta'),
    },
    {
      title: t('onboardStep2Title'),
      body: t('onboardStep2Body'),
      to: '/teklif',
      cta: t('homeNewQuote'),
    },
    {
      title: t('onboardStep3Title'),
      body: t('onboardStep3Body'),
      to: '/ayarlar',
      cta: t('moreSettings'),
    },
  ]
  const current = steps[step]

  function finish() {
    localStorage.setItem(STORAGE_KEY, '1')
    setOpen(false)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={t('onboardTitle')}
    >
      <div className="card-panel w-full max-w-md space-y-4 !bg-[var(--app-panel)] p-5 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-bold text-moss">{t('onboardTitle')}</h2>
          <button type="button" className="text-sm font-semibold text-ink/50" onClick={finish}>
            {t('onboardSkip')}
          </button>
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
          {step + 1} / {steps.length}
        </p>
        <div>
          <h3 className="font-semibold text-moss">{current.title}</h3>
          <p className="mt-1 text-sm text-ink/70">{current.body}</p>
        </div>
        <Link to={current.to} className="btn-secondary block text-center" onClick={finish}>
          {current.cta}
        </Link>
        <div className="grid grid-cols-2 gap-2">
          {step < steps.length - 1 ? (
            <button
              type="button"
              className="btn-primary col-span-2"
              onClick={() => setStep((s) => s + 1)}
            >
              {t('onboardNext')}
            </button>
          ) : (
            <button type="button" className="btn-primary col-span-2" onClick={finish}>
              {t('onboardDone')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
