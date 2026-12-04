# Folder `upload/` — FILE REFERENSI, JANGAN DIHAPUS

> ⚠️ **JANGAN MENGHAPUS FILE DI FOLDER INI.**
> Kedua file di bawah adalah sumber data model & acuan rumus aplikasi
> Laporan Stock Opname. File ini pernah terhapus dari branch `main`
> saat repo diganti aplikasi Next.js (commit b206433) — jangan diulang.

---

## `SAMPEL 2 (1).xlsx` — MASTER DATA STOCK OPNAME (JANGAN DIHAPUS)

Workbook master stock opname (30 sheet, ~4,7 MB) — sumber data model &
validasi rumus aplikasi web.

- **Sheet input:** `INPUT SO HARIAN`, `INPUT BARANG MASUK`, `INPUT BARANG KELUAR`,
  `INPUT PENJUALAN 00`, `INPUT PROMIX 04`, `WASTE BAHAN dan PACKAGING`,
  `WASTE DINE IN KARNA HANDLING`, `WASTE PORSI CANCELNOTA`, `TRIAL BAHAN`,
  `TRIAL PORSI`, `SUSUT`, `STOK AWAL`
- **Sheet database:** `DATA Base pastikan sesuai riil`, `DBS_BOM`,
  `DBS_TRIALdanSUSUT`, `DBS_Waste_Bnp`, `DBS_BARANG_TRIAL`, `DBS_MENU`
- **Sheet hasil/analisa:** `CEK DEVIASI HARIAN`, `AKUMULASI DEVIASI ATAU TOTAL`,
  `PIVOT HASIL SO (2)`, `REKAP MENTAH`, `Detail1`, `CEK STATUS INPUT`
- **Sheet kontrol:** `_PERIODE` (tanggal mulai periode), `_TRACKING` (status input per sheet)

Isi **bit-identical** dengan `SAMPEL 2.xlsx` di branch `python-v12`
(SHA-256 `c1f43e69c6289ac84d33f93d8c5bf9e5af8354c836734cf8681c8258deeb38ea`).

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

Contoh tervalidasi (sheet `Detail1` — KECAP BAKSO):
65.754 + 12.000 − 0 − 13.752 = 64.002 (seharusnya); fisik 52.950 →
deviasi = −11.052.

---

## `Modul_Panduan_Stock_Opname (2).docx`

Modul panduan resmi proses stock opname — dasar rumus 7 komponen di atas.
