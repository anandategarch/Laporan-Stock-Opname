'use client'
/**
 * AKUMULASI DEVIASI ATAU TOTAL — penjumlahan deviasi & loss/surplus
 * sejak tanggal 1 sampai tanggal berjalan (Bab 5.3), plus matriks
 * kumulatif per tanggal dengan pewarnaan heatmap.
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { fmt, fmtInt } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DayHeader, FilterBar, KategoriBadge, heatClass, useVirtualRows } from './shared'
import { Sigma } from 'lucide-react'

export function AkumulasiDeviasi() {
  const [search, setSearch] = useState('')
  const [kategori, setKategori] = useState('SEMUA')
  const [metrik, setMetrik] = useState<'loss' | 'deviasi'>('loss')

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
      arr.push(i)
    }
    const key = metrik === 'loss' ? results.totLoss : results.totDeviasi
    arr.sort((a, b) => key[a] - key[b])
    return arr
  }, [items, results, search, kategori, metrik])

  const rowH = 30
  const { ref, range, totalHeight } = useVirtualRows(ordered.length, rowH)

  if (!results || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada hasil. Buat / pilih dataset dulu di tab <b>Data &amp; Performa</b>.
      </div>
    )
  }

  const D = results.d
  const last = Math.min(D, hariAktif)
  const src = metrik === 'loss' ? results.akumLoss : results.akumDev
  const total = metrik === 'loss' ? results.totLoss : results.totDeviasi

  // skala heatmap dari nilai ekstrem
  let scale = 1
  for (let i = 0; i < items.length; i++) {
    const v = Math.abs(total[i])
    if (v > scale) scale = v
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <Sigma className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>
          Akumulasi = penjumlahan deviasi harian sejak tanggal 1 s.d. tanggal berjalan (untuk rapat periodik / tutup buku). Angka per kolom = posisi kumulatif SAMPAI hari itu. Urut otomatis dari yang paling buruk.
        </p>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        kategori={kategori}
        onKategori={setKategori}
        extra={
          <div className="flex h-9 items-center rounded-md border border-input bg-background p-0.5" role="group" aria-label="Pilih metrik akumulasi">
            {(
              [
                ['loss', 'Loss/Surplus'],
                ['deviasi', 'Deviasi'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setMetrik(v)}
                className={cn(
                  'h-8 rounded-sm px-2.5 text-xs font-medium transition-colors',
                  metrik === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="overflow-hidden rounded-lg border bg-card">
        <div ref={ref} className="max-h-[620px] overflow-auto" role="grid" aria-label="Akumulasi deviasi">
          <div className="w-fit">
            <DayHeader days={D} hariAktif={hariAktif} totalLabel={metrik === 'loss' ? 'TOTAL L/S' : 'TOTAL DEV'} leftWidth={236} colW={62} />
            <div style={{ height: totalHeight, position: 'relative' }}>
              {ordered.slice(range.start, range.end).map((i, vi) => {
                const it = items[i]
                const rowTop = (range.start + vi) * rowH
                const cells: React.ReactNode[] = []
                for (let d = 0; d < D; d++) {
                  const idx = i * D + d
                  const inaktif = d >= last
                  const v = src[idx]
                  cells.push(
                    <div
                      key={d}
                      style={{ width: 62 }}
                      className={cn(
                        'flex h-[30px] shrink-0 items-center justify-end border-r border-b px-1.5 text-[10px] tabular-nums',
                        inaktif ? 'bg-muted/40' : heatClass(v, scale * 0.4),
                      )}
                    >
                      <span className={v < -0.5 ? 'text-rose-700 dark:text-rose-400' : v > 0.5 ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}>
                        {fmt(v)}
                      </span>
                    </div>,
                  )
                }
                const tot = total[i]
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
                    <div className="flex h-[30px] w-[92px] shrink-0 items-center justify-end border-b bg-muted/40 px-2 text-[11px] font-bold tabular-nums">
                      <span className={tot < -0.5 ? 'text-rose-600' : tot > 0.5 ? 'text-emerald-600' : 'text-foreground'}>{fmt(tot)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{fmtInt(ordered.length)} item ditampilkan.</p>
    </div>
  )
}
