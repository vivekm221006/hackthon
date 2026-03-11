"""
What-If Simulation Engine for EcoMetrics AI.
Projects 5 years of emission reductions and net cost savings based on
intervention parameters provided via SimulationParams.

Financial model:
  Year 1 = upfront investment; Years 2–5 show compounding operational savings
  that exceed the initial capital outlay, yielding a positive cumulative NPV.
"""

from models import SimulationParams, SimulationResult, YearProjection

# ── Carbon price (USD / tonne CO2e) ─────────────────────────────────────────
_CARBON_PRICE_PER_TONNE = 65.0       # US voluntary carbon market avg 2024
_CARBON_PRICE_GROWTH = 0.08          # 8 % annual carbon-price increase

# ── EV Fleet ─────────────────────────────────────────────────────────────────
# Each 10 % adoption cuts transportation CO2e by 2.5 % of baseline.
# Operational fuel savings: $90,000 / 10 % adoption / year (fuel + maintenance delta)
# Capital cost (amortised over 5 yrs): $50,000 / 10 % adoption / year
_EV_EMISSION_REDUCTION_PER_10PCT = 0.025
_EV_FUEL_SAVINGS_PER_10PCT = 90_000
_EV_CAPEX_PER_10PCT = 50_000

# ── Remote Work ──────────────────────────────────────────────────────────────
# Each day/week → 15 % office-energy reduction (office ≈ 20 % of baseline CO2e).
# Real-estate & utility savings: $40,000 / day / year
_REMOTE_OFFICE_ENERGY_SHARE = 0.20
_REMOTE_SAVINGS_PER_DAY = 40_000

# ── Renewable Energy ─────────────────────────────────────────────────────────
# Each 10 % renewable cuts Scope-2 CO2e by 3 % of total baseline.
# Long-run electricity cost savings: $35,000 / 10 % / year (PPA cheaper than grid)
# Capital cost (amortised over 5 yrs): $20,000 / 10 % / year
_RENEWABLE_EMISSION_REDUCTION_PER_10PCT = 0.03
_RENEWABLE_BILL_SAVINGS_PER_10PCT = 35_000
_RENEWABLE_CAPEX_PER_10PCT = 20_000

# ── Supply Chain Optimization ────────────────────────────────────────────────
# Each 10 % optimisation cuts Scope-3 CO2e by 1.5 % of total baseline.
# Logistics cost savings: $25,000 / 10 % / year
_SUPPLY_EMISSION_REDUCTION_PER_10PCT = 0.015
_SUPPLY_SAVINGS_PER_10PCT = 25_000

# ── Continuous improvement ───────────────────────────────────────────────────
_CONTINUOUS_IMPROVEMENT_RATE = 0.005  # 0.5 % additional annual efficiency gain
_ANNUAL_SAVINGS_ESCALATION = 0.04     # 4 % annual operational-savings growth


def _annual_reduction_rate(params: SimulationParams) -> float:
    """
    Compute the combined fractional CO2e reduction rate for Year 1.
    Returns a value between 0.0 and 1.0.
    """
    ev = (params.ev_fleet_pct / 10.0) * _EV_EMISSION_REDUCTION_PER_10PCT
    remote = (params.remote_work_days / 5.0) * 0.15 * _REMOTE_OFFICE_ENERGY_SHARE
    renewable = (params.renewable_energy_pct / 10.0) * _RENEWABLE_EMISSION_REDUCTION_PER_10PCT
    supply = (params.supply_chain_opt_pct / 10.0) * _SUPPLY_EMISSION_REDUCTION_PER_10PCT
    return min(ev + remote + renewable + supply, 0.95)


def _year1_net_cashflow(params: SimulationParams) -> float:
    """Year 1: operational savings minus amortised capital investment."""
    # Operational savings
    ev_fuel = (params.ev_fleet_pct / 10.0) * _EV_FUEL_SAVINGS_PER_10PCT
    remote = params.remote_work_days * _REMOTE_SAVINGS_PER_DAY
    renewable_bill = (params.renewable_energy_pct / 10.0) * _RENEWABLE_BILL_SAVINGS_PER_10PCT
    supply = (params.supply_chain_opt_pct / 10.0) * _SUPPLY_SAVINGS_PER_10PCT

    # Capital costs (amortised)
    ev_capex = (params.ev_fleet_pct / 10.0) * _EV_CAPEX_PER_10PCT
    renewable_capex = (params.renewable_energy_pct / 10.0) * _RENEWABLE_CAPEX_PER_10PCT

    operational = ev_fuel + remote + renewable_bill + supply
    capex = ev_capex + renewable_capex
    return operational - capex


def run_simulation(params: SimulationParams) -> SimulationResult:
    """
    Project 5 years of emission reductions and cumulative net cost savings.

    CO2e projection:
        co2e_N = baseline × (1 − effective_rate)^N
        effective_rate grows by 0.5 % / year due to continuous optimisation.

    Financial projection:
        Year-1 cash flow = operational savings − amortised capex.
        Each subsequent year the operational savings grow at 4 % AND a carbon-
        price benefit accrues (avoided CO2e × rising carbon price).
        Savings cumulate to give a clear payback curve.
    """
    base = params.baseline_co2e_tonnes
    base_rate = _annual_reduction_rate(params)
    year1_cashflow = _year1_net_cashflow(params)

    projections: list[YearProjection] = []
    cumulative_savings = 0.0

    for n in range(1, 6):
        # --- Emissions ---
        effective_rate = min(base_rate + (n - 1) * _CONTINUOUS_IMPROVEMENT_RATE, 0.95)
        co2e = max(round(base * ((1 - effective_rate) ** n), 4), 0.0)
        reduction_pct = round((1 - co2e / base) * 100, 2) if base > 0 else 0.0

        # --- Financials ---
        # Operational savings grow 4 % per year
        operational_savings = year1_cashflow * ((1 + _ANNUAL_SAVINGS_ESCALATION) ** (n - 1))

        # Carbon credit / avoided-carbon benefit (rises with carbon price)
        co2e_avoided_tonnes = base - co2e
        carbon_benefit = co2e_avoided_tonnes * _CARBON_PRICE_PER_TONNE * (
            (1 + _CARBON_PRICE_GROWTH) ** (n - 1)
        )

        year_savings = operational_savings + carbon_benefit
        cumulative_savings += year_savings

        projections.append(
            YearProjection(
                year=n,
                co2e_tonnes=co2e,
                cost_savings_usd=round(cumulative_savings, 2),
                reduction_pct=reduction_pct,
            )
        )

    final = projections[-1]
    return SimulationResult(
        year_projections=projections,
        total_reduction_pct=final.reduction_pct,
        total_cost_savings_usd=final.cost_savings_usd,
    )
