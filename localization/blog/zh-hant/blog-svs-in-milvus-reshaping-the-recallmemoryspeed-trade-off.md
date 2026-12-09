---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: Milvus 中的 SVS：重塑召回率–記憶體–速度的取捨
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
  SVS Vamana搭配LeanVec壓縮，在95%召回率下的QPS與延遲表現均優於HNSW SQ8，並能持續攀升至98%與99%召回率，而HNSW
  SQ8在這些高召回率下則會力不從心；同時，它達到這些效能的時間比HNSW FP16更快，且記憶體佔用更小，讓你在擴充規模時仍能有效控制成本。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>每種生產環境中的向量索引在搜尋時都必須面對同樣的取捨：<strong>高召回率、小記憶體佔用、快速查詢</strong>——你很少能一次兼得三者。提高召回率，通常就要付出代價，可能是記憶體（放棄壓縮），或延遲（把搜尋窗口拉寬，直到吞吐量崩潰）。而這還只是搜尋階段——建立索引本身也是一項成本，對圖索引尤其如此。Milvus 的<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本最佳化指南</a>清楚說明了這個取捨：對於成本敏感的負載，它建議使用 <code translate="no">IVF_SQ8</code>，因其約 4 倍的記憶體節省，並將 HNSW 標記為記憶體需求高的選擇——「只有在延遲比成本更重要時」才值得採用。</p>
<p>但許多生產環境的工作負載<em>確實</em>需要 HNSW 等級的速度與召回率——RAG 管線、代理式檢索和推薦系統都對 top-k 中缺少的內容很敏感，而且越來越想把召回率推過量化 HNSW 輕輕鬆鬆就能達到的約 95% 門檻。緩解 HNSW 記憶體成本的慣用做法是標量量化：由 <a href="https://github.com/facebookresearch/faiss">Faiss</a> 支援的 <code translate="no">HNSW_SQ</code> 搭配 <code translate="no">SQ8</code>，將每個維度量化為 8 位元，以全精度記憶體的一小部分成本實現快速、約 95% 召回率的搜尋。這是大多數團隊最終採用的務實高效能基線——而一旦你需要超過 95% 的召回率，它就開始撐不住了。</p>
<p><strong>SVS Vamana</strong>，Milvus 中基於 Intel 的 <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search（SVS）</a>函式庫打造的新索引，改變了這盤算。啟用 <strong>LeanVec</strong> 壓縮後——我們稱之為 <strong>SVS LeanVec</strong>——它的召回率對 QPS 曲線在整個操作範圍內都高於 HNSW SQ8 與 HNSW FP16——在任何給定召回率下都提供更高的吞吐量和更低的延遲，且當你把召回率推得更高時，這份領先還會擴大，同時與 FP16 的記憶體成本保持明顯距離。它<strong>顯著改變</strong>了多數團隊視為既定不變的召回率／記憶體／效能取捨。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M，k=10：SVS LeanVec 在整個召回率範圍內，無論是吞吐量（左圖，越高越好）或延遲（右圖，越低越好）都居於領先。</em></p>
<p>本文將帶你了解 SVS Vamana 與 LeanVec 實際做了什麼、為什麼記憶體是決定帳單的軸線，然後在四個資料集上呈現那些在生產環境中真正重要的指標數字：<strong>每秒查詢數（QPS）、P99 延遲、載入時間、記憶體佔用，以及把這一切串聯起來的每 GB 吞吐量。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">為什麼這個取捨其實是成本問題<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>召回率、記憶體和速度</strong>之所以彼此糾纏，是因為一切都歸結到成本。對記憶體型向量索引而言，記憶體就是帳單的去向——同一份<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本最佳化指南</a>指出，你 <strong>85–90%</strong> 的支出都花在那裡，因為讓向量及其圖結構常駐 RAM，正是搜尋之所以快速的原因。所以槓桿很簡單：</p>
<ul>
<li><strong>更用力壓縮</strong> → 更便宜，但除非拉寬搜尋，否則召回率會下降。</li>
<li><strong>拉寬搜尋</strong> → 召回率回升，但延遲與每次查詢成本攀升。</li>
<li><strong>以全精度儲存</strong> → 召回率容易達成，但記憶體——以及帳單——會暴漲。</li>
</ul>
<p>在 95% 召回率時，你可以用 HNSW SQ8 逃出這個陷阱。超過 95% 時，量化後的 HNSW 會迫使你回到全精度儲存，或進行實際不可行的過寬搜尋。SVS LeanVec 非常積極地壓縮<em>你遍歷的資料</em>，同時讓<em>你用來重新排序的資料</em>保持足夠的保真度以恢復準確度——而且全程使用量化向量，從不保留全精度副本。運作方式如下。</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">什麼是 SVS Vamana？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana 建立在 <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana 圖</strong></a>之上——也就是 <a href="https://milvus.io/docs/diskann.md">DiskANN</a> 背後的那種記憶體近鄰圖，經過剪枝，讓搜尋能以少數長距離跳躍「跳」向查詢，而不是在鄰居之間逐步爬行。光是這點就足以讓它成為紮實的圖索引。真正讓它在記憶體受限的生產環境中脫穎而出的，是疊加在上面的壓縮技術：<strong>LeanVec</strong>。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec：降維<em>與</em>量化，一次搞定<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> 同時以兩種方式壓縮向量：</p>
<ul>
<li><strong>降維。</strong>每個向量都經過線性投影，降到原始維度的一小部分——二分之一、四分之一、六分之一，隨你設定。Vamana 圖是在這個降維後的<strong>主要</strong>表示上建立和搜尋的，因此遍歷期間的大多數距離計算都在小得多的空間中進行。</li>
<li><strong>量化。</strong>降維後的主要向量與全維度的<strong>次要</strong>副本，兩者都用 <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局部自適應向量量化）進行壓縮——主要結構在遍歷期間承擔繁重的工作，通常每個維度 <strong>4 位元</strong>；次要結構則用於對最終候選重新排序，以恢復降維所損失的準確度，每個維度 <strong>8 位元</strong>。請注意，次要副本是<em>全維度但仍然量化</em>的——LeanVec 從不保留 float32 全精度副本。每維度 8 位元的次要副本，已經比原始 float32 嵌入小約 4 倍；它之所以是「高保真」，只是相對於積極壓縮的主要表示而言，並非全精度。</li>
</ul>
<p>以下是關鍵直覺，也是下方所有數字背後的機制。SQ8 把每個維度縮小到 8 位元，但仍然在<em>每一步</em>搜尋<em>全維度</em>向量。LeanVec 在每一步搜尋<em>小得多、維度更低</em>的向量，然後用全維度（但仍是 8 位元）的次要副本，重新排序少數存活下來的候選集。熱路徑上流經記憶體的資料更少，而且連重新排序階段也從不觸碰全精度向量——這就是它何以能同時更快、更小<em>且</em>位於召回率曲線高點。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">在 Milvus 中試用<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>這就是機制——以下是讓它實際運作的方法。建立索引的方式看起來與任何其他 Milvus 索引並無不同：</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>在搜尋時，<code translate="no">search_window_size</code> 控制召回率與延遲之間的取捨，就像 <code translate="no">ef</code> 之於 HNSW 一樣。此外，<code translate="no">search_buffer_capacity</code> 至少必須等於 <code translate="no">search_window_size</code>。</p>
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
<p>完整的參數參考請見 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 索引文件</a>——涵蓋圖建構調校、OOD，以及其他儲存類型（未壓縮 SVS Vamana 的 FP32、FP16、SQ8；不進行降維的 LVQ 量化：LVQ4x0/LVQ4x4/LVQ4x8）。</p>
<p><strong>啟用 SVS。</strong>預設的 Milvus 映像檔並未啟用 SVS 支援，因此需從原始碼以 <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> 建置 Milvus 才能試用。</p>
<p><strong>選擇儲存類型。</strong><code translate="no">LeanVec4x8</code> 是良好的預設——降維加上 4 位元／8 位元 LVQ——也是我們在此評測的對象。接下來：</p>
<ul>
<li>想要<strong>更高的召回率／更高保真度</strong>（付出一些記憶體成本）？請使用<em>不做</em>降維的 LVQ（<code translate="no">LVQ4x8</code>），或提高 LeanVec 維度（factory 字串中的 <code translate="no">_N</code> 後綴）。</li>
<li>想要<strong>更小的記憶體佔用</strong>（付出一些召回率成本）？可以更積極一些——降低 LeanVec 維度、使用 4 位元次要副本（<code translate="no">LeanVec4x4</code>），或使用無次要副本的 4 位元 LVQ（<code translate="no">LVQ4x0</code>）。</li>
<li><strong>不是 Intel 平台？</strong>請使用 <code translate="no">FP16</code> 或 <code translate="no">SQ8</code>。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">測試設定<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們評測了 SVS LeanVec（<code translate="no">LeanVec4x8</code> 儲存——4 位元主要、8 位元次要——分別啟用與停用 OOD，並使用多種搜尋窗口大小），對照 Milvus 由 Faiss 支援的 <code translate="no">HNSW_SQ</code> 索引在 <code translate="no">FP16</code> 與 <code translate="no">SQ8</code> 兩種標量量化儲存模式下，於四種資料集／規模組合上的表現：</p><table>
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
<p>對於每個資料集，我們在 <strong>k=10 和 k=100</strong> 下，以一系列召回率數值掃過每個索引的搜尋參數，描繪出完整的召回率對 QPS 曲線。我們在固定並行數為 100 個用戶端執行緒下，量測了 <strong>索引載入時間</strong>、<strong>每秒查詢數（QPS）</strong> 和 <strong>P99 延遲</strong>。</p>
<p>我們使用 HNSW 的 <strong>16 位元 FP16</strong> 模式作為重量級基準線，而非未壓縮的 32 位元 FP32。FP32 每個向量儲存的位元組數約為 FP16 的兩倍（≈2× FP16 的記憶體），但對搜尋吞吐量沒有幫助，召回率也基本相同，因此 FP16 是更強、更具成本競爭力的 HNSW 比較對象 — SVS 相較於未壓縮 FP32 HNSW 的記憶體優勢只會更大。</p>
<p><strong>設定細節。</strong> SVS 建構使用 Vamana 圖最大度數 64（建構視窗 200），LeanVec 維度為 256（Cohere、OpenAI）或 512（Bioasq）；HNSW 使用 M=32（其基礎層每個節點最多有 <code translate="no">2M = 64</code> 個鄰居）和 efConstruction=200 — 因此 SVS 的單層 Vamana 圖在最大度數 64 下，與 HNSW 的基礎層連通性相當。所有索引都使用 <strong>COSINE</strong> 度量。我們用 <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> 執行所有測試：Milvus 部署於 AWS <code translate="no">r8id.4xlarge</code> 伺服器（16 個 vCPU、Intel Xeon 6、128 GiB RAM、950 GB NVMe SSD），由 <code translate="no">c8i.4xlarge</code> 用戶端（16 個 vCPU、Intel Xeon 6）驅動。Milvus 3.0（預發行版，commit <code translate="no">67c0a23f5a</code>）。</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">完整的召回率–QPS 全貌<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>引言中的圖是 Cohere；同樣的模式在所有四個資料集和整個召回率範圍內都成立。後續的表格和圖形都是 k=10；我們也評估了 k=100，結果如出一轍 — SVS LeanVec 在整個召回率範圍內都位居首位。SVS 的數據使用開啟 OOD 的 LeanVec。OOD 相較於建構較快的分布內（ID）變體，能提升查詢吞吐量 — 在約 95% 召回率時有微小優勢，在更高目標時擴大（在跨模態資料上更大）— 代價是額外的建構時間（見載入時間）。整體比較不受影響；此處的差距是在開啟 OOD 的條件下得到的。讓我們從一個主流操作點開始 — 約 95% 召回率 — 在這個點上，SVS LeanVec 已經在 <strong>每個資料集</strong>、<strong>QPS 和 P99 延遲兩方面</strong>都勝過最便宜的 HNSW 配置 HNSW SQ8：</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS 提升</strong></th><th><strong>延遲縮減</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M（768D）</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M（1024D）</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K（1536D）</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M（1536D）</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>所有召回率數值均已校正至 k=10 下的 95%；並行數 = 100。</em></p>
<p><strong>主要發現：</strong></p>
<ul>
<li>在相同 95% 召回率下，相較於 HNSW SQ8，QPS 最高提升 <strong>×1.84</strong>，P99 延遲最高降低 <strong>−38%</strong>。</li>
<li>收益最大的場合是更高維度、更大規模的資料集（Bioasq 1024D、OpenAI 5M）— 正是在這些場景中，將全維度向量在記憶體中移動的成本最為沉重，也正是 LeanVec 的維度縮減最能發揮價值之處。</li>
<li>SVS LeanVec 在這裡的每個資料集上也都<strong>勝過 HNSW FP16</strong> — 儘管 FP16 以 16 位元儲存每個維度，完全不做任何維度縮減。</li>
</ul>
<p>但 95% 只是曲線上的一個點 — <strong>SVS 的優勢會隨著你要求更高的召回率而擴大。</strong> 如引言圖所示，SVS LeanVec 的吞吐量隨召回率上升而緩和下降，量化後的 HNSW SQ8 則急遽崩跌。Cohere-1M 的數字讓這個分歧具體化：</p>
<table>
<thead>
<tr><th><strong>召回率目標</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>SVS 的優勢<strong>從 95% 召回率時的 ×1.4，擴大到 98% 時的 ×1.9，以及 99% 時的 ×4.6。</strong> 到了 99%，HNSW SQ8 的吞吐量已經崩跌到其 95% 數值的大約<strong>五分之一</strong>，P99 延遲更增加超過<strong>四倍</strong> — 它在量化向量上需要的搜尋視窗就是這麼寬 — 而 SVS LeanVec 的犧牲則小得多。</p>
<p>同樣的模式在所有資料集上都成立，在更大、更高維度的資料集上更是鮮明：<strong>在此處使用的搜尋設定下，HNSW SQ8 的吞吐量在接近召回率範圍頂端時崩潰，</strong>在 OpenAI-500K、OpenAI-5M 和 Bioasq 上都無法達到最高的目標。OpenAI-5M 清楚顯示了這點：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M（1536D、5M），k=10：SVS LeanVec 在整個召回率範圍內的吞吐量（左）與延遲（右）都保持領先；HNSW SQ8 全程落後，而 HNSW FP16 只有在最高的召回率下才縮小差距（下文有更多說明）。</em></p>
<p>這使 <strong>HNSW FP16</strong> 成為保真度更高的替代方案 — 但它承擔 HNSW 每個維度 16 位元的完整記憶體成本，而 SVS 即使在那裡也能匹敵甚至超越：</p>
<ul>
<li><strong>Cohere 1M、99%：</strong> SVS LeanVec 維持 7,252 QPS，對比 FP16 的 4,873 — <strong>QPS 領先 49%，P99 延遲降低 28%</strong>。</li>
<li><strong>OpenAI 500K、99%：</strong> SVS LeanVec 4,523 QPS / 35.95 ms P99，對比 FP16 3,868 QPS / 42.14 ms — 兩者都領先。</li>
<li><strong>OpenAI 5M、99%：</strong> 這是 FP16 勝出的一個案例（1,186 QPS / 114.28 ms，對比 1,011 QPS / 131.44 ms）。我們在此使用的激進 6× 維度縮減，在這種規模下需要較寬的搜尋視窗。SVS LeanVec 正是為此暴露了 LeanVec 維度參數 — 較溫和的縮減（÷3 或 ÷4，而非 ÷6）會犧牲部分記憶體換回速度，也是我們在此會優先調整的旋鈕。</li>
</ul>
<p>我們刻意標註那個例外：在 OpenAI-5M 的召回率範圍最頂端，FP16 小幅領先 — 這只是可調的 LeanVec 維度旋鈕，並非根本限制。其他地方，在整個召回率範圍內，<strong>SVS LeanVec 的曲線都維持領先。</strong></p>
<p><strong>Bioasq 就是一個困難的資料集：</strong>在此處使用的圖形最大度數下，沒有任何索引能達到 0.99 召回率 — 即使是 HNSW FP16 也不行 — 但在它能支持的範圍內，SVS LeanVec 仍然在吞吐量上領先，並在召回率上勝過 HNSW SQ8。</p>
<p>這些數字是完整 SVS LeanVec 技術堆疊的端到端結果 — 包括 Vamana 圖、LeanVec 維度縮減，以及內建搭配 LVQ 量化的精煉機制，並在針對 x86 調校的實作中呈現 — 而非試圖拆解各部分的個別貢獻。實務上重要的是整體效果，而這些數字正反映了這點。</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCO 全貌：記憶體與每 GiB 吞吐量<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>速度只是故事的一半；另一半是維持這種速度上線所需的成本 — 正如我們前面所述，帳單的大宗來自記憶體。粗略的每向量佔用空間很容易推算（在維度 <em>d</em> 下）：HNSW FP16 儲存約 2·<em>d</em> 位元組，HNSW SQ8 約 <em>d</em>，而 <code translate="no">LeanVec4x8</code> 約 <em>d</em>/4 + <em>d</em> — 因此 SVS 應該會遠低於 FP16，並接近 SQ8。除此之外，每個圖形索引都儲存每個節點的鄰居清單（約 出度 × 每個節點 4 位元組 — 即 Vamana 度數，或 HNSW 的 2·M）：這是不隨維度變化的成本，在低 <em>d</em> 時影響較大，在高維度且 M 適中時則逐漸減弱。</p>
<p>以下是我們實際量測的：索引在提供查詢服務時的<strong>常駐記憶體</strong> — 這個數字決定了你在 Milvus 中的持續成本，因為這是每個查詢節點（QueryNode）在 RAM 中持有的記憶體量，決定每個節點能容納多少向量，並會隨著你載入的每個副本等比例倍增。</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（LeanVec4x8）</strong></th><th><strong>SVS 對 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M（768D）</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M（1024D）</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K（1536D）</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M（1536D）</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>向量索引載入並在查詢節點（QueryNode）上提供服務時的常駐記憶體（Milvus 回報的 <code translate="no">_vector_index_</code> 指標），於基準測試主機上量測。SVS 配置：<code translate="no">_LeanVec4x8_</code>，LeanVec 維度 = 256（Cohere / OpenAI）和 512（Bioasq）。</em></p>
<p>關於暫時性記憶體的一點說明：將索引載入查詢節點（QueryNode）時，在分段被帶入記憶體的過程中，短暫需要的記憶體會超過其常駐佔用空間 — 但這部分開銷在三種索引之間的比例相近，因此排名不變：SVS LeanVec 在載入期間的峰值仍遠低於 HNSW FP16，與其穩定狀態的佔用空間優勢一致。</p>
<p>在每個資料集上，<strong>SVS LeanVec 的服務佔用空間只有 HNSW FP16 的 57–68%</strong> — 同時在每個召回率等級上都與 FP16 的吞吐量持平或超越 — 而且與最便宜的選項 HNSW SQ8 落在相同的低記憶體區間（約在 SQ8 的 10–20% 以內）。這就是重點：接近 SQ8 的記憶體，卻有 FP16 等級或更快的速度。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">每 GiB 吞吐量：速度與成本的交會點</h3><p>將吞吐量除以這個佔用空間，最能清楚看出它實際買到了什麼：<strong>每 GiB 索引的每秒查詢數</strong> — 每 GiB RAM 能買到多少吞吐量。越高越划算。以下是在 99% 召回率下的數據，此時記憶體與速度的故事彼此加乘：</p>
<table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16（QPS/GiB）</strong></th><th><strong>HNSW SQ8（QPS/GiB）</strong></th><th><strong>SVS LeanVec（QPS/GiB）</strong></th><th><strong>SVS 對 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M（768D）</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K（1536D）</td><td>2,418</td><td><em>停滯在 99% 以下</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M（1536D）</td><td>76</td><td><em>停滯在 99% 以下</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB =（99% 召回率下的 QPS，並行數 100）÷（索引常駐記憶體（GiB））。此處省略 Bioasq — 沒有任何索引能在它上面達到 99% 召回率（見上方註記）。SQ8 在兩個 OpenAI 資料集上都停滯在 99% 以下。</em></p>
<p><strong>SVS LeanVec 在 99% 召回率下，每 GiB 的每秒查詢數比 HNSW FP16 高出 1.5–2.3 倍。</strong> 這個指標對 SVS 有利並非算術使然，而是因為 SVS 是這裡唯一在高召回率下同時既<em>快</em>（分子）又<em>小</em>（分母）的索引 — FP16 快但耗記憶體；SQ8 小但在多數資料集上達不到 99%。最清楚的例證是 OpenAI-5M：即使 FP16 在那裡的原始 QPS 略高（1,186 對 1,011），SVS 每 GiB 的吞吐量仍高出約 1.5 倍，因為它以 9.0 GiB 達成，而非 15.6 GiB。</p>
<h2 id="Load-Time" class="common-anchor-header">載入時間<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>還有另一個務實的面向：<strong>建構與載入時間。</strong>由於 LeanVec 建構出的結構更小、更壓縮，SVS LeanVec 的載入速度也比 HNSW 更快 — 而且其可選的 OOD 模式讓你能用部分建構速度換取更好的查詢效能，因此我們量測了兩種設定。如需在查詢吞吐量較不關鍵時停用 OOD 模式以加速建構效能的詳細說明，請參閱 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文件</a>。</p><table>
<thead>
<tr><th><strong>資料集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（無 OOD）</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 秒</td><td>740 秒</td><td><strong>521 秒</strong> (×0.70)</td><td>716 秒 (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 秒</td><td>831 秒</td><td><strong>620 秒</strong> (×0.78)</td><td>1,532 秒 (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 秒</td><td>621 秒</td><td><strong>390 秒</strong> (×0.63)</td><td>658 秒 (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 秒</td><td>7,650 秒</td><td><strong>3,811 秒</strong> (×0.61)</td><td>6,326 秒 (×1.01)</td></tr>
</tbody>
</table>
<p><em>總建構／載入時間；× 數值為相對於 HNSW FP16 的倍數。本文其他地方的查詢結果使用 OOD 建構。</em></p>
<p>兩個明顯的趨勢：</p>
<ul>
<li><strong>在關閉 OOD 時，SVS LeanVec 在我們測試的每個資料集上的載入速度都比 HNSW 快 22–39%</strong>——這直接來自於建立更小、更低維、更積極量化結構的好處。</li>
<li><strong>在啟用 OOD 時，情況好壞參半</strong>——從與 HNSW 大致相當（OpenAI-5M），到在 Bioasq 上明顯更高（約為 HNSW FP16 建構時間的 1.9 倍）都有。OOD 會增加建構時間的工作，以改善表示方式來加快查詢速度——這是一個實際的取捨。</li>
</ul>
<p>結論是在兩種 LeanVec 建構之間做選擇：<strong>LeanVec ID 的建構速度遠比 HNSW 快，且在主流的（約 95%）召回率下能提供接近 OOD 的查詢吞吐量</strong>，而<strong>OOD 花費更多建構時間，在查詢上進一步拉開差距——在最高的召回率目標下尤其如此。</strong>當建構時間很重要或召回率目標適中時，請選擇 ID；當您希望在高召回率下獲得最大查詢吞吐量時，請選擇 OOD。</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">您實際上該使用哪種索引？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>您的情況</strong></th><th><strong>請使用這個</strong></th><th><strong>原因</strong></th></tr>
</thead>
<tbody>
<tr><td>約 95% 召回率已足夠，記憶體預算最緊</td><td>SVS LeanVec <em>或</em> HNSW SQ8</td><td>兩者都很省記憶體；SVS 在相同召回率下提供更高的 QPS 和更低的延遲，並讓您日後無需重新架構即可提高召回率。</td></tr>
<tr><td>您需要 98–99% 的召回率</td><td>SVS LeanVec</td><td>HNSW SQ8 不是吞吐量崩潰，就是完全無法校準到目標；SVS 保持快速並能達到目標。</td></tr>
<tr><td>您目前為了高召回率而使用 HNSW FP16</td><td>SVS LeanVec</td><td>以一小部分記憶體達到或超越 FP16 的 QPS／延遲——這是我們資料中最明顯的總體擁有成本（TCO）優勢。</td></tr>
<tr><td>跨模態／分布偏移的查詢</td><td>SVS LeanVec（OOD，預設）</td><td>當查詢和已索引的向量遵循不同分布時，OOD 分別獨立的基礎／查詢投影最有幫助。</td></tr>
<tr><td>最快的建構，或召回率約 95%</td><td>SVS LeanVec 關閉 OOD（ID）</td><td>建構速度比預設更快，並在主流的召回率下擁有接近 OOD 的查詢效能。</td></tr>
<tr><td>在非常大的規模（數百萬級、高維度）下達到非常高的召回率</td><td>使用 SVS LeanVec，並調整 LeanVec 維度</td><td>較平緩的維度縮減會以一點記憶體換取吞吐量；這是原始 FP16 仍可能略勝一籌的地方。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">結語<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>關於向量索引壓縮，常見的說法是「犧牲召回率或延遲來換取更少的記憶體——三選二。」SVS LeanVec 在我們測試的大多數工作負載中大幅改變了這種局面：它在 95% 召回率下擊敗 HNSW SQ8，並在您推向更高召回率時進一步拉開差距——此時量化 HNSW 的吞吐量會斷崖式下降——而且它仍然比 HNSW FP16 更快，記憶體占用接近低成本端，這正是決定您能擴展得多遠、多省錢的關鍵。</p>
<p>如果您目前正在使用 HNSW——無論是否量化——而且召回率對您很重要，那麼 SVS LeanVec 值得您在自己的資料上進行並排比較測試。請查看 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文件</a>開始使用，並到 <a href="https://milvus.io/community">Milvus 社群</a>告訴我們您的進展——您丟過來的每個基準測試結果我們都會看。</p>
<h2 id="Acknowledgements" class="common-anchor-header">致謝<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們要感謝英特爾（Intel）與 Zilliz 的所有同仁，他們共同將 Intel SVS 函式庫帶入 Milvus。來自 Intel 的包括 Andreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev 和 Yue Jiao；來自 Zilliz 的包括 Li Liu、Alexandr Guzhva，以及整個 Knowhere 與 Milvus 團隊，他們在 Knowhere 和 Milvus 中整合並驗證了 SVS。</p>
