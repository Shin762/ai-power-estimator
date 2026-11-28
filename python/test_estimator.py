# Python port of src/lib/*.test.ts. Run from this folder: python -m unittest -v

import unittest
from dataclasses import replace

from calc import (
    ApiUsage,
    ChatUsage,
    estimate_api,
    estimate_api_range,
    estimate_chat,
    estimate_chat_range,
    scale_hardware,
    token_energy_wh,
)
from factors import DEFAULT_HARDWARE, IMAGE_BAND, QUERY_PRESETS
from grid import AREAS, DEFAULT_GRID_ASSUMPTIONS, NATIONAL_DC, dc_area_share
from household import (
    NO_MITIGATION,
    HouseholdInput,
    Mitigation,
    default_dc_kw,
    estimate_household,
    estimate_household_range,
)
from scenarios import Band, Range, apply_band, map_range, scenario_range

BASE = HouseholdInput(area_id="tokyo", year=2035, household_kwh_per_month=260, dc_kw=3_500_000)


class TestCalc(unittest.TestCase):
    def test_estimate_chat(self):
        r = estimate_chat(ChatUsage(queries_per_day=10, wh_per_query=0.3, images_per_day=1, wh_per_image=3, days_per_month=30))
        self.assertAlmostEqual(r.wh_per_day, 6)
        self.assertAlmostEqual(r.kwh_per_month, 0.18)
        self.assertAlmostEqual(r.kwh_per_year, 2.16)

    def test_token_energy_zero_tokens(self):
        self.assertEqual(token_energy_wh(0, 70, 0.1, DEFAULT_HARDWARE), 0)

    def test_token_energy_near_public_estimates(self):
        wh = token_energy_wh(500, 100, DEFAULT_HARDWARE.decode_util, DEFAULT_HARDWARE)
        self.assertGreater(wh, 0.2)
        self.assertLess(wh, 0.5)

    def test_token_energy_scales_linearly(self):
        a = token_energy_wh(100, 10, 0.1, DEFAULT_HARDWARE)
        self.assertAlmostEqual(token_energy_wh(200, 10, 0.1, DEFAULT_HARDWARE), a * 2)
        self.assertAlmostEqual(token_energy_wh(100, 20, 0.1, DEFAULT_HARDWARE), a * 2)

    def test_estimate_api_splits_input_and_output(self):
        r = estimate_api(ApiUsage(active_params_b=70, input_tokens=1000, output_tokens=500, requests_per_month=1000), DEFAULT_HARDWARE)
        self.assertAlmostEqual(r.wh_per_request, r.input_wh + r.output_wh)
        self.assertAlmostEqual(r.kwh_per_month, r.wh_per_request * 1000 / 1000)


class TestHousehold(unittest.TestCase):
    def test_area_share_sums_to_one(self):
        self.assertAlmostEqual(sum(dc_area_share(a.id) for a in AREAS), 1)
        self.assertEqual(dc_area_share("okinawa"), 0)
        self.assertGreater(dc_area_share("tokyo"), 0.5)

    def test_allocates_national_figure(self):
        total = sum(default_dc_kw(a.id, 2035) for a in AREAS)
        self.assertAlmostEqual(total, NATIONAL_DC["peak_man_kw"][9] * 1e4, places=3)

    def test_hand_calculation_tokyo_2035(self):
        r = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        area_kwh = 287_103e6
        grid = 3_500_000 * 100_000 * 0.5 * 0.08 / area_kwh
        cap = 15_111 * 3_500_000 / area_kwh
        self.assertAlmostEqual(r.grid_yen_per_kwh, grid, places=6)
        self.assertAlmostEqual(r.capacity_yen_per_kwh, cap, places=6)
        self.assertAlmostEqual(r.yen_per_month, (grid + cap) * 260, places=6)
        self.assertAlmostEqual(r.yen_per_year, r.yen_per_month * 12)

    def test_load_shift_reduces_only_capacity(self):
        a = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        b = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, Mitigation(load_shift=0.5, distributed=0))
        self.assertAlmostEqual(b.grid_yen_per_kwh, a.grid_yen_per_kwh)
        self.assertAlmostEqual(b.capacity_yen_per_kwh, a.capacity_yen_per_kwh / 2)

    def test_distribution_reduces_only_grid(self):
        a = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        b = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, Mitigation(load_shift=0, distributed=1))
        self.assertAlmostEqual(b.capacity_yen_per_kwh, a.capacity_yen_per_kwh)
        self.assertAlmostEqual(b.grid_yen_per_kwh, a.grid_yen_per_kwh * DEFAULT_GRID_ASSUMPTIONS.welcome_zone_cost_ratio)

    def test_no_capacity_cost_in_okinawa(self):
        r = estimate_household(replace(BASE, area_id="okinawa", dc_kw=10_000), DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        self.assertEqual(r.capacity_yen_per_kwh, 0)
        self.assertGreater(r.grid_yen_per_kwh, 0)

    def test_unknown_area_raises(self):
        with self.assertRaises(ValueError):
            estimate_household(replace(BASE, area_id="unknown", dc_kw=10_000), DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)


    def test_zero_dc_load(self):
        r = estimate_household(replace(BASE, dc_kw=0), DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        self.assertEqual(r.yen_per_month, 0)


class TestRange(unittest.TestCase):
    def test_orders_low_mid_high(self):
        r = scenario_range(lambda s: {"low": 9, "mid": 5, "high": 1}[s])
        self.assertEqual(r, Range(low=1, mid=5, high=9))

    def test_bands(self):
        band = Band(low=0.5, high=3)
        self.assertEqual(apply_band(2, band, "mid"), 2)
        self.assertEqual(apply_band(2, band, "low"), 1)
        self.assertEqual(apply_band(2, band, "high"), 6)
        self.assertEqual(map_range(Range(1, 2, 3), lambda v: v * 10), Range(10, 20, 30))

    def test_presets_bracket_central_value(self):
        for p in QUERY_PRESETS:
            self.assertLessEqual(p.wh_low, p.wh_per_query)
            self.assertGreaterEqual(p.wh_high, p.wh_per_query)

    def test_chat_range(self):
        u = ChatUsage(queries_per_day=20, wh_per_query=0.3, images_per_day=2, wh_per_image=2.907, days_per_month=30)
        r = estimate_chat_range(u, Band(low=0.5, high=3), IMAGE_BAND)
        self.assertAlmostEqual(r["kwh_per_month"].mid, estimate_chat(u).kwh_per_month)
        self.assertAlmostEqual(r["wh_per_day"].low, 20 * 0.15 + 2 * 1.64)
        self.assertAlmostEqual(r["wh_per_day"].high, 20 * 0.9 + 2 * 11.41)

    def test_api_range(self):
        u = ApiUsage(active_params_b=70, input_tokens=1000, output_tokens=500, requests_per_month=1000)
        r = estimate_api_range(u, DEFAULT_HARDWARE)["wh_per_request"]
        self.assertAlmostEqual(r.mid, estimate_api(u, DEFAULT_HARDWARE).wh_per_request)
        self.assertLess(r.low, r.mid)
        self.assertGreater(r.high, r.mid)
        self.assertTrue(5 < r.high / r.low < 20)

    def test_scale_hardware_limits(self):
        hw = scale_hardware(replace(DEFAULT_HARDWARE, prefill_util=0.8, server_overhead=1, pue=1), "low")
        self.assertEqual(hw.prefill_util, 1)
        self.assertEqual(hw.server_overhead, 1)
        self.assertEqual(hw.pue, 1)

    def test_household_range(self):
        r = estimate_household_range(BASE, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION)
        mid = estimate_household(BASE, DEFAULT_GRID_ASSUMPTIONS, NO_MITIGATION).yen_per_month
        self.assertAlmostEqual(r["yen_per_month"].mid, mid)
        self.assertLess(r["yen_per_month"].low, mid)
        self.assertGreater(r["yen_per_month"].high, mid)


if __name__ == "__main__":
    unittest.main()
