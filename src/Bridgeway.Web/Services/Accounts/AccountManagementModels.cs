namespace Bridgeway.Web.Services.Accounts;

/// <summary>The first administrator of an organization.</summary>
public sealed record AdminSummary(Guid UserId, string FullName, string Email, string? Phone, string? JobTitle, string Status, string RowVersion);

public sealed record OrganizationSummary(
    Guid Id, string Kind, string Name, string ReferenceCode, string? City, string? Address, string? Phone, string? Website,
    string Status, string RowVersion, AdminSummary? Admin);

public sealed record StudentSummary(
    Guid StudentId, Guid UserId, string FullName, string StudentNumber, string Email, string? Phone, string Faculty,
    string Department, string StudyYear, decimal Gpa, string Status, Guid? SupervisorId, string? SupervisorName, string RowVersion);

public sealed record SupervisorSummary(
    Guid SupervisorId, Guid UserId, string FullName, string StaffNumber, string Email, string? Phone, string AcademicTitle,
    string Faculty, string Department, string? Office, string? OfficeHours, string Status, int StudentCount, string RowVersion);

public sealed record PartnershipSummary(
    Guid PartnershipId, Guid CollegeId, string CollegeName, Guid CompanyId, string CompanyName, string Status, DateTime UpdatedAt, string RowVersion);

/// <summary>Editable organization details. The training program is edited elsewhere.</summary>
public sealed record UpdateOrganizationRequest(string RowVersion, string Name, string City, string Address, string Phone, string? Website);

/// <summary>
/// Edits an account. Send the fields that belong to the person's role: a student needs the student fields,
/// a supervisor the supervisor fields, an administrator a job title. Status is changed separately.
/// </summary>
public sealed record UpdateAccountRequest(
    string RowVersion, string FullName, string Email, string Phone,
    string? JobTitle, string? StudentNumber, string? Faculty, string? Department, string? StudyYear, decimal? Gpa,
    string? AcademicTitle, string? Office, string? OfficeHours);

public sealed record ImportStudentRow(
    string FullName, string StudentNumber, string Email, string Phone, string Faculty, string Department,
    string StudyYear, decimal Gpa, string? Supervisor);

/// <summary>Every student in a batch starts on the same temporary password and must replace it at first sign-in.</summary>
public sealed record ImportStudentsRequest(string TemporaryPassword, IReadOnlyList<ImportStudentRow> Rows);

/// <summary>Row numbers match the file: the header is row 1, so the first student is row 2.</summary>
public sealed record ImportRowProblem(int Row, string Message);

public sealed record ImportResult(int Created, IReadOnlyList<ImportRowProblem> Problems);
