import { useState } from 'react';
import { ApiEstimator } from './components/ApiEstimator';
import { ChatEstimator } from './components/ChatEstimator';
import { HouseholdImpact } from './components/HouseholdImpact';
import { NumberField, SourceLink } from './components/ui';
import { DEFAULT_CO2_KG_PER_KWH, DEFAULT_YEN_PER_KWH, SOURCES } from './data/factors';
import { GRID_SOURCES } from './data/grid';

type Tab = 'chat' | 'api' | 'household';

export default function App() {
  const [tab, setTab] = useState<Tab>('chat');
  const [co2Factor, setCo2Factor] = useState(DEFAULT_CO2_KG_PER_KWH);
  const [yenPerKwh, setYenPerKwh] = useState(DEFAULT_YEN_PER_KWH);

  return (
    <main className="app">
      <header className="app-header">
        <div className="title-row">
          <h1>AI電力試算</h1>
          <button type="button" className="print-btn screen-only" onClick={() => window.print()}>
            PDFレポート出力
          </button>
        </div>
        <p className="lead screen-only">AIの利用量から、推論にかかる電力量・CO₂排出量・電気代換算を概算します。データセンターの需要増が家庭の電気代に与える影響も試算できます。</p>
      </header>

      <nav className="tabs screen-only" role="tablist">
        <button role="tab" aria-selected={tab === 'chat'} className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>
          個人のチャット利用
        </button>
        <button role="tab" aria-selected={tab === 'api'} className={tab === 'api' ? 'on' : ''} onClick={() => setTab('api')}>
          API / トークン単位
        </button>
        <button role="tab" aria-selected={tab === 'household'} className={tab === 'household' ? 'on' : ''} onClick={() => setTab('household')}>
          家計への影響
        </button>
      </nav>

      {tab === 'chat' && <ChatEstimator co2Factor={co2Factor} yenPerKwh={yenPerKwh} />}
      {tab === 'api' && <ApiEstimator co2Factor={co2Factor} yenPerKwh={yenPerKwh} />}
      {tab === 'household' && <HouseholdImpact />}

      {tab !== 'household' && (
        <section className="panel common screen-only">
          <h2>換算係数</h2>
          <div className="grid">
            <NumberField
              label="CO₂排出係数"
              value={co2Factor}
              onChange={setCo2Factor}
              unit="kg-CO₂/kWh"
              step={0.01}
              hint={
                <>
                  既定値 0.42 は日本の全国平均係数（約0.42〜0.44 t-CO₂/MWh）を丸めた目安。実際のデータセンターの所在地・電源構成で大きく変わる（Google は再エネ調達込みで 0.03 g/プロンプトと報告）。参照:{' '}
                  <SourceLink source={SOURCES.jpCo2} />
                </>
              }
            />
            <NumberField
              label="電気料金単価"
              value={yenPerKwh}
              onChange={setYenPerKwh}
              unit="円/kWh"
              hint={
                <>
                  家庭の電気代に置き換えた場合の目安（利用者が実際に払う金額ではない）。出典: <SourceLink source={SOURCES.jpPrice} />
                </>
              }
            />
          </div>
        </section>
      )}

      <footer>
        <h2>前提と注意</h2>
        <ul>
          <li>対象は推論（利用時）の電力のみ。モデルの学習、端末・通信ネットワーク、データ保存の電力は含みません。</li>
          <li>公表値は各社の自己申告または外部推計で、算定範囲が揃っていません。桁感をつかむための概算として使ってください。</li>
          <li>LED電球 8W・スマートフォン充電 15Wh/回 は比較用の仮定値です。</li>
          <li>結果の幅（低位〜高位）は、不確かな係数を出典の範囲または仮定の倍率で振った場合の目安で、統計的な信頼区間ではありません。</li>
          <li>「家計への影響」は、公的な数値がない係数を仮定値で置いた感度分析用の試算です。実際の料金改定額の予測ではありません。</li>
          <li>改善の参考に、アクセス数を数えています。送るのは、開いたページ、参照元のサイト、ブラウザごとの無作為な番号、再訪かどうかだけです。入力した内容や、名前・メールアドレスは送りません。</li>
        </ul>
        <h2>出典</h2>
        <ul className="sources">
          {[...Object.values(SOURCES), ...Object.values(GRID_SOURCES)].map((s) => (
            <li key={s.url}>
              <SourceLink source={s} />
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
