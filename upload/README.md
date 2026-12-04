# Folder `upload/` — FILE REFERENSI, JANGAN DIHAPUS

> ⚠️ **JANGAN MENGHAPUS FILE DI FOLDER INI.**
> File-file di bawah adalah sumber data model & acuan rumus aplikasi
> Laporan Stock Opname. File ini pernah terhapus dari branch `main`
> saat repo diganti aplikasi Next.js (commit b206433) — jangan diulang.

---

## `SAMPEL 2 (1).xlsx` — MASTER DATA STOCK OPNAME (JANGAN DIHAPUS)

Workbook master stock opname (30 sheet, ~4,4 MB) — sumber data model &
validasi rumus aplikasi web. **Versi v13** (perubahan drill-through & indikasi, lihat bawah).

- **Sheet input:** `INPUT SO HARIAN`, `INPUT BARANG MASUK`, `INPUT BARANG KELUAR`,
  `INPUT PENJUALAN 00`, `INPUT PROMIX 04`, `WASTE BAHAN dan PACKAGING`,
  `WASTE DINE IN KARNA HANDLING`, `WASTE PORSI CANCELNOTA`, `TRIAL BAHAN`,
  `TRIAL PORSI`, `SUSUT`, `STOK AWAL`
- **Sheet database:** `DATA BASE pastikan sesuai riil`, `DBS_BOM`,
  `DBS_TRIALdanSUSUT`, `DBS_Waste_Bnp`, `DBS_BARANG_TRIAL`, `DBS_MENU`
- **Sheet hasil/analisa:** `CEK DEVIASI HARIAN`, `AKUMULASI DEVIASI ATAU TOTAL`,
  `PIVOT HASIL SO (2)`, `REKAP MENTAH`, `Detail1`, `CEK STATUS INPUT`, `Sheet3` (contoh kartu drill)
- **Sheet kontrol:** `_PERIODE` (tanggal mulai periode), `_TRACKING` (status input per sheet)

### Rumus inti yang diacu aplikasi (7 komponen, rumus 2.4 Modul Panduan)

```
STOK SEHARUSNYA (teori, rantai buku)
  = STOK AWAL + BM − BK − BOM − WASTE − SUSUT − TRIAL

SEHARUSNYA (basis deviasi) = BASE + BM − BK − BOM
DEVIASI (hari SO)          = FISIK − SEHARUSNYA
LOSS/SURPLUS (tak terjelas)= DEVIASI + WASTE + SUSUT + TRIAL  (= FISIK − TEORI)

ROLLING BASE: tgl 1 = STOK AWAL; tgl 2–31 = FISIK kemarin (mode FISIK)
              atau TEORI kemarin (mode TEORI)
```

---

## CHANGELOG v13 — DRILL-THROUGH & INDIKASI (file ini, JANGAN DIHAPUS)

### 1. Kolom drill-through `F_Deviasi` baru (8 kolom)

| Lama | Baru |
|---|---|
| `F_Deviasi[KATEGORI]` | `KATEGORI` |
| `F_Deviasi[NAMA BARANG]` | `NAMA BARANG` |
| `F_Deviasi[JENIS]` | `JENIS` |
| `F_Deviasi[SATUAN]` | `SATUAN` |
| `F_Deviasi[Attribute]` | `TANGGAL` |
| `F_Deviasi[METRIK]` + `F_Deviasi[Keterangan]` | `KETERANGAN` (digabung: label komponen utk baris konteks; kalimat arah utk baris analisa) |
| `F_Deviasi[Value]` + `F_Deviasi[Rincian]` | `NILAI` (digabung: nilai analisa / nilai konteks) |
| `F_Deviasi[Indikasi]` | `INDIKASI` |

- Berlaku di: M code Power Query (`F_Deviasi`), koneksi DRILLTHROUGH, pivot cache
  `CEK DEVIASI HARIAN` + `AKUMULASI`, tabel contoh `Sheet3`, header `Detail1`.
- Kolom `Value` DIPERTAHANKAN tersembunyi di data model sebagai sumber angka
  measure `[Akumulasi]` dan "Sum of Value" pivot — supaya **angka pivot 100% tidak
  berubah** (akurasi terjaga). Setelah Refresh All, double-click pivot tetap
  menghasilkan kartu dengan kolom baru.

### 2. Indikasi terkait sistem/dokumen eksternal DIHAPUS

Workbook ini hanya form input operasional (tidak connect ke sistem lain), jadi
label v10 lama yang menunjuk hal di luar workbook — "Retur/kiriman diterima tanpa
dokumen", "pemakaian tanpa dokumen: tester/komplen/mise en place (Kasus 23)",
"Kiriman/retur ke resto lain/DC", "WST-sebagian …" — dibersihkan (diblank).
Label live (v11/v12) memang sudah hanya merujuk sheet internal (INPUT BARANG
MASUK/KELUAR, SO HARIAN, WASTE, SUSUT, TRIAL, PENJUALAN). Catatan deskriptif
form (mis. "Pengeluaran barang harian…") tetap dipertahankan.

### 3. Rewording label bmGhost

"Barang Masuk 4,000,000 **tidak terlihat di stok** (stok sekarang 1,635) — …"
→ "Barang Masuk 4,000,000 **tidak terlihat di sheet input so harian** (stok
sekarang 1,635) — kemungkinan salah satuan atau barang belum diterima. Cek
INPUT BARANG MASUK tanggal ini."

### Cara pakai setelah file ini dibuka

1. Buka workbook → **Data → Refresh All** (pertama ±1–2 menit) — model, pivot,
   dan kartu contoh `Sheet3` terisi ulang dengan kolom baru.
2. Double-click sel nilai pivot `CEK DEVIASI HARIAN` / `AKUMULASI` → kartu
   drill 11 baris kini berkolom: KATEGORI, NAMA BARANG, JENIS, SATUAN, TANGGAL,
   KETERANGAN, NILAI, INDIKASI.

### File pendamping

- `Section1_v13.m` — M code Power Query (v13) yang tertanam di workbook ini
  (referensi bila perlu edit ulang lewat Advanced Editor).
- Riwayat v1–v12: lihat branch `python-v12` (backup beku, tidak diubah).

---

## `Modul_Panduan_Stock_Opname (2).docx`

Modul panduan resmi proses stock opname — dasar rumus 7 komponen di atas.
