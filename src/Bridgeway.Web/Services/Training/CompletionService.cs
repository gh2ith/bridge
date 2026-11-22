using System.Text.Json;
using Bridgeway.Web.Data;
using Bridgeway.Web.Data.Model;
using Bridgeway.Web.Services.Accounts;
using Microsoft.EntityFrameworkCore;

namespace Bridgeway.Web.Services.Training;

/// <summary>
/// Completion: the company's final evaluation, the supervisor's separate academic assessment, and the college
/// administrator's explicit confirmation, which issues the certificate. Completion needs every agreed week verified, the
/// required hours, every active task completed, both evaluations and every academic outcome met. The supervisor can read the
/// company evaluation but cannot change it, and the assessment never alters company ratings or weekly reports. The
/// certificate is a snapshot kept on the placement, so later edits to names or colleges never change it.
/// </summary>
public sealed class CompletionService(BridgewayDbContext db)
{
    private const string NotAllowed = "You do not have access to this.";
    private static readonly string[] Outcomes = ["Meets requirements", "Needs follow-up"];

    public async Task<Outcome<CompletionView>> SubmitCompanyEvaluationAsync(Guid actorId, Guid placementId, CompanyEvaluationRequest request, CancellationToken ct = default)
    {
        var actor = await ActorAsync(actorId, ct);
        var placement = await db.Placements.FirstOrDefaultAsync(p => p.PlacementId == placementId, ct);
        if (actor is not { Role: "CompanyAdmin" } || placement is null || actor.OrganizationId != placement.CompanyId) return Outcome<CompletionView>.Fail(AccountFailure.NotFound, "Placement not found.");
        if (placement.Status != "Active" || placement.CertificateSerial is not null) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Only an active placement can be evaluated.");
        var s = request.Scores;
        int[] scores = [s.Performance, s.Responsibility, s.Accuracy, s.Attendance, s.Teamwork, s.Adaptability, s.Learning, s.Curriculum];
        if (scores.Any(v => v is < 1 or > 5)) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Rate all eight criteria from 1 to 5.");
        var comments = AccountService.CleanOrNull(request.Comments);
        if (comments is { Length: > 3000 }) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Comments must be 3000 characters or fewer.");
        var facts = await FactsAsync(placement, ct);
        if (!facts.AllWeeksVerified || !facts.AllTasksCompleted) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Every agreed report must be verified and every task completed before the final evaluation.");

        var version = (await db.Evaluations.Where(e => e.PlacementId == placementId && e.Kind == "Company").MaxAsync(e => (int?)e.VersionNumber, ct) ?? 0) + 1;
        var evaluation = new Evaluation
        {
            EvaluationId = Guid.NewGuid(), PlacementId = placementId, Kind = "Company", VersionNumber = version, Comments = comments, SubmittedBy = actorId,
            PerformanceScore = (byte)s.Performance, ResponsibilityScore = (byte)s.Responsibility, AccuracyScore = (byte)s.Accuracy, AttendanceScore = (byte)s.Attendance,
            TeamworkScore = (byte)s.Teamwork, AdaptabilityScore = (byte)s.Adaptability, LearningScore = (byte)s.Learning, CurriculumScore = (byte)s.Curriculum
        };
        db.Evaluations.Add(evaluation);
        db.Histories.Add(Entry(actorId, evaluation.EvaluationId, "Company evaluation submitted", null, new { placementId, version }));
        await db.SaveChangesAsync(ct);
        return await GetAsync(actorId, placementId, ct);
    }

    /// <summary>The assigned supervisor adds the academic assessment to the latest company evaluation and forwards it to the college.</summary>
    public async Task<Outcome<CompletionView>> SubmitAcademicAssessmentAsync(Guid actorId, Guid placementId, AcademicAssessmentRequest request, CancellationToken ct = default)
    {
        var placement = await db.Placements.AsNoTracking().FirstOrDefaultAsync(p => p.PlacementId == placementId, ct);
        var supervisor = placement is null ? null : await AssignedSupervisorAsync(actorId, placement.StudentId, ct);
        if (placement is null || supervisor is null) return Outcome<CompletionView>.Fail(AccountFailure.NotFound, "Placement not found.");
        if (placement.Status != "Active" || placement.CertificateSerial is not null) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "This placement can no longer be assessed.");
        if (!Outcomes.Contains(request.Learning) || !Outcomes.Contains(request.Engagement) || !Outcomes.Contains(request.Evidence)) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Choose an outcome for all three academic criteria.");
        var notes = AccountService.Clean(request.Notes);
        if (notes.Length is 0 or > 3000) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Add assessment notes of up to 3000 characters.");
        var latest = await db.Evaluations.AsNoTracking().Where(e => e.PlacementId == placementId && e.Kind == "Company").OrderByDescending(e => e.VersionNumber).FirstOrDefaultAsync(ct);
        if (latest is null) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "The company evaluation must be submitted first.");

        var version = (await db.Evaluations.Where(e => e.PlacementId == placementId && e.Kind == "Academic").MaxAsync(e => (int?)e.VersionNumber, ct) ?? 0) + 1;
        var assessment = new Evaluation
        {
            EvaluationId = Guid.NewGuid(), PlacementId = placementId, Kind = "Academic", VersionNumber = version, Comments = notes, SubmittedBy = actorId, SupervisorId = supervisor.SupervisorId,
            LearningOutcome = request.Learning, EngagementOutcome = request.Engagement, EvidenceOutcome = request.Evidence, CompanyEvaluationId = latest.EvaluationId, LinkedKind = "Company"
        };
        db.Evaluations.Add(assessment);
        db.Histories.Add(Entry(actorId, assessment.EvaluationId, "Academic assessment forwarded", null, new { placementId, version, evaluationId = latest.EvaluationId }));
        await db.SaveChangesAsync(ct);
        return await GetAsync(actorId, placementId, ct);
    }

    /// <summary>The college administrator confirms completion. Everything on the checklist is checked again here, then the certificate is issued.</summary>
    public async Task<Outcome<CompletionView>> ConfirmCompletionAsync(Guid actorId, Guid placementId, ConfirmCompletionRequest request, CancellationToken ct = default)
    {
        var actor = await ActorAsync(actorId, ct);
        var placement = await db.Placements.FirstOrDefaultAsync(p => p.PlacementId == placementId, ct);
        if (actor is not { Role: "CollegeAdmin" } || placement is null || actor.OrganizationId != placement.CollegeId) return Outcome<CompletionView>.Fail(AccountFailure.NotFound, "Placement not found.");
        if (!request.Confirmed) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Explicit college confirmation is required.");
        if (placement.Status != "Active" || placement.CertificateSerial is not null) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "Only an active placement can be completed.");
        var facts = await FactsAsync(placement, ct);
        if (!facts.Checklist.CanConfirm) return Outcome<CompletionView>.Fail(AccountFailure.Invalid, "The completion checklist is not satisfied yet.");

        var student = await db.Students.AsNoTracking().FirstAsync(s => s.StudentId == placement.StudentId, ct);
        var account = await db.UserAccounts.AsNoTracking().FirstAsync(u => u.UserId == student.UserId, ct);
        var college = await db.Organizations.AsNoTracking().FirstAsync(o => o.OrganizationId == placement.CollegeId, ct);
        var company = await db.Organizations.AsNoTracking().FirstAsync(o => o.OrganizationId == placement.CompanyId, ct);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, AmmanZone()));
        var certificateId = Guid.NewGuid();
        var serial = "BW-" + certificateId;

        placement.Status = "Completed"; placement.EndDate = today;
        placement.ApprovedAssessmentId = facts.Assessment!.EvaluationId; placement.ApprovedAssessmentKind = "Academic";
        placement.CompletionApprovedBy = actorId; placement.CompletionApprovedAt = DateTime.UtcNow;
        placement.CertificateSerial = serial; placement.CertificateIssuedAt = DateTime.UtcNow;
        placement.CertificateJson = JsonSerializer.Serialize(new
        {
            studentName = account.FullName, studentNumber = student.StudentNumber, collegeName = college.Name, companyName = company.Name, roleTitle = placement.RoleTitle,
            startDate = placement.StartDate, endDate = today, verifiedHours = facts.VerifiedHours, evaluationId = facts.Evaluation!.EvaluationId, assessmentId = facts.Assessment.EvaluationId
        });
        db.Histories.Add(Entry(actorId, placementId, "Completion confirmed", null, new { serial, verifiedHours = facts.VerifiedHours }, "Placement"));
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { db.ChangeTracker.Clear(); return Outcome<CompletionView>.Fail(AccountFailure.Conflict, "This placement was changed by someone else. Reload and try again."); }
        db.ChangeTracker.Clear();
        return await GetAsync(actorId, placementId, ct);
    }

    /// <summary>Completion status, both evaluations as far as the role may see them, the checklist, and the certificate once issued.</summary>
    public async Task<Outcome<CompletionView>> GetAsync(Guid actorId, Guid placementId, CancellationToken ct = default)
    {
        var actor = await ActorAsync(actorId, ct);
        var placement = await db.Placements.AsNoTracking().FirstOrDefaultAsync(p => p.PlacementId == placementId, ct);
        if (actor is null || placement is null) return Outcome<CompletionView>.Fail(AccountFailure.NotFound, "Placement not found.");
        var studentUser = await db.Students.AsNoTracking().Where(s => s.StudentId == placement.StudentId).Select(s => s.UserId).FirstAsync(ct);
        var isSupervisor = actor.Role == "Supervisor" && await AssignedSupervisorAsync(actorId, placement.StudentId, ct) is not null;
        var allowed = actor.Role switch
        {
            "Student" => studentUser == actorId,
            "CompanyAdmin" => actor.OrganizationId == placement.CompanyId,
            "CollegeAdmin" => actor.OrganizationId == placement.CollegeId,
            _ => isSupervisor
        };
        if (!allowed) return Outcome<CompletionView>.Fail(AccountFailure.NotFound, "Placement not found.");

        var facts = await FactsAsync(placement, ct);
        // The student sees the outcome of completion, not the evaluations. The company sees only its own evaluation.
        var showCompany = actor.Role is "CompanyAdmin" or "CollegeAdmin" or "Supervisor";
        var showAssessment = actor.Role is "CollegeAdmin" or "Supervisor";
        CertificateView? certificate = null;
        if (placement.CertificateSerial is not null && placement.CertificateJson is not null)
        {
            var c = JsonSerializer.Deserialize<CertificateJson>(placement.CertificateJson, JsonOptions)!;
            certificate = new CertificateView(placement.CertificateSerial, c.StudentName, c.StudentNumber, c.CollegeName, c.CompanyName, c.RoleTitle, c.StartDate, c.EndDate, c.VerifiedHours, placement.CertificateIssuedAt!.Value, c.EvaluationId, c.AssessmentId);
        }
        return Outcome<CompletionView>.Ok(new CompletionView(placementId, placement.Status, facts.VerifiedHours, placement.RequiredHours, facts.Checklist,
            showCompany && facts.Evaluation is { } e ? new CompanyEvaluationView(e.EvaluationId, e.VersionNumber, new EvaluationScores(e.PerformanceScore!.Value, e.ResponsibilityScore!.Value, e.AccuracyScore!.Value, e.AttendanceScore!.Value, e.TeamworkScore!.Value, e.AdaptabilityScore!.Value, e.LearningScore!.Value, e.CurriculumScore!.Value), e.Comments, e.SubmittedAt) : null,
            showAssessment && facts.Assessment is { } a ? new AcademicAssessmentView(a.EvaluationId, a.VersionNumber, a.CompanyEvaluationId!.Value, a.LearningOutcome!, a.EngagementOutcome!, a.EvidenceOutcome!, a.Comments!, a.SubmittedAt) : null,
            certificate));
    }

    // ---- helpers ----

    private sealed record CertificateJson(string StudentName, string StudentNumber, string CollegeName, string CompanyName, string RoleTitle, DateOnly StartDate, DateOnly EndDate, int VerifiedHours, Guid EvaluationId, Guid AssessmentId);
    private sealed record Facts(Evaluation? Evaluation, Evaluation? Assessment, int VerifiedHours, bool AllWeeksVerified, bool AllTasksCompleted, CompletionChecklist Checklist);
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    private async Task<Facts> FactsAsync(Placement placement, CancellationToken ct)
    {
        var weeks = await db.PlacementWeeks.AsNoTracking().Where(w => w.PlacementId == placement.PlacementId).ToListAsync(ct);
        var verifiedHours = weeks.Sum(w => w.VerifiedHours ?? 0);
        var allVerified = weeks.Count > 0 && weeks.All(w => w.Status == "Verified" && w.VerifiedHours == w.AllocatedHours);
        var weekIds = weeks.Select(w => w.WeekId).ToList();
        var tasks = await db.WorkTasks.AsNoTracking().Where(t => weekIds.Contains(t.WeekId) && t.RemovedAt == null).Select(t => t.TaskId).ToListAsync(ct);
        var tasksDone = true;
        foreach (var id in tasks)
        {
            var latest = await db.TaskSubmissions.AsNoTracking().Where(s => s.TaskId == id).OrderByDescending(s => s.VersionNumber).Select(s => s.Outcome).FirstOrDefaultAsync(ct);
            if (latest != "Completed") { tasksDone = false; break; }
        }
        var evaluation = await db.Evaluations.AsNoTracking().Where(e => e.PlacementId == placement.PlacementId && e.Kind == "Company").OrderByDescending(e => e.VersionNumber).FirstOrDefaultAsync(ct);
        var assessment = await db.Evaluations.AsNoTracking().Where(e => e.PlacementId == placement.PlacementId && e.Kind == "Academic").OrderByDescending(e => e.VersionNumber).FirstOrDefaultAsync(ct);
        var matches = evaluation is not null && assessment?.CompanyEvaluationId == evaluation.EvaluationId;
        var allMet = assessment is { LearningOutcome: "Meets requirements", EngagementOutcome: "Meets requirements", EvidenceOutcome: "Meets requirements" };
        var hoursMet = verifiedHours >= placement.RequiredHours;
        var checklist = new CompletionChecklist(allVerified, hoursMet, tasksDone, evaluation is not null, assessment is not null, matches, allMet,
            allVerified && hoursMet && tasksDone && evaluation is not null && assessment is not null && matches && allMet && placement.Status == "Active" && placement.CertificateSerial is null);
        return new Facts(evaluation, assessment, verifiedHours, allVerified, tasksDone, checklist);
    }

    private async Task<Supervisor?> AssignedSupervisorAsync(Guid actorId, Guid studentId, CancellationToken ct)
    {
        if (await ActorAsync(actorId, ct) is not { Role: "Supervisor" }) return null;
        return await (from sv in db.Supervisors join a in db.AcademicAssignments on sv.SupervisorId equals a.SupervisorId
                      where sv.UserId == actorId && a.StudentId == studentId && a.EndedAt == null select sv).FirstOrDefaultAsync(ct);
    }

    private Task<UserAccount?> ActorAsync(Guid actorId, CancellationToken ct) =>
        db.UserAccounts.AsNoTracking().FirstOrDefaultAsync(u => u.UserId == actorId && u.Status == "Active", ct);

    private static TimeZoneInfo AmmanZone()
    {
        foreach (var id in new[] { "Jordan Standard Time", "Asia/Amman" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch (TimeZoneNotFoundException) { }
        }
        return TimeZoneInfo.CreateCustomTimeZone("Amman", TimeSpan.FromHours(3), "Amman", "Amman");
    }

    private static History Entry(Guid actorId, Guid entityId, string action, string? reason, object details, string type = "Evaluation") => new()
    {
        ActorId = actorId, EntityType = type, EntityId = entityId, Action = action, Reason = reason, DetailsJson = JsonSerializer.Serialize(details)
    };
}
