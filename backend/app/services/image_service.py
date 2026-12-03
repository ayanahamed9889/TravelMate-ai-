"""Photos for destinations, attractions and hotels.

Sources (no key needed for the first):
  1. Wikipedia / Wikimedia Commons - main photo of the best-matching article (CC-licensed)
  2. Pexels - only for hotels, only when PEXELS_API_KEY is set (free key)
Results are cached in memory. A photo is only returned when the article title really
matches what was asked for, so a "Hawa Mahal" card never shows an unrelated picture.
"""
import logging
import re
import time
import zlib

import httpx

from app.config import settings

log = logging.getLogger("travelmate.images")

HEADERS = {"User-Agent": "TravelMateAI/1.1 (student project; image lookup)"}
WIKI_API = "https://en.wikipedia.org/w/api.php"

_CACHE: dict[str, tuple[dict, float]] = {}
_TTL_HIT = 7 * 24 * 3600
_TTL_MISS = 3600

# words that do not identify a place on their own
_STOP = {
    "the", "and", "of", "in", "at", "to", "for", "with", "a", "an", "old", "new", "city", "town",
    "visit", "tour", "walk", "trip", "local", "morning", "evening", "sunset", "sunrise", "view",
    "viewpoint", "hotel", "resort", "inn", "stay", "guest", "house", "palace", "fort", "temple",
    "museum", "market", "park", "lake", "garden", "gardens", "road", "street", "india", "indian",
}
_BAD_IMAGE = re.compile(r"(flag_of|coat_of_arms|locator|location_map|_map[_.]|seal_of|logo|emblem|\.svg)", re.I)


def _tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", (text or "").lower()) if len(t) >= 3}


def _relevant(title: str, query: str, exclude: str = "") -> bool:
    """The article title must share a distinctive word with the query."""
    wanted = _tokens(query) - _tokens(exclude) - _STOP
    if not wanted:                       # query only had generic words -> use plain overlap
        wanted = _tokens(query) - _tokens(exclude)
    return bool(wanted & _tokens(title))


def _wiki_image(query: str, exclude: str = "") -> dict | None:
    params = {
        "action": "query", "generator": "search", "gsrsearch": query, "gsrlimit": 4,
        "prop": "pageimages", "piprop": "thumbnail", "pithumbsize": 900, "pilimit": 4,
        "redirects": 1, "format": "json",
    }
    with httpx.Client(timeout=8, headers=HEADERS) as c:
        r = c.get(WIKI_API, params=params)
        r.raise_for_status()
        pages = (r.json().get("query") or {}).get("pages") or {}
    for page in sorted(pages.values(), key=lambda p: p.get("index", 99)):
        url = (page.get("thumbnail") or {}).get("source")
        if url and not _BAD_IMAGE.search(url) and _relevant(page.get("title", ""), query, exclude):
            return {"url": url, "source": "wikipedia", "credit": f"Wikipedia: {page.get('title')}", "generic": False,
                    "title": page.get("title")}
    return None


def _pexels_image(query: str, pick: str) -> dict | None:
    if not settings.pexels_api_key:
        return None
    with httpx.Client(timeout=8, headers={"Authorization": settings.pexels_api_key, **HEADERS}) as c:
        r = c.get("https://api.pexels.com/v1/search",
                  params={"query": query, "per_page": 15, "orientation": "landscape"})
        r.raise_for_status()
        photos = r.json().get("photos") or []
    if not photos:
        return None
    ph = photos[zlib.crc32(pick.encode()) % len(photos)]     # different hotels -> different photos
    return {"url": (ph.get("src") or {}).get("large"), "source": "pexels",
            "credit": f"Photo: {ph.get('photographer', 'Pexels')} / Pexels", "generic": True}


_BAD_COMMONS = re.compile(
    r"(map|flag|logo|seal|coat|emblem|diagram|plan|poster|stamp|chart|locator|panorama_of_the_|"
    r"interior|inside|crest|signature|portrait|statue_of|banknote|coin)", re.I)


def _pexels_gallery(query: str, count: int) -> list[dict]:
    if not settings.pexels_api_key:
        return []
    with httpx.Client(timeout=8, headers={"Authorization": settings.pexels_api_key, **HEADERS}) as c:
        r = c.get("https://api.pexels.com/v1/search",
                  params={"query": query, "per_page": max(count * 2, 8), "orientation": "landscape"})
        r.raise_for_status()
        photos = r.json().get("photos") or []
    out = []
    for ph in photos:
        src = ph.get("src") or {}
        url = src.get("landscape") or src.get("large2x") or src.get("large")
        if url:
            out.append({"url": url, "source": "pexels", "generic": False,
                        "credit": f"Photo: {ph.get('photographer', 'Pexels')} / Pexels"})
        if len(out) >= count:
            break
    return out


def _commons_gallery(query: str, count: int, must: str | None = None) -> list[dict]:
    """Real landscape photos from Wikimedia Commons (free, no key)."""
    params = {
        "action": "query", "generator": "search", "gsrsearch": f"{query} landmark", "gsrnamespace": 6,
        "gsrlimit": 30, "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
        "iiurlwidth": 1400, "format": "json",
    }
    with httpx.Client(timeout=10, headers=HEADERS) as c:
        r = c.get("https://commons.wikimedia.org/w/api.php", params=params)
        r.raise_for_status()
        pages = (r.json().get("query") or {}).get("pages") or {}
    out = []
    for page in sorted(pages.values(), key=lambda p_: p_.get("index", 99)):
        info = (page.get("imageinfo") or [{}])[0]
        title = page.get("title", "")
        w, h = info.get("width") or 0, info.get("height") or 0
        if info.get("mime") != "image/jpeg" or w < 1200 or w < h * 1.2:
            continue
        if _BAD_COMMONS.search(title) or not (_tokens(must or query) & _tokens(title)):
            continue
        url = info.get("thumburl") or info.get("url")
        if url:
            out.append({"url": url, "source": "commons", "generic": False,
                        "credit": f"Wikimedia Commons: {title.replace('File:', '')[:80]}"})
        if len(out) >= count:
            break
    return out


def _wiki_article_images(title: str, count: int) -> list[dict]:
    """Photos that are actually used inside the Wikipedia article of the place (very relevant)."""
    params = {
        "action": "query", "generator": "images", "titles": title, "gimlimit": 40,
        "prop": "imageinfo", "iiprop": "url|mime|size", "iiurlwidth": 1400, "format": "json",
    }
    with httpx.Client(timeout=10, headers=HEADERS) as c:
        r = c.get(WIKI_API, params=params)
        r.raise_for_status()
        pages = (r.json().get("query") or {}).get("pages") or {}
    out = []
    for page in sorted(pages.values(), key=lambda p_: p_.get("index", 99)):
        info = (page.get("imageinfo") or [{}])[0]
        t = page.get("title", "")
        w, h = info.get("width") or 0, info.get("height") or 0
        if info.get("mime") != "image/jpeg" or w < 900 or w < h * 0.7:
            continue
        if _BAD_COMMONS.search(t) or _BAD_IMAGE.search(t):
            continue
        url = info.get("thumburl") or info.get("url")
        if url:
            out.append({"url": url, "source": "wikipedia", "generic": False, "credit": f"Wikipedia: {title}"})
        if len(out) >= count:
            break
    return out


def find_gallery(q: str, count: int = 5, city: str = "") -> list[dict]:
    """Several real photos for a banner / slider.

    Destination (city="")  -> Pexels + Wikimedia Commons.
    Specific place (city="Jaipur", q="Hawa Mahal") -> the place's own Wikipedia photos first, then
    Commons / Pexels searches for "<place> <city>".
    """
    q, city = (q or "").strip(), (city or "").strip()
    count = max(1, min(int(count or 5), 8))
    key = f"gallery|{q.lower()}|{city.lower()}|{count}"
    hit = _CACHE.get(key)
    if hit and time.time() - hit[1] < (_TTL_HIT if hit[0].get("items") else _TTL_MISS):
        return hit[0]["items"]

    items: list[dict] = []

    def add(batch):
        for it in batch:
            if it.get("url") and all(it["url"] != x["url"] for x in items):
                items.append(it)

    search = f"{q} {city}".strip()
    must = " ".join((_tokens(q) - _STOP) or _tokens(q)) if city else None

    if city:                                            # a specific place: start with its own article
        try:
            one = _wiki_image(q, exclude=city) or _wiki_image(search, exclude=city)
            if one:
                add([one])
                if len(items) < count and one.get("title"):
                    add(_wiki_article_images(one["title"], count))
        except Exception as e:  # noqa: BLE001
            log.warning("wiki gallery failed for %r: %s", search, type(e).__name__)

    steps = [
        (_pexels_gallery, (search if city else f"{q} travel", count)),
        (_commons_gallery, (search, count, must) if must else (search, count)),
    ]
    for fn, args in steps:
        if len(items) >= count:
            break
        try:
            add(fn(*args))
        except Exception as e:  # noqa: BLE001
            log.warning("gallery %s failed for %r: %s", fn.__name__, search, type(e).__name__)

    if not items and not city:                          # last resort for a destination
        try:
            one = _wiki_image(q)
            if one:
                add([one])
        except Exception:  # noqa: BLE001
            pass

    items = items[:count]
    _CACHE[key] = ({"items": items}, time.time())
    return items


def _lookup(q: str, kind: str, exclude: str, city: str) -> dict | None:
    if kind == "hotel":
        found = _wiki_image(f"{q} {city}".strip(), exclude=city)       # real hotel with its own article
        if not found:
            found = _pexels_image(f"hotel room {city}".strip(), q)
        if not found and city:
            found = _wiki_image(city)
            if found:
                found["generic"] = True                                  # city photo, not this hotel
        return found
    if kind == "city":
        # big landscape banner: Pexels when a key is set (usually nicer), else Wikipedia / Commons
        try:
            ph = _pexels_gallery(f"{q} travel", 1)
            if ph:
                return ph[0]
        except Exception:  # noqa: BLE001
            pass
        return _wiki_image(q, exclude=exclude) or next(iter(_commons_gallery(q, 1)), None)
    # place / attraction: exact article -> article with the city name -> Commons photo -> Pexels
    found = _wiki_image(q, exclude=exclude)
    if found:
        return found
    ctx = (exclude or city or "").strip()
    if ctx:
        found = _wiki_image(f"{q} {ctx}", exclude=ctx)
        if found:
            return found
        must = " ".join((_tokens(q) - _STOP) or _tokens(q))
        try:
            commons = _commons_gallery(f"{q} {ctx}", 1, must=must) if must else []
            if commons:
                return commons[0]
        except Exception:  # noqa: BLE001
            pass
        try:
            ph = _pexels_gallery(f"{q} {ctx}", 1)
            if ph:
                ph[0]["generic"] = True
                return ph[0]
        except Exception:  # noqa: BLE001
            pass
    return None


def find_image(q: str, kind: str = "place", exclude: str = "", city: str = "") -> dict:
    q, city = (q or "").strip(), (city or "").strip()
    key = f"{kind}|{q.lower()}|{exclude.lower()}|{city.lower()}"
    hit = _CACHE.get(key)
    if hit and time.time() - hit[1] < (_TTL_HIT if hit[0].get("url") else _TTL_MISS):
        return hit[0]
    try:
        result = _lookup(q, kind, exclude, city)
    except Exception as e:  # noqa: BLE001
        log.warning("image lookup failed for %r: %s", q, type(e).__name__)
        return {"url": None, "source": None, "credit": "", "generic": False}   # not cached: may be a blip
    result = result or {"url": None, "source": None, "credit": "", "generic": False}
    _CACHE[key] = (result, time.time())
    return result
