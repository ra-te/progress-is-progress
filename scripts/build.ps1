<#
.SYNOPSIS
    Build the self-contained offline Windows app bundle (--onedir) via PyInstaller.
#>
$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Push-Location $RepoRoot

try {
    $IconPath = Join-Path $RepoRoot "assets\app.ico"
    if (-not (Test-Path $IconPath)) {
        Write-Host "Generating custom app icon..." -ForegroundColor Cyan
        uv run python scripts/generate_icon.py
        if ($LASTEXITCODE -ne 0) { throw "Icon generation failed." }
    }

    Write-Host "Building ProgressIsProgress (--onedir) with PyInstaller..." -ForegroundColor Cyan
    uv run pyinstaller `
        --noconfirm `
        --clean `
        --onedir `
        --windowed `
        --name "ProgressIsProgress" `
        --icon "assets\app.ico" `
        --paths "src" `
        --add-data "src\progress_is_progress\web;progress_is_progress\web" `
        --add-data "assets\app.ico;assets" `
        --collect-all "webview" `
        --collect-all "clr_loader" `
        --collect-all "pythonnet" `
        "src\progress_is_progress\__main__.py"

    if ($LASTEXITCODE -ne 0) { throw "PyInstaller build failed." }

    $ExePath = Join-Path $RepoRoot "dist\ProgressIsProgress\ProgressIsProgress.exe"
    if (-not (Test-Path $ExePath)) {
        throw "Expected executable not found at $ExePath"
    }

    Write-Host ""
    Write-Host "Build succeeded: $ExePath" -ForegroundColor Green
    Write-Host "Run .\scripts\install.ps1 to install to your Windows Start Menu." -ForegroundColor Gray
}
finally {
    Pop-Location
}
