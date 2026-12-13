# Formidable: Templat Perancangan Aplikasi (Android)

> Versi 2: dikemas kini dengan jawapan borang Bahagian 1–6, penyelesaian percanggahan, dan rubrik FYP kategori AI.
> Item `[____]` masih perlu anda isi. Item bertanda 💰 melibatkan kos. Nilai ambang bertanda *(anggaran)* perlu dikalibrasi dengan data rakaman sebenar.

---

## 0. Log keputusan

| Bidang | Keputusan |
|---|---|
| Platform | Android native: Kotlin + Jetpack Compose, minSdk 24 |
| Bahasa app | English (dokumen perancangan dalam Bahasa Melayu) |
| Pengguna sasaran | Ahli gim pertengahan; pemula yang mahu belajar bersenam di gim |
| Senaman dengan Live Coach | Flat, incline, decline dumbbell bench press |
| Jadual | Push, Pull, Leg tetap. Hari Pull dan Leg: panduan dan log sahaja |
| Akaun | Log masuk Google (Firebase Authentication) |
| Storan | Room (dalam telefon) + sync ke Firestore. Video rep terburuk kekal dalam telefon sahaja |
| Gaya visual | Gelap bertenaga |
| Kedudukan kamera | 2 kedudukan tetap: (A) sisi bangku, (B) hujung kaki bangku agak tinggi. Tiada cermin |
| Teguran | Suara + skeleton merah + teks; segera, *cooldown* 3 s, satu teguran pada satu masa |
| Mula set | Masukkan berat, tekan butang, kiraan detik 5 saat |
| Model MediaPipe | Lite sebagai lalai, Full jika telefon mampu |
| Telefon ujian | Kelas pertengahan, RAM 6–8 GB: `[model telefon]` |
| Penilaian | Ketepatan kiraan rep, ketepatan teguran (dua penilai + Cohen's kappa), SUS, FPS dan kependaman |
| Responden | 10–20 orang |
| Pengedaran | Fail APK, percuma |
| Pelan B (postur baring) | Uji minggu pertama; jika lemah, guna sudut siku sahaja (bahu–siku–pergelangan) dan model Full |

---

## 1. Gambaran keseluruhan

### 1.1 Penyataan masalah *(draf untuk poster dan tesis)*

1. Gym beginners and intermediate lifters often **lack** access to real-time feedback on their exercise form, because personal trainers are costly and not always available.
2. **Incorrect** pressing technique, such as insufficient range of motion, uncontrolled lowering and excessive elbow flare, **increases** shoulder load and the risk of injury while **reducing** training effectiveness.
3. Existing workout logging apps record sets and weight but **cannot** detect or correct form errors during the movement.

### 1.2 Objektif

- **Obj 1:** To identify the correct technique criteria and pose-based rules for flat, incline and decline dumbbell bench press from sports science literature.
- **Obj 2:** To develop Formidable, an Android application that uses MediaPipe Pose to score exercise form and give real-time corrective coaching.
- **Obj 3:** To test the accuracy of rep counting and form feedback, and the usability of Formidable with target users.

### 1.3 Nilai teras

- Teguran suara dan visual secara *real time* semasa set, seperti jurulatih peribadi
- Form Score (0–100) yang objektif bagi setiap rep, set dan sesi
- Pengetahuan teknik berasaskan literatur, disimpan sebagai data yang boleh dikembangkan
- Video diproses dalam telefon. Hanya rekod nombor yang disync ke awan

### 1.4 Tech stack (semua percuma)

| Komponen | Pilihan | Sebab |
|---|---|---|
| Bahasa | Kotlin | Bahasa rasmi Android; contoh rasmi MediaPipe guna Kotlin |
| UI | Jetpack Compose + Material 3 | Moden, komponen siap, sokong tema gelap |
| Kamera | CameraX (`Preview` + `ImageAnalysis`) | Terikat pada *lifecycle*, sesuai untuk ML |
| Pose | MediaPipe Tasks Vision `PoseLandmarker` (`LIVE_STREAM`) | 33 *landmark*, *on-device*, sokong GPU |
| Enjin AI | Enjin peraturan Kotlin yang membaca `ExerciseRule` dari pangkalan data | Boleh diterangkan, mudah dikembangkan |
| Storan tempatan | Room (SQLite) | SQL ternormal, berfungsi luar talian |
| Awan | Firebase Auth + Firestore (pelan Spark) | Percuma dalam had kuota |
| Suara | Android `TextToSpeech` (English) | Terbina dalam |
| Video rep terburuk | `MediaStore` / storan dalaman app | Tiada kos awan |
| Carta | Vico | Sumber terbuka untuk Compose |
| Notifikasi | `WorkManager` + `NotificationManager` | Peringatan berjadual tanpa pelayan |
| Analisis data (luar app) | Python + Google Colab | Kira kappa, *confusion matrix*, latih model pilihan |

### 1.5 Bottom navigation (Material 3 `NavigationBar`)

| # | Tab | Material Symbol | Fungsi ringkas |
|---|---|---|---|
| 1 | Home | `home` | Ringkasan harian dan mula senaman |
| 2 | Workouts | `fitness_center` | Perpustakaan senaman ikut Push/Pull/Leg |
| 3 | Live Coach | `sports_gymnastics` | Kamera, skeleton, skor dan teguran |
| 4 | Progress | `monitoring` | Carta dan sejarah |
| 5 | Profile | `person` | Profil dan tetapan |

- Setiap tab ada ikon dan label.
- Semasa set berjalan, `NavigationBar` disembunyikan (skrin penuh).

---

## 2. Templat setiap tab

### 2.1 Home

- **a. Tujuan:** Memberi ringkasan harian dan jalan pintas ke senaman yang dijadualkan.
- **b. Fungsi utama:**
  - Kad "Today's workout" ikut jadual PPL, dengan butang Start
  - Purata Form Score 7 hari (cincin skor + carta mini)
  - Streak hari bersenam berturut-turut
  - Berat terakhir dan PR bagi setiap variasi bench press
  - Tip form harian, dipilih ikut kesilapan paling kerap pengguna
- **c. Komponen UI:** `TopAppBar` dengan foto Google, `ElevatedCard`, `CircularProgressIndicator`, carta mini Vico, `FilledButton` "Start"
- **d. Aliran pengguna:**
  1. Kali pertama: onboarding (lihat 2.1.1)
  2. Buka app dan lihat kad Today's workout
  3. Tekan Start: hari Push pergi ke Live Coach; hari Pull/Leg pergi ke log manual
- **e. Data:** `User`, `ScheduleDay`, `WorkoutSession` terkini, PR (dikira daripada `SetRecord`), `MistakeEvent` (untuk tip)
- **f. AI:** Tip harian dan cadangan fokus dipilih berdasarkan `MistakeEvent` paling kerap (contoh: kerap turun terlalu laju, jadi tip tentang tempo)
- **g. Edge case:**
  - Tiada sesi lagi: kad "Start your first session"
  - Hari rehat: kad rehat dengan ringkasan minggu
  - Luar talian: papar data Room, sync kemudian

#### 2.1.1 Onboarding

1. Log masuk Google
2. Soal selidik ringkas: tahap pengalaman (beginner / intermediate), unit kg/lb, berat dumbbell biasa, hari bersenam
3. Tutorial langkah demi langkah: fungsi setiap tab, cara letak telefon untuk kedudukan A dan B, cara mula set
4. Kebenaran kamera dan notifikasi (diminta pada masa yang sesuai, bukan sekali gus)

#### 2.1.2 Notifikasi

- Peringatan bersenam pada masa pilihan pengguna, hanya pada hari bersenam
- Teks contoh: "Push day today. Ready for your incline press?"

### 2.2 Workouts

- **a. Tujuan:** Perpustakaan senaman PPL lengkap dengan panduan teknik.
- **b. Fungsi utama:**
  - Senarai disusun ikut hari Push, Pull, Leg
  - Lencana "Live Coach" pada 3 variasi bench press; senaman lain bertanda "Guide + log"
  - Halaman detail: video demo (rakaman sendiri), otot sasaran, kesilapan biasa, arahan letak telefon, sudut bangku yang betul, langkah demi langkah
- **c. Komponen UI:** `PrimaryTabRow` (Push/Pull/Leg), `LazyColumn` kad senaman, halaman detail dengan `ExtendedFloatingActionButton` "Start with Live Coach"
- **d. Aliran pengguna:**
  1. Pilih tab hari
  2. Tekan kad senaman
  3. Tonton demo dan baca langkah
  4. Tekan Start (Live Coach atau log manual)
- **e. Data:** `Exercise` (dimuat dari Firestore/Room, **bukan hard-coded**), `ScheduleDay`
- **f. AI:** Halaman detail memaparkan peraturan dan sumbernya dari `ExerciseRule` (contohnya "Lower until the dumbbells reach chest level")
- **g. Edge case:**
  - Video demo gagal dimuat: papar gambar kecil dan teks langkah
  - Senaman Pull/Leg: tiada butang Live Coach
- **Senarai senaman Pull dan Leg (log sahaja):** `[____]`, `[____]`, `[____]`

### 2.3 Live Coach (tab tengah)

- **a. Tujuan:** Mengesan postur, mengira rep, memberi skor dan menegur kesilapan serta-merta.
- **b. Fungsi utama:**
  - Pilih variasi dan kedudukan kamera (A: sisi, B: hujung kaki tinggi)
  - Semakan sudut bangku sebelum set (kedudukan A)
  - Masukkan berat; rep dikira automatik
  - Skeleton overlay (hijau betul, merah salah), kaunter rep, skor langsung
  - Teguran suara English + teks, *cooldown* 3 s
  - Ringkasan selepas set: rep, Form Score, kesilapan utama, ulang tayang video rep terburuk, pemasa rehat, cadangan berat set seterusnya
- **c. Komponen UI:** `PreviewView` (melalui `AndroidView`), `Canvas` skeleton, `OutlinedTextField` berat, butang Start dengan kiraan detik 5 s, *banner* teguran, `ModalBottomSheet` ringkasan
- **d. Aliran pengguna:**
  1. Pilih variasi dan kedudukan kamera; lihat gambar panduan letak telefon
  2. Masukkan berat (lalai: berat set lepas)
  3. Tekan Start, kiraan detik 5 s, baring dan angkat dumbbell
  4. Bersenam sambil menerima teguran
  5. Set tamat secara automatik apabila tiada pergerakan selama `[__]` s, atau pengguna tekan Stop
  6. Ringkasan set, kemudian pemasa rehat
  7. Ulang untuk set seterusnya, atau tamat sesi; data disimpan
- **e. Data:** `WorkoutSession`, `SetRecord`, `RepRecord`, `MistakeEvent`, fail video rep terburuk (laluan tempatan dalam `SetRecord`)
- **f. AI:** Lihat Bahagian 4 dan 5
- **g. Edge case:**
  - Kebenaran kamera ditolak: skrin penerangan dengan butang ke Settings
  - *Visibility landmark* bahu/siku/pergelangan < 0.5: "Adjust the phone so your arms are fully visible"
  - Sudut bangku tidak sepadan dengan variasi: amaran sebelum mula (tidak menghalang)
  - FPS < 15: tukar ke Lite dan papar amaran
  - App ke *background*: jeda set dan simpan data separa
  - Lebih seorang dalam bingkai: `numPoses = 1`; arahkan pengguna mengelak orang lain dalam bingkai

### 2.4 Progress

- **a. Tujuan:** Menunjukkan peningkatan teknik, kekuatan dan konsistensi.
- **b. Fungsi utama:**
  - Trend Form Score (minggu / bulan / semua)
  - Trend berat dan PR bagi setiap variasi
  - Kesilapan paling kerap
  - Volume mingguan (set × rep × berat)
  - Kalendar sesi
  - Sejarah sesi: lihat, betulkan berat, padam sesi
- **c. Komponen UI:** `SegmentedButton` julat masa, carta garis dan bar Vico, kalendar, `LazyColumn` sesi, `AlertDialog` padam
- **d. Aliran pengguna:**
  1. Lihat ringkasan
  2. Tukar julat masa atau variasi
  3. Tekan sesi untuk detail rep dan kesilapan
  4. Betulkan berat atau padam sesi jika perlu
- **e. Data:** Pertanyaan agregat Room ke atas `WorkoutSession`, `SetRecord`, `RepRecord`, `MistakeEvent`
- **f. AI:** Ayat insight berasaskan peraturan (contoh: "Your depth improved 12% this month")
- **g. Edge case:**
  - Kurang daripada 3 sesi: keadaan kosong dengan galakan
  - Video rep terburuk sudah dipadam atau app dipasang semula: papar "Video not available on this device"

### 2.5 Profile

- **a. Tujuan:** Mengurus profil dan tetapan.
- **b. Fungsi utama:**
  - Nama dan foto dari Google; tahap pengalaman
  - Tinggi dan berat badan (pilihan, pengguna tambah sendiri)
  - Tetapan: suara on/off, masa rehat lalai, unit kg/lb, masa notifikasi
  - Log keluar; padam akaun dan semua data
- **c. Komponen UI:** `ListItem` + `Switch`, `DropdownMenu`, `AlertDialog` pengesahan
- **d. Aliran pengguna:** Buka Profile, ubah tetapan, simpan automatik (DataStore + `User`)
- **e. Data:** `User` (Room + Firestore), keutamaan (DataStore)
- **f. AI:** Tahap pengalaman melaraskan toleransi ambang (lihat 4.5)
- **g. Edge case:**
  - Padam akaun: pengesahan dua langkah, padam Firestore, Room dan video tempatan
  - Gagal sync: cuba semula automatik dengan `WorkManager`

---

## 3. Pangkalan pengetahuan, dataset dan pangkalan data

### 3.1 Pangkalan pengetahuan peraturan (`ExerciseRule`)

Peraturan disimpan sebagai data, bukan kod. Enjin peraturan membacanya semasa *runtime*, jadi senaman baharu boleh ditambah tanpa ubah kod.

```json
{
  "ruleId": "flat_depth_A",
  "exerciseId": "flat_db_press",
  "cameraPosition": "A_side",
  "mistakeCode": "SHALLOW_DEPTH",
  "joints": [[12,14,16],[11,13,15]],
  "metric": "min_angle_per_rep",
  "operator": ">",
  "threshold": 90,
  "beginnerTolerance": 10,
  "severity": "form",
  "priority": 2,
  "message": "Lower the dumbbells to chest level",
  "source": "Human Kinetics; Myprotein"
}
```

- **Langkah untuk senaman baharu:** kaji literatur, tulis peraturan, rakam data, kalibrasi ambang, kemudian tambah rekod.
- Lajur `source` membuktikan setiap peraturan berasaskan literatur (kriteria AI I).

### 3.2 Dataset rakaman sendiri

| Perkara | Rancangan |
|---|---|
| Responden | 10–20 orang (pemula dan pertengahan) |
| Tugas setiap responden | Bagi setiap variasi: 1 set ~8 rep di setiap kedudukan kamera, termasuk 2–3 rep salah yang diarahkan (contoh: separuh julat, turun laju) supaya setiap jenis kesilapan ada contoh |
| Data disimpan | Urutan *landmark* dan sudut setiap *frame* (CSV/JSON) + video untuk pelabelan |
| Pelabelan | Dua penilai melabel setiap rep secara berasingan (lihat 6.2) |
| Kegunaan | Kalibrasi ambang, ujian ketepatan, latihan model (pilihan) |
| Etika | Borang persetujuan; video tidak dikongsi; data ditanpanamakan; patuhi PDPA 2010 |

### 3.3 Model ML (pilihan, nilai tambah)

- Latih pengelas kecil (contohnya Random Forest atau MLP) dengan ciri sudut setiap rep di Google Colab, kemudian eksport ke TensorFlow Lite.
- Bandingkan ketepatan **enjin peraturan vs model ML** dalam tesis.
- Lakukan hanya selepas enjin peraturan berfungsi sepenuhnya.

### 3.4 Reka bentuk pangkalan data (Room, ternormal)

| Entiti | Medan utama | Hubungan |
|---|---|---|
| `User` | userId (PK), name, photoUrl, level, unit, heightCm?, weightKg?, restSec, voiceOn, reminderTime | 1–N `WorkoutSession` |
| `Exercise` | exerciseId (PK), name, day (PUSH/PULL/LEG), muscles, benchAngleMin, benchAngleMax, liveCoach (bool), demoVideoUrl, steps | 1–N `ExerciseRule` |
| `ExerciseRule` | ruleId (PK), exerciseId (FK), cameraPosition, mistakeCode, joints, metric, operator, threshold, beginnerTolerance, priority, message, source | N–1 `Exercise` |
| `ScheduleDay` | dayOfWeek (PK), splitDay (PUSH/PULL/LEG/REST) | – |
| `WorkoutSession` | sessionId (PK), userId (FK), date, splitDay, avgFormScore, synced | 1–N `SetRecord` |
| `SetRecord` | setId (PK), sessionId (FK), exerciseId (FK), cameraPosition, weight, reps, setFormScore, worstRepVideoPath? | 1–N `RepRecord` |
| `RepRecord` | repId (PK), setId (FK), index, repScore, minElbowAngle, maxElbowAngle, eccentricSec, maxFlareAngle? | 1–N `MistakeEvent` |
| `MistakeEvent` | eventId (PK), repId (FK), mistakeCode, timestampMs | N–1 `RepRecord` |

**Struktur Firestore:**
- `exercises/{exerciseId}`
- `exercise_rules/{ruleId}`
- `users/{uid}`
- `users/{uid}/sessions/{sessionId}/sets/{setId}` (rep dan kesilapan sebagai *subcollection* atau *array*)

### 3.5 CRUD untuk kriteria asas rubrik

| Operasi | Di mana |
|---|---|
| Create | Sesi, set, rep, kesilapan (Live Coach); profil (onboarding) |
| Read | Home, Workouts, Progress, peraturan untuk enjin AI |
| Update | Profil dan tetapan; betulkan berat set (Progress) |
| Delete | Padam sesi (Progress); padam akaun (Profile) |

---

## 4. Logik Form Score: dumbbell bench press

### 4.1 Landmark dan metrik

| Metrik | Landmark (kiri / kanan) | Kedudukan kamera |
|---|---|---|
| Sudut siku | 11-13-15 / 12-14-16 | A dan B |
| Sudut siku kembang (lengan atas–badan) | 23-11-13 / 24-12-14 | B sahaja |
| Sudut badan (sudut bangku) | Garis 11→23 berbanding mendatar | A sahaja |
| Tempo fasa turun | Masa dari siku < 155° hingga sudut minimum | A dan B |
| Simetri kiri–kanan | Beza sudut siku kiri dan kanan | B sahaja |

```
angle(A, B, C) = acos( (BA · BC) / (|BA| × |BC|) )   // sudut di titik B
```

### 4.2 Pengesanan rep (*state machine*)

```
TOP        : purata sudut siku > 160°
DESCENDING : sudut < 155° dan menurun          → mula kira masa turun
BOTTOM     : sudut minimum dicapai
ASCENDING  : sudut meningkat > 10° dari minimum
TOP semula (> 160°) → rep += 1, kira repScore
```

- *Smoothing:* purata bergerak 5 *frame*
- Rep hanya dikira jika *visibility* bahu, siku dan pergelangan > 0.5
- Pelan B: jika *landmark* badan kurang stabil semasa baring, guna sudut siku sahaja dan model Full

### 4.3 Skor setiap rep (0–100) *(anggaran, perlu kalibrasi)*

| Komponen | Pemberat (A) | Pemberat (B) | Skor penuh | Skor 0 |
|---|---|---|---|---|
| Kedalaman (siku minimum) | 35% | 30% | ≤ 90° | ≥ 125° |
| Lockout (siku maksimum) | 25% | 20% | ≥ 165° | ≤ 140° |
| Tempo turun | 40% | 25% | ≥ 2.0 s | ≤ 0.6 s |
| Siku kembang | – | 25% | ≤ 60° | ≥ 85° |

```
c          = clamp((buruk - nilai) / (buruk - baik), 0, 1)
repScore   = Σ(c × pemberat) × 100
setScore   = purata(repScore)
sessionScore = purata(setScore)
```

**Label skor:** 90–100 Excellent · 75–89 Good · 50–74 Needs work · < 50 Redo

### 4.4 Semakan sudut bangku (kedudukan A, sebelum set)

| Variasi | Julat sudut badan dibenarkan *(anggaran)* | Sasaran literatur |
|---|---|---|
| Flat | −10° hingga 10° | 0° |
| Incline | 25° hingga 50° | 30° (julat 30–45°) |
| Decline | −35° hingga −10° | −15° hingga −30° |

### 4.5 Adaptasi (kriteria AI V)

- **Ikut tahap:** pemula diberi toleransi `beginnerTolerance` (contoh: +10° kedalaman, +10° siku kembang)
- **Cadangan berat set seterusnya** *(peraturan cadangan saya, bukan dari literatur)*:
  - Semua rep sasaran tercapai **dan** setScore ≥ 85: naik 1 langkah (2 kg / 5 lb)
  - setScore 70–84: kekalkan berat
  - setScore < 70 atau rep < sasaran − 2: turun 1 langkah dan fokus teknik
- **Model:** tukar ke Lite secara automatik jika FPS < 15

---

## 5. Peraturan maklum balas Live Coaching

**Peraturan am:**
- Kesilapan mesti berterusan ≥ 5 *frame*, atau dikesan di hujung fasa, sebelum teguran dicetuskan
- *Cooldown* 3 s bagi setiap teguran
- Satu teguran pada satu masa, mengikut keutamaan: keselamatan (siku kembang), kemudian kedalaman, kemudian tempo, kemudian lockout

| Kod | Kesilapan | Kedudukan | Peraturan pengesanan *(anggaran)* | Mesej (English) | Jenis |
|---|---|---|---|---|---|
| SHALLOW_DEPTH | Turun tidak cukup dalam | A, B | Siku minimum > 90° sebelum naik | "Lower the dumbbells to chest level" | Suara + visual |
| NO_LOCKOUT | Tidak lurus penuh di atas | A, B | Siku maksimum < 160° sebelum turun semula | "Fully extend your arms at the top" | Suara + visual |
| FAST_ECCENTRIC | Turun terlalu laju | A, B | Masa turun < 1.5 s | "Slow down on the way down" | Suara + visual |
| ELBOW_FLARE | Siku terlalu kembang | B | Sudut 23-11-13 > 70° di bahagian bawah | "Tuck your elbows to about 45 degrees" | Suara + visual |
| WRONG_BENCH_ANGLE | Sudut bangku tidak sepadan | A | Sudut badan di luar julat 4.4 | "Check your bench angle for this variation" | Teks (sebelum set) |
| `[____]` | `[____]` | `[____]` | `[____]` | `[____]` | `[____]` |

---

## 6. Pelan penilaian (Obj 3)

### 6.1 Ketepatan kiraan rep

- Bandingkan kiraan app dengan kiraan manual daripada video
- **Metrik:** ketepatan (%) dan *mean absolute error* bagi setiap set
- **Sasaran:** ≥ `[95]`%

### 6.2 Ketepatan teguran (dua penilai + Cohen's kappa)

1. Penilai 1 dan Penilai 2 (`[nama / latar belakang]`) dilatih dengan kriteria teknik dalam Bahagian 5
2. Kedua-duanya melabel setiap rep dalam video secara berasingan: betul, atau jenis kesilapan
3. Kira **Cohen's kappa** bagi setiap jenis kesilapan. Rujukan tafsiran Landis & Koch: 0.61–0.80 *substantial*, > 0.80 *almost perfect*
4. Selesaikan percanggahan melalui perbincangan berpandukan kriteria literatur, untuk mendapatkan label konsensus (*ground truth*)
5. Bandingkan teguran app dengan label konsensus. Laporkan *confusion matrix*, *precision*, *recall* dan F1 bagi setiap jenis kesilapan

### 6.3 Kebolehgunaan

- Soal selidik **SUS** (10 soalan) selepas responden guna app
- Skor > 68 dianggap melebihi purata

### 6.4 Prestasi

- FPS purata (Lite vs Full) di telefon ujian
- Kependaman dari kesilapan berlaku hingga teguran keluar (sasaran < 300 ms)

### 6.5 Nilai kepada pengguna *(pilihan)*

- Purata Form Score responden pada sesi 1 berbanding sesi 3

---

## 7. Senarai semak rubrik

### 7.1 Product development: kriteria asas (5 markah)

- [ ] Kotlin native, tiada platform no-code/low-code
- [ ] Senaman, peraturan, tip dan jadual dimuat dari pangkalan data (tiada *hard-coded*)
- [ ] ERD ternormal (Bahagian 3.4) dan CRUD lengkap (Bahagian 3.5)

### 7.2 Kriteria khusus AI (10 markah)

- [ ] **I. Dataset/pengetahuan:** `ExerciseRule` dengan sumber literatur + dataset rakaman sendiri
- [ ] **II. Teknik AI:** MediaPipe Pose (*vision*) + enjin peraturan (*inference*); model ML pilihan
- [ ] **III. Integrasi:** hasil AI mengawal Live Coach, disimpan, dan dipaparkan di Home dan Progress
- [ ] **IV. Nilai pengguna:** bukti peningkatan Form Score dan maklum balas responden
- [ ] **V. Responsif/adaptif:** FPS dan kependaman diukur; ambang ikut tahap; cadangan berat; tukar model automatik

### 7.3 Poster (30 markah)

- [ ] Abstrak mengandungi 5 elemen: pengenalan, masalah, objektif, metodologi, keputusan
- [ ] Penyataan masalah dengan kata negatif + 3 objektif (identify / develop / test)
- [ ] Metodologi: model proses perisian `[Agile Scrum / Prototaip berulang]` dengan fasa lengkap
- [ ] Keputusan: *confusion matrix*, graf ketepatan, skor SUS
- [ ] Potensi komersial: pusat kecergasan universiti, gim komuniti, jurulatih peribadi, pengguna senaman sendiri
- [ ] Visual: tema gelap bertenaga, tangkapan skrin dan gambar skeleton

### 7.4 Lain-lain

- [ ] Product readiness: senarai keperluan fungsian dan bukan fungsian semuanya berfungsi; video demo sandaran untuk hari pameran
- [ ] GUI: susun atur Material 3 yang konsisten, tema gelap, komponen sesuai
- [ ] Ethics/komitmen: borang persetujuan responden, log mesyuarat dengan penyelia

---

## 8. Risiko dan pelan B

| Risiko | Tanda awal | Pelan B |
|---|---|---|
| MediaPipe kurang tepat semasa baring | *Visibility* rendah, skeleton melompat | Sudut siku sahaja + model Full (keputusan P5) |
| FPS rendah | < 15 FPS | Lite, resolusi 640×480, `STRATEGY_KEEP_ONLY_LATEST` |
| Teguran palsu terlalu kerap | Responden keliru | Naikkan ambang atau syarat *frame*; kalibrasi dengan dataset |
| Suara bertindih | Teguran berturut-turut | *Cooldown* 3 s dan keutamaan |
| Kuota Firestore | Ralat kuota | Kurangkan kekerapan sync; data kekal dalam Room |
| Cahaya kurang di dewan pameran | Skeleton tidak stabil | Video demo sandaran |

---

## 9. Keputusan yang masih terbuka

1. Model telefon ujian yang tepat: `[____]`
2. Senaman Pull dan Leg untuk log: `[____]`
3. Siapa Penilai 1 dan Penilai 2: `[____]`
4. Model proses perisian untuk metodologi: `[____]`
5. Sasaran rep setiap set (untuk cadangan berat): `[____]`
6. Masa tanpa pergerakan sebelum set tamat automatik: `[__]` s
7. Latih model ML pilihan (Bahagian 3.3): `[Ya / Tidak]`

---

## 10. Rujukan teknik

- Noteboom et al. (2024). Effects of bench press technique variations on musculoskeletal shoulder loads and potential injury risk. *Frontiers in Physiology*. https://pubmed.ncbi.nlm.nih.gov/38974522/
- Rodríguez-Ridao et al. (2020). Effect of five bench inclinations on the electromyographic activity of the pectoralis major, anterior deltoid, and triceps brachii. https://pmc.ncbi.nlm.nih.gov/articles/PMC7579505
- Non-uniform excitation of the pectoralis major muscle during flat and inclined bench press exercises (2021). https://pubmed.ncbi.nlm.nih.gov/34644424/
- Lauver et al. (2016). Influence of bench angle on upper extremity muscular activation during bench press exercise. https://pubmed.ncbi.nlm.nih.gov/25799093/
- Human Kinetics: How to perform a dumbbell bench press. https://us.humankinetics.com/blogs/excerpt/how-to-perform-a-dumbbell-bench-press
- Cleveland Clinic: Bench press form. https://health.clevelandclinic.org/bench-press-form
- Myprotein: Dumbbell bench press. https://myprotein.com/blog/training/dumbbell-bench-press
- Healthline: Decline bench. https://www.healthline.com/health/decline-bench
- NFPT: How to do a decline bench press with dumbbells. https://www.nfpt.com/blog/how-to-do-a-decline-bench-press-with-dumbbells
- Disyorkan untuk tesis: NSCA, *Essentials of Strength Training and Conditioning* (dapatkan di perpustakaan universiti)
