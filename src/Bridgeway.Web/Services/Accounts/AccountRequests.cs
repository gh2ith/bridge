namespace Bridgeway.Web.Services.Accounts;

/// <summary>
/// Details for a new college or company. The administrator becomes the organization's first account.
/// The temporary password is used once to create the sign-in record. Only its hash is kept, and the person must replace it at first sign-in.
/// </summary>
public sealed record CreateOrganizationRequest(
    string Name,
    string ReferenceCode,
    string City,
    string Address,
    string Phone,
    string? Website,
    string AdminName,
    string AdminEmail,
    string AdminPhone,
    string AdminJobTitle,
    string AdminTemporaryPassword);

public sealed record CreateStudentRequest(
    Guid CollegeId,
    string FullName,
    string StudentNumber,
    string Email,
    string Phone,
    string Faculty,
    string Department,
    string StudyYear,
    decimal Gpa,
    Guid? SupervisorId,
    string TemporaryPassword);

public sealed record CreateSupervisorRequest(
    Guid CollegeId,
    string FullName,
    string Email,
    string Phone,
    string Faculty,
    string Department,
    string AcademicTitle,
    string TemporaryPassword);
