<#
.SYNOPSIS
    Install Progress is Progress locally and add a Start Menu shortcut named
    "Progress" ready to right-click -> "Pin to Start".
#>
param(
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$AppDisplayName = "Progress is Progress"
$ShortcutName = "Progress"
$ExeName = "ProgressIsProgress.exe"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $RepoRoot "dist\ProgressIsProgress"
$InstallDir = Join-Path $env:LOCALAPPDATA "Programs\ProgressIsProgress"
$StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$ShortcutPath = Join-Path $StartMenuDir "$ShortcutName.lnk"
$LegacyShortcutPath = Join-Path $StartMenuDir "$AppDisplayName.lnk"

if ($Uninstall) {
    Get-Process -Name "ProgressIsProgress" -ErrorAction SilentlyContinue | Stop-Process -Force
    foreach ($lnk in @($ShortcutPath, $LegacyShortcutPath)) {
        if (Test-Path $lnk) {
            Remove-Item $lnk -Force
            Write-Host "Removed Start Menu shortcut: $lnk" -ForegroundColor Yellow
        }
    }
    if (Test-Path $InstallDir) {
        Remove-Item $InstallDir -Recurse -Force
        Write-Host "Removed installed app folder: $InstallDir" -ForegroundColor Yellow
    }
    Write-Host "Uninstalled. Your local tasks database in %APPDATA%\ProgressIsProgress\ was preserved." -ForegroundColor Green
    exit 0
}

if (-not (Test-Path (Join-Path $DistDir $ExeName))) {
    Write-Host "Build output not found - running scripts\build.ps1 first..." -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "build.ps1")
}

# Stop running app if open so files can be updated cleanly
$running = Get-Process -Name "ProgressIsProgress" -ErrorAction SilentlyContinue
if ($running) {
    Write-Host "Closing running instance of $AppDisplayName..." -ForegroundColor Yellow
    $running | Stop-Process -Force
    Start-Sleep -Milliseconds 500
}

Write-Host "Installing to $InstallDir ..." -ForegroundColor Cyan
if (Test-Path $InstallDir) {
    Remove-Item $InstallDir -Recurse -Force
}
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
Copy-Item -Path (Join-Path $DistDir "*") -Destination $InstallDir -Recurse -Force

$InstalledExe = Join-Path $InstallDir $ExeName
$InstalledIcon = Join-Path $InstallDir "_internal\assets\app.ico"
if (-not (Test-Path $InstalledIcon)) {
    $InstalledIcon = $InstalledExe
}

# Clean up any older long-named Start Menu shortcut
if (Test-Path $LegacyShortcutPath) {
    Remove-Item $LegacyShortcutPath -Force
}

Write-Host "Creating Start Menu shortcut at $ShortcutPath ..." -ForegroundColor Cyan
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $InstalledExe
$Shortcut.WorkingDirectory = $InstallDir
$Shortcut.IconLocation = "$InstalledIcon,0"
$Shortcut.Description = "Progress is Progress - Self-contained offline To-Do app"
$Shortcut.Save()

Write-Host ""
Write-Host "Installed $AppDisplayName successfully!" -ForegroundColor Green
Write-Host "  App location: $InstalledExe" -ForegroundColor Gray
Write-Host "  Start Menu:   $ShortcutPath" -ForegroundColor Gray
Write-Host "  Local DB:     $env:APPDATA\ProgressIsProgress\tasks.db" -ForegroundColor Gray
Write-Host ""
Write-Host "To pin to your Windows Start screen:" -ForegroundColor Cyan
Write-Host "  1. Open Start and search for 'Progress'"
Write-Host "  2. Right-click the app -> 'Pin to Start' (or 'Pin to taskbar')"
