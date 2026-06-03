namespace StudentCompanion.Application.CampusNavigation;

/// <summary>Request body for the nearest-campus endpoint: a GPS position.</summary>
public sealed record NearestRequest(double Lat, double Lng);

/// <summary>
///     Finds the nearest campus — and, once building coordinates exist, the nearest
///     building — to a GPS position, using the Haversine great-circle distance.
/// </summary>
public static class GeoLocator
{
    private const double EarthRadiusMeters = 6_371_000;

    /// <summary>Validates that a coordinate pair is within the legal lat/lng range.</summary>
    public static bool IsValid(double lat, double lng) =>
        lat is >= -90 and <= 90 && lng is >= -180 and <= 180;

    public static NearestResult FindNearest(double lat, double lng)
    {
        // Campuses are always populated, so this is safe.
        var nearestCampus = CampusData.Campuses
            .Select(c => (Campus: c, Dist: DistanceMeters(lat, lng, c.Latitude, c.Longitude)))
            .OrderBy(x => x.Dist)
            .First();

        // Buildings are optional — only present once coordinates have been filled.
        BuildingLocation? building = null;
        double? buildingDist = null;
        if (CampusData.BuildingCoordinates.Count > 0)
        {
            var nearestBuilding = CampusData.BuildingCoordinates
                .Select(b => (Building: b, Dist: DistanceMeters(lat, lng, b.Latitude, b.Longitude)))
                .OrderBy(x => x.Dist)
                .First();
            building = nearestBuilding.Building;
            buildingDist = Math.Round(nearestBuilding.Dist);
        }

        return new NearestResult(
            nearestCampus.Campus,
            Math.Round(nearestCampus.Dist),
            building,
            buildingDist);
    }

    /// <summary>Great-circle distance between two coordinates, in metres.</summary>
    public static double DistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        var dLat = ToRadians(lat2 - lat1);
        var dLng = ToRadians(lng2 - lng1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
                + Math.Cos(ToRadians(lat1)) * Math.Cos(ToRadians(lat2))
                * Math.Sin(dLng / 2) * Math.Sin(dLng / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return EarthRadiusMeters * c;
    }

    private static double ToRadians(double degrees) => degrees * Math.PI / 180;
}
