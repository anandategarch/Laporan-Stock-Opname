'use client'
/**
 * CEK DEVIASI HARIAN — struktur 5 baris per item persis sheet Excel:
 * DEVIASI / WASTE / SUSUT / TRIAL / LOSS-SURPLUS × tanggal 1..31 + TOTAL.
 * W/S/T tampil negatif (konvensi file sumber). LOSS/SURPLUS = bagian
 * deviasi yang tidak terjelaskan — fokus tindak lanjut (Bab 9).
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { fmt, fmtInt } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DayHeader, FilterBar, KategoriBadge, useVirtualRows } from './shared'
import { ArrowDownWideNarrow, ArrowUpNarrowWide, BookOpenCheck } from 'lucide-react'

const SUB = 22 // tinggi baris sub
const JENIS = [
  { key: 'deviasi', label: 'DEVIASI', cls: 'font-semibold' },
  { key: 'waste', label: 'WASTE', cls: '' },
  { key: 'susut', label: 'SUSUT', cls: '' },
  { key: 'trial', label: 'TRIAL', cls: '' },
  { key: 'loss', label: 'LOSS/SURPLUS', cls: 'font-bold' },
] as const

type SortKey = 'urutan' | 'lossDesc' | 'devDesc'

export function DeviasiHarian() {
  const [search, setSearch] = useState('')
  const [kategori, setKategori] = useState('SEMUA')
  const [sort, setSort] = useState<SortKey>('lossDesc')
  const [hanyaBermasalah, setHanyaBermasalah] = useState(false)

  const items = useSoStore((s) => s.items)
  const results = useSoStore((s) => s.results)
  const cols = useSoStore((s) => s.cols)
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
      if (hanyaBermasalah && Math.abs(results.totLoss[i]) < 0.5) continue
      arr.push(i)
    }
    if (sort === 'lossDesc') arr.sort((a, b) => results.totLoss[a] - results.totLoss[b])
    else if (sort === 'devDesc') arr.sort((a, b) => results.totDeviasi[a] - results.totDeviasi[b])
    return arr
  }, [items, results, search, kategori, sort, hanyaBermasalah])

  const rowH = SUB
  const { ref, range, totalHeight } = useVirtualRows(ordered.length * 5, rowH)

  if (!results || !cols || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada hasil. Buat / pilih dataset dulu di tab <b>Data &amp; Performa</b>.
      </div>
    )
  }

  const D = results.d
  const last = Math.min(D, hariAktif)
  const firstItem = Math.floor(range.start / 5)
  const lastItem = Math.min(ordered.length - 1, Math.floor((range.end - 1) / 5))

  const rows: React.ReactNode[] = []
  for (let oi = firstItem; oi <= lastItem; oi++) {
    const i = ordered[oi]
    const it = items[i]
    const blockTop = oi * 5 * rowH
    for (let s = 0; s < 5; s++) {
      const jenis = JENIS[s]
      const top = blockTop + s * rowH
      const cells: React.ReactNode[] = []
      for (let d = 0; d < D; d++) {
        const idx = i * D + d
        const inaktif = d >= last
        let v: number
        let ada = true
        if (jenis.key === 'deviasi') {
          v = results.deviasi[idx]
          ada = results.deviasiAda[idx] === 1
        } else if (jenis.key === 'waste') v = -cols.waste[idx]
        else if (jenis.key === 'susut') v = -cols.susut[idx]
        else if (jenis.key === 'trial') v = -cols.trial[idx]
        else {
          v = results.loss[idx]
          ada = results.deviasiAda[idx] === 1
        }
        cells.push(
          <div
            key={d}
            style={{ width: 62 }}
            className={cn(
              'flex h-[22px] shrink-0 items-center justify-end border-r border-b px-1.5 text-[10px] tabular-nums',
              inaktif && 'bg-muted/40',
              jenis.key === 'loss' && 'bg-muted/30',
            )}
          >
            <span
              className={cn(
                !ada && 'text-muted-foreground/40',
                ada && v < -0.5 && 'text-rose-600',
                ada && v > 0.5 && 'text-emerald-600',
                ada && Math.abs(v) <= 0.5 && 'text-muted-foreground',
              )}
            >
              {ada ? fmt(v) : '—'}
            </span>
          </div>,
        )
      }
      // total per jenis
      let tot = 0
      if (jenis.key === 'deviasi') tot = results.totDeviasi[i]
      else if (jenis.key === 'waste') tot = -results.totWaste[i]
      else if (jenis.key === 'susut') tot = -results.totSusut[i]
      else if (jenis.key === 'trial') tot = -results.totTrial[i]
      else tot = results.totLoss[i]
      rows.push(
        <div key={`${i}-${s}`} style={{ position: 'absolute', top, left: 0, right: 0, height: rowH }} className="flex w-fit">
          <div
            style={{ width: 236 }}
            className={cn(
              'sticky left-0 z-10 flex h-[22px] shrink-0 items-center gap-1.5 border-r border-b bg-card px-2',
              s === 0 && 'border-t',
            )}
          >
            {s === 0 ? (
              <>
                <KategoriBadge kategori={it.kategori} />
                <span className="truncate text-[11px] font-medium" title={`${it.kode} — ${it.nama}`}>
                  {it.nama}
                </span>
              </>
            ) : (
              <span className="pl-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{jenis.label}</span>
            )}
            {s === 0 && <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{it.satuanDasar}</span>}
          </div>
          {cells}
          <div className={cn('flex h-[22px] w-[84px] shrink-0 items-center justify-end border-b bg-muted/40 px-2 text-[10px] font-bold tabular-nums', jenis.key === 'loss' && 'bg-muted/60')}>
            <span className={tot < -0.5 ? 'text-rose-600' : tot > 0.5 ? 'text-emerald-600' : 'text-foreground'}>{fmt(tot)}</span>
          </div>
        </div>,
      )
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <BookOpenCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>
          Lima baris per item mengikuti sheet <b>CEK DEVIASI HARIAN</b>. Baris WASTE/SUSUT/TRIAL tampil negatif karena mengurangi stok seharusnya.{' '}
          <b>LOSS/SURPLUS = DEVIASI − WASTE − SUSUT − TRIAL</b> — bagian yang benar-benar perlu ditelusuri. Deviasi harian hanya untuk tanggal itu, bukan akumulasi (lihat tab Akumulasi).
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
              onClick={() => setHanyaBermasalah((v) => !v)}
              className={cn(
                'h-9 rounded-md border px-3 text-xs font-medium transition-colors',
                hanyaBermasalah ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              Hanya bermasalah
            </button>
            <button
              type="button"
              onClick={() => setSort((s) => (s === 'lossDesc' ? 'devDesc' : s === 'devDesc' ? 'urutan' : 'lossDesc'))}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
              title="Ganti urutan: Loss/Surplus terburuk → Deviasi terburuk → Urutan database"
            >
              {sort === 'lossDesc' ? <ArrowDownWideNarrow className="h-3.5 w-3.5" /> : <ArrowUpNarrowWide className="h-3.5 w-3.5" />}
              {sort === 'lossDesc' ? 'Loss terburuk' : sort === 'devDesc' ? 'Deviasi terburuk' : 'Urutan database'}
            </button>
            <span className="text-xs text-muted-foreground">{fmtInt(ordered.length)} item</span>
          </>
        }
      />

      <div className="overflow-hidden rounded-lg border bg-card">
        <div ref={ref} className="max-h-[620px] overflow-auto" role="grid" aria-label="Cek deviasi harian">
          <div className="w-fit">
            <DayHeader days={D} hariAktif={hariAktif} leftWidth={236} colW={62} />
            <div style={{ height: totalHeight, position: 'relative' }}>{rows}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
