"""Logique météo (stdlib seule, sans FastMCP) : partagée par le MCP (server.py) et par la Gateway du Dashboard,
qui l'appelle directement dans son processus (la tuile météo reste instantanée : aucun sous-processus à lancer)."""
import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

GEO = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST = "https://api.open-meteo.com/v1/forecast"
TIMEOUT = 20
UNITS = {"celsius": ("celsius", "kmh", "°C", "km/h"), "fahrenheit": ("fahrenheit", "mph", "°F", "mph")}

def _get(url: str, params: dict) -> Any:
    req = urllib.request.Request(f"{url}?{urllib.parse.urlencode(params)}", headers={"User-Agent": "mcp-one4all-meteo", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Open-Meteo a répondu HTTP {e.code}") from e
    except urllib.error.URLError as e:
        raise RuntimeError(f"Open-Meteo injoignable : {e.reason}") from e


def icon_of(code: int, is_day: bool = True) -> str:
    """Code WMO -> clé d'icône (l'interface choisit l'image et traduit le libellé)."""
    if code == 0:
        return "clear-day" if is_day else "clear-night"
    if code in (1, 2):
        return "partly-day" if is_day else "partly-night"
    if code == 3:
        return "cloudy"
    if code in (45, 48):
        return "fog"
    if code in (51, 53, 55, 56, 57):
        return "drizzle"
    if code in (61, 63, 65, 66, 67, 80, 81, 82):
        return "rain"
    if code in (71, 73, 75, 77, 85, 86):
        return "snow"
    if code in (95, 96, 99):
        return "thunder"
    return "cloudy"


def search_city(query: str, count: int = 5) -> list[dict[str, Any]]:
    """Search cities by name (any language). Returns name, country, region, latitude, longitude, timezone."""
    q = query.strip()
    if len(q) < 2:
        raise ValueError("query must have at least 2 characters.")
    data = _get(GEO, {"name": q, "count": max(1, min(int(count), 10)), "language": "fr", "format": "json"})
    return [{"name": r.get("name"), "country": r.get("country") or r.get("country_code") or "", "region": r.get("admin1") or "", "country_code": r.get("country_code") or "",
             "latitude": r["latitude"], "longitude": r["longitude"], "timezone": r.get("timezone", "")}
            for r in data.get("results", [])]


def get_weather(latitude: float, longitude: float, unit: str = "celsius", days: int = 5) -> dict[str, Any]:
    """Current weather and daily forecast for a position. unit: celsius | fahrenheit (wind follows: km/h | mph)."""
    if unit not in UNITS:
        raise ValueError("unit must be 'celsius' or 'fahrenheit'.")
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise ValueError("latitude/longitude out of range.")
    temp_unit, wind_unit, t_sym, w_sym = UNITS[unit]
    days = max(1, min(int(days), 7))
    d = _get(FORECAST, {
        "latitude": latitude, "longitude": longitude, "timezone": "auto", "forecast_days": days + 1,
        "temperature_unit": temp_unit, "wind_speed_unit": wind_unit,
        "current": "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,precipitation",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    })
    c, dl = d["current"], d["daily"]
    forecast = [{"date": dl["time"][i], "icon": icon_of(dl["weather_code"][i]), "max": round(dl["temperature_2m_max"][i]),
                 "min": round(dl["temperature_2m_min"][i]), "rain_probability": dl["precipitation_probability_max"][i]}
                for i in range(1, len(dl["time"]))]
    return {
        "success": True, "unit": unit, "temperature_symbol": t_sym, "wind_symbol": w_sym, "timezone": d.get("timezone", ""),
        "updated": c["time"], "temperature": round(c["temperature_2m"]), "feels_like": round(c["apparent_temperature"]),
        "humidity": c["relative_humidity_2m"], "wind": round(c["wind_speed_10m"]), "precipitation": c.get("precipitation", 0),
        "icon": icon_of(c["weather_code"], bool(c.get("is_day", 1))),
        "today": {"max": round(dl["temperature_2m_max"][0]), "min": round(dl["temperature_2m_min"][0]),
                  "rain_probability": dl["precipitation_probability_max"][0]},
        "forecast": forecast,
    }
