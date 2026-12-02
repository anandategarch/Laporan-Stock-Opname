'use client'
/**
 * Store Laporan SO (zustand) — memegang mirror kolom di main thread,
 * engine client (worker), antrian auto-save, dan status benchmark.
 */
import { create } from 'zustand'
import {
  allocColumns,
  setCell,
  type ChainMode,
  type SoColumns,
  type SoItemMeta,
  type SoResults,
  type ValidationCase,
} from './so-engine'
import { EngineClient, type EditField } from './so-client'
import { generateDemo } from './demo-data'

export interface DatasetMeta {
  id: string
  nama: string
  bulan: number
  tahun: number
  hariAktif: number
  jumlahItem: number
  createdAt: string
}

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'

interface CellKey {
  i: number
  d: number
}

interface SoStore {
  datasets: DatasetMeta[]
  activeId: string | null
  activeNama: string
  bulan: number
  tahun: number
  hariAktif: number
  items: SoItemMeta[]
  cols: SoColumns | null
  results: SoResults | null
  mode: ChainMode
  engine: 'worker' | 'main'
  lastComputeMs: number
  bench: {
    bestMs: number
    avgMs: number
    incrementalMs: number
    cells: number
    naiveMs: number
    speedup: number
    rowsPerSec: number
    items: number
    days: number
  } | null
  validations: ValidationCase[] | null
  loading: boolean
  loadMsg: string
  saveState: SaveState
  lastSavedAt: number | null

  // aksi
  boot: () => Promise<void>
  refreshList: () => Promise<void>
  createDemo: (hariAktif?: number) => Promise<void>
  selectDataset: (id: string) => Promise<void>
  deleteDataset: (id: string) => Promise<void>
  editCell: (i: number, d: number, field: EditField, value: number) => void
  applyBatchEdits: (
    edits: { i: number; d: number; field: 'bm' | 'bk' | 'bom' | 'waste' | 'susut' | 'trial' | 'fisik' | 'wasteKet'; value: number }[],
  ) => void
  setMode: (mode: ChainMode) => void
  runBench: () => Promise<void>
  runValidations: () => Promise<void>
  saveNow: () => Promise<void>
}

let engineRef: EngineClient | null = null
const dirtyCells = new Map<string, CellKey & { itemKode: string }>()
const dirtyStokAwal = new Map<number, { kode: string }>()
let saveTimer: ReturnType<typeof setTimeout> | null = null

function getEngine(store: SoStore): EngineClient {
  if (engineRef) return engineRef
  engineRef = new EngineClient({
    onResults: (results, computeMs) => {
      useSoStore.setState({ results, lastComputeMs: computeMs })
    },
  })
  useSoStore.setState({ engine: engineRef.engine })
  void store
  return engineRef
}

/** antrian auto-save: debounce 1,2 detik */
function queueSave(): void {
  const s = useSoStore.getState()
  if (!s.activeId) return
  useSoStore.setState({ saveState: 'dirty' })
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    void useSoStore.getState().saveNow()
  }, 1200)
}

export const useSoStore = create<SoStore>((set, get) => ({
  datasets: [],
  activeId: null,
  activeNama: '',
  bulan: new Date().getMonth() + 1,
  tahun: new Date().getFullYear(),
  hariAktif: 31,
  items: [],
  cols: null,
  results: null,
  mode: 'fisik',
  engine: 'main',
  lastComputeMs: 0,
  bench: null,
  validations: null,
  loading: false,
  loadMsg: '',
  saveState: 'idle',
  lastSavedAt: null,

  boot: async () => {
    set({ loading: true, loadMsg: 'Menyiapkan mesin perhitungan…' })
    await get().refreshList()
    // validasi rumus jalan sekali saat boot (cepat, off-thread)
    const eng = getEngine(get())
    const cases = await eng.validate()
    set({ validations: cases })
    const list = get().datasets
    if (list.length > 0) {
      await get().selectDataset(list[0].id)
    } else {
      set({ loading: false, loadMsg: '' })
    }
  },

  refreshList: async () => {
    try {
      const r = await fetch('/api/datasets')
      const j = (await r.json()) as { datasets?: DatasetMeta[] }
      set({ datasets: j.datasets ?? [] })
    } catch {
      // diamkan — UI tetap jalan dengan dataset kosong
    }
  },

  createDemo: async (hariAktif = 31) => {
    set({ loading: true, loadMsg: 'Membuat dataset demo 191 item × 31 hari…' })
    try {
      const now = new Date()
      const demo = generateDemo(20260701, hariAktif)
      // susun payload cells (hanya sel terisi)
      const cells: {
        itemKode: string
        hari: number
        bm: number
        bk: number
        bom: number
        waste: number
        wasteKet: number
        susut: number
        trial: number
        fisik: number | null
      }[] = []
      const D = demo.cols.d
      const last = Math.min(D, hariAktif)
      for (let i = 0; i < demo.items.length; i++) {
        for (let d = 0; d < last; d++) {
          const idx = i * D + d
          const any =
            demo.cols.bm[idx] ||
            demo.cols.bk[idx] ||
            demo.cols.bom[idx] ||
            demo.cols.waste[idx] ||
            demo.cols.susut[idx] ||
            demo.cols.trial[idx] ||
            demo.cols.fisikAda[idx]
          if (!any) continue
          cells.push({
            itemKode: demo.items[i].kode,
            hari: d + 1,
            bm: demo.cols.bm[idx],
            bk: demo.cols.bk[idx],
            bom: demo.cols.bom[idx],
            waste: demo.cols.waste[idx],
            wasteKet: demo.cols.wasteKet[idx],
            susut: demo.cols.susut[idx],
            trial: demo.cols.trial[idx],
            fisik: demo.cols.fisikAda[idx] ? demo.cols.fisik[idx] : null,
          })
        }
      }
      const r = await fetch('/api/datasets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: `LAPORAN SO TERBARU — Demo ${now.getFullYear()}`,
          bulan: now.getMonth() + 1,
          tahun: now.getFullYear(),
          hariAktif,
          items: demo.items.map((it, i) => ({
            ...it,
            saldoAwal: demo.cols.stokAwal[i],
          })),
          cells,
        }),
      })
      const j = (await r.json()) as { id?: string; error?: string }
      if (!j.id) throw new Error(j.error || 'gagal membuat dataset')
      await get().refreshList()
      await get().selectDataset(j.id)
    } catch (e) {
      set({ loadMsg: `Gagal: ${String(e)}` })
    } finally {
      set({ loading: false })
    }
  },

  selectDataset: async (id) => {
    set({ loading: true, loadMsg: 'Memuat dataset…' })
    try {
      const r = await fetch(`/api/datasets/${id}`)
      if (!r.ok) throw new Error('dataset tidak ditemukan')
      const j = (await r.json()) as {
        dataset: {
          id: string
          nama: string
          bulan: number
          tahun: number
          hariAktif: number
          items: {
            urutan: number
            kode: string
            nama: string
            satuan: string
            qtyKonversi: number
            satuanDasar: string
            kategori: string
            status: string
            bolehWaste: boolean
            bolehSusut: boolean
            bolehTrial: boolean
            saldoAwal: number
          }[]
          cells: {
            itemId: string
            hari: number
            bm: number
            bk: number
            bom: number
            waste: number
            wasteKet: number
            susut: number
            trial: number
            fisik: number | null
          }[]
        }
      }
      const ds = j.dataset
      const items: SoItemMeta[] = ds.items.map((it) => ({
        urutan: it.urutan,
        kode: it.kode,
        nama: it.nama,
        satuan: it.satuan,
        qtyKonversi: it.qtyKonversi,
        satuanDasar: it.satuanDasar,
        kategori: it.kategori,
        status: it.status,
        bolehWaste: it.bolehWaste,
        bolehSusut: it.bolehSusut,
        bolehTrial: it.bolehTrial,
      }))
      const n = items.length
      const d = 31
      const cols = allocColumns(n, d)
      const idToIdx = new Map<string, number>()
      ds.items.forEach((it, i) => idToIdx.set(it.id, i))
      ds.items.forEach((it, i) => {
        cols.stokAwal[i] = it.saldoAwal
      })
      for (const c of ds.cells) {
        const i = idToIdx.get(c.itemId)
        if (i === undefined) continue
        const idx = i * d + (c.hari - 1)
        cols.bm[idx] = c.bm
        cols.bk[idx] = c.bk
        cols.bom[idx] = c.bom
        cols.waste[idx] = c.waste
        cols.wasteKet[idx] = c.wasteKet
        cols.susut[idx] = c.susut
        cols.trial[idx] = c.trial
        if (c.fisik !== null && c.fisik !== undefined) {
          cols.fisikAda[idx] = 1
          cols.fisik[idx] = c.fisik
        }
      }
      dirtyCells.clear()
      dirtyStokAwal.clear()
      const eng = getEngine(get())
      eng.init(n, d, get().mode, ds.hariAktif)
      eng.pushData(cols, ds.hariAktif)
      set({
        activeId: ds.id,
        activeNama: ds.nama,
        bulan: ds.bulan,
        tahun: ds.tahun,
        hariAktif: ds.hariAktif,
        items,
        cols,
        saveState: 'idle',
        bench: null,
      })
    } catch (e) {
      set({ loadMsg: `Gagal memuat: ${String(e)}` })
    } finally {
      set({ loading: false, loadMsg: '' })
    }
  },

  deleteDataset: async (id) => {
    try {
      await fetch(`/api/datasets/${id}`, { method: 'DELETE' })
      if (get().activeId === id) {
        engineRef?.dispose()
        engineRef = null
        set({ activeId: null, items: [], cols: null, results: null, datasets: [] })
        await get().refreshList()
      } else {
        await get().refreshList()
      }
    } catch {
      // ignore
    }
  },

  editCell: (i, d, field, value) => {
    const { cols, items, activeId } = get()
    if (!cols || !items[i] || !activeId) return
    const eng = getEngine(get())
    eng.edit(i, d, field, value)
    // mirror lokal untuk render instan (engine juga mirror, tapi state lokal memicu re-render)
    setCell(cols, i, d, field, value)
    if (field === 'stokAwal') {
      dirtyStokAwal.set(i, { kode: items[i].kode })
    } else {
      dirtyCells.set(`${i}:${d}`, { i, d, itemKode: items[i].kode })
    }
    set({ cols })
    queueSave()
  },

  applyBatchEdits: (edits) => {
    const { cols, items, activeId } = get()
    if (!cols || !activeId || edits.length === 0) return
    const eng = getEngine(get())
    eng.batchEdits(edits.map((e) => ({ type: 'edit' as const, ...e })))
    for (const e of edits) {
      setCell(cols, e.i, e.d, e.field, e.value)
      dirtyCells.set(`${e.i}:${e.d}`, { i: e.i, d: e.d, itemKode: items[e.i].kode })
    }
    set({ cols })
    queueSave()
  },

  setMode: (mode) => {
    set({ mode })
    const eng = getEngine(get())
    eng.recompute(mode)
  },

  runBench: async () => {
    const eng = getEngine(get())
    if (!get().cols) return
    const report = await eng.bench(30)
    set({ bench: report })
  },

  runValidations: async () => {
    const eng = getEngine(get())
    const cases = await eng.validate()
    set({ validations: cases })
  },

  saveNow: async () => {
    const { activeId, items } = get()
    if (!activeId) return
    if (dirtyCells.size === 0 && dirtyStokAwal.size === 0) {
      set({ saveState: 'saved', lastSavedAt: Date.now() })
      return
    }
    set({ saveState: 'saving' })
    try {
      const cells = Array.from(dirtyCells.values()).map((c) => {
        const idx = c.i * 31 + c.d
        return {
          itemKode: c.itemKode,
          hari: c.d + 1,
          bm: 0,
          bk: 0,
          bom: 0,
          waste: 0,
          wasteKet: 0,
          susut: 0,
          trial: 0,
          fisik: null as number | null,
          ...readCell(get().cols, idx),
        }
      })
      const itemsPayload = Array.from(dirtyStokAwal.values()).map((s) => {
        const i = items.findIndex((it) => it.kode === s.kode)
        return { kode: s.kode, saldoAwal: i >= 0 ? (get().cols?.stokAwal[i] ?? 0) : 0 }
      })
      const r = await fetch(`/api/datasets/${activeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cells, items: itemsPayload }),
      })
      if (!r.ok) throw new Error('gagal simpan')
      dirtyCells.clear()
      dirtyStokAwal.clear()
      set({ saveState: 'saved', lastSavedAt: Date.now() })
    } catch {
      set({ saveState: 'error' })
    }
  },
}))

function readCell(
  cols: SoColumns | null,
  idx: number,
): {
  bm: number
  bk: number
  bom: number
  waste: number
  wasteKet: number
  susut: number
  trial: number
  fisik: number | null
} {
  if (!cols) {
    return { bm: 0, bk: 0, bom: 0, waste: 0, wasteKet: 0, susut: 0, trial: 0, fisik: null }
  }
  return {
    bm: cols.bm[idx],
    bk: cols.bk[idx],
    bom: cols.bom[idx],
    waste: cols.waste[idx],
    wasteKet: cols.wasteKet[idx],
    susut: cols.susut[idx],
    trial: cols.trial[idx],
    fisik: cols.fisikAda[idx] ? cols.fisik[idx] : null,
  }
}
