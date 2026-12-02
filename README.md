# Laporan-Stock-Opname

Migrasi perhitungan berat Laporan Stock Opname dari Full Power Query ke
Power Query + Data Model (DAX).

## File penting

| File | Keterangan |
|---|---|
| `Sampel Baru.xlsx` | File produksi user (periode September 2026) — sumber migrasi v8 |
| `Sampel Baru (Hasil Migrasi).xlsx` | **Deliverable v9** — hasil migrasi (45 query, 6 folder; `F_Deviasi` emisi long vertikal 208.692 baris + kartu drill 11 baris + Indikasi kode; `F_HasilSO` + baris hitung 6.PEMAKAIAN (COM)) |
| `SAMPEL 2.xlsx` | File sampel CEK DEVIASI — **v12**: `F_Deviasi` dengan **Indikasi enam komponen** (deteksi habit utk Waste, Susut, Trial, BM, Barang Keluar, dan penjualan/BOM — selaras rumus Bab 2.4 Modul Panduan Stock Opname; v11: bahasa sederhana tim operasional). Aktivasi: buka file → Data → Refresh All → double-click pivot CEK DEVIASI HARIAN |
| `migrasi-data-model/Section1_Revisi.m` | Kode M hasil migrasi (di-embed byte-exact di deliverable) |
| `migrasi-data-model/PANDUAN-MIGRASI.md` | Panduan lengkap: langkah migrasi, upgrade, perilaku berbeda, legenda Indikasi v9-v12, pemetaan rumus Bab 2.4, audit performa |
| `migrasi-data-model/DAX-Measures.dax` | Measure DAX yang dibutuhkan ([Akumulasi]) |
| `migrasi-data-model/LAPORAN-VALIDASI.md` | Bukti validasi per versi (Lampiran 1–11) |
| `migrasi-data-model/validasi_rumus_2_4.py` | Audit rumus Bab 2.4 Modul Panduan vs angka produksi (6 komponen + aturan stok awal tanggal-1; jalankan: `python validasi_rumus_2_4.py`) |
| `DOKUMENTASI-TEKNIS-LAPORAN-STOCK-OPNAME.pdf` | Dokumentasi teknis sistem lama (16 kelemahan terverifikasi, skenario error) |

## Riwayat versi (ringkas)

- **v12** — **Indikasi enam komponen + audit rumus Bab 2.4** (diterapkan di
  `SAMPEL 2.xlsx` + `Section1_Revisi.m`): tiga sinyal statistik baru
  melengkapi v11 agar **SELURUH penyebab deviasi rumus Bab 2.4 Modul
  Panduan Stock Opname** terdeteksi — **susutLow** (susut < ½ median
  hari-positif, contoh nyata DAUN BAWANG FRESH tgl 12: "Kemungkinan SUSUT
  belum lengkap: hari ini hanya 0 padahal biasanya sekitar 199 per hari"),
  **trialLow** (trial < ½ median — contoh BAKSO HALUS: "…biasanya sekitar
  7.5 per hari. Lengkapi INPUT TRIAL BAHAN dulu…"), **keluarBias**
  (Barang Keluar di bawah biasanya — dugaan retur/mutasi belum diinput).
  Enam komponen kini lengkap: BM → bmGhost, penjualan → bomHabit, Waste →
  wasteLow, Susut → susutLow, Trial → trialLow, Barang Keluar → keluarBias.
  **Angka/Value 100% tidak berubah** (edit bedah: 54 baris teks v11 tetap
  byte-identik; hanya blok IndText + 3 median + call-site disisip; 188 dari
  6.324 label dipertajam di domain kanonis). **Audit rumus 2.4** terhadap
  angka produksi (skrip baru `validasi_rumus_2_4.py`): keenam komponen +
  aturan "stok awal khusus tanggal 1, tanggal 2-31 pakai SO kemarin"
  terbukti masuk perhitungan 3.162/3.162 item-hari; identitas
  "Deviasi = SO - Stok seharusnya (6 komponen)" == baris 5.LOSS/SURPLUS dan
  "Loss/Surplus = Deviasi - W - S - T" == baris 1.DEVIASI terbukti persis.
- **v11** — **Indikasi bahasa sederhana untuk tim operasional** (diterapkan di
  `SAMPEL 2.xlsx` + `Section1_Revisi.m`): semua kode v10 (`R1+cek`, `WST-*`,
  `R5-`, dst.) diganti kalimat pendek yang langsung menyebut dugaan penyebab
  paling kuat + tindakan konkret + angka bukti. Tiga sinyal statistik baru
  dihitung per item dari 31 hari bulan berjalan: **waste di bawah biasanya**
  (waste hari ini < ½ median hari-positif, syarat >= 5 hari waste — contoh:
  "Kemungkinan WASTE belum diinput: stok kurang 3,000 dan waste hari ini 0
  padahal biasanya sekitar 758 per hari"), **BM tidak terlihat di stok**
  (BM > 0, pemakaian < ¼ BM, loss > ½ BM — contoh kasus nyata SELEDRI tgl 24:
  "Barang Masuk 4,000,000 tidak terlihat di stok (stok sekarang 1,635) —
  kemungkinan salah satuan atau barang belum diterima"), dan **biasanya
  terpakai harian** (stok turun tanpa pemakaian padahal item laku harian —
  dugaan penjualan belum tercatat). Klasifikasi & urutan cabang IDENTIK v10
  (20 kasus uji paritas lulus; angka `Value` 100% tidak berubah — hanya teks
  label; pipeline nilai & 44 query lain byte-identik). Legenda lengkap:
  PANDUAN-MIGRASI.md "LEGENDA INDIKASI v11".
- **v10.1** — **Hapus circular reference** di `SAMPEL 2.xlsx`: sel
  `INPUT BARANG MASUK!L167` berisi rumus array legacy `{=C167:L167}` (range
  mencakup selnya sendiri — sisa input tak sengaja, sudah ada sejak file asli).
  Inilah sumber peringatan "Circular References" yang muncul (terutama saat
  Refresh All — kolom C:E tabel `IPT_BARANG_MASUK` ditulis ulang PQ sehingga
  rantai L167 kotor dan Excel menemukan siklusnya), padahal Error Checking
  bersih karena circular reference tidak menghasilkan *error value* di sel dan
  menu Circular References hanya menampilkan sel pada sheet aktif. Fix: sel
  dikosongkan + entry calcChain dibuang (8.002 -> 8.001 formula; tidak ada
  formula lain yang bergantung pada L167; 2 part XML saja yang berubah).
  `CABE PER RESEP!C171` (COUNTIF+INDIRECT+`COLUMN($C$171)`) DIVERIFIKASI BUKAN
  circular: `COLUMN()` hanya metadata kolom, range INDIRECT jatuh di baris
  4-154, dan 0 formula di zona itu merujuk balik baris 171.
- **v10** — **Indikasi selaras Modul Panduan Stock Opname** (diterapkan di
  `SAMPEL 2.xlsx` + `Section1_Revisi.m`): label `F_Deviasi[Indikasi]` kini
  format `KODE | pola — dugaan penyebab (rujukan Kasus modul) | Cek pertama:
  SHEET` mengikuti Tabel 17 Bab 8.8 (pola → dugaan → tempat cek) + Tabel 8
  Bab 8.1 (arah dampak) + 34 Kasus Bab 8 + Bab 2.4/9.2. Perbaikan substansi:
  baris 5.LOSS/SURPLUS tidak lagi menyalahkan waste/susut/trial (sudah
  diperhitungkan dalam Loss/Surplus = Deviasi − W − S − T); Keterangan baris
  LOSS/SURPLUS kini khusus (Tabel 6 Bab 5.2); tiap kode menyebut tempat cek
  pertama. Angka/Value & urutan kondisi identik v9 (paritas 100%). Legenda:
  PANDUAN-MIGRASI.md "LEGENDA INDIKASI v10".
- **v9** — `F_Deviasi` **emisi long vertikal**: skema 18 → **10 kolom**, 18.972
  → **208.692 baris** (1 hasil + 10 konteks per item-hari-JENIS); double-click
  = **kartu drill 11 baris**; Indikasi kini **kode ringkas** (legenda di
  PANDUAN) — **975 label baru** hasil audit (204 COM<0-flag, 400 WST-*,
  356 R1+cek, 14 R3+BM, 1 NOISE). **Angka pivot 100% paritas v8** (paritas
  Sum of Value & [Akumulasi] 18.972/18.972; 15.765+45 known-fix 0 mismatch;
  COM 3.153+9). F_HasilSO/Metric tak disentuh; struktur 66/66 LULUS.
- **v8** — re-base ke `Sampel Baru.xlsx` (Sep-2026): logika v7 utuh, basis
  memuat refactor P0-3 user + query `Errors in ...` (45 query). Validasi:
  F_Deviasi 15.765+45 known-fix 0 mismatch; F_HasilSO 37.169 sel 100%;
  struktur 66/66 LULUS.
- **v7** — `6.PEMAKAIAN (COM)` di JENIS F_Deviasi (CEK DEVIASI HARIAN) + audit performa single-pass.
- **v6** — baris hitung COM di F_HasilSO (PIVOT HASIL SO).
- **v5** — paritas filter JENIS pivot (dropdown interaktif kembali).
- **v4** — panel query dirapikan: 6 folder bernomor.
- **v3** — optimasi single-pass F_Deviasi.
- **v2** — F_Deviasi skema 18 kolom (paritas double-click).
- **v1** — migrasi awal ke Data Model.
