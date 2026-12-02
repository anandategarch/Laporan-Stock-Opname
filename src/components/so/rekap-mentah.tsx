'use client'
/**
 * REKAP MENTAH — jejak audit lintas sumber: setiap angka non-nol
 * dengan KATEGORI, SOURCE DATA, JENIS, NAMA BARANG, SATUAN, hari, QTY
 * (mengikuti struktur sheet REKAP MENTAH untuk bahan audit).
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { KETERANGAN_WASTE } from '@/lib/so-engine'
import { fmt, fmtInt } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useVirtualRows } from './shared'
import { FileSearch, Download } from 'lucide-react'
import { downloadText, serializeRows } from '@/lib/so-csv'

const ROW_H = 28

const JENIS_LIST = [
  ['SEMUA', 'Semua'],
  ['bm', 'Barang Masuk'],
  ['bk', 'Barang Keluar'],
  ['bom', 'Penjualan (BOM)'],
  ['waste', 'Waste'],
  ['susut', 'Susut'],
  ['trial', 'Trial'],
  ['fisik', 'SO Fisik'],
] as const

const SOURCE: Record<string, string> = {
  bm: 'INPUT BARANG MASUK',
  bk: 'INPUT BARANG KELUAR',
  bom: 'BOM PENJUALAN',
  waste: 'WASTE BAHAN dan PACKAGING',
  susut: 'SUSUT',
  trial: 'TRIAL BAHAN',
  fisik: 'INPUT SO HARIAN',
}

interface FlatRow {
  i: number
  d: number
  jenis: string
  qty: number
  ket: number
}

export function RekapMentah() {
  const [jenis, setJenis] = useState<string>('SEMUA')
  const [search, setSearch] = useState('')

  const items = useSoStore((s) => s.items)
  const cols = useSoStore((s) => s.cols)
  const hariAktif = useSoStore((s) => s.hariAktif)

  const flat = useMemo(() => {
    if (!cols) return []
    const q = search.trim().toLowerCase()
    const out: FlatRow[] = []
    const D = cols.d
    const last = Math.min(D, hariAktif)
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (q && !it.kode.toLowerCase().includes(q) && !it.nama.toLowerCase().includes(q)) continue
      for (let d = 0; d < last; d++) {
        const idx = i * D + d
        if (cols.bm[idx]) out.push({ i, d, jenis: 'bm', qty: cols.bm[idx], ket: 0 })
        if (cols.bk[idx]) out.push({ i, d, jenis: 'bk', qty: cols.bk[idx], ket: 0 })
        if (cols.bom[idx]) out.push({ i, d, jenis: 'bom', qty: cols.bom[idx], ket: 0 })
        if (cols.waste[idx]) out.push({ i, d, jenis: 'waste', qty: cols.waste[idx], ket: cols.wasteKet[idx] })
        if (cols.susut[idx]) out.push({ i, d, jenis: 'susut', qty: cols.susut[idx], ket: 0 })
        if (cols.trial[idx]) out.push({ i, d, jenis: 'trial', qty: cols.trial[idx], ket: 0 })
        if (cols.fisikAda[idx]) out.push({ i, d, jenis: 'fisik', qty: cols.fisik[idx], ket: 0 })
      }
    }
    return out
  }, [cols, items, search, hariAktif])

  const filtered = useMemo(
    () => (jenis === 'SEMUA' ? flat : flat.filter((r) => r.jenis === jenis)),
    [flat, jenis],
  )

  const { ref, range, totalHeight } = useVirtualRows(filtered.length, ROW_H)

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['KATEGORI', 'SOURCE DATA', 'JENIS', 'KODE', 'NAMA BARANG', 'SATUAN', 'TANGGAL', 'QTY', 'KETERANGAN'],
    ]
    for (const r of filtered) {
      const it = items[r.i]
      rows.push([
        it.kategori,
        SOURCE[r.jenis],
        r.jenis === 'fisik' ? 'HASIL SO' : r.jenis.toUpperCase(),
        it.kode,
        it.nama,
        it.satuanDasar,
        r.d + 1,
        r.qty,
        r.jenis === 'waste' ? KETERANGAN_WASTE[r.ket] || '' : '',
      ])
    }
    downloadText('rekap-mentah.csv', serializeRows(rows))
  }

  if (!cols || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada dataset. Buat / pilih dataset dulu di tab <b>Data &amp; Performa</b>.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <FileSearch className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>Seluruh jejak angka non-nol dari semua sumber input — bahan utama audit karena memuat dari mana setiap angka berasal (struktur sheet REKAP MENTAH).</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode / nama item…"
          aria-label="Cari item"
          className="h-9 w-full min-w-[180px] max-w-xs rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex h-9 items-center rounded-md border border-input bg-background p-0.5" role="group" aria-label="Filter jenis">
          {JENIS_LIST.map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setJenis(v)}
              className={cn(
                'h-8 rounded-sm px-2 text-xs font-medium transition-colors',
                jenis === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          Ekspor CSV
        </button>
        <span className="text-xs text-muted-foreground">{fmtInt(filtered.length)} baris</span>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <div ref={ref} className="max-h-[620px] overflow-auto" role="grid" aria-label="Rekap mentah">
          <div className="w-full min-w-[820px]">
            <div className="sticky top-0 z-20 flex h-8 items-center gap-2 border-b bg-card px-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span className="w-[64px] text-center">Kategori</span>
              <span className="w-[168px]">Source Data</span>
              <span className="w-[92px]">Jenis</span>
              <span className="w-[88px]">Kode</span>
              <span className="flex-1">Nama Barang</span>
              <span className="w-[46px] text-center">Sat.</span>
              <span className="w-[46px] text-center">Tgl</span>
              <span className="w-[92px] text-right">Qty</span>
              <span className="w-[110px]">Keterangan</span>
            </div>
            <div style={{ height: totalHeight, position: 'relative' }}>
              {filtered.slice(range.start, range.end).map((r, vi) => {
                const it = items[r.i]
                const top = (range.start + vi) * ROW_H
                return (
                  <div
                    key={`${r.i}-${r.d}-${r.jenis}`}
                    style={{ position: 'absolute', top, left: 0, right: 0, height: ROW_H }}
                    className="flex items-center gap-2 border-b px-3 text-[11px]"
                  >
                    <span className="w-[64px] text-center">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-medium',
                          it.kategori.includes('Packaging')
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
                        )}
                      >
                        {it.kategori.includes('Packaging') ? 'PKG' : 'COM'}
                      </span>
                    </span>
                    <span className="w-[168px] truncate text-muted-foreground">{SOURCE[r.jenis]}</span>
                    <span className="w-[92px] font-medium">{r.jenis === 'fisik' ? 'HASIL SO' : r.jenis.toUpperCase()}</span>
                    <span className="w-[88px] font-mono text-[10px] text-muted-foreground">{it.kode}</span>
                    <span className="flex-1 truncate" title={it.nama}>
                      {it.nama}
                    </span>
                    <span className="w-[46px] text-center text-muted-foreground">{it.satuanDasar}</span>
                    <span className="w-[46px] text-center tabular-nums">{r.d + 1}</span>
                    <span className="w-[92px] text-right font-semibold tabular-nums">{fmt(r.qty)}</span>
                    <span className="w-[110px] truncate text-muted-foreground">
                      {r.jenis === 'waste' ? KETERANGAN_WASTE[r.ket] || '—' : '—'}
                    </span>
                  </div>
                )
              })}
              {filtered.length === 0 && (
                <div className="flex h-20 items-center justify-center text-sm text-muted-foreground">Tidak ada baris.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
