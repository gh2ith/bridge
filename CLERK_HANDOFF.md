# Bridgeway Clerk migration handoff

Local cutover verified on 3 December 2026. The user chose to finish local setup before production. The working tree is on `backend-v3`. It contains the uncommitted Clerk cutover and the earlier PDF attachment work. Preserve both when resuming. The user chose fresh development logins after the original `BridgewayApp` database was checked and found to contain zero accounts and login records.

## Implemented

- The default `Bridgeway` launch profile uses Clerk at `http://localhost:8081/Account/Login`. The settings on this Windows account point it to the separate `Bridgeway_Validation_Clerk` database with five linked test roles. `Bridgeway Legacy` remains available as the explicit ASP.NET Core Identity rollback profile on the original database.
- Clerk application `Bridgeway` has a development instance. Signup is restricted and sign-in email changes are administrator-managed. Google sign-in was disabled for this instance. Development keys and the local connection string are stored in .NET user-secrets under `Bridgeway.Web.Clerk-Development`. Test passwords are protected with Windows DPAPI at `%USERPROFILE%/.codex/local-accounts/bridgeway-clerk-pilot.accounts.dpapi`.
- ASP.NET Core validates the Clerk session token and its origin, then resolves the SQL account ID, role, organization and active status. SQL Server remains authoritative for Bridgeway data and permissions. Read `src/Bridgeway.Web/Identity/BridgewayClerkExtensions.cs` and `src/Bridgeway.Web/Identity/ClerkAccounts.cs` for authentication and Backend API calls.
- Bridgeway admin forms now provision Clerk logins for colleges, companies, supervisors and students, including bulk student imports. Clerk-backed accounts have a local first-use marker with no local password hash. First sign-in requires changing the temporary password. Sign-in email edits keep the same Bridgeway account ID. Suspension blocks Bridgeway access and bans the Clerk user, which revokes sessions. The bootstrap utility now supports creating the first Platform Admin with Clerk.

## Verification completed

- The solution and Platform Admin bootstrap project both built after the final changes. The SQL Server account service suite passed after the Clerk account changes.
- Earlier, all five test roles signed in through Clerk, reached their own dashboards, were blocked from other roles’ dashboards, and lost API access after sign-out.
- The latest end-to-end check ran in Edge against the isolated `Bridgeway_Validation_ClerkFlow` database at port `8082`. It verified all four admin-created account types, the first sign-in password gate, sign-in under a newly edited email with the same account ID, suspension and Clerk session revocation, and successful reactivation.
- The same check forced a Clerk duplicate on the second row of an import. Bridgeway rolled back the batch, and retrying the first row in a corrected batch succeeded. Both corrected rows were created and the imported student reached the first-use password gate.

- The default `Bridgeway` launch profile passed fresh Edge checks for sign-in, role isolation and sign-out for all five development accounts. A fresh isolated database was migrated and bootstrapped. Its new Platform Admin signed in to the correct dashboard, and the database showed a Clerk link with no local password hash.
- Cleanup removed seven synthetic Clerk logins, both scratch SQL databases and the temporary test files. The default development database retained all five linked accounts. The app responded at port `8081` after cleanup.

## Production when requested

Production deployment is deferred. When the user chooses a host, confirm the public HTTPS URL and production SQL target. Configure a Clerk production instance for that origin, store live keys in server configuration, apply the EF Core migrations, bootstrap the first administrator, and verify sign-in and account management on the deployed app.

See `src/Bridgeway.Web/README.md` for the runtime configuration names and `AGENTS.md` for Bridgeway workflow rules.
