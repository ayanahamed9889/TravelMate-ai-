"""Itinerary + chat via Gemini (google-genai SDK) with model fallbacks and a demo mode.

Demo mode (no API key / FORCE_DEMO_MODE=true / LLM_PROVIDER=mock) returns clearly
labelled sample data, so the whole app stays usable without any key.
"""
import json
import httpx
import logging
import time

from app.config import settings
from app.services.itinerary_utils import inject_famous_places, normalize_itinerary
from app.services.place_service import famous_places
from app.services.trip_costs import enrich_itinerary
from app.services.travel_service import getting_there, resolve_place
from app.utils.demo_data import get_demo_chat_reply, get_demo_itinerary
from app.utils.helpers import days_between

log = logging.getLogger("travelmate.ai")

MAX_AI_DAYS = 14   # keeps the JSON answer small enough to be reliable

try:
    from google import genai
except ImportError:  # app still runs in demo mode
    genai = None

clients: list = []          # [(label, genai.Client)] tried in order
client = None
if genai and settings.gemini_api_key and not settings.demo_mode:
    _key = settings.gemini_api_key.strip().strip('"').strip("'")
    _mode = (settings.gemini_backend or "auto").lower()
    _order = {"studio": ["ai-studio"], "vertex": ["vertex"]}.get(_mode, ["ai-studio", "vertex"])
    for _label in _order:
        try:
            _kw = {"api_key": _key, "http_options": {"timeout": settings.llm_timeout_seconds * 1000}}
            if _label == "vertex":
                _kw["vertexai"] = True
            clients.append((_label, genai.Client(**_kw)))
        except Exception as e:  # noqa: BLE001
            log.error("Gemini %s client init failed: %s", _label, type(e).__name__)
    if clients:
        client = clients[0][1]
        log.info("Gemini ready (%s) | primary model: %s", ", ".join(l for l, _ in clients), settings.llm_model)

working_backend = ""

# Tried in order; unknown models (404) are skipped automatically.
FALLBACK_MODELS = list(dict.fromkeys([
    settings.llm_model,
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-2.5-flash",
    "gemini-flash-latest",
]))


_GROQ_ON = bool(settings.groq_api_key.strip()) and not settings.force_demo_mode and settings.llm_provider.lower() != "mock"
if client is None and _GROQ_ON:
    client = "groq"            # truthy marker: AI is available through the Groq backup only
    log.info("Groq ready | model: %s", settings.groq_model)


def is_demo() -> bool:
    return client is None


last_model_used = ""


def _clean_error(err) -> str:
    """Short, key-free reason that is safe to show in the UI."""
    text = " ".join(str(err).split())
    for secret in (settings.gemini_api_key, settings.groq_api_key):
        if secret and secret.strip():
            text = text.replace(secret.strip(), "***")
    return text[:240]


SYSTEM_PROMPT = """You are TravelMate AI, an expert travel planner for travellers from India who may go ANYWHERE in the world.

Return ONLY valid JSON (no markdown, no code fences) in exactly this shape:

{
  "trip_title": "string",
  "destination": "string",
  "duration_days": 3,
  "currency": "INR",
  "days": [{
    "day_number": 1,
    "date": "YYYY-MM-DD",
    "theme": "string",
    "activities": [{
      "name": "string",
      "description": "string",
      "location": "string",
      "category": "Food|Culture|History|Nature|Adventure|Shopping|Relaxation|Transit|Stay|Experience",
      "slot": "morning|afternoon|evening",
      "start_time": "HH:MM",
      "duration_minutes": 90,
      "estimated_cost_inr": 500,
      "notes": "string",
      "travel": {
        "mode": "Walk|Auto|Cab|Metro|Bus|Train|Ferry (Cab = taxi / Uber; Metro = metro, tram, subway)",
        "distance_km": 4.5,
        "duration_minutes": 20,
        "cost_inr": 180
      }
    }]
  }],
  "suggestions": {
    "summary": "2 sentences: what makes this trip special and how the money is best spent",
    "best_areas_to_stay": ["Area name - why it suits this group (max 3)"],
    "hotel_picks": [{"name": "real, well-known hotel/guesthouse", "area": "string", "price_per_night_inr": 4500, "why": "string"}],
    "money_saving": ["specific tip for THIS destination (max 5)"],
    "food": ["must-try dishes / areas (max 4)"],
    "transport": ["local transport tips, passes, apps (max 3)"],
    "safety": ["scams, safety, etiquette (max 3)"],
    "packing": ["weather-specific packing tips (max 4)"],
    "hidden_gems": ["lesser-known real places worth a detour (max 3)"],
    "best_time": "best months to visit and why"
  },
  "assumptions": ["string"],
  "warnings": ["string"]
}

RULES:
- The hotel/stay cost and the flight / home-to-destination cost are calculated separately by the app: do NOT add them
  to any activity. Activities with category "Stay" (check-in / check-out) must have estimated_cost_inr 0
- "hotel_picks": 2-3 real, well-known places that fit the budget tier (price_per_night_inr = one room, INR);
  they are suggestions only, so never invent a hotel you are not sure exists - leave the list empty instead
- ALL costs are plain integers in INR for the WHOLE group (not per person)
- "travel" = how the group gets TO that activity from the previous one (for the first activity of a day: from the hotel).
  Give a realistic mode, distance_km, duration_minutes and cost_inr for the whole group (e.g. 2 autos for 5 people)
  using typical LOCAL fares of that city converted to INR (e.g. India: auto ~Rs 20-25/km; Europe/USA/Japan taxis cost
  5-10x more; use the city's real metro/tram/bus where it exists); Walk costs 0
- Use well-known, real places of the destination city/country and local food; convert all prices to INR at current approximate rates
- If the destination is outside India, add a warning about visa/passport requirements for an Indian passport holder
- Create exactly the requested number of days
- 3-5 activities per day, in time order, no overlaps, realistic travel time between them
- Respect the budget tier and the traveller preferences
- Put real, well-known places only; use "warnings" for seasonal or safety notes
- FAMOUS PLACES FIRST: every sightseeing activity must be a real, famous landmark / attraction of the destination
  (use the "famous places" list in the request when it is given). Use the place's exact, well-known name as the
  activity "name" (e.g. "Hawa Mahal", "Eiffel Tower", not "Visit a palace") so a photo can be found for it.
  At least 2 famous sights per full day, grouped by neighbourhood to avoid zig-zagging. Mention 1-2 nearby places
  worth adding in "notes"
- ONLY JSON
"""


def _build_prompt(trip, num_days: int, place=None, famous=None) -> str:
    prefs = ", ".join(trip.preferences or []) or "general sightseeing"
    country = (place or {}).get("country") or "unknown"
    return f"""Plan a trip with these details:
Destination: {trip.destination} (country: {country})
Travelling from: {trip.departure or 'not specified'}
Dates: {trip.start_date or 'flexible'} to {trip.end_date or 'flexible'}
Number of days: {num_days}
Travellers: {trip.travelers} ({trip.trip_type})
Preferences: {prefs}
Accommodation: {trip.accommodation}
Main transport: {trip.transport}
Total budget: INR {int(trip.budget or 0)} ({trip.budget_tier} tier)

{_famous_block(famous)}
Return the JSON itinerary with exactly {num_days} days and INR costs only."""


def _famous_block(famous) -> str:
    if not famous:
        return ""
    names = "; ".join(p["name"] for p in famous[:12])
    return f"Famous places of this destination (most visited first - build the days around these): {names}\n"


def _safe_famous(destination: str):
    try:
        return famous_places(destination, 12)
    except Exception as e:  # noqa: BLE001
        log.warning("famous_places skipped: %s", type(e).__name__)
        return []


def _extract_json(text: str) -> dict:
    text = (text or "").strip()
    if text.startswith("```"):
        text = text.split("```", 2)[1]
        if text.startswith("json"):
            text = text[4:]
        text = text.rsplit("```", 1)[0]
    start, end = text.find("{"), text.rfind("}")
    if start >= 0 and end > start:
        text = text[start:end + 1]
    return json.loads(text)


def _is_fatal(err: str) -> bool:
    """Errors that will not go away by trying another model."""
    e = err.upper()
    return any(k in e for k in ("API_KEY_INVALID", "UNAUTHENTICATED", "PERMISSION_DENIED", "API KEY NOT VALID"))


def _gemini_text(contents, *, system: str, json_mode: bool, temperature: float = 0.7) -> str:
    config = {"temperature": temperature, "system_instruction": system}
    if json_mode:
        config["response_mime_type"] = "application/json"

    global last_model_used, working_backend
    last_error = "unknown"
    auth_failures = 0
    # remember the backend that worked last time and try it first
    ordered = sorted(clients, key=lambda c: c[0] != working_backend)
    for label, cl in ordered:
        fatal = False
        for model_name in FALLBACK_MODELS:
            for attempt in range(2):
                try:
                    log.info("Trying %s via %s (attempt %d)", model_name, label, attempt + 1)
                    response = cl.models.generate_content(model=model_name, contents=contents, config=config)
                    text = (response.text or "").strip()
                    if not text:
                        raise RuntimeError("empty response")
                    last_model_used, working_backend = model_name, label
                    return text
                except Exception as e:  # noqa: BLE001
                    last_error = f"[{label}] {e}"
                    log.warning("%s via %s failed: %s", model_name, label, _clean_error(e)[:160])
                    if _is_fatal(str(e)):
                        fatal = True
                        break
                    if ("503" in str(e) or "UNAVAILABLE" in str(e)) and attempt == 0:
                        time.sleep(2)
                        continue
                    break  # 404 / 429 / other -> next model
            if fatal:
                break
        if fatal:
            auth_failures += 1
            continue                      # this backend rejected the key -> try the other one
    if auth_failures and auth_failures == len(clients):
        raise RuntimeError("Gemini API key is invalid or has no access (tried: "
                           + ", ".join(l for l, _ in clients) + "). " + _clean_error(last_error)[:160])
    raise RuntimeError(f"All Gemini models failed. Last error: {_clean_error(last_error)[:200]}")


# llama-3.3-70b-versatile and llama-3.1-8b-instant were shut down by Groq on 2026-08-16.
_GROQ_PREFERRED = [settings.groq_model, "openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.6-27b"]
_GROQ_SKIP = ("whisper", "guard", "tts", "orpheus", "safeguard", "compound", "embed", "playai")
_groq_models_cache: tuple[list[str], float] = ([], 0.0)


def _groq_candidates(headers: dict) -> list[str]:
    """Models to try, in order: preferred ones that Groq really offers, then any other chat model it lists."""
    global _groq_models_cache
    cached, ts = _groq_models_cache
    if cached and time.time() - ts < 3600:
        return cached
    preferred = list(dict.fromkeys(m.strip() for m in _GROQ_PREFERRED if m and m.strip()))
    try:
        r = httpx.get("https://api.groq.com/openai/v1/models", headers=headers, timeout=15)
        if r.status_code in (401, 403):
            raise RuntimeError(f"Groq API key is invalid or has no access ({r.status_code})")
        if r.status_code == 200:
            available = [m.get("id", "") for m in r.json().get("data", []) if m.get("active", True)]
            chat = [m for m in available if m and not any(k in m.lower() for k in _GROQ_SKIP)]
            ordered = [m for m in preferred if m in chat] + [m for m in chat if m not in preferred]
            if ordered:
                _groq_models_cache = (ordered[:5], time.time())
                return _groq_models_cache[0]
    except RuntimeError:
        raise
    except Exception as e:  # noqa: BLE001
        log.warning("Could not list Groq models: %s", type(e).__name__)
    return preferred


def _groq_text(contents, *, system: str, json_mode: bool, temperature: float = 0.7) -> str:
    """Backup AI: Groq's free OpenAI-compatible API (used when Gemini is missing / rejected)."""
    global last_model_used, working_backend
    if isinstance(contents, str):
        msgs = [{"role": "user", "content": contents}]
    else:
        msgs = []
        for m in contents:
            text = "".join(p.get("text", "") for p in m.get("parts", []))
            msgs.append({"role": "assistant" if m.get("role") == "model" else "user", "content": text})
    sys_msg = system + ("\n\nRespond with one valid JSON object only - no markdown, no commentary." if json_mode else "")
    headers = {"Authorization": f"Bearer {settings.groq_api_key.strip()}"}
    errors: list[str] = []
    for model_name in _groq_candidates(headers):
        body = {"model": model_name, "messages": [{"role": "system", "content": sys_msg}] + msgs,
                "temperature": temperature, "max_tokens": 8000}
        if model_name.startswith("openai/gpt-oss"):
            body["reasoning_effort"] = "low"          # keep the answer budget for the itinerary JSON
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        try:
            log.info("Trying %s via groq", model_name)
            r = httpx.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=body,
                           timeout=settings.llm_timeout_seconds)
            if r.status_code in (401, 403):
                raise RuntimeError(f"Groq API key is invalid or has no access ({r.status_code})")
            if r.status_code != 200:
                errors.append(f"{model_name}: {r.status_code} {' '.join(r.text.split())[:110]}")
                _groq_models_cache = ([], 0.0)         # re-read the model list next time
                continue                                # removed / rate limited / bad request -> next model
            text = (r.json()["choices"][0]["message"]["content"] or "").strip()
            if not text:
                errors.append(f"{model_name}: empty response")
                continue
            last_model_used, working_backend = model_name, "groq"
            return text
        except RuntimeError:
            raise
        except Exception as e:  # noqa: BLE001
            errors.append(f"{model_name}: request failed ({type(e).__name__})")
    raise RuntimeError("Groq failed - " + " | ".join(errors)[:400])


_gemini_dead_until = 0.0


def _generate_text(contents, *, system: str, json_mode: bool, temperature: float = 0.7) -> str:
    """Gemini first; if it fails (bad key, no access, quota...) the Groq backup is used when a key is set."""
    global _gemini_dead_until
    errors: list[str] = []
    if clients and time.time() >= _gemini_dead_until:
        try:
            return _gemini_text(contents, system=system, json_mode=json_mode, temperature=temperature)
        except Exception as e:  # noqa: BLE001
            errors.append(str(e))
            if _GROQ_ON and (_is_fatal(str(e)) or "invalid or has no access" in str(e)):
                _gemini_dead_until = time.time() + 600       # don't wait for Gemini again for 10 min
    if _GROQ_ON:
        try:
            return _groq_text(contents, system=system, json_mode=json_mode, temperature=temperature)
        except Exception as e:  # noqa: BLE001
            errors.append(str(e))
    if not errors:
        raise RuntimeError("No AI provider is available")
    raise RuntimeError(" | ".join(errors))


def _with_getting_there(data: dict, trip, place=None) -> dict:
    try:
        data["getting_there"] = getting_there(trip.departure, trip.destination, trip.transport, trip.travelers,
                                              (place or {}).get("index", 1.0))
    except Exception as e:  # noqa: BLE001
        log.warning("getting_there skipped: %s", e)
        data["getting_there"] = None
    return data


def generate_itinerary(trip) -> dict:
    place = _safe_place(trip.destination)
    data = _generate_itinerary(trip, place)
    data = _with_getting_there(data, trip, place)
    # hotel / stay estimate, AI + rule-based suggestions (never double-counts the stay)
    return enrich_itinerary(data, trip, index=place.get("index", 1.0),
                            country=place.get("country", ""), cc=place.get("cc", ""))


def _safe_place(destination: str) -> dict:
    try:
        return resolve_place(destination)
    except Exception as e:  # noqa: BLE001
        log.warning("resolve_place failed: %s", e)
        return {"country": "", "cc": "", "index": 3.0}


def _generate_itinerary(trip, place=None) -> dict:
    """Always returns a valid itinerary dict (AI, or a labelled sample if AI is unavailable)."""
    total_days = days_between(trip.start_date, trip.end_date)
    num_days = min(total_days, MAX_AI_DAYS)
    extra_warning = (f"Itinerary covers the first {MAX_AI_DAYS} of {total_days} days."
                     if total_days > MAX_AI_DAYS else None)

    place = place or {"country": "", "cc": "IN", "index": 1.0}
    index = place.get("index", 1.0)
    international = bool(place.get("cc")) and place.get("cc") != "IN"

    famous = _safe_famous(trip.destination)

    def demo(note=None):
        data = get_demo_itinerary(
            trip.destination, num_days, start_date=trip.start_date,
            travelers=trip.travelers, budget_tier=trip.budget_tier,
            price_index=index, international=international,
            **({"note": note} if note else {}),
        )
        if extra_warning:
            data["warnings"].append(extra_warning)
        return inject_famous_places(data, famous, trip.destination)

    if client is None:
        return demo()

    try:
        raw = _generate_text(_build_prompt(trip, num_days, place, famous), system=SYSTEM_PROMPT, json_mode=True)
        data = normalize_itinerary(_extract_json(raw), destination=trip.destination,
                                   start_date=trip.start_date, num_days=num_days,
                                   travelers=trip.travelers, tier=trip.budget_tier,
                                   price_index=index)
        if not data["days"] or not any(d["activities"] for d in data["days"]):
            raise ValueError("AI returned an empty itinerary")
    except Exception as e:  # noqa: BLE001
        reason = _clean_error(e)
        log.error("Live itinerary failed, using sample data: %s", reason)
        data = demo("The AI service was unavailable, so this is a sample itinerary. "
                    "Use Re-Optimize to try again.")
        data["ai_error"] = reason
        return data

    data["source"] = "ai"
    if extra_warning:
        data["warnings"].append(extra_warning)
    return data


CHAT_SYSTEM = (
    "You are TravelMate AI, a helpful travel assistant for travellers from India going anywhere in the world. "
    "Quote prices in INR (Rs). Mention visa/entry rules for Indian passport holders when relevant. Be concise and practical. Never invent live prices, "
    "opening hours or availability - say they should be checked."
)


def chat_reply(message: str, history=None, trip_context=None) -> tuple[str, bool]:
    """Returns (reply_text, is_demo)."""
    if client is None:
        return get_demo_chat_reply(message), True

    contents = []
    for m in (history or [])[-10:]:
        if not isinstance(m, dict):
            continue
        text = str(m.get("content", "")).strip()
        if not text:
            continue
        role = "user" if m.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": text[:2000]}]})

    context = ""
    if trip_context:
        context = f"\n\n[Trip context: {json.dumps(trip_context, default=str)[:1000]}]"
    contents.append({"role": "user", "parts": [{"text": message + context}]})

    # Gemini needs the first turn to be from the user
    while contents and contents[0]["role"] != "user":
        contents.pop(0)

    return _generate_text(contents, system=CHAT_SYSTEM, json_mode=False), False


def diagnose() -> dict:
    """Tiny live call used by /api/health/ai so the real error is visible (Gemini and Groq tested separately)."""
    out: dict = {"ok": False, "gemini": None, "groq": None}
    if clients:
        try:
            reply = _gemini_text("Reply with the single word OK.", system="Connection test.", json_mode=False, temperature=0)
            out["gemini"] = {"ok": True, "model": last_model_used, "backend": working_backend, "reply": reply[:40]}
        except Exception as e:  # noqa: BLE001
            out["gemini"] = {"ok": False, "error": _clean_error(e), "backends_tried": [l for l, _ in clients],
                             "key_prefix": settings.gemini_api_key.strip()[:3] + "...",
                             "key_length": len(settings.gemini_api_key.strip())}
    else:
        out["gemini"] = {"ok": False, "error": "No Gemini key set (or demo mode forced)" if not settings.gemini_api_key
                         else "Demo mode is forced (FORCE_DEMO_MODE / LLM_PROVIDER=mock) or google-genai is not installed"}
    if _GROQ_ON:
        try:
            reply = _groq_text("Reply with the single word OK.", system="Connection test.", json_mode=False, temperature=0)
            out["groq"] = {"ok": True, "model": last_model_used, "reply": reply[:40]}
        except Exception as e:  # noqa: BLE001
            out["groq"] = {"ok": False, "error": _clean_error(e)}
    else:
        out["groq"] = {"ok": False, "error": "No GROQ_API_KEY set"}

    g, q = out["gemini"], out["groq"]
    out["ok"] = bool(g["ok"] or q["ok"])
    out["provider"] = "gemini" if g["ok"] else ("groq" if q["ok"] else None)
    out["model"] = (g.get("model") if g["ok"] else q.get("model")) if out["ok"] else None
    if not out["ok"]:
        out["error"] = g.get("error") if clients else (q.get("error") or g.get("error"))
    if _GROQ_ON and not g["ok"] and q["ok"]:
        out["note"] = "Gemini is not working, but the Groq backup is - AI itineraries will use Groq."
    return out