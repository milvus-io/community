---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: GPU 在 Embedding 上比 CPU 快多少？DGX Spark 基準測試
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  在 DGX Spark 上，GPU BF16 處理嵌入資料的速度比 CPU 快 18–24 倍，且在 50 ms P95 延遲預算下，持續維持 24–51
  倍的 QPS。
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>這是我們關於向量搜尋管線硬體選擇系列文章的第二篇。<a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">第 1 部分</a>比較了 Milvus 中向量搜尋的 CPU 與 GPU 索引。這篇文章要探討的是搜尋之前的那一步：將文件、圖片和使用者查詢轉換為嵌入向量。</em></p>
<p>如果您自行託管開源嵌入模型，硬體問題會出現兩次。在資料擷取期間，您需要嵌入數千或數百萬個項目，此時總執行時間才是關鍵。在線上服務期間，每個使用者查詢都必須在延遲預算內完成嵌入，問題就變成一台機器能處理多少請求。對這兩種工作負載來說，GPU 值得投資嗎？如果您改用 BF16 來加速，檢索品質會受影響嗎？</p>
<p>為了找出答案，我們在<a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a>上以三種設定執行了一個文字模型<a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>和一個影像模型<a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>：CPU FP32、GPU FP32 和 GPU BF16。以下是我們根據結果會做的選擇：</p>
<ul>
<li><p><strong>批次擷取：在 GPU 上執行嵌入，並調整批次大小。</strong>嵌入完整資料集的速度，GPU FP32 比 CPU FP32 快約 7 倍，GPU BF16 則快 19–24 倍。最快的批次大小會隨模型和精度而改變，所以不一定越大越好。</p></li>
<li><p><strong>流量穩定的線上服務：使用具備動態批次處理的 GPU。</strong>在 50 ms P95 延遲預算內，GPU BF16 處理文字請求的每秒請求數是 CPU 的 51 倍，處理影像請求則是 24 倍。就文字而言，光是動態批次處理就讓 GPU BF16 的吞吐量比逐一處理請求高出 7.8 倍。</p></li>
<li><p><strong>輕量流量：先測量您的 CPU。</strong>在 50 ms P95 預算內，CPU 每秒約可處理 48 個文字請求與 26 個影像請求。如果您的流量維持在這個範圍內，CPU 可能就足夠了。</p></li>
<li><p><strong>BF16：請用您自己的資料驗證，但預期變化不大。</strong>BF16 向量在數值上與 FP32 不同，但 SciFact 的 Recall@10 在三種設定下完全相同，而 Imagenette 的準確率在 3,925 張圖片中僅相差一張。</p></li>
</ul>
<p>已經在 GPU 上執行嵌入但沒有看到明顯成效？請直接跳到<a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">GPU 嵌入沒有明顯加速時該檢查什麼</a>。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">我們如何執行基準測試<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們在同一台 DGX Spark 上測試了兩種常見的嵌入工作負載：</p>
<ul>
<li><p><strong>使用 <code translate="no">BGE-base-en-v1.5</code> 的文字嵌入。</strong>它會產生 768 維向量，輸入會截斷至 512 個 token。離線執行嵌入的是 <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a> 資料集中 5,183 篇論文的標題和摘要。線上執行使用的是 SciFact 的 300 個測試查詢中所取的短查詢。</p></li>
<li><p><strong>使用 <code translate="no">CLIP ViT-B/32</code> 的影像嵌入。</strong>它會產生 512 維向量。離線執行嵌入的是 <a href="https://github.com/fastai/imagenette">Imagenette</a>（160px v2）驗證分割中的 3,925 張 JPEG 圖片。線上執行時每個請求傳送一張壓縮 JPEG，在測試期間解碼並調整大小至模型的 224×224 輸入。</p></li>
</ul>
<p>我們比較了三種設定：</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>設定</th><th>執行於</th><th>精度</th><th>在比較中的角色</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>32 位元浮點數</td><td>CPU 基準線</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>32 位元浮點數（停用 TF32）</td><td>相同精度下的 CPU 與 GPU 比較</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>較低精度帶來的速度提升，以及其對品質的影響</td></tr>
</tbody>
</table>
</div>
<p>三種設定都執行一份常駐模型副本，並在推論端使用相同的 10 個 CPU 核心。我們在計時前先暖機每個模型，停用 GPU FP32 的 TF32，並讓每種設定都回傳歸一化的 FP32 向量。</p>
<p>我們單獨測試 BF16，因為在支援的 GPU 上，16 位元運算執行速度更快，但較低的精度會稍微改變向量數值。這使得檢查檢索結果是否也會改變變得值得。</p>
<p>基準測試涵蓋兩種情境：</p>
<ul>
<li><p><strong>離線資料擷取。</strong>呼叫端將項目分組為批次。我們測量了單一項目延遲，以及嵌入完整資料集的時間。</p></li>
<li><p><strong>線上服務。</strong>每個請求攜帶一個項目。我們測試了伺服器逐一處理請求，以及使用伺服器端動態批次處理的情況。</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>圖 1：離線資料擷取傳送呼叫端準備好的批次。線上服務接收單一項目請求，伺服器可將這些請求分組為批次。</span>
  </span>
</p>
<p>關於適用範圍的說明：所有測試都執行於一台 DGX Spark（GB10），其 CPU 和 GPU 共享 128 GB 記憶體。CPU 基準線使用了其 20 個 Arm 核心中的 10 個，且兩個模型都是基礎規模。不同的 CPU、不同的 GPU 或更大的模型都會改變這些比率，因此請將這些數據視為參考點，而非固定常數。</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">離線資料擷取：GPU 能節省多少時間<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">單一項目延遲已經顯示 GPU 的優勢</h3><p>我們取了 300 個文字樣本和 300 個影像樣本，每種設定執行五輪，一次處理一個項目：每個項目必須在前一個項目回傳後才能開始。我們回報中位數（P50）和第 95 百分位數（P95），用以顯示尾端延遲。</p>
<p><strong>單一項目延遲，P50 / P95（ms）</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（文字）</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32（影像）</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>就文字而言，中位數延遲從 CPU FP32 的約 67 ms 下降到 GPU FP32 的略高於 10 ms，以及 GPU BF16 的約 3.5 ms。就影像而言，則從 16.28 ms 下降到 6.65 ms 和 3.07 ms。即使是逐一處理項目，GPU 也明顯更快。</p>
<p>不過，真實的資料擷取任務不會一次只處理一個項目。它們會將項目分組為批次，而這正是 GPU 平行處理更能發揮效益的地方。</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">完整資料集執行時間</h3><p>批次大小是模型在一次推論呼叫中處理的項目數量。太小的批次會讓運算閒置。太大的批次則會遇到限制，例如 GPU 記憶體、輸入長度，以及前處理餵給模型的速度。因此我們測試了 1、8、32 和 64 的批次大小。每種設定都以相同的順序處理完整資料集，每個批次大小執行三輪。我們選取中位數執行時間最快的批次大小，然後再用該設定執行三輪以進行確認。計時包含最後一個不完整的批次。</p>
<p>離線執行使用了四個常駐前處理 worker 和一個模型實例。影像計時從記憶體中的壓縮 JPEG 開始，涵蓋解碼、前處理、推論、資料傳輸和歸一化，直到所有向量都可被 CPU 記憶體讀取為止。磁碟 I/O、模型載入、向量插入和索引建置未包含在內。</p>
<p><strong>嵌入完整資料集的時間</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型（資料集大小）</th><th>設定</th><th>測試中最快的批次大小</th><th>完整資料集時間</th><th>相對於 CPU 的加速</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（5,183 個項目）</td><td>CPU FP32</td><td>1</td><td>370.76 秒</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183 個項目）</td><td>GPU FP32</td><td>8</td><td>51.33 秒</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183 個項目）</td><td>GPU BF16</td><td>8</td><td>15.68 秒</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 張圖片）</td><td>CPU FP32</td><td>64</td><td>36.62 秒</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 張圖片）</td><td>GPU FP32</td><td>64</td><td>5.35 秒</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 張圖片）</td><td>GPU BF16</td><td>32</td><td>1.96 秒</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>對於 5,183 個文字項目，GPU FP32 將總時間從 370.76 秒縮短至 51.33 秒（7.22×），GPU BF16 則縮短至 15.68 秒（23.64×）。對於 3,925 張圖片，GPU FP32 將其從 36.62 秒縮短至 5.35 秒（6.85×），GPU BF16 則縮短至 1.96 秒（18.65×），大約相當於每秒 2,000 張圖片。</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">為什麼較大的批次不一定更快</h3><p>最佳批次大小因模型和設定而異：</p>
<ul>
<li><p>在 <code translate="no">CLIP ViT-B/32</code> 搭配 GPU BF16 的設定下，從批次大小 8 增加到 32 會將總時間從 2.57 秒縮短至 1.99 秒，但增加到 64 則會略微上升至 2.02 秒。</p></li>
<li><p>在 <code translate="no">BGE-base-en-v1.5</code> 搭配 GPU BF16 的設定下，批次大小 8 和 64 幾乎同時完成：15.81 秒和 15.82 秒。</p></li>
<li><p>在 <code translate="no">BGE-base-en-v1.5</code> 搭配 CPU FP32 的設定下，批次大小 1 是我們測試過最快的設定。</p></li>
</ul>
<p>不同模型、輸入長度、硬體和管線之間，不存在單一的通用最佳批次大小。在您敲定資料擷取設定之前，請先針對自己的輸入測試幾種大小。</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">線上服務：延遲預算內能容納多少請求<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>線上流量的運作方式與資料擷取不同。呼叫端無法準備批次；使用者獨立傳送請求，每個請求一個項目，而且新請求通常會在先前請求仍在執行或排隊等待時到達。</p>
<p>高 QPS 只有在請求能及時完成時才有意義。伺服器可以在請求長時間排隊等待的情況下發布很高的 QPS 數字，但這對即時應用程式沒有幫助。真正重要的是伺服器在延遲預算內能持續達到的最高吞吐量，因此我們同時追蹤兩個指標：</p>
<ul>
<li><p><strong>P95 延遲：</strong>95% 的請求在此時間內完成。</p></li>
<li><p><strong>QPS：</strong>每秒成功完成的請求數。</p></li>
</ul>
<p>我們為嵌入服務設定了兩個 P95 預算：50 ms 和 100 ms。計時從用戶端傳送請求的那一刻開始，直到它收到完整向量為止，包括排隊、前處理、推論和回應。用戶端和伺服器執行於同一台機器，透過 TCP loopback 通訊，且各自擁有自己的 10 個 CPU 核心。</p>
<p>這些預算只涵蓋嵌入服務。完整的 RAG 請求還需要時間來處理網路、向量搜尋和 LLM 生成。</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">透過固定並行度找出負載範圍</h3><p>在測量吞吐量之前，我們先用固定並行度測試找出每種設定的工作範圍。固定並行度會保持一定數量的請求在執行中：一旦一個請求完成，用戶端就會傳送另一個請求。我們逐步提高這個數字，每個等級執行 60 秒，並重複三次。例如，在 CPU FP32 的設定下，50 ms P95 預算可以容納最多 3 個並行的文字請求，以及 2 個影像請求。在 100 ms 的預算下，我們測試過仍符合預算的最高等級分別是 8 和 6。</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">延遲預算下的持續吞吐量</h3><p>接下來，我們模擬獨立到達的請求。用戶端以隨機間隔傳送請求，無論先前請求是否已回傳。每個傳送速率執行五分鐘，並以不同的隨機種子重複三次。一個速率只有在符合以下全部四個條件時，才會被視為可持續：</p>
<ol>
<li><p>所有三輪都保持在 P95 預算內。</p></li>
<li><p>每一輪的失敗和逾時都維持在 0.1% 或以下。</p></li>
<li><p>伺服器跟得上用戶端的傳送速率。</p></li>
<li><p>佇列沒有持續增長。</p></li>
</ol>
<p>對於每種設定，我們都測試了逐一處理和動態批次處理兩種模式，然後回報較高的可持續 QPS，並取三輪的中位數。每個請求攜帶一個輸入，因此這裡的 QPS 等同於每秒產生的向量的數量。</p>
<p><strong>P95 預算內最高的可持續 QPS</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型</th><th>P95 預算</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（文字）</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2,467.15</td></tr>
<tr><td>BGE-base-en-v1.5（文字）</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2,488.39</td></tr>
<tr><td>CLIP ViT-B/32（影像）</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32（影像）</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table>
</div><p>在 50 毫秒的預算內，GPU FP32 在文字任務上提供了 CPU QPS 的 16.92 倍，在影像任務上則為 13.21 倍。GPU BF16 在文字任務上達到了 51.31 倍，在影像任務上則為 23.83 倍。將預算加倍至 100 毫秒後，CPU 的文字吞吐量從 48 QPS 提升至 76 QPS，但 GPU BF16 幾乎沒有變動，僅從 2,467 提升至 2,488。</p>
<p>GPU 的運算能力只是其中的一部分。伺服器如何排程傳入的請求，也造成了很大的差異。</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">動態批次處理：GPU 如何應對逐筆送達的請求</h3><p>GPU 在批次處理時表現最佳，但線上用戶端每次請求只會傳送一筆資料。如果伺服器在每個請求到達時就立即執行，GPU 大部分的平行運算能力就會閒置。動態批次處理是常見的解決方案。伺服器會將傳入的請求在佇列中保留極短的時間，將到達的請求分組為一個批次，執行一次推論，然後將每個結果回傳給各自的呼叫端。</p>
<p>對於在 50 毫秒預算下、使用 GPU BF16 執行的 <code translate="no">BGE-base-en-v1.5</code>，逐筆處理請求的最高吞吐量為 316.62 QPS。啟用動態批次處理（最大等待時間 3 毫秒，最大批次大小 16）後，持續吞吐量提升至 2,467.15 QPS，提高了 7.8 倍。三輪測試中最差的 P95 延遲為 36.94 毫秒，仍在 50 毫秒的預算內。動態批次處理是 GPU 在線上情境中領先這麼多的主要原因之一。</p>
<p>但這並非在所有情況下都有幫助。等待湊齊一個批次會耗用部分延遲預算。如果請求到達得太稀疏，等待所花費的成本可能超過批次處理節省的時間。</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">BF16 是否會降低檢索品質？<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>更快的嵌入只有在檢索品質保持不變的情況下才有意義。因此，我們檢查了每種設定產生的向量，在文字檢索任務和影像分類任務上是否表現不同。</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">在 SciFact 上進行文字檢索</h3><p>我們使用了 SciFact 的 300 個測試查詢。每種設定都以各自的精度嵌入查詢和文件。接著，三者都在 CPU 上以 FP32 執行完全相同的內積搜尋，因此近似索引設定不會影響比較結果；只有嵌入向量本身有所不同。</p>
<ul>
<li><p><strong>Recall@10：</strong>每個查詢的相關文件中，出現在前 10 名結果的比例。</p></li>
<li><p><strong>nDCG@10：</strong>同時考量相關文件是否出現以及它們的排名高低。</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指標</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>三種設定的 Recall@10 完全相同。nDCG@10 並未因 BF16 而下降，反而略高（0.7424 對比 0.7404），這個差異小到可以視為沒有變化。</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">在 Imagenette 上進行影像分類</h3><p>我們使用了 3,925 張 Imagenette 驗證影像。在每種情況下，10 個類別名稱的文字嵌入皆來自 CPU FP32。每種設定嵌入影像，並將每張影像分配到相似度最高的類別。我們計算 top-1 準確率。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指標</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Imagenette top-1 準確率</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>正確預測數（共 3,925 筆）</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>三種設定的準確率基本上相同。BF16 多正確分類了一張影像。</p>
<p>BF16 向量在數值上的確與 FP32 向量不同，但在這些模型、資料集和任務上，我們沒有觀察到下游指標的下降。這並不表示 BF16 在其他模型或資料上永遠不會造成品質損失。如果準確率對你的應用程式很重要，請在你自己的資料和真實檢索任務上，比較 BF16 與 FP32 的差異。</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">如何為嵌入任務選擇 CPU 或 GPU<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>工作負載</th><th>建議的起步方式</th></tr>
</thead>
<tbody>
<tr><td>大量匯入或資料回填</td><td>GPU。測試幾種批次大小，並在品質檢查後嘗試 BF16。</td></tr>
<tr><td>流量穩定或偏高的線上服務</td><td>GPU 搭配動態批次處理。根據你的請求到達率和延遲預算，調整最大等待時間和最大批次大小。</td></tr>
<tr><td>流量較低的線上服務</td><td>先在接近真實的流量下評估 CPU 的容量。它可能已經能滿足你的延遲和 QPS 目標。</td></tr>
<tr><td>對準確率敏感的應用程式</td><td>先設定 FP32 基準，然後在 Recall@K、排序品質和真實查詢上比較 BF16，而不只是比較原始向量的差異。</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">如果 GPU 嵌入速度沒有明顯提升，該檢查什麼<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一個常見的抱怨是這樣的：有人把嵌入模型搬到 GPU 上，逐筆處理請求，結果發現 GPU 使用率仍然很低，吞吐量幾乎沒有改善。根據這些測試結果，請檢查以下五件事：</p>
<ol>
<li><p><strong>是否逐筆嵌入資料？</strong> 對於匯入工作，請傳送批次。對於線上服務，請啟用動態批次處理。在這次測試中，動態批次處理將 GPU BF16 的文字吞吐量從 316.62 提升至 2,467.15 QPS。</p></li>
<li><p><strong>批次大小是否經過調整？</strong> 太小會讓 GPU 閒置。太大則會遇到記憶體、輸入長度或前處理的限制。請測試幾種大小，如同我們測試 1、8、32 和 64 那樣。</p></li>
<li><p><strong>前處理能否跟上？</strong> 文字的分詞和影像的解碼會在模型執行之前進行，而它們的速度會限制較大批次能帶來的效益。我們的離線測試使用了四個持續運作的前處理工作程序。</p></li>
<li><p><strong>你是否仍在使用 FP32？</strong> GPU BF16 完成整個資料集的速度比 GPU FP32 快了約 3 倍（文字為 15.68 秒對比 51.33 秒，影像為 1.96 秒對比 5.35 秒）。切換前請先檢查品質。</p></li>
<li><p><strong>流量是否太稀疏而無法進行批次處理？</strong> 當請求很少時，動態批次處理幾乎沒有什麼可以分組，而且等待時間會侵蝕你的延遲預算。在那樣的情況下，CPU 可能就足以應付你的流量。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">結論<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在這台 DGX Spark 上，只要工作能以批次方式送達 GPU，GPU 就能縮短大量匯入的嵌入時間，並在相同的延遲預算內服務遠更多的線上請求。BF16 又帶來了大幅度的額外加速，而且在我們的兩項任務中沒有觀察到可測量的品質下降。CPU 仍然有其定位：對於流量較低的線上服務，它可能不需要額外的硬體就能達到你的目標。</p>
<p>嵌入是整個管線的前半段。關於搜尋的部分，請參閱 <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">第 1 部分：在向量搜尋中，GPU 永遠比 CPU 快嗎？</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">在你的自有資料上進行嵌入基準測試<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/embeddings.md">PyMilvus 模型函式庫</a>包裝了諸如 Sentence Transformers 和 BGE-M3 等開源模型，因此你可以透過單一腳本產生嵌入並將其插入 Milvus。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社群</a>，與其他開發者交流嵌入設定和基準測試的經驗。</p></li>
<li><p><a href="https://milvus.io/office-hours">預約免費的 Milvus Office Hours 時段</a>，與我們的工程師一起檢視你的管線。</p></li>
</ul>
