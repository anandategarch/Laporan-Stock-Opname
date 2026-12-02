'use client'
/**
 * DASHBOARD — ringkasan KPI + tren harian + top item + komposisi waste.
 * Seluruh angka dihitung oleh mesin (worker) — dashboard hanya membaca
 * hasil agregat yang sudah siap (tanpa perhitungan tambahan di render).
 */
import { useMemo } from 'react'
import { useSoStore } from '@/lib/so-store'
import { KETERANGAN_WASTE } from '@/lib/so-engine'
import { fmt, fmtCompact, fmtInt, NAMA_BULAN } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis, YAxis, Cell } from 'recharts'
import { TrendingDown, TrendingUp, Trash2, Droplets, FlaskConical, Scale, ClipboardList } from 'lucide-react'

const chartConfig = {
  deviasi: { label: 'Deviasi', color: 'var(--color-dev, #0d9488)' },
  loss: { label: 'Loss/Surplus', color: 'var(--color-loss, #e11d48)' },
} satisfies ChartConfig

const WASTE_COLORS = ['#0d9488', '#f97316', '#e11d48', '#84cc16']

export function Dashboard() {
  const items = useSoStore((s) => s.items)
  const results = useSoStore((s) => s.results)
  const bulan = useSoStore((s) => s.bulan)
  const tahun = useSoStore((s) => s.tahun)
  const hariAktif = useSoStore((s) => s.hariAktif)
  const activeNama = useSoStore((s) => s.activeNama)

  const kpi = useMemo(() => {
    if (!results) return null
    const n = results.n
    let totDev = 0
    let totLoss = 0
    let totWaste = 0
    let totSusut = 0
    let totTrial = 0
    let itemCounted = 0
    let itemBermasalah = 0
    for (let i = 0; i < n; i++) {
      totDev += results.totDeviasi[i]
      totLoss += results.totLoss[i]
      totWaste += results.totWaste[i]
      totSusut += results.totSusut[i]
      totTrial += results.totTrial[i]
      if (results.soCount[i] > 0) itemCounted++
      if (Math.abs(results.totLoss[i]) > 0.5) itemBermasalah++
    }
    // waste per keterangan
    const ket = [0, 0, 0, 0]
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) ket[k] += results.wastePerKet[i * 4 + k]
    }
    // top loss & surplus
    const byLoss: { i: number; v: number }[] = []
    for (let i = 0; i < n; i++) byLoss.push({ i, v: results.totLoss[i] })
    byLoss.sort((a, b) => a.v - b.v)
    const topLoss = byLoss.slice(0, 8)
    const topSurplus = byLoss.slice(-8).reverse()
    return { totDev, totLoss, totWaste, totSusut, totTrial, itemCounted, itemBermasalah, ket, topLoss, topSurplus }
  }, [results])

  const trend = useMemo(() => {
    if (!results) return []
    const out: { hari: number; deviasi: number; loss: number }[] = []
    for (let d = 0; d < results.d; d++) {
      if (d >= hariAktif) break
      out.push({ hari: d + 1, deviasi: Math.round(results.hariDev[d]), loss: Math.round(results.hariLoss[d]) })
    }
    return out
  }, [results, hariAktif])

  if (!results || !kpi || items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        Belum ada dataset aktif. Buka tab <b>Data &amp; Performa</b> → buat dataset demo (191 item × 31 hari) atau impor CSV Anda.
      </div>
    )
  }

  const cards = [
    { label: 'Total Deviasi', value: kpi.totDev, icon: Scale, tone: 'neutral' as const },
    { label: 'Loss/Surplus', value: kpi.totLoss, icon: kpi.totLoss < 0 ? TrendingDown : TrendingUp, tone: kpi.totLoss < -0.5 ? 'bad' : kpi.totLoss > 0.5 ? 'good' : 'neutral' },
    { label: 'Total Waste', value: kpi.totWaste, icon: Trash2, tone: 'neutral' as const },
    { label: 'Total Susut', value: kpi.totSusut, icon: Droplets, tone: 'neutral' as const },
    { label: 'Total Trial', value: kpi.totTrial, icon: FlaskConical, tone: 'neutral' as const },
    { label: 'Item Ditelusuri', value: kpi.itemBermasalah, icon: ClipboardList, tone: kpi.itemBermasalah > 0 ? 'warn' : 'neutral', raw: true },
  ]

  const wastePie = kpi.ket.map((v, k) => ({ name: KETERANGAN_WASTE[k + 1], value: Math.round(v) })).filter((x) => x.value > 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Ringkasan {NAMA_BULAN[bulan - 1]} {tahun}</h2>
          <p className="text-xs text-muted-foreground">{activeNama} · {fmtInt(items.length)} item · {hariAktif} hari aktif · {fmtInt(kpi.itemCounted)} item pernah di-SO</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <Card key={c.label} className="gap-1 py-3">
              <CardHeader className="px-3">
                <CardTitle className="flex items-center gap-1.5 whitespace-nowrap text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {c.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-3">
                <div
                  className={cn(
                    'text-xl font-bold tabular-nums',
                    c.tone === 'bad' && 'text-rose-600',
                    c.tone === 'good' && 'text-emerald-600',
                    c.tone === 'warn' && 'text-amber-600',
                  )}
                  title={fmt(c.value, 2)}
                >
                  {c.raw ? fmtInt(c.value) : fmtCompact(c.value)}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-sm">Tren Harian — Σ Deviasi vs Σ Loss/Surplus (semua item)</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[240px] w-full">
              <LineChart data={trend} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="hari" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10 }} width={48} tickFormatter={(v: number) => fmtCompact(v)} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line dataKey="deviasi" stroke="var(--color-dev)" strokeWidth={2} dot={false} type="monotone" />
                <Line dataKey="loss" stroke="var(--color-loss)" strokeWidth={2} dot={false} type="monotone" strokeDasharray="4 2" />
              </LineChart>
            </ChartContainer>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Loss/Surplus = deviasi yang tidak terjelaskan waste/susut/trial. Merah = loss (fisik kurang), hijau = surplus.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Komposisi Waste per Keterangan</CardTitle>
          </CardHeader>
          <CardContent>
            {wastePie.length > 0 ? (
              <>
                <ChartContainer config={chartConfig} className="h-[200px] w-full">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
                    <Pie data={wastePie} dataKey="value" nameKey="name" innerRadius={45} outerRadius={72} paddingAngle={2} strokeWidth={1}>
                      {wastePie.map((_, k) => (
                        <Cell key={k} fill={WASTE_COLORS[k % WASTE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
                  {wastePie.map((w, k) => (
                    <li key={w.name} className="flex items-center gap-1.5 text-[11px]">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: WASTE_COLORS[k % WASTE_COLORS.length] }} aria-hidden />
                      <span className="truncate text-muted-foreground">{w.name}</span>
                      <span className="ml-auto shrink-0 font-semibold tabular-nums">{fmtCompact(w.value)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">Tidak ada waste tercatat.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Top 8 Loss (paling perlu ditelusuri)</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[260px] w-full">
              <BarChart data={kpi.topLoss.map((r) => ({ nama: items[r.i].nama.slice(0, 22), loss: Math.round(r.v) }))} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} tickFormatter={(v: number) => fmtCompact(v)} />
                <YAxis type="category" dataKey="nama" tickLine={false} axisLine={false} width={128} tick={{ fontSize: 10 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="loss" fill="#e11d48" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Top 8 Surplus (curiga input dobel / konversi)</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[260px] w-full">
              <BarChart data={kpi.topSurplus.map((r) => ({ nama: items[r.i].nama.slice(0, 22), surplus: Math.round(r.v) }))} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} tickFormatter={(v: number) => fmtCompact(v)} />
                <YAxis type="category" dataKey="nama" tickLine={false} axisLine={false} width={128} tick={{ fontSize: 10 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="surplus" fill="#059669" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
