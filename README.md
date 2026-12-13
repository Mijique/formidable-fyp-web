# Formidable (Web)

Formidable ialah web app (PWA) jurulatih AI untuk **dumbbell bench press** (flat, incline dan decline). Kamera telefon menjejak rangka badan dengan MediaPipe Pose. App mengira rep secara automatik, menyemak teknik berdasarkan peraturan dalam pangkalan data, dan memberi maklum balas serta-merta melalui suara, rangka merah/hijau dan teks. Setiap set diberi Form Score (0–100).

App ini berjalan dalam browser pada iPhone (Safari) dan Android (Chrome), dan boleh dipasang ke Home Screen.

## Tech stack (semua RM0)

| Bahagian | Teknologi |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS v4 + komponen gaya shadcn/ui, PWA (vite-plugin-pwa) |
| AI | MediaPipe Pose Landmarker (berjalan dalam telefon, WASM/WebGL) + rule engine berasaskan pengetahuan (`web/src/ai`) |
| Backend | Express 5 + TypeScript + zod (REST API) |
| Pangkalan data | PostgreSQL: Supabase (production) atau PGlite (local, tanpa akaun) |
| Auth | Firebase Authentication (email/kata laluan + Google) |
| Hosting | Vercel Hobby (web), Render Free (API) |
| Ujian | Vitest + Supertest |

## Struktur folder

```text
FormidableFYP-Web/
├─ web/                 Frontend (React PWA)
│  ├─ src/ai/           Logik AI: sudut sendi, pengira rep, rule engine, skor, maklum balas
│  ├─ src/coach/        Skrin Live Coach, analisis video, ringkasan set
│  ├─ src/pages/        5 tab: Home, Workouts, Coach, Progress, Profile
│  └─ public/models/    Model pose_landmarker_lite.task
├─ server/              Backend (Express API)
│  ├─ src/db/schema.ts  Skema 3NF (11 jadual)
│  ├─ src/db/seed/      knowledge_base.json (latihan, peraturan, jadual PPL)
│  └─ src/routes.ts     Endpoint CRUD
└─ docs/                Dokumen perancangan
```

## Jalankan di laptop (tiada akaun diperlukan)

Perlu Node.js 20 atau lebih baharu.

1. Pasang pakej (sekali sahaja):

   ```powershell
   npm run install:all
   ```

2. Buka dua terminal. Terminal pertama, jalankan API:

   ```powershell
   npm run dev:api
   ```

3. Terminal kedua, jalankan web:

   ```powershell
   npm run dev:web
   ```

4. Buka http://localhost:5173 dalam Chrome.

Tanpa fail `.env`, app berjalan dalam **mod pembangunan**:

- Tiada skrin log masuk; semua data milik seorang pengguna tempatan.
- Data disimpan dalam `server/.data/` (PGlite). Padam folder itu untuk bermula semula.

## Uji pada telefon (iPhone / Android)

Kamera dalam browser hanya berfungsi melalui **https**. Ada dua cara percuma.

**Cara A: Cloudflare Tunnel** (paling mudah, berfungsi pada semua telefon)

1. Pasang `cloudflared` (sekali sahaja):

   ```powershell
   winget install --id Cloudflare.cloudflared
   ```

2. Jalankan API dan web seperti di atas, kemudian dalam terminal ketiga:

   ```powershell
   cloudflared tunnel --url http://localhost:5173
   ```

3. Buka pautan `https://....trycloudflare.com` yang dipaparkan pada telefon.

**Cara B: Wi-Fi yang sama, https sendiri**

1. Jalankan web dengan https:

   ```powershell
   $env:HTTPS='1'; npm run dev:web
   ```

2. Buka `https://<IP-laptop>:5173` pada telefon. Terima amaran sijil sekali (Safari: Show Details → visit this website).

Tip untuk iPhone:

- Tekan **Start Live Coach** dahulu (Safari hanya membenarkan suara selepas sentuhan).
- Untuk skrin penuh, pilih Share → Add to Home Screen.

## Jalankan ujian

```powershell
npm test
```

- `server/src/app.test.ts`: 6 ujian API (auth, katalog, profil, simpan set, statistik, padam, pengasingan data pengguna).
- `web/src/ai/ai.test.ts`: 15 ujian logik AI (sudut, pengira rep, rule engine, skor, cooldown maklum balas, streak).

## Deploy (percuma)

Buat akaun sendiri: GitHub, Supabase, Firebase (pelan Spark), Render dan Vercel. Tiada kad kredit diperlukan.

1. **GitHub**: push folder ini ke repo baharu.
2. **Supabase**: New project.
   - Pergi ke Connect → Session pooler, dan salin URI sambungan.
   - Jadual dan data asas dicipta secara automatik semasa API mula.
3. **Firebase**: New project.
   - Authentication → Sign-in method: aktifkan Email/Password dan Google.
   - Project settings → Add app → Web: salin config.
4. **Render**: New → Blueprint, kemudian pilih repo (fail `render.yaml` digunakan).
   - Isi `DATABASE_URL` (Supabase), `FIREBASE_PROJECT_ID`, dan `CORS_ORIGINS` (URL Vercel anda).
5. **Vercel**: Import repo dengan Root Directory = `web`.
   - Isi `VITE_API_URL` (URL Render) dan keempat-empat `VITE_FIREBASE_*`.
6. **Firebase**: Authentication → Settings → Authorized domains: tambah domain Vercel anda.

Contoh pemboleh ubah ada dalam `server/.env.example` dan `web/.env.example`.

### Had pelan percuma

- **Render Free** tidur selepas ~15 minit tanpa trafik. Permintaan pertama mengambil ~30–60 s. Buka app beberapa minit sebelum demo.
- **Supabase Free** dijeda selepas 7 hari tanpa aktiviti. Log masuk ke dashboard untuk menyambung semula.
- **Vercel Hobby** hanya untuk projek bukan komersial (sesuai untuk FYP).

## API ringkas

| Kaedah | Laluan | Fungsi |
| --- | --- | --- |
| GET | `/api/health` | Status server |
| GET | `/api/catalog` | Latihan, langkah, kesilapan biasa, peraturan AI, jadual PPL |
| GET / PATCH | `/api/me` | Baca / kemas kini profil |
| POST | `/api/sets` | Simpan set (dengan rep dan kesilapan) dalam satu transaksi |
| GET | `/api/sessions`, `/api/sessions/:id` | Senarai dan butiran sesi |
| DELETE | `/api/sessions/:id` | Padam sesi |
| GET | `/api/stats` | Skor 7 hari, streak, rekod peribadi, kesilapan utama |
| DELETE | `/api/me/data` | Padam semua data latihan |

## Selepas MVP (belum dibina)

- Model klasifikasi sendiri (dilatih dalam Google Colab) untuk menggantikan atau menyokong rule engine.
- Onboarding, notifikasi, carta penuh, dan video rep terburuk.
- Penukaran berat kg ↔ lb. Sekarang berat disimpan dalam unit yang dipilih semasa set dilakukan.
