---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: Woodpecker 如何在 Milvus 3.0 中让 WAL 写入保持快速且保留成本低廉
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
desc: 探索 Milvus 3.0 中的 Woodpecker Service 模式如何通过直接复制、本地读取和对象存储，将快速 WAL 写入与日志保留分离。
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>预写日志（WAL）历来都是在三个目标之间寻找平衡：持久性、延迟和成本。</p>
<p>Kafka、Pulsar 和 BookKeeper 等传统分布式日志系统已成为数据库和流处理平台的基础组件。它们提供可靠的复制和可扩展的持久性，但其中许多系统是基于数据中心时代的假设设计的。尽管它们已演进到支持云部署，但复制流量、本地保留和恢复仍然是重要的成本因素。</p>
<p>云环境带来了一系列不同的约束。跨可用区运行的数据库需要考虑的不只是复制正确性。跨可用区（Cross-AZ）网络流量直接影响运营成本。与对象存储相比，本地 SSD 容量成本更高。在节点可动态替换的环境中，恢复和扩缩容也需要高效运行。</p>
<p>这一问题促使我们构建了 <strong>Woodpecker</strong>——Milvus 专为云部署设计的原生 WAL 服务。从单机部署中的 RocksMQ 到分布式集群中的 Kafka 和 Pulsar，Milvus 一直在不断演进其 WAL 架构。Woodpecker 借鉴了 BookKeeper 等分布式日志系统的经验，但围绕云存储和网络重新设计了数据路径。</p>
<p>Milvus 支持两种 Woodpecker 模式：</p>
<ul>
<li><strong>Embedded 模式（Milvus 2.6+ 可用）：</strong>针对最小化基础设施开销进行了优化。</li>
<li><strong>Service 模式（Milvus 3.0+ 可用）：</strong>旨在提供低延迟，同时保持较低的基础设施成本。</li>
</ul>
<p>本文首先介绍 Embedded 模式的写入路径，然后分析 Service 模式如何降低写入延迟并控制存储和跨可用区网络成本。</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">Embedded 模式直接写入对象存储<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Embedded 模式的路径刻意保持精简。Milvus 内部的 Woodpecker 客户端在内存中收集写入，并将一批数据刷新到对象存储。Etcd 保存日志元数据。客户端与存储之间没有专用的日志服务器。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>图 1. Embedded 模式在 Milvus 内部缓冲写入，并直接将批次发送到对象存储。</em></p>
<p>对于更看重吞吐量而非单次写入延迟的工作负载，这是一种经济的安排。它省去了独立消息集群的计算和运维成本。WAL 仍然会消耗内存，并产生存储和请求费用，但需要运行的额外基础设施很少。</p>
<p>批处理窗口设定了限制。写入必须等到其批次到达对象存储后才能完成。要缩短这一等待时间，就需要在另一个位置确认写入，这正是 <strong>Woodpecker Service 模式</strong>所提供的。</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">Service 模式在复制的 LogStore 上完成写入<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Service 模式在 Woodpecker 客户端和对象存储之间放置 LogStore 副本。客户端写入副本，等待多数副本确认，并可在日志上传到对象存储之前完成追加操作。这样，对象存储上传就不在写入的确认路径上。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>图 2. LogStore 副本确认新写入；滚动完成的段被上传到共享对象存储。</em></p>
<p>增加副本本身也会产生成本。Woodpecker 通过让客户端直接协调复制、为读取选择就近副本、并及时将已完成的段从本地磁盘移出，来控制这些成本。</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">客户端在一个网络往返内协调复制</h3><p>在 broker 中介的写入路径中，客户端首先将有效载荷发送给 broker 或 leader。该节点将其转发给副本，并等待所需的确认。初始一跳发生在复制工作之前，并且本身就可能跨可用区边界。</p>
<p>Woodpecker 采用客户端驱动的复制。其客户端直接将有效载荷并行发送给副本，并收集它们的确认。采用法定多数确认的复制只需一个网络往返（RTT），避免了通过 broker 或 leader 进行额外转发的步骤。</p>
<p>当三个可用区（AZ）中各有一个副本，且客户端位于其中一个可用区时，两份有效载荷副本会跨越 AZ 边界。broker 中介的路径除了同样需要这些复制传输外，还要加上客户端到 broker 的初始传输。直接复制去掉了这一额外跳数，同时不减少副本数量。</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">读取方选择就近副本并直接访问</h3><p>当日志在多个 AZ 中都有副本时，读取方通常可以在附近找到所需数据。即使本地副本就能提供服务，通过远程 broker 发送请求也会增加网络跳数，并可能产生跨 AZ 费用。</p>
<p>Woodpecker 的客户端利用拓扑信息选择最近且可用的副本，并直接从中读取。当读取方所在 AZ 中存在符合条件的副本时，读取将保持在本地。如果本地副本无法提供服务，客户端可以回退到远程副本。</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">段滚动让保留历史不占用本地磁盘</h3><p>LogStore 副本为接收写入提供了一个快速的位置。如果在那里保留数小时或数天的日志数据，就会重新产生对象存储本应避免的存储成本。</p>
<p>Woodpecker 将日志流划分为多个段，并跟踪每个段的生命周期，包括其数据是保存在本地还是对象存储中。当一个段滚动后，您可以将整个已完成的段上传。段的状态标识数据所在位置，因此将其迁移到对象存储是日志正常生命周期的一部分。</p>
<p>这不同于在主要管理于本地磁盘的日志之下增加远程存储层。那种设计必须在两个存储之间维护映射和元数据。Woodpecker 在段级别管理数据放置，并及时上传滚动完成的段，让本地磁盘只保存近期写入和尚未完成上传的段。</p>
<p>即使在很高的吞吐量下，保留窗口也很重要。在 1 GB/s 的速率下，仅延迟上传一小时，就会在本地磁盘上留下 3.6 TB 的逻辑数据（未计复制，采用十进制单位）。持续滚动段可以让上传跟上数据摄入的速度。上传吞吐量仍然很重要：如果上传落后，待上传的段会继续占用本地空间。</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">节点故障后无需复制其完整日志历史</h3><p>当某个节点拥有大量保留日志时，替换该节点可能需要从幸存节点复制这些历史数据。这会争用幸存节点的磁盘和网络带宽，并可能产生跨 AZ 费用。一次性替换多个节点会产生规模大得多的复制操作，在竞价实例可能被回收的情况下尤其危险。</p>
<p>Woodpecker 将保留段保存在共享对象存储中。发生故障转移时，幸存副本可以上传未完成的日志数据，这样副本恢复就无需等待将节点的完整日志历史复制到替换节点。</p>
<p>因此，保留存储可以通过对象存储进行扩展，恢复过程也避免了通过节点间复制重建完整历史所带来的带宽瓶颈。大规模节点替换同样避免了重新复制历史数据所造成的磁盘和网络峰值。本地副本仍负责处理近期写入；它们的磁盘不必承载整个保留周期的数据。</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">毫秒级写入与更低的网络和保留成本<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在典型的跨 AZ 三副本部署中，Service 模式在同等硬件上可将写入延迟保持在毫秒级，与传统使用三个本地磁盘副本的 WAL 在数量级上相当。节省来自不再需要额外网络跳数或副本磁盘长期存储的那些字节。</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">跨 AZ 流量</h3><p>以三 AZ 部署为例，每个 AZ 有一个副本，客户端位于其中一个 AZ。如果 broker 或 leader 等概率地位于任何 AZ，那么写入的初始一跳有 2/3 的概率跨越 AZ 边界。复制随后会增加两份跨 AZ 的有效载荷副本。对于读取，该对比假设副本选择不偏好读取方所在的 AZ。</p>
<table>
<thead>
<tr><th><strong>路径</strong></th><th><strong>Broker 中介基线</strong></th><th><strong>Woodpecker Service 模式</strong></th></tr>
</thead>
<tbody>
<tr><td>写入</td><td>平均 2 + 2/3 份跨 AZ 有效载荷副本</td><td>2 份跨 AZ 有效载荷副本</td></tr>
<tr><td>读取</td><td>平均 2/3 的读取跨 AZ</td><td>当存在符合条件的同 AZ 副本时，读取在本地完成</td></tr>
</tbody>
</table>
<p>写入路径预计可省去 2/3 份有效载荷传输，即基线跨 AZ 有效载荷流量的 25%。在读取路径上，本地性避免了基线中远程读取所产生的传输。</p>
<p>在稳定的 20 MB/s 下，一个 30 天的月份包含 51,840 GB 的写入量（十进制单位）。假设跨 AZ 传输两端各收取 $0.01/GB 的传输费用，写入路径的节省为：</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691.20 每月</p>
<p>如果读取也保持 20 MB/s，并且都能使用本地副本，同样的计算可再避免每月 691.20 美元的读取流量。这些数字基于指定的拓扑和路由假设；其他副本放置和路由策略会改变对比结果。</p>
<h3 id="Retained-storage" class="common-anchor-header">保留存储</h3><p>稳定的 20 MB/s 在 72 小时内会产生 5,184 GB 的逻辑日志数据。在三个 gp3 副本上保留该数据量需要 15,552 GB 的预置容量。在 S3 Standard 中保留相同的历史数据则按一份逻辑副本计费。使用示例费率 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0.023/GB-month 用于 S3 Standard，可得：</p>
<table>
<thead>
<tr><th><strong>存储方式</strong></th><th><strong>保留存储容量</strong></th><th><strong>每月容量成本</strong></th></tr>
</thead>
<tbody>
<tr><td>三个 gp3 副本</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>S3 Standard 中的一份逻辑副本</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>
<p>按这些费率计算，容量成本差异约为每月 1,747 美元，三个 gp3 副本每逻辑 GB 的成本约为其 15.7 倍。这些费率仅为示例，并非当前的 AWS 报价；实际价格取决于区域和日期。</p><p>保留的数据量取决于写入量、保留设置和消费进度。Service 模式还需要 LogStore 计算资源、用于近期数据和待上传数据的本地容量，以及对象存储请求。该表单独列出了在两种存储介质上保留相同历史数据的成本。</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">使用 Milvus Helm Chart 部署 Service 模式<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Service 模式在分布式 Milvus 部署中以专用 Pod 的形式运行，并且可以独立于其他 Milvus 组件进行扩缩容。配置好 Milvus Helm 仓库后，以下命令即可启用该模式：</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> 让 Milvus 不再使用嵌入式路径，<code translate="no">woodpecker.enabled=true</code> 则指示 Chart 部署专用服务。上面的镜像组合遵循了 <a href="https://milvus.io/docs/woodpecker.md">Woodpecker 部署指南</a>中的建议。</p>
<p>该 Chart 会将 WAL 服务与 Milvus 一同部署，无需再安装和维护独立的 Kafka 或 Pulsar 集群。随后，LogStore 容量便可独立于 Milvus 的其他组件，根据写入工作负载进行调整。</p>
<custom-h1>在您的写入工作负载上试用 Woodpecker</custom-h1><p>Woodpecker 的两种模式将写入确认放在不同的位置。嵌入式模式会等待一批数据到达对象存储，并将专用 WAL 基础设施保持在最低限度。Service 模式通过副本确认写入，然后利用对象存储进行保留和恢复。直接复制和本地读取可避免额外服务引入不必要的网络跳数。</p>
<p>如果您的负载需要跨可用区的低写入延迟，请尝试 Milvus 3.0 中的 Woodpecker Service 模式。<a href="https://milvus.io/docs/woodpecker.md">Woodpecker 文档</a>涵盖了部署与调优，<a href="https://milvus.io/docs/release_notes.md">Milvus 3.0 发布说明</a>则涵盖了该版本更广泛的内容。如果您想与团队讨论写入速率、延迟要求或部署拓扑，欢迎加入 <a href="https://discord.com/invite/8uyFbECzPX">Milvus Discord 社区</a>。</p>
<custom-h1></custom-h1>
