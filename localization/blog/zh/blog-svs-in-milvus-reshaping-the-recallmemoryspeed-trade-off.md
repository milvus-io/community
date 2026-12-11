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
  SVS Vamana 搭配 LeanVec 压缩在 95% 召回率下，QPS 和延迟均胜过 HNSW SQ8；并在 HNSW SQ8 败下阵来的 98% 和
  99% 召回率区间继续攀升，同时比 HNSW FP16 更快达标——且内存占用更小，让您在大规模场景下有效控制成本。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>每个生产环境中的向量索引在搜索时都面临同样的权衡：<strong>高召回率、小内存占用和快速查询</strong>——你很难同时三者兼得。提高召回率，通常要付出代价，要么是内存（你放弃压缩），要么是延迟（你把搜索窗口调大，直到吞吐量崩溃）。而这还仅仅是搜索阶段——构建索引本身就是一项成本，尤其是图索引。Milvus 的<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本优化指南</a>明确阐述了这一权衡：对于成本敏感的工作负载，它推荐 <code translate="no">IVF_SQ8</code>，因为其约 4 倍的内存节省；并将 HNSW 标记为内存消耗大的选择，只有在“延迟比成本更重要时”才应使用。</p>
<p>但很多生产工作负载<em>确实</em>需要 HNSW 级别的速度和召回率——RAG 流水线、Agentic 检索和推荐系统都对 top-k 中缺失的内容很敏感，并且越来越希望将召回率推高到量化 HNSW 能轻松提供的约 95% 以上。缓解 HNSW 内存成本的常见方法是标量量化：<code translate="no">HNSW_SQ</code>（基于 <a href="https://github.com/facebookresearch/faiss">Faiss</a>）配合 <code translate="no">SQ8</code> 将每个维度量化为 8 位，从而以全精度内存的一小部分获得快速、约 95% 召回率的搜索。这是大多数团队采用的高性能基线——但一旦你需要超过 95% 的召回率，它就开始失效。</p>
<p><strong>SVS Vamana</strong> 是 Milvus 中基于 Intel 的 <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search（SVS）</a> 库构建的新索引，它改变了这一权衡格局。启用 <strong>LeanVec</strong> 压缩后——我们称之为 <strong>SVS LeanVec</strong>——其召回率-QPS 曲线在整个运行范围内都位于 HNSW SQ8 和 HNSW FP16 之上——在任何给定召回率下都能提供更高吞吐量和更低延迟，而且随着召回率提高，领先优势还会扩大，同时内存成本远低于 FP16。它<strong>显著改变了</strong>大多数团队视为固定的召回率/内存/性能权衡。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M，k=10：在整个召回率范围内，SVS LeanVec 在吞吐量（左，越高越好）和延迟（右，越低越好）方面均领先。</em></p>
<p>本文将介绍 SVS Vamana 和 LeanVec 的实际工作原理，为什么内存是决定账单的关键因素，然后展示四个数据集在生产环境中重要指标上的数据：<strong>每秒查询数、P99 延迟、加载时间、内存占用，以及将所有这些联系在一起的每 GB 吞吐量。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">为什么这种权衡本质上是一个成本问题<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>召回率、内存和速度</strong>之所以纠缠在一起，是因为归根结底是成本问题。对于内存型向量索引，内存就是账单的去处——同一份<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">成本优化指南</a>指出，你 85–90% 的支出都花在这里，因为让向量及其图驻留在内存（RAM）中才能保证快速搜索。因此，可调的杠杆很简单：</p>
<ul>
<li><strong>加强压缩</strong> → 更便宜，但除非扩大搜索范围，否则召回率会下降。</li>
<li><strong>扩大搜索范围</strong> → 召回率回升，但延迟和每次查询成本上升。</li>
<li><strong>以全精度存储</strong> → 召回率容易保证，但内存——以及账单——会膨胀。</li>
</ul>
<p>在 95% 召回率时，你可以用 HNSW SQ8 摆脱这个困境。超过 95% 后，量化 HNSW 会迫使你回到全精度存储或不可行的过宽搜索。SVS LeanVec 对<em>遍历对象</em>进行非常激进的压缩，同时让<em>用于重排的对象</em>保持足够保真度以恢复精度——而且它全程使用量化向量，从不保留全精度副本。下面来看它是如何做到的。</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">什么是 SVS Vamana？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana 基于 <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana 图</strong></a>构建——也就是 <a href="https://milvus.io/docs/diskann.md">DiskANN</a> 背后的同一种内存近邻图，经过剪枝后，搜索可以通过几次长距离跳转“跳”向查询，而不是逐邻居爬行。仅凭这一点，它就是一个可靠的图索引。而让它对内存受限的生产环境极具吸引力的是叠加在其上的压缩：<strong>LeanVec</strong>。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec：降维<em>与</em>量化相结合</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> 同时通过两种方式压缩向量：</p>
<ul>
<li><strong>降维。</strong>每个向量通过线性投影降到原始维度的一小部分——一半、四分之一、六分之一，由你配置。Vamana 图是在这个降维后的<strong>主</strong>表示上构建和搜索的，因此遍历期间的大多数距离计算都在小得多的空间中进行。</li>
<li><strong>量化。</strong>降维后的主向量和全维度的<strong>次</strong>副本都使用 <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局部自适应向量量化）进行压缩——通常在遍历中承担主要计算的主结构每维度<strong>4 位</strong>，用于对最终候选进行重排并恢复因降维而损失的精度的次结构每维度<strong>8 位</strong>。注意，次副本是<em>全维度但仍被量化</em>的——LeanVec 从不保留 float32 全精度副本。每维度 8 位的次副本已经比原始 float32 embedding 小约 4 倍；它只是相对于被激进压缩的主表示而言“高保真”，并非全精度。</li>
</ul>
<p>下面是关键直觉，也是下方所有数字背后的机制。SQ8 将每个维度压缩到 8 位，但在<em>每一次跳转</em>中仍然搜索<em>全维度</em>向量。LeanVec 在每次跳转中搜索<em>小得多、维度更低</em>的向量，然后针对全维度（但仍为 8 位）的次副本对幸存的小候选集进行重排。热路径上流经内存的数据更少，而且即使重排阶段也从不接触全精度向量——这就是它同时更快、更小、<em>并且</em>在召回率曲线上更高的原因。</p>
<p>默认情况下，LeanVec 使用<strong>分布外（OOD）</strong>模式，学习<em>两个</em>投影——一个用于底库向量，一个用于查询——而不是更简单的分布内（ID）构建所使用的单一共享投影。当查询和已索引向量遵循不同分布时（跨模态文本到图像是典型场景），这种额外的灵活性会大放异彩，而且对分布内场景也有帮助。OOD 会多花一些构建时间，因此当构建速度更重要时，你可以切换到 ID 构建；我们对两者都进行了基准测试。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">在 Milvus 中试用<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以上就是其机制——下面介绍如何使用。创建索引的方式与任何其他 Milvus 索引相同：</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>在搜索时，<code translate="no">search_window_size</code> 控制召回率/延迟权衡，就像 <code translate="no">ef</code> 对 HNSW 的控制一样。此外，<code translate="no">search_buffer_capacity</code> 必须至少等于 <code translate="no">search_window_size</code>。</p>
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
<p>完整的参数参考请参阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 索引文档</a>——包括图构建调优、OOD，以及其他存储类型（未压缩 SVS Vamana 的 FP32、FP16、SQ8；无降维的 LVQ 量化使用 LVQ4x0/LVQ4x4/LVQ4x8）。</p>
<p><strong>启用 SVS。</strong>默认 Milvus 镜像未启用 SVS 支持，因此需要使用 <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> 从源码构建 Milvus 来进行尝试。</p>
<p><strong>选择存储类型。</strong><code translate="no">LeanVec4x8</code> 是一个不错的默认选项——降维加上 4 位/8 位 LVQ——也是我们这里进行基准测试的配置。在此基础上：</p>
<ul>
<li>想要 <strong>更高召回率 / 更高保真度</strong>（以一些内存为代价）？使用<em>不带</em>降维的 LVQ（<code translate="no">LVQ4x8</code>），或提高 LeanVec 维度（factory 字符串中的 <code translate="no">_N</code> 后缀）。</li>
<li>想要 <strong>更小的内存占用</strong>（以一些召回率为代价）？采取更激进的配置——更低的 LeanVec 维度、4 位 secondary（<code translate="no">LeanVec4x4</code>），或者没有 secondary 的 4 位 LVQ（<code translate="no">LVQ4x0</code>）。</li>
<li><strong>不是 Intel 平台？</strong>使用 <code translate="no">FP16</code> 或 <code translate="no">SQ8</code>。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">测试设置<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们在四种数据集/规模组合上，将 SVS LeanVec（<code translate="no">LeanVec4x8</code> 存储——4 位 primary，8 位 secondary——分别启用和不启用 OOD，并使用多种搜索窗口大小）与 Milvus 基于 Faiss 的 <code translate="no">HNSW_SQ</code> 索引的两种标量量化存储模式（<code translate="no">FP16</code> 和 <code translate="no">SQ8</code>）进行了对比基准测试：</p><table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>维度</strong></th><th><strong>向量</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>对于每个数据集，我们在不同的召回率取值范围内扫描了每个索引的搜索参数——绘制了完整的召回率-QPS 曲线——分别在 <strong>k=10 和 k=100</strong> 下。我们测量了 <strong>索引加载时间</strong>、<strong>每秒查询数（QPS）</strong>和 <strong>P99 延迟</strong>，固定并发为 100 个客户端线程。</p>
<p>我们使用 HNSW 的 <strong>16 位 FP16</strong> 模式作为高资源占用基线，而不是未压缩的 32 位 FP32。FP32 每个向量存储的字节数是 FP16 的两倍（≈2× FP16 的内存），但搜索吞吐量没有任何提升，召回率也基本一致，因此 FP16 是更强、更具成本竞争力的 HNSW 对比对象——SVS 相对于普通 FP32 HNSW 的内存优势只会更大。</p>
<p><strong>设置详情。</strong> SVS 构建使用了最大度为 64 的 Vamana 图（构建窗口 200），LeanVec 维度为 256（Cohere、OpenAI）/ 512（Bioasq）；HNSW 使用 M=32（其基础层每个节点最多 <code translate="no">2M = 64</code> 个邻居）和 efConstruction=200——因此 SVS 的最大度为 64 的单层 Vamana 图与 HNSW 的基础层连接性相匹配。所有索引均使用 <strong>COSINE</strong> 度量。我们使用 <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> 运行了全部测试：Milvus 部署在 AWS <code translate="no">r8id.4xlarge</code> 服务器上（16 个 vCPU，Intel Xeon 6，128 GiB RAM，950 GB NVMe SSD），由 <code translate="no">c8i.4xlarge</code> 客户端（16 个 vCPU，Intel Xeon 6）驱动。Milvus 3.0（预发布版，commit <code translate="no">67c0a23f5a</code>）。</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">完整的召回率–QPS 图景<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>引言中的图是 Cohere 数据集；同样的模式在全部四个数据集和整个召回率范围内都成立。后续的表格和图片均为 k=10 的结果；我们还评估了 k=100，结果讲述的是同样的故事——SVS LeanVec 在整个召回率范围内都处于领先地位。SVS 的数字使用的是开启 OOD 的 LeanVec。OOD 相比构建更快的分布内（ID）变体可以提升查询吞吐量——在约 95% 召回率时有一点优势，并且在更高目标时扩大（在跨模态数据上更大）——代价是额外的构建时间（参见“加载时间”）。无论哪种方式，整体对比都成立；这里的差距是在开启 OOD 的情况下得到的。从一个主流运行点开始——约 95% 召回率——此时 SVS LeanVec 已经在<strong>每个数据集</strong>上、在<strong>QPS 和 P99 延迟这两个方面</strong>都击败了最便宜的 HNSW 配置 HNSW SQ8：</p>
<table>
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
<p><em>所有召回率值均校准为 k=10 时的 95%；并发数 = 100。</em></p>
<p><strong>关键发现：</strong></p>
<ul>
<li>相比 HNSW SQ8，在相同的 95% 召回率下，<strong>QPS 最高提升 ×1.84</strong>，<strong>P99 延迟最高降低 −38%</strong>。</li>
<li>增益在高维和大规模数据集（Bioasq 1024D、OpenAI 5M）上最为显著——这正是全维度向量在内存中移动代价最高的场景，也是 LeanVec 降维收益最大的场景。</li>
<li>SVS LeanVec 在这里的每个数据集上也<strong>超过了 HNSW FP16</strong>——尽管 FP16 以 16 位存储每个维度，完全没有降维。</li>
</ul>
<p>但 95% 只是曲线上的一个点——而且<strong>随着你对召回率的要求更高，SVS 的优势会进一步扩大</strong>。正如引言中的图所示，SVS LeanVec 的吞吐量随着召回率上升而平缓下降，而量化后的 HNSW SQ8 则是断崖式下跌。Cohere-1M 的数据让这种分化变得具体：</p>
<table>
<thead>
<tr><th><strong>召回率目标</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>SVS 的优势<strong>从 95% 召回率时的 ×1.4 增长到 98% 时的 ×1.9，再到 99% 时的 ×4.6</strong>。到 99% 时，HNSW SQ8 的吞吐量已跌至其 95% 数值的大约<strong>五分之一</strong>，P99 延迟则增长了<strong>四倍以上</strong>——它在量化向量上所需的搜索窗口就是这么大——而 SVS LeanVec 的牺牲要少得多。</p>
<p>同样的模式在各个数据集上都成立，在更大、更高维的数据集上则更加明显：<strong>在本次使用的搜索设置下，HNSW SQ8 的吞吐量在接近召回率范围顶部时崩溃</strong>，在 OpenAI-500K、OpenAI-5M 和 Bioasq 上无法达到最高目标。OpenAI-5M 清楚地展示了这一点：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M（1536D，5M），k=10：SVS LeanVec 在整个召回率范围内都在吞吐量（左）和延迟（右）上领先；HNSW SQ8 全程落后，而 HNSW FP16 仅在非常高的召回率下才缩小差距（下文有更多说明）。</em></p>
<p>这样，<strong>HNSW FP16</strong> 就成了更高保真度的替代方案——但它承担着 HNSW 完整的每维度 16 位内存成本，而即使在这种情况下，SVS 也能与之持平或胜出：</p>
<ul>
<li><strong>Cohere 1M，99%：</strong>SVS LeanVec 达到 7,252 QPS，而 FP16 为 4,873——<strong>QPS 领先 49%，P99 延迟降低 28%</strong>。</li>
<li><strong>OpenAI 500K，99%：</strong>SVS LeanVec 4,523 QPS / P99 35.95 ms，FP16 为 3,868 QPS / 42.14 ms——两项均领先。</li>
<li><strong>OpenAI 5M，99%：</strong>这是 FP16 胜出的一个案例（1,186 QPS / 114.28 ms 对比 1,011 QPS / 131.44 ms）。我们使用的激进 6× 降维在此规模下需要较宽的搜索窗口。SVS LeanVec 暴露了 LeanVec 维度参数正是为了应对这一点——更温和的降维（÷3 或 ÷4 而不是 ÷6）会用一些内存换回速度，这也是我们在这里会首先调整的旋钮。</li>
</ul>
<p>我们有意指出这个例外：在 OpenAI-5M 上处于范围最顶端时，FP16 略微领先——这是一个可调的 LeanVec 维度旋钮，而不是根本性限制。在其他任何地方、在整个召回率范围内，<strong>SVS LeanVec 的曲线都保持在最上方</strong>。</p>
<p><strong>Bioasq 纯粹是一个困难的数据集：</strong>在本次使用的图最大度下，没有任何索引能达到 0.99 的召回率——即使是 HNSW FP16 也不行——但在其能够支持的召回率范围内，SVS LeanVec 仍然在吞吐量上领先，并且比 HNSW SQ8 达到更高的召回率。</p>
<p>这些数字是整个 SVS LeanVec 技术栈的端到端结果——Vamana 图、LeanVec 降维以及内置的 LVQ 量化精炼，全部在针对 x86 优化的实现中——而不是试图分离每个部分各自贡献了多少。在实践中重要的是组合效果，而这些数字正反映了这一点。</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCO 全景：每 GiB 的内存与吞吐量<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>速度只是故事的一半；另一半是维持这种速度在线所需的成本——正如我们在开头提到的，内存是账单的大头。粗略的每向量占用很容易推算（在维度 <em>d</em> 下）：HNSW FP16 存储约 2·<em>d</em> 字节，HNSW SQ8 约 <em>d</em>，而 <code translate="no">LeanVec4x8</code> 约 <em>d</em>/4 + <em>d</em>——因此 SVS 应该远低于 FP16，并且接近 SQ8。除此之外，每个图索引都存储每个节点的邻居列表（约等于出度 × 4 字节/节点——Vamana 度，或 HNSW 的 2·M）：这是一个与维度无关的成本，在低 <em>d</em> 时影响更大，在高维度且 M 适中时会减弱。</p>
<p>以下是我们实际测量的内容：在服务查询时已加载索引的<strong>常驻内存</strong>——这个数字决定了你在 Milvus 中的持续成本，因为每个 QueryNode 在 RAM 中持有的正是这些数据，它决定了每个节点能容纳多少向量，并且会随着你加载的每个副本而倍增。</p>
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
<p><em>在基准测试主机上测量的、加载并在 QueryNode 上提供服务的向量索引的常驻内存（Milvus 报告的</em> <code translate="no">_vector_index_</code> <em>指标）。SVS 配置：</em> <code translate="no">_LeanVec4x8_</code><em>，LeanVec 维度 = 256（Cohere / OpenAI）和 512（Bioasq）。</em></p>
<p>关于瞬时内存的一点说明：将索引加载到 QueryNode 时，在数据段被载入内存的过程中，所需内存会短暂超过其常驻占用——但这种开销在三个索引之间比例相近，因此排名不变：SVS LeanVec 在加载时的峰值仍远低于 HNSW FP16，与其稳态占用优势一致。</p>
<p>在每一个数据集上，<strong>SVS LeanVec 的服务占用都是 HNSW FP16 的 57–68%</strong>——同时在每个召回率水平上与 FP16 持平或胜出——并且与最便宜的 HNSW SQ8 处于相同的低内存区间（约为其 10–20%）。这正是全部意义所在：接近 SQ8 的内存占用，换来 FP16 级别或更优的速度。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">每 GiB 吞吐量：速度与成本的交汇点<button data-href="#Throughput-per-GiB-where-speed-and-cost-meet" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>将吞吐量除以这个占用，才最能看清它到底能带来什么：<strong>每 GiB 索引的每秒查询数</strong>——每一 GiB 内存能买到多少吞吐量。越高越便宜。下面是在 99% 召回率下的结果，此时内存和速度的故事叠加在一起：</p>
<table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS 对比 FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>在 99% 以下停滞</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>在 99% 以下停滞</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (99% 召回率下的 QPS，并发 100) ÷ (索引常驻内存，单位 GiB)。此处省略了 Bioasq——没有任何索引能在该数据集上达到 99% 召回率（参见上文说明）。在两个 OpenAI 数据集上，SQ8 均在 99% 以下停滞。</em></p>
<p>在 99% 召回率下，SVS LeanVec 每 GiB 每秒查询数比 HNSW FP16 高出 1.5–2.3 倍。这个指标偏向 SVS，不是因为算术，而是因为 SVS 是这里唯一在高召回率下同时具备<em>速度</em>（分子）和<em>体积小</em>（分母）的索引——FP16 快但内存消耗大；SQ8 小但在大多数数据集上无法达到 99%。最清晰的例证是 OpenAI-5M：尽管 FP16 在那里公布的原始 QPS 略<em>高</em>（1,186 对比 1,011），SVS 仍然提供约 1.5 倍的每 GiB 吞吐量，因为它只用 9.0 GiB 而不是 15.6 GiB 就做到了。</p>
<h2 id="Load-Time" class="common-anchor-header">加载时间<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>还有一个实际维度：<strong>构建和加载时间</strong>。由于 LeanVec 构建的是更小、更紧凑的结构，SVS LeanVec 的加载速度也快于 HNSW——而且其可选的 OOD 模式允许你用一部分构建速度换取更好的查询性能，因此我们对两种设置都进行了测量。关于在查询吞吐量不太关键时禁用 OOD 模式以加速构建性能的详细信息，请参阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文档</a>。</p><table>
<thead>
<tr><th><strong>数据集</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（无 OOD）</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>总构建/加载时间；× 值表示相对于 HNSW FP16 的倍数。本文其他地方的查询结果均使用 OOD 构建。</em></p>
<p>两个明显的模式：</p>
<ul>
<li><strong>在关闭 OOD 的情况下，SVS LeanVec 在我们测试的每个数据集上，加载速度都比 HNSW 快 22%–39%</strong> —— 这是构建更小、更低维、更激进量化结构带来的直接好处。</li>
<li><strong>在开启 OOD 的情况下，情况则好坏参半</strong> —— 从与 HNSW 大致相当（OpenAI-5M），到在 Bioasq 上明显高于后者（约为 HNSW FP16 构建时间的 1.9 倍）。OOD 增加了构建时的工作量，以改进表示并加速查询 —— 这是一个实实在在的权衡。</li>
</ul>
<p>结果是，你需要在这两种 LeanVec 构建之间做出选择：<strong>LeanVec ID 的构建速度远快于 HNSW，并且能在主流（约 95%）召回率下提供接近 OOD 的查询吞吐量</strong>，而 <strong>OOD 则投入更多构建时间，在查询性能上进一步领先 —— 在最高召回率目标下尤其明显。</strong> 如果你更看重构建时间或召回率目标适中，请选择 ID；如果你希望在高召回率下获得最大查询吞吐量，请选择 OOD。</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">你实际上应该使用哪种索引？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>你的情况</strong></th><th><strong>使用以下方案</strong></th><th><strong>原因</strong></th></tr>
</thead>
<tbody>
<tr><td>约 95% 的召回率就足够，内存预算最紧张</td><td>SVS LeanVec <em>或</em> HNSW SQ8</td><td>两者成本都很低；SVS 在相同召回率下提供更高的 QPS 和更低的延迟，并给你留下以后无需重新架构即可提高召回率的空间。</td></tr>
<tr><td>你需要 98%–99% 的召回率</td><td>SVS LeanVec</td><td>HNSW SQ8 要么吞吐量崩溃，要么根本无法校准到目标；SVS 保持快速并可以达到目标。</td></tr>
<tr><td>你目前正在使用 HNSW FP16 以追求高召回率</td><td>SVS LeanVec</td><td>仅用一小部分内存就能匹配或超越 FP16 的 QPS/延迟 —— 这是我们数据中最清晰的 TCO 优势。</td></tr>
<tr><td>跨模态 / 分布偏移的查询</td><td>SVS LeanVec（OOD，默认）</td><td>当查询向量与索引向量遵循不同分布时，OOD 的基向量/查询向量独立投影最有效。</td></tr>
<tr><td>需要最快的构建速度，或召回率约为 95%</td><td>SVS LeanVec（关闭 OOD，即 ID）</td><td>构建速度快于默认配置，在主流召回率下查询性能接近 OOD。</td></tr>
<tr><td>在超大规模（数百万级、高维）下实现极高召回率</td><td>SVS LeanVec，并调整 LeanVec 维度</td><td>更温和的降维会以少量内存的代价换回吞吐量；这是原始 FP16 仍可能领先一步的唯一场景。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">总结<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>关于向量索引压缩，通常的说法是“用召回率或延迟换取更少内存 —— 三选二。”在我们测试的大多数工作负载中，SVS LeanVec 显著改变了这一局面：它在 95% 召回率下胜过 HNSW SQ8，并且当你推向更高召回率时还会进一步扩大领先优势，而量化 HNSW 的吞吐量会在此处断崖式下跌；同时，它的速度仍然比 HNSW FP16 快，内存占用则接近低成本端，而这正是决定你能以多大的经济性扩展到多大规模的关键。</p>
<p>如果你目前正在运行 HNSW —— 无论是否量化 —— 并且在意召回率，那么 SVS LeanVec 值得在你自己的数据上进行一次并排对比测试。查阅 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 文档</a> 即可开始，并到 <a href="https://milvus.io/community">Milvus 社区</a> 告诉我们进展如何 —— 你抛给我们的每一个基准测试结果，我们都会认真阅读。</p>
<h2 id="Acknowledgements" class="common-anchor-header">致谢<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们要感谢 Intel 和 Zilliz 的每一位共同努力将 Intel SVS 库引入 Milvus 的人。来自 Intel 的有 Andreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev 和 Yue Jiao；来自 Zilliz 的有 Li Liu、Alexandr Guzhva，以及整个 Knowhere 和 Milvus 团队，他们在 Knowhere 和 Milvus 中集成并验证了 SVS。</p>
