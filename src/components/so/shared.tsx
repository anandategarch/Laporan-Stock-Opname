'use client'
/**
 * Infra bersama view laporan: virtualisasi baris ringan (tanpa dependensi),
 * header kolom tanggal, dan helper warna/tanda.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/* ---------------- virtualisasi ---------------- */

export interface VirtualRange {
  start: number
  end: number
}

export function useVirtualRows(
  count: number,
  rowHeight: number,
  overscan = 10,
): {
  ref: React.RefObject<HTMLDivElement | null>
  range: VirtualRange
  totalHeight: number
} {
  const ref = useRef<HTMLDivElement | null>(null)
  const [range, setRange] = useState<VirtualRange>({ start: 0, end: Math.min(count, 40) })
  const raf = useRef<number | null>(null)

  const recompute = useCallback(() => {
    const el = ref.current
    if (!el) return
    const top = el.scrollTop
    const h = el.clientHeight
    const start = Math.max(0, Math.floor(top / rowHeight) - overscan)
    const end = Math.min(count, Math.ceil((top + h) / rowHeight) + overscan)
    setRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [count, rowHeight, overscan])

  useEffect(() => {
    recompute()
  }, [recompute])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => {
      if (raf.current !== null) return
      raf.current = requestAnimationFrame(() => {
        raf.current = null
        recompute()
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf.current !== null) cancelAnimationFrame(raf.current)
    }
  }, [recompute])

  return { ref, range, totalHeight: count * rowHeight }
}

/* ---------------- helper tampilan ---------------- */

export function signClass(v: number, ada = true): string {
  if (!ada) return 'text-muted-foreground/50'
  if (v < -0.5) return 'text-rose-600 font-medium'
  if (v > 0.5) return 'text-emerald-600 font-medium'
  return 'text-foreground'
}

export function teoriClass(v: number): string {
  if (v < 0) return 'text-rose-600 font-semibold'
  return 'text-foreground'
}

export function heatClass(v: number, scale: number): string {
  // pewarnaan sel matriks akumulasi (merah loss -> hijau surplus)
  const t = Math.max(-1, Math.min(1, v / (scale || 1)))
  if (t < -0.02) return cn('bg-rose-50 dark:bg-rose-950/40', t < -0.5 && 'bg-rose-100 dark:bg-rose-950/60')
  if (t > 0.02) return cn('bg-emerald-50 dark:bg-emerald-950/40', t > 0.5 && 'bg-emerald-100 dark:bg-emerald-950/60')
  return ''
}

export function KategoriBadge({ kategori }: { kategori: string }) {
  const isPkg = kategori.includes('Packaging')
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none',
        isPkg
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
          : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
      )}
      title={kategori}
    >
      {isPkg ? 'PKG' : 'COM'}
    </span>
  )
}

export const ROW_H = 30

/** header kolom tanggal 1..N + kolom total */
export function DayHeader({
  days,
  hariAktif,
  totalLabel = 'TOTAL',
  leftWidth = 232,
  colW = 62,
}: {
  days: number
  hariAktif: number
  totalLabel?: string
  leftWidth?: number
  colW?: number
}) {
  const cells: React.ReactNode[] = []
  for (let d = 0; d < days; d++) {
    cells.push(
      <div
        key={d}
        style={{ width: colW }}
        className={cn(
          'flex h-8 shrink-0 items-center justify-center border-b border-r text-[11px] font-medium tabular-nums',
          d >= hariAktif ? 'bg-muted/60 text-muted-foreground/50' : 'text-muted-foreground',
        )}
      >
        {d + 1}
      </div>,
    )
  }
  return (
    <div className="sticky top-0 z-20 flex w-fit bg-card">
      <div
        style={{ width: leftWidth }}
        className="sticky left-0 z-30 flex h-8 shrink-0 items-center border-b border-r bg-card px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
      >
        Item / Hari
      </div>
      {cells}
      <div className="flex h-8 w-[84px] shrink-0 items-center justify-center border-b bg-muted/50 text-[11px] font-semibold text-foreground">
        {totalLabel}
      </div>
    </div>
  )
}

/** Filter bar yang dipakai semua view laporan */
export function FilterBar({
  search,
  onSearch,
  kategori,
  onKategori,
  extra,
}: {
  search: string
  onSearch: (v: string) => void
  kategori: string
  onKategori: (v: string) => void
  extra?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="Cari kode / nama item…"
        aria-label="Cari item"
        className="h-9 w-full min-w-[180px] max-w-xs rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="flex h-9 items-center rounded-md border border-input bg-background p-0.5" role="group" aria-label="Filter kategori">
        {[
          ['SEMUA', 'Semua'],
          ['COM', 'COM'],
          ['PKG', 'Packaging'],
        ].map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => onKategori(v)}
            className={cn(
              'h-8 rounded-sm px-2.5 text-xs font-medium transition-colors',
              kategori === v
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {extra}
    </div>
  )
}
