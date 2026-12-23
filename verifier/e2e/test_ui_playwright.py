"""Browser-level interaction cases (Playwright, headless Chromium).

Complementary to the HTTP-level suite in ../tests/: these drive the real
served client (the built React bundle) and cover the client-side behaviors
promised by round 2 (heatmap tooltip) and round 3 (optimistic streak update).

Server under test must already be running (BASE_URL, default
http://127.0.0.1:3000). Requires `playwright install chromium` once.
"""

import os
from datetime import datetime, timedelta, timezone

import pytest
import requests
from playwright.sync_api import expect

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:3000")

pytestmark = pytest.mark.ui


def _today():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _run_tag():
    return datetime.now(timezone.utc).strftime("%H%M%S%f")


def _create_habit(name):
    r = requests.post(BASE_URL + "/api/habits", json={"name": name}, timeout=15)
    assert r.status_code == 201
    return r.json()


def _check(habit_id, at):
    r = requests.post(
        BASE_URL + f"/api/habits/{habit_id}/check",
        json={"at": at},
        timeout=15,
    )
    assert r.status_code == 201
    return r.json()


@pytest.fixture(scope="module")
def seeded_habit():
    """Fresh habit with one check-in today, so the heatmap has a check cell
    (a habit's heatmap starts at its startDate, so a same-day check is the
    deterministic way to get a non-open cell)."""
    habit = _create_habit(f"UI Probe Habit {_run_tag()}")
    _check(habit["id"], datetime.now(timezone.utc).isoformat())
    return habit


def _select(page, habit):
    page.goto(BASE_URL)
    page.locator("button.habit", has_text=habit["name"]).click()


def test_heatmap_renders_53_columns_of_7_cells(page, seeded_habit):
    _select(page, seeded_habit)
    grid = page.locator("[data-testid=heatmap]")
    expect(grid).to_be_visible()
    cols = grid.locator(":scope > .heatmap-col")
    expect(cols).to_have_count(53)
    for i in range(53):
        expect(cols.nth(i).locator(".cell")).to_have_count(7)


def test_tooltip_visible_on_cell_hover(page, seeded_habit):
    today = _today()
    _select(page, seeded_habit)
    cell = page.locator(f"[data-testid=heatmap] .cell[data-date='{today}']")
    expect(cell).to_have_attribute("data-status", "check")
    label = cell.locator(".cell-label")
    expect(label).to_be_hidden()  # hidden until hover
    cell.hover()
    expect(label).to_be_visible()
    expect(label).to_contain_text(today)
    expect(label).to_contain_text("check")


def test_optimistic_streak_increment_on_check_in(page):
    habit = _create_habit(f"UI Optimistic Habit {_run_tag()}")
    _select(page, habit)
    streak = page.locator("[data-testid=streak-count]")
    expect(streak).to_contain_text("0")
    page.locator("button.check-in").click()
    # optimistic increment: the counter reaches 1 without a manual reload
    expect(streak).to_contain_text("1", timeout=3000)
    # the value survives a reload (server reconcile) -- re-select the habit,
    # since the app defaults to the first habit after a fresh load
    _select(page, habit)
    expect(streak).to_contain_text("1")
    # today's heatmap cell flipped to checked status
    today = _today()
    cell = page.locator(f"[data-testid=heatmap] .cell[data-date='{today}']")
    expect(cell).to_have_attribute("data-status", "check")
