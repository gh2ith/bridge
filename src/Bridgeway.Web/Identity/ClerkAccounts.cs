using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Bridgeway.Web.Identity;

/// <summary>Server-side Clerk user operations. Bridgeway supplies the relationship to its local account.</summary>
public sealed class ClerkAccounts(HttpClient http, ILogger<ClerkAccounts> logger)
{
    public const int MinimumPasswordLength = 15;

    public static void ConfigureClient(HttpClient client, string? secret)
    {
        client.BaseAddress = new Uri("https://api.clerk.com/v1/");
        client.Timeout = TimeSpan.FromSeconds(20);
        if (!string.IsNullOrWhiteSpace(secret))
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", secret);
    }

    public async Task<string> CreateAsync(Guid accountId, string email, string password, CancellationToken ct)
    {
        var user = await SendAsync(HttpMethod.Post, "users", new
        {
            email_address = new[] { email },
            external_id = accountId.ToString("D"),
            password,
            delete_self_enabled = false
        }, ct);
        return user.GetProperty("id").GetString()!;
    }

    public async Task ReplaceEmailAsync(string userId, string email, string previousEmail, CancellationToken ct)
    {
        var path = UserPath(userId);
        var user = await SendAsync(HttpMethod.Get, path, null, ct);
        var addresses = user.GetProperty("email_addresses").EnumerateArray().ToArray();
        string? AddressId(string value) => addresses.FirstOrDefault(a =>
            string.Equals(a.GetProperty("email_address").GetString(), value, StringComparison.OrdinalIgnoreCase))
            is { ValueKind: JsonValueKind.Object } address ? address.GetProperty("id").GetString() : null;
        var previous = AddressId(previousEmail);
        var replacement = AddressId(email);
        if (replacement is null)
        {
            var added = await SendAsync(HttpMethod.Post, "email_addresses",
                new { user_id = userId, email_address = email, verified = true, primary = true }, ct);
            replacement = added.GetProperty("id").GetString();
        }
        else if (user.GetProperty("primary_email_address_id").GetString() != replacement)
        {
            await SendAsync(HttpMethod.Patch, path, new { primary_email_address_id = replacement, notify_primary_email_address_changed = false }, ct);
        }
        if (previous is not null && previous != replacement)
            await IgnoreMissingAsync(HttpMethod.Delete, "email_addresses/" + Uri.EscapeDataString(previous), ct);
    }

    public async Task SetSuspensionAsync(string userId, bool suspend, CancellationToken ct)
    {
        var path = UserPath(userId);
        var current = await SendAsync(HttpMethod.Get, path, null, ct);
        if (current.GetProperty("banned").GetBoolean() != suspend)
            await SendAsync(HttpMethod.Post, path + (suspend ? "/ban" : "/unban"), null, ct);
    }

    public async Task<bool> VerifyPasswordAsync(string userId, string password, CancellationToken ct)
    {
        try
        {
            var result = await SendAsync(HttpMethod.Post, UserPath(userId) + "/verify_password", new { password }, ct);
            return result.GetProperty("verified").GetBoolean();
        }
        catch (ClerkAccountException ex) when (ex.Code is "form_password_incorrect" or "password_incorrect") { return false; }
    }

    public async Task SetPasswordAsync(string userId, string password, CancellationToken ct) =>
        _ = await SendAsync(HttpMethod.Patch, UserPath(userId), new { password, sign_out_of_other_sessions = true }, ct);

    /// <summary>Only removes users provisioned for Bridgeway IDs whose SQL transaction rolled back.</summary>
    public async Task UndoCreationAsync(Guid accountId, string? knownSubject)
    {
        try
        {
            if (knownSubject is null)
            {
                var matches = await SendAsync(HttpMethod.Get, "users?external_id=" + accountId.ToString("D"), null, CancellationToken.None);
                var user = matches.EnumerateArray().SingleOrDefault(u =>
                    u.GetProperty("external_id").GetString() == accountId.ToString("D"));
                knownSubject = user.ValueKind == JsonValueKind.Object ? user.GetProperty("id").GetString() : null;
            }
            if (knownSubject is not null) await IgnoreMissingAsync(HttpMethod.Delete, UserPath(knownSubject), CancellationToken.None);
        }
        catch (Exception ex) when (ex is ClerkAccountException or JsonException or InvalidOperationException)
        {
            logger.LogError("Could not clean up the failed Clerk provisioning attempt for Bridgeway account {AccountId}.", accountId);
        }
    }

    private async Task IgnoreMissingAsync(HttpMethod method, string path, CancellationToken ct)
    {
        try { await SendAsync(method, path, null, ct); }
        catch (ClerkAccountException ex) when (ex.Status == HttpStatusCode.NotFound) { }
    }

    private async Task<JsonElement> SendAsync(HttpMethod method, string path, object? body, CancellationToken ct)
    {
        for (var attempt = 0; ; attempt++)
        {
            using var request = new HttpRequestMessage(method, path);
            if (body is not null) request.Content = JsonContent.Create(body);
            try
            {
                using var response = await http.SendAsync(request, ct);
                if (response.StatusCode == HttpStatusCode.TooManyRequests && attempt < 3)
                {
                    var delay = response.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(2);
                    await Task.Delay(TimeSpan.FromSeconds(Math.Clamp(delay.TotalSeconds, 1, 10)), ct);
                    continue;
                }
                var content = await response.Content.ReadAsByteArrayAsync(ct);
                if (response.IsSuccessStatusCode)
                {
                    if (content.Length == 0) return default;
                    using var json = JsonDocument.Parse(content);
                    return json.RootElement.Clone();
                }
                var code = ReadErrorCode(content);
                logger.LogWarning("Clerk account request returned {Status} ({Code}).", (int)response.StatusCode, code);
                throw new ClerkAccountException(response.StatusCode, code);
            }
            catch (HttpRequestException) { throw new ClerkAccountException(HttpStatusCode.ServiceUnavailable, "unavailable"); }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw new ClerkAccountException(HttpStatusCode.ServiceUnavailable, "unavailable"); }
        }
    }

    private static string ReadErrorCode(byte[] content)
    {
        try
        {
            using var json = JsonDocument.Parse(content);
            var code = json.RootElement.GetProperty("errors")[0].GetProperty("code").GetString();
            return code is not null && code.All(c => char.IsAsciiLetterOrDigit(c) || c == '_') ? code : "unknown";
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException or IndexOutOfRangeException) { return "unknown"; }
    }

    private static string UserPath(string userId) => "users/" + Uri.EscapeDataString(userId);
}

public sealed class ClerkAccountException(HttpStatusCode status, string code) : Exception("Clerk account request failed.")
{
    public HttpStatusCode Status { get; } = status;
    public string Code { get; } = code;
    public bool Duplicate => Code is "form_identifier_exists" or "form_identifier_exists_reserved";
    public bool Unavailable => (int)Status >= 500 || Status == HttpStatusCode.TooManyRequests;
    public string UserMessage => Duplicate ? "This sign-in email already belongs to a Clerk account."
        : Code.StartsWith("form_password", StringComparison.Ordinal) ? "Choose a stronger password that meets Clerk's password requirements."
        : Code is "form_param_format_invalid" or "form_identifier_invalid" ? "Clerk rejected the sign-in information. Check the email address."
        : "Clerk could not complete this account change. Try again.";
}
