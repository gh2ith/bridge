namespace Bridgeway.Web.Services.Listings;

/// <summary>One week of the agreed schedule. Weeks are numbered 1, 2, 3 … with no gaps.</summary>
public sealed record ScheduleWeek(int WeekNumber, string Title, int AllocatedHours);

/// <summary>The content of an internship opportunity, as the company writes it.</summary>
public sealed record ListingContent(
    string Title, string Category, string? CategoryLabel, string City, string WorkplaceMode, string Description,
    int Capacity, DateOnly ApplicationDeadline,
    IReadOnlyList<string> Skills, IReadOnlyList<string> Prerequisites, IReadOnlyList<string> Questions,
    IReadOnlyList<ScheduleWeek> Schedule);

/// <summary>An edit. Send the version from the last read. Changing content sends the listing back to review.</summary>
public sealed record UpdateListingRequest(string RowVersion, ListingContent Content);

public sealed record ModerationBody(string Decision, string? Reason);
public sealed record AvailabilityBody(bool Paused);

public sealed record ListingView(
    Guid ListingId, Guid CompanyId, string CompanyName, string Title, string Category, string? CategoryLabel, string City,
    string WorkplaceMode, string Description, int Capacity, DateOnly ApplicationDeadline,
    IReadOnlyList<string> Skills, IReadOnlyList<string> Prerequisites, IReadOnlyList<string> Questions, IReadOnlyList<ScheduleWeek> Schedule,
    int TotalHours, string Status, string? DecisionReason, DateTime? DecidedAt, int ContentRevision,
    DateTime CreatedAt, DateTime UpdatedAt, string RowVersion,
    bool? PausedForCollege);
