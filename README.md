<div align="center">

<img src="public/icons/icon-512.png" width="120" alt="LayerUp logo" />

# LayerUp

### Your pocket ops companion for a 3D print shop

[![Android APK](https://img.shields.io/badge/Android-APK-0f3d2e?style=for-the-badge&logo=android&logoColor=c8e6d8)](docs/ANDROID_SIDELOAD.md)
[![Offline First](https://img.shields.io/badge/Offline-First-1f6b4f?style=for-the-badge)](#)
[![No Play Store](https://img.shields.io/badge/Play%20Store-Not%20required-c45c26?style=for-the-badge&logo=googleplay&logoColor=white)](docs/ANDROID_SIDELOAD.md)
[![UI](https://img.shields.io/badge/UI-TR_%2B_EN-c8e6d8?style=for-the-badge&labelColor=0f3d2e&color=1f6b4f)](#)
[![Theme](https://img.shields.io/badge/Theme-Light_%2F_Dark-1f6b4f?style=for-the-badge&labelColor=0f3d2e)](#)

<p>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/▶_Get_started-0f3d2e?style=for-the-badge" alt="Get started" /></a>
  &nbsp;
  <a href="docs/ANDROID_SIDELOAD.md"><img src="https://img.shields.io/badge/📱_APK_install-1f6b4f?style=for-the-badge" alt="APK" /></a>
  &nbsp;
  <a href="#-features"><img src="https://img.shields.io/badge/✨_Features-c45c26?style=for-the-badge" alt="Features" /></a>
</p>

**Bambu Lab A1 Combo (+ AMS)** · quotes · plate schedule · filament stock · evening sync

<img src="public/favicon.svg" width="48" alt="" />

> Enter plate time, colors, and grams from your slicer.  
> Filament cost comes from **stock**. Quotes, schedule, and inventory speak the same language.

</div>

---

## 🧭 What is it?

<table>
<tr>
<td width="50%">

### The pain
Looking up filament prices for every customer, juggling plate hours in a notebook, and asking “what do I print this week?”

</td>
<td width="50%">

### LayerUp
**template / slicer → quote → job → day-by-day plan → stock**  
on one phone, offline, launched from an APK icon.

</td>
</tr>
</table>

| | |
|:---:|:---|
| ![](https://img.shields.io/badge/1-Quote-0f3d2e?style=flat-square) | Stock pricing + AMS + rush + WhatsApp/PDF |
| ![](https://img.shields.io/badge/2-Jobs_&_Plan-1f6b4f?style=flat-square) | Plate queue, checklist, machine status |
| ![](https://img.shields.io/badge/3-Filament-c45c26?style=flat-square) | Brand · color · grams · ₺/kg · low-stock alerts |
| ![](https://img.shields.io/badge/4-Evening_sync-7fb89a?style=flat-square&labelColor=0f3d2e) | Nightly JSON backup → friend’s phone |
| ![](https://img.shields.io/badge/5-UI-c8e6d8?style=flat-square&labelColor=0f3d2e) | Turkish + English · light / dark / system |

---

## ✨ Features

<table>
<thead>
<tr>
<th align="left">Module</th>
<th align="left">What’s inside</th>
<th align="center">Status</th>
</tr>
</thead>
<tbody>
<tr>
<td><img src="https://img.shields.io/badge/Quote-0f3d2e?style=for-the-badge" alt="Quote" /></td>
<td>Multi-plate jobs, AMS color lines, stock ₺/kg, margin / rush / min price, WhatsApp + PDF</td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Filament-1f6b4f?style=for-the-badge" alt="Filament" /></td>
<td>Brand (Bambu, eSun…), material, color, remaining grams, reserve on print start</td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Jobs_&_Plan-c45c26?style=for-the-badge" alt="Jobs" /></td>
<td>Queue, checklist, day-by-day plates, photos, payment, reorder</td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Evening_sync-7fb89a?style=for-the-badge&labelColor=0f3d2e" alt="Sync" /></td>
<td>Versioned JSON backup, LWW merge, 21:00 reminder, system share sheet</td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Workshop-0f3d2e?style=for-the-badge" alt="Workshop" /></td>
<td>Product templates, profit summary, maintenance, suppliers, customer catalog <code>/m</code></td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Language_%26_Theme-1f6b4f?style=for-the-badge" alt="i18n" /></td>
<td>TR / EN UI, light · dark · system theme — Settings → Appearance &amp; language (persisted)</td>
<td><img src="https://img.shields.io/badge/✓_Ready-1f6b4f?style=flat-square" alt="Ready" /></td>
</tr>
<tr>
<td><img src="https://img.shields.io/badge/Cloud-6b7280?style=for-the-badge" alt="Cloud" /></td>
<td>Google Calendar — optional, not required (evening file sync is primary)</td>
<td><img src="https://img.shields.io/badge/Optional-c8e6d8?style=flat-square&labelColor=6b7280&color=0f3d2e" alt="Optional" /></td>
</tr>
</tbody>
</table>

---

## 🚀 Quick start

<div align="center">

### APK (recommended)

[![Sideload Docs](https://img.shields.io/badge/Install_guide-docs%2FANDROID__SIDELOAD.md-0f3d2e?style=for-the-badge&logo=android&logoColor=c8e6d8)](docs/ANDROID_SIDELOAD.md)

</div>

```bash
npm install
npm run apk:sync      # web build + Capacitor
npm run apk:debug     # debug APK (Android SDK required)
# or:  npm run apk:open  → Android Studio
```

| Output | Path |
|:---|:---|
| ![](https://img.shields.io/badge/APK-debug-1f6b4f?style=flat-square) | `android/app/build/outputs/apk/debug/app-debug.apk` |

Transfer to the phone → allow install from unknown sources → install → tap **LayerUp**.

<div align="center">

### Browser development

</div>

```bash
npm run dev
```

| Note | |
|:---|:---|
| ![](https://img.shields.io/badge/PWA-works-c8e6d8?style=flat-square&labelColor=0f3d2e) | Primary target is the APK |
| ![](https://img.shields.io/badge/Data-separate-c45c26?style=flat-square) | Chrome ↔ APK storage is not shared — export/import once |

---

## 🌙 Evening sync (2 phones)

```text
  ┌─────────┐   21:00 / Share     ┌─────────┐
  │ Phone   │ ─────────────────▶  │ Friend  │
  │    A    │   .json backup      │    B    │
  └─────────┘                     └─────────┘
       │                               │
   offline day                      Import
```

| Step | Action | Badge |
|:---:|:---|:---|
| 1 | Work offline all day | ![](https://img.shields.io/badge/Offline-0f3d2e?style=flat-square) |
| 2 | Settings → Export / Share | ![](https://img.shields.io/badge/Export-1f6b4f?style=flat-square) |
| 3 | WhatsApp / Drive / Bluetooth | ![](https://img.shields.io/badge/Share-c45c26?style=flat-square) |
| 4 | Import on the other phone | ![](https://img.shields.io/badge/Merge_LWW-7fb89a?style=flat-square&labelColor=0f3d2e) |

File: `layerup-backup-YYYY-MM-DD.json` · photos excluded by default

---

## 🛠 Scripts

| Command | What it does | |
|:---|:---|:---:|
| `npm run dev` | Vite development server | ![](https://img.shields.io/badge/dev-c8e6d8?style=flat-square&labelColor=0f3d2e) |
| `npm run build` | Web / PWA build | ![](https://img.shields.io/badge/build-1f6b4f?style=flat-square) |
| `npm test` | Costing · schedule · merge tests | ![](https://img.shields.io/badge/test-0f3d2e?style=flat-square) |
| `npm run apk:sync` | Build + `cap sync android` | ![](https://img.shields.io/badge/apk-c45c26?style=flat-square) |
| `npm run apk:open` | Open Android Studio | ![](https://img.shields.io/badge/studio-1f6b4f?style=flat-square) |
| `npm run apk:debug` | Assemble debug APK | ![](https://img.shields.io/badge/debug-0f3d2e?style=flat-square) |

---

## 🧩 Tech stack

<p>
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TS" />
  <img src="https://img.shields.io/badge/Tailwind-0f3d2e?style=for-the-badge&logo=tailwindcss&logoColor=c8e6d8" alt="Tailwind" />
  <img src="https://img.shields.io/badge/Dexie-1f6b4f?style=for-the-badge&logo=indexeddb&logoColor=white" alt="Dexie" />
  <img src="https://img.shields.io/badge/Capacitor-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor" />
</p>

`com.layerup.app` · LocalNotifications · Filesystem · Share

---

## 🔒 Privacy

| | |
|:---|:---|
| ![](https://img.shields.io/badge/Data-On_device-1f6b4f?style=for-the-badge) | Local-first Dexie |
| ![](https://img.shields.io/badge/Cloud-Not_required-0f3d2e?style=for-the-badge) | Evening file only when you share it |
| ![](https://img.shields.io/badge/Access-None-c45c26?style=for-the-badge) | No remote access to your phone |

---

<div align="center">

<img src="public/icons/icon-192.png" width="64" alt="LayerUp" />

### LayerUp — a little more order, every layer

[![Docs](https://img.shields.io/badge/Android_Sideload-Docs-0f3d2e?style=for-the-badge&logo=android&logoColor=c8e6d8)](docs/ANDROID_SIDELOAD.md)
[![License](https://img.shields.io/badge/Workshop-Use-1f6b4f?style=for-the-badge)](#)

</div>
