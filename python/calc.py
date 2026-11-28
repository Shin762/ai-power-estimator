# Energy estimates for chat use and API use.
# Python port of src/lib/calc.ts.

from dataclasses import dataclass, replace

from factors import HardwareAssumptions
from scenarios import Band, Scenario, apply_band, scenario_range

J_PER_WH = 3600


@dataclass
class ChatUsage:
    queries_per_day: float
    wh_per_query: float
    images_per_day: float
    wh_per_image: float
    days_per_month: float


@dataclass
class ChatEstimate:
    text_wh_per_day: float
    image_wh_per_day: float
    wh_per_day: float
    kwh_per_month: float
    kwh_per_year: float


def estimate_chat(u: ChatUsage) -> ChatEstimate:
    text_wh_per_day = u.queries_per_day * u.wh_per_query
    image_wh_per_day = u.images_per_day * u.wh_per_image
    wh_per_day = text_wh_per_day + image_wh_per_day
    kwh_per_month = (wh_per_day * u.days_per_month) / 1000
    return ChatEstimate(
        text_wh_per_day=text_wh_per_day,
        image_wh_per_day=image_wh_per_day,
        wh_per_day=wh_per_day,
        kwh_per_month=kwh_per_month,
        kwh_per_year=kwh_per_month * 12,
    )


def estimate_chat_range(u: ChatUsage, query_band: Band, image_band: Band) -> dict:
    """Chat estimate for each scenario: per-query and per-image energy are scaled by their bands."""

    def at(s: Scenario) -> ChatEstimate:
        return estimate_chat(
            replace(
                u,
                wh_per_query=apply_band(u.wh_per_query, query_band, s),
                wh_per_image=apply_band(u.wh_per_image, image_band, s),
            )
        )

    return {
        "mid": at("mid"),
        "wh_per_day": scenario_range(lambda s: at(s).wh_per_day),
        "kwh_per_month": scenario_range(lambda s: at(s).kwh_per_month),
    }


def token_energy_wh(tokens: float, active_params_b: float, util: float, hw: HardwareAssumptions) -> float:
    """
    Energy (Wh) to process `tokens` tokens on a model with `active_params_b`
    billion active parameters, assuming ~2 FLOPs per active parameter per token.
    """
    if tokens <= 0 or util <= 0 or hw.peak_tflops <= 0:
        return 0.0
    flops = 2 * active_params_b * 1e9 * tokens
    seconds = flops / (hw.peak_tflops * 1e12 * util)
    joules = seconds * hw.gpu_watts * hw.server_overhead * hw.pue
    return joules / J_PER_WH


@dataclass
class ApiUsage:
    active_params_b: float
    input_tokens: float
    output_tokens: float
    requests_per_month: float


@dataclass
class ApiEstimate:
    input_wh: float
    output_wh: float
    wh_per_request: float
    wh_per_1k_output_tokens: float
    kwh_per_month: float
    kwh_per_year: float


def estimate_api(u: ApiUsage, hw: HardwareAssumptions) -> ApiEstimate:
    input_wh = token_energy_wh(u.input_tokens, u.active_params_b, hw.prefill_util, hw)
    output_wh = token_energy_wh(u.output_tokens, u.active_params_b, hw.decode_util, hw)
    wh_per_request = input_wh + output_wh
    kwh_per_month = (wh_per_request * u.requests_per_month) / 1000
    return ApiEstimate(
        input_wh=input_wh,
        output_wh=output_wh,
        wh_per_request=wh_per_request,
        wh_per_1k_output_tokens=token_energy_wh(1000, u.active_params_b, hw.decode_util, hw),
        kwh_per_month=kwh_per_month,
        kwh_per_year=kwh_per_month * 12,
    )


def scale_hardware(hw: HardwareAssumptions, s: Scenario) -> HardwareAssumptions:
    """
    Hardware assumptions for a scenario, derived from the user's central values.
    low energy: utilization x2, server overhead x0.8, PUE overhead (PUE-1) x0.8.
    high energy: utilization x0.5, server overhead x1.2, PUE overhead x4.
    These multipliers are assumptions, not sourced figures.
    """
    if s == "mid":
        return hw
    lo = s == "low"
    return replace(
        hw,
        prefill_util=min(1, hw.prefill_util * (2 if lo else 0.5)),
        decode_util=min(1, hw.decode_util * (2 if lo else 0.5)),
        server_overhead=max(1, hw.server_overhead * (0.8 if lo else 1.2)),
        pue=1 + max(0, hw.pue - 1) * (0.8 if lo else 4),
    )


def estimate_api_range(u: ApiUsage, hw: HardwareAssumptions) -> dict:
    def at(s: Scenario) -> ApiEstimate:
        return estimate_api(u, scale_hardware(hw, s))

    return {
        "mid": at("mid"),
        "wh_per_request": scenario_range(lambda s: at(s).wh_per_request),
        "wh_per_1k_output_tokens": scenario_range(lambda s: at(s).wh_per_1k_output_tokens),
        "kwh_per_month": scenario_range(lambda s: at(s).kwh_per_month),
    }


def co2_kg(kwh: float, kg_per_kwh: float) -> float:
    return kwh * kg_per_kwh


def cost_yen(kwh: float, yen_per_kwh: float) -> float:
    return kwh * yen_per_kwh
