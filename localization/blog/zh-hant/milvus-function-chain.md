---
id: milvus-function-chain.md
title: Milvus 函式鏈：在單一請求中以您的業務邏輯進行搜尋與重新排序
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
desc: Milvus 3.0 的函式鏈可在單一搜尋請求內執行從新鮮度衰減到 XGBoost 模型的重新排序邏輯。
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>假設有人搜尋「適合小型辦公室的深色木質書桌」。向量搜尋會傳回數張照片與描述符合查詢條件的書桌。然而，最接近的相符結果可能遠超出購物者的預算，或者有足夠多的負面評價讓人猶豫不決。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>圖 2：「適合小型辦公室的深色木質書桌」的語意搜尋結果。語意關聯度最高的相符品售價 7,999 美元，30 天內售出 10 件。</span>
  </span>
</p>
<p>語意關聯度最高的結果不一定對業務最有利。價格、銷售量與顧客評價都會影響哪張書桌應該排在第一位。同樣的問題也出現在企業知識庫中：文件的版本、最後更新時間與來源，其重要性可能不亞於語意關聯度。</p>
<p>這些需求有一部分適合放在篩選器中。如果購物者設定最高價格或最低評價，就可以排除超出這些限制的產品。排序則不同：可能有多個項目符合條件，而價格偏好、評價與銷售量等訊號決定了它們的順序。</p>
<p>開發人員通常在應用程式中處理這類排序。他們從向量資料庫取出候選項目、為每個項目計算特徵、呼叫排序模型，然後重新排列結果。如果你曾經為了在自己的程式碼中依照評價或刊登日期重新排序，而從 Milvus 拉取比實際需要大得多的 top-K，你就知道代價是什麼：額外的資料傳輸、多一個需要維護的服務，以及那些根本進不了 top-K 的候選項目。<strong>Milvus 3.0 引入了 Function Chain，將特徵計算、分數組合與模型重新排序直接帶入搜尋請求本身。</strong>你可以在搜尋期間套用業務排序規則，而不需要在應用程式中維護獨立的排序工作流程。它與篩選器在同一個搜尋請求中並行運作：篩選器縮小候選範圍，Function Chain 決定它們的順序。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>圖 3：使用 Function Chain 時，Milvus 會在單一請求中完成候選項目擷取、業務特徵計算、XGBoost 評分，並傳回重新排序後的結果。</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">將重新排序移入資料庫<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>當你要求前三筆結果時，單就語意相似度而言，前三名可能是 A、B、C。一旦納入產品屬性，前三名可能變成 E、C、A。如果應用程式只收到 A、B、C，它就永遠沒有機會為 E 評分。</p>
<p>在資料庫內部執行排序邏輯，讓你能在候選池縮小到應用程式最終收到的結果之前，先將這些訊號套用於更大的候選集合。如此一來，像 E 這樣更符合條件的項目就能入選。應用程式需要傳輸的候選項目也更少，需要協調的步驟也更少。</p>
<p>先從一個簡單的例子開始：<strong>結合語意關聯度與商品新鮮度來重新排序候選項目</strong>。原始的刊登時間戳記只記錄了商品何時上架。它與相似度分數不在同一個尺度上，也無法表達舊商品應該多快被降低權重。因此，這個例子使用 <code translate="no">decay</code> 將刊登時間戳記轉換為介於 0 到 1 之間的 <code translate="no">freshness</code> 分數，然後使用 <code translate="no">num_combine</code> 將語意關聯度的權重設為 0.8、<code translate="no">freshness</code> 的權重設為 0.2。</p>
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
<p>這兩個 <code>.map()</code> 呼叫各自負責不同的工作。第一個呼叫對 <code>release_epoch</code> 套用指數衰減，並將結果儲存在 <code>freshness</code> 中。當 scale 設為 180 天時，180 天前刊登的商品會得到 0.5 的新鮮度分數。</p>
<p>第二個 <code>.map()</code> 讀取原始的 <code>$score</code> 與新計算出的 <code>freshness</code>，計算它們的加權總和，然後寫回 <code>$score</code>。由於鏈在 L0 階段執行，Milvus 接著會自行依照新的 <code>$score</code> 對候選項目重新排序。</p>
<p><code>freshness</code> 只存在於鏈中，因此你不需要事先將它儲存在集合中。若要新增另一個排序訊號，請加入另一個 <code>.map()</code> 步驟，並重複使用鏈中先前計算好的特徵。</p>
<p>在設定權重之前，請先檢查向量搜尋結果的分數範圍與排序方向，尤其是在使用不同的<a href="https://milvus.io/docs/metric.md">距離度量</a>時。</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Function Chain 能計算什麼<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>除了 <code translate="no">decay</code> 與 <code translate="no">num_combine</code> 之外，Function Chain 也支援四捨五入與模型評分：</p>
<table>
<thead>
<tr><th>功能</th><th>使用方式</th><th>適用階段</th></tr>
</thead>
<tbody>
<tr><td>結合數值訊號（<code translate="no">num_combine</code>）</td><td>將點擊數與銷售量結合成熱門度分數，或為關聯度與品質分數指定不同的權重。</td><td>L0、L1、L2</td></tr>
<tr><td>套用衰減（<code translate="no">decay</code>）</td><td>將時間、距離或價格偏好轉換為連續分數。結果離偏好值越遠，分數越低。</td><td>L0、L1、L2</td></tr>
<tr><td>數值四捨五入（<code translate="no">round_decimal</code>）</td><td>將數值四捨五入到下一步計算所需的小數位數。</td><td>L0、L1、L2</td></tr>
<tr><td>使用 XGBoost 評分（<code translate="no">xgboost</code>）</td><td>使用訓練好的 XGBoost 模型對多個結構化特徵進行候選項目評分，捕捉固定權重難以表達的關係。</td><td>L0</td></tr>
<tr><td>文字重新排序（<code translate="no">rerank_model</code>）</td><td>使用受支援的重新排序服務來評估每個候選項目的文字對查詢的回應程度。</td><td>L2</td></tr>
</tbody>
</table>
<p>當偏好是逐漸變化時，衰減就非常有用。例如，在新聞搜尋中，較舊的文章可以逐步降低權重，而不是突然被切斷。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>圖 4：指數衰減將商品年齡轉換為新鮮度分數：新刊登時為 1.00，180 天時為 0.50，360 天時為 0.25。</span>
  </span>
</p>
<p>同樣的模式也適用於距離與價格等其他數值欄位。調整參考點、衰減尺度與權重，可以形塑不同的排序策略。搜尋歷史記錄時可以將中心放在使用者關注的日期上，而搜尋近期新聞時則可以給予新鮮度更高的權重。</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">從手寫規則到模型驅動的重新排序<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>當你只有少數幾個關係明確的訊號時，手寫規則通常就已足夠。一旦排序涉及許多以非線性方式互動的特徵，固定權重就很難捕捉實際的業務目標。</p>
<p>Function Chain 可以執行訓練好的 XGBoost 模型，將特徵計算與模型評分串連起來。在電子商務搜尋中，你可以使用 <code translate="no">num_combine</code> 從點擊數與銷售量推導出熱門度，使用 <code translate="no">decay</code> 為價格偏好與新鮮度評分，然後將這些特徵連同語意分數與評價一起傳入 XGBoost，產生新的排序分數。</p>
<p>你可以離線訓練 XGBoost 模型，以 UBJ 格式匯出，在 Milvus 中註冊為檔案資源，然後在 L0 階段執行推論。模型直接消費鏈中計算出的特徵，因此應用程式不需要重新組裝候選資料。<a href="https://milvus.io/docs/rerank-with-xgboost.md">使用 XGBoost 重新排序</a>一文會逐步說明這些步驟。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>圖 5：Function Chain 將商品欄位轉換為特徵（價格親和度、新鮮度與熱門度），並連同語意分數與評價一起傳遞給 XGBoost 模型。</span>
  </span>
</p>
<p>除了 XGBoost 之外，你也可以使用 <code translate="no">rerank_model</code> 呼叫受支援的文字重新排序模型或服務，例如 cross-encoder、Voyage AI 或 Cohere。這些模型會同時讀取查詢與每個候選項目的文字，因此能更精確地判斷哪段文字真正回答了問題。</p>
<p>這兩種類型的模型滿足不同的需求。XGBoost 更適合結合結構化的業務特徵，而文字重新排序器則專注於內容與查詢的匹配程度。請選擇符合你排序目標的函式與模型。</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">選擇重新排序的執行時機：L0、L1 或 L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>除了選擇如何為候選項目評分之外，Function Chain 也讓你能選擇何時評分。Milvus 搜尋是分階段執行的：每個 QueryNode 搜尋各自的 segment 並合併結果，然後 Proxy 再合併所有 QueryNode 的結果。Function Chain 可以掛載在這個流程中的三個位置：</p>
<table>
<thead>
<tr><th>階段</th><th>執行位置</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>在每個 segment 上，於 QueryNode 合併 segment 結果之前</td><td>及早重新評分候選項目，讓業務訊號決定哪些項目能留下來，或使用 XGBoost 評分。</td></tr>
<tr><td>L1</td><td>在每個 QueryNode 上，於合併 segment 結果之後</td><td>在送往上游之前，先於本機端重新排序或裁減候選項目。需要 Milvus 3.0.1 或更新版本。</td></tr>
<tr><td>L2</td><td>在 Proxy 中，於所有 QueryNode 的結果合併之後</td><td>套用最終的多訊號排序，或呼叫外部重新排序模型。</td></tr>
</tbody>
</table><p>L0 和 L1 在 Milvus 全域合併結果之前執行，Milvus 會在每個階段之後依 <code translate="no">$score</code> 重新排序候選項目。因此，在較早階段引入業務分數，可以改變哪些候選項目能進入最終的 Top-K。回想一下 E 書桌：如果它的價格和評分應該讓它進入前三名，那麼這些訊號必須在 E 還在候選池中時就套用。</p>
<p>L2 在 Milvus 合併結果之後執行。它會針對合併後的候選池（可能大於最終的 Top-K）精煉排序，但無法恢復在較早階段被丟棄的候選項目。對大多數排序策略而言，單一的 L2 鏈就足夠了。當某個訊號需要改變哪些候選項目能存活時，才需要用到 L0 或 L1。</p>
<p><strong>對於上方的新鮮度規則和原生 XGBoost 評分，Milvus 會在伺服器上執行計算。</strong> 應用程式只需提交一個帶有 Function Chain 的搜尋請求，就能收到重新排序的結果。 <strong>如果您使用外部重新排序 API，Milvus 會代表應用程式發起該呼叫。</strong> 應用程式仍然只發送一個請求，但外部呼叫會增加自身的網路延遲和推論成本。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>圖 6：應用程式端的編排需要獨立的重新排序服務和額外的來回傳輸。使用 Function Chain 時，應用程式只需發送一個搜尋請求，Milvus 就會回傳重新排序的結果。</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain 還是內建排序器？<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果您已經在使用 Milvus 的重新排序函式，例如 Weighted、RRF、Decay、Boost 或 Model Ranker，它仍然可以正常運作。當單一標準策略能滿足需求時，內建排序器是較簡單的選擇。Function Chain 則適用於排序流程超出單一步驟的情境：</p>
<ul>
<li><p>您想要依序結合多個訊號，例如新鮮度、熱門程度和語意分數。</p></li>
<li><p>您想要在<a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">混合搜尋</a>融合（Milvus 3.0.3 或更新版本）之後，套用業務評分或外部重新排序模型。</p></li>
<li><p>您想要在早期的 L0 或 L1 階段重新計分或裁減候選項目，或使用 XGBoost 為它們評分。</p></li>
</ul>
<p>有幾個規則需要遵守。Function Chain 需要 Milvus 3.0 或更新版本。在一般搜尋請求中，它不能與內建排序器、搜尋迭代器或 <code translate="no">order_by</code> 結合使用。此外，與 Decay Ranker 不同，<code translate="no">fn.decay</code> 只回傳衰減因子，因此您必須透過 <code translate="no">num_combine</code> 自行將它與 <code translate="no">$score</code> 結合。<a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">選擇 Function Chain 與重新排序函式</a> 說明了如何轉換現有的排序器。</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">電子商務搜尋之外<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>當語意相似度以外的訊號也應協助排序結果時，Function Chain 就適用。在新聞和社群搜尋中，發布時間、內容品質和熱門程度都有助於文章排序。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>圖 7：新聞搜尋依文章的新近程度、熱門程度，以及與讀者興趣的匹配度來排序。</span>
  </span>
</p>
<p>在企業知識庫中，文件版本、更新時間和來源可信度可能與語意相關性同樣重要。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>圖 8：知識庫搜尋中，兩份指南的相關性相同，而最新版本應排在最前面。</span>
  </span>
</p>
<p>對於代理工具檢索，排序可以衡量每個工具的適用時機、歷史成功率，以及呼叫成本。對於記憶檢索，記錄的新近程度，以及它與目前任務的關聯程度則更為重要。在以上所有情境中，檢索負責提供候選項目，而業務特徵與模型則決定最終順序。</p>
<p>您可以直接在電子商務搜尋示範中比較僅使用語意的排序與基於訊號的重新排序：<a href="https://demos.milvus.io/function-chain-rerank/">試用 Function Chain 示範</a>。</p>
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
    </button></h2><p>語意搜尋負責找出相關的內容。Function Chain 讓您能在同一個搜尋請求中，使用您業務已在追蹤的訊號，來決定什麼排在最前面。從像新鮮度這樣簡單的規則開始，當訊號變多時再改用 XGBoost，並根據某個訊號應該決定哪些候選項目能存活，還是只影響最終結果的排序，來選擇套用的階段。</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">在您自己的搜尋中試用 Function Chain<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">試用 Function Chain 示範</a>，看看業務訊號如何改變排序。</p></li>
<li><p>依照<a href="https://milvus.io/docs/get-started-with-function-chain.md">開始使用 Function Chain</a> 建立您的第一條鏈，並參閱 <a href="https://milvus.io/docs/function-chain-reference.md">Function Chain 參考</a> 了解每個運算子與階段規則。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社群</a>，分享您的排序設定並提出問題。</p></li>
<li><p><a href="https://milvus.io/office-hours">預約免費的 Milvus Office Hours 時段</a>，與我們的工程師一起討論您的排序需求。</p></li>
</ul>
