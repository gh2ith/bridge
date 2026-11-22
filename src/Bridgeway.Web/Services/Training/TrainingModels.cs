namespace Bridgeway.Web.Services.Training;

// ---- requests ----

public sealed record WeekObjectiveInput(Guid? ObjectiveId, string Text);
public sealed record UpdateWeekPlanRequest(string Title, IReadOnlyList<WeekObjectiveInput> Objectives);
public sealed record SetObjectiveResultRequest(bool IsComplete, string? Evidence);
public sealed record SaveTaskRequest(string Title, string? Instructions, DateOnly? DueDate);
/// <summary>A PDF's details. Only these details are recorded: the file itself is not stored by the server yet.</summary>
public sealed record FileInput(string FileName, string MediaType, long ByteSize);
public sealed record SubmitTaskRequest(string? Description, string? WorkUrl, IReadOnlyList<FileInput>? Files);
public sealed record ReviewTaskRequest(string Outcome, string? Feedback);
public sealed record SubmitReportRequest(string Feedback);
public sealed record ReviewReportRequest(string Decision, string? Notes);
public sealed record EndPlacementRequest(string Reason);
public sealed record VisibilityRequest(bool Restricted);

// ---- views ----

public sealed record FileView(Guid FileId, string FileName, long ByteSize, string StorageState);
public sealed record ObjectiveView(Guid ObjectiveId, int Ordinal, string Text, bool? IsComplete, string? Evidence);
public sealed record SubmissionView(Guid SubmissionId, int VersionNumber, int TaskRevision, string? Description, string? WorkUrl, DateTime SubmittedAt,
    string? Outcome, string? Feedback, DateTime? ReviewedAt, IReadOnlyList<FileView> Files);
public sealed record TaskView(Guid TaskId, string Title, string? Instructions, DateOnly? DueDate, int Revision, IReadOnlyList<FileView> Files,
    IReadOnlyList<SubmissionView> Submissions, string? LatestOutcome);
public sealed record ReportView(Guid ReportId, int SubmissionNumber, int ReportedHours, string? CompanyFeedback, DateTime SubmittedAt,
    IReadOnlyList<ObjectiveView> Objectives, string? Decision, string? Notes, DateTime? ReviewedAt);

/// <summary>
/// One agreed week. <c>Unlocked</c> is false until the company has submitted the previous week's report. When the
/// assigned supervisor has restricted report visibility, a student sees the plan, tasks and verified totals but not
/// the week's status, objective results, company feedback or review notes (<c>Status</c> is "Hidden").
/// </summary>
public sealed record WeekView(Guid WeekId, int WeekNumber, string AgreedTitle, string WorkTitle, int AllocatedHours, string Status, int PlanRevision,
    bool Unlocked, bool PlanEditable, IReadOnlyList<ObjectiveView> Objectives, IReadOnlyList<TaskView> Tasks, IReadOnlyList<ReportView> Reports,
    int? VerifiedHours, string RowVersion);

public sealed record PlacementView(
    Guid PlacementId, Guid ApplicationId, Guid StudentId, string StudentName, Guid CompanyId, string CompanyName, Guid CollegeId, string CollegeName,
    string RoleTitle, string Status, DateOnly StartDate, DateOnly? EndDate, string? EndReason, int RequiredHours, int MinimumWeeks, int? MaximumWeeklyHours,
    int AgreedHours, int VerifiedHours, int VerifiedWeeks, int TotalWeeks, string? SupervisorName, bool ReportsHidden,
    IReadOnlyList<WeekView> Weeks, string RowVersion);

public sealed record PlacementSummary(
    Guid PlacementId, Guid StudentId, string StudentName, string CompanyName, string RoleTitle, string Status, DateOnly StartDate,
    int RequiredHours, int VerifiedHours, int VerifiedWeeks, int TotalWeeks);
