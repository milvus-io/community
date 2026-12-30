---
id: milvus-community-highlights-faq-202612.md
title: Milvus 社群精選與常見問題 | 2026 年 12 月
author: Jael Gu
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_community_highlights_faq_202612_7ed6d4e8d7.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: >-
  Milvus, filtered search, consistency levels, replica scaling, Milvus Backup,
  vector database
meta_title: Milvus Community Highlights and FAQ | December 2026
desc: >-
  Explore 12 questions from the Milvus community about filtered search, write
  performance, consistency, replica scaling, backups, storage migration, and
  local builds.
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202612.md'
---
<p>為什麼只取一個向量就需要耗費這麼多 CPU？如果你剛還原了 2.5 億個向量，能不能只匯入備份之後新增的列？</p>
<p>這兩個問題是我們從 12 月 Milvus 社群討論中挑選出的 12 個問題之二。我們也會探討：在插入資料後立即讀取同一列會發生什麼事，以及在流量高峰後縮減規模時，如何限制搜尋效能下降。</p>
<p>歡迎帶著你的問題到 <a href="https://milvus.io/slack">Milvus 社群 Slack</a>，或<a href="https://milvus.io/office-hours">預約 Milvus Office Hours 時段</a>，與團隊一起檢視你的環境設定。</p>
<h2 id="Search--Filtering" class="common-anchor-header">搜尋與過濾<button data-href="#Search--Filtering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-How-do-I-debug-a-heavily-filtered-search-that-doesn’t-return-an-item-I-expected" class="common-anchor-header">1. 當重度過濾的搜尋沒有回傳我預期的項目時，該如何除錯？</h3><p>我預期會出現在 Top K 結果中的某一列遺失了。我應該另外維護一個 FLAT 集合來做比對，還是離線計算精確結果？一個小型隨機樣本夠嗎？</p>
<p>若是單一筆遺失的命中，先從現有的集合開始。若要進行可重複的召回率測試，我們通常會離線計算基準值。即時的 FLAT 鏡像會增加維護插入、更新和刪除的額外負擔。</p>
<ol>
<li><strong>檢查可見性與過濾。</strong>使用 Strong 一致性時，先查詢 <code translate="no">id == 42</code>，再加入原本的過濾條件，例如 <code translate="no">id == 42 and (region == "EU" and price &lt; 100)</code>。如果第一個查詢沒有回傳任何結果，請檢查集合、分割區和寫入歷史。如果只有第二個查詢回傳空結果，請比對儲存值與過濾條件。並考量讀取之間是否有任何寫入。</li>
<li><strong>檢查截止點。</strong>使用相同的度量標準，將儲存的向量與查詢向量進行評分。對於 <a href="https://milvus.io/docs/metric.md">L2</a>，比較平方距離。L2 越低越好，餘弦相似度和內積則越高越好。如果優於最後一個回傳的命中，就值得調查。其他遺失的列仍可能排名高於這一筆。</li>
<li><strong>建立精確的 Top K。</strong>凍結資料，並使用相同的查詢向量、過濾條件、度量標準和 K 值。如果需要抽樣，從查詢開始。對候選列進行降採樣可能會同時改變截止點和索引結構。對於簡單的過濾條件，請離線為所有符合的列評分。對於複雜的過濾條件，請使用 <a href="https://milvus.io/docs/get-and-scalar-query.md">QueryIterator</a> 取得候選項目，或在凍結的資料上建立臨時的 <a href="https://milvus.io/docs/flat.md">FLAT 索引</a>。</li>
</ol>
<p>如果該列落在精確 Top K 之外，請檢查其分數以及在截止點附近是否有並列情況。如果它穩穩地排在範圍內，請比較不同過濾選擇性下的召回率。改變搜尋預算（例如 HNSW 的 <code translate="no">ef</code>），並另外測試<a href="https://milvus.io/docs/filtered-search.md">疊代式過濾</a>。</p>
<h3 id="2-Why-is-a-single-row-lookup-slow-when-I-return-the-raw-vector" class="common-anchor-header">2. 為什麼回傳原始向量時，單列查詢會這麼慢？</h3><p>我們的集合有數千萬列。我們用 <code translate="no">item_key == "sample_001"</code> 對字串欄位做過濾，設定 <code translate="no">limit=1</code>，並回傳原始向量。即使我們沒有執行相似度搜尋，為什麼 QueryNode 的 CPU 使用率還是這麼高？我們應該改變純量索引還是向量索引？</p>
<p><strong>先檢查 <code translate="no">item_key</code> 上的純量索引。</strong>向量索引不會加速字串比對。這個查詢有兩個地方可能耗費時間。</p>
<ul>
<li><strong>尋找該列。</strong><code translate="no">limit=1</code> 限制了 Milvus 回傳的列數上限。Milvus 仍可能跨多個 segment 評估過濾條件並合併結果。請檢查查詢觸及多少個 segment，以及它們在 <code translate="no">item_key</code> 上是否有可用的純量索引。<a href="https://milvus.io/docs/inverted.md">反向索引</a>有助於頻繁的相等性查詢。如果 <code translate="no">item_key</code> 是集合的主鍵，你可以直接使用 <a href="https://milvus.io/docs/get-and-scalar-query.md"><code translate="no">get(ids=...)</code></a>。</li>
<li><strong>回傳原始向量。</strong>一個 512 維的 Float32 向量只有 2 KiB，但快取未命中時可能需要讀取和解碼更大的區塊。即使快取是熱的，複製、序列化和傳輸向量也會增加額外工作。向量索引會影響這個步驟，因為有些索引會保留原始向量，而其他索引則需要 Milvus <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2453-L2472">另外擷取</a>。</li>
</ul>
<p>如果純量索引已經涵蓋相關的 segment，請檢查代表性 key 範圍的快取命中率和物件儲存讀取次數。如果儲存讀取次數維持在低點但 CPU 使用率仍然很高，請在更改索引之前先剖析過濾評估、結果組裝和序列化的效能。</p>
<h3 id="3-How-can-I-tell-whether-my-switch-from-Parquet-to-Vortex-took-effect" class="common-anchor-header">3. 我要如何判斷從 Parquet 切換到 Vortex 是否生效？</h3><p>我在 Storage V3 中選了 Vortex，但我的 HNSW 基準測試在相同資料上顯示 QPS 和延遲幾乎沒有差異。為什麼報導中隨機讀取加速 25 倍的效果，沒有轉化為更快的搜尋？</p>
<p><strong>檢查基準測試中 segment 的格式。</strong>Milvus 3.0 新增了 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/architecture/storage-v3.md#L22-L31">Vortex 作為 Storage V3 的選項</a>。確認 <code translate="no">common.storage.useLoonFFI</code> 已啟用。如果你將 <code translate="no">dataNode.storage.format</code> 改為 <code translate="no">vortex</code>，請重新啟動負責寫入或壓縮資料的元件，讓它們讀取這個<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/util/paramtable/component_param.go#L8545-L8550">啟動設定</a>。既有的 Parquet 檔案在被重寫之前會維持原格式。</p>
<p>在獨立的測試叢集上，將資料寫入一個全新的集合。比較寫入前和資料 flush 之後的 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/metrics/datacoord_metrics.go#L45-L57">Prometheus segment 計數</a>。觀察 <code translate="no">milvus_datacoord_segment_num{segment_state="Flushed",segment_format="vortex"}</code> 是否有增加。這個計數會跨集合統計。在共享叢集上，請檢查基準測試 segment 中繼資料內每個<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/flushcommon/syncmgr/pack_writer_v3.go#L398-L406">欄位群組記錄的格式</a>。</p>
<p><a href="https://milvus.io/blog/why-we-built-loon-a-storage-engine-for-ai-data-that-never-stops-changing.md#What-the-benchmark-shows">Loon 基準測試</a>發現，在從包含 40,000 列的本機檔案中擷取 1,000 個隨機列時，Vortex 使用 1 MB row group 比 Parquet 快約 25 倍。記憶體中的 <a href="https://milvus.io/docs/hnsw.md">HNSW 搜尋</a>只回傳 ID 和分數時，可能只花非常少的時間讀取檔案。要量測差異，請將相同的資料匯入兩個全新集合，每個格式各一個。保持索引設定、查詢和並行度固定。在相似召回率下，先比較僅回傳 ID 和分數時的 p95 延遲與儲存讀取，再加入文字欄位比較。當搜尋實際讀取儲存體時，就能看出差異。</p>
<h3 id="4-Why-is-Milvus-still-scanning-raw-vectors-when-the-index-task-says-Finished" class="common-anchor-header">4. 為什麼索引任務顯示 <code translate="no">Finished</code> 時，Milvus 仍在掃描原始向量？</h3><p>我們在 <code translate="no">StructArray</code> 中每列儲存 20 個向量。一個 sealed segment 只有 500 列，但有 10,000 個向量。這樣足夠 Milvus 建立索引嗎？當新 segment 上線時搜尋變慢，是否可能是缺少索引所導致？</p>
<p><strong>Milvus 可能在跳過小型 segment 後就將任務標記為完成。</strong>單次搜尋可能在一個 segment 上使用索引，而在另一個 segment 上掃描原始向量。<a href="https://milvus.io/docs/configure_indexcoord.md">索引門檻</a>（<code translate="no">indexCoord.segment.minSegmentNumRowsToEnableIndex</code>）預設為 <strong>1,024</strong>。在這個範例中，關鍵問題是 Milvus 計算的是 500 列、10,000 個向量，還是兩者都算。</p>
<ul>
<li><strong>在 Milvus 2.6.19 之前</strong>，<a href="https://github.com/milvus-io/milvus/blob/v2.6.18/internal/datacoord/task_index.go#L176-L189">門檻檢查計算的是列數</a>。由於只有 500 列，Milvus 會跳過建立索引。如果這個向量陣列沒有<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2402-L2414">臨時索引</a>，QueryNode 就會掃描原始向量。</li>
<li><strong><a href="https://github.com/milvus-io/milvus/blob/v2.6.19/internal/datacoord/task_index.go#L211-L242">Milvus 2.6.19</a> 引入了元素層級索引的向量數量檢查</strong>。估計 10,000 個向量超過門檻。對於 <code translate="no">MAX_SIM</code> 度量，有效列數也必須符合資格，因此 500 列仍然不足。</li>
</ul>
<p>要調查效能陡降，請觀察<strong>搜尋變慢的時間點</strong>。</p>
<ul>
<li><strong>只有前幾次搜尋較慢。</strong>如果儲存讀取次數隨著延遲恢復而下降，請檢查快取行為和預熱。預熱資料不會建立索引。</li>
<li><strong>重複搜尋仍持續佔用大量 CPU。</strong>檢查該欄位的索引是否已在新 segment 上建立並載入。如果已啟用追蹤，<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L873-L915">搜尋追蹤</a>會顯示索引搜尋的 <code translate="no">finish_searching_vector_index</code>，以及原始向量掃描的 <code translate="no">finish_searching_vector_data</code>。</li>
<li><strong>新 segment 提供服務之前，既有搜尋就變慢了。</strong>檢查載入 segment 是否與查詢競爭 CPU、磁碟或網路頻寬。</li>
</ul>
<h2 id="Writes--Consistency" class="common-anchor-header">寫入與一致性<button data-href="#Writes--Consistency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="5-Why-is-my-insert-throughput-so-low-when-I-send-one-row-at-a-time" class="common-anchor-header">5. 為什麼我一次只送一列時，插入吞吐量這麼低？</h3><p>我會等每次 <code translate="no">insert()</code> 完成後，才送出下一列。這能告訴我叢集的寫入容量什麼資訊？當我一次送出多個批次時，吞吐量會大幅提升。每一列的確認時間也會變得更快嗎？</p>
<p>當只有一個請求在進行中時，你的插入速率主要反映用戶端等待每個回應的時間。要估計叢集的容量，請逐步增加並行請求數，並同時追蹤吞吐量和延遲。<strong>即使每一列的確認時間一樣長或更長，你每秒仍可寫入更多列。</strong></p>
<p>假設每個請求需要 100 ms，且沒有重試或暫停。每請求一列時，你每秒可寫入 10 列。在相同的請求延遲下，每批 10 列可讓你每秒寫入 100 列。四個這樣的批次同時進行時，就是每秒 400 列。每個批次的第一列也必須等待其他列抵達。</p>
<p>一次只改變批次大小或並行度其中一項。追蹤每秒成功列數，以及從每一列到達用戶端到獲得確認的 p99 時間。如果吞吐量持平而 p99 攀升，請檢查是否出現排隊。</p>
<p>要知道一列的時間花在哪裡，請量測批次填滿的等待時間、<code translate="no">insert()</code> 呼叫，以及任何單獨的 <code translate="no">flush()</code> 呼叫。如果填滿一個批次花太多時間，請在達到列數上限或時間上限時送出。</p>
<h3 id="6-Why-was-Session-slower-than-Strong-in-my-read-after-insert-test" class="common-anchor-header">6. 為什麼在我的「插入後讀取」測試中，Session 比 Strong 還慢？</h3><p>我插入一列後立即依 ID 查詢。我原本預期 Strong 會花更久，因為它需要更新的資料。但在我的測試中，Session 反而花更久。縮短 <code translate="no">proxy.timeTickInterval</code> 對 Session 和 Bounded（搭配 <code translate="no">common.gracefulTime=0</code>）有幫助，但對 Strong 幾乎沒有影響。Strong 可以按需求觸發 TimeTick 嗎？</p>
<p>可以，在某些情況下可以。<strong>Strong 有更嚴格的新鮮度要求，但這並不保證等待時間更長。</strong><a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L25-L43">Strong</a> 必須涵蓋讀取開始之前來自所有用戶端的寫入。Session 只需要涵蓋該用戶端為該集合追蹤到的最新寫入。</p>
<p>如果你等待插入成功後在同一 session 中讀取，<strong>兩種等級都必須包含該寫入</strong>。如果該列還不可見，Session 讀取會<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/querynodev2/delegator/delegator.go#L1196-L1246">等待 Milvus 追上進度</a>。尚未追蹤該插入的獨立讀取者，使用 Session 時仍可能看到較舊的資料。</p>
<p>Milvus 會定期發出訊號，告知哪些寫入是可見的。這個訊號稱為 <a href="https://milvus.io/docs/time_sync.md">TimeTick</a>。Session 可能會等待下一個 TimeTick。Bounded 通常允許遺漏一些最近的寫入，但將寬限期設為零就會失去這個彈性。較短的<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/server/wal/interceptors/timetick/inspector/impls.go#L65-L85">間隔</a>可以減少這兩種情況下的等待時間。</p><p>從 Milvus 2.6 開始，當啟用<a href="https://milvus.io/docs/streaming_service.md">串流服務</a>時，<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/querynodev2/delegator/delegator.go#L922-L942">Strong 讀取</a>可以<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/streamingnode/server/wal/adaptor/wal_adaptor.go#L110-L122">按需請求 TimeTick</a>。這可以解釋為什麼在你的測試中縮短間隔對 Strong 影響很小。這項最佳化需要<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/client/handler/handler_client_impl.go#L45-L68">本機存取該分片的預寫日誌</a>。在 Standalone 中，查詢與串流元件會一起執行。在分散式叢集中，本機存取取決於分片的放置位置。</p>
<p>若要獲得更具代表性的比較，請在你平常的寫入負載下重複測試。如果可接受短暫的資料可見性延遲，請將 Bounded 連同其預設寬限期一起納入。</p>
<h3 id="7-Why-do-Bounded-searches-time-out-when-Kafka-looks-healthy" class="common-anchor-header">7. 為什麼 Kafka 看似健康時，Bounded 搜尋仍會逾時？</h3><p>當我們的搜尋逾時時，我們會看到針對同一個 broker 的 Kafka 提取逾時。Broker 日誌看起來乾淨，其他消費者持續讀取，而受影響的消費者重新連線後搜尋就恢復正常。我們要怎麼判斷停滯發生在哪裡，以及這是否也能解釋寫入暫停的原因？</p>
<p><strong>即使 Kafka 仍在服務其他用戶端，單一停滯的消費者也可能卡住搜尋。</strong> 使用 <a href="https://milvus.io/docs/tune_consistency.md">Bounded 一致性</a>時，Milvus 可以容忍一些延遲。一旦某個 channel 落後超過 <code translate="no">common.gracefulTime</code>，需要該 channel 的搜尋就必須等待它追上。這段等待可能超過請求期限。</p>
<p>如果已啟用追蹤，請在搜尋追蹤中尋找較長的 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/querynodev2/delegator/delegator.go#L1209-L1255"><code translate="no">Delegator-waitTSafe</code> span</a>。它顯示 QueryNode 等待該 channel 的<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L15-L19">安全時間戳</a>達到讀取所需時間點的時間。</p>
<ul>
<li><strong>為什麼同一個 broker？</strong> 如果你的 collection 只有一個 shard，同一個 broker 可能會一直出現，因為它是相關 Kafka partition 的 leader。單靠 broker ID 無法告訴你失敗發生在哪裡。</li>
<li><strong>我該先看哪裡？</strong> 檢查逾時期間是否有另一個消費者持續讀取同一個 partition。如果有，請從受影響消費者的連線和主機開始。如果多個消費者同時停滯，請檢查 broker 和共享的網路路徑。</li>
<li><strong>分別追蹤寫入。</strong> 比較應用程式的傳送和重試，以及 Milvus Proxy 收到的請求和錯誤。如果寫入間隙比搜尋失敗更早開始或持續更久，請先調查兩條時間線，再歸結為共同原因。</li>
</ul>
<p>請檢查你的部署中 <code translate="no">common.gracefulTime</code> 的值。它獨立於請求逾時，控制資料可以落後多久。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L1098">Milvus 2.6.28</a> 和 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/configs/milvus.yaml#L1244">3.0.7</a> 將預設值從 5 秒提高到 60 秒。如果你的應用程式能接受較舊的結果，較大的時間窗可以讓搜尋在短暫停滯期間繼續執行。</p>
<h2 id="Scaling-Under-Load" class="common-anchor-header">負載下的擴充<button data-href="#Scaling-Under-Load" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-How-can-we-reduce-latency-spikes-when-removing-replicas" class="common-anchor-header">8. 移除 replica 時，我們要如何減少延遲尖峰？</h3><p>我們將每個 replica 放在各自的資源群組中。在流量尖峰前增加 replica 效果很好。但當我們在離峰時呼叫 <code translate="no">load_collection()</code> 並使用較少的 replica 來降低成本時，延遲會飆升，吞吐量會下降。</p>
<p>對於已載入的 collection，請使用 <a href="https://milvus.io/docs/resource_group.md#A-good-practice-to-manage-cluster-scaling"><code translate="no">alter_collection_properties()</code></a> 同時更新 replica 數量和資源群組。改用這個 API 解決了這個案例中的效能下降問題。</p>
<p>你也可以透過 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/tests/integration/replicas/load/load_test.go#L525-L537"><code translate="no">load_collection()</code> 減少 replica 數量</a>，但其行為會因版本而異。在此使用的 Milvus 3.0.7 上，以這種方式縮減會讓 collection 回到 <code translate="no">Loading</code> 狀態。<strong>這兩種方法都無法保證穩定的延遲或吞吐量。</strong></p>
<p>在縮減之前，請確認你計畫保留的群組能服務每個 shard。<a href="https://github.com/milvus-io/milvus/blob/v2.6.25/internal/coordinator/restful_replica.go#L61-L111">Milvus 2.6.25</a> 和 <a href="https://github.com/milvus-io/milvus/blob/v3.0.2/internal/coordinator/restful_replica.go#L59-L109">3.0.2</a> 新增了每個群組的就緒狀態回報。在 MixCoord 上，呼叫 <code translate="no">GET /management/replica/loadconfig/compliance?output=per_resource_group</code>，然後查看每個群組是否為 <code translate="no">Ready</code>。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/coordinator/restful_replica.go#L206-L230">即使你的 collection replica 位於與預期不同的群組，某個群組仍可能顯示為 ready</a>。</p>
<p>使用 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/milvus_client/milvus_client.py#L2709-L2728"><code translate="no">client.describe_replica(collection_name="products")</code></a> 檢查目前的放置情形。在你預期的 QPS 和目標 p99 延遲下，對你計畫保留的群組進行負載測試。例如，若要從三個 replica 縮減到兩個，請在 <code translate="no">rg_a</code> 和 <code translate="no">rg_b</code> 各保留一個 replica。</p>
<pre><code translate="no" class="language-python">client.<span class="hljs-title function_">alter_collection_properties</span>(
    collection_name=<span class="hljs-string">"products"</span>,
    properties={
        <span class="hljs-string">"collection.replica.number"</span>: <span class="hljs-string">"2"</span>,
        <span class="hljs-string">"collection.resource_groups"</span>: <span class="hljs-string">"rg_a,rg_b"</span>,
    },
)
<button class="copy-code-btn"></button></code></pre>
<p>變更後，再次執行 <code translate="no">client.describe_replica(collection_name="products")</code>。確認兩個 replica 的 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/client/types.py#L635-L637"><code translate="no">resource_group</code> 值</a>分別是 <code translate="no">rg_a</code> 和 <code translate="no">rg_b</code>。在移除 QueryNode 之前，請等待吞吐量和延遲穩定下來。</p>
<h2 id="Backup--Migration" class="common-anchor-header">備份與遷移<button data-href="#Backup--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="9-My-backup-failed-with-segment--has-no-insert-logs-Did-I-lose-data" class="common-anchor-header">9. 我的備份失敗，訊息顯示 <code translate="no">segment … has no insert logs</code>。我是不是遺失了資料？</h3><p>我可以在 etcd 中看到該 segment，但在物件儲存中找不到它的 insert logs。為什麼 <code translate="no">milvus-backup check</code> 通過了？接下來我該檢查什麼？</p>
<p><strong>這個錯誤本身無法告訴你是否遺失了資料。</strong> Milvus Backup 在<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L623-L635">預期某個 segment 有 insert logs 但找不到時</a>就會拋出此錯誤。Level-zero（L0）segment 保存刪除操作。如果工具正確識別它，缺少 insert logs 就不會觸發此錯誤。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/app/check.go#L127-L203"><code translate="no">milvus-backup check</code></a> 使用暫時物件測試儲存體存取，不會驗證每個 segment 的檔案。</p>
<p>首先，將來源 endpoint、bucket 和 <code translate="no">rootPath</code> 與執行中的 Milvus 設定進行比對。請在備份目的地之外，另外檢查來源 bucket。即使是有效的 bucket，也可能有錯誤的前置詞。然後在 Birdwatcher 中執行 <code translate="no">show segment --segment=123456 --detail</code>，將範例 ID 換成錯誤訊息中的 ID。</p>
<ul>
<li><strong>如果 Birdwatcher 顯示 L0</strong>，請檢查 Milvus Backup 是否<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L289-L301">收到了正確的 segment level</a>。缺少或不正確的 level 可能會讓它預期一個僅刪除的 segment 有 insert logs。</li>
<li><strong>如果這是使用中的一般 segment</strong>，請確認每個被參考的物件都存在，且備份身分可以讀取它。如果物件遺失，請保留 metadata 和儲存體版本歷史。避免刪除 etcd 條目或建立空檔案。</li>
</ul>
<p>解決問題後，請再次執行備份，並在隔離環境中還原。檢查已知的主鍵、欄位值，以及已刪除的記錄是否維持刪除狀態。</p>
<h3 id="10-We-restored-250-million-vectors-Can-we-copy-just-the-rows-added-since-the-backup" class="common-anchor-header">10. 我們已還原 2.5 億個向量。我們能否只複製備份之後新增的資料列？</h3><p>來源在我們初次備份後仍持續接受寫入。我們能否只將那些變更套用到已還原的 collection，而不需要刪除它或再次執行完整還原？</p>
<p><strong>Milvus Backup 無法只套用自 Milvus 2.6 binlog 備份以來的變更。</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109">Milvus 3.0 快照</a>也是捕捉單一時間點。</p>
<p>如果你有可靠記錄知道備份漏掉了哪些寫入（包括還原期間進行的寫入），就可以保留已還原的 collection。</p>
<ul>
<li><strong>如果你知道新增了哪些資料列</strong>，請從你的應用程式重播那些插入操作。保留原始主鍵，並在重試時防止<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/insert-and-delete/insert-update-delete.md#L15">重複插入</a>。如果目標使用 AutoID，請先檢查<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/collections/modify-collection.md#L423-L425">它是否接受來源 ID</a>。如果既有資料列也變更了，請依照原始順序重播 insert、upsert 和 delete。</li>
<li><strong>如果你無法判斷備份包含了哪些寫入</strong>，請重新建立一個備份。在開始前暫停寫入，並在切換期間保持暫停，除非你能捕捉後續變更。如果空間允許，請<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L64-L80">以新名稱還原</a>，並在刪除任何項目之前驗證取代內容。</li>
<li><strong>若要持續複寫</strong>，請在備份前規劃 <a href="https://milvus.io/docs/milvus_cdc_overview.md">Milvus CDC</a>。使用包含<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L5-L17">必要複寫中繼資料</a>的備份，並設定全新的待命節點。在 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L19-L27">secondary restore</a> 成功前保持 CDC 停止，然後從產生的檢查點開始複寫。在一般還原後啟用 CDC，不會自動填補先前的缺口。</li>
</ul>
<h3 id="11-Can-we-move-from-MinIO-to-Azure-Blob-Storage-without-another-full-restore" class="common-anchor-header">11. 我們能否在不再次完整還原的情況下，從 MinIO 遷移到 Azure Blob Storage？</h3><p>還原我們的資料需要很長時間。我們能否將物件從 MinIO 複製到 Azure，然後變更 Milvus 儲存設定？</p>
<p><strong>我們會避免複製使用中的 MinIO bucket 並切換 endpoint。</strong> 檔案和叢集中繼資料可能反映不同的時間點。在 Milvus 2.6 上，你可以重複使用有效的備份，但目標仍需要匯入資料。</p>
<ul>
<li><strong>Binlog 備份（Milvus 2.6）。</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/transfer.md#L7-L19">Milvus Backup 傳輸指南</a>將 Azure 列為不支援串流傳輸。<strong>在 Azure 中暫存備份是未經驗證的替代方案。</strong>如果你要評估它，請將完整備份（包括其中繼資料）複製到目標 Azure 帳戶中的獨立 container。使用你的確切版本和儲存設定，在隔離環境中測試具代表性的還原。在規劃切換前，請驗證資料列數、已知記錄和搜尋結果。</li>
<li><strong>快照備份（Milvus 3.0）。</strong> 當備份和目標使用相同的儲存服務時，預設還原會<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L64-L72">複製檔案並重複使用既有索引</a>。如果目標可以從另一個服務讀取快照，<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109"><code translate="no">--strategy=import_snap</code></a> 會再次匯入資料列。它不會重複使用索引檔案。加上 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_ddl_task.go#L415-L451"><code translate="no">--rebuild_index</code></a> 可從備份中繼資料重建索引。對於 <code translate="no">import_snap</code>，請使用 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L519-L543">Milvus Backup v0.6.2</a> 或更新版本，並檢查快照的資料 segment。執行 <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/datacoord/bulkimport/snapshot.go#L349-L363">Milvus 3.0.4–3.0.6</a> 的目標需要 Storage V3 資料 segment。對於 Storage V2 或混合 V2/V3 快照，請使用 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md#L149">Milvus 3.0.7 或更新版本</a>。</li>
</ul>
<p>若 binlog 還原速度緩慢，請分別量測檔案傳輸、匯入和索引建置的時間。在這個案例中，增加 DataNode 加快了還原速度。如果匯入正在等待 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L937-L938">DataNode 工作插槽</a>，且儲存體還有剩餘頻寬，可以試試這個做法。</p><h2 id="Building-Milvus" class="common-anchor-header">建置 Milvus<button data-href="#Building-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="12-Why-is-my-local-Milvus-build-taking-days-and-using-so-much-disk-space" class="common-anchor-header">12. 為什麼我的本機 Milvus 建置耗時數天並佔用大量磁碟空間？</h3><p>我需要從原始碼建置 Milvus。建置過程已經用掉數十 GB 的磁碟空間，而 <code translate="no">make</code> 仍在處理相依套件。我需要所有這些套件嗎？還是可以跳過此步驟？</p>
<p><strong>在乾淨建置時保留相依套件步驟。</strong> Conan 會選擇您的建置所需套件。如果沒有預先建置好的二進位檔，<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/3rdparty_build.sh#L147-L162">Milvus 建置腳本</a>便會在本地編譯套件。這就是為什麼即使在建置進行中，套件數量仍可保持不變。</p>
<ul>
<li><strong>檢查什麼在增加。</strong> 分別測量從 Conan 快取、C++ 建置輸出、Go 模組快取和建置者映像檔下載的位元組數。檢查建置日誌，看看是否相同的下載不斷重試，或是編譯器正在處理大型套件。</li>
<li><strong>檢查建置環境內的資源。</strong> 如果您在虛擬機或容器中建置，請檢查其可用的 CPU 和記憶體數量。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/core_build.sh#L19-L32">核心建置腳本</a>預設使用偵測到的 CPU 核心數。如果單一工作執行時有閒置的核心和多餘的記憶體，請逐步增加平行處理程度。</li>
<li><strong>對於重複建置</strong>，請保留快取。只有在需要的相依套件已安裝，且您已確認它們仍與建置相符之後，才使用 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/DEVELOPMENT.md#L211-L227"><code translate="no">make SKIP_3RDPARTY=1</code></a>。</li>
</ul>
<h2 id="See-you-in-2027" class="common-anchor-header">2027 年見<button data-href="#See-you-in-2027" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>致 Milvus 社群的每一位：感謝你們在 2026 年以各種方式貢獻，從提出問題、分享想法，到撰寫程式碼和互相幫助。</p>
<p>我們很感激能與你們一起建置 Milvus。新年快樂！</p>
