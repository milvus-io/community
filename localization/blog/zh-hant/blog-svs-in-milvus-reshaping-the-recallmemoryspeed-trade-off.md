---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: SVS 在 Milvus 中：重塑召回率—記憶體—速度的權衡取捨
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana 搭配 LeanVec 壓縮，在 95% 召回率下，無論是 QPS 還是延遲都勝過 HNSW SQ8；當召回率攀升至 98% 和 99%
  時，HNSW SQ8 早已不堪負荷，而 SVS Vamana 仍能持續發揮，且比 HNSW FP16
  更快達到目標——其記憶體占用更讓您在大規模部署時輕鬆控制成本。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>更新（2026 年 12 月）：</strong> SVS 現在在 Milvus v3.0.7+ 的 x86-64 映像中預設啟用。請參閱下方的「啟用 SVS」。</p>
</blockquote>
<p>每個生產環境的向量索引在搜尋時都必須面對同樣的取捨：<strong>高召回率、小記憶體佔用和快速查詢</strong> — 你很少能同時三者兼得。提高召回率，通常就要付出代價：可能是記憶體（你放棄了壓縮），或是延遲（你擴大搜尋範圍，直到吞吐量崩潰）。而且這還只是在搜尋時 — 建立索引本身就是一項成本，尤其是圖形索引。Milvus 的<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本最佳化指南</a>明確指出了這個取捨：對於成本敏感的負載，它建議使用<code translate="no">IVF_SQ8</code>，因為可節省約 4 倍的記憶體；同時將 HNSW 標記為記憶體需求高的選擇，只有在「延遲比成本更重要時」才需要動用。</p>
<p>但有許多生產環境的工作負載<em>確實</em>需要 HNSW 等級的速度和召回率 — RAG 管道、代理式檢索和推薦系統都對 top-k 中遺漏的項目很敏感，而且越來越想把召回率推高到量化 HNSW 輕鬆達到的約 95% 以上。減輕 HNSW 記憶體成本的常見方法是純量量化：<code translate="no">HNSW_SQ</code>（由<a href="https://github.com/facebookresearch/faiss">Faiss</a>支援）搭配<code translate="no">SQ8</code>會將每個維度量化為 8 位元，讓你在遠低於全精度記憶體的用量下，獲得快速且約 95% 召回率的搜尋。這是大多數團隊採用的務實高效能基準 — 但一旦你需要超過 95% 的召回率，它就開始出現破綻。</p>
<p><strong>SVS Vamana</strong>是 Milvus 中的新索引，建構在 Intel 的<a href="https://github.com/intel/ScalableVectorSearch">可擴展向量搜尋（SVS）</a>函式庫之上，改變了這項取捨的計算方式。在啟用<strong>LeanVec</strong>壓縮後 — 我們稱之為<strong>SVS LeanVec</strong> — 它的召回率對 QPS 曲線在整個操作範圍內都高於 HNSW SQ8 和 HNSW FP16 — 在任何給定的召回率下都有更高的吞吐量和更低的延遲，而且隨著你提高召回率，領先幅度還會擴大，同時遠離 FP16 的記憶體成本。它<strong>大幅改變</strong>了大多數團隊視為固定的召回率／記憶體／效能取捨。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M，k=10：SVS LeanVec 在整個召回率範圍內，吞吐量（左圖，越高越好）和延遲（右圖，越低越好）都佔據領先地位。</em></p><p>這篇文章會說明 SVS Vamana 和 LeanVec 實際上做了什麼、為什麼記憶體是決定帳單的關鍵軸線，然後展示四個資料集在生產環境中真正重要的指標上的數據：<strong>每秒查詢數、P99 延遲、載入時間、記憶體佔用，以及將它們串聯起來的指標——每 GB 吞吐量。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">為什麼這個取捨實際上是成本問題<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>召回率、記憶體和速度</strong>之所以相互糾纏，是因為歸根究底在於成本。對記憶體型向量索引而言，記憶體就是帳單的去向——同一份<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本優化指南</a>指出，你<strong>85–90%</strong>的支出都花在這裡，因為將向量及其圖結構常駐於 RAM 才能讓搜尋快速。因此，可操控的槓桿很簡單：</p>
<ul>
<li><strong>更強力壓縮</strong> → 更便宜，但除非擴大搜尋範圍，否則召回率會下降。</li>
<li><strong>擴大搜尋範圍</strong> → 召回率恢復，但延遲與每次查詢成本升高。</li>
<li><strong>以全精度儲存</strong> → 召回率輕而易舉，但記憶體——以及帳單——會暴漲。</li>
</ul>
<p>在 95% 召回率下，你可以用 HNSW SQ8 逃離這個陷阱。超過 95% 時，量化 HNSW 會迫使你回到全精度儲存或實際上不可行的過度寬鬆搜尋。SVS LeanVec 非常積極地壓縮<em>你要遍歷的內容</em>，同時讓<em>你用於重新排序的內容</em>保持足夠忠實以恢復準確度——而且它全程使用量化向量，從不保留全精度副本。這就是它的運作方式。</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">什麼是 SVS Vamana？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana 建構於 <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana 圖</strong></a>——也就是 <a href="https://milvus.io/docs/diskann.md">DiskANN</a> 背後的那個記憶體中鄰近圖，並經過修剪，讓搜尋能以少數長距離跳躍「跳」向查詢，而不是逐一在鄰居之間爬行。光是這點就讓它成為一個紮實的圖索引。而讓它在記憶體受限的生產環境中更具吸引力的，是疊加在其上的壓縮技術：<strong>LeanVec</strong>。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec：同時進行降維與量化</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> 一次以兩種方式壓縮向量：</p>
<ul>
<li><strong>維度縮減。</strong>每個向量都會經過線性投影，將原始維度縮減到某個比例——二分之一、四分之一、六分之一，或任何你設定的比例。Vamana 圖是在這個縮減後的<strong>主要</strong>表示法上建立與搜尋，因此遍歷期間的大多數距離計算都在小得多的空間中進行。</li>
<li><strong>量化。</strong>縮減後的主要向量和完整維度的次要副本都會使用 <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局部自適應向量量化）進行壓縮——主要結構（負責遍歷期間的主要運算）通常每個維度使用 <strong>4 位元</strong>，而次要結構（用於重新排序最終候選項目，以找回因降維而損失的準確度）每個維度使用 <strong>8 位元</strong>。請注意，次要副本是<em>完整維度但仍然量化</em>——LeanVec 從不保留 float32 全精度副本。那個每個維度 8 位元的次要副本，已比原始 float32 嵌入向量小約 4 倍；它之所以「高保真」，只是相對於被積極壓縮的主要結構而言，並非全精度。</li>
</ul>
<p>以下是關鍵直覺，也是下方所有數字的背後機制。SQ8 將每個維度縮減到 8 位元，但仍會在<em>每一跳</em>中搜尋<em>完整維度</em>的向量。LeanVec 在每一跳中搜尋的是<em>更小、更低維度</em>的向量，並針對完整維度（但仍是 8 位元）的次要副本，對少量存活的候選集合重新排序。熱路徑上通過記憶體的資料量更少，而且即使是重新排序的過程也從不觸及全精度向量——這就是為什麼它能同時更快、更小，<em>且</em>在召回率曲線上表現優異。</p>
<p>預設情況下，LeanVec 使用<strong>分佈外（OOD）</strong>模式，學習<em>兩個</em>投影——一個用於基礎向量，一個用於查詢——而不是較簡單的分佈內（ID）建置所使用的單一共用投影。當查詢與已索引向量遵循不同分佈時（跨模態的文字到影像即為典型例子），這種額外的靈活性便會大放異彩，而且對於分佈內的情況也有幫助。OOD 需要額外的建置時間，因此當建置速度更為重要時，你可以切換到 ID 建置；我們對兩者都進行了基準測試。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">在 Milvus 中試用<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以上就是其機制——以下說明如何實際運用。建立索引的方式看起來與其他任何 Milvus 索引相同：</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>在搜尋時，<code translate="no">search_window_size</code> 控制召回率與延遲之間的取捨，正如 <code translate="no">ef</code> 之於 HNSW。此外，<code translate="no">search_buffer_capacity</code> 必須至少等於 <code translate="no">search_window_size</code>。</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>完整的參數參考請見<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 索引文件</a>——包括圖建構調校、OOD，以及其他儲存類型（未壓縮 SVS Vamana 的 FP32、FP16、SQ8；無降維的 LVQ 量化則有 LVQ4x0/LVQ4x4/LVQ4x8）。</p>
<p><strong>啟用 SVS。</strong>從 Milvus v3.0.7 開始，SVS 已在官方 Milvus Linux x86-64 映像中預設啟用（例如 <code translate="no">milvusdb/milvus:v3.0.7</code>）。只要拉取映像並依照上述方式建立索引即可。ARM64 映像未包含 SVS。在較早版本中，可使用 <code translate="no">make milvus USE_SVS=ON</code> 從原始碼建置 Milvus。</p>
<p><strong>選擇儲存類型。</strong><code translate="no">LeanVec4x8</code> 是個好的預設選擇——具備降維與 4-bit/8-bit LVQ——也是我們在此進行基準測試的設定。接著：</p>
<ul>
<li>想要<strong>更高的召回率／更高的保真度</strong>（但需要付出一些記憶體成本）？使用<em>不</em>含降維的 LVQ（<code translate="no">LVQ4x8</code>），或提高 LeanVec 維度（factory 字串中的 <code translate="no">_N</code> 後綴）。</li>
<li>想要<strong>更小的佔用空間</strong>（但會犧牲一些召回率）？可以採取更激進的設定——較低的 LeanVec 維度、4-bit 次要量化（<code translate="no">LeanVec4x4</code>），或沒有次要量化的 4-bit LVQ（<code translate="no">LVQ4x0</code>）。</li>
<li><strong>不是使用 Intel？</strong>請使用 <code translate="no">FP16</code> 或 <code translate="no">SQ8</code>。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">測試設定<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們以 SVS LeanVec（<code translate="no">LeanVec4x8</code> 儲存——4-bit 主要、8-bit 次要——在數種搜尋視窗大小下，分別搭配 OOD 開啟與關閉）與 Milvus 以 Faiss 為基礎的 <code translate="no">HNSW_SQ</code> 索引（在其 <code translate="no">FP16</code> 與 <code translate="no">SQ8</code> 兩種純量量化儲存模式下）進行基準測試，涵蓋四種資料集／規模組合：</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>維度</strong></th><th><strong>向量數</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>對於每個資料集，我們在各種召回率數值範圍內掃描每個索引的搜尋參數——描繪完整的召回率對 QPS 曲線——並在 <strong>k=10 與 k=100</strong> 兩種設定下進行。我們在固定的 100 個用戶端執行緒並行度下，量測了<strong>索引載入時間</strong>、<strong>每秒查詢數（QPS）</strong>與 <strong>P99 延遲</strong>。</p><p>我們使用 HNSW 的 <strong>16 位元 FP16</strong> 模式作為重量級基準，而不是未壓縮的 32 位元 FP32。FP32 每個向量儲存的位元組數是 FP16 的兩倍（約為 FP16 記憶體的 2 倍），但搜尋吞吐量沒有提升，召回率也幾乎相同，因此 FP16 是更強大、更具成本競爭力的 HNSW 對比基準——SVS 相對於純 FP32 HNSW 的記憶體優勢只會更大。</p>
<p><strong>設定詳細資料。</strong> SVS 建置使用了最大度數為 64 的 Vamana 圖（建構視窗為 200），以及維度為 256（Cohere、OpenAI）/ 512（Bioasq）的 LeanVec；HNSW 使用 M=32（基礎層中每個節點最多 <code translate="no">2M = 64</code> 個鄰居）和 efConstruction=200——因此 SVS 在最大度數 64 的單層 Vamana 圖與 HNSW 的基礎層連通性相匹配。所有索引都使用了 <strong>COSINE</strong> 度量。我們使用 <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> 執行所有測試：Milvus 部署在 AWS <code translate="no">r8id.4xlarge</code> 伺服器（16 個 vCPU、Intel Xeon 6、128 GiB RAM、950 GB NVMe SSD）上，並由 <code translate="no">c8i.4xlarge</code> 用戶端（16 個 vCPU、Intel Xeon 6）驅動。Milvus 3.0（預先發布版，commit <code translate="no">67c0a23f5a</code>）。</p><h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">完整的召回率–QPS 圖景<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>引言中的圖示是 Cohere；這個模式在全部四個資料集及整個召回率範圍內都一致。後續的表格和圖示是以 k=10 為基準；我們也評估了 k=100，結果呈現相同的結論——SVS LeanVec 在整個召回率範圍內都位居頂尖。SVS 的數據使用啟用 OOD 的 LeanVec。與建構較快的域內（ID）變體相比，OOD 能提升查詢吞吐量——在約 95% 召回率時有微小優勢，在更高的目標下差距擴大（在跨模態資料上更為顯著）——但代價是額外的建構時間（見載入時間）。整體比較無論如何都成立；這裡的差距是在啟用 OOD 的情況下得出的。從一個主流的操作點開始——約 95% 召回率——SVS LeanVec 在<strong>每個資料集</strong>、<strong>無論是</strong>QPS 還是 P99 延遲方面，都已經擊敗最便宜的 HNSW 配置——HNSW SQ8：</p><table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS 增益</strong></th><th><strong>延遲降幅</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>所有召回率值均在 k=10、並發數 = 100 的條件下校準至 95%。</em></p>
<p><strong>主要發現：</strong></p>
<ul>
<li>與 HNSW SQ8 相比，在相同的 95% 召回率下，QPS 最多提升 <strong>×1.84</strong>，P99 延遲最多降低 <strong>−38%</strong>。</li>
<li>在維度更高、規模更大的資料集（Bioasq 1024D、OpenAI 5M）上，效能提升最為顯著——正是在這些場景中，在記憶體中搬移全維度向量的成本最為高昂，也正是 LeanVec 降維最能發揮效益之處。</li>
<li>SVS LeanVec 在此處的每個資料集上也都<strong>優於 HNSW FP16</strong>——儘管 FP16 以 16 位元儲存每個維度，完全沒有進行任何降維。</li>
</ul>
<p>但 95% 只是曲線上的一個點——而且<strong>SVS 的優勢會隨著你要求更高的召回率而持續擴大。</strong>如開頭圖所示，當召回率上升時，SVS LeanVec 的吞吐量平緩下降，而量化後的 HNSW SQ8 則呈現斷崖式下跌。Cohere-1M 的數據讓這種分歧更具體可見：</p>
<table>
<thead>
<tr><th><strong>召回率目標</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table><p>SVS 的優勢<strong>從 95% 召回率時的 ×1.4 增至 98% 時的 ×1.9，再到 99% 時的 ×4.6。</strong>到了 99% 召回率時，HNSW SQ8 的吞吐量已崩潰至其 95% 數值的大約<strong>五分之一</strong>，而其 P99 延遲更增加了超過<strong>四倍</strong> — 它在量化向量上所需的搜尋窗口就是如此之寬 — 而 SVS LeanVec 的損失則小得多。</p><p>同樣的模式也出現在各資料集中，而且在更大、更高維度的資料集上更為鮮明：<strong>在此處使用的搜尋設定下，HNSW SQ8 的吞吐量在接近召回率範圍頂端時急遽崩潰</strong>，在 OpenAI-500K、OpenAI-5M 和 Bioasq 上停滯於最高目標之下。OpenAI-5M 清楚地顯示了這一點：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M（1536D，5M），k=10：SVS LeanVec 在整個召回率範圍內於吞吐量（左）和延遲（右）方面領先；HNSW SQ8 始終落後，而 HNSW FP16 僅在最高召回率時才縮小差距（詳見下文）。</em></p>
<p>這使得 <strong>HNSW FP16</strong> 成為保真度較高的替代方案——但它承擔了 HNSW 完整的每維度 16 位元記憶體成本，而 SVS 即使在這一點上也能與之匹敵甚至超越：</p><ul>
<li><strong>Cohere 1M, 99%：</strong>SVS LeanVec 維持 7,252 QPS，而 FP16 為 4,873 — <strong>QPS 領先 49%，P99 延遲降低 28%</strong>。</li>
<li><strong>OpenAI 500K, 99%：</strong>SVS LeanVec 4,523 QPS / 35.95 ms P99，而 FP16 為 3,868 QPS / 42.14 ms — 兩者皆領先。</li>
<li><strong>OpenAI 5M, 99%：</strong>這是 FP16 勝出的唯一案例（1,186 QPS / 114.28 ms，對比 1,011 QPS / 131.44 ms）。我們所採用的激進 6 倍維度縮減在此規模下需要較寬的搜尋範圍。SVS LeanVec 正是為此開放 LeanVec 維度參數 — 較溫和的縮減（÷3 或 ÷4 而非 ÷6）會以部分記憶體換取速度，這是我們在此情境下會首先調整的旋鈕。</li>
</ul>
<p>我們刻意標示那個例外：在 OpenAI-5M 的最高區間，FP16 略微領先 — 這是可調整的 LeanVec 維度旋鈕，而非根本限制。在其他所有情境、整個召回率範圍內，<strong>SVS LeanVec 的曲線都保持領先。</strong></p>
<p><strong>Bioasq 本身就是困難的資料集：</strong>在此使用的圖最大度數下，沒有任何索引能達到 0.99 召回率 — 連 HNSW FP16 也不例外 — 但在其支援的範圍內，SVS LeanVec 在吞吐量上仍然領先，且超越 HNSW SQ8。</p><p>這些數字是完整的 SVS LeanVec 技術堆疊的端到端結果——包括 Vamana 圖、LeanVec 降維，以及在 x86 調校實作中內建的 LVQ 量化精煉——並非試圖隔離每個部分各自的貢獻。實際上重要的是整體效果，而這些數字正反映了這一點。</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCO 全貌：每 GiB 的記憶體與吞吐量<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>速度只是故事的一半；另一半是維持該速度上線所需的成本 — 而正如我們前面提到的，記憶體佔了大部分費用。每個向量的粗略記憶體佔用很容易推算（在維度 <em>d</em> 下）：HNSW FP16 儲存約 2·<em>d</em> 位元組，HNSW SQ8 約 <em>d</em>，而 <code translate="no">LeanVec4x8</code> 約 <em>d</em>/4 + <em>d</em> — 因此 SVS 的佔用應遠低於 FP16，且接近 SQ8。除此之外，每個圖索引會為每個節點儲存鄰居清單（≈ 出度 × 4 位元組/節點 — 即 Vamana 度，或 HNSW 的 2·M）：這是一個與維度無關的成本，在低 <em>d</em> 時影響較大，而在高維度且 M 適中時影響會減弱。</p>
<p>以下是我們實際測量的結果：<strong>載入索引在提供查詢服務時的常駐記憶體</strong> — 這個數字決定你在 Milvus 中的持續成本，因為它是每個 QueryNode 在 RAM 中持有的記憶體，決定每個節點能容納多少向量，並隨著你載入的每個副本而倍增。</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS 對比 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>向量索引在 QueryNode 上載入並提供服務時的常駐記憶體（Milvus 回報的</em> <code translate="no">_vector_index_</code> <em>指標），於基準測試主機上測量。SVS 設定：</em> <code translate="no">_LeanVec4x8_</code><em>，LeanVec 維度 = 256（Cohere / OpenAI）與 512（Bioasq）。</em></p><p>關於暫時性記憶體的一點說明：將索引載入 QueryNode 時，在資料段載入記憶體的過程中，會短暫需要超過其常駐記憶體佔用的空間——但這三種索引的額外開銷在比例上相近，因此排名不受影響：SVS LeanVec 在載入期間的峰值仍遠低於 HNSW FP16，與其在穩定狀態下的記憶體佔用優勢一致。</p><p>在所有資料集中，<strong>SVS LeanVec 服務時的記憶體佔用空間僅為 HNSW FP16 的 57–68%</strong> — 同時在每個召回率層級下，吞吐量都能追平或超越 FP16 — 並與 HNSW SQ8（最便宜的選項）同屬低記憶體區間（與其相差約 10–20%）。這正是重點所在：以接近 SQ8 的記憶體，達到 FP16 等級或更快的速度。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">每 GiB 吞吐量：速度與成本的交會點</h3><p>這個佔用空間實際買到什麼，最清楚的方式就是拿吞吐量除以它：<strong>每 GiB 索引的每秒查詢次數</strong> — 也就是每 GiB RAM 能買到多少吞吐量。數值越高越划算。以下是在 99% 召回率下的數據，此時記憶體與速度的效益會相互疊加：</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS 對比 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>無法達到 99% 召回率</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>無法達到 99% 召回率</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB =（99% 召回率、並行度 100 下的 QPS）÷（常駐索引記憶體，單位 GiB）。此處省略 Bioasq——沒有任何索引能在該資料集上達到 99% 召回率（見上方註記）。SQ8 在兩個 OpenAI 資料集上皆無法達到 99% 召回率。</em></p>
<p><strong>SVS LeanVec 在 99% 召回率下，每 GiB 每秒查詢數比 HNSW FP16 高出 1.5–2.3 倍。</strong>這個指標對 SVS 有利，靠的不是算術，而是因為 SVS 是這裡唯一在高召回率下同時具備<em>快</em>（分子）與<em>小</em>（分母）兩項特質的索引——FP16 雖然快，但很吃記憶體；SQ8 雖然小，但在多數資料集上無法達到 99%。最清楚的例證是 OpenAI-5M：即使 FP16 在原始 QPS 上略<em>高</em>（1,186 對 1,011），SVS 仍然能提供約 1.5× 的每 GiB 吞吐量，因為它只用 9.0 GiB，而非 15.6 GiB。</p>
<h2 id="Load-Time" class="common-anchor-header">載入時間<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>還有一個實際層面：<strong>建構與載入時間。</strong>由於 LeanVec 建立的是更小、更壓縮的結構，SVS LeanVec 的載入速度也比 HNSW 更快——而且它的選用 OOD 模式能讓你把部分建構速度換成更好的查詢效能，因此我們兩種設定都做了測試。如需停用 OOD 模式以加速建構效能（當查詢吞吐量較不關鍵時）的詳細說明，請參閱 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 說明文件</a>。</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（無 OOD）</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>總建構/載入時間；×數值為相對 HNSW FP16 的倍數。本文其他地方的查詢結果皆使用 OOD 建構。</em></p>
<p>兩個明確的趨勢：</p>
<ul>
<li><strong>關閉 OOD 時，SVS LeanVec 在我們測試的所有資料集上，載入速度都比 HNSW 快 22–39%</strong> — 這正是建構更小、更低維度、更激進量化結構的直接好處。</li>
<li><strong>開啟 OOD 時，結果好壞參半</strong> — 從與 HNSW 大致持平（OpenAI-5M），到在 Bioasq 上遠高於它（約為 HNSW FP16 建構時間的 1.9 倍）。OOD 在建構階段增加額外工作來改善表示方式、以換取更快的查詢速度——這是一項實實在在的取捨。</li>
</ul>
<p>最終的結論是，你需要在兩種 LeanVec 建構之間做選擇：<strong>LeanVec ID 的建構速度遠比 HNSW 快，且在主流（約 95%）召回率下，其查詢吞吐量接近 OOD 版本</strong>；而<strong>OOD 會花更多建構時間，進一步拉開查詢效能的差距——越往最高召回率目標，差距越明顯。</strong>當建構時間很關鍵或召回率目標適中時，選用 ID；當你想要在高峰召回率下達到最大查詢吞吐量時，選用 OOD。</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">你實際上應該使用哪種索引？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>你的情況</strong></th><th><strong>使用這個</strong></th><th><strong>原因</strong></th></tr>
</thead>
<tbody>
<tr><td>約 95% 召回率就夠用，記憶體預算最緊</td><td>SVS LeanVec <em>或</em> HNSW SQ8</td><td>兩者都很便宜；SVS 在相同召回率下提供更高的 QPS 和更低的延遲，並讓你有空間在日後提高召回率，而無需重新架構。</td></tr>
<tr><td>你需要 98–99% 的召回率</td><td>SVS LeanVec</td><td>HNSW SQ8 要嘛在吞吐量上崩潰，要嘛根本無法校準到目標；SVS 保持快速並能達成目標。</td></tr>
<tr><td>你目前為了高召回率而使用 HNSW FP16</td><td>SVS LeanVec</td><td>以一小部分的記憶體匹配或超越 FP16 的 QPS/延遲——這是我們資料中最明顯的總體擁有成本（TCO）優勢。</td></tr>
<tr><td>跨模態／分佈偏移的查詢</td><td>SVS LeanVec（OOD，預設）</td><td>當查詢與已索引向量遵循不同分佈時，OOD 分開的 base/query 投射最能發揮作用。</td></tr>
<tr><td>最快的建置，或約 95% 的召回率</td><td>SVS LeanVec（關閉 OOD，ID）</td><td>建置速度快於預設，在主流的召回率下具有接近 OOD 的查詢效能。</td></tr>
<tr><td>在非常大規模（數百萬級、高維度）下達到極高召回率</td><td>SVS LeanVec，調整 LeanVec 維度</td><td>較溫和的維度縮減會以一點記憶體換取吞吐量；這是原始 FP16 仍能略微領先的唯一場景。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">總結<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量索引壓縮的常見說法是「用召回率或延遲換取更少的記憶體——三選二。」SVS LeanVec 在我們測試的大多數工作負載中顯著改變了這一點：它在 95% 召回率下擊敗 HNSW SQ8，並且當你推向更高召回率時進一步拉開差距，而量化 HNSW 的吞吐量在此時急遽下降——同時它保持比 HNSW FP16 更快，記憶體佔用接近低端，這正是決定你能擴展多遠、多經濟的關鍵。</p>
<p>如果你目前正在使用 HNSW——無論是否量化——而且召回率對你很重要，SVS LeanVec 值得在你自己的資料上進行並排測試。前往 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文件</a>開始使用，並到 <a href="https://milvus.io/community">Milvus 社群</a>告訴我們結果——你丟給我們的每一個基準測試我們都會看。</p>
<h2 id="Acknowledgements" class="common-anchor-header">致謝<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們要感謝 Intel 和 Zilliz 的所有人，共同努力將 Intel SVS 函式庫帶入 Milvus。來自 Intel 的包括 Andreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev 和 Yue Jiao；來自 Zilliz 的包括 Li Liu、Alexandr Guzhva，以及整個 Knowhere 和 Milvus 團隊，他們在 Knowhere 和 Milvus 中整合並驗證了 SVS。</p>
