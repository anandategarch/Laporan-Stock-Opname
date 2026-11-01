# Laporan-Stock-Opname

Migrasi perhitungan berat Laporan Stock Opname dari Full Power Query ke
Power Query + Data Model (DAX).

## File penting

| File | Keterangan |
|---|---|
| `Sampel Baru.xlsx` | File produksi user (periode September 2026) — sumber migrasi v8 |
| `Sampel Baru (Hasil Migrasi).xlsx` | **Deliverable v9** — hasil migrasi (45 query, 6 folder; `F_Deviasi` emisi long vertikal 208.692 baris + kartu drill 11 baris + Indikasi kode; `F_HasilSO` + baris hitung 6.PEMAKAIAN (COM)) |
| `migrasi-data-model/Section1_Revisi.m` | Kode M hasil migrasi (di-embed byte-exact di deliverable) |
| `migrasi-data-model/PANDUAN-MIGRASI.md` | Panduan lengkap: langkah migrasi, upgrade, perilaku berbeda, legenda Indikasi v9, audit performa |
| `migrasi-data-model/DAX-Measures.dax` | Measure DAX yang dibutuhkan ([Akumulasi]) |
| `migrasi-data-model/LAPORAN-VALIDASI.md` | Bukti validasi per versi (Lampiran 1–9) |
| `DOKUMENTASI-TEKNIS-LAPORAN-STOCK-OPNAME.pdf` | Dokumentasi teknis sistem lama (16 kelemahan terverifikasi, skenario error) |

## Riwayat versi (ringkas)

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
