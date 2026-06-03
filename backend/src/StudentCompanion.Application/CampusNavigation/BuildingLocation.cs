namespace StudentCompanion.Application.CampusNavigation;

/// <summary>
///     A building with its GPS coordinates. Used by the "nearest" lookup to refine
///     a position down to a specific building rather than just a campus. The
///     registry lives in <see cref="CampusData.BuildingCoordinates" /> and is
///     filled in by hand as real coordinates are gathered.
/// </summary>
public sealed record BuildingLocation(
    string Campus,
    string Building,
    double Latitude,
    double Longitude);
