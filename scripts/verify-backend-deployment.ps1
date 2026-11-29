# Requires Docker with Linux containers. Uses only a new disposable Compose project.
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskProject = 'mealapp-verify-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$taskCompose = Join-Path $taskRoot 'compose.verify.yml'
$taskVariables = @('MEALAPP_VERIFY_SQL_PASSWORD', 'MEALAPP_VERIFY_JWT_SECRET', 'MEALAPP_VERIFY_ADMIN_PASSWORD')
$taskPrevious = @{}
foreach ($taskVariable in $taskVariables) {
    $taskPrevious[$taskVariable] = [Environment]::GetEnvironmentVariable($taskVariable, 'Process')
    [Environment]::SetEnvironmentVariable($taskVariable, ('Verify9!' + [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')), 'Process')
}
try {
    & docker compose -p $taskProject -f $taskCompose up --build -d
    if ($LASTEXITCODE -ne 0) { throw 'Deployment stack failed to start.' }
    $taskBinding = (& docker compose -p $taskProject -f $taskCompose port backend 10000 | Select-Object -First 1).Trim()
    if ($LASTEXITCODE -ne 0 -or !$taskBinding) { throw 'Backend port was not published.' }
    $taskUrl = 'http://' + $taskBinding
    $taskReady = $false
    for ($taskAttempt = 0; $taskAttempt -lt 30; $taskAttempt++) {
        try {
            $taskRecipes = Invoke-RestMethod "$taskUrl/api/recipe" -TimeoutSec 5
            if ($taskRecipes.isSuccess) { $taskReady = $true; break }
        } catch { Start-Sleep -Seconds 2 }
    }
    if (!$taskReady) { throw 'Backend did not become ready.' }
    $taskLoginBody = @{ email = 'deploy-check@example.invalid'; password = $env:MEALAPP_VERIFY_ADMIN_PASSWORD } | ConvertTo-Json
    $taskLogin = Invoke-RestMethod "$taskUrl/api/auth/login" -Method Post -ContentType 'application/json' -Body $taskLoginBody -TimeoutSec 15
    if (!$taskLogin.isSuccess -or !$taskLogin.result.token) { throw 'Seeded administrator login failed.' }
    $taskHeaders = @{ Authorization = 'Bearer ' + $taskLogin.result.token }
    $taskProfile = Invoke-RestMethod "$taskUrl/api/account" -Headers $taskHeaders -TimeoutSec 15
    if ($taskProfile.result.role -ne 'Admin') { throw 'Authenticated profile check failed.' }
    $taskPreferences = Invoke-RestMethod "$taskUrl/api/account/preferences" -Method Put -Headers $taskHeaders -ContentType 'application/json' -Body '{"defaultServings":3,"hideCompletedShoppingItems":true}' -TimeoutSec 15
    if ($taskPreferences.result.preferences.defaultServings -ne 3) { throw 'SQL preference persistence failed.' }
    $taskSavedProfile = Invoke-RestMethod "$taskUrl/api/account" -Headers $taskHeaders -TimeoutSec 15
    if (!$taskSavedProfile.result.preferences.hideCompletedShoppingItems) { throw 'Saved preference read failed.' }
    $taskSwagger = Invoke-WebRequest "$taskUrl/swagger/v1/swagger.json" -SkipHttpErrorCheck -TimeoutSec 10
    if ([int]$taskSwagger.StatusCode -ne 404) { throw 'Swagger should not be exposed in Production.' }
    $taskContainer = (& docker compose -p $taskProject -f $taskCompose ps -q backend).Trim()
    $taskUser = (& docker inspect --format '{{.Config.User}}' $taskContainer).Trim()
    if (!$taskUser -or $taskUser -eq 'root' -or $taskUser -eq '0') { throw 'The runtime container must run as non-root.' }
    $taskRuntime = & docker exec $taskContainer dotnet --list-runtimes
    if ($LASTEXITCODE -ne 0 -or !($taskRuntime -match 'Microsoft.AspNetCore.App 10\.0\.15')) { throw 'Unexpected deployed ASP.NET runtime.' }
    Write-Output 'PASS: SQL migrations, production startup, login, authenticated profile, preference persistence, Swagger isolation and non-root .NET 10 runtime.'
} catch {
    & docker compose -p $taskProject -f $taskCompose logs --no-color --tail 60 migrate backend
    throw
} finally {
    # Only remove resources belonging to the random project created by this script.
    & docker compose -p $taskProject -f $taskCompose down --volumes --remove-orphans
    foreach ($taskVariable in $taskVariables) {
        [Environment]::SetEnvironmentVariable($taskVariable, $taskPrevious[$taskVariable], 'Process')
    }
}
