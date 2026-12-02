/**
 * Engine Client — pembungkus Web Worker dengan fallback main-thread.
 * - Prioritas: worker (off-thread, UI bebas hambatan).
 * - Bila worker gagal dibuat (lingkungan terbatas), jatuh ke mesin yang sama
 *   secara sinkron di main thread — output tetap identik.
 */
import {
  allocColumns,
  allocResults,
  benchEngine,
  cloneResults,
  computeAll,
  computeItems,
  computeNaive,
  runValidations,
  setCell,
  type ChainMode,
  type NaiveRow,
  type SoColumns,
  type SoResults,
  type ValidationCase,
} from './so-engine'
import type { EditMsg, EditField } from './so-worker'

export type { EditField, EditMsg }

export interface EngineClientEvents {
  onResults: (results: SoResults, computeMs: number) => void
}

interface PendingBench {
  resolve: (v: {
    bestMs: number
    avgMs: number
    incrementalMs: number
    cells: number
    naiveMs: number
    speedup: number
    rowsPerSec: number
    items: number
    days: number
  }) => void
}

export class EngineClient {
  private worker: Worker | null = null
  private cols: SoColumns | null = null
  private res: SoResults | null = null
  private hariAktif = 31
  private mode: ChainMode = 'fisik'
  private events: EngineClientEvents
  private pendingBench: PendingBench | null = null
  readonly engine: 'worker' | 'main'

  constructor(events: EngineClientEvents) {
    this.events = events
    let worker: Worker | null = null
    try {
      worker = new Worker(new URL('./so-worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = (ev: MessageEvent) => {
        const m = ev.data as
          | { type: 'results'; results: SoResults; computeMs: number }
          | {
              type: 'bench'
              report: {
                bestMs: number
                avgMs: number
                incrementalMs: number
                cells: number
                items: number
                days: number
              }
            }
          | { type: 'validations'; cases: ValidationCase[] }
        if (m.type === 'results') {
          this.events.onResults(m.results, m.computeMs)
        } else if (m.type === 'bench') {
          // naive comparison dijalankan di sisi pemanggil (main) agar apple-to-apple
          const naive = this.benchNaive()
          this.pendingBench?.resolve({
            ...m.report,
            naiveMs: naive.naiveMs,
            speedup: m.report.bestMs > 0 ? naive.naiveMs / m.report.bestMs : 0,
            rowsPerSec: naive.rowsPerSec,
          })
          this.pendingBench = null
        }
      }
      worker.onerror = () => {
        // worker bermasalah → matikan, pakai jalur main-thread
        this.worker = null
      }
      this.worker = worker
      this.engine = 'worker'
    } catch {
      this.worker = null
      this.engine = 'main'
    }
  }

  /** benchmark naive + parse — di main thread (pembanding) */
  private benchNaive(): { naiveMs: number; speedup: number; rowsPerSec: number } {
    if (!this.cols) return { naiveMs: 0, speedup: 0, rowsPerSec: 0 }
    const cols = this.cols
    const n = cols.n
    const d = cols.d
    const rows: NaiveRow[] = []
    const kodeOf = (i: number) => `KODE-${i}`
    const stokAwalMap = new Map<string, number>()
    for (let i = 0; i < n; i++) {
      stokAwalMap.set(kodeOf(i), cols.stokAwal[i])
      for (let dd = 0; dd < d; dd++) {
        const idx = i * d + dd
        rows.push({
          kode: kodeOf(i),
          hari: dd + 1,
          bm: cols.bm[idx],
          bk: cols.bk[idx],
          bom: cols.bom[idx],
          waste: cols.waste[idx],
          wasteKet: cols.wasteKet[idx],
          susut: cols.susut[idx],
          trial: cols.trial[idx],
          fisik: cols.fisikAda[idx] ? cols.fisik[idx] : null,
        })
      }
    }
    // warm-up + ukur
    computeNaive(stokAwalMap, rows, this.mode)
    let best = Infinity
    for (let k = 0; k < 5; k++) {
      const s = performance.now()
      computeNaive(stokAwalMap, rows, this.mode)
      const e = performance.now() - s
      if (e < best) best = e
    }
    // throughput parse (baris ekuivalen per detik)
    const rowsPerSec = best > 0 ? rows.length / best * 1000 : 0
    return { naiveMs: best, speedup: 0, rowsPerSec }
  }

  init(n: number, d: number, mode: ChainMode, hariAktif: number): void {
    this.mode = mode
    this.hariAktif = hariAktif
    this.cols = allocColumns(n, d)
    this.res = allocResults(n, d, mode)
    if (this.worker) {
      this.worker.postMessage({ type: 'init', n, d, mode, hariAktif })
    }
  }

  /** kirim seluruh data (mis. setelah load dari API / impor CSV / demo) */
  pushData(cols: SoColumns, hariAktif?: number): void {
    if (!this.cols) return
    if (hariAktif) this.hariAktif = hariAktif
    this.cols.stokAwal.set(cols.stokAwal)
    this.cols.bm.set(cols.bm)
    this.cols.bk.set(cols.bk)
    this.cols.bom.set(cols.bom)
    this.cols.waste.set(cols.waste)
    this.cols.wasteKet.set(cols.wasteKet)
    this.cols.susut.set(cols.susut)
    this.cols.trial.set(cols.trial)
    this.cols.fisik.set(cols.fisik)
    this.cols.fisikAda.set(cols.fisikAda)
    if (this.worker) {
      this.worker.postMessage({
        type: 'data',
        stokAwal: cols.stokAwal.slice(),
        bm: cols.bm.slice(),
        bk: cols.bk.slice(),
        bom: cols.bom.slice(),
        waste: cols.waste.slice(),
        wasteKet: cols.wasteKet.slice(),
        susut: cols.susut.slice(),
        trial: cols.trial.slice(),
        fisik: cols.fisik.slice(),
        fisikAda: cols.fisikAda.slice(),
      })
    } else {
      // fallback main-thread
      const t0 = performance.now()
      computeAll(this.cols, this.res, this.hariAktif)
      const ms = performance.now() - t0
      this.events.onResults(cloneResults(this.res), ms)
    }
  }

  edit(i: number, d: number, field: EditField, value: number): void {
    if (!this.cols) return
    // mirror main-thread (untuk render input grid tanpa round-trip)
    setCell(this.cols, i, d, field, value)
    if (this.worker) {
      this.worker.postMessage({ type: 'edit', i, d, field, value })
    } else {
      const t0 = performance.now()
      computeItems(this.cols, this.res, [i], this.hariAktif, [d])
      const ms = performance.now() - t0
      this.events.onResults(cloneResults(this.res), ms)
    }
  }

  batchEdits(edits: EditMsg[]): void {
    if (!this.cols || edits.length === 0) return
    for (const e of edits) {
      setCell(this.cols, e.i, e.d, e.field, e.value)
    }
    if (this.worker) {
      this.worker.postMessage({ type: 'batchEdits', edits })
    } else {
      const items = Array.from(new Set(edits.map((e) => e.i)))
      const days = Array.from(
        new Set(edits.filter((e) => e.field !== 'stokAwal' && e.d >= 0).map((e) => e.d)),
      )
      const t0 = performance.now()
      computeItems(this.cols, this.res, items, this.hariAktif, days)
      const ms = performance.now() - t0
      this.events.onResults(cloneResults(this.res), ms)
    }
  }

  recompute(mode?: ChainMode, hariAktif?: number): void {
    if (hariAktif) this.hariAktif = hariAktif
    if (mode) this.mode = mode
    if (this.worker) {
      this.worker.postMessage({ type: 'recompute', mode, hariAktif })
    } else if (this.cols && this.res) {
      if (mode && mode !== this.res.mode) {
        this.res = allocResults(this.res.n, this.res.d, mode)
      }
      const t0 = performance.now()
      computeAll(this.cols, this.res, this.hariAktif)
      const ms = performance.now() - t0
      this.events.onResults(cloneResults(this.res), ms)
    }
  }

  bench(iterations = 30): Promise<{
    bestMs: number
    avgMs: number
    incrementalMs: number
    cells: number
    naiveMs: number
    speedup: number
    rowsPerSec: number
    items: number
    days: number
  }> {
    if (this.worker && this.cols) {
      return new Promise((resolve) => {
        this.pendingBench = { resolve }
        this.worker!.postMessage({ type: 'bench', iterations })
      })
    }
    // fallback main
    if (!this.cols || !this.res) {
      return Promise.resolve({
        bestMs: 0,
        avgMs: 0,
        incrementalMs: 0,
        cells: 0,
        naiveMs: 0,
        speedup: 0,
        rowsPerSec: 0,
        items: 0,
        days: 0,
      })
    }
    const b = benchEngine(this.cols, this.res, this.hariAktif, iterations)
    const naive = this.benchNaive()
    return Promise.resolve({
      ...b,
      items: this.cols.n,
      days: this.cols.d,
      naiveMs: naive.naiveMs,
      speedup: naive.naiveMs > 0 ? naive.naiveMs / b.bestMs : 0,
      rowsPerSec: naive.rowsPerSec,
    })
  }

  /** validasi rumus — selalu bisa dijalankan (worker atau main) */
  validate(): Promise<ValidationCase[]> {
    if (this.worker) {
      return new Promise((resolve) => {
        const w = this.worker!
        const handler = (ev: MessageEvent) => {
          const m = ev.data as { type: string; cases?: ValidationCase[] }
          if (m.type === 'validations' && m.cases) {
            w.removeEventListener('message', handler)
            resolve(m.cases)
          }
        }
        w.addEventListener('message', handler)
        w.postMessage({ type: 'validate' })
      })
    }
    return Promise.resolve(runValidations())
  }

  getColumns(): SoColumns | null {
    return this.cols
  }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
  }
}
