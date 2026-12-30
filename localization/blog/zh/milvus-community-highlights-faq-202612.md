---
id: milvus-community-highlights-faq-202612.md
title: Milvus 社区亮点与常见问题 | 2026 年 12 月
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
desc: 探索 Milvus 社区关于过滤搜索、写入性能、一致性、副本扩展、备份、存储迁移和本地构建的 12 个问题。
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202612.md'
---
<p>为什么读取单个向量的 CPU 开销如此之高？如果你刚刚恢复了 2.5 亿个向量，能否只迁移备份之后新增的行？</p>
<p>这两个问题来自我们挑选出的 12 个 Milvus 社区讨论问题（2024 年 12 月）。我们还会探讨插入后立即读取一行时会发生什么，以及如何在流量高峰后缩容时限制搜索性能下降。</p>
<p>欢迎带着你的问题加入 <a href="https://milvus.io/slack">Milvus 社区 Slack</a>，或<a href="https://milvus.io/office-hours">预约 Milvus Office Hours 时段</a>，与团队一起梳理你的部署配置。</p>
<h2 id="Search--Filtering" class="common-anchor-header">搜索与过滤<button data-href="#Search--Filtering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-How-do-I-debug-a-heavily-filtered-search-that-doesn’t-return-an-item-I-expected" class="common-anchor-header">1. 如何调试一个重度过滤搜索未返回我预期结果的问题？</h3><p>我预期在 Top K 中的一行没有出现在结果里。我应该单独维护一个 FLAT Collection 用于对比，还是在离线环境计算精确结果？一个小型随机样本是否足够？</p>
<p>对于单个缺失的命中，先从线上 Collection 入手。对于可重复的召回率测试，我们通常建议在离线环境计算基线。维护一个线上 FLAT 镜像会增加同步插入、更新和删除的开销。</p>
<ol>
<li><strong>检查可见性和过滤条件。</strong>在 Strong 一致性下，先查询 <code translate="no">id == 42</code>，然后再加上原始过滤条件，例如 <code translate="no">id == 42 and (region == "EU" and price &lt; 100)</code>。如果第一个查询没有任何返回，请检查 Collection、分区和写入历史。如果只有第二个查询返回为空，请将存储的值与过滤条件进行对比，并考虑两次读取之间发生的写入。</li>
<li><strong>检查截断边界。</strong>使用相同的度量方式，将存储的向量与查询向量进行打分。对于 <a href="https://milvus.io/docs/metric.md">L2</a>，比较平方距离。L2 越小越好，余弦相似度和内积越大越好。如果该结果优于最后一个返回的命中项，则值得深入调查。其他缺失的行仍可能排在它前面。</li>
<li><strong>确定精确的 Top K。</strong>冻结数据，使用相同的查询向量、过滤条件、度量方式和 K 值。如果需要采样，建议从查询入手。对候选行进行降采样可能会同时改变截断边界和索引结构。对于简单过滤条件，在离线环境对所有匹配行进行打分。对于复杂过滤条件，使用 <a href="https://milvus.io/docs/get-and-scalar-query.md">QueryIterator</a> 获取候选结果，或在冻结数据上构建临时 <a href="https://milvus.io/docs/flat.md">FLAT 索引</a>。</li>
</ol>
<p>如果该行落在精确 Top K 之外，检查它的分数以及截断边界处的并列情况。如果它的排名明显在范围内，则对比不同过滤选择性下的召回率。可以调整搜索预算（例如 HNSW 的 <code translate="no">ef</code>），并单独测试<a href="https://milvus.io/docs/filtered-search.md">迭代式过滤</a>。</p>
<h3 id="2-Why-is-a-single-row-lookup-slow-when-I-return-the-raw-vector" class="common-anchor-header">2. 为什么返回原始向量时单行查询会很慢？</h3><p>我们的 Collection 有数千万行。我们使用 <code translate="no">item_key == "sample_001"</code> 对字符串字段进行过滤，设置 <code translate="no">limit=1</code>，并返回原始向量。即使我们不执行相似性搜索，为什么 QueryNode 的 CPU 开销还是这么大？我们应该修改标量索引还是向量索引？</p>
<p><strong>首先检查 <code translate="no">item_key</code> 上的标量索引。</strong>向量索引不会加速字符串比较。这个查询有两个地方可能消耗时间。</p>
<ul>
<li><strong>查找行。</strong><code translate="no">limit=1</code> 限制了 Milvus 返回的行数。Milvus 仍可能跨多个 segment 评估过滤条件并合并结果。请检查该查询涉及多少个 segment，以及这些 segment 是否在 <code translate="no">item_key</code> 上有可用的标量索引。<a href="https://milvus.io/docs/inverted.md">倒排索引</a>有助于频繁的等值查询。如果 <code translate="no">item_key</code> 是 Collection 的主键，你可以直接使用 <a href="https://milvus.io/docs/get-and-scalar-query.md"><code translate="no">get(ids=...)</code></a>。</li>
<li><strong>返回原始向量。</strong>一个 512 维的 Float32 向量只有 2 KiB，但缓存未命中时可能需要读取并解码一个更大的数据块。即使缓存已预热，复制、序列化和传输向量也会增加开销。向量索引会影响这一步，因为某些索引会保留原始向量，而其他索引则要求 Milvus <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2453-L2472">单独获取它们</a>。</li>
</ul>
<p>如果标量索引已经覆盖了相关 segment，请检查代表性键值范围的缓存命中率和对象存储读取情况。如果存储读取频率很低但 CPU 使用率仍然很高，请在修改索引之前对过滤评估、结果组装和序列化进行性能剖析。</p>
<h3 id="3-How-can-I-tell-whether-my-switch-from-Parquet-to-Vortex-took-effect" class="common-anchor-header">3. 如何判断我从 Parquet 切换到 Vortex 是否已生效？</h3><p>在 Storage V3 中选择 Vortex 后，我的 HNSW 基准测试显示相同数据上的 QPS 和延迟几乎一致。为什么报道中提到的随机读取 25 倍加速没有转化为更快的搜索？</p>
<p><strong>检查基准测试中 segment 的格式。</strong>Milvus 3.0 添加了 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/architecture/storage-v3.md#L22-L31">Vortex 作为 Storage V3 的一个选项</a>。确认 <code translate="no">common.storage.useLoonFFI</code> 已启用。如果你将 <code translate="no">dataNode.storage.format</code> 改为 <code translate="no">vortex</code>，请重启负责写入或压缩数据的组件，以便它们读取这个<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/util/paramtable/component_param.go#L8545-L8550">启动配置</a>。现有的 Parquet 文件在被重写之前会保持原有格式。</p>
<p>在独立的测试集群上，将数据写入一个新的 Collection。对比写入前和数据 flush 后的 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/metrics/datacoord_metrics.go#L45-L57">Prometheus segment 数量</a>。观察 <code translate="no">milvus_datacoord_segment_num{segment_state="Flushed",segment_format="vortex"}</code> 是否增加。该计数跨越所有 Collection。在共享集群上，请检查基准测试 segment 元数据中每个列组记录的<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/flushcommon/syncmgr/pack_writer_v3.go#L398-L406">格式</a>。</p>
<p><a href="https://milvus.io/blog/why-we-built-loon-a-storage-engine-for-ai-data-that-never-stops-changing.md#What-the-benchmark-shows">Loon 基准测试</a>发现，在从包含 40,000 行的本地文件中获取 1,000 行随机数据时，使用 1 MB 行组的 Vortex 比 Parquet 快约 25 倍。而内存中的 <a href="https://milvus.io/docs/hnsw.md">HNSW 搜索</a>如果只返回 ID 和分数，可能几乎不花时间读取文件。要衡量差异，请将相同数据导入两个全新的 Collection，每个格式一个。保持索引设置、查询和并发度不变。在相似召回率下，先仅返回 ID 和分数时对比 p95 延迟和存储读取量，然后再加上一个文本字段进行对比。当搜索真正从存储读取数据时，应该能看到差异。</p>
<h3 id="4-Why-is-Milvus-still-scanning-raw-vectors-when-the-index-task-says-Finished" class="common-anchor-header">4. 为什么索引任务显示 <code translate="no">Finished</code> 时 Milvus 仍在扫描原始向量？</h3><p>我们在一个 <code translate="no">StructArray</code> 中每行存储 20 个向量。一个 sealed segment 只有 500 行，但包含 10,000 个向量。这足以让 Milvus 构建索引吗？索引缺失能否解释为什么新 segment 上线后搜索变慢？</p>
<p><strong>Milvus 在跳过一个较小的 segment 后，可能仍会将任务标记为已完成。</strong>一次搜索可以在一个 segment 上使用索引，而在另一个 segment 上扫描原始向量。<a href="https://milvus.io/docs/configure_indexcoord.md">索引阈值</a>（<code translate="no">indexCoord.segment.minSegmentNumRowsToEnableIndex</code>）默认为 <strong>1,024</strong>。在这个例子中，关键问题是 Milvus 统计的是 500 行、10,000 个向量，还是两者都统计。</p>
<ul>
<li><strong>在 Milvus 2.6.19 之前</strong>，<a href="https://github.com/milvus-io/milvus/blob/v2.6.18/internal/datacoord/task_index.go#L176-L189">阈值检查统计行数</a>。只有 500 行时，Milvus 会跳过索引构建。如果这个向量数组没有<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2402-L2414">临时索引</a>，QueryNode 就会扫描原始向量。</li>
<li><strong><a href="https://github.com/milvus-io/milvus/blob/v2.6.19/internal/datacoord/task_index.go#L211-L242">Milvus 2.6.19</a> 引入了向量数量检查</strong>，用于元素级索引。估算的 10,000 个向量超过了阈值。但对于 <code translate="no">MAX_SIM</code> 度量，有效行数也必须满足条件，因此 500 行仍然不够。</li>
</ul>
<p>要排查性能尖峰，请观察<strong>搜索变慢的时间点</strong>。</p>
<ul>
<li><strong>只有最初的几次搜索慢。</strong>如果存储读取量随延迟恢复而下降，请检查缓存行为和预热情况。预热数据不会创建索引。</li>
<li><strong>重复搜索仍然 CPU 密集。</strong>检查该字段的索引是否已在新的 segment 上构建并加载。如果启用了追踪，<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L873-L915">搜索追踪</a>会显示索引搜索的 <code translate="no">finish_searching_vector_index</code> 和原始向量扫描的 <code translate="no">finish_searching_vector_data</code>。</li>
<li><strong>在新 segment 开始服务流量之前，已有搜索就变慢了。</strong>请检查加载 segment 是否与查询在 CPU、磁盘或网络带宽上存在竞争。</li>
</ul>
<h2 id="Writes--Consistency" class="common-anchor-header">写入与一致性<button data-href="#Writes--Consistency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="5-Why-is-my-insert-throughput-so-low-when-I-send-one-row-at-a-time" class="common-anchor-header">5. 为什么我逐行发送时插入吞吐量如此之低？</h3><p>我在发送下一行之前会等待每次 <code translate="o">insert()</code> 完成。这能说明我的集群写入能力的什么问题？当我同时发送多个批次时，吞吐量会大幅提升。每一行获得确认的时间也会更短吗？</p>
<p>当只有一个请求在途时，你的插入速率主要反映客户端等待每个响应的时间。要估算集群的容量，请逐渐增加并发请求数，并同时跟踪吞吐量和延迟。<strong>即使每一行获得确认的时间不变甚至更长，你仍然可以每秒写入更多行。</strong></p>
<p>假设每个请求耗时 100 毫秒，没有重试或暂停。每请求一行时，你每秒可以获得 10 行。在相同的请求延迟下，每批 10 行可以给你每秒 100 行。四个这样的批次在途时，可以达到每秒 400 行。每个批次的第一行也需要等待其他行到达。</p>
<p>每次只改变一个变量：批量大小或并发度。跟踪每秒成功写入的行数，以及从每行到达客户端到获得确认的 p99 时间。如果吞吐量趋于平稳而 p99 持续上升，请检查是否存在排队。</p>
<p>要了解一行的时间花在哪里，可以分别测量批次填满的等待时间、<code translate="no">insert()</code> 调用时间，以及单独的 <code translate="no">flush()</code> 调用时间。如果填满一个批次耗时过长，可以在达到行数上限或时间上限时发送该批次。</p>
<h3 id="6-Why-was-Session-slower-than-Strong-in-my-read-after-insert-test" class="common-anchor-header">6. 为什么在我的插入后读取测试中 Session 比 Strong 还慢？</h3><p>我插入一行后立即按 ID 查询。我原本预期 Strong 需要更长时间，因为它要求更新的数据。但在我的测试中，Session 耗时更长。缩短 <code translate="no">proxy.timeTickInterval</code> 对 Session 和 Bounded（使用 <code translate="no">common.gracefulTime=0</code>）有帮助，但对 Strong 几乎没有影响。Strong 是否可以按需触发 TimeTick？</p>
<p>是的，在某些情况下可以。<strong>Strong 有更严格的新鲜度要求，但这并不保证等待时间更长。</strong><a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L25-L43">Strong</a> 必须考虑读取开始之前所有客户端的写入。Session 只需要覆盖客户端已跟踪的该 Collection 的最新写入。</p>
<p>如果你等待插入成功并在同一会话中读取，<strong>两种一致性级别都必须包含该写入</strong>。如果该行尚不可见，Session 读取会<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/querynodev2/delegator/delegator.go#L1196-L1246">等待 Milvus 追上进度</a>。一个尚未跟踪该插入的独立读取方，在使用 Session 时仍然可以看到旧数据。</p>
<p>Milvus 会定期发出信号，表明哪些写入是可见的。这个信号称为 <a href="https://milvus.io/docs/time_sync.md">TimeTick</a>。Session 可能会等待下一个 TimeTick。Bounded 通常允许一些最近的写入缺失，但将宽限期设置为零会消除这种灵活性。<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/server/wal/interceptors/timetick/inspector/impls.go#L65-L85">更短的间隔</a>在这两种情况下都可以减少等待时间。</p><p>从 Milvus 2.6 开始，<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/querynodev2/delegator/delegator.go#L922-L942">强一致性读取</a>可以在启用<a href="https://milvus.io/docs/streaming_service.md">流式服务</a>时<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/streamingnode/server/wal/adaptor/wal_adaptor.go#L110-L122">按需请求 TimeTick</a>。这或许可以解释为什么在您的测试中缩短间隔对 Strong 影响甚微。该优化需要<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/client/handler/handler_client_impl.go#L45-L68">本地访问分片的预写日志</a>。在 Standalone 部署中，查询组件和流式组件运行在一起。在分布式集群中，本地访问取决于分片的位置。</p>
<p>若要获得更具代表性的对比，请在您通常的写入负载下重做该测试。如果短暂的可见性延迟可以接受，请将 Bounded 及其默认宽限期一并纳入测试。</p>
<h3 id="7-Why-do-Bounded-searches-time-out-when-Kafka-looks-healthy" class="common-anchor-header">7. 为什么 Kafka 看起来正常时，Bounded 搜索仍会超时？</h3><p>当我们的搜索超时时，我们会看到针对同一 broker 的 Kafka 获取超时。Broker 日志看起来正常，其他消费者仍在读取，而当受影响的消费者重新连接后，搜索便恢复。我们如何才能判断停滞发生在哪里，以及它是否也能解释写入暂停的原因？</p>
<p><strong>即使 Kafka 仍在为其他客户端提供服务，一个停滞的消费者也可能阻塞搜索。</strong> 使用 <a href="https://milvus.io/docs/tune_consistency.md">Bounded 一致性</a>时，Milvus 可以容忍一定的滞后。一旦某个通道落后超过 <code translate="no">common.gracefulTime</code>，需要该通道的搜索就必须等待它跟上。这一等待可能超过请求截止时间。</p>
<p>如果已启用追踪，请在搜索 trace 中查找较长的 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/querynodev2/delegator/delegator.go#L1209-L1255"><code translate="no">Delegator-waitTSafe</code> span</a>。它会显示 QueryNode 等待该通道的 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L15-L19">安全时间戳</a> 达到读取所需点的时间。</p>
<ul>
<li><strong>为什么总是同一个 broker？</strong> 如果您的 Collection 只有一个分片，同一个 broker 可能反复出现，因为它负责对应的 Kafka 分区。仅凭 broker ID 无法判断故障发生在哪里。</li>
<li><strong>应该先看哪里？</strong> 检查在超时期间是否有其他消费者仍在读取同一分区。如果是，请从受影响的消费者的连接和主机入手。如果有多个消费者同时停滞，请检查 broker 和共享网络路径。</li>
<li><strong>单独追踪写入。</strong> 将应用程序的发送和重试与 Milvus Proxy 的传入请求和错误进行对比。如果写入中断开始得更早，或持续得比搜索失败更长，请同时调查两条时间线，再归因于同一原因。</li>
</ul>
<p>请检查部署中 <code translate="no">common.gracefulTime</code> 的值。它独立于请求超时，控制数据可滞后的程度。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L1098">Milvus 2.6.28</a> 和 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/configs/milvus.yaml#L1244">3.0.7</a> 将默认值从 5 秒提高到 60 秒。如果您的应用程序可以容忍较旧的结果，更大的窗口可以让搜索在短暂停滞期间继续运行。</p>
<h2 id="Scaling-Under-Load" class="common-anchor-header">负载下的扩展<button data-href="#Scaling-Under-Load" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-How-can-we-reduce-latency-spikes-when-removing-replicas" class="common-anchor-header">8. 如何在移除副本时减少延迟峰值？</h3><p>我们将每个副本放在各自的资源组中。在流量高峰前添加副本效果很好。但当我们调用 <code translate="no">load_collection()</code> 并传入更少的副本以在非高峰时段降低成本时，延迟会飙升，吞吐量会下降。</p>
<p>对于已加载的 Collection，请使用 <a href="https://milvus.io/docs/resource_group.md#A-good-practice-to-manage-cluster-scaling"><code translate="no">alter_collection_properties()</code></a> 同时更新副本数量和资源组。在本例中，改用此 API 解决了变慢问题。</p>
<p>您也可以 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/tests/integration/replicas/load/load_test.go#L525-L537">使用 <code translate="no">load_collection()</code> 减少副本数量</a>，但其行为因版本而异。在本文所用的 Milvus 3.0.7 上，以这种方式缩容可能会使 Collection 重新进入 <code translate="no">Loading</code> 状态。<strong>这两种方法都不保证稳定的延迟或吞吐量。</strong></p>
<p>在缩容前，请确认您计划保留的资源组能够服务每个分片。<a href="https://github.com/milvus-io/milvus/blob/v2.6.25/internal/coordinator/restful_replica.go#L61-L111">Milvus 2.6.25</a> 和 <a href="https://github.com/milvus-io/milvus/blob/v3.0.2/internal/coordinator/restful_replica.go#L59-L109">3.0.2</a> 增加了按资源组报告就绪状态的能力。在 MixCoord 上，调用 <code translate="no">GET /management/replica/loadconfig/compliance?output=per_resource_group</code>，并查看每个资源组是否为 <code translate="no">Ready</code>。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/coordinator/restful_replica.go#L206-L230">即使您的 Collection 的副本位于与预期不同的资源组中，一个资源组也可能显示为就绪</a>。</p>
<p>使用 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/milvus_client/milvus_client.py#L2709-L2728"><code translate="no">client.describe_replica(collection_name="products")</code></a> 检查当前部署情况。在预期的 QPS 和目标 p99 延迟下，对您计划保留的资源组进行负载测试。例如，要将副本从三个缩减到两个，请在 <code translate="no">rg_a</code> 和 <code translate="no">rg_b</code> 中各保留一个副本。</p>
<pre><code translate="no" class="language-python">client.<span class="hljs title function_">alter_collection_properties</span>(
    collection_name=<span class="hljs-string">"products"</span>,
    properties={
        <span class="hljs-string">"collection.replica.number"</span>: <span class="hljs-string">"2"</span>,
        <span class="hljs-string">"collection.resource_groups"</span>: <span class="hljs-string">"rg_a,rg_b"</span>,
    },
)
<button class="copy-code-btn"></button></code></pre>
<p>更改后，再次运行 <code translate="no">client.describe_replica(collection_name="products")</code>。确认两个副本的 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/client/types.py#L635-L637"><code translate="no">resource_group</code> 值</a>分别为 <code translate="no">rg_a</code> 和 <code translate="no">rg_b</code>。在移除 QueryNode 之前，请等待吞吐量和延迟稳定。</p>
<h2 id="Backup--Migration" class="common-anchor-header">备份 &amp; 迁移<button data-href="#Backup--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="9-My-backup-failed-with-segment--has-no-insert-logs-Did-I-lose-data" class="common-anchor-header">9. 我的备份失败，提示 <code translate="no">segment … has no insert logs</code>。我丢失数据了吗？</h3><p>我可以在 etcd 中看到该 segment，但在对象存储中找不到它的 insert logs。为什么 <code translate="no">milvus-backup check</code> 通过了，接下来我应该检查什么？</p>
<p><strong>仅凭此错误无法判断数据是否丢失。</strong> Milvus Backup 在<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L623-L635">预期某个 segment 有 insert logs，却找不到任何 insert logs</a> 时会抛出此错误。零级（L0）segment 保存删除记录。如果工具正确识别了这一点，缺少 insert logs 不会触发此错误。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/app/check.go#L127-L203"><code translate="no">milvus-backup check</code></a> 使用临时对象测试存储访问，并不会验证每个 segment 的文件。</p>
<p>首先，将源端点、bucket 和 <code translate="no">rootPath</code> 与正在运行的 Milvus 配置进行比较。请单独检查源 bucket，而不是备份目标。即使是有效的 bucket，前缀也可能错误。然后在 Birdwatcher 中运行 <code translate="no">show segment --segment=123456 --detail</code>，将示例 ID 替换为错误信息中的 ID。</p>
<ul>
<li><strong>如果 Birdwatcher 显示为 L0</strong>，请检查 Milvus Backup 是否<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L289-L301">收到了正确的 segment 级别</a>。级别缺失或不正确可能使其预期一个仅删除的 segment 包含 insert logs。</li>
<li><strong>如果它是活跃的常规 segment</strong>，请验证每个引用的对象是否存在，并且备份身份可以读取它。如果对象缺失，请保留元数据和存储版本历史。避免删除 etcd 条目或创建空文件。</li>
</ul>
<p>解决问题后，重新执行备份，并在隔离环境中恢复。检查已知主键、字段值，以及已删除的记录是否仍然保持删除状态。</p>
<h3 id="10-We-restored-250-million-vectors-Can-we-copy-just-the-rows-added-since-the-backup" class="common-anchor-header">10. 我们恢复了 2.5 亿条向量。能否只复制备份后新增的行？</h3><p>源端在我们的初始备份之后仍持续接受写入。我们能否只将这些更改应用到已恢复的 Collection，而无需删除它或再次执行完整恢复？</p>
<p><strong>Milvus Backup 无法只应用自 Milvus 2.6 binlog 备份以来的更改。</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109">Milvus 3.0 快照</a>同样只捕获单个时间点。</p>
<p>如果您有可靠记录，知道备份遗漏了哪些写入（包括恢复期间发生的写入），则可以保留已恢复的 Collection。</p>
<ul>
<li><strong>如果您知道哪些行是新增的</strong>，请从应用程序重放这些插入。保留原始主键，并防止重试时出现<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/insert-and-delete/insert-update-delete.md#L15">重复插入</a>。如果目标使用 AutoID，请先检查<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/collections/modify-collection.md#L423-L425">它是否接受源 ID</a>。如果已有行也发生了变化，请按原始顺序重放插入、upsert 和删除。</li>
<li><strong>如果您无法确定备份包含哪些写入</strong>，请新建一个备份。开始前暂停写入，并在切换期间保持暂停，除非您可以捕获后续更改。如果空间允许，<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L64-L80">以新名称恢复</a>，并在删除任何内容之前验证替代数据。</li>
<li><strong>对于持续复制</strong>，请在备份前规划 <a href="https://milvus.io/docs/milvus_cdc_overview.md">Milvus CDC</a>。使用包含<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L5-L17">所需复制元数据</a>的备份，并配置一个新的备用实例。保持 CDC 停止，直到<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L19-L27">辅助恢复</a>成功，然后从生成的检查点开始复制。在普通恢复后启用 CDC 不会自动填补早期的缺口。</li>
</ul>
<h3 id="11-Can-we-move-from-MinIO-to-Azure-Blob-Storage-without-another-full-restore" class="common-anchor-header">11. 我们能否在不再次完整恢复的情况下，从 MinIO 迁移到 Azure Blob Storage？</h3><p>恢复我们的数据需要很长时间。能否将对象从 MinIO 复制到 Azure，然后更改 Milvus 存储设置？</p>
<p><strong>我们建议避免复制正在使用的 MinIO bucket 并切换端点。</strong> 文件和集群元数据可能反映不同的时间点。在 Milvus 2.6 上，您可以复用有效的备份，但目标端仍然需要导入数据。</p>
<ul>
<li><strong>Binlog 备份（Milvus 2.6）。</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/transfer.md#L7-L19">Milvus Backup 传输指南</a>将 Azure 列为不支持流式传输。<strong>在 Azure 中暂存备份是未经验证的变通方案。</strong> 如果您要评估该方案，请将完整备份（包括其元数据）复制到目标 Azure 账户中的单独容器。使用您的确切版本和存储设置，在隔离环境中测试有代表性的恢复。在规划切换前，验证行数、已知记录和搜索结果。</li>
<li><strong>快照备份（Milvus 3.0）。</strong> 当备份和目标使用相同的存储服务时，默认恢复会<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L64-L72">复制文件并复用现有索引</a>。如果目标可以从其他服务读取快照，<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109"><code translate="no">--strategy=import_snap</code></a> 会重新导入这些行。它不会复用索引文件。添加 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_ddl_task.go#L415-L451"><code translate="no">--rebuild_index</code></a> 以根据备份元数据重建索引。对于 <code translate="no">import_snap</code>，请使用 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L519-L543">Milvus Backup v0.6.2</a> 或更高版本，并检查快照的数据 segments。运行 <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/datacoord/bulkimport/snapshot.go#L349-L363">Milvus 3.0.4–3.0.6</a> 的目标需要 Storage V3 数据 segments。对于 Storage V2 或 V2/V3 混合快照，请使用 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md#L149">Milvus 3.0.7 或更高版本</a>。</li>
</ul>
<p>对于较慢的 binlog 恢复，请分别测量文件传输、导入和索引构建的时间。在本例中，增加 DataNode 加快了恢复速度。如果导入正在等待 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L937-L938">DataNode 任务槽</a>，并且存储有剩余带宽，可以尝试这样做。</p><h2 id="Building-Milvus" class="common-anchor-header">构建 Milvus<button data-href="#Building-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="12-Why-is-my-local-Milvus-build-taking-days-and-using-so-much-disk-space" class="common-anchor-header">12. 为什么我的本地 Milvus 构建需要数天时间并占用这么多磁盘空间？</h3><p>我需要从源代码构建 Milvus。该构建已经占用了数十 GB 的磁盘空间，而 <code translate="no">make</code> 仍在处理依赖项。我需要所有这些包，还是可以跳过此步骤？</p>
<p><strong>在全新构建中保留依赖步骤。</strong> Conan 会选择你的构建所需的包。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/3rdparty_build.sh#L147-L162">Milvus 构建脚本</a> 在预构建二进制文件不可用的情况下，可以在本地编译包。这就是为什么即使在构建进行中，包数量也可以保持不变的原因。</p>
<ul>
<li><strong>检查哪些内容在增长。</strong> 分别测量从 Conan 缓存、C++ 构建输出、Go 模块缓存和构建器镜像下载的字节数。检查构建日志，看是否同一个下载在不断重试，或者编译器正在处理一个大型包。</li>
<li><strong>检查构建环境内的资源。</strong> 如果你在虚拟机或容器中构建，请检查其可用的 CPU 和内存。默认情况下，<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/core_build.sh#L19-L32">核心构建脚本</a> 使用检测到的 CPU 数量。如果单个任务在运行，但空闲核心和剩余内存较多，请逐步提高并行度。</li>
<li><strong>对于重复构建</strong>，请保留缓存。仅在所需的依赖项已安装且你确认它们仍然与构建匹配后，才使用 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/DEVELOPMENT.md#L211-L227"><code translate="no">make SKIP_3RDPARTY=1</code></a>。</li>
</ul>
<h2 id="See-you-in-2027" class="common-anchor-header">2027 年再见<button data-href="#See-you-in-2027" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>致 Milvus 社区的每一位成员，感谢你们在整个 2026 年中以各种方式做出的贡献，从提出问题、分享想法，到编写代码和互相帮助。</p>
<p>我们很感激能与你一起构建 Milvus。新年快乐！</p>
