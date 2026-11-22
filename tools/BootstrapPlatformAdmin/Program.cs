using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Bridgeway.Web.Data;
using Bridgeway.Web.Data.Model;
using Bridgeway.Web.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

// Creates the first Platform Admin. Nothing is hardcoded: the name, email and password are typed by the
// person who will use them. The password is read without echo, is never an argument or a file, and only
// its hash is stored. Refuses to run if a Platform Admin already exists, so it cannot add a second one.
//
// Optional: --connection "<connection string>" to use another database. By default it reads the
// BridgewayApp connection string from src/Bridgeway.Web/appsettings.Development.json.

var connection = ConnectionFromArguments(args) ?? ConnectionFromAppSettings();
if (connection is null) return Fail("No connection string found. Pass --connection \"<connection string>\".");

var services = new ServiceCollection();
services.AddLogging(b => b.SetMinimumLevel(LogLevel.Warning));
services.AddDbContext<BridgewayDbContext>(o => o.UseSqlServer(connection));
services.AddBridgewayIdentity();
await using var provider = services.BuildServiceProvider();
await using var scope = provider.CreateAsyncScope();
var db = scope.ServiceProvider.GetRequiredService<BridgewayDbContext>();
var users = scope.ServiceProvider.GetRequiredService<UserManager<BridgewayUser>>();

try
{
    if (!await db.Database.CanConnectAsync()) return Fail("Cannot connect to the database. Check that SQL Server is running and the database exists.");
    if ((await db.Database.GetPendingMigrationsAsync()).Any()) return Fail("The database is not up to date. Run: dotnet ef database update --project src/Bridgeway.Web");
    if (await db.UserAccounts.AnyAsync(u => u.Role == "PlatformAdmin")) return Fail("A Platform Admin already exists. This tool only creates the first one.");
}
catch (Exception ex) when (ex is Microsoft.Data.SqlClient.SqlException or InvalidOperationException)
{
    return Fail("Cannot use the database: " + ex.Message);
}

Console.WriteLine("Create the first Platform Admin.\n");
var name = Ask("Full name: ");
var email = Ask("Email (used to sign in): ").ToLowerInvariant();
if (name.Length is 0 or > 160) return Fail("Enter a full name of up to 160 characters.");
if (email.Length > 254 || !Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) return Fail("Enter a valid email address.");

var password = AskSecret($"Password (at least {BridgewayIdentityExtensions.MinimumPasswordLength} characters): ");
var confirm = AskSecret("Confirm password: ");
if (password != confirm) return Fail("The passwords do not match. Nothing was created.");

await using var transaction = await db.Database.BeginTransactionAsync();
var account = new UserAccount { UserId = Guid.NewGuid(), Role = "PlatformAdmin", FullName = name, Email = email, Status = "Active" };
db.UserAccounts.Add(account);
await db.SaveChangesAsync();

// The person chose this password themselves, so no change is forced at first sign-in.
var signIn = new BridgewayUser { Id = account.UserId, UserName = email, Email = email, MustChangePassword = false };
var created = await users.CreateAsync(signIn, password);
if (!created.Succeeded)
{
    await transaction.RollbackAsync();
    return Fail(created.Errors.First().Description + " Nothing was created.");
}
db.Histories.Add(new History { ActorId = null, EntityType = "Account", EntityId = account.UserId, Action = "Created", Reason = "First Platform Admin", DetailsJson = JsonSerializer.Serialize(new { role = "PlatformAdmin", bootstrap = true }) });
await db.SaveChangesAsync();
await transaction.CommitAsync();

Console.WriteLine($"\nPlatform Admin created: {name} <{email}>. You can sign in with this email and the password you just entered.");
return 0;

static int Fail(string message)
{
    Console.Error.WriteLine("\n" + message);
    return 1;
}

static string Ask(string prompt)
{
    Console.Write(prompt);
    // Piped input can start with an invisible byte-order mark; it must not become part of the name.
    return (Console.ReadLine() ?? "").Trim().TrimStart('﻿').Trim();
}

// Reads a password without showing it. When input is piped (automated checks) it reads a line instead.
static string AskSecret(string prompt)
{
    Console.Write(prompt);
    if (Console.IsInputRedirected) { var line = Console.ReadLine() ?? ""; Console.WriteLine(); return line; }
    var buffer = new StringBuilder();
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (key.Key == ConsoleKey.Enter) break;
        if (key.Key == ConsoleKey.Backspace) { if (buffer.Length > 0) buffer.Length--; continue; }
        if (!char.IsControl(key.KeyChar)) buffer.Append(key.KeyChar);
    }
    Console.WriteLine();
    return buffer.ToString();
}

static string? ConnectionFromArguments(string[] args)
{
    var index = Array.IndexOf(args, "--connection");
    return index >= 0 && index + 1 < args.Length ? args[index + 1] : null;
}

static string? ConnectionFromAppSettings()
{
    var directory = new DirectoryInfo(AppContext.BaseDirectory);
    while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "Bridgeway.sln"))) directory = directory.Parent;
    if (directory is null) return null;
    var file = Path.Combine(directory.FullName, "src", "Bridgeway.Web", "appsettings.Development.json");
    if (!File.Exists(file)) return null;
    using var document = JsonDocument.Parse(File.ReadAllText(file));
    return document.RootElement.TryGetProperty("ConnectionStrings", out var strings) && strings.TryGetProperty("BridgewayApp", out var value) ? value.GetString() : null;
}
