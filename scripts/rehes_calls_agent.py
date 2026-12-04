#!/usr/bin/env python3
"""
REHES Opportunities Agent (v1)
------------------------------
Automated weekly agent that collects higher education & science studies calls:
  1. Positions & Fellowships (CH, Europe, World)
  2. Calls for Chapters, Journal Articles & Special Issues
  3. Events, Conferences & Workshops

Zero external dependencies (Python 3 standard library only).
Runs weekly via GitHub Actions (.github/workflows/update-calls.yml) and updates
data/calls.json + data/calls.js on rehes-ch.github.io.

Designed to be easily extended with additional RSS feeds, APIs, or LLM summarisation.
"""

import datetime
import hashlib
import html
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
CALLS_JSON = ROOT / "data" / "calls.json"
CALLS_JS = ROOT / "data" / "calls.js"

# Public RSS/Atom feeds to monitor (extend this list anytime!)
FEEDS = [
    {
        "name": "jobs.ac.uk — Higher Education & Education",
        "url": "https://www.jobs.ac.uk/jobs/education/?format=rss",
        "default_category": "positions",
        "default_region": "Europe",
    },
    {
        "name": "H-Net Announcements (Education & Science)",
        "url": "https://networks.h-net.org/announcements/rss",
        "default_category": "events",
        "default_region": "World",
    },
    {
        "name": "myScience.ch — Research Jobs Switzerland",
        "url": "https://www.myscience.ch/jobs/rss",
        "default_category": "positions",
        "default_region": "CH",
    },
]

# Keywords that indicate relevance to Higher Education & Science Studies
RELEVANCE_KEYWORDS = [
    "higher education",
    "university",
    "universities",
    "hochschule",
    "hochschulforschung",
    "enseignement supérieur",
    "science policy",
    "wissenschaftsforschung",
    "science studies",
    "scientometrics",
    "research evaluation",
    "academic career",
    "open science",
    "erasmus",
    "doctoral education",
    "education policy",
]

SWISS_MARKERS = [
    "switzerland", "swiss", "zurich", "zürich", "geneva", "genève",
    "lausanne", "bern", "basel", "lugano", "eth ", "epfl", "uzh",
    "usi", "fhnw", "zhaw", "hslu", "snsf", "snf", "ch-",
]

EUROPE_MARKERS = [
    "europe", "european", "germany", "france", "italy", "austria",
    "netherlands", "uk", "united kingdom", "london", "oxford", "berlin",
    "vienna", "milan", "spain", "belgium", "sweden", "norway", "finland",
    "denmark", "ireland", "portugal", "hungary", "msca", "horizon",
]


def clean_text(raw: str) -> str:
    if not raw:
        return ""
    text = re.sub(r"<[^>]+>", " ", html.unescape(raw))
    return re.sub(r"\s+", " ", text).strip()


def is_relevant(title: str, summary: str) -> bool:
    blob = f"{title} {summary}".lower()
    return any(k in blob for k in RELEVANCE_KEYWORDS)


def classify_category(title: str, summary: str, default_cat: str) -> str:
    blob = f"{title} {summary}".lower()
    if any(w in blob for w in ["call for chapters", "call for papers", "special issue", "edited volume", "journal article", "manuscript"]):
        return "publications"
    if any(w in blob for w in ["conference", "workshop", "symposium", "seminar", "summer school", "forum", "colloquium", "call for abstracts"]):
        return "events"
    if any(w in blob for w in ["postdoc", "phd", "professor", "lecturer", "fellowship", "researcher", "vacancy", "position", "chair"]):
        return "positions"
    return default_cat


def classify_region(title: str, summary: str, default_region: str) -> str:
    blob = f"{title} {summary}".lower()
    if any(m in blob for m in SWISS_MARKERS):
        return "CH"
    if any(m in blob for m in EUROPE_MARKERS):
        return "Europe"
    return default_region


def extract_deadline(text: str) -> str:
    # Look for ISO YYYY-MM-DD first
    m_iso = re.search(r"\b(202[6-9]-\d{2}-\d{2})\b", text)
    if m_iso:
        return m_iso.group(1)
    # Default 45 days ahead if rolling/unspecified
    return (datetime.date.today() + datetime.timedelta(days=45)).isoformat()


def fetch_feed(feed: dict) -> list:
    items = []
    try:
        req = urllib.request.Request(
            feed["url"],
            headers={"User-Agent": "REHES-Opportunities-Agent/1.0 (+https://rehes-ch.github.io/)"},
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
    except Exception as exc:
        print(f"[warn] Skipping feed {feed['name']}: {exc}")
        return items

    for node in root.findall(".//item")[:40]:
        title = clean_text(node.findtext("title") or "")
        link = clean_text(node.findtext("link") or "")
        desc = clean_text(node.findtext("description") or "")
        if not title or not link or not is_relevant(title, desc):
            continue

        cat = classify_category(title, desc, feed["default_category"])
        reg = classify_region(title, desc, feed["default_region"])
        deadline = extract_deadline(f"{title} {desc}")
        item_id = "auto-" + hashlib.sha1(link.encode("utf-8")).hexdigest()[:10]

        items.append({
            "id": item_id,
            "category": cat,
            "region": reg,
            "title": title[:160],
            "organization": feed["name"].split("—")[0].strip(),
            "location": "Switzerland" if reg == "CH" else ("Europe" if reg == "Europe" else "International"),
            "deadline": deadline,
            "deadlineLabel": f"Check source ({deadline})",
            "summary": (desc[:220] + "...") if len(desc) > 220 else desc,
            "url": link,
            "tags": ["Auto-discovered", reg],
            "curated": False,
        })
    return items


def main() -> None:
    today = datetime.date.today().isoformat()

    if CALLS_JSON.exists():
        data = json.loads(CALLS_JSON.read_text(encoding="utf-8"))
    else:
        data = {"lastUpdated": today, "agentStatus": "Active", "items": []}

    # Keep non-expired curated entries
    kept = []
    seen_urls = set()
    for item in data.get("items", []):
        dl = item.get("deadline") or "2099-12-31"
        if dl >= today:
            kept.append(item)
            seen_urls.add(item.get("url"))

    # Fetch fresh items from public feeds
    added = 0
    for feed in FEEDS:
        for item in fetch_feed(feed):
            if item["url"] not in seen_urls and item["deadline"] >= today:
                kept.append(item)
                seen_urls.add(item["url"])
                added += 1

    # Sort by soonest deadline first
    kept.sort(key=lambda x: x.get("deadline") or "2099-12-31")

    output = {
        "lastUpdated": today,
        "agentStatus": f"Active · Updated {today} (Mondays 07:00 CET)",
        "items": kept,
    }

    CALLS_JSON.write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    CALLS_JS.write_text(
        "// Auto-generated from data/calls.json by scripts/rehes_calls_agent.py\n"
        + "window.REHES_CALLS = "
        + json.dumps(output, indent=2, ensure_ascii=False)
        + ";\n",
        encoding="utf-8",
    )
    print(f"[ok] REHES Agent finished: {len(kept)} active calls ({added} newly discovered).")


if __name__ == "__main__":
    main()
