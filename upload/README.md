# Folder `upload/` — FILE REFERENSI, JANGAN DIHAPUS

> ⚠️ **JANGAN MENGHAPUS FILE DI FOLDER INI.**
> File-file di bawah adalah sumber data model & acuan rumus aplikasi
> Laporan Stock Opname. File ini pernah terhapus dari branch `main`
> saat repo diganti aplikasi Next.js (commit b206433) — jangan diulang.

---

## `SAMPEL 2 (1).xlsx` — MASTER DATA STOCK OPNAME (JANGAN DIHAPUS)

Workbook master stock opname (30 sheet, ~4,4 MB) — sumber data model &
validasi rumus aplikasi web. **Versi v13.2** (fix error refresh "Duplicate
column 'Keterangan' in the rowset", lihat changelog di bawah).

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

## CHANGELOG v13.2 — FIX ERROR REFRESH "Duplicate column 'Keterangan' in the rowset" (file ini, JANGAN DIHAPUS)

### Gejala & akar masalah (di v13.1)

Setelah Refresh All muncul:

> We couldn't refresh multiple tables, including 'F_Deviasi' from connection
> 'Query - F_Deviasi'. Here's the error message we got:
> **Duplicate column 'Keterangan' in the rowset.**
> An error occurred while processing table 'F_Deviasi'.
> The current operation was cancelled because another operation in the transaction failed.

Akar masalah: M code v13.1 menghasilkan **14 kolom** (10 lama + 4 baru), dan
di antaranya ada **2 pasang yang hanya beda besar/kecil huruf**:

- `Keterangan` (lama) vs `KETERANGAN` (baru)
- `Indikasi` (lama) vs `INDIKASI` (baru)

Power Query sendiri **case-sensitive** (query jalan normal), tetapi saat LOAD
ke **Data Model**, layer rowset/Vertipaq **case-insensitive** → dianggap
kolom duplikat → refresh `F_Deviasi` gagal, dan karena satu transaksi, tabel
lain ikut dibatalkan ("multiple tables").

### Perbaikan v13.2 (hanya query `F_Deviasi` — tidak ada yang lain)

Setelah 4 kolom baru dibuat, **2 kolom lama yang bentrok DIHAPUS** dari output:

```
Final = Table.RemoveColumns(WithIndikasi, {"Keterangan", "Indikasi"})
```

Isi keduanya sudah terbawa utuh oleh kolom baru `KETERANGAN` & `INDIKASI`.
Kolom akhir `F_Deviasi` = **12 kolom, semua unik (tidak ada yang bentrok
besar/kecil huruf)**:

`KATEGORI, NAMA BARANG, JENIS, SATUAN, Attribute, METRIK, Value, Rincian,
TANGGAL, KETERANGAN, NILAI, INDIKASI`

Yang TETAP aman (tidak berubah):

- `Attribute`, `METRIK`, `Value`, `Rincian` dipertahankan → pivot cache
  `CEK DEVIASI HARIAN` / `AKUMULASI` / `PIVOT HASIL SO (2)` dan measure
  `[Sum of Value 2]` / `[Akumulasi]` tetap valid.
- MDX koneksi drill (id 48) RETURN 8 kolom — semuanya masih ada.
- queryTable2 (kartu `Sheet3`) 8 field `F_Deviasi[...]` — semuanya masih ada.
- Bagian lain dari workbook **byte-identik** dengan v13.1 (hanya M code di
  `customXml/item13.xml` yang berubah).

Tervalidasi 33 pemeriksaan otomatis: zip & XML well-formed, satu-satunya part
yang berubah = DataMashup, kolom final 12 & bebas duplikat case-insensitive,
semua referensi (queryTable2/MDX/pivotCache) valid, M di luar `F_Deviasi`
identik dengan v12 asli.

### Cara pakai

1. Download file ini → buka → **Data → Refresh All** (pertama ±1–2 menit).
2. Kartu `Sheet3` / hasil double-click pivot `CEK DEVIASI HARIAN` /
   `AKUMULASI` berkolom: KATEGORI, NAMA BARANG, JENIS, SATUAN, TANGGAL,
   KETERANGAN, NILAI, INDIKASI.

### Patch workbook yang sudah dipaste v13.1 (tanpa ganti file)

1. Data → Queries & Connections → `F_Deviasi` → Advanced Editor → ganti seluruh
   isinya dengan `F_Deviasi_v13_2.m` → Done.
2. Klik kanan query `F_Deviasi` → **Refresh** → kini sukses (12 kolom, bebas
   bentrok nama).
3. Kalau kartu drill `Sheet3` masih error saat Refresh All: cek koneksi drill
   (Data → Connections → `ModelConnection_ExternalData_1` → Properties →
   Definition → Command text) — pastikan RETURN-nya 8 kolom baru (lihat MDX di
   changelog v13.1 di bawah), bukan 10 kolom lama (kolom `Keterangan`/`Indikasi`
   sudah tidak ada di model).
4. Kartu lama bisa menyisakan kolom lama tanpa data — hapus kolom sisa itu
   (klik kanan kolom → Delete → Table Columns).

---

## CHANGELOG v13.1 — FIX ERROR "Drillthrough failed … coordinate out of range" (SUPERSEDED oleh v13.2 — v13.1 masih memicu "Duplicate column 'Keterangan'")

### Gejala & akar masalah (di v13 lama)

Setelah Refresh All / double-click pivot `CEK DEVIASI HARIAN` muncul:

> The query did not run or the Data Model could not be accessed.
> Drillthrough failed because the coordinate identified by the SELECT clause is out of range.

Tiga penyebab di v13:

1. **M code v13 menghapus kolom `METRIK`** dari `F_Deviasi`, padahal pivot
   `AKUMULASI DEVIASI ATAU TOTAL` angka VALUES-nya = **Count of METRIK**
   (referensi `[F_Deviasi].[METRIK]` di pivot cache 3) → pivot gagal refresh
   setelah kolomnya hilang dari model.
2. **MDX koneksi drill di connections.xml sudah pakai nama kolom baru**
   (`TANGGAL/KETERANGAN/NILAI/INDIKASI`) padahal data model TERSIMPAN di file
   masih skema lama — dan koneksi drill itu urutan PERTAMA yang di-refresh →
   DRILLTHROUGH dijalankan ke model lama → "coordinate out of range".
3. **pivotCacheDefinition 2/3 diedit ke `[F_Deviasi].[TANGGAL]`** padahal model
   tersimpan masih punya `Attribute` (pivot `saveData="0"` → refresh saat file
   dibuka) → error begitu file dibuka.

### Perbaikan v13.1 (strategi ADDITIVE — tidak ada kolom yang dihapus)

| Bagian | v13 (rusak) | v13.1 (fix) |
|---|---|---|
| M `F_Deviasi` | rename+merge, 10 kolom → 9 | **10 kolom lama TETAP ADA** + tambah 4 kolom baru: `TANGGAL` (=Attribute), `KETERANGAN` (=METRIK utk baris konteks; =Keterangan utk baris analisa), `NILAI` (=Value utk baris analisa; =Rincian utk baris konteks), `INDIKASI` (=Indikasi) |
| Pivot AKUMULASI (Count of METRIK) | rusak (kolom hilang) | **aman** — METRIK dipertahankan |
| Measure `Sum of Value 2` / `[Akumulasi]` | aman | **aman** — Value dipertahankan |
| MDX drill: WHERE | `TANGGAL&[24]` (tidak ada di model lama) | **`Attribute&[24]`** (valid sebelum & sesudah refresh) |
| MDX drill: RETURN | 8 kolom baru | 8 kolom: `KATEGORI, NAMA BARANG, JENIS, SATUAN` (lama) + `TANGGAL, KETERANGAN, NILAI, INDIKASI` (baru) |
| Urutan koneksi drill | **pertama** (jalan sebelum model ke-refresh) | **terakhir** (id 48) → Refresh All me-refresh model dulu, kartu drill terakhir |
| pivotCache 2/3 | diedit ke TANGGAL | **dikembalikan ke asli** (konsisten dengan model tersimpan) |
| queryTable2 (kartu) | field name = nama bersih (mapping refresh salah) | field name = `F_Deviasi[KATEGORI]` … `F_Deviasi[INDIKASI]` (sesuai nama kolom hasil DRILLTHROUGH), header tampilan tetap bersih |

Hasil kartu drill tetap 8 kolom bersih: **KATEGORI, NAMA BARANG, JENIS, SATUAN,
TANGGAL, KETERANGAN, NILAI, INDIKASI** — angka pivot 100% tidak berubah.

### Cara pakai

1. Buka workbook → **Data → Refresh All** (pertama ±1–2 menit). Kini aman:
   model di-refresh dulu, kartu drill terakhir.
2. Kartu `Sheet3` / hasil double-click pivot `CEK DEVIASI HARIAN` /
   `AKUMULASI` berkolom: KATEGORI, NAMA BARANG, JENIS, SATUAN, TANGGAL,
   KETERANGAN, NILAI, INDIKASI.
3. Catatan: JANGAN me-refresh kartu drill saja sebelum Refresh All pertama
   (kartu butuh kolom baru yang baru muncul setelah model di-refresh).
4. Opsional (kalau mau hasil double-click selalu 8 kolom rapi): di Power Pivot
   → tabel `F_Deviasi` → klik kanan kolom lama (`Attribute`, `METRIK`,
   `Value`, `Rincian`) → **Hide**. Kolom tersembunyi
   tetap dipakai pivot & measure, jadi angka tidak berubah. (Di v13.2,
   `Keterangan` & `Indikasi` lama sudah tidak ada — digantikan `KETERANGAN` &
   `INDIKASI`.)

### Patch workbook lama sendiri (tanpa ganti file)

1. Data → Queries & Connections → `F_Deviasi` → Advanced Editor → ganti seluruh
   isinya dengan `F_Deviasi_v13_2.m` (v13.2 — lihat changelog di atas) → Done.
2. Klik kanan query `F_Deviasi` → **Refresh** (model ke-update, tidak ada yang
   rusak karena kolom lama tetap ada).
3. Data → Connections → `ModelConnection_ExternalData_1` → Properties →
   Definition → Command text — ganti dengan:

   ```
   DRILLTHROUGH MAXROWS 1000 SELECT FROM [Model] WHERE ((([Measures].[Sum of Value 2],[F_Deviasi].[NAMA BARANG].&[SELEDRI],[F_Deviasi].[KATEGORI].&[COM DEVIASI - RESTO],[F_Deviasi].[JENIS].&[1.DEVIASI],[F_Deviasi].[SATUAN].&[GR]),[F_Deviasi].[Attribute].&[24])) RETURN [$F_Deviasi].[KATEGORI],[$F_Deviasi].[NAMA BARANG],[$F_Deviasi].[JENIS],[$F_Deviasi].[SATUAN],[$F_Deviasi].[TANGGAL],[$F_Deviasi].[KETERANGAN],[$F_Deviasi].[NILAI],[$F_Deviasi].[INDIKASI]
   ```

4. **Data → Refresh All**. Kartu lama bisa menyisakan kolom lama tanpa data —
   hapus kolom sisa itu (klik kanan kolom → Delete → Table Columns); setelah
   itu refresh berikutnya tetap 8 kolom.

### File pendamping (SUPERSEDED — gunakan versi v13_2)

- ~~`Section1_v13_1.m`~~ → digantikan `Section1_v13_2.m` — M code lengkap yang
  tertanam di workbook (v13.2).
- ~~`F_Deviasi_v13_1.m`~~ → digantikan `F_Deviasi_v13_2.m` — **hanya query
  `F_Deviasi`** (siap paste ke Advanced Editor; satu-satunya query yang berubah).
- Riwayat v1–v12: lihat branch `python-v12` (backup beku, tidak diubah).

---

## CHANGELOG v13 — DRILL-THROUGH & INDIKASI (SUPERSEDED oleh v13.1)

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

### File pendamping (v13)

- ~~`Section1_v13.m`~~ — dihapus di v13.1 (digantikan `Section1_v13_1.m`),
  karena versi v13 memicu error drill-through (lihat changelog v13.1 di atas).
- Riwayat v1–v12: lihat branch `python-v12` (backup beku, tidak diubah).

---

## `Modul_Panduan_Stock_Opname (2).docx`

Modul panduan resmi proses stock opname — dasar rumus 7 komponen di atas.
