# Progress is Progress

A self-contained, 100% offline, glassmorphic Windows desktop To-Do application built with Python (`pywebview` + native Edge WebView2 + SQLite).

## Features
- **100% Offline & Local**: Zero internet access, zero cloud sync, zero external fonts or CDNs. Data lives in `%APPDATA%\ProgressIsProgress\tasks.db`.
- **Glassmorphism + Custom Palette**: Dark frosted-glass interface with four single-color colorways (`Green` default, `Blue`, `Purple`, and `Red`) and an uploadable, repositionable cover banner image.
- **8-Column Resizable Table (`All Tasks`)**: `Task Name`, `Status`, `Due Date` (`DD/MM/YYYY`), `Priority`, `Task Type`, `Location`, `Description`, and `Effort Level`, with saved column widths, live search, multi-field filters, and clickable header sorting.
- **Fully Editable Field Options**: Add, rename, recolor (12 palette swatches + frosted Neutral + custom color picker), reorder, and delete categories/tiers on `Status`, `Priority`, `Task Type`, and `Effort Level` — including a per-status *"Marks task as completed"* toggle.
- **3-Step New Task Wizard (`Ctrl+N`)**: Quick-create from Step 1 as soon as Task Name is filled, or step through optional Classification and Context fields.
- **Notion-Style Inline Editing**: Click any existing cell to edit in place, double-click or expand for a full glass detail view, right-click for quick actions, and recover accidental deletes with a 5-second Undo toast.

## Development

```powershell
uv sync
uv run python -m progress_is_progress
```

Run tests:
```powershell
uv run pytest -v
```

## Build & Pin to Windows Start Screen

Build the self-contained fast-launching Windows bundle (`dist\ProgressIsProgress\ProgressIsProgress.exe`):
```powershell
.\scripts\build.ps1
```

Install locally to `%LOCALAPPDATA%\Programs\ProgressIsProgress\` and add a Start Menu shortcut named **Progress**:
```powershell
.\scripts\install.ps1
```

Then open the Windows Start menu, search for **Progress**, and right-click → **Pin to Start**.

To uninstall later (preserving your local SQLite database in `%APPDATA%\ProgressIsProgress\`):
```powershell
.\scripts\install.ps1 -Uninstall
```
