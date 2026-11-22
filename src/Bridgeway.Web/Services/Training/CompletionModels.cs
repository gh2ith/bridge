namespace Bridgeway.Web.Services.Training;

/// <summary>The company's rating of the student on eight criteria, each from 1 to 5.</summary>
public sealed record EvaluationScores(int Performance, int Responsibility, int Accuracy, int Attendance, int Teamwork, int Adaptability, int Learning, int Curriculum);

public sealed record CompanyEvaluationRequest(EvaluationScores Scores, string? Comments);

/// <summary>The supervisor's separate academic assessment: three outcomes, each "Meets requirements" or "Needs follow-up", with notes.</summary>
public sealed record AcademicAssessmentRequest(string Learning, string Engagement, string Evidence, string Notes);

public sealed record ConfirmCompletionRequest(bool Confirmed);

public sealed record CompanyEvaluationView(Guid EvaluationId, int VersionNumber, EvaluationScores Scores, string? Comments, DateTime SubmittedAt);
public sealed record AcademicAssessmentView(Guid EvaluationId, int VersionNumber, Guid CompanyEvaluationId, string Learning, string Engagement, string Evidence, string Notes, DateTime SubmittedAt);

/// <summary>What the college administrator reviews before confirming completion. Each line is a fact the server checks again at confirmation.</summary>
public sealed record CompletionChecklist(
    bool AllWeeksVerified, bool RequiredHoursMet, bool AllTasksCompleted, bool CompanyEvaluationSubmitted, bool AcademicAssessmentSubmitted,
    bool AssessmentMatchesEvaluation, bool AllOutcomesMet, bool CanConfirm);

public sealed record CertificateView(
    string SerialNumber, string StudentName, string StudentNumber, string CollegeName, string CompanyName, string RoleTitle,
    DateOnly StartDate, DateOnly EndDate, int VerifiedHours, DateTime IssuedAt, Guid EvaluationId, Guid AssessmentId);

public sealed record CompletionView(
    Guid PlacementId, string Status, int VerifiedHours, int RequiredHours, CompletionChecklist Checklist,
    CompanyEvaluationView? CompanyEvaluation, AcademicAssessmentView? AcademicAssessment, CertificateView? Certificate);
