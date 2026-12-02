/**
 * Generator data demo — meniru skala file asli LAPORAN SO TERBARU.xlsx:
 * 191 item (143 COM DEVIASI - RESTO + 48 Biaya Packaging - RESTO),
 * kolom tanggal 1..31, satuan dasar GR dan PCS.
 * RNG deterministik (mulberry32) → output selalu sama (reproducible).
 */
import {
  KATEGORI_COM,
  KATEGORI_PKG,
  allocColumns,
  type SoColumns,
  type SoItemMeta,
} from './so-engine'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface ItemSpec {
  kode: string
  nama: string
  satuan: string
  qtyKonversi: number
  satuanDasar: 'GR' | 'PCS'
}

/** 143 item bahan COM DEVIASI - RESTO */
const BAHAN: ItemSpec[] = [
  ['BEV-0001', 'Cola Liquid - Store', 'ctn', 20000, 'GR'],
  ['BEV-0002', 'Cola Liquid - Store', 'bib', 20000, 'GR'],
  ['BEV-0003', 'Cola Liquid - Store', 'ml', 1, 'GR'],
  ['BEV-0004', 'Ice Tube - Store', 'pack', 15000, 'GR'],
  ['BEV-0005', 'Ice Cube - Store', 'pack', 12000, 'GR'],
  ['BEV-0006', 'Susu UHT Full Cream', 'liter', 1000, 'GR'],
  ['BEV-0007', 'Susu UHT Coklat', 'liter', 1000, 'GR'],
  ['BEV-0008', 'Krim Kafe Non Dairy', 'liter', 1000, 'GR'],
  ['BEV-0009', 'Sirup Vanila', 'botol', 700, 'GR'],
  ['BEV-0010', 'Sirup Karamel', 'botol', 700, 'GR'],
  ['BEV-0011', 'Jus Jeruk Konsentrat', 'pack', 1000, 'GR'],
  ['BEV-0012', 'Teh Tubuk Melati', 'kg', 1000, 'GR'],
  ['BEV-0013', 'Kopi Bubuk Arabika', 'kg', 1000, 'GR'],
  ['BEV-0014', 'Kopi Bubuk Robusta', 'kg', 1000, 'GR'],
  ['BEV-0015', 'Gula Pasir', 'kg', 1000, 'GR'],
  ['BEV-0016', 'Gula Cair', 'jerigen', 20000, 'GR'],
  ['CHK-0001', 'Ayam Crispy', 'pcs', 1, 'PCS'],
  ['CHK-0002', 'Ayam Original', 'pcs', 1, 'PCS'],
  ['CHK-0003', 'Ayam Filet', 'pcs', 1, 'PCS'],
  ['CHK-0004', 'Ayam Spicy', 'pcs', 1, 'PCS'],
  ['CHK-0005', 'Wing Bucket', 'pcs', 1, 'PCS'],
  ['CHK-0006', 'Telur Ayam', 'tray', 9000, 'GR'],
  ['CHK-0007', 'Sosis Sapi', 'pack', 500, 'GR'],
  ['CHK-0008', 'Smoked Beef', 'pack', 500, 'GR'],
  ['MAR-0001', 'Breeder', 'pack', 1000, 'GR'],
  ['MAR-0002', 'Seasoning Crispy', 'kg', 1000, 'GR'],
  ['MAR-0003', 'Bumbu Marinasi Hot', 'kg', 1000, 'GR'],
  ['MAR-0004', 'Bumbu Marinasi Original', 'kg', 1000, 'GR'],
  ['MAR-0005', 'Tepung Bumbu', 'kg', 1000, 'GR'],
  ['MAR-0006', 'Tepung Presto', 'kg', 1000, 'GR'],
  ['MAR-0007', 'Garlic Powder', 'kg', 1000, 'GR'],
  ['MAR-0008', 'Onion Powder', 'kg', 1000, 'GR'],
  ['MAR-0009', 'Paprika Powder', 'kg', 1000, 'GR'],
  ['MAR-0010', 'White Pepper', 'kg', 1000, 'GR'],
  ['MAR-0011', 'Black Pepper', 'kg', 1000, 'GR'],
  ['MAR-0012', 'Chili Powder', 'kg', 1000, 'GR'],
  ['SAU-0001', 'Saus Sambal', 'galon', 18000, 'GR'],
  ['SAU-0002', 'Saus Tomat', 'galon', 18000, 'GR'],
  ['SAU-0003', 'Mayones', 'galon', 18000, 'GR'],
  ['SAU-0004', 'Saus BBQ', 'botol', 1000, 'GR'],
  ['SAU-0005', 'Saus Thousand', 'galon', 15000, 'GR'],
  ['SAU-0006', 'Saus Cheese', 'galon', 15000, 'GR'],
  ['SAU-0007', 'Saus Garlic', 'botol', 1000, 'GR'],
  ['SAU-0008', 'Saus Hot Spicy', 'botol', 1000, 'GR'],
  ['VEG-0001', 'Selada Hijau', 'kg', 1000, 'GR'],
  ['VEG-0002', 'Kol', 'kg', 1000, 'GR'],
  ['VEG-0003', 'Wortel', 'kg', 1000, 'GR'],
  ['VEG-0004', 'Timun', 'kg', 1000, 'GR'],
  ['VEG-0005', 'Tomat', 'kg', 1000, 'GR'],
  ['VEG-0006', 'Bawang Bombay', 'kg', 1000, 'GR'],
  ['VEG-0007', 'Cabai Rawit', 'kg', 1000, 'GR'],
  ['VEG-0008', 'Jamur', 'pack', 400, 'GR'],
  ['VEG-0009', 'Kentang Potong', 'kg', 1000, 'GR'],
  ['VEG-0010', 'Kentang Wedges', 'kg', 1000, 'GR'],
  ['VEG-0011', 'Jagung Manis', 'pack', 500, 'GR'],
  ['VEG-0012', 'Nanas Potong', 'pack', 500, 'GR'],
  ['OCN-0001', 'Ikan Fillet Dori', 'kg', 1000, 'GR'],
  ['OCN-0002', 'Udang Kupas', 'kg', 1000, 'GR'],
  ['OCN-0003', 'Cumi Ring', 'kg', 1000, 'GR'],
  ['OCN-0004', 'Kepit Saus', 'kg', 1000, 'GR'],
  ['RDE-0001', 'Nasi Putih', 'kg', 1000, 'GR'],
  ['RDE-0002', 'Beras Pandan Wangi', 'kg', 1000, 'GR'],
  ['RDE-0003', 'Mie Telur', 'kg', 1000, 'GR'],
  ['RDE-0004', 'Spaghetti', 'kg', 1000, 'GR'],
  ['BAK-0001', 'Roti Burger', 'pack', 3000, 'GR'],
  ['BAK-0002', 'Tortilla Wrap', 'pack', 2000, 'GR'],
  ['BAK-0003', 'Pita Bread', 'pack', 2000, 'GR'],
  ['Dai-0001', 'Keju Cheddar Slice', 'pack', 1000, 'GR'],
  ['DAI-0002', 'Keju Mozarella', 'kg', 1000, 'GR'],
  ['DAI-0003', 'Mentega', 'kg', 1000, 'GR'],
  ['DAI-0004', 'Margarine', 'kg', 1000, 'GR'],
  ['DAI-0005', 'Kental Manis', 'kaleng', 390, 'GR'],
  ['OIL-0001', 'Minyak Goreng', 'jerigen', 20000, 'GR'],
  ['OIL-0002', 'Minyak Zaitun', 'botol', 1000, 'GR'],
  ['OIL-0003', 'Margarin Cair', 'botol', 1500, 'GR'],
  ['FRZ-0001', 'Frozen French Fries', 'karung', 12500, 'GR'],
  ['FRZ-0002', 'Frozen Chicken Nugget', 'karung', 10000, 'GR'],
  ['FRZ-0003', 'Frozen Spring Roll', 'karung', 10000, 'GR'],
  ['FRZ-0004', 'Frozen Dimsum', 'karung', 8000, 'GR'],
  ['MIS-0001', 'Garam', 'kg', 1000, 'GR'],
  ['MIS-0002', 'Penyedap Rasa', 'kg', 1000, 'GR'],
  ['MIS-0003', 'Kaldu Ayam Bubuk', 'kg', 1000, 'GR'],
  ['MIS-0004', 'Tepung Maizena', 'kg', 1000, 'GR'],
  ['MIS-0005', 'Vanili Bubuk', 'kg', 1000, 'GR'],
  ['MIS-0006', 'Coklat Bubuk', 'kg', 1000, 'GR'],
  ['MIS-0007', 'Matcha Powder', 'kg', 1000, 'GR'],
  ['MIS-0008', 'Cerries Kaleng', 'kaleng', 800, 'GR'],
  ['MIS-0009', 'Almond Slice', 'kg', 1000, 'GR'],
  ['MIS-0010', 'Madu', 'botol', 500, 'GR'],
  ['CLN-0001', 'Sabun Cuci Piring', 'galon', 4000, 'GR'],
  ['CLN-0002', 'Pembersih Lantai', 'galon', 4000, 'GR'],
  ['CLN-0003', 'Hand Sanitizer', 'botol', 500, 'GR'],
  ['CLN-0004', 'Kain Lap Microfiber', 'pcs', 1, 'PCS'],
].map(([kode, nama, satuan, qtyKonversi, satuanDasar]) => ({
  kode,
  nama,
  satuan,
  qtyKonversi,
  satuanDasar,
})) as ItemSpec[]

/** 48 item Biaya Packaging - RESTO (kemasan & perlengkapan penyajian) */
const KEMASAN: ItemSpec[] = [
  ['PKG-0001', 'Paper Box Small', 'pcs', 1, 'PCS'],
  ['PKG-0002', 'Paper Box Medium', 'pcs', 1, 'PCS'],
  ['PKG-0003', 'Paper Box Large', 'pcs', 1, 'PCS'],
  ['PKG-0004', 'Sterofoam Box', 'pcs', 1, 'PCS'],
  ['PKG-0005', 'Cup 8oz', 'pcs', 1, 'PCS'],
  ['PKG-0006', 'Cup 12oz', 'pcs', 1, 'PCS'],
  ['PKG-0007', 'Cup 16oz', 'pcs', 1, 'PCS'],
  ['PKG-0008', 'Cup 22oz', 'pcs', 1, 'PCS'],
  ['PKG-0009', 'Sedotan Hitam', 'pack', 100, 'PCS'],
  ['PKG-0010', 'Sedotan Transparan', 'pack', 100, 'PCS'],
  ['PKG-0011', 'Sendok Plastik', 'pack', 100, 'PCS'],
  ['PKG-0012', 'Garpu Plastik', 'pack', 100, 'PCS'],
  ['PKG-0013', 'Sendok Garpu', 'pack', 50, 'PCS'],
  ['PKG-0014', 'Pisau Plastik', 'pack', 100, 'PCS'],
  ['PKG-0015', 'Napkin Tissue', 'pack', 250, 'PCS'],
  ['PKG-0016', 'Tissue Kitchen', 'roll', 1, 'PCS'],
  ['PKG-0017', 'Sauce Cup 1oz', 'pack', 100, 'PCS'],
  ['PKG-0018', 'Sauce Cup 2oz', 'pack', 100, 'PCS'],
  ['PKG-0019', 'Food Grade Paper', 'pack', 500, 'PCS'],
  ['PKG-0020', 'Greaseproof Paper', 'pack', 500, 'PCS'],
  ['PKG-0021', 'Alumunium Foil', 'roll', 1, 'PCS'],
  ['PKG-0022', 'Cling Wrap', 'roll', 1, 'PCS'],
  ['PKG-0023', 'Plastik Krafil 10x14', 'pack', 100, 'PCS'],
  ['PKG-0024', 'Plastik Krafil 12x16', 'pack', 100, 'PCS'],
  ['PKG-0025', 'Plastik Krafil 14x18', 'pack', 100, 'PCS'],
  ['PKG-0026', 'Paper Bag Small', 'pack', 50, 'PCS'],
  ['PKG-0027', 'Paper Bag Medium', 'pack', 50, 'PCS'],
  ['PKG-0028', 'Sticker Label Menu', 'roll', 1000, 'PCS'],
  ['PKG-0029', 'Cup Holder Karton', 'pack', 50, 'PCS'],
  ['PKG-0030', 'Burger Wrap Paper', 'pack', 500, 'PCS'],
  ['PKG-0031', 'Kantung Teh', 'box', 100, 'PCS'],
  ['PKG-0032', 'Stirrer Kayu', 'pack', 100, 'PCS'],
  ['PKG-0033', 'Gelas Keramik Reserve', 'pcs', 1, 'PCS'],
  ['PKG-0034', 'Piring Melamin', 'pcs', 1, 'PCS'],
  ['PKG-0035', 'Mangkuk Melamin', 'pcs', 1, 'PCS'],
  ['PKG-0036', 'Scoop Es', 'pcs', 1, 'PCS'],
  ['PKG-0037', 'Tray Stainless', 'pcs', 1, 'PCS'],
  ['PKG-0038', 'Sarung Tangan Vinyl', 'box', 100, 'PCS'],
  ['PKG-0039', 'Masker Medis', 'box', 50, 'PCS'],
  ['PKG-0040', 'Hairnet', 'box', 100, 'PCS'],
  ['PKG-0041', 'Kantong Sampah 60x100', 'pack', 20, 'PCS'],
  ['PKG-0042', 'Kantong Sampah 40x60', 'pack', 30, 'PCS'],
  ['PKG-0043', 'Label Harga', 'pack', 500, 'PCS'],
  ['PKG-0044', 'Struk Termal Roll', 'roll', 1, 'PCS'],
  ['PKG-0045', 'Karton Packaging', 'pcs', 1, 'PCS'],
  ['PKG-0046', 'Ice Bag', 'pack', 25, 'PCS'],
  ['PKG-0047', 'Cap Soda', 'pack', 100, 'PCS'],
  ['PKG-0048', 'Sealer Cup Plastik', 'pack', 500, 'PCS'],
].map(([kode, nama, satuan, qtyKonversi, satuanDasar]) => ({
  kode,
  nama,
  satuan,
  qtyKonversi,
  satuanDasar,
})) as ItemSpec[]

export interface DemoBundle {
  items: SoItemMeta[]
  cols: SoColumns
}

/**
 * Generate dataset demo deterministik.
 * @param seed ubah untuk pola data berbeda (hasil tetap reproducible per seed)
 */
export function generateDemo(seed = 20260701, hariAktif = 31): DemoBundle {
  const rnd = mulberry32(seed)

  // ---- susun item (143 + 48 = 191) ----
  const items: SoItemMeta[] = []
  let urutan = 0
  for (const spec of BAHAN) {
    items.push({
      urutan: urutan++,
      kode: spec.kode,
      nama: spec.nama,
      satuan: spec.satuan,
      qtyKonversi: spec.qtyKonversi,
      satuanDasar: spec.satuanDasar,
      kategori: KATEGORI_COM,
      status: 'DEVIASI',
      bolehWaste: true,
      bolehSusut: rnd() < 0.55,
      bolehTrial: rnd() < 0.4,
    })
  }
  while (items.length < 143) {
    const i = items.length - BAHAN.length + 1
    items.push({
      urutan: urutan++,
      kode: `BAH-${String(i).padStart(4, '0')}`,
      nama: `Bahan Pendukung ${i}`,
      satuan: 'kg',
      qtyKonversi: 1000,
      satuanDasar: 'GR',
      kategori: KATEGORI_COM,
      status: 'DEVIASI',
      bolehWaste: true,
      bolehSusut: rnd() < 0.5,
      bolehTrial: rnd() < 0.4,
    })
  }
  for (const spec of KEMASAN) {
    items.push({
      urutan: urutan++,
      kode: spec.kode,
      nama: spec.nama,
      satuan: spec.satuan,
      qtyKonversi: spec.qtyKonversi,
      satuanDasar: spec.satuanDasar,
      kategori: KATEGORI_PKG,
      status: 'DEVIASI',
      bolehWaste: true,
      bolehSusut: false,
      bolehTrial: rnd() < 0.2,
    })
  }

  const n = items.length
  const d = 31
  const cols = allocColumns(n, d)

  for (let i = 0; i < n; i++) {
    const it = items[i]
    const isPcs = it.satuanDasar === 'PCS'
    // skala pemakaian harian realistis per jenis item
    const baseUsage = isPcs
      ? it.kode.startsWith('CHG') || it.kode.startsWith('PKG-0009') || it.kode.startsWith('PKG-0011')
        ? 3 + rnd() * 22 // ayam / sedotan / sendoh terpakai banyak
        : 1 + rnd() * 12
      : 200 + rnd() * 4200 // gram
    const stokHari = 4 + rnd() * 5 // target stok beberapa hari
    let stok = Math.round(baseUsage * stokHari)
    if (isPcs) stok = Math.max(20, stok)
    cols.stokAwal[i] = stok

    let nextDelivery = Math.floor(rnd() * 4) + 1
    for (let day = 0; day < d; day++) {
      const idx = i * d + day
      const aktif = day < hariAktif

      // barang masuk: pengiriman tiap 3-7 hari
      if (aktif && day === nextDelivery) {
        const hariTerpakai = 3 + Math.floor(rnd() * 4)
        cols.bm[idx] = Math.round(baseUsage * hariTerpakai * (0.9 + rnd() * 0.25))
        nextDelivery = day + 3 + Math.floor(rnd() * 5)
      }
      // pemakaian penjualan (BOM) — harian dengan noise
      if (aktif) {
        const weekend = day % 7 === 5 || day % 7 === 6
        const mult = weekend ? 1.25 : 0.95
        cols.bom[idx] = Math.round(baseUsage * mult * (0.8 + rnd() * 0.45))
      }
      // barang keluar non-penjualan — jarang (retur/mutasi)
      if (aktif && rnd() < 0.02) {
        cols.bk[idx] = Math.round(baseUsage * (0.5 + rnd()))
      }
      // waste — sekitar 8% hari, item yang boleh waste
      if (aktif && it.bolehWaste && rnd() < 0.08) {
        cols.waste[idx] = Math.max(1, Math.round(baseUsage * (0.05 + rnd() * 0.3)))
        cols.wasteKet[idx] = 1 + Math.floor(rnd() * 4)
      }
      // susut — kecil tapi sering untuk item perishable
      if (aktif && it.bolehSusut && rnd() < 0.35) {
        cols.susut[idx] = Math.max(1, Math.round(baseUsage * 0.02 * (0.5 + rnd())))
      }
      // trial — jarang
      if (aktif && it.bolehTrial && rnd() < 0.04) {
        cols.trial[idx] = Math.max(1, Math.round(baseUsage * 0.1 * (0.5 + rnd())))
      }
      // SO fisik harian: 92% item-hari terhitung
      if (aktif && rnd() < 0.92) {
        cols.fisikAda[idx] = 1
        // fisik = perhitungan benar + deviasi tak terjelaskan kecil (±0.6% stok)
        const trueClose =
          stok +
          cols.bm[idx] -
          cols.bk[idx] -
          cols.bom[idx] -
          cols.waste[idx] -
          cols.susut[idx] -
          cols.trial[idx]
        const noise = (rnd() - 0.42) * 0.006 * Math.max(100, stok)
        cols.fisik[idx] = Math.max(0, Math.round(trueClose + noise))
        stok = cols.fisik[idx] // SO besok berangkat dari fisik (aturan stok kemarin)
      } else {
        stok =
          stok +
          cols.bm[idx] -
          cols.bk[idx] -
          cols.bom[idx] -
          cols.waste[idx] -
          cols.susut[idx] -
          cols.trial[idx]
      }
    }
  }

  return { items, cols }
}
