---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: GPU 在向量搜索中是否总是比 CPU 更快？DGX Spark 上的 Milvus 基准测试
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  我们在 DGX Spark 上对 4 个 Milvus 索引进行了基准测试。CPU HNSW 在单查询延迟上胜出；GPU
  暴力搜索在精确搜索和批量处理上领先。以下是首先应该测试的内容。
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>如果您的 <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG 流水线</a> 已经在 GPU 上运行 embeddings 和 LLM 推理，那么向量搜索是否也应该在 GPU 上运行？</p>
<p>回答“是”感觉很自然，许多 Milvus 用户也确实这样尝试。但有些人随后感到意外：他们切换到 GPU 索引，仍然一次只发送一个查询，搜索却没有变快，有时甚至更慢。我们经常在 <a href="https://milvus.io/community">Milvus 社区</a> 听到一个类似的问题：“我们已经为 GPU 付了钱。GPU 索引的搜索速度会比 CPU 索引更快吗？”</p>
<p>为了回答这个问题，我们在 <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> 上对四个 Milvus 索引进行了基准测试，使用 100 万个 768 维向量，每个请求发送一个查询向量，或一次性发送 256 个。答案取决于您的查询如何到达，以及您使用哪个索引。</p>
<p>以下是我们针对每种工作负载建议首先测试的内容（NQ 是一个请求中的查询向量数量）：</p>
<ul>
<li><p><strong>每个请求一个查询，可以接受近似结果：从 <a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a> 开始。</strong> 它和 <a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> 的召回率都达到了约 99.3%，CPU HNSW 平均每个请求 6.6 毫秒，而 GPU CAGRA 为 7.9 毫秒。</p></li>
<li><p><strong>每个请求一个查询，需要精确结果：如果您有 GPU，从 <a href="https://milvus.io/docs/gpu-brute-force.md">GPU 暴力搜索</a> 开始。</strong> 它和 <a href="https://milvus.io/docs/flat.md">CPU FLAT</a> 都返回精确的 top K。GPU 暴力搜索平均每个请求 57.5 毫秒，而 CPU FLAT 为 102.5 毫秒。</p></li>
<li><p><strong>准备好一起提交的大批量查询（NQ = 256）：从 GPU 暴力搜索开始。</strong> 它以每秒约 4,495 个查询向量的速度返回精确结果，是四个索引中吞吐量最高的。如果近似结果也可以接受，可以对比 GPU CAGRA，它达到了每秒约 1,748 个查询向量。</p></li>
</ul>
<p>这引出了一个问题。在每个请求一个查询的情况下，为什么 CPU 在图索引上更快，而 GPU 在全扫描上更快？要解释这一点，我们需要看看每个索引比较哪些向量，以及这些比较中有哪些可以同时运行。我们先从原理讲起，然后带你回顾这三个结论背后的基准测试。</p>
<p>已经切换到 GPU 索引但没有看到加速？跳到 <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>如果 GPU 索引并不比 CPU 更快，该检查什么</strong></a>。</p><h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">为什么 CPU 有时比 GPU 更适合向量搜索<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">FLAT、IVF 和图索引如何决定工作方式</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">向量搜索</a>会找出与查询向量最相似的 K 个向量，即 top-K 结果。索引决定了要比较哪些向量以及如何比较；CPU 或 GPU 则负责执行这些比较。</p>
<p>FLAT 是暴力搜索。它将查询向量与 Collection 中的每个向量进行比较，然后保留 K 个最接近的向量。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figure 1: FLAT compares the query vector with every vector, then keeps the K closest" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>图 1：FLAT 将查询向量与每个向量进行比较，然后保留 K 个最接近的向量</span>
  </span>
</p>
<p>放大看 q 和 A 之间的单次比较。距离会逐维度计算并累加，因此即使是一次比较，也可以拆分为可并行执行的工作。</p>
<p>与整个 Collection 进行比较可能意味着大量的计算。<a href="https://milvus.io/docs/ivf-flat.md">IVF 索引</a>通过预先将相似向量分组到簇中来减少计算量。查询通常只搜索最近的几个簇，簇内部的比较仍然可以并行执行。</p>
<p>图索引（包括 HNSW（<a href="https://arxiv.org/abs/1603.09320">Malkov 和 Yashunin，2018</a>）和 CAGRA（<a href="https://arxiv.org/abs/2308.15136">Ootomo 等人，2024</a>））通过逐步跟踪连接进行搜索。每一轮会比较一组可能与查询接近的候选向量，然后决定下一步去哪里。一轮内的比较可以同时进行，但下一轮访问哪些向量取决于这一轮的结果。</p>
<p>因此，索引既决定了要检查哪些向量，也决定了其中有多少工作可以同时运行。</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">CPU 和 GPU 各自擅长什么</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="图 2：CPU 和 GPU 如何处理同一组向量比较" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>图 2：CPU 和 GPU 如何处理同一组向量比较</span>
  </span>
</p><p>CPU 的通用核心负责处理涉及决策的工作，例如根据上一轮的结果决定在图搜索中接下来访问哪些向量。GPU 则在许多计算单元上同时运行同类操作，例如为一组向量计算距离。</p>
<p>因此，单靠硬件并不能决定结果。CPU 上的 HNSW 只访问 Collection 的一部分，因此它可能胜过扫描每个向量的 GPU。<strong>索引决定有多少工作量；处理器决定这些工作如何完成。</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">批处理如何为 GPU 提供更多并行任务</h3><p>到目前为止，我们一次只看一个查询向量。这是知识库问答的模式：用户提出问题，系统执行一次搜索。其他工作负载已经拥有一个向量批次，例如在一夜之间为一组用户生成推荐。这些向量可以一起放入 <a href="https://milvus.io/docs/single-vector-search.md">一次搜索请求</a> 中发送给 Milvus。NQ 就是你在 <code translate="no">data</code> 中传入的向量数量：</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>图 3：当 NQ = 4 时，比较也可以跨查询并行运行。NQ 是一个请求中的查询向量数量。</span>
  </span>
</p>
<p>在批处理请求中，每个查询仍然查找自己的 Top K，但第二个查询不必等待第一个查询完成。该请求现在包含更多可以同时运行的距离计算。</p>
<p>CPU 和 GPU 都可以利用这种额外的并行性，但 GPU 拥有更多的计算单元。当一个查询无法让它们保持忙碌时，批次中的其他查询可以做到。这提出了一个假设：从单查询切换到批处理，GPU 吞吐量的提升幅度应大于 CPU 吞吐量。</p>
<p>批处理还将每个请求的启动和调度开销分摊到多个查询上。问题在于：如果查询逐个到达，等待后续查询填满一个批次会让最早的用户等待更长时间。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">我们如何运行基准测试<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">索引组合与召回率目标</h3><table>
<thead>
<tr><th>搜索类型</th><th>CPU 索引</th><th>GPU 索引</th><th>召回率目标</th></tr>
</thead>
<tbody>
<tr><td>精确（全扫描）</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>近似（图）</td><td>HNSW</td><td>GPU_CAGRA</td><td>99% 以上</td></tr>
</tbody>
</table>
<p>两种精确索引都会比较 Collection 中的每个向量。两种近似索引都搜索图，尽管 HNSW 和 CAGRA 使用不同的算法，因此我们在比较速度前要求两者都超过 99% 的召回率。每种索引都在两个批次大小下运行，NQ = 1 和 NQ = 256，两种大小使用相同的索引参数，并发度为 4。</p>
<h3 id="Test-environment" class="common-anchor-header">测试环境</h3><table>
<thead>
<tr><th>项目</th><th>配置</th></tr>
</thead>
<tbody>
<tr><td>硬件</td><td>NVIDIA DGX Spark (GB10)：20 核 Arm CPU，128 GB 统一内存</td></tr>
<tr><td>软件</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>数据</td><td>100 万个已索引向量，1,000 个查询向量；Cohere Embeddings，768 维 Float32</td></tr>
<tr><td>距离</td><td><a href="https://milvus.io/docs/metric.md">L2 距离</a>，所有向量均已归一化</td></tr>
<tr><td>搜索</td><td>Top K = 100，无过滤，仅 ID</td></tr>
<tr><td>请求</td><td>NQ = 1 或 256，并发度 = 4</td></tr>
<tr><td>资源限制</td><td>12-CPU 配额，32 GiB 容器内存，16 GiB Milvus GPU 内存池</td></tr>
</tbody>
</table>
<p>CPU 配额将 CPU 时间限制在相当于 12 个满载核心的水平；操作系统决定由哪些核心执行工作。DGX Spark 的 CPU 和 GPU 共享物理内存，GPU 内存池限制在 <a href="https://milvus.io/docs/configure_gpu.md">Milvus GPU 配置</a> 中设置。</p>
<h3 id="How-we-measured" class="common-anchor-header">我们如何测量</h3><ul>
<li><p><strong>运行。</strong>每种配置先进行预热，然后运行三轮计时测试。每轮至少持续 60 秒，并完成至少 30 个成功请求，循环使用同一组查询向量。</p></li>
<li><p><strong>Recall@100。</strong>与计时测试分开测量：对于 1,000 个查询向量中的每一个，我们统计其精确的前 100 个结果中有多少被返回，然后取平均值。</p></li>
<li><p><strong>吞吐量（QPS）。</strong>每秒处理的查询向量数。一个完成处理的 256 条查询批次计为 256。</p></li>
<li><p><strong>延迟。</strong>从客户端调用搜索 API 到接收并处理完整结果的时间，客户端位于同一台机器上。当 NQ = 256 时，这是整个批次的时间。</p></li>
</ul>
<p>所有四种索引都使用相同的数据、资源限制和客户端程序。</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">基准测试结果：CPU 与 GPU 的吞吐量和延迟<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>图 4 和图 5 显示了三轮测试的平均吞吐量。误差线标出了最低和最高的轮次。</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">精确搜索：GPU 暴力搜索在两种批次大小下都更快</h3><p>CPU FLAT 和 GPU 暴力搜索都为全部 1,000 个查询向量返回了精确的前 100 个结果，召回率达到 100%。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>图 4：每秒查询向量数，CPU FLAT 与 GPU 暴力搜索对比，NQ = 1 和 NQ = 256</span>
  </span>
</p>
<p>GPU 暴力搜索在单查询时已经更快（69.4 对 39.0 QPS），而在批量查询时差距急剧扩大（4,495.1 对 66.0 QPS）。在 NQ = 256 时，运行日志显示 CPU FLAT 几乎用尽了容器的全部 CPU 配额，测试期间触发了 CPU 限流。</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">图搜索：CPU HNSW 胜出单查询，GPU CAGRA 胜出批量查询</h3><p>CPU HNSW 在两种批次大小下均达到 99.255% 的召回率，GPU CAGRA 约为 99.28%。召回率如此接近，比较它们的吞吐量是公平的。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>图 5：每秒查询向量数，CPU HNSW 与 GPU CAGRA 对比，NQ = 1 和 NQ = 256</span>
  </span>
</p>
<p>CPU HNSW 在单查询时更快（598.4 对 499.1 QPS），而 GPU CAGRA 在 256 批量时更快（1,748.2 对 905.8 QPS）。尽管如此，在 NQ = 256 时，GPU 暴力搜索每秒处理约 4,495 个查询向量，远高于 GPU CAGRA 的 1,748。</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">请求延迟：每个请求需要多长时间</h3><p>批量处理提高了吞吐量。但对于等待结果的用户来说，一个请求需要多长时间？</p>
<p><strong>平均请求延迟（毫秒），取三轮测试的平均值</strong></p>
<table>
<thead>
<tr><th>索引</th><th>NQ = 1</th><th>NQ = 256（整个批次）</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPU 暴力搜索</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>如果在线服务必须先将请求收集成批次，用户还需要等待批次填满，这些时间都额外叠加在上述时间之上。</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">结果的含义<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>从 NQ = 1 到 NQ = 256，GPU 吞吐量的增长在两对对比中都超过了 CPU 吞吐量，与假设预测一致。</p>
<p>单查询的性能取决于索引。即使只有一个查询向量，全量扫描也需要进行百万次向量比较，这为 GPU 提供了足够的并行工作量来发挥优势。而使用图索引时，每一轮只交给 GPU 一小批比较任务，然后进入下一步，因此 CPU HNSW 在单查询时更快。</p>
<p>在这台 DGX Spark 上，Milvus 容器可以使用相当于 12 个满载核心的 CPU 时间。在这样的预算下，GPU 暴力搜索在 NQ = 256 时提供了约为 CPU FLAT 68.1 倍的吞吐量。</p><p>为什么在批量查询时，暴力搜索（Brute Force）在同一块 GPU 上击败了 CAGRA？暴力搜索会一遍又一遍地重复相同的距离计算。一旦加载了一块数据集向量，批次中的每个查询都可以使用它。CAGRA 计算的距离更少，但每一步都要从图中读取相邻向量，然后筛选后续候选。在这个 100 万向量的测试中，这种开销超过了减少距离计算带来的节省。暴力搜索的工作量会随 Collection 规模的增大而增长，所以不要假设在更大规模下会得到相同的结果。</p>
<p>关于适用范围的一点说明：这些是在桌面级 GB10 上以 4 并发进行的端到端 Milvus 请求时间。在云 GPU（NVIDIA T4 和 A10G）上，<a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">早期的 Milvus 测试</a>发现即使批次大小为 1，CAGRA 也领先，因此请在自己的硬件和流量上进行测试。</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">如何在 Milvus 中选择 CPU 与 GPU 索引<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">让索引匹配你的查询模式</h3><p>对于单个查询，从一个问题开始：如果结果中缺失了 10 个最近向量中的一个，你的应用能接受吗？如果不能，你需要精确搜索。</p>
<ol>
<li><p><strong>单个查询，近似结果可接受。</strong>示例：知识库问答，每个用户问题触发一次搜索。从 CPU HNSW 开始，检查它在高峰期流量下是否能及时返回足够多的相关文档。它还能让 GPU 腾出来用于 Embeddings 和 LLM 推理。</p></li>
<li><p><strong>单个查询，需要精确结果。</strong>示例：按向量距离找到与查询最接近的 10 张图片，且不能有遗漏。如果你有 GPU，从 GPU 暴力搜索开始，并以 CPU FLAT 作为基线。</p></li>
<li><p><strong>大批量查询。</strong>示例：夜间批量生成推荐候选集，所有查询向量都已就绪。从 GPU 暴力搜索开始。在这个 100 万向量的测试中，它在四种索引中返回了精确结果，且吞吐量最高。如果近似结果可接受，再对比 GPU CAGRA。</p></li>
</ol>
<table>
<thead>
<tr><th>查询模式</th><th>优先测试的索引</th></tr>
</thead>
<tbody>
<tr><td>单个查询，近似可接受</td><td>CPU HNSW</td></tr>
<tr><td>单个查询，需要精确结果</td><td>GPU 暴力搜索（基线：CPU FLAT）</td></tr>
<tr><td>大批量查询</td><td>GPU 暴力搜索（如果近似可接受，也测试 GPU CAGRA）</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">估算内存和 GPU 内存</h3><p>从原始向量开始。100 万个 768 维 Float32 向量，每个维度 4 字节，大约占用 3.07 GB。然后为索引结构、临时查询内存和 Milvus 本身留出空间；不要仅根据原始向量来规划机器规格。对于 GPU 索引，<a href="https://milvus.io/docs/gpu_index.md">Milvus 文档</a>指出 GPU_CAGRA 大约是原始数据的 1.8 倍，GPU_BRUTE_FORCE 大约与原始数据大小相当。</p>
<p>在 DGX Spark 上，CPU 和 GPU 使用同一块物理内存。如果使用独立 GPU，则需要单独规划其内存。</p>
<p>如果同一块 GPU 还运行你的 Embedding 模型或 LLM，请将模型和搜索放在一起测试，因为它们共享计算和内存。如果你已经拥有 GPU，值得一试，但要以整个应用响应是否更快来判断。本次基准测试未覆盖模型和搜索同时运行的情况。</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">在自己的工作负载上验证</h3><p>一旦你筛选出候选索引并确认内存充足，就可以用自己的数据和请求进行测试：</p>
<ul>
<li><p><strong>召回率。</strong>使用你的真实查询向量、top K 和<a href="https://milvus.io/docs/filtered-search.md">过滤条件</a>，检查结果是否满足要求。</p></li>
<li><p><strong>延迟和吞吐量。</strong>对于单个查询，关注高峰期的等待时间和请求成功率。对于批量任务，还要关注整个批次的耗时和每秒查询向量数。如果你的服务会批量处理请求，请把填充一个批次所花费的时间也计算在内。</p></li>
<li><p><strong>成本。</strong>如果 CPU 和 GPU 都能满足你的要求，请在你预期的流量下比较总成本。</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">如果 GPU 索引并不比 CPU 更快，应该检查什么<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你从 HNSW 切换到了 GPU 索引，但单查询搜索并没有变快，那么你看到的现象与这个基准测试所展示的规律一致。当每个请求只包含一个查询向量，且同时只有少量请求在途时，图搜索无法为 GPU 提供足够的并行任务。<a href="https://milvus.io/docs/gpu_index.md">Milvus GPU 索引文档</a>也说明了同样的情况：与 CPU 索引相比，GPU 索引并不一定能降低延迟；GPU 要达到峰值吞吐量，需要较高的请求压力或较多的查询向量。</p>
<p>在调整索引参数之前，请检查以下四个方面：</p>
<ol>
<li><p><strong>你能批量发送查询向量吗？</strong> 如果你的查询是同时准备好的（例如在离线任务或评估运行中），可以在一次 <code translate="no">search</code> 调用中一并传入。在此测试中，将 NQ 从 1 提高到 256 后，GPU CAGRA 的吞吐量提升了约 3.5 倍，GPU 暴力搜索的吞吐量提升了约 65 倍。</p></li>
<li><p><strong>同一时刻有多少请求在途？</strong> 并发请求同样能为 GPU 提供更多任务。我们在测试中将并发度保持在 4。如果你的生产流量远高于此，请在做出决定之前先在该负载下进行基准测试。</p></li>
<li><p><strong>你需要精确结果吗？</strong> 如果需要，即使一次只有一个查询，GPU 也能发挥作用。GPU 暴力搜索对单条精确查询的响应时间为 57.5 毫秒，而 CPU FLAT 为 102.5 毫秒。</p></li>
<li><p><strong>如果以上情况都不适用，请使用 CPU HNSW 提供服务，并将 GPU 用于其他场景。</strong> GPU 可以运行你的 Embedding 模型或 LLM，也可以构建索引：Milvus 可以通过其 <code translate="no">adapt_for_cpu</code> 选项<a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">在 GPU 上构建 GPU_CAGRA 索引，并在 CPU 上提供搜索服务</a>。我们这次没有测试该模式。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">结论<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们在单个 DGX Spark 上对 Milvus 的两种 GPU 索引（GPU_BRUTE_FORCE 和 GPU_CAGRA）与其对应的 CPU 索引进行了基础对比测试。GPU 能否胜出，取决于每个请求携带的查询向量数量以及所选的索引：在单条近似查询上，CPU HNSW 的响应速度最快；而在 100 万向量规模下，GPU 暴力搜索在精确搜索和批量吞吐方面处于领先地位。</p>
<p>Milvus 还提供 <a href="https://milvus.io/docs/gpu-ivf-flat.md">GPU_IVF_FLAT 索引</a> 和 <a href="https://milvus.io/docs/gpu-ivf-pq.md">GPU_IVF_PQ 索引</a>，每种索引都有自己的权衡取舍。数据规模、NQ、并发度和召回率目标的变化太大，一篇文章难以覆盖所有情况。在过去的七年里，我们帮助许多团队在生产环境中运行 Milvus。如果你有特定的工作负载或问题，欢迎随时与我们交流。</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">在你自己的数据上比较 CPU 与 GPU 索引<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">运行 Milvus 的 GPU 版本</a>。与本次基准测试一样，它同时支持 CPU 和 GPU 索引，因此你可以在相同的环境中使用自己的查询测试 HNSW、FLAT、GPU_CAGRA 和 GPU_BRUTE_FORCE 索引。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社区</a>，向其他开发者提问并交流基准测试心得。</p></li>
<li><p><a href="https://milvus.io/office-hours">预约一次免费的 Milvus Office Hours 时段</a>，与我们的工程师一起分析你的工作负载。</p></li>
</ul>
