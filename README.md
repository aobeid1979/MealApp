# MealApp

MealApp has an ASP.NET Core Web API backend and a Next.js frontend.

The backend and its tests target **.NET 10 LTS**. Install SDK **10.0.404** (or a
newer 10.0.4xx patch permitted by `global.json`). The deployment image uses ASP.NET
Core **10.0.15**. Keep runtime images, pinned Microsoft packages, the SDK and EF tool
on current servicing patches; .NET 10 support ends November 14, 2028.

From the repository root, run `dotnet tool restore` and
`dotnet restore backend/MealApp.Tests/MealApp.Tests.csproj --locked-mode` before
building. `global.json` searches the workspace-local `.dotnet` SDK first, then the
system installation. This automatic lookup requires a .NET 10 or newer `dotnet`
host. For an older host, use `.\.dotnet\dotnet.exe` directly or install the current
SDK system-wide. The local SDK is ignored by Git and is not included in a fresh clone.
See [DEPLOYMENT.md](DEPLOYMENT.md) for container/migration verification.

## Local Secret Setup

Sensitive backend values should not be committed in `appsettings.json`.
For local development, use .NET User Secrets from the backend project folder.

```powershell
cd backend
dotnet user-secrets set "Jwt:Secret" "replace-with-a-long-random-secret-key"
dotnet user-secrets set "AdminUser:Email" "admin@example.com"
dotnet user-secrets set "AdminUser:Password" "replace-with-a-strong-admin-password"
```

The default seeded admin account uses the email configured in `AdminUser:Email`:

```text
Name: Ammar
Role: Admin
```

The admin user is created only when both `AdminUser:Email` and `AdminUser:Password` are configured.
If the admin user already exists, the app will not create a duplicate.

## Environment Variable Alternative

Email verification is disabled in local Development. Existing unverified accounts
can log in with their email and password, and new registrations do not require a code.
The optional verification flow can be enabled with `EmailVerification__Enabled=true`.

### Send verification emails with Brevo

Create and verify a sender in Brevo, then generate an API key with transactional
email sending permission. From the `backend` folder, configure local User Secrets:

```powershell
dotnet user-secrets set "Brevo:ApiKey" "YOUR_BREVO_API_KEY"
dotnet user-secrets set "Brevo:SenderEmail" "YOUR_VERIFIED_SENDER_EMAIL"
dotnet user-secrets set "Brevo:SenderName" "MealApp"
dotnet user-secrets set "EmailVerification:Provider" "Brevo"
dotnet user-secrets set "EmailVerification:Enabled" "true"
```

Keep the API key out of chat, source files and commits. Restart the backend after
configuration. Register with an inbox you control, open `/verify-email`, and enter
the received code. For an existing unverified account, use the resend-code option.
Check spam and Brevo transactional logs if a message does not arrive. API acceptance
does not guarantee inbox delivery. Brevo may require account activation or review.

For deployment, configure `Brevo__ApiKey`, `Brevo__SenderEmail`,
`Brevo__SenderName`, `EmailVerification__Provider=Brevo`, and
`EmailVerification__Enabled=true` in the host's secret/environment settings.
The default provider is `Console`; selecting Brevo validates its required settings
at startup and sends through the Brevo API without logging codes.

### Login attempt protection

Login uses Identity's `CheckPasswordSignInAsync` with `lockoutOnFailure: true`.
Five failed attempts lock an eligible account for five minutes; even the correct
password is rejected during that interval. A successful password check resets the
failed-attempt counter. Login and email verification share Identity's account
failure counter and lockout policy. New accounts have lockout enabled by default;
accounts explicitly marked `LockoutEnabled=false` retain that administrative exemption.
Wrong passwords, unknown emails and locked accounts all receive the same 401
response. Only a correct password on an unlocked account can trigger the existing
email-verification redirect or issue a JWT. Existing signed-in sessions are not
revoked by failed login attempts.

Login additionally allows ten requests per minute per connection IP per backend
instance, including requests for unknown accounts. Extra requests receive 429.
This limit is separate from the password-recovery/account-action limit. Behind a
proxy, configure trusted forwarded IP handling or gateway limits as described below.

### Password recovery setup

Login links to `/forgot-password`; Profile links to `/change-password`. Recovery
emails use the existing Brevo credentials, independently of the verification toggle.
For local development, reset links default to `http://localhost:3000`. To use another
frontend (including testing from another device), set its trusted base URL:

```powershell
dotnet user-secrets set "PasswordRecovery:FrontendBaseUrl" "http://localhost:3000"
```

Production requires `PasswordRecovery__FrontendBaseUrl=https://your-frontend-domain`
(no query or fragment). Links are never built from incoming Host/Origin headers.
Keep ASP.NET Core Data Protection keys persistent and shared between backend
instances so outstanding reset links survive restarts and reach any instance.

- `POST /api/auth/forgot-password`: `{ "email": "..." }`. Returns the same
  response for unknown accounts and delivery failures to avoid revealing accounts.
- `POST /api/auth/reset-password`: `{ "email": "...", "token": "...", "newPassword": "..." }`.
  Reset links expire after one hour and cannot be reused after a successful reset.
- `POST /api/auth/change-password`: authenticated Bearer request with
  `{ "currentPassword": "...", "newPassword": "..." }`.

Passwords follow Identity's existing rules (at least six characters, uppercase,
lowercase, digit and symbol); these endpoints cap new passwords at 128 characters.
All three endpoints share a five-attempts-per-minute limit per connection IP per
backend instance. Deployments behind a proxy must configure trusted forwarded IPs
or enforce per-client limits at the gateway; the app does not trust arbitrary headers.
Reset tokens travel in URL fragments, are removed from the address bar when the
page opens, and are kept only in page memory. Reopen the email link after a refresh.

Successful changes/resets invalidate existing JWT sessions using Identity security
stamps. Users must sign in again, including once after deploying this change because
older JWTs do not contain the new stamp claim. Resetting a password does not bypass
email verification. No real email is sent by the automated tests. To check live
delivery, request a link, open it, reset the password, and sign in with the new one.

### Account settings

Profile reads `GET /api/account` from the server, and updates the browser's displayed
name/email/role after loading or editing. The signed-in account is always selected
from the validated JWT; callers cannot choose another user ID or edit their role.

- `PUT /api/account/profile` saves `firstName` and `lastName`.
- `PUT /api/account/preferences` saves nullable `defaultServings` (1–50, or null
  for each recipe's original amount) and `hideCompletedShoppingItems`. These apply
  to recipe/meal-plan serving defaults and both shopping-list views respectively.
- `POST /api/account/email` takes `newEmail` and `currentPassword` and sends a
  one-hour confirmation link through Brevo. Existing login details remain active
  until confirmation. It uses the same `PasswordRecovery:FrontendBaseUrl` setting.
- `POST /api/account/email/confirm` takes `newEmail` and `token` while signed into
  the requesting account. It updates email and login name together and invalidates
  existing sessions and confirmation links. The user then signs in with the new email.
- `DELETE /api/account` requires `currentPassword` and `confirmation: "DELETE"`.
  It deletes Identity data, preferences, favorites, meal plans, shopping lists/items,
  assistant conversations/messages/turns and local pending action entries. Shared
  recipes remain. The last administrator cannot delete their own account here.

Email-change and deletion endpoints use the existing sensitive-action rate limit.
No live accounts are deleted by automated tests. Already-delivered support emails,
provider logs and external backups are outside the application's deletion operation.

The `AddAccountPreferences` migration adds two columns to `AspNetUsers`. Development
applies migrations on backend restart. Before deploying the updated backend in
production, apply the migration using your normal database migration process.

### Support delivery settings

`POST /api/support` sends validated submissions through Brevo using the same
`Brevo:ApiKey`, `Brevo:SenderEmail` and `Brevo:SenderName` settings. Support delivery
works independently of the email-verification toggle. By default, messages go to
`Brevo:SenderEmail`. To choose another support inbox, run from `backend`:

```powershell
dotnet user-secrets set "Support:RecipientEmail" "your-support-inbox@example.com"
```

In production use `Support__RecipientEmail`. Restart the backend after changing
settings. Messages contain the description and contact details, with Reply-To set
when an email is available. Signed-in submissions use account contact details.
JPG/PNG screenshots are attached directly; WEBP screenshots are attached inside a
ZIP because Brevo does not list WEBP among supported attachment extensions.

A successful response means Brevo accepted the message, not confirmed inbox delivery.
Requests are not stored in the application database and are not automatically retried.
On missing configuration, rejection or timeout, the API returns 503 and the form
keeps the user's input for retry. To verify delivery, submit a test through Support
and check the destination inbox/spam and Brevo transactional logs.

You can also set secrets with environment variables.

PowerShell:

```powershell
$env:Jwt__Secret = "replace-with-a-long-random-secret-key"
$env:AdminUser__Email = "admin@example.com"
$env:AdminUser__Password = "replace-with-a-strong-admin-password"
$env:Cors__AllowedOrigins__0 = "https://your-frontend-domain.com"
```

Windows Command Prompt:

```cmd
set Jwt__Secret=replace-with-a-long-random-secret-key
set AdminUser__Email=admin@example.com
set AdminUser__Password=replace-with-a-strong-admin-password
set Cors__AllowedOrigins__0=https://your-frontend-domain.com
```

## Backend CORS

Allowed frontend URLs are read from `Cors:AllowedOrigins`.
Local development keeps `http://localhost:3000` in `backend/appsettings.Development.json`.
For production, configure the deployed frontend URL with environment variables such as:

```text
Cors__AllowedOrigins__0=https://your-frontend-domain.com
```

Add more origins with `Cors__AllowedOrigins__1`, `Cors__AllowedOrigins__2`, and so on.

## Production Backend Configuration

`backend/appsettings.Production.json` contains no LocalDB connection string and no secrets.
Set production values on the hosting platform with environment variables:

```text
ConnectionStrings__DefaultConnection=your-production-sql-server-connection-string
Jwt__Secret=replace-with-a-long-random-secret-key
Jwt__Issuer=MealApp
Jwt__Audience=MealAppUsers
AdminUser__Email=admin@example.com
AdminUser__Password=replace-with-a-strong-admin-password
Cors__AllowedOrigins__0=https://your-frontend-domain.com
SeedSampleData=false
```

ASP.NET Core loads `appsettings.Production.json` when `ASPNETCORE_ENVIRONMENT=Production`,
then environment variables override those placeholder values.

Sample recipe data is enabled by default only in local Development.
In Production, set `SeedSampleData=true` only if you intentionally want demo data seeded.

## Support Availability

The Support page and `POST /api/support` remain available, but outgoing email
delivery has been removed. Valid submissions return HTTP 503 with
`Support email delivery is temporarily unavailable. Please try again later.`
Requests and attachments are not sent, queued, or stored. Input/image validation
and authenticated account checks still apply. No email-provider credentials or
configuration flags are required. Old email-provider environment settings are
unused and can be removed from the host separately.

See [DEPLOYMENT.md](DEPLOYMENT.md) for production setup and credential safety checks.

## Frontend API URL

The frontend reads the API base URL from `frontend/.env.local`.
Copy `frontend/.env.local.example` to `frontend/.env.local` for local development.

```env
NEXT_PUBLIC_API_URL=http://localhost:5280
```

Restart the frontend after changing `.env.local`.
For production, set `NEXT_PUBLIC_API_URL` to the deployed backend URL.
