# LAPORAN VALIDASI MIGRASI DATA MODEL
## Laporan Stock Opname — Sampel Baru.xlsx (v8; sebelumnya: Sampel_Laporan SO_Full Power Query.xlsx)

Tanggal: 16 Okt (sesi analisis) · Metode: cross-check otomatis (Python) antara
**logika DAX baru** dan **angka ground-truth di pivot cache lama** (pivotCacheRecords
1/2/3 = 15.880 + 15.880 + 1.199 baris hasil refresh terakhir workbook).

Skrip: `validasi_final.py` (dapat dijalankan ulang: `python3 validasi_final.py`,
path file di dalam skrip).

---

## HASIL

| Cek | Ground truth | Persis | Known-fix | Anomali | Status |
|-----|-------------|--------|-----------|---------|--------|
| CEK DEVIASI (cache1) | 15.880 baris | 15.765 | 45 | **0** | ✅ PASS |
| — teks Keterangan/Indikasi | 15.880 baris | 15.796 | 14 | **0** | ✅ PASS |
| AKUMULASI running total (cache2) | 15.880 baris | 15.252 | 558 | **0** | ✅ PASS |
| PIVOT HASIL SO (cache3) | 1.199 baris | 1.199 | 0 | **0** | ✅ PASS |
| M-logic vs DAX-logic | 3.162 sel | 0 selisih | — | **0** | ✅ PASS |

*"Known-fix" = sel yang berbeda **karena bug lama kini terbetulkan** (bukan error migrasi). Semua 617 sel terclassifikasi 100% — tidak ada satu pun selisih tak terjelaskan.*

### Validasi tambahan
- 102 item deviasi, 102 item kode (RFC_Kode), **0 duplikat** NAMA BARANG berkode → query aman di-join.
- `PANDUAN-MIGRASI`: 44 query (41 asli byte-identical + 3 baru), 0 referensi menggantung.
- Excel AppVersion 16.0300 → VAR/RETURN & SWITCH DAX aman (Excel 2016+).
- Distribusi hari: 88 item padat 31 hari + 14 item punya baris `Attribute=null` ekstra.

---

## BUG LAMA YANG DITEMUKAN (dan kini terbetulkan)

### Mekanisme
1. `fnBreakdownUnified` memakai `JoinKind.LeftOuter` dari sisi BOM. Resep **menu trial**
   (Grup Menu `07.TRIAL` di DBS_MENU, tidak muncul di 4 sheet menu non-trial) menghasilkan
   baris `Attribute = null`, `Value = 0` (JENIS: BOM, SO, WASTE) untuk 14 bahan resepnya.
2. Di `RFC_Rekap Mentah [CEK DEVIASI] Raw`, `Table.Sort(..., Number.From([Attribute]))`
   menempatkan **null paling depan** → `AwalList{0}` (yang seharusnya = stok awal hari 1)
   menjadi baris-null (STOCK AWAL = 0).
3. Akibat: `SO_KEMARIN` hari-1 = **0**, bukan stok awal → deviasi hari-1 melonjak palsu
   + diagnosa "Barang Masuk belum tercatat" yang menyesatkan → merambat ke running total
   akumulasi sebulan penuh.

Bukti internal: baris hari-1 `ADONAN GORENG MEKAR` di cache lama memuat
`STOCK AWAL = 186.493` **dan** `SO_KEMARIN = 0` sekaligus — kontradiksi di outputnya sendiri.

### 9 item terdampak (yang angkanya berubah, hari-1 + akumulasinya)
`ADONAN GORENG MEKAR` · `BERAS PUTIH` · `CUP 16 - BAKSO` · `CUP SUNDAE - BAKSO` ·
`KULIT PANGSIT GORENG MEKAR` · `RICE WRAP` · `SENDOK TEH SUNDAE (V.030)` ·
`SUNDAE LID - BAKSO` · `VANILLA SOFT MIX ICE MIX (V.20)`
*(5 item lagi punya baris null tapi stok awal & SO hari-1 = 0, angkanya kebetulan tak berubah.)*

### Before / After (contoh)

| Item | Hari-1 1.DEVIASI lama (bug) | Baru (benar) | Stok awal |
|------|---------------------------:|-------------:|----------:|
| ADONAN GORENG MEKAR | +174.981 | **−11.512** | 186.493 |
| BERAS PUTIH | +44.070 | **+9.270** | 34.800 |
| RICE WRAP | 0 | **−1.500** | 1.500 |

Perhitungan benar: `deviasi = SO − (stok awal + masuk − keluar − BOM)`
(contoh MEKAR: 136.063 − (186.493 + 0 − 0 − 38.918) = −11.512 ✓)

---

## CATATAN DESAIN (keputusan yang diambil supaya domain identik)

1. **F_Deviasi** memfilter `Attribute <> null` → pivot baru bersih dari kolom "(Blank)".
2. **F_HasilSO** dibuat dari tabel long (bukan [FINAL]) + join RFC_Kode + filter
   `JENIS="SO"` dan `KODE BARANG <> null` → domain identik pivot lama, **termasuk**
   `GORENG MEKAR` (kategori MENU MIX, berkode — 8 baris di cache lama) dan **tanpa**
   `KUAH BAKSO` (sudah difilter upstream).
3. `Raw Rekap Mentah` **tidak** di-load ke model (hemat; F_Deviasi & F_HasilSO yang naik).
4. Tidak ada relasi di model — 3 tabel berdiri sendiri (Metric = dimensi putus untuk baris metrik).
5. Measure `SO Kemarin` memakai pola "hari terakhir yang ADA sebelum hari ini" — padat
   data hari ini ≡ `hari−1`, tapi tetap benar jika kelak ada item dengan hari tidak
   kontinu (mis. SUSUT CABE hanya terisi sebagian).

---

## KESIMPULAN

**Migrasi aman dijalankan mengikuti `PANDUAN-MIGRASI.md`.**
Angka identik 100% dengan sistem lama, KECUALI koreksi bug hari-1 pada 9 item
yang terdokumentasi di atas. Tidak ada anomali tak terjelaskan.

---

## LAMPIRAN — CARA CEK BUG LAMA SECARA MANDIRI (di file sampel)

Semua angka di bawah adalah **isi asli workbook** (cache pivot hasil refresh terakhir),
bukan hasil sistem baru. Alamat sel merujuk file `Sampel_Laporan SO_Full Power Query.xlsx` (Lampiran 1–7) dan `Sampel Baru.xlsx` (Lampiran 8).

### Lokasi & angka kunci

| # | Sheet | Lokasi | Tertulis (bug) | Seharusnya |
|---|-------|--------|----------------:|-----------:|
| 1 | CEK DEVIASI HARIAN | kolom paling kanan berjudul **"(blank)"** | kolom ekstra tak semestinya ada | — |
| 2 | CEK DEVIASI HARIAN | **E441** = ADONAN GORENG MEKAR / 1.DEVIASI / hari 1 | 174.981 | **−11.512** |
| 3 | CEK DEVIASI HARIAN | **E483** = KULIT PANGSIT GORENG MEKAR / hari 1 | 290.830 | **−16.895** |
| 4 | CEK DEVIASI HARIAN | **E273** = BERAS PUTIH / hari 1 | 44.070 | **9.270** |
| 5 | CEK DEVIASI HARIAN | baris 3 = SENDOK TEH SUNDAE (V.030) / hari 1 | 15.572 | **32** |
| 6 | AKUMULASI DEVIASI ATAU TOTAL | baris 441, kolom E→AI | 174.981 → 23.494,5 | −11.512 → **−162.998,5** |
| 7 | AKUMULASI DEVIASI ATAU TOTAL | baris 483, kolom E→AI | 290.830 → −169.515 | −16.895 → **−477.240** |
| 8 | STOK AWAL | **C2** | 186.493 | (input — benar) |
| 9 | REKAP MENTAH | baris ADONAN GORENG MEKAR (±I615) | STOCK AWAL h-1=186.493, BOM=38.918, SO=136.063 | (sumber — benar) |

### Hitungan cek (ADONAN GORENG MEKAR, hari 1)

```
1.DEVIASI = SO − (STOK AWAL + MASUK − KELUAR − BOM)
          = 136.063 − (186.493 + 0 − 0 − 38.918) = −11.512
```
Sel E441 tertulis **174.981** (= 136.063 + 38.918 — stok awal hilang dari hitungan) → bug.

**Bukti kontradiksi internal:** dobel-klik sel E441 (drill-down) → baris detail
menampilkan `STOCK AWAL = 186.493` **dan** `SO_KEMARIN = 0` pada baris yang sama.
(Contoh drill-down lama sudah ada di sheet `Detail1`.)

### Akar data (input kamu TIDAK salah — salah di query turunan)

5 menu terdaftar di DBS_BOM tapi tidak punya baris di 4 sheet input menu
(INPUT PENJUALAN 00 / INPUT PROMIX 04 / WASTE PORSI CANCELNOTA / WASTE DINE IN
KARNA HANDLING; GORENG MEKAR 1 PCS hanya ada di TRIAL PORSI) — resep bahan mereka
menghasilkan baris null via LeftOuter join:

`CARAMEL POPCORN SUNDAE` · `CUP - BAKSO` (tak terdaftar di DBS_MENU) ·
`GORENG MEKAR 1 PCS` (Grup 07.TRIAL) · `NASI` · `STRAWBERRY FRANZZI SUNDAE`
→ 13 bahan null; + `UDANG KEJU FROZEN` (jalur lookup trial, dampak 0).

Solusi tanpa migrasi: tambahkan baris menu tersebut ke sheet input menu terkait,
ATAU hapus/nonaktifkan resepnya di DBS_BOM → baris null hilang → bug ikut hilang.
(Dengan migrasi DAX, `F_Deviasi` memfilter `Attribute <> null` sehingga kolom
"(blank)" juga bersih.)

### Sheet yang TIDAK terdampak

- **REKAP MENTAH** — 39 kolom bersih; baris null terbuang oleh `Table.Pivot` di `[FINAL]`
  (bug tersembunyi, tidak terlihat di sheet ini).
- **PIVOT HASIL SO (2)** — validasi 1.199/1.199 baris identik.
- Semua sheet input & master — data sumber valid.

---

## LAMPIRAN 2 — VALIDASI v2: F_DEVIASI 18 KOLOM (PARITAS DOUBLE-CLICK)

**Permintaan:** double-click (Show Details / drillthrough) pivot **CEK DEVIASI
HARIAN** harus menampilkan kolom yang sama persis dengan file sampel, yaitu 18
kolom (urutan sesuai pivot cache lama): `KATEGORI · NAMA BARANG · JENIS ·
SATUAN · Attribute · SO_KEMARIN · WASTE · TRIAL · SUSUT · STOCK AWAL ·
BARANG MASUK · BARANG KELUAR · BOM · Stock Seharusnya (SO_Kemarin + Barang
Masuk - Barang Keluar - BOM) · SO · Value · Keterangan · Indikasi`.

**Perubahan v2 (commit ini):** `F_Deviasi` ditulis ulang menjadi replika
pipa hitung query lama `RFC_Rekap Mentah [CEK DEVIASI] Raw` (pivot JENIS →
`SO_KEMARIN` via Table.Group per NAMA BARANG → 5 metrik → unpivot metrik →
Keterangan/Indikasi) + dua penyesuaian: (1) filter `Attribute <> null`
dipindah ke **awal** pipa (perbaikan bug hari-1 tetap dipertahankan),
(2) langkah penutup `Table.ReorderColumns` eksplisit 18 kolom + pengetikan
kolom (Attribute = Int64 supaya kolom pivot hari terurut numerik 1..31,
sama seperti cache lama yang bertipe integer).

**Metode validasi** (`so-surgery/updates/validate_fdeviasi.py`, ground truth =
`pivotCacheDefinition1` + `pivotCacheRecords1` file sampel):

| Pemeriksaan | Hasil |
|---|---|
| Urutan & nama 18 kolom kode M == cache1 | **IDENTIK** (18/18) |
| Jumlah baris F_Deviasi baru | **15.810** (= cache 15.880 − 70 null) |
| `JENIS` (label metrik) | hanya `1.DEVIASI … 5.LOSS/SURPLUS` |
| `Attribute` | 1..31 semua integer, **0 null** |
| Nilai 18 kolom + teks vs cache1 | **15.765 persis + 45 known-fix + 0 anomali** |
| Baris ekstra / hilang | **0 / 0** |
| known-fix hari-1 | 9 item sama persis validasi v1 (ADONAN GORENG MEKAR, BERAS PUTIH, CUP 16 - BAKSO, CUP SUNDAE - BAKSO, KULIT PANGSIT GORENG MEKAR, RICE WRAP, SENDOK TEH SUNDAE (V.030), SUNDAE LID - BAKSO, VANILLA SOFT MIX ICE MIX (V.20)) |

Contoh before/after (sama dengan validasi v1):
`ADONAN GORENG MEKAR` hari-1 1.DEVIASI: lama **+174.981** → baru **−11.512**
(stok awal 186.493); `BERAS PUTIH`: +44.070 → **+9.270**; `RICE WRAP`: 0 → **−1.500**.

**Struktur workbook pasca-v2:** `build_new_xlsx.py` dijalankan ulang terhadap
`original.xlsx` — DataMashup berisi Section1.m baru (byte-exact), 44 koneksi ↔
44 query sinkron, metadata PQ konsisten, 15 part pivot tetap bersih, sheet lain
byte-identical. **53/53 pemeriksaan otomatis LULUS** (`so-surgery/validate.py`).

**Dampak desain yang perlu diketahui:**
1. `Table.Group` custom kembali ada di M (pembentuk SO_KEMARIN/Stock Seharusnya/
   5 metrik) — konsekuensi agar 18 kolom melekat di baris untuk drillthrough.
   `List.Generate` (running total AKUMULASI) TETAP hilang → 1 measure DAX
   `[Akumulasi]`; pivot cache duplikat TETAP hilang.
2. Measure generasi-1 (20 measure v1) obsolete — pivot CEK DEVIASI HARIAN kini
   cukup `Sum of Value` (persis pivot sampel). Lihat `DAX-Measures.dax` v2.
3. Drillthrough pivot AKUMULASI menampilkan kolom `Value` (nilai harian), bukan
   kolom `AKUMULASI` seperti sampel — angka running total di sel pivot tetap
   benar (dihitung measure). Selain itu 17 kolom lainnya identik.
4. Excel membatasi jumlah baris drillthrough pada pivot Data Model (grand total
   bisa terpotong); double-click sel spesifik (item × hari) selalu lengkap
   (1–5 baris per sel daun).

---

## LAMPIRAN 3 — Validasi Ulang v3 (Optimasi Single-Pass, fokus kecepatan)

Perubahan v3 SATU-SATUNYA: `#"Buffered Input" = Table.Buffer(#"Removed Columns")`
ditambahkan sebelum `Table.Pivot` di `F_Deviasi`. Latar: `Table.Pivot` harus
meng-enumerate tabel 2× (a) `List.Distinct(…[JENIS])` untuk daftar kolom pivot,
(b) scan data — dan karena M lazily-evaluated, tanpa buffer rantai upstream
`Raw Rekap Mentah` (gabungan 8 sumber + join + konversi + group) berpotensi
dievaluasi 2× per refresh. Buffer ± 15.810 baris menjamin evaluasi 1×.

Hasil validasi ulang (`so-surgery/updates/validate_fdeviasi.py`) — **identik
persis dengan hasil v2, tanpa satu angka pun berubah**:

| Pemeriksaan | Hasil |
|---|---|
| CEK1 urutan 18 kolom vs cache1 | PASS — identik |
| CEK2 domain | 15.810 baris, 0 null, Attribute 1..31 — PASS |
| CEK3 nilai vs cache1 | 15.765 persis + 45 known-fix + 0 anomali + 0 extra — PASS |
| CEK4 contoh before/after | ADONAN −11.512 / BERAS +9.270 / RICE WRAP −1.500 — PASS |
| Struktur workbook (validate.py) | 53/53 LULUS, Section1.m byte-exact kecuali blok F_Deviasi |

Sifat `Table.Buffer`: mematerialkan isi tabel di memori sekali per evaluasi —
urutan baris, urutan kolom, dan nilai TIDAK berubah; hanya pola enumerasi
yang berubah. Itulah sebabnya seluruh angka validasi tetap identik.

---

## LAMPIRAN 4 — v4: AUDIT KEBUTUHAN 44 QUERY + REGRUPING PANEL (6 FOLDER)

Permintaan: *"Query yang gak dibutuhkan langsung aja hapus dari file sampel, dan
query-nya dibuat grup biar mudah dibaca."*

### 4.1 Hasil audit — tidak ada lagi query yang aman dihapus

Graf dependensi seluruh 44 query di `Section1_Revisi.m` di-parse ulang (referensi
antar-query: bentuk `#"...multi kata..."` dan identifier telanjang), lalu
disandingkan dengan target pemuatan di metadata (`FillEnabled`, `FillTarget`,
`FillToDataModelEnabled`, `FillObjectType`):

| Kelas | Jumlah | Bukti dipakai |
|---|---|---|
| Pengisi template sheet input (`RFC_*`) | 13 | `FillEnabled=l1` + `FillTarget` (SUSUT, TRIAL, 5 sheet menu, 4 sheet nama item, WASTE BnP) — meregenerasi daftar item/menu di sheet input saat refresh; tanpa ini sheet input beku |
| Fungsi bantu (`fn*`) | 10 | dipanggil query lain: `fnSafeNumber`←`fnUnpivotDailyStandard`, `fnUnpivotTrialSusut`←`STG_Susut/Trial`, `fnBreakdownUnified`←`STG_AllBreakdown`+`F_Deviasi`, dst. |
| Intermediate pipeline (`STG_*`, `IPT_*`, `Raw Rekap Mentah`, `RFC_Kode Barang`, `SRC_AllSources`, `CFG_InputHarian`) | 24 | semuanya direferensikan minimal 1 query lain dalam M (0 orphan) |
| Output (load ke sheet/model) | 5 | `[FINAL]`→sheet REKAP MENTAH; `F_Deviasi`/`F_HasilSO`/`Metric`→Data Model |
| **Total** | **44** | **44/44 dipakai → 0 query dihapus di v4** |

Tiga query yang memang sudah tidak dibutuhkan — `RFC_Rekap Mentah [CEK DEVIASI]
Raw`, `[CEK DEVIASI] Akumulasi`, `[FINAL] PIVOT HASIL SO` — **sudah dihapus
sejak revisi v1** (bagian migrasi Data Model), jadi file saat ini memang sudah
bersih dari query mati. Menghapus 44 yang tersisa akan memutus rantai refresh
atau membekukan sheet input.

### 4.2 Temuan struktur panel lama (11 folder — sulit dibaca)

Blob biner `QueryGroups` di `customXml/item5.xml` (LocalPackageMetadataFile)
didekode — formatnya: `[int64 jumlah][GUID 16B][len 1B][nama]` per record
dipisah `[00 00][int64 NN]`. Isi file lama: folder `STG`(7), `SO`(4),
`TRIAL`(1), `WASTE`(1), `SUSUT`(1), **`INPUT` — KOSONG, 0 anggota**,
`DATABASE MENU`(5), `DATABASE SO`(5), `REKAP MENTAH`(5), `Function`(10),
`CONFIG`(2), **plus 3 query tanpa folder sama sekali**
(`RFC_Database_Susut/Trial/Waste_BnP`) — inilah yang membuat panel tampak
berantakan dan terkesan ada query "sampah".

### 4.3 Struktur baru — 6 folder bernomor mengikuti alur data

| # | Folder baru | GUID (reuse) | Member | Dari folder lama |
|---|---|---|---|---|
| 1 | `1. MASTER & CONFIG` | f749f097 (CONFIG) | 2 | CONFIG |
| 2 | `2. TEMPLATE INPUT` | cb7847cd (DATABASE SO) | 13 | DATABASE SO + DATABASE MENU + 3 root yatim |
| 3 | `3. STAGING (UNPIVOT)` | 55b371f9 (STG) | 7 | STG |
| 4 | `4. TRANSFORM (IPT)` | 7e851d46 (SO) | 7 | SO + SUSUT + TRIAL + WASTE |
| 5 | `5. OUTPUT` | 53168195 (REKAP MENTAH) | 5 | REKAP MENTAH |
| 6 | `6. FUNCTION` | 23687609 (Function) | 10 | Function |
| — | *dihapus* | — | — | INPUT (kosong), TRIAL, WASTE, SUSUT, DATABASE MENU |

2+13+7+7+5+10 = **44 — semua query ber-grup, 0 yatim, 0 folder kosong.**
GUID folder sengaja **di-reuse** sehingga 36 query yang grupnya tidak berubah
tidak perlu disentuh; hanya 8 query yang dipindah GID + 3 query root yang
disisipkan `<Entry Type="QueryGroupID">` pertamanya.

### 4.4 Validasi v4 (semua otomatis, `so-surgery/validate.py`)

| Pemeriksaan | Hasil |
|---|---|
| Blob QueryGroups: header=6, 6 record utuh 0 byte sisa, GUID+nama = desain, separator NN=0..5 | PASS |
| 44 query-level item metadata; semua punya QueryGroupID; 0 menunjuk grup lama (DATABASE MENU/SUSUT/TRIAL/WASTE/INPUT) | PASS |
| Member per folder 2/13/7/7/5/10; nama query metadata ≡ M ≡ koneksi (44/44/44) | PASS |
| 3 eks-root query masuk folder 2 | PASS |
| **Section1.m (M) byte-exact == v3** — tidak ada logika/angka yang berubah | PASS |
| Seluruh cek struktur v1–v3 (ZIP/CRC, XML, rels, content-types, koneksi, sheet) | PASS — **65/65 LULUS, 0 FAIL** |

Karena M tidak berubah, seluruh angka validasi Lampiran 1–3 berlaku identik
(15.765 + 45 known-fix + 0 anomali; AKUMULASI 15.252 + 558; PIVOT HASIL SO
1.199/1.199). Perubahan v4 murni kosmetik pada metadata panel — bukan pada
perhitungan.

---

## LAMPIRAN 5 — v5: PARITAS FILTER "JENIS" DI PIVOT HASIL SO

Pertanyaan user: *"di F_HasilSO tidak bisa ditambahkan JENIS yang sumbernya
dari Rekap Mentah?"* — jawabannya **bisa, dan ternyata memang seharusnya
begitu.** Penyelidikan ulang file sampel menemukan bahwa pemahaman v1–v4
tentang filter JENIS keliru arah.

### 5.1 Temuan ground truth (bukti dari file sampel asli)

| Bukti | Hasil |
|---|---|
| `pivotCacheDefinition3.xml` — sharedItems kolom `JENIS` | **8 nilai**: BARANG KELUAR, BARANG MASUK, SO, STOCK AWAL, BOM, SUSUT, TRIAL, WASTE → tabel query lama `"Raw Rekap Mentah [FINAL] PIVOT HASIL SO"` (cache3, 1.199 baris) memuat **SEMUA jenis**, TIDAK difilter ke SO |
| `pivotTable3.xml` (pivot PIVOT HASIL SO (2)) | `<pageField fld="2" .../>` → `JENIS` adalah **REPORT FILTER di pivot** (fld 2 = JENIS), bukan filter query |
| Render sheet PIVOT HASIL SO (2), sel A1/B1 | `JENIS \| SO` → filter tampil di pojok kiri pivot, **bisa diganti interaktif** (dropdown) |
| Query lama `"[FINAL] PIVOT HASIL SO"` (Section1.m asli) | hanya join `RFC_Kode Barang` + filter `KODE BARANG <> null` — **tidak ada filter JENIS** |

Artinya: di file sampel, kemampuan ganti-ganti jenis (SO → STOCK AWAL →
BARANG MASUK → …) itu **fitur interaktif pivot**. Migrasi v1–v4 mengeraskan
slice `JENIS="SO"` di query M dan membuang kolomnya — tampilan default
benar, tapi **dropdown itu hilang** (regresi interaktivitas yang tidak
disadari sampai user menanyakannya).

### 5.2 Perbaikan v5

`F_HasilSO` diubah (satu blok query, 43 lainnya tidak disentuh):
1. Filter `[JENIS] = "SO"` **dihapus** — semua 8 jenis ikut ter-load.
2. Kolom **`JENIS` ikut** (SelectColumns + TransformColumnTypes text).
3. Domain lain tetap: join `RFC_Kode` (item berkode) + `Attribute <> null`.
4. Posisi slice pindah ke pivot: `F_HasilSO[JENIS]` di **FILTERS** pivot,
   default **"SO"** (layout di PANDUAN-MIGRASI Langkah 5 / DAX-Measures.dax
   seksi 2). Filter field pivot = murni storage engine → **tanpa biaya
   performa**.

### 5.3 Validasi v5 (`so-surgery/updates/validate_fhasilso.py`, 15 cek LULUS)

| Pemeriksaan | Hasil |
|---|---|
| Subset SO v5 == tabel v4 (set baris + nilai persis) | **PASS — 0 mismatch** → angka SO tidak berubah |
| Distinct JENIS tabel v5 == sharedItems cache3 (8 jenis) | PASS |
| Bijeksi 5-tuple sheet↔cache (0 duplikat) → perbandingan baris-ke-baris 1:1 sah | PASS (1.199/1.199) |
| Meta baris cache3: KODE + KATEGORI + SATUAN | PASS 1.199/1.199 |
| **Nilai sel 1:1: 37.169 sel (1.199 baris × 31 hari) vs cache3** | **PASS — 100% persis, 0 selisih** |
| Pivot-view (sum per NAMA×JENIS×hari, cara pivot lama menjumlah) | PASS — 0 mismatch dari 20.274 sel berdata |
| Struktur M: filter `JENIS="SO"` hilang, kolom+tipe JENIS ada, filter KODE/Attribute tetap | PASS |
| Diff vs git: hanya blok `F_HasilSO` yang berubah, 43 query byte-identical | PASS |
| Struktur workbook (rebuild + `so-surgery/validate.py`) | **65/65 LULUS** |

Catatan cakupan: perbandingan nilai memakai rekonstruksi dari sheet
REKAP MENTAH (wide, 0-filled) — superset dari baris long sesungguhnya;
selisih hanya baris berisi 0 artifak fill yang tidak memengaruhi nilai
maupun tampilan pivot (perilaku blank-vs-0 sudah terdokumentasi di
PANDUAN "PERILAKU BERBEDA" #2, berlaku sama untuk semua jenis).

### 5.4 Konsekuensi & upgrade

- **File baru (download repo):** bangun pivot PIVOT HASIL SO dengan
  `F_HasilSO[JENIS]` di FILTERS = "SO" — perilaku = sampel penuh
  (dropdown bisa ganti jenis).
- **File yang sudah termigrasi v1–v4:** ikuti PANDUAN "UPGRADE" Sub-B
  (paste ulang `F_HasilSO`) + Sub-C langkah 8 (pasang filter JENIS di
  pivot). ⚠️ Tanpa filter, Sum of Value menjumlahkan semua jenis.
- Angka hasil (default SO) **identik** dengan semua validasi sebelumnya
  (1.199/1.199; subset SO 0 mismatch).

---

## LAMPIRAN 6 — v6: BARIS HITUNG `6.PEMAKAIAN (COM)` DI F_HasilSO

Permintaan user: *"tambahkan logika perhitungan COM dengan lihat dari
formula query di atas"* — disertai query referensi dari file produksi
(tabel long ber-JENIS metrik `1.DEVIASI` … `9.STOK AWAL` + kolom
KETERANGAN). Rumus intinya:

```
pemakaian(i=0) = STOK AWAL           + BARANG MASUK - BARANG KELUAR - SO
pemakaian(i>0) = SO hari sebelumnya  + BARANG MASUK - BARANG KELUAR - SO(hari ini)
```

### 6.1 Keputusan desain

| Hal | Keputusan | Alasan |
|---|---|---|
| Lokasi | `F_HasilSO` (baris JENIS tambahan), BUKAN kolom baru di `F_Deviasi` | 18 kolom drillthrough CEK DEVIASI dikunci persampel (Lampiran 2); pivot PIVOT HASIL SO memang berbasis filter JENIS → metrik baru = nilai JENIS baru |
| Label | `6.PEMAKAIAN (COM)` | Identik label file produksi |
| Skema tabel | Tetap 7 kolom (KATEGORI, KODE BARANG, NAMA BARANG, JENIS, SATUAN, Attribute, Value) | Baris long konsisten dengan 8 jenis mentah; field list pivot tidak bertambah |
| Rantai | Per NAMA BARANG urut Attribute; hari pertama = STOK AWAL (pola `SOKemarinList` F_Deviasi) | Konsisten penuh dengan rantai SO_KEMARIN yang sudah tervalidasi → baris `Attribute=null` sudah dibuang (v5) → bug null-hari lama otomatis tidak ikut; identitas aljabar (6.2) terjaga |
| Domain rantai | Baris non-REWORK dari `F_HasilSO` (item berkode) | Konsisten dengan domain rantai `F_Deviasi` |
| Buffer | `Base = Table.Buffer(Typed)` | Single-pass: rantai COM mengenumerasi tabel 2× (List.Distinct + Table.Pivot) + Combine 1× — pola fix v3 |
| KETERANGAN | Tidak ditambah sebagai kolom | Rumus terdokumentasi di komentar M + panduan; skema tetap bersih (bisa ditambah cepat bila diminta) |

Catatan semantik vs query produksi: pipeline produksi belum membuang
baris `Attribute=null` sebelum rantai — bila ada, rantai produksi bergeser
(kasus yang sama dengan bug hari-1 file sampel lama). Versi migrasi memakai
semantik terbetulkan (hari-1 = STOK AWAL), konsisten dengan keputusan
bug-fix `F_Deviasi` (Lampiran 1); mode legacy tersedia bila diminta angka
persis-lama.

### 6.2 Identitas pembantu (alat validasi)

`F_Deviasi`: STOK SEHARUSNYA = SO_KEMARIN + BM − BK − **BOM**;
1.DEVIASI = SO − STOK SEHARUSNYA. COM (produksi) = SO_KEMARIN + BM − BK − SO
(tanpa −BOM). Maka:

**COM = BOM − 1.DEVIASI** (jika BOM = 0 → COM = −1.DEVIASI).

Identitas ini memungkinkan pengecekan COM **langsung ke cache1 — angka
asli file sampel** (bukan hanya ke rekonstruksi), karena cache1 memuat
kolom BOM + Value(1.DEVIASI) per item/hari.

### 6.3 Validasi v6 (`so-surgery/updates/validate_fhasilso.py`, CEK A–E, 25 cek LULUS)

| Pemeriksaan | Hasil |
|---|---|
| A. Paritas SO v6 == v4 (angka 8 jenis mentah tidak berubah) | **PASS — 0 mismatch** |
| B. 8 JENIS sumber == sharedItems cache3 | PASS |
| C. 37.169 sel nilai (1.199 baris × 31 hari) 1:1 vs cache3 | **PASS — 100% persis** (v5 tetap) |
| E0. Satu SATUAN per (item, hari) — rantai well-defined | PASS |
| E1. Domain COM day-complete 1..31 (101 item berkode) | PASS — **3.131 baris COM** (101 × 31) |
| **E2. Identitas COM == BOM − 1.DEVIASI vs cache1 (angka asli sampel)** | **PASS — 3.091 persis + 9 known-fix hari-1, 0 anomali** |
| E3. Baris COM tanpa pasangan cache1 = hanya MENU MIX (GORENG MEKAR) | PASS (31 baris; cache1 memang mengecualikan MENU MIX) |
| E4. Anchor struktur M: buffer, pivot+List.Sum, SOKemarinList, unpivot, combine, filter REWORK | PASS (6 anchor) |
| D. Diff vs git HEAD: hanya blok F_HasilSO yang berubah | PASS (43 query byte-identical) |
| Struktur workbook (rebuild + `so-surgery/validate.py`) | **65/65 LULUS** |

9 known-fix hari-1 = item bug lama (SO_KEMARIN lama = 0) yang memang
dikoreksi — di COM tampak sebagai COM lama-implied vs COM baru, contoh:
`CUP 16 - BAKSO` −5.843 → −115; `CUP SUNDAE - BAKSO` −4.575 → +1.053;
`RICE WRAP` 0 → +1.500; `SENDOK TEH SUNDAE (V.030)` −14.668 → +872
(= 15.540 stok awal + BM − BK − SO). Selisih 9 baris ini = **koreksi
disengaja**, bukan anomali. (Contoh silang: 904 di sana = BOM SENDOK TEH
SUNDAE hari-1 → COM = BOM − 1.DEVIASI = 904 − 32 = 872 ✓.)

### 6.4 Cara pakai

Pivot PIVOT HASIL SO: `F_HasilSO[JENIS]` di FILTERS → pilih
**`6.PEMAKAIAN (COM)`** (di samping 8 jenis mentah). Nilai = pemakaian
harian per item (kolom Attribute 1..31). Tanpa measure apa pun — tetap
Sum of Value, storage engine murni.

## LAMPIRAN 7 — v7: `6.PEMAKAIAN (COM)` DI JENIS F_DEVIASI + AUDIT PERFORMA

Permintaan user: *"pemakaian com harusnya muncul di jenis pada cek
deviasi harian. dan ini apakah sudah versi paling cepat? deep audit"*.

### 7.1 Keputusan desain (amend §6.1)

Lampiran 6 §6.1 menempatkan COM di `F_HasilSO` dan "BUKAN F_Deviasi"
demi mengunci 18 kolom drillthrough. v7 merevisi dengan aman: yang
dilarang adalah **KOLOM baru** (akan merusak urutan 18 kolom cache1);
menambah COM sebagai **NILAI `JENIS`** (baris hasil `Table.Unpivot`)
tidak menyentuh skema — itulah solusi yang diminta user.

| Hal | Keputusan | Alasan |
|---|---|---|
| Lokasi | `F_Deviasi` — baris `JENIS = "6.PEMAKAIAN (COM)"` | COM tampil di pivot CEK DEVIASI HARIAN & AKUMULASI (JENIS di Rows); skema 18 kolom tetap terkunci persampel |
| Rumus | COM = (i=0 ? STOK AWAL : SO kemarin) + BM − BK − SO | Identik query produksi & rantai COM F_HasilSO (v6); identitas: COM = BOM − 1.DEVIASI |
| Keterangan/Indikasi | `"-"` | Sama seperti metrik 2–4 (bukan DEVIASI/LOSS) — konsisten cache1 |
| Single-pass | 5 metrik + COM sebagai list di `Table.Group` | Ganti 5 `Table.AddColumn` full-scan; `ComList` memakai list yang sudah dievaluasi |
| Sort rantai | `{{"Attribute", Order.Ascending}}` | Attribute Int64; key cast per-baris lama = dead weight |
| Metric (tabel opsional) | 5 → 6 nilai | Sinkron nilai JENIS untuk slicer |
| AKUMULASI | Tanpa perubahan measure | `[Akumulasi]` otomatis meng-akumulasi baris COM |

### 7.2 Validasi v7 (`so-surgery/updates/validate_fdeviasi.py`, CEK 1–6)

| Pemeriksaan | Hasil |
|---|---|
| CEK 1 urutan 18 kolom == cache1 | PASS |
| CEK 2 domain: **18.972 baris** (15.810 + 3.162 COM), 0 null, JENIS 6 nilai | PASS |
| CEK 3 nilai & teks metrik lama vs cache1 | **PASS — 15.765 persis + 45 known-fix, 0 anomali/extra** (tidak berubah dari v2/v3) |
| **CEK 5 identitas COM = BOM − 1.DEVIASI vs angka asli cache1** | **PASS — 3.153 persis + 9 known-fix hari-1, 0 anomali/orphan**; 102 item × 31 hari, day-complete |
| CEK 6 anchor M v7 (9 anchor: label COM, rantai ComList, MetricCols 6 label, AddColumn lama hilang, sort key kolom, buffer tetap, Metric 6 nilai, F_HasilSO identik HEAD, 44 query) | PASS 9/9 |
| Struktur workbook (rebuild + `so-surgery/validate.py`) | **65/65 LULUS** |
| Regresi `F_HasilSO` v6 (`validate_fhasilso.py` CEK A–E) | LULUS — 0 anomali (D-check kini stateless: blok F_HasilSO identik HEAD) |

9 known-fix hari-1 COM = item bug lama yang sama dengan Lampiran 1/6
(SO_KEMARIN lama = 0 padahal stok awal ada) — koreksi disengaja.
Contoh silang: `RICE WRAP` hari-1 COM lama-implied 0 → baru **1.500**;
`SENDOK TEH SUNDAE (V.030)` −14.668 → **872** (= 15.540 + BM − BK − SO;
identik COM di F_HasilSO — dua tabel, satu angka).

### 7.3 Hasil deep audit performa (ringkas)

Audit seluruh 44 query M + lapisan pivot:

1. **Satu-satunya sisa bottleneck M yang bisa diperbaiki** = 5
   `Table.AddColumn` metrik berantai + sort cast per baris di
   `F_Deviasi` → **diperbaiki v7** (single-pass list di `Table.Group`;
   COM nol biaya tambahan — memakai `SOKemarinList`/`MasukList`/
   `KeluarList`/`SOList` yang sudah dievaluasi untuk Stock Seharusnya).
2. Semua titik multi-enumerasi sudah `Table.Buffer` (inventaris lengkap
   di PANDUAN "AUDIT PERFORMA v7" §B.4) — tidak ada enumerasi ganda
   tanpa buffer yang tersisa.
3. Interaksi pivot = 100% storage engine (semua nilai kolom material);
   satu-satunya measure `[Akumulasi]` memang kontekstual dan sudah minimal.
4. Sisa waktu refresh didominasi overhead **44 koneksi Excel**, bukan
   volume (±16 rb baris; `F_Deviasi` 18.972 baris) — bukan kendali M.
5. Yang tidak mungkin lebih cepat di Excel: pindah metrik ke calc column
   DAX (sama-sama dihitung saat refresh), hapus `Table.Group` rantai
   (antar-baris), gabung `F_Deviasi`+`F_HasilSO` (domain berbeda).

**Kesimpulan: v7 = batas atas arsitektur Excel.** Angka identik, fitur
bertambah (COM di Cek Deviasi Harian), refresh lebih ringan dari v6.
Narasi lengkap: PANDUAN-MIGRASI seksi "AUDIT PERFORMA v7".

---

## LAMPIRAN 8 — v8: RE-BASE KE "Sampel Baru.xlsx" (PERIODE SEPTEMBER 2026)

**Trigger:** user mengganti file sampel di repo — `Sampel_Laporan SO_Full
Power Query.xlsx` dihapus, `Sampel Baru.xlsx` (4,56 MB, produksi, periode
September 2026: _PERIODE C5 = 46266 = Selasa 01-Sep-2026) diunggah.
Deliverable baru: **`Sampel Baru (Hasil Migrasi).xlsx`**.

### 8.1 Apa yang berubah di file produksi user (old original → Sampel Baru)

Diff M (73.591 B → 81.086 B, 2.368 → 2.490 baris), 45 query (44 + 1):

1. **Refactor performa P0-3 (fungsional)** — `Table.ReplaceValue` native
   menggantikan `Table.TransformColumns` lambda di `fnProcessLinkLookup`
   (default 0 / default 1 utk link) dan `fnProcessSOHarian` (base / link).
   Ini rekomendasi P0 audit teknis yang user terapkan sendiri.
2. **Query otomatis baru**: `Errors in Raw Rekap Mentah [FINAL]`
   (dibuat Excel; deteksi type-mismatch; connection-only, tidak pernah
   di-refresh) → dipertahankan, masuk folder 5. OUTPUT.
3. Sisanya komentar dokumentasi bernomor (user menata ulang kode).
4. **Enam query terkait migrasi IDENTIK byte-per-byte** (dverifikasi):
   `Raw Rekap Mentah`, `Raw Rekap Mentah [FINAL]`, `RFC_Kode Barang`,
   `RFC_Rekap Mentah [CEK DEVIASI] Raw`, `... Akumulasi`,
   `Raw Rekap Mentah [FINAL] PIVOT HASIL SO` → **delta migrasi v7
   (F_Deviasi/F_HasilSO/Metric + hapus 3 query) diterapkan bersih tanpa
   konflik** (blok migrasi di baris 488–701; refactor user di fn* 708+).

Struktur workbook: 28 sheet (+PEDOMAN), cacheId 0/1/12, sheet pivot
7/8/12, koneksi 45 (hapus 37/36/22 → tambah 46/47/48), metadata
208 item (207 Formula + 1 AllFormulas) − 29 + 3 = **182**, 45 query di
6 folder (OUTPUT kini 6 member). Data: item sama (102), domain sama
(102 × 31 hari), **angka bulan berbeda total** (contoh: Σ1.DEVIASI
−4.027.974,75 → **−636.730,76**; Σ2.WASTE −236.383,90 → −523.269,00).

### 8.2 Forensik "3 lapis waktu" di Sampel Baru.xlsx (temuan kunci v8)

File sampel berisi TIGA keadaan data yang tidak sinkron — bukti lengkap
di `so-surgery/updates/validate_fdeviasi_v8.py` CEK 0:

| Lapis | Keadaan | Bukti |
|---|---|---|
| **L1 — sheet REKAP MENTAH** (terlama) | 40 sel SO basi: KABEL TIES 18 hari (4300/4400→4500), CHEESECAKE BISKUIT + UDANG KEJU d30, 21 item d31 | bandingkan wide sheet vs cache3 |
| **L2 — pivot cache** (refresh 01-Nov 00:36 = cache1/cache2; 06:45 = cache3) | masih ketinggalan 4 sel SO: BAKSO HALUS pcs d5/7/8 (64/154/44) & CABE RAWIT "Cabe Giling" d30 (1,44) — user mengedit input SETELAH refresh pivot terakhir | rekonstruksi SO penuh dari INPUT SO HARIAN (base + mapping path, rumus `fnProcessSOHarian`): 3.158/3.162 sel persis == cache; 4 sisanya == persis nilai sel input yang diedit pasca-refresh |
| **L3 — INPUT SO HARIAN** (terbaru) | data hidup | — |

**Implikasi validasi:** ground truth = cache (output query produksi
ter-refresh). F_Deviasi/F_HasilSO akan menghasilkan angka L2 saat
refresh; setelah user **Data → Refresh All**, seluruh lapis sinkron ke L3.
Cek arah selisih: semua edit pasca-refresh bernilai NAIK (konsisten
dengan pola input akhir bulan) — bukan anomali data.

### 8.3 Hasil validasi v8 (semua LULUS)

**F_Deviasi** (`validate_fdeviasi_v8.py`; ground truth = cache3 file baru
15.880 baris; simulasi dari BASE cache3 → turunan dihitung independen —
bukan melingkar: base = input, metrik = output yang diuji):

| Cek | Hasil |
|---|---|
| CEK 0 freshness | L1 40 sel SO basi (semua JENIS lain sinkron); L2 4 sel pasca-refresh (arah naik, terjelaskan satu-satu) — **PASS** |
| CEK 1 urutan kolom | M == cache3 == FINAL_ORDER 18 kolom — **PASS** |
| CEK 2 domain | 18.972 baris = 102 item × 31 hari × 6 metrik, 0 null — **PASS** |
| CEK 3 nilai baris | **15.765 persis + 45 known-fix hari-1 + 0 mismatch + 0 extra** — **PASS** |
| CEK 4 contoh | hari-1 terbetulkan (mis. RICE WRAP 0 → −1.500) — **PASS** |
| CEK 5 COM | 3.162 baris (102 × 31); identitas COM = BOM − 1.DEVIASI vs angka asli cache3: **3.153 persis + 9 known-fix, 0 anomali, 0 orphan** — **PASS** |
| CEK 6 anchor M | 12/12: blok v7 utuh, F_HasilSO & Metric identik v7 (ea9aba9), 45 query, basis memuat P0-3 + Errors — **PASS** |

**F_HasilSO** (`validate_fhasilso_v8.py`; ground truth = cache2 file baru
1.199 baris wide; baris SO basi dipatch nilai cache3 khusus rantai COM
agar identitas vs cache3 apel-ke-apel — CEK C tetap tanpa patch karena
cache2 & sheet sama vintage 00:36):

| Cek | Hasil |
|---|---|
| A paritas SO | **PASS** |
| B 8 JENIS | sheet == sharedItems cache2 — **PASS** |
| C nilai sel | bijeksi 1.199/1.199; meta 1.199/1.199; **37.169/37.169 sel 100% persis**; pivot-view 20.274 sel 0 mismatch — **PASS** |
| D kode M | F_HasilSO identik v7; 45 query; F_Deviasi vs v7 hanya +note v8; filter/kolom anchor — **PASS** |
| E COM | rantai 3.131 baris (101 item berkode × 31); identitas vs cache3: **3.091 persis + 9 known-fix hari-1, 0 anomali**; orphan hanya MENU MIX (31 baris = 1 item × 31 hari) — **PASS** |

**Struktur workbook** (`validate_v8.py`, adaptasi 13-grup cek): **66/66
LULUS** — ZIP CRC; hanya 12 part terubah & sisanya byte-identical; 15
part pivot dihapus; semua XML parse; DataMashup LFH/CDH/EOCD walk +
CRC per entri + Section1.m byte-exact == Section1_Revisi.m + entry 1–2
verbatim + PermissionList & tail 324 B identik; metadata 182 item (0
sisa query lama, 3 baru, QueryID unik); 45 koneksi ↔ 45 query M sinkron;
13 queryTable ↔ koneksi valid; 28 sheet utuh; pivotCaches hilang; rels
graph global resolve; content-type lengkap; sheet 7/8/12 kosong +
sheet lain byte-identical + calcChain bebas referensi sheet pivot;
sharedStrings recount; openpyxl buka OK; QueryGroups blob 6 folder,
45 member (2/13/7/7/**6**/10), Errors query di 5. OUTPUT.

### 8.4 Kesimpulan v8

Re-base **bersih tanpa konflik**: seluruh nilai tambah migrasi v1–v7
(F_Deviasi 18 kolom + COM, F_HasilSO 8 JENIS + COM, Metric 6 nilai,
regroup 6 folder, single-pass) terbawa utuh ke basis produksi terbaru
yang sudah memuat refactor P0-3 milik user sendiri. Perbedaan angka
dengan lampiran sebelumnya murni **data bulan berbeda** (Sep-2026),
bukan perubahan logika — dibuktikan jumlah baris/domain/known-fix yang
identik (15.810/3.162/45/9 di F_Deviasi; 1.199/37.169/3.131/3.091/9/31
di F_HasilSO). Temuan 3 lapis waktu didokumentasikan supaya user tidak
kaget melihat selisih kecil sebelum Refresh All.

---

## LAMPIRAN 9 — v9: F_DEVIASI EMISI LONG VERTIKAL (KARTU DRILL 11 BARIS) + INDIKASI KODE BARU

### Latar

Audit logika kolom `Indikasi` buatan user (`audit_indikasi_v2.py`, basis cache3
lebar ter-dedup) menemukan celah: **204 baris COM<0 tanpa indikasi**, ±400 baris
deviasi negatif yang sepenuhnya/sebagian dijelaskan Waste+Susut+Trial namun
dilabeli "Barang Keluar belum tercatat", **93 kejadian R1 dengan BK/BOM>0**
(SO naik padahal ada pemakaian tercatat), **7 R3 dengan Barang Masuk>0**, dan
1 baris deviasi 0,18 (noise pembulatan). Simulasi revisi
(`simulasi_indikasi_v9.py`): **975 baris** berganti label. Desain lanjut
(`simulasi_emisi_v9.py` + benchmark `simulasi_fast_v9.py`) memutuskan label
baru ditampilkan dalam **format long vertikal**: tiap (item × hari × JENIS)
diwakili 11 baris (1 hasil + 10 konteks berlabel) agar kartu drill mudah dibaca
ke bawah — varian **FAST metric-major** dipilih (66× lebih sedikit closure per
elemen; multiset identik dengan varian interleaved).

### Perubahan desain (hanya blok `F_Deviasi`; 44 query lain byte-identical)

| Aspek | v8 | v9 |
|---|---|---|
| Skema | 18 kolom lebar | **10 kolom**: KATEGORI, NAMA BARANG, JENIS, SATUAN, Attribute, METRIK, Value, RINCIAN, Keterangan, Indikasi |
| Baris | 18.972 (3.162 item-hari × 6 JENIS) | **208.692** (3.162 × 66 = 6 JENIS × [1 analisis + 10 konteks]) |
| Konteks (SO_KEMARIN, BM, BK, BOM, STOK SEHARUSNYA, SO, STOCK AWAL, WASTE, SUSUT, TRIAL) | kolom lebar horizontal | **baris konteks** (METRIK=label, RINCIAN=nilai, Value=null) |
| Indikasi | kalimat panjang | **kode ringkas**: R1+cek, R2, R3, R3+BM, WST-penuh/sebagian/lebih, NOISE, R4+, R5-, R0, COM<0-flag |
| Keterangan | kalimat | **tetap** (logika tidak berubah) |
| Double-click pivot | 1 baris × 18 kolom | **kartu 11 baris ke bawah** |
| Emisi M | unpivot kolom metrik | **Table.FromColumns + List.Repeat/List.Combine C-level** (CtxPerDay 1× per grup, disalin 6 blok JENIS) |

### Hasil validasi (`validate_fdeviasi_v9.py` — SEMUA LULUS)

| Cek | Hasil |
|---|---|
| CEK 1 kolom | 10 kolom sesuai desain; JENIS_METRICS 6 label; CTX_LABELS 10 label urut |
| CEK 2 struktur | **208.692 baris** (18.972 analisis + 189.720 konteks); tiap blok = 1 analisis + 10 konteks urut CTX; 102 item × 31 hari; 0 blok cacat |
| CEK 3 nilai vs cache3 | **15.765 persis + 45 known-fix hari-1, 0 mismatch, 0 extra** (analisis Value + 10 konteks + Keterangan dibandingkan per baris cache3) |
| CEK 4 Indikasi | distribusi perubahan **975** — persis tabel target: 376 WST-sebagian, 178+178 R1+cek, 204 COM<0-flag, 23 WST-lebih, 7+7 R3+BM, 1 WST-penuh, 1 NOISE; **0 label salah** |
| CEK 5 COM | identitas COM = BOM − 1.DEVIASI vs angka asli cache3: **3.153 persis + 9 known-fix**, 0 anomali/orphan |
| CEK 6 paritas | Sum of Value per (item,hari,JENIS) **18.972/18.972**; [Akumulasi] running-total **18.972/18.972** — angka pivot 100% identik v8 |
| CEK 7 anchor M | emisi FAST utuh; langkah v8 (MetricCols/Unpivot/GetVal/kolom lebar) dihapus; **F_HasilSO & Metric identik HEAD**; 45 query; basis re-base v8 utuh |

Contoh kartu drill (double-click `ARANG BAKARAN` hari 5, JENIS 1.DEVIASI):
1 baris hasil Value −79.983 (Keterangan "SO lebih sedikit…", Indikasi `R3+BM`)
+ 10 baris konteks: SO_KEMARIN 465.440, BARANG MASUK 50.000, BARANG KELUAR 0,
BOM 0, STOK SEHARUSNYA 515.440, SO 435.457, STOCK AWAL 0, WASTE 0, SUSUT 0,
TRIAL 0.

Regresi: `validate_fhasilso_v8.py` LULUS (F_HasilSO tak tersentuh; D1c kini
memverifikasi perubahan F_Deviasi = emisi v9, bukan perubahan diam-diam);
`validate_v8.py` struktur workbook **66/66 LULUS** pada deliverable hasil
rebuild (`build_new_xlsx_v9.py`; Section1.m tertanam byte-exact).

### Konsekuensi bagi user

- Angka pivot CEK DEVIASI HARIAN / AKUMULASI / PIVOT HASIL SO: **tidak berubah
  1 sel pun** (baris konteks `Value=null` diabaikan SUM & [Akumulasi]).
- Double-click: kini **11 baris vertikal** (lebih mudah dibaca); v8 sebelumnya
  18 kolom horizontal.
- Kolom Indikasi: **kode** — lihat PANDUAN-MIGRASI.md seksi "LEGENDA INDIKASI
  v9" (termasuk pemetaan dari kalimat lama + daftar 975 perubahan).
- Upgrade: PANDUAN "UPGRADE" Sub-A (paste `F_Deviasi` v9 dari
  `so-surgery/updates/new_fdeviasi_v9.m`, ± 3 menit; `Metric`/`F_HasilSO`
  tidak perlu disentuh).

---

## Lampiran 10 — Validasi v11 (Indikasi bahasa sederhana tim operasional)

**Perubahan:** semua kode label v10 diganti kalimat sederhana; 3 sinyal statistik
baru per item (median hari-positif): `wasteLow` (waste < ½ × median, syarat >= 5
hari positif), `bmGhost` (BM > 0 & pemakaian < ¼ × BM & loss > ½ × BM),
`bomHabit` (median BOM positif saat pemakaian = 0). Label memuat angka bukti
(abs, 2 desimal, pemisah ribuan).

**Bukti validasi:**
1. *Paritas klasifikasi:* 20 kasus uji (2 kasus nyata terverifikasi + 18
   sintetis) — kode cabang v11 == v10 pada SEMUA kasus; urutan kondisi
   level-atas identik, sehingga nilai `Value`/pivot 100% tidak berubah.
2. *Pipeline nilai byte-identik:* diff Section1.m v10 → v11 hanya menyentuh
   blok IndText, 2 call-site-nya, label COM, dan penambahan MedWstHabit/
   MedBomHabit (List.Median sekali per grup item). Empat segmen pipeline nilai
   (list sumber → AnalysisTable → ContextTable → Typed) + header F_Deviasi +
   blok Typed + 44 query lain: **byte-identik**.
3. *Kasus nyata 1 (SELEDRI tgl 24, data saat ini):* WASTE d24 direkonstruksi
   dari input (IPT_Waste_BnP base+link 1279; susut/trial 0) == nilai kartu
   drill Sheet3 (1279); SO 861→1635 & BM 4,000,000 == kartu. v11 mendeteksi
   *bmGhost* → "Barang Masuk 4,000,000 tidak terlihat di stok (stok sekarang
   1,635) — kemungkinan salah satuan atau barang belum diterima." (median
   waste positif SELEDRI = 758 dari 12 hari positif — habit valid, tapi waste
   d24 tidak rendah sehingga cabang bmGhost yang menang).
4. *Kasus nyata 2 (KECAP BAKSO tgl 14, kartu Detail1):* wst=72 (TRIAL), BM
   12,000 dengan pemakaian 13,752 → bukan bmGhost; hanya 1 hari waste positif
   → tidak ada habit → label umum "Selisih 11,052 baru terjawab sebagian oleh
   Waste+Susut+Trial 72 — masih ada 10,980 yang belum jelas…". (Kartu Detail1
   adalah snapshot vintage lama — angka live September 2026 berbeda; label
   kartu konsisten dengan angka kartu.)
5. *Integritas workbook:* 193 part utuh, hanya 4 part berubah (DataMashup,
   sharedStrings, sheet9, sheet6); XML valid; envelope DataMashup identik;
   openpyxl load 31 sheet; fix circular reference v10.1 (L167) tetap utuh;
   8.001 formula.
6. *Snapshot drillthrough diperbarui:* J14 (Sheet3) & R4 (Detail1) menampilkan
   teks v11 hasil simulasi port-Python persis dari M tertanam.


## Lampiran 11 — Validasi v12 (Indikasi enam komponen) + Audit rumus Bab 2.4 Modul

**Perubahan v12:** tiga sinyal statistik baru per item (median hari-positif,
syarat >= 5 hari): `susutLow` (susut < ½ median), `trialLow` (trial < ½
median), `keluarBias` (Barang Keluar < ½ median) — melengkapi
`wasteLow`/`bmGhost`/`bomHabit` v11 sehingga SEMUA enam penyebab deviasi
rumus Bab 2.4 Modul (Barang Masuk, Barang Keluar, Pemakaian penjualan/BOM,
Waste, Susut, Trial) memiliki deteksi habit masing-masing.

**Bukti validasi:**

1. *Audit rumus 2.4* (skrip `validasi_rumus_2_4.py`; ground truth = pivot
   cache file produksi asli `Sampel Baru.xlsx`, 102 item x 31 hari;
   nilai harian metrik diekstrak dari running-total `AKUMULASI` per
   item-JENIS):
   - **A. Rumus produksi:** Stock Seharusnya == SO_KEMARIN + BM - BK - BOM
     (3.162/3.162); 1.DEVIASI == SO - Stock Seharusnya (3.162/3.162);
     2.WASTE/3.SUSUT/4.TRIAL == -|W|/-|S|/-|T| (3.162/3.162);
     5.LOSS/SURPLUS == 1.DEVIASI - 2.WASTE - 3.SUSUT - 4.TRIAL (3.162/3.162).
   - **B. Identitas Modul 2.4:** "Deviasi = SO - Stok seharusnya (6
     komponen)" == baris 5.LOSS/SURPLUS workbook (3.162/3.162);
     "Loss/Surplus = Deviasi - Waste - Susut - Trial" == baris 1.DEVIASI
     workbook (3.162/3.162).
   - **C. Aturan stok awal:** SO_KEMARIN hari-1 == STOCK AWAL (93/102; 9 item
     bug lama file produksi terdokumentasi & diperbaiki migrasi — contoh
     koreksi 1.DEVIASI tgl-1: ADONAN GORENG MEKAR 174.981 -> -11.512,
     BERAS PUTIH 44.070 -> 9.270, RICE WRAP 0 -> -1.500); SO_KEMARIN hari
     2-31 == SO hari sebelumnya (3.060/3.060); nilai STOCK AWAL hanya
     muncul tanggal 1 (102/102).
   - **D. Identitas pemakaian:** COM == BOM - 1.DEVIASI == SO_KEMARIN + BM -
     BK - SO (3.162/3.162).
2. *Edit bedah M:* 54 baris teks v11 tetap **byte-identik** di v12
   (diperiksa otomatis per-baris); hanya disisipkan: 3 parameter median
   (signature IndText), 3 definisi sinyal, 3 sub-cabang pada cabang "stok
   turun tanpa pemakaian", 2 sub-cabang pada cabang deviasi-terjawab, 2
   sub-cabang pada cabang loss, 3 blok median
   (MedSusutHabit/MedTrialHabit/MedKeluarHabit), dan perpanjangan 2
   call-site. Pipeline nilai (StokList/DevList/LossList/ComList + header +
   Typed + 44 query lain) **byte-identik v11**.
3. *Sumber tunggal teks:* 9 teks baru dibangun dari `templates_v12.py` yang
   sama untuk kode M dan simulasi Python — verifikasi 6.324/6.324 sel label
   identik antara jalur tulis-tangan dan jalur template; 9/9 baris M cocok
   byte-exact dengan template.
4. *Diff label v11 -> v12 (domain kanonis 3.162 item-hari x 2 baris):*
   188 dari 6.324 sel label berubah — seluruhnya penajaman sinyal baru:
   186 `trialLow` (contoh nyata BAKSO HALUS tgl 1: "Kemungkinan TRIAL belum
   lengkap: hari ini hanya 0 padahal biasanya sekitar 7.5 per hari.
   Lengkapi INPUT TRIAL BAHAN dulu — sisa 867 baru dicari kalau trial sudah
   benar.") + 2 `susutLow` (DAUN BAWANG FRESH tgl 12, median susut 199/hari,
   susut hari itu 0). 6.136 sel lain byte-identik. Kasus bmGhost/wasteLow/
   bomHabit tidak berubah klasifikasinya (sinyal baru disisipkan SETELAH
   kondisi tersebut).
5. *Snapshot:* J14 (Sheet3, SELEDRI tgl 24, bmGhost) & R4 (Detail1, KECAP
   BAKSO tgl 14, "terjawab sebagian") tidak berubah — kedua cabang itu
   dipertahankan sebelum sinyal baru; teks snapshot v11 tetap akurat.
6. *Integritas workbook:* 193 part utuh, HANYA 1 part berubah
   (`customXml/item13.xml` / DataMashup); XML valid; envelope DataMashup
   identik; 45 query utuh; openpyxl load 31 sheet; fix circular reference
   v10.1 (L167) tetap utuh.
7. *Statistik habit (domain kanonis, syarat >= 5 hari positif):* WASTE 24
   item, BOM 51 item, TRIAL 10 item, SUSUT 1 item, BARANG KELUAR 0 item
   (keluarBias siaga utk bulan dengan rutinitas retur/mutasi).
