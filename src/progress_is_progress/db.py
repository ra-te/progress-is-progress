"""SQLite persistence layer for Progress is Progress."""

from __future__ import annotations

import base64
import json
import re
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

VALID_FIELDS = ("status", "priority", "task_type", "effort_level")
VALID_THEMES = ("green", "blue", "purple", "red")
LEGACY_THEME_MAP = {
    "blue-green": "green",
    "prism": "green",
    "purples": "purple",
    "reds": "red",
}

COVER_MIME_TO_EXT = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/bmp": ".bmp",
    "image/avif": ".avif",
}
COVER_EXT_TO_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".avif": "image/avif",
}
MAX_COVER_BYTES = 15 * 1024 * 1024  # 15 MB safety cap

FIELD_TO_TASK_COLUMN = {
    "status": "status_id",
    "priority": "priority_id",
    "task_type": "task_type_id",
    "effort_level": "effort_id",
}

DEFAULT_OPTIONS: dict[str, list[tuple[str, str, int]]] = {
    # (name, color, is_completed)
    "status": [
        ("Not Started", "neutral", 0),
        ("In Progress", "#66FCFF", 0),
        ("Done", "#AFFF66", 1),
    ],
    "priority": [
        ("Extreme", "#FF231F", 0),
        ("High", "#FF6966", 0),
        ("Medium", "#66FCFF", 0),
        ("Low", "#AFFF66", 0),
    ],
    "task_type": [],
    "effort_level": [
        ("Wood", "#D4FFAD", 0),
        ("Stone", "#66FCFF", 0),
        ("Iron", "#D8ADFF", 0),
        ("Diamond", "#B666FF", 0),
        ("Obsidian", "#941FFF", 0),
    ],
}

DEFAULT_SETTINGS: dict[str, Any] = {
    "page_title": "To-Do",
    "page_icon": "check",
    "page_description": "Small steps still move you forward.",
    "backdrop_theme": "green",
    "cover_image": None,
    "cover_position": 50,
    "hide_completed": False,
    "sort_by": "due_date",
    "sort_dir": "asc",
    "column_widths": {
        "name": 220,
        "status": 146,
        "due_date": 128,
        "priority": 122,
        "task_type": 146,
        "location": 144,
        "description": 236,
        "effort_level": 134,
    },
    "window_geometry": {
        "width": 1360,
        "height": 850,
        "x": None,
        "y": None,
    },
}

_HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_DATA_URL_RE = re.compile(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", re.DOTALL)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _normalize_color(color: str | None) -> str:
    if not color:
        return "neutral"
    cleaned = color.strip()
    if cleaned.lower() == "neutral":
        return "neutral"
    if _HEX_COLOR_RE.match(cleaned):
        return cleaned.upper()
    raise ValueError(f"Invalid color value: {color!r}. Expected #RRGGBB or 'neutral'.")


def _normalize_due_date(due_date: str | None) -> str | None:
    if due_date is None:
        return None
    cleaned = str(due_date).strip()
    if not cleaned:
        return None
    if not _ISO_DATE_RE.match(cleaned):
        raise ValueError(f"Invalid due_date format: {due_date!r}. Expected YYYY-MM-DD.")
    # Validate calendar date (e.g., reject 2026-02-31)
    datetime.strptime(cleaned, "%Y-%m-%d")
    return cleaned


class Database:
    """Thread-safe local SQLite store for tasks, editable options, and UI settings."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._configure_and_migrate()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def _configure_and_migrate(self) -> None:
        with self._lock:
            self._conn.execute("PRAGMA foreign_keys = ON;")
            self._conn.execute("PRAGMA journal_mode = WAL;")
            self._conn.execute("PRAGMA synchronous = NORMAL;")
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS field_options (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    field TEXT NOT NULL CHECK(field IN ('status', 'priority', 'task_type', 'effort_level')),
                    name TEXT NOT NULL,
                    color TEXT NOT NULL DEFAULT 'neutral',
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    is_completed INTEGER NOT NULL DEFAULT 0,
                    UNIQUE(field, name COLLATE NOCASE)
                );

                CREATE INDEX IF NOT EXISTS idx_field_options_field_order
                    ON field_options(field, sort_order, id);

                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    status_id INTEGER REFERENCES field_options(id) ON DELETE SET NULL,
                    due_date TEXT,
                    priority_id INTEGER REFERENCES field_options(id) ON DELETE SET NULL,
                    task_type_id INTEGER REFERENCES field_options(id) ON DELETE SET NULL,
                    location TEXT NOT NULL DEFAULT '',
                    description TEXT NOT NULL DEFAULT '',
                    effort_id INTEGER REFERENCES field_options(id) ON DELETE SET NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                """
            )
            self._seed_defaults_if_needed()
            self._conn.commit()

    def _seed_defaults_if_needed(self) -> None:
        row = self._conn.execute(
            "SELECT value FROM settings WHERE key = 'seeded_defaults'"
        ).fetchone()
        if row is not None:
            return

        for field, items in DEFAULT_OPTIONS.items():
            for order_idx, (name, color, is_completed) in enumerate(items):
                self._conn.execute(
                    """
                    INSERT INTO field_options (field, name, color, sort_order, is_completed)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (field, name, color, order_idx, is_completed),
                )

        for key, value in DEFAULT_SETTINGS.items():
            self._conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (key, json.dumps(value)),
            )

        self._conn.execute(
            "INSERT INTO settings (key, value) VALUES ('seeded_defaults', 'true')"
        )

    # ------------------------------------------------------------------
    # Serialization helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _row_to_option(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "field": row["field"],
            "name": row["name"],
            "color": row["color"],
            "sort_order": row["sort_order"],
            "is_completed": bool(row["is_completed"]),
        }

    @staticmethod
    def _row_to_task(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "status_id": row["status_id"],
            "due_date": row["due_date"],
            "priority_id": row["priority_id"],
            "task_type_id": row["task_type_id"],
            "location": row["location"],
            "description": row["description"],
            "effort_id": row["effort_id"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # ------------------------------------------------------------------
    # Full state & Settings
    # ------------------------------------------------------------------

    def get_all_options(self) -> dict[str, list[dict[str, Any]]]:
        with self._lock:
            grouped: dict[str, list[dict[str, Any]]] = {f: [] for f in VALID_FIELDS}
            rows = self._conn.execute(
                "SELECT * FROM field_options ORDER BY field, sort_order ASC, id ASC"
            ).fetchall()
            for row in rows:
                grouped[row["field"]].append(self._row_to_option(row))
            return grouped

    def get_all_tasks(self) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute("SELECT * FROM tasks ORDER BY id ASC").fetchall()
            return [self._row_to_task(row) for row in rows]

    def get_locations(self) -> list[str]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT DISTINCT TRIM(location) AS loc
                FROM tasks
                WHERE TRIM(location) != ''
                ORDER BY loc COLLATE NOCASE ASC
                """
            ).fetchall()
            return [row["loc"] for row in rows]

    def get_settings(self) -> dict[str, Any]:
        with self._lock:
            merged = json.loads(json.dumps(DEFAULT_SETTINGS))
            rows = self._conn.execute(
                "SELECT key, value FROM settings WHERE key != 'seeded_defaults'"
            ).fetchall()
            for row in rows:
                key = row["key"]
                if key not in DEFAULT_SETTINGS:
                    continue
                try:
                    val = json.loads(row["value"])
                except json.JSONDecodeError:
                    val = row["value"]
                if isinstance(merged.get(key), dict) and isinstance(val, dict):
                    merged[key].update(val)
                else:
                    merged[key] = val
            # Migrate any legacy theme values cleanly to the 4 single colorways
            theme = merged.get("backdrop_theme")
            if theme in LEGACY_THEME_MAP:
                merged["backdrop_theme"] = LEGACY_THEME_MAP[theme]
            elif theme not in VALID_THEMES:
                merged["backdrop_theme"] = "green"
            pos = merged.get("cover_position")
            try:
                merged["cover_position"] = max(0, min(100, int(pos)))
            except (TypeError, ValueError):
                merged["cover_position"] = 50
            return merged

    def update_settings(self, patch: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(patch, dict):
            raise ValueError("Settings patch must be an object.")
        allowed_keys = set(DEFAULT_SETTINGS.keys())
        with self._lock:
            current = self.get_settings()
            for key, value in patch.items():
                if key not in allowed_keys:
                    continue
                if key == "backdrop_theme":
                    if value in LEGACY_THEME_MAP:
                        value = LEGACY_THEME_MAP[value]
                    if value not in VALID_THEMES:
                        raise ValueError(f"Unsupported backdrop_theme: {value!r}")
                if key == "cover_position":
                    value = max(0, min(100, int(round(float(value)))))
                if isinstance(current.get(key), dict) and isinstance(value, dict):
                    updated_dict = dict(current[key])
                    updated_dict.update(value)
                    value = updated_dict
                self._conn.execute(
                    """
                    INSERT INTO settings (key, value) VALUES (?, ?)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value
                    """,
                    (key, json.dumps(value)),
                )
            self._conn.commit()
            return self.get_settings()

    def get_cover_image_data_url(self) -> str | None:
        with self._lock:
            filename = self.get_settings().get("cover_image")
            if not filename or not isinstance(filename, str):
                return None
            # Restrict strictly to a direct child file inside db_path.parent
            safe_name = Path(filename).name
            cover_path = self.db_path.parent / safe_name
            if not cover_path.is_file():
                return None
            mime = COVER_EXT_TO_MIME.get(cover_path.suffix.lower())
            if not mime:
                return None
            raw = cover_path.read_bytes()
            encoded = base64.b64encode(raw).decode("ascii")
            return f"data:{mime};base64,{encoded}"

    def save_cover_image(self, data_url: str) -> dict[str, Any]:
        if not isinstance(data_url, str):
            raise ValueError("Invalid image payload.")
        match = _DATA_URL_RE.match(data_url.strip())
        if not match:
            raise ValueError("Unsupported image format. Please choose a PNG, JPG, WebP, GIF, or BMP image.")
        mime = match.group(1).lower()
        ext = COVER_MIME_TO_EXT.get(mime)
        if not ext:
            raise ValueError(f"Unsupported image type: {mime}")
        try:
            raw = base64.b64decode(match.group(2), validate=True)
        except Exception as exc:
            raise ValueError("Could not decode image data.") from exc
        if not raw:
            raise ValueError("Selected image file is empty.")
        if len(raw) > MAX_COVER_BYTES:
            raise ValueError("Image is larger than 15 MB. Please choose a smaller image.")

        with self._lock:
            # Remove any previously saved cover image files
            for existing in self.db_path.parent.glob("cover.*"):
                if existing.is_file():
                    existing.unlink(missing_ok=True)
            filename = f"cover{ext}"
            target = self.db_path.parent / filename
            target.write_bytes(raw)
            settings = self.update_settings({"cover_image": filename, "cover_position": 50})
            return {
                "settings": settings,
                "cover_image_data_url": self.get_cover_image_data_url(),
            }

    def remove_cover_image(self) -> dict[str, Any]:
        with self._lock:
            for existing in self.db_path.parent.glob("cover.*"):
                if existing.is_file():
                    existing.unlink(missing_ok=True)
            settings = self.update_settings({"cover_image": None, "cover_position": 50})
            return {
                "settings": settings,
                "cover_image_data_url": None,
            }

    def get_state(self) -> dict[str, Any]:
        with self._lock:
            return {
                "tasks": self.get_all_tasks(),
                "options": self.get_all_options(),
                "settings": self.get_settings(),
                "locations": self.get_locations(),
                "cover_image_data_url": self.get_cover_image_data_url(),
            }

    # ------------------------------------------------------------------
    # Tasks CRUD
    # ------------------------------------------------------------------

    def _validate_option_id(self, field: str, option_id: Any) -> int | None:
        if option_id is None or option_id == "":
            return None
        oid = int(option_id)
        row = self._conn.execute(
            "SELECT id FROM field_options WHERE id = ? AND field = ?",
            (oid, field),
        ).fetchone()
        if row is None:
            raise ValueError(f"Option id {oid} does not exist for field {field!r}.")
        return oid

    def get_task(self, task_id: int) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM tasks WHERE id = ?", (int(task_id),)
            ).fetchone()
            return self._row_to_task(row) if row else None

    def create_task(self, payload: dict[str, Any]) -> dict[str, Any]:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise ValueError("Task name is required.")

        with self._lock:
            status_id = self._validate_option_id("status", payload.get("status_id"))
            priority_id = self._validate_option_id("priority", payload.get("priority_id"))
            task_type_id = self._validate_option_id(
                "task_type", payload.get("task_type_id")
            )
            effort_id = self._validate_option_id("effort_level", payload.get("effort_id"))
            due_date = _normalize_due_date(payload.get("due_date"))
            location = str(payload.get("location") or "").strip()
            description = str(payload.get("description") or "")
            now = _utc_now_iso()

            cur = self._conn.execute(
                """
                INSERT INTO tasks (
                    name, status_id, due_date, priority_id, task_type_id,
                    location, description, effort_id, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    name,
                    status_id,
                    due_date,
                    priority_id,
                    task_type_id,
                    location,
                    description,
                    effort_id,
                    now,
                    now,
                ),
            )
            self._conn.commit()
            task = self.get_task(cur.lastrowid)
            assert task is not None
            return task

    def update_task(self, task_id: int, patch: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(patch, dict):
            raise ValueError("Task update patch must be an object.")
        with self._lock:
            existing = self.get_task(task_id)
            if existing is None:
                raise ValueError(f"Task {task_id} not found.")

            updates: dict[str, Any] = {}
            if "name" in patch:
                new_name = str(patch["name"]).strip()
                if not new_name:
                    raise ValueError("Task name cannot be empty.")
                updates["name"] = new_name
            if "status_id" in patch:
                updates["status_id"] = self._validate_option_id(
                    "status", patch["status_id"]
                )
            if "due_date" in patch:
                updates["due_date"] = _normalize_due_date(patch["due_date"])
            if "priority_id" in patch:
                updates["priority_id"] = self._validate_option_id(
                    "priority", patch["priority_id"]
                )
            if "task_type_id" in patch:
                updates["task_type_id"] = self._validate_option_id(
                    "task_type", patch["task_type_id"]
                )
            if "location" in patch:
                updates["location"] = str(patch["location"] or "").strip()
            if "description" in patch:
                updates["description"] = str(patch["description"] or "")
            if "effort_id" in patch:
                updates["effort_id"] = self._validate_option_id(
                    "effort_level", patch["effort_id"]
                )

            if not updates:
                return existing

            updates["updated_at"] = _utc_now_iso()
            set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
            values = list(updates.values()) + [int(task_id)]
            self._conn.execute(f"UPDATE tasks SET {set_clause} WHERE id = ?", values)
            self._conn.commit()
            updated = self.get_task(task_id)
            assert updated is not None
            return updated

    def delete_task(self, task_id: int) -> dict[str, Any]:
        with self._lock:
            existing = self.get_task(task_id)
            if existing is None:
                raise ValueError(f"Task {task_id} not found.")
            self._conn.execute("DELETE FROM tasks WHERE id = ?", (int(task_id),))
            self._conn.commit()
            return existing

    def restore_task(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        """Restore a previously deleted task snapshot (for Undo toast)."""
        name = str(snapshot.get("name", "")).strip()
        if not name:
            raise ValueError("Cannot restore task without a name.")

        with self._lock:
            def _keep_if_exists(field: str, oid: Any) -> int | None:
                if oid is None:
                    return None
                row = self._conn.execute(
                    "SELECT id FROM field_options WHERE id = ? AND field = ?",
                    (int(oid), field),
                ).fetchone()
                return int(oid) if row else None

            status_id = _keep_if_exists("status", snapshot.get("status_id"))
            priority_id = _keep_if_exists("priority", snapshot.get("priority_id"))
            task_type_id = _keep_if_exists("task_type", snapshot.get("task_type_id"))
            effort_id = _keep_if_exists("effort_level", snapshot.get("effort_id"))
            due_date = _normalize_due_date(snapshot.get("due_date"))
            location = str(snapshot.get("location") or "").strip()
            description = str(snapshot.get("description") or "")
            created_at = str(snapshot.get("created_at") or _utc_now_iso())
            updated_at = _utc_now_iso()

            preferred_id = snapshot.get("id")
            use_explicit_id = False
            if preferred_id is not None:
                exists = self._conn.execute(
                    "SELECT 1 FROM tasks WHERE id = ?", (int(preferred_id),)
                ).fetchone()
                use_explicit_id = exists is None

            if use_explicit_id:
                self._conn.execute(
                    """
                    INSERT INTO tasks (
                        id, name, status_id, due_date, priority_id, task_type_id,
                        location, description, effort_id, created_at, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(preferred_id),
                        name,
                        status_id,
                        due_date,
                        priority_id,
                        task_type_id,
                        location,
                        description,
                        effort_id,
                        created_at,
                        updated_at,
                    ),
                )
                restored_id = int(preferred_id)
            else:
                cur = self._conn.execute(
                    """
                    INSERT INTO tasks (
                        name, status_id, due_date, priority_id, task_type_id,
                        location, description, effort_id, created_at, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        name,
                        status_id,
                        due_date,
                        priority_id,
                        task_type_id,
                        location,
                        description,
                        effort_id,
                        created_at,
                        updated_at,
                    ),
                )
                restored_id = cur.lastrowid

            self._conn.commit()
            restored = self.get_task(restored_id)
            assert restored is not None
            return restored

    def duplicate_task(self, task_id: int) -> dict[str, Any]:
        with self._lock:
            original = self.get_task(task_id)
            if original is None:
                raise ValueError(f"Task {task_id} not found.")
            payload = dict(original)
            payload["name"] = f"{original['name']} (Copy)"
            return self.create_task(payload)

    # ------------------------------------------------------------------
    # Field Options CRUD (Status, Priority, Task Type, Effort Level)
    # ------------------------------------------------------------------

    def _validate_field_name(self, field: str) -> str:
        if field not in VALID_FIELDS:
            raise ValueError(
                f"Invalid field {field!r}. Must be one of {', '.join(VALID_FIELDS)}."
            )
        return field

    def get_option(self, option_id: int) -> dict[str, Any] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM field_options WHERE id = ?", (int(option_id),)
            ).fetchone()
            return self._row_to_option(row) if row else None

    def create_option(
        self,
        field: str,
        name: str,
        color: str = "neutral",
        is_completed: bool = False,
    ) -> dict[str, Any]:
        field = self._validate_field_name(field)
        clean_name = str(name).strip()
        if not clean_name:
            raise ValueError("Option name is required.")
        clean_color = _normalize_color(color)
        completed_flag = 1 if (field == "status" and bool(is_completed)) else 0

        with self._lock:
            max_order_row = self._conn.execute(
                "SELECT COALESCE(MAX(sort_order), -1) AS max_ord FROM field_options WHERE field = ?",
                (field,),
            ).fetchone()
            next_order = int(max_order_row["max_ord"]) + 1
            try:
                cur = self._conn.execute(
                    """
                    INSERT INTO field_options (field, name, color, sort_order, is_completed)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (field, clean_name, clean_color, next_order, completed_flag),
                )
            except sqlite3.IntegrityError as exc:
                raise ValueError(
                    f"An option named {clean_name!r} already exists in this field."
                ) from exc
            self._conn.commit()
            option = self.get_option(cur.lastrowid)
            assert option is not None
            return option

    def update_option(self, option_id: int, patch: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(patch, dict):
            raise ValueError("Option patch must be an object.")
        with self._lock:
            existing = self.get_option(option_id)
            if existing is None:
                raise ValueError(f"Option {option_id} not found.")

            updates: dict[str, Any] = {}
            if "name" in patch:
                clean_name = str(patch["name"]).strip()
                if not clean_name:
                    raise ValueError("Option name cannot be empty.")
                updates["name"] = clean_name
            if "color" in patch:
                updates["color"] = _normalize_color(patch["color"])
            if "is_completed" in patch and existing["field"] == "status":
                updates["is_completed"] = 1 if bool(patch["is_completed"]) else 0

            if not updates:
                return existing

            set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
            values = list(updates.values()) + [int(option_id)]
            try:
                self._conn.execute(
                    f"UPDATE field_options SET {set_clause} WHERE id = ?", values
                )
            except sqlite3.IntegrityError as exc:
                raise ValueError(
                    f"An option named {updates.get('name')!r} already exists in this field."
                ) from exc
            self._conn.commit()
            updated = self.get_option(option_id)
            assert updated is not None
            return updated

    def reorder_options(
        self, field: str, ordered_ids: list[int]
    ) -> list[dict[str, Any]]:
        field = self._validate_field_name(field)
        with self._lock:
            rows = self._conn.execute(
                "SELECT id FROM field_options WHERE field = ? ORDER BY sort_order ASC, id ASC",
                (field,),
            ).fetchall()
            existing_ids = [row["id"] for row in rows]
            existing_set = set(existing_ids)

            clean_order: list[int] = []
            seen: set[int] = set()
            for oid in ordered_ids:
                int_id = int(oid)
                if int_id in existing_set and int_id not in seen:
                    clean_order.append(int_id)
                    seen.add(int_id)
            # Append any remaining IDs not mentioned in ordered_ids
            for oid in existing_ids:
                if oid not in seen:
                    clean_order.append(oid)

            for idx, oid in enumerate(clean_order):
                self._conn.execute(
                    "UPDATE field_options SET sort_order = ? WHERE id = ?",
                    (idx, oid),
                )
            self._conn.commit()
            return self.get_all_options()[field]

    def get_option_usage_count(self, option_id: int) -> int:
        with self._lock:
            existing = self.get_option(option_id)
            if existing is None:
                raise ValueError(f"Option {option_id} not found.")
            col = FIELD_TO_TASK_COLUMN[existing["field"]]
            row = self._conn.execute(
                f"SELECT COUNT(*) AS cnt FROM tasks WHERE {col} = ?",
                (int(option_id),),
            ).fetchone()
            return int(row["cnt"])

    def delete_option(self, option_id: int) -> dict[str, Any]:
        with self._lock:
            existing = self.get_option(option_id)
            if existing is None:
                raise ValueError(f"Option {option_id} not found.")
            col = FIELD_TO_TASK_COLUMN[existing["field"]]
            affected = self.get_option_usage_count(option_id)
            # Explicitly clear task cells (mirrors ON DELETE SET NULL) and bump updated_at
            if affected > 0:
                self._conn.execute(
                    f"UPDATE tasks SET {col} = NULL, updated_at = ? WHERE {col} = ?",
                    (_utc_now_iso(), int(option_id)),
                )
            self._conn.execute(
                "DELETE FROM field_options WHERE id = ?", (int(option_id),)
            )
            self._conn.commit()
            return {
                "deleted_option": existing,
                "affected_tasks": affected,
            }
