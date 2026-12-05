# LayerUp

Mobile-first PWA for a Bambu Lab A1 Combo print shop: quotes, product templates, jobs, day-by-day plate scheduling, stock, profit, workplaces, and a simple customer catalog.

## Quick start

```bash
npm install
npm run dev
```

Open the URL on Android Chrome → menu → **Add to Home screen**.

Works **fully offline** with IndexedDB (Dexie). Optional cloud sync and Google Calendar via env vars.

```bash
cp .env.example .env
```

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Workshop sync (optional) |
| `VITE_GOOGLE_CLIENT_ID` | Google Calendar OAuth (optional) |

Apply SQL in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) if using Supabase.

## Scripts

- `npm run dev` — local app
- `npm run build` — production build
- `npm test` — costing and schedule unit tests

## Main routes

- `/` home · `/teklif` quote · `/urunler` templates · `/isler` jobs · `/plan` schedule · `/stok` stock
- `/kar` profit · `/isyerleri` suppliers · `/m` customer catalog · `/siparisler` inbound orders · `/ayarlar` settings

UI language: Turkish. Brand: **LayerUp**.
