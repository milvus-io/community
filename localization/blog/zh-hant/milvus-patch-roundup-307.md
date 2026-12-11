---
id: milvus-patch-roundup-307.md
title: Milvus 3.0 修補程式總覽：截至 3.0.7 版的變更
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: 回顧 Milvus 3.0.1–3.0.7 中 StructArray、外部集合與混合搜尋的更新，以及生產環境修復與升級考量。
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1 至 3.0.7 讓更新與演進 StructArray、直接從外部檔案中搜尋稀疏向量與巢狀記錄，以及透過加權排名融合與重新排序來調整混合搜尋變得更簡單。這篇總覽也涵蓋了遺漏或過期查詢結果的修正、Pulsar 資料遺失情境，以及更快的篩選、更快的故障轉移、索引建置改善，和升級前需檢查的事項。你可以在<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">發行說明</a>中找到完整清單。</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">更新原生 StructArray 內部的值<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 引入了 <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a>，用於具有父子關係的資料。假設購物目錄中的每個產品都含有一份變體記錄清單，每個變體各有自己的 SKU、影像嵌入、顏色、尺寸和庫存數量。StructArray 將每個子層級的資料保存在一個結構中，以清單形式巢狀在父層級之下。元素層級的篩選器接著可以在同一筆記錄上要求紅色和大型同時相符。相同的模型也適用於具有多個段落的文件，或具有多張影像的產品。</p>
<p>一旦你用這種方式建立記錄模型，接下來要考慮的就是如何讓它們保持最新。兩個修補程式有所幫助。</p>
<ul>
<li><strong>更新單一元素或值（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>部分更新可以取代一個現有的 Array 元素、完整的 StructArray 元素，或 StructArray 元素內的一個子層級值。例如，如果某件夾克在第二筆記錄中售罄，請將 <code translate="no">records[1].stock</code> 取代為 <code translate="no">0</code>，而不需要傳送其他記錄。</li>
<li><strong>新增或移除子欄位（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>）：</strong>你可以新增可為空的子欄位到現有的 <code translate="no">StructArray</code>，或移除一個已淘汰的欄位。在你更新現有變體之前，它們在此子欄位上會回傳 NULL。例如，新增子欄位 <code translate="no">material</code> 之後，將使用該布料的變體設為 <code translate="no">"gore-tex"</code>。</li>
</ul>
<p>SDK 有各自的發行版本。<a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> 新增了 <code translate="no">FieldOp.path_replace()</code>，當時的文件建議將其與 Milvus 3.0.6 搭配使用。<a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> 新增了 <code translate="no">WithPathReplace()</code>。</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">搜尋更多已存在於外部檔案中的資料<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 引入了 <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">外部集合</a>，讓團隊無需先將來源記錄複製到原生集合中，即可直接在物件儲存中索引和搜尋資料。兩個修補程式擴充了 Milvus 可以從那些檔案中使用的欄位類型。</p>
<ul>
<li><strong>預先計算的稀疏向量（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>）：</strong>如果你的嵌入作業已經將稀疏向量寫入 Parquet、Lance 或 Vortex，Milvus 可以直接從那些檔案中為相容的欄位建立索引。<a href="https://github.com/milvus-io/milvus/pull/53894">稀疏向量支援</a></li>
<li><strong>巢狀記錄（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>）：</strong>外部集合可以將相容的記錄清單對應到 Milvus StructArray 欄位。假設你的 Parquet 檔案中的每個文件都有一個段落清單，包含文字和頁碼，而你的應用程式需要回傳段落文字及對應的頁面引註。Milvus 不僅能做到，還允許你選擇要暴露哪些子欄位，同時保留它們的順序與配對關係。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">巢狀欄位對應</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">追蹤從候選到最終排名的混合搜尋結果<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一位購物者搜尋 <strong>「TrailPro 7 防雨夾克」</strong>。關鍵字搜尋將 TrailPro 排在第一位，因為它的型號名稱相符。向量搜尋則偏向另一件被描述為「全天候外層」的競爭夾克。購物者應該先看到哪一件？</p>
<p>Milvus 3.0 引入了 <a href="https://milvus.io/docs/function-chain-reference.md">函式鏈</a>，讓你能在單一搜尋請求中指定一系列排名步驟。兩個修補程式讓你能控制清單如何合併，以及重新排序在哪裡發生。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>對某個清單賦予更高權重（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>）：</strong>Milvus 新增了加權的 <a href="https://github.com/milvus-io/milvus/pull/52891">互惠排名融合</a>。標準 RRF 使用每個產品在各清單中的排名來合併清單。加權版本讓你能調整每個清單對最終排名的影響程度。對於包含精確型號名稱的查詢，你可以將關鍵字清單的權重設得更高，讓 TrailPro 保持領先，而不是被「全天候外層」的票數壓過。</li>
<li><strong>在合併前後重新排序（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>Milvus 將 <a href="https://github.com/milvus-io/milvus/pull/53541">函式鏈延伸到混合搜尋</a>。你可以先重新排序向量比對結果，將它們與關鍵字比對結果合併，然後對合併後清單套用最終的重新排序器。Milvus 會在單一請求中執行所有這些階段，因此你的應用程式不再需要程式碼來將中間結果從一個階段傳遞到下一個階段。</li>
</ul>
<p>這些功能結合起來，讓你可以決定購物者先看到什麼，並將該邏輯保留在搜尋請求內，而不是放在你的應用程式中。</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">可能改變查詢結果的正式環境修正<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>主鍵查詢與欄位比較：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> 修正了兩個查詢可能漏掉相符資料列的案例。一個影響已排序區段上的主鍵查詢，另一個影響成長中的區段上比較兩個欄位的篩選器。</li>
<li><strong>復原期間已刪除的實體：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 修正了一個復原問題：如果刪除操作以非順序方式重播，可能會讓已刪除的實體仍出現在搜尋或查詢結果中。</li>
<li><strong>以 Pulsar 作為 WAL 的已確認寫入：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> 修正了一個通道交接情境，該情境可能導致已確認的資料遺失。此修正將 Pulsar producer 的預設存取模式變更為 <code translate="no">exclusive</code>，並要求 <strong>Pulsar 2.8.0 或更新版本</strong>。</li>
<li><strong>從 2.6 到 3.0 的滾動升級：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> 修正了滾動升級期間的 <code translate="no">count(*)</code> 錯誤，以及另一個在升級前啟動的匯入作業可能卡在 99% 的獨立問題。</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">更快的篩選、更快的故障轉移，與更好的索引建置<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>篩選：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> 降低了純量篩選路徑中的 CPU 競爭。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> 最佳化了 <code translate="no">ARRAY_LENGTH</code> 篩選器。在發行說明中回報的工作負載中，吞吐量從 <strong>102 QPS 提升至 270 QPS</strong>。</li>
<li><strong>故障復原：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> 修正了由暫時性 etcd 故障導致的協調器當機。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 將預設的 gRPC keepalive 逾時從 <strong>20 秒縮短為 2 秒</strong>，協助 Milvus 在節點斷電或失去網路連線時，更快偵測到無法連線的節點，並切換到健康的副本。</li>
<li><strong>DataNode 排程與索引建置：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 使用估計的 CPU 和記憶體需求來排程 DataNode 任務。它也將索引資料的準備、建置與上傳管線化，讓這些階段得以重疊執行。</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">升級前<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>REST 與匯入權限（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>如果你的用戶端在 metrics 連接埠上使用舊版 REST（<code translate="no">/api/v1/*</code>）路由，請將這些呼叫遷移至 REST v2 API 或 gRPC SDK。如果你匯入 binlog 備份（<code translate="no">backup=true</code>）或 L0 區段，請確定執行這些作業的角色具備叢集層級的 <code translate="no">ImportBinlog</code> 權限。</li>
<li><strong>有界一致性：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 將預設的資料延遲視窗從 <strong>5 秒增加至 60 秒</strong>。如果你的應用程式依賴最近寫入的資料能在先前預設視窗內變成可見，請檢視此設定。</li>
<li><strong>Import V3：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 會自動啟用 Import V3。一旦啟用，就無法關閉。如果匯入是正式環境工作流程的一部分，請在升級驗證中包含一個具代表性的作業。</li>
</ul>
<p>正在規劃升級或嘗試這些功能之一？預約一場 <a href="https://milvus.io/office-hours">Milvus Office Hours</a> 會議來討論你的設定，或在社群 <a href="https://milvus.io/slack">Slack</a> 中提出問題。</p>
