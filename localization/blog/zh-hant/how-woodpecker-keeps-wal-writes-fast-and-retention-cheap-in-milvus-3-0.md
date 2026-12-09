---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: <p>Woodpecker 如何在 Milvus 3.0 中維持 WAL 快速寫入並降低保留成本</p>
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: 探索 Milvus 3.0 中的 Woodpecker Service 模式如何透過直接複製、本地讀取和物件儲存，將快速的 WAL 寫入與日誌保留分離。
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>預寫式日誌（WAL）一直是在三個目標之間權衡取捨：持久性、延遲與成本。</p>
<p>Kafka、Pulsar 和 BookKeeper 等傳統分散式日誌系統，已成為資料庫與串流平台的基礎元件。它們提供可靠的複寫與可擴展的持久化，但其中許多系統是基於資料中心時代的假設所設計。雖然它們已演進以支援雲端部署，但複寫流量、本地保留與復原仍然是顯著的成本因素。</p>
<p>雲端環境帶來了一系列不同的限制。跨可用區域執行的資料庫需要考量的不只是複寫的正確性。跨可用區域的網路流量會直接影響營運成本。與物件儲存相比，本地 SSD 容量相當昂貴。在節點可動態更換的環境中，復原與擴展必須高效運作。</p>
<p>這個問題促使我們建置了 <strong>Woodpecker</strong>，這是 Milvus 專為雲端部署設計的原生 WAL 服務。從單機部署中的 RocksMQ，到分散式叢集中的 Kafka 與 Pulsar，Milvus 持續演進其 WAL 架構。Woodpecker 借鏡了 BookKeeper 等分散式日誌系統的設計經驗，但圍繞雲端儲存與網路重新設計了資料路徑。</p>
<p>Milvus 支援兩種 Woodpecker 模式：</p>
<ul>
<li><strong>嵌入式模式（Milvus 2.6+ 可用）：</strong> 專為最小化基礎設施開銷而最佳化。</li>
<li><strong>服務模式（Milvus 3.0+ 可用）：</strong> 旨在提供低延遲，同時維持低基礎設施成本。</li>
</ul>
<p>本文先從嵌入式寫入路徑談起，接著探討服務模式如何降低寫入延遲，並控制儲存與跨可用區域的網路成本。</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">嵌入式模式直接寫入物件儲存<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>嵌入式路徑刻意保持精簡。Milvus 內部的 Woodpecker 用戶端在記憶體中收集寫入，並將批次寫入物件儲存。Etcd 保存日誌中繼資料。用戶端與儲存之間沒有專用的日誌伺服器。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>圖 1. 嵌入式模式在 Milvus 內部緩衝寫入，並將批次直接傳送至物件儲存。</em></p>
<p>對於重視吞吐量更勝於單次寫入延遲的工作負載而言，這是一個經濟實惠的配置。它消除了獨立訊息叢集的運算與營運成本。WAL 仍會消耗記憶體，並產生儲存與請求費用，但幾乎不需要執行額外的基礎設施。</p>
<p>批次視窗設定了限制。在批次到達物件儲存之前，寫入無法完成。要縮短這段等待時間，需要在另一個位置確認寫入，而這正是 <strong>Woodpecker 服務模式</strong>所提供的。</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">服務模式在複寫的 LogStore 上完成寫入<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>服務模式將 LogStore 副本置於 Woodpecker 用戶端與物件儲存之間。用戶端寫入副本，等待達成 quorum，即可在日誌上傳至物件儲存之前完成附加操作。這樣可讓物件儲存上傳不進入寫入的確認路徑。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>圖 2. LogStore 副本確認新的寫入；已滾動的段會上傳至共用物件儲存。</em></p>
<p>增加副本會產生自身的成本。Woodpecker 透過讓用戶端直接協調複寫、為讀取選擇鄰近副本，以及及時將完成的段移出本地磁碟，來限制這些成本。</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">用戶端在單次來回時間內協調複寫<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>在以 broker 中介的寫入路徑中，用戶端先將負載傳送給 broker 或領導者。該節點將負載轉發給副本，並等待所需的確認。初始躍點發生在複寫工作之前，且本身可能跨越可用區域邊界。</p>
<p>Woodpecker 採用用戶端驅動的複寫。其用戶端將負載並行直接傳送給副本，並收集它們的確認。Quorum 複寫只需一次網路來回時間（RTT），省去了透過 broker 或領導者轉發的額外步驟。</p>
<p>在三可用區域中部署三個副本，且用戶端位於其中一個區域時，兩份負載副本會跨越可用區域邊界。以 broker 中介的路徑會產生相同的複寫傳輸，再加上初始的用戶端到 broker 傳輸。直接複寫移除了這個額外躍點，且不會減少副本數量。</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">讀取端選擇鄰近副本並直接存取<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>一旦日誌在跨可用區域擁有副本，讀取端通常可以在附近取得所需的資料。即使本地副本可以提供服務，透過遠端 broker 傳送請求仍會增加網路躍點，並可能產生跨可用區域費用。</p>
<p>Woodpecker 的用戶端利用拓撲資訊選擇最近的可用副本，並直接從中讀取。當讀取端所在的可用區域內有符合資格的副本時，讀取會保持在本地。當本地副本無法服務請求時，用戶端可以回退到遠端副本。</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">段滾動使保留的歷史資料不佔用本地磁碟<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>LogStore 副本提供了一個快速接受寫入的位置。在本地保留數小時或數天的日誌資料，會重新產生物件儲存原本要避免的儲存成本。</p>
<p>Woodpecker 將日誌串流分割成多個段，並追蹤每個段的生命週期，包括其資料是保存在本地還是物件儲存中。當段滾動時，可以將完成的段作為整體上傳。段的狀態標示了資料的存放位置，因此將其移至物件儲存是日誌正常生命週期的一部分。</p>
<p>這與在主要由本地磁碟管理的日誌之下添加遠端分層不同。後者的設計必須維護兩個儲存之間的對應關係與中繼資料。Woodpecker 在段層級管理放置位置，並及時上傳已滾動的段，讓本地磁碟只保存最近的寫入以及尚未完成上傳的段。</p>
<p>即使在高吞吐量下，保留視窗也很重要。以十進位單位計算，在 1 GB/s 的速率下，僅延遲上傳一小時，就會在複寫前於本地磁碟上留下 3.6 TB 的邏輯資料。持續滾動段可讓上傳跟上寫入速度。上傳吞吐量仍然重要：如果上傳落後，待處理的段會持續佔用本地空間。</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">節點故障時無需複製其完整的日誌歷史<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>當節點擁有大量保留的日誌時，更換該節點可能需要從存活節點複製其歷史資料。這項工作會佔用它們的磁碟與網路頻寬，並可能產生跨可用區域費用。一次更換多個節點會產生規模大得多的複製作業，在競價型執行個體可能被回收時尤其危險。</p>
<p>Woodpecker 將保留的段保存在共用物件儲存中。在故障轉移時，存活的副本可以上傳尚未上傳的日誌資料，使副本復原可以繼續進行，而無需等待將節點的完整日誌歷史複製給替代節點。</p>
<p>因此，保留的儲存可透過物件儲存進行擴展，復原也避免了透過節點間複製重建完整歷史所造成的頻寬瓶頸。大量節點更換同時避免了重新複製歷史資料所導致的磁碟與網路尖峰。本地副本仍負責最近的寫入；它們的磁碟不必承載整個保留期間的資料。</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">毫秒級寫入，搭配更低的網路與保留成本<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在具代表性的跨可用區域三副本部署中，服務模式在同等硬體上將寫入延遲保持在毫秒範圍內，與採用三個本地磁碟副本的傳統 WAL 在數量級上相當。節省的費用來自那些不再需要額外網路躍點、也無需在複寫磁碟上長期儲存的位元組。</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">跨可用區域流量<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>以三可用區域部署為例，每個可用區域各有一個副本，用戶端位於其中一個區域。如果 broker 或領導者出現在任一可用區域的機率相同，則初始寫入躍點跨越可用區域邊界的機率為 2/3。複寫接著會增加兩份跨可用區域的負載副本。在讀取方面，此比較假設副本選擇不會偏好讀取端所在的可用區域。</p>
<table>
<thead>
<tr><th><strong>路徑</strong></th><th><strong>以 broker 為中介的基準</strong></th><th><strong>Woodpecker 服務模式</strong></th></tr>
</thead>
<tbody>
<tr><td>寫入</td><td>平均 2 + 2/3 份跨可用區域負載副本</td><td>2 份跨可用區域負載副本</td></tr>
<tr><td>讀取</td><td>平均 2/3 的讀取會跨可用區域</td><td>有符合資格的同可用區域副本時，讀取在本地進行</td></tr>
</tbody>
</table>
<p>寫入路徑預期可節省一份負載傳輸的 2/3，即基準跨可用區域負載流量的 25%。在讀取路徑上，本地性避免了基準中遠端讀取會產生的傳輸。</p>
<p>在穩定的 20 MB/s 速率下，一個 30 天的月份包含 51,840 GB 的寫入量（十進位單位）。假設跨可用區域傳輸的兩端各收取 $0.01/GB 的傳輸費用，則寫入路徑可節省：</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>每月 691.20 美元</p>
<p>如果讀取也維持 20 MB/s，且全部可以使用本地副本，相同的計算顯示每月可再避免 $691.20 的讀取流量。這些數字描述的是指定的拓撲與路由假設；其他副本配置與路由策略會改變比較結果。</p>
<h3 id="Retained-storage" class="common-anchor-header">保留的儲存<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>穩定的 20 MB/s 在 72 小時內會產生 5,184 GB 的邏輯日誌資料。在三個 gp3 副本上保留該容量需要 15,552 GB 的佈建容量。在 S3 Standard 中保留相同的歷史資料，則以一份邏輯副本計費。使用說明性費率 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0.023/GB-month for S3 Standard，可得：</p>
<table>
<thead>
<tr><th><strong>儲存方式</strong></th><th><strong>保留的儲存容量</strong></th><th><strong>每月容量成本</strong></th></tr>
</thead>
<tbody>
<tr><td>三個 gp3 副本</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>S3 Standard 中的一份邏輯副本</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>
<p>在這些費率下，容量成本差異約為每月 $1,747，三個 gp3 副本每個邏輯 GB 的成本約為前者的 15.7 倍。這些費率只是示意，並非目前的 AWS 報價；實際價格取決於區域與日期。</p><p>保留的資料量取決於資料寫入量、保留設定與消費者的進度。服務模式也需要 LogStore 的運算資源、近期資料及待上傳資料的本地容量，以及物件儲存的請求次數。下表隔離比較了在兩種儲存媒體上保留相同歷史資料的成本。</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">使用 Milvus Helm chart 部署 Service 模式<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Service 模式以分散式 Milvus 部署中的專用 Pod 形式執行，且可獨立於其他 Milvus 元件進行擴展。設定好 Milvus Helm repository 後，以下指令即可啟用它：</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> 會將 Milvus 從內嵌路徑切換出來，而 <code translate="no">woodpecker.enabled=true</code> 則告訴 chart 部署專用服務。上述映像檔組合遵循<a href="https://milvus.io/docs/woodpecker.md">Woodpecker 部署指南</a>中的建議。</p>
<p>此 chart 會將 WAL 服務與 Milvus 一同部署，省去安裝和維護獨立 Kafka 或 Pulsar 叢集的需求。如此一來，LogStore 的容量便可獨立於 Milvus 的其他元件，依據寫入工作負載進行調整。</p>
<custom-h1>在您的寫入工作負載上試試 Woodpecker</custom-h1><p>Woodpecker 的兩種模式將寫入確認放在不同的位置。內嵌模式會等待一批資料送達物件儲存，並將專用 WAL 基礎設施保持在最低限度。Service 模式則透過複本確認寫入，再使用物件儲存進行保留與復原。直接複寫與本地讀取可避免額外服務引入不必要的網路跳數。</p>
<p>如果您的工作負載需要在跨可用區（AZ）間達到低寫入延遲，歡迎在 Milvus 3.0 中試用 Woodpecker Service 模式。<a href="https://milvus.io/docs/woodpecker.md">Woodpecker 文件</a>涵蓋部署與調校，而<a href="https://milvus.io/docs/release_notes.md">Milvus 3.0 發行說明</a>則涵蓋更廣泛的發行內容。若想與團隊討論您的資料寫入速率、延遲需求或部署架構，歡迎加入<a href="https://discord.com/invite/8uyFbECzPX">Milvus Discord 社群</a>。</p>
<custom-h1></custom-h1>
