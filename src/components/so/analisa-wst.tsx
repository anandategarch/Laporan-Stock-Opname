'use client'
/**
 * TIGA SHEET ANALISA (Bab 10): ANALISA WASTE / ANALISA SUSUT / ANALISA TRIAL.
 * Per item: total (per keterangan untuk waste), RATA/HARI, KONTRIBUSI %, RANK.
 */
import { useMemo, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { KETERANGAN_WASTE } from '@/lib/so-engine'
import { fmt, fmtPct } from '@/lib/format'
import { cn } from '@/lib/utils'
import { FilterBar } from './shared'
import { Trash2, Droplets, FlaskConical, BarChart3 } from 'lucide-react'

type Sheet = 'waste' | 'susut' | 'trial'

const SHEETS: { id: Sheet; label: string; icon: React.ElementType; ket: string }[] = [
  { id: 'waste', label: 'ANALISA WASTE', icon: Trash2, ket: 'Total per keterangan (Over Stock / Handling / Kualitas Internal / Alat-Mesin)' },
  { id: 'susut', label: 'ANALISA SUSUT', icon: Droplets, ket: 'Rata-rata harian tinggi = kandidat audit penyimpanan' },
  { id: 'trial', label: 'ANALISA TRIAL', icon: FlaskConical, ket: 'Kontrol biaya uji coba resep — porsi trial besar wajib melewati supervisor' },
]

export function AnalisaWST() {
  const [sheet, setSheet] = useState<Sheet>('waste')
  const [search, setSearch] = useState('')
  const [kategori, setKategori] = useState('SEMUA')

  const items = useSoStore((s) => s.items)
  const results = useSoStore((s) => s.results)
  const hariAktif = useSoStore((s) => s.hariAktif)

  const data = useMemo(() => {
    if (!results) return null
    const q = search.trim().toLowerCase()
    interface Row {
      i: number
      total: number
      ket: [number, number, number, number]
      rata: number
      kontribusi: number
      rank: number
    }
    const rows: Row[] = []
    let grand = 0
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (kategori === 'COM' && !it.kategori.includes('DEVIASI')) continue
      if (kategori === 'PKG' && !it.kategori.includes('Packaging')) continue
      if (q && !it.kode.toLowerCase().includes(q) && !it.nama.toLowerCase().includes(q)) continue
      const total =
        sheet === 'waste' ? results.totWaste[i] : sheet === 'susut' ? results.totSusut[i] : results.totTrial[i]
      if (total <= 0) continue
      grand += total
      rows.push({
        i,
        total,
        ket: [
          results.wastePerKet[i * 4],
          results.wastePerKet[i * 4 + 1],
          results.wastePerKet[i * 4 + 2],
          results.wastePerKet[i * 4 + 3],
        ],
        rata: total / Math.max(1, hariAktif),
        kontribusi: 0,
        rank: 0,
      })
    }
    rows.sort((a, b) => b.total - a.total)
    rows.forEach((r, k) => {
      r.rank = k + 1
      r.kontribusi = grand > 0 ? (r.total / grand) * 100 : 0
    })
    return { rows, grand }
  }, [results, items, search, kategori, sheet, hariAktif])

  if (!results || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada hasil. Buat / pilih dataset dulu di tab <b>Data &amp; Performa</b>.
      </div>
    )
  }

  const active = SHEETS.find((s) => s.id === sheet)!
  const maxTotal = data && data.rows.length > 0 ? data.rows[0].total : 1

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih sheet analisa">
        {SHEETS.map((s) => {
          const Icon = s.icon
          const on = sheet === s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSheet(s.id)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {s.label}
            </button>
          )
        })}
      </div>

      <div className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <BarChart3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>{active.ket}. Kolom mengikuti struktur sheet analisa baru pada file LAPORAN SO TERBARU.xlsx: TOTAL, RATA/HARI (÷ {hariAktif} hari), KONTRIBUSI terhadap total sebulan, dan RANK.</p>
      </div>

      <FilterBar search={search} onSearch={setSearch} kategori={kategori} onKategori={setKategori} extra={
        data && (
          <span className="text-xs text-muted-foreground">
            {data.rows.length} item · Total sebulan: <b className="text-foreground">{fmt(data.grand)}</b>
          </span>
        )
      } />

      <div className="max-h-[600px] overflow-y-auto overflow-x-auto rounded-lg border bg-card so-scroll">
        <table className="w-full min-w-[860px] text-[11px]">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b text-left text-[10px] uppercase tracking-wide text-muted-foreground">
              <th className="px-2 py-2 text-center font-semibold">RANK</th>
              <th className="px-2 py-2 font-semibold">Item</th>
              <th className="px-2 py-2 text-center font-semibold">Sat.</th>
              {sheet === 'waste' && (
                <>
                  <th className="px-2 py-2 text-right font-semibold">Over Stock</th>
                  <th className="px-2 py-2 text-right font-semibold">Handling</th>
                  <th className="px-2 py-2 text-right font-semibold">Kualitas Int.</th>
                  <th className="px-2 py-2 text-right font-semibold">Alat/Mesin</th>
                </>
              )}
              <th className="px-2 py-2 text-right font-semibold">TOTAL</th>
              <th className="px-2 py-2 text-right font-semibold">RATA/HARI</th>
              <th className="px-2 py-2 text-right font-semibold">KONTRIBUSI</th>
            </tr>
          </thead>
          <tbody>
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={sheet === 'waste' ? 10 : 6} className="px-3 py-8 text-center text-muted-foreground">
                  Tidak ada item {sheet} pada periode ini.
                </td>
              </tr>
            )}
            {data?.rows.map((r) => {
              const it = items[r.i]
              return (
                <tr key={r.i} className="border-b transition-colors hover:bg-accent/50">
                  <td className="px-2 py-1.5 text-center">
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-[10px] font-bold',
                        r.rank <= 3 ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {r.rank}
                    </span>
                  </td>
                  <td className="max-w-[280px] px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium" title={`${it.kode} — ${it.nama}`}>
                        {it.nama}
                      </span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn('h-full rounded-full', sheet === 'waste' ? 'bg-orange-400' : sheet === 'susut' ? 'bg-teal-400' : 'bg-lime-500')}
                        style={{ width: `${Math.max(2, (r.total / maxTotal) * 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center text-muted-foreground">{it.satuanDasar}</td>
                  {sheet === 'waste' &&
                    r.ket.map((k, ki) => (
                      <td key={ki} className="px-2 py-1.5 text-right tabular-nums text-muted-foreground" title={KETERANGAN_WASTE[ki + 1]}>
                        {k > 0 ? fmt(k) : '·'}
                      </td>
                    ))}
                  <td className="px-2 py-1.5 text-right font-bold tabular-nums">{fmt(r.total)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">{fmt(r.rata, 1)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    <span className={cn('font-medium', r.kontribusi > 15 ? 'text-rose-600' : 'text-foreground')}>{fmtPct(r.kontribusi)}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
