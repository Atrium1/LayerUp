# LayerUp

**3D baskı işin için cepteki operasyon arkadaşı.**

Bambu Lab A1 Combo (+ AMS) ile çalışan küçük atölyeler için tasarlandı. Teklif hesapla, plate’leri planla, filament stoğunu takip et, iş kuyruğunu yönet — hepsi Android’de ana ekrana eklenebilen bir PWA’da.

> Slicer’da gördüğün plate / renk / gram / süreyi gir. Filament fiyatı stoktan gelir. Teklif, plan ve stok aynı dilde konuşur.

---

## Neden LayerUp?

Her müşteri için filament fiyatı araştırmak, plate saatlerini not defterinde toplamak ve “bu hafta ne basacağım?” sorusuna cevap vermek yorucu. LayerUp bu döngüyü tek akışa indirger:

**şablon / slicer girişi → teklif → iş → gün gün plan → stok düşümü**

Offline çalışır. İstersen bir arkadaşınla aynı atölyeyi paylaşır (opsiyonel sync). Google Takvim ve müşteri kataloğu hazır; açman yeterli.

---

## Özellikler

### Teklif
- Çok plate’li ürün (ör. 5 plate): her plate için süre, renk(ler), gram
- AMS çok renk satırları
- Filament ücreti **stoktan** (marka · malzeme · renk · ₺/kg)
- Elektrik, makine payı, işçilik, paket, AMS/fire, kâr, ekspres çarpanı, minimum fiyat uyarısı
- WhatsApp metni + PDF
- Tek dokunuşla **işe çevir + planla** veya şablon kaydet

### Filament stok
- Marka (Bambu Lab, eSun, …), malzeme, renk, kalan gram, ₺/kg
- Düşük stok uyarısı
- Baskı başlayınca rezerv; hata / tamamlamada maliyet gerçekliği

### İşler & plan
- Kuyruk: sırada / basılıyor / bitti / başarısız / teslim
- Plate checklist (yatak, AMS, destek…)
- Tek yazıcı için gün gün plate önerisi
- Makine durumu: boş / basıyor / bakımda
- Fotoğraf, ödeme (açık / kapora / ödendi), tekrar sipariş

### Atölye operasyonu
- Ürün şablonları (düzenle / kopyala / arşiv)
- Haftalık & aylık kârlılık özeti
- Bakım saati hatırlatması
- Tedarik iş yerleri (ziyaret sıklığı, ara / git)
- Müşteri kataloğu (`/m`) + gelen sipariş onayı

### Opsiyonel bulut
- Supabase ile 2 kişilik atölye sync (ücretsiz katmanda günlük kullanım için yeterli)
- Google Takvim outbox (iş kaydı uygulamada asıl kaynak)

---

## Hızlı başlangıç

```bash
npm install
npm run dev
```

Tarayıcıda aç → Android Chrome’da **Ana ekrana ekle**.

İlk açılışta örnek filament stoku (Bambu Lab PLA/PETG) hazır gelir; Ayarlar’dan elektrik, kâr, AMS fire, günlük baskı saati gibi varsayılanları kendi atölyene göre düzenle.

### Scripts

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Production build (PWA) |
| `npm run preview` | Build önizleme |
| `npm test` | Maliyet & planlama birim testleri |

### Opsiyonel ortam değişkenleri

```bash
cp .env.example .env
```

| Değişken | Amaç |
|---|---|
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Atölye sync |
| `VITE_GOOGLE_CLIENT_ID` | Google Takvim OAuth |

Supabase şeması: [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)

**Env yoksa da uygulama tam çalışır** — veri cihazda (IndexedDB) kalır.

---

## Uygulama haritası

| Rota | Ekran |
|---|---|
| `/` | Ana — makine, bugün, uyarılar |
| `/teklif` | Slicer / şablon teklifi |
| `/filament` menü → `/stok` | Filament stok |
| `/urunler` | Ürün şablonları |
| `/isler` | İş kuyruğu |
| `/plan` | Gün gün plate planı |
| `/kar` | Kârlılık |
| `/isyerleri` | Tedarik / ziyaret |
| `/m` | Müşteri kataloğu |
| `/siparisler` | Gelen siparişler |
| `/ayarlar` | Maliyet, davet, Takvim, sync |

---

## Maliyet modeli (özet)

```text
filament  = stok ₺/kg × (gram × (1+AMS) × (1+fire tamponu))
elektrik  = baskı saati × A1 kW × ₺/kWh
overhead  = baskı saati × saatlik amortisman/bakım
işçilik   = dakika × saatlik ücret
+ paketleme

fiyat = (maliyet × (1+kâr) + sabit) × (1+ekspres?)
        + minimum fiyat kuralı (uyar / engelle)
```

Plate süreleri toplanır; plate arası değişim süresi ayarlardan eklenir. Plan motoru tek A1 Combo’ya göre günlere dağıtır.

---

## Gizlilik & maliyet

- LayerUp telefonuna uzaktan erişmez; sadece uygulama verisini tutar.
- Lokal kopya + (opsiyonel) senin Supabase projen.
- Hedef: solo / 2 kişi kullanımda **ücretsiz katman** yeterli olsun.

---

## Teknik

- Vite · React · TypeScript · Tailwind
- PWA (`vite-plugin-pwa`)
- Dexie (IndexedDB, local-first)
- Supabase (opsiyonel Auth / DB / Realtime)
- Vitest (costing & schedule)

---

## Yol haritası notu

| Faz | Durum |
|---|---|
| Operatör MVP (teklif, iş, plan, stok, kâr) | Kullanılabilir |
| Google Takvim / sync | Entegre, env ile açılır |
| İş yerleri & müşteri kataloğu | Kullanılabilir |
| Bambu Cloud / 3MF otomatik okuma | Sonra |

---

## Lisans & katkı

Şu an kişisel / atölye kullanımı için. Issue ve PR’lar memnuniyetle karşılanır.

**LayerUp** — her katmanda biraz daha düzen.
