shared F_Deviasi = let
 
    Source = #"Raw Rekap Mentah",
    #"Filtered Rows" = Table.SelectRows(
        Source,
        each [JENIS] <> "REWORK"
            and [KATEGORI] <> null
            and [KATEGORI] <> "MENU MIX"
            and [Attribute] <> null
    ),
    #"Removed Columns" = Table.RemoveColumns(
        #"Filtered Rows",
        {"SOURCE DATA", "KETERANGAN", "PENYEBAB TERJADINYA WASTE", "STATUS"}
    ),
  
    #"Buffered Input" = Table.Buffer(#"Removed Columns"),
    #"Pivoted Column" = Table.Pivot(
        #"Buffered Input",
        List.Distinct(#"Buffered Input"[JENIS]),
        "JENIS",
        "Value",
        List.Sum
    ),


    JenisMetrics = {"1.DEVIASI", "2.WASTE", "3.SUSUT", "4.TRIAL", "5.LOSS/SURPLUS", "6.PEMAKAIAN (COM)"},
    CtxLabels = {"SO_KEMARIN", "BARANG MASUK", "BARANG KELUAR", "BOM", "STOK SEHARUSNYA", "SO", "STOCK AWAL", "WASTE", "SUSUT", "TRIAL"},
    ColNames = {"KATEGORI", "NAMA BARANG", "JENIS", "SATUAN", "Attribute", "METRIK", "Value", "Rincian", "Keterangan", "Indikasi"},

    KetText = (val as number) as text =>
        if val < 0 then "SO lebih sedikit daripada perhitungan stock seharusnya"
        else if val > 0 then "SO lebih banyak daripada perhitungan stock seharusnya"
        else "Stok Sesuai Perhitungan",

    IndText = (
        val as number, soNow as number, soPrev as number,
        masuk as number, keluar as number, bom as number,
        waste as number, susut as number, trial as number,
        medWst as number, medBom as number, medSusut as number,
        medTrial as number, medKeluar as number, isDeviasi as logical
    ) as text =>
        let
            wst = Number.Abs(waste) + Number.Abs(susut) + Number.Abs(trial),
            sisa = val + wst,
            Fmt = (x as number) as text => Number.ToText(Number.Round(Number.Abs(x), 2), "#,##0.##"),
            wasteLow = medWst > 0 and Number.Abs(waste) < 0.5 * medWst,
            susutLow = medSusut > 0 and Number.Abs(susut) < 0.5 * medSusut,
            trialLow = medTrial > 0 and Number.Abs(trial) < 0.5 * medTrial,
            keluarBias = medKeluar > 0 and keluar < 0.5 * medKeluar,
            bomHabit = medBom > 0 and bom = 0,
            bmGhost = masuk > 0 and (keluar + bom) < 0.25 * masuk and val < 0 and Number.Abs(val) > 0.5 * masuk,
            BmGhostText = "Barang Masuk " & Fmt(masuk) & " tidak terlihat di sheet input so harian (stok sekarang " & Fmt(soNow) & ") — kemungkinan salah satuan atau barang belum diterima. Cek INPUT BARANG MASUK tanggal ini."
        in
            if soNow > soPrev and masuk = 0 then
                "Stok naik dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tetapi tidak ada input Barang Masuk — kemungkinan BM belum diinput. Lengkapi INPUT BARANG MASUK tanggal ini."
            else if soNow = soPrev and bom > 0 and masuk = 0 then
                "Angka SO persis sama dengan kemarin (" & Fmt(soNow) & ") padahal ada pemakaian " & Fmt(bom) & " — kemungkinan SO hanya di-copy. Hitung ulang SO di INPUT SO HARIAN."
            else if soNow < soPrev and keluar = 0 and bom = 0 then
                (if masuk > 0 then
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " padahal ada Barang Masuk " & Fmt(masuk) & " dan tidak ada pemakaian tercatat — kemungkinan Barang Keluar atau Waste belum diinput, atau BM dobel. Cek INPUT BARANG KELUAR, lalu INPUT BARANG MASUK."
                else if bomHabit then
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tanpa pemakaian tercatat — padahal biasanya terpakai sekitar " & Fmt(medBom) & " per hari. Kemungkinan penjualan belum tercatat. Cek sheet PENJUALAN, lalu INPUT BARANG KELUAR."
                else if keluarBias then
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tanpa pemakaian tercatat — padahal biasanya ada Barang Keluar sekitar " & Fmt(medKeluar) & " per hari. Kemungkinan retur/mutasi belum diinput. Cek INPUT BARANG KELUAR tanggal ini."
                else if susutLow then
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tanpa pemakaian tercatat — padahal biasanya susut sekitar " & Fmt(medSusut) & " per hari. Kemungkinan SUSUT belum diinput. Cek INPUT SUSUT tanggal ini."
                else if trialLow then
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tanpa pemakaian tercatat — padahal biasanya terpakai trial sekitar " & Fmt(medTrial) & " per hari. Kemungkinan TRIAL belum diinput. Cek INPUT TRIAL BAHAN tanggal ini."
                else
                    "Stok turun dari " & Fmt(soPrev) & " menjadi " & Fmt(soNow) & " tanpa pemakaian tercatat — kemungkinan Barang Keluar, Waste, Susut, atau Trial belum diinput. Cek INPUT BARANG KELUAR, WASTE, SUSUT, TRIAL tanggal ini.")
            else if isDeviasi and val < 0 and wst > 0 then
                (if Number.Abs(sisa) < 0.01 then
                    "Sudah jelas: selisih " & Fmt(val) & " disebabkan Waste+Susut+Trial " & Fmt(wst) & " — bukan salah input. Tidak perlu dicari lagi."
                else if sisa > 0 then
                    "Waste+Susut+Trial tercatat " & Fmt(wst) & ", lebih besar dari selisih " & Fmt(val) & " — kemungkinan penimbangan waste ikut kemasan atau input kebesaran. Cek ulang penimbangan (gunakan berat bersih)."
                else if bmGhost then
                    BmGhostText
                else if wasteLow then
                    "Kemungkinan WASTE belum lengkap: hari ini hanya " & Fmt(waste) & " padahal biasanya sekitar " & Fmt(medWst) & " per hari. Lengkapi INPUT WASTE dulu — sisa " & Fmt(sisa) & " baru dicari kalau waste sudah benar."
                else if susutLow then
                    "Kemungkinan SUSUT belum lengkap: hari ini hanya " & Fmt(susut) & " padahal biasanya sekitar " & Fmt(medSusut) & " per hari. Lengkapi INPUT SUSUT dulu — sisa " & Fmt(sisa) & " baru dicari kalau susut sudah benar."
                else if trialLow then
                    "Kemungkinan TRIAL belum lengkap: hari ini hanya " & Fmt(trial) & " padahal biasanya sekitar " & Fmt(medTrial) & " per hari. Lengkapi INPUT TRIAL BAHAN dulu — sisa " & Fmt(sisa) & " baru dicari kalau trial sudah benar."
                else
                    "Selisih " & Fmt(val) & " baru terjawab sebagian oleh Waste+Susut+Trial " & Fmt(wst) & " — masih ada " & Fmt(sisa) & " yang belum jelas. Cek INPUT BARANG KELUAR dan sheet PENJUALAN tanggal ini.")
            else if val <> 0 and Number.Abs(val) < 0.25 then
                "Selisih sangat kecil (" & Fmt(val) & ") — kemungkinan pembulatan takaran. Tidak perlu ditindak."
            else if val > 0 then
                "Stok fisik lebih " & Fmt(val) & " dari hitungan — kemungkinan BM belum diinput atau Barang Keluar/penjualan tercatat dobel. Cek INPUT BARANG MASUK dulu, lalu INPUT BARANG KELUAR."
            else if val < 0 then
                (if bmGhost then
                    BmGhostText
                else if wasteLow then
                    (if isDeviasi then
                        "Kemungkinan WASTE belum diinput: stok kurang " & Fmt(val) & " dan waste hari ini " & Fmt(waste) & " padahal biasanya sekitar " & Fmt(medWst) & " per hari. Cek INPUT WASTE tanggal ini."
                    else
                        "Kemungkinan WASTE belum diinput: loss " & Fmt(val) & " belum terjelaskan dan waste hari ini " & Fmt(waste) & " padahal biasanya sekitar " & Fmt(medWst) & " per hari. Cek INPUT WASTE tanggal ini.")
                else if susutLow then
                    (if isDeviasi then
                        "Kemungkinan SUSUT belum diinput: stok kurang " & Fmt(val) & " dan susut hari ini " & Fmt(susut) & " padahal biasanya sekitar " & Fmt(medSusut) & " per hari. Cek INPUT SUSUT tanggal ini."
                    else
                        "Kemungkinan SUSUT belum diinput: loss " & Fmt(val) & " belum terjelaskan dan susut hari ini " & Fmt(susut) & " padahal biasanya sekitar " & Fmt(medSusut) & " per hari. Cek INPUT SUSUT tanggal ini.")
                else if trialLow then
                    (if isDeviasi then
                        "Kemungkinan TRIAL belum diinput: stok kurang " & Fmt(val) & " dan trial hari ini " & Fmt(trial) & " padahal biasanya sekitar " & Fmt(medTrial) & " per hari. Cek INPUT TRIAL BAHAN tanggal ini."
                    else
                        "Kemungkinan TRIAL belum diinput: loss " & Fmt(val) & " belum terjelaskan dan trial hari ini " & Fmt(trial) & " padahal biasanya sekitar " & Fmt(medTrial) & " per hari. Cek INPUT TRIAL BAHAN tanggal ini.")
                else if isDeviasi then
                    "Stok fisik kurang " & Fmt(val) & " dari hitungan — kemungkinan Barang Keluar atau penjualan belum tercatat, atau waste/susut/trial belum diinput. Cek INPUT BARANG KELUAR dan PENJUALAN, lalu WASTE/SUSUT/TRIAL."
                else
                    "Loss " & Fmt(val) & " belum terjelaskan — kemungkinan Barang Keluar atau penjualan belum tercatat. Cek INPUT BARANG KELUAR dan sheet PENJUALAN tanggal ini.")
            else
                "Sesuai — tidak ada masalah.",

    #"Stok Seharusnya" =
        let
            Grouped = Table.Group(
                #"Pivoted Column",
                {"NAMA BARANG"},
                {
                    {
                        "Data",
                        (t) =>
                            let
                                SortedT = Table.Sort(t, {{"Attribute", Order.Ascending}}),
                                BufferedT = Table.Buffer(SortedT),
                                RowCount = Table.RowCount(BufferedT),
                                n = RowCount,

                                GetListSafe = (col as text) as list =>
                                    if Table.HasColumns(BufferedT, col)
                                    then List.Transform(Table.Column(BufferedT, col), each if _ = null then 0 else _)
                                    else List.Repeat({0}, n),

                                SOList = GetListSafe("SO"),
                                AwalList = GetListSafe("STOCK AWAL"),
                                MasukList = GetListSafe("BARANG MASUK"),
                                KeluarList = GetListSafe("BARANG KELUAR"),
                                BOMList = GetListSafe("BOM"),
                                WasteList = GetListSafe("WASTE"),
                                SusutList = GetListSafe("SUSUT"),
                                TrialList = GetListSafe("TRIAL"),
                                MedWstHabit =
                                    let PosWasteDays = List.Select(WasteList, each _ > 0)
                                    in if List.Count(PosWasteDays) >= 5 then List.Median(PosWasteDays) else 0,
                                MedBomHabit =
                                    let PosBomDays = List.Select(BOMList, each _ > 0)
                                    in if List.Count(PosBomDays) >= 5 then List.Median(PosBomDays) else 0,
                                MedSusutHabit =
                                    let PosSusutDays = List.Select(SusutList, each _ > 0)
                                    in if List.Count(PosSusutDays) >= 5 then List.Median(PosSusutDays) else 0,
                                MedTrialHabit =
                                    let PosTrialDays = List.Select(TrialList, each _ > 0)
                                    in if List.Count(PosTrialDays) >= 5 then List.Median(PosTrialDays) else 0,
                                MedKeluarHabit =
                                    let PosKeluarDays = List.Select(KeluarList, each _ > 0)
                                    in if List.Count(PosKeluarDays) >= 5 then List.Median(PosKeluarDays) else 0,

                                StockAwal1 = if List.IsEmpty(AwalList) then 0 else AwalList{0},
                                SOKemarinList = List.FirstN({StockAwal1} & SOList, n),

                                StokList = List.Transform(
                                    List.Numbers(0, n),
                                    each SOKemarinList{_} + MasukList{_} - KeluarList{_} - BOMList{_}
                                ),

                        
                                ComList = List.Transform(
                                    List.Numbers(0, n),
                                    each SOKemarinList{_} + MasukList{_} - KeluarList{_} - SOList{_}
                                ),

                                DevList = List.Transform(
                                    List.Numbers(0, n),
                                    each SOList{_} - StokList{_}
                                ),
                                WasteNegList = List.Transform(WasteList, each - Number.Abs(_)),
                                SusutNegList = List.Transform(SusutList, each - Number.Abs(_)),
                                TrialNegList = List.Transform(TrialList, each - Number.Abs(_)),
                                LossList = List.Transform(
                                    List.Numbers(0, n),
                                    each DevList{_} - WasteNegList{_} - SusutNegList{_} - TrialNegList{_}
                                ),

                            
                                Days = List.Numbers(0, n),
                                WstList = List.Transform(
                                    Days,
                                    each Number.Abs(WasteList{_}) + Number.Abs(SusutList{_}) + Number.Abs(TrialList{_})
                                ),
                                KetDevList = List.Transform(DevList, KetText),
                                KetLossList = List.Transform(
                                    LossList,
                                    each if _ < 0 then "Loss tak terjelaskan setelah dikurangi Waste, Susut, dan Trial"
                                        else if _ > 0 then "Surplus tak terjelaskan setelah dikurangi Waste, Susut, dan Trial"
                                        else "Tidak ada Loss/Surplus tak terjelaskan"
                                ),
                                IndDevList = List.Transform(
                                    Days,
                                    each IndText(
                                        DevList{_}, SOList{_}, SOKemarinList{_},
                                        MasukList{_}, KeluarList{_}, BOMList{_},
                                        WasteList{_}, SusutList{_}, TrialList{_},
                                        MedWstHabit, MedBomHabit, MedSusutHabit,
                                        MedTrialHabit, MedKeluarHabit, true
                                    )
                                ),
                                IndLossList = List.Transform(
                                    Days,
                                    each IndText(
                                        LossList{_}, SOList{_}, SOKemarinList{_},
                                        MasukList{_}, KeluarList{_}, BOMList{_},
                                        WasteList{_}, SusutList{_}, TrialList{_},
                                        MedWstHabit, MedBomHabit, MedSusutHabit,
                                        MedTrialHabit, MedKeluarHabit, false
                                    )
                                ),
                                IndComList = List.Transform(
                                    ComList,
                                    each if _ < 0 then
                                        "Pemakaian (COM) tercatat " & Number.ToText(Number.Round(_, 2), "#,##0.##") & " (negatif) — tidak masuk akal. Kemungkinan BM belum diinput atau SO kelebihan hitung. Cek INPUT BARANG MASUK dan INPUT SO HARIAN tanggal ini."
                                    else
                                        "-"
                                ),

                                DashList = List.Repeat({"-"}, n),
                                KategoriList = List.Buffer(Table.Column(BufferedT, "KATEGORI")),
                                NamaList = List.Buffer(Table.Column(BufferedT, "NAMA BARANG")),
                                SatuanList = List.Buffer(Table.Column(BufferedT, "SATUAN")),
                                AttrList = List.Buffer(Table.Column(BufferedT, "Attribute")),

                                AnalysisTable = Table.FromColumns(
                                    {
                                        List.Repeat(KategoriList, 6),
                                        List.Repeat(NamaList, 6),
                                        List.Combine(List.Transform(JenisMetrics, each List.Repeat({_}, n))),
                                        List.Repeat(SatuanList, 6),
                                        List.Repeat(AttrList, 6),
                                        List.Repeat({null}, 6 * n),
                                        List.Combine({DevList, WasteNegList, SusutNegList, TrialNegList, LossList, ComList}),
                                        List.Repeat({null}, 6 * n),
                                        List.Combine({KetDevList, DashList, DashList, DashList, KetLossList, DashList}),
                                        List.Combine({IndDevList, DashList, DashList, DashList, IndLossList, IndComList})
                                    },
                                    ColNames
                                ),

                      
                                CtxLists = {SOKemarinList, MasukList, KeluarList, BOMList, StokList, SOList, AwalList, WasteList, SusutList, TrialList},
                                CtxDayMajor = List.Combine(
                                    List.Transform(Days, (d) => List.Transform(CtxLists, (cl) => cl{d}))
                                ),
                                KatPattern = List.Combine(List.Transform(KategoriList, each List.Repeat({_}, 10))),
                                SatPattern = List.Combine(List.Transform(SatuanList, each List.Repeat({_}, 10))),
                                AttrPattern = List.Combine(List.Transform(AttrList, each List.Repeat({_}, 10))),

                                ContextTable = Table.FromColumns(
                                    {
                                        List.Repeat(KatPattern, 6),
                                        List.Repeat(NamaList, 60),
                                        List.Combine(List.Transform(JenisMetrics, each List.Repeat({_}, 10 * n))),
                                        List.Repeat(SatPattern, 6),
                                        List.Repeat(AttrPattern, 6),
                                        List.Repeat(CtxLabels, 6 * n),
                                        List.Repeat({null}, 60 * n),
                                        List.Repeat(CtxDayMajor, 6),
                                        List.Repeat({"-"}, 60 * n),
                                        List.Repeat({"-"}, 60 * n)
                                    },
                                    ColNames
                                ),

                                Output = Table.Combine({AnalysisTable, ContextTable})
                            in
                                Output
                    }
                }
            ),
            Result = Table.Combine(Grouped[Data])
        in
            Result,

 
    Typed = Table.TransformColumnTypes(
        #"Stok Seharusnya",
        {
            {"KATEGORI", type text},
            {"NAMA BARANG", type text},
            {"JENIS", type text},
            {"SATUAN", type text},
            {"Attribute", Int64.Type},
            {"METRIK", type text},
            {"Value", type number},
            {"Rincian", type number},
            {"Keterangan", type text},
            {"Indikasi", type text}
        }
    ),

    // ===== v13.1->v13.2: 4 kolom tambahan utk kartu drill-through CEK DEVIASI =====
    // 8 kolom lama dipertahankan (KATEGORI/NAMA BARANG/JENIS/SATUAN/Attribute/
    // METRIK/Value/Rincian) supaya pivot cache & measure [Sum of Value 2]/
    // [Akumulasi] tidak berubah. Keterangan & Indikasi lama DIHAPUS karena
    // bentrok nama case-insensitive dengan KETERANGAN & INDIKASI (lihat bawah).
    // TANGGAL = salinan [Attribute] (tanggal SO)
    WithTanggal = Table.AddColumn(Typed, "TANGGAL", each [Attribute], Int64.Type),
    // KETERANGAN = label komponen ([METRIK]) utk baris konteks; kalimat arah ([Keterangan]) utk baris analisa
    WithKeterangan = Table.AddColumn(
        WithTanggal,
        "KETERANGAN",
        each if [METRIK] <> null then [METRIK] else [Keterangan],
        type text
    ),
    // NILAI = nilai analisa ([Value]) utk baris analisa; nilai konteks ([Rincian]) utk baris konteks
    WithNilai = Table.AddColumn(
        WithKeterangan,
        "NILAI",
        each if [Value] <> null then [Value] else [Rincian],
        type number
    ),
    // INDIKASI = salinan [Indikasi]
    WithIndikasi = Table.AddColumn(WithNilai, "INDIKASI", each [Indikasi], type text),

    // ===== v13.2: buang 2 kolom lama yang BENTROK NAMA (case-insensitive) =====
    // Fix error refresh v13.1: "Duplicate column 'Keterangan' in the rowset" —
    // data model menolak pasangan Keterangan+KETERANGAN dan Indikasi+INDIKASI.
    // Isi keduanya sudah terbawa utuh oleh kolom baru KETERANGAN & INDIKASI,
    // jadi kolom lamanya dihapus dari output query.
    // Attribute/METRIK/Value/Rincian TETAP ada (dipakai pivot cache & measure).
    Final = Table.RemoveColumns(WithIndikasi, {"Keterangan", "Indikasi"})
in
    Final;
