/**
 * Web Worker — Mesin perhitungan Laporan Stock Opname berjalan OFF-THREAD.
 * UI tetap 60fps walau pengguna mengetik cepat; hasil dikirim balik
 * sebagai snapshot ter-clone (structured clone, sub-ms untuk ukuran ini).
 */
import {
  allocColumns,
  allocResults,
  benchEngine,
  cloneResults,
  computeAll,
  computeItems,
  runValidations,
  setCell,
  type ChainMode,
  type SoColumns,
  type SoResults,
  type ValidationCase,
} from './so-engine'

export type { EditField } from './so-engine'
import type { EditField } from './so-engine'

export interface EditMsg {
  type: 'edit'
  i: number
  d: number
  field: EditField
  value: number
}

type ToWorker =
  | { type: 'init'; n: number; d: number; mode: ChainMode; hariAktif: number }
  | {
      type: 'data'
      stokAwal: Float64Array
      bm: Float64Array
      bk: Float64Array
      bom: Float64Array
      waste: Float64Array
      wasteKet: Uint8Array
      susut: Float64Array
      trial: Float64Array
      fisik: Float64Array
      fisikAda: Uint8Array
    }
  | EditMsg
  | { type: 'batchEdits'; edits: EditMsg[] }
  | { type: 'recompute'; mode?: ChainMode; hariAktif?: number }
  | { type: 'bench'; iterations: number }
  | { type: 'validate' }

type FromWorker =
  | { type: 'results'; results: SoResults; computeMs: number }
  | { type: 'bench'; report: Omit<BenchPayload, 'naiveMs' | 'speedup' | 'rowsPerSec'> }
  | { type: 'validations'; cases: ValidationCase[] }

export interface BenchPayload {
  bestMs: number
  avgMs: number
  incrementalMs: number
  cells: number
  naiveMs: number
  speedup: number
  rowsPerSec: number
  items: number
  days: number
}

let cols: SoColumns | null = null
let res: SoResults | null = null
let hariAktif = 31
const dirtyItems = new Set<number>()
const editedDays = new Set<number>() // hari (0-based) dengan sel input berubah
let scheduled = false

function flush(): void {
  if (!cols || !res || scheduled) return
  scheduled = true
  // microtask batching: beberapa edit dalam satu tick dihitung sekali
  Promise.resolve().then(() => {
    scheduled = false
    if (!cols || !res) return
    const t0 = performance.now()
    if (dirtyItems.size === 0) {
      computeAll(cols, res, hariAktif)
      editedDays.clear()
    } else {
      const arr = Array.from(dirtyItems)
      const days = Array.from(editedDays)
      dirtyItems.clear()
      editedDays.clear()
      computeItems(cols, res, arr, hariAktif, days)
    }
    const ms = performance.now() - t0
    const msg: FromWorker = {
      type: 'results',
      results: cloneResults(res),
      computeMs: ms,
    }
    ;(self as unknown as Worker).postMessage(msg)
  })
}

function applyEdit(e: EditMsg): void {
  if (!cols) return
  setCell(cols, e.i, e.d, e.field, e.value)
  dirtyItems.add(e.i)
  // stokAwal (d = -1) bukan sel input harian; deteksi hari via snapshot hasil
  if (e.field !== 'stokAwal' && e.d >= 0) editedDays.add(e.d)
}

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const m = ev.data
  switch (m.type) {
    case 'init': {
      cols = allocColumns(m.n, m.d)
      res = allocResults(m.n, m.d, m.mode)
      hariAktif = m.hariAktif
      break
    }
    case 'data': {
      if (!cols || !res) break
      cols.stokAwal.set(m.stokAwal)
      cols.bm.set(m.bm)
      cols.bk.set(m.bk)
      cols.bom.set(m.bom)
      cols.waste.set(m.waste)
      cols.wasteKet.set(m.wasteKet)
      cols.susut.set(m.susut)
      cols.trial.set(m.trial)
      cols.fisik.set(m.fisik)
      cols.fisikAda.set(m.fisikAda)
      flush()
      break
    }
    case 'edit': {
      applyEdit(m)
      flush()
      break
    }
    case 'batchEdits': {
      for (const e of m.edits) applyEdit(e)
      flush()
      break
    }
    case 'recompute': {
      if (!res) break
      if (m.mode && m.mode !== res.mode) {
        res = allocResults(res.n, res.d, m.mode)
      }
      if (m.hariAktif) hariAktif = m.hariAktif
      dirtyItems.clear()
      editedDays.clear()
      flush()
      break
    }
    case 'bench': {
      if (!cols || !res) break
      const b = benchEngine(cols, res, hariAktif, m.iterations)
      const msg: FromWorker = {
        type: 'bench',
        report: {
          bestMs: b.bestMs,
          avgMs: b.avgMs,
          incrementalMs: b.incrementalMs,
          cells: b.cells,
          items: cols.n,
          days: cols.d,
        },
      }
      ;(self as unknown as Worker).postMessage(msg)
      flush()
      break
    }
    case 'validate': {
      const cases = runValidations()
      const msg: FromWorker = { type: 'validations', cases }
      ;(self as unknown as Worker).postMessage(msg)
      break
    }
  }
}
