# Small runnable example. Change the numbers below and run: python demo.py

from calc import ApiUsage, ChatUsage, cost_yen, estimate_api_range, estimate_chat_range
from factors import CUSTOM_QUERY_BAND, DEFAULT_HARDWARE, DEFAULT_YEN_PER_KWH, IMAGE_BAND, IMAGE_WH
from grid import DEFAULT_GRID_ASSUMPTIONS, DEFAULT_HOUSEHOLD_KWH_PER_MONTH
from household import NO_MITIGATION, HouseholdInput, default_dc_kw, estimate_household_range


def fmt(r, digits=2):
    return f"{r.low:.{digits}f} / {r.mid:.{digits}f} / {r.high:.{digits}f}"


# 1. Chat: 20 text questions and 2 images a day.
chat = ChatUsage(queries_per_day=20, wh_per_query=0.3, images_per_day=2, wh_per_image=IMAGE_WH, days_per_month=30)
c = estimate_chat_range(chat, CUSTOM_QUERY_BAND, IMAGE_BAND)
print("[チャット] 月の電力量 kWh（低位 / 中位 / 高位）:", fmt(c["kwh_per_month"], 3))
print("           月の電気代 円（中位）:", round(cost_yen(c["mid"].kwh_per_month, DEFAULT_YEN_PER_KWH), 1))

# 2. API: a 70B model, 1,000 input + 500 output tokens, 1,000 requests a month.
api = ApiUsage(active_params_b=70, input_tokens=1000, output_tokens=500, requests_per_month=1000)
a = estimate_api_range(api, DEFAULT_HARDWARE)
print("[API]      1リクエストあたり Wh（低位 / 中位 / 高位）:", fmt(a["wh_per_request"], 3))

# 3. Household bill: Tokyo area, FY2035, default DC additions.
dc_kw = default_dc_kw("tokyo", 2035)
h = estimate_household_range(
    HouseholdInput(area_id="tokyo", year=2035, household_kwh_per_month=DEFAULT_HOUSEHOLD_KWH_PER_MONTH, dc_kw=dc_kw),
    DEFAULT_GRID_ASSUMPTIONS,
    NO_MITIGATION,
)
print(f"[家計]     東京エリア 2035年度 DC増設 {dc_kw / 1e4:.0f}万kW")
print("           家庭の電気代の増加 円/月（低位 / 中位 / 高位）:", fmt(h["yen_per_month"], 1))
