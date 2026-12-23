"""Round 3: timezone robustness (traveler / DST spring-forward) + optimistic update.

Day boundaries must come from the IANA tz database local calendar, never
from UTC-offset arithmetic:
- a check's calendar date is frozen in the timezone active at check time,
  so changing the habit timezone later does not rewrite history;
- DST spring-forward gap days exist as ordinary local calendar days;
- a traveler flying UTC+14 -> UTC-10 keeps an unbroken streak.
"""

from datetime import timedelta

import pytest

from helpers import (
    api,
    check,
    create_habit,
    create_utc_habit,
    date_of,
    heatmap_days,
    get_streak,
    local_dt,
    now_utc,
    today_in,
    utc_midday,
)

pytestmark = pytest.mark.round3

NY = "America/New_York"      # DST spring-forward: 2026-03-08, 02:00 -> 03:00
KIRITIMATI = "Pacific/Kiritimati"  # UTC+14
HONOLULU = "Pacific/Honolulu"      # UTC-10


def test_dst_spring_forward_gap_day_consecutive():
    habit = create_habit(tz=NY, created_at=local_dt("UTC", 2026, 3, 1, 12, 0))
    r1 = check(habit["id"], local_dt(NY, 2026, 3, 7, 23, 59, 59))
    assert r1.status_code == 201
    assert r1.json()["date"] == "2026-03-07"
    assert r1.json()["streak"] == 1
    r2 = check(habit["id"], local_dt(NY, 2026, 3, 8, 3, 30))  # right after the gap
    assert r2.status_code == 201
    assert r2.json()["date"] == "2026-03-08", "the gap day must exist as its own local day"
    assert r2.json()["streak"] == 2, "03-07 and 03-08 are consecutive local days"
    assert get_streak(habit["id"]).json()["streak"] == 2


def test_dst_day_is_single_calendar_cell_in_heatmap():
    habit = create_habit(tz=NY, created_at=local_dt("UTC", 2026, 3, 1, 12, 0))
    check(habit["id"], local_dt(NY, 2026, 3, 7, 23, 59, 59))
    check(habit["id"], local_dt(NY, 2026, 3, 8, 3, 30))
    dates = [d["date"] for d in heatmap_days(habit["id"])]
    assert dates.count("2026-03-07") == 1
    assert dates.count("2026-03-08") == 1, "the DST gap day must be exactly one cell"
    assert dates.index("2026-03-08") == dates.index("2026-03-07") + 1
    got = {d["date"]: d["status"] for d in heatmap_days(habit["id"])}
    assert got["2026-03-07"] == "check"
    assert got["2026-03-08"] == "check"


def test_traveler_utc_plus14_to_utc_minus10_streak_preserved():
    habit = create_habit(tz=KIRITIMATI, created_at=local_dt("UTC", 2026, 3, 1, 12, 0))
    r1 = check(habit["id"], local_dt(KIRITIMATI, 2026, 3, 5, 10, 0))
    assert r1.status_code == 201
    assert r1.json()["date"] == "2026-03-05"
    r2 = check(habit["id"], local_dt(KIRITIMATI, 2026, 3, 6, 10, 0))
    assert r2.status_code == 201
    assert r2.json()["date"] == "2026-03-06"
    assert r2.json()["streak"] == 2

    # Fly west across the date line: UTC+14 -> UTC-10.
    p = api("PATCH", f"/api/habits/{habit['id']}", json={"tz": HONOLULU})
    assert p.status_code == 200
    assert p.json()["tz"] == HONOLULU

    r3 = check(habit["id"], local_dt(HONOLULU, 2026, 3, 7, 12, 0))
    assert r3.status_code == 201
    assert r3.json()["date"] == "2026-03-07"
    assert r3.json()["streak"] == 3, "traveler streak must not break across the tz change"
    assert get_streak(habit["id"]).json()["streak"] == 3


def test_patch_tz_updates_and_validates():
    habit = create_habit(tz="Asia/Shanghai")
    assert habit["tz"] == "Asia/Shanghai"
    p = api("PATCH", f"/api/habits/{habit['id']}", json={"tz": "Europe/Paris"})
    assert p.status_code == 200
    assert p.json()["tz"] == "Europe/Paris"
    habits = api("GET", "/api/habits").json()
    assert any(h["id"] == habit["id"] and h["tz"] == "Europe/Paris" for h in habits)
    assert api("PATCH", f"/api/habits/{habit['id']}", json={"tz": "Bogus/Zone"}).status_code == 400
    assert api("PATCH", f"/api/habits/{habit['id']}", json={}).status_code == 400
    assert api("POST", "/api/habits", json={"name": "Bad TZ", "tz": "Not/AZone"}).status_code == 400
    assert api("PATCH", "/api/habits/999999", json={"tz": "Europe/Paris"}).status_code == 404


def test_multiple_checks_same_day_count_once():
    habit = create_utc_habit(days_ago_start=3)
    first = utc_midday(0).replace(hour=13)
    second = utc_midday(0).replace(hour=23)
    r1 = check(habit["id"], first)
    r2 = check(habit["id"], second)
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["date"] == r2.json()["date"]
    assert r2.json()["streak"] == 1, "a second check on the same local day must not extend the streak"
    days = heatmap_days(habit["id"])
    assert sum(1 for d in days if d["status"] == "check") == 1


def test_heatmap_today_follows_habit_timezone():
    habit = create_utc_habit(days_ago_start=2)
    check(habit["id"], now_utc())
    start = date_of(now_utc() - timedelta(days=2))

    h = api("GET", f"/api/habits/{habit['id']}/heatmap").json()
    assert h["today"] == today_in("UTC")
    assert len(h["days"]) == 3

    p = api("PATCH", f"/api/habits/{habit['id']}", json={"tz": "Pacific/Kiritimati"})
    assert p.status_code == 200

    h2 = api("GET", f"/api/habits/{habit['id']}/heatmap").json()
    kiri_today = today_in("Pacific/Kiritimati")
    assert h2["today"] == kiri_today, "'today' must follow the habit timezone"

    from datetime import date

    def as_date(s):
        return date(int(s[:4]), int(s[5:7]), int(s[8:]))

    # cell count equals days elapsed in the new local calendar
    assert len(h2["days"]) == (as_date(kiri_today) - as_date(start)).days + 1
    consecutive = all(
        (as_date(b["date"]) - as_date(a["date"])).days == 1
        for a, b in zip(h2["days"], h2["days"][1:])
    )
    assert consecutive
