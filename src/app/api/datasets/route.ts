import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const datasets = await db.dataset.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        nama: true,
        bulan: true,
        tahun: true,
        hariAktif: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    })
    return NextResponse.json({
      datasets: datasets.map((d) => ({
        id: d.id,
        nama: d.nama,
        bulan: d.bulan,
        tahun: d.tahun,
        hariAktif: d.hariAktif,
        jumlahItem: d._count.items,
        createdAt: d.createdAt,
      })),
    })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

interface ItemPayload {
  kode: string
  nama: string
  satuan: string
  qtyKonversi: number
  satuanDasar: string
  kategori: string
  status?: string
  bolehWaste?: boolean
  bolehSusut?: boolean
  bolehTrial?: boolean
  saldoAwal?: number
}

interface CellPayload {
  itemKode: string
  hari: number
  bm?: number
  bk?: number
  bom?: number
  waste?: number
  wasteKet?: number
  susut?: number
  trial?: number
  fisik?: number | null
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      nama?: string
      bulan?: number
      tahun?: number
      hariAktif?: number
      items?: ItemPayload[]
      cells?: CellPayload[]
    }
    if (!body.items || body.items.length === 0) {
      return NextResponse.json({ error: 'items kosong' }, { status: 400 })
    }
    const now = new Date()
    const dataset = await db.dataset.create({
      data: {
        nama: body.nama || 'LAPORAN SO',
        bulan: body.bulan ?? now.getMonth() + 1,
        tahun: body.tahun ?? now.getFullYear(),
        hariAktif: body.hariAktif ?? 31,
      },
    })

    const itemRows = body.items.map((it, idx) => ({
      datasetId: dataset.id,
      urutan: idx,
      kode: it.kode,
      nama: it.nama,
      satuan: it.satuan,
      qtyKonversi: it.qtyKonversi ?? 1,
      satuanDasar: it.satuanDasar ?? 'PCS',
      kategori: it.kategori ?? 'COM DEVIASI - RESTO',
      status: it.status ?? 'DEVIASI',
      bolehWaste: it.bolehWaste ?? true,
      bolehSusut: it.bolehSusut ?? true,
      bolehTrial: it.bolehTrial ?? true,
      saldoAwal: it.saldoAwal ?? 0,
    }))
    await db.item.createMany({ data: itemRows })

    if (body.cells && body.cells.length > 0) {
      const kodeToId = new Map<string, string>()
      const items = await db.item.findMany({
        where: { datasetId: dataset.id },
        select: { id: true, kode: true },
      })
      for (const it of items) kodeToId.set(it.kode, it.id)
      const cellRows = body.cells
        .filter((c) => kodeToId.has(c.itemKode) && c.hari >= 1 && c.hari <= 31)
        .map((c) => ({
          datasetId: dataset.id,
          itemId: kodeToId.get(c.itemKode)!,
          hari: c.hari,
          bm: c.bm ?? 0,
          bk: c.bk ?? 0,
          bom: c.bom ?? 0,
          waste: c.waste ?? 0,
          wasteKet: c.wasteKet ?? 0,
          susut: c.susut ?? 0,
          trial: c.trial ?? 0,
          fisik: c.fisik ?? null,
        }))
      for (let k = 0; k < cellRows.length; k += 2000) {
        await db.dailyCell.createMany({ data: cellRows.slice(k, k + 2000) })
      }
    }

    return NextResponse.json({ id: dataset.id })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
