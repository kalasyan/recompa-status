#!/usr/bin/env python3
"""Checks Recompa's services and the LaLiga block, and publishes status.json.

Runs every 5 minutes (systemd timer or cron). It only commits status.json to
GitHub when something visible changes, or every HEARTBEAT_HOURS so the page
knows the checker is alive.

Environment:
  STATUS_TOKEN   GitHub token with Contents read/write on STATUS_REPO (required
                 unless DRY_RUN=1)
  STATUS_REPO    default kalasyan/recompa-status
  STATUS_BRANCH  default main
  STATE_DIR      default ~/.local/state/recompa-status
  GIT_NAME / GIT_EMAIL  author and committer of the status commits
  DRY_RUN=1      print status.json instead of committing
"""
import base64
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request

UA = "recompa-status/1.0"
TIMEOUT = 20
FAILS_TO_DOWN = 2          # consecutive failed checks before a service is "down"
HEARTBEAT_HOURS = 6
KEEP_DAYS = 31
KEEP_INCIDENTS = 40

HAYAHORA = "https://hayahora.futbol/estado/"
ISPS = {"movistar": "Movistar", "digi": "DIGI", "vodafone": "Vodafone",
        "orange": "Orange", "masmovil": "MásMóvil"}


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def iso(t):
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def http(url, method="GET", limit=65536, headers=None, data=None):
    req = urllib.request.Request(url, method=method, data=data,
                                 headers={"User-Agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return r.status, (r.read(limit) if method != "HEAD" else b"")


def ok_get(url, check=None):
    status, body = http(url)
    if status != 200:
        raise RuntimeError(f"{url}: HTTP {status}")
    if check:
        check(body)


def ok_head(url):
    status, _ = http(url, method="HEAD")
    if status != 200:
        raise RuntimeError(f"{url}: HTTP {status}")


def is_json_with(key):
    def check(body):
        if key not in json.loads(body):
            raise RuntimeError(f"missing {key}")
    return check


def starts_with(prefix):
    def check(body):
        if not body.lstrip().startswith(prefix):
            raise RuntimeError("unexpected body")
    return check


CHECKS = {
    "web": lambda: ok_get("https://recompa.app/", starts_with(b"<!")),
    "cat": lambda: ok_get("https://recompa.app/index.json", starts_with(b"{")),
    "apk": lambda: ok_head("https://files.recompa.app/recompa.apk"),
    "upd": lambda: ok_get("https://files.recompa.app/version.json", is_json_with("version")),
    "rep": lambda: (ok_get("https://feedback.recompa.app/", is_json_with("ok")),
                    ok_head("https://files.recompa.app/reports.json")),
    "sug": lambda: ok_get("https://feedback.recompa.app/", is_json_with("ok")),
    "gh": lambda: ok_get("https://api.github.com/"),
}


def check_laliga():
    """Returns (active, [isp names]) or None when hayahora.futbol can't be read."""
    try:
        _, body = http(HAYAHORA + "blocked-any.txt", limit=4 << 20)
    except Exception as e:  # noqa: BLE001
        print(f"laliga: {e}", file=sys.stderr)
        return None
    if not body.strip():
        return False, []
    isps = []
    for key, name in ISPS.items():
        try:
            _, b = http(f"{HAYAHORA}blocked-{key}.txt", limit=4 << 20)
            if b.strip():
                isps.append(name)
        except Exception:  # noqa: BLE001
            pass
    return True, isps


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def github(method, path, token, body=None):
    req = urllib.request.Request(
        "https://api.github.com" + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"User-Agent": UA, "Accept": "application/vnd.github+json",
                 "Authorization": f"Bearer {token}", "X-GitHub-Api-Version": "2022-11-28"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.loads(r.read() or b"{}")


def publish(status, message):
    if os.environ.get("DRY_RUN") == "1":
        print(json.dumps(status, ensure_ascii=False, indent=1))
        return True
    token = os.environ["STATUS_TOKEN"]
    repo = os.environ.get("STATUS_REPO", "kalasyan/recompa-status")
    branch = os.environ.get("STATUS_BRANCH", "main")
    path = f"/repos/{repo}/contents/status.json"
    try:
        sha = github("GET", f"{path}?ref={branch}", token).get("sha")
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        sha = None
    who = {"name": os.environ.get("GIT_NAME", "kalasyan"),
           "email": os.environ.get("GIT_EMAIL", "10440484+kalasyan@users.noreply.github.com")}
    body = {"message": message, "branch": branch, "author": who, "committer": who,
            "content": base64.b64encode(
                (json.dumps(status, ensure_ascii=False, indent=1) + "\n").encode()).decode()}
    if sha:
        body["sha"] = sha
    github("PUT", path, token, body)
    return True


def main():
    state_dir = os.environ.get("STATE_DIR", os.path.expanduser("~/.local/state/recompa-status"))
    os.makedirs(state_dir, exist_ok=True)
    state_path = os.path.join(state_dir, "state.json")
    st = load(state_path, {})
    t = now()
    today = t.strftime("%Y-%m-%d")

    services = st.get("services", {})
    fails = st.get("fails", {})
    incidents = st.get("incidents", [])
    days = {d["date"]: d for d in st.get("days", [])}
    day = days.setdefault(today, {"date": today, "checks": 0, "fail": {}, "laliga": 0})
    day["checks"] += 1

    changes = []
    for sid, fn in CHECKS.items():
        try:
            fn()
            fails[sid] = 0
            good = True
        except Exception as e:  # noqa: BLE001
            fails[sid] = fails.get(sid, 0) + 1
            day["fail"][sid] = day["fail"].get(sid, 0) + 1
            print(f"{sid}: {e}", file=sys.stderr)
            good = False
        prev = services.get(sid, {}).get("state", "ok")
        new = prev
        if good:
            new = "ok"
        elif fails[sid] >= FAILS_TO_DOWN:
            new = "down"
        if new != prev or sid not in services:
            services[sid] = {"state": new, "since": iso(t)}
            if sid in st.get("services", {}):
                changes.append(f"{sid} {new}")
            if new == "down":
                incidents.append({"type": "down", "service": sid, "start": iso(t), "end": None})
            else:
                for ev in incidents:
                    if ev["type"] == "down" and ev["service"] == sid and not ev["end"]:
                        ev["end"] = iso(t)

    laliga = st.get("laliga", {"active": False, "since": None, "isps": []})
    res = check_laliga()
    if res is not None:
        active, isps = res
        if active:
            day["laliga"] += 5
        if active != laliga["active"]:
            changes.append("laliga " + ("on" if active else "off"))
            laliga = {"active": active, "since": iso(t), "isps": isps}
            if active:
                incidents.append({"type": "laliga", "start": iso(t), "end": None, "isps": isps})
            else:
                for ev in incidents:
                    if ev["type"] == "laliga" and not ev["end"]:
                        ev["end"] = iso(t)
        elif active and sorted(isps) != sorted(laliga.get("isps", [])):
            laliga["isps"] = isps
            for ev in incidents:
                if ev["type"] == "laliga" and not ev["end"]:
                    ev["isps"] = sorted(set(ev.get("isps", [])) | set(isps))
            changes.append("laliga isps")

    cutoff = (t - dt.timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    days = [d for k, d in sorted(days.items()) if k >= cutoff]
    incidents = [ev for ev in incidents if (ev["end"] or iso(t)) >= cutoff][-KEEP_INCIDENTS:]

    status = {"updated": iso(t), "checked": iso(t), "services": services,
              "laliga": laliga, "days": days, "incidents": incidents}

    last = st.get("published")
    due = not last or (t - dt.datetime.fromisoformat(last.replace("Z", "+00:00"))) >= dt.timedelta(hours=HEARTBEAT_HOURS)
    published = last
    if changes or due:
        msg = "status: " + (", ".join(changes) if changes else "heartbeat")
        try:
            publish(status, msg)
            published = iso(t)
            print(msg)
        except Exception as e:  # noqa: BLE001
            print(f"publish failed: {e}", file=sys.stderr)
            published = last  # retry next run
            if changes:
                # keep the changes pending: force a publish next run
                published = None

    save(state_path, {"services": services, "fails": fails, "laliga": laliga,
                      "days": days, "incidents": incidents, "published": published})


if __name__ == "__main__":
    main()
