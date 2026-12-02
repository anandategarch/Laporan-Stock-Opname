/**
 * ============================================================================
 * LAPORAN STOCK OPNAME — MESIN PERHITUNGAN (Calculation Engine)
 * ============================================================================
 *
 * Rumus inti (Modul Panduan Bab 2.4 — tervalidasi):
 *
 *   Stok seharusnya = Stok awal + BM - BK - Pemakaian penjualan (BOM)
 *                     - Waste - Susut - Trial
 *   Deviasi         = Hasil SO fisik - Stok seharusnya
 *   Loss/Surplus    = Deviasi - Waste - Susut - Trial   (baris W/S/T tampil negatif)
 *
 * Aturan stok kemarin (rolling):
 *   - Tanggal 1  : base = STOK AWAL (hasil SO bulan lalu)
 *   - Tanggal 2-31: base = stok kemarin
 *       mode "fisik" (default): fisik kemarin bila SO dihitung, kalau tidak
 *                              maka ekspektasi berantai (base kemarin + mutasi kemarin)
 *       mode "teori"          : stok teoritis buku kemarin (posisi vs buku sejak tgl 1)
 *
 * Konvensi tampilan CEK DEVIASI HARIAN (Bab 9.2):
 *   DEVIASI = fisik - (base + BM - BK - BOM)   -> gap total hari itu
 *   WASTE/SUSUT/TRIAL tampil sebagai angka NEGATIF
 *   LOSS/SURPLUS = DEVIASI - (W-) - (S-) - (T-) = DEVIASI + W + S + T (bruto)
 *     -> bagian deviasi yang TIDAK terjelaskan (fokus analisa akhir)
 *   AKUMULASI = penjumlahan deviasi harian sepanjang periode (Bab 5.3)
 *
 * ---
 * ARSITEKTUR PERFORMA (alasan mesin ini cepat):
 *   1. Columnar / Structure-of-Arrays: seluruh angka disimpan di Float64Array
 *      datar (index = i*D + d) — akses memori sekuensial, cache-friendly,
 *      monomorfik, ramah JIT. Tidak ada alokasi objek di hot loop.
 *   2. Single-pass O(N*D): base, teori, deviasi, loss, akumulasi, dan total
 *      dihitung dalam SATU loop per item — tanpa pass berulang.
 *   3. Incremental presisi: edit satu sel hanya menghitung ulang item tsb, lalu
 *      agregat harian di-rebuild HANYA untuk hari yang benar-benar berubah
 *      (deteksi per-hari via snapshot + edit days). Urutan akumulasi per hari
 *      tetap i-naik seperti rebuild penuh → hasil BIT-IDENTIK dengan
 *      computeAll, tapi biaya turun dari O(N*D) menjadi O(N × hariBerubah).
 *   4. Incremental: perubahan satu sel hanya memicu recompute item itu saja
 *      (hasil identik dengan recompute penuh — tidak ada kopling antar item
 *      karena BOM sudah berupa input pemakaian per item).
 *   5. Zero allocation: buffer hasil dialokasikan sekali dan dipakai ulang.
 *   6. Tipe data stabil: tidak ada boxing/unboxing, tidak ada property lookup
 *      dinamis di dalam loop.
 * ============================================================================
 */

export const KETERANGAN_WASTE = [
  'Tanpa Keterangan',
  'Over Stock',
  'Handling',
  'Kualitas Internal',
  'Alat/Mesin',
] as const

export const KATEGORI_COM = 'COM DEVIASI - RESTO'
export const KATEGORI_PKG = 'Biaya Packaging - RESTO'

/** Mode rantai "stok kemarin" untuk perhitungan deviasi */
export type ChainMode = 'fisik' | 'teori'

/** Kolom yang bisa diedit per sel */
export type EditField =
  | 'bm'
  | 'bk'
  | 'bom'
  | 'waste'
  | 'susut'
  | 'trial'
  | 'fisik'
  | 'fisikAda'
  | 'wasteKet'
  | 'stokAwal'

/**
 * Tulis satu edit ke kolom — satu-satunya jalur penulisan agar mirror
 * main-thread dan worker selalu konsisten. Mengisi angka SO fisik otomatis
 * menandai hari itu "dihitung" (fisikAda = 1).
 */
export function setCell(
  cols: SoColumns,
  i: number,
  d: number,
  field: EditField,
  value: number,
): void {
  if (field === 'stokAwal') {
    cols.stokAwal[i] = value
    return
  }
  const idx = i * cols.d + d
  switch (field) {
    case 'bm':
      cols.bm[idx] = value
      break
    case 'bk':
      cols.bk[idx] = value
      break
    case 'bom':
      cols.bom[idx] = value
      break
    case 'waste':
      cols.waste[idx] = value
      break
    case 'susut':
      cols.susut[idx] = value
      break
    case 'trial':
      cols.trial[idx] = value
      break
    case 'fisik':
      cols.fisik[idx] = value
      if (value !== 0) cols.fisikAda[idx] = 1
      break
    case 'fisikAda':
      cols.fisikAda[idx] = value ? 1 : 0
      if (!value) cols.fisik[idx] = 0
      break
    case 'wasteKet':
      cols.wasteKet[idx] = value
      break
  }
}

export interface SoItemMeta {
  urutan: number
  kode: string
  nama: string
  satuan: string
  qtyKonversi: number
  satuanDasar: string
  kategori: string
  status: string
  bolehWaste: boolean
  bolehSusut: boolean
  bolehTrial: boolean
}

/** Kolom input harian (satuan dasar GR/PCS) — layout datar [n * d] */
export interface SoColumns {
  n: number
  d: number
  stokAwal: Float64Array // [n]
  bm: Float64Array // barang masuk   [n*d]
  bk: Float64Array // barang keluar  [n*d]
  bom: Float64Array // pemakaian penjualan (hasil BOM) [n*d]
  waste: Float64Array // [n*d]
  wasteKet: Uint8Array // 0..4 -> indeks KETERANGAN_WASTE [n*d]
  susut: Float64Array // [n*d]
  trial: Float64Array // [n*d]
  fisik: Float64Array // hasil SO fisik [n*d]
  fisikAda: Uint8Array // 1 = SO dihitung hari itu [n*d]
}

/** Hasil perhitungan — layout datar [n * d], total per item [n] */
export interface SoResults {
  n: number
  d: number
  mode: ChainMode
  base: Float64Array // stok dasar awal hari (stok kemarin) [n*d]
  teori: Float64Array // STOK AKHIR SEHARUSNYA (rantai buku dari stok awal) [n*d]
  deviasi: Float64Array // [n*d] — valid hanya bila deviasiAda = 1
  deviasiAda: Uint8Array // [n*d]
  loss: Float64Array // LOSS/SURPLUS (tidak terjelaskan) [n*d]
  akumDev: Float64Array // akumulasi deviasi s.d. hari d [n*d]
  akumLoss: Float64Array // akumulasi loss/surplus s.d. hari d [n*d]
  totBm: Float64Array // [n]
  totBk: Float64Array
  totBom: Float64Array
  totWaste: Float64Array
  totSusut: Float64Array
  totTrial: Float64Array
  totDeviasi: Float64Array
  totLoss: Float64Array
  soCount: Float64Array // jumlah hari SO dihitung [n]
  wastePerKet: Float64Array // [n*4] keterangan 1..4 (Over Stock, Handling, Kualitas, Alat/Mesin)
  // agregat lintas item (untuk dashboard) — panjang [d]
  hariDev: Float64Array // Σ deviasi per hari
  hariLoss: Float64Array
  hariWaste: Float64Array
  hariSusut: Float64Array
  hariTrial: Float64Array
  hariBm: Float64Array
  hariBk: Float64Array
}

export function allocColumns(n: number, d: number): SoColumns {
  const nd = n * d
  return {
    n,
    d,
    stokAwal: new Float64Array(n),
    bm: new Float64Array(nd),
    bk: new Float64Array(nd),
    bom: new Float64Array(nd),
    waste: new Float64Array(nd),
    wasteKet: new Uint8Array(nd),
    susut: new Float64Array(nd),
    trial: new Float64Array(nd),
    fisik: new Float64Array(nd),
    fisikAda: new Uint8Array(nd),
  }
}

export function allocResults(n: number, d: number, mode: ChainMode): SoResults {
  const nd = n * d
  return {
    n,
    d,
    mode,
    base: new Float64Array(nd),
    teori: new Float64Array(nd),
    deviasi: new Float64Array(nd),
    deviasiAda: new Uint8Array(nd),
    loss: new Float64Array(nd),
    akumDev: new Float64Array(nd),
    akumLoss: new Float64Array(nd),
    totBm: new Float64Array(n),
    totBk: new Float64Array(n),
    totBom: new Float64Array(n),
    totWaste: new Float64Array(n),
    totSusut: new Float64Array(n),
    totTrial: new Float64Array(n),
    totDeviasi: new Float64Array(n),
    totLoss: new Float64Array(n),
    soCount: new Float64Array(n),
    wastePerKet: new Float64Array(n * 4),
    hariDev: new Float64Array(d),
    hariLoss: new Float64Array(d),
    hariWaste: new Float64Array(d),
    hariSusut: new Float64Array(d),
    hariTrial: new Float64Array(d),
    hariBm: new Float64Array(d),
    hariBk: new Float64Array(d),
  }
}

/** clone hasil (snapshot aman dikirim keluar worker) */
export function cloneResults(r: SoResults): SoResults {
  return {
    ...r,
    base: r.base.slice(),
    teori: r.teori.slice(),
    deviasi: r.deviasi.slice(),
    deviasiAda: r.deviasiAda.slice(),
    loss: r.loss.slice(),
    akumDev: r.akumDev.slice(),
    akumLoss: r.akumLoss.slice(),
    totBm: r.totBm.slice(),
    totBk: r.totBk.slice(),
    totBom: r.totBom.slice(),
    totWaste: r.totWaste.slice(),
    totSusut: r.totSusut.slice(),
    totTrial: r.totTrial.slice(),
    totDeviasi: r.totDeviasi.slice(),
    totLoss: r.totLoss.slice(),
    soCount: r.soCount.slice(),
    wastePerKet: r.wastePerKet.slice(),
    hariDev: r.hariDev.slice(),
    hariLoss: r.hariLoss.slice(),
    hariWaste: r.hariWaste.slice(),
    hariSusut: r.hariSusut.slice(),
    hariTrial: r.hariTrial.slice(),
    hariBm: r.hariBm.slice(),
    hariBk: r.hariBk.slice(),
  }
}

/* ==========================================================================
 * HOT PATH — compute satu item: single pass over days, zero allocation.
 * Dipakai baik oleh recompute penuh maupun incremental (hasil identik).
 * ========================================================================== */
function computeItem(
  cols: SoColumns,
  res: SoResults,
  i: number,
  hariAktif: number,
): void {
  const D = cols.d
  const off = i * D
  const bm = cols.bm
  const bk = cols.bk
  const bom = cols.bom
  const waste = cols.waste
  const susut = cols.susut
  const trial = cols.trial
  const fisik = cols.fisik
  const fisikAda = cols.fisikAda

  const isFisikMode = res.mode === 'fisik'

  let base = cols.stokAwal[i] // stok kemarin — tanggal 1 memakai STOK AWAL
  let teori = cols.stokAwal[i] // rantai buku: stok akhir seharusnya
  let akumDev = 0
  let akumLoss = 0
  let totBm = 0
  let totBk = 0
  let totBom = 0
  let totWaste = 0
  let totSusut = 0
  let totTrial = 0
  let totDev = 0
  let totLoss = 0
  let soCnt = 0
  const k0 = i * 4
  const wpk = res.wastePerKet
  const k1 = wpk[k0] // perlu direset lalu diakumulasi ulang (incremental-safe)
  const k2 = wpk[k0 + 1]
  const k3 = wpk[k0 + 2]
  const k4 = wpk[k0 + 3]
  let tk1 = 0
  let tk2 = 0
  let tk3 = 0
  let tk4 = 0

  const last = Math.min(D, hariAktif)

  for (let d = 0; d < last; d++) {
    const idx = off + d
    const vBm = bm[idx]
    const vBk = bk[idx]
    const vBom = bom[idx]
    const vW = waste[idx]
    const vS = susut[idx]
    const vT = trial[idx]

    // ---- stok seharusnya (rantai buku, rumus 2.4 lengkap 7 komponen) ----
    teori = teori + vBm - vBk - vBom - vW - vS - vT
    res.base[idx] = base
    res.teori[idx] = teori

    const counted = fisikAda[idx] === 1
    if (counted) {
      // ---- DEVIASI = fisik - (base + BM - BK - BOM) ----
      // (gap hari itu; waste/susut/trial dijelaskan terpisah sebagai baris negatif)
      const dev = fisik[idx] - (base + vBm - vBk - vBom)
      const ls = dev + vW + vS + vT // LOSS/SURPLUS = DEVIASI - (W-) - (S-) - (T-)
      res.deviasi[idx] = dev
      res.deviasiAda[idx] = 1
      res.loss[idx] = ls
      akumDev += dev
      akumLoss += ls
      totDev += dev
      totLoss += ls
      soCnt++
      if (isFisikMode) {
        base = fisik[idx] // besok berangkat dari fisik hari ini
      } else {
        base = teori // mode teori: posisi vs buku
      }
    } else {
      res.deviasiAda[idx] = 0
      res.deviasi[idx] = 0
      res.loss[idx] = 0
      if (isFisikMode) {
        base = base + vBm - vBk - vBom - vW - vS - vT // ekspektasi berantai
      } else {
        base = teori
      }
    }
    res.akumDev[idx] = akumDev
    res.akumLoss[idx] = akumLoss

    totBm += vBm
    totBk += vBk
    totBom += vBom
    totWaste += vW
    totSusut += vS
    totTrial += vT

    if (vW > 0) {
      const ket = cols.wasteKet[idx]
      if (ket === 1) tk1 += vW
      else if (ket === 2) tk2 += vW
      else if (ket === 3) tk3 += vW
      else if (ket === 4) tk4 += vW
    }
  }

  // hari di luar periode aktif: kosongkan (periode singkat)
  for (let d = last; d < D; d++) {
    const idx = off + d
    res.base[idx] = 0
    res.teori[idx] = 0
    res.deviasi[idx] = 0
    res.deviasiAda[idx] = 0
    res.loss[idx] = 0
    res.akumDev[idx] = akumDev
    res.akumLoss[idx] = akumLoss
  }

  res.totBm[i] = totBm
  res.totBk[i] = totBk
  res.totBom[i] = totBom
  res.totWaste[i] = totWaste
  res.totSusut[i] = totSusut
  res.totTrial[i] = totTrial
  res.totDeviasi[i] = totDev
  res.totLoss[i] = totLoss
  res.soCount[i] = soCnt
  wpk[k0] = tk1
  wpk[k0 + 1] = tk2
  wpk[k0 + 2] = tk3
  wpk[k0 + 3] = tk4
  void k1
  void k2
  void k3
  void k4
}

/** Rebuild agregat lintas item (O(N*D) ringan) — dipanggil setelah computeItems */
function rebuildDailyAggregates(cols: SoColumns, res: SoResults, hariAktif: number): void {
  const { n, d: D } = cols
  const hDev = res.hariDev
  const hLoss = res.hariLoss
  const hW = res.hariWaste
  const hS = res.hariSusut
  const hT = res.hariTrial
  const hBm = res.hariBm
  const hBk = res.hariBk
  hDev.fill(0)
  hLoss.fill(0)
  hW.fill(0)
  hS.fill(0)
  hT.fill(0)
  hBm.fill(0)
  hBk.fill(0)
  const last = Math.min(D, hariAktif)
  for (let i = 0; i < n; i++) {
    const off = i * D
    for (let dd = 0; dd < last; dd++) {
      const idx = off + dd
      if (res.deviasiAda[idx]) {
        hDev[dd] += res.deviasi[idx]
        hLoss[dd] += res.loss[idx]
      }
      hW[dd] += cols.waste[idx]
      hS[dd] += cols.susut[idx]
      hT[dd] += cols.trial[idx]
      hBm[dd] += cols.bm[idx]
      hBk[dd] += cols.bk[idx]
    }
  }
}

/**
 * Rebuild agregat harian HANYA untuk hari bertanda dirty[d]=1 —
 * O(N × jumlah hari kotor). Urutan akumulasi per hari PERSIS sama dengan
 * rebuild penuh (i menaik) sehingga hasil bit-identik.
 */
function rebuildDailyAggregatesForDays(
  cols: SoColumns,
  res: SoResults,
  hariAktif: number,
  dirty: Uint8Array,
): void {
  const { n, d: D } = cols
  const hDev = res.hariDev
  const hLoss = res.hariLoss
  const hW = res.hariWaste
  const hS = res.hariSusut
  const hT = res.hariTrial
  const hBm = res.hariBm
  const hBk = res.hariBk
  const last = Math.min(D, hariAktif)
  for (let dd = 0; dd < last; dd++) {
    if (!dirty[dd]) continue
    hDev[dd] = 0
    hLoss[dd] = 0
    hW[dd] = 0
    hS[dd] = 0
    hT[dd] = 0
    hBm[dd] = 0
    hBk[dd] = 0
    for (let i = 0; i < n; i++) {
      const idx = i * D + dd
      if (res.deviasiAda[idx]) {
        hDev[dd] += res.deviasi[idx]
        hLoss[dd] += res.loss[idx]
      }
      hW[dd] += cols.waste[idx]
      hS[dd] += cols.susut[idx]
      hT[dd] += cols.trial[idx]
      hBm[dd] += cols.bm[idx]
      hBk[dd] += cols.bk[idx]
    }
  }
}

/** Scratch snapshot untuk deteksi hari berubah (dipakai ulang, zero-alloc steady state) */
const snapScratch = {
  cap: 0,
  ada: null as Uint8Array | null,
  dev: null as Float64Array | null,
  loss: null as Float64Array | null,
}

function ensureSnapScratch(cap: number): void {
  if (snapScratch.cap >= cap && snapScratch.ada) return
  snapScratch.cap = cap
  snapScratch.ada = new Uint8Array(cap)
  snapScratch.dev = new Float64Array(cap)
  snapScratch.loss = new Float64Array(cap)
}

/** Recompute penuh — single pass O(N*D), buffer dipakai ulang. */
export function computeAll(
  cols: SoColumns,
  res: SoResults,
  hariAktif: number = cols.d,
): SoResults {
  for (let i = 0; i < cols.n; i++) computeItem(cols, res, i, hariAktif)
  rebuildDailyAggregates(cols, res, hariAktif)
  return res
}

/**
 * Recompute hanya item kotor (incremental) — hasil BIT-IDENTIK computeAll.
 *
 * @param editDays hari (0-based) yang sel inputnya berubah pada item-item
 *        kotor ini (dari setCell sebelum pemanggilan). Boleh kosong/undefined
 *        bila tidak ada edit input — deteksi via snapshot hasil tetap jalan.
 *
 * Strategi agregat harian:
 *   1. Hari yang sel inputnya diedit → pasti kotor (input agregat berubah).
 *   2. Untuk tiap item kotor, snapshot deviasi/ada/loss per hari SEBELUM
 *      recompute; hari yang nilainya berubah setelah recompute (efek rantai
 *      rolling stock) → kotor.
 *   3. Rebuild agregat hanya hari kotor, urutan i-naik → identik rebuild penuh.
 */
export function computeItems(
  cols: SoColumns,
  res: SoResults,
  itemIndices: ArrayLike<number>,
  hariAktif: number = cols.d,
  editDays?: ArrayLike<number>,
): SoResults {
  const D = cols.d
  const last = Math.min(D, hariAktif)
  const dirty = new Uint8Array(D)
  let anyDirty = false
  if (editDays) {
    for (let k = 0; k < editDays.length; k++) {
      const d = editDays[k]
      if (d >= 0 && d < last && !dirty[d]) {
        dirty[d] = 1
        anyDirty = true
      }
    }
  }
  if (itemIndices.length > 0) ensureSnapScratch(last)
  const sAda = snapScratch.ada!
  const sDev = snapScratch.dev!
  const sLoss = snapScratch.loss!
  for (let k = 0; k < itemIndices.length; k++) {
    const i = itemIndices[k]
    const off = i * D
    // snapshot hasil agregat-relevan SEBELUM recompute baris item ini
    for (let d = 0; d < last; d++) {
      const idx = off + d
      sAda[d] = res.deviasiAda[idx]
      sDev[d] = res.deviasi[idx]
      sLoss[d] = res.loss[idx]
    }
    computeItem(cols, res, i, hariAktif)
    // bandingkan sesudah — hari yang berubah (efek rantai) → kotor
    for (let d = 0; d < last; d++) {
      const idx = off + d
      if (
        sAda[d] !== res.deviasiAda[idx] ||
        sDev[d] !== res.deviasi[idx] ||
        sLoss[d] !== res.loss[idx]
      ) {
        if (!dirty[d]) {
          dirty[d] = 1
          anyDirty = true
        }
      }
    }
  }
  if (anyDirty) rebuildDailyAggregatesForDays(cols, res, hariAktif, dirty)
  return res
}

/* ==========================================================================
 * PEMBANDING "NAIVE" — implementasi obyek per baris seperti lazim ditulis.
 * Dipakai HANYA untuk benchmark perbandingan kecepatan (output identik).
 * ========================================================================== */
export interface NaiveRow {
  kode: string
  hari: number
  bm: number
  bk: number
  bom: number
  waste: number
  wasteKet: number
  susut: number
  trial: number
  fisik: number | null
}

export function computeNaive(
  stokAwalMap: Map<string, number>,
  rows: NaiveRow[],
  mode: ChainMode,
): {
  deviasi: Map<string, number>
  loss: Map<string, number>
  teori: Map<string, number>
} {
  // kelompokkan per item dengan Map of array (alokasi berat, lookup berulang)
  const perItem = new Map<string, NaiveRow[]>()
  for (const r of rows) {
    let arr = perItem.get(r.kode)
    if (!arr) {
      arr = []
      perItem.set(r.kode, arr)
    }
    arr.push(r)
  }
  const deviasi = new Map<string, number>()
  const loss = new Map<string, number>()
  const teori = new Map<string, number>()
  for (const [kode, arr] of perItem) {
    arr.sort((a, b) => a.hari - b.hari)
    let base = stokAwalMap.get(kode) ?? 0
    let teo = stokAwalMap.get(kode) ?? 0
    for (const r of arr) {
      teo = teo + r.bm - r.bk - r.bom - r.waste - r.susut - r.trial
      teori.set(`${kode}#${r.hari}`, teo)
      if (r.fisik !== null && r.fisik !== undefined) {
        const dev = r.fisik - (base + r.bm - r.bk - r.bom)
        deviasi.set(`${kode}#${r.hari}`, dev)
        loss.set(`${kode}#${r.hari}`, dev + r.waste + r.susut + r.trial)
        if (mode === 'fisik') base = r.fisik
        else base = teo
      } else if (mode === 'fisik') {
        base = base + r.bm - r.bk - r.bom - r.waste - r.susut - r.trial
      } else {
        base = teo
      }
    }
  }
  return { deviasi, loss, teori }
}

/* ==========================================================================
 * VALIDASI RUMUS — fixture dari Modul Panduan (output wajib identik)
 * ========================================================================== */
export interface ValidationCase {
  nama: string
  detail: string
  pass: boolean
  expected?: string
  got?: string
}

function fixture(n: number, d: number): { cols: SoColumns; res: SoResults } {
  const cols = allocColumns(n, d)
  const res = allocResults(n, d, 'fisik')
  return { cols, res }
}

/**
 * Validasi mandiri seluruh rumus inti. Menjalankan fixture dari:
 *  - Bab 9.2 contoh AYAM CRISPY (DEVIASI -4, WASTE -2, SUSUT 0, TRIAL -1 -> LOSS/SURPLUS -1)
 *  - Bab 8.4 Kasus 14 (Tabel 11) sedotan hitam: masukan telat -> +500 lalu -500, akumulasi 0
 *  - Aturan rolling: tgl 1 pakai stok awal; tgl 2-31 pakai stok kemarin
 *  - Loss/Surplus = Deviasi - Waste - Susut - Trial (konvensi tanda negatif)
 *  - Stok akhir seharusnya = rumus 2.4 (7 komponen)
 */
export function runValidations(): ValidationCase[] {
  const cases: ValidationCase[] = []

  // ---- Kasus 1: contoh Bab 9.2 (AYAM CRISPY) ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 100
    // hari 1: tidak ada BM/BK/BOM; waste 2, trial 1, susut 0; fisik 96
    cols.waste[i * 31] = 2
    cols.trial[i * 31] = 1
    cols.fisik[i * 31] = 96
    cols.fisikAda[i * 31] = 1
    computeAll(cols, res)
    const dev = res.deviasi[0]
    const ls = res.loss[0]
    cases.push({
      nama: 'Contoh Bab 9.2 — AYAM CRISPY',
      detail:
        'Stok awal 100, waste 2, trial 1, susut 0, fisik 96 → DEVIASI harus -4, LOSS/SURPLUS harus -1',
      pass: Math.abs(dev - -4) < 1e-9 && Math.abs(ls - -1) < 1e-9,
      expected: 'DEVIASI -4, LOSS/SURPLUS -1',
      got: `DEVIASI ${dev}, LOSS/SURPLUS ${ls}`,
    })
    // teori = 100 - 2 - 1 = 97
    cases.push({
      nama: 'Rumus 2.4 — Stok seharusnya (7 komponen)',
      detail: 'Stok akhir seharusnya = 100 + 0 - 0 - 0 - 2 - 0 - 1 = 97',
      pass: Math.abs(res.teori[0] - 97) < 1e-9,
      expected: '97',
      got: `${res.teori[0]}`,
    })
  }

  // ---- Kasus 2: rolling — tgl 1 stok awal, tgl 2 pakai fisik kemarin ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 1000
    cols.bm[i * 31] = 100
    cols.fisik[i * 31] = 950 // deviasi hari 1 = 950 - 1100 = -150
    cols.fisikAda[i * 31] = 1
    cols.bom[i * 31 + 1] = 50 // hari 2 pakai 50
    cols.fisik[i * 31 + 1] = 900
    cols.fisikAda[i * 31 + 1] = 1
    computeAll(cols, res)
    // hari 2: base = fisik kemarin = 950 (BUKAN 1100 stok seharusnya)
    // deviasi = 900 - (950 + 0 - 0 - 50) = 0
    const dev2 = res.deviasi[i * 31 + 1]
    cases.push({
      nama: 'Rolling stock — tanggal 2 pakai stok kemarin (fisik)',
      detail:
        'Stok awal 1000, BM 100, fisik tgl 1 = 950. Tgl 2: base harus 950 (fisik kemarin), bukan 1100. BOM tgl 2 = 50, fisik 900 → deviasi tgl 2 = 0',
      pass: Math.abs(dev2 - 0) < 1e-9 && Math.abs(res.base[i * 31 + 1] - 950) < 1e-9,
      expected: 'base tgl 2 = 950, deviasi tgl 2 = 0',
      got: `base tgl 2 = ${res.base[i * 31 + 1]}, deviasi tgl 2 = ${dev2}`,
    })
  }

  // ---- Kasus 3: hari tanpa SO — ekspektasi berantai ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 100
    cols.bom[i * 31] = 10 // hari 1 TIDAK di-SO
    cols.bom[i * 31 + 1] = 10 // hari 2 di-SO
    cols.fisikAda[i * 31 + 1] = 1
    cols.fisik[i * 31 + 1] = 78 // 100 -10 -10 - 2(unexplained)
    computeAll(cols, res)
    // base hari 2 = 100 - 10 = 90 (ekspektasi berantai karena kemarin tidak SO)
    const dev2 = res.deviasi[i * 31 + 1]
    cases.push({
      nama: 'Hari tanpa SO — base pakai ekspektasi berantai',
      detail:
        'Stok awal 100, hari 1 tidak di-SO dan BOM 10, hari 2 BOM 10 fisik 78 → base tgl 2 = 90, deviasi = 78 - 80 = -2',
      pass: Math.abs(res.base[i * 31 + 1] - 90) < 1e-9 && Math.abs(dev2 - -2) < 1e-9,
      expected: 'base 90, deviasi -2',
      got: `base ${res.base[i * 31 + 1]}, deviasi ${dev2}`,
    })
  }

  // ---- Kasus 4: Kasus 14 / Tabel 11 — masukan telat sehari ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 1000
    // tgl 1 = "tgl 4" pada Tabel 11: barang sudah ada (fisik 1500), masukan BELUM diinput
    cols.fisik[i * 31] = 1500
    cols.fisikAda[i * 31] = 1
    // tgl 2 = "tgl 5": masukan 500 diinput, fisik tetap 1500
    cols.bm[i * 31 + 1] = 500
    cols.fisik[i * 31 + 1] = 1500
    cols.fisikAda[i * 31 + 1] = 1
    computeAll(cols, res)
    const dev1 = res.deviasi[i * 31]
    const dev2 = res.deviasi[i * 31 + 1]
    const akum = res.akumDev[i * 31 + 1]
    cases.push({
      nama: 'Kasus 14 (Tabel 11) — masukan telat sehari',
      detail:
        'Sedotan: stok awal 1000, barang tiba sebelum SO (fisik 1500) tapi BM 500 baru diinput besoknya. Harus: deviasi +500 (surplus palsu) lalu -500, AKUMULASI tetap 0 — tidak ada barang hilang',
      pass:
        Math.abs(dev1 - 500) < 1e-9 &&
        Math.abs(dev2 - -500) < 1e-9 &&
        Math.abs(akum - 0) < 1e-9,
      expected: 'deviasi +500 lalu -500, akumulasi 0',
      got: `deviasi ${dev1} lalu ${dev2}, akumulasi ${akum}`,
    })
  }

  // ---- Kasus 5: Loss/Surplus mengurangi komponen terjelaskan ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 500
    cols.waste[i * 31] = 20
    cols.susut[i * 31] = 5
    cols.trial[i * 31] = 5
    cols.fisik[i * 31] = 470 // gap -30 = 20+5+5 terjelaskan... fisik = 500-30
    cols.fisikAda[i * 31] = 1
    computeAll(cols, res)
    const dev = res.deviasi[0]
    const ls = res.loss[0]
    // deviasi = 470 - 500 = -30 ; loss = -30 + 20 + 5 + 5 = 0 (semua terjelaskan)
    cases.push({
      nama: 'Loss/Surplus = Deviasi - Waste - Susut - Trial',
      detail:
        'Waste 20 + susut 5 + trial 5 semuanya terinput dan terjadi → deviasi -30 harus TERJELASKIN SEMUA: LOSS/SURPLUS = 0',
      pass: Math.abs(dev - -30) < 1e-9 && Math.abs(ls - 0) < 1e-9,
      expected: 'deviasi -30, loss/surplus 0',
      got: `deviasi ${dev}, loss/surplus ${ls}`,
    })
  }

  // ---- Kasus 6: lupa input waste → loss tanpa penjelasan (Tabel 8) ----
  {
    const { cols, res } = fixture(1, 31)
    const i = 0
    cols.stokAwal[i] = 200
    cols.fisik[i * 31] = 190 // 10 terbuang tapi TIDAK diinput waste
    cols.fisikAda[i * 31] = 1
    computeAll(cols, res)
    const ls = res.loss[0]
    cases.push({
      nama: 'Tabel 8 — lupa input waste → loss tanpa penjelasan',
      detail:
        'Stok awal 200, fisik 190 (10 terbuang, waste tidak diinput) → LOSS/SURPLUS harus -10 (muncul sebagai loss tanpa penjelasan)',
      pass: Math.abs(ls - -10) < 1e-9,
      expected: 'loss/surplus -10',
      got: `loss/surplus ${ls}`,
    })
  }

  // ---- Kasus 7: identitas incremental vs recompute penuh (SELURUH array) ----
  {
    const { cols, res } = fixture(24, 31)
    let seed = 12345
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i2 = 0; i2 < 24; i2++) {
      cols.stokAwal[i2] = Math.round(rnd() * 900 + 100)
      for (let d = 0; d < 31; d++) {
        const idx = i2 * 31 + d
        cols.bm[idx] = Math.round(rnd() * 40)
        cols.bom[idx] = Math.round(rnd() * 25)
        cols.waste[idx] = rnd() < 0.2 ? Math.round(rnd() * 8) : 0
        cols.susut[idx] = rnd() < 0.3 ? Math.round(rnd() * 3) : 0
        cols.trial[idx] = rnd() < 0.1 ? Math.round(rnd() * 4) : 0
        if (rnd() < 0.9) {
          cols.fisikAda[idx] = 1
          cols.fisik[idx] = 50 + Math.round(rnd() * 30)
        }
      }
    }
    // paksa item 7 hari 2 TIDAK di-SO → edit waste di sana mengubah agregat
    // input (Σ waste harian) TANPA mengubah deviasi/loss — jalur editDays wajib
    // teruji
    cols.fisikAda[7 * 31 + 2] = 0
    cols.fisik[7 * 31 + 2] = 0
    computeAll(cols, res)
    // ubah beberapa sel lalu recompute incremental item tsb (dengan editDays)
    cols.bm[3 * 31 + 5] += 17
    cols.waste[7 * 31 + 2] += 4
    cols.fisik[11 * 31 + 9] -= 6
    computeItems(cols, res, [3, 7, 11], 31, [5, 2, 9])
    const resFull = allocResults(24, 31, 'fisik')
    computeAll(cols, resFull)
    const pairs: [Float64Array | Uint8Array, Float64Array | Uint8Array][] = [
      [res.base, resFull.base],
      [res.teori, resFull.teori],
      [res.deviasi, resFull.deviasi],
      [res.deviasiAda, resFull.deviasiAda],
      [res.loss, resFull.loss],
      [res.akumDev, resFull.akumDev],
      [res.akumLoss, resFull.akumLoss],
      [res.totBm, resFull.totBm],
      [res.totBk, resFull.totBk],
      [res.totBom, resFull.totBom],
      [res.totWaste, resFull.totWaste],
      [res.totSusut, resFull.totSusut],
      [res.totTrial, resFull.totTrial],
      [res.totDeviasi, resFull.totDeviasi],
      [res.totLoss, resFull.totLoss],
      [res.soCount, resFull.soCount],
      [res.wastePerKet, resFull.wastePerKet],
      [res.hariDev, resFull.hariDev],
      [res.hariLoss, resFull.hariLoss],
      [res.hariWaste, resFull.hariWaste],
      [res.hariSusut, resFull.hariSusut],
      [res.hariTrial, resFull.hariTrial],
      [res.hariBm, resFull.hariBm],
      [res.hariBk, resFull.hariBk],
    ]
    let same = true
    for (const [a, b] of pairs) {
      if (a.length !== b.length) {
        same = false
        break
      }
      for (let idx = 0; idx < a.length; idx++) {
        if (a[idx] !== b[idx]) {
          same = false
          break
        }
      }
      if (!same) break
    }
    cases.push({
      nama: 'Identitas hasil — incremental == recompute penuh (24 array)',
      detail:
        'Edit BM hari 5, waste hari 2 pada hari tanpa SO (ubah Σ waste harian saja), fisik hari 9 → recompute incremental 3 item. Seluruh 24 array hasil (termasuk agregat harian & waste per keterangan) harus BIT-IDENTIK dengan recompute penuh',
      pass: same,
      expected: 'identik (bit-per-bit)',
      got: same ? 'identik' : 'berbeda',
    })
  }

  return cases
}

/* ==========================================================================
 * BENCHMARK
 * ========================================================================== */
export interface BenchReport {
  cells: number // n * d
  items: number
  days: number
  iterations: number
  /** waktu recompute penuh terbaik (ms) */
  bestMs: number
  avgMs: number
  /** throughput sel/detik (n*d per recompute) */
  cellsPerSec: number
  /** waktu recompute incremental satu item (ms) */
  incrementalMs: number
  /** waktu naive (ms) untuk dataset yang sama */
  naiveMs: number
  speedup: number
  /** waktu parse baris/detik */
  rowsPerSec: number
  engine: 'worker' | 'main'
  at: number
}

export function benchEngine(
  cols: SoColumns,
  res: SoResults,
  hariAktif: number,
  iterations = 30,
): { bestMs: number; avgMs: number; incrementalMs: number; cells: number } {
  const t0 = performance.now()
  computeAll(cols, res, hariAktif) // warm-up (JIT)
  const warm = performance.now() - t0
  let best = Infinity
  let total = 0
  const iters = Math.max(3, iterations)
  for (let k = 0; k < iters; k++) {
    const s = performance.now()
    computeAll(cols, res, hariAktif)
    const e = performance.now() - s
    if (e < best) best = e
    total += e
  }
  const one = [0]
  const t1 = performance.now()
  for (let k = 0; k < 1000; k++) computeItems(cols, res, one, hariAktif)
  const incMs = (performance.now() - t1) / 1000
  return {
    bestMs: best,
    avgMs: total / iters,
    incrementalMs: incMs,
    cells: cols.n * cols.d,
  }
}
