"""
GHG Calculation Engine
Emission factors sourced from EPA/IPCC guidelines.
"""

EMISSION_FACTORS: dict[str, dict] = {
    # Scope 2 - Indirect (purchased electricity)
    "electricity": {
        "factor": 0.4233,
        "unit": "kWh",
        "scope": 2,
        "description": "Grid electricity (US avg)",
    },
    # Scope 1 - Direct
    "natural_gas": {
        "factor": 2.204,
        "unit": "m3",
        "scope": 1,
        "description": "Natural gas combustion",
    },
    "diesel": {
        "factor": 2.68,
        "unit": "liters",
        "scope": 1,
        "description": "Diesel fuel combustion",
    },
    "gasoline": {
        "factor": 2.31,
        "unit": "liters",
        "scope": 1,
        "description": "Gasoline combustion",
    },
    "propane": {
        "factor": 1.51,
        "unit": "liters",
        "scope": 1,
        "description": "Propane combustion",
    },
    # Scope 3 - Value chain
    "air_travel": {
        "factor": 0.255,
        "unit": "km",
        "scope": 3,
        "description": "Air travel (avg)",
    },
    "hotel_stay": {
        "factor": 31.0,
        "unit": "nights",
        "scope": 3,
        "description": "Hotel accommodation",
    },
    "waste": {
        "factor": 0.467,
        "unit": "tonnes",
        "scope": 3,
        "description": "Landfill waste",
    },
    "water": {
        "factor": 0.344,
        "unit": "m3",
        "scope": 3,
        "description": "Water consumption",
    },
    "freight_road": {
        "factor": 0.062,
        "unit": "tonne_km",
        "scope": 3,
        "description": "Road freight",
    },
    "freight_air": {
        "factor": 0.602,
        "unit": "tonne_km",
        "scope": 3,
        "description": "Air freight",
    },
    "paper": {
        "factor": 0.919,
        "unit": "tonnes",
        "scope": 3,
        "description": "Paper consumption",
    },
}


def calculate_co2e(source_type: str, amount: float, unit: str) -> float:
    """Return kg CO2e for a given emission source and amount.

    Validates that *unit* matches the canonical unit stored in EMISSION_FACTORS
    so callers cannot silently pass the wrong measurement unit.
    """
    entry = EMISSION_FACTORS.get(source_type)
    if entry is None:
        raise ValueError(f"Unknown source type: '{source_type}'")
    if unit != entry["unit"]:
        raise ValueError(
            f"Unexpected unit '{unit}' for source_type '{source_type}'. "
            f"Expected '{entry['unit']}'."
        )
    return round(entry["factor"] * amount, 4)


def get_scope(source_type: str) -> int:
    """Return the GHG scope (1, 2, or 3) for a given source type."""
    entry = EMISSION_FACTORS.get(source_type)
    if entry is None:
        raise ValueError(f"Unknown source type: '{source_type}'")
    return entry["scope"]


def calculate_scope_totals(records: list[dict]) -> dict[str, float]:
    """
    Accept a list of record dicts (each with 'scope' and 'co2e_kg' keys).
    Return totals in tonnes CO2e per scope and overall.
    """
    totals: dict[str, float] = {"scope1": 0.0, "scope2": 0.0, "scope3": 0.0, "total": 0.0}
    scope_keys = {1: "scope1", 2: "scope2", 3: "scope3"}

    for record in records:
        scope = record.get("scope")
        co2e_kg = record.get("co2e_kg", 0.0)
        key = scope_keys.get(scope)
        if key:
            totals[key] += co2e_kg
            totals["total"] += co2e_kg

    # Convert kg → tonnes
    return {k: round(v / 1000, 4) for k, v in totals.items()}


def get_all_emission_factors() -> dict:
    """Return the full emission factors dictionary."""
    return EMISSION_FACTORS
