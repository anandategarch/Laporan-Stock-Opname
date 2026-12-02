/**
 * CSV cepat — single-pass parser (tanpa regex per sel) + serializer.
 * Format selalu ; atau , auto-deteksi; angka locale-agnostic ( titik desimal ).
 */
import type { SoColumns, SoItemMeta } from './so-engine'

/** parse CSV/TSV single-pass; hasil array of string arrays */
export function parseDelimited(text: string): string[][] {
  const len = text.length
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let i = 0
  // deteksi delimiter dari baris pertama
  let delim = ','
  const firstLineEnd = text.indexOf('\n')
  const header = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd)
  const semi = (header.match(/;/g) || []).length
  const comma = (header.match(/,/g) || []).length
  const tab = (header.match(/\t/g) || []).length
  if (tab > comma && tab > semi) delim = '\t'
  else if (semi >= comma && semi > 0) delim = ';'

  while (i < len) {
    const ch = text[i]
    if (ch === '"') {
      // quoted cell — handle "" escape
      i++
      while (i < len) {
        if (text[i] === '"') {
          if (text[i + 1] === '"') {
            cell += '"'
            i += 2
          } else {
            i++
            break
          }
        } else {
          cell += text[i]
          i++
        }
      }
      continue
    }
    if (ch === delim) {
      row.push(cell)
      cell = ''
      i++
      continue
    }
    if (ch === '\r') {
      i++
      continue
    }
    if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
      continue
    }
    cell += ch
    i++
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function toNum(s: string | undefined): number {
  if (s === undefined) return 0
  const t = s.trim()
  if (t === '' || t === '-') return 0
  // terima "1.234,56" (id) maupun "1,234.56" (en)
  const hasComma = t.includes(',')
  const hasDot = t.includes('.')
  let v: number
  if (hasComma && hasDot) {
    v = t.lastIndexOf(',') > t.lastIndexOf('.')
      ? parseFloat(t.replace(/\./g, '').replace(',', '.'))
      : parseFloat(t.replace(/,/g, ''))
  } else if (hasComma) {
    v = parseFloat(t.replace(',', '.'))
  } else {
    v = parseFloat(t)
  }
  return Number.isFinite(v) ? v : 0
}

function parseBool(s: string | undefined, def = true): boolean {
  if (s === undefined || s.trim() === '') return def
  const t = s.trim().toLowerCase()
  return !(t === '0' || t === 'false' || t === 'tidak' || t === 'no')
}

export interface ItemsCsvResult {
  items: SoItemMeta[]
  saldoAwal: number[]
  skipped: number
}

/** Kolom: kode,nama,satuan,konversi,satuan_dasar,kategori,status,waste,susut,trial,saldo_awal */
export function parseItemsCsv(text: string): ItemsCsvResult {
  const rows = parseDelimited(text)
  const items: SoItemMeta[] = []
  const saldoAwal: number[] = []
  let skipped = 0
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    if (row.length < 2) {
      skipped++
      continue
    }
    const kode = (row[0] || '').trim()
    if (!kode || kode.toLowerCase() === 'kode') continue
    items.push({
      urutan: items.length,
      kode,
      nama: (row[1] || kode).trim(),
      satuan: (row[2] || 'pcs').trim(),
      qtyKonversi: toNum(row[3]) || 1,
      satuanDasar: (row[4] || 'PCS').trim().toUpperCase() === 'GR' ? 'GR' : 'PCS',
      kategori: (row[5] || '').trim() || 'COM DEVIASI - RESTO',
      status: (row[6] || 'DEVIASI').trim(),
      bolehWaste: parseBool(row[7]),
      bolehSusut: parseBool(row[8]),
      bolehTrial: parseBool(row[9]),
    })
    saldoAwal.push(toNum(row[10]))
  }
  return { items, saldoAwal, skipped }
}

export interface CellsCsvEdit {
  i: number
  d: number
  field: 'bm' | 'bk' | 'bom' | 'waste' | 'susut' | 'trial' | 'fisik' | 'wasteKet'
  value: number
}

/**
 * Kolom: kode,hari,bm,bk,bom,waste,waste_ket,susut,trial,fisik
 * fisik kosong/"-" = hari itu tidak di-SO.
 */
export function parseCellsCsv(
  text: string,
  items: SoItemMeta[],
): { edits: CellsCsvEdit[]; matched: number; unmatched: number } {
  const index = new Map<string, number>()
  for (let i = 0; i < items.length; i++) index.set(items[i].kode.toUpperCase(), i)
  const rows = parseDelimited(text)
  const edits: CellsCsvEdit[] = []
  let matched = 0
  let unmatched = 0
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    if (row.length < 3) continue
    const kode = (row[0] || '').trim().toUpperCase()
    if (!kode || kode === 'KODE') continue
    const i = index.get(kode)
    if (i === undefined) {
      unmatched++
      continue
    }
    const hari = Math.round(toNum(row[1]))
    if (!(hari >= 1 && hari <= 31)) continue
    const d = hari - 1
    matched++
    const set = (field: CellsCsvEdit['field'], raw: string | undefined) => {
      const v = toNum(raw)
      if (v !== 0) edits.push({ i, d, field, value: v })
    }
    set('bm', row[2])
    set('bk', row[3])
    set('bom', row[4])
    set('waste', row[5])
    const ket = Math.round(toNum(row[6]))
    if (ket >= 1 && ket <= 4) edits.push({ i, d, field: 'wasteKet', value: ket })
    set('susut', row[7])
    set('trial', row[8])
    const fis = (row[9] || '').trim()
    if (fis !== '' && fis !== '-') {
      edits.push({ i, d, field: 'fisik', value: toNum(row[9]) })
    }
  }
  return { edits, matched, unmatched }
}

/* ---------------- serializer ---------------- */

function esc(v: string | number): string {
  const s = String(v)
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function serializeRows(rows: (string | number)[][]): string {
  let out = ''
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    for (let j = 0; j < row.length; j++) {
      if (j > 0) out += ','
      out += esc(row[j])
    }
    out += '\n'
  }
  return out
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/** ekspor seluruh input (mirror kolom) ke CSV */
export function exportInputsCsv(
  items: SoItemMeta[],
  cols: SoColumns,
  hariAktif: number,
): string {
  const rows: (string | number)[][] = [
    ['kode', 'hari', 'bm', 'bk', 'bom', 'waste', 'waste_ket', 'susut', 'trial', 'fisik'],
  ]
  const D = cols.d
  const last = Math.min(D, hariAktif)
  for (let i = 0; i < cols.n; i++) {
    for (let d = 0; d < last; d++) {
      const idx = i * D + d
      const any =
        cols.bm[idx] || cols.bk[idx] || cols.bom[idx] || cols.waste[idx] || cols.susut[idx] || cols.trial[idx] || cols.fisikAda[idx]
      if (!any) continue
      rows.push([
        items[i].kode,
        d + 1,
        cols.bm[idx],
        cols.bk[idx],
        cols.bom[idx],
        cols.waste[idx],
        cols.wasteKet[idx],
        cols.susut[idx],
        cols.trial[idx],
        cols.fisikAda[idx] ? cols.fisik[idx] : '',
      ])
    }
  }
  return serializeRows(rows)
}

export function exportItemsCsv(items: SoItemMeta[], stokAwal: Float64Array): string {
  const rows: (string | number)[][] = [
    ['kode', 'nama', 'satuan', 'konversi', 'satuan_dasar', 'kategori', 'status', 'waste', 'susut', 'trial', 'saldo_awal'],
  ]
  for (let i = 0; i < items.length; i++) {
    const t = items[i]
    rows.push([
      t.kode,
      t.nama,
      t.satuan,
      t.qtyKonversi,
      t.satuanDasar,
      t.kategori,
      t.status,
      t.bolehWaste ? 1 : 0,
      t.bolehSusut ? 1 : 0,
      t.bolehTrial ? 1 : 0,
      stokAwal[i],
    ])
  }
  return serializeRows(rows)
}
