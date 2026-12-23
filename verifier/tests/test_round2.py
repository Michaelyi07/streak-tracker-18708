"""Round 2: covered miss (forgiveness) + heatmap tooltip.

Forgiveness rule: at most ONE covered day per rolling 7-local-day window
(any two covered days must be >= 7 calendar days apart).

These cases must keep passing after round 3 is implemented (regression).
"""

from datetime import timedelta

import pytest

from helpers import (
    check,
    cover,
    create_utc_habit,
    get_streak,
    now_utc,
    status_map,
    today_in,
    utc_midday,
)

pytestmark = pytest.mark.round2


def test_cover_missed_day_201():
    habit = create_utc_habit()
    check(habit["id"], utc_midday(3))
    miss_day = utc_midday(2).strftime("%Y-%m-%d")
    r = cover(habit["id"], miss_day)
    assert r.status_code == 201
    body = r.json()
    assert body["habitId"] == habit["id"]
    assert body["date"] == miss_day
    assert body["streak"] == 2, "covered day + checked day before it form a 2-day run"
    assert status_map(habit["id"])[miss_day] == "covered"


def test_cover_day_counts_toward_streak():
    habit = create_utc_habit()
    check(habit["id"], utc_midday(1))
    check(habit["id"], now_utc())  # today
    r = cover(habit["id"], utc_midday(2).strftime("%Y-%m-%d"))
    assert r.status_code == 201
    assert r.json()["streak"] == 3, "today + yesterday + covered day form a 3-day run"
    assert get_streak(habit["id"]).json()["streak"] == 3


def test_cover_within_7_day_window_conflict_409():
    habit = create_utc_habit(days_ago_start=12)
    first = utc_midday(8).strftime("%Y-%m-%d")
    second = utc_midday(5).strftime("%Y-%m-%d")  # 3 days later: same window
    assert cover(habit["id"], first).status_code == 201
    r = cover(habit["id"], second)
    assert r.status_code == 409
    statuses = status_map(habit["id"])
    assert statuses[first] == "covered"
    assert statuses[second] == "miss", "the conflicting cover must not be applied"


def test_cover_exactly_7_days_apart_allowed():
    habit = create_utc_habit(days_ago_start=12)
    first = utc_midday(9).strftime("%Y-%m-%d")
    second = utc_midday(2).strftime("%Y-%m-%d")  # exactly 7 days later
    assert cover(habit["id"], first).status_code == 201
    r = cover(habit["id"], second)
    assert r.status_code == 201
    statuses = status_map(habit["id"])
    assert statuses[first] == "covered"
    assert statuses[second] == "covered"


def test_cover_rejects_day_with_existing_check_400():
    habit = create_utc_habit()
    check(habit["id"], utc_midday(2))
    check(habit["id"], now_utc())
    assert cover(habit["id"], utc_midday(2).strftime("%Y-%m-%d")).status_code == 400
    assert cover(habit["id"], today_in("UTC")).status_code == 400


def test_cover_rejects_future_invalid_beforestart_and_unknown_habit():
    habit = create_utc_habit()
    tomorrow = (now_utc() + timedelta(days=1)).strftime("%Y-%m-%d")
    assert cover(habit["id"], tomorrow).status_code == 400
    assert cover(habit["id"], "not-a-date").status_code == 400
    assert cover(habit["id"], "2020-01-01").status_code == 400  # before start
    assert cover(habit["id"], "2026-13-99").status_code == 400
    assert cover(999999, utc_midday(2).strftime("%Y-%m-%d")).status_code == 404
