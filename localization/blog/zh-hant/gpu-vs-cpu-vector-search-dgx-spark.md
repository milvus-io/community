---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: 在向量搜尋中，GPU 是否永遠比 CPU 更快？在 DGX Spark 上的 Milvus 基準測試
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  我們在 DGX Spark 上對 4 個 Milvus 索引進行了基準測試。CPU HNSW 在單一查詢延遲方面勝出；GPU
  暴力搜尋則在精確搜尋和批次處理方面領先。以下是要優先測試的項目。
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>如果您的 <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG 管線</a> 已經在 GPU 上執行嵌入與 LLM 推論，向量搜尋是否也該在 GPU 上執行？</p>
<p>直覺上會說「是」，許多 Milvus 使用者也是這麼嘗試的。有些人隨後感到意外：他們改用 GPU 索引、維持一次只送出一筆查詢，搜尋卻沒有變快，有時甚至更慢。我們在 <a href="https://milvus.io/community">Milvus 社群</a> 中經常聽到類似疑問：「我們已經花了錢買 GPU，GPU 索引的搜尋速度會比 CPU 索引更快嗎？」</p>
<p>為了回答這個問題，我們在 <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> 上對四種 Milvus 索引進行了基準測試，使用 100 萬個 768 維向量，每次請求傳送一個查詢向量，或一次傳送 256 個。答案取決於您的查詢如何送達，以及您使用哪一種索引。</p>
<p>以下是我們對每種工作負載建議優先測試的項目（NQ 是一次請求中的查詢向量數量）：</p>
<ul>
<li><p><strong>每次請求一筆查詢、可接受近似結果：請先試 <a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a>。</strong> 它與 <a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> 的召回率都達到約 99.3%，而 CPU HNSW 平均每次請求 6.6 毫秒，GPU CAGRA 為 7.9 毫秒。</p></li>
<li><p><strong>每次請求一筆查詢、需要精確結果：如果您有 GPU，請先試 <a href="https://milvus.io/docs/gpu-brute-force.md">GPU 暴力搜尋</a>。</strong> 它與 <a href="https://milvus.io/docs/flat.md">CPU FLAT</a> 都會回傳精確的 Top-K 結果。GPU 暴力搜尋平均每次請求 57.5 毫秒，CPU FLAT 為 102.5 毫秒。</p></li>
<li><p><strong>大批次可一次提交（NQ = 256）：請先試 GPU 暴力搜尋。</strong> 它以每秒約 4,495 個查詢向量回傳精確結果，是四種索引中吞吐量最高的。如果近似結果可以接受，再比較 GPU CAGRA，它達到每秒約 1,748 個。</p></li>
</ul>
<p>這引出了一個問題：在每次請求一筆查詢的情況下，為什麼 CPU 在圖索引上更快，而 GPU 在全掃描上更快？要解釋這一點，我們需要了解每種索引比較了哪些向量，以及其中有多少比較可以同時執行。我們先從原理開始，然後逐步探討這三項結論背後的基準測試。</p>
<p>已經改用 GPU 索引卻沒有看到加速？請直接跳到 <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>「如果 GPU 索引沒有比 CPU 更快，該檢查什麼」</strong></a>。</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">為什麼 CPU 在向量搜尋上有時比 GPU 更快<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">FLAT、IVF 與圖索引如何決定工作量</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">向量搜尋</a>會找出與查詢向量最相似的 K 個向量，即所謂的 Top-K 結果。索引決定要比較哪些向量以及如何比較；CPU 或 GPU 則負責執行這些比較。</p>
<p>FLAT 是暴力搜尋。它會將查詢向量與集合中的每個向量進行比較，然後保留最接近的 K 個。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="圖 1：FLAT 將查詢向量與每個向量比較，然後保留最接近的 K 個" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>圖 1：FLAT 將查詢向量與每個向量比較，然後保留最接近的 K 個</span>
  </span>
</p>
<p>放大來看單一比較，即 q 與 A 之間的比較。距離會逐維度計算後再加總，因此即使是一次比較也能拆解為可並行執行的工作。</p>
<p>與整個集合比較可能意味著大量的運算。IVF 索引會事先將相似向量分組成叢集，藉此減少運算量。一筆查詢通常只會搜尋最接近的幾個叢集，而叢集內的比較仍可並行執行。</p>
<p>圖索引（包括 HNSW（Malkov 與 Yashunin，2018）和 CAGRA（Ootomo 等人，2024））透過逐步沿著連結來搜尋。每一輪會比較一組可能接近查詢的候選向量，然後決定下一步往哪裡走。同一輪內的比較可以同時執行，但下一輪會造訪哪些向量，取決於這一輪的結果。</p>
<p>因此，索引同時決定了要檢查哪些向量，以及其中有多少工作可以同時執行。</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">CPU 與 GPU 各自擅長什麼</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="圖 2：CPU 與 GPU 如何處理同一組向量比較" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>圖 2：CPU 與 GPU 如何處理同一組向量比較</span>
  </span>
</p><p>CPU 的通用核心負責處理涉及決策的工作，例如在圖形搜尋中根據上一輪的結果決定接下來要造訪哪些向量。GPU 則是在許多運算單元上同時執行相同類型的工作，例如為一批向量計算距離。</p>
<p>這就是為什麼單靠硬體無法解決這個問題。CPU 上的 HNSW 只會造訪集合中的一部分，因此可以勝過掃描所有向量的 GPU。<strong>索引決定工作量有多少；處理器決定這些工作如何完成。</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">批次處理如何為 GPU 帶來更多平行工作</h3><p>到目前為止，我們一次只看一個查詢向量。這是知識庫 Q&amp;A 的模式：使用者提出問題，系統執行一次搜尋。其他工作負載手邊已經有一批向量，例如在夜間為一群使用者產生推薦。這些向量可以透過<a href="https://milvus.io/docs/single-vector-search.md">單一搜尋請求</a>一起送到 Milvus。NQ 就是你傳入 <code translate="no">data</code> 的向量數量：</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>圖 3：當 NQ = 4 時，比較運算也可以跨查詢平行執行。NQ 是單一請求中的查詢向量數量。</span>
  </span>
</p>
<p>在批次請求中，每個查詢仍然是各自找出自己的 top K，但第二個查詢不需要等第一個查詢完成。請求中現在包含了更多可以同時執行的距離計算。</p>
<p>CPU 和 GPU 都能利用這種額外的平行度，但 GPU 擁有更多的運算單元。當單一查詢無法讓這些運算單元保持忙碌時，批次中的其他查詢可以接手。這引出了一個假設：從單一查詢改為批次查詢，GPU 的吞吐量提升幅度應該會大於 CPU。</p>
<p>批次處理也會把每個請求的啟動與排程開銷分攤到多個查詢上。但缺點是：如果查詢是逐個到達，等待後續查詢湊滿一批，會讓最早的使用者等更久。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">我們如何執行基準測試<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">索引配對與召回率目標</h3><table>
<thead>
<tr><th>搜尋類型</th><th>CPU 索引</th><th>GPU 索引</th><th>召回率目標</th></tr>
</thead>
<tbody>
<tr><td>精確（完整掃描）</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>近似（圖形）</td><td>HNSW</td><td>GPU_CAGRA</td><td>高於 99%</td></tr>
</tbody>
</table>
<p>兩個精確索引都會比對集合中的每個向量。兩個近似索引都是搜尋圖形，不過 HNSW 和 CAGRA 使用不同的演算法，因此我們要求兩者在比較速度之前都必須達到 99% 以上的召回率。每個索引都以兩種批次大小執行：NQ = 1 和 NQ = 256，兩種大小使用相同的索引參數，並行度為 4。</p>
<h3 id="Test-environment" class="common-anchor-header">測試環境</h3><table>
<thead>
<tr><th>項目</th><th>組態</th></tr>
</thead>
<tbody>
<tr><td>硬體</td><td>NVIDIA DGX Spark (GB10)：20 核心 Arm CPU、128 GB 統一記憶體</td></tr>
<tr><td>軟體</td><td>Milvus 3.0.5-gpu、PyMilvus 2.6.17</td></tr>
<tr><td>資料</td><td>100 萬個已索引向量、1,000 個查詢向量；Cohere embeddings、768 維 Float32</td></tr>
<tr><td>距離</td><td><a href="https://milvus.io/docs/metric.md">L2 距離</a>，所有向量均已正規化</td></tr>
<tr><td>搜尋</td><td>Top K = 100、無篩選、僅限 ID</td></tr>
<tr><td>請求</td><td>NQ = 1 或 256、並行度 = 4</td></tr>
<tr><td>資源限制</td><td>12 個 CPU 配額、32 GiB 容器記憶體、16 GiB Milvus GPU 記憶體池</td></tr>
</tbody>
</table>
<p>CPU 配額將 CPU 時間上限限定在相當於 12 個滿載核心的運算量；作業系統會決定由哪些核心執行工作。DGX Spark 的 CPU 與 GPU 共用實體記憶體，而 GPU 記憶體池的限制是在 <a href="https://milvus.io/docs/configure_gpu.md">Milvus GPU 設定</a> 中設定。</p>
<h3 id="How-we-measured" class="common-anchor-header">我們如何進行測量</h3><ul>
<li><p><strong>執行。</strong> 每種設定先進行暖機，再執行三輪計時。每輪至少持續 60 秒，並完成至少 30 個成功請求，且都使用同一組查詢向量循環。</p></li>
<li><p><strong>Recall@100。</strong> 與計時執行分開測量：針對 1,000 個查詢向量中的每一個，我們計算其精確前 100 名結果中有多少被回傳，然後取平均。</p></li>
<li><p><strong>吞吐量（QPS）。</strong> 每秒處理的查詢向量數。一個完成且包含 256 個向量的批次計為 256。</p></li>
<li><p><strong>延遲。</strong> 從用戶端呼叫搜尋 API 到接收並處理完整結果的時間，用戶端位於同一台機器上。在 NQ = 256 時，這是指整個批次的時間。</p></li>
</ul>
<p>所有四種索引都使用相同的資料、資源限制和用戶端程式。</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">基準測試結果：CPU 與 GPU 的吞吐量與延遲<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>圖 4 和圖 5 顯示三輪執行的平均吞吐量。誤差線標示最低和最高的一輪。</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">精確搜尋：GPU 暴力搜尋在兩種批次大小下都較快</h3><p>CPU FLAT 和 GPU 暴力搜尋都為全部 1,000 個查詢向量回傳了精確的前 100 名結果，達到 100% 的召回率。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>圖 4：每秒查詢向量數，CPU FLAT 與 GPU 暴力搜尋在 NQ = 1 和 NQ = 256 時的比較</span>
  </span>
</p>
<p>GPU 暴力搜尋在單一查詢時已經較快（69.4 對 39.0 QPS），而在批次時差距大幅擴大（4,495.1 對 66.0 QPS）。在 NQ = 256 時，執行日誌顯示 CPU FLAT 幾乎用盡容器的 CPU 配額，測試期間也觸發了 CPU 節流。</p><h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">圖形搜尋：CPU HNSW 在單一查詢勝出，GPU CAGRA 在批次勝出</h3><p>CPU HNSW 在兩種批次大小下都達到 99.255% 的召回率，而 GPU CAGRA 則約為 99.28%。既然召回率如此接近，比較兩者的吞吐量是公平的。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="圖 5：CPU HNSW 與 GPU CAGRA 在 NQ = 1 和 NQ = 256 時每秒的查詢向量數" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>圖 5：CPU HNSW 與 GPU CAGRA 在 NQ = 1 和 NQ = 256 時每秒的查詢向量數</span>
  </span>
</p>
<p>CPU HNSW 在單一查詢時較快（598.4 對 499.1 QPS），而 GPU CAGRA 在 256 筆批次時較快（1,748.2 對 905.8 QPS）。不過，在 NQ = 256 時，GPU brute force 每秒處理約 4,495 個查詢向量，遠高於 GPU CAGRA 的 1,748。</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">請求延遲：每個請求需要多久</h3><p>批次處理能提高吞吐量。但對於等待結果的使用者來說，一個請求要花多久時間？</p>
<p><strong>平均請求延遲（毫秒），取三輪結果的平均</strong></p>
<table>
<thead>
<tr><th>索引</th><th>NQ = 1</th><th>NQ = 256（整個批次）</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPU brute force</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>如果線上服務必須先將請求收集成一個批次，使用者除了上述時間之外，還要等待批次填滿。</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">結果的意義<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>從 NQ = 1 到 NQ = 256，GPU 的吞吐量在兩組比較中都比 CPU 增加得更多，正如假設所預測。</p>
<p>單一查詢的表現取決於索引。即使只有一個查詢向量，完整掃描也要進行一百萬次向量比較，這些平行運算量足夠讓 GPU 發揮效益。而使用圖形索引時，每一輪只交給 GPU 一小組比較，然後才進入下一步；因此在單一查詢上，CPU HNSW 較快。</p><p>在此 DGX Spark 上，Milvus 容器可使用相當於 12 個滿載核心的 CPU 時間。以該預算為基準，GPU 暴力搜尋在 NQ = 256 時的吞吐量約為 CPU FLAT 的 68.1 倍。</p><p>為什麼在相同 GPU 上，一旦查詢批次化之後，暴力搜尋會擊敗 CAGRA？暴力搜尋會一再重複相同的距離計算。一旦載入了一批資料集向量，批次中的每個查詢都可以使用它。CAGRA 計算的距離較少，但每一步都會從圖中讀取相鄰向量，然後篩選下一個候選項。在這個 100 萬向量的測試中，該開銷超過了減少距離計算所節省的成本。暴力搜尋的工作量會隨著集合的大小而增長，因此在更大規模下不要太快假設會有相同的結果。</p>
<p>關於範圍的說明：這些是在桌上型等級 GB10 上、並行度為 4 的端對端 Milvus 請求時間。在雲端 GPU（NVIDIA T4 和 A10G）上，<a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">早期的 Milvus 測試</a>發現 CAGRA 即使在批次大小為 1 時也領先，因此請在您自己的硬體和流量上進行測試。</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">如何在 Milvus 中選擇 CPU 與 GPU 索引<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">將索引與您的查詢模式匹配</h3><p>對於單一查詢，先從一個問題開始：如果結果中少了 10 個最近向量中的一個，您的應用程式能否接受？如果不能，您需要精確搜尋。</p>
<ol>
<li><p><strong>單一查詢，可接受近似結果。</strong>範例：知識庫問答，其中每個使用者問題觸發一次搜尋。從 CPU HNSW 開始，並檢查在尖峰流量下是否能即時回傳足夠的相關文件。這也讓 GPU 可以空出來處理 Embedding 和 LLM 推論。</p></li>
<li><p><strong>單一查詢，需要精確結果。</strong>範例：按向量距離找出最接近查詢的 10 張影像，且不能漏掉任何一張。如果您有 GPU，請從 GPU 暴力搜尋開始，並使用 CPU FLAT 作為基準。</p></li>
<li><p><strong>大型查詢批次。</strong>範例：隔夜產生推薦候選項，所有查詢向量都已備妥。從 GPU 暴力搜尋開始。在這個 100 萬向量的測試中，它在四種索引中以最高的吞吐量回傳了精確結果。如果可接受近似結果，請比較 GPU CAGRA。</p></li>
</ol>
<table>
<thead>
<tr><th>查詢模式</th><th>優先測試的索引</th></tr>
</thead>
<tbody>
<tr><td>單一查詢，近似可接受</td><td>CPU HNSW</td></tr>
<tr><td>單一查詢，需要精確</td><td>GPU 暴力搜尋（基準：CPU FLAT）</td></tr>
<tr><td>大型批次</td><td>GPU 暴力搜尋（如果近似可接受，也請測試 GPU CAGRA）</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">估算記憶體與 GPU 記憶體</h3><p>從原始向量開始。100 萬個 768 維的 Float32 向量，每個維度 4 個位元組，約佔 3.07 GB。然後要為索引結構、暫存查詢記憶體和 Milvus 本身保留空間；不要只根據原始向量來評估機器規模。對於 GPU 索引，<a href="https://milvus.io/docs/gpu_index.md">Milvus 文件</a>指出 GPU_CAGRA 約為原始資料的 1.8 倍，而 GPU_BRUTE_FORCE 約為原始資料的大小。</p>
<p>在 DGX Spark 上，CPU 和 GPU 共用相同的實體記憶體。對於獨立 GPU，請單獨規劃其記憶體預算。</p>
<p>如果同一個 GPU 也執行您的 <a href="https://zilliz.com/glossary/vector-embeddings">Embedding 模型</a>或 LLM，請將模型和搜尋一起測試，因為它們共用運算和記憶體。如果您已經擁有該 GPU，值得一試，但要以整個應用程式是否回應更快來判斷。這個基準測試並未涵蓋模型和搜尋同時執行的情況。</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">在您自己的工作負載上驗證</h3><p>一旦您篩選出候選索引並確認有足夠的記憶體，請使用您自己的資料和請求進行測試：</p>
<ul>
<li><p><strong>召回率。</strong>使用您真實的查詢向量、top K 和<a href="https://milvus.io/docs/filtered-search.md">篩選條件</a>，並檢查結果是否符合您的需求。</p></li>
<li><p><strong>延遲與吞吐量。</strong>對於單一查詢，請觀察尖峰時段的等待時間和請求成功率。對於批次作業，也請觀察整個批次的時間和每秒查詢向量數。如果您的服務會將請求分批，請將填滿一個批次的時間也納入計算。</p></li>
<li><p><strong>成本。</strong>如果 CPU 和 GPU 都滿足您的需求，請在預期的流量下比較總成本。</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">如果 GPU 索引不比 CPU 快，該檢查什麼<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你從 HNSW 轉移到 GPU 索引，但單查詢搜尋並未變快，你看到的正是此基準測試中的相同模式。每個請求只有一個查詢向量，且同時在途的請求僅有少數幾個時，圖形搜尋無法為 GPU 提供足夠的平行工作量。<a href="https://milvus.io/docs/gpu_index.md">Milvus GPU 索引文件</a>也說明了同樣的情況：與 CPU 索引相比，GPU 索引不一定能降低延遲，而要達到 GPU 峰值吞吐量，需要龐大的請求壓力或大量的查詢向量。</p>
<p>在調整索引參數之前，請檢查四件事：</p>
<ol>
<li><p><strong>你能批次傳送查詢向量嗎？</strong>如果你的查詢能同時備妥，例如在離線作業或評估執行中，請在一次 <code translate="no">search</code> 呼叫中傳入。在此測試中，從 NQ = 1 增加到 NQ = 256，GPU CAGRA 的吞吐量提升約 3.5 倍，GPU 暴力搜尋的吞吐量提升約 65 倍。</p></li>
<li><p><strong>同時有多少請求在途？</strong>並發請求同樣能為 GPU 提供更多工作。我們將並發數維持在 4。如果你的生產流量遠高於此，請先在該負載下進行基準測試，再做決定。</p></li>
<li><p><strong>你需要精確的結果嗎？</strong>若是如此，即使一次只有一個查詢，GPU 也能有所幫助。GPU 暴力搜尋在 57.5 毫秒內回應了單一精確查詢，而 CPU FLAT 則需 102.5 毫秒。</p></li>
<li><p><strong>如果以上皆不適用，請使用 CPU HNSW 提供服務，並將 GPU 用在其他地方。</strong>GPU 可執行你的嵌入模型或 LLM，或用於建立索引：Milvus 可透過其 <code translate="no">adapt_for_cpu</code> 選項<a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">在 GPU 上建立 GPU_CAGRA 索引，並在 CPU 上提供搜尋服務</a>。我們這次沒有測試該模式。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">結論<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們在單一 DGX Spark 上，對兩個 Milvus GPU 索引（GPU_BRUTE_FORCE 和 GPU_CAGRA）與其對應的 CPU 索引進行了基本測試。GPU 是否勝出取決於每個請求攜帶多少查詢向量，以及所使用的索引：CPU HNSW 在單一近似查詢上速度最快，而 GPU 暴力搜尋則在 100 萬個向量的精確搜尋與批次吞吐量方面領先。</p>
<p>Milvus 也提供 <a href="https://milvus.io/docs/gpu-ivf-flat.md">GPU_IVF_FLAT 索引</a>和 <a href="https://milvus.io/docs/gpu-ivf-pq.md">GPU_IVF_PQ 索引</a>，各有其取捨。資料大小、NQ、並發數與召回率目標的差異太大，無法在一篇文章中涵蓋所有情況。過去七年來，我們協助許多團隊在生產環境中執行 Milvus。如果你有特定的工作負載或問題，我們很樂意聽取你的意見。</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">在你自己的資料上比較 CPU 與 GPU 索引<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">執行 Milvus 的 GPU 版本</a>。與此基準測試相同，它可同時執行 CPU 與 GPU 索引，因此你可以在相同的設定上使用自己的查詢來測試 HNSW、FLAT、GPU_CAGRA 和 GPU_BRUTE_FORCE。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社群</a>，提出問題並與其他開發者交流基準測試心得。</p></li>
<li><p><a href="https://milvus.io/office-hours">預約免費的 Milvus Office Hours 時段</a>，與我們的工程師一同檢視你的工作負載。</p></li>
</ul>
