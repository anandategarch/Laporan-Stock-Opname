section Section1;

shared #"IPT_Trial Bahan" = let
    Result =
        fnProcessLinkLookup(
            #"STG_Trial Bahan_Unpivot",
            SRC_AllSources[MappingSusut],
            "TRIAL",
            "TRIAL BAHAN"
        ),
    #"Added Custom" = Table.AddColumn(Result, "KETERANGAN", each "TRIAL")
in
    #"Added Custom";

shared #"IPT_Waste Bahan dan Packaging" = let
    BufferedUnpivot = Table.Buffer(STG_WasteBnP_Unpivot),

    //======================================================
    // 1. BASE
    //======================================================
    // 🔥 FIX: Table.ReplaceValue native (sebelumnya Table.TransformColumns dengan lambda)
    SafeKonversi = Table.ReplaceValue(
        BufferedUnpivot,
        null,
        0,
        Replacer.ReplaceValue,
        {"KONVERSI"}
    ),

    CalcBase = Table.AddColumn(
        SafeKonversi,
        "Value",
        each [Qty] * [KONVERSI],
        type number
    ),

    BaseValues = Table.SelectColumns(
        CalcBase,
        {
            "NAMA BARANG",
            "KETERANGAN",
            "PENYEBAB TERJADINYA WASTE",
            "Attribute",
            "Value"
        },
        MissingField.Ignore
    ),

    BaseFiltered = Table.SelectRows(
        BaseValues,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    //======================================================
    // 2. TOTAL QTY PER PENYEBAB (satu-satunya Group)
    //======================================================
    TotalPenyebabAll = Table.Group(
        BufferedUnpivot,
        {"PENYEBAB TERJADINYA WASTE", "Attribute"},
        {
            {"TotalQty", each List.Sum([Qty]), type number}
        }
    ),

    ValidTotalPenyebab = Table.SelectRows(
        TotalPenyebabAll,
        each [PENYEBAB TERJADINYA WASTE] <> null
            and [PENYEBAB TERJADINYA WASTE] <> ""
    ),

    //======================================================
    // 3. MAPPING
    //======================================================
    Mapping = Table.TransformColumnTypes(
        SRC_AllSources[MappingWasteBnP],
        {
            {"NAMA BARANG", type text},
            {"LINK BARANG", type text},
            {"KONVERSI", type number},
            {"KETERANGAN", type text},
            {"PENYEBAB TERJADINYA WASTE", type text}
        }
    ),

    ValidMapping = Table.Buffer(
        Table.SelectRows(
            Mapping,
            each [LINK BARANG] <> null
                and [LINK BARANG] <> ""
                and [LINK BARANG] <> "0"
        )
    ),

    //======================================================
    // 4. LINK CONTRIBUTION
    //======================================================
    JoinedMapping = Table.NestedJoin(
        ValidMapping,
        {"LINK BARANG"},
        ValidTotalPenyebab,
        {"PENYEBAB TERJADINYA WASTE"},
        "MapData",
        JoinKind.Inner
    ),

    ExpandedMapping = Table.ExpandTableColumn(
        JoinedMapping,
        "MapData",
        {"Attribute", "TotalQty"},
        {"Attribute", "TotalQty"}
    ),

    // 🔥 FIX: Table.ReplaceValue native dengan default 1 (untuk link path)
    //    Sebelumnya: Table.AddColumn dengan inline if [KONVERSI] = null then 1 else [KONVERSI]
    SafeMapKonversi = Table.ReplaceValue(
        ExpandedMapping,
        null,
        1,
        Replacer.ReplaceValue,
        {"KONVERSI"}
    ),

    CalcLink = Table.AddColumn(
        SafeMapKonversi,
        "Value",
        each [TotalQty] * [KONVERSI],
        type number
    ),

    LinkValues = Table.SelectColumns(
        CalcLink,
        {
            "NAMA BARANG",
            "KETERANGAN",
            "PENYEBAB TERJADINYA WASTE",
            "Attribute",
            "Value"
        },
        MissingField.Ignore
    ),

    LinkFiltered = Table.SelectRows(
        LinkValues,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    //======================================================
    // 5. COMBINE TANPA GROUP FINAL
    //======================================================
    CombinedValues = Table.Combine({BaseFiltered, LinkFiltered}),

    AddJenis = Table.AddColumn(
        CombinedValues,
        "JENIS",
        each "WASTE",
        type text
    ),

    AddSource = Table.AddColumn(
        AddJenis,
        "SOURCE DATA",
        each "WASTE BAHAN DAN PACKAGING",
        type text
    ),

    TypedAttr = Table.TransformColumnTypes(
        AddSource,
        {{"Attribute", Int64.Type}}
    )

in
    TypedAttr;

shared #"IPT_Input SO Harian" = let
    Result =
        fnProcessSOHarian(
            #"STG_Input SO Harian_Unpivot",
            SRC_AllSources[MappingSO],
            "SO",
            "INPUT SO HARIAN"
        ),
    #"Added Custom" = Table.AddColumn(Result, "KETERANGAN", each "SO")
in
    #"Added Custom";

shared #"IPT_Input Barang Masuk" = let
    Result =
        fnProcessSOHarian(
            #"STG_Input Barang Masuk_Unpivot",
            SRC_AllSources[MappingSO],
            "BARANG MASUK",
            "INPUT BARANG MASUK"
        ),
    #"Added Custom" = Table.AddColumn(Result, "KETERANGAN", each "BARANG MASUK")
in
    #"Added Custom";

shared #"IPT_Input Barang Keluar" = let
    Result =
        fnProcessSOHarian(
            #"STG_Input Barang Keluar_Unpivot",
            SRC_AllSources[MappingSO],
            "BARANG KELUAR",
            "INPUT BARANG KELUAR"
        ),
    #"Added Custom" = Table.AddColumn(Result, "KETERANGAN", each "BARANG KELUAR")
in
    #"Added Custom";

shared #"IPT_Stock Awal" = let

    Source =
        Excel.CurrentWorkbook(){[Name="IPT_STOCK_AWAL"]}[Content],

    // Tangkap Excel Error seperti #N/A, #VALUE!, #DIV/0!, dll
    SafeSource =
        Table.ReplaceErrorValues(
            Source,
            List.Transform(
                Table.ColumnNames(Source),
                each {_, null}
            )
        ),

    Header =
        fnHeaderStockAwal(),

    RenameHeader =
        Table.RenameColumns(
            SafeSource,
            List.Zip({
                List.FirstN(
                    Table.ColumnNames(SafeSource),
                    List.Count(Header)
                ),
                Header
            }),
            MissingField.Ignore
        ),

    #"Selected Columns" =
        Table.SelectColumns(
            RenameHeader,
            {"NAMA BARANG", "STOK AWAL"},
            MissingField.UseNull
        ),

    //======================================================
    // NAMA BARANG
    // Error / null → ""
    //======================================================
    #"Safe Nama Barang" =
        Table.TransformColumns(
            #"Selected Columns",
            {
                {
                    "NAMA BARANG",
                    each
                        try
                            if _ = null then
                                ""
                            else
                                Text.From(_)
                        otherwise
                            "",
                    type text
                }
            }
        ),

    //======================================================
    // STOK AWAL
    // HANYA NUMBER ASLI → DIPERTAHANKAN
    // SELAIN ITU → 0
    //======================================================
    #"Safe Stok Awal" =
        Table.TransformColumns(
            #"Safe Nama Barang",
            {
                {
                    "STOK AWAL",
                    each
                        if Value.Is(_, type number) then
                            _
                        else
                            0,
                    type number
                }
            }
        ),

    #"Renamed Value" =
        Table.RenameColumns(
            #"Safe Stok Awal",
            {{"STOK AWAL", "Value"}}
        ),

    #"Added Attribute" =
        Table.AddColumn(
            #"Renamed Value",
            "Attribute",
            each "1",
            type text
        ),

    #"Added Source Data" =
        Table.AddColumn(
            #"Added Attribute",
            "SOURCE DATA",
            each "STOCK AWAL",
            type text
        ),

    #"Added Jenis" =
        Table.AddColumn(
            #"Added Source Data",
            "JENIS",
            each "STOCK AWAL",
            type text
        ),

    #"Final Columns" =
        Table.SelectColumns(
            #"Added Jenis",
            {
                "NAMA BARANG",
                "Attribute",
                "Value",
                "SOURCE DATA",
                "JENIS"
            }
        ),
    #"Added Custom" = Table.AddColumn(#"Final Columns", "KETERANGAN", each "STOK AWAL")

in
    #"Added Custom";

shared #"RFC_Nama Item Stock Awal" = let
 Source = SRC_AllSources[NamaItem_StockAwal]
in
    Source;

shared #"RFC_Nama Item dan Konversi SO Harian" = let
 Source = SRC_AllSources[NamaItem_SOHarian]
in
    Source;

shared #"RFC_Nama Item dan Konversi Barang Masuk" = let
 Source = SRC_AllSources[NamaItem_BarangMasuk]
in
    Source;

shared #"RFC_Nama Item dan Konversi Barang Keluar" = let
 Source = SRC_AllSources[NamaItem_BarangKeluar]
in
 Source;

shared IPT_Susut = let
    Result =
        fnProcessLinkLookup(
            STG_Susut_Unpivot,
            SRC_AllSources[MappingSusut],
            "SUSUT",
            "SUSUT"
        ),

    Appended = Table.Combine({Result, SRC_AllSources[SusutCabe]}),
    #"Added Custom" = Table.AddColumn(Appended, "KETERANGAN", each "SUSUT")

in
    #"Added Custom";

shared #"RFC_Database Menu Promix 00" = let
 Source = SRC_AllSources[Menu_Promix00]
in
    Source;

shared #"RFC_Database Menu Promix 04" = let
    Source = SRC_AllSources[Menu_Promix04]
in
    Source;

shared #"RFC_Database Menu Waste Handling Dine IN" = let
    Source = SRC_AllSources[Menu_WasteHandling]
in
    Source;

shared #"RFC_Database Menu Waste Cancel Nota" = let
    Source = SRC_AllSources[Menu_WasteCN]
in
    Source;

shared #"RFC_Database Menu Trial Porsi" = let
    Source = SRC_AllSources[Menu_TrialPorsi]
in
    Source;

shared #"Raw Rekap Mentah" = let
    Source = Table.Combine({
        // === 1. STG_AllBreakdown (gabungan 5 breakdown: Promix00, Promix04,
        //        CancelNota, TrialPorsi, WasteHandling) ===
        STG_AllBreakdown,

        // === 2. IPT_Waste Bahan dan Packaging ===
        #"IPT_Waste Bahan dan Packaging",

        // === 3. IPT_Trial Bahan ===
        #"IPT_Trial Bahan",

        // === 4. IPT_Susut ===
        IPT_Susut,

        // === 5. IPT_Input SO Harian ===
        #"IPT_Input SO Harian",

        // === 6. IPT_Input Barang Masuk ===
        #"IPT_Input Barang Masuk",

        // === 7. IPT_Input Barang Keluar ===
        #"IPT_Input Barang Keluar",

        // === 8. IPT_Stock Awal ===
        #"IPT_Stock Awal"
    }),

    MainCols = {
        "NAMA BARANG", "Attribute", "Value", "SOURCE DATA", "JENIS",
        "KETERANGAN", "PENYEBAB TERJADINYA WASTE"
    },

    SelectedBaseColumns =
        Table.SelectColumns(Source, MainCols, MissingField.Ignore),

    ChangedType =
        Table.TransformColumnTypes(
            SelectedBaseColumns,
            {
                {"Attribute", Int64.Type},
                {"Value", type number},
                {"KETERANGAN", type text}
            }
        ),
    // 🔥 FIX P0-4: Pindahkan filter KUAH BAKSO SEBELUM join.
    //    Mengurangi baris yang perlu di-join dengan Kategori.
    FilteredKUAHBAKSO =
        Table.SelectRows(ChangedType, each [NAMA BARANG] <> "KUAH BAKSO"),

    // Ambil Kategori dari SRC_AllSources (sudah di-buffer)
    KategoriLookup =
        Table.SelectColumns(
            SRC_AllSources[Kategori],
            {"NAMA BARANG", "KATEGORI", "STATUS", "SATUAN"},
            MissingField.Ignore
        ),

    MergedQueries =
        Table.NestedJoin(
            FilteredKUAHBAKSO, {"NAMA BARANG"},
            KategoriLookup,    {"NAMA BARANG"},
            "Kategori_Lookup",
            JoinKind.LeftOuter
        ),

    ColsToExpand = {"KATEGORI", "STATUS", "SATUAN"},

    ExpandedKategori =
        Table.ExpandTableColumn(
            MergedQueries, "Kategori_Lookup",
            ColsToExpand, ColsToExpand
        ),

    Buffered = Table.Buffer(ExpandedKategori)
in
    Buffered;

shared #"Raw Rekap Mentah [FINAL]" = let
    Source = #"Raw Rekap Mentah",
    Reordered = Table.ReorderColumns(Source, {"KATEGORI", "SOURCE DATA", "JENIS", "STATUS", "NAMA BARANG", "KETERANGAN", "PENYEBAB TERJADINYA WASTE", "SATUAN", "Attribute", "Value"}),
    TypedAttr = Table.TransformColumnTypes(Reordered, {{"Attribute", type text}}, "en-ID"),
    BufferedForPivot = Table.Buffer(TypedAttr),
    DistinctDays = List.Transform({1..31}, Text.From),
    Pivoted = Table.Pivot(BufferedForPivot, DistinctDays, "Attribute", "Value", List.Sum),
    Replaced = Table.ReplaceValue(Pivoted, null, 0, Replacer.ReplaceValue, List.Transform({1..31}, Text.From))
in
    Replaced
;

shared F_Deviasi = let
    // =============================================================
    // TABEL FAKTA UNTUK DATA MODEL (pivot CEK DEVIASI & AKUMULASI).
    //
    // v9 — EMISI LONG VERTIKAL "66 BARIS PER ITEM-HARI" + INDIKASI v9.
    // Skema berubah dari 18 KOLOM (v8) menjadi 10 KOLOM long vertikal:
    //   KATEGORI | NAMA BARANG | JENIS | SATUAN | Attribute |
    //   METRIK | Value | RINCIAN | Keterangan | Indikasi
    // Setiap (item, hari, JENIS) kini diwakili 11 BARIS:
    //   1  baris ANALISIS : METRIK=null, Value=nilai metrik, RINCIAN=null
    //   10 baris KONTEKS  : METRIK=label konteks, Value=null,
    //                       RINCIAN=nilai konteks (urut: SO_KEMARIN,
    //                       BARANG MASUK, BARANG KELUAR, BOM,
    //                       STOK SEHARUSNYA, SO, STOCK AWAL, WASTE,
    //                       SUSUT, TRIAL)
    // Total baris 18.972 -> 208.692 (3.162 item-hari x 66).
    //
    // PARITAS ANGKA 100% (tervalidasi simulasi + validator v9):
    //   - Pivot CEK DEVIASI HARIAN (ROWS KATEGORI>NAMA BARANG>JENIS>
    //     SATUAN, COLUMNS Attribute, VALUES Sum of Value): baris
    //     konteks bernilai Value=null -> diabaikan SUM -> angka sel
    //     PERSIS v8 (18.972/18.972 paritas).
    //   - [Akumulasi] (running total SUM(Value)): paritas 18.972/18.972.
    //   - Double-click sel pivot kini menampilkan KARTU DRILL 11 BARIS
    //     KE BAWAH (1 hasil + 10 rincian konteks) — sebelumnya (v8):
    //     1 baris x 18 kolom ke samping.
    //
    // INDIKASI v10 — kode ringkas + dugaan penyebab + tempat cek
    // pertama, SELARAS Modul Panduan Stock Opname (Bab 2.4 rumus inti,
    // Tabel 8 arah dampak, Tabel 17 pola deviasi, 34 Kasus Bab 8, dan
    // contoh analisa Bab 9.2). Format: "KODE | pola — dugaan penyebab
    // (rujukan Kasus modul) | Cek pertama: SHEET". Satu teks PERSIS per
    // kode (deterministik) sehingga tetap mudah difilter/di-group.
    //   R1+cek   : SO naik tapi Barang Masuk = 0 — Kasus 1, 9, 14-17
    //   R2       : SO tidak berkurang meski ada BOM (indikasi copy-paste
    //              SO) — terkait Kasus 9
    //   R3       : SO turun, Barang Keluar & BOM = 0 — Kasus 3, 7, 19,
    //              22, 23, 26, 27, 10
    //   R3+BM    : R3 tapi ada Barang Masuk — tambah Kasus 2, 5
    //   WST-penuh / WST-sebagian / WST-lebih : deviasi negatif dijelaskan
    //              Waste+Susut+Trial (penuh / sebagian / W-S-T lebih
    //              besar dari deviasi) — hanya 1.DEVIASI; sisa loss tak
    //              terjelaskan = baris 5.LOSS/SURPLUS (Bab 9.2 modul)
    //   NOISE    : |nilai| < 0,25 (pembulatan takaran, abaikan)
    //   R4+ / R5-: deviasi/loss positif / negatif tanpa pola khusus —
    //              dugaan lengkap Tabel 8 + Tabel 17 modul; pada baris
    //              5.LOSS/SURPLUS waste/susut/trial SUDAH diperhitungkan
    //              (Loss/Surplus = Deviasi - W - S - T, Bab 2.4)
    //   R0       : nol persis (stok sesuai)
    //   COM<0-flag : pemakaian (COM) negatif — hitungan tak masuk akal
    // Revisi vs v9: teks diperluas (kode tetap di depan); Keterangan
    // baris 5.LOSS/SURPLUS kini khusus ("Loss/Surplus tak terjelaskan
    // setelah dikurangi Waste, Susut, dan Trial" — Tabel 6 modul).
    //
    // EMISI FAST (metric-major, simulasi_fast_v9): SEMUA list dihitung
    // SEKALI per grup item (single-pass Table.Group — pola v7 utuh),
    // lalu baris dirakit dengan operasi list C-level
    // (List.Repeat/List.Combine) — 66x lebih sedikit closure per
    // elemen dibanding desain interleaved per-hari. Nilai konteks
    // (CtxPerDay) dihitung 1x per grup lalu disalin ke 6 blok JENIS.
    //
    // Riwayat: v7 = COM sbg baris JENIS + single-pass 6 metrik;
    // v8 = re-base ke "Sampel Baru.xlsx" (basis M produksi user,
    // 45 query, periode Sep-2026) — logika verbatim v7. Perbaikan
    // disengaja sejak v2: baris Attribute=null dibuang SEBELUM
    // dihitung -> SO_KEMARIN hari-1 = STOCK AWAL (bug lama 9 item
    // hari-1 terbetulkan — lihat LAPORAN-VALIDASI.md).
    // Query lama yang digantikan: "RFC_Rekap Mentah [CEK DEVIASI]
    // Raw" + "RFC_Rekap Mentah [CEK DEVIASI] Akumulasi" +
    // "Raw Rekap Mentah [FINAL] PIVOT HASIL SO" -> F_Deviasi / F_HasilSO.
    // Load: Only Create Connection + Add to Data Model.
    // =============================================================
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
    // Table.Pivot memerlukan enumerasi ganda tabel upstream — buffer
    // menjamin rantai "Raw Rekap Mentah" hanya dievaluasi 1x per refresh.
    #"Buffered Input" = Table.Buffer(#"Removed Columns"),
    #"Pivoted Column" = Table.Pivot(
        #"Buffered Input",
        List.Distinct(#"Buffered Input"[JENIS]),
        "JENIS",
        "Value",
        List.Sum
    ),

    // 🔥 v9 EMISI SINGLE-PASS: per grup item, 6 metrik + Keterangan +
    // Indikasi + 10 nilai konteks dihitung sbg LIST (null-safe,
    // GetListSafe), lalu blok analisis (6n baris) & konteks (60n baris)
    // dirakit dgn List.Repeat/List.Combine murni C-level.
    #"Emisi 66 Baris" =
        let
            Grouped = Table.Group(
                #"Pivoted Column",
                {"NAMA BARANG"},
                {
                    {
                        "Data",
                        (t) =>
                            let
                                // Attribute sudah Int64 (di-typed di Raw
                                // Rekap Mentah; null sudah difilter).
                                SortedT = Table.Sort(t, {{"Attribute", Order.Ascending}}),
                                BufferedT = Table.Buffer(SortedT),
                                RowCount = Table.RowCount(BufferedT),

                                GetListSafe = (col as text) as list =>
                                    if Table.HasColumns(BufferedT, col)
                                    then List.Transform(Table.Column(BufferedT, col), each if _ = null then 0 else _)
                                    else List.Repeat({0}, RowCount),

                                SOList = GetListSafe("SO"),
                                AwalList = GetListSafe("STOCK AWAL"),
                                MasukList = GetListSafe("BARANG MASUK"),
                                KeluarList = GetListSafe("BARANG KELUAR"),
                                BOMList = GetListSafe("BOM"),
                                WasteList = GetListSafe("WASTE"),
                                SusutList = GetListSafe("SUSUT"),
                                TrialList = GetListSafe("TRIAL"),
                                KatList = Table.Column(BufferedT, "KATEGORI"),
                                NmList = Table.Column(BufferedT, "NAMA BARANG"),
                                SatList = Table.Column(BufferedT, "SATUAN"),
                                AttrList = Table.Column(BufferedT, "Attribute"),

                                StockAwal1 = if List.IsEmpty(AwalList) then 0 else AwalList{0},
                                SOKemarinList = List.FirstN({StockAwal1} & SOList, RowCount),

                                StokList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each SOKemarinList{_} + MasukList{_} - KeluarList{_} - BOMList{_}
                                ),

                                // COM — rumus produksi: (i=0 ? STOK AWAL :
                                // SO kemarin) + BM - BK - SO; identitas
                                // aljabar utk validasi: COM = BOM - 1.DEVIASI.
                                ComList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each SOKemarinList{_} + MasukList{_} - KeluarList{_} - SOList{_}
                                ),

                                DevList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each SOList{_} - StokList{_}
                                ),
                                WasteNegList = List.Transform(WasteList, each - Number.Abs(_)),
                                SusutNegList = List.Transform(SusutList, each - Number.Abs(_)),
                                TrialNegList = List.Transform(TrialList, each - Number.Abs(_)),
                                LossList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each DevList{_} - WasteNegList{_} - SusutNegList{_} - TrialNegList{_}
                                ),

                                // Total |Waste|+|Susut|+|Trial| — konteks
                                // label WST-penuh/sebagian/lebih.
                                WstList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each Number.Abs(WasteList{_}) + Number.Abs(SusutList{_}) + Number.Abs(TrialList{_})
                                ),

                                // Keterangan — baris 1.DEVIASI tetap kalimat v8;
                                // baris 5.LOSS/SURPLUS kini khusus sesuai Tabel 6
                                // modul (bagian deviasi yang tidak terjelaskan).
                                KetText = (v as number) as text =>
                                    if v < 0 then "SO lebih sedikit daripada perhitungan stock seharusnya"
                                    else if v > 0 then "SO lebih banyak daripada perhitungan stock seharusnya"
                                    else "Stok Sesuai Perhitungan",
                                KetDevList = List.Transform(DevList, each KetText(_)),
                                KetLossList = List.Transform(
                                    LossList,
                                    each if _ < 0 then "Loss tak terjelaskan setelah dikurangi Waste, Susut, dan Trial"
                                        else if _ > 0 then "Surplus tak terjelaskan setelah dikurangi Waste, Susut, dan Trial"
                                        else "Tidak ada Loss/Surplus tak terjelaskan"
                                ),

                                // 🔥 INDIKASI v10 — kode + dugaan penyebab +
                                // tempat cek pertama, selaras Modul Panduan
                                // (Tabel 8, Tabel 17, 34 Kasus Bab 8, Bab 9.2).
                                // Utk 2.WASTE, 3.SUSUT, 4.TRIAL tetap "-".
                                IndText = (v as number, soNow as number, soPrev as number, masuk as number, keluar as number, bom as number, wst as number, isDeviasi as logical) as text =>
                                    let sisa = v + wst in
                                    if soNow > soPrev and masuk = 0 then
                                        "R1+cek | SO naik vs kemarin tetapi Barang Masuk = 0 — dugaan: Barang Masuk belum tercatat (Kasus 1), SO kemarin kurang hitung (Kasus 9), atau Barang Keluar sudah dicatat tetapi barang belum keluar / cut-off (Kasus 14-17) | Cek pertama: INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu"
                                    else if soNow = soPrev and bom > 0 and masuk = 0 then
                                        "R2 | Stok SO tidak berkurang meski ada penjualan/BOM (BOM > 0, Barang Masuk = 0) — dugaan: angka SO di-copy dari kemarin (salah catat SO, terkait Kasus 9) sehingga pemakaian tidak terlihat | Cek pertama: INPUT SO HARIAN tanggal itu"
                                    else if soNow < soPrev and keluar = 0 and bom = 0 then
                                        (if masuk > 0 then
                                            "R3+BM | Stok SO turun meski ada Barang Masuk, pemakaian di sistem = 0 — dugaan: seperti R3, ditambah Barang Masuk dobel (Kasus 2) atau barang kurang kirim (Kasus 5) | Cek pertama: INPUT BARANG KELUAR & INPUT BARANG MASUK tanggal itu, lalu WASTE/SUSUT/TRIAL & sheet PENJUALAN"
                                        else
                                            "R3 | Stok SO turun tetapi pemakaian di sistem = 0 (BK = 0, BOM = 0, BM = 0) — dugaan: Barang Keluar/retur/mutasi belum tercatat (Kasus 3, 7), waste/susut/trial belum diinput (Kasus 19, 22, 23), penjualan kurang tercatat: kanal terlewat / Promix jam 4 (Kasus 26, 27), atau lokasi SO terlewat (Kasus 10) | Cek pertama: INPUT BARANG KELUAR, WASTE BAHAN dan PACKAGING, SUSUT, TRIAL BAHAN, sheet PENJUALAN tanggal itu")
                                    else if isDeviasi and v < 0 and wst > 0 then
                                        (if Number.Abs(sisa) < 0.01 then
                                            "WST-penuh | Deviasi negatif sepenuhnya dijelaskan oleh Waste+Susut+Trial — Loss/Surplus = 0, tidak ada loss tak terjelaskan; kasus selesai tanpa penelusuran (lihat baris 5.LOSS/SURPLUS; Bab 9.2 modul)"
                                        else if sisa < 0 then
                                            "WST-sebagian | Deviasi negatif sebagian dijelaskan oleh Waste+Susut+Trial; sisa loss tak terjelaskan = baris 5.LOSS/SURPLUS — telusuri sisa: Barang Keluar/retur/mutasi belum tercatat (Kasus 3, 7), penjualan kurang tercatat (Kasus 26, 27), salah sub-satuan (Kasus 6, 8), pemakaian tanpa dokumen: tester/komplen/mise en place (Kasus 23) | Cek pertama: INPUT BARANG KELUAR & sheet PENJUALAN tanggal itu"
                                        else
                                            "WST-lebih | Waste+Susut+Trial tercatat lebih besar daripada deviasi — dugaan: waste bengkak karena penimbangan masih termasuk kemasan (Kasus 18) atau over-recording waste/susut/trial | Cek pertama: WASTE BAHAN dan PACKAGING & penimbangan (gunakan tare/berat bersih)")
                                    else if v <> 0 and Number.Abs(v) < 0.25 then
                                        "NOISE | Selisih < 0,25 — kemungkinan pembulatan/takaran; tidak perlu investigasi"
                                    else if v > 0 then
                                        "R4+ | Stok fisik lebih banyak daripada hitungan (surplus) — dugaan: Barang Masuk belum tercatat (Kasus 1), Barang Keluar dobel tercatat (Tabel 8), penjualan terinput dobel/lebih besar (Tabel 8), SO dobel hitung / salah baca angka (Kasus 9, 11), salah sub-satuan (Kasus 6, 8); pada baris 1.DEVIASI bisa juga waste bengkak karena ikut kemasan (Kasus 18) | Cek pertama: INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu"
                                    else if v < 0 then
                                        "R5- | Stok fisik lebih sedikit daripada hitungan (loss) — dugaan: Barang Keluar/retur/mutasi belum tercatat (Kasus 3, 7), penjualan kurang tercatat: kanal terlewat / Promix jam 4 (Kasus 26, 27), Barang Masuk dobel (Kasus 2), salah sub-satuan (Kasus 6, 8), lokasi SO terlewat (Kasus 10), pemakaian tanpa dokumen: tester/komplen/mise en place (Kasus 23), salah tanggal / cut-off (Kasus 14-17); pada baris 1.DEVIASI bisa juga waste/susut/trial belum diinput (Kasus 19, 22) — pada baris 5.LOSS/SURPLUS waste/susut/trial SUDAH diperhitungkan sehingga bukan dugaan (Loss/Surplus = Deviasi - Waste - Susut - Trial; Bab 2.4 modul) | Cek pertama: INPUT BARANG KELUAR, sheet PENJUALAN, INPUT SO HARIAN tanggal itu"
                                    else
                                        "R0 | Stok sesuai perhitungan",
                                IndDevList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each IndText(DevList{_}, SOList{_}, SOKemarinList{_}, MasukList{_}, KeluarList{_}, BOMList{_}, WstList{_}, true)
                                ),
                                IndLossList = List.Transform(
                                    List.Numbers(0, RowCount),
                                    each IndText(LossList{_}, SOList{_}, SOKemarinList{_}, MasukList{_}, KeluarList{_}, BOMList{_}, WstList{_}, false)
                                ),
                                IndComList = List.Transform(
                                    ComList,
                                    each if _ < 0 then
                                        "COM<0-flag | Pemakaian (COM) negatif — hitungan tidak masuk akal — dugaan: Barang Masuk belum tercatat (Kasus 1), SO over-count / perlu hitung ulang fisik (Kasus 9, 11), atau retur/kiriman diterima tanpa dokumen | Cek pertama: INPUT BARANG MASUK & INPUT SO HARIAN tanggal itu"
                                    else
                                        "-"
                                ),

                                // ===== EMISI: 66 baris per item-hari =====
                                JENIS_METRICS = {"1.DEVIASI", "2.WASTE", "3.SUSUT", "4.TRIAL", "5.LOSS/SURPLUS", "6.PEMAKAIAN (COM)"},
                                CTX_LABELS = {"SO_KEMARIN", "BARANG MASUK", "BARANG KELUAR", "BOM", "STOK SEHARUSNYA", "SO", "STOCK AWAL", "WASTE", "SUSUT", "TRIAL"},
                                DashList = List.Repeat({"-"}, RowCount),

                                // --- blok ANALISIS: 6 x n baris (JENIS-major) ---
                                AnJenis = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat({j}, RowCount))),
                                AnKat = List.Repeat(KatList, 6),
                                AnNm = List.Repeat(NmList, 6),
                                AnSat = List.Repeat(SatList, 6),
                                AnAttr = List.Repeat(AttrList, 6),
                                AnMetrik = List.Repeat({null}, 6 * RowCount),
                                AnValue = List.Combine({DevList, WasteNegList, SusutNegList, TrialNegList, LossList, ComList}),
                                AnRincian = List.Repeat({null}, 6 * RowCount),
                                AnKet = List.Combine({KetDevList, DashList, DashList, DashList, KetLossList, DashList}),
                                AnInd = List.Combine({IndDevList, DashList, DashList, DashList, IndLossList, IndComList}),

                                // --- blok KONTEKS: 6 x n x 10 baris (JENIS-major,
                                // hari-major, label urut CTX_LABELS) ---
                                // CtxPerDay dihitung 1x per grup lalu
                                // disalin ke 6 blok JENIS (op C-level).
                                CtxPerDay = List.Combine(List.Transform(
                                    List.Numbers(0, RowCount),
                                    each {SOKemarinList{_}, MasukList{_}, KeluarList{_}, BOMList{_}, StokList{_}, SOList{_}, AwalList{_}, WasteList{_}, SusutList{_}, TrialList{_}}
                                )),
                                CxJenis = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat({j}, 10 * RowCount))),
                                CxKat = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat(KatList, 10))),
                                CxNm = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat(NmList, 10))),
                                CxSat = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat(SatList, 10))),
                                CxAttr = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat(AttrList, 10))),
                                CxMetrik = List.Combine(List.Transform(JENIS_METRICS, (j) => List.Repeat(CTX_LABELS, RowCount))),
                                CxValue = List.Repeat({null}, 60 * RowCount),
                                CxRincian = List.Combine(List.Repeat({CtxPerDay}, 6)),
                                CxKet = List.Repeat({"-"}, 60 * RowCount),
                                CxInd = List.Repeat({"-"}, 60 * RowCount),

                                Analysis = Table.FromColumns(
                                    {AnKat, AnNm, AnJenis, AnSat, AnAttr, AnMetrik, AnValue, AnRincian, AnKet, AnInd},
                                    {"KATEGORI", "NAMA BARANG", "JENIS", "SATUAN", "Attribute", "METRIK", "Value", "RINCIAN", "Keterangan", "Indikasi"}
                                ),
                                Context = Table.FromColumns(
                                    {CxKat, CxNm, CxJenis, CxSat, CxAttr, CxMetrik, CxValue, CxRincian, CxKet, CxInd},
                                    {"KATEGORI", "NAMA BARANG", "JENIS", "SATUAN", "Attribute", "METRIK", "Value", "RINCIAN", "Keterangan", "Indikasi"}
                                )
                            in
                                Table.Combine({Analysis, Context})
                    }
                }
            ),
            Result = Table.Combine(Grouped[Data])
        in
            Result,

    // Urutan 10 kolom (kolom identitas + analisis + konteks).
    #"Reordered Columns" = Table.ReorderColumns(
        #"Emisi 66 Baris",
        {
            "KATEGORI",
            "NAMA BARANG",
            "JENIS",
            "SATUAN",
            "Attribute",
            "METRIK",
            "Value",
            "RINCIAN",
            "Keterangan",
            "Indikasi"
        },
        MissingField.Ignore
    ),
    // Tipe kolom utk Data Model (Attribute = integer -> kolom pivot
    // hari 1..31 terurut numerik). METRIK/Value/RINCIAN nullable:
    // null menandai baris lawan jenis (analisis vs konteks) dan
    // diabaikan SUM/measure (paritas pivot & [Akumulasi] terjaga).
    Typed = Table.TransformColumnTypes(
        #"Reordered Columns",
        {
            {"KATEGORI", type text},
            {"NAMA BARANG", type text},
            {"JENIS", type text},
            {"SATUAN", type text},
            {"Attribute", Int64.Type},
            {"METRIK", type text},
            {"Value", type number},
            {"RINCIAN", type number},
            {"Keterangan", type text},
            {"Indikasi", type text}
        }
    )
in
    Typed;

shared F_HasilSO = let
    // =============================================================
    // TABEL FAKTA UNTUK DATA MODEL (pivot PIVOT HASIL SO).
    // Pengganti query lama "Raw Rekap Mentah [FINAL] PIVOT HASIL SO"
    // tapi dari tabel LONG (tanpa pivot hari di M):
    //   - join KODE BARANG via RFC_Kode Barang (LeftOuter, filter non-null)
    //   - SEMUA 8 JENIS ikut ter-load (SO, STOCK AWAL, BARANG MASUK,
    //     BARANG KELUAR, BOM, WASTE, SUSUT, TRIAL) — PERSIS SEPERTI
    //     query lama. Di file sampel, filter JENIS ada DI PIVOT-nya
    //     (report field "JENIS = SO", bisa diganti interaktif ke jenis
    //     lain), bukan di query — jadi kolom JENIS wajib ikut.
    //   - buang Attribute=null (baris BOM menu-trial tanpa hari)
    //   - v6 TAMBAH: baris hitung "6.PEMAKAIAN (COM)" — replika rumus
    //     query produksi:
    //       pemakaian(i) = (i=0 ? STOK AWAL : SO hari sebelumnya)
    //                      + BARANG MASUK - BARANG KELUAR - SO hari ini,
    //     dirantai per NAMA BARANG urut Attribute — pola & semantik
    //     PERSIS rantai SO_KEMARIN di F_Deviasi, jadi bug null-hari
    //     lama tidak ikut (baris Attribute=null sudah dibuang di atas;
    //     hari-1 memakai STOK AWAL). Identitas pembantu: COM = BOM -
    //     1.DEVIASI (Stock Seharusnya versi F_Deviasi memakai -BOM);
    //     jika BOM = 0 maka COM = -(1.DEVIASI). Divalidasi otomatis
    //     vs cache pivot lama di so-surgery/updates/validate_fhasilso.py.
    // Domain identik dengan pivot lama: item berkode (mencakup
    // GORENG MEKAR / kategori MENU MIX, tanpa KUAH BAKSO yang sudah
    // difilter di Raw Rekap Mentah).
    // CARA PAKAI PIVOT (detail di PANDUAN-MIGRASI Langkah 5):
    //   FILTERS: F_HasilSO[JENIS] = SO (default; boleh ganti — sama
    //            seperti dropdown "JENIS" di pivot sampel; pilih
    //            "6.PEMAKAIAN (COM)" untuk hasil hitung COM)
    //   ROWS    : KODE BARANG > NAMA BARANG > SATUAN
    //   COLUMNS : Attribute     VALUES: Sum of Value
    // ⚠️ Tanpa filter JENIS, Sum of Value menjumlahkan SEMUA jenis
    //    sekaligus (tidak bermakna) — pastikan filter terpasang.
    // Load: Only Create Connection + Add to Data Model.
    // =============================================================
    Source = #"Raw Rekap Mentah",
    Joined = Table.NestedJoin(
        Source, {"NAMA BARANG"},
        #"RFC_Kode Barang", {"NAMA BARANG"},
        "Kode", JoinKind.LeftOuter
    ),
    Expanded = Table.ExpandTableColumn(
        Joined, "Kode", {"KODE BARANG"}, {"KODE BARANG"}
    ),
    Filtered = Table.SelectRows(
        Expanded,
        each [KODE BARANG] <> null
            and [Attribute] <> null
    ),
    Selected = Table.SelectColumns(
        Filtered,
        {
            "KATEGORI",
            "KODE BARANG",
            "NAMA BARANG",
            "JENIS",
            "SATUAN",
            "Attribute",
            "Value"
        },
        MissingField.Ignore
    ),
    Typed = Table.TransformColumnTypes(
        Selected,
        {
            {"KATEGORI", type text},
            {"KODE BARANG", type text},
            {"NAMA BARANG", type text},
            {"JENIS", type text},
            {"SATUAN", type text},
            {"Attribute", Int64.Type},
            {"Value", type number}
        }
    ),
    // 🔥 OPTIMASI SINGLE-PASS (fokus kecepatan): rantai COM di bawah
    // mengenumerasi tabel ini 2x (List.Distinct utk daftar JENIS +
    // pemindaian Table.Pivot) dan Table.Combine 1x lagi. Tanpa buffer,
    // pipeline join+filter+type dievaluasi ulang hingga 3x per refresh
    // (pola sama dgn fix v3 di F_Deviasi).
    Base = Table.Buffer(Typed),

    // ---------------------------------------------------------
    // BARIS HITUNG 6.PEMAKAIAN (COM) — replika rumus produksi:
    //   COM = SO_KEMARIN + BARANG MASUK - BARANG KELUAR - SO
    // Domain rantai = baris non-REWORK (konsisten dgn F_Deviasi);
    // JENIS lain (BOM/WASTE/SUSUT/TRIAL) ikut dipivot agar domain
    // baris wide = semua hari aktif — persis rantai F_Deviasi,
    // sehingga identitas COM = BOM - 1.DEVIASI selalu berlaku.
    // ---------------------------------------------------------
    ComInput = Table.SelectRows(Base, each [JENIS] <> "REWORK"),
    ComPivotValues = List.Distinct(ComInput[JENIS]),
    ComPivoted = Table.Pivot(
        ComInput,
        ComPivotValues,
        "JENIS",
        "Value",
        List.Sum
    ),
    ComGrouped = Table.Group(
        ComPivoted,
        {"NAMA BARANG"},
        {
            {
                "Data",
                (t) =>
                    let
                        SortedT = Table.Sort(
                            t,
                            {{"Attribute", Order.Ascending}}
                        ),
                        BufferedT = Table.Buffer(SortedT),
                        RowCount = Table.RowCount(BufferedT),
                        GetListSafe = (col as text) as list =>
                            if Table.HasColumns(BufferedT, col)
                            then List.Transform(Table.Column(BufferedT, col), each if _ = null then 0 else _)
                            else List.Repeat({0}, RowCount),
                        SOList = GetListSafe("SO"),
                        AwalList = GetListSafe("STOCK AWAL"),
                        MasukList = GetListSafe("BARANG MASUK"),
                        KeluarList = GetListSafe("BARANG KELUAR"),
                        StockAwal1 = if List.IsEmpty(AwalList) then 0 else AwalList{0},
                        SOKemarinList = List.FirstN({StockAwal1} & SOList, RowCount),
                        ComList = List.Transform(
                            List.Numbers(0, RowCount),
                            each SOKemarinList{_} + MasukList{_} - KeluarList{_} - SOList{_}
                        ),
                        Output = Table.FromColumns(
                            Table.ToColumns(BufferedT) & {ComList},
                            Table.ColumnNames(BufferedT) & {"6.PEMAKAIAN (COM)"}
                        )
                    in
                        Output
            }
        }
    ),
    ComWide = Table.Combine(ComGrouped[Data]),
    ComSelected = Table.SelectColumns(
        ComWide,
        {
            "KATEGORI",
            "KODE BARANG",
            "NAMA BARANG",
            "SATUAN",
            "Attribute",
            "6.PEMAKAIAN (COM)"
        }
    ),
    // Unpivot kolom COM -> baris JENIS="6.PEMAKAIAN (COM)" bersistema
    // sama dgn 8 jenis mentah (tabel tetap LONG, skema 7 kolom).
    ComTall = Table.Unpivot(
        ComSelected,
        {"6.PEMAKAIAN (COM)"},
        "JENIS",
        "Value"
    ),
    ComRows = Table.TransformColumnTypes(
        Table.ReorderColumns(
            ComTall,
            {
                "KATEGORI",
                "KODE BARANG",
                "NAMA BARANG",
                "JENIS",
                "SATUAN",
                "Attribute",
                "Value"
            }
        ),
        {
            {"KATEGORI", type text},
            {"KODE BARANG", type text},
            {"NAMA BARANG", type text},
            {"JENIS", type text},
            {"SATUAN", type text},
            {"Attribute", Int64.Type},
            {"Value", type number}
        }
    ),
    Combined = Table.Combine({Base, ComRows})
in
    Combined;

shared Metric = let
    // =============================================================
    // TABEL DIMENSI PUTUS (disconnected) untuk baris metrik di
    // pivot CEK DEVIASI & AKUMULASI. JANGAN dibuat relasi ke tabel
    // lain di Power Pivot. Load: Only Create Connection + Add to
    // Data Model.
    // v7: 5 -> 6 nilai (menambah "6.PEMAKAIAN (COM)") agar slicer/
    // baris Metric sinkron dengan nilai F_Deviasi[JENIS]. Query ini
    // OPSIONAL — pivot modern memakai F_Deviasi[JENIS] langsung.
    // =============================================================
    Source = #table(
        type table [Metric = text],
        {
            {"1.DEVIASI"},
            {"2.WASTE"},
            {"3.SUSUT"},
            {"4.TRIAL"},
            {"5.LOSS/SURPLUS"},
            {"6.PEMAKAIAN (COM)"}
        }
    )
in
    Source;

shared fnBreakdownUnified = (flagColumn as text, iptTable as table, sourceLabel as text, jenisLabel as text,
  optional dayShift as nullable logical) as table =>
let
    NeedShift = dayShift = true,

    //==================================================
    // 1. AMBIL BOM LANGSUNG DARI SRC_AllSources
    //==================================================
    BomSource = SRC_AllSources[BOM],

    //==================================================
    // 2. FILTER BOM SESUAI FLAG
    // Misalnya:
    // "BOM [Promix 00 & 04]"
    // "Cancel Nota [Waste CN Dine In & TA]"
    // "Trial Porsi [Trial Porsi]"
    // "Waste Handling [Waste Handling]"
    //==================================================
    Base =
        Table.SelectRows(
            BomSource,
            each Record.FieldOrDefault(_, flagColumn, false) = true
        ),

    //==================================================
    // 3. FILTER KUAH BAKSO
    // Sebelumnya filter ini ada di SRC_BOM_Flat
    //==================================================
    FilteredKuahnya =
        Table.SelectRows(
            Base,
            each Record.FieldOrDefault(_, "Nama Barang Grup Barang", null) <> "KUAH BAKSO"
        ),

    //==================================================
    // 4. AMBIL KOLOM YANG DIPERLUKAN
    //==================================================
    Cleaned =
        Table.SelectColumns(
            FilteredKuahnya,
            {
                "Nama Barang Grup Barang",
                "NAMA BARANG",
                "Kuantitas"
            },
            MissingField.Ignore
        ),

    //==================================================
    // 5. AMANKAN TIPE DATA
    //==================================================
    TypedCleaned =
        Table.TransformColumnTypes(
            Cleaned,
            {
                {"Nama Barang Grup Barang", type text},
                {"NAMA BARANG", type text},
                {"Kuantitas", type number}
            }
        ),

    //==================================================
    // 6. UNPIVOT INPUT MENU
    //==================================================
    UnpIPT =
        Table.UnpivotOtherColumns(
            iptTable,
            {"Menu"},
            "Attribute",
            "RawValue"
        ),

    //==================================================
    // 7. SHIFT ATTRIBUTE KHUSUS PROMIX 04
    // Jika dayShift = true:
    // 1 -> 31
    // 2 -> 1
    // 3 -> 2
    // dst
    //==================================================
    ShiftedAttr =
        if NeedShift then
            Table.TransformColumns(
                UnpIPT,
                {
                    {
                        "Attribute",
                        each
                            let
                                n = Number.From(_)
                            in
                                if n = 1 then "31" else Text.From(n - 1),
                        type text
                    }
                }
            )
        else
            UnpIPT,

    //==================================================
    // 8. JOIN BOM KE INPUT MENU
    // Key:
    // BOM = Nama Barang Grup Barang
    // IPT = Menu
    //==================================================
    Joined =
        Table.NestedJoin(
            TypedCleaned,
            {"Nama Barang Grup Barang"},
            ShiftedAttr,
            {"Menu"},
            "X",
            JoinKind.LeftOuter
        ),

    Expanded =
        Table.ExpandTableColumn(
            Joined,
            "X",
            {"Attribute", "RawValue"},
            {"Attribute", "RawValue"}
        ),

    //==================================================
    // 9. HITUNG VALUE
    // Value = Kuantitas BOM * RawValue input menu
    //==================================================
    AddedVal =
        Table.AddColumn(
            Expanded,
            "Value",
            each [Kuantitas] * (if [RawValue] = null then 0 else [RawValue]),
            type number
        ),

    //==================================================
    // 10. TAMBAHKAN SOURCE DATA DAN JENIS
    //==================================================
    WithSrc =
        Table.AddColumn(
            AddedVal,
            "SOURCE DATA",
            each sourceLabel,
            type text
        ),

    WithJns =
        Table.AddColumn(
            WithSrc,
            "JENIS",
            each jenisLabel,
            type text
        ),

    //==================================================
    // 11. FINAL COLUMNS
    //==================================================
    Final =
        Table.SelectColumns(
            WithJns,
            {
                "NAMA BARANG",
                "Attribute",
                "Value",
                "SOURCE DATA",
                "JENIS"
            },
            MissingField.Ignore
        )
in
    Final;

shared fnHeaderPromix = () as list =>
{
    "Menu",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
    "13",
    "14",
    "15",
    "16",
    "17",
    "18",
    "19",
    "20",
    "21",
    "22",
    "23",
    "24",
    "25",
    "26",
    "27",
    "28",
    "29",
    "30",
    "31"
};

shared fnHeaderPromix04 = () as list =>
{
    "Menu",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
    "13",
    "14",
    "15",
    "16",
    "17",
    "18",
    "19",
    "20",
    "21",
    "22",
    "23",
    "24",
    "25",
    "26",
    "27",
    "28",
    "29",
    "30",
    "31",
    "1"
};

shared fnHeaderStockAwal = () as list =>
{
    "NAMA BARANG",
    "SATUAN",
    "STOK AWAL"

};

shared fnLoadMenuInput = (tableName as text, headerFn as function, optional dayOrderMode as text) as table =>
let
    Source = Excel.CurrentWorkbook(){[Name=tableName]}[Content],
    AllColumns = Table.ColumnNames(Source),
    TotalCols = List.Count(AllColumns),

    MetaCount   = 1,
    DayCount    = 31,

    Mode = if dayOrderMode = null then "standard" else dayOrderMode,

    MenuCol = if TotalCols > 0 then AllColumns{0} else null,
    AvailableDayIndices = if TotalCols > MetaCount then
        List.FirstN({MetaCount..TotalCols - 1}, DayCount)
    else
        {},
    DayColNames = List.Transform(AvailableDayIndices, each AllColumns{_}),

    Validation = 
        if MenuCol = null then
            error "Tabel " & tableName & " tidak memiliki kolom Menu (index 0)."
        else if List.IsEmpty(DayColNames) then
            error "Tabel " & tableName & " tidak memiliki kolom hari."
        else
            null,

    ColsToKeep = List.RemoveNulls({MenuCol}) & DayColNames,
    SelectedColumns = Table.SelectColumns(Source, ColsToKeep, MissingField.Ignore),

    TypeSpec = List.RemoveNulls({
        if MenuCol <> null then {MenuCol, type text} else null
    }) & List.Transform(DayColNames, each {_, type number}),

    ChangedType = Table.TransformColumnTypes(SelectedColumns, TypeSpec),


    ReplaceNull = Table.ReplaceValue(
        ChangedType, null, 0,
        Replacer.ReplaceValue, DayColNames
    ),

    RenameMenu = if MenuCol <> null and MenuCol <> "Menu" then
        {{MenuCol, "Menu"}}
    else
        {},

    DayOrder = if Mode = "rotated" then
        {"2","3","4","5","6","7","8","9","10","11","12","13","14","15","16",
         "17","18","19","20","21","22","23","24","25","26","27","28","29","30","31","1"}
    else
        List.Transform({1..31}, Text.From),

    RenameDays = List.Transform({0..List.Count(AvailableDayIndices) - 1}, each
        {AllColumns{AvailableDayIndices{_}}, DayOrder{_}}
    ),

    AllRenames = RenameMenu & RenameDays,
    Renamed = if List.IsEmpty(AllRenames) then ReplaceNull
              else Table.RenameColumns(ReplaceNull, AllRenames),

    Filtered = Table.SelectRows(Renamed, each [Menu] <> null and [Menu] <> "0")
in
    Filtered;

shared fnProcessLinkLookup = // fnProcessLinkLookup — REFACTOR: Table.ReplaceValue (native) menggantikan Table.TransformColumns (lambda).
// Used by: IPT_Trial Bahan, IPT_Susut
(unpivotTable as table, mappingTable as table, jenisLabel as text, sourceLabel as text) as table =>
let
    BufferedUnpivot = Table.Buffer(unpivotTable),

    // 1. BASE: Value = Qty * KONVERSI (null ? 0)
    // 🔥 FIX P0-3a: Table.ReplaceValue native >> Table.TransformColumns dengan lambda
    SafeKonversiBase = Table.ReplaceValue(
        BufferedUnpivot,
        null,
        0,
        Replacer.ReplaceValue,
        {"KONVERSI"}
    ),
    CalcBase = Table.AddColumn(
        SafeKonversiBase,
        "Value",
        each [Qty] * [KONVERSI],
        type number
    ),
    BaseAll = Table.SelectColumns(CalcBase, {"NAMA BARANG", "Attribute", "Value"}),
    BaseFiltered = Table.SelectRows(
        BaseAll,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    // 2. MAPPING
    TypedMapping = Table.TransformColumnTypes(
        Table.SelectColumns(
            mappingTable,
            {"NAMA BARANG", "LINK BARANG", "KONVERSI"},
            MissingField.Ignore
        ),
        {{"NAMA BARANG", type text}, {"LINK BARANG", type text}, {"KONVERSI", type number}}
    ),
    ValidMapping = Table.Buffer(
        Table.SelectRows(
            TypedMapping,
            each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
                and [LINK BARANG] <> null and [LINK BARANG] <> "" and [LINK BARANG] <> "0"
        )
    ),

    // 3. JOIN LANGSUNG — LINK BARANG = KETERANGAN
    Joined = Table.NestedJoin(
        ValidMapping,
        {"LINK BARANG"},
        BufferedUnpivot,
        {"KETERANGAN"},
        "KetData",
        JoinKind.Inner
    ),
    Expanded = Table.ExpandTableColumn(
        Joined,
        "KetData",
        {"Attribute", "Qty"},
        {"Attribute", "Qty"}
    ),

    // 4. VALUE = Qty * KONVERSI (null ? 1 untuk link)
    // 🔥 FIX P0-3b: Table.ReplaceValue native dengan default 1
    SafeMapKonversi = Table.ReplaceValue(
        Expanded,
        null,
        1,
        Replacer.ReplaceValue,
        {"KONVERSI"}
    ),
    CalcLink = Table.AddColumn(
        SafeMapKonversi,
        "Value",
        each [Qty] * [KONVERSI],
        type number
    ),
    LinkAll = Table.SelectColumns(CalcLink, {"NAMA BARANG", "Attribute", "Value"}),
    LinkFiltered = Table.SelectRows(
        LinkAll,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    // 5. COMBINE + 1x GROUP FINAL
    Combined = Table.Combine({BaseFiltered, LinkFiltered}),
    GroupFinal = Table.Group(
        Combined,
        {"NAMA BARANG", "Attribute"},
        {{"Value", each List.Sum([Value]), type number}}
    ),

    AddJenis = Table.AddColumn(GroupFinal, "JENIS", each jenisLabel, type text),
    AddSource = Table.AddColumn(AddJenis, "SOURCE DATA", each sourceLabel, type text),
    TypedAttr = Table.TransformColumnTypes(AddSource, {{"Attribute", Int64.Type}})
in
    TypedAttr;

shared fnProcessSOHarian = // fnProcessSOHarian — REFACTOR: Table.ReplaceValue (native) menggantikan Table.TransformColumns (lambda).
// Used by: IPT_Input SO Harian, IPT_Input Barang Masuk, IPT_Input Barang Keluar
(unpivotTable as table, mappingTable as table, jenisLabel as text, sourceLabel as text) as table =>
let
    BufferedUnpivot = Table.Buffer(unpivotTable),

    // 1. BASE
    // 🔥 FIX P0-3c: Table.ReplaceValue native
    SafeKonversiBase = Table.ReplaceValue(
        BufferedUnpivot,
        null,
        0,
        Replacer.ReplaceValue,
        {"Konversi"}
    ),
    CalcBase = Table.AddColumn(
        SafeKonversiBase,
        "Value",
        each [Qty] * [Konversi],
        type number
    ),
    BaseAll = Table.SelectColumns(CalcBase, {"NAMA BARANG", "Attribute", "Value"}),
    BaseFiltered = Table.SelectRows(
        BaseAll,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    // 2. MAPPING
    TypedMapping = Table.TransformColumnTypes(
        Table.SelectColumns(
            mappingTable,
            {"NAMA BARANG", "Konversi", "LINK"},
            MissingField.Ignore
        ),
        {{"NAMA BARANG", type text}, {"Konversi", type number}, {"LINK", type text}}
    ),
    ValidMapping = Table.Buffer(
        Table.SelectRows(
            TypedMapping,
            each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
                and [LINK] <> null and [LINK] <> "" and [LINK] <> "0"
        )
    ),

    // 3. JOIN LANGSUNG — LINK = ITEM STOCK OPNAME
    Joined = Table.NestedJoin(
        ValidMapping,
        {"LINK"},
        BufferedUnpivot,
        {"ITEM STOCK OPNAME"},
        "MapData",
        JoinKind.Inner
    ),
    Expanded = Table.ExpandTableColumn(
        Joined,
        "MapData",
        {"Attribute", "Qty"},
        {"Attribute", "Qty"}
    ),

    // 4. VALUE
    // 🔥 FIX P0-3d: Table.ReplaceValue native dengan default 1
    SafeMapKonversi = Table.ReplaceValue(
        Expanded,
        null,
        1,
        Replacer.ReplaceValue,
        {"Konversi"}
    ),
    CalcLink = Table.AddColumn(
        SafeMapKonversi,
        "Value",
        each [Qty] * [Konversi],
        type number
    ),
    LinkAll = Table.SelectColumns(CalcLink, {"NAMA BARANG", "Attribute", "Value"}),
    LinkFiltered = Table.SelectRows(
        LinkAll,
        each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
    ),

    // 5. COMBINE + 1x GROUP FINAL
    Combined = Table.Combine({BaseFiltered, LinkFiltered}),
    GroupFinal = Table.Group(
        Combined,
        {"NAMA BARANG", "Attribute"},
        {{"Value", each List.Sum([Value]), type number}}
    ),

    AddJenis = Table.AddColumn(GroupFinal, "JENIS", each jenisLabel, type text),
    AddSource = Table.AddColumn(AddJenis, "SOURCE DATA", each sourceLabel, type text),
    TypedAttr = Table.TransformColumnTypes(AddSource, {{"Attribute", Int64.Type}})
in
    TypedAttr;

shared fnUnpivotDailyStandard = // fnUnpivotDailyStandard
// Versi kompatibel Power Query Excel.
// Tidak memakai List.Fold.
// Tetap replace null numeric menjadi 0.
// Tidak membuang nilai 0.

(sourceTable as table, config as record) as table =>
let
    //======================================================
    // 1. CONFIG
    //======================================================
    DayCount = Record.FieldOrDefault(config, "DayCount", 31),
    MetaCount = Record.FieldOrDefault(config, "MetaCount", 6),
    DayOrderMode = Record.FieldOrDefault(config, "DayOrderMode", "standard"),
    AttributeName = Record.FieldOrDefault(config, "AttributeName", "Attribute"),
    ValueName = Record.FieldOrDefault(config, "ValueName", "Qty"),
    AttributeType = Record.FieldOrDefault(config, "AttributeType", Int64.Type),
    EnsureAllDays = Record.FieldOrDefault(config, "EnsureAllDays", false),
    ReplaceNullsWithZero = Record.FieldOrDefault(config, "ReplaceNullsWithZero", true),
    FilterBlankKey = Record.FieldOrDefault(config, "FilterBlankKey", false),
    KeyColumn = Record.FieldOrDefault(config, "KeyColumn", null),
    MetaMap = Record.FieldOrDefault(config, "MetaMap", {}),

    //======================================================
    // 2. COLUMNS
    //======================================================
    AllColumns = Table.ColumnNames(sourceTable),
    TotalCols = List.Count(AllColumns),

    // Urutan target hari:
    // standard = "1".."31"
    // rotated  = "2".."31", "1"
    DayOrder =
        if DayOrderMode = "rotated" then
            List.Transform({2..DayCount}, Text.From) & {"1"}
        else
            List.Transform({1..DayCount}, Text.From),

    // Kolom hari diambil dari kolom setelah MetaCount
    AvailableDayIndices =
        if TotalCols > MetaCount then
            List.FirstN({MetaCount..TotalCols - 1}, DayCount)
        else
            {},

    DayColNames = List.Transform(AvailableDayIndices, each AllColumns{_}),
    ExistingTargetDays = List.FirstN(DayOrder, List.Count(DayColNames)),

    // Rename hari berdasarkan posisi
    RenameDays =
        if List.IsEmpty(DayColNames) then
            {}
        else
            List.Transform(
                List.Numbers(0, List.Count(DayColNames)),
                each {DayColNames{_}, ExistingTargetDays{_}}
            ),

    //======================================================
    // 3. RESOLVE META COLUMNS
    // MetaMap bisa pakai SourceName atau SourceIndex
    //======================================================
    ResolveMeta =
        List.Transform(
            MetaMap,
            each
                let
                    m = _,
                    SourceName = Record.FieldOrDefault(m, "SourceName", null),
                    SourceIndex = Record.FieldOrDefault(m, "SourceIndex", null),
                    Target = Record.Field(m, "Target"),
                    Resolved =
                        if SourceName <> null and List.Contains(AllColumns, SourceName) then
                            SourceName
                        else if SourceIndex <> null and TotalCols > SourceIndex then
                            AllColumns{SourceIndex}
                        else
                            null
                in
                    Record.Combine({m, [ResolvedSource = Resolved]})
        ),

    MetaSourceCols =
        List.RemoveNulls(
            List.Transform(ResolveMeta, each Record.Field(_, "ResolvedSource"))
        ),

    ColsToKeep = List.Distinct(MetaSourceCols & DayColNames),

    Selected =
        Table.SelectColumns(
            sourceTable,
            ColsToKeep,
            MissingField.Ignore
        ),

    //======================================================
    // 4. TYPE META + DAY COLUMNS
    //======================================================
MetaResolved =
    List.Select(
        ResolveMeta,
        each Record.Field(_, "ResolvedSource") <> null
    ),

NumericMetaSourceCols =
    List.Transform(
        List.Select(
            MetaResolved,
            each Record.FieldOrDefault(_, "Type", type any) = type number
        ),
        each Record.Field(_, "ResolvedSource")
    ),

NonNumericMetaTypeSpec =
    List.Transform(
        List.Select(
            MetaResolved,
            each Record.FieldOrDefault(_, "Type", type any) <> type number
        ),
        each {
            Record.Field(_, "ResolvedSource"),
            Record.FieldOrDefault(_, "Type", type any)
        }
    ),

TypedNonNumeric =
    Table.TransformColumnTypes(
        Selected,
        NonNumericMetaTypeSpec
    ),

SafeDays =
    Table.TransformColumns(
        TypedNonNumeric,
        List.Transform(DayColNames, each {_, fnSafeNumber, type number})
    ),

Typed =
    if List.IsEmpty(NumericMetaSourceCols) then
        SafeDays
    else
        Table.TransformColumns(
            SafeDays,
            List.Transform(NumericMetaSourceCols, each {_, fnSafeNumber, type number})
        ),
    //======================================================
    // 5. RENAME META + DAYS
    //======================================================
    MetaRenames =
        List.Transform(
            List.Select(
                ResolveMeta,
                each Record.Field(_, "ResolvedSource") <> null
                    and Record.Field(_, "ResolvedSource") <> Record.Field(_, "Target")
            ),
            each {Record.Field(_, "ResolvedSource"), Record.Field(_, "Target")}
        ),

    Renamed =
        Table.RenameColumns(
            Typed,
            RenameDays & MetaRenames,
            MissingField.Ignore
        ),

    //======================================================
    // 6. ENSURE MISSING META COLUMNS
    // Numeric missing → 0
    // Text/logic missing → null/false
    //======================================================
    EnsureMeta =
        List.Accumulate(
            ResolveMeta,
            Renamed,
            (state, m) =>
                let
                    Target = Record.Field(m, "Target"),
                    ColType = Record.FieldOrDefault(m, "Type", type any),
                    DefaultValue =
                        if ColType = type number then 0
                        else if ColType = type logical then false
                        else null,
                    Next =
                        if List.Contains(Table.ColumnNames(state), Target) then
                            state
                        else
                            Table.AddColumn(state, Target, each DefaultValue, ColType)
                in
                    Next
        ),

    //======================================================
    // 7. ENSURE DAY COLUMNS
    // Jika EnsureAllDays = true, semua 1..31 dimunculkan.
    // Jika false, hanya hari yang ada di source.
    //======================================================
    TargetDaysToUse =
        if EnsureAllDays then DayOrder else ExistingTargetDays,

    EnsureDays =
        List.Accumulate(
            TargetDaysToUse,
            EnsureMeta,
            (state, d) =>
                if List.Contains(Table.ColumnNames(state), d) then
                    state
                else
                    Table.AddColumn(state, d, each 0, type number)
        ),

    //======================================================
    // 8. REPLACE NULL TO 0
    // Hanya numeric meta + day columns.
    // Text meta tidak diubah menjadi 0.
    //======================================================
    NumericMetaTargets =
        List.Transform(
            List.Select(
                ResolveMeta,
                each Record.FieldOrDefault(_, "Type", type any) = type number
            ),
            each Record.Field(_, "Target")
        ),

    NumericColsToReplace =
        List.Select(
            NumericMetaTargets & TargetDaysToUse,
            each List.Contains(Table.ColumnNames(EnsureDays), _)
        ),

    ReplacedNulls =
        if ReplaceNullsWithZero and not List.IsEmpty(NumericColsToReplace) then
            Table.ReplaceValue(
                EnsureDays,
                null,
                0,
                Replacer.ReplaceValue,
                NumericColsToReplace
            )
        else
            EnsureDays,

    //======================================================
    // 9. OPTIONAL FILTER BLANK KEY
    // Default false agar tidak membuang baris nol.
    //======================================================
    Filtered =
        if FilterBlankKey = true
            and KeyColumn <> null
            and List.Contains(Table.ColumnNames(ReplacedNulls), KeyColumn)
        then
            Table.SelectRows(
                ReplacedNulls,
                each Record.Field(_, KeyColumn) <> null
                    and Record.Field(_, KeyColumn) <> ""
            )
        else
            ReplacedNulls,

    //======================================================
    // 10. UNPIVOT
    //======================================================
    MetaTypeTargets =
        List.Transform(
            ResolveMeta,
            each {Record.Field(_, "Target"), Record.FieldOrDefault(_, "Type", type any)}
        ),

    Unpivoted =
        if List.IsEmpty(TargetDaysToUse) then
            let
                EmptyCols =
                    List.Transform(ResolveMeta, each Record.Field(_, "Target"))
                    & {AttributeName, ValueName},

                EmptyTable =
                    Table.FromColumns(
                        List.Repeat({{}}, List.Count(EmptyCols)),
                        EmptyCols
                    ),

                TypedEmpty =
                    Table.TransformColumnTypes(
                        EmptyTable,
                        MetaTypeTargets
                        & {{AttributeName, type text}, {ValueName, type number}}
                    )
            in
                TypedEmpty
        else
            Table.Unpivot(
                Filtered,
                TargetDaysToUse,
                AttributeName,
                ValueName
            ),

    //======================================================
    // 11. FINAL TYPE + REPLACE NULL VALUE TO 0
    //======================================================
    TypedValue =
        Table.TransformColumnTypes(
            Unpivoted,
            {{ValueName, type number}}
        ),

    ReplacedValueNull =
        if ReplaceNullsWithZero then
            Table.ReplaceValue(
                TypedValue,
                null,
                0,
                Replacer.ReplaceValue,
                {ValueName}
            )
        else
            TypedValue,

    TypedAttribute =
        Table.TransformColumnTypes(
            ReplacedValueNull,
            {{AttributeName, AttributeType}}
        )
in
    TypedAttribute;

shared RFC_Database_Susut = let
    Source = SRC_AllSources[RFC_Database_Susut]
in
    Source;

shared RFC_Database_Trial = let
    Source = SRC_AllSources[RFC_Database_Trial]
in
    Source;

shared RFC_Database_Waste_BnP = let
    Source = SRC_AllSources[WasteBnP],

    Filtered = Table.SelectRows(
        Source,
        each [Helper] <> "HIDE"
    ),

    Removed = Table.RemoveColumns(
        Filtered,
        {"Helper", "LINK BARANG"},
        MissingField.Ignore
    ),

    TambahIndex = Table.AddIndexColumn(
        Removed,
        "IndexUrutan",
        1,
        1,
        type number
    ),

    CariAlatMesin = Table.SelectRows(
        TambahIndex,
        each [KETERANGAN] <> null
            and Text.Contains([KETERANGAN], "Alat/ Mesin", Comparer.OrdinalIgnoreCase)
    ),

    NamaKolom = Table.ColumnNames(Removed),

    TemplateKosong = Record.FromList(
        List.Repeat({null}, List.Count(NamaKolom)),
        NamaKolom
    ),

    BuatBarisKosong = Table.TransformRows(
        CariAlatMesin,
        each Record.Combine({TemplateKosong, [IndexUrutan = [IndexUrutan] + 0.5]})
    ),

    TabelBarisKosong = Table.FromRecords(
        BuatBarisKosong,
        Table.ColumnNames(TambahIndex)
    ),

    GabungTabel = Table.Combine({TambahIndex, TabelBarisKosong}),

    UrutkanData = Table.Sort(
        GabungTabel,
        {{"IndexUrutan", Order.Ascending}}
    ),

    HasilAkhir = Table.RemoveColumns(
        UrutkanData,
        {"IndexUrutan"}
    )

in
    HasilAkhir;

shared #"STG_Trial Bahan_Unpivot" = let
    #"STG_Trial Bahan_Unpivot" = fnUnpivotTrialSusut("TRIAL_BAHAN")
in
    #"STG_Trial Bahan_Unpivot";

shared STG_Susut_Unpivot = let
    STG_Susut_Unpivot = fnUnpivotTrialSusut("SUSUT")
in
    STG_Susut_Unpivot;

shared #"STG_Input SO Harian_Unpivot" = let
    Source = Excel.CurrentWorkbook(){[Name="IPT_SO_HARIAN"]}[Content],
    Result = fnUnpivotDailyStandard(Source, CFG_InputHarian)
in
    Result;

shared #"STG_Input Barang Masuk_Unpivot" = let
    Source = Excel.CurrentWorkbook(){[Name="IPT_BARANG_MASUK"]}[Content],
    Result = fnUnpivotDailyStandard(Source, CFG_InputHarian)
in
    Result;

shared #"STG_Input Barang Keluar_Unpivot" = let
    Source = Excel.CurrentWorkbook(){[Name="IPT_BARANG_KELUAR"]}[Content],
    Result = fnUnpivotDailyStandard(Source, CFG_InputHarian)
in
    Result;

shared STG_WasteBnP_Unpivot = let
    Source = Excel.CurrentWorkbook(){[Name="IPT_WASTE_BAHAN_DAN_PACKAGING"]}[Content],

    AllColumns = Table.ColumnNames(Source),
    TotalCols = List.Count(AllColumns),

    // Urutan kolom asli:
    // 0 = NAMA BARANG
    // 1 = KETERANGAN
    // 2 = PENYEBAB TERJADINYA WASTE
    // 3 = SATUAN
    // 4 = KONVERSI
    // 5 dst = tanggal/hari
    MetaCount = 5,
    DayCount = 31,

    NamaBarangCol = if TotalCols > 0 then AllColumns{0} else null,
    KeteranganCol = if TotalCols > 1 then AllColumns{1} else null,
    PenyebabCol   = if TotalCols > 2 then AllColumns{2} else null,
    KonversiCol   = if TotalCols > 4 then AllColumns{4} else null,

    AvailableDayIndices =
        if TotalCols > MetaCount then
            List.FirstN({MetaCount..TotalCols - 1}, DayCount)
        else
            {},

    DayColNames = List.Transform(AvailableDayIndices, each AllColumns{_}),

    ColsToKeep =
        List.RemoveNulls({
            NamaBarangCol,
            KeteranganCol,
            PenyebabCol,
            KonversiCol
        }) & DayColNames,

    Selected =
        Table.SelectColumns(
            Source,
            ColsToKeep,
            MissingField.Ignore
        ),

    TypeSpec =
        List.RemoveNulls({
            if NamaBarangCol <> null then {NamaBarangCol, type text} else null,
            if KeteranganCol <> null then {KeteranganCol, type text} else null,
            if PenyebabCol <> null then {PenyebabCol, type text} else null,
            if KonversiCol <> null then {KonversiCol, type number} else null
        })
        &
        List.Transform(DayColNames, each {_, type number}),

    ChangedType =
        Table.TransformColumnTypes(Selected, TypeSpec),

    ReplaceNullDays =
        Table.ReplaceValue(
            ChangedType,
            null,
            0,
            Replacer.ReplaceValue,
            DayColNames
        ),

    RenameMeta =
        List.RemoveNulls({
            if NamaBarangCol <> null and NamaBarangCol <> "NAMA BARANG"
                then {NamaBarangCol, "NAMA BARANG"} else null,

            if KeteranganCol <> null and KeteranganCol <> "KETERANGAN"
                then {KeteranganCol, "KETERANGAN"} else null,

            if PenyebabCol <> null and PenyebabCol <> "PENYEBAB TERJADINYA WASTE"
                then {PenyebabCol, "PENYEBAB TERJADINYA WASTE"} else null,

            if KonversiCol <> null and KonversiCol <> "KONVERSI"
                then {KonversiCol, "KONVERSI"} else null
        }),

    RenameDays =
        List.Transform(
            AvailableDayIndices,
            each {AllColumns{_}, Text.From(_ - MetaCount + 1)}
        ),

    AllRenames = RenameMeta & RenameDays,

    Renamed =
        if List.IsEmpty(AllRenames)
        then ReplaceNullDays
        else Table.RenameColumns(ReplaceNullDays, AllRenames),

    EnsureNama =
        if List.Contains(Table.ColumnNames(Renamed), "NAMA BARANG")
        then Renamed
        else Table.AddColumn(Renamed, "NAMA BARANG", each null, type text),

    EnsureKet =
        if List.Contains(Table.ColumnNames(EnsureNama), "KETERANGAN")
        then EnsureNama
        else Table.AddColumn(EnsureNama, "KETERANGAN", each null, type text),

    EnsurePenyebab =
        if List.Contains(Table.ColumnNames(EnsureKet), "PENYEBAB TERJADINYA WASTE")
        then EnsureKet
        else Table.AddColumn(EnsureKet, "PENYEBAB TERJADINYA WASTE", each null, type text),

    EnsureKonversi =
        if List.Contains(Table.ColumnNames(EnsurePenyebab), "KONVERSI")
        then EnsurePenyebab
        else Table.AddColumn(EnsurePenyebab, "KONVERSI", each 0, type number),

    DayColStandard =
        List.Transform(
            AvailableDayIndices,
            each Text.From(_ - MetaCount + 1)
        ),

    // Sama seperti logika lama: hanya proses baris yang punya NAMA BARANG
    FilterNama =
        Table.SelectRows(
            EnsureKonversi,
            each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
        ),

    Unpivot =
        if List.IsEmpty(DayColStandard)
        then
            Table.FromColumns(
                { {}, {}, {}, {}, {}, {} },
                {
                    "NAMA BARANG",
                    "KETERANGAN",
                    "PENYEBAB TERJADINYA WASTE",
                    "KONVERSI",
                    "Attribute",
                    "Qty"
                }
            )
        else
            Table.Unpivot(
                FilterNama,
                DayColStandard,
                "Attribute",
                "Qty"
            ),

    TypedAttr =
        Table.TransformColumnTypes(
            Unpivot,
            {{"Attribute", Int64.Type}}
        )
in
    TypedAttr;

shared STG_AllBreakdown = let
    Promix00 = fnBreakdownUnified(
        "BOM [Promix 00 & 04]",
        fnLoadMenuInput("IPT_PROMIX_00", fnHeaderPromix),
        "INPUT PENJUALAN DINE IN/TAKE AWAY 00", "BOM", false),

    Promix04 = fnBreakdownUnified(
        "BOM [Promix 00 & 04]",
        fnLoadMenuInput("IPT_PROMIX_04", fnHeaderPromix04, "rotated"),
        "INPUT PENJUALAN DINE IN/TAKE AWAY 04", "SO", true),

    CancelNota = fnBreakdownUnified(
        "Cancel Nota [Waste CN Dine In & TA]",
        fnLoadMenuInput("IPT_WASTE_CN", fnHeaderPromix),
        "WASTE PORSI CANCELNOTA DINE IN/TAKE AWAY", "WASTE", false),

    TrialPorsi = fnBreakdownUnified(
        "Trial Porsi [Trial Porsi]",
        fnLoadMenuInput("IPT_TRIAL_PORSI", fnHeaderPromix),
        "TRIAL PORSI", "TRIAL", false),

    WasteHandling = fnBreakdownUnified(
        "Waste Handling [Waste Handling]",
        fnLoadMenuInput("IPT_WASTE_HANDLING_DINE_IN", fnHeaderPromix),
        "WASTEPORSI DINEIN KARNAHANDLING", "WASTE", false),

    Combined = Table.Combine({Promix00, Promix04, CancelNota, TrialPorsi, WasteHandling}),
    #"Added Custom" = Table.AddColumn(Combined, "KETERANGAN", each if [SOURCE DATA] = "WASTE PORSI CANCELNOTA DINE IN/TAKE AWAY" then "Cancel Nota" else if [SOURCE DATA] = "WASTEPORSI DINEIN KARNAHANDLING" then "Handling" else if [SOURCE DATA] = "TRIAL PORSI" then "TRIAL" else if [SOURCE DATA] = "INPUT PENJUALAN DINE IN/TAKE AWAY 00" then "BOM" else if [SOURCE DATA] = "INPUT PENJUALAN DINE IN/TAKE AWAY 04" then "SO" else " "),
    #"Added Custom1" = Table.AddColumn(
    #"Added Custom",
    "PENYEBAB TERJADINYA WASTE",
    each if [SOURCE DATA] = "WASTE PORSI CANCELNOTA DINE IN/TAKE AWAY"
        then [NAMA BARANG] & " Karena Cancel Nota"
        else if [SOURCE DATA] = "WASTEPORSI DINEIN KARNAHANDLING"
        then [NAMA BARANG] & " Karena Handling"
        else " "
)
in
    #"Added Custom1";

shared SRC_AllSources = let
    //==============================================================
    // 0. FLAG BOM CONFIG + HELPER
    //==============================================================
    BOMFlagCols =
        {
            "BOM [Promix 00 & 04]",
            "Cancel Nota [Waste CN Dine In & TA]",
            "Trial Porsi [Trial Porsi]",
            "Waste Handling [Waste Handling]"
        },

    FlagToString = (v) as text =>
        if v = null then "" else Text.From(v),

    FlagToLogical = (v) as nullable logical =>
        let
            s = Text.Upper(Text.Trim(FlagToString(v)))
        in
            if s = "TRUE" then true
            else if s = "FALSE" then false
            else null,

    // 🔥 FIX: AnyTrueIgnoreNA — hapus List.Transform & List.IsEmpty redundan.
    AnyTrueIgnoreNA = (values as list) as logical =>
        let
            Converted = List.Transform(values, each FlagToLogical(_)),
            NonNull = List.Select(Converted, each _ <> null),
            Result = List.AnyTrue(NonNull)
        in
            Result,

    //==============================================================
    // 1. KONVERSI
    // 🔥 FIX: Hapus KonversiFiltered. Pakai KonversiRaw langsung.
    //    Filter KODE BARANG <> null HANYA di BOMTrueFalseSource & Kategori.
    //    NamaItem_SOHarian & NamaItem_BarangMasukKeluar TIDAK filter KODE BARANG.
    //==============================================================
    KonversiRaw =
        Excel.CurrentWorkbook(){[Name="Database_Konversi"]}[Content],

    KonversiTyped =
        Table.TransformColumnTypes(
            KonversiRaw,
            {
                {"NAMA BARANG", type text},
                {"KODE BARANG", type text},
                {"ITEM STOCK OPNAME", type text},
                {"SATUAN", type text},
                {"Konversi", type number},
                {"SATUAN 2", type text},
                {"INPUT SO HARIAN", type text},
                {"INPUT BARANG MASUK/KELUAR", type text},
                {"LINK", type text},
                {"Helper", type text},
                {"KATEGORI", type text},
                {"STATUS", type text},
                {"BOM [Promix 00 & 04]", type text},
                {"Cancel Nota [Waste CN Dine In & TA]", type text},
                {"Trial Porsi [Trial Porsi]", type text},
                {"Waste Handling [Waste Handling]", type text}
            }
        ),

    // 🔥 FIX P1-4a: Pre-convert 4 BOM flag text -> logical SEKALI di sini.
    //    N/A -> false (dianggap bukan flag aktif)
    KonversiWithFlags =
        Table.TransformColumns(
            KonversiTyped,
            List.Transform(
                BOMFlagCols,
                (c) => {
                    c,
                    (v) => let lg = FlagToLogical(v) in if lg = null then false else lg,
                    type logical
                }
            )
        ),

    Konversi =
        Table.Buffer(KonversiWithFlags),

    //==============================================================
    // 2. BOM TRUE-FALSE
    // 🔥 FIX: Tambah filter KODE BARANG valid di sini
    //    (sebelumnya dapat dari KonversiFiltered yang sekarang dihapus)
    //==============================================================
    BOMTrueFalseSource =
        Table.SelectRows(
            Konversi,
            each
                let
                    nama = Record.FieldOrDefault(_, "NAMA BARANG", null),
                    namaValid =
                        nama <> null
                        and Text.Trim(Text.From(nama)) <> "",

                    // 🔥 TAMBAHAN: KODE BARANG valid (hanya untuk BOM)
                    kode = Record.FieldOrDefault(_, "KODE BARANG", null),
                    kodeValid =
                        kode <> null
                        and Text.Trim(Text.From(kode)) <> "",

                    adaFlagTrue =
                        List.AnyTrue(
                            List.Transform(
                                BOMFlagCols,
                                (c) => Record.FieldOrDefault(_, c, false) = true
                            )
                        )
                in
                    namaValid and kodeValid and adaFlagTrue
        ),

    BOMTrueFalse =
        Table.Buffer(
            Table.Group(
                BOMTrueFalseSource,
                {"NAMA BARANG"},
                List.Transform(
                    BOMFlagCols,
                    (c) => {
                        c,
                        each List.AnyTrue(Table.Column(_, c)),
                        type logical
                    }
                )
            )
        ),

    //==============================================================
    // 3. BOM TRIAL
    //==============================================================
    BOMTrialRaw =
        Excel.CurrentWorkbook(){[Name="DBS_BARANG_TRIAL"]}[Content],

    BOMTrialBaseCols =
        {
            "Nama Barang Grup Barang",
            "NAMA BARANG",
            "Kuantitas"
        },

    BOMTrialSelected =
        Table.SelectColumns(
            BOMTrialRaw,
            BOMTrialBaseCols & BOMFlagCols,
            MissingField.Ignore
        ),

    BOMTrialTyped =
        Table.TransformColumnTypes(
            BOMTrialSelected,
            List.Select(
                {
                    {"Nama Barang Grup Barang", type text},
                    {"NAMA BARANG", type text},
                    {"Kuantitas", Int64.Type}
                }
                &
                List.Transform(BOMFlagCols, each {_, type text}),
                each List.Contains(Table.ColumnNames(BOMTrialSelected), _{0})
            )
        ),

    BOMTrialEnsureFlags =
        List.Accumulate(
            BOMFlagCols,
            BOMTrialTyped,
            (state, c) =>
                if List.Contains(Table.ColumnNames(state), c) then state
                else Table.AddColumn(state, c, each null, type text)
        ),

    BOMTrialLogical =
        Table.TransformColumns(
            BOMTrialEnsureFlags,
            List.Transform(
                BOMFlagCols,
                (c) =>
                    {
                        c,
                        (v) =>
                            let lg = FlagToLogical(v) in
                            if lg = null then false else lg,
                        type logical
                    }
            )
        ),

    BOMTrial =
        Table.Buffer(BOMTrialLogical),

    //==============================================================
    // 4. BOM MAIN
    //==============================================================
    BOMRaw =
        Table.SelectColumns(
            Excel.CurrentWorkbook(){[Name="DBS_BOM"]}[Content],
            {
                "Nama Barang Grup Barang",
                "NAMA BARANG",
                "Kuantitas",
                "Satuan2"
            },
            MissingField.Ignore
        ),

    BOMTyped =
        Table.TransformColumnTypes(
            BOMRaw,
            {
                {"Nama Barang Grup Barang", type text},
                {"NAMA BARANG", type text},
                {"Kuantitas", type number},
                {"Satuan2", type text}
            }
        ),

    BOMJoined =
        Table.NestedJoin(
            BOMTyped,
            {"NAMA BARANG"},
            BOMTrueFalse,
            {"NAMA BARANG"},
            "J",
            JoinKind.LeftOuter
        ),

    BOMExpanded =
        Table.ExpandTableColumn(
            BOMJoined,
            "J",
            BOMFlagCols,
            BOMFlagCols
        ),

    BOMExpandedFinal =
        Table.SelectColumns(
            BOMExpanded,
            {
                "Nama Barang Grup Barang",
                "NAMA BARANG",
                "Kuantitas"
            }
            & BOMFlagCols,
            MissingField.Ignore
        ),

    BOMTrialFinal =
        Table.SelectColumns(
            BOMTrial,
            {
                "Nama Barang Grup Barang",
                "NAMA BARANG",
                "Kuantitas"
            }
            & BOMFlagCols,
            MissingField.Ignore
        ),

    BOMCombined =
        Table.Combine({BOMExpandedFinal, BOMTrialFinal}),

    BOMFiltered =
        Table.SelectRows(
            BOMCombined,
            each [Nama Barang Grup Barang] <> null
                and [Nama Barang Grup Barang] <> "KUAH BAKSO"
        ),

    BOM =
        Table.Buffer(BOMFiltered),

    //==============================================================
    // 5. KATEGORI
    // ✅ Sudah punya filter KODE BARANG sendiri — tidak berubah
    //==============================================================
    Kategori = Table.Buffer(
        Table.SelectColumns(
            Table.SelectRows(
                Konversi,
                each Record.FieldOrDefault(_, "KODE BARANG", null) <> null
                    and Record.FieldOrDefault(_, "KODE BARANG", null) <> ""
            ),
            {"NAMA BARANG", "KATEGORI", "STATUS", "SATUAN"},
            MissingField.Ignore
        )
    ),

    //==============================================================
    // 6. MENU
    //==============================================================
    MenuRaw = Table.TransformColumnTypes(
        Excel.CurrentWorkbook(){[Name="DBS_MENU"]}[Content],
        {
            {"Menu", type text},
            {"Dine In/Take Away", type text},
            {"Grup Menu", type text},
            {"Aktif", type text}
        }
    ),

    Menu = Table.Buffer(
        Table.SelectRows(MenuRaw, each [Aktif] = "YA")
    ),

    //==============================================================
    // 7. TRIAL SUSUT RAW
    //==============================================================
    TrialSusutRaw = Table.Buffer(
        Table.TransformColumnTypes(
            Excel.CurrentWorkbook(){[Name="DBS_TRIAL_DAN_SUSUT"]}[Content],
            {
                {"Helper", type any},
                {"NAMA BARANG", type text},
                {"KETERANGAN", type any},
                {"SATUAN", type text},
                {"KONVERSI", type number},
                {"LINK BARANG", type any}
            }
        )
    ),

    //==============================================================
    // 8. WASTE BnP
    //==============================================================
    WasteBnP = Table.Buffer(
        Table.TransformColumnTypes(
            Excel.CurrentWorkbook(){[Name="SRC_WASTE_Bnp"]}[Content],
            {
                {"Helper", type text},
                {"NAMA BARANG", type text},
                {"KETERANGAN", type text},
                {"PENYEBAB TERJADINYA WASTE", type text},
                {"SATUAN", type text},
                {"LINK BARANG", type text},
                {"KONVERSI", type number}
            }
        )
    ),

    //==============================================================
    // 9. SUSUT CABE
    //==============================================================
    SusutCabeRaw = Excel.CurrentWorkbook(){[Name="Tabel_SUSUT_CABE"]}[Content],

    SusutCabeNoCol2 = Table.RemoveColumns(SusutCabeRaw, {"Column2"}, MissingField.Ignore),

    SusutCabeHdr = Table.PromoteHeaders(SusutCabeNoCol2, [PromoteAllScalars = true]),

    SusutCabeRen = Table.RenameColumns(
        SusutCabeHdr,
        {{"DATA MONITORING SUSUT CABE", "NAMA BARANG"}},
        MissingField.Ignore
    ),

    SusutCabeDayCols = List.Select(Table.ColumnNames(SusutCabeRen), each _ <> "NAMA BARANG"),

    SusutCabeTyped = Table.TransformColumnTypes(
        SusutCabeRen,
        {{"NAMA BARANG", type text}} & List.Transform(SusutCabeDayCols, each {_, Int64.Type})
    ),

    SusutCabeFilt = Table.SelectRows(
        SusutCabeTyped,
        each [NAMA BARANG] = "Susut harian aktual di resto"
    ),

    SusutCabeRen2 = Table.ReplaceValue(
        SusutCabeFilt,
        "Susut harian aktual di resto",
        "CABE RAWIT - RESTO (V.20)",
        Replacer.ReplaceValue,
        {"NAMA BARANG"}
    ),

    SusutCabeUnp = Table.UnpivotOtherColumns(
        SusutCabeRen2,
        {"NAMA BARANG"},
        "Attribute",
        "Value"
    ),

    SusutCabeSrc = Table.AddColumn(SusutCabeUnp, "SOURCE DATA", each "SUSUT", type text),

    SusutCabe = Table.Buffer(
        Table.AddColumn(SusutCabeSrc, "JENIS", each "SUSUT", type text)
    ),

    //==============================================================
    // 10. MAPPING
    //==============================================================
    MappingSO =
        Table.RemoveColumns(
            Konversi,
            {
                "KODE BARANG",
                "SATUAN",
                "SATUAN 2",
                "INPUT SO HARIAN",
                "INPUT BARANG MASUK/KELUAR",
                "Helper",
                "KATEGORI",
                "STATUS",
                "BOM [Promix 00 & 04]",
                "Cancel Nota [Waste CN Dine In & TA]",
                "Trial Porsi [Trial Porsi]",
                "Waste Handling [Waste Handling]"
            },
            MissingField.Ignore
        ),

    MappingSusut =
        Table.RemoveColumns(
            TrialSusutRaw,
            {"Helper", "KETERANGAN", "SATUAN"},
            MissingField.Ignore
        ),

    MappingWasteBnP =
        Table.RemoveColumns(
            Table.SelectRows(
                WasteBnP,
                each [NAMA BARANG] <> null and [NAMA BARANG] <> ""
            ),
            {"Helper", "SATUAN"},
            MissingField.Ignore
        ),

    //==============================================================
    // 11. RFC DATABASE SUSUT & TRIAL
    //==============================================================
    RFC_Database_Susut =
        Table.RemoveColumns(
            Table.SelectRows(TrialSusutRaw, each [Helper] = null),
            {"Helper", "LINK BARANG"},
            MissingField.Ignore
        ),

    RFC_Database_Trial = RFC_Database_Susut,

    //==============================================================
    // 12. RFC DATABASE MENU
    //==============================================================
    Menu_NonTrial = Table.Buffer(
        Table.SelectColumns(
            Table.SelectRows(Menu, each [Grup Menu] <> "07.TRIAL"),
            {"Menu"}
        )
    ),

    Menu_NonTrial_Full = Table.Buffer(
        Table.RemoveColumns(
            Table.SelectRows(Menu, each [Grup Menu] <> "07.TRIAL"),
            {"Dine In/Take Away", "Grup Menu", "Aktif", "No"},
            MissingField.Ignore
        )
    ),

    Menu_All_Full =
        Table.RemoveColumns(
            Menu,
            {"Dine In/Take Away", "Grup Menu", "Aktif", "No"},
            MissingField.Ignore
        ),

    Menu_Promix00 = Menu_NonTrial,
    Menu_Promix04 = Menu_NonTrial,
    Menu_WasteHandling = Menu_NonTrial_Full,
    Menu_WasteCN = Menu_NonTrial_Full,
    Menu_TrialPorsi = Menu_All_Full,

    //==============================================================
    // 13. RFC NAMA ITEM
    //==============================================================
    // ✅ NamaItem_StockAwal: filter KODE BARANG <> null and <> "0" (sudah benar)
    NamaItem_StockAwal =
        Table.SelectColumns(
            Table.SelectRows(
                Konversi,
                each Record.FieldOrDefault(_, "KODE BARANG", null) <> null
                    and Record.FieldOrDefault(_, "KODE BARANG", null) <> "0"
                    and Record.FieldOrDefault(_, "INPUT SO HARIAN", null) = "YA"
            ),
            {"NAMA BARANG", "SATUAN"},
            MissingField.Ignore
        ),

    // 🔥 NamaItem_SOHarian: TIDAK filter KODE BARANG (sesuai instruksi)
    NamaItem_SOHarian =
        Table.SelectColumns(
            Table.SelectRows(
                Konversi,
                each Record.FieldOrDefault(_, "INPUT SO HARIAN", null) = "YA"
                    and Record.FieldOrDefault(_, "Helper", null) <> "HIDE"
            ),
            {
                "NAMA BARANG",
                "KODE BARANG",
                "ITEM STOCK OPNAME",
                "SATUAN",
                "Konversi"
            },
            MissingField.Ignore
        ),

    // 🔥 NamaItem_BarangMasukKeluar: TIDAK filter KODE BARANG (sesuai instruksi)
    NamaItem_BarangMasukKeluar =
        Table.SelectColumns(
            Table.SelectRows(
                Konversi,
                each Record.FieldOrDefault(_, "INPUT BARANG MASUK/KELUAR", null) = "YA"
                    and Record.FieldOrDefault(_, "Helper", null) <> "HIDE"
            ),
            {
                "NAMA BARANG",
                "KODE BARANG",
                "ITEM STOCK OPNAME",
                "SATUAN",
                "Konversi"
            },
            MissingField.Ignore
        ),

    NamaItem_BarangMasuk = NamaItem_BarangMasukKeluar,
    NamaItem_BarangKeluar = NamaItem_BarangMasukKeluar

in
    [
        BOM = BOM,
        Konversi = Konversi,
        Kategori = Kategori,
        Menu = Menu,
        TrialSusutRaw = TrialSusutRaw,
        WasteBnP = WasteBnP,
        SusutCabe = SusutCabe,

        MappingSO = MappingSO,
        MappingSusut = MappingSusut,
        MappingWasteBnP = MappingWasteBnP,

        RFC_Database_Susut = RFC_Database_Susut,
        RFC_Database_Trial = RFC_Database_Trial,

        Menu_Promix00 = Menu_Promix00,
        Menu_Promix04 = Menu_Promix04,
        Menu_WasteHandling = Menu_WasteHandling,
        Menu_WasteCN = Menu_WasteCN,
        Menu_TrialPorsi = Menu_TrialPorsi,

        NamaItem_StockAwal = NamaItem_StockAwal,
        NamaItem_SOHarian = NamaItem_SOHarian,
        NamaItem_BarangMasuk = NamaItem_BarangMasuk,
        NamaItem_BarangKeluar = NamaItem_BarangKeluar
    ];

shared CFG_InputHarian = 
let
    Config = [
        MetaCount = 5,
        DayCount = 31,
        DayOrderMode = "standard",
        AttributeName = "Attribute",
        ValueName = "Qty",
        AttributeType = Int64.Type,
        EnsureAllDays = true,
        ReplaceNullsWithZero = true,
        FilterBlankKey = false,
        KeyColumn = "NAMA BARANG",
        MetaMap = {
            [SourceIndex = 0, Target = "NAMA BARANG", Type = type text],
            [SourceIndex = 2, Target = "ITEM STOCK OPNAME", Type = type text],
            [SourceIndex = 4, Target = "Konversi", Type = type number]
        }
    ]
in
    Config;

shared fnUnpivotTrialSusut = // fnUnpivotTrialSusut
(tableName as text) as table =>
let
    Source = Excel.CurrentWorkbook(){[Name=tableName]}[Content],
    DayCols = List.Transform({1..31}, Text.From),
    MetaCols = {"NAMA BARANG", "KETERANGAN", "KONVERSI"},
    ColsToKeep = MetaCols & DayCols,
    Selected = Table.SelectColumns(Source, ColsToKeep, MissingField.Ignore),
    ExistingMetaCols = List.Select(MetaCols, each List.Contains(Table.ColumnNames(Selected), _)),
    ExistingDayCols = List.Select(DayCols, each List.Contains(Table.ColumnNames(Selected), _)),
    TypeSpec = List.Transform(ExistingMetaCols, each if _ = "KONVERSI" then {_, type number} else {_, type text})
               & List.Transform(ExistingDayCols, each {_, type number}),
    Typed = Table.TransformColumnTypes(Selected, TypeSpec),
    AddMissingNama = if List.Contains(Table.ColumnNames(Typed), "NAMA BARANG") then Typed
                     else Table.AddColumn(Typed, "NAMA BARANG", each null, type text),
    AddMissingKet = if List.Contains(Table.ColumnNames(AddMissingNama), "KETERANGAN") then AddMissingNama
                    else Table.AddColumn(AddMissingNama, "KETERANGAN", each null, type text),
    AddMissingKonversi = if List.Contains(Table.ColumnNames(AddMissingKet), "KONVERSI") then AddMissingKet
                         else Table.AddColumn(AddMissingKet, "KONVERSI", each 0, type number),
    Replaced = Table.ReplaceValue(AddMissingKonversi, null, 0, Replacer.ReplaceValue, ExistingDayCols & {"KONVERSI"}),
    Unpivot = if List.IsEmpty(ExistingDayCols)
              then Table.FromColumns({{},{},{},{},{}}, {"NAMA BARANG","KETERANGAN","KONVERSI","Attribute","Qty"})
              else Table.Unpivot(Replaced, ExistingDayCols, "Attribute", "Qty"),
    TypedAttr = Table.TransformColumnTypes(Unpivot, {{"Attribute", Int64.Type}})
in
    TypedAttr;

shared fnSafeNumber =  (v as nullable any) as number =>
let
    IsNumber =
        v <> null
        and Value.Is(v, type number),

    TextValue =
        if IsNumber then
            ""
        else
            try Text.From(v) otherwise "",

    Trimmed =
        Text.Trim(TextValue),

    Result =
        if IsNumber then
            v
        else if Trimmed = "" then
            0
        else
            0
in
    Result;

shared #"Errors in Raw Rekap Mentah [FINAL]" = let
Source = #"Raw Rekap Mentah [FINAL]",
  #"Detected Type Mismatches" = let
    tableWithOnlyPrimitiveTypes = Table.SelectColumns(Source, Table.ColumnsOfType(Source, {type nullable number, type nullable text, type nullable logical, type nullable date, type nullable datetime, type nullable datetimezone, type nullable time, type nullable duration})),
    recordTypeFields = Type.RecordFields(Type.TableRow(Value.Type(tableWithOnlyPrimitiveTypes))),
    fieldNames = Record.FieldNames(recordTypeFields),
    fieldTypes = List.Transform(Record.ToList(recordTypeFields), each [Type]),
    pairs = List.Transform(List.Positions(fieldNames), (i) => {fieldNames{i}, (v) => if v = null or Value.Is(v, fieldTypes{i}) then v else error [Message = "The type of the value does not match the type of the column.", Detail = v], fieldTypes{i}})
in
    Table.TransformColumns(Source, pairs),
  #"Added Index" = Table.AddIndexColumn(#"Detected Type Mismatches", "Row Number" ,1),
  #"Kept Errors" = Table.SelectRowsWithErrors(#"Added Index", {"KATEGORI", "SOURCE DATA", "JENIS", "STATUS", "NAMA BARANG", "KETERANGAN", "PENYEBAB TERJADINYA WASTE", "SATUAN", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31"}),
  #"Reordered Columns" = Table.ReorderColumns(#"Kept Errors", {"Row Number", "KATEGORI", "SOURCE DATA", "JENIS", "STATUS", "NAMA BARANG", "KETERANGAN", "PENYEBAB TERJADINYA WASTE", "SATUAN", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31"})
in
  #"Reordered Columns";

shared #"RFC_Kode Barang" = let
    Source = #"RFC_Nama Item dan Konversi SO Harian",
    #"Filtered Rows" = Table.SelectRows(Source, each ([KODE BARANG] <> null)),
    #"Removed Columns" = Table.RemoveColumns(#"Filtered Rows",{"ITEM STOCK OPNAME", "Konversi"})
in
    #"Removed Columns";