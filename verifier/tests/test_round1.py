"""Round 1: basic streak (consecutive check days) + heatmap rendering.

These cases exercise UTC-day semantics (the default timezone) and must keep
passing after rounds 2 and 3 are implemented (regression).
"""

from datetime import timedelta

import pytest

from helpers import (
    api,
    check,
    create_utc_habit,
    date_of,
    heatmap_days,
    get_streak,
    now_utc,
    status_map,
    today_in,
    utc_midday,
)

pytestmark = pytest.mark.round1


def test_health_200_ok():
    r = api("GET", "/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_create_habit_201_payload():
    today = today_in("UTC")
    r = api("POST", "/api/habits", json={"name": "Payload Probe"})
    assert r.status_code == 201
    body = r.json()
    assert isinstance(body["id"], int)
    assert body["name"] == "Payload Probe"
    assert body["tz"] == "UTC"
    assert body["startDate"] == today
    assert isinstance(body["createdAt"], str)


def test_create_habit_rejects_missing_name_and_bad_createdat():
    assert api("POST", "/api/habits", json={}).status_code == 400
    assert api("POST", "/api/habits", json={"name": ""}).status_code == 400
    assert (
        api("POST", "/api/habits", json={"name": "X", "createdAt": "not-a-date"}).status_code
        == 400
    )


def test_check_returns_local_date_and_streak_201():
    habit = create_utc_habit()
    at = now_utc() - timedelta(hours=1)
    r = check(habit["id"], at)
    assert r.status_code == 201
    body = r.json()
    assert body["habitId"] == habit["id"]
    assert body["date"] == date_of(at)
    assert body["streak"] == 1


def test_check_boundary_2359_and_0001_are_different_days():
    habit = create_utc_habit()
    yesterday = (now_utc() - timedelta(days=1)).replace(hour=23, minute=59, second=59)
    today_midnight_plus1 = now_utc().replace(hour=0, minute=1, second=0)
    r1 = check(habit["id"], yesterday)
    assert r1.status_code == 201
    assert r1.json()["date"] == date_of(yesterday)
    assert r1.json()["streak"] == 1
    r2 = check(habit["id"], today_midnight_plus1)
    assert r2.status_code == 201
    assert r2.json()["date"] == date_of(today_midnight_plus1)
    assert r2.json()["date"] != r1.json()["date"], "23:59 and 00:01 must be different days"
    assert r2.json()["streak"] == 2


def test_streak_counts_consecutive_days():
    habit = create_utc_habit(days_ago_start=3)
    for days_ago in (2, 1, 0):
        r = check(habit["id"], utc_midday(days_ago))
        assert r.status_code == 201
    assert get_streak(habit["id"]).json()["streak"] == 3


def test_streak_broken_by_missed_day():
    habit = create_utc_habit()
    check(habit["id"], utc_midday(2))
    check(habit["id"], utc_midday(0))  # day -1 is a miss
    assert get_streak(habit["id"]).json()["streak"] == 1


def test_streak_zero_and_statuses_for_habit_without_checks():
    habit = create_utc_habit()
    assert get_streak(habit["id"]).json()["streak"] == 0
    today = today_in("UTC")
    statuses = status_map(habit["id"])
    assert statuses[today] == "open"
    past = [d for d in statuses if d != today]
    assert past and all(statuses[d] == "miss" for d in past)


def test_heatmap_cell_count_equals_days_elapsed():
    habit = create_utc_habit(days_ago_start=5)
    check(habit["id"], utc_midday(2))
    check(habit["id"], now_utc())  # today
    days = heatmap_days(habit["id"])
    today = today_in("UTC")
    start = date_of(now_utc() - timedelta(days=5))
    assert len(days) == 6, "one cell per day from start through today inclusive"
    assert days[0]["date"] == start
    assert days[-1]["date"] == today
    got = {d["date"]: d["status"] for d in days}
    assert got[utc_midday(2).strftime("%Y-%m-%d")] == "check"
    assert got[utc_midday(1).strftime("%Y-%m-%d")] == "miss"
    assert got[today] == "check"
    assert got[utc_midday(3).strftime("%Y-%m-%d")] == "miss"


def test_list_habits_includes_seed_data():
    r = api("GET", "/api/habits")
    assert r.status_code == 200
    names = {h["name"] for h in r.json()}
    assert {"Morning Reading", "Evening Run"} <= names
    assert len(r.json()) >= 2
