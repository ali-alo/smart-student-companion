using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace StudentCompanion.Application.CampusNavigation;

/// <summary>
///     Derives a room's location purely from its code. The standard pattern is a
///     2-letter prefix followed by 2-3 digits, where the first digit is the floor
///     and the rest is the room number — e.g. <c>MF410</c> = Manufacture, building
///     F, floor 4, room 10. Named amphitheatres (e.g. "Amphi Dupeyroux") are
///     matched against <see cref="CampusData.AmphiByName" />.
/// </summary>
public static partial class RoomCodeParser
{
    [GeneratedRegex(
        @"^(?<prefix>[A-Z]{1,2})(?<digits>\d{2,3})(?<suffix>[A-Z])?$")]
    private static partial Regex StandardCodeRegex();

    public static RoomLocation Parse(string? rawCode)
    {
        var raw = rawCode?.Trim() ?? string.Empty;
        var normalized = NormalizeCode(raw);

        if (normalized.Length == 0)
        {
            return Unrecognized(raw, "Empty room code");
        }

        // Amphitheatres are named, not coded (e.g. "Amphi Dupeyroux").
        if (normalized.StartsWith("AMPHI", StringComparison.Ordinal))
        {
            return ParseAmphi(raw, normalized);
        }

        var match = StandardCodeRegex().Match(normalized);
        if (!match.Success)
        {
            return Unrecognized(raw,
                "Code does not match the expected pattern");
        }

        var prefix = match.Groups["prefix"].Value;
        var digits = match.Groups["digits"].Value;
        var suffix = match.Groups["suffix"].Success
            ? match.Groups["suffix"].Value
            : null;

        var (campus, building) = ResolvePrefix(prefix);
        if (campus is null)
        {
            return Unrecognized(raw, $"Unknown campus prefix '{prefix}'");
        }

        if (building is not null && !IsKnownBuilding(campus.Name, building))
        {
            return Unrecognized(raw,
                $"Unknown building '{building}' on {campus.Name}");
        }

        var floor = digits[0] - '0';
        var roomNumber = int.Parse(digits[1..]);
        var note = suffix is null ? null : $"Room suffix '{suffix}' present";

        return new RoomLocation(
            raw, true, campus.Name, campus.Code, building, floor, roomNumber,
            note);
    }

    private static (Campus? Campus, string? Building) ResolvePrefix(
        string prefix)
    {
        switch (prefix)
        {
            case "AR":
                return (CampusData.FindByName(CampusData.Arsenal), null);
            case "AF":
                return (CampusData.FindByName(CampusData.AnciennesFacultes),
                    null);
            case "PC":
                // Anciennes Facultés, Sciences Po building.
                return (CampusData.FindByName(CampusData.AnciennesFacultes),
                    "Sciences Po");
            case "R":
                // Arsenal — Rempart wing on the east side of the site. Shares
                // codes with the "AMPHI REMPART 1/3" entries (R029 / R031).
                return (CampusData.FindByName(CampusData.Arsenal), "Rempart");
        }

        // Manufacture: 'M' + building letter (MB, MC, MF, ...).
        if (prefix.Length == 2 && prefix[0] == 'M')
        {
            return (CampusData.FindByName(CampusData.Manufacture),
                prefix[1].ToString());
        }

        return (null, null);
    }

    /// <summary>
    ///     Rejects well-formed codes that reference a building which does not
    ///     exist on the campus (e.g. MZ410). Campuses without a whitelist entry
    ///     in <see cref="CampusData.KnownBuildingsByCampus" /> impose no
    ///     restriction (Arsenal / Anciennes Facultés carry no per-room building
    ///     letter).
    /// </summary>
    private static bool IsKnownBuilding(string campus, string building)
    {
        return !CampusData.KnownBuildingsByCampus.TryGetValue(
                   campus, out var buildings)
               || buildings.Contains(building);
    }

    private static RoomLocation ParseAmphi(string raw, string normalized)
    {
        var name = normalized["AMPHI".Length..];

        if (name.Length == 0)
        {
            return new RoomLocation(raw, false, "Unknown campus", string.Empty,
                null, null, null, "Amphitheatre name missing");
        }

        if (CampusData.AmphiByName.TryGetValue(name, out var entry))
        {
            var campus = CampusData.FindByName(entry.Campus)!;
            return new RoomLocation(raw, true, campus.Name, campus.Code,
                entry.Building, entry.Floor, null,
                $"Amphi {entry.DisplayName}");
        }

        return new RoomLocation(raw, false, "Unknown campus", string.Empty,
            null, null, null,
            $"Amphi {ToTitleCase(name)}: campus unknown");
    }

    /// <summary>
    ///     Uppercases, strips accents (Héritier → HERITIER), and removes everything
    ///     that is not a letter or digit. This makes user input like
    ///     "Amphi Michel-Despax" or "AMPHI D P.RAYNAUD" match the lookup keys
    ///     "MICHELDESPAX" / "DPRAYNAUD".
    /// </summary>
    private static string NormalizeCode(string raw)
    {
        var stripped = StripDiacritics(raw).ToUpperInvariant();
        return Regex.Replace(stripped, @"[^A-Z0-9]", string.Empty);
    }

    private static string StripDiacritics(string value)
    {
        var decomposed = value.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) !=
                UnicodeCategory.NonSpacingMark)
            {
                sb.Append(c);
            }
        }

        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private static string ToTitleCase(string value)
    {
        return value.Length == 0
            ? value
            : char.ToUpperInvariant(value[0]) + value[1..].ToLowerInvariant();
    }

    private static RoomLocation Unrecognized(string raw, string note)
    {
        return new RoomLocation(raw, false, "Unknown campus", string.Empty,
            null, null, null, note);
    }
}
