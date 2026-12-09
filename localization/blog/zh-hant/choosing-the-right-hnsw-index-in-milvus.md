---
id: choosing-the-right-hnsw-index-in-milvus.md
title: 在 Milvus 中選擇合適的 HNSW 索引
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: 比較 Milvus HNSW、SQ、PQ 和 PRQ 的基準測試，以平衡召回率、延遲、吞吐量、記憶體與精煉成本。
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus 提供 HNSW、HNSW_SQ、HNSW_PQ 與 HNSW_PRQ 四種圖形向量搜尋索引。這四種索引都使用階層式圖形來尋找鄰近向量，但它們存放與比較向量的方式不同。這些差異會影響召回率、查詢效能、記憶體使用量，以及索引建置成本。</p>
<p>要如何從中選擇，首先要看你檢索階段需要達成的目標。直接將結果回傳給應用程式的索引，與為下游重新排序器產生較大候選集合的索引，兩者需求並不相同。記憶體限制以及重建索引的頻率，也會影響選擇。選用的精煉機制則帶來另一項考量：壓縮索引可以改用較高精確度的表示法來重新排序候選項目，以額外成本換取更高的召回率。</p>
<p>為了比較這些選擇，我們在 <strong>VectorDBBench Cohere 1M</strong> 資料集上，以 <strong>Milvus 2.6.17</strong> 對全部四種索引類型進行了基準測試。我們測量了召回率、吞吐量、延遲、記憶體和建置成本，然後改變量化精確度、搜尋廣度與精煉設定。結果顯示了各測試組態在哪些情況下表現良好，以及當召回率不足時，哪些調整值得進行。</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">四種 HNSW 索引類型的差異<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW 會將向量組織成階層式的鄰近圖形。搜尋從稀疏的上層開始，向有潛力的區域移動，然後在底層擴展候選項目。Milvus 的 HNSW 變體共用這套搜尋架構；主要差異在於建構圖形與計算距離時所使用的向量表示法。</p>
<table>
<thead>
<tr><th><strong>索引</strong></th><th><strong>向量表示法</strong></th><th><strong>何時評估</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>全精確度 FP32 向量</td><td>建立未經過向量量化的基準。</td></tr>
<tr><td>HNSW_SQ</td><td>每個維度使用較少的位元</td><td>減少向量記憶體，並比較不同位元寬度下的召回率損失。</td></tr>
<tr><td>HNSW_PQ</td><td>用於維度群組的碼本索引</td><td>以可設定的編碼長度評估更強的壓縮。</td></tr>
<tr><td>HNSW_PRQ</td><td>PQ 近似加上殘差編碼</td><td>當 PQ 近似損失過多資訊時，評估額外的編碼階段。</td></tr>
</tbody>
</table>
<p>這些是評估的起點。在每種量化索引類型中，編碼參數與選用的精煉設定都會大幅改變結果。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖 1. Milvus HNSW 索引變體使用不同的向量表示法，但共用相同的圖形搜尋架構。選用精煉適用於量化變體；它們的圖形連接不必然等同於 FP32 HNSW。</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW 保留完整的向量表示法</h3><p>我們的標準 HNSW 組態使用 FP32 向量，不進行向量量化。它提供一個基準，用以衡量壓縮造成的改變：召回率差異、查詢效能、記憶體使用量，以及建置時間。</p>
<p>全精確度向量並不會讓 HNSW 搜尋變成完全精確。圖形遍歷仍然決定會找到哪些候選項目。因此，建立 FP32 基準也包括調整圖形搜尋，而不是假設未量化的索引會回傳所有真正的最近鄰居。</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ 逐維度降低精確度</h3><p><strong>純量量化（SQ）</strong>以較少的位元表示每個維度。SQ8 與 SQ6 分別對每個維度使用 8 與 6 個位元，並為每個維度個別估計範圍。它們在降低個別數值精確度的同時，保留了向量的維度結構。</p>
<p>SQ4U 可用於 Milvus 2.6.8 及更新版本，它使用帶有共享全域範圍的 4 位元無號整數。這種共享範圍使其更適合正規化向量，或各維度數值分佈相似的資料集。較小的表示法可以節省更多空間，但其對召回率與吞吐量的影響需要實際測量；降低位元寬度並不保證能帶來有用的效能提升。</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ 壓縮維度群組</h3><p><strong>乘積量化（PQ）</strong>會將向量分割成 m 個子向量，並以一個索引來表示每個子向量，該索引指向學習到的碼本。參數 nbits 決定每個碼本索引所使用的位元數。m 與 nbits 共同控制編碼長度與近似預算。</p>
<p>以我們 768 維的向量為例，m=96 時每個子向量有八個維度。使用 nbits=8 時，每個碼本索引佔用一個位元組，因此每個向量的編碼為 96 個位元組。這遠小於同一測試中 768 位元組的 SQ8 表示法，但這也代表不同的壓縮預算。比較兩者時，必須考量最終的召回率，而不只是索引大小。</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ 也會編碼剩餘的近似誤差</h3><p><strong>乘積殘差量化（PRQ）</strong>使用額外的階段來編碼先前近似所留下的誤差。在第一個 PQ 近似之後，另一個階段會編碼其殘差。更多的階段會保留更多資訊，但也增加編碼、訓練與搜尋的工作量。</p>
<p>我們的 PRQ 組態使用 m=96、nbits=8 與 nrq=2，表示兩個量化階段，每個向量的編碼為 192 個位元組。因此，它與 96 位元組 PQ 組態的比較，同時衡量了殘差編碼與較大編碼預算的影響。這不是在相同壓縮率下的比較。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖 2. SQ 量化個別維度，PQ 編碼維度群組，PRQ 則增加階段來編碼殘差誤差。理論編碼長度不包含圖形、碼本、中繼資料與精煉的額外開銷。</p>
<p>本次基準測試所使用的表示法，其理論酬載大小如下：</p>
<table>
<thead>
<tr><th><strong>索引</strong></th><th><strong>測試的表示法</strong></th><th><strong>每個向量的位元組數</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>對 PQ 而言，編碼長度是 m × nbits / 8 位元組；PRQ 將該預算乘以 nrq。這些酬載大小不包含 HNSW 圖形、碼本、中繼資料與選用的精煉資料。實際的索引檔案與執行時期記憶體會更大。</p>
<p>向量表示法也可能影響圖形本身。量化誤差可能會改變建構期間的鄰居選取，以及搜尋期間的候選排序，因此使用相同的圖形參數並不能保證不同索引類型之間有一致的連線。</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">精煉在選擇中的定位<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>量化會影響用於尋找與排序候選項目的距離。<strong>精煉</strong>為量化索引提供另一種表示法，用於最終排序步驟：基礎索引檢索候選項目，Milvus 使用 refine_type 重新計算其距離，然後搜尋在重新排序後回傳最佳的 TopK 結果。</p>
<p>選用索引時，這個區別很重要。基礎編碼可能小到足以符合記憶體預算，但為了精煉而保留的表示法，卻可能讓整體組態變得龐大許多。</p>
<table>
<thead>
<tr><th><strong>參數</strong></th><th><strong>設定時機</strong></th><th><strong>用途</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Index construction</td><td>啟用精煉並保留精煉資料。</td></tr>
<tr><td>refine_type</td><td>Index construction</td><td>選擇用於重新排序的表示法。</td></tr>
<tr><td>ef</td><td>Search</td><td>控制圖形搜尋的廣度。</td></tr>
<tr><td>refine_k</td><td>Search</td><td>要求候選數量為 TopK 乘以 refine_k，以供精煉使用。</td></tr>
</tbody>
</table>
<p>對 HNSW_SQ 而言，精煉表示法必須比基礎 sq_type 更精確。例如，SQ6 可以使用 SQ8 或 FP32 進行精煉；SQ8 可以使用 BF16、FP16 或 FP32。FP32 提供全精確度的重新排序，而 SQ8 精煉仍會引入表示誤差。</p>
<p>refine_k 設定相對於 TopK 的候選數量。以 TopK=100 與 refine_k=4 為例，基礎搜尋最多要求 400 個候選項目，再透過重新排序回傳 100 筆結果。較大的候選集合讓精煉有更多機會找回排序在初始前 100 名之外的真實鄰居，但也會增加檢索、距離計算與記憶體存取的成本。不在候選集合中的鄰居，仍然無法被重新排序器找到。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖 3. 量化 HNSW 檢索與較高精確度精煉的概念流程。基礎搜尋要求 TopK 乘以 refine_k 的候選項目，使用 refine_type 重新排序，然後回傳 TopK 結果。</p>
<p>ef 與 refine_k 分別處理這個流程的不同部分。提高 ef 會擴大圖形搜尋；提高 refine_k 則要求基礎索引提供更多候選項目供重新排序。兩者的效果應一起測量，包括尋找擴充候選集合的成本。</p>
<p>保留的精煉表示法會增加索引儲存與執行時期記憶體成本。FP32 精煉需要存取全精確度向量，不過這些向量的實體記憶體駐留情況，取決於記憶體映射、頁面快取、載入行為與存取模式。</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">我們評測的內容<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們使用相同的資料集與圖形建構參數，比較四種索引類型中的選定組態。測試同時檢視了基礎索引，以及透過精煉恢復召回率的成本。</p>
<table>
<thead>
<tr><th><strong>項目</strong></th><th><strong>組態</strong></th></tr>
</thead>
<tbody>
<tr><td>伺服器與用戶端</td><td>Milvus milvusdb/milvus:v2.6.17、Docker Standalone；PyMilvus 2.6.15；用戶端與伺服器位於同一台機器上</td></tr>
<tr><td>硬體</td><td>KVM 虛擬機器；Intel Xeon Gold 6226R @ 2.90 GHz；16 個 vCPU；64 GB RAM；一個 NUMA 節點；支援 AVX2 與 AVX-512</td></tr>
<tr><td>系統與儲存</td><td>Ubuntu 20.04.6 LTS；Linux 5.15.0-139-generic；QEMU 虛擬區塊裝置；ext4；Docker 26.1.3；無額外的 CPU、記憶體或 cpuset 限制</td></tr>
<tr><td>資料集</td><td>VectorDBBench Cohere 1M；100 萬個已儲存向量；1,000 個查詢向量；768 維</td></tr>
<tr><td>檢索</td><td>COSINE；TopK=100；ef=128/256/512；啟用精煉時 refine_k=1/2/4/8</td></tr>
<tr><td>索引組態</td><td>M=16，efConstruction=200；SQ8、SQ6 與 SQ4U；PQ：m=96，nbits=8；PRQ：相同參數加上 nrq=2</td></tr>
</tbody>
</table>
<p>M 控制圖形的連通性，而 efConstruction 控制建構期間的候選廣度。我們將它們固定為 16 與 200，而不是針對每種表示法獨立最佳化圖形。</p>
<p>我們針對每個查詢計算 <strong>Recall@100</strong>，將其定義為回傳的向量 ID 中，同時存在於 COSINE 真實前 100 名的比例，然後在 1,000 個查詢中平均結果。<strong>序列延遲</strong>來自依序執行這些查詢。<strong>峰值 QPS</strong> 是並發負載測試中觀察到的最高吞吐量；其對應的 P95 來自同一次並發測試，與序列 P95 分開計算。</p>
<p>關鍵組態在並發等級 8、16 與 32 下各測試三次，主要比較通常回報 QPS 與延遲的中位數。參數掃描使用並發等級 8 與 16，且為獨立的測量系列。因此，同一組態在主要比較與掃描中的數值可能不同。</p>
<p>資源測量採用以下定義：</p>
<ul>
<li><p><strong>記憶體</strong>是載入集合前後容器記憶體的增加量，使用 docker stats --no-stream 測量。它包含了配置行為、segment 中繼資料、頁面快取與記憶體映射等影響；並非嚴格的 Milvus process RSS。</p></li>
<li><p><strong>索引工件</strong>估計建構期間所產生的額外索引檔案，不包含該執行個體其餘的磁碟使用量。</p></li>
<li><p><strong>建置時間</strong>從 create_index 開始，到建構完成為止，不包含資料匯入。</p></li>
</ul>
<p>用戶端與 Milvus 共用同一台 VM，並競爭 CPU 資源。結果不包含跨主機的網路延遲。這些測量結果用於比較此環境內的組態，不應直接用於評估其他部署的規模。</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">索引比較顯示的結果<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>主要比較使用設定的 ef=256。精煉配置使用 FP32 和 refine_k=4。僅匹配設定的 ef 並不能讓查詢運算等價：精煉會要求基礎搜尋回傳更大的候選集，然後重新計算距離。</p>
<p>在表格中，<strong>+ FP32</strong> 或 <strong>+ SQ8</strong> 表示精煉的精度。單獨出現的量化索引名稱表示精煉已停用。</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>並行度</strong></th><th><strong>序列 P95</strong><br><strong>(毫秒)</strong></th><th><strong>峰值時的 P95</strong><br><strong>(毫秒)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>表 1. 在設定 ef=256 下的召回率與查詢效能。每個峰值 QPS 數值都有各自的並行度及對應的 P95 延遲。</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>記憶體</strong><br><strong>(MB)</strong></th><th><strong>索引檔案</strong><br><strong>(MB)</strong></th><th><strong>建構時間</strong><br><strong>(秒)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>表 2. 相同配置下的資源測量。記憶體與索引檔案皆為上述定義的增量。</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 是強而有力的首要壓縮選項</h3><p>未使用精煉的 SQ8 讓召回率維持在接近 FP32 參考值：0.9761 對比 0.9807，差異為 <strong>0.46 個百分點</strong>。其峰值吞吐量為 793.1 QPS，對比 614.8 QPS，約為 1.29 倍，不過峰值發生在不同的並行度層級。</p>
<p>載入後的記憶體增量從 3,217 MB 下降至 1,006 MB，<strong>為 FP32 參考值的 31.3%</strong>，約減少 68.7%。索引檔案從 3,071 MB 降至 874 MB，建構時間也從 284.7 秒降至 161.5 秒。對於能接受此召回率差異的工作負載，SQ8 是值得優先評估的初步配置。</p>
<p>較低的 SQ 位元寬度進一步改變了權衡：</p>
<table>
<thead>
<tr><th><strong>SQ 類型</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>P95 / P99</strong><br><strong>(毫秒)</strong></th><th><strong>記憶體</strong><br><strong>(MB)</strong></th><th><strong>索引檔案</strong><br><strong>(MB)</strong></th><th><strong>建構</strong><br><strong>(秒)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>表 3. 在 ef=256 下未使用精煉的 SQ 配置。延遲為序列延遲；記憶體與索引檔案大小單位為 MB。</p>
<p>相較於 SQ8，SQ6 額外節省了 178 MB 記憶體，但召回率下降約 2.0 個百分點，峰值吞吐量幾乎不變。SQ4U 提供了更高的吞吐量與更低的記憶體使用量，召回率為 0.8861。較低位元配置提供了額外的壓縮，但需要一個能合理化此損失的品質要求，或一種能恢復召回率的方式。</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ 與 PRQ 以不同權衡換取較小的編碼</h3><p>未使用精煉時，測試的 PQ 配置記憶體增量最小，為 446 MB，Recall@100 為 0.6083。PRQ 較大的編碼預算將召回率提升至 0.7869，並使用 516 MB。在此設定下，兩者都遠小於 SQ8，但在測試的 TopK 下召回率低得多。</p>
<p>建構成本進一步區分了兩者。PQ 花費 363.3 秒建構；PRQ 花費 5,378.4 秒，約 89.6 分鐘。PRQ 的額外階段恢復了一些資訊，但在本次測試中建構成本高昂。當索引需要頻繁重建，或必須符合短暫的部署時間窗口時，這項成本就很重要。</p>
<p>這些結果描述的是特定的編碼預算。它們並未確立 PQ 的固定召回率天花板，或 PRQ 的固有建構時間。改變 m、nbits 或 nrq 都可能改變比較結果。</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">FP32 精煉改變了資源比較</h3><p>使用 refine_k=4 時，SQ8 加上 FP32 精煉達到 0.9881 的 Recall@100，但其記憶體增量上升至 3,975 MB，高於 3,217 MB 的 FP32 HNSW 參考值。PQ 以 3,422 MB 達到 0.9667，PRQ 以 3,508 MB 達到 0.9869。</p>
<p>PRQ 也保留了其較長的建構時間和較高的查詢延遲。使用精煉時，它在該操作點提供 420.4 峰值 QPS 和 109.5 毫秒 P95。精煉讓更高的召回率成為可能，但若只比較基礎編碼，將大幅低估最終配置的成本。</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">哪些調整恢復了召回率<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>基礎比較指出了在某一組搜尋參數下的取捨。以下掃描測試的是當配置未達到所需召回率時，應改變哪些項目。</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">擴大圖形搜尋範圍對 SQ8 的幫助大於所測試的 PQ 編碼</h3><table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>表 4. 設定的 ef 增加時的 Recall@100。精煉配置使用 FP32 和 refine_k=4。</p>
<p>在此掃描的每個點，精煉配置都會要求 400 個候選項目進行重新排序。單靠設定的 ef 值並無法描述完整的檢索與重新排序成本。</p>
<p>未使用精煉的 FP32 HNSW 和 SQ8 會隨 ef 增加繼續提升召回率。<strong>SQ8 在 ef=512 且未精煉時達到 0.9844</strong>，因此更寬廣的搜尋是在此工作負載中超越 0.98 召回率的選項之一。</p>
<p>測試的 PQ 配置僅從 0.6068 提升至 0.6088，而 PRQ 從 0.7816 提升至 0.7896。對於那些未精煉的配置，在此範圍內擴大搜尋幾乎沒有增加召回率。這樣的平緩現象是評估其他編碼預算或精煉的理由。它並未將所有召回率損失歸因於單一原因。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖 4. 來自獨立參數掃描的峰值 QPS 與設定 ef 的關係。精煉配置使用 FP32 和 refine_k=4。</p>
<p>更寬廣的搜尋通常會降低吞吐量。當增加的 ef 所帶來的召回率提升值得其延遲和吞吐量成本時，增加 ef 才有意義。</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">更多精煉候選項目改善了召回率並降低了吞吐量</h3><p>啟用 FP32 精煉並設定 ef=256 時，增加 refine_k 產生了以下召回率結果：</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>表 5. 使用 FP32 精煉時，不同 refine_k 數值下的 Recall@100。</p>
<p>PQ 的增幅最大，從 refine_k=1 時的 0.8629 上升到 refine_k=8 時的 0.9848。將更多候選項目傳遞給 FP32 精煉，大幅改善了此編碼的最終結果。</p>
<p>PRQ 從 0.9704 提升至 0.9931，而峰值 QPS 從 560.1 降至 270.9，序列 P95 從 12.3 毫秒上升至 24.5 毫秒。SQ8 在 refine_k=1 和 2 時皆為 0.9807，然後在 refine_k=8 時達到 0.9940；峰值 QPS 在整個掃描中從 768.6 降至 443.0。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖 5. 來自獨立參數掃描、設定 ef=256 時峰值 QPS 與 refine_k 的關係。這三種配置皆使用 FP32 精煉。</p>
<p>FP32 精煉也縮小了 SQ 位元寬度之間的召回率差距。在 refine_k=4 和 8 時，Recall@100 分別為：</p>
<ul>
<li><p><strong>SQ4U：</strong>0.9830 和 0.9899。</p></li>
<li><p><strong>SQ6：</strong>0.9875 和 0.9936。</p></li>
<li><p><strong>SQ8：</strong>0.9881 和 0.9940。</p></li>
</ul>
<p>這些配置達到了相近的召回率，但保留 FP32 資料仍然昂貴。SQ4U 的記憶體增量從未精煉時的 608 MB 上升到使用 FP32 精煉時的 3,564 MB。一旦包含了全精度精煉資料，較低精度的基礎索引並未維持相同的記憶體優勢。</p>
<p>SQ 參數掃描也顯示，較低位元的基礎編碼在搭配 FP32 精煉時，仍可保有吞吐量優勢。在設定 ef=256 和 refine_k=8 時，測得的配置如下：</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>記憶體 (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>表 6. 設定 ef=256 和 refine_k=8 時，搭配 FP32 精煉的 SQ 配置。QPS 數值來自 SQ 參數掃描；記憶體為載入後的容器增量。</p>
<p>SQ4U 保留了吞吐量優勢，但其 0.9899 的召回率未達到嚴格的 0.99 最低標準。這些是相近的召回率數值，並非相等召回率的比較。即使 FP32 精煉吸收了大部分記憶體節省，當吞吐量至關重要時，較低位元的 SQ 仍值得評估。</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">精煉精度提供了另一種控制成本的方式</h3><p>FP32 是精煉表示法的一種選擇。在 ef=256 和 refine_k=4 時，我們也測試了針對 SQ6 和 SQ4U 的 SQ8 精煉：</p>
<table>
<thead>
<tr><th><strong>基礎 + 精煉</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>P95</strong><br><strong>(毫秒)</strong></th><th><strong>記憶體</strong><br><strong>(MB)</strong></th><th><strong>索引檔案</strong><br><strong>(MB)</strong></th><th><strong>建構</strong><br><strong>(秒)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>表 7. 精煉精度比較。P95 為序列延遲；記憶體與索引檔案大小單位為 MB。</p>
<p>對於 SQ6，將精煉從 FP32 切換為 SQ8，使記憶體增量從 3,764 MB 降至 <strong>1,555 MB</strong>，而召回率從 0.9875 降至 <strong>0.9818</strong>，差異為 0.57 個百分點。在這些測量中，峰值 QPS 相近。此配置達到了 0.98 的召回率門檻，同時保留了更多的記憶體節省。</p>
<p>SQ4U 搭配 SQ8 精煉使用了 1,381 MB，並達到 0.9779 的召回率。當此召回率已足夠時，它可能很有用，但在這些設定下並未達到嚴格的 0.98 門檻。應同時選擇精煉精度與候選項目數量；最高精度的表示法可能超出應用程式所需，也可能超出其成本負擔。</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">這些實驗未確立的事項</h3><p>此基準測試涵蓋 Cohere 1M 的 768 維向量、COSINE 和 TopK=100。我們未掃描 M、efConstruction、m、nbits 或 nrq，也未測試 BF16 和 FP16 編碼。此虛擬機器暴露了 QEMU 虛擬區塊裝置，因此無法觀察實體儲存類型及主機層級的 I/O 競爭。</p><p>這些實驗也排除了純量過濾、混合檢索、持續進行的插入與刪除、資料合併、叢集部署，以及多租戶競爭。不同的向量分佈、維度、距離度量、TopK 值與硬體都可能改變結果。這些測量結果縮小了值得測試的設定範圍；它們並未決定一個通用的最佳索引。</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">讓索引與您的工作負載相匹配<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>第一個決策是，在應用程式實際使用的 TopK 之下，可接受的最低結果品質。之後，再將完整的設定與吞吐量、並發延遲、記憶體、索引儲存空間和建構時間窗需求進行比較。</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">如需完整精確度的參考，請從 HNSW 開始</h3><p>在量化之前，使用 FP32 HNSW 建立召回率與延遲的基準，並在固定 M 與 efConstruction 下掃描 ef。這讓您有一個參考，來判斷某個量化設定是否節省了足夠的資源，以抵銷其召回率損失或額外的精化工作。</p>
<p>如果記憶體允許且召回率需求嚴苛，請在最終比較中保留該參考。一個經精化的量化設定，如果在某個 FP32 召回率數據點上勝出，可能是因為它做了更多候選檢索與重新排序的工作；也請一併比較最終的服務效能。</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">若要兼顧召回率與資源使用，請先評估 SQ8</h3><p>根據這份基準測試，未經精化的 SQ8 是一個有用的首要壓縮候選方案。如果它達到所需的召回率，其記憶體與建構時間的節省，可讓此設定易於直接採用。如果召回率不足，在選擇更複雜的編碼之前，請先比較擴大搜尋範圍與精化的方式。</p>
<p>下列測得的設定在 ef=256 時接近 0.98 的 Recall@100。它們涵蓋不同的召回率水準與測量系列，因此這是圍繞某個目標的比較，而非等召回率的基準測試。</p>
<table>
<thead>
<tr><th><strong>設定</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>記憶體</strong><br><strong>(MB)</strong></th><th><strong>產出檔案</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>表 8. 在 ef=256 下，接近 0.98 Recall@100 的測得設定。記憶體與產出檔案大小以 MB 為單位；QPS 值來自對應的測量系列。</p>
<p>如果 <strong>0.9761 已足夠</strong>，未經精化的 SQ8 相比 FP32 參考提供了可觀的節省和更高的峰值吞吐量。若是嚴格的 <strong>0.98 最低要求</strong>，該列以及 refine_k=2 的 PRQ 並不符合資格。使用 SQ8 精化的 SQ6 是另一個候選方案：它以遠低於保留 FP32 精化資料之設定的記憶體用量，達到了 0.9818。</p>
<p>也請納入 <strong>ef=512 下未經精化的 SQ8</strong>，它在先前的掃描中達到了 0.9844。表格中的固定 ef=256 並不表示必須精化才能超過 0.98。請在所需的召回率與並發延遲下，比較擴大搜尋範圍與精化方式。</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">若記憶體限制更嚴格，請測試更高壓縮的成本</h3><p>SQ6、SQ4U、PQ 與 PRQ 提供了更多縮減基礎表示的選項。請根據您可以接受的召回率來選擇候選方案，然後評估是否需要擴大搜尋範圍或進行精化。請將保留的精化資料納入記憶體與儲存空間的預算中。</p>
<p>對於饋送給下游重新排序器的檢索階段，請以實際傳遞給該模型的候選清單大小，測試候選覆蓋率，並評估完整管線。這些 Recall@100 結果並不能證明更大的候選清單會有多好的表現。下游模型可以對檢索到的候選項目重新排序，但無法找回被檢索階段遺漏的相關項目。</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">若需要頻繁重建，請在決策中納入建構成本</h3><p>如果索引重建很頻繁，即使查詢效能可接受，某個設定的離線成本也可能使其被排除。在此環境中，測試的 PRQ 建構（未精化）花了約 89.6 分鐘，而 SQ 與 PQ 設定則只需數秒到數分鐘。請在比較中納入 SQ 與其他 PQ 的預算，並驗證任何 PRQ 設定是否符合實際的建構時間窗。</p>
<p>一旦您有了候選設定清單，請根據所需的召回率調整 ef、refine_type 與 refine_k。對於 PQ 與 PRQ，也請測試編碼參數，而不是將這份基準測試的值視為預設值。記錄 QPS 及其並發度與對應的 P95/P99，然後在目標環境中檢查記憶體、索引產出檔案與建構時間。</p>
<p>HNSW 的各種變體提供了不同的方式來平衡向量精確度與搜尋成本。請選擇完整檢索路徑能符合工作負載品質與資源需求的設定，並利用這些結果來決定優先執行的實驗。</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">實驗程式碼與參考文件</h3><ul>
<li><p>實驗腳本與結果：<a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
