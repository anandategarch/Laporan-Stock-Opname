'use client'
/**
 * INPUT HARIAN — grid editable per komponen (BM, BK, Penjualan/BOM, Waste,
 * Susut, Trial, SO Fisik) + editor STOK AWAL. Seluruh angka dalam satuan
 * dasar (GR/PCS), konsisten dengan baris TOTAL di file Excel sumber.
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import type { EditField } from '@/lib/so-client'
import { KETERANGAN_WASTE } from '@/lib/so-engine'
import { fmt, fmtInt } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DayHeader, FilterBar, KategoriBadge, ROW_H, useVirtualRows } from './shared'
import { PackagePlus, PackageMinus, ShoppingCart, Trash2, Droplets, FlaskConical, ClipboardCheck, Boxes, Info } from 'lucide-react'

type Komponen = 'stokAwal' | 'bm' | 'bk' | 'bom' | 'waste' | 'susut' | 'trial' | 'fisik'

const KOMPONEN: { id: Komponen; label: string; field?: EditField; icon: React.ElementType; hint: string }[] = [
  { id: 'stokAwal', label: 'Stok Awal', icon: Boxes, hint: 'Saldo awal bulan — hasil SO bulan lalu (diisi sekali; hanya dipakai sebagai base tanggal 1)' },
  { id: 'bm', label: 'Barang Masuk', field: 'bm', icon: PackagePlus, hint: 'Penerimaan barang dari gudang pusat / pemasok (satuan dasar)' },
  { id: 'bk', label: 'Barang Keluar', field: 'bk', icon: PackageMinus, hint: 'Retur, mutasi antar store, pemakaian non-penjualan' },
  { id: 'bom', label: 'Penjualan (BOM)', field: 'bom', icon: ShoppingCart, hint: 'Pemakaian bahan hasil BOM dari penjualan menu (satuan dasar)' },
  { id: 'waste', label: 'Waste', field: 'waste', icon: Trash2, hint: 'Waste bahan/kemasan — klik huruf keterangan (O/H/K/A) untuk mengganti kategori' },
  { id: 'susut', label: 'Susut', field: 'susut', icon: Droplets, hint: 'Penyusutan wajar (es mencair, penguapan)' },
  { id: 'trial', label: 'Trial', field: 'trial', icon: FlaskConical, hint: 'Pemakaian uji coba / kalibrasi / latihan kualitas' },
  { id: 'fisik', label: 'SO Fisik', field: 'fisik', icon: ClipboardCheck, hint: 'Hasil hitung fisik harian — kosong (—) berarti hari itu tidak dihitung' },
]

const KET_LETTER = ['', 'O', 'H', 'K', 'A']
const KET_CLASS = [
  '',
  'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
  'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  'bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300',
]

export function InputHarian() {
  const [komponen, setKomponen] = useState<Komponen>('bm')
  const [search, setSearch] = useState('')
  const [kategori, setKategori] = useState('SEMUA')
  const [edit, setEdit] = useState<{ i: number; d: number } | null>(null)
  const [, setTick] = useState(0)

  const items = useSoStore((s) => s.items)
  const cols = useSoStore((s) => s.cols)
  const hariAktif = useSoStore((s) => s.hariAktif)
  const editCell = useSoStore((s) => s.editCell)

  const active = KOMPONEN.find((k) => k.id === komponen)!

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const out: number[] = []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (kategori === 'COM' && !it.kategori.includes('DEVIASI')) continue
      if (kategori === 'PKG' && !it.kategori.includes('Packaging')) continue
      if (q && !it.kode.toLowerCase().includes(q) && !it.nama.toLowerCase().includes(q)) continue
      out.push(i)
    }
    return out
  }, [items, search, kategori])

  const { ref, range, totalHeight } = useVirtualRows(filtered.length, ROW_H)

  if (!cols || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada dataset. Buka tab <b>Data &amp; Performa</b> lalu buat dataset demo atau impor CSV.
      </div>
    )
  }

  const field = active.field
  const D = cols.d
  const last = Math.min(D, hariAktif)

  const commit = (i: number, d: number, raw: string) => {
    if (!field) return
    const t = raw.trim().replace(',', '.')
    const v = t === '' ? 0 : Math.max(0, parseFloat(t) || 0)
    editCell(i, d, field, v)
    setTick((t2) => t2 + 1)
    setEdit(null)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih komponen input">
        {KOMPONEN.map((k) => {
          const Icon = k.icon
          const on = komponen === k.id
          return (
            <button
              key={k.id}
              type="button"
              onClick={() => {
                setKomponen(k.id)
                setEdit(null)
              }}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors',
                on
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {k.label}
            </button>
          )
        })}
      </div>

      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>{active.hint}. Klik sel untuk mengisi angka — Enter simpan, Esc batal. Semua nilai dalam satuan dasar (GR / PCS).</p>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        kategori={kategori}
        onKategori={setKategori}
        extra={<span className="text-xs text-muted-foreground">{fmtInt(filtered.length)} item</span>}
      />

      {komponen !== 'stokAwal' && field ? (
        <div className="overflow-hidden rounded-lg border bg-card">
          <div ref={ref} className="max-h-[560px] overflow-auto" role="grid" aria-label={`Input ${active.label}`}>
            <div className="w-fit">
              <DayHeader days={D} hariAktif={hariAktif} leftWidth={236} colW={komponen === 'waste' ? 70 : 64} />
              <div style={{ height: totalHeight, position: 'relative' }}>
                {filtered.slice(range.start, range.end).map((i, vi) => {
                  const it = items[i]
                  const rowTop = (range.start + vi) * ROW_H
                  const arr = cols[field as 'bm'] as Float64Array
                  const cells: React.ReactNode[] = []
                  let rowTotal = 0
                  for (let d = 0; d < D; d++) {
                    const idx = i * D + d
                    const inaktif = d >= last
                    const v = arr[idx]
                    if (d < last) rowTotal += v
                    const isEdit = edit && edit.i === i && edit.d === d
                    const counted = cols.fisikAda[idx] === 1
                    const ket = cols.wasteKet[idx]
                    cells.push(
                      <div
                        key={d}
                        style={{ width: komponen === 'waste' ? 70 : 64 }}
                        className={cn(
                          'flex h-[30px] shrink-0 items-center justify-end gap-1 border-r border-b px-1.5 text-[11px] tabular-nums',
                          inaktif && 'bg-muted/40',
                          !inaktif && 'cursor-text hover:bg-accent',
                        )}
                        onClick={() => !inaktif && setEdit({ i, d })}
                        role="gridcell"
                        aria-label={`${it.kode} hari ${d + 1}`}
                      >
                        {isEdit ? (
                          <input
                            autoFocus
                            defaultValue={komponen === 'fisik' && !counted ? '' : String(v)}
                            onBlur={(e) => commit(i, d, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commit(i, d, (e.target as HTMLInputElement).value)
                              if (e.key === 'Escape') setEdit(null)
                            }}
                            className="h-6 w-full rounded-sm border border-ring bg-background px-1 text-right text-[11px] tabular-nums outline-none"
                          />
                        ) : komponen === 'fisik' ? (
                          counted ? (
                            <span className="text-foreground">{fmt(v)}</span>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )
                        ) : komponen === 'waste' && v > 0 ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const next = ket >= 4 ? 1 : ket < 1 ? 1 : ket + 1
                                editCell(i, d, 'wasteKet', next)
                                setTick((t) => t + 1)
                              }}
                              className={cn(
                                'flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold',
                                KET_CLASS[ket] || KET_CLASS[1],
                              )}
                              title={`Keterangan: ${KETERANGAN_WASTE[ket] || KETERANGAN_WASTE[1]} — klik untuk ganti`}
                              aria-label={`Keterangan waste hari ${d + 1}`}
                            >
                              {KET_LETTER[ket] || 'O'}
                            </button>
                            <span className="text-foreground">{fmt(v)}</span>
                          </>
                        ) : v !== 0 ? (
                          <span className="text-foreground">{fmt(v)}</span>
                        ) : (
                          <span className="text-muted-foreground/30">·</span>
                        )}
                      </div>,
                    )
                  }
                  return (
                    <div
                      key={i}
                      style={{ position: 'absolute', top: rowTop, left: 0, right: 0, height: ROW_H }}
                      className="flex w-fit"
                    >
                      <div
                        style={{ width: 236 }}
                        className="sticky left-0 z-10 flex h-[30px] shrink-0 items-center gap-1.5 border-r border-b bg-card px-2"
                      >
                        <KategoriBadge kategori={it.kategori} />
                        <span className="truncate text-[11px] font-medium text-foreground" title={`${it.kode} — ${it.nama}`}>
                          {it.nama}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{it.satuanDasar}</span>
                      </div>
                      {cells}
                      <div className="flex h-[30px] w-[84px] shrink-0 items-center justify-end border-b bg-muted/30 px-2 text-[11px] font-semibold tabular-nums">
                        {fmt(rowTotal)}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <div ref={ref} className="max-h-[560px] overflow-auto">
            <div className="w-full">
              <div className="sticky top-0 z-20 flex h-8 items-center gap-2 border-b bg-card px-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span className="w-24">Kode</span>
                <span className="flex-1">Nama Item</span>
                <span className="w-16 text-center">Satuan</span>
                <span className="w-40 text-right">Konversi</span>
                <span className="w-32 text-right">Saldo Awal</span>
              </div>
              <div style={{ height: totalHeight, position: 'relative' }}>
                {filtered.slice(range.start, range.end).map((i, vi) => {
                  const it = items[i]
                  const rowTop = (range.start + vi) * ROW_H
                  const isEdit = edit && edit.i === i && edit.d === -1
                  return (
                    <div
                      key={i}
                      style={{ position: 'absolute', top: rowTop, left: 0, right: 0, height: ROW_H }}
                      className="flex items-center gap-2 border-b px-3 text-[11px]"
                    >
                      <span className="w-24 shrink-0 font-mono text-[10px] text-muted-foreground">{it.kode}</span>
                      <span className="flex-1 truncate font-medium" title={it.nama}>
                        {it.nama}
                      </span>
                      <span className="w-16 shrink-0 text-center text-muted-foreground">{it.satuan}</span>
                      <span className="w-40 shrink-0 text-right tabular-nums text-muted-foreground">
                        1 {it.satuan} = {fmt(it.qtyKonversi)} {it.satuanDasar}
                      </span>
                      <div
                        className="flex w-32 shrink-0 cursor-text items-center justify-end"
                        onClick={() => setEdit({ i, d: -1 })}
                        role="gridcell"
                        aria-label={`Saldo awal ${it.kode}`}
                      >
                        {isEdit ? (
                          <input
                            autoFocus
                            defaultValue={String(cols.stokAwal[i])}
                            onBlur={(e) => {
                              const t = e.target.value.trim().replace(',', '.')
                              editCell(i, -1, 'stokAwal', Math.max(0, parseFloat(t) || 0))
                              setTick((t2) => t2 + 1)
                              setEdit(null)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                              if (e.key === 'Escape') setEdit(null)
                            }}
                            className="h-6 w-28 rounded-sm border border-ring bg-background px-1 text-right text-[11px] tabular-nums outline-none"
                          />
                        ) : (
                          <span className="font-semibold tabular-nums text-foreground">{fmt(cols.stokAwal[i])}</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
