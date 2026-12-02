'use client'
/**
 * LAPORAN STOCK OPNAME — Fast Analysis Engine
 * Satu halaman, delapan tab mengikuti struktur 33 sheet file Excel sumber.
 */
import { useEffect } from 'react'
import { useSoStore } from '@/lib/so-store'
import { fmt, fmtInt, fmtMs, NAMA_BULAN } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dashboard } from '@/components/so/dashboard'
import { InputHarian } from '@/components/so/input-grid'
import { DeviasiHarian } from '@/components/so/deviasi-harian'
import { AkumulasiDeviasi } from '@/components/so/akumulasi'
import { StokAkhir } from '@/components/so/stok-akhir'
import { AnalisaWST } from '@/components/so/analisa-wst'
import { RekapMentah } from '@/components/so/rekap-mentah'
import { DataPerforma } from '@/components/so/data-performa'
import {
  LayoutDashboard, PencilLine, SearchCheck, Sigma, Layers, BarChart3,
  FileSearch, DatabaseZap, Zap, ShieldCheck, CloudUpload, CloudCheck,
  CloudOff, Loader2, Cpu, Timer,
} from 'lucide-react'

export default function Home() {
  const store = useSoStore()
  const boot = useSoStore((s) => s.boot)

  useEffect(() => {
    void boot()
  }, [boot])

  const cellsPerSec =
    store.bench && store.bench.bestMs > 0 ? (store.bench.cells / store.bench.bestMs) * 1000 : 0
  const validOk = store.validations ? store.validations.every((c) => c.pass) : null

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      {/* ================= HEADER ================= */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex w-full max-w-[1700px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <DatabaseZap className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight tracking-tight sm:text-base">
                Laporan Stock Opname <span className="text-teal-600">— Fast Engine</span>
              </h1>
              <p className="text-[11px] leading-tight text-muted-foreground">
                {store.activeNama
                  ? `${store.activeNama} · ${NAMA_BULAN[store.bulan - 1]} ${store.tahun} · ${fmtInt(store.items.length)} item · ${store.hariAktif} hari`
                  : 'Belum ada dataset aktif'}
              </p>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* mode rantai stok kemarin */}
            <div
              className="flex h-8 items-center rounded-md border border-input bg-background p-0.5"
              role="group"
              aria-label="Mode rantai stok kemarin"
              title="Tanggal 1 selalu memakai STOK AWAL. Mode Fisik (default): tanggal 2-31 berangkat dari hasil SO kemarin sehingga deviasi harian murni per tanggal (Bab 5.2). Mode Teori: dibandingkan terhadap rantai buku sejak tanggal 1."
            >
              {(
                [
                  ['fisik', 'Stok kemarin: Fisik'],
                  ['teori', 'Teori buku'],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => store.setMode(v)}
                  className={cn(
                    'h-7 rounded-sm px-2 text-[11px] font-medium transition-colors',
                    store.mode === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* status simpan */}
            {store.saveState === 'saving' && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2 text-[11px] text-muted-foreground">
                <CloudUpload className="h-3.5 w-3.5 animate-pulse" aria-hidden /> Menyimpan…
              </span>
            )}
            {store.saveState === 'dirty' && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2 text-[11px] text-muted-foreground">
                <CloudUpload className="h-3.5 w-3.5" aria-hidden /> Ada perubahan
              </span>
            )}
            {store.saveState === 'saved' && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-emerald-200 bg-background px-2 text-[11px] text-emerald-700 dark:border-emerald-900 dark:text-emerald-400">
                <CloudCheck className="h-3.5 w-3.5" aria-hidden /> Tersimpan
              </span>
            )}
            {store.saveState === 'error' && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rose-200 bg-background px-2 text-[11px] text-rose-600">
                <CloudOff className="h-3.5 w-3.5" aria-hidden /> Gagal simpan — coba edit lagi
              </span>
            )}
          </div>
        </div>

        {store.loading && (
          <div className="flex items-center gap-2 border-t bg-teal-50 px-4 py-1.5 text-[11px] text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            {store.loadMsg || 'Memproses…'}
          </div>
        )}
      </header>

      {/* ================= MAIN ================= */}
      <main className="mx-auto w-full max-w-[1700px] flex-1 px-4 py-4">
        <Tabs defaultValue="dashboard" className="gap-4">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
            <TabTrigger value="dashboard" icon={LayoutDashboard} label="Dashboard" />
            <TabTrigger value="input" icon={PencilLine} label="Input Harian" />
            <TabTrigger value="deviasi" icon={SearchCheck} label="Cek Deviasi Harian" />
            <TabTrigger value="akumulasi" icon={Sigma} label="Akumulasi Deviasi" />
            <TabTrigger value="stokakhir" icon={Layers} label="Stok Akhir Seharusnya" />
            <TabTrigger value="analisa" icon={BarChart3} label="Analisa W/S/T" />
            <TabTrigger value="rekap" icon={FileSearch} label="Rekap Mentah" />
            <TabTrigger value="data" icon={DatabaseZap} label="Data & Performa" />
          </TabsList>

          <TabsContent value="dashboard">
            <Dashboard />
          </TabsContent>
          <TabsContent value="input">
            <InputHarian />
          </TabsContent>
          <TabsContent value="deviasi">
            <DeviasiHarian />
          </TabsContent>
          <TabsContent value="akumulasi">
            <AkumulasiDeviasi />
          </TabsContent>
          <TabsContent value="stokakhir">
            <StokAkhir />
          </TabsContent>
          <TabsContent value="analisa">
            <AnalisaWST />
          </TabsContent>
          <TabsContent value="rekap">
            <RekapMentah />
          </TabsContent>
          <TabsContent value="data">
            <DataPerforma />
          </TabsContent>
        </Tabs>
      </main>

      {/* ================= FOOTER (sticky bottom) ================= */}
      <footer className="mt-auto border-t bg-card">
        <div className="mx-auto flex w-full max-w-[1700px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-teal-600" aria-hidden />
            Mesin: <b className="text-foreground">{store.engine === 'worker' ? 'Web Worker (off-thread)' : 'Main Thread'}</b>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-teal-600" aria-hidden />
            Hitung terakhir: <b className="text-foreground">{fmtMs(store.lastComputeMs)}</b>
            {store.bench && (
              <>
                {' '}· recompute penuh <b className="text-foreground">{fmtMs(store.bench.bestMs)}</b> ({fmtInt(cellsPerSec)} sel/dtk
                {store.bench.speedup > 0 && <> · {fmt(store.bench.speedup, 1)}× lebih cepat dari naive</>})
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck
              className={cn('h-3.5 w-3.5', validOk === false ? 'text-rose-600' : 'text-teal-600')}
              aria-hidden
            />
            {validOk === null ? 'Validasi rumus…' : validOk ? (
              <>
                Rumus 2.4 tervalidasi <b className="text-emerald-600">({fmtInt(store.validations?.length ?? 0)}/{fmtInt(store.validations?.length ?? 0)} kasus lulus)</b>
              </>
            ) : (
              <b className="text-rose-600">Ada validasi gagal — lihat tab Data &amp; Performa</b>
            )}
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-teal-600" aria-hidden />
            Columnar Float64Array · single-pass O(N×D) · incremental · virtualized render
          </span>
        </div>
      </footer>
    </div>
  )
}

function TabTrigger({
  value,
  icon: Icon,
  label,
}: {
  value: string
  icon: React.ElementType
  label: string
}) {
  return (
    <TabsTrigger
      value={value}
      className="h-8 gap-1.5 px-2.5 text-[11px] font-medium data-[state=active]:bg-card data-[state=active]:text-foreground sm:text-xs"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </TabsTrigger>
  )
}
