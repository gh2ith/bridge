# Bridgeway ASP.NET Core application

Open `Bridgeway.sln` at the repository root in Visual Studio 2026 with the ASP.NET and web development workload and .NET 10 SDK. Set `Bridgeway.Web` as the startup project, select the **Bridgeway** profile, and press F5 or Ctrl+F5.

From the repository root:

```powershell
dotnet build Bridgeway.sln
dotnet run --project src/Bridgeway.Web --launch-profile Bridgeway
dotnet publish src/Bridgeway.Web -c Release -o output/publish/Bridgeway.Web
```

The default development address is `http://127.0.0.1:8080`. Keep this exact origin when continuing existing browser-local work. `localhost`, HTTPS and other ports have separate browser storage. Stop any older static server using port 8080 before starting this application. The optional HTTPS profile requires trusting the ASP.NET Core development certificate.

## Editing

This is the working Razor Pages frontend. Each screen has a compiled `.cshtml` view and a C# PageModel under `Pages`. `_Layout.cshtml` supplies the document shell and ordered resource sections. Sidebar partials retain each screen's existing markup and JavaScript hooks. `BridgewayPageModel` supplies titles, page identifiers and presentation role context. The role query parameter is not an authorization mechanism.

Shared CSS, JavaScript and vendor libraries live under `wwwroot/shared`; page-specific CSS and JavaScript live under `wwwroot/page-assets`; media lives under `wwwroot/assets`. Stylesheet and script ordering is deliberately preserved. JavaScript uses canonical Razor URLs and the HTML `data-page` identifier rather than the old file-based URL assumptions.

| Workspace | Route |
| --- | --- |
| Home | `/` |
| Sign in | `/Account/Login` |
| Account settings | `/Account/Settings?role=student` |
| Student | `/Student/Dashboard` |
| Student profile | `/Student/Profile` |
| Company | `/Company/Dashboard` |
| Internship listings | `/Company/Listings` |
| Post/edit internship | `/Company/PostInternship` |
| Company profile | `/Company/Profile` |
| College | `/College/Dashboard` |
| Academic supervisor | `/Supervisor/Dashboard` |
| Platform administrator | `/Platform/Dashboard` |
| Database reference | `/Reference/Database` |

Company Applications and College RegisterStudent routes redirect into the existing dashboard workspaces. Previous `/pages/.../*.html`, `/index.html`, and database-reference URLs redirect to Razor routes, retaining query parameters and browser fragments. Attendance, meetings, reports, support and other dashboard sections retain their existing hash routes.

## Persistence and backend scope

ASP.NET Core now serves and renders the frontend. The existing workflows still use browser-local persistence; this migration does not connect them to SQL Server, implement backend identity, authenticate users, upload attachments, send invitations or enable cross-device synchronization. Existing database scripts and the installed Bridgeway database are unchanged. No passwords or legacy credential fixture files are included in the public web root.

Courses, checkout and AI matching retain their existing unconnected behavior. Implement their backend services separately using the established database and workflow requirements. Read the repository's `AGENTS.md` before changing any behavior.

The database reference exposes only its diagrams and four allowlisted schema/setup documents. Before external deployment, decide whether developer documentation should be published and add proper authentication and role authorization to the application. Development role selection is presentation context only.

## Migration verification

`tools/migrate-razor.py` records the initial import process. Do not rerun it over later Razor edits without reviewing the diff. `migration-manifest.json` lists the source-to-Razor mapping and compatibility redirects. The original root `pages`, `shared`, and `assets` folders remain the preserved static reference; edit this project for continued ASP.NET development.

Run `tools/check-razor-migration.cjs` from the repository root for route/resource checks. Run the existing model tests with this project's `wwwroot` as the working directory to test the migrated scripts. `tools/razor-browser-qa.cjs` checks all screens, role settings, deep links, storage reloads, student navigation and mobile layouts using an isolated Playwright browser and the app on port 5080.

Initial verification on 3 November 2026: solution build and Release publish passed with no warnings or errors; 74 existing model tests passed against the migrated JavaScript; six migration checks passed against development and published output. Browser checks covered all 15 page routes, five settings roles, seven mobile views, legacy query/hash redirects, single active student navigation, and reload persistence. The existing QR attendance, academic meeting lifecycle and combined student meeting hub browser checks also passed against the Razor application, including QR image decoding, correction history, confirmation, rescheduling, cancellation, original application updates and role scoping.
