'use client'
/**
 * STOK AKHIR SEHARUSNYA — posisi stok teoritis per item per tanggal
 * (rantai buku dari stok awal, rumus 2.4 lengkap). Negatif / tidak wajar
 * = indikasi input belum lengkap (Bab 5.4).
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { fmt, fmtInt } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DayHeader, FilterBar, KategoriBadge, useVirtualRows } from './shared'
import { AlertTriangle, Layers } from 'lucide-react'

export function StokAkhir() {
  const [search, setSearch] = useState('')
  const [kategori, setKategori] = useState('SEMUA')
  const [mining, setMining] = useState(false)

  const items = useSoStore((s) => s.items)
  const results = useSoStore((s) => s.results)
  const hariAktif = useSoStore((s) => s.hariAktif)

  const ordered = useMemo(() => {
    if (!results) return []
    const q = search.trim().toLowerCase()
    const arr: number[] = []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (kategori === 'COM' && !it.kategori.includes('DEVIASI')) continue
      if (kategori === 'PKG' && !it.kategori.includes('Packaging')) continue
      if (q && !it.kode.toLowerCase().includes(q) && !it.nama.toLowerCase().includes(q)) continue
      if (mining) {
        // hanya item dengan stok minus di salah satu hari
        let neg = false
        for (let d = 0; d < hariAktif; d++) {
          if (results.teori[i * results.d + d] < 0) {
            neg = true
            break
          }
        }
        if (!neg) continue
      }
      arr.push(i)
    }
    return arr
  }, [items, results, search, kategori, mining, hariAktif])

  const rowH = 30
  const { ref, range, totalHeight } = useVirtualRows(ordered.length, rowH)

  const D = results?.d ?? 31
  const last = Math.min(D, hariAktif)
  const jumlahMinus = useMemo(() => {
    if (!results) return 0
    let c = 0
    for (let i = 0; i < items.length; i++) {
      for (let d = 0; d < last; d++) {
        if (results.teori[i * D + d] < 0) {
          c++
          break
        }
      }
    }
    return c
  }, [results, items.length, last, D])

  if (!results || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada hasil. Buat / pilih dataset dulu di tab <b>Data &amp; Performa</b>.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>
          Posisi stok teoritis (buku) setiap tanggal: <b>Stok awal + BM − BK − BOM − Waste − Susut − Trial</b> berantai dari tanggal 1. Stok <b>minus</b> = hampir pasti ada input yang belum diisi atau salah satuan pada hari-hari sebelumnya (Bab 5.4).
        </p>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        kategori={kategori}
        onKategori={setKategori}
        extra={
          <>
            <button
              type="button"
              onClick={() => setMining((v) => !v)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors',
                mining ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              Hanya stok minus
            </button>
            {jumlahMinus > 0 && (
              <span className="inline-flex h-9 items-center rounded-md bg-rose-100 px-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                {fmtInt(jumlahMinus)} item pernah minus
              </span>
            )}
            <span className="text-xs text-muted-foreground">{fmtInt(ordered.length)} item</span>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border bg-card">
        <div ref={ref} className="max-h-[620px] overflow-auto" role="grid" aria-label="Stok akhir seharusnya">
          <div className="w-fit">
            <DayHeader days={D} hariAktif={hariAktif} totalLabel="AKHIR" leftWidth={236} colW={68} />
            <div style={{ height: totalHeight, position: 'relative' }}>
              {ordered.slice(range.start, range.end).map((i, vi) => {
                const it = items[i]
                const rowTop = (range.start + vi) * rowH
                const cells: React.ReactNode[] = []
                for (let d = 0; d < D; d++) {
                  const idx = i * D + d
                  const inaktif = d >= last
                  const v = results.teori[idx]
                  cells.push(
                    <div
                      key={d}
                      style={{ width: 68 }}
                      className={cn(
                        'flex h-[30px] shrink-0 items-center justify-end border-r border-b px-1.5 text-[10px] tabular-nums',
                        inaktif && 'bg-muted/40',
                        !inaktif && v < 0 && 'bg-rose-100 dark:bg-rose-950/60',
                      )}
                    >
                      <span className={v < 0 ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-foreground'}>{fmt(v)}</span>
                    </div>,
                  )
                }
                const akhir = last > 0 ? results.teori[i * D + (last - 1)] : 0
                return (
                  <div key={i} style={{ position: 'absolute', top: rowTop, left: 0, right: 0, height: rowH }} className="flex w-fit">
                    <div style={{ width: 236 }} className="sticky left-0 z-10 flex h-[30px] shrink-0 items-center gap-1.5 border-r border-b bg-card px-2">
                      <KategoriBadge kategori={it.kategori} />
                      <span className="truncate text-[11px] font-medium" title={`${it.kode} — ${it.nama}`}>
                        {it.nama}
                      </span>
                      <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{it.satuanDasar}</span>
                    </div>
                    {cells}
                    <div className="flex h-[30px] w-[84px] shrink-0 items-center justify-end border-b bg-muted/40 px-2 text-[11px] font-bold tabular-nums">
                      <span className={akhir < 0 ? 'text-rose-600' : 'text-foreground'}>{fmt(akhir)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
