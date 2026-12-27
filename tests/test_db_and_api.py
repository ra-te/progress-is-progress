"""Comprehensive tests for SQLite storage, DesktopApi bridge, and offline web assets."""

from __future__ import annotations

import re
import shutil
import subprocess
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


def test_frontend_waits_for_pywebview_two_stage_bridge_injection() -> None:
    """Regression test: pywebview injects window.pywebview={api:{}} first, then
    populates api methods in finish.js. On cold boot the gap can exceed 40ms."""
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js not installed")

    import webview

    repo_root = Path(__file__).resolve().parent.parent
    app_js = repo_root / "src" / "progress_is_progress" / "web" / "app.js"
    webview_js_dir = Path(webview.__file__).resolve().parent / "js"
    api_js = webview_js_dir / "api.js"
    finish_js = webview_js_dir / "finish.js"

    harness = r"""
const fs = require('node:fs');
const vm = require('node:vm');

const [appJsPath, apiJsPath, finishJsPath] = process.argv.slice(1);
const appJs = fs.readFileSync(appJsPath, 'utf8');
const apiJs = fs.readFileSync(apiJsPath, 'utf8')
  .replace('%(token)s', 'tok')
  .replace('%(platform)s', 'edgechromium');
const finishJs = fs.readFileSync(finishJsPath, 'utf8')
  .replace('%(functions)s', JSON.stringify([{ func: 'get_state', params: [] }]));

function runCase({ stage1BeforeDom, stageGapMs }) {
  return new Promise((resolve) => {
    const errors = [];
    const apiCalls = [];
    const domListeners = new Map();
    const winListeners = new Map();
    const timers = new Set();

    const makeEl = (id = '') => ({
      id, dataset: {}, style: {}, value: '', textContent: '', innerHTML: '',
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
      addEventListener() {}, removeEventListener() {},
      querySelector() { return makeEl(); }, querySelectorAll() { return []; },
      appendChild(child) {
        if (id === 'toastRoot' && child.innerHTML && child.innerHTML.includes('Failed to load local database')) {
          errors.push(child.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
        }
        return child;
      },
      remove() {}, focus() {}, select() {}, blur() {},
      getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 30, width: 100, height: 30 }; },
    });
    const byId = new Map();
    const getEl = (id) => { if (!byId.has(id)) byId.set(id, makeEl(id)); return byId.get(id); };
    const addL = (m, e, fn) => { if (!m.has(e)) m.set(e, new Set()); m.get(e).add(fn); };
    const remL = (m, e, fn) => { if (m.has(e)) m.get(e).delete(fn); };
    const fire = (m, evt) => {
      const list = m.get(typeof evt === 'string' ? evt : evt.type);
      if (list) for (const fn of Array.from(list)) fn(evt);
    };

    const sandbox = {
      console,
      CustomEvent: class CustomEvent { constructor(t) { this.type = t; } },
      Event: class Event { constructor(t) { this.type = t; } },
      Node: class Node {},
      Window: class Window {},
      setTimeout(fn, ms) { const id = globalThis.setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; },
      clearTimeout(id) { timers.delete(id); globalThis.clearTimeout(id); },
      setInterval(fn, ms) { const id = globalThis.setInterval(fn, ms); timers.add(id); return id; },
      clearInterval(id) { timers.delete(id); globalThis.clearInterval(id); },
      document: {
        documentElement: makeEl('html'), body: makeEl('body'), activeElement: null,
        getElementById: getEl, querySelector: () => makeEl(), querySelectorAll: () => [],
        createElement: (tag) => makeEl(tag),
        addEventListener: (e, fn) => addL(domListeners, e, fn),
        removeEventListener: (e, fn) => remL(domListeners, e, fn),
      },
      innerWidth: 1360, innerHeight: 850,
      addEventListener: (e, fn) => addL(winListeners, e, fn),
      removeEventListener: (e, fn) => remL(winListeners, e, fn),
      dispatchEvent: (evt) => fire(winListeners, evt),
      chrome: {
        webview: {
          postMessage([funcName, _params, callId]) {
            apiCalls.push(funcName);
            const payload = JSON.stringify({
              ok: true,
              data: {
                tasks: [], options: { status: [], priority: [], task_type: [], effort_level: [] },
                settings: { backdrop_theme: 'green', column_widths: {} },
                locations: [], cover_image_data_url: null,
              },
            });
            globalThis.setTimeout(() => {
              const cb = sandbox.window.pywebview._returnValuesCallbacks[funcName]?.[callId];
              if (cb) cb({ isError: false, value: payload });
            }, 5);
          },
        },
      },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext(appJs, ctx, { filename: 'app.js' });

    if (stage1BeforeDom) {
      vm.runInContext(apiJs, ctx, { filename: 'pywebview/api.js' });
      fire(domListeners, { type: 'DOMContentLoaded' });
      globalThis.setTimeout(() => vm.runInContext(finishJs, ctx, { filename: 'pywebview/finish.js' }), stageGapMs);
    } else {
      fire(domListeners, { type: 'DOMContentLoaded' });
      globalThis.setTimeout(() => {
        vm.runInContext(apiJs, ctx, { filename: 'pywebview/api.js' });
        globalThis.setTimeout(() => vm.runInContext(finishJs, ctx, { filename: 'pywebview/finish.js' }), stageGapMs);
      }, 10);
    }

    globalThis.setTimeout(() => {
      for (const id of timers) { globalThis.clearTimeout(id); globalThis.clearInterval(id); }
      resolve({ errors, apiCalls });
    }, stageGapMs + 140);
  });
}

(async () => {
  const cases = [
    { name: 'warm_boot', stage1BeforeDom: false, stageGapMs: 0 },
    { name: 'cold_boot_gap', stage1BeforeDom: false, stageGapMs: 120 },
    { name: 'stage1_before_dom_cold', stage1BeforeDom: true, stageGapMs: 120 },
  ];
  for (const c of cases) {
    const res = await runCase(c);
    if (res.errors.length > 0 || !res.apiCalls.includes('get_state')) {
      console.error(`Case ${c.name} failed: errors=${JSON.stringify(res.errors)} calls=${JSON.stringify(res.apiCalls)}`);
      process.exit(1);
    }
  }
})();
"""
    proc = subprocess.run(
        [node, "-e", harness, "--", str(app_js), str(api_js), str(finish_js)],
        capture_output=True,
        text=True,
        timeout=15,
    )
    assert proc.returncode == 0, f"Bridge startup race failed:\n{proc.stderr}\n{proc.stdout}"
