using System.Security.Claims;
using Bridgeway.Web.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace Bridgeway.Web.Identity;

public sealed record ClerkSettings(bool Enabled, string Issuer, string PublishableKey, string Origin)
{
    public string UiScript => Issuer + "/npm/@clerk/ui@1/dist/ui.browser.js";
    public string ClientScript => Issuer + "/npm/@clerk/clerk-js@6/dist/clerk.browser.js";

}

public static class BridgewayClerkExtensions
{
    /// <summary>Minutes since the person last proved their identity with a first factor (password, code or email link).</summary>
    public const string FirstFactorAgeClaim = "bridgeway:first-factor-age";

    /// <summary>How recently the session must have been confirmed for a password reset without the current password.</summary>
    public const int ResetWindowMinutes = 10;

    /// <summary>Reads the first entry of Clerk's <c>fva</c> claim, [firstFactorAge, secondFactorAge].</summary>
    private static int? FirstFactorAge(ClaimsPrincipal token)
    {
        var values = token.FindAll("fva").Select(claim => claim.Value).ToList();
        if (values.Count == 0) return null;
        var first = values[0].Trim();
        if (first.StartsWith('['))
        {
            try
            {
                using var array = System.Text.Json.JsonDocument.Parse(first);
                var items = array.RootElement.EnumerateArray().ToList();
                return items.Count > 0 && items[0].ValueKind == System.Text.Json.JsonValueKind.Number && items[0].TryGetInt32(out var parsed) ? parsed : null;
            }
            catch (System.Text.Json.JsonException) { return null; }
        }
        return int.TryParse(first, out var age) ? age : null;
    }

    public static void AddBridgewayClerk(this IServiceCollection services, IConfiguration configuration, IWebHostEnvironment environment)
    {
        var settings = new ClerkSettings(
            configuration.GetValue<bool>("Clerk:Enabled"),
            (configuration["Clerk:Issuer"] ?? "").TrimEnd('/'),
            configuration["Clerk:PublishableKey"] ?? "",
            (configuration["Clerk:Origin"] ?? "").TrimEnd('/'));
        services.AddSingleton(settings);
        services.AddHttpClient<ClerkAccounts>(client => ClerkAccounts.ConfigureClient(client, configuration["Clerk:SecretKey"]));
        if (!settings.Enabled) return;

        var keyPrefix = environment.IsDevelopment() ? "test" : "live";
        if (!Uri.TryCreate(settings.Issuer, UriKind.Absolute, out var issuer)
            || issuer.Scheme != Uri.UriSchemeHttps
            || issuer.GetLeftPart(UriPartial.Authority) != settings.Issuer
            || !settings.PublishableKey.StartsWith($"pk_{keyPrefix}_", StringComparison.Ordinal)
            || configuration["Clerk:SecretKey"]?.StartsWith($"sk_{keyPrefix}_", StringComparison.Ordinal) != true
            || !Uri.TryCreate(settings.Origin, UriKind.Absolute, out var origin)
            || origin.GetLeftPart(UriPartial.Authority) != settings.Origin
            || (environment.IsDevelopment() ? !origin.IsLoopback : origin.Scheme != Uri.UriSchemeHttps))
            throw new InvalidOperationException("Configure the Clerk issuer, publishable key, secret key and application origin for this environment.");

        var encodedDomain = settings.PublishableKey[$"pk_{keyPrefix}_".Length..];
        string clerkDomain;
        try
        {
            clerkDomain = System.Text.Encoding.UTF8.GetString(Base64UrlEncoder.DecodeBytes(encodedDomain)).TrimEnd('$');
        }
        catch (FormatException)
        {
            throw new InvalidOperationException("The Clerk publishable key is invalid.");
        }
        if (!string.Equals(clerkDomain, issuer.Host, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("The Clerk issuer and publishable key must belong to the same instance.");

        // Clerk issues short-lived session tokens. Read the current cookie on each request and resolve roles in SQL.
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.Authority = settings.Issuer;
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = settings.Issuer,
                ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
                ValidateIssuerSigningKey = true,
                ValidateIssuer = true,
                ValidateLifetime = true,
                ValidateAudience = false, // Clerk's standard session token has no aud. Bind it to the configured azp below.
                ClockSkew = TimeSpan.FromSeconds(5)
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    if (context.Request.Cookies.TryGetValue("__session", out var token)) context.Token = token;
                    else context.NoResult();
                    return Task.CompletedTask;
                },
                OnTokenValidated = async context =>
                {
                    var token = context.Principal!;
                    var subject = token.FindFirstValue("sub");
                    var session = token.FindFirstValue("sid");
                    if (token.FindFirstValue("azp") != settings.Origin
                        || subject is null || !subject.StartsWith("user_", StringComparison.Ordinal)
                        || session is null || !session.StartsWith("sess_", StringComparison.Ordinal)
                        || token.FindFirstValue("sts") is { } status && status != "active")
                    {
                        context.Fail("Invalid Clerk session.");
                        return;
                    }

                    var db = context.HttpContext.RequestServices.GetRequiredService<BridgewayDbContext>();
                    var account = await db.UserAccounts.AsNoTracking()
                        .SingleOrDefaultAsync(a => a.ExternalAuthSubject == subject && a.Status == "Active", context.HttpContext.RequestAborted);
                    if (account is null || !string.Equals(account.ExternalAuthSubject, subject, StringComparison.Ordinal)
                        || SignInRoutes.DashboardFor(account.Role) is null)
                    {
                        context.Fail("Bridgeway account unavailable.");
                        return;
                    }

                    var identity = new ClaimsIdentity(JwtBearerDefaults.AuthenticationScheme);
                    identity.AddClaim(new Claim(ClaimTypes.NameIdentifier, account.UserId.ToString()));
                    identity.AddClaim(new Claim(ClaimTypes.Name, account.FullName));
                    identity.AddClaim(new Claim(ClaimTypes.Role, account.Role));
                    identity.AddClaim(new Claim(BridgewayClaimsPrincipalFactory.FullNameClaim, account.FullName));
                    if (account.OrganizationId is { } organizationId)
                        identity.AddClaim(new Claim(BridgewayClaimsPrincipalFactory.OrganizationClaim, organizationId.ToString()));
                    if (FirstFactorAge(token) is int firstFactorAge && firstFactorAge >= 0)
                        identity.AddClaim(new Claim(FirstFactorAgeClaim, firstFactorAge.ToString(System.Globalization.CultureInfo.InvariantCulture)));
                    if (await db.Users.AnyAsync(u => u.Id == account.UserId && u.MustChangePassword, context.HttpContext.RequestAborted))
                        identity.AddClaim(new Claim(BridgewayClaimsPrincipalFactory.MustChangePasswordClaim, "true"));
                    context.Principal = new ClaimsPrincipal(identity);
                },
                OnChallenge = context =>
                {
                    if (!context.Request.Path.StartsWithSegments("/api"))
                    {
                        context.HandleResponse();
                        context.Response.Redirect(SignInRoutes.Login);
                    }
                    return Task.CompletedTask;
                },
                OnForbidden = context =>
                {
                    if (!context.Request.Path.StartsWithSegments("/api"))
                        context.Response.Redirect(SignInRoutes.Login);
                    return Task.CompletedTask;
                }
            };
        });
    }
}
