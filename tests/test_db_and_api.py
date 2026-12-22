"""Comprehensive tests for SQLite storage, DesktopApi bridge, and offline web assets."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from progress_is_progress.api import DesktopApi
from progress_is_progress.db import Database


@pytest.fixture()
def db(tmp_path: Path):
    database = Database(tmp_path / "tasks.db")
    yield database
    database.close()


@pytest.fixture()
def api(db: Database) -> DesktopApi:
    return DesktopApi(db)


def test_initial_clean_state_and_defaults(api: DesktopApi) -> None:
    res = api.get_state()
    assert res["ok"] is True
    data = res["data"]

    assert data["tasks"] == []
    assert data["locations"] == []

    # Default status options
    statuses = data["options"]["status"]
    assert [s["name"] for s in statuses] == ["Not Started", "In Progress", "Done"]
    assert [s["is_completed"] for s in statuses] == [False, False, True]

    # Default priority options
    priorities = data["options"]["priority"]
    assert [p["name"] for p in priorities] == ["Extreme", "High", "Medium", "Low"]

    # Task Type starts empty (no clutter)
    assert data["options"]["task_type"] == []

    # Effort Level defaults (Minecraft progression)
    efforts = data["options"]["effort_level"]
    assert [e["name"] for e in efforts] == ["Wood", "Stone", "Iron", "Diamond", "Obsidian"]

    # Default settings
    settings = data["settings"]
    assert settings["page_title"] == "To-Do"
    assert settings["backdrop_theme"] == "green"
    assert settings["cover_image"] is None
    assert settings["cover_position"] == 50
    assert data["cover_image_data_url"] is None
    assert settings["sort_by"] == "due_date"
    assert settings["sort_dir"] == "asc"


def test_deleted_defaults_are_not_reseeded_on_reopen(tmp_path: Path) -> None:
    db_path = tmp_path / "persist.db"
    db1 = Database(db_path)
    statuses = db1.get_all_options()["status"]
    for opt in statuses:
        db1.delete_option(opt["id"])
    assert db1.get_all_options()["status"] == []
    db1.close()

    # Reopen — deleted defaults must stay deleted
    db2 = Database(db_path)
    assert db2.get_all_options()["status"] == []
    db2.close()


def test_task_crud_validation_and_locations(api: DesktopApi) -> None:
    state = api.get_state()["data"]
    in_progress_id = state["options"]["status"][1]["id"]
    extreme_id = state["options"]["priority"][0]["id"]
    obsidian_id = state["options"]["effort_level"][-1]["id"]

    # Empty name rejected
    bad = api.create_task({"name": "   "})
    assert bad["ok"] is False

    # Create minimal task (only Task Name is mandatory)
    minimal = api.create_task({"name": "Quick capture"})
    assert minimal["ok"] is True
    assert minimal["data"]["task"]["name"] == "Quick capture"
    assert minimal["data"]["task"]["status_id"] is None
    assert minimal["data"]["task"]["due_date"] is None

    # Create fully populated task
    full = api.create_task(
        {
            "name": "Final Report",
            "status_id": in_progress_id,
            "due_date": "2026-10-31",
            "priority_id": extreme_id,
            "location": "  Library Room 4  ",
            "description": "Finish conclusion & bibliography",
            "effort_id": obsidian_id,
        }
    )
    assert full["ok"] is True
    task = full["data"]["task"]
    assert task["location"] == "Library Room 4"
    assert full["data"]["locations"] == ["Library Room 4"]

    # Invalid date rejected
    bad_date = api.update_task(task["id"], {"due_date": "2026-02-31"})
    assert bad_date["ok"] is False

    # Update task inline
    updated = api.update_task(task["id"], {"location": "Home Office", "due_date": None})
    assert updated["ok"] is True
    assert updated["data"]["task"]["location"] == "Home Office"
    assert updated["data"]["task"]["due_date"] is None
    assert updated["data"]["locations"] == ["Home Office"]

    # Duplicate task
    dup = api.duplicate_task(task["id"])
    assert dup["ok"] is True
    assert dup["data"]["task"]["name"] == "Final Report (Copy)"
    assert dup["data"]["task"]["id"] != task["id"]


def test_delete_and_undo_restore_task(api: DesktopApi) -> None:
    created = api.create_task({"name": "Temporary Task", "location": "Lab"})["data"]["task"]
    deleted = api.delete_task(created["id"])
    assert deleted["ok"] is True
    assert deleted["data"]["deleted"]["name"] == "Temporary Task"
    assert api.get_state()["data"]["tasks"] == []

    # Undo restore keeps ID and fields
    restored = api.restore_task(deleted["data"]["deleted"])
    assert restored["ok"] is True
    assert restored["data"]["task"]["id"] == created["id"]
    assert restored["data"]["task"]["location"] == "Lab"


def test_editable_options_all_fields_reorder_and_delete_clear(api: DesktopApi) -> None:
    # Create new status marked as completed + custom color
    new_status = api.create_option("status", "Submitted", "#8AFF1F", True)
    assert new_status["ok"] is True
    sub_opt = new_status["data"]["option"]
    assert sub_opt["is_completed"] is True
    assert sub_opt["color"] == "#8AFF1F"

    # Case-insensitive duplicate blocked
    dup = api.create_option("status", "submitted", "#66FCFF", False)
    assert dup["ok"] is False

    # Invalid hex blocked
    bad_col = api.create_option("task_type", "Medicine", "not-a-color", False)
    assert bad_col["ok"] is False

    # Create task type & assign to 2 tasks
    tt = api.create_option("task_type", "Introduction to AI", "#B666FF", False)["data"]["option"]
    t1 = api.create_task({"name": "Lecture 4 Ankis", "task_type_id": tt["id"]})["data"]["task"]
    t2 = api.create_task({"name": "Lecture 5 Ankis", "task_type_id": tt["id"]})["data"]["task"]

    # Rename & recolor live-updates option (referenced by ID)
    upd = api.update_option(tt["id"], {"name": "Intro to AI", "color": "#941FFF"})
    assert upd["ok"] is True
    assert upd["data"]["option"]["name"] == "Intro to AI"
    assert upd["data"]["option"]["color"] == "#941FFF"

    # Usage count reports 2 tasks
    usage = api.get_option_usage(tt["id"])
    assert usage["ok"] is True
    assert usage["data"]["count"] == 2

    # Deleting clears that cell on both tasks while keeping the tasks intact
    del_res = api.delete_option(tt["id"])
    assert del_res["ok"] is True
    assert del_res["data"]["affected_tasks"] == 2
    tasks_after = {t["id"]: t for t in del_res["data"]["tasks"]}
    assert tasks_after[t1["id"]]["task_type_id"] is None
    assert tasks_after[t2["id"]]["task_type_id"] is None

    # Reordering priority options persists custom order
    prios = api.get_state()["data"]["options"]["priority"]
    reversed_ids = [p["id"] for p in reversed(prios)]
    reordered = api.reorder_options("priority", reversed_ids)
    assert reordered["ok"] is True
    assert [p["id"] for p in reordered["data"]["options"]["priority"]] == reversed_ids


def test_settings_persistence_legacy_migration_and_validation(api: DesktopApi) -> None:
    res = api.update_settings(
        {
            "backdrop_theme": "purple",
            "page_title": "Semester Tasks",
            "cover_position": 72,
            "column_widths": {"name": 310},
        }
    )
    assert res["ok"] is True
    settings = res["data"]["settings"]
    assert settings["backdrop_theme"] == "purple"
    assert settings["page_title"] == "Semester Tasks"
    assert settings["cover_position"] == 72
    # Partial merge preserves other default column widths
    assert settings["column_widths"]["name"] == 310
    assert settings["column_widths"]["status"] == 146

    # All 4 single-color colorways work
    for theme in ("green", "blue", "purple", "red"):
        ok = api.update_settings({"backdrop_theme": theme})
        assert ok["ok"] is True
        assert ok["data"]["settings"]["backdrop_theme"] == theme

    # Legacy theme values migrate cleanly
    mig = api.update_settings({"backdrop_theme": "blue-green"})
    assert mig["ok"] is True
    assert mig["data"]["settings"]["backdrop_theme"] == "green"

    # Invalid backdrop theme rejected
    bad = api.update_settings({"backdrop_theme": "neon-rainbow"})
    assert bad["ok"] is False


def test_cover_image_upload_reposition_and_remove(api: DesktopApi, db: Database) -> None:
    # Minimal valid 1x1 PNG base64
    tiny_png = (
        "data:image/png;base64,"
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    )
    up = api.upload_cover_image(tiny_png)
    assert up["ok"] is True
    assert up["data"]["settings"]["cover_image"] == "cover.png"
    assert up["data"]["cover_image_data_url"] == tiny_png
    assert (db.db_path.parent / "cover.png").is_file()

    # Reposition clamps cleanly to 0..100
    pos = api.update_settings({"cover_position": 25})
    assert pos["ok"] is True
    assert pos["data"]["settings"]["cover_position"] == 25

    # State returns saved cover image
    st = api.get_state()["data"]
    assert st["cover_image_data_url"] == tiny_png

    # Invalid payload rejected
    bad = api.upload_cover_image("not-an-image")
    assert bad["ok"] is False

    # Remove deletes file and clears setting
    rem = api.remove_cover_image()
    assert rem["ok"] is True
    assert rem["data"]["settings"]["cover_image"] is None
    assert rem["data"]["cover_image_data_url"] is None
    assert not (db.db_path.parent / "cover.png").exists()


def test_web_assets_are_100_percent_offline() -> None:
    web_dir = (
        Path(__file__).resolve().parent.parent
        / "src"
        / "progress_is_progress"
        / "web"
    )
    url_pattern = re.compile(r"https?://", re.IGNORECASE)
    for filename in ("index.html", "styles.css", "app.js"):
        content = (web_dir / filename).read_text(encoding="utf-8")
        assert not url_pattern.search(content), f"Found external URL in {filename}"
