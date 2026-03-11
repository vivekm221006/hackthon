"""
What-If Simulation Engine for EcoMetrics AI.
Projects 5 years of emission reductions and cost savings based on
intervention parameters provided via SimulationParams.
"""

from models import SimulationParams, SimulationResult, YearProjection


# Annual cost per unit of intervention (USD)
_EV_COST_PER_10PCT = 50_000          # cost per 10 % EV adoption
_REMOTE_SAVINGS_PER_DAY = 30_000     # savings per remote day/week/year
_RENEWABLE_COST_PER_10PCT = 25_000   # cost per 10 % renewable investment
_SUPPLY_SAVINGS_PER_10PCT = 20_000   # savings per 10 % supply-chain opt
_CONTINUOUS_IMPROVEMENT_RATE = 0.005  # 0.5 % additional annual efficiency gain
_ANNUAL_ESCALATION_RATE = 0.02        # 2 % annual savings escalation


def _annual_reduction_rate(params: SimulationParams) -> float:
    """
    Compute the combined fractional CO2e reduction rate from all interventions.
    Returns a value between 0.0 and 1.0.
    """
    # EV Fleet: each 10 % adoption → 2.5 % reduction of total baseline
    ev_reduction = (params.ev_fleet_pct / 10.0) * 0.025

    # Remote Work: each day/week → 15 % office-energy reduction (office ≈ 20 % of baseline)
    remote_reduction = (params.remote_work_days / 5.0) * 0.15 * 0.20

    # Renewable Energy: each 10 % renewable → 3 % reduction of total baseline
    renewable_reduction = (params.renewable_energy_pct / 10.0) * 0.03

    # Supply Chain: each 10 % optimisation → 1.5 % reduction of total baseline
    supply_reduction = (params.supply_chain_opt_pct / 10.0) * 0.015

    # Cap combined reduction at 95 % to avoid unphysical results
    combined = ev_reduction + remote_reduction + renewable_reduction + supply_reduction
    return min(combined, 0.95)


def _annual_net_savings(params: SimulationParams) -> float:
    """
    Compute net annual cash flow from the interventions (USD).
    Positive = net savings; negative = net cost.
    """
    ev_cost = -(params.ev_fleet_pct / 10.0) * _EV_COST_PER_10PCT
    remote_savings = params.remote_work_days * _REMOTE_SAVINGS_PER_DAY
    renewable_cost = -(params.renewable_energy_pct / 10.0) * _RENEWABLE_COST_PER_10PCT
    supply_savings = (params.supply_chain_opt_pct / 10.0) * _SUPPLY_SAVINGS_PER_10PCT

    return ev_cost + remote_savings + renewable_cost + supply_savings


def run_simulation(params: SimulationParams) -> SimulationResult:
    """
    Project 5 years of emission reductions and cumulative cost savings.

    Year N projection uses compound reduction:
        co2e_N = baseline * (1 - reduction_rate)^N
    with a small 0.5 % per-year continuous optimisation bonus.

    Cost savings accumulate linearly year-on-year.
    """
    base = params.baseline_co2e_tonnes
    rate = _annual_reduction_rate(params)
    annual_savings = _annual_net_savings(params)

    projections: list[YearProjection] = []
    cumulative_savings = 0.0

    for n in range(1, 6):
        # Compound reduction with continuous improvement bonus
        effective_rate = rate + (n - 1) * _CONTINUOUS_IMPROVEMENT_RATE
        effective_rate = min(effective_rate, 0.95)

        co2e = round(base * ((1 - effective_rate) ** n), 4)
        co2e = max(co2e, 0.0)

        cumulative_savings += annual_savings * (1 + (n - 1) * _ANNUAL_ESCALATION_RATE)
        reduction_pct = round((1 - co2e / base) * 100, 2) if base > 0 else 0.0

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
