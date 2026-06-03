using StudentCompanion.Application.CampusNavigation;

namespace SmartStudentCompanion.Api.Endpoints;

public static class CampusNavigationEndpoints
{
    public static IEndpointRouteBuilder MapCampusNavigationEndpoints(
        this IEndpointRouteBuilder endpointRouteBuilder)
    {
        var app = endpointRouteBuilder.MapGroup("/api")
            .WithTags("Campus Navigation Endpoints");

        app.MapGet("/campuses", () => Results.Ok(CampusData.Campuses))
            .Produces<Campus[]>(StatusCodes.Status200OK)
            .WithName("GetCampuses")
            .WithSummary("List all campuses")
            .WithDescription(
                "Returns the four UT Capitole sites (Arsenal, Anciennes Facultés, Manufacture des Tabacs, TSE) with their GPS coordinates and short codes. Static data, served without any database call.");

        app.MapGet("/rooms/{code}", (string code) =>
            {
                var location = RoomCodeParser.Parse(code);
                return location.Recognized
                    ? Results.Ok(location)
                    : Results.NotFound(location);
            })
            .Produces<RoomLocation>(StatusCodes.Status200OK)
            .Produces<RoomLocation>(StatusCodes.Status404NotFound)
            .WithName("GetRoomLocation")
            .WithSummary("Resolve a room code")
            .WithDescription(
                "Parses a room code such as MF410 (Manufacture, building F, floor 4, room 10) or a named amphitheatre such as 'Amphi Cujas' into its campus, building, floor and room number. Returns 200 with the resolved location when the code is recognized, or 404 with an explanatory 'note' when it cannot be understood.");

        app.MapGet("/navigation/route", (string from, string to) =>
            {
                var origin = RoomCodeParser.Parse(from);
                var destination = RoomCodeParser.Parse(to);
                var estimate = WalkTimeCalculator.Estimate(origin, destination);
                return estimate.TotalMinutes is null
                    ? Results.BadRequest(estimate)
                    : Results.Ok(estimate);
            })
            .Produces<WalkEstimate>(StatusCodes.Status200OK)
            .Produces<WalkEstimate>(StatusCodes.Status400BadRequest)
            .WithName("GetRoute")
            .WithSummary("Estimate walking time between two rooms")
            .WithDescription(
                "Estimates the walking time between two room codes (e.g. from=MF410&to=AR152), split into vertical (floors) and horizontal (corridor/campus) minutes, and classified as same-room, same-building, same-campus or cross-campus. Returns 400 when either code cannot be parsed.");

        app.MapPost("/navigation/nearest", (NearestRequest request) =>
            {
                if (!GeoLocator.IsValid(request.Lat, request.Lng))
                {
                    return Results.BadRequest(
                        "lat must be in [-90, 90] and lng in [-180, 180].");
                }

                return Results.Ok(GeoLocator.FindNearest(request.Lat, request.Lng));
            })
            .Produces<NearestResult>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status400BadRequest)
            .WithName("GetNearestCampus")
            .WithSummary("Nearest campus from GPS")
            .WithDescription(
                "Given a GPS position { lat, lng }, returns the nearest campus and its distance in metres (Haversine great-circle). Once per-building coordinates are filled in CampusData.BuildingCoordinates, the nearest building and its distance are returned too (otherwise null). Returns 400 for out-of-range coordinates.");

        return app;
    }
}
