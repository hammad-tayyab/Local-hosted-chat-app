# setup-autostart.ps1
$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir  = Join-Path $ProjectRoot "backend"
$NodePath    = (Get-Command node -ErrorAction SilentlyContinue).Source

if (-not $NodePath) {
    Write-Error "Node.js not found in PATH. Install Node.js first: https://nodejs.org"
}

$TaskName = "LocalChatBackend"

Write-Host "Building frontend..."
Push-Location (Join-Path $ProjectRoot "frontend")
npm install
npm run build
Pop-Location

Write-Host "Installing backend dependencies..."
Push-Location $BackendDir
npm install
Pop-Location

# Write a dedicated launcher script instead of an inline -Command string.
# This avoids nested-quoting failures when paths contain spaces.
$LauncherPath = Join-Path $ProjectRoot "start-backend.ps1"
$LauncherContent = @"
`$env:PORT = '3000'
Set-Location -Path '$BackendDir'
& '$NodePath' '$(Join-Path $BackendDir "server.js")'
"@
Set-Content -Path $LauncherPath -Value $LauncherContent -Encoding UTF8

$Action = New-ScheduledTaskAction `
    -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$LauncherPath`""

$Trigger = New-ScheduledTaskTrigger -AtLogOn

$Settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero)

# Unregister any existing task with the same name first (avoids silent conflicts on re-run)
Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $Action `
    -Trigger $Trigger `
    -Settings $Settings `
    -Description "Auto-start Local Chat backend (Ollama chat app)" `
    -Force | Out-Null

# Start it now so the user doesn't have to log out/in
Start-ScheduledTask -TaskName $TaskName

Start-Sleep -Seconds 2
$TaskInfo = Get-ScheduledTaskInfo -TaskName $TaskName
Write-Host ""
Write-Host "Task '$TaskName' registered and started."
Write-Host "Last run result: $($TaskInfo.LastTaskResult) (0 = success)"
Write-Host "Open http://localhost:3000 in your browser."
Write-Host "The backend will auto-start at every login."