# MealApp Deployment Guide

MealApp has two deployable parts:

- Backend: ASP.NET Core Web API in `backend`
- Frontend: Next.js app in `frontend`

## Supported Runtime and Toolchain

The API and tests target .NET 10 LTS (supported through November 14, 2028).
Install SDK 10.0.404, selected by root `global.json`, or a later 10.0.4xx patch.
ASP.NET Core, Identity and EF Core packages are pinned to 10.0.15. The local
`dotnet-ef` manifest also uses 10.0.15. NuGet lock files are committed for both projects.
Use `dotnet tool restore` from the repository root instead of a mismatched global EF tool.

The Docker SDK image is `mcr.microsoft.com/dotnet/sdk:10.0.404`; the non-root runtime
image is `mcr.microsoft.com/dotnet/aspnet:10.0.15`. For framework-dependent hosting,
install the current .NET 10 ASP.NET Core runtime/hosting bundle and configure the
host's runtime stack as .NET 10. Hosts that do not offer it should use the container.
Update image tags, package pins, lock files and tool versions together on servicing
releases, then rerun the validation commands below.

This workspace has an ignored `.dotnet` SDK installation. `global.json` automatically
searches that directory before the system installation when the `dotnet` host is
version 10 or newer. Normal `dotnet` commands therefore work without a PATH change.
For an older host, use `.\.dotnet\dotnet.exe` directly. On a fresh machine, install
the SDK from Microsoft's .NET download page. Restart the IDE if it cached an SDK error.

## Required Backend Environment Variables

Set these on the backend hosting platform:

```text
ASPNETCORE_ENVIRONMENT=Production
ConnectionStrings__DefaultConnection=your-production-sql-server-connection-string
Jwt__Secret=replace-with-a-long-random-secret-key
Jwt__Issuer=MealApp
Jwt__Audience=MealAppUsers
AdminUser__Email=admin@example.com
AdminUser__Password=replace-with-a-strong-admin-password
Cors__AllowedOrigins__0=https://your-frontend-domain.com
SeedSampleData=false
```

Notes:

- Do not use LocalDB in production.
- Do not commit real connection strings, JWT secrets, or admin passwords.
- Add more allowed frontend origins with `Cors__AllowedOrigins__1`, `Cors__AllowedOrigins__2`, and so on.
- Set `SeedSampleData=true` only if you intentionally want demo recipes seeded in production.

## Email and Account Settings

Set `Brevo__ApiKey`, `Brevo__SenderEmail` and `Brevo__SenderName` to enable real email
delivery for support, password recovery and email changes. Set
`EmailVerification__Provider=Brevo` and `EmailVerification__Enabled=true` to require
verification during registration. `Support__RecipientEmail` optionally overrides
the inbox receiving support messages (otherwise the configured sender inbox is used).
Set `PasswordRecovery__FrontendBaseUrl=https://your-frontend-domain.com` for trusted
password reset and email-change links. Do not use localhost in production links.
Support returns 503 when delivery fails and does not maintain a database queue.

Persist and share ASP.NET Core Data Protection keys across restarts and instances.
For the container's default non-root user, mount a writable persistent volume at
`/home/app/.aspnet/DataProtection-Keys`. Secure the key storage and backups. Without
stable keys, outstanding reset and email-change links may stop working after redeploys.
Configure trusted proxy IP forwarding or gateway rate limits for per-client login
protection; do not blindly trust forwarded headers from arbitrary clients.

## Historical Signing Key Check

Commit `72631a1` contained a signing-secret literal under `Jwt:Secret` in
`backend/appsettings.json`. Current configuration does not contain that value;
production must supply `Jwt__Secret` externally. Its external value cannot be
verified from this repository. Treat the historical key as exposed and confirm
that no active environment reuses it. If it is reused, arrange an explicitly
approved credential rotation; existing tokens signed with the old key will stop
working. Removing a value from current files does not remove it from Git history.

## Required Frontend Environment Variables

Set this on the frontend hosting platform:

```text
NEXT_PUBLIC_API_URL=https://your-backend-domain.com
```

For local development, copy:

```text
frontend/.env.local.example
```

to:

```text
frontend/.env.local
```

## Backend Deployment Steps

1. Provision a production SQL Server database.
2. Configure all required backend environment variables on the host.
3. Restore and publish using the pinned SDK, or build the container from the repository root:

```powershell
dotnet tool restore
dotnet restore backend/MealApp.Tests/MealApp.Tests.csproj --locked-mode
dotnet publish backend/MealApp.csproj -c Release --no-restore -o backend/test-build-output/publish /p:UseAppHost=false
docker build --pull --target final -t mealapp-backend:net10 -f backend/Dockerfile backend
```

Deploy the published output or built image. Container traffic must target port 10000.
4. Ensure the backend runs with:

```text
ASPNETCORE_ENVIRONMENT=Production
```

5. Apply reviewed EF Core migrations before starting the new backend. Keep existing migration history.
6. Start or restart the backend service.
7. Confirm the API responds successfully.

## Frontend Deployment Steps

1. Configure `NEXT_PUBLIC_API_URL` with the deployed backend URL.
2. Deploy the `frontend` project.
3. Build the frontend with:

```bash
npm run build
```

4. Confirm the deployed frontend can call the backend without CORS errors.

## Migration Instructions

Run migrations from the `backend` folder after production environment variables are configured:

```powershell
cd backend
dotnet tool restore
dotnet ef database update
```

For production, make sure `ConnectionStrings__DefaultConnection` points to the production SQL Server database before running the command.

If your hosting provider runs deployment commands, configure the migration command there or run it manually from a trusted machine that has access to the production database.

Alternatively build the Dockerfile's `migrations` target and run that one-off image
with the production backend environment and database access before starting the
`final` image. The runtime image itself does not migrate a production database.
Back up the database before migrations and retain a rollback artifact. Inspect any
generated migration SQL before applying it to real data.

## Local Verification Commands

Backend (from repository root):

```powershell
dotnet tool restore
dotnet restore backend/MealApp.Tests/MealApp.Tests.csproj --locked-mode
dotnet test backend/MealApp.Tests/MealApp.Tests.csproj -c Release --no-restore
dotnet ef migrations has-pending-model-changes --project backend/MealApp.csproj --configuration Release --no-build
dotnet list backend/MealApp.Tests/MealApp.Tests.csproj package --vulnerable --include-transitive
pwsh -File scripts/verify-backend-deployment.ps1
```

The deployment script requires Linux containers and enough memory for SQL Server
(at least 2 GB for the SQL container). It creates a uniquely named disposable stack,
generates temporary credentials, builds both Docker targets, applies migrations to
an isolated SQL Server database, and checks Production startup, seeded-admin login,
authenticated profile/preference persistence, disabled Swagger and the non-root
.NET 10 runtime. It removes only its own containers/network/volumes afterwards.
It never uses the real application's database or sends emails. The same checks run
in `.github/workflows/backend.yml` on backend changes. Published-host behavior must
still be checked after deployment with that host's real configuration.

Frontend:

```powershell
cd frontend
npm run lint
node --test tests/agent-response.test.cjs
npm run build
```

## Production Safety Checklist

- `appsettings.Production.json` contains no secrets.
- Backend CORS includes the deployed frontend URL.
- Frontend `NEXT_PUBLIC_API_URL` points to the deployed backend URL.
- `Jwt__Secret` is long, random, and private.
- `AdminUser__Password` is strong and private.
- Sample data is disabled unless intentionally enabled.
- Test/debug endpoints are not included in Release builds.
