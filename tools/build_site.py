#!/usr/bin/env python3
"""Site build tool for the Eminence in Shadow: Master of Garden database.

Two subcommands:

  extract   Parse the legacy hand-written HTML (Characters.html, Events.html and
            the per-character / per-event pages) and produce the JSON indices in
            data/. Only needed once, or when recovering data from old pages.

  generate  Regenerate every character page (Characters/*.html) and event page
            (events/*.html) from the JSON indices using the modern template.
            Run this after editing data/characters_index.json or
            data/events_index.json.

Usage:  python3 tools/build_site.py extract
        python3 tools/build_site.py generate
"""

import json
import re
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

CHARACTERS_INDEX = DATA / "characters_index.json"
EVENTS_INDEX = DATA / "events_index.json"
BANNERS_INDEX = DATA / "banners_index.json"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def strip_tags(html: str) -> str:
    text = re.sub(r"<[^>]+>", "", html)
    text = re.sub(r"\s+", " ", text).strip()
    return text.rstrip(":").strip()


def date_to_iso(date_ddmmyyyy: str):
    try:
        return datetime.strptime(date_ddmmyyyy, "%d/%m/%Y").strftime("%Y-%m-%d")
    except (ValueError, TypeError):
        return None


# ---------------------------------------------------------------------------
# Extraction
# ---------------------------------------------------------------------------

def extract_characters_index() -> dict:
    html = (ROOT / "Characters.html").read_text(encoding="utf-8")

    # Split the page into group sections headed by <h2 id="...">Name</h2>.
    section_re = re.compile(
        r'<h2 class="mb-4" id="(?P<gid>[^"]+)">(?P<gname>.*?)</h2>\s*'
        r'(?:<img[^>]*src="(?P<ghero>[^"]+)"[^>]*/?>)?',
        re.DOTALL,
    )
    card_re = re.compile(
        r'<div class="col-lg-3[^"]*" id="(?P<code>\d+)">.*?'
        r'<h5 class="card-title">(?P<title>.*?)</h5>.*?'
        r'Fecha: (?P<date>[\d/]+)',
        re.DOTALL,
    )

    matches = list(section_re.finditer(html))
    groups = []
    for i, m in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(html)
        section_html = html[m.end():end]
        characters = []
        for cm in card_re.finditer(section_html):
            code = cm.group("code")
            date = cm.group("date")
            characters.append({
                "code": code,
                "title": strip_tags(cm.group("title")),
                "date": date,
                "dateIso": date_to_iso(date),
            })
        hero = m.group("ghero")
        hero = hero.lstrip("./") if hero else None
        if hero and not (ROOT / hero).exists():
            hero = None
        if not hero and characters:
            fallback = f"img/CH/IL_{characters[0]['code']}.png"
            hero = fallback if (ROOT / fallback).exists() else None
        groups.append({
            "id": m.group("gid"),
            "name": strip_tags(m.group("gname")),
            "hero": hero,
            "characters": characters,
        })

    # Enrich each character with data from its game-data JSON and page title.
    title_re = re.compile(r"<title>(.*?)</title>", re.DOTALL)
    for group in groups:
        for ch in group["characters"]:
            code = ch["code"]
            full_title = None

            data_file = DATA / "characters" / f"{code}.json"
            ch["hasData"] = data_file.exists()
            ch["hasJp"] = (DATA / "characters" / f"{code}_jp.json").exists()
            if data_file.exists():
                try:
                    info = json.loads(data_file.read_text(encoding="utf-8"))["Characters"][0]
                    ch["rarity"] = info.get("DefaultRarity")
                    ch["attribute"] = info.get("Attribute")
                    ch["role"] = info.get("Role")
                    name = (info.get("Name") or "").strip()
                    title = (info.get("Title") or "").strip()
                    if title and name:
                        full_title = f"{title} {name}" if not title.endswith(":") else f"{title} {name}"
                        full_title = re.sub(r"\s+", " ", full_title)
                except (json.JSONDecodeError, KeyError, IndexError):
                    pass

            if not full_title:
                page = ROOT / "Characters" / f"{code}.html"
                if page.exists():
                    m = title_re.search(page.read_text(encoding="utf-8"))
                    if m:
                        full_title = strip_tags(m.group(1))

            ch["fullTitle"] = full_title or ch["title"]

    return {"groups": groups}


def extract_events_index() -> dict:
    events = {}

    # Every event page contributes an entry (code, title, artwork).
    h1_re = re.compile(r'<h1 class="text-center[^"]*">(?P<t>.*?)</h1>', re.DOTALL)
    art_re = re.compile(r'src="\.\./img/Eventos/([^"]+)"')
    for page in sorted((ROOT / "events").glob("*.html")):
        code = page.stem
        html = page.read_text(encoding="utf-8")
        title_m = h1_re.search(html)
        art_m = art_re.search(html)
        events[code] = {
            "code": code,
            "title": strip_tags(title_m.group("t")) if title_m else f"Event {code}",
            "image": f"img/Eventos/{art_m.group(1)}" if art_m else None,
            "date": None,
            "dateIso": None,
        }

    # The hand-written Events.html adds banner artwork and dates for some.
    listing = (ROOT / "Events.html").read_text(encoding="utf-8")
    card_re = re.compile(
        r'href="\./events/(?P<code>\d+)\.html">.*?'
        r'src="(?P<img>[^"]+)".*?'
        r'<h5 class="card-title">(?P<title>.*?)</h5>.*?'
        r'Fecha: (?P<date>[\d/]+)',
        re.DOTALL,
    )
    for m in card_re.finditer(listing):
        code = m.group("code")
        entry = events.setdefault(code, {"code": code, "title": None, "image": None})
        entry["title"] = strip_tags(m.group("title")) or entry.get("title")
        entry["image"] = m.group("img").lstrip("./")
        entry["date"] = m.group("date")
        entry["dateIso"] = date_to_iso(m.group("date"))

    for entry in events.values():
        code = entry["code"]
        entry["hasStory"] = (DATA / "events" / f"{code}.json").exists()
        entry["hasJp"] = (DATA / "events_jp" / f"{code}.json").exists()

    ordered = sorted(events.values(), key=lambda e: (e["dateIso"] or "", e["code"]), reverse=True)
    return {"events": ordered}


def extract_banners_index() -> dict:
    banners = sorted(
        p.name for p in (ROOT / "img" / "Banners").glob("*.png")
    )
    return {"banners": [f"img/Banners/{name}" for name in banners]}


def cmd_extract() -> None:
    characters = extract_characters_index()
    CHARACTERS_INDEX.write_text(
        json.dumps(characters, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(len(g["characters"]) for g in characters["groups"])
    print(f"characters_index.json: {len(characters['groups'])} groups, {total} characters")

    events = extract_events_index()
    EVENTS_INDEX.write_text(
        json.dumps(events, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"events_index.json: {len(events['events'])} events")

    banners = extract_banners_index()
    BANNERS_INDEX.write_text(
        json.dumps(banners, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"banners_index.json: {len(banners['banners'])} banners")


# ---------------------------------------------------------------------------
# Page templates
# ---------------------------------------------------------------------------

def page_shell(*, title: str, description: str, page: str, prefix: str, body: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <meta name="description" content="{description}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@600;700;800&display=swap" rel="stylesheet">
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27%3E%3Ctext y=%27.9em%27 font-size=%2790%27%3E%E2%9A%94%EF%B8%8F%3C/text%3E%3C/svg%3E">
    <link rel="stylesheet" href="{prefix}css/site.css">
    <script>(function () {{ try {{ var t = localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"); document.documentElement.dataset.theme = t; }} catch (e) {{ }} }})();</script>
</head>
<body data-page="{page}">
<header class="site-header">
    <nav class="nav container">
        <a class="brand" href="{prefix}index.html">
            <span class="brand-mark">EiS</span>
            <span class="brand-text">Master of Garden <span class="brand-sub">DB</span></span>
        </a>
        <button class="nav-toggle" aria-expanded="false" aria-controls="site-menu" aria-label="Menu">☰</button>
        <ul id="site-menu" class="nav-menu">
            <li><a href="{prefix}index.html" data-nav="home">Home</a></li>
            <li><a href="{prefix}Characters.html" data-nav="characters">Characters</a></li>
            <li><a href="{prefix}banners.html" data-nav="banners">Banners</a></li>
            <li><a href="{prefix}Events.html" data-nav="events">Events</a></li>
            <li><button id="theme-toggle" class="theme-toggle" aria-label="Toggle theme">🌙</button></li>
        </ul>
    </nav>
</header>
{body}
<footer class="site-footer">
    <div class="container">
        <span>Fan-made database for <strong>The Eminence in Shadow: Master of Garden</strong>.</span>
        <span>Not affiliated with Aiming Inc. or Kadokawa. Game assets © their respective owners.</span>
    </div>
</footer>
<script src="{prefix}js/site.js"></script>
"""


def character_page(ch: dict, group_name: str = "") -> str:
    code = ch["code"]
    title = ch["fullTitle"]
    kicker = f"{group_name} · Character" if group_name else "Character"
    released = f'Released {ch["date"]}' if ch.get("date") else ""
    body = f"""<main>
    <section class="char-cover">
        <img class="cover-art" id="character-art" src="../img/CH/IL_{code}.png" alt="{title}">
        <div class="cover-shade"></div>
        <div class="container cover-content">
            <p class="kicker">{kicker}</p>
            <div class="title-row" id="title-row">
                <h1 id="character-title">{title}</h1>
            </div>
            <p class="cover-meta">{released}</p>
        </div>
    </section>
    <div class="container section" id="character-root" data-character-code="{code}" style="padding-top:1.5rem">
        <div class="controls-row" style="margin-top:0">
            <div class="lang-switch" role="group" aria-label="Language">
                <button class="btn btn-sm btn-toggle active" data-lang="en" type="button">English</button>
                <button class="btn btn-sm btn-toggle" data-lang="jp" type="button">日本語</button>
            </div>
            <label class="level-control">Skill level
                <input type="range" id="level-slider" min="1" max="10" value="1">
                <span class="level-num" id="level-value">1</span>
            </label>
        </div>
        <div class="stat-tiles" id="stat-tiles"></div>
        <div class="char-grid">
            <section>
                <h2>Stats by rarity</h2>
                <div class="table-wrap">
                    <table class="data-table"><tbody id="stats-body"></tbody></table>
                </div>
            </section>
            <section>
                <h2>Skills</h2>
                <div id="skills-list"></div>
                <h2 style="margin-top:1.75rem">Awaken</h2>
                <div id="awaken-list"></div>
            </section>
        </div>
    </div>
</main>"""
    return page_shell(
        title=f"{title} — Master of Garden DB",
        description=f"Stats and skills for {title} in The Eminence in Shadow: Master of Garden.",
        page="characters",
        prefix="../",
        body=body,
    ) + '<script src="../js/character.js"></script>\n</body>\n</html>\n'


def event_page(ev: dict) -> str:
    code = ev["code"]
    title = ev.get("title") or f"Event {code}"
    art = ev.get("image")
    art_html = (
        f'\n            <img class="detail-art" src="../{art}" alt="{title}">' if art else ""
    )
    date_html = (
        f'\n                <span class="badge badge-muted">{ev["date"]}</span>' if ev.get("date") else ""
    )
    body = f"""<main>
    <section class="detail-hero">
        <div class="container">
            <div class="title-row">
                <h1>{title}</h1>{date_html}
            </div>{art_html}
        </div>
    </section>
    <div class="container section" id="event-root" data-event-code="{code}"
         data-has-story="{str(ev.get('hasStory', False)).lower()}" data-has-jp="{str(ev.get('hasJp', False)).lower()}">
        <div class="controls-row">
            <h2 style="margin:0">Story</h2>
            <div class="lang-switch" role="group" aria-label="Language" id="event-lang" hidden>
                <button class="btn btn-sm btn-toggle active" data-lang="en" type="button">English</button>
                <button class="btn btn-sm btn-toggle" data-lang="jp" type="button">日本語</button>
            </div>
        </div>
        <div id="episodes"></div>
    </div>
</main>"""
    return page_shell(
        title=f"{title} — Master of Garden DB",
        description=f"Event story transcript for {title} in The Eminence in Shadow: Master of Garden.",
        page="events",
        prefix="../",
        body=body,
    ) + '<script src="../js/event.js"></script>\n</body>\n</html>\n'


def cmd_generate() -> None:
    characters = json.loads(CHARACTERS_INDEX.read_text(encoding="utf-8"))
    count = 0
    for group in characters["groups"]:
        for ch in group["characters"]:
            path = ROOT / "Characters" / f"{ch['code']}.html"
            path.write_text(character_page(ch, group["name"]), encoding="utf-8")
            count += 1
    print(f"Characters/: wrote {count} pages")

    events = json.loads(EVENTS_INDEX.read_text(encoding="utf-8"))
    count = 0
    for ev in events["events"]:
        path = ROOT / "events" / f"{ev['code']}.html"
        path.write_text(event_page(ev), encoding="utf-8")
        count += 1
    print(f"events/: wrote {count} pages")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in {"extract", "generate"}:
        print(__doc__)
        sys.exit(1)
    if sys.argv[1] == "extract":
        cmd_extract()
    else:
        cmd_generate()
