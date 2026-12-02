# PANDUAN MIGRASI — Perhitungan Berat ke Data Model
## Laporan Stock Opname (Full Power Query → Power Query + DAX)

> **📦 STATUS FILE (UPDATE v12 — INDIKASI ENAM KOMPONEN + AUDIT RUMUS 2.4):**
> **`SAMPEL 2.xlsx`** kini memakai `F_Deviasi` **v12**: kolom **`Indikasi`**
> kini mendeteksi **SELURUH penyebab deviasi rumus Bab 2.4 Modul Panduan
> Stock Opname** — bukan hanya waste/BM/penjualan. Tiga sinyal statistik
> baru (pola & syarat sama dengan v11: median hari-positif, >= 5 hari):
> **`susutLow`** (susut < ½ median — "Kemungkinan SUSUT belum diinput /
> belum lengkap … Cek INPUT SUSUT"), **`trialLow`** (trial < ½ median —
> "Kemungkinan TRIAL belum diinput / belum lengkap … Cek INPUT TRIAL
> BAHAN"), dan **`keluarBias`** (Barang Keluar < ½ median — "… padahal
> biasanya ada Barang Keluar sekitar X per hari. Kemungkinan retur/mutasi
> belum diinput"). Dengan ini keenam komponen rumus 2.4 semuanya punya
> deteksi: Barang Masuk → `bmGhost` + cabang stok-naik; penjualan →
> `bomHabit` + cabang SO-copy; Waste → `wasteLow`; Susut → `susutLow`;
> Trial → `trialLow`; Barang Keluar → `keluarBias` + penyebutan eksplisit
> di semua cabang umum. **Angka/Value TIDAK berubah 1 sel pun** — pipeline
> nilai byte-identik v11 (54 baris teks v11 tetap byte-identik; hanya blok
> IndText + 3 median + call-site yang disisip). Audit rumus 2.4 terhadap
> angka produksi (pivot cache file asli, 102 item x 31 hari): **SEMUA
> identitas 3.162/3.162 LULUS** — lihat seksi **"RUMUS INTI BAB 2.4 MODUL
> ↔ IMPLEMENTASI"** di bawah dan skrip `validasi_rumus_2_4.py`.
> Snapshot J14/R4 tidak berubah (cabang bmGhost & "terjawab sebagian"
> dipertahankan sebelum sinyal baru). Aktivasi: buka `SAMPEL 2.xlsx` →
> **Data → Refresh All** → double-click pivot CEK DEVIASI HARIAN.
>
> **📦 STATUS FILE (UPDATE v10 — INDIKASI SELARAS MODUL PANDUAN STOCK OPNAME):**
> **`SAMPEL 2.xlsx`** kini memakai `F_Deviasi` **v10**: kolom
> **`Indikasi`** pada kartu drillthrough (double-click pivot CEK DEVIASI
> HARIAN / AKUMULASI) direvisi agar **selaras Modul Panduan Stock Opname**
> (dokumen internal Versi 2.1/2026): setiap label kini berformat
> **`KODE | pola — dugaan penyebab (rujukan Kasus modul) | Cek pertama: SHEET`**
> mengikuti kerangka **Tabel 17 Bab 8.8** (pola deviasi → dugaan penyebab →
> tempat cek pertama) dan **Tabel 8 Bab 8.1** (arah dampak), dengan rujukan
> **34 Kasus Bab 8** plus rumus inti **Bab 2.4** dan contoh analisa
> **Bab 9.2**. Kode v9 tetap di depan (mudah difilter/di-group) dan tiap kode
> punya **satu teks persis** (deterministik). Perbaikan substansi penting:
> (1) baris `5.LOSS/SURPLUS` **tidak lagi menyalahkan waste/susut/trial**
> ("Loss karna Waste/Susut" dihapus) karena menurut Bab 2.4 modul
> *Loss/Surplus = Deviasi − Waste − Susut − Trial* — komponen itu SUDAH
> diperhitungkan; (2) `Keterangan` baris `5.LOSS/SURPLUS` kini khusus
> ("Loss/Surplus tak terjelaskan setelah dikurangi Waste, Susut, dan
> Trial" — selaras Tabel 6 Bab 5.2); (3) setiap kode menyebut **tempat cek
> pertama** sesuai modul (INPUT BARANG MASUK, INPUT SO HARIAN, INPUT BARANG
> KELUAR, WASTE/SUSUT/TRIAL, sheet PENJUALAN). **Angka/Value TIDAK berubah
> sedikit pun** — hanya teks label; logika & urutan kondisi identik v8/v9.
> Diterapkan pada: **`SAMPEL 2.xlsx`** (query M di DataMashup + 2 snapshot
> drillthrough: Sheet3 & Detail1) dan **`Section1_Revisi.m`**.
> `Sampel Baru (Hasil Migrasi).xlsx` tetap v9 — upgrade dengan paste
> `F_Deviasi` dari `Section1_Revisi.m` (Sub-A).
> **Aktivasi:** buka `SAMPEL 2.xlsx` → **Data → Refresh All** (atau
> CTRL+ALT+F5) → model terisi label v10 → double-click sel pivot untuk
> melihat kartu 11 baris. Legenda lengkap: seksi **"LEGENDA INDIKASI v11"** (label kini kalimat sederhana siap-baca tim operasional).
>
> **📦 STATUS FILE (UPDATE v9 — `F_Deviasi` EMISI LONG VERTIKAL + INDIKASI BARU):**
> deliverable **`Sampel Baru (Hasil Migrasi).xlsx`** kini memakai `F_Deviasi`
> **v9**: skema berubah dari 18 kolom (lebar) menjadi **10 kolom long vertikal** —
> setiap (item × hari × JENIS) kini diwakili **11 baris** (1 baris hasil + 10 baris
> rincian konteks: SO_KEMARIN, BARANG MASUK, BARANG KELUAR, BOM, STOK SEHARUSNYA,
> SO, STOCK AWAL, WASTE, SUSUT, TRIAL) → total baris 18.972 → **208.692**.
> **Angka pivot TIDAK berubah 1 sel pun** (paritas Sum of Value & [Akumulasi]
> 18.972/18.972 — baris konteks bernilai `Value=null` diabaikan SUM). Yang berubah:
> (1) **double-click sel pivot kini menampilkan kartu 11 baris ke bawah**
> (sebelumnya 1 baris × 18 kolom ke samping) — jauh lebih mudah dibaca;
> (2) kolom **Indikasi** kini **kode ringkas** (`R1+cek`, `R2`, `R3`, `R3+BM`,
> `WST-penuh/sebagian/lebih`, `NOISE`, `R4+`, `R5-`, `R0`, `COM<0-flag` —
> legenda lengkap di seksi **"LEGENDA INDIKASI v9"**) menggantikan kalimat
> panjang; **975 baris** mendapat label baru yang lebih tajam (204 `COM<0-flag`
> + 400 `WST-*` + 356 `R1+cek` + 14 `R3+BM` + 1 `NOISE`) — hasil audit logika
> Indikasi lama. Validasi v9: nilai vs cache **15.765 persis + 45 known-fix
> hari-1, 0 mismatch**; COM **3.153 + 9, 0 anomali**; struktur blok 11-baris
> 100% utuh; struktur workbook **66/66 LULUS**. `F_HasilSO`/`Metric` **tidak
> disentuh** (identik v8). Sudah termigrasi v1–v8? Ikuti "UPGRADE" Sub-A
> (paste ulang `F_Deviasi`, ± 3 menit).
>
> **📦 (UPDATE v8 — RE-BASE KE "Sampel Baru.xlsx", PERIODE SEPTEMBER 2026):**
> file xlsx hasil migrasi di repo ini kini berbasis **`Sampel Baru.xlsx`**
> (produksi Anda, data September 2026) → deliverable **`Sampel Baru (Hasil
> Migrasi).xlsx`**. Logika `F_Deviasi`/`F_HasilSO`/`Metric` **tidak berubah
> sedikit pun dari v7** (blok M verbatim); yang berubah adalah **basis M-nya**:
> file produksi baru Anda membawa (1) **refactor performa P0-3** —
> `Table.ReplaceValue` native menggantikan `Table.TransformColumns` lambda di
> `fnProcessLinkLookup`/`fnProcessSOHarian`, dan (2) query otomatis Excel
> **`Errors in Raw Rekap Mentah [FINAL]`** → total kini **45 query** (masuk
> folder 5. OUTPUT). Semua angka divalidasi ulang ke pivot cache file baru:
> F_Deviasi **15.765 persis + 45 known-fix hari-1, 0 mismatch**; COM **3.153
> persis + 9 known-fix, 0 anomali**; F_HasilSO **37.169 sel 100% persis**;
> struktur workbook **66/66 LULUS**.
>
> ⚠️ **CATATAN PENTING TENTANG FILE SAMPEL BARU ANDA (audit forensik):**
> ada **3 lapis waktu** di `Sampel Baru.xlsx` — (L1) sheet REKAP MENTAH
> terakhir di-refresh PALING LAMA: **40 sel SO basi** (KABEL TIES 18 hari +
> CHEESECAKE/UDANG d30 + 21 item d31); (L2) pivot cache di-refresh 01-Nov
> 00:36 & 06:45 — masih ketinggalan **4 sel** karena Anda masih mengedit
> INPUT SO HARIAN SETELAH refresh terakhir (BAKSO HALUS pcs d5/7/8 =
> 64/154/44; CABE RAWIT "Cabe Giling" d30 = 1,44); (L3) INPUT SO HARIAN =
> data terbaru. **Solusi: cukup Data → Refresh All di Excel** — semua lapis
> akan sinkron ke input terbaru. Validasi v8 memakai cache (L2) sebagai
> ground truth karena itu output query produksi ter-refresh.
>
> **📦 (UPDATE v7 — CEK DEVIASI HARIAN: + `6.PEMAKAIAN (COM)` + AUDIT PERFORMA):**
> file xlsx di repo ini SUDAH DIREVISI LANGSUNG. Pembaruan v7:
> `F_Deviasi` kini memuat baris hitung **`6.PEMAKAIAN (COM)`** sebagai
> **nilai `JENIS`** di pivot **CEK DEVIASI HARIAN & AKUMULASI** — rumus
> produksi: *pemakaian = (SO kemarin | STOK AWAL utk hari-1) + Barang
> Masuk − Barang Keluar − SO hari ini*, dirantai per item urut hari
> (pola rantai `SO_KEMARIN`). **Skema tabel tetap 18 kolom** (COM =
> baris baru lewat unpivot, BUKAN kolom baru) → double-click tetap
> menampilkan 18 kolom persis sampel; total baris 15.810 → 18.972
> (+3.162 = 102 item × 31 hari). Bonus deep-audit performa: 5 metrik +
> COM kini **single-pass di `Table.Group`** (menggantikan 5
> `Table.AddColumn` full-scan) + sort rantai tanpa cast per baris —
> lihat seksi **"AUDIT PERFORMA v7"** di bawah. Validasi v7: 15.810
> baris metrik lama **tetap 15.765 persis + 45 known-fix**; identitas
> **COM = BOM − 1.DEVIASI** dicek langsung ke angka asli cache1:
> **3.153 persis + 9 known-fix hari-1, 0 anomali**; struktur workbook
> **65/65 LULUS** (`so-surgery/updates/validate_fdeviasi.py`). Tabel
> `Metric` (opsional) ikut jadi 6 nilai. Sudah termigrasi v1–v6?
> Ikuti "UPGRADE" Sub-A (paste ulang `F_Deviasi` + `Metric`, ± 3 menit).
>
> **📦 (UPDATE v6 — PIVOT HASIL SO: + PERHITUNGAN COM):**
> file xlsx di repo ini SUDAH DIREVISI LANGSUNG.
> Pembaruan v6: `F_HasilSO` kini juga MEMBUAT baris hitung
> **`6.PEMAKAIAN (COM)`** — replika rumus query produksi:
> *pemakaian = (SO kemarin | STOK AWAL untuk hari-1) + Barang Masuk −
> Barang Keluar − SO hari ini*, dirantai per item urut hari (pola sama
> dengan rantai SO_KEMARIN `F_Deviasi` — hari-1 memakai STOK AWAL, bug
> null-hari lama tidak ikut). Pilih `6.PEMAKAIAN (COM)` di filter
> `F_HasilSO[JENIS]` pivot untuk menampilkannya. **8 JENIS mentah tidak
> berubah** (37.169 sel nilai tetap 100% persis vs cache lama).
> Validasi v6: 3.131 baris COM (101 item berkode × 31 hari); identitas
> aljabar **COM = BOM − 1.DEVIASI** dicek LANGSUNG ke angka asli cache
> CEK DEVIASI lama: **3.091 cocok persis + 9 known-fix hari-1** (koreksi
> bug lama yang sama seperti `F_Deviasi`), 0 anomali
> (`so-surgery/updates/validate_fhasilso.py` CEK A–E). Struktur workbook
> **65/65 LULUS**. File Anda sudah termigrasi? Ikuti "UPGRADE" Sub-B
> (paste ulang `F_HasilSO`, ± 3 menit).
>
> **📦 (UPDATE v5 — PIVOT HASIL SO: PARITAS FILTER "JENIS"):**
> file xlsx di repo ini SUDAH DIREVISI LANGSUNG.
> Pembaruan v5: `F_HasilSO` kini memuat **SEMUA 8 JENIS** (SO, STOCK AWAL,
> BARANG MASUK, BARANG KELUAR, BOM, WASTE, SUSUT, TRIAL) **plus kolom
> `JENIS`**. Ground truth file sampel: tabel query lama memuat semua 8 jenis
> dan memfilternya **di pivot** — dropdown "JENIS" (default **SO**) di
> pojok kiri sheet PIVOT HASIL SO (2), bisa diganti interaktif. Migrasi
> v1–v4 mengeraskan slice `JENIS="SO"` di query → dropdown itu hilang;
> v5 mengembalikan paritas penuh: seret `F_HasilSO[JENIS]` ke **FILTERS**
> pivot dan pilih "SO" (Langkah 5).
> Validasi v5 vs cache pivot lama: **37.169 sel nilai (1.199 baris × 31 hari)
> 100% persis**, subset SO tidak berubah 1 byte pun nilainya, 8 JENIS lengkap,
> 43 query lain byte-identical (`so-surgery/updates/validate_fhasilso.py`).
> File Anda sudah termigrasi v1–v4? Ikuti bagian "UPGRADE" sub-B (± 3 menit).
>
> **PEMBARUAN v4 — PANEL QUERY DIRAPIKAN: 11 GRUP ACAK → 6 GRUP BERNOMOR:**
> seluruh **44 query dipindah ke 6 folder bernomor** di panel
> Queries & Connections (lihat seksi "STRUKTUR PANEL QUERY (v4)" di bawah),
> folder kosong `INPUT` dan 4 folder sisa (TRIAL/WASTE/SUSUT/DATABASE MENU) dihapus,
> dan 3 query yang tadinya *menggantung tanpa folder* (`RFC_Database_Susut`,
> `RFC_Database_Trial`, `RFC_Database_Waste_BnP`) kini masuk folder `2. TEMPLATE INPUT`.
> **Audit dependency: 44/44 query masih dipakai** — 3 query yang memang tidak
> dibutuhkan sudah dihapus pada v1 (lihat tabel RINGKASAN), sisanya wajib ada
> (13 pengisi template sheet input, 10 fungsi, 24 pipeline + output). M (Section1.m)
> **tidak berubah satu byte** dari v3.
>
> **Pembaruan v2: `F_Deviasi` kini ber-18 kolom**
> (replika persis output query lama `RFC_Rekap Mentah [CEK DEVIASI] Raw`), sehingga
> **double-click / Show Details di pivot CEK DEVIASI HARIAN menampilkan 18 kolom
> yang sama persis dengan file sampel** — KATEGORI, NAMA BARANG, JENIS, SATUAN,
> Attribute, SO_KEMARIN, WASTE, TRIAL, SUSUT, STOCK AWAL, BARANG MASUK,
> BARANG KELUAR, BOM, Stock Seharusnya (SO_Kemarin + Barang Masuk - Barang
> Keluar - BOM), SO, Value, Keterangan, Indikasi (urutan identik dengan pivot
> cache lama — terverifikasi otomatis).
> **Langkah 1 & Langkah 3 SUDAH diterapkan ke file** (3 query lama dihapus dari
> DataMashup + 15 part pivot lama dibersihkan + 3 sheet pivot dikosongkan +
> 3 query baru `F_Deviasi` / `F_HasilSO` / `Metric` tertanam).
> **Yang tinggal Anda lakukan: Langkah 2 (Load To → Data Model), Langkah 4
> (1 measure saja!), Langkah 5 (bangun 3 pivot), Langkah 6 (refresh & validasi)**
> — total ± 15 menit klik-klik UI. (Model Data / measure DAX tidak bisa disuntik
> dari luar Excel — format `model.item` bersifat proprietary.)
> Verifikasi struktur file pasca-revisi: **65/65 pemeriksaan otomatis LULUS**
> (ZIP/CRC, rels graph, content-types, metadata PQ, konsistensi koneksi↔query,
> Section1.m byte-exact, blob QueryGroups 6 grup, 44/44 query ber-grup).
>
> **Status validasi angka: LULUS 100%** — 15.765/15.810 baris CEK DEVIASI,
> **+ 3.162 baris COM baru di CEK DEVIASI (v7: 3.153 persis + 9 known-fix)**,
> 15.252/15.810 AKUMULASI, 1.199/1.199 PIVOT HASIL SO (v5: 37.169 sel nilai
> persis, semua 8 JENIS), dan seluruh teks
> Keterangan/Indikasi cocok persis dengan cache pivot lama. Sisa selisih =
> **45 + 558 + 14 sel *known-fix*** = koreksi bug lama hari-1 (detail di
> `LAPORAN-VALIDASI.md`, bukan masalah baru).
>
> **Riwayat pembaruan:** v1 migrasi awal (hapus 3 query output, tanam 3 tabel Data
> Model) · v2 `F_Deviasi` 18 kolom (paritas double-click) · v3 `Table.Buffer`
> single-pass (kecepatan, angka identik) · v4 panel query 6 folder bernomor ·
> v5 `F_HasilSO` semua 8 JENIS + kolom JENIS (paritas dropdown "JENIS") ·
> **v6 `F_HasilSO` + baris hitung `6.PEMAKAIAN (COM)` (rumus produksi,
> tervalidasi vs cache lama)** · **v7 `F_Deviasi` + `6.PEMAKAIAN (COM)`
> di JENIS CEK DEVIASI (single-pass metrik + audit performa)** · **v8 re-base
> ke `Sampel Baru.xlsx` (basis M produksi user, 45 query, Sep-2026)** ·
> **v9 `F_Deviasi` emisi long vertikal (kartu drill 11 baris) + Indikasi kode
> ringkas (975 label baru, angka pivot 100% paritas)**.
> Sudah termigrasi pakai panduan v1–v4? Tidak perlu download ulang — cukup ikuti
> bagian "UPGRADE FILE YANG SUDAH TERMIGRASI (± 10 MENIT)".

---

## RINGKASAN PERUBAHAN QUERY (45 total — basis "Sampel Baru.xlsx")

| # | Query | Aksi |
|---|-------|------|
| 1 | `RFC_Rekap Mentah [CEK DEVIASI] Raw` | ❌ HAPUS (diganti `F_Deviasi` 18 kolom) |
| 2 | `RFC_Rekap Mentah [CEK DEVIASI] Akumulasi` | ❌ HAPUS (running total = 1 measure DAX) |
| 3 | `Raw Rekap Mentah [FINAL] PIVOT HASIL SO` | ❌ HAPUS (diganti `F_HasilSO`) |
| 4 | `F_Deviasi` | ➕ BARU — fakta long vertikal **10 kolom (v9: kartu drill 11 baris + Indikasi kode)** — CEK DEVIASI & AKUMULASI; 6 metrik di JENIS termasuk `6.PEMAKAIAN (COM)` (v7) |
| 5 | `F_HasilSO` | ➕ BARU — fakta PIVOT HASIL SO: **semua 8 JENIS + kolom `JENIS` + baris hitung `6.PEMAKAIAN (COM)` (v6)**; filter jenis ada **di pivot** (FILTERS, default SO) — persis sampel (v5) |
| 6 | `Metric` | ➕ BARU — dimensi **5→6 metrik** (kini **opsional** — `F_Deviasi[JENIS]` sudah memuat label metrik) |
| 7 | `Raw Rekap Mentah` | ⚪ TETAP connection-only (tidak ke model) |
| 8 | `RFC_Kode Barang` | ⚪ TETAP connection-only (dipakai `F_HasilSO`) |
| 9 | `Raw Rekap Mentah [FINAL]` | ⚪ TETAP load ke sheet REKAP MENTAH |
| 10 | `Errors in Raw Rekap Mentah [FINAL]` | ⚪ TETAP (v8 — query otomatis Excel di file produksi baru Anda; masuk folder 5. OUTPUT) |
| 11 | Semua `SRC/STG/IPT/RFC_*/fn_*` lain | ⚪ TIDAK DISENTUH — kini membawa refactor P0-3 Anda (`Table.ReplaceValue`) + komentar baru (v8 re-base) |

**Tidak perlu relasi apa pun di Power Pivot.** Model = 2–3 tabel berdiri sendiri.

---

## STRUKTUR PANEL QUERY (v4 — 6 FOLDER BERNOMOR)

Panel **Data → Queries & Connections** kini tertata mengikuti alur data — buka file,
dan panel kanan menampilkan:

| Folder | Isi | Fungsi |
|---|---|---|
| **📁 1. MASTER & CONFIG** (2) | `SRC_AllSources`, `CFG_InputHarian` | Hub seluruh data master (Database Konversi, BOM, menu, mapping) + konfigurasi kolom input harian |
| **📁 2. TEMPLATE INPUT** (13) | 5× `RFC_Database Menu …`, 4× `RFC_Nama Item …`, `RFC_Kode Barang`, `RFC_Database_Susut/Trial/Waste_BnP` | Menulis ulang daftar item/menu di sheet input saat refresh (jangan dihapus — tanpa ini sheet input tidak ter-update) |
| **📁 3. STAGING (UNPIVOT)** (7) | 7× `STG_*_Unpivot` | Ubentuk kolom hari 1..31 menjadi baris (NAMA BARANG, Attribute, Qty) |
| **📁 4. TRANSFORM (IPT)** (7) | 7× `IPT_*` | Konversi satuan → gr, join LINK/konversi, group + label JENIS |
| **📁 5. OUTPUT** (6) | `Raw Rekap Mentah`, `Raw Rekap Mentah [FINAL]`, `Errors in Raw Rekap Mentah [FINAL]` *(v8)*, `F_Deviasi`, `F_HasilSO`, `Metric` | Sheet REKAP MENTAH + 3 tabel Data Model untuk pivot baru |
| **📁 6. FUNCTION** (10) | 10× `fn*` | Fungsi bantu yang dipanggil query lain (tidak perlu dibuka) |

Pemetaan folder lama → baru: `CONFIG`→**1**; `DATABASE SO` + `DATABASE MENU` + 3 query root→**2**; `STG`→**3**;
`SO` + `SUSUT` + `TRIAL` + `WASTE`→**4**; `REKAP MENTAH`→**5**; `Function`→**6**;
folder kosong `INPUT` dihapus.

> **Kenapa tidak ada query yang dihapus lagi di v4?** Audit dependency membuktikan
> ke-45 query yang tersisa semuanya dipakai: 13 `RFC_*` mengisi template sheet input
> (FillEnabled), 10 `fn*` dipanggil query lain, 7 `STG_*` + 7 `IPT_*` + `Raw Rekap
> Mentah` + `RFC_Kode Barang` + `SRC_AllSources` + `CFG_InputHarian` direferensikan
> query lain di rantai M, dan 5 output punya tujuan load. **Menghapus salah satunya
> = rantai refresh putus / sheet input berhenti ter-update.** Tiga query yang memang
> sudah tidak dibutuhkan (`[CEK DEVIASI] Raw`, `[CEK DEVIASI] Akumulasi`,
> `[FINAL] PIVOT HASIL SO`) telah dihapus sejak v1 — itulah satu-satunya query yang
> aman dibuang. Bukti audit per query ada di `LAPORAN-VALIDASI.md` Lampiran 4.

---

## PERSIAPAN (± 5 menit)

1. **BACKUP dulu** — copy file xlsx ke `Laporan SO - backup pre-migrasi.xlsx`. WAJIB.
2. Aktifkan Power Pivot: **File → Options → Add-ins → COM Add-ins → Go →**
   centang **Microsoft Power Pivot for Excel** → OK.
3. Buka panel query: **Data → Queries & Connections** (panel kanan).

---

## LANGKAH 1 — Buat 3 query baru (± 5 menit)

Untuk setiap query: **Data → Get Data → From Other Sources → Blank Query →**
**Advanced Editor → paste kode (tanpa baris `shared ...` dan `;` penutup blok) →**
**OK → rename query di panel Queries & Connections.**

Kode lengkap ada di **`Section1_Revisi.m`** (blok `F_Deviasi`, `F_HasilSO`, `Metric`).
Cara cepat: buka file itu, cari `shared F_Deviasi = let`, copy dari `let` sampai `in Typed ;`.

> **Catatan:** kode `F_Deviasi` cukup panjang (± 280 baris): pivot JENIS →
> rantai SO_KEMARIN → 6 metrik + Keterangan/Indikasi single-pass → **emisi
> 66 baris per item-hari** (1 hasil + 10 konteks). Paste utuh saja — tidak
> ada yang perlu diedit.

`F_HasilSO` dan `Metric` — ambil dari `Section1_Revisi.m` (blok pendek).

## LANGKAH 2 — Atur tujuan load (± 2 menit)

Klik kanan query di panel → **Load To…** → pilih **Only Create Connection** →
**CENTANG "Add this data to the Data Model"** → OK. Terapkan pada:

| Query | Setting |
|-------|---------|
| `F_Deviasi` | Connection only + ✅ Data Model |
| `F_HasilSO` | Connection only + ✅ Data Model |
| `Metric` | Connection only + ✅ Data Model *(opsional — boleh dilewati)* |

**JANGAN ubah** load query lain (RFC template, IPT, STG, [FINAL], dst.)

## LANGKAH 3 — Hapus 3 query lama (± 1 menit)

Klik kanan → **Delete** pada:
1. `RFC_Rekap Mentah [CEK DEVIASI] Raw`
2. `RFC_Rekap Mentah [CEK DEVIASI] Akumulasi`
3. `Raw Rekap Mentah [FINAL] PIVOT HASIL SO`

> 3 pivot lama (CEK DEVIASI HARIAN, AKUMULASI, PIVOT HASIL SO (2)) akan error/kosong —
> **normal**, kita bangun ulang di Langkah 5. Jangan refresh dulu.

## LANGKAH 4 — Buat 1 measure DAX (± 2 menit)

Hanya **SATU** measure yang diperlukan (untuk pivot AKUMULASI).
Buka **`DAX-Measures.dax`** → **Power Pivot tab → Measures → New Measure** →
Table name: `F_Deviasi` → paste rumus → Measure name: `Akumulasi` →
Format: **Number, 0 desimal, ribuan**.

```dax
VAR d =
    MAX ( F_Deviasi[Attribute] )
RETURN
    CALCULATE (
        SUM ( F_Deviasi[Value] ),
        FILTER ( ALL ( F_Deviasi[Attribute] ), F_Deviasi[Attribute] <= d )
    )
```

> Pivot **CEK DEVIASI HARIAN tidak butuh measure sama sekali** — semua nilai
> (6 metrik: 5 lama + `6.PEMAKAIAN (COM)` v7) sudah jadi kolom `Value` per
> baris metrik, sama seperti pivot sampel. Measure generasi-1 lama (20
> measure) tidak diperlukan lagi — lihat catatan di
> `DAX-Measures.dax` bagian 3.

## LANGKAH 5 — Bangun 3 pivot baru dari Data Model (± 5 menit)

Untuk tiap sheet: buka sheet lama, hapus isi area pivot lama, lalu
**Insert → PivotTable → From Data Model**.

**CEK DEVIASI HARIAN** (baru — layout persis pivot sampel):
- ROWS:    `F_Deviasi[KATEGORI]` → `F_Deviasi[NAMA BARANG]` → `F_Deviasi[JENIS]` → `F_Deviasi[SATUAN]`
- COLUMNS: `F_Deviasi[Attribute]`  (angka 1..31, terurut numerik otomatis)
- VALUES:  `F_Deviasi[Value]` (Sum of Value)
- Baris `JENIS` kini **6 metrik** (v7): `1.DEVIASI`, `2.WASTE`, `3.SUSUT`,
  `4.TRIAL`, `5.LOSS/SURPLUS`, **`6.PEMAKAIAN (COM)`** — pemakaian harian
  = SO kemarin + BM − BK − SO (hari-1 pakai STOK AWAL). COM muncul
  otomatis di bawah tiap item. Tidak mau melihatnya? Filter/slicer `JENIS`
  tinggal dipersempit.
- ✅ **DOUBLE-CLICK sel nilai apa pun** → sheet detail muncul sebagai **KARTU 11
  BARIS KE BAWAH (v9)**: 1 baris hasil (Value + Keterangan + Indikasi) + 10 baris
  rincian konteks (SO_KEMARIN, BARANG MASUK, BARANG KELUAR, BOM, STOK SEHARUSNYA,
  SO, STOCK AWAL, WASTE, SUSUT, TRIAL) — semua untuk item × hari × JENIS sel
  tersebut. Sebelumnya (v8): 1 baris × 18 kolom ke samping. Baris konteks
  bernilai `Value=null` → **tidak menambah Sum of Value** (angka pivot tak berubah).

**AKUMULASI** (baru):
- ROWS / COLUMNS: sama dengan di atas
- VALUES:  `[Akumulasi]` (measure Langkah 4)

**PIVOT HASIL SO (2)** (baru — layout persis pivot sampel):
- FILTERS: `F_HasilSO[JENIS]` = **SO** — persis dropdown "JENIS" di file
  sampel (sel A1/B1 sheet lama). Boleh diganti ke jenis lain (STOCK AWAL,
  BARANG MASUK, dst.) — angka mengikuti, 100% storage engine (cepat).
  Termasuk **`6.PEMAKAIAN (COM)`** (v6): pemakaian harian = SO kemarin +
  Barang Masuk − Barang Keluar − SO hari ini (hari-1 memakai STOK AWAL) —
  sudah dihitung di query, tinggal pilih di filter/slicer.
  Alternatif tampilan: taruh `JENIS` di **Slicer**.
- ROWS:    `F_HasilSO[KODE BARANG]` → `F_HasilSO[NAMA BARANG]` → `F_HasilSO[SATUAN]`
- COLUMNS: `F_HasilSO[Attribute]`
- VALUES:  `F_HasilSO[Value]` (Sum) — tidak perlu measure
- ⚠️ **WAJIB pasang filter JENIS**: tanpa itu, Sum of Value menjumlahkan
  SEMUA jenis sekaligus (SO + MASUK + KELUAR + …) — tidak bermakna.

## LANGKAH 6 — Refresh & validasi angka (± 5 menit)

1. **Data → Refresh All** (2×; refresh pertama membangun model).
2. Bandingkan angka pivot baru vs laporan validasi (`LAPORAN-VALIDASI.md`), contoh kunci:
   - `SENDOK TEH SUNDA` 1.DEVIASI hari 3 = **817**
   - `LPG 12KG` SO hari 1–3 = sesuai REKAP MENTAH
   - PIVOT HASIL SO `GORENG MEKAR` hari 1 = 272, dst.
   - Ganti filter `JENIS` ke **`6.PEMAKAIAN (COM)`** → cek silang cepat:
     `RICE WRAP` hari 1 = **1.500** (stok awal 1.500, SO/BM/BK = 0);
     `SENDOK TEH SUNDAE (V.030)` hari 1 = **872** (15.540 stok awal + BM −
     BK − SO, identik BOM − 1.DEVIASI = 904 − 32).
   - **CEK DEVIASI HARIAN (v7)**: buka baris item mana pun → di bawah
     `5.LOSS/SURPLUS` kini ada baris **`6.PEMAKAIAN (COM)`**. Cek silang
     contoh: `RICE WRAP` hari 1 = **1.500**; `SENDOK TEH SUNDAE (V.030)`
     hari 1 = **872** — **sama persis dengan COM di PIVOT HASIL SO**
     (domain item yang tumpang tindih; dua tabel, satu angka).
3. **Tes double-click**: klik sel mana pun di CEK DEVIASI HARIAN (mis. satu item ×
   hari 5) → sheet detail menampilkan **11 baris (v9)**: 1 hasil + 10 rincian
   konteks. Sel daun (item × hari × JENIS) = 11 baris; subtotal item (1 JENIS,
   31 hari) = 341 baris; seluruh item (6 JENIS) = 2.046 baris.
   ⚠️ Excel membatasi jumlah baris drillthrough (grand total bisa terpotong) —
   untuk detail penuh, double-click sel yang lebih spesifik (item × hari).
4. ⚠️ **Angka hari-1 untuk 9 item akan BERBEDA dari pivot lama — itu koreksi bug, bukan
   error** (daftar item & angka before/after di `LAPORAN-VALIDASI.md` bagian BUG LAMA).
   Contoh: `ADONAN GORENG MEKAR` hari-1 deviasi: lama `+174.981` (salah, stok awal
   diabaikan) → baru `−11.512` (benar, 136.063 − (186.493 + 0 − 0 − 38.918)).
5. Jika semua cocok: hapus sisa pivot lama + sheet `Detail1`, save.

---

## UPGRADE FILE YANG SUDAH TERMIGRASI (± 10 MENIT)

Pakai bagian ini bila file kerja Anda termigrasi dengan panduan versi lama.
**Tidak perlu download ulang file repo** — cukup ganti isi query lewat
Advanced Editor:

- **Sub-A `F_Deviasi` (v9)** — WAJIB: emisi long vertikal (kartu drill 11
  baris) + Indikasi kode baru. Menggantikan semua versi v1–v8 sekaligus.
- **Sub-B `F_HasilSO`** — WAJIB bila masih versi v1–v4 (tabel SO-only): ini
  pembaruan **v5** (semua 8 JENIS + kolom `JENIS`) sekaligus **v6** (baris
  hitung `6.PEMAKAIAN (COM)`). Bila file Anda sudah v5+ — tidak perlu.

### Sub-A — Ganti `F_Deviasi` (WAJIB utk v9: emisi long vertikal + Indikasi baru)

> v9 mengganti skema `F_Deviasi`: **18 kolom → 10 kolom long vertikal**
> (kolom `METRIK` & `RINCIAN` masuk; 8 kolom lebar SO_KEMARIN/WASTE/…/SO
> menjadi **baris konteks**) + **Indikasi kode ringkas** (legenda di seksi
> "LEGENDA INDIKASI v9"). Angka pivot tidak berubah — baris konteks
> `Value=null` diabaikan SUM. `Metric` & `F_HasilSO` tidak disentuh.
> Salinan siap-tempel: `so-surgery/updates/new_fdeviasi_v9.m`.

1. **Data → Queries & Connections** → klik kanan **`F_Deviasi`** → **Edit…**
   (Power Query Editor terbuka).
2. **Home → Advanced Editor** → select semua kode → **paste kode `F_Deviasi`
   v9** (mulai dari `let` sampai `in\n    Typed` — tanpa baris
   `shared F_Deviasi =` dan `;` penutup) → **OK**.
   → Preview berubah: **10 kolom** (… Attribute, METRIK, Value, RINCIAN,
   Keterangan, Indikasi), jumlah baris **18.972 → 208.692** (11× — normal:
   tiap item-hari-JENIS kini 11 baris).
   → **Home → Close & Load** (tujuan load "connection + Data Model" tidak berubah).
3. **Data → Refresh All** (2×).
4. **Pivot CEK DEVIASI HARIAN & AKUMULASI**: field ROWS/COLUMNS/VALUES tetap
   valid (`KATEGORI`/`NAMA BARANG`/`JENIS`/`SATUAN`/`Attribute`/`Value`
   semuanya masih ada) → **angka otomatis sama persis**. Double-click kini
   menampilkan kartu 11 baris. *(Bila di field list ada sisa filter/slicer
   yang menunjuk kolom lama yang sudah tidak ada — mis. `SO_KEMARIN` —
   hapus field itu dari pivot; angka tidak terpengaruh.)*
5. Bila file Anda masih v1–v6 (belum punya COM): tidak perlu langkah
   terpisah — v9 sudah memuat 6 metrik termasuk `6.PEMAKAIAN (COM)`.

### Sub-B — Ganti `F_HasilSO` (v6 — paritas filter "JENIS" + baris hitung COM)

4. **Data → Queries & Connections** → klik kanan **`F_HasilSO`** → **Edit…** →
   **Advanced Editor** → select semua → paste kode `F_HasilSO` terbaru dari
   `Section1_Revisi.m` (mulai `let` sampai `in\n    Combined`) → **OK**.
   → Preview: kini ada kolom **JENIS**, baris BUKAN-SO ikut ter-load
   (8 jenis: SO, STOCK AWAL, BARANG MASUK, BARANG KELUAR, BOM, WASTE,
   SUSUT, TRIAL), **plus baris `JENIS = "6.PEMAKAIAN (COM)"`** hasil
   hitung COM (3.131 baris di data sampel). → **Close & Load** (tujuan
   load tidak berubah).
5. **Data → Refresh All** (2×).

### Sub-C — Rapikan pivot (setelah refresh Sub-A/B)

6. **Pivot CEK DEVIASI HARIAN** — rapikan field list:
   - ROWS: hapus `Metric[Metric]`, ganti dengan `F_Deviasi[JENIS]`
     (urutan: KATEGORI → NAMA BARANG → JENIS → SATUAN).
   - VALUES: hapus `[Nilai Metric]`, ganti `F_Deviasi[Value]` (Sum of Value).
7. **Pivot AKUMULASI** — VALUES: hapus `[Akumulasi Metric]`, ganti measure
   `[Akumulasi]` (buat dulu bila belum ada — rumus di Langkah 4); ROWS idem langkah 6.
8. **Pivot PIVOT HASIL SO — WAJIB DISSENTUH setelah Sub-B:** seret
   `F_HasilSO[JENIS]` ke area **FILTERS** (atau Filters di panel PivotTable
   Fields) dan pilih **"SO"**. Ini persis dropdown "JENIS" di file sampel.
   ⚠️ Tanpa filter ini, Sum of Value menjumlahkan SEMUA jenis sekaligus —
   angkanya jadi salah. (Alternatif: taruh `JENIS` di Slicer agar bisa
   ganti jenis sekali klik — sama seperti kelakuan file sampel.)
9. *(Opsional)* Bersihkan measure generasi-1 yang tak terpakai:
   **Power Pivot → Measures → Manage** → hapus measure dari daftar bagian 3
   `DAX-Measures.dax`. Tidak wajib — hanya supaya field list rapi.
10. Tes double-click di CEK DEVIASI HARIAN → 18 kolom persis sampel; cek
    PIVOT HASIL SO (filter SO) vs `LAPORAN-VALIDASI.md`. Selesai.

> Kenapa langkah 6–7 perlu? Measure v1 membaca `JENIS` sebagai label sumber
> (SO / STOCK AWAL / …). Di skema v2, `JENIS` berisi label **metrik**
> (1.DEVIASI … 5.LOSS/SURPLUS) — sama seperti kolom `JENIS` di file sampel.
> Nilai metrik sudah tersimpan di kolom `Value`, jadi cukup "Sum of Value".
>
> Kenapa Sub-B perlu? Di file sampel, filter "JENIS" pivot PIVOT HASIL SO
> itu ada **di pivot-nya** (dropdown interaktif, default SO) — tabel
> sumbernya memuat semua 8 jenis. Versi v1–v4 F_HasilSO mengeraskan slice
> di query sehingga dropdown hilang. Sub-B mengembalikan perilaku sampel.

---

## PERILAKU BERBEDA (by design, supaya tidak kaget)

| # | Hal | Lama | Baru |
|---|-----|------|------|
| 1 | SO_KEMARIN hari-1 (9 item) | 0 (bug baris-null) | **Stok awal** (benar) — lihat laporan |
| 2 | Sel kosong pivot | 0 | blank → set: pivot **Options → Layout & Format → "For empty cells show: 0"** |
| 3 | Grand total baris AKUMULASI | penjumlahan kolom (tak bermakna) | akumulasi s/d hari 31 (benar); matikan grand total baris jika mau identik visual |
| 4 | Kolom teks Keterangan/Indikasi | kolom tabel (muncul saat double-click) | Keterangan: **SAMA** (kalimat). Indikasi: **KODE ringkas v9** (legenda di bawah) — tetap muncul saat double-click |
| 5 | Dropdown "JENIS" di PIVOT HASIL SO | report field di pivot (default SO, bisa ganti jenis interaktif) | **SAMA (v5)** — `F_HasilSO[JENIS]` di FILTERS/Slicer; tabel memuat semua 8 JENIS (v1–v4: tabel SO-only, dropdown hilang) |
| 6 | Double-click CEK DEVIASI HARIAN | 18 kolom | **KARTU 11 BARIS ke bawah (v9)** — 1 hasil + 10 rincian konteks per item-hari-JENIS (v2–v8: 18 kolom ke samping) |
| 7 | Double-click AKUMULASI | 18 kolom + kolom `AKUMULASI` | kartu 11 baris (v9) — `Value`/`RINCIAN` = nilai harian; angka running total tetap benar di sel pivot via measure |
| 8 | Baris detail | termasuk 70 baris `(blank)` bug | tanpa baris null (bersih) |
| 9 | Metrik COM di PIVOT HASIL SO | tidak ada di file sampel (hanya di file produksi user) | **BARU (v6)**: nilai JENIS `6.PEMAKAIAN (COM)` — pilih di FILTERS/Slicer `F_HasilSO[JENIS]`; COM = SO kemarin + BM − BK − SO (hari-1 = STOK AWAL); identitas cek: COM = BOM − 1.DEVIASI |
| 10 | Metrik COM di CEK DEVIASI & AKUMULASI | tidak ada di file sampel (hanya di file produksi user) | **BARU (v7)**: baris `JENIS = "6.PEMAKAIAN (COM)"` di `F_Deviasi` — muncul otomatis di pivot CEK DEVIASI HARIAN; `[Akumulasi]` ikut meng-akumulasi COM. Baris detail 15.810 → 18.972; **18 kolom drillthrough tidak berubah** (COM = baris, bukan kolom) |
| 11 | Label kolom Indikasi | kalimat panjang (mis. "FIX: Barang Keluar / BOM belum tercatat …") | **KODE ringkas (v9)** — `R1+cek`, `R2`, `R3`, `R3+BM`, `WST-penuh/sebagian/lebih`, `NOISE`, `R4+`, `R5-`, `R0`, `COM<0-flag` (legenda: seksi "LEGENDA INDIKASI v9"); **975 baris** mendapat label baru hasil audit (204 `COM<0-flag`, 400 `WST-*`, 356 `R1+cek`, 14 `R3+BM`, 1 `NOISE`) |
| 12 | Struktur tabel `F_Deviasi` | 15.880 baris (cache pivot) × 18 kolom | v8: 18.972 × 18; **v9: 208.692 × 10** (66 baris per item-hari = 6 metrik × 11); baris konteks `Value=null` — diabaikan SUM/measure, angka pivot 100% paritas |
| 13 | Rincian konteks saat drill | tersebar di 18 kolom ke samping | **10 baris konteks berlabel** (SO_KEMARIN … TRIAL) tepat di bawah baris hasil — mudah dibaca vertikal (v9) |

## LEGENDA INDIKASI v9 (kolom `F_Deviasi[Indikasi]`)

Berlaku untuk baris JENIS `1.DEVIASI` dan `5.LOSS/SURPLUS` (JENIS lain & COM ≥ 0 = `-`).
Kode dipilih ringkas agar mudah difilter/di-group di pivot:

| Kode | Arti | Kapan muncul |
|---|---|---|
| `R1+cek` | Barang Masuk belum tercatat — **perlu dicek** | SO naik vs kemarin, tetapi Barang Masuk = 0 |
| `R2` | Stok SO tidak berkurang meski ada penjualan/BOM (indikasi copy-paste SO) | SO = kemarin, BOM > 0, Barang Masuk = 0 |
| `R3` | Barang Keluar / BOM belum tercatat | SO turun, Barang Keluar = 0, BOM = 0, Barang Masuk = 0 |
| `R3+BM` | R3 tetapi ada Barang Masuk — cek catatan masuk/keluar | SO turun, BK = 0, BOM = 0, Barang Masuk > 0 |
| `WST-penuh` | Deviasi negatif **sepenuhnya** dijelaskan Waste+Susut+Trial | 1.DEVIASI < 0, deviasi + (W+S+T) = 0 (± 0,01) |
| `WST-sebagian` | Deviasi negatif **sebagian** dijelaskan W+S+T | 1.DEVIASI < 0, deviasi + (W+S+T) masih < 0 |
| `WST-lebih` | W+S+T **melebihi** deviasi (selisih takaran) | 1.DEVIASI < 0, deviasi + (W+S+T) > 0 |
| `NOISE` | Selisih pembulatan takaran — abaikan | nilai ≠ 0 dan \|nilai\| < 0,25 |
| `R4+` | SO lebih banyak dari hitungan (tanpa pola khusus) | deviasi > 0 |
| `R5-` | SO lebih sedikit dari hitungan (tanpa pola khusus) | deviasi < 0 |
| `R0` | Stok sesuai perhitungan | deviasi = 0 persis |
| `COM<0-flag` | Pemakaian negatif — hitungan tidak masuk akal | JENIS `6.PEMAKAIAN (COM)`, COM < 0 |

> **Pemetaan dari label lama (kalimat panjang v8):** `R1`→`R1+cek` (semua,
> karena audit menunjukkan pola ini wajib diverifikasi), `R2`→`R2`,
> `R3`→`R3` (tambahan `R3+BM` bila ada Barang Masuk), `R4+`/`R5-` tetap
> (deviasi negatif kini ditafsirkan dulu lewat `WST-*`), nilai 0 → `R0`
> (dulu `-`). **975 baris** berubah label: 204 `COM<0-flag` (dulu tak
> berlabel), 400 `WST-*` (deviasi negatif yang ternyata dijelaskan
> Waste/Susut/Trial), 356 `R1+cek`, 14 `R3+BM`, 1 `NOISE`. Kalimat
> **Keterangan** ("SO lebih sedikit/banyak daripada perhitungan …")
> **TIDAK berubah**.

## LEGENDA INDIKASI v11 (kolom `F_Deviasi[Indikasi]` — SAMPEL 2.xlsx)

v11 menggantikan kode-kode v10 dengan **kalimat sederhana siap-baca untuk tim
operasional**: langsung menyebut dugaan penyebab paling kuat + satu tindakan
 konkret ("Cek/Lengkapi SHEET tanggal ini"), plus **angka bukti** di dalam
kalimat (stok kemarin → sekarang, BM, waste hari ini vs biasanya). Klasifikasi
kondisi & urutan cabang **identik v10** (angka `Value` 100% tidak berubah;
hanya teks label + 3 sinyal statistik baru).

### Tiga sinyal statistik baru (dihitung per item dari 31 hari bulan itu)

| Sinyal | Definisi | Makna untuk tim operasional |
|---|---|---|
| **Waste di bawah biasanya** (`wasteLow`) | waste hari ini < ½ × median waste positif item (item wajib punya ≥ 5 hari waste > 0 di bulan itu) | "Waste hari ini 0 padahal biasanya ±2 per hari" → kemungkinan besar waste **belum diinput**, bukan benar-benar tidak ada waste |
| **BM tidak terlihat di stok** (`bmGhost`) | BM > 0, pemakaian (BK+BOM) < ¼ × BM, loss, dan \|loss\| > ½ × BM | BM besar masuk tapi stok tidak bertambah sesuai → kemungkinan **salah satuan** (mis. karton diinput sebagai gram) atau **barang belum diterima** |
| **Biasanya terpakai harian** (`bomHabit`) | stok turun tanpa pemakaian tercatat, padahal median BOM positif item ≥ ... (≥ 5 hari BOM > 0) | pemakaian = 0 padahal item ini laku tiap hari → kemungkinan **penjualan belum tercatat/direkap** |

### Katalog label v11 (menggantikan semua kode v10)

| Pemicu (sama seperti v10) | Label v11 (contoh dengan angka) |
|---|---|
| SO naik, BM = 0 | "Stok naik dari 100 menjadi 200 tetapi tidak ada input Barang Masuk — kemungkinan BM belum diinput. Lengkapi INPUT BARANG MASUK tanggal ini." |
| SO = kemarin, BOM > 0 | "Angka SO persis sama dengan kemarin (100) padahal ada pemakaian 50 — kemungkinan SO hanya di-copy. Hitung ulang SO di INPUT SO HARIAN." |
| SO turun, pemakaian = 0, BM > 0 | "Stok turun dari 150 menjadi 50 padahal ada Barang Masuk 20 dan tidak ada pemakaian tercatat — kemungkinan Barang Keluar atau Waste belum diinput, atau BM dobel. Cek INPUT BARANG KELUAR, lalu INPUT BARANG MASUK." |
| SO turun, pemakaian = 0, biasanya laku (bomHabit) | "Stok turun dari 150 menjadi 50 tanpa pemakaian tercatat — padahal biasanya terpakai sekitar 30 per hari. Kemungkinan penjualan belum tercatat. Cek sheet PENJUALAN, lalu INPUT BARANG KELUAR." |
| SO turun, pemakaian = 0 (umum) | "Stok turun dari 150 menjadi 50 tanpa pemakaian tercatat — kemungkinan Barang Keluar, Waste, Susut, atau Trial belum diinput. Cek INPUT BARANG KELUAR, WASTE, SUSUT, TRIAL tanggal ini." |
| Deviasi = W+S+T (penuh) | "Sudah jelas: selisih 72 disebabkan Waste+Susut+Trial 72 — bukan salah input. Tidak perlu dicari lagi." |
| W+S+T > deviasi | "Waste+Susut+Trial tercatat 72, lebih besar dari selisih 10 — kemungkinan penimbangan waste ikut kemasan atau input kebesaran. Cek ulang penimbangan (gunakan berat bersih)." |
| Loss + BM tidak terlihat (bmGhost) | "Barang Masuk 4,000,000 tidak terlihat di stok (stok sekarang 1,635) — kemungkinan salah satuan atau barang belum diterima. Cek INPUT BARANG MASUK tanggal ini." |
| Loss + waste di bawah biasanya (wasteLow) | "Kemungkinan WASTE belum lengkap: hari ini hanya 5 padahal biasanya sekitar 758 per hari. Lengkapi INPUT WASTE dulu — sisa 2,245 baru dicari kalau waste sudah benar." / "Kemungkinan WASTE belum diinput: stok kurang 3,000 dan waste hari ini 0 padahal biasanya sekitar 758 per hari. Cek INPUT WASTE tanggal ini." |
| Loss sebagian terjawab (umum) | "Selisih 11,052 baru terjawab sebagian oleh Waste+Susut+Trial 72 — masih ada 10,980 yang belum jelas. Cek INPUT BARANG KELUAR dan sheet PENJUALAN tanggal ini." |
| Selisih < 0,25 | "Selisih sangat kecil (0.1) — kemungkinan pembulatan takaran. Tidak perlu ditindak." |
| Surplus | "Stok fisik lebih 300 dari hitungan — kemungkinan BM belum diinput atau Barang Keluar/penjualan tercatat dobel. Cek INPUT BARANG MASUK dulu, lalu INPUT BARANG KELUAR." |
| Loss (umum, baris 1.DEVIASI) | "Stok fisik kurang 300 dari hitungan — kemungkinan Barang Keluar atau penjualan belum tercatat, atau waste/susut/trial belum diinput. Cek INPUT BARANG KELUAR dan PENJUALAN, lalu WASTE/SUSUT/TRIAL." |
| Loss (umum, baris 5.LOSS/SURPLUS) | "Loss 300 belum terjelaskan — kemungkinan Barang Keluar atau penjualan belum tercatat. Cek INPUT BARANG KELUAR dan sheet PENJUALAN tanggal ini." |
| COM < 0 | "Pemakaian (COM) tercatat -5,000 (negatif) — tidak masuk akal. Kemungkinan BM belum diinput atau SO kelebihan hitung. Cek INPUT BARANG MASUK dan INPUT SO HARIAN tanggal ini." |
| Nilai = 0 | "Sesuai — tidak ada masalah." |

> **Catatan penting v11:**
> - Prioritas dugaan di dalam satu cabang: **BM tidak terlihat > waste belum
>   lengkap > dugaan umum** (paling spesifik dulu).
> - `wasteLow` memakai **median hari positif** (bukan rata-rata) supaya tidak
>   bias oleh satu hari waste ekstrem; syarat ≥ 5 hari positif agar klaim
>   "biasanya" adil untuk item yang memang rutin waste.
> - `bmGhost` hanya menyalakan kalau pemakaian tercatat kecil (< ¼ BM) —
>   sehingga kasus "stok turun wajar karena terjual" tidak salah tuduh.
> - Label memakai nilai absolut (tanpa tanda minus) supaya tidak membingungkan;
>   arah sudah dijelaskan kata-katanya ("kurang"/"lebih"/"loss").
> - Angka dalam label dibulatkan 2 desimal dengan pemisah ribuan (1,279 / 4,000,000).
> - Kartu contoh di sheet tersembunyi (Sheet3 = SELEDRI tanggal 24 — kini
>   menampilkan deteksi bmGhost: "Barang Masuk 4,000,000 tidak terlihat di
>   stok…"; Detail1 = KECAP BAKSO tanggal 14 — label sebagian terjawab) adalah
>   snapshot statis; angka live muncul saat Refresh All + double-click pivot.

---

### Tambahan label v12 (sinyal susut / trial / barang-keluar — pola & syarat sama dengan wasteLow)

| Pemicu | Label v12 (contoh dengan angka) |
|---|---|
| Susut di bawah biasanya (`susutLow`), baris 1.DEVIASI dgn W/S/T tercatat | "Kemungkinan SUSUT belum lengkap: hari ini hanya 0 padahal biasanya sekitar 199 per hari. Lengkapi INPUT SUSUT dulu — sisa 385.75 baru dicari kalau susut sudah benar." |
| Susut di bawah biasanya, baris 5.LOSS/SURPLUS | "Kemungkinan SUSUT belum diinput: loss 385.75 belum terjelaskan dan susut hari ini 0 padahal biasanya sekitar 199 per hari. Cek INPUT SUSUT tanggal ini." |
| Trial di bawah biasanya (`trialLow`), baris 1.DEVIASI dgn W/S/T tercatat | "Kemungkinan TRIAL belum lengkap: hari ini hanya 0 padahal biasanya sekitar 7.5 per hari. Lengkapi INPUT TRIAL BAHAN dulu — sisa 867 baru dicari kalau trial sudah benar." |
| Trial di bawah biasanya, baris 5.LOSS/SURPLUS | "Kemungkinan TRIAL belum diinput: loss 867 belum terjelaskan dan trial hari ini 0 padahal biasanya sekitar 7.5 per hari. Cek INPUT TRIAL BAHAN tanggal ini." |
| Trial di bawah biasanya, stok turun tanpa pemakaian | "Stok turun dari 150 menjadi 50 tanpa pemakaian tercatat — padahal biasanya terpakai trial sekitar 7.5 per hari. Kemungkinan TRIAL belum diinput. Cek INPUT TRIAL BAHAN tanggal ini." |
| Barang Keluar di bawah biasanya (`keluarBias`), stok turun tanpa pemakaian | "Stok turun dari 150 menjadi 50 tanpa pemakaian tercatat — padahal biasanya ada Barang Keluar sekitar 12 per hari. Kemungkinan retur/mutasi belum diinput. Cek INPUT BARANG KELUAR tanggal ini." |

> **Catatan penting v12:**
> - Urutan prioritas dalam satu cabang tidak berubah; sinyal baru disisip
>   SETELAH kondisi v11 yang lebih spesifik: cabang W/S-T → **bmGhost >
>   wasteLow > susutLow > trialLow > dugaan umum**; cabang "stok turun tanpa
>   pemakaian" → **BM > 0 > bomHabit > keluarBias > susutLow > trialLow >
>   umum**. Akibatnya SEMUA label v11 yang tidak tersentuh sinyal baru tetap
>   sama persis (6.136 dari 6.324 sel label pada domain kanonis).
> - Sinyal menyala hanya bila item punya kebiasaan terukur **>= 5 hari
>   positif** sebulan (median hari-positif). Data Sep-2026: WASTE 24 item,
>   BOM 51 item, TRIAL 10 item, SUSUT 1 item (DAUN BAWANG FRESH), Barang
>   Keluar 0 item (keluarBias tetap siaga untuk bulan dengan rutinitas
>   retur/mutasi harian).
> - Dampak vs v11: 188 label dipertajam (186 trialLow + 2 susutLow, contoh
>   nyata DAUN BAWANG FRESH tgl 12 — median susut 199/hari padahal susut
>   hari itu 0); snapshot J14 (SELEDRI tgl 24, bmGhost) & R4 (KECAP BAKSO
>   tgl 14) tidak berubah.

---

## RUMUS INTI BAB 2.4 MODUL ↔ IMPLEMENTASI (audit v12)

Rumus Modul Panduan Stock Opname Bab 2.4 "Logika Perhitungan Inti":

```
Stok seharusnya = Stok awal + Barang masuk - Barang keluar
                  - Pemakaian penjualan (BOM) - Waste - Susut - Trial
Deviasi         = Hasil SO fisik - Stok seharusnya
Loss/Surplus    = Deviasi - Waste - Susut - Trial
(Stok awal khusus tanggal 1; tanggal 2-31 memakai stok/SO kemarin)
```

Pemetaan ke implementasi workbook — diaudit oleh
`validasi_rumus_2_4.py` terhadap **angka ground-truth produksi** (pivot
cache file asli `Sampel Baru.xlsx`, 102 item x 31 hari = 3.162 item-hari):

| Komponen rumus 2.4 | Lokasi di `F_Deviasi` | Bukti audit |
|---|---|---|
| Stok awal (tgl 1 saja) | `SO_KEMARIN` hari-1 = `STOCK AWAL` | 102/102 item (bug lama 9 item hari-1 pada file produksi sudah diperbaiki migrasi — "known-fix" 45 sel) |
| Stok kemarin (tgl 2-31) | `SO_KEMARIN` = SO hari sebelumnya | 3.060/3.060 |
| + Barang masuk | `Stock Seharusnya` = SO_KEMARIN + BM - BK - BOM | 3.162/3.162 |
| - Barang keluar | `Stock Seharusnya` (komponen BK) | 3.162/3.162 |
| - Pemakaian penjualan (BOM) | `Stock Seharusnya` (komponen BOM) | 3.162/3.162 |
| - Waste | `5.LOSS/SURPLUS` = 1.DEVIASI - 2.WASTE - 3.SUSUT - 4.TRIAL, dgn 2.WASTE = -\|W\| | 3.162/3.162 |
| - Susut | idem, 3.SUSUT = -\|S\| | 3.162/3.162 |
| - Trial | idem, 4.TRIAL = -\|T\| | 3.162/3.162 |
| Deviasi = SO - Stok seharusnya | `1.DEVIASI` = SO - Stock Seharusnya | 3.162/3.162 |
| Loss/Surplus = Dev - W - S - T | `5.LOSS/SURPLUS` = 1.DEVIASI - 2.WASTE - 3.SUSUT - 4.TRIAL | 3.162/3.162 |

**Kesetaraan aljabar dengan teks Modul (terbukti numerik 3.162/3.162):**
angka hasil "Deviasi = Hasil SO fisik - Stok seharusnya (6 komponen)"
PERSIS sama dengan baris **5.LOSS/SURPLUS** workbook, dan angka hasil
"Loss/Surplus = Deviasi - Waste - Susut - Trial" PERSIS sama dengan baris
**1.DEVIASI** workbook. Ini selaras paragraf penjelas Bab 2.4 modul
sendiri: waste/susut/trial yang sudah diinput "menjelaskan sebagian
deviasi" sehingga "angka Loss/Surplus yang tersisa adalah bagian yang
benar-benar perlu ditelusuri penyebabnya" — persis makna kedua baris di
workbook: **1.DEVIASI** = selisih total terhadap Stock Seharusnya
(sebelum W/S/T dikurangkan), **5.LOSS/SURPLUS** = sisa yang belum
terjelaskan (setelah W/S/T). Kesimpulan audit: **seluruh 6 komponen + aturan
stok awal tanggal-1 masuk perhitungan tanpa ada yang terlewat.**

---

## LEGENDA INDIKASI v10 (kolom `F_Deviasi[Indikasi]` — SAMPEL 2.xlsx)

Berlaku untuk baris JENIS `1.DEVIASI` dan `5.LOSS/SURPLUS` (JENIS lain & COM ≥ 0 = `-`).
Format v10: **`KODE | pola — dugaan penyebab (rujukan Kasus/Tabel modul) | Cek pertama: SHEET`**
mengikuti kerangka Tabel 17 Bab 8.8 modul. Kode tetap di depan sehingga mudah
difilter/di-group; satu teks persis per kode (deterministik, tanpa angka dinamis —
sisa loss tak terjelaskan dibaca langsung di baris `5.LOSS/SURPLUS`).

| Kode v10 | Pola | Dugaan penyebab (rujukan modul) | Cek pertama |
|---|---|---|---|
| `R1+cek` | SO naik vs kemarin, BM = 0 | BM belum tercatat (Kasus 1); SO kemarin kurang hitung (Kasus 9); BK dicatat tapi barang belum keluar / cut-off (Kasus 14-17) | INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu |
| `R2` | SO = kemarin, BOM > 0, BM = 0 | angka SO di-copy dari kemarin / salah catat SO (terkait Kasus 9) | INPUT SO HARIAN tanggal itu |
| `R3` | SO turun, BK = 0, BOM = 0, BM = 0 | BK/retur/mutasi belum tercatat (Kasus 3, 7); waste/susut/trial belum diinput (Kasus 19, 22, 23); penjualan kurang: kanal/Promix jam 4 (Kasus 26, 27); lokasi SO terlewat (Kasus 10) | INPUT BARANG KELUAR, WASTE BAHAN dan PACKAGING, SUSUT, TRIAL BAHAN, sheet PENJUALAN |
| `R3+BM` | R3 tetapi BM > 0 | seperti R3 + BM dobel (Kasus 2) / barang kurang kirim (Kasus 5) | INPUT BARANG KELUAR & INPUT BARANG MASUK, lalu WASTE/SUSUT/TRIAL & sheet PENJUALAN |
| `WST-penuh` | 1.DEVIASI < 0, deviasi + (W+S+T) = 0 (±0,01) | seluruh deviasi dijelaskan W+S+T — Loss/Surplus = 0, kasus selesai (Bab 9.2) | tidak perlu penelusuran |
| `WST-sebagian` | 1.DEVIASI < 0, deviasi + (W+S+T) < 0 | sisa loss tak terjelaskan = baris 5.LOSS/SURPLUS — telusuri: BK belum tercatat (Kasus 3, 7); penjualan kurang (Kasus 26, 27); salah sub-satuan (Kasus 6, 8); pemakaian tanpa dokumen tester/komplen/mise en place (Kasus 23) | INPUT BARANG KELUAR & sheet PENJUALAN tanggal itu |
| `WST-lebih` | 1.DEVIASI < 0, deviasi + (W+S+T) > 0 | waste bengkak — penimbangan ikut kemasan (Kasus 18) / over-recording W-S-T | WASTE BAHAN dan PACKAGING & penimbangan (tare/berat bersih) |
| `NOISE` | nilai ≠ 0 dan \|nilai\| < 0,25 | pembulatan/takaran — abaikan | tidak perlu investigasi |
| `R4+` | nilai > 0 (surplus) | BM belum tercatat (Kasus 1); BK dobel tercatat (Tabel 8); penjualan dobel/lebih besar (Tabel 8); SO dobel hitung/salah baca (Kasus 9, 11); salah sub-satuan (Kasus 6, 8); pada 1.DEVIASI bisa juga waste bengkak (Kasus 18) | INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu |
| `R5-` | nilai < 0 (loss) | BK/retur/mutasi belum tercatat (Kasus 3, 7); penjualan kurang: kanal/Promix jam 4 (Kasus 26, 27); BM dobel (Kasus 2); salah sub-satuan (Kasus 6, 8); lokasi SO terlewat (Kasus 10); pemakaian tanpa dokumen (Kasus 23); salah tanggal/cut-off (Kasus 14-17); pada 1.DEVIASI bisa juga W/S/T belum diinput (Kasus 19, 22) — **pada 5.LOSS/SURPLUS, W/S/T SUDAH diperhitungkan sehingga bukan dugaan (Bab 2.4)** | INPUT BARANG KELUAR, sheet PENJUALAN, INPUT SO HARIAN tanggal itu |
| `R0` | nilai = 0 persis | stok sesuai perhitungan | — |
| `COM<0-flag` | JENIS `6.PEMAKAIAN (COM)`, COM < 0 | BM belum tercatat (Kasus 1); SO over-count / hitung ulang fisik (Kasus 9, 11); retur/kiriman diterima tanpa dokumen | INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu |

> **Perubahan Keterangan v10 (baris `5.LOSS/SURPLUS` saja):**
> v8/v9 memakai kalimat "SO lebih sedikit/banyak daripada perhitungan stock
> seharusnya" untuk semua baris; v10 mengganti kalimat baris `5.LOSS/SURPLUS`
> menjadi **"Loss tak terjelaskan setelah dikurangi Waste, Susut, dan Trial" /
> "Surplus tak terjelaskan setelah dikurangi Waste, Susut, dan Trial" /
> "Tidak ada Loss/Surplus tak terjelaskan"** — selaras definisi LOSS/SURPLUS
> pada Tabel 6 Bab 5.2 modul ("bagian deviasi yang tidak terjelaskan setelah
> dikurangi waste, susut, dan trial"). Kalimat baris `1.DEVIASI` tidak berubah.
>
> **Pemetaan label v8 → v10 (SAMPEL 2):** "Barang Masuk belum tercatat (…)"
> → `R1+cek \| …`; "Stok SO tidak berkurang meski ada penjualan/BOM" →
> `R2 \| …`; "FIX: Barang Keluar / BOM belum tercatat (…)" → `R3 \| …` /
> `R3+BM \| …`; "Deviasi terjelaskan PENUH…" / "Sebagian terjelaskan…" /
> "Waste/Susut/Trial tercatat LEBIH BESAR…" → `WST-penuh/sebagian/lebih \| …`;
> "Selisih kecil (kemungkinan pembulatan/takaran)…" → `NOISE \| …`;
> "1. Barang Masuk belum tercatat \| 2. Under Takaran \| 3. Salah catat
> Barang Keluar" → `R4+ \| …`; "1. Barang Keluar belum tercatat (…) \| 2.
> Pencatatan Promix 00 kurang tepat \| 3. Loss karna Waste/Susut atau Over
> Takaran" → `R5- \| …` (butir 3 dihapus untuk baris LOSS/SURPLUS —
> waste/susut sudah diperhitungkan); "Pemakaian NEGATIF (COM < 0)…" →
> `COM<0-flag \| …`; "-" (nilai 0) → `R0 \| Stok sesuai perhitungan`.

---

## PANEN OPTIMASI

- ❌ Hilang: `List.Generate` per item (M paling berat — running total kini 1 measure)
- ❌ Hilang: query pivot hari `[FINAL] PIVOT HASIL SO` (kini tabel long `F_HasilSO`)
- ❌ Hilang: 3 cache pivot duplikat (2×15.880 + 1.199 baris, ± 630 KB per file)
- ❌ Hilang: refresh ulang penuh tiap ganti slice/filter
- ✅ Double-click CEK DEVIASI HARIAN = **18 kolom persis sampel** (v2)
- ✅ Pivot CEK DEVIASI HARIAN tanpa measure (Sum of Value, seperti sampel)
- ✅ v7: 6 metrik + COM **single-pass di `Table.Group`** — hapus 5
  `Table.AddColumn` full-scan + cast sort per baris (angka identik; COM
  nol biaya tambahan — memakai list yang sudah dievaluasi)
- ✅ v9: **emisi FAST metric-major** — seluruh 208.692 baris dirakit dengan
  operasi list C-level (`List.Repeat`/`List.Combine`); nilai konteks dihitung
  1× per grup lalu disalin ke 6 blok JENIS (**66× lebih sedikit closure**
  per elemen vs desain interleaved; paritas angka 18.972/18.972 terbukti)
- ⚠️ Kembali ada: `Table.Group` custom per item di `F_Deviasi` (pembentuk
  SO_KEMARIN/Stock Seharusnya/6 metrik). Ini konsekuensi sadar agar 18 kolom
  melekat di baris untuk drillthrough — diukur tetap jauh lebih ringan daripada
  pipeline lama (1× hitung vs 2× cache + List.Generate + pivot M).

## MENGAPA PERHITUNGAN METRIK TETAP DI QUERY (M), BUKAN 100% DI DATA MODEL?

Pertanyaan: "filter JENIS untuk PIVOT HASIL SO, perhitungan Stock Seharusnya,
dan perhitungan deviasi — kenapa tidak dipindah 100% ke Data Model biar
lebih cepat?" Jawaban singkat: **sudah ada di garis pembagian optimal.**
Kuncinya bukan "M vs DAX", tapi KAPAN angka dihitung:

| Tempat | Kapan dihitung | Kecepatan interaksi pivot |
|---|---|---|
| Kolom hasil M (sekarang) | 1× saat Refresh | Storage engine murni — tercepat yang mungkin |
| DAX calculated column | 1× saat Refresh (formula engine, baris-per-baris) | Sama cepatnya — **tidak ada yang bertambah cepat** |
| DAX measure | TIAP klik/slice/filter | Hanya menang jika nilai bergantung konteks filter |

**Kenapa Stock Seharusnya + SO_KEMARIN + 5 metrik + Keterangan/Indikasi
tetap di M:**
1. Angkanya snapshot historis bulan berjalan — tidak berubah setelah
   refresh → precompute 1× lalu simpan statis = optimal. Measure berarti
   membayar hitung ulang berkali-kali untuk hasil yang identik.
2. SO_KEMARIN = chaining antar-baris (hari N memakai SO hari N-1 per item).
   Di M: `Table.Group` + List, single-pass, sudah di-buffer (1× evaluasi).
   Di DAX calculated column: context transition × 15.810 baris — tidak lebih
   cepat, cuma pindah tempat hitung, dan rumus jadi sulit di-debug
   (PQ punya preview per-step, DAX calc column tidak).
3. **Syarat keras drillthrough (permintaan migrasi v2):** double-click pivot
   CEK DEVIASI harus menampilkan 18 kolom KATEGORI..Indikasi persis sampel.
   Show Details HANYA menampilkan kolom fisik — measure tidak pernah muncul.
   Jadi semua metrik WAJIB kolom material, di M atau calc column; keduanya
   sama-sama dihitung saat refresh, maka dipilih yang mudah dibaca = M.
4. Keterangan/Indikasi = nested IF teks → di DAX jadi `SWITCH` panjang yang
   sulit dirawat.

**Filter JENIS untuk PIVOT HASIL SO — ada di PIVOT, bukan di M (diperbaiki v5):**
- Ground truth file sampel: tabel query lama "[FINAL] PIVOT HASIL SO" memuat
  SEMUA 8 JENIS (dibuktikan sharedItems cache3) dan pivotnya memfilter lewat
  REPORT FIELD "JENIS" (default SO, bisa diganti interaktif — sel A1/B1
  sheet sampel: `JENIS | SO`). v1–v4 sempat mengeraskan slice `JENIS="SO"`
  di query — angka default-nya benar, tapi dropdown-nya hilang. v5:
  `F_HasilSO` memuat semua 8 JENIS + kolom `JENIS`, slice pindah ke
  FILTERS pivot (default SO) = paritas penuh; filter field pivot tetap
  100% storage engine (tanpa formula engine), jadi tidak ada biaya performa.
- Yang TETAP wajib di M adalah DOMAIN tabelnya: join RFC_Kode (item berkode
  — domainnya memang beda dari F_Deviasi: ada GORENG MEKAR, tanpa KUAH
  BAKSO) + buang `Attribute=null`. Measure memang tak bisa mengubah domain
  BARIS pivot, tapi slice satu kolom (JENIS=SO) tidak butuh measure — cukup
  field filter di pivot.
- **COM (`6.PEMAKAIAN (COM)`) mengikuti garis yang sama (v6):** nilainya
  snapshot historis + rantai antar-baris (pola identik SO_KEMARIN) →
  materialisasi di M saat refresh; muncul sebagai nilai `JENIS` sehingga
  pemilihannya tetap storage engine murni. Cek silang otomatis ke angka
  asli cache lama lewat identitas COM = BOM − 1.DEVIASI: 3.091 cocok
  persis + 9 known-fix hari-1 (LAPORAN-VALIDASI Lampiran 6).
- **COM di `F_Deviasi` (v7) — jalur yang sama persis:** rantai antar-baris
  → materialisasi M di dalam `Table.Group` yang sama dengan SO_KEMARIN
  (nol evaluasi tambahan); tampil sebagai **nilai `JENIS`** (bukan kolom)
  sehingga kunci 18 kolom drillthrough tetap utuh dan pemilihan COM di
  pivot tetap storage engine murni. Cek silang otomatis ke angka asli
  cache1 lewat identitas COM = BOM − 1.DEVIASI: 3.153 persis + 9
  known-fix hari-1 (LAPORAN-VALIDASI Lampiran 7).

**Yang memang pindah ke model: hanya [Akumulasi]** — running total
bergantung konteks (kolom pivot = hari berjalan). Di M ia butuh
`List.Generate` sekuensial (terberat, sudah dihapus); di DAX cukup 1 measure
dengan cache storage engine. Inilah garis bagi yang benar:
**kontekstual → measure DAX; statis → materialisasi di M.**

**"100% ke model" mustahil secara struktur:** Data Model hanya menerima
tabel jadi. Gabungan 8 sumber, unpivot hari 1..31, konversi satuan ke gr,
join LINK pecahan→induk, label JENIS, filter KUAH BAKSO — semua operasi
bentuk/ETL yang tidak ada padanannya di DAX. Yang bisa "dipindahkan" hanya
lapisan metrik terakhir, dan di lapisan itu materialisasi M = interaksi
tercepat yang mungkin (Sum of kolom statis = nol formula engine).

Skala data (±16 ribu baris) membuat refresh didominasi overhead per-koneksi
Excel (44 query), bukan volume — memindahkan metrik ke DAX tidak mengubah
waktu refresh yang terasa. Kapan jawaban ini berubah? Jika data tumbuh ke
ratusan ribu/juta baris atau multi-outlet: saatnya keluar dari Excel
(database + semantic layer), bukan memindahkan beban ke DAX.

## AUDIT PERFORMA v7 — APAKAH INI SUDUH VERSI PALING CEPAT?

Pertanyaan: *"dan ini apakah sudah versi paling cepat? deep audit."* Audit
dilakukan ke SELURUH rantai M (44 query) + lapisan pivot Data Model.
Kesimpulan singkat: **ya — setelah v7 tidak ada lagi pekerjaan berat yang
bisa dihapus dari refresh tanpa mengorbankan fitur; sisa waktunya adalah
overhead per-koneksi Excel yang tidak bisa dihilangkan dari dalam M.**

### A. Dua lapis kecepatan (jangan dicampur)

| Lapis | Apa yang dihitung | Status |
|---|---|---|
| REFRESH (M) | Gabungan 8 sumber → konversi satuan → join → pivot JENIS → rantai SO_KEMARIN → 6 metrik → unpivot. Berat, tapi hanya **1× per refresh** | Materialisasi penuh (v3 + v7 single-pass) |
| INTERAKSI pivot | Sum of Value / filter JENIS / drillthrough / [Akumulasi] | Semua nilai = kolom fisik → **storage engine murni**; hanya [Akumulasi] yang memakai formula engine (memang kontekstual) |

### B. Temuan audit & perbaikan v7 (satu-satunya sisa yang bisa dioptimalkan)

1. **6 metrik kini single-pass di `Table.Group`** — sebelumnya 5
   `Table.AddColumn` berantai, masing-masing memindai ulang tabel wide
   (3.162 baris) + `GetVal` record-lookup per baris (≈ 25 ribu lookup per
   refresh). Kini 8 `List.Transform` atas list ±31 elemen per item, di
   dalam grup yang SUDAH mengevaluasi `SOKemarinList`/`StokList` —
   **nol pemindaian tambahan**. Angka terbukti identik (divalidasi
   otomatis vs cache1).
2. **COM = nol biaya tambahan** — `ComList` memakai `SOKemarinList`,
   `MasukList`, `KeluarList`, `SOList` yang sudah dievaluasi untuk Stock
   Seharusnya; biaya = 1 `List.Transform` per item (±31 elemen × 102 item).
3. **Sort rantai tanpa cast per baris** — key lama
   `each try … otherwise …` per baris = dead weight (Attribute sudah
   Int64 sejak `Raw Rekap Mentah`; null sudah difilter sebelumnya).
   Kini `{{"Attribute", Order.Ascending}}` — identik dengan rantai COM
   `F_HasilSO`.
4. **Inventaris buffer — semua titik multi-enumerasi tertutup**: hub
   `SRC_AllSources` (7 tabel master; field record lazy + memoized),
   `IPT_Waste BnP` (unpivot dipakai 3 cabang), `fnProcessLinkLookup` /
   `fnProcessSOHarian` (unpivot dipakai 2 cabang), `Raw Rekap Mentah`
   (ujung pipeline), `Raw Rekap Mentah [FINAL]` (pra-pivot hari),
   `F_Deviasi` (pra-pivot JENIS + per-grup), `F_HasilSO` (`Base`
   pra-rantai + per-grup). Tidak tersisa enumerasi ganda tanpa buffer.
5. **Filter sebelum join** sudah diterapkan (KUAH BAKSO sebelum join
   Kategori — fix P0-4; domain `F_HasilSO` difilter KODE≠null sebelum
   rantai COM). Semua join = `Table.NestedJoin` + Expand pada kunci
   teks kecil (master ±502 baris) — bukan faktor waktu.

### C. Yang TIDAK bisa lebih cepat lagi (struktur, bukan M)

| Kandidat "optimasi" | Kenapa ditolak |
|---|---|
| Pindahkan metrik ke DAX calculated column | Dihitung saat refresh juga (formula engine, per baris) — tidak lebih cepat, cuma pindah tempat; drillthrough 18 kolom tetap wajib kolom fisik |
| Hapus `Table.Group` rantai | SO_KEMARIN/COM = perhitungan **antar-baris** (hari N pakai hari N−1) — tidak ada padanan yang lebih murah; sudah single-pass |
| Hapus buffer | Buffer = jaminan 1× evaluasi; tanpa itu, lazy M mengevaluasi ulang gabungan 8 sumber tiap kali list/pivot mengenumerasi |
| Gabung `F_Deviasi` + `F_HasilSO` jadi 1 tabel | Domain berbeda (Cek Deviasi: non-MENU-MIX, semua kategori; Hasil SO: item berkode + GORENG MEKAR/MENU MIX) — 2 fakta memang 2 tabel; rantai COM memang dihitung terpisah di 2 domain |
| `[Akumulasi]` dibuat "lebih pintar" | Rumus sudah minimal & kompatibel Excel 2016; mayoritas kerja ditangani storage engine |

### D. Ke mana waktu refresh sebenarnya pergi

- **44 koneksi PQ** — tiap koneksi punya biaya tetap (baca sheet, bangun
  mashup, verifikasi). Ini penghuni terbesar waktu refresh, dan ke-44
  query terbukti dipakai (audit dependency v4) — tidak bisa dihapus.
- **Volume data sendiri kecil** (±16 ribu baris long; `F_Deviasi`
  18.972 baris) — semua operasi list/group selesai dalam hitungan
  milidetik.
- `Raw Rekap Mentah` dipakai 3 tabel sekaligus (`F_Deviasi`, `F_HasilSO`,
  `[FINAL]`) — dalam satu sesi Refresh All, engine modern mengevaluasi
  query bersama satu kali; kalaupun engine tidak meng-cache, `Table.Buffer`
  di ujung `Raw Rekap Mentah` tetap menjamin evaluasi tunggal per
  pemakaian. Ini perilaku engine — bukan sesuatu yang bisa (atau perlu)
  ditulis ulang di M.

### E. Kesimpulan audit

**v7 = batas atas arsitektur Excel** untuk laporan ini: materialisasi 1×
per refresh, interaksi pivot 100% storage engine (plus 1 measure
kontekstual), rantai antar-baris single-pass, seluruh titik enumerasi
ganda ter-buffer, COM tanpa biaya tambahan. Jika data tumbuh ke ratusan
ribu baris atau multi-outlet, pengunci berikutnya bukan M lagi — saatnya
pindah platform (database + semantic layer), bukan memindahkan beban ke DAX.

## JIKA MINTA ANGKA PERSIS LAMA (mode legacy)

Angka lama hari-1 untuk 9 item itu berasal dari bug (SO_KEMARIN=0 padahal stok awal ada
di baris yang sama — kontradiksi internal di output lama sendiri). Kalau karena alasan
audit butuh replikasi bug-for-bug, hubungi saya — varian legacynya bisa dibuat
(jangan filter `Attribute = null` di awal `F_Deviasi` + tambah 1 measure penyesuaian).
Default panduan ini = versi benar.
