using Bridgeway.Web.Identity;
using Bridgeway.Web.Services.Training;

namespace Bridgeway.Web.Api;

/// <summary>
/// Phase 5 API: the company's final evaluation, the supervisor's academic assessment, the college's completion
/// confirmation and the certificate. Each service checks the acting account's role and scope.
/// </summary>
public static class CompletionEndpoints
{
    public static void MapCompletionApi(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").RequireAuthorization(PortalPolicies.SignedIn).AddEndpointFilter<AntiforgeryFilter>();

        api.MapGet("/placements/{placementId:guid}/completion", (Guid placementId, HttpContext http, CompletionService completion, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await completion.GetAsync(a, placementId, ct))));
        api.MapPost("/placements/{placementId:guid}/company-evaluation", (Guid placementId, HttpContext http, CompletionService completion, CompanyEvaluationRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await completion.SubmitCompanyEvaluationAsync(a, placementId, body, ct))));
        api.MapPost("/placements/{placementId:guid}/academic-assessment", (Guid placementId, HttpContext http, CompletionService completion, AcademicAssessmentRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await completion.SubmitAcademicAssessmentAsync(a, placementId, body, ct))));
        api.MapPost("/placements/{placementId:guid}/confirm-completion", (Guid placementId, HttpContext http, CompletionService completion, ConfirmCompletionRequest body, CancellationToken ct) =>
            Act(http, async a => ApiResults.From(await completion.ConfirmCompletionAsync(a, placementId, body, ct))));
    }

    private static async Task<IResult> Act(HttpContext http, Func<Guid, Task<IResult>> action) =>
        ApiResults.Actor(http) is { } actor ? await action(actor) : ApiResults.NotSignedIn();
}
