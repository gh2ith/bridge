using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
// Also support running build output without a launch profile before publishing.
builder.WebHost.UseStaticWebAssets();
builder.Services.AddRazorPages();
var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseRouting();
app.UseAuthorization();
app.MapStaticAssets();
app.MapRazorPages().WithStaticAssets();

// Preserve bookmarked reference URLs and query strings.
// Browsers retain the fragment when Location does not replace it.
using (var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(app.Environment.ContentRootPath, "migration-manifest.json"))))
{
    foreach (var route in manifest.RootElement.GetProperty("legacyRoutes").EnumerateObject())
    {
        var destination = route.Value.GetString()!;
        app.MapGet(route.Name, (HttpRequest request) => Results.Redirect(destination + request.QueryString));
    }
}

// Explicit allowlist: schema documents only, no credentials or database records.
string[] referenceFiles = ["README.md", "schema.sql", "procedures.sql", "validation.sql"];
app.MapGet("/Reference/Files/{fileName}", (string fileName) =>
{
    if (!referenceFiles.Contains(fileName, StringComparer.Ordinal)) return Results.NotFound();
    var path = Path.Combine(AppContext.BaseDirectory, "DatabaseReference", fileName);
    return File.Exists(path) ? Results.File(path, "text/plain; charset=utf-8", fileDownloadName: fileName) : Results.NotFound();
});

app.Run();
