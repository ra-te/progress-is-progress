"""JS-to-Python bridge exposed to the pywebview frontend."""

from __future__ import annotations

from typing import Any

from .db import Database


class DesktopApi:
    """Methods exposed on window.pywebview.api inside the WebView2 UI."""

    def __init__(self, db: Database) -> None:
        self._db = db

    @staticmethod
    def _ok(data: Any) -> dict[str, Any]:
        return {"ok": True, "data": data}

    @staticmethod
    def _err(exc: Exception) -> dict[str, Any]:
        return {"ok": False, "error": str(exc)}

    def get_state(self) -> dict[str, Any]:
        try:
            return self._ok(self._db.get_state())
        except Exception as exc:
            return self._err(exc)

    def create_task(self, payload: dict[str, Any]) -> dict[str, Any]:
        try:
            task = self._db.create_task(payload)
            return self._ok({"task": task, "locations": self._db.get_locations()})
        except Exception as exc:
            return self._err(exc)

    def update_task(self, task_id: int, patch: dict[str, Any]) -> dict[str, Any]:
        try:
            task = self._db.update_task(task_id, patch)
            return self._ok({"task": task, "locations": self._db.get_locations()})
        except Exception as exc:
            return self._err(exc)

    def delete_task(self, task_id: int) -> dict[str, Any]:
        try:
            deleted = self._db.delete_task(task_id)
            return self._ok({"deleted": deleted, "locations": self._db.get_locations()})
        except Exception as exc:
            return self._err(exc)

    def restore_task(self, snapshot: dict[str, Any]) -> dict[str, Any]:
        try:
            task = self._db.restore_task(snapshot)
            return self._ok({"task": task, "locations": self._db.get_locations()})
        except Exception as exc:
            return self._err(exc)

    def duplicate_task(self, task_id: int) -> dict[str, Any]:
        try:
            task = self._db.duplicate_task(task_id)
            return self._ok({"task": task, "locations": self._db.get_locations()})
        except Exception as exc:
            return self._err(exc)

    def create_option(
        self,
        field: str,
        name: str,
        color: str = "neutral",
        is_completed: bool = False,
    ) -> dict[str, Any]:
        try:
            option = self._db.create_option(field, name, color, is_completed)
            return self._ok(
                {"option": option, "options": self._db.get_all_options()}
            )
        except Exception as exc:
            return self._err(exc)

    def update_option(self, option_id: int, patch: dict[str, Any]) -> dict[str, Any]:
        try:
            option = self._db.update_option(option_id, patch)
            return self._ok(
                {"option": option, "options": self._db.get_all_options()}
            )
        except Exception as exc:
            return self._err(exc)

    def reorder_options(
        self, field: str, ordered_ids: list[int]
    ) -> dict[str, Any]:
        try:
            self._db.reorder_options(field, ordered_ids)
            return self._ok({"options": self._db.get_all_options()})
        except Exception as exc:
            return self._err(exc)

    def get_option_usage(self, option_id: int) -> dict[str, Any]:
        try:
            count = self._db.get_option_usage_count(option_id)
            return self._ok({"option_id": int(option_id), "count": count})
        except Exception as exc:
            return self._err(exc)

    def delete_option(self, option_id: int) -> dict[str, Any]:
        try:
            result = self._db.delete_option(option_id)
            return self._ok(
                {
                    "deleted_option": result["deleted_option"],
                    "affected_tasks": result["affected_tasks"],
                    "options": self._db.get_all_options(),
                    "tasks": self._db.get_all_tasks(),
                }
            )
        except Exception as exc:
            return self._err(exc)

    def update_settings(self, patch: dict[str, Any]) -> dict[str, Any]:
        try:
            settings = self._db.update_settings(patch)
            return self._ok({"settings": settings})
        except Exception as exc:
            return self._err(exc)

    def upload_cover_image(self, data_url: str) -> dict[str, Any]:
        try:
            result = self._db.save_cover_image(data_url)
            return self._ok(result)
        except Exception as exc:
            return self._err(exc)

    def remove_cover_image(self) -> dict[str, Any]:
        try:
            result = self._db.remove_cover_image()
            return self._ok(result)
        except Exception as exc:
            return self._err(exc)
