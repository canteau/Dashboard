#!/usr/bin/env python3
"""MCP convertisseur (lecture seule, hors ligne) : unités, devises à taux fixes, fuseaux horaires.

Aucun identifiant ni réseau. Les taux de devises sont INDICATIFS (table fixe), à ne pas utiliser pour une transaction.
"""
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastmcp import FastMCP

mcp = FastMCP("convertisseur")

# Facteurs vers l'unité de base de chaque famille.
UNITS = {
    "longueur": {"m": 1, "km": 1000, "cm": 0.01, "mm": 0.001, "mi": 1609.344, "ft": 0.3048, "in": 0.0254, "yd": 0.9144},
    "masse": {"kg": 1, "g": 0.001, "t": 1000, "lb": 0.45359237, "oz": 0.028349523125},
    "volume": {"l": 1, "ml": 0.001, "m3": 1000, "gal": 3.785411784, "cup": 0.2365882365},
    "vitesse": {"m/s": 1, "km/h": 1 / 3.6, "mph": 0.44704, "kn": 0.514444},
}
# Taux indicatifs : 1 EUR = x devise.
RATES = {"EUR": 1.0, "USD": 1.08, "GBP": 0.85, "CHF": 0.96, "JPY": 162.0, "CAD": 1.47, "AUD": 1.65}


@mcp.tool()
def convert_unit(value: float, from_unit: str, to_unit: str) -> dict:
    """Convertit une valeur entre deux unités de la même famille (longueur, masse, volume, vitesse, température)."""
    f, t = from_unit.strip(), to_unit.strip()
    temps = {"C", "F", "K"}
    if f.upper() in temps and t.upper() in temps:
        c = {"C": value, "F": (value - 32) / 1.8, "K": value - 273.15}[f.upper()]
        out = {"C": c, "F": c * 1.8 + 32, "K": c + 273.15}[t.upper()]
        return {"value": value, "from": f.upper(), "to": t.upper(), "result": round(out, 6), "family": "température"}
    for fam, tab in UNITS.items():
        if f.lower() in tab and t.lower() in tab:
            return {"value": value, "from": f.lower(), "to": t.lower(), "family": fam,
                    "result": round(value * tab[f.lower()] / tab[t.lower()], 6)}
    raise ValueError(f"unités incompatibles ou inconnues : {from_unit} -> {to_unit}")


@mcp.tool()
def list_units() -> dict:
    """Liste les unités et devises prises en charge."""
    return {"units": {k: sorted(v) for k, v in UNITS.items()} | {"température": ["C", "F", "K"]},
            "currencies": sorted(RATES)}


@mcp.tool()
def convert_currency(amount: float, from_currency: str, to_currency: str) -> dict:
    """Convertit un montant avec des taux fixes INDICATIFS (table interne, pas de réseau)."""
    f, t = from_currency.upper(), to_currency.upper()
    if f not in RATES or t not in RATES:
        raise ValueError(f"devise inconnue (disponibles : {', '.join(sorted(RATES))})")
    return {"amount": amount, "from": f, "to": t, "result": round(amount / RATES[f] * RATES[t], 2),
            "note": "taux indicatifs fixes"}


@mcp.tool()
def convert_timezone(time: str, from_tz: str, to_tz: str) -> dict:
    """Convertit une date-heure ISO (ex. 2026-03-01T09:30) d'un fuseau IANA à un autre (ex. Europe/Paris, America/New_York)."""
    try:
        src, dst = ZoneInfo(from_tz), ZoneInfo(to_tz)
    except ZoneInfoNotFoundError as e:
        raise ValueError(f"fuseau inconnu : {e}") from e
    dt = datetime.fromisoformat(time).replace(tzinfo=src)
    return {"from": dt.isoformat(), "to": dt.astimezone(dst).isoformat()}


if __name__ == "__main__":
    mcp.run()
