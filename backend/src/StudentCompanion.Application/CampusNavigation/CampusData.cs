namespace StudentCompanion.Application.CampusNavigation;

public static class CampusData
{
    public const string Arsenal = "Arsenal";
    public const string AnciennesFacultes = "Anciennes Facultés";
    public const string Manufacture = "Manufacture des Tabacs";
    public const string Tse = "Toulouse School of Economics";

    /// <summary>Walking minutes when both rooms are on the same campus.</summary>
    public const int SameCampusMinutes = 2;

    public static readonly IReadOnlyList<Campus> Campuses =
    [
        new(Arsenal, "AR", 43.60672368097083, 1.4369848005507293),
        new(AnciennesFacultes, "AF", 43.6067507, 1.4383935),
        new(Manufacture, "M", 43.6055235, 1.4311716),
        new(Tse, "TSE", 43.60475547966615, 1.4349956553204677)
    ];

    /// <summary>Walking minutes between two different campuses (symmetric).</summary>
    public static readonly IReadOnlyDictionary<(string From, string To), int>
        WalkingMinutes =
            new Dictionary<(string, string), int>
            {
                [(Arsenal, AnciennesFacultes)] = 3,
                [(AnciennesFacultes, Arsenal)] = 3,
                [(Arsenal, Manufacture)] = 10,
                [(Manufacture, Arsenal)] = 10,
                [(AnciennesFacultes, Manufacture)] = 12,
                [(Manufacture, AnciennesFacultes)] = 12,
                [(Tse, Arsenal)] = 5,
                [(Arsenal, Tse)] = 5,
                [(Tse, AnciennesFacultes)] = 7,
                [(AnciennesFacultes, Tse)] = 7,
                [(Tse, Manufacture)] = 7,
                [(Manufacture, Tse)] = 7
            };

    /// <summary>
    ///     Default same-floor hallway time (in minutes) per campus. Used when two
    ///     rooms share a building; older / larger sites tend to have longer
    ///     corridors, hence the variation.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, int>
        HallwayMinutesByCampus =
            new Dictionary<string, int>
            {
                [Arsenal] = 4,
                [AnciennesFacultes] = 3,
                [Manufacture] = 2,
                [Tse] = 2
            };

    /// <summary>
    ///     Named amphitheatres found on the campus maps, keyed by an accent-stripped
    ///     upper-case name with non-alphanumeric characters removed (so "MICHELDESPAX"
    ///     matches "Michel-Despax" and "DPRAYNAUD" matches "D P.RAYNAUD"). The
    ///     optional <c>Building</c> is set when the amphi sits in a building that
    ///     the parser also recognises by code prefix (e.g. the Rempart building
    ///     shares "R" room codes with these amphis).
    /// </summary>
    public static readonly
        IReadOnlyDictionary<string, (string Campus, string? Building, int? Floor
            ,
            string DisplayName)> AmphiByName =
            new Dictionary<string, (string, string?, int?, string)>(
                StringComparer
                    .OrdinalIgnoreCase)
            {
                ["ADESPAX"] = (Arsenal, "A", 0, "A Despax"),
                ["MICHELDESPAX"] = (Arsenal, "A", 0, "A Despax"),
                ["BHEBRAUD"] = (Arsenal, "B", 0, "B Hébraud"),
                ["PIERREHEBRAUD"] = (Arsenal, "B", 0, "B Hébraud"),
                ["CMONTANE"] = (Arsenal, "C", 0, "C Montané"),
                ["MONTANEDELAROQUE"] = (Arsenal, "C", 0, "C Montané"),
                ["DPRAYNAUD"] = (Arsenal, "D", 0, "D P. Raynaud"),
                ["PIERRERAYNAUD"] = (Arsenal, "D", 0, "D P. Raynaud"),
                ["EMAURY"] = (Arsenal, "E", 0, "E Maury"),
                ["JACQUESMAURY"] = (Arsenal, "E", 0, "E Maury"),
                ["FDAUVILLIER"] = (Arsenal, "F", 0, "F Dauvillier"),
                ["JEANDAUVILLIER"] = (Arsenal, "F", 0, "F Dauvillier"),
                ["GOURLIAC"] = (Arsenal, "G", 0, "G Ourliac"),
                ["PAULOURLIAC"] = (Arsenal, "G", 0, "G Ourliac"),
                ["H"] = (Arsenal, "H", 0, "H"),
                ["IMESTRE"] = (Arsenal, "I", 0, "I Mestre"),
                ["ACHILLEMESTRE"] = (Arsenal, "I", 0, "I Mestre"),

                ["REMPART1"] = (Arsenal, "Rempart", 0, "Rempart 1"),
                ["REMPART3"] = (Arsenal, "Rempart", 0, "Rempart 3"),


                ["DUPEYROUX"] = (AnciennesFacultes, "A", 0, "Dupeyroux"),
                ["COUZINET"] = (AnciennesFacultes, "B", 0, "Couzinet"),
                ["BOYER"] = (AnciennesFacultes, "B", 0, "Boyer"),
                ["MARSAN"] = (AnciennesFacultes, "B", 0, "Marsan"),
                ["V"] = (AnciennesFacultes, "C", 0, "V"),
                ["CUJAS"] = (AnciennesFacultes, "D", 0, "Cujas"),

                ["JAURES"] = (AnciennesFacultes, "Sciences Po", 3, "Jaurès"),
                ["MONTESQUIEU"] = (AnciennesFacultes, "Sciences Po", 3,
                    "Montesquieu"),
                ["HERITIER"] =
                    (AnciennesFacultes, "Sciences Po", 3, "Héritier"),

                ["GUYISAAC"] = (Manufacture, "I", 0, "Guy-Isaac"),
                ["COLLOQUES"] = (Manufacture, "I", 0, "Colloques")
            };

    /// <summary>
    ///     Valid building codes per campus, used to reject room codes that are
    ///     well-formed but reference a building that does not exist (e.g. MZ410).
    ///     Only populated for campuses whose room codes carry a free-form building
    ///     letter — currently Manufacture ("M" + letter). Campuses with no entry
    ///     are left unrestricted (Arsenal / Anciennes Facultés have no per-room
    ///     building letter; "R"/"PC" buildings are hardcoded in the parser).
    /// </summary>
    public static readonly IReadOnlyDictionary<string, IReadOnlySet<string>>
        KnownBuildingsByCampus =
            new Dictionary<string, IReadOnlySet<string>>
            {
                [Manufacture] = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    "A", "B", "C", "D", "E", "F", "G", "H", "I", "Q", "S"
                }
            };

    public static readonly IReadOnlyList<BuildingLocation> BuildingCoordinates =
    [
        // ---- Arsenal --------------------------------------------------------
        new(Arsenal, "Rempart", 43.607685658799326, 1.4356103991682452),
        new(Arsenal, "AR", 43.60672368097083, 1.4369848005507293),
        new(Arsenal, "J", 43.60724107360581, 1.4357922856977081),

        // ---- Anciennes Facultés --------------------------------------------
        new(AnciennesFacultes, "PC", 43.60727493064508, 1.437935673762828),   // Puits Creusés

        // ---- Manufacture des Tabacs ----------------------------------------
        new(Manufacture, "MB", 43.60525180347148, 1.4317780653607657),
        new(Manufacture, "MC", 43.60539613923364, 1.4311317407255109),
        new(Manufacture, "ME", 43.605444567576384, 1.4319986770547304),
        new(Manufacture, "MF", 43.60568196791839, 1.431288528087272),
        new(Manufacture, "MS", 43.60543290298359, 1.4303907261321653),
        new(Manufacture, "MA", 43.60556246405946, 1.4316132031511546),
        new(Manufacture, "MD", 43.60508768243075, 1.4312795613558167),
        new(Manufacture, "MG", 43.60494695416025, 1.4318529860492222),
        new(Manufacture, "MH", 43.605478013942935, 1.4308148120949036),
        new(Manufacture, "MI", 43.60521204990861, 1.4320320978374494),
        new(Manufacture, "MQ", 43.60508181763171, 1.4322565650194234),
    ];

    /// <summary>
    ///     Looks up a campus by its canonical name (see the constants above).
    ///     This is the only behaviour on <see cref="CampusData" />: a pure index
    ///     into <see cref="Campuses" />. All policy/computation (walk times,
    ///     building validation, distances) lives in the feature classes that
    ///     consume this data — <see cref="WalkTimeCalculator" />,
    ///     <see cref="RoomCodeParser" /> and <see cref="GeoLocator" />.
    /// </summary>
    public static Campus? FindByName(string name)
    {
        return Campuses.FirstOrDefault(c => c.Name == name);
    }
}
