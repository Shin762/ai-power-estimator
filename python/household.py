# Household bill increase attributable to data center (DC) additions.
# Python port of src/lib/household.ts.

from dataclasses import dataclass, replace

from grid import AREAS, NATIONAL_DC, YEARS, GridAssumptions, dc_area_share
from scenarios import Scenario, scenario_range


@dataclass
class Mitigation:
    # Share of DC peak load shifted out of the area peak (load shifting / demand response), 0-1.
    load_shift: float
    # Share of DC load sited where the grid has spare capacity (regional distribution), 0-1.
    distributed: float


NO_MITIGATION = Mitigation(load_shift=0, distributed=0)


@dataclass
class HouseholdInput:
    area_id: str
    year: int
    household_kwh_per_month: float
    # DC additions in the area, kW.
    dc_kw: float


@dataclass
class HouseholdImpact:
    # Network tariff increase from the general-burden share of reinforcement, yen/kWh.
    grid_yen_per_kwh: float
    # Capacity cost increase spread over all area demand, yen/kWh.
    capacity_yen_per_kwh: float
    yen_per_kwh: float
    yen_per_month: float
    yen_per_year: float
    # Area-wide annual cost borne by all customers, yen/year.
    area_yen_per_year: float
    # DC load as a share of the area peak, 0-1.
    dc_peak_share: float


def clamp01(v: float) -> float:
    return min(1, max(0, v))


def default_dc_kw(area_id: str, year: int) -> float:
    """Default DC additions for an area and year (kW), from the national OCCTO figure and the area proxy share."""
    i = YEARS.index(year)
    return NATIONAL_DC["peak_man_kw"][i] * 1e4 * dc_area_share(area_id)


def estimate_household(inp: HouseholdInput, a: GridAssumptions, m: Mitigation) -> HouseholdImpact:
    """
    Household bill increase attributable to DC additions in one area.

    grid:     dc_kw x cost/kW x siting factor x general share x annual rate / area kWh
    capacity: capacity price x elasticity x peak-coincident dc_kw / area kWh

    Wholesale energy price effects are not modelled.
    """
    area = next((x for x in AREAS if x.id == inp.area_id), None)
    if area is None or inp.year not in YEARS:
        raise ValueError(f"unknown area or year: {inp.area_id} {inp.year}")
    i = YEARS.index(inp.year)

    area_kwh = area.energy_million_kwh[i] * 1e6
    dc_kw = max(0, inp.dc_kw)

    siting_factor = 1 - clamp01(m.distributed) * (1 - clamp01(a.welcome_zone_cost_ratio))
    grid_annual = dc_kw * a.grid_cost_yen_per_kw * siting_factor * clamp01(a.general_share) * a.annual_cost_rate

    peak_kw = dc_kw * clamp01(a.peak_coincidence) * (1 - clamp01(m.load_shift))
    capacity_annual = (area.capacity_yen_per_kw or 0) * a.capacity_elasticity * peak_kw

    grid_yen_per_kwh = grid_annual / area_kwh if area_kwh > 0 else 0
    capacity_yen_per_kwh = capacity_annual / area_kwh if area_kwh > 0 else 0
    yen_per_kwh = grid_yen_per_kwh + capacity_yen_per_kwh
    yen_per_month = yen_per_kwh * inp.household_kwh_per_month

    return HouseholdImpact(
        grid_yen_per_kwh=grid_yen_per_kwh,
        capacity_yen_per_kwh=capacity_yen_per_kwh,
        yen_per_kwh=yen_per_kwh,
        yen_per_month=yen_per_month,
        yen_per_year=yen_per_month * 12,
        area_yen_per_year=grid_annual + capacity_annual,
        dc_peak_share=dc_kw / (area.peak_sen_kw[i] * 1e3),
    )


def scale_grid_assumptions(a: GridAssumptions, s: Scenario) -> GridAssumptions:
    """
    Grid assumptions for a scenario, derived from the user's central values (assumptions, not sourced):
    low: reinforcement cost x0.5, general share x0.6, capacity elasticity x0.5.
    high: reinforcement cost x2, general share x1.4 (max 1), capacity elasticity x1.5.
    """
    if s == "mid":
        return a
    lo = s == "low"
    return replace(
        a,
        grid_cost_yen_per_kw=a.grid_cost_yen_per_kw * (0.5 if lo else 2),
        general_share=clamp01(a.general_share * (0.6 if lo else 1.4)),
        capacity_elasticity=a.capacity_elasticity * (0.5 if lo else 1.5),
    )


def estimate_household_range(inp: HouseholdInput, a: GridAssumptions, m: Mitigation) -> dict:
    def at(s: Scenario) -> HouseholdImpact:
        return estimate_household(inp, scale_grid_assumptions(a, s), m)

    return {
        "mid": at("mid"),
        "yen_per_month": scenario_range(lambda s: at(s).yen_per_month),
        "yen_per_kwh": scenario_range(lambda s: at(s).yen_per_kwh),
        "area_yen_per_year": scenario_range(lambda s: at(s).area_yen_per_year),
    }
