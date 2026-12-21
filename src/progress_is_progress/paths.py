"""Path resolution for data persistence and bundled resources (dev & PyInstaller)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

APP_FOLDER_NAME = "ProgressIsProgress"
APP_DISPLAY_NAME = "Progress is Progress"


def is_frozen() -> bool:
    """Return True when running inside a PyInstaller bundle."""
    return bool(getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"))


def get_data_dir() -> Path:
    """Return the writable local directory for the SQLite database."""
    override = os.environ.get("PROGRESS_IS_PROGRESS_DATA_DIR")
    if override:
        data_dir = Path(override).expanduser().resolve()
    else:
        appdata = os.environ.get("APPDATA")
        if appdata:
            data_dir = Path(appdata) / APP_FOLDER_NAME
        else:
            data_dir = Path.home() / f".{APP_FOLDER_NAME.lower()}"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir


def get_db_path() -> Path:
    """Return the path to the local SQLite database file."""
    return get_data_dir() / "tasks.db"


def get_web_dir() -> Path:
    """Return the directory containing static offline web assets."""
    if is_frozen():
        base = Path(sys._MEIPASS)  # type: ignore[attr-defined]
        return base / "progress_is_progress" / "web"
    return Path(__file__).resolve().parent / "web"


def get_icon_path() -> Path | None:
    """Locate the custom .ico app icon in both bundled and dev environments."""
    candidates: list[Path] = []
    if is_frozen():
        base = Path(sys._MEIPASS)  # type: ignore[attr-defined]
        candidates.append(base / "assets" / "app.ico")
        candidates.append(Path(sys.executable).resolve().parent / "assets" / "app.ico")
    pkg_dir = Path(__file__).resolve().parent
    candidates.extend(
        [
            pkg_dir / "assets" / "app.ico",
            pkg_dir.parent.parent / "assets" / "app.ico",
        ]
    )
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None
