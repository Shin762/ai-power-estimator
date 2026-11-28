# Low / mid / high scenarios. "low" and "high" always refer to the result
# (energy or cost), not to the individual parameter values that produce it.
# Python port of src/lib/range.ts.

from dataclasses import dataclass
from typing import Callable, Literal

Scenario = Literal["low", "mid", "high"]
SCENARIOS: list[Scenario] = ["low", "mid", "high"]
SCENARIO_LABELS: dict[Scenario, str] = {"low": "低位", "mid": "中位", "high": "高位"}


@dataclass
class Range:
    low: float
    mid: float
    high: float


@dataclass
class Band:
    """Multipliers applied to a central value to get its low and high values."""

    low: float
    high: float


def scenario_range(f: Callable[[Scenario], float]) -> Range:
    """Evaluate `f` for each scenario. low/high are reordered so that low <= mid <= high."""
    l = f("low")
    m = f("mid")
    h = f("high")
    return Range(low=min(l, m, h), mid=m, high=max(l, m, h))


def map_range(r: Range, f: Callable[[float], float]) -> Range:
    return scenario_range(lambda s: f(getattr(r, s)))


def apply_band(mid: float, band: Band, s: Scenario) -> float:
    return mid if s == "mid" else mid * getattr(band, s)
