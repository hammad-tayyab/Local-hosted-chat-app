# teardown-autostart.ps1
# Removes the Local Chat backend auto-start task.

$TaskName = "LocalChatBackend"

try {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "Task '$TaskName' removed."
} catch {
    Write-Host "Task '$TaskName' was not found (already removed)."
}
