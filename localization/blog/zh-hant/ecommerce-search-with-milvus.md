---
id: ecommerce-search-with-milvus.md
title: 如何使用 Milvus 建立生產級電子商務搜尋引擎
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
desc: 學習如何使用 Milvus 建置一個生產就緒的電子商務搜尋引擎，運用多模態搜尋、篩選、重新排序與彙總功能。
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>電子商務是搜尋引擎最嚴苛的使用情境之一，需要涵蓋廣泛的能力。一方面，購物者期望即使在數百萬項產品的目錄中，也能在瞬間找到正確的產品。另一方面，商家希望在幫助購物者找到所需產品的同時，也能推廣自己想促銷的商品。決定要顯示哪些產品以及顯示順序，意味著要衡量相關性、價格、客戶評分以及其他許多商業考量。</p>
<p>要大規模滿足這些需求，對電子商務搜尋團隊來說有四大挑戰。Milvus 將檢索、篩選、重新排序與彙總結合在單一引擎中，解決了這些挑戰。</p>
<table>
<thead>
<tr><th><strong>電子商務搜尋挑戰</strong></th><th><strong>Milvus 如何協助</strong></th></tr>
</thead>
<tbody>
<tr><td>購物者通常只用幾個關鍵字或上傳的照片來表達他們想要的東西。</td><td><strong>多模態檢索</strong>讓購物者可以透過文字或圖片搜尋產品照片。針對文字查詢，混合搜尋也能比對產品標題中的關鍵字。</td></tr>
<tr><td>通常需要嚴格的篩選規則，以排除類別錯誤或屬性不符的產品。</td><td><strong>屬性與文字篩選器</strong>可以依類別限制結果、強制規定寬度上限，或要求產品描述中包含特定詞組。</td></tr>
<tr><td>排序通常涉及複雜的商業規則，需要將相關性與價格、客戶評分和上架日期一起衡量。</td><td><strong>函數鏈</strong>（Function Chain）會計算商業訊號，並將其與相關性分數一起傳遞給排序模型。</td></tr>
<tr><td>品牌數量與起價需要反映購物者目前的篩選條件。</td><td><strong>搜尋彙總</strong>會依品牌將篩選後的候選項目分組，並計算每組的數量與最低價格。</td></tr>
</tbody>
</table>
<p>讓我們看看，當購物者在傢具零售商的網站上，於由 Milvus 驅動的搜尋框中輸入 <em>compact dark walnut desk</em> 時，會發生什麼事。</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. 搜尋產品照片與標題<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以商店目錄中的 <em>Timbermark Custom Walnut Studio Desk</em>（SKU 101）為例。它的標題包含 <em>walnut</em> 與 <em>desk</em>，但幾乎沒有提到表面處理有多深色。這就是產品照片派上用場的地方。</p>
<p>CLIP 風格的模型會將文字與影像映射到共享的向量空間，因此購物者可以用一段描述或一張上傳的圖片，來搜尋同一個產品照片索引。</p>
<p>在我們的例子中，我們在載入目錄時對產品照片進行編碼，並在搜尋時對購物者的文字進行編碼。Milvus 會將查詢向量與照片嵌入進行比較，並使用 BM25 搜尋產品標題。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>緊湊型深色胡桃木書桌的產品照片與標題檢索</span>
  </span>
</p>
<p>BM25 與餘弦相似度使用不同的評分尺度。倒數排名融合（RRF）會根據每個產品在兩個清單中的排名來結合結果。</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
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
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. 依類別、商品屬性與文字進行篩選<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>電子商務搜尋通常需要依商品類別以及尺寸、材質等屬性進行精確篩選。Milvus 支援多種在檢索期間套用這些篩選條件的方式，端視產品資訊在目錄中的儲存方式而定。</p>
<table>
<thead>
<tr><th><strong>篩選</strong></th><th><strong>使用情境</strong></th><th><strong>範例</strong></th></tr>
</thead>
<tbody>
<tr><td>純量</td><td>類別與標籤</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>產品規格</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>描述中的關鍵字</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>描述中的詞組</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>假設購物者只有 120 公分的空間可以放置書桌。由於尺寸存放在 JSON 欄位中，只要對寬度加上簡單的範圍篩選，就能排除任何太寬的商品。</p>
<p>材質就比較棘手一點。有些賣家會將材質放在專屬欄位，有些則只在商品描述中提及。</p>
<p>對於想找 <em>實木書桌</em> 的購物者，關鍵字篩選可能會回傳 <em>貼皮書桌搭配實木桌腳</em>。描述中包含所有三個字詞，但 <em>實木</em> 僅描述桌腳。詞組篩選也會檢查字詞順序與間距，因此在此範例中會排除該商品。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>實木書桌的關鍵字與詞組比對</span>
  </span>
</p>
<p><code translate="no">slop</code> 參數可限制字詞在精確比對中能偏離原本位置多少。設為 2 時，也會允許如「<em>實木居家辦公書桌</em>」這樣的描述。</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. 使用商業訊號重新排序產品<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>當兩張桌子在查詢比對上同樣匹配時，價格較低的那張應該排在評價較好的那張前面嗎？</p>
<p>假設零售商已訓練一個 XGBoost 模型來做出這項取捨。透過函式鏈（Function Chain），Milvus 會在搜尋期間於伺服器上準備輸入並執行模型。</p>
<p>該模型使用五個輸入，包括語意相似度分數與客戶評分。函式鏈會從商品目錄資料中計算其餘三個輸入。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="傳入 XGBoost 重新排序模型的五個輸入" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>傳入 XGBoost 重新排序模型的五個輸入</span>
  </span>
</p>
<ul>
<li><strong>熱門程度</strong>結合過去 30 天的點擊數與銷售量，並分別賦予各自的權重。</li>
<li><strong>價格親和度</strong>偏好較低的價格。在示範中，此特徵在 500 美元時線性下降至 0.5，並在該價格以上維持持平。</li>
<li><strong>新穎度</strong>會給予較新的商品列表較高的分數。</li>
</ul>
<p>前三個 <code translate="no">.map()</code> 呼叫會計算這些特徵。最後一個呼叫會將全部五個輸入傳遞給 XGBoost，並將模型的預測寫入 <code translate="no">$score</code>。</p>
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
<p>僅依語意相似度排序時，7,999 美元的桌子（SKU 101）會排在第一位。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="桌子在語意相似度排序下與經 XGBoost 重新排序後的排名" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>桌子在語意相似度排序下與經 XGBoost 重新排序後的排名</span>
  </span>
</p>
<p>一旦 XGBoost 將價格、客戶評分及其他商業訊號納入考量，該桌子便會降至第六名，而 155.90 美元的桌子（SKU 102）則從第二名升至第一名。</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">函式鏈如何讓排名邏輯更容易維護</h3><p>在 Elasticsearch 原生的學習排序（Learning to Rank）工作流程中，搜尋請求會透過 ID 引用已部署的模型。若要檢查熱門程度這類特徵是如何計算的，開發人員需要在模型設定中查詢其查詢模板。</p>
<p>使用 Milvus 時，開發人員可以在同一個函式鏈中，檢視點擊數與銷售量如何組合成熱門程度分數，以及該分數如何傳遞給 XGBoost。這使得排名邏輯更容易理解與維護。結合函式鏈的 XGBoost 重新排序功能已內建於開源版 Milvus 中。</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. 使用搜尋聚合建立品牌篩選器<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 <em>compact dark walnut desk</em> 的結果頁面上，側邊欄協助購物者在縮小搜尋範圍之前比較品牌。每個品牌名稱旁都會顯示相符商品數量與起價。</p>
<p>產品清單會顯示排名最高的書桌，而品牌篩選器則會彙總更廣泛的候選商品範圍。為了產生側邊欄，我們使用相同的類別與屬性篩選條件，針對產品照片另外執行一次向量搜尋。<code translate="no">SearchAggregation</code> 會依品牌將候選商品分組。</p>
<p>在這個範例中，<code translate="no">TopHits(size=2)</code> 會為每個品牌保留最多兩個候選商品。</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>以 Timbermark 為例，兩個價格中較低者會成為購物者在側邊欄看到的起價。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="品牌篩選器，顯示相符商品數量與起價" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>品牌篩選器，顯示相符商品數量與起價</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Milvus 如何降低端到端搜尋延遲<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在傳統的電子商務搜尋架構中，應用程式通常會擷取遠多於顯示數量的產品。它需要每個候選商品的資料來計算分面計數，並為獨立的評分服務準備輸入資料。隨著候選商品池擴大，在服務之間傳輸這些資料會佔用更多的延遲預算。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="電子商務搜尋中，有無伺服器端重新排序與彙總的資料流程" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>電子商務搜尋中，有無伺服器端重新排序與彙總的資料流程</span>
  </span>
</p>
<p>在 Milvus 內部執行檢索、篩選、重新排序與彙總，可將中間結果保留在伺服器上，並消除往返獨立評分服務的過程。</p>
<p>對電子商務團隊而言，資料傳輸所省下的時間，為改善搜尋品質留下更多空間。他們可以利用這些時間評估更廣泛的產品，或在達成相同延遲目標的同時，執行更精密的排序模型。</p>
<h2 id="References" class="common-anchor-header">參考資料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">互動式電子商務重新排序示範</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">示範原始碼儲存庫</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">函式鏈參考</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">關鍵字比對</a>, <a href="https://milvus.io/docs/phrase-match.md">片語比對</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSON 欄位</a>, <a href="https://milvus.io/docs/json-operators.md">JSON 運算子</a>, <a href="https://milvus.io/docs/json-indexing.md">JSON 索引</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">搜尋彙總參考</a></li>
</ul>
