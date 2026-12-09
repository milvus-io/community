---
id: hyperbolic-search-on-zilliz-cloud.md
title: Zilliz Cloud 上的雙曲線搜索
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: 透過在查詢時進行一次符號翻轉，並在攝入時進行中心化，Zilliz Cloud 能以約 0.98 的 recall@10 在約 4 毫秒內搜索雙曲嵌入。
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>這是關於向量搜尋中雙曲嵌入的四篇系列文章的第 3 篇：如何透過純內積在 Milvus 和 Zilliz Cloud 中搜尋它們，以及何時值得使用。這篇文章在 Zilliz Cloud 上測量召回率、容量和延遲。
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第 1 篇</a>說明為什麼純內積可行，
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 篇</a>在 Milvus 上執行它，而
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">第 4 篇</a>比較雙曲模型與 CLIP。</em></p>
<p>快速回顧<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第 1 篇</a>。每個雙曲嵌入都是碗形曲面（<em>洛倫茲雙曲面</em>）上的 513 個數字。第一個數字是該點沿碗面上升的<strong>高度</strong>，<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>它隨著<em>半徑</em>（與中心的距離）增加而上升：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>這條曲線是從側面看到的碗：沿任意方向（水平軸）遠離中心時，高度（第一個數字）會上升（垂直軸）。垂直軸從 3.1 開始，這放大了曲線的效果；每個點的高度都至少有 3.16，這就是為什麼原始高度都落在 3.2 左右。</span>
  </span>
</p>
<p>雙曲搜尋於是可以在任何提供純粹、未歸一化內積搜尋的資料庫上執行。將查詢高度的正負號翻轉，資料庫的頂部結果就正好是雙曲頂部結果。將語料庫平均高度從每個儲存的文件中減去（<em>中心化</em>），向量就能良好地建立索引，且無需重新排序。在自架 Milvus 上，這讓 HNSW 達到 0.996 的 recall@10（<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 篇</a>）。</p>
<p>這篇文章要探討的是相同的向量在託管服務上的表現：約 128 萬張 ImageNet 影像，<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>由 Hyper3-CLIP V1 嵌入為 513 維向量（<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>）。召回率有多少？容量多大？速度多快？</p>
<p>簡而言之：中心化後，單次搜尋可在約 4 ms 內達到約 0.98 的 recall@10；候選清單加重新排序可達到 0.999，代價是稍微多一些延遲；而一個 1 CU 的叢集至少可容納 280 萬個這類向量。</p>
<h2 id="A-managed-index" class="common-anchor-header">受管索引<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 Zilliz Cloud 上，您不需要選擇索引類型，也不需要調整 HNSW 的 <code translate="no">ef</code> 或 IVF 的 <code translate="no">nprobe</code>。服務會為您選擇並管理索引（<em>AUTOINDEX</em>），並提供單一搜尋 <code translate="no">level</code>，範圍從 1 到 10：層級越高，搜尋越徹底，召回率越好，但延遲會有所增加。您還可以在建立索引時選擇<em>建立層級（build level）</em>，這會在儲存容量與精確度之間取捨（<a href="https://docs.zilliz.com/docs/tune-index-build-level">調整索引建立層級</a>）。</p>
<p>我們在 <code translate="no">aws-eu-west-1</code> 的<a href="https://docs.zilliz.com/docs/cu-types-explained">效能最佳化</a>專用叢集上使用了<a href="https://docs.zilliz.com/docs/tune-index-build-level">精確度優先</a>建立方式（<code translate="no">build_level=2</code>）。使用<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 篇</a>的策略 A（每張影像一個 513 維向量，以內積搜尋），我們並排載入原始向量和中心化向量，並在 <code translate="no">level=10</code> 下分別請求前 10 名結果。我們也請求了更大的候選清單，並檢查每個候選清單包含多少個真正的 top 10 結果，因為候選清單正是重新排序步驟的工作基礎。每個 ± 都是 95% 信賴區間。</p>
<table>
<thead>
<tr><th></th><th>原始</th><th>中心化</th><th>提升</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>在 50 筆結果的候選清單中找出真正的 top 10</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>…在 200 筆結果的候選清單中</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>…在 1,000 筆結果的候選清單中</td><td>0.980 ± 0.004</td><td>超過 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>越靠右代表候選清單越大（對數尺度）；越高代表其中包含越多真正的 top 10。中心化（藍色）在單純的 10 筆結果搜尋中就已接近頂端；原始（橘色）則需要 1,000 筆結果的候選清單，再加上重新排序，才能接近。</span>
  </span>
</p>
<p>中心化在受管索引上的重要性與在自架 Milvus 上一樣。原始向量在服務中漏掉了 0.147 的真正的 top 10；中心化後只漏掉 0.018。這代表<strong>少了 88% 的漏失</strong>，而且中心化向量在單次請求中就能達到 0.982 的 recall@10。中心化後，10 筆結果的搜尋已達到原始向量以 1,000 筆結果候選清單才能達到的效果。</p>
<p>服務回傳的分數也很精確。一旦移除中心化造成的常數偏移，它們通常與精確的洛倫茲分數相差在 0.000011 以內，<strong>大約比第 10 名與第 11 名結果之間的典型差距小十倍</strong>，因此排序能夠保持正確。</p>
<h2 id="Capacity" class="common-anchor-header">容量<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們選擇了精確度優先的建立方式，搭配效能最佳化的叢集類型，這是以資料密度換取最佳召回率和延遲。Zilliz Cloud 叢集以 <em>CU</em>（計算單位，服務的叢集容量單位）來計量。在一個全新的 1 CU 效能最佳化叢集上，只存放中心化集合，128 萬個嵌入向量消耗了叢集容量的 34.2%。</p>
<p>若保持在 80% 的<em>水位線</em>（一個安全邊際，為成長和背景作業預留空間）之內，每 CU 至少可容納 280 萬個嵌入向量。<a href="https://zilliz.com/pricing">定價計算機</a>可以將它換算成您所在區域和語料庫規模的每月成本。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>一個 CU 繪製成從 0 到 100% 的長條。灰色是空叢集的開銷，深藍色是我們的 128 萬個向量，淺藍色是 80% 水位線（橘線）之前剩餘的空間。</span>
  </span>
</p>
<p>較大的資料集將受益於大規模最佳化，因此請將此視為保守的最低容量。額外的欄位和索引也會消耗少量容量，所以我們始終建議部署概念驗證叢集，以量測符合您需求的實際容量。</p>
<h2 id="Latency" class="common-anchor-header">延遲<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們從 <code translate="no">eu-west-1a</code> 的 c7i.large EC2 執行個體（一台小型 AWS 虛擬機器）執行基準測試，該區域與叢集同在一個 AWS 區域。這比任何調校都更重要。僅是開啟連線在區域內就需要 1.48 ms（中位數），而從英國的筆電則需要 15.04 ms：<strong>在執行任何搜尋之前就慢了十倍</strong>。從筆電端量測，每個設定的耗時都落在 16 到 17 ms，看起來全都一樣。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>越短越好。從筆電端，光是開啟連線就比我們量測的任何搜尋都久，足以掩蓋各設定之間的差異，所以我們在區域內進行基準測試。</span>
  </span>
</p>
<p>我們比較了中心化的策略 A 與<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 篇</a>的策略 B；策略 B 將 512 維方向、高度和半徑儲存為純量欄位，以餘弦搜尋取得候選，再以精確方式重新排序。單靠餘弦只能找到 0.745 的真正的 top 10，因為它忽略了每個項目距離中心多遠，但 200 個候選就包含了其中超過 0.999 的比例，因此重新排序幾乎可以找回完整的真正的 top 10。</p>
<p>以下數據都是在區域內量測：500 個提示，取前 10 名，重複 3 次，並丟棄前 50 個查詢作為熱身。每個集合都使用精確度優先建立方式，且每個設定都在同一個工作階段中執行。<em>p50</em> 是中位數延遲；<em>QPS</em> 是每秒查詢數，<em>峰值 QPS</em> 是我們量測到的最高吞吐量。中位數會在不同輪執行之間移動，所以我們對每個設定以單一查詢方式跑了四次：p50 是這四輪的中位數，而召回率和峰值 QPS 來自第一輪。</p>
<table>
<thead>
<tr><th>設定</th><th>recall@10</th><th>p50</th><th>峰值 QPS</th></tr>
</thead>
<tbody>
<tr><td>A 中心化，level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A 中心化，level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B，200 個候選，level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B，1,000 個候選，level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>這兩種設計在召回率與速度之間取捨。中心化的 A 在 <code translate="no">level=10</code> 時以 3.75 ms 達到 0.977 的 recall@10，是所有召回率高於 0.9 的設定中吞吐量最高的，而且也是最穩定的：四輪執行之間，其中位數只移動了 3.67 到 3.80 ms。B 搭配 200 個候選可以找到更多，0.995，耗時 4.37 ms，但較不穩定：其中位數範圍從 3.80 到 5.19 ms，峰值吞吐量也低了 23%。將 B 的 level 提高到 10，可以達到 0.999，中位數約增加 0.9 ms；1,000 個候選也能達到 0.999，但約增加 2.2 ms。重新排序本身成本很低：在區域內，200 個候選需要 0.15 ms，1,000 個候選需要 0.51 ms。</p>
<h3 id="Rerank-inside-Zilliz-Cloud">在 Zilliz Cloud 內重新排序</h3><p>策略 B 的重新排序也可以作為函數鏈在資料庫內執行（<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 篇</a>有程式碼）。您的應用程式只需送出一個請求，就能拿回雙曲 top 10，而無需自己的重新排序程式碼。我們在 Milvus 3.0.1 上測試了函數鏈，因此請確保您的 Zilliz 部署執行的是 3.0.1 或更新版本。</p>
<p>我們在同一個工作階段、同一個集合上量測，與重新排序在應用程式中的 B 比較，兩者都在 <code translate="no">level=10</code> 下：</p>
<table>
<thead>
<tr><th>設定</th><th>recall@10</th><th>p50</th><th>峰值 QPS</th></tr>
</thead>
<tbody>
<tr><td>B，重新排序在應用程式中，200 個候選</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B，重新排序在資料庫中，200 個候選</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B，重新排序在應用程式中，1,000 個候選</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B，重新排序在資料庫中，1,000 個候選</td><td>超過 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>兩種方式回傳相同的結果：在 200 個候選時，500 個查詢中有 499 個的 top 10 相同；在 1,000 個候選時，500 個中有 497 個相同。在 200 個候選時，兩者很接近。資料庫內重新排序的中位數較低，4.70 ms 對 5.27 ms，但中位數在不同輪之間有所重疊（資料庫為 4.63 到 5.64 ms，應用程式為 4.67 到 6.10 ms），而且其峰值吞吐量低了 7%。在 1,000 個候選時，應用程式原本必須接收並重新排序每個查詢的 1,000 筆結果，此時資料庫內重新排序在每一輪都更快（6.41 到 7.39 ms，對比 7.67 到 8.89 ms），峰值吞吐量則是 1.8 倍。</p><p>這取決於層級，而且是以一種我們尚未說明的方式。在 <code translate="no">level=1</code> 時，資料庫中的重新排序在每次執行中都較慢，中位數約慢 1.1 毫秒（200 個候選）和 1.6 毫秒（1,000 個候選）。在資料庫內，延遲最低出現在 <code translate="no">level=5</code> 且 200 個候選（4.11 毫秒），最高則出現在 1,000 個候選（10.14 毫秒），每次執行皆如此。請在您自己的叢集上嘗試幾個層級。</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">與純餘弦索引的比較<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>與傳統設定相比，雙曲搜尋的成本為何？我們在同一個叢集上載入了 128 萬個 CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> 影像向量（512 維，使用餘弦搜尋，相同的精確度優先建置）。我們在與置中策略 A 相同的執行中計時，使用真實的 CLIP 文字查詢。每個模型的召回率是根據其自身精確的前 10 名來衡量。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>每一條線對應一個模型，搜尋層級由左至右上升；高度是召回率，每個點旁的標籤是其中位數延遲。各層級下的延遲一致，因此兩者的搜尋成本相同。雙曲線從較低處開始，需要層級 10 才能接近 CLIP。</span>
  </span>
</p>
<table>
<thead>
<tr><th>層級</th><th>雙曲，A 置中</th><th>p50</th><th>CLIP，餘弦</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 毫秒</td><td>0.972</td><td>3.40 毫秒</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 毫秒</td><td>0.990</td><td>3.56 毫秒</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 毫秒</td><td>0.995</td><td>4.01 毫秒</td></tr>
</tbody>
</table>
<p>在相同的 <code translate="no">level</code> 下，搜尋成本相同：513 維的內積不會比 512 維的餘弦慢。差異在於向量的導航難易度。CLIP 在 <code translate="no">level=1</code> 時達到 recall@10 0.972；置中的雙曲向量則需要 <code translate="no">level=10</code> 才能達到相同的召回率。</p>
<p>雙曲向量並不一定比較難導航。HypRAG 的作者<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> 使用 Faiss 的 HNSW 為他們的文字模型 HyTE-FH 和一個扁平基準 EucBERT 建立索引，並報告指出，翻轉符號後的雙曲向量被找到的可靠性<em>更高</em>（recall@10 0.906 對 0.891）且速度更快。他們沒有做置中，我們也未在其向量上測量置中。他們的模型、資料和索引與我們的不同，因此這兩個結果並不衝突：向量的導航難易度取決於產生它們的模型。請測量您自己的向量。</p>
<h2 id="Takeaway" class="common-anchor-header">重點結論<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<ul>
<li><strong>在受管理的索引上，置中同樣不可或缺。</strong> 若不置中，Zilliz Cloud 每七個真實鄰居就會漏掉超過一個；若有置中，服務在單次請求中即可達到 recall@10 0.982，無需重新排序，每次搜尋約需 4 毫秒。</li>
<li><strong>容量是可預測的。</strong> 一個 1 CU 的叢集在 80% 水位線下至少可容納 280 萬個這些 513 維向量。</li>
<li><strong>雙曲的代價。</strong> 在相同叢集上對比純 CLIP 餘弦索引，在給定層級下每次搜尋成本相同。要達到 CLIP 的召回率，中位數多花 0.61 毫秒，峰值吞吐量降低 23%（在小測試叢集上仍超過 2,000 QPS）。</li>
</ul>
<p>要部署哪種設計取決於您最需要什麼。兩種都使用精確度優先建置，並為策略 A 將文件置中。</p>
<table>
<thead>
<tr><th>目標</th><th>設計</th><th>設定</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>最簡單；最低且最穩定的延遲；最高吞吐量</td><td>A，置中</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>最高召回率</td><td>B，200 個候選，在應用程式中重新排序</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>最高召回率，應用程式中無重新排序程式碼</td><td>B，200 個候選，在資料庫中重新排序</td><td><code translate="no">level=10</code>、Milvus 3.0.1 或更新版本</td><td>0.999</td></tr>
</tbody>
</table>
<p>先篩選再重新排序會以一些延遲和吞吐量換取約 0.02 的召回率提升，而且兩種重新排序位置在 500 次查詢中有 499 次回傳相同的前 10 名。請注意，搜尋的 <code translate="no">level</code> 設定是請求時間參數，因此您可以在不重建索引的情況下嘗試不同的層級。</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">第 4 部分</a>探討雙曲排名是否值得採用。</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>論文和程式碼將這個數字稱為<em>時間座標</em>。Lorentz 模型借用了狹義相對論的數學，其中一個座標是時間，其餘是空間；這裡沒有任何事物涉及時間。在本系列中，這個名稱僅以欄位名稱 <code translate="no">h_time</code> 的形式存留於第 2 部分中的策略 B。 <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
