---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: Milvus 中的 SVS：重塑召回率–内存–速度的权衡
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  采用 LeanVec 压缩的 SVS Vamana 在 95% 召回率下，QPS 与延迟均优于 HNSW SQ8，并能继续攀升至 98% 和 99%
  召回率——而 HNSW SQ8 在此区间已无法支撑；它比 HNSW FP16 更快达到这一水平，同时内存占用得到有效控制，让您在大规模场景下账单依旧可控。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>更新（2026 年 12 月）：</strong> SVS 现在在 Milvus v3.0.7+ 的 x86-64 镜像中默认启用。参见下文“启用 SVS”。</p>
</blockquote>
<p>每个生产级向量索引在搜索时都面临同样的权衡：<strong>高召回率、小内存占用和快速查询</strong>——你很少能同时三者兼得。提升召回率，通常需要付出代价：要么增加内存（放弃压缩），要么增加延迟（扩大搜索窗口直到吞吐量崩溃）。而且这还只是搜索阶段——构建索引本身也有成本，对于图索引尤其如此。Milvus 的 <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本优化指南</a> 明确地阐述了这一权衡：对于成本敏感的工作负载，它推荐 <code translate="no">IVF_SQ8</code>，因为其可节省约 4 倍内存；并将 HNSW 标记为内存占用高的选择，只有在“延迟比成本更重要”时才会采用。</p>
<p>但许多生产工作负载<em>确实</em>需要 HNSW 级别的速度和召回率——RAG 流水线、智能体检索和推荐系统都对 top-k 中缺失的内容很敏感，并且越来越希望将召回率提升到量化 HNSW 轻松达到的约 95% 以上。缓解 HNSW 内存成本压力的常用方法是标量量化：基于 <a href="https://github.com/facebookresearch/faiss">Faiss</a> 的 <code translate="no">HNSW_SQ</code> 配合 <code translate="no">SQ8</code>，将每个维度量化为 8 位，让你以远低于全精度内存的成本获得快速、约 95% 召回率的搜索。这是大多数团队采用的务实高性能基线——而一旦你需要超过 95% 的召回率，这条基线就开始失效。</p>
<p><strong>SVS Vamana</strong> 是 Milvus 中基于 Intel 的 <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search（SVS）</a> 库构建的新索引，它改变了这一权衡逻辑。启用 <strong>LeanVec</strong> 压缩后——我们称之为 <strong>SVS LeanVec</strong>——其召回率-QPS 曲线在整个运行范围内均高于 HNSW SQ8 和 HNSW FP16：在任意给定召回率下，吞吐量更高，延迟更低，而且随着召回率要求提高，领先优势还会扩大，同时完全避开了 FP16 的内存成本。它 <strong>显著改变了</strong>大多数团队视为固定的召回率/内存/性能权衡。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10：SVS LeanVec 在整个召回率范围内，在吞吐量（左，越高越好）和延迟（右，越低越好）方面均处于领先地位。</em></p><p>这篇博文将带你了解 SVS Vamana 和 LeanVec 的实际工作原理，说明为什么内存是决定你账单的核心因素，然后展示四个数据集上在生产环境中真正重要的指标数据：<strong>每秒查询数、P99 延迟、加载时间、内存占用，以及将这些指标串联在一起的关键指标——每 GB 吞吐量。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">为什么这种权衡本质上是一个成本问题<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>召回率、内存和速度</strong>之所以相互纠缠，归根结底是成本问题。对于内存型向量索引来说，内存就是账单的去向——同一份<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本优化指南</a>指出，你 <strong>85–90%</strong> 的开支都花在这里，因为让向量及其图结构常驻内存正是搜索快速的原因。因此，可用的杠杆很简单：</p>
<ul>
<li><strong>加大压缩力度</strong> → 成本更低，但除非扩大搜索范围，否则召回率会下降。</li>
<li><strong>扩大搜索范围</strong> → 召回率得以恢复，但延迟和单次查询成本会攀升。</li>
<li><strong>以全精度存储</strong> → 召回率容易实现，但内存——以及账单——会急剧膨胀。</li>
</ul>
<p>在 95% 召回率时，你可以借助 HNSW SQ8 摆脱这种困境。超过 95% 之后，量化的 HNSW 会迫使你回到全精度存储或大得不切实际的搜索范围。SVS LeanVec 以非常激进的方式压缩<em>你要遍历的内容</em>，同时让<em>用于重新排序的内容</em>保持足够高的保真度来恢复准确性——而且它全程使用量化向量，从不保留全精度副本。下面来看看它是如何做到的。</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">什么是 SVS Vamana？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana 基于 <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana 图</strong></a> —— 也就是 <a href="https://milvus.io/docs/diskann.md">DiskANN</a> 背后的同一种内存近邻图，经过剪枝后，搜索可以通过少数几次长距离跳跃“跳”向查询，而不是逐邻居爬行。仅凭这一点，它就已经是一个可靠的图索引。而它之所以对内存受限的生产环境极具吸引力，是因为在其之上叠加的压缩技术：<strong>LeanVec</strong>。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec：降维<em>与</em>量化，同时进行</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> 同时以两种方式压缩向量：</p>
<ul>
<li><strong>降维。</strong>每个向量都会经过线性投影，将维度缩小到原始维度的一个比例 —— 二分之一、四分之一、六分之一，随你配置。Vamana 图是在这个降维后的<strong>主</strong>表示上构建和搜索的，因此遍历过程中的大多数距离计算都发生在更小的空间中。</li>
<li><strong>量化。</strong>降维后的主向量和全维度的<strong>次级</strong>副本都会通过<a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局部自适应向量量化）进行压缩 —— 通常，负责遍历期间主要计算量的主结构每维度使用 <strong>4 位</strong>，而用于对最终候选进行重排序并恢复因降维而损失的精度的次级结构每维度使用 <strong>8 位</strong>。请注意，次级副本是<em>全维度但仍然量化</em>的 —— LeanVec 从不保留 float32 全精度副本。那个每维度 8 位的次级副本已经比原始 float32 embedding 小约 4 倍；它只是相对于被激进压缩的主副本而言是“高保真”，并非全精度。</li>
</ul><p>以下是核心直觉，也是下面每个数字背后的机制。SQ8 将每个维度压缩到 8 位，但在每一跳中仍然搜索<em>全维度</em>向量。LeanVec 在每一跳中搜索一个<em>更小、更低维度</em>的向量，并针对全维度（但仍是 8 位）的第二份副本对少量幸存的候选集进行重新排序。热路径上通过内存的数据更少，而且即使是重新排序过程也从不接触全精度向量——这就是它同时更快、更小，<em>并且</em>在召回率曲线上表现优异的原因。</p>
<p>默认情况下，LeanVec 使用<strong>分布外（OOD）</strong>模式，该模式学习<em>两个</em>投影——一个用于基础向量，一个用于查询——而不是更简单的分布内（ID）构建所使用的单一共享投影。当查询和索引向量遵循不同分布时（跨模态文本到图像是典型场景），这种额外的灵活性尤为突出，而且在分布内场景下也有帮助。OOD 会额外消耗一些构建时间，因此当构建速度更为重要时，你可以切换到 ID 构建；我们对两者都进行了基准测试。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre><h2 id="Trying-It-in-Milvus" class="common-anchor-header">在 Milvus 中试用<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>这就是其机制——下面介绍如何将其付诸实践。创建索引看起来与任何其他 Milvus 索引一样：</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>在搜索时，<code translate="no">search_window_size</code> 控制召回率与延迟之间的权衡，其方式与 HNSW 中的 <code translate="no">ef</code> 完全相同。此外，<code translate="no">search_buffer_capacity</code> 必须至少为 <code translate="no">search_window_size</code>。</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>请参阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 索引文档</a> 以获取完整参数参考 — 图构建调优、OOD 以及其他存储类型（FP32、FP16、SQ8 用于未压缩的 SVS Vamana；LVQ4x0/LVQ4x4/LVQ4x8 用于不进行降维的 LVQ 量化）。</p><p><strong>启用 SVS。</strong>从 Milvus v3.0.7 开始，SVS 在面向 Linux x86-64 的官方 Milvus 镜像中默认启用（例如 <code translate="no">milvusdb/milvus:v3.0.7</code>）。只需拉取镜像并按照上面的方式创建索引即可。SVS 不包含在 ARM64 镜像中。在更早的版本中，请使用 <code translate="no">make milvus USE_SVS=ON</code> 从源码构建 Milvus。</p>
<p><strong>选择存储类型。</strong><code translate="no">LeanVec4x8</code> 是一个很好的默认选择——降维加上 4 位/8 位 LVQ——这也是我们在这里进行基准测试的配置。在此基础上：</p>
<ul>
<li>想要<strong>更高的召回率/保真度</strong>（以一些内存为代价）？使用<em>不带</em>降维的 LVQ（<code translate="no">LVQ4x8</code>），或提高 LeanVec 维度（工厂字符串中的 <code translate="no">_N</code> 后缀）。</li>
<li>想要<strong>更小的体积</strong>（以一些召回率为代价）？可以更激进一些——使用更低的 LeanVec 维度、4 位次级量化（<code translate="no">LeanVec4x4</code>），或没有次级量化的 4 位 LVQ（<code translate="no">LVQ4x0</code>）。</li>
<li><strong>不使用 Intel？</strong>请使用 <code translate="no">FP16</code> 或 <code translate="no">SQ8</code>。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">测试设置<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们将 SVS LeanVec（<code translate="no">LeanVec4x8</code> 存储——4 位主量化、8 位次级量化——在多个搜索窗口大小下，分别测试了启用和未启用 OOD 的情况）与 Milvus 基于 Faiss 的 <code translate="no">HNSW_SQ</code> 索引进行了对比基准测试，后者采用 <code translate="no">FP16</code> 和 <code translate="no">SQ8</code> 两种标量量化存储模式，覆盖四种数据集/规模组合：</p>
<table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>维度</strong></th><th><strong>向量数</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table><p>对于每个数据集，我们遍历了每个索引的搜索参数在一系列召回率值上的变化——绘制出完整的召回率-QPS 曲线——在 <strong>k=10 和 k=100</strong> 下。我们测量了 <strong>索引加载时间</strong>、<strong>每秒查询数（QPS）</strong> 和 <strong>P99 延迟</strong>，在 100 个客户端线程的固定并发下。</p><p>我们使用 HNSW 的 <strong>16 位 FP16</strong> 模式作为重量级基线，而不是未压缩的 32 位 FP32。FP32 每个向量存储的字节数是 FP16 的两倍（≈ 2× FP16 的内存），却没有搜索吞吐量优势，召回率也基本相同，因此 FP16 是更强、更具成本竞争力的 HNSW 对比基线——SVS 相对于普通 FP32 HNSW 的内存优势只会更大。</p>
<p><strong>测试设置。</strong> SVS 构建使用了最大度为 64 的 Vamana 图（构建窗口为 200），LeanVec 维度为 256（Cohere、OpenAI）/ 512（Bioasq）；HNSW 使用 M=32（其基础层中每个节点最多有 <code translate="no">2M = 64</code> 个邻居）和 efConstruction=200——因此，最大度为 64 的 SVS 单层 Vamana 图与 HNSW 的基础层连接性相匹配。所有索引均使用 <strong>COSINE</strong> 度量。我们使用 <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> 运行了所有测试：Milvus 部署在 AWS <code translate="no">r8id.4xlarge</code> 服务器（16 个 vCPU、Intel Xeon 6、128 GiB 内存、950 GB NVMe SSD）上，由 <code translate="no">c8i.4xlarge</code> 客户端（16 个 vCPU、Intel Xeon 6）驱动。Milvus 3.0（预发布版，commit <code translate="no">67c0a23f5a</code>）。</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">完整的召回率–QPS 图景<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>引言中的图是 Cohere 数据集的结果；同样的模式在所有四个数据集和整个召回率范围内都成立。后面的表格和图形均为 k=10 的结果；我们还评估了 k=100，结论相同——SVS LeanVec 在整个召回率范围内都处于领先地位。SVS 的数据使用启用了 OOD 的 LeanVec。与构建更快的分布内（ID）变体相比，OOD 提高了查询吞吐量——在约 95% 召回率时优势较小，在更高的召回率目标下优势扩大（在跨模态数据上更大）——代价是更长的构建时间（参见加载时间）。无论采用哪种方式，整体对比结论都成立；此处的优势数据是在开启 OOD 的情况下得到的。从一个主流工作点开始——大约 95% 的召回率——此时 SVS LeanVec 在<strong>每个数据集</strong>上、在 QPS 和 P99 延迟<strong>这两个方面</strong>都已击败 HNSW SQ8（成本最低的 HNSW 配置）：</p><table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS 提升</strong></th><th><strong>延迟降低</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>所有召回率值均按 k=10、并发数=100 校准至 95%。</em></p>
<p><strong>主要发现：</strong></p>
<ul>
<li>与 HNSW SQ8 相比，在相同的 95% 召回率下，<strong>QPS 最高提升 ×1.84</strong>，<strong>P99 延迟最高降低 −38%</strong>。</li>
<li>增益在更高维度和更大规模的数据集（Bioasq 1024D、OpenAI 5M）上最为显著——而这恰恰是全维度向量在内存中搬移代价最沉重的场景，也正是 LeanVec 降维最能发挥价值的场景。</li>
<li>在本文所涉及的每个数据集上，SVS LeanVec 也<strong>超越了 HNSW FP16</strong>——尽管 FP16 以 16 位存储每个维度，且完全没有进行任何降维。</li>
</ul>
<p>但 95% 只是曲线上的一个点——<strong>当你要求更高的召回率时，SVS 的优势会进一步扩大。</strong>正如引言中的图所示，SVS LeanVec 的吞吐量随着召回率上升而平缓下降，而量化后的 HNSW SQ8 则断崖式下跌。Cohere-1M 的数据让这一差异变得具体：</p>
<table>
<thead>
<tr><th><strong>召回率目标</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table><p>SVS 的优势<strong>从 95% 召回率时的 ×1.4 增长到 98% 时的 ×1.9，以及 99% 时的 ×4.6。</strong>到 99% 时，HNSW SQ8 的吞吐量已骤降至其 95% 数值的大约<strong>五分之一</strong>，其 P99 延迟也超过了原来的<strong>四倍</strong>——它在量化向量上所需的搜索窗口就是如此之大——而 SVS LeanVec 的损失要小得多。</p><p>同样的模式在所有数据集上保持一致，而在更大、更高维度的数据集上则更加明显：<strong>在本文使用的搜索设置下，HNSW SQ8 的吞吐量在接近召回率范围顶端时急剧下降</strong>，在 OpenAI-500K、OpenAI-5M 和 Bioasq 上无法达到最高目标。OpenAI-5M 清楚地展示了这一点：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M)，k=10：SVS LeanVec 在整个召回率范围内在吞吐量（左）和延迟（右）上领先；HNSW SQ8 全程落后，HNSW FP16 仅在召回率最高时才缩小差距（下文将详细说明）。</em></p>
<p>这就使得 <strong>HNSW FP16</strong> 成为更高保真度的选择——但它承担了 HNSW 每维度 16 位的全部内存成本，而 SVS 即使在这种情况下也能与之匹敌甚至更胜一筹：</p>
<ul>
<li><strong>Cohere 1M，99%：</strong>SVS LeanVec 达到 7,252 QPS，而 FP16 为 4,873——<strong>QPS 领先 49%，P99 延迟降低 28%</strong>。</li>
<li><strong>OpenAI 500K，99%：</strong>SVS LeanVec 4,523 QPS / 35.95 ms P99，FP16 为 3,868 QPS / 42.14 ms——两者均领先。</li>
<li><strong>OpenAI 5M，99%：</strong>这是 FP16 胜出的唯一情况（1,186 QPS / 114.28 ms，对比 1,011 QPS / 131.44 ms）。我们使用的激进 6 倍维度缩减在此规模下需要较大的搜索窗口。SVS LeanVec 正是为此暴露了 LeanVec 维度——更温和的缩减（÷3 或 ÷4，而非 ÷6）会以部分内存换回速度，这也是我们在这里会首先调整的旋钮。</li>
</ul>
<p>我们特意指出这一例外：在 OpenAI-5M 上处于范围顶端时，FP16 略微领先——这是一个可调的 LeanVec 维度旋钮，而非根本性限制。在其他所有地方，在整个召回率范围内，<strong>SVS LeanVec 的曲线始终保持领先。</strong></p>
<p><strong>Bioasq 确实是一个困难的数据集：</strong>在此处使用的图最大度数下，没有任何索引能达到 0.99 召回率——即使是 HNSW FP16 也不行——但在其支持的整个范围内，SVS LeanVec 在吞吐量上仍然领先，并超过了 HNSW SQ8 的召回范围。</p>
<p>这些数字是整个 SVS LeanVec 技术栈的端到端结果——包括 Vamana 图、LeanVec 维度缩减，以及内置的基于 LVQ 量化的精炼机制，并且是在针对 x86 调优的实现中——并非试图隔离每个部分的贡献。实践中重要的是综合效果，而这些数字反映的正是这一点。</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCO 概览：每 GiB 的内存与吞吐量<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>速度只是故事的一半；另一半是保持该速度在线运行所需的成本——正如我们在前面提到的，内存是其中最大的开支。粗略的每向量占用空间很容易推算（在维度 <em>d</em> 下）：HNSW FP16 存储约 2·<em>d</em> 字节，HNSW SQ8 约 <em>d</em> 字节，而 <code translate="no">LeanVec4x8</code> 约 <em>d</em>/4 + <em>d</em> 字节——因此 SVS 应该远低于 FP16，并接近 SQ8。除此之外，每个图索引都存储每节点的邻居列表（约等于出度 × 4 字节/节点——Vamana 度数，或 HNSW 的 2·M）：这是一个与维度无关的成本，在低 <em>d</em> 时影响更大，在高维度且 M 适中时会逐渐减弱。</p>
<p>以下是我们实际测量的内容：<strong>服务查询时已加载索引的常驻内存</strong>——这个数字决定了你在 Milvus 中的持续成本，因为它是每个 QueryNode 在 RAM 中持有的内存量，决定每个节点能容纳多少向量，并且会随着你加载的每个副本而倍增。</p>
<table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS 对比 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>已加载并在 QueryNode 上提供服务的向量索引的常驻内存（Milvus 报告的</em> <code translate="no">_vector_index_</code> <em>指标），在基准测试主机上测量。SVS 配置：</em> <code translate="no">_LeanVec4x8_</code><em>，LeanVec 维度 = 256（Cohere / OpenAI），Bioasq 为 512。</em></p>
<p>关于瞬时占用的一点说明：将索引加载到 QueryNode 时，在数据段被载入内存的短暂过程中，所需内存会超过其常驻占用——但这种开销在三种索引中是按比例相似的，因此排名不会改变：SVS LeanVec 在加载过程中的峰值仍远低于 HNSW FP16，与其稳态占用优势保持一致。</p><p>在每一个数据集上，<strong>SVS LeanVec 的服务内存占用为 HNSW FP16 的 57–68%</strong> —— 同时在每个召回率水平上匹配或超越 FP16 的吞吐量 —— 并且与 HNSW SQ8（最便宜的选项）处于相同的低内存区间（约为其 10–20%）。这正是关键所在：接近 SQ8 的内存占用，却拥有 FP16 级别或更优的速度。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">每 GiB 吞吐量：速度与成本的交汇点</h3><p>将吞吐量除以该内存占用，便能最清楚地看出它实际带来的价值：<strong>每 GiB 索引的每秒查询数</strong> —— 也就是每 GiB 内存能换来多少吞吐量。数值越高，成本越低。以下是在 99% 召回率下的数据，此时内存与速度的影响相互叠加：</p>
<table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS 对比 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>低于 99% 即停滞</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>低于 99% 即停滞</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (99% 召回率、并发 100 时的 QPS) ÷ (以 GiB 为单位的索引常驻内存)。Bioasq 在此省略 —— 没有任何索引能在其上达到 99% 召回率（见上文注释）。SQ8 在两个 OpenAI 数据集上均低于 99% 即停滞。</em></p>
<p><strong>在 99% 召回率下，SVS LeanVec 每 GiB 的每秒查询数比 HNSW FP16 高出 1.5–2.3 倍。</strong> 这一指标并非因为计算方式而对 SVS 有利，而是因为 SVS 是这里唯一一个在高召回率下同时具备 <em>快</em>（分子）和 <em>小</em>（分母）优势的索引 —— FP16 速度快但内存消耗大；SQ8 体积小但在大多数数据集上无法达到 99% 召回率。最清晰的例证是 OpenAI-5M：尽管 FP16 在那里的原始 QPS 略 <em>高</em>（1,186 对 1,011），SVS 每 GiB 吞吐量仍高出约 1.5 倍，因为它以 9.0 GiB 而不是 15.6 GiB 的内存完成了同样的任务。</p><h2 id="Load-Time" class="common-anchor-header">加载时间<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>另一个实际的维度：<strong>构建和加载时间。</strong>由于 LeanVec 构建的结构更小、更紧凑，SVS LeanVec 的加载速度也比 HNSW 更快——其可选的 OOD 模式允许您用部分构建速度换取更好的查询性能，因此我们对两种设置都进行了测试。有关在查询吞吐量不太关键时禁用 OOD 模式以加快构建性能的详细信息，请参阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文档</a>。</p>
<table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（无 OOD）</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 秒</td><td>740 秒</td><td><strong>521 秒</strong>（×0.70）</td><td>716 秒（×0.97）</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 秒</td><td>831 秒</td><td><strong>620 秒</strong>（×0.78）</td><td>1,532 秒（×1.94）</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 秒</td><td>621 秒</td><td><strong>390 秒</strong>（×0.63）</td><td>658 秒（×1.06）</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 秒</td><td>7,650 秒</td><td><strong>3,811 秒</strong>（×0.61）</td><td>6,326 秒（×1.01）</td></tr>
</tbody>
</table>
<p><em>总构建/加载时间；× 值相对于 HNSW FP16。本文其他地方显示的查询结果均使用 OOD 构建。</em></p>
<p>两个明显的规律：</p>
<ul>
<li><strong>在关闭 OOD 的情况下，SVS LeanVec 在我们测试的所有数据集上的加载速度均比 HNSW 快 22–39%</strong>——这是构建更小、更低维、更积极量化的结构所带来的直接好处。</li>
<li><strong>在开启 OOD 的情况下，情况则较为复杂</strong>——从与 HNSW 大致持平（OpenAI-5M）到远超 HNSW（Bioasq 约为 HNSW FP16 构建时间的 1.9 倍）。OOD 会增加构建阶段的工作量，以优化表示从而提升查询速度——这是一种实际的权衡。</li>
</ul><p>最终结果是需要在两种 LeanVec 构建之间做出选择：<strong>LeanVec ID 的构建速度远快于 HNSW，并且在主流（约 95%）召回率下提供接近 OOD 的查询吞吐量</strong>，而<strong>OOD 则花费更多构建时间在查询方面进一步领先——在最高召回率目标下尤其如此。</strong>当构建时间很重要或召回率目标适中时，选择 ID；当您希望在较高召回率下获得最大查询吞吐量时，选择 OOD。</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">你到底应该使用哪种索引？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>你的情况</strong></th><th><strong>使用这个</strong></th><th><strong>原因</strong></th></tr>
</thead>
<tbody>
<tr><td>约 95% 召回率就足够，内存预算最紧张</td><td>SVS LeanVec <em>或</em> HNSW SQ8</td><td>两者都很节省；在相同召回率下，SVS 提供更高的 QPS 和更低的延迟，并让你有余地在后续提高召回率，而无需重新架构。</td></tr>
<tr><td>你需要 98–99% 的召回率</td><td>SVS LeanVec</td><td>HNSW SQ8 要么吞吐量骤降，要么根本无法校准到目标；SVS 依然保持高速并能达标。</td></tr>
<tr><td>你目前为了高召回率而使用 HNSW FP16</td><td>SVS LeanVec</td><td>以一小部分内存就能匹配或超越 FP16 的 QPS/延迟——这是我们数据中最明显的 TCO（总拥有成本）优势。</td></tr>
<tr><td>跨模态 / 分布偏移的查询</td><td>SVS LeanVec（OOD，默认）</td><td>OOD 将基向量和查询向量分开投影，当查询与已索引向量遵循不同分布时，其帮助最大。</td></tr>
<tr><td>构建速度最快，或召回率约 95%</td><td>SVS LeanVec 关闭 OOD（ID）</td><td>构建速度快于默认配置，在主流通用召回率下具有接近 OOD 的查询性能。</td></tr>
<tr><td>在超大规模（数百万级、高维度）下实现非常高的召回率</td><td>SVS LeanVec，调整 LeanVec 维度</td><td>更温和的降维会用一点内存换取吞吐量；这也是原始 FP16 仍能略有优势的唯一场景。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">总结<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>关于向量索引压缩，通常的说法是“用召回率或延迟换取更少内存——三者只能选其二。”SVS LeanVec 在我们测试的大多数工作负载中显著改变了这一局面：它在 95% 召回率下胜过 HNSW SQ8，并且当你向更高召回率推进时进一步拉大差距，而量化版 HNSW 的吞吐量在此时断崖式下跌——同时它比 HNSW FP16 更快，而内存占用接近低成本端，这决定了你能以多低的价格扩展到多大规模。</p>
<p>如果你目前正在使用 HNSW——无论是否量化——并且在意召回率，那么 SVS LeanVec 值得你在自己的数据上做一次并排对比测试。请查阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文档</a> 开始上手，并到 <a href="https://milvus.io/community">Milvus 社区</a> 告诉我们效果如何——你给我们的每一个基准测试我们都会认真阅读。</p>
<h2 id="Acknowledgements" class="common-anchor-header">致谢<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们要感谢 Intel 和 Zilliz 的每一位同仁，他们共同努力将 Intel SVS 库引入 Milvus。来自 Intel 的有：Andreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev 和 Yue Jiao；来自 Zilliz 的有：Li Liu、Alexandr Guzhva，以及整个 Knowhere 和 Milvus 团队，他们在 Knowhere 和 Milvus 中集成并验证了 SVS。</p>
