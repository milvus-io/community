---
id: milvus-function-chain.md
title: 'Milvus Function Chain: 単一リクエストでビジネスロジックを使用した検索とリランク'
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: Milvus 3.0 ファンクションチェーンは、鮮度減衰からXGBoostモデルに至るまでの再ランキングロジックを、単一の検索リクエスト内で実行します。
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>誰かが「小さなオフィス向けのダークウッド製デスク」を検索したとします。ベクター検索は、クエリに合う写真と説明を持ついくつかのデスクを返します。しかし、最も近いマッチは買い手の予算を大きく超えていたり、ためらわせるほど悪いレビューが十分にあるかもしれません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>図2：「小さなオフィス向けのダークウッド製デスク」のセマンティック検索結果。最も強いセマンティック一致は価格が7,999ドルで、30日間で10台販売されました。</span>
  </span>
</p>
<p>最も近いセマンティック一致は、必ずしもビジネスにとって最良の結果とは限りません。価格、売上、顧客評価はすべて、どのデスクを最初に表示するかに影響します。同じ問題はエンタープライズ知識ベースにも現れます。そこでは、ドキュメントのバージョン、最終更新日、ソースがセマンティック関連性と同じくらい重要になることがあります。</p>
<p>これらの要件の一部はフィルターに含まれます。買い手が最高価格または最低評価を設定した場合、その制限外の製品を除外できます。ランキングは異なります。複数のアイテムが条件を満たす可能性があり、価格の好み、評価、売上などのシグナルがその順序を決定します。</p>
<p>開発者はこれまで、そのランキングをアプリケーション内で処理することがよくありました。ベクターデータベースから候補を取得し、各候補の特徴を計算し、ランキングモデルを呼び出して結果を並べ替えていました。評価や掲載日で並べ替えるためだけに、Milvusからはるかに大きなtop-Kを取得した経験があるなら、そのコストをご存じでしょう。余分なデータ転送、維持すべき追加サービス、そしてtop-Kにまったく入らない候補たち。<strong>Milvus 3.0はFunction Chainを導入し、特徴計算、スコア結合、モデルによる再ランキングを検索リクエスト自体に組み込みました。</strong>アプリケーションで別のランキングワークフローを維持することなく、検索中にビジネスランキングを適用できます。これは同じ検索リクエスト内でフィルターと連携します。フィルターが候補を絞り込み、Function Chainがその順序を決定します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>図3：Function Chainにより、Milvusは候補を取得し、ビジネス特徴を計算し、XGBoostでスコアリングし、再ランキングされた結果を1つのリクエストで返します。</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">再ランキングをデータベースに移す<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上位3件の結果を要求した場合、セマンティック類似性だけに基づくと最初の3件はA、B、Cになるかもしれません。製品属性を考慮すると、上位3件はE、C、Aになるかもしれません。アプリケーションがA、B、Cしか受け取らなければ、Eをスコアリングする機会はありません。</p>
<p>データベース内でランキングロジックを実行すると、アプリケーションが受け取る結果に絞り込まれる前に、より大きな候補プールにそれらのシグナルを適用できます。そのため、Eのような適合性の高いアイテムが選ばれる可能性があります。また、アプリケーションが転送する候補が少なくなり、調整するステップも少なくなります。</p>
<p>簡単な例から始めましょう。<strong>セマンティック関連性とアイテムの新しさを組み合わせて候補を再ランキング</strong>します。生の掲載タイムスタンプは、アイテムがいつ掲載されたかを記録するだけです。これは類似性スコアと同じ尺度にはならず、古いアイテムがどれだけ早く重みを失うかを表現できません。そのため、この例では<code translate="no">decay</code>を使用して掲載タイムスタンプを0から1の<code translate="no">freshness</code>スコアに変換し、<code translate="no">num_combine</code>を使用してセマンティック関連性に0.8、<code translate="no">freshness</code>に0.2の重みを付けます。</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>2つの<code translate="no">.map()</code>呼び出しは異なる役割を果たします。1つ目は<code translate="no">release_epoch</code>に指数減衰を適用し、結果を<code translate="no">freshness</code>に保存します。スケールを180日に設定すると、180日前に掲載されたアイテムはfreshnessスコア0.5を取得します。</p>
<p>2つ目の<code translate="no">.map()</code>は元の<code translate="no">$score</code>と新しく計算された<code translate="no">freshness</code>を読み取り、それらの加重和を取り、<code translate="no">$score</code>に書き戻します。チェーンがL0ステージで実行されるため、Milvusは新しい<code translate="no">$score</code>で候補を自動的に並べ替えます。</p>
<p><code translate="no">freshness</code>はチェーン内にのみ存在するため、事前にコレクションに保存する必要はありません。別のランキングシグナルを追加するには、<code translate="no">.map()</code>ステップを追加し、チェーン内で以前に計算された特徴を再利用します。</p>
<p>重みを設定する前に、特に異なる<a href="https://milvus.io/docs/metric.md">距離メトリクス</a>を使用している場合は、ベクター検索結果のスコア範囲とランキングの向きを確認してください。</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Function Chainでできる計算<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><code translate="no">decay</code>と<code translate="no">num_combine</code>に加えて、Function Chainは丸めとモデルベースのスコアリングもサポートしています：</p>
<table>
<thead>
<tr><th>機能</th><th>使用方法</th><th>ステージ</th></tr>
</thead>
<tbody>
<tr><td>数値シグナルの結合（<code translate="no">num_combine</code>）</td><td>クリック数と売上を組み合わせて人気スコアにしたり、関連性と品質スコアに異なる重みを割り当てたりできます。</td><td>L0、L1、L2</td></tr>
<tr><td>減衰の適用（<code translate="no">decay</code>）</td><td>時間、距離、価格の好みを連続スコアに変換します。結果が好ましい値から遠いほど、スコアは低くなります。</td><td>L0、L1、L2</td></tr>
<tr><td>数値の丸め（<code translate="no">round_decimal</code>）</td><td>次の計算に必要な小数点以下の桁数に値を丸めます。</td><td>L0、L1、L2</td></tr>
<tr><td>XGBoostによるスコアリング（<code translate="no">xgboost</code>）</td><td>複数の構造化特徴に対してトレーニング済みのXGBoostモデルで候補をスコアリングし、固定の重みでは簡単に表現できない関係を捉えます。</td><td>L0</td></tr>
<tr><td>テキストの再ランキング（<code translate="no">rerank_model</code>）</td><td>サポートされている再ランキングサービスを使用して、各候補のテキストがクエリにどれだけ答えているかを評価します。</td><td>L2</td></tr>
</tbody>
</table>
<p>減衰は、好みが段階的に変化する場合に役立ちます。たとえば、ニュース検索では、古い記事が急にカットされるのではなく、段階的に重みを失うことができます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>図4：指数減衰により、商品の経過日数はfreshnessスコアに変換されます。新規掲載時は1.00、180日後は0.50、360日後は0.25です。</span>
  </span>
</p>
<p>同じパターンは、距離や価格などの他の数値フィールドにも適用されます。基準点、減衰スケール、重みを調整することで、さまざまなランキングポリシーを形成できます。歴史的記録の検索はユーザーが気にする日付を中心に設定でき、最近のニュースの検索ではfreshnessにより多くの重みを与えることができます。</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">手書きルールからモデルベースの再ランキングへ<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>明確な関係を持つ少数のシグナルがある場合、手書きルールで十分なことがよくあります。ランキングに非線形に相互作用する多くの特徴が関与すると、固定の重みでは実際のビジネス目標を捉えるのが難しくなります。</p>
<p>Function Chainは、トレーニング済みのXGBoostモデルを実行して、特徴計算とモデルスコアリングを接続できます。EC検索では、<code translate="no">num_combine</code>を使用してクリック数と売上から人気を導き出し、<code translate="no">decay</code>を使用して価格の好みと新しさをスコアリングし、それらの特徴をセマンティックスコアと評価とともにXGBoostに渡して、新しいランキングスコアを生成できます。</p>
<p>XGBoostモデルはオフラインでトレーニングし、UBJ形式でエクスポートし、Milvusにファイルリソースとして登録して、L0ステージで推論を実行できます。モデルはチェーン内で計算された特徴を直接利用するため、アプリケーションが候補データを再構成する必要はありません。<a href="https://milvus.io/docs/rerank-with-xgboost.md">XGBoostによる再ランキング</a>でその手順を説明しています。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>図5：Function Chainは、商品フィールドを特徴（価格親和性、新しさ、人気）に変換し、セマンティックスコアと評価とともにXGBoostモデルに渡します。</span>
  </span>
</p>
<p>XGBoost以外にも、<code translate="no">rerank_model</code>を使用して、cross-encoder、Voyage AI、Cohereなどのサポートされているテキスト再ランキングモデルまたはサービスを呼び出すことができます。これらのモデルはクエリと各候補のテキストを一緒に読むため、どのパッセージが実際に質問に答えているかをより正確に判断できます。</p>
<p>2つのモデルタイプは異なるニーズに対応します。XGBoostは構造化されたビジネス特徴の結合に適していますが、テキスト再ランカーはコンテンツがクエリにどれだけ一致するかに焦点を当てます。ランキングの目的に合った関数とモデルを選択してください。</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">再ランキングの実行タイミングの選択：L0、L1、L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>候補のスコアリング方法を選択するだけでなく、Function Chainではいつスコアリングするかも選択できます。Milvus検索はステージで実行されます。各QueryNodeがセグメントを検索して結果を結合し、次にProxyがすべてのQueryNodeの結果を結合します。Function Chainはそのフローの3つのポイントに接続できます：</p>
<table>
<thead>
<tr><th>ステージ</th><th>実行場所</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>各セグメント上で、QueryNodeがセグメント結果を結合する前</td><td>ビジネスシグナルがどの候補を残すかを決定できるように早期に候補を再スコアリングするか、XGBoostでスコアリングします。</td></tr>
<tr><td>L1</td><td>各QueryNode上で、セグメント結果を結合した後</td><td>候補を上流に送信する前に、ローカルで並べ替えたり削減したりします。Milvus 3.0.1以降が必要です。</td></tr>
<tr><td>L2</td><td>Proxy内で、すべてのQueryNodeの結果が結合された後</td><td>最終的なマルチシグナルランキングを適用するか、外部の再ランクモデルを呼び出します。</td></tr>
</tbody>
</table><p>L0とL1は、Milvusが結果をグローバルに結合する前に実行され、Milvusは各ステージの後に候補を<code translate="no">$score</code>で再ソートします。したがって、より早い段階でビジネススコアを導入すると、最終的なTop-Kに到達する候補が変わることがあります。デスクEを思い出してください。その価格と評価が上位3つに入るべきなら、Eがまだプールにいる間にそのシグナルを適用する必要があります。</p>
<p>L2は、Milvusが結果を結合した後に実行されます。結合された候補プール（最終的なTop-Kよりも大きい場合があります）に対してランキングを調整しますが、以前の段階で除外された候補を復元することはできません。ほとんどのランキングポリシーでは、単一のL2チェーンで十分です。シグナルがどの候補を生き残らせるかを変える必要がある場合は、L0またはL1を使用してください。</p>
<p><strong>上記の鮮度ルールとネイティブXGBoostスコアリングの場合、Milvusはサーバー上で計算を実行します。</strong>アプリケーションはFunction Chainを含む1つの検索リクエストを送信し、再ランク付けされた結果を受け取ります。<strong>外部の再ランキングAPIを使用する場合、Milvusはアプリケーションに代わってその呼び出しを行います。</strong>アプリケーションは引き続き1つのリクエストを送信しますが、外部呼び出しには独自のネットワークレイテンシーと推論コストが追加されます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>図6：アプリケーション側のオーケストレーションには、別の再ランキングサービスと追加のラウンドトリップが必要です。Function Chainを使用すると、アプリは1つの検索リクエストを送信し、Milvusは再ランク付けされた結果を返します。</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain または組み込みランカー？<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>すでにWeighted、RRF、Decay、Boost、Model RankerなどのMilvus再ランク関数を使用している場合、そのまま動作し続けます。1つの標準的な戦略でニーズを満たせる場合は、組み込みランカーの方が簡単な選択肢です。Function Chainは、ランキングが単一のステップでは対応できなくなった場合に使用します。</p>
<ul>
<li><p>鮮度、人気度、セマンティックスコアなど、複数のシグナルを順番に組み合わせたい場合。</p></li>
<li><p><a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">ハイブリッド検索</a>のフュージョン後にビジネススコアリングや外部の再ランクモデルを使用したい場合（Milvus 3.0.3以降）。</p></li>
<li><p>L0またはL1で候補を早期に再スコアリングまたは絞り込みたい場合、またはXGBoostでスコアリングしたい場合。</p></li>
</ul>
<p>いくつかのルールが適用されます。Function ChainにはMilvus 3.0以降が必要です。通常の検索リクエストでは、組み込みランカー、検索イテレータ、<code translate="no">order_by</code>と組み合わせることはできません。また、Decay Rankerとは異なり、<code translate="no">fn.decay</code>は減衰係数のみを返すため、<code translate="no">num_combine</code>を介して自分で<code translate="no">$score</code>と組み合わせます。<a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Function Chainと再ランク関数の選択</a>では、既存のランカーを変換する方法を説明しています。</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Eコマース検索を超えて<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chainは、セマンティック類似性以外のシグナルが結果の順序付けに役立つ場合に適用されます。ニュース検索やコミュニティ検索では、公開時間、コンテンツの品質、人気度が投稿のランキングに役立ちます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>図7：記事を新しさ、人気度、読者の関心との一致度でランク付けするニュース検索。</span>
  </span>
</p>
<p>エンタープライズ知識ベースでは、ドキュメントのバージョン、更新時間、ソースの信頼性がセマンティック関連性と同じくらい重要になることがあります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>図8：2つのガイドが同等に関連する知識ベース検索では、最新バージョンが最初にランク付けされるべきです。</span>
  </span>
</p>
<p>エージェントツール検索では、各ツールが適用されるタイミング、履歴上の成功率、呼び出しコストをランキングで重み付けできます。メモリ検索では、レコードがどれだけ最近のものか、現在のタスクにどれだけ密接に関連しているかがより重要です。これらすべてのシナリオにおいて、検索は候補を提供し、ビジネス上の特徴量とモデルが最終的な順序を決定します。</p>
<p>セマンティックのみのランキングとシグナルベースの再ランキングは、Eコマース検索デモで直接比較できます：<a href="https://demos.milvus.io/function-chain-rerank/">Function Chainデモをお試しください</a>。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">結論<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>セマンティック検索は、関連するものを見つけ出します。Function Chainを使用すると、ビジネスがすでに追跡しているシグナルを使って、同じ検索リクエスト内で何を優先するかを決定できます。鮮度のような単純なルールから始め、シグナルが増えてきたらXGBoostに移行し、シグナルがどの候補を生き残らせるかを決定すべきか、それとも最終結果の順序だけに影響を与えるべきかに基づいてステージを選択します。</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">独自の検索でFunction Chainを試す<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Function Chainデモをお試しください</a>。ビジネスシグナルがランキングをどう変えるかを確認できます。</p></li>
<li><p><a href="https://milvus.io/docs/get-started-with-function-chain.md">Function Chainの始め方</a>に従って最初のチェーンを構築し、<a href="https://milvus.io/docs/function-chain-reference.md">Function Chainリファレンス</a>ですべてのオペレーターとステージのルールを確認してください。</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slackコミュニティ</a>に参加して、ランキング設定を共有し、質問してください。</p></li>
<li><p><a href="https://milvus.io/office-hours">無料のMilvus Office Hoursセッションを予約して</a>、当社のエンジニアとランキング要件について話し合ってください。</p></li>
</ul>
