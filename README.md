# LayerUp

**3D baskı işin için cepteki operasyon arkadaşı.**

Bambu Lab A1 Combo (+ AMS) ile çalışan küçük atölyeler için. Teklif, plate planı, filament stok, iş kuyruğu — **Android APK** olarak telefona yüklenir (Play Store gerekmez). İki kişi veriyi **akşam hizalama** JSON yedeğiyle birleştirir.

> Slicer’da gördüğün plate / renk / gram / süreyi gir. Filament fiyatı stoktan gelir.

---

## Dağıtım (önerilen)

1. Bilgisayarda APK üret → iki telefona yan yükle  
2. Gün boyu **offline** çalış  
3. Akşam **Ayarlar → Dışa aktar / Paylaş** (veya 21:00 hatırlatması)  
4. Diğer telefon **İçe aktar**

Kurulum ayrıntıları: [`docs/ANDROID_SIDELOAD.md`](docs/ANDROID_SIDELOAD.md)

```bash
npm install
npm run apk:sync      # web build + Capacitor
npm run apk:debug     # debug APK (Android SDK gerekir)
# veya: npm run apk:open  → Android Studio
```

Çıktı: `android/app/build/outputs/apk/debug/app-debug.apk`

### Geliştirme (tarayıcı)

```bash
npm run dev
```

PWA hâlâ çalışır; asıl hedef APK’dır. Chrome’daki veri APK’ya otomatik geçmez — bir kez dışa/içe aktar.

---

## Özellikler

### Teklif
- Çok plate’li ürün: süre, renk(ler), gram (slicer)
- Filament ücreti **stoktan** (marka · malzeme · renk · ₺/kg)
- Elektrik, makine payı, işçilik, paket, AMS/fire, kâr, ekspres, min. fiyat
- WhatsApp + PDF · işe çevir + planla

### Filament stok
- Marka, malzeme, renk, gram, ₺/kg · düşük stok uyarısı

### İşler & plan
- Kuyruk, checklist, gün gün plate, makine durumu, foto, ödeme, tekrar sipariş

### Akşam hizalama
- Versioned JSON yedek (`layerup-backup-YYYY-MM-DD.json`)
- LWW birleştirme (`updatedAt`); fotoğraflar varsayılan kapalı
- APK’da yerel bildirim + dosya yazımı; paylaşım için bir dokunuş

### Diğer
- Ürün şablonları, kâr özeti, bakım, iş yerleri, müşteri kataloğu (`/m`)
- Google Takvim / Supabase: **isteğe bağlı**, gerekli değil

---

## Scripts

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Vite geliştirme |
| `npm run build` | Web / PWA build |
| `npm test` | Birim testleri (maliyet, plan, merge) |
| `npm run apk:sync` | Build + `cap sync android` |
| `npm run apk:open` | Android Studio |
| `npm run apk:debug` | Debug APK |

---

## Teknik

- Vite · React · TypeScript · Tailwind · Dexie (local-first)
- Capacitor Android (`com.layerup.app`)
- Filesystem + Share + LocalNotifications (akşam hizalama)

---

## Gizlilik

Veri telefonda. Akşam dosyası yalnızca sen paylaşınca gider. LayerUp cihazına uzaktan erişmez.

**LayerUp** — her katmanda biraz daha düzen.
