namespace StudentCompanion.Application.CampusNavigation;

/// <summary>
///     Result of a nearest-location lookup from a GPS position. The nearest
///     <see cref="Campus" /> is always returned. The nearest <see cref="Building" />
///     is only returned once building coordinates have been filled in
///     <see cref="CampusData.BuildingCoordinates" /> (otherwise it is null).
///     Distances are great-circle metres, rounded to the nearest metre.
/// </summary>
public sealed record NearestResult(
    Campus Campus,
    double CampusDistanceMeters,
    BuildingLocation? Building,
    double? BuildingDistanceMeters);
