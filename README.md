# MealApp

MealApp has an ASP.NET Core Web API backend and a Next.js frontend.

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

### Support delivery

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
