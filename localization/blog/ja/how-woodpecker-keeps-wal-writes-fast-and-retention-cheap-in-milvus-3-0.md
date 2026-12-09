---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: Woodpecker が Milvus 3.0 で WAL 書き込みを高速に保ち、リテンションを低コストにする仕組み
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
desc: >-
  Milvus 3.0のWoodpecker
  Serviceモードが、ダイレクトレプリケーション、ローカルリード、オブジェクトストレージによって高速なWAL書き込みをログ保持から分離する仕組みを探る。
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">組み込みモードはオブジェクトストレージに直接書き込む<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>The embedded path is deliberately small. A Woodpecker client inside Milvus collects writes in memory and flushes a batch to object storage. Etcd holds the log metadata. No dedicated log servers sit between the client and storage.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figure 1. Embedded mode buffers writes inside Milvus and sends batches directly to object storage.</em></p>
<p>For workloads that value throughput over the latency of an individual write, this is an economical arrangement. It removes the compute and operational cost of a separate messaging cluster. The WAL still consumes memory and incurs storage and request charges, but there is very little additional infrastructure to run.</p>
<p>The batching window sets the limit. A write cannot complete until its batch reaches object storage. Reducing that wait requires a different place to acknowledge the write, which is what <strong>Woodpecker Service mode</strong> provides.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">サービスモードはレプリケートされたLogStore上で書き込みを完了する<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Service mode places LogStore replicas between the Woodpecker client and object storage. The client writes to the replicas, waits for a quorum, and can complete the append before the log has been uploaded to object storage. This keeps the object storage upload out of the write’s acknowledgment path.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figure 2. LogStore replicas acknowledge new writes; rolled segments are uploaded to shared object storage.</em></p>
<p>Adding replicas creates its own costs. Woodpecker limits them by letting the client coordinate replication directly, choosing nearby replicas for reads, and moving completed segments off local disks promptly.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">クライアントは1ラウンドトリップでレプリケーションを調整する<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>In a broker-mediated write path, the client first sends the payload to a broker or leader. That node forwards it to replicas and waits for the required acknowledgments. The initial hop comes before the replication work and can cross an availability zone boundary of its own.</p>
<p>Woodpecker uses client-driven replication. Its client sends the payload directly to the replicas in parallel and collects their acknowledgments. Quorum replication takes one network round trip (RTT), avoiding the extra forwarding step through a broker or leader.</p>
<p>With three replicas in three availability zones (AZs), and the client in one of those zones, two payload copies cross AZ boundaries. A broker-mediated path can incur those same replication transfers plus the initial client-to-broker transfer. Direct replication removes that additional hop without reducing the number of replicas.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">読み取り側は近くのレプリカを選択して直接アクセスする<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Once the log has replicas across AZs, a reader often has the data it needs nearby. Sending the request through a remote broker adds a network hop and potentially a cross-AZ charge, even when a local replica could serve it.</p>
<p>Woodpecker’s client uses topology information to choose the closest available replica and reads from it directly. When an eligible replica is available in the reader’s AZ, the read stays local. The client can fall back to a remote replica when the local replica cannot serve the request.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">セグメントロールによって保持履歴をローカルディスクに置かない<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>LogStore replicas provide a fast place to accept writes. Keeping hours or days of log data there would recreate the storage cost that object storage is meant to avoid.</p>
<p>Woodpecker divides a log stream into segments and tracks each segment’s lifecycle, including whether its data is held locally or in object storage. When a segment rolls, you can upload the completed segment as a whole. Its state identifies where the data lives, so moving it to object storage is part of the log’s normal lifecycle.</p>
<p>This differs from adding a remote tier beneath a log that is primarily managed on local disks. This design must maintain mappings and metadata between the two stores. Woodpecker manages placement at the segment level and uploads rolled segments promptly, leaving local disks to hold recent writes and segments whose uploads have not yet completed.</p>
<p>The retention window matters even at high throughput. At 1 GB/s, delaying uploads by just one hour leaves 3.6 TB of logical data on local disks before replication, using decimal units. Rolling segments continuously lets uploads keep pace with ingestion. Upload throughput still matters: if uploads fall behind, pending segments continue to occupy local space.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">障害ノードはログ履歴全体のコピーを必要としない<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>When a node owns a large retained log, replacing it can require copying that history from surviving nodes. The work competes for their disk and network bandwidth and may incur cross-AZ charges. Replacing many nodes at once creates a much larger copy operation, which is especially risky when spot instances can be reclaimed.</p>
<p>Woodpecker keeps retained segments in shared object storage. On failover, surviving replicas can upload outstanding log data so replica recovery can proceed without waiting to copy a complete node’s log history to a replacement.</p>
<p>Retained storage therefore scales through object storage, and recovery avoids the bandwidth bottleneck of rebuilding full histories through node-to-node copying. Large node replacements also avoid the disk and network spikes caused by recopying those histories. The local replicas remain responsible for recent writes; their disks do not have to carry the entire retention period.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">低ネットワーク・保持コストを実現するミリ秒単位の書き込み<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In a representative three-replica deployment across AZs, Service mode keeps write latency in the millisecond range on equivalent hardware, comparable in order of magnitude to a traditional WAL with three local-disk replicas. The savings come from the bytes that no longer need an extra network hop or long-term storage on replicated disks.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">AZ間トラフィック<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Take a three-AZ deployment with one replica per AZ and a client in one of those zones. If the broker or leader is equally likely to be in any AZ, the initial write hop crosses an AZ boundary with probability 2/3. Replication then adds two cross-AZ payload copies. For reads, the comparison assumes replica selection without a preference for the reader’s AZ.</p>
<table>
<thead>
<tr><th><strong>パス</strong></th><th><strong>ブローカー経由のベースライン</strong></th><th><strong>Woodpecker サービスモード</strong></th></tr>
</thead>
<tbody>
<tr><td>書き込み</td><td>平均 2 + 2/3 のAZ間ペイロードコピー</td><td>2つのAZ間ペイロードコピー</td></tr>
<tr><td>読み取り</td><td>平均で読み取りの2/3がAZ間をまたぐ</td><td>同じAZ内で条件を満たすレプリカがあればローカル読み取り</td></tr>
</tbody>
</table>
<p>The write path saves an expected 2/3 of one payload transfer, or 25% of the baseline’s cross-AZ payload traffic. On the read path, locality avoids the transfers that the baseline’s remote reads would incur.</p>
<p>At a steady 20 MB/s, a 30-day month contains 51,840 GB of writes (decimal units). With an assumed transfer charge of $0.01/GB at each end of a cross-AZ transfer, the write-path saving is:</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>月額691.20ドル</p>
<p>If reads also sustain 20 MB/s and can all use local replicas, the same calculation yields another $691.20 per month in avoided read traffic. These figures describe the specified topology and routing assumptions; other replica placements and routing policies change the comparison.</p>
<h3 id="Retained-storage" class="common-anchor-header">保持ストレージ<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>A steady 20 MB/s produces 5,184 GB of logical log data over 72 hours. Retaining that volume on three gp3 replicas requires 15,552 GB of provisioned capacity. Retaining the same history in S3 Standard is billed as one logical copy. Using illustrative rates of <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span><span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.023</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>S</mi><mn>3</mn><mi>S</mi><mi>t</mi><mi>a</mi><mi>n</mi><mi>d</mi><mi>a</mi><mi>r</mi><mi>d</mi><mi>g</mi><mi>i</mi><mi>v</mi><mi>e</mi><mi>s</mi><mo>:</mo></mrow><annotation encoding="application/x-tex">0.023/GB-month for S3 Standard gives:</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.023/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">S</span><span class="mord">3</span><span class="mord mathnormal">S</span><span class="mord mathnormal">t</span><span class="mord mathnormal">a</span><span class="mord mathnormal">n</span><span class="mord mathnormal">d</span><span class="mord mathnormal">a</span><span class="mord mathnormal">r</span><span class="mord mathnormal">d</span><span class="mord mathnormal">g</span><span class="mord mathnormal">i</span><span class="mord mathnormal">v</span><span class="mord mathnormal">e</span><span class="mord mathnormal">s</span><span class="mord">:</span></span></span></span> を使用すると、次のようになります。</p>
<table>
<thead>
<tr><th><strong>ストレージ方式</strong></th><th><strong>保持ストレージ容量</strong></th><th><strong>月間キャパシティコスト</strong></th></tr>
</thead>
<tbody>
<tr><td>3つのgp3レプリカ</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>S3 Standardの1つの論理コピー</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>
<p>At those rates, the capacity-cost difference is about $1,747 per month, with three gp3 replicas costing roughly 15.7 times as much per logical GB. The rates are illustrative rather than a current AWS quote; actual prices depend on region and date.</p><p>保持されるデータ量は、取り込み、保持設定、およびコンシューマの進行状況によって異なります。サービスモードではさらに、LogStoreのコンピューティング、最近のデータと保留中のアップロード用のローカル容量、およびオブジェクトストレージリクエストが必要です。この表は、2つのストレージメディアで同じ履歴を保持するコストを分離しています。</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Milvus Helmチャートでサービスモードをデプロイする<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>サービスモードは、分散Milvusデプロイメント内の専用ポッドとして実行され、他のMilvusコンポーネントとは独立してスケールできます。Milvus Helmリポジトリを構成すると、次のコマンドで有効になります。</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> は、Milvusを組み込みパスから切り替えます。また、<code translate="no">woodpecker.enabled=true</code> はチャートに専用サービスをデプロイするよう指示します。上記のイメージペアは、<a href="https://milvus.io/docs/woodpecker.md">Woodpeckerデプロイメントガイド</a>の推奨事項に従っています。</p>
<p>このチャートは、Milvusと共にWALサービスをデプロイするため、別途KafkaやPulsarクラスターをインストールおよび維持する必要がありません。LogStoreの容量は、Milvusの他のコンポーネントとは独立して、書き込みワークロードに合わせて調整できます。</p>
<custom-h1>書き込みワークロードでWoodpeckerを試す</custom-h1><p>Woodpeckerの2つのモードは、書き込み確認を異なる場所に配置します。組み込みモードは、バッチがオブジェクトストレージに到達するのを待ち、専用のWALインフラストラクチャを最小限に保ちます。サービスモードは、レプリカを介して書き込みを確認し、その後、保持とリカバリにオブジェクトストレージを使用します。直接レプリケーションとローカル読み取りにより、追加のサービスが不要なネットワークホップを発生させません。</p>
<p>ワークロードがAZ間で低い書き込みレイテンシを必要とする場合は、Milvus 3.0でWoodpeckerサービスモードを試してください。<a href="https://milvus.io/docs/woodpecker.md">Woodpeckerドキュメント</a>にはデプロイメントとチューニングが記載されており、<a href="https://milvus.io/docs/release_notes.md">Milvus 3.0リリースノート</a>にはリリース全体が記載されています。取り込みレート、レイテンシ要件、またはデプロイメントトポロジーについてチームと議論するには、<a href="https://discord.com/invite/8uyFbECzPX">Milvus Discordコミュニティ</a>に参加してください。</p>
<custom-h1></custom-h1>
