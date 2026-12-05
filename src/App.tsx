import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { I18nProvider } from './i18n/I18nProvider'
import { ThemeProvider } from './theme/ThemeProvider'
import { Layout } from './components/Layout'
import { HomePage } from './routes/HomePage'
import { TeklifPage } from './routes/TeklifPage'
import { UrunlerPage } from './routes/UrunlerPage'
import { UrunDetailPage } from './routes/UrunDetailPage'
import { IslerPage } from './routes/IslerPage'
import { IsYeniPage } from './routes/IsYeniPage'
import { IsDetailPage } from './routes/IsDetailPage'
import { StokPage } from './routes/StokPage'
import { PlanPage } from './routes/PlanPage'
import { AyarlarPage } from './routes/AyarlarPage'
import { DahaPage } from './routes/DahaPage'
import { KarPage } from './routes/KarPage'
import { IsyerleriPage } from './routes/IsyerleriPage'
import { MusteriKatalogPage } from './routes/MusteriKatalogPage'
import { SiparislerPage } from './routes/SiparislerPage'
import { YazicilarPage } from './routes/YazicilarPage'
import { MusterilerPage } from './routes/MusterilerPage'
import { MusteriDetailPage } from './routes/MusteriDetailPage'
import { useEffect } from 'react'
import { getProfile } from './lib/workshop'
import { flushCalendarOutbox } from './lib/calendarOutbox'
import {
  checkEveningDueOnLaunch,
  registerHizalamaListeners,
  scheduleEveningHizalama,
} from './lib/backup/scheduleEvening'
import { loadHizalamaPrefs } from './lib/backup/prefs'

export default function App() {
  useEffect(() => {
    void getProfile()
    void registerHizalamaListeners()
    void scheduleEveningHizalama(loadHizalamaPrefs())
    void checkEveningDueOnLaunch()
    const onOnline = () => void flushCalendarOutbox()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  return (
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/m" element={<MusteriKatalogPage />} />
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="teklif" element={<TeklifPage />} />
              <Route path="urunler" element={<UrunlerPage />} />
              <Route path="urunler/:id" element={<UrunDetailPage />} />
              <Route path="isler" element={<IslerPage />} />
              <Route path="isler/yeni" element={<IsYeniPage />} />
              <Route path="isler/:id" element={<IsDetailPage />} />
              <Route path="stok" element={<StokPage />} />
              <Route path="plan" element={<PlanPage />} />
              <Route path="kar" element={<KarPage />} />
              <Route path="isyerleri" element={<IsyerleriPage />} />
              <Route path="yazicilar" element={<YazicilarPage />} />
              <Route path="siparisler" element={<SiparislerPage />} />
              <Route path="musteriler" element={<MusterilerPage />} />
              <Route path="musteriler/:id" element={<MusteriDetailPage />} />
              <Route path="ayarlar" element={<AyarlarPage />} />
              <Route path="daha" element={<DahaPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  )
}
