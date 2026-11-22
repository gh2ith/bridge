using Bridgeway.Web.Identity;
using Bridgeway.Web.Services.Training;

namespace Bridgeway.Web.Api;

/// <summary>
/// Phase 6 API: QR attendance. Codes are issued by the host company, scanned by the company (individual codes) or from a
/// student's own account (shared codes), and expire after two minutes. Attendance never affects training hours.
/// </summary>
public static class AttendanceEndpoints
{
    public static void MapAttendanceApi(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").RequireAuthorization(PortalPolicies.SignedIn).AddEndpointFilter<AntiforgeryFilter>();

        api.MapPost("/attendance/codes", (HttpContext http, AttendanceService attendance, IssueCodeRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.IssueAsync(a, body, ct))));
        api.MapPost("/attendance/my-code", (HttpContext http, AttendanceService attendance, OwnCodeRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.IssueOwnAsync(a, body.Action, ct))));
        api.MapGet("/attendance/codes", (HttpContext http, AttendanceService attendance, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.ListOpenCodesAsync(a, ct))));
        api.MapPut("/attendance/codes/{sessionId:guid}/close", (Guid sessionId, HttpContext http, AttendanceService attendance, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.CloseAsync(a, sessionId, ct))));
        api.MapPost("/attendance/scan", (HttpContext http, AttendanceService attendance, RedeemCodeRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.RedeemAsync(a, body, ct))));
        api.MapPost("/attendance/corrections", (HttpContext http, AttendanceService attendance, CorrectAttendanceRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.CorrectAsync(a, body, ct))));
        api.MapPost("/attendance/records/{recordId:guid}/correction-request", (Guid recordId, HttpContext http, AttendanceService attendance, RequestCorrectionBody body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.RequestCorrectionAsync(a, recordId, body, ct))));
        api.MapGet("/placements/{placementId:guid}/attendance", (Guid placementId, HttpContext http, AttendanceService attendance, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await attendance.ListAsync(a, placementId, ct))));
    }

    private static async Task<IResult> Act(HttpContext http, Func<Guid, Task<IResult>> action) =>
        ApiResults.Actor(http) is { } actor ? await action(actor) : ApiResults.NotSignedIn();
}
