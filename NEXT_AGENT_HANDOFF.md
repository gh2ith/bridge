# Bridgeway — next agent handoff

Prepared 22 November 2026, Asia/Amman, from the local repository. Read this before continuing work. This is a handoff, not a request to implement every future feature or repair every documented discrepancy.

## Start here

- Workspace: `C:\Users\user\Downloads\Bridgeway-frontend-reference`.
- Read the current `AGENTS.md` and the user's latest instructions before changing behavior. They override older documentation, screenshots, fixtures and this handoff.
- The working application is **ASP.NET Core 10 Razor Pages**, under `src/Bridgeway.Web`. Make application changes there.
- Root `pages/`, `shared/`, and `assets/` preserve the earlier static frontend. They are separate copies, not the active Razor application's assets. Editing only those folders does not update the Razor application.
- The ASP.NET host renders the frontend; portal workflows still use browser-local JavaScript storage. SQL Server integration, backend identity and real service integrations remain unfinished.
- There are extensive pre-existing tracked modifications and untracked files, including the Razor application and database directory. Preserve them. Inspect `git status` and diffs before editing; never reset or clean the repository to start work.
- `latest-handover.md` is dated 31 October 2026. Its static-only run instructions, fixed training duration and past clean-tree claims are superseded.

## Purpose and users

Bridgeway manages college internships from discovery and application through training, evaluations and certification. Its five roles are students, host companies, academic supervisors, college administrators and Platform Admin.

Students discover internships, apply, respond to interviews/academic meetings, submit task evidence, view training and attendance, and request support. Companies publish opportunities, decide applications, manage training tasks/attendance, submit weekly reports and final evaluations. Supervisors manage assigned students, review company reports and add separate academic assessments. Colleges manage their students/supervisors, requirements, assignments, placement activation and completion. Platform Admin manages organization administrators, publication moderation, partnerships and escalated support.

## Run locally

Requires the .NET 10 SDK. From the repository root:

```powershell
dotnet build Bridgeway.sln
dotnet run --project src/Bridgeway.Web --launch-profile Bridgeway
```

Open `http://127.0.0.1:8080`. Keep this exact origin to retain access to existing browser-local records. `localhost`, a different port, HTTPS, a different browser or a different browser profile use different storage.

For a quick launch after a successful build, `dotnet run --no-build --project src/Bridgeway.Web --launch-profile Bridgeway` uses existing binaries. Rebuild after C#/Razor changes. Do not start a competing static server on port 8080. Check whether the app is already running before starting another process. The server was started during earlier chat work; its current process state must be checked again.

Visual Studio: open `Bridgeway.sln`, select `Bridgeway.Web`, choose the Bridgeway launch profile and run. Release output can be prepared with:

```powershell
dotnet publish src/Bridgeway.Web -c Release -o output/publish/Bridgeway.Web
```

GitHub Pages can host the static reference, but cannot host ASP.NET Core. Do not confuse a static deployment with the active Razor application.

## Code organization

| Location | Responsibility |
| --- | --- |
| `src/Bridgeway.Web/Program.cs` | Host setup, Razor routes, compatibility redirects and allowlisted database reference downloads |
| `src/Bridgeway.Web/Pages/` | Razor views and C# PageModels |
| `Pages/BridgewayPageModel.cs` | Page title, body ID/classes and presentation role definitions |
| `Pages/Shared/_Layout.cshtml` | Document shell, body attributes and Head/Scripts sections |
| `Pages/Shared/Sidebars/` | Screen-specific sidebar partials |
| `wwwroot/shared/js/` | Shared local models, role workflows and UI behavior |
| `wwwroot/shared/css/` | Shared design, layout, component and workflow styles |
| `wwwroot/page-assets/` | Screen-specific JavaScript and CSS |
| `wwwroot/assets/`, `wwwroot/shared/vendor/` | Media and bundled libraries |
| `src/Bridgeway.Web/migration-manifest.json` | Static-to-Razor mapping and legacy redirect definitions |
| `database/` | Installed database model, SQL, procedures and validation scripts |
| `docs/database/` | Separate revised website database reference |
| `docs/` | Workflow explanations, design notes and historical material |
| `tools/` | Existing model, database, migration and browser checks plus generation utilities |

Paths in the table from `Pages/` and `wwwroot/` are relative to `src/Bridgeway.Web/`.

Preserve script/stylesheet ordering and existing IDs, classes, `data-page`, `data-tab` and other JavaScript hooks. Many screens are enhanced at runtime. A Razor sidebar partial alone does not describe every final navigation item or indicator. Check the shared scripts before altering navigation.

The `role` query parameter and `data-portal-role` provide presentation context. They are not authenticated authorization. `UseAuthorization()` in the host does not mean backend role enforcement is implemented.

## Main routes

| Screen | Route |
| --- | --- |
| Homepage | `/` |
| Sign in | `/Account/Login` |
| Account settings | `/Account/Settings?role=student` |
| Student dashboard/profile | `/Student/Dashboard`, `/Student/Profile` |
| Company dashboard/listings | `/Company/Dashboard`, `/Company/Listings` |
| Company listing editor/profile | `/Company/PostInternship`, `/Company/Profile` |
| College dashboard | `/College/Dashboard` |
| Supervisor dashboard | `/Supervisor/Dashboard` |
| Platform dashboard | `/Platform/Dashboard` |
| Database reference | `/Reference/Database` |

Settings also accepts company, admin, supervisor and platform_admin role values. Company Applications and College RegisterStudent entry routes redirect into their dashboard workspaces. Dashboard sections use hash routes. Legacy HTML routes redirect to Razor routes while preserving query parameters and browser fragments.

## Find the relevant implementation

All JavaScript names below refer to the active `src/Bridgeway.Web/wwwroot/shared/js/` unless another location is given. Read the callers as well as the model before changing a transition.

| Area | Starting points |
| --- | --- |
| Browser persistence/migration | `local-workspace.js` |
| Portal records and partners | `portal.js`, `internal-platform.js` |
| Applications, activation, moderation, tickets | `workspace-cycle.js`, `student-studio.js` |
| Interview lifecycle | `application-interviews.js` |
| College requirements, schedule eligibility and hour credit | `training-hours.js` |
| Tasks, evidence versions and company task reviews | `weekly-tasks.js` |
| Completion, assessments, certificates | `internship-journey.js`; page assets for company evaluation and college placements |
| Academic meetings and combined student meeting view | `supervisor-meetings-model.js`, `supervisor-meetings.js`, `application-interviews.js` |
| QR attendance and corrections | `attendance-model.js`, `attendance.js` |
| Managed accounts and import | `managed-account-editor.js`, `student-import.js`, `account-security.js` |
| Supervisor-wide report visibility | `report-visibility.js` |
| Sidebar behavior and unseen activity | `portal-navigation.js`, `navigation.js`, `sidebar-activity.js`, `student-chrome.js` |
| Dashboard metrics and progress | `dashboard-insights.js`, `dashboard-overview.js`, `progress-relations.js`, `student-training-journal.js` |
| Profiles and student opportunities | `student-profile-content.js`, `student-profile-view.js`, `opportunity-deck.js`, `student-studio.js` |

Use repository search to confirm the current ownership; some behavior spans multiple shared modules and page scripts.

## Core workflow in plain language

1. An administrator creates accounts. Each college defines one shared training program: required hours, minimum weeks and an optional weekly hour limit.
2. A company authors an internship and positive weekly hour allocations. Platform Admin approves publication. Approved opportunities are available to active colleges subject to applicable restrictions.
3. A student applies only if the schedule meets their college requirements and required application questions are answered. The application starts pending and snapshots the questions/answers, selected skills, schedule and applicable requirements.
4. The company accepts or rejects its own applicants. Company acceptance must close other pending applications. Interviews and supervisor assignment do not make hiring decisions.
5. Following company acceptance, the college administers placement activation. The agreed schedule and requirements stay fixed within that placement, even when the public listing or current college policy changes.
6. Week 1 starts open. Company submission of the previous report opens the following week, without waiting for supervisor verification. Later revision requests do not relock subsequent weeks.
7. Students submit task evidence; companies review it. Every active task must have a latest company review of Completed before company weekly submission or supervisor verification.
8. Company submission reports the full agreed week allocation. Supervisor approval verifies that allocation once; incomplete and revision-requested weeks add no verified hours. Attendance and task completion never credit hours.
9. Completion requires every agreed weekly report verified, required hours met, all active tasks completed, company evaluation, separate academic assessment and college confirmation. Retain the existing blue-and-silver certificate design and historical records.

The old eight-week/15-hours/120-hours configuration is a legacy initial value, not a universal rule. Do not hardcode it into new work. `docs/college-training-programs.md` explains variable allocations, snapshots and documented supported bounds.

## Persistence and service boundaries

- Local records survive reloads on the same browser and origin. Legacy session data migrates without replacing newer local records. Cross-tab handling refreshes safe views or offers to load newer records when drafts exist.
- Preserve entered work when validation or storage writes fail. Do not erase browser storage to fix a UI issue.
- PDFs are validated browser-local attachments with storage limits; they are not server uploads. Inspect the active validation implementation before changing limits.
- CV selection retains filename and size only, not document contents or actual AI analysis. Do not show fabricated match percentages. Future CV matching concerns role fit, not acceptance probability; do not add a Why this match feature.
- No public account registration. Administrator-created local records do not implement backend login. Never persist passwords in frontend storage or commit credentials.
- Real authentication/authorization, SQL-backed workflows, cross-device synchronization, notifications, invitations, credential changes, file uploads, payments and AI services are not connected merely because their frontend exists.
- Academic meeting links are pasted real Zoom links. Company interview formats/links must retain their original provider. The frontend does not create meeting rooms or transmit invitations.

## Database context and cautions

`database/README.md` documents an installed SQL Server 2025 model with 85 tables and compatibility level 170. It describes schema/procedure/validation SQL and `installed-model.cjs`. Separately, `docs/database/` contains a revised 60-table reference. These are different versions; do not combine their counts or assume the website reference exactly describes the installed model. Confirm the intended version before schema work.

The Razor application is not connected to either database model. A document saying a database is installed is not current runtime evidence of a connection. Do not execute database creation, regeneration, reset or validation scripts casually: read their target and guards first.

The database README records possible frontend discrepancies: week bounds in task helpers, timing of competing-application closure, name-based supervisor keys/fixed organization IDs, repeat-placement archival handling and interview revision history. These are **documented concerns, not freshly reproduced defects**. Confirm them in the active Razor assets before fixing or asserting that they remain. Database design does not override the user's workflow rules.

## UI and design conventions

- Main brand blue `#2563eb`, dark blue `#1d4ed8`, deep navy `#0f172a`, slate text and pale neutral surfaces. Shared base typography uses Montserrat for headings and Inter for body/UI; specialized components may override this.
- Preserve dark mode, responsive layouts, reduced-motion behavior, keyboard focus and accessible targets.
- Use familiar navigation, grouped fields, clear reading order, restrained choices, visible progress, specific feedback and draft-preserving recovery. Keep the primary action distinct.
- Sidebar indicators are small unseen-activity dots scoped to the viewer. Opening the section clears them. Do not add numeric directory totals or confuse activity indicators with page statistics.
- Student navigation remains a sidebar with the student's name and profile/sign-out account dropdown.
- Keep production labels neutral. Do not introduce preview, beta, demo or sample branding, or claims of integrations that do not exist.

### Homepage hero (recent chat context)

The user previously requested a description of the existing hero, not a redesign. Its markup is `Pages/Index.cshtml`, primary overrides are `wwwroot/page-assets/home/home.css`, shared tokens are `wwwroot/shared/css/base.css`, and the homepage scripts control the bridge scene.

The hero has left-aligned copy and a right-hand stack of two internship cards over bridge/ocean artwork. Desktop grid: `1.1fr 1fr`, maximum inner width 1200px, 56px gap, vertically centered columns. Headline uses Montserrat 800, roughly 42–66px, 1.06 line height and tight tracking. Body uses Inter. Cards use white surfaces, pale blue borders, 20px radius, 25px padding, broad shadows, company initials, role titles, descriptions, skill chips and footer arrows. The cards exchange positions in a 14-second animation, pause on hover/focus, and respect reduced motion. Below 760px the layout becomes a single column and cards stack without animation. Read the source for exact values and cascade before recreating it.

## Checks available to the next agent

No application tests, browser walkthrough or build was run while preparing this handoff. Earlier success reports are historical evidence only. Choose checks appropriate to the next requested change.

- `dotnet build Bridgeway.sln` checks compilation.
- `tools/check-razor-migration.cjs` checks migration routes/resources; read its launch assumptions.
- Model checks include training hours, college programs, tasks, internship journey, persistence, attendance, meetings and dashboard behavior. Root-level commands can exercise static reference copies, so inspect paths and use the active web root when checking Razor assets.
- The project README instructs running existing model checks with the Razor web root as working directory. Example:

```powershell
Push-Location src/Bridgeway.Web/wwwroot
node --test ../../../tools/check-training-hours.cjs ../../../tools/check-college-programs.cjs ../../../tools/check-weekly-tasks.cjs ../../../tools/check-internship-journey.cjs ../../../tools/check-local-workspace.cjs
Pop-Location
```

- Browser scripts include `razor-browser-qa.cjs`, `attendance-browser-qa.cjs`, `supervisor-meetings-browser-qa.cjs`, `student-meeting-hub-browser-qa.cjs` and responsive/sidebar checks. Read each script first; browser automation dependencies and expected port may differ. The Razor README describes QA on port 5080.
- Do not rerun `tools/migrate-razor.py` over current edits: it records the original import and can overwrite subsequent Razor work.

## Git and continuation

At preparation time, `bridge` points to `https://github.com/gh2ith/bridge.git` and `origin` points to `https://github.com/gh2ith/Bridgeway-frontend.git`. Recheck remotes before any push; do not infer a deployment target from the name origin. No commit, push or deployment was requested for this handoff.

The user's recent requests were to run the app locally, locate sidebar code, describe hero styling and prepare this Markdown handoff. There is no pending authorization to redesign the app or connect its backend. Ask for the next concrete task after reading this context, or execute the task supplied with it.

For learning assignments, the user prefers the simplest correct approach, short practical explanations and one step at a time. Explain relevant data tables/relationships before implementation and provide the current step's code when asked. This learning preference does not automatically reduce the scope of project work.

## Authoritative workflow rules snapshot

The project rules from the current local AGENTS.md are appended below for portability. Re-read the actual AGENTS.md and latest user directions when working in the repository. Its variable college program clarification supersedes its retained legacy fixed-duration clauses.

# Bridgeway workflow rules

## College training programs (current user clarification)

These rules supersede the fixed eight-week, 15-hours-per-week and 120-hour assumptions below. Each college has exactly one training program shared by all its students, with required total hours, minimum weeks and an optional weekly hour limit. Companies publish schedules with a week count and a positive hour allocation per week. Applications are blocked when the schedule does not meet the student's college requirements, with a specific explanation. Applications and placements retain snapshots of the applicable requirements and schedule; later edits do not rewrite existing agreements. Existing placements, historical records and certificates are preserved. Company submission reports the full agreed weekly allocation; supervisor approval verifies that allocation once. Incomplete or revision-requested weeks contribute no verified hours. Weeks and their hour allocations are fixed within the placement; company task and objective editing continues under the existing report locks. Completion requires every agreed weekly report verified, required hours met, all active tasks completed, company evaluation, separate academic assessment and college confirmation. No additional college approval stage for hiring or schedule extensions is introduced.

## UX design criteria

- Attendance supports individual student QR codes scanned by the host company and shared company QR codes scanned from the student account. Codes expire after two minutes. Individual codes are single use; shared codes allow one check-in or check-out per eligible student and can be closed by the company. Attendance is browser-local until a backend is connected. Never claim cross-device verification, authentication, a server signature, or live synchronization. Students view their records and request corrections; the host company records corrections with reasons and history. Assigned academic supervisors and college administrators view records in their scope. Unrecorded days are not automatically absent. Attendance must never add, deduct, or verify training hours or change the weekly completion model.

Apply the user's UX laws and principles to design decisions: Aesthetic-Usability Effect, Hick's Law, Fitts's Law, Jakob's Law, Miller's Law, Doherty Threshold, Law of Proximity, Law of Similarity, Law of Common Region, Visual Hierarchy, Progressive Disclosure, Recognition over Recall, Von Restorff Effect, Peak-End Rule, Goal-Gradient Effect, Serial Position Effect, Tesler's Law, Postel's Law, Occam's Razor, and Feedback Loops.

Use familiar interaction patterns, clear reading order, grouped information, restrained choices, accessible targets, visible progress, prompt feedback, and recovery paths that preserve entered work. Keep the primary action distinct. Apply these principles together in context; avoid adding controls, decoration, or steps solely to demonstrate a principle.

## Workflow authority

- Weekly work opens in sequence. Week 1 is open; each following week unlocks after the company submits the previous week's report, without waiting for supervisor verification. Future weekly plans, task instructions and company task attachments remain editable under the existing submitted/verified report locks. Locked weeks cannot record objective results, student submissions, company task reviews or weekly feedback/report submission. A later revision request does not relock subsequent weeks; preserve historical reports and verified hours.

- Sidebar navigation uses small dots for unseen activity, never numeric totals or directory counts. Opening the relevant section clears its indicator for that viewer; later activity may show it again. Keep page-level statistics separate from these indicators.

- All accounts are created and maintained by administrators; there is no public self-registration. Platform Admin manages company and college administrator accounts. College admins manage their own student and supervisor accounts, including complete identity, contact, academic/organization, and access details. Local account records are not backend authentication; never persist passwords in frontend storage.
- Creation forms collect only the requested essentials. Staff IDs are generated automatically, office/room and office-hours fields are omitted during creation, and new accounts default to Active without a status selector. Keep the other role-specific fields. Status and optional office details belong in subsequent editing, not account creation. All creation entry points use the shared account editor.

These rules reflect the user's explicit clarification. Read them before changing workflow text, statuses, or behavior.

- The host company reviews internship applications and accepts or rejects applicants to its own listings.
- Applying creates a pending application, not automatic acceptance or placement.
- Companies may add application questions to opportunities; students must answer them when applying. Preserve submitted questions and answers with each application. Students may apply to multiple internships; company acceptance closes their other pending applications automatically.
- Company and student task PDFs are downloadable browser-local attachments, subject to file validation and storage limits; never describe these as server uploads.
- Companies may request interviews for their own pending applications. Students confirm or request another time. Interviews belong to Applications, never the training logbook, and do not change the hiring decision or create a placement. No invitation is actually transmitted by the local frontend.
- Assigned academic supervisors can request Zoom meetings with their students, including before placement. These academic meetings have their own student/supervisor workspace and never change application decisions, attendance, reports or hours. Supervisors paste a real Zoom meeting link; the frontend does not generate Zoom rooms, transmit invitations or send notifications. Students confirm or request another time. Revised details require new confirmation; cancellation and explicit completion retain history. Reassigned students retain prior meetings read-only, and a new supervisor does not inherit another supervisor's meeting links. Meeting records use the existing browser-local persistence until backend integration.
- The student's Zoom meetings page also lists company interviews directly from that student's applications, with a type filter and clear company/academic organizer labels. Responses must update the original application interview rather than a copied meeting record. Closed applications retain read-only interview history. Academic supervisors do not gain access to company interviews through this shared student view. Retain each existing interview's actual meeting format and link; displaying it in this hub does not convert its provider to Zoom.
- Academic supervisors do not approve, reject, or endorse internship applications. Do not add a faculty/college approval stage to the hiring decision.
- The college can assign or change an academic supervisor for any registered student, even before an application or company acceptance. This academic assignment does not accept applications or activate training. Placement administration and training activation still happen only after company acceptance; this is not a second hiring decision.
- Platform Admin can pause or resume any partnership. College admins can pause or resume only partnerships linked to their own college. Companies can pause only partnerships linked to their own company; resuming remains with Platform Admin and the linked college administrator. Resuming requires both organization accounts to be active; existing training and history remain intact when paused.
- College admins view company listing details read-only and may pause/resume a listing only for their own college’s students. They cannot edit/delete or globally pause company listings. Existing applications and training remain intact. For temporary cycle testing, local availability restrictions persist in localStorage and affect discovery only for that college.
- The company records weekly training reports and submits the end-of-term evaluation.
- Internship publication now requires Platform Admin approval. Approved listings are offered to all active colleges, subject to a college's local availability restriction; company acceptance of applicants remains a separate decision.
- Companies create and edit eight-week training plans with checklist objectives and evidence. Supervisors review objective results and use one supervisor-wide report-visibility control for all assigned students and all weeks, including future weeks. Do not add per-student or per-week visibility controls. Restriction hides company feedback, objective results, review notes, and individual weekly report statuses (including badges and week selectors) without hiding the plan or changing verification or verified totals.
- Platform Admin oversees student placement histories, listing moderation, reports, and threaded support tickets, with filtered export of sample records. Student tickets go to the assigned academic supervisor; supervisor tickets go to their college administrator; company and college-administrator tickets go to Platform Admin. Requesters retain their own conversations; only the receiving role manages ticket status. Student tickets without an assigned supervisor wait for assignment. Ticket inboxes, counts, and exports must respect this routing. Tickets start In progress; a receiving handler’s reply automatically sets Awaiting requester, and the requester’s reply returns the ticket to In progress. There is no manual status dropdown; the receiving handler can explicitly resolve a ticket only after sending a reply, followed by a separate confirmation with no additional text required. Resolved tickets are closed and read-only for everyone; replies must never reopen them.
- For temporary cycle testing, the connected workspace uses localStorage on this browser and origin. Existing Bridgeway session records migrate without overwriting newer local records. Workflow actions, account records, profiles, assignments, restrictions, preferences, CV metadata, and task PDFs survive reloads; open tabs reload safe views or offer to load newer changes when drafts are open. This is not backend persistence, authentication, external notifications, or organization-wide synchronization. Never persist passwords.
- The company is the author of student ratings and weekly feedback. The assigned supervisor reviews and approves company-submitted reports, verifies their reported hours, or requests revisions; supervisors never create an independent student rating or score objectives. Approval must not require supervisor-entered ratings. These actions must never be described as application approval.
- Company evaluations remain read-only to supervisors. After the company submits its final evaluation, the assigned academic supervisor adds a separate academic assessment and forwards it to the college administrator. The college reviews both evaluations and a completion checklist before approving completion and issuing the existing blue-and-silver Bridgeway certificate. This separate final academic assessment does not let supervisors score company objectives or change company ratings or weekly reports.
- Task submissions retain version history, submitted descriptions/links/PDF references, company feedback, and revision requests. The company can end and submit a week only after every active task in that week has a latest company review of Completed; supervisor verification enforces the same check. Submitted and verified weeks are read-only for task creation, editing, removal, attachments, student submissions, and company task reviews; draft weeks and supervisor-requested revisions allow task work. Task completion never automatically verifies training hours. Completion requires all active tasks completed, all eight reports verified, 120 verified hours (8 weeks × 15 hours; company ends and submits each week, supervisor approval adds its 15 hours to the verified total), company evaluation, academic assessment meeting requirements, and college administrator confirmation.
- Student navigation is a sidebar; retain the student's name and account dropdown for profile and sign out. Student-selected profile skills are copied into applications at submission time, without fabricated AI matching scores.
- The user has removed preview, beta, demo, and sample branding from the production-facing interface. Keep labels neutral and task-focused, remove demo-only controls, and do not reintroduce simulation banners. This copy policy does not mean backend integration is complete: never claim a server save, upload, credential change, notification, or organization-wide synchronization that did not happen.
- Planned AI matching compares the student's CV with each internship's requirements. A CV match is role fit, not acceptance probability. Do not add a "Why this match?" feature. Until AI is connected, do not display fabricated match percentages at all. CV selection currently retains only filename and size in localStorage, never document contents or real analysis.
- Historical reports, screenshots, and backup archives can contain superseded workflows. They are not a source of authority over these rules.


