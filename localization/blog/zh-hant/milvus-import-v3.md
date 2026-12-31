---
id: milvus-import-v3.md
title: Milvus Import V3：更快的批次匯入，更少的 I/O 請求
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: Milvus Import V3 在我們的 64 分割區測試中，將匯入時間縮短了 79%。了解其運作方式以及如何升級。
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>為什麼在新增分割區後，Milvus 匯入相同的 Parquet 檔案會花費更長時間？</p>
<p>如果您使用 <code translate="no">tenant_id</code> 作為<a href="https://milvus.io/docs/use-partition-key.md">分割區金鑰</a>，可能就看過這種情況。您檢查任務時，匯入的列數與總數相符。幾分鐘後，狀態仍然顯示 <code translate="no">Importing</code>。當檔案和分割區數量夠多時，任務甚至可能失敗。</p>
<p>隨著匯入資料量從數 GB 成長到數百 GB，我們開始遇到這些問題。當時，許多團隊已在單一<a href="https://milvus.io/docs/multi_tenancy.md">多租戶集合</a>中使用數十個甚至數百個分割區。在 Import V3 中，我們重新設計了批次匯入管線來解決這些問題。從 Milvus 3.0.7 開始，只要您的叢集符合版本要求，Import V3 就會預設啟用。以下是新功能：</p>
<ul>
<li><p><strong>更快的批次匯入。</strong> Import V3 花費較少時間讀取來源檔案，並縮短最後一列寫入後的等待時間。在我們使用兩個分片和 64 個分割區的測試中，匯入時間減少了 79%，從約 84 分鐘降至 18 分鐘。即使只有單一分割區，相同匯入的耗時也減少了 23%。</p></li>
<li><p><strong>更少的小區段與儲存請求。</strong> 我們以較大的批次寫入資料，產生較少的小區段，並向物件儲存發送較少的請求。如果您的儲存供應商按請求計費，這也能降低您的帳單。</p></li>
<li><p><strong>對大型多分割區匯入的支援更完善。</strong> 在我們的測試中，Import V3 使用相同的輸入檔案和叢集資源，完成了先前在較高分割區數量下會失敗的任務。</p></li>
</ul>
<p>您可以繼續使用相同的檔案和 API 呼叫。Import V3 是開放原始碼 Milvus 的一部分，其 GitHub 上的<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">設計文件</a>詳細說明了每個階段。</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Import V2 到 Import V3 有何變更<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們將 Milvus 2.x 中的批次匯入管線稱為 <em>Import V2</em>。在匯入資料量小且集合分割區少時，它運作良好。隨著兩者不斷成長，我們必須重新思考資料的組織與寫入方式。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>領域</th><th>Import V2</th><th>Import V3</th><th>對您的意義</th></tr>
</thead>
<tbody>
<tr><td>區段規劃</td><td>每個任務寫入自己的區段</td><td>跨任務規劃區段</td><td>較少的小區段</td></tr>
<tr><td>物件儲存</td><td>頻繁的小型寫入</td><td>較大且批次化的寫入</td><td>較少的儲存請求</td></tr>
<tr><td>排序</td><td>匯入後排序並重寫區段</td><td>合併預先排序的片段</td><td>最後一列寫入後的等待時間更短</td></tr>
<tr><td>Parquet 檔案讀取</td><td>兩次完整讀取</td><td>一次頁尾檢查與一次完整讀取</td><td>對來源資料少一次掃描</td></tr>
<tr><td>中繼資料</td><td>每個檔案與儲存桶的統計資訊</td><td>每個檔案的列數、ID 範圍與片段指派</td><td>大型匯入可避開中繼資料大小限制</td></tr>
<tr><td>DataNode 資源</td><td>較低的記憶體使用量</td><td>較高的記憶體使用量與磁碟上的暫存檔案</td><td>請預留額外的記憶體與本機磁碟空間</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 會讀取每個 Parquet 檔案兩次並重寫每個區段。Import V3 在 Reshard 期間只讀取每個檔案一次，將列分組並排序，再將排序後的片段合併為區段</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">多個任務現在可共同寫入單一區段</h3><p>在 V3 中，我們將讀取來源檔案的工作與決定哪些列進入哪個區段的工作分開。這使得匯入時間對分割區數量不再那麼敏感。</p>
<p><strong>那麼，為什麼在 V2 中將相同的檔案匯入分割區較多的集合會花費更長時間？</strong> 在 V2 中，DataCoord 會依大小將來源檔案分組，並將每組指派給獨立的匯入任務。每個任務讀取自己的檔案並寫入自己的區段。</p>
<p>棘手之處在於，一個區段只能包含屬於相同分片和分割區的列。我們將這種組合稱為 <em>儲存桶</em>。同一個儲存桶的列可能分散在數百個來源檔案中。</p>
<p>假設三個匯入任務各自擁有相同四個儲存桶的資料。即使每個儲存桶只要一個區段就足夠，V2 仍會寫入至少 12 個區段。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>三個任務各自為四個分桶各寫入一個獨立的 segment</span>
  </span>
</p>
<p>有了更多分區，每個任務就有更多分桶要寫入。它的寫入緩衝區會被分配到這些分桶，每個分桶可用的空間變少。因此，任務會更頻繁地刷寫較小的批次。相同數量的資料最終可能產生遠多於預期的 segment，且需要更多次寫入請求。</p>
<p>較大的緩衝區或較少的任務並不能解決這個問題。問題在於時機：V2 只在每個任務寫入的當下才將行分配給分桶，而來源檔案早就被拆分到各任務之間，且這些任務從未看過彼此的行。</p>
<p>在 V3 中，任務仍然並行讀取各自的檔案。但它們不是直接寫入 segment，而是產生稱為 <em>片段</em> 的中間檔案。</p>
<p>在 <strong>Reshard</strong> 期間，每個 DataNode 在讀取來源檔案時會依分桶將行分組。當某個分桶的緩衝區填滿時，DataNode 會依主鍵排序這些行、編碼，然後在背景上傳片段，同時繼續讀取。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>三個檔案中的行會依分桶分組，並依主鍵排序</span>
  </span>
</p>
<p>如果你用過 MapReduce，你會認出這裡的 shuffle 與 sort，以分桶作為分組鍵。</p>
<p>最後一次上傳後，每個任務會寫入一個 <em>清單</em>，列出每個片段的所屬分桶、行數與大小。直到此時，DataCoord 才會將任務標記為完成。</p>
<p>在 <strong>Planning</strong> 期間，DataCoord 收集所有任務的清單，依照分桶將片段分組，並加總其大小以決定 segment 的邊界。</p>
<p>例如，<strong>來自同一個分桶的八個 128 MB 片段可以填滿一個 1 GB 的 segment</strong>，即使它們由三個不同任務產生。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>三個任務為分桶 B 產生 11 個片段。八個進入第一個 segment，三個進入下一個</span>
  </span>
</p>
<p>DataCoord 為每個規劃好的 segment 指定唯一 ID。它絕不會拆分片段，也不會讓片段跨多個 segment 共用。大於目標大小的片段會擁有自己的 segment。</p>
<p>這樣一來，每個分桶中的資料量就決定了我們如何調整 segment 的大小，無論有多少任務讀取來源檔案。</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">無需單獨的排序與重寫</h3><p>這些片段還有另一個優勢：它們已經依主鍵排序，正是 Milvus 進行索引與搜尋所需的順序。</p>
<p>這帶我們回到一開始的另一個問題。<strong>為什麼當匯入的行數與總數相符時，匯入任務仍顯示 <code translate="no">Importing</code>？</strong></p>
<p>在 V2 中，我們寫入未排序的 segment。最後一行寫入後，我們仍必須將每個 segment 讀回、依主鍵排序，然後再次寫入物件儲存。我們將此步驟稱為 <em>SortCompaction</em>。</p>
<p>在我們的測試中，排序本身只需幾秒。大部分時間花在搬移資料上。而我們產出越多小 segment，就必須重複越多次這個流程。</p>
<p>在 V3 中，每個 <strong>Import</strong> 任務會取得一份已排序片段的清單，並使用 <em>k 路合併</em> 將它們合併成單一 segment。</p>
<p>我們比較每個片段中的下一行，並寫入主鍵最小的一行。這讓我們能在不將整個 segment 載入記憶體的情況下，產出已排序的 segment。</p>
<p>預設情況下，我們一次合併最多 128 個片段。對於更大的群組，我們分階段合併，並將中間結果保留在本機磁碟。我們每個片段只從物件儲存讀取一次，完成後就刪除暫存檔案。</p>
<p>我們也重用標準的 segment writer，以指派時間戳、收集主鍵統計資料、建立布隆過濾器、將大型 <code translate="no">TEXT</code> 值拆分為獨立物件，並記錄 BM25 的詞頻。</p>
<p><strong>分開的排序與重寫步驟已經移除。</strong> 任務在等待索引建置完成時，仍可能顯示 <code translate="no">Importing</code>。</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">每個 Parquet 檔案只需一次完整讀取</h3><p>在 Reshard 之後規劃 segment，也能省去匯入初期的工作。</p>
<p>在 V2 中，我們每個來源檔案要讀取兩次。第一次遍歷計算每個分桶中的行數與位元組數，讓 DataCoord 能規劃 segment。我們保留這些統計資料、丟棄這些行，然後在匯入期間再次讀取檔案。</p>
<p>在 V3 中，我們從片段清單取得實際的資料分佈。<strong>PreImport</strong> 期間，我們只需要每個檔案的總行數。</p>
<p>對於 Parquet 與 NumPy 檔案，我們可以分別從檔案的 footer 與 header 取得。JSON 與 CSV 檔案仍需要完整掃描來計算行數。</p>
<p><strong>那我們到底為什麼還需要 PreImport？</strong></p><p>Milvus 會為每一列指派一個內部 ID。啟用 AutoID 時，它也會產生主鍵。如果某個任務失敗，而另一個 DataNode 重試該任務，兩者都需要為相同的列指派相同的 ID。</p>
<p>知道資料列數後，我們就能在 Reshard 開始前為每個檔案保留固定的 ID 範圍。我們會將這些範圍記錄在預寫日誌 (WAL) 與任務元資料中，因此每次重試都會使用相同的 ID。</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">大型匯入的失敗更少<button data-href="#Fewer-Failures-for-Large-Imports" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>捨棄每個 bucket 的統計資料，也解決了我們在大型匯入時遇到的另一個問題。</p>
<p>在 V2 中，DataCoord 將這些統計資料存放在 Milvus 的元資料儲存庫 etcd 中。統計資料表格的大小會隨「來源檔案數乘以 bucket 數」而成長。在我們對 128 個分割區的測試中，表格超過了單一 etcd 請求的 2 MB 上限，導致匯入失敗。</p>
<p>這表示即使資料集完全相同，光是新增分割區就可能導致匯入失敗。</p>
<p>V3 移除了那張表格。DataCoord 只需要追蹤每個檔案的資料列數與 ID 範圍，以及 segment 與 fragment 之間的對應關係。這消除了在數百個分割區之間匯入資料時的一項失敗原因。</p>
<p><strong>但如果節點在合併期間失敗了呢？</strong></p>
<p>另一個節點可以使用相同的 segment 計畫重試合併。DataCoord 會忽略先前嘗試的延遲結果，以防止重複提交。輸入錯誤（例如檔案不符合 collection schema）仍會導致整個任務失敗。Milvus 不會提交部分匯入。</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">分割區數量增長時的固定緩衝區預算<button data-href="#A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>更多的分割區也代表 Reshard 期間需要緩衝更多 bucket。這會佔用多少記憶體？</p>
<p>我們對 fragment 的預設目標是 128 MB。在兩個 shard 與 1,024 個分割區的情況下，我們會有 2,048 個 bucket。如果我們同時為每個 bucket 緩衝 128 MB，<strong>單一任務就需要 256 GB 的記憶體。</strong></p>
<p>取而代之，我們為每個 Reshard 任務設定固定的記憶體預算來緩衝資料列。只要資料放得下，且節點有足夠的可用記憶體，所有東西都會保留在記憶體中。</p>
<p>當任務達到預算上限時，它會將最大的 bucket 緩衝區溢寫到本機磁碟。選擇最大的緩衝區能釋放出最多空間，同時將較小的緩衝區保留在記憶體中。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>在此範例中，24 個 bucket 共享 2 GB 的記憶體預算。最大的緩衝區會先溢寫到本機磁碟</span>
  </span>
</p>
<p>任務讀完來源檔案後，會讀回溢寫的資料列，與其餘資料列一起排序，然後寫入 fragments。暫存檔案會在使用後刪除，並在重新啟動時清除。</p>
<p>DataNode 也會在每一批處理後檢查可用記憶體，如果記憶體不足，可以提早溢寫。</p>
<p>為了控制同時執行的任務數量，DataCoord 與 DataNode 對每個任務使用相同的記憶體估算。當資源緊繃時，新任務就會等待。</p>
<p><strong>Import V3 用記憶體換取更少的 I/O 請求。</strong>在我們對配備 32 GB 記憶體的 DataNode 進行的基準測試中，V3 每節點峰值為 26–30 GB，而 V2 為 11–26 GB。由於每個任務的緩衝區預算是固定的，因此當我們從 1 個分割區增加到 1,024 個分割區時，這個峰值並未成長。你也需要一些本機磁碟空間來存放溢寫的資料列。</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">10 種設定下的大量匯入基準測試<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們在相同的資料集與叢集上測試了 Import V2 與 V3。在 10 種設定中，我們只變更 shard 與分割區的數量。</p>
<table>
<thead>
<tr><th>測試設定</th><th>數值</th></tr>
</thead>
<tbody>
<tr><td>資料集大小</td><td>約 111 GB</td></tr>
<tr><td>資料列數</td><td>約 3,800 萬</td></tr>
<tr><td>來源檔案</td><td>1,100 個 Parquet 檔案，以 11 個匯入任務提交</td></tr>
<tr><td>結構描述</td><td>13 個欄位，包括一個 512 維的 <code translate="no">FLOAT16_VECTOR</code> 欄位，帶有 <code translate="no">FLAT</code> 索引</td></tr>
<tr><td>DataNodes</td><td>10 個，每個配備 8 個 CPU 核心與 32 GB 記憶體</td></tr>
<tr><td>Shard 數</td><td>1 或 2</td></tr>
<tr><td>分割區</td><td>1 到 1,024，使用分割區鍵</td></tr>
<tr><td>目標 segment 大小</td><td>1 GB</td></tr>
<tr><td>匯入時間</td><td>端到端，從提交到 <code translate="no">Completed</code>，包含建立索引</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">64 個分割區時匯入時間減少 79%<button data-href="#79-Less-Import-Time-at-64-Partitions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>在兩個 shard 與 64 個分割區的設定下，Import V3 將匯入時間減少了 79%，從約 84 分鐘降至約 18 分鐘。</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>分片 × 分區</th><th>匯入 V2</th><th>匯入 V3</th><th>節省時間</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5,058 s</td><td>1,069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>失敗</td><td>1,075 s</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>失敗</td><td>1,036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="所有 10 種設定下的匯入時間。條紋棒為兩個失敗之 V2 匯入的估算值" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>所有 10 種設定下的匯入時間。條紋棒為兩個失敗之 V2 匯入的估算值</span>
  </span>
</p>
<p>在所有 10 種設定中，匯入 V3 皆在大約 10 到 18 分鐘內完成每次匯入，即使分區數從 1 增加到 1,024。在匯入 V2 可完成的八種設定中，匯入 V3 將匯入時間縮短了 14% 至 79%。在 128 和 1,024 個分區時，匯入 V2 無法完成匯入；匯入 V3 則在 18 分鐘內完成兩次匯入。</p>
<p>64 個分區的測試也顯示了資料可能變得多麼碎片化。在 V2 中，1,100 個檔案被拆分為十幾個匯入任務，每個任務都會寫入所有 128 個儲存桶。考量到資料分佈和我們 1 GB 的目標區段大小，每個儲存桶只需要一或兩個區段，總共約 200 個。V3 寫入了 256 個，每個儲存桶兩個。V2 則產生了約 2,000 個，平均每個僅 64 MB。</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">物件儲存請求減少 98%</h3><p>儘管匯入時間有差異，兩個版本傳輸的資料量大致相同。各自讀取約 130 GB，寫入約 215 GB。</p>
<p>差異在於所需的請求數量。在兩個分片和 64 個分區的情況下，總請求數從 <strong>約 217 萬次請求降至 43,000 次</strong>，減少了約 98%。V2 以小批次將資料寫入 2,000 個區段，然後在 SortCompaction 期間讀回並重寫每個區段。V3 則寫入高達 128 MB 的片段，並在合併期間只讀取每個片段一次。</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>分片 × 分割區</th><th>請求類型</th><th>Import V2</th><th>Import V3</th><th>降幅</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>讀取</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>寫入</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>讀取</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>寫入</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>S3 讀取請求（左）與寫入請求（右）。條紋柱狀圖顯示兩次失敗之 V2 匯入的估算值</span>
  </span>
</p>
<p>在我們的雙分片測試中，當分割區數量從 4 增加到 64 時，V3 的讀取請求從 17,000 次升至 21,000 次，而寫入請求則穩定維持在約 22,000 次。</p>
<p>在 1,024 個分割區時，V3 的讀取和寫入請求都比 64 個分割區時更多：約 104,000 次讀取和 59,000 次寫入。一個區段無法跨越多個儲存桶，因此 2,048 個儲存桶表示至少 2,048 個區段，且其中大多數遠低於 1 GB。即便如此，兩次匯入仍在大致相同的時間內完成。</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">啟用並驗證 Import V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>從 <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a> 開始，一旦您的叢集符合版本要求，Import V3 就會自動啟用。您可以繼續使用相同的檔案和 API 呼叫。</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">升級至 Import V3</h3><p><strong>升級前，請檢查每個 DataNode 上可用的記憶體和本機磁碟空間。</strong> 預設設定應適用於大多數部署。</p><ul>
<li><p><strong>記憶體。</strong>當 <code translate="no">reshardResidentBucketCap</code> 設為 16 且 <code translate="no">fragmentSizeInMB</code> 設為 128 時，每個 Reshard 任務的緩衝區預算為 2 GB（16 × 128 MB）。包含寫入緩衝區和預留空間，我們估計每個任務需要 <strong>5–6 GB 的記憶體</strong>。</p></li>
<li><p><strong>本機磁碟。</strong>在另一項測試中，我們在配備 8 GB 與 16 GB 記憶體的節點上，將 40 GB 的資料匯入到 128 個 bucket 中。這些工作成功完成，並將約 40–55 GB 的暫存資料寫入磁碟。在調整磁碟區大小之前，請使用您自己的工作負載檢查磁碟用量。</p></li>
</ul><p><strong>對於標準升級，請將 <code translate="no">dataCoord.import.enableImportV3</code> 保留為 <code translate="no">auto</code>。</strong> 一旦所有線上的 DataNodes、StreamingNodes 和 DataCoords 已執行 Milvus 3.0.7 或更新版本達一分鐘，新的檔案匯入將使用 V3。正在進行的作業會繼續使用其原始版本。</p>
<blockquote>
<p><strong>重要事項。</strong>啟用是單向的。一旦 Import V3 啟用，您就無法切換回 V2 或降級至不相容的版本。如果您目前需要繼續使用 V2，請在 V3 啟用前將 <code translate="no">dataCoord.import.enableImportV3</code> 設定為 <code translate="no">false</code>。</p>
</blockquote>
<p>如果大量匯入是您生產工作流程的一部分，請在升級前檢查版本相容性，並在測試叢集上執行具代表性的匯入。</p>
<p>以下設定會強制啟用 V3 並略過版本檢查。請僅在確認每個 DataNode、StreamingNode 和 DataCoord 都支援 V3 後再使用。</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">執行並驗證匯入</h3><p><strong>如果您已經使用大量匯入</strong>，請對測試集合執行您現有的指令碼。保持檔案、分片數量、分割區數量與索引設定不變，以便您能比較升級前後的匯入時間。</p>
<p><strong>如果您是大量匯入的新手</strong>，請建立一個集合，<a href="https://milvus.io/docs/prepare-source-data.md">準備您的資料</a>以符合其 schema，然後將檔案上傳至物件儲存。接著<a href="https://milvus.io/docs/import-data.md">提交匯入作業</a>。</p>
<p>無論採用哪種方式，請儲存作業 ID，並使用它來檢查兩件事。</p>
<ol>
<li><p><strong>執行的是哪個版本？</strong>在 DataCoord 日誌中，請在 <code translate="no">import v3 planning packed segment plans</code> 旁尋找您的作業 ID。在 Milvus 3.0.7 和 3.0.8 中，這則 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">INFO 訊息</a>會確認作業已進入 V3 規劃。進度 API 本身不會回報匯入版本。</p></li>
<li><p><strong>匯入是否成功？</strong><a href="https://milvus.io/docs/import-data.md#Check-import-progress">檢查匯入進度</a>並等待 <code translate="no">Completed</code>。驗證列數，並將經過時間與您先前的執行相比較。如果作業回傳 <code translate="no">Failed</code>，請檢查 <code translate="no">reason</code> 欄位。</p></li>
</ol>
<p>如果您的匯入在新增更多分割區後變慢或開始失敗，請將測試叢集升級至 Milvus 3.0.7 或更新版本，並重新執行其中一個匯入。我們很想知道您的使用結果。歡迎將您的前後數據分享給 <a href="https://milvus.io/community">Milvus 社群</a>。</p>
