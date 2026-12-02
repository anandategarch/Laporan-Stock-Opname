'use client'
/**
 * DATA & PERFORMA — manajemen dataset, impor/ekspor CSV, BENCHMARK mesin,
 * dan panel validasi rumus (Bab 2.4 + contoh Bab 9 + Kasus 14).
 */
import { useRef, useState } from 'react'
import { useSoStore } from '@/lib/so-store'
import { fmt, fmtInt, fmtMs, NAMA_BULAN } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import {
  downloadText,
  exportInputsCsv,
  exportItemsCsv,
  parseCellsCsv,
  parseItemsCsv,
  serializeRows,
} from '@/lib/so-csv'
import { KETERANGAN_WASTE } from '@/lib/so-engine'
import type { SoResults } from '@/lib/so-engine'
import {
  Database, Download, Upload, Gauge, ShieldCheck, Trash2, Plus, Zap, Timer,
  Cpu, GitBranch, Layers3, CheckCircle2, XCircle, FileSpreadsheet,
} from 'lucide-react'

export function DataPerforma() {
  const store = useSoStore()
  const [benchRunning, setBenchRunning] = useState(false)
  const itemsFileRef = useRef<HTMLInputElement>(null)
  const cellsFileRef = useRef<HTMLInputElement>(null)

  const cellsPerSec =
    store.bench && store.bench.bestMs > 0 ? (store.bench.cells / store.bench.bestMs) * 1000 : 0

  const runBench = async () => {
    if (!store.cols) {
      toast.error('Belum ada dataset aktif untuk di-benchmark.')
      return
    }
    setBenchRunning(true)
    const t0 = performance.now()
    await store.runBench()
    setBenchRunning(false)
    toast.success(`Benchmark selesai dalam ${fmtMs(performance.now() - t0)} (termasuk pembanding naive).`)
  }

  const exportDeviasiCsv = () => {
    const r = store.results
    if (!r || store.items.length === 0) return toast.error('Belum ada hasil.')
    const rows: (string | number)[][] = [
      ['KODE', 'NAMA', 'JENIS', ...Array.from({ length: r.d }, (_, k) => k + 1), 'TOTAL'],
    ]
    const D = r.d
    for (let i = 0; i < r.n; i++) {
      const it = store.items[i]
      const mk = (get: (idx: number) => number, ada?: (idx: number) => boolean, tot: number) =>
        rows.push([
          it.kode,
          it.nama,
          '',
          ...Array.from({ length: D }, (_, d) => {
            const idx = i * D + d
            return ada && !ada(idx) ? '' : Math.round(get(idx) * 100) / 100
          }),
          Math.round(tot * 100) / 100,
        ])
      const dev = (idx: number) => r.deviasi[idx]
      const ada = (idx: number) => r.deviasiAda[idx] === 1
      mk(dev, ada, r.totDeviasi[i])
      rows[rows.length - 1][2] = 'DEVIASI'
      const w = store.cols!
      mk((idx) => -w.waste[idx], undefined, -r.totWaste[i])
      rows[rows.length - 1][2] = 'WASTE'
      mk((idx) => -w.susut[idx], undefined, -r.totSusut[i])
      rows[rows.length - 1][2] = 'SUSUT'
      mk((idx) => -w.trial[idx], undefined, -r.totTrial[i])
      rows[rows.length - 1][2] = 'TRIAL'
      mk((idx) => r.loss[idx], ada, r.totLoss[i])
      rows[rows.length - 1][2] = 'LOSS/SURPLUS'
    }
    downloadText('cek-deviasi-harian.csv', serializeRows(rows))
    toast.success('cek-deviasi-harian.csv diunduh.')
  }

  const exportAkumulasiCsv = () => {
    const r = store.results
    if (!r || store.items.length === 0) return toast.error('Belum ada hasil.')
    const rows: (string | number)[][] = [
      ['KODE', 'NAMA', 'METRIK', ...Array.from({ length: r.d }, (_, k) => k + 1), 'TOTAL'],
    ]
    const D = r.d
    for (let i = 0; i < r.n; i++) {
      const it = store.items[i]
      for (const [label, src, tot] of [
        ['AKUM DEVIASI', r.akumDev, r.totDeviasi[i]],
        ['AKUM LOSS/SURPLUS', r.akumLoss, r.totLoss[i]],
      ] as const) {
        rows.push([
          it.kode,
          it.nama,
          label,
          ...Array.from({ length: D }, (_, d) => Math.round(src[i * D + d] * 100) / 100),
          Math.round(tot * 100) / 100,
        ])
      }
    }
    downloadText('akumulasi-deviasi.csv', serializeRows(rows))
    toast.success('akumulasi-deviasi.csv diunduh.')
  }

  const exportStokAkhirCsv = () => {
    const r = store.results
    if (!r || store.items.length === 0) return toast.error('Belum ada hasil.')
    const rows: (string | number)[][] = [
      ['KODE', 'NAMA', 'SATUAN', ...Array.from({ length: r.d }, (_, k) => k + 1)],
    ]
    const D = r.d
    for (let i = 0; i < r.n; i++) {
      const it = store.items[i]
      rows.push([
        it.kode,
        it.nama,
        it.satuanDasar,
        ...Array.from({ length: D }, (_, d) => Math.round(r.teori[i * D + d] * 100) / 100),
      ])
    }
    downloadText('stok-akhir-seharusnya.csv', serializeRows(rows))
    toast.success('stok-akhir-seharusnya.csv diunduh.')
  }

  const exportAnalisaCsv = () => {
    const r = store.results
    if (!r || store.items.length === 0) return toast.error('Belum ada hasil.')
    const rows: (string | number)[][] = [
      ['SHEET', 'RANK', 'KODE', 'NAMA', 'OVER STOCK', 'HANDLING', 'KUALITAS INTERNAL', 'ALAT/MESIN', 'TOTAL', 'RATA/HARI', 'KONTRIBUSI %'],
    ]
    const sheets: [string, (i: number) => number, (i: number) => number][] = [
      ['ANALISA WASTE', (i) => r.totWaste[i], (i) => r.totWaste[i]],
      ['ANALISA SUSUT', (i) => r.totSusut[i], (i) => r.totSusut[i]],
      ['ANALISA TRIAL', (i) => r.totTrial[i], (i) => r.totTrial[i]],
    ]
    for (const [label, get, _] of sheets) {
      void _
      const idxs = store.items.map((_, i) => i).filter((i) => get(i) > 0)
      idxs.sort((a, b) => get(b) - get(a))
      const grand = idxs.reduce((s, i) => s + get(i), 0)
      idxs.forEach((i, k) => {
        const it = store.items[i]
        rows.push([
          label,
          k + 1,
          it.kode,
          it.nama,
          r.wastePerKet[i * 4],
          r.wastePerKet[i * 4 + 1],
          r.wastePerKet[i * 4 + 2],
          r.wastePerKet[i * 4 + 3],
          get(i),
          get(i) / Math.max(1, store.hariAktif),
          grand > 0 ? (get(i) / grand) * 100 : 0,
        ])
      })
    }
    downloadText('analisa-waste-susut-trial.csv', serializeRows(rows))
    toast.success('analisa-waste-susut-trial.csv diunduh.')
  }

  const importItemsFile = async (f: File) => {
    const text = await f.text()
    const res = parseItemsCsv(text)
    if (res.items.length === 0) return toast.error('Tidak ada item valid di file.')
    // buat dataset baru dari items + saldo awal
    const now = new Date()
    const r = await fetch('/api/datasets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama: `Impor Items — ${f.name}`,
        bulan: now.getMonth() + 1,
        tahun: now.getFullYear(),
        hariAktif: 31,
        items: res.items.map((it, i) => ({ ...it, saldoAwal: res.saldoAwal[i] ?? 0 })),
      }),
    })
    const j = (await r.json()) as { id?: string; error?: string }
    if (!j.id) return toast.error(`Impor gagal: ${j.error}`)
    await store.refreshList()
    await store.selectDataset(j.id)
    toast.success(`${res.items.length} item diimpor ke dataset baru. Lanjutkan dengan impor data harian.`)
  }

  const importCellsFile = async (f: File) => {
    if (!store.cols || store.items.length === 0) {
      return toast.error('Butuh dataset aktif berisi item dulu (impor items / buat demo).')
    }
    const text = await f.text()
    const t0 = performance.now()
    const res = parseCellsCsv(text, store.items)
    const parseMs = performance.now() - t0
    if (res.edits.length === 0) return toast.error('Tidak ada baris cocok. Pastikan kolom: kode,hari,bm,bk,bom,waste,waste_ket,susut,trial,fisik')
    // batch apply ke mesin (single pass)
    const { EngineClient } = await import('@/lib/so-client')
    void EngineClient
    await store.applyBatchEdits(res.edits)
    toast.success(
      `${res.edits.length} sel diterapkan (${res.matched} baris cocok${res.unmatched ? `, ${res.unmatched} kode tak dikenal` : ''}) — parse ${fmtMs(parseMs)}.`,
    )
  }

  const validOk = store.validations ? store.validations.every((c) => c.pass) : null

  return (
    <div className="space-y-4">
      {/* ---------- DATASET ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Database className="h-4 w-4 text-teal-600" aria-hidden />
            Dataset (satu dataset = satu file LAPORAN SO per bulan)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void store.createDemo(31)} disabled={store.loading}>
              <Plus className="h-4 w-4" aria-hidden />
              Buat Dataset Demo 191 item × 31 hari
            </Button>
            <input
              ref={itemsFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void importItemsFile(f)
                e.target.value = ''
              }}
            />
            <input
              ref={cellsFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void importCellsFile(f)
                e.target.value = ''
              }}
            />
            <Button size="sm" variant="outline" onClick={() => itemsFileRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden />
              Impor Items CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => cellsFileRef.current?.click()}
              disabled={!store.activeId}
            >
              <Upload className="h-4 w-4" aria-hidden />
              Impor Data Harian CSV
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Format items: <code className="rounded bg-muted px-1">kode,nama,satuan,konversi,satuan_dasar,kategori,status,waste,susut,trial,saldo_awal</code>. Format harian:{' '}
            <code className="rounded bg-muted px-1">kode,hari,bm,bk,bom,waste,waste_ket,susut,trial,fisik</code> (fisik kosong = tidak dihitung; waste_ket 1-4 = {KETERANGAN_WASTE.slice(1).join(' / ')}).
          </p>

          <div className="max-h-56 overflow-y-auto rounded-md border so-scroll">
            {store.datasets.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">Belum ada dataset.</div>
            ) : (
              store.datasets.map((d) => (
                <div
                  key={d.id}
                  className={cn(
                    'flex items-center gap-3 border-b px-3 py-2 text-xs last:border-b-0',
                    d.id === store.activeId ? 'bg-accent' : 'hover:bg-accent/50',
                  )}
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void store.selectDataset(d.id)}>
                    <div className="truncate font-medium">{d.nama}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {NAMA_BULAN[d.bulan - 1]} {d.tahun} · {fmtInt(d.jumlahItem)} item · {d.hariAktif} hari
                    </div>
                  </button>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-muted-foreground hover:text-rose-600" onClick={() => void store.deleteDataset(d.id)} aria-label={`Hapus ${d.nama}`}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* ---------- EKSPOR ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Download className="h-4 w-4 text-teal-600" aria-hidden />
            Ekspor Laporan (CSV — siap dibuka di Excel)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!store.activeId} onClick={() => { if (store.cols && store.items.length) { downloadText('input-harian.csv', exportInputsCsv(store.items, store.cols, store.hariAktif)); toast.success('input-harian.csv diunduh.') } }}>
              Input Harian
            </Button>
            <Button size="sm" variant="outline" disabled={!store.activeId} onClick={() => { if (store.cols && store.items.length) { downloadText('items-database.csv', exportItemsCsv(store.items, store.cols.stokAwal)); toast.success('items-database.csv diunduh.') } }}>
              Database Item + Stok Awal
            </Button>
            <Button size="sm" variant="outline" disabled={!store.results} onClick={exportDeviasiCsv}>
              Cek Deviasi Harian
            </Button>
            <Button size="sm" variant="outline" disabled={!store.results} onClick={exportAkumulasiCsv}>
              Akumulasi Deviasi
            </Button>
            <Button size="sm" variant="outline" disabled={!store.results} onClick={exportStokAkhirCsv}>
              Stok Akhir Seharusnya
            </Button>
            <Button size="sm" variant="outline" disabled={!store.results} onClick={exportAnalisaCsv}>
              Analisa W/S/T
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---------- BENCHMARK ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Gauge className="h-4 w-4 text-teal-600" aria-hidden />
            Benchmark Mesin Perhitungan
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void runBench()} disabled={benchRunning || !store.activeId}>
              <Zap className="h-4 w-4" aria-hidden />
              {benchRunning ? 'Mengukur…' : 'Jalankan Benchmark'}
            </Button>
            <span className="text-xs text-muted-foreground">
              Dataset aktif: {fmtInt(store.items.length)} item × {store.hariAktif} hari ={' '}
              <b className="text-foreground">{fmtInt(store.items.length * store.hariAktif)}</b> sel per komponen
            </span>
          </div>

          {store.bench ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <BenchStat icon={Timer} label="Recompute penuh" value={fmtMs(store.bench.bestMs)} sub={`rata-rata ${fmtMs(store.bench.avgMs)}`} tone="hero" />
              <BenchStat icon={Cpu} label="Throughput" value={`${fmtInt(cellsPerSec)} sel/dtk`} sub={`${fmtInt(store.bench.cells)} sel per pass`} tone="hero" />
              <BenchStat icon={Zap} label="Edit 1 sel (incremental)" value={`${fmtMs(store.bench.incrementalMs)}`} sub="1 item saja dihitung ulang" />
              <BenchStat icon={GitBranch} label="Pembanding naive" value={fmtMs(store.bench.naiveMs)} sub="object-per-baris + Map lookup" />
              <BenchStat icon={Layers3} label="Speedup vs naive" value={`${fmt(store.bench.speedup, 1)}×`} sub="output 100% identik" tone="hero" />
              <BenchStat icon={Gauge} label="Mesin" value={store.engine === 'worker' ? 'Web Worker' : 'Main Thread'} sub={store.engine === 'worker' ? 'off-thread, UI 60fps' : 'fallback sinkron'} />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Klik "Jalankan Benchmark" untuk mengukur kecepatan recompute penuh, incremental, dan perbandingannya dengan implementasi naive.</p>
          )}

          <div className="rounded-md border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-1.5 font-semibold text-foreground">Kenapa mesin ini cepat (tanpa mengurangi kekuatan analisa):</p>
            <ul className="list-inside list-disc space-y-1">
              <li><b className="text-foreground">Columnar Float64Array</b> — data disimpan sebagai larik datar sekuensial (index = item×31 + hari); cache-friendly & ramah JIT, tanpa alokasi objek di hot loop.</li>
              <li><b className="text-foreground">Single-pass O(N×D)</b> — stok seharusnya, deviasi, loss/surplus, akumulasi, dan seluruh total dihitung dalam satu lintasan per item.</li>
              <li><b className="text-foreground">Web Worker</b> — seluruh perhitungan berjalan off-thread; mengetik di grid tidak pernah memblokir UI.</li>
              <li><b className="text-foreground">Incremental</b> — mengubah 1 sel hanya menghitung ulang 1 item (31 iterasi), hasil identik dengan recompute penuh (diverifikasi otomatis).</li>
              <li><b className="text-foreground">Microtask batching</b> — beberapa edit dalam satu tick digabung dan dihitung sekali.</li>
              <li><b className="text-foreground">Virtualisasi render</b> — tabel 191 item × 31 hari hanya merender baris terlihat (~30), bukan 6.000+ node DOM.</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* ---------- VALIDASI RUMUS ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className={cn('h-4 w-4', validOk === false ? 'text-rose-600' : 'text-teal-600')} aria-hidden />
            Validasi Rumus (output wajib identik dengan Modul Panduan)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md border bg-muted/30 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
            Stok seharusnya = Stok awal + BM − BK − Pemakaian penjualan (BOM) − Waste − Susut − Trial<br />
            Deviasi = Hasil SO fisik − Stok seharusnya &nbsp;|&nbsp; Loss/Surplus = Deviasi − Waste − Susut − Trial<br />
            Stok awal hanya untuk tanggal 1; tanggal 2–31 memakai stok kemarin (fisik kemarin, fallback ekspektasi berantai)
          </div>
          <div className="max-h-80 overflow-y-auto rounded-md border so-scroll">
            {store.validations === null ? (
              <div className="p-6 text-center text-sm text-muted-foreground">Validasi berjalan…</div>
            ) : (
              store.validations.map((c) => (
                <div key={c.nama} className="flex items-start gap-2 border-b px-3 py-2 text-xs last:border-b-0">
                  {c.pass ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden />
                  )}
                  <div className="min-w-0">
                    <div className="font-medium">{c.nama}</div>
                    <div className="text-[11px] leading-relaxed text-muted-foreground">{c.detail}</div>
                    {!c.pass && (
                      <div className="mt-0.5 text-[11px] text-rose-600">
                        diharapkan: {c.expected} · didapat: {c.got}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Validasi mencakup contoh angka resmi modul: AYAM CRISPY (Bab 9.2), Kasus 14 sedotan telat sehari (Tabel 11), aturan rolling stok kemarin, serta identitas incremental vs recompute penuh.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function BenchStat({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub: string
  tone?: 'hero'
}) {
  return (
    <div className={cn('rounded-lg border p-3', tone === 'hero' ? 'border-teal-200 bg-teal-50/50 dark:border-teal-900 dark:bg-teal-950/30' : 'bg-card')}>
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3 w-3" aria-hidden />
        {label}
      </div>
      <div className="mt-1 text-lg font-bold tabular-nums text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  )
}
