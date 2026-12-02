import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const dataset = await db.dataset.findUnique({
      where: { id },
      include: {
        items: { orderBy: { urutan: 'asc' } },
        cells: true,
      },
    })
    if (!dataset) return NextResponse.json({ error: 'tidak ditemukan' }, { status: 404 })
    return NextResponse.json({ dataset })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    await db.dataset.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

interface CellUpsert {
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

interface ItemUpsert {
  kode: string
  saldoAwal?: number
}

/** Bulk upsert — dipanggil oleh auto-save (debounced) dari UI */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await req.json()) as { cells?: CellUpsert[]; items?: ItemUpsert[] }
    const dataset = await db.dataset.findUnique({ where: { id }, select: { id: true } })
    if (!dataset) return NextResponse.json({ error: 'tidak ditemukan' }, { status: 404 })

    if (body.items && body.items.length > 0) {
      for (const it of body.items) {
        await db.item.updateMany({
          where: { datasetId: id, kode: it.kode },
          data: { saldoAwal: it.saldoAwal ?? 0 },
        })
      }
    }

    if (body.cells && body.cells.length > 0) {
      const items = await db.item.findMany({
        where: { datasetId: id },
        select: { id: true, kode: true },
      })
      const kodeToId = new Map(items.map((i) => [i.kode, i.id]))
      const valid = body.cells.filter(
        (c) => kodeToId.has(c.itemKode) && c.hari >= 1 && c.hari <= 31,
      )
      // upsert batch dalam transaksi — pakai composite unique [itemId, hari]
      await db.$transaction(
        valid.map((c) =>
          db.dailyCell.upsert({
            where: {
              itemId_hari: {
                itemId: kodeToId.get(c.itemKode)!,
                hari: c.hari,
              },
            },
            create: {
              datasetId: id,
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
            },
            update: {
              bm: c.bm ?? 0,
              bk: c.bk ?? 0,
              bom: c.bom ?? 0,
              waste: c.waste ?? 0,
              wasteKet: c.wasteKet ?? 0,
              susut: c.susut ?? 0,
              trial: c.trial ?? 0,
              fisik: c.fisik ?? null,
            },
          }),
        ),
        { timeout: 15000 },
      )
    }

    return NextResponse.json({ ok: true, cells: body.cells?.length ?? 0 })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
