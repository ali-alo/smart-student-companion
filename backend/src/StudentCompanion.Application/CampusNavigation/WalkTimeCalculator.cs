namespace StudentCompanion.Application.CampusNavigation;

/// <summary>
///     Tunable constants for the walking-time estimate. Defaults are rough guesses;
///     adjust them (or wire them to configuration) as real measurements come in.
/// </summary>
public sealed class WalkTimeOptions
{
    /// <summary>Minutes added per floor when leaving the origin / reaching the destination.</summary>
    public int MinutesPerFloor { get; init; } = 1;

    /// <summary>Horizontal walk within a single building.</summary>
    public int HallwayMinutes { get; init; } = 2;

    /// <summary>Horizontal walk between two different buildings on the same campus.</summary>
    public int InterBuildingSameCampusMinutes { get; init; } = 5;
}

/// <summary>
///     Estimates walking time between two rooms as:
///     <c>vertical(from) + horizontal + vertical(to)</c>, where the horizontal part
///     depends on whether the rooms are in the same building, same campus, or
///     different campuses.
/// </summary>
public static class WalkTimeCalculator
{
    public static WalkEstimate Estimate(RoomLocation from, RoomLocation to,
        WalkTimeOptions? options = null)
    {
        options ??= new WalkTimeOptions();

        if (!from.Recognized || !to.Recognized)
        {
            return new WalkEstimate(from, to, null,
                0, 0, "unknown",
                "Cannot estimate: one or both room codes were not recognised.");
        }

        if (IsSameRoom(from, to))
        {
            return new WalkEstimate(from, to, 0,
                0, 0, "same-room", null);
        }

        // Compute the horizontal step first because the vertical step depends
        // on it: inside the same building you only climb the floor *difference*,
        // but across buildings / campuses you must go down to the ground floor
        // to exit and back up at the destination.
        var (horizontal, level, note) = Horizontal(from, to, options);
        var vertical = level == "same-building"
            ? FloorDifferenceMinutes(from, to, options)
            : FloorMinutes(from, options) + FloorMinutes(to, options);

        return new WalkEstimate(from, to, vertical + horizontal, vertical,
            horizontal, level, note);
    }

    private static (int Minutes, string Level, string? Note) Horizontal(
        RoomLocation from, RoomLocation to, WalkTimeOptions options)
    {
        var sameCampus = string.Equals(from.CampusName, to.CampusName,
            StringComparison.Ordinal);

        if (!sameCampus)
        {
            return CampusData.WalkingMinutes.TryGetValue(
                (from.CampusName, to.CampusName), out var minutes)
                ? (minutes, "cross-campus", null)
                : (0, "cross-campus",
                    $"No walking time configured between {from.CampusName} and {to.CampusName}.");
        }

        // Same campus: distinguish buildings only when both are known (e.g. Manufacture MB vs MF).
        if (from.Building is not null && to.Building is not null)
        {
            var sameBuilding = string.Equals(from.Building, to.Building,
                StringComparison.OrdinalIgnoreCase);
            if (sameBuilding)
            {
                // Per-campus hallway time, falling back to the generic default
                // when the campus has no specific entry.
                var hallway = CampusData.HallwayMinutesByCampus.TryGetValue(
                    from.CampusName, out var perCampus)
                    ? perCampus
                    : options.HallwayMinutes;
                return (hallway, "same-building", null);
            }

            return (options.InterBuildingSameCampusMinutes, "same-campus",
                null);
        }

        // Same campus but buildings are not encoded (Arsenal / Anciennes codes).
        return (CampusData.SameCampusMinutes, "same-campus", null);
    }

    private static bool IsSameRoom(RoomLocation a, RoomLocation b)
    {
        return a.CampusName == b.CampusName
               && a.Building == b.Building
               && a.Floor == b.Floor
               && a.RoomNumber == b.RoomNumber;
    }

    private static int FloorMinutes(RoomLocation room, WalkTimeOptions options)
    {
        return room.Floor is > 0
            ? room.Floor.Value * options.MinutesPerFloor
            : 0;
    }

    private static int FloorDifferenceMinutes(RoomLocation from,
        RoomLocation to, WalkTimeOptions options)
    {
        return from.Floor is null || to.Floor is null
            ? 0
            : Math.Abs(to.Floor.Value - from.Floor.Value) *
              options.MinutesPerFloor;
    }
}
