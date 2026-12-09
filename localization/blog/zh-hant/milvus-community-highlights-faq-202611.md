---
id: milvus-community-highlights-faq-202611.md
title: Milvus 社群重點與常見問答 | 2026 年 11 月
author: Jael Gu
date: 2026-11-30T00:00:00.000Z
cover: assets.zilliz.com/community_highlights_new_7689da4cf5.jpeg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, QueryNode, Kubernetes, vector database'
meta_title: Milvus Community Highlights and FAQ | November 2026
desc: >-
  關於 Milvus 3.0 升級、向量索引變更、QueryNode 大小調整與復原、MinIO 支援，以及 NGINX 與 Java
  安全公告的十個社群問題。
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202611.md'
---
<p>十一月度的 10 則社群問答涵蓋 Milvus 3.0 升級、切換向量索引，以及為穩定流量和重新啟動復原調整 QueryNode 規模。我們也討論是否要繼續使用 MinIO 作為物件儲存，以及如何檢查安全公告是否適用於您的入口或隨附的 Pulsar 元件。</p>
<p>有後續問題或經驗想分享嗎？<a href="https://milvus.io/slack">加入 Milvus Community Slack</a> 與其他使用者交流心得。如果您想與團隊討論自己的部署，<a href="https://milvus.io/office-hours">預約免費的 1 對 1 Milvus Office Hours 時段</a>。</p>
<h2 id="Upgrades--Migration" class="common-anchor-header">升級與遷移<button data-href="#Upgrades--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-When-should-we-enable-Storage-V3-when-moving-to-Milvus-30" class="common-anchor-header">1. 遷移到 Milvus 3.0 時，我們何時應啟用 Storage V3？</h3><p>Storage V3 在 Milvus 3.0 中為選擇性啟用功能。我們建議根據您的升級路徑選擇不同的啟用時機。</p>
<ul>
<li><strong>就地升級：</strong>在升級期間保持停用 Storage V3，以便在驗證應用程式行為和資料一致性時仍可回滾。只有在這些檢查通過後才啟用 V3，因為啟用 V3 後回滾路徑即關閉。我們也建議在升級前進行備份，作為復原選項。</li>
<li><strong>備份與還原遷移：</strong>在新的 Milvus 3.0 叢集上先啟用 Storage V3，再還原 binlog 備份。還原會直接以 V3 格式寫入段，因此不需要額外的轉換步驟。在驗證目標叢集期間，您的來源叢集可以繼續提供服務，直到切換完成。</li>
</ul>
<p>若要啟用 Storage V3，請將 <code translate="no">common.storage.useLoonFFI</code> 設為 true。<a href="https://milvus.io/docs/storage-v3.md">Storage V3 指南</a></p>
<h3 id="2-Can-we-keep-the-old-PyMilvus-version-when-switching-from-Milvus-26-to-30" class="common-anchor-header">2. 從 Milvus 2.6 切換到 3.0 時，我們可以繼續使用舊版 PyMilvus 嗎？</h3><p>大多數基本操作（包括插入、搜尋、查詢和集合管理）在較舊的用戶端上應該仍然可以運作。話雖如此，我們鼓勵團隊升級到 Milvus 3.0，並建議 SDK 與伺服器版本配對。在 Milvus 2.6.x 上使用 PyMilvus 2.6.x，在 Milvus 3.0.x 上使用 PyMilvus 3.0.x。請將 SDK 升級與伺服器升級一起規劃，並在升級到生產環境前，先使用目標版本測試應用程式的呼叫。<a href="https://github.com/milvus-io/pymilvus#compatibility">PyMilvus 相容性對照表</a></p>
<h3 id="3-How-do-we-switch-the-vector-index-for-an-existing-collection" class="common-anchor-header">3. 如何切換現有集合的向量索引？</h3><p>在現有資料上重建向量索引。請根據您是否可以暫停搜尋來選擇方法。</p>
<ul>
<li><strong>在維護時間窗內</strong>，釋放集合、刪除舊索引、在同一欄位上建立新索引，然後重新載入集合。您的資料會保持完整。集合載入後即可恢復搜尋。非同步建置（例如在 PyMilvus 中建立索引時傳入 <code translate="no">sync=False</code>）可能讓搜尋更早恢復，但在恢復流量前請檢查延遲。搜尋未建立索引的段可能較慢。<a href="https://milvus.io/api-reference/pymilvus/v3.0.x/MilvusClient/Management/create_index.md">PyMilvus 索引建立</a></li>
<li><strong>如果搜尋必須保持線上</strong>，讓原始集合繼續提供服務，同時您填充第二個集合、建立索引並載入它。這需要同時容納兩個集合的臨時容量。同步任何寫入和刪除，驗證搜尋結果和延遲，然後將用戶端使用的別名指向新集合以切換流量。<a href="https://milvus.io/docs/manage-aliases.md">管理集合別名</a></li>
</ul>
<h2 id="Cluster-Operations" class="common-anchor-header">叢集操作<button data-href="#Cluster-Operations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="4-When-should-I-use-Helm-vs-the-Milvus-Operator" class="common-anchor-header">4. 我應該在何時使用 Helm 而非 Milvus Operator？</h3><p>對於 Kubernetes 上的生產部署，我們建議使用 <strong>Milvus Operator</strong>，即使是單一叢集也是如此。Helm 是評估、變更頻率較低的部署，或已經透過基於 Helm 的 GitOps 工作流程管理 Milvus 的團隊較輕量的選擇。</p>
<p>Operator 會執行一個控制器，持續將叢集與您的 Milvus 自訂資源進行協調。例如，當某個租戶需要更多搜尋容量時，您可以增加其 QueryNode 池的副本數量，同時保留該池的資源和放置設定。Operator 也會協調滾動升級。對於 etcd 和 MinIO 等隨附依賴項，<code translate="no">deletionPolicy</code> 和 <code translate="no">pvcDeletion</code> 可讓您指定刪除 Milvus 執行個體時是否要保留服務及其資料卷。<a href="https://github.com/zilliztech/milvus-operator/blob/main/docs/administration/scale-a-milvus-cluster.md">Operator 擴充指南</a></p>
<p>當您想要一個不需要額外 Milvus 控制器或自訂資源定義的簡單安裝時，請選擇 Milvus Helm chart。您仍然可以透過 Helm 擴充元件和升級叢集。如果您現有的管線已經處理這些變更，而且您的團隊已測試其部署和復原程序，Helm 也非常適合生產環境。<a href="https://milvus.io/docs/upgrade_milvus_cluster-helm.md">Helm 升級指南</a></p>
<h3 id="5-With-256-vCPUs-should-we-run-4-x-64-vCPU-QueryNodes-or-8-x-32-vCPU-QueryNodes" class="common-anchor-header">5. 擁有 256 個 vCPU 時，我們應該執行 4 個 64-vCPU QueryNode，還是 8 個 32-vCPU QueryNode？</h3><p>我們會先對 8 × 32-vCPU QueryNode 進行基準測試，前提是每個節點有足夠記憶體容納其分配的段和索引，且其餘節點在重新啟動期間有足夠容量應付預期工作負載。較小的節點提供更細緻的擴充步階。重新啟動一個 QueryNode 時，八個節點的配置 vCPU 有 12.5% 暫時離線，而四個節點則是 25%。對搜尋的實際影響取決於副本放置、段分佈和備用容量。</p>
<p>也請對 4 × 64-vCPU QueryNode 進行基準測試，尤其是當 32-vCPU 節點記憶體較緊、而較大節點提供每個節點更多 RAM 時。保持資料集、索引設定、分片數量、副本數量和搜尋工作負載不變。比較穩定狀態下的持續 QPS 和 p99 搜尋延遲。在滾動重新啟動期間，追蹤 QPS、p99 延遲、搜尋錯誤率和恢復時間。如果延遲有顯著差異，請檢查段的分佈方式、每個分片領導者在每次搜尋中聯絡多少個 QueryNode，以及個別 QueryNode 是否出現記憶體壓力或搜尋排隊。</p>
<h3 id="6-Can-a-persistent-volume-help-a-QueryNode-reuse-locally-cached-files-after-a-restart" class="common-anchor-header">6. 持久化卷能否協助 QueryNode 在重新啟動後重用本地快取的檔案？</h3><p>QueryNode 預設以 Kubernetes <strong>Deployment</strong> 方式執行。容器重新啟動會清除 QueryNode 的記憶體內快取，但 <code translate="no">emptyDir</code> 卷上的檔案在 Pod 的生命週期內會保留。如果 Kubernetes 取代了 Pod，替換的 Pod 會取得全新的 <code translate="no">emptyDir</code>，即使位於同一個節點上也是如此。</p>
<p>從 v1.3.9 開始，Milvus Operator 提供<strong>選擇性的 StatefulSet 模式</strong>，讓每個 QueryNode Pod 都有專用的 PVC。具有相同序號的替換 Pod 可以在底層儲存允許的範圍內重新掛載該 PVC。本機 NVMe 卷會將 Pod 綁定到其原始節點。在縮容時，Operator 會刪除未使用的 PVC，因此重新擴容會配置全新的卷。當 PVC 重新掛載時，快取重用取決於 Milvus 保留了哪些檔案、替換的 Pod 被分配了哪些段，以及該 Milvus 版本和索引類型的載入器是否使用現有的檔案。<a href="https://github.com/zilliztech/milvus-operator/blob/v1.3.9/config/samples/milvus_querynode_statefulset.yaml#L1-L46">QueryNode StatefulSet 範例</a></p>
<h3 id="7-How-can-we-limit-search-latency-spikes-and-repeated-object-storage-reads-when-QueryNodes-restart-or-are-rescheduled" class="common-anchor-header">7. 當 QueryNode 重新啟動或被重新排程時，我們如何限制搜尋延遲尖峰和重複的物件儲存讀取？</h3><p>在計劃性的節點排除之前，請確認在要排除的節點之外，至少仍有一個完整且已載入的集合副本可用。一個副本可能橫跨多個 QueryNode，而剩餘容量需要能承受預期的 QPS。Milvus v2.6.27 預設啟用 <code translate="no">queryCoord.enableStoppingBalance</code>。在優雅關閉期間，給予 QueryCoord 健康的目標節點和足夠的時間來移動段和通道。一次只排除一個節點，並等待 p99 搜尋延遲回到基準值後再繼續。<a href="https://milvus.io/docs/replica.md">記憶體內副本</a></p>
<p>在相同搜尋工作負載下測試三種事件：<strong>同一個 Pod 內的容器重新啟動、同一個節點上的替換 Pod，以及不同節點上的替換 Pod</strong>。第三種情況也會失去原始主機的作業系統頁面快取，即使 PVC 可以重新掛載也一樣。針對每個事件，比較<strong>物件儲存讀取位元組數、段載入時間，以及 p99 延遲恢復所需的時間</strong>。健康的副本可以在替換 Pod 仍在下載資料時，維持應用程式的 p99 穩定。<a href="https://milvus.io/docs/configure-querynode-localdisk.md">QueryNode 本地儲存</a></p>
<p><strong>如果您使用分層儲存</strong>，Milvus 2.6 起提供不同層級的預熱功能。向量索引、純量索引和純量欄位預設為 <code translate="no">sync</code>。原始向量欄位預設為 <code translate="no">disable</code>。當查詢經常回傳這些向量且首次查詢延遲很重要時，請考慮對原始向量欄位使用 <code translate="no">sync</code>。它會將第一次讀取提前到段就緒之前，增加載入時間和快取壓力，並可能取得沒有任何查詢使用的資料。<a href="https://milvus.io/docs/warm-up.md">分層儲存預熱</a></p>
<h2 id="Dependency-Support--Security" class="common-anchor-header">依賴項支援與安全性<button data-href="#Dependency-Support--Security" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-Given-concerns-about-MinIO-community-support-should-we-keep-using-it-with-Milvus" class="common-anchor-header">8. 考量到對 MinIO 社群支援的疑慮，我們應該繼續將它與 Milvus 一起使用嗎？</h3><p>如果 MinIO 對您來說運作良好，就不需要更換。我們會在 Milvus Helm chart 中維護預設的 MinIO 映像檔參考，並在映像檔來源變更時更新。該 chart 的 master 分支現在指向 <code translate="no">milvusdb/minio</code>。對於隔離網路的部署，請鏡像我部署的 chart 版本中所指定的映像檔和標籤。<a href="https://github.com/zilliztech/milvus-helm/blob/master/charts/minio/values.yaml">MinIO chart 設定值</a></p>
<p>對於雲端部署，我們建議使用您雲端供應商的受管物件儲存，例如 AWS S3、Google Cloud Storage 或 Azure Blob Storage。Milvus 直接支援這些服務，讓您的團隊少維護一個元件。<a href="https://milvus.io/docs/object-storage.md">支援的物件儲存</a></p>
<h3 id="9-Does-the-NGINX-HTTP2-vulnerability-CVE-2026-123633-affect-Milvus-SDK-calls-over-gRPC" class="common-anchor-header">9. NGINX HTTP/2 漏洞 CVE-2026-123633 會影響透過 gRPC 進行的 Milvus SDK 呼叫嗎？</h3><p>這取決於 SDK 的連線方式。直接透過 gRPC 連線到 Milvus Proxy 可繞過 NGINX。僅提供 Layer 4 TCP 通透轉傳的閘道也會繞過 NGINX 的 HTTP/2 處理。如果 NGINX 終止用戶端的 HTTP/2 連線，並在第 7 層將請求代理到 Milvus，請檢查您的入口控制器隨附的 NGINX 建置版本，並遵循供應商的修復指引。<a href="https://nginx.org/en/security_advisories.html">NGINX 安全公告</a> · <a href="https://my.f5.com/manage/s/article/K000163928">F5 公告</a></p>
<p>在遷移到 Envoy 期間，您可以暫時透過私人連線將 SDK 流量路由到 Milvus Proxy，可以是直接連線，或透過內部 Layer 4 TCP 負載平衡器。請保持 TLS、驗證和存取控制。任何仍可達的受影響 NGINX 監聽器仍需要修復。</p>
<h3 id="10-How-do-we-mitigate-the-Java-Base64-vulnerability-CVE-2026-114938-in-Pulsar-components-deployed-with-Milvus" class="common-anchor-header">10. 我們如何緩解隨 Milvus 部署的 Pulsar 元件中的 Java Base64 漏洞（CVE-2026-114938）？</h3><p>請檢查每個已啟用 Pulsar 元件的 JDK 供應商、確切建置版本和 CPU 特性，包括 broker、BookKeeper、proxy、AutoRecovery 和 ZooKeeper。受影響的 Base64 解碼路徑需要在 x86-64 上搭配具有 AVX-512 VBMI 可供 JVM 使用的易受攻擊 JDK。暴露風險也取決於該元件是否解碼不受信任的 Base64 輸入。永久修復方式是使用已修補 JDK 的相容 Pulsar 映像檔。對於臨時解決方案，請遵循您的 JDK 供應商的公告。<a href="https://linux.oracle.com/cve/CVE-2026-114938.html">Oracle CVE 公告</a> · <a href="https://access.redhat.com/security/vulnerabilities/RHSB-2026-018">Red Hat 緩解指引</a></p>
<p>如果您的供應商建議使用 JVM 旗標，請為受影響的元件設定 <code translate="no">JAVA_TOOL_OPTIONS</code>，或如果該環境變數已設定，則附加該旗標。請使用您部署對應的路徑：</p><ul>
<li>Milvus Operator 搭配叢集內 Pulsar 時，使用 <code translate="no">spec.dependencies.pulsar.inCluster.values.&lt;component&gt;.configData.JAVA_TOOL_OPTIONS</code>。<a href="https://github.com/zilliztech/milvus-operator/blob/main/docs/CRD/milvus.md">Operator CRD</a></li>
<li>Milvus Helm chart 搭配內建的 Pulsar v3 時，使用 <code translate="no">pulsarv3.&lt;component&gt;.configData.JAVA_TOOL_OPTIONS</code>。<a href="https://github.com/zilliztech/milvus-helm/blob/master/charts/milvus/values.yaml">Milvus Helm values</a></li>
</ul>
<p>滾動更新受影響的 Pod，並確認每個正在執行的 JVM 都已套用預期的旗標。</p>
