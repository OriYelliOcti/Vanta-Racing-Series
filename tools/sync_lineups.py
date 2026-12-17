#!/usr/bin/env python3
"""Sync VRS lineups from Discord roles into data/lineups.json.

The GitHub workflow .github/workflows/update-lineups.yml runs it every five
hours with the DISCORD_TOKEN secret. To run it by hand on the machine that
holds the bot token:

    VRS_TOKEN_FILE=~/vrs-token.txt python tools/sync_lineups.py

Team membership comes from the team role (McLaren, Ferrari, ... , FIA), the slot
comes from the staff role (Team Boss, Team Principal, Driver, Reserve, Pit Crew,
Engineer). Nothing is invented: a seat is filled only if a member carries both
the team role and the slot role. FIA is its own team and has its own single FIA
seat; the racing teams do not carry a FIA seat.
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

API = "https://discord.com/api/v10"
GUILD_ID = os.getenv("VRS_GUILD_ID", "1567277556661616770")
TOKEN_FILE = os.getenv("VRS_TOKEN_FILE", os.path.expanduser("~/vrs-token.txt"))
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
FIA_SEATS_FILE = os.path.join(DATA, "fia_seats.json")

TEAMS = [
    ("mclaren", "McLaren", "F1"), ("ferrari", "Ferrari", "F1"),
    ("red_bull_racing", "Red Bull Racing", "F1"), ("mercedes", "Mercedes", "F1"),
    ("aston_martin", "Aston Martin", "F1"), ("alpine", "Alpine", "F1"),
    ("williams", "Williams", "F1"), ("haas", "Haas", "F1"),
    ("racing_bulls", "Racing Bulls", "F1"), ("audi", "Audi", "F1"),
    ("cadillac", "Cadillac", "F1"), ("prema", "Prema Racing", "F2"),
    ("art_grand_prix", "ART Grand Prix", "F2"), ("campos", "Campos Racing", "F2"),
    ("dams", "DAMS", "F2"), ("hitech", "Hitech", "F2"),
    ("mp_motorsport", "MP Motorsport", "F2"), ("trident", "Trident", "F2"),
    ("rodin", "Rodin Motorsport", "F2"), ("van_amersfoort", "Van Amersfoort", "F2"),
    ("aix", "AIX Racing", "F2"),
    ("fia", "FIA", "FIA"),
]

SLOTS = [
    ("boss", "Team Boss"), ("principal", "Team Principal"),
    ("engineer", "Engineer"), ("driver", "Driver"),
    ("reserve", "Reserve"), ("crew", "Pit Crew"),
]

# Seats that only one team has — the FIA team's own five seats.
ORG_SLOTS = {
    "fia": [
        ("president", "President"), ("assistants", "Assistant"),
        ("directors", "Director"), ("safety", "Safety Car"),
        ("stewards", "Steward"),
    ],
}

# The role names that fill each FIA seat. An assistant badge belongs to the
# seat it assists, so the site shows those holders in the same block.
ORG_SLOT_ROLES = {
    "fia": {
        "president": ("FIA President",),
        "assistants": ("FIA Assistant President", "FIA Assistant"),
        "directors": ("FIA Director", "FIA Assistant Director"),
        "safety": ("FIA Safety Car",),
        "stewards": ("FIA Steward", "Steward"),
    },
}


def token():
    direct = os.getenv("DISCORD_TOKEN", "").strip()
    if direct:
        return direct
    try:
        raw = open(TOKEN_FILE, encoding="utf-8", errors="ignore").read()
    except FileNotFoundError:
        sys.exit(f"token file not found: {TOKEN_FILE}")
    match = re.search(r"[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{25,40}", raw)
    if not match:
        sys.exit("no bot token in the token file")
    return match.group(0)


def call(path, method="GET", body=None, key=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(
        API + path, data=data, method=method,
        headers={
            "Authorization": "Bot " + (key or token()),
            "User-Agent": "VRS-Sync (1.0)",
            "Content-Type": "application/json",
        },
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                raw = response.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            if error.code == 429:
                time.sleep(float(json.loads(error.read() or "{}").get("retry_after", 2)))
                continue
            sys.exit(f"{path} -> HTTP {error.code}: {error.read()[:200]}")
    sys.exit(f"{path} -> gave up (rate limited)")


def role_id(roles, suffix):
    suffix = suffix.lower()
    for role in roles:
        if role["name"].lower().endswith(suffix):
            return role["id"], role["name"]
    return None, None


def roles_named(roles, names):
    """Every role whose name is one of these names, or ends with one.

    The full role name is checked before a shorter suffix, so "FIA Director"
    wins over "Director" and an assistant badge never takes the seat itself.
    """
    found = []
    for wanted in names:
        wanted = wanted.casefold()
        for role in roles:
            name = role["name"].casefold()
            if (name == wanted or name.endswith(" " + wanted)) and all(
                role["id"] != other["id"] for other in found
            ):
                found.append(role)
    return found


def members():
    out, after = [], "0"
    while True:
        page = call(f"/guilds/{GUILD_ID}/members?limit=1000&after={after}") or []
        out.extend(page)
        if len(page) < 1000:
            return out
        after = page[-1]["user"]["id"]


def apply_fia_overrides(teams):
    """Keep the FIA office seats from data/fia_seats.json after the role sync.

    Discord badges can be missing or renamed; the league's FIA seats are fixed in
    the data file so the site always shows the current office holders.
    """
    try:
        with open(FIA_SEATS_FILE, encoding="utf-8") as handle:
            overrides = json.load(handle).get("seats") or {}
    except (FileNotFoundError, ValueError):
        return
    team = next((entry for entry in teams if entry["key"] == "fia"), None)
    if not team or not isinstance(overrides, dict):
        return
    for seat, members in overrides.items():
        if seat not in team["slots"] or not isinstance(members, list):
            continue
        team["slots"][seat]["members"] = [
            {"id": str(member["id"]), "name": str(member["name"])}
            for member in members
            if isinstance(member, dict) and member.get("id") and member.get("name")
        ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    args = parser.parse_args()

    roles = call(f"/guilds/{GUILD_ID}/roles") or []
    people = members()
    print(f"{len(roles)} roles, {len(people)} members")

    slot_roles = {}
    for key, label in SLOTS:
        rid, name = role_id(roles, label)
        if rid:
            slot_roles[key] = [{"id": rid, "label": name}]
    for mapping in ORG_SLOT_ROLES.values():
        for key, names in mapping.items():
            slot_roles[key] = [
                {"id": role["id"], "label": role["name"]}
                for role in roles_named(roles, names)
            ]

    teams = []
    for team_key, team_name, division in TEAMS:
        team_role, team_role_name = role_id(roles, team_name)
        entry = {
            "key": team_key,
            "name": team_name,
            "division": division,
            "roleId": team_role,
            "roleName": team_role_name,
            "slots": {},
        }
        team_slots = ORG_SLOTS[team_key] if team_key in ORG_SLOTS else SLOTS
        for slot_key, slot_label in team_slots:
            info = (slot_roles.get(slot_key) or [{}])[0]
            entry["slots"][slot_key] = {
                "roleId": info.get("id"),
                "label": info.get("label", slot_label),
                "members": [],
            }
        if team_role:
            for person in people:
                if team_role not in person.get("roles", []):
                    continue
                user = person.get("user", {})
                display = person.get("nick") or user.get("global_name") or user.get("username") or "unknown"
                # Nicknames carry "Name | Team | Number | Country"; the grid shows the name.
                name = display.split(" | ")[0].strip()
                if not name or "…" in name:
                    # A long team/number/country tail can make the bot shorten the
                    # name to "…" or "Ro…". Prefer the untruncated Discord name.
                    name = (user.get("global_name") or user.get("username") or "").strip() or name
                display = name or display
                for slot_key, slot_label in team_slots:
                    rid = next(
                        (
                            info["id"]
                            for info in slot_roles.get(slot_key) or []
                            if info["id"] in person.get("roles", [])
                        ),
                        None,
                    )
                    if rid:
                        entry["slots"][slot_key]["members"].append(
                            {"id": user.get("id"), "name": display}
                        )
        teams.append(entry)

    apply_fia_overrides(teams)

    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "discord-roles",
        "guildId": GUILD_ID,
        "teams": teams,
    }

    os.makedirs(DATA, exist_ok=True)
    path = os.path.join(DATA, "lineups.json")
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
    filled = sum(len(s["members"]) for t in teams for s in t["slots"].values())
    print(f"wrote {path} — {len(teams)} teams, {filled} filled seats")


if __name__ == "__main__":
    main()
