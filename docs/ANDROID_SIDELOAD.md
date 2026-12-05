# LayerUp — Android APK kurulum (Play Store yok)

İki telefona yan yükleme (sideload) için adımlar.

## Gereksinimler (APK üreten bilgisayar)

- Node.js 20+
- [Android Studio](https://developer.android.com/studio) (SDK + JDK dahil)
- Windows’ta `JAVA_HOME` ve Android SDK kurulu olmalı
- `android/local.properties` içinde `sdk.dir=...` (Android Studio ilk açılışta yazar)

Örnek `android/local.properties`:

```properties
sdk.dir=C:\\Users\\SEN\\AppData\\Local\\Android\\Sdk
```

Bu dosya git’e girmez.

## APK üret

```bash
npm install
npm run apk:sync
```

### Debug APK (hızlı test)

```bash
npm run apk:debug
```

Çıktı:

`android/app/build/outputs/apk/debug/app-debug.apk`

### Android Studio ile

```bash
npm run apk:open
```

Build → Build Bundle(s) / APK(s) → Build APK(s).

Release imzalı APK için Android Studio’da bir keystore oluşturman yeterli (Play gerekmez).

## Telefona kurulum

1. APK dosyasını telefona at (WhatsApp, USB, Drive…).
2. **Ayarlar → Güvenlik** içinde “Bilinmeyen uygulamalardan / bu kaynaktan yükleme”ye izin ver.
3. APK’ya dokun → Yükle.
4. Ana ekranda **LayerUp** ikonu görünür; Chrome’a girmen gerekmez.

Aynı APK’yı arkadaşına da at.

## Güncelleme

Yeni sürümde yine APK üret → eski uygulamanın üstüne yükle (veri WebView IndexedDB’de kalır; emin değilsen önce **Ayarlar → Dışa aktar**).

## Chrome / PWA’dan APK’ya taşıma

Capacitor WebView, Chrome’daki veriyi **otomatik taşımaz**.

1. Eski Chrome/PWA’da **Ayarlar → Akşam hizalama → Dışa aktar**
2. APK’yı kur
3. **İçe aktar** ile JSON’u seç

## Akşam hizalama (iki telefon)

1. Telefonda bildirim izni ver (**Ayarlar → Hatırlatmayı kaydet**).
2. Varsayılan saat **21:00** (değiştirilebilir).
3. Akşam: bildirim veya **Dışa aktar / Paylaş** → WhatsApp/Drive.
4. Diğer telefon: **İçe aktar**.
5. Aynı `id`’li kayıtlarda **son `updatedAt` kazanır**. Fotoğraflar varsayılan yedekte yok.

WhatsApp’a kullanıcı dokunmadan otomatik mesaj **gönderilmez** (Android kısıtı).

## Bambu LAN canlı durum (Level 1)

- Telefon ve yazıcı **aynı Wi‑Fi**’de olmalı (uzak cloud durum yok).
- **Ayarlar → Bambu LAN durum**: IP, LAN erişim kodu, cihaz seri no.
- Gerçek MQTT yalnızca **APK**’da (`@capgo/capacitor-mqtt`). Tarayıcıda kısa demo.
- Sadece **okuma** (basıyor / boş / % / kalan süre). Pause/print komutu yok.
- Durum için Developer Mode şart değil; komut göndermek (ileride) için gerekebilir.
- Plate bitiş / düşük stok bildirimleri APK’da LocalNotifications kullanır; Android Doze zamanlamayı geciktirebilir. Akşam yedek bildirimi (`id 21001`) ile çakışmaz.

## Sorun giderme

| Sorun | Çözüm |
|---|---|
| `gradlew` bulunamadı | Android Studio ile bir kez projeyi aç / SDK kur |
| Bildirim gelmiyor | Pil optimizasyonundan LayerUp’ı çıkar; uygulamayı açınca banner çıkar |
| İçe aktarım hata | Dosyanın `layerup-backup` formatında olduğundan emin ol |
| Paylaşım açılmıyor | Önce Dışa aktar; tarayıcıda indirme olarak düşer |

## Komut özeti

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Tarayıcıda UI geliştirme |
| `npm run apk:sync` | Web build + Capacitor sync |
| `npm run apk:open` | Android Studio |
| `npm run apk:debug` | Debug APK derle |
