"""pywebview desktop shell with native Windows dark titlebar & geometry persistence."""

from __future__ import annotations

import ctypes
import sys
from pathlib import Path
from typing import Any

import webview

from .api import DesktopApi
from .db import Database
from .paths import APP_DISPLAY_NAME, get_db_path, get_icon_path, get_web_dir


def _set_windows_app_id() -> None:
    """Assign an explicit AppUserModelID so Windows taskbar & Start pinning group cleanly."""
    if sys.platform != "win32":
        return
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(
            "ProgressIsProgress.DesktopApp.1"
        )
    except Exception:
        pass


def _get_window_hwnd(window: webview.Window) -> int | None:
    """Extract the native Win32 HWND from a pywebview Window."""
    if sys.platform != "win32":
        return None
    try:
        native = getattr(window, "native", None)
        if native is not None and hasattr(native, "Handle"):
            handle = int(native.Handle.ToInt64())
            if handle:
                return handle
    except Exception:
        pass
    try:
        hwnd = ctypes.windll.user32.FindWindowW(None, window.title)
        if hwnd:
            return int(hwnd)
    except Exception:
        pass
    return None


def _apply_windows_dark_chrome(window: webview.Window, icon_path: Path | None) -> None:
    """Enable Windows 10/11 dark titlebar (DWM) and apply custom .ico to the HWND."""
    if sys.platform != "win32":
        return
    hwnd = _get_window_hwnd(window)
    if not hwnd:
        return

    # 1. Enable dark immersive title bar + matching obsidian caption color on Win11
    try:
        dwmapi = ctypes.windll.dwmapi
        dark_value = ctypes.c_int(1)
        # Attribute 20 (Win11 & Win10 20H1+), fallback 19 (older Win10)
        res = dwmapi.DwmSetWindowAttribute(
            hwnd, 20, ctypes.byref(dark_value), ctypes.sizeof(dark_value)
        )
        if res != 0:
            dwmapi.DwmSetWindowAttribute(
                hwnd, 19, ctypes.byref(dark_value), ctypes.sizeof(dark_value)
            )
        # Attribute 35 = DWMWA_CAPTION_COLOR (COLORREF 0x00BBGGRR) -> #090A10
        caption_color = ctypes.c_int(0x00100A09)
        dwmapi.DwmSetWindowAttribute(
            hwnd, 35, ctypes.byref(caption_color), ctypes.sizeof(caption_color)
        )
        # Attribute 36 = DWMWA_TEXT_COLOR -> #F2F5FF
        text_color = ctypes.c_int(0x00FFF5F2)
        dwmapi.DwmSetWindowAttribute(
            hwnd, 36, ctypes.byref(text_color), ctypes.sizeof(text_color)
        )
    except Exception:
        pass

    # 2. Apply custom .ico icon to both titlebar (ICON_SMALL) and taskbar/Alt-Tab (ICON_BIG)
    if icon_path and icon_path.is_file():
        try:
            user32 = ctypes.windll.user32
            IMAGE_ICON = 1
            LR_LOADFROMFILE = 0x0010
            WM_SETICON = 0x0080
            ICON_SMALL = 0
            ICON_BIG = 1

            small_icon = user32.LoadImageW(
                None, str(icon_path), IMAGE_ICON, 16, 16, LR_LOADFROMFILE
            )
            big_icon = user32.LoadImageW(
                None, str(icon_path), IMAGE_ICON, 48, 48, LR_LOADFROMFILE
            )
            if small_icon:
                user32.SendMessageW(hwnd, WM_SETICON, ICON_SMALL, small_icon)
            if big_icon:
                user32.SendMessageW(hwnd, WM_SETICON, ICON_BIG, big_icon)
        except Exception:
            pass


def _sanitize_geometry(geom: dict[str, Any]) -> tuple[int, int, int | None, int | None]:
    """Ensure saved window dimensions/coordinates are sane and visible on screen."""
    width = int(geom.get("width") or 1360)
    height = int(geom.get("height") or 850)
    width = max(900, min(width, 3840))
    height = max(600, min(height, 2160))

    raw_x = geom.get("x")
    raw_y = geom.get("y")
    x: int | None = int(raw_x) if raw_x is not None else None
    y: int | None = int(raw_y) if raw_y is not None else None

    if sys.platform == "win32" and x is not None and y is not None:
        try:
            user32 = ctypes.windll.user32
            vx = user32.GetSystemMetrics(76)  # SM_XVIRTUALSCREEN
            vy = user32.GetSystemMetrics(77)  # SM_YVIRTUALSCREEN
            vw = user32.GetSystemMetrics(78)  # SM_CXVIRTUALSCREEN
            vh = user32.GetSystemMetrics(79)  # SM_CYVIRTUALSCREEN
            # Reject minimized/offscreen coordinates (e.g., -32000)
            if x < vx - 200 or y < vy - 80 or x > vx + vw - 150 or y > vy + vh - 120:
                x, y = None, None
        except Exception:
            x, y = None, None

    return width, height, x, y


def run_app(debug: bool = False) -> None:
    """Launch the self-contained offline desktop app."""
    _set_windows_app_id()

    db = Database(get_db_path())
    api = DesktopApi(db)
    settings = db.get_settings()
    width, height, x, y = _sanitize_geometry(settings.get("window_geometry", {}))

    web_dir = get_web_dir()
    index_html = web_dir / "index.html"
    icon_path = get_icon_path()

    window_kwargs: dict[str, Any] = {
        "title": APP_DISPLAY_NAME,
        "url": str(index_html),
        "js_api": api,
        "width": width,
        "height": height,
        "min_size": (920, 600),
        "resizable": True,
        "background_color": "#090A10",
        "text_select": True,
    }
    if x is not None and y is not None:
        window_kwargs["x"] = x
        window_kwargs["y"] = y

    window = webview.create_window(**window_kwargs)

    def _on_shown() -> None:
        _apply_windows_dark_chrome(window, icon_path)

    def _on_closing() -> None:
        try:
            cur_w = int(window.width)
            cur_h = int(window.height)
            cur_x = int(window.x)
            cur_y = int(window.y)
            # Only persist valid non-minimized bounds
            if cur_w >= 800 and cur_h >= 500 and cur_x > -10000 and cur_y > -10000:
                db.update_settings(
                    {
                        "window_geometry": {
                            "width": cur_w,
                            "height": cur_h,
                            "x": cur_x,
                            "y": cur_y,
                        }
                    }
                )
        except Exception:
            pass
        finally:
            db.close()

    window.events.shown += _on_shown
    window.events.closing += _on_closing

    start_kwargs: dict[str, Any] = {
        "http_server": True,
        "debug": debug,
        "private_mode": False,
    }
    if sys.platform == "win32":
        start_kwargs["gui"] = "edgechromium"
    if icon_path is not None:
        start_kwargs["icon"] = str(icon_path)

    webview.start(**start_kwargs)
