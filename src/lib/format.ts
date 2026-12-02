/** Format angka Indonesia + helper tampilan laporan SO */

const nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

export function fmt(v: number, dec = 0): string {
  if (!Number.isFinite(v)) return '-'
  if (dec === 0) return nf0.format(v)
  if (dec === 1) return nf1.format(v)
  return nf2.format(v)
}

/** angka besar jadi ringkas: 1,2 jt / 850 rb */
export function fmtCompact(v: number): string {
  const a = Math.abs(v)
  if (a >= 1_000_000_000) return `${nf1.format(v / 1_000_000_000)} M`
  if (a >= 1_000_000) return `${nf1.format(v / 1_000_000)} jt`
  if (a >= 10_000) return `${nf0.format(v / 1000)} rb`
  return nf0.format(v)
}

/** sel laporan: 0 -> "0" (tetap tampil, sesuai file Excel), null -> "-" */
export function fmtCell(v: number, ada = true): string {
  if (!ada) return '-'
  return nf0.format(v)
}

export function fmtMs(ms: number): string {
  if (ms < 0.001) return '<0,001 ms'
  if (ms < 1) return `${nf2.format(ms)} ms`
  if (ms < 100) return `${nf1.format(ms)} ms`
  return `${nf0.format(ms)} ms`
}

export function fmtInt(v: number): string {
  return nf0.format(Math.round(v))
}

export function fmtPct(v: number, dec = 1): string {
  if (!Number.isFinite(v)) return '-'
  const nf = dec === 1 ? nf1 : nf2
  return `${nf.format(v)}%`
}

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
