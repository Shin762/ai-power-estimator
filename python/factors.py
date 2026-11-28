# Coefficients used by the estimator. Every value carries its source and the
# date it refers to, so a number can be traced back to where it came from.
# Python port of src/data/factors.ts. Keep the two in sync by hand.

from dataclasses import dataclass
from typing import Optional

from scenarios import Band


@dataclass
class Source:
    label: str
    url: str
    # Date the figure refers to or was published (YYYY-MM or YYYY-MM-DD).
    date: str


@dataclass
class QueryPreset:
    id: str
    label: str
    wh_per_query: float
    # Low / high per-query energy for the range (Wh).
    wh_low: float
    wh_high: float
    # Basis for the low / high values.
    range_note: str
    note: str
    source: Optional[Source] = None


SOURCES = {
    "google": Source(
        label='Google, "Measuring the environmental impact of delivering AI at Google Scale" (arXiv:2508.15734)',
        url="https://arxiv.org/abs/2508.15734",
        date="2025-08",
    ),
    "altman": Source(
        label='Sam Altman, "The Gentle Singularity" (blog)',
        url="https://blog.samaltman.com/the-gentle-singularity",
        date="2025-06-10",
    ),
    "epoch": Source(
        label='Epoch AI, "How much energy does ChatGPT use?"',
        url="https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use",
        date="2025-02-07",
    ),
    "luccioni": Source(
        label='Luccioni, Jernite, Strubell, "Power Hungry Processing: Watts Driving the Cost of AI Deployment?" (arXiv:2311.16863)',
        url="https://arxiv.org/abs/2311.16863",
        date="2023-11",
    ),
    "ai_energy_score": Source(
        label="Hugging Face AI Energy Score Leaderboard discussion #3（SDXL: 1.64 kWh/1000枚 vs 論文 11.41 kWh/1000枚）",
        url="https://huggingface.co/spaces/AIEnergyScore/Leaderboard/discussions/3",
        date="2025",
    ),
    "h100": Source(
        label="NVIDIA H100 Tensor Core GPU datasheet (SXM: BF16 dense ≈ 989 TFLOPS, TDP 700 W)",
        url="https://www.nvidia.com/en-us/data-center/h100/",
        date="2023",
    ),
    "jp_co2": Source(
        label="環境省「算定方法・排出係数一覧」（電気事業者別排出係数・全国平均係数）",
        url="https://policies.env.go.jp/earth/ghg-santeikohyo/calc.html",
        date="2026-07 更新分を参照（年度は要確認）",
    ),
    "jp_price": Source(
        label="全国家庭電気製品公正取引協議会「新電力料金目安単価」31円/kWh（税込）",
        url="https://www.eftc.or.jp/qa/",
        date="2022-07-22 改定",
    ),
}

# Energy per text query presets (Wh).
QUERY_PRESETS = [
    QueryPreset(
        id="gemini",
        label="Gemini 中央値 0.24 Wh",
        wh_per_query=0.24,
        wh_low=0.1,
        wh_high=0.72,
        range_note="低位 0.10 Wh は同論文のアクセラレータのみの狭い算定範囲の値。高位は中央値の3倍（長い入力・平均と中央値の差を見込んだ仮定）。",
        note="Gemini Apps テキストプロンプトの中央値（2025年5月計測）。PUE・待機機器・ホストCPU込み。",
        source=SOURCES["google"],
    ),
    QueryPreset(
        id="chatgpt",
        label="ChatGPT 平均 0.34 Wh",
        wh_per_query=0.34,
        wh_low=0.17,
        wh_high=1.02,
        range_note="低位 0.5倍・高位 3倍は仮定（算定範囲が非公開のため）。",
        note="OpenAI CEO による平均クエリの公表値。算定範囲・対象モデルは非公開。",
        source=SOURCES["altman"],
    ),
    QueryPreset(
        id="epoch",
        label="GPT-4o 推計 0.3 Wh",
        wh_per_query=0.3,
        wh_low=0.15,
        wh_high=2.5,
        range_note="高位 2.5 Wh は同推計の入力1万トークンの場合。低位 0.5倍は仮定。",
        note="典型的な GPT-4o クエリ（出力約500トークン）の外部推計。",
        source=SOURCES["epoch"],
    ),
    QueryPreset(
        id="heavy",
        label="長文・推論モデル（仮定）5 Wh",
        wh_per_query=5,
        wh_low=2,
        wh_high=20,
        range_note="低位 2 Wh・高位 20 Wh は仮定（外部推計の「数Wh〜数十Wh」の範囲から）。",
        note="長い入力や推論（thinking）モデルは1回あたり数Wh〜数十Whとの外部推計がある。ここでは仮定値として 5 Wh を置く。",
    ),
]

# Image generation: 2.907 kWh per 1,000 images (average across models tested).
IMAGE_WH = 2.907

# Range for image generation, as multipliers of the central value:
# low = SDXL at a standardized size (1.64 Wh), high = SDXL at default settings (11.41 Wh).
IMAGE_BAND = Band(low=1.64 / IMAGE_WH, high=11.41 / IMAGE_WH)

# Range for a custom per-query value (assumption).
CUSTOM_QUERY_BAND = Band(low=0.5, high=3)

DEFAULT_CO2_KG_PER_KWH = 0.42
DEFAULT_YEN_PER_KWH = 31

# Everyday comparisons. These are assumptions, not sourced figures.
COMPARISONS = {
    "led_bulb_w": 8,  # LED 電球（60W形相当）の消費電力の目安
    "smartphone_charge_wh": 15,  # スマートフォン1回のフル充電（バッテリー容量 + 充電ロス）の目安
}


@dataclass
class ModelPreset:
    id: str
    label: str
    active_params_b: float


# Active parameter counts (billions). Closed-model sizes are not public, so these are size classes.
MODEL_PRESETS = [
    ModelPreset(id="small", label="小型（アクティブ 8B）", active_params_b=8),
    ModelPreset(id="medium", label="中型（アクティブ 70B）", active_params_b=70),
    ModelPreset(id="large", label="大型（アクティブ 200B・仮定）", active_params_b=200),
]


@dataclass
class HardwareAssumptions:
    # Peak dense BF16 throughput per accelerator (TFLOPS).
    peak_tflops: float
    # Accelerator power (W).
    gpu_watts: float
    # Utilization of peak FLOPS during prefill (input tokens), 0-1.
    prefill_util: float
    # Utilization of peak FLOPS during decode (output tokens), 0-1.
    decode_util: float
    # Multiplier for host CPU, DRAM, networking and idle capacity.
    server_overhead: float
    # Data center power usage effectiveness.
    pue: float


DEFAULT_HARDWARE = HardwareAssumptions(
    peak_tflops=989,
    gpu_watts=700,
    prefill_util=0.4,
    decode_util=0.1,
    server_overhead=1.5,
    pue=1.1,
)
