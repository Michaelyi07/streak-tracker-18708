"""Shared helpers for the streak-tracker verifier suite.

Every case drives the HTTP API only -- no knowledge of the server's storage
or internal calendar implementation.
"""

import os
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:3000")
TIMEOUT = 15

_counter = [0]


def _unique(prefix):
    _counter[0] += 1
    return f"{prefix} {_counter[0]}"


def api(method, path, **kwargs):
    return requests.request(method, BASE_URL + path, timeout=TIMEOUT, **kwargs)


def now_utc():
    return datetime.now(timezone.utc)


def iso(dt):
    """ISO-8601 instant string (UTC, 'Z' suffix) for an aware datetime."""
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def date_of(dt):
    """Local calendar date (YYYY-MM-DD) of an aware datetime, in its own zone."""
    return dt.strftime("%Y-%m-%d")


def today_in(tzname):
    return date_of(datetime.now(ZoneInfo(tzname)))


def local_dt(tzname, y, mo, d, h=0, mi=0, s=0):
    """Aware datetime for a local wall time in an IANA timezone."""
    return datetime(y, mo, d, h, mi, s, tzinfo=ZoneInfo(tzname))


def utc_midday(days_ago):
    dt = now_utc() - timedelta(days=days_ago)
    return dt.replace(hour=12, minute=0, second=0, microsecond=0)


def create_habit(name=None, tz=None, created_at=None):
    """POST /api/habits, assert 201, return the created habit JSON."""
    body = {"name": name or _unique("Verifier Habit")}
    if tz is not None:
        body["tz"] = tz
    if created_at is not None:
        body["createdAt"] = iso(created_at)
    r = api("POST", "/api/habits", json=body)
    assert r.status_code == 201, f"create habit failed: {r.status_code} {r.text}"
    return r.json()


def create_utc_habit(name=None, days_ago_start=10):
    """A UTC habit whose start date is `days_ago_start` days before today."""
    return create_habit(name=name, created_at=now_utc() - timedelta(days=days_ago_start))


def check(habit_id, at=None):
    """POST a check; `at` is an aware datetime or None (server now)."""
    body = {} if at is None else {"at": iso(at)}
    return api("POST", f"/api/habits/{habit_id}/check", json=body)


def cover(habit_id, date):
    return api("POST", f"/api/habits/{habit_id}/cover", json={"date": date})


def get_streak(habit_id):
    return api("GET", f"/api/habits/{habit_id}/streak")


def get_heatmap(habit_id):
    return api("GET", f"/api/habits/{habit_id}/heatmap")


def heatmap_days(habit_id):
    r = get_heatmap(habit_id)
    assert r.status_code == 200, f"heatmap failed: {r.status_code} {r.text}"
    return r.json()["days"]


def status_map(habit_id):
    return {d["date"]: d["status"] for d in heatmap_days(habit_id)}
