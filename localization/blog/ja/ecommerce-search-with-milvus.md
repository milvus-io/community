---
id: ecommerce-search-with-milvus.md
title: Milvusを使用した本番環境対応Eコマース検索エンジンの構築方法
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: Milvusを使用して、マルチモーダル検索、フィルタリング、リランキング、および集約を活用した、本番環境対応のEコマース検索エンジンの構築方法を学びます。
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>Eコマースは、検索エンジンにとって最も要求の厳しいユースケースの1つであり、幅広い機能が必要です。一方で、買い物客は、数百万点のカタログの中でも、一瞬のうちに適切な商品を見つけられることを期待しています。もう一方では、販売者は買い物客が求める商品を見つけやすくしながら、販売者が宣伝したい商品も表示したいと考えています。どの商品をどの順番で表示するかを決めるには、関連性、価格、顧客評価、その他多くのビジネス上の考慮事項を比較検討する必要があります。</p>
<p>これらの要求を大規模に満たすことは、Eコマース検索チームにとって4つの重要な課題です。Milvusは、検索、フィルタリング、再ランキング、集約を単一のエンジンで組み合わせることで、これらの課題に対応します。</p>
<table>
<thead>
<tr><th><strong>Eコマース検索の課題</strong></th><th><strong>Milvusの支援方法</strong></th></tr>
</thead>
<tbody>
<tr><td>買い物客は、多くの場合、わずかなキーワードやアップロードした写真だけで欲しいものを表現します。</td><td><strong>マルチモーダル検索</strong>により、買い物客はテキストまたは画像で商品写真を検索できます。テキストクエリの場合、ハイブリッド検索が商品タイトル内のキーワードもマッチングできます。</td></tr>
<tr><td>カテゴリや属性が異なる商品を除外するには、厳密なフィルタリングルールが必要になることがよくあります。</td><td><strong>属性フィルターとテキストフィルター</strong>は、カテゴリで結果を制限したり、幅の上限を適用したり、商品説明に語句を必須にしたりできます。</td></tr>
<tr><td>ランキングでは、関連性に加えて価格、顧客評価、掲載日を考慮する複雑なビジネスルールが使われることがよくあります。</td><td><strong>Function Chain</strong>はビジネスシグナルを計算し、関連性スコアとともにランキングモデルに渡します。</td></tr>
<tr><td>ブランド件数と開始価格は、買い物客が現在適用しているフィルターを反映する必要があります。</td><td><strong>検索集約</strong>は、フィルタリングされた候補をブランドごとにグループ化し、各グループの件数と最低価格を計算します。</td></tr>
</tbody>
</table>
<p>家具小売サイトのMilvusを搭載した検索ボックスに、買い物客が<em>コンパクトなダークウォールナットデスク</em>と入力したときの動作を見てみましょう。</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. 商品写真とタイトルの検索<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ストアのカタログにある<em>Timbermark Custom Walnut Studio Desk</em>（SKU 101）を考えてみましょう。タイトルには<em>walnut</em>と<em>desk</em>が含まれていますが、仕上げがどれほど暗いかについてはあまり説明されていません。そこで役立つのが商品写真です。</p>
<p>CLIPスタイルのモデルはテキストと画像を共通のベクトル空間にマッピングするため、買い物客は同じ商品写真のインデックスを、説明文またはアップロードした画像で検索できます。</p>
<p>この例では、カタログを読み込むときに商品写真をエンコードし、検索時に買い物客のテキストをエンコードします。Milvusはクエリベクトルを写真の埋め込みと比較し、BM25を使用して商品タイトルを検索します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>コンパクトなダークウォールナットデスクの商品写真とタイトルの検索</span>
  </span>
</p>
<p>BM25とコサイン類似度は異なるスコアリングスケールを使用します。Reciprocal rank fusion（RRF）は、2つのリスト内で各商品がどの位置にランクされているかに基づいて結果を結合します。</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. カテゴリ、商品属性、テキストによるフィルタリング<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Eコマース検索では、商品カテゴリやサイズ、素材などの属性による正確なフィルタリングが頻繁に必要になります。Milvusは、カタログ内での商品情報の保存方法に応じて、検索時にこれらのフィルターを適用するいくつかの方法をサポートしています。</p>
<table>
<thead>
<tr><th><strong>フィルター</strong></th><th><strong>ユースケース</strong></th><th><strong>例</strong></th></tr>
</thead>
<tbody>
<tr><td>スカラー</td><td>カテゴリとタグ</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>商品仕様</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>説明文のキーワード</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>説明文のフレーズ</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>買い物客がデスク用に使えるスペースが120cmしかないとしましょう。寸法がJSONフィールドに保存されている場合、幅に対する単純な範囲フィルターで、それより広いものを除外できます。</p>
<p>素材はもう少し複雑です。専用フィールドで指定する出品者もいれば、商品説明にのみ記載する出品者もいます。</p>
<p><em>無垢材デスク</em>を探している買い物客に対して、キーワードフィルターは<em>無垢材の脚付きラミネートデスク</em>を返すかもしれません。説明文には3つの単語がすべて含まれていますが、<em>無垢材</em>は脚だけを表しています。フレーズフィルターは単語の順序と間隔もチェックするため、この例ではその商品を除外します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>無垢材デスクのキーワードマッチングとフレーズマッチング</span>
  </span>
</p>
<p><code translate="no">slop</code>パラメータは、完全一致時の単語の位置からどれだけずれてよいかを制限します。これを2に設定すると、<em>無垢材のホームオフィスデスク</em>のような説明文も許可されます。</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. ビジネスシグナルによる商品の再ランキング<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>2つのデスクがクエリに同等に一致した場合、より安い方がレビューの良い方より上位にランクされるべきでしょうか？</p>
<p>小売業者がそのトレードオフを判断するためにXGBoostモデルを訓練したと仮定します。Function Chainを使用すると、Milvusは入力を準備し、検索中にサーバー上でモデルを実行します。</p>
<p>このモデルは、セマンティック類似度スコアと顧客評価を含む5つの入力を使用します。Function Chainは、残りの3つをカタログデータから計算します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>XGBoost再ランキングモデルへの5つの入力</span>
  </span>
</p>
<ul>
<li><strong>人気度</strong>は、過去30日間のクリック数と売上を、それぞれ別の重みで組み合わせます。</li>
<li><strong>価格親和性</strong>は、より低い価格を優先します。デモでは、この特徴量は$500で線形に0.5まで低下し、それ以上の価格では一定のままです。</li>
<li><strong>新しさ</strong>は、より新しいリスティングに高いスコアを与えます。</li>
</ul>
<p>最初の3つの<code translate="no">.map()</code>呼び出しがこれらの特徴量を計算します。最後の呼び出しは、5つの入力をすべてXGBoostに渡し、モデルの予測を<code translate="no">$score</code>に書き込みます。</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>セマンティック類似度のみでランク付けすると、$7,999のデスク（SKU 101）が1位になります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>セマンティック類似度とXGBoost再ランキング後のデスクのランキング</span>
  </span>
</p>
<p>XGBoostが価格、顧客評価、その他のビジネスシグナルを考慮すると、そのデスクは6位に下がり、$155.90のデスク（SKU 102）は2位から1位に移動します。</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Function Chainがランキングロジックを保守しやすくする方法<button data-href="#How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3>
<p>ElasticsearchのネイティブなLearning to Rankワークフローでは、検索リクエストがデプロイされたモデルをIDで参照します。人気度のような特徴量がどのように計算されるかを確認するには、開発者はモデル設定内のクエリテンプレートを調べる必要があります。</p>
<p>Milvusを使用すると、開発者はクリック数と売上がどのように組み合わされて人気度スコアになるか、またそのスコアがどのようにXGBoostに渡されるかを、すべて同じFunction Chain内で確認できます。これにより、ランキングロジックが理解しやすく、保守しやすくなります。Function ChainによるXGBoost再ランキングは、オープンソースのMilvusに組み込まれています。</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. 検索集約によるブランドフィルタの構築<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><em>コンパクトダークウォルナットデスク</em>の結果ページでは、サイドバーが検索を絞り込む前に買い物客がブランドを比較するのに役立ちます。各ブランド名は、一致件数と開始価格とともに表示されます。</p>
<p>製品リストは最もランクの高いデスクを表示し、ブランドフィルターはより広い候補プールを要約します。サイドバーには、同じカテゴリと属性フィルターを使用して、製品写真に対して別のベクトル検索を実行します。<code translate="no">SearchAggregation</code> は候補をブランドごとにグループ化します。</p>
<p>この例では、<code translate="no">TopHits(size=2)</code> はブランドごとに最大2件の候補を保持します。</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Timbermark の場合、2つの価格のうち低い方が、買い物客がサイドバーで見る開始価格になります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>一致する商品数と開始価格を表示するブランドフィルター</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Milvus がエンドツーエンドの検索レイテンシを短縮する仕組み<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>従来のEコマース検索アーキテクチャでは、アプリケーションは表示するよりもはるかに多くの商品を取得することがよくあります。ファセット数を計算し、別のスコアリングサービスへの入力を準備するために、各候補のデータが必要です。候補プールが大きくなるにつれて、サービス間でのデータ移動がレイテンシ予算の多くを占めるようになります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>サーバーサイドの再ランキングと集約の有無によるEコマース検索のデータフロー</span>
  </span>
</p>
<p>Milvus 内で検索、フィルタリング、再ランキング、集約を実行すると、中間結果がサーバー上に保持され、別のスコアリングサービスへの往復が不要になります。</p>
<p>Eコマースチームにとって、データ転送の時間が節約されることで、検索品質を向上させる余裕が生まれます。その時間を、より幅広い製品の評価や、より高度なランキングモデルの実行に充てることで、同じレイテンシ目標を達成できます。</p>
<h2 id="References" class="common-anchor-header">参考<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">インタラクティブなEコマース再ランキングデモ</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">デモソースリポジトリ</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">ファンクションチェーンリファレンス</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">キーワードマッチ</a>、<a href="https://milvus.io/docs/phrase-match.md">フレーズマッチ</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSONフィールド</a>、<a href="https://milvus.io/docs/json-operators.md">JSON演算子</a>、<a href="https://milvus.io/docs/json-indexing.md">JSONインデックス</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">検索集約リファレンス</a></li>
</ul>
