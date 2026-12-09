---
id: choosing-the-right-hnsw-index-in-milvus.md
title: 在 Milvus 中选择合适的 HNSW 索引
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: 比较 Milvus HNSW、SQ、PQ 和 PRQ 的基准测试，以平衡召回率、延迟、吞吐量、内存和精炼成本。
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus 为基于图的向量搜索提供 HNSW、HNSW_SQ、HNSW_PQ 和 HNSW_PRQ 四种索引。这四种索引都使用分层图来查找邻近向量，但它们在存储和比较这些向量时采用了不同的方式。这些差异会影响召回率、查询性能、内存使用量和索引构建成本。</p>
<p>在这四者之间进行选择，首先要明确你的检索阶段需要交付什么结果。直接向应用返回结果的索引，与为下游 Reranker 生成更大候选集的索引，有着不同的需求。内存限制以及重建索引的频率也会影响选择。可选的精排（refinement）增加了另一个考量维度：压缩索引可以使用更高精度的表示对其候选结果进行重排，以额外的成本提升召回率。</p>
<p>为了比较这些选项，我们在 <strong>Milvus 2.6.17</strong> 上使用 <strong>VectorDBBench Cohere 1M</strong> 数据集对全部四种索引类型进行了基准测试。我们测量了召回率、吞吐量、延迟、内存和构建成本，然后分别调整了量化精度、搜索广度和精排参数。结果表明每种测试配置在哪些场景下表现良好，以及当召回率不达标时哪些调整是值得的。</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">四种 HNSW 索引类型的区别<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW 将向量组织成分层邻近图。搜索从稀疏的上层开始，逐步转向有希望的区域，并在最底层扩展候选结果。Milvus 的 HNSW 变体共享这一搜索框架；主要区别在于图构建和距离计算所使用的向量表示。</p>
<table>
<thead>
<tr><th><strong>索引</strong></th><th><strong>向量表示</strong></th><th><strong>何时评估它</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>全精度 FP32 向量</td><td>在不进行向量量化的情况下建立参考基准。</td></tr>
<tr><td>HNSW_SQ</td><td>每个维度使用更少的比特位</td><td>减少向量内存，并比较不同位宽下的召回率损失。</td></tr>
<tr><td>HNSW_PQ</td><td>维度组的码本索引</td><td>使用可配置的码长评估更强的压缩效果。</td></tr>
<tr><td>HNSW_PRQ</td><td>PQ 近似加残差码</td><td>当 PQ 近似丢失过多信息时评估额外的编码阶段。</td></tr>
</tbody>
</table>
<p>这些是评估的起点。在每个量化索引类型中，编码参数和可选的精排设置都可能显著改变结果。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图 1. Milvus HNSW 索引变体共享相同的图搜索框架，同时使用不同的向量表示。可选的精排适用于量化变体；它们的图连接无需与 FP32 HNSW 完全一致。</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW 保留完整的向量表示<button data-href="#HNSW-keeps-the-full-vector-representation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>我们的标准 HNSW 配置使用 FP32 向量，不进行向量量化。它提供了衡量压缩改变了什么的参考基准：召回率差异、查询性能、内存使用量和构建时间。</p>
<p>全精度向量并不会让 HNSW 搜索变得精确。图遍历仍然决定了能找到哪些候选结果。因此，建立 FP32 参考基准需要调整图搜索参数，而不是假设未量化的索引会返回所有真实的最近邻。</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ 逐维度降低精度<button data-href="#HNSWSQ-reduces-precision-dimension-by-dimension" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>标量量化（SQ）</strong>使用更少的比特位表示每个维度。SQ8 和 SQ6 分别使用 8 位和 6 位表示每个维度，并为每个维度单独估算取值范围。它们在降低单个值精度的同时保留了向量的维度结构。</p>
<p>SQ4U 在 Milvus 2.6.8 及更高版本中可用，使用带共享全局范围的 4 位无符号值。这种共享范围使其更适合归一化向量或各维度值分布相似的数据集。更小的表示可以节省更多空间，但其对召回率和吞吐量的影响需要实际测量；降低位宽并不保证能带来有效的性能提升。</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ 压缩维度组<button data-href="#HNSWPQ-compresses-groups-of-dimensions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>乘积量化（PQ）</strong>将向量划分为 m 个子向量，并使用学习得到的码本索引来表示每个子向量。参数 nbits 决定每个码本索引使用的比特数。m 和 nbits 共同控制码长和近似预算。</p>
<p>对于我们的 768 维向量，m=96 意味着每个子向量包含八个维度。在 nbits=8 时，每个码本索引占用一个字节，每个向量产生 96 字节的编码。这远小于同一测试中 768 字节的 SQ8 表示，但它也对应不同的压缩预算。比较这两种方式需要考虑最终的召回率，而不仅仅是索引大小。</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ 还对剩余近似误差进行编码<button data-href="#HNSWPRQ-also-encodes-the-remaining-approximation-error" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>乘积残差量化（PRQ）</strong>使用额外的阶段对早期近似留下的误差进行编码。在第一阶段的 PQ 近似之后，另一个阶段对其残差进行编码。更多阶段会保留更多信息，同时增加编码、训练和搜索的开销。</p>
<p>我们的 PRQ 配置使用 m=96、nbits=8 和 nrq=2，即两个量化阶段，每个向量生成 192 字节的编码。因此，它与 96 字节 PQ 配置的比较衡量了残差编码和更大码长预算两者的综合影响。这不是在相同压缩比下的比较。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图 2. SQ 对单个维度进行量化，PQ 对维度组进行编码，PRQ 则增加阶段来编码残差误差。理论码长不包括图、码本、元数据和精排的开销。</p>
<p>本次基准测试中使用的表示具有以下理论负载大小：</p>
<table>
<thead>
<tr><th><strong>索引</strong></th><th><strong>测试的表示</strong></th><th><strong>每个向量的字节数</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>对于 PQ，码长为 m × nbits / 8 字节；PRQ 将该预算乘以 nrq。这些负载大小不包括 HNSW 图、码本、元数据和可选的精排数据。实际的索引文件和运行时内存会更大。</p>
<p>向量表示也会影响图本身。量化误差可能会改变构建过程中的邻居选择和搜索过程中的候选排序，因此使用相同的图参数并不能保证不同索引类型之间的连接完全一致。</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">精排在选择中的位置<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>量化会影响用于查找和排序候选结果的距离。<strong>精排（Refinement）</strong>为量化索引提供另一种表示用于最终排序步骤：基础索引检索候选结果，Milvus 使用 refine_type 重新计算它们的距离，并在重排后返回最佳的 TopK 结果。</p>
<p>在选择索引时，这一区别非常重要。基础编码可能小到足以满足你的内存预算，但为精排保留的表示可能会使完整配置大得多。</p>
<table>
<thead>
<tr><th><strong>参数</strong></th><th><strong>设置时机</strong></th><th><strong>用途</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>索引构建</td><td>启用精排并保留精排数据。</td></tr>
<tr><td>refine_type</td><td>索引构建</td><td>选择用于重排的表示。</td></tr>
<tr><td>ef</td><td>搜索</td><td>控制图搜索的广度。</td></tr>
<tr><td>refine_k</td><td>搜索</td><td>请求 TopK 乘以 refine_k 的候选数量用于精排。</td></tr>
</tbody>
</table>
<p>对于 HNSW_SQ，精排表示必须比基础 sq_type 更精确。例如，SQ6 可以使用 SQ8 或 FP32 精排；SQ8 可以使用 BF16、FP16 或 FP32。FP32 提供全精度重排，而 SQ8 精排仍然会引入表示误差。</p>
<p>refine_k 设置相对于 TopK 的候选数量。当 TopK=100 且 refine_k=4 时，基础搜索最多请求 400 个候选结果，这些结果经过重排后返回 100 条结果。更大的候选集为精排提供了更多机会来找回排名在初始前 100 之外的真实邻居。同时也会增加检索、距离计算和内存访问的开销。不在候选集中的邻居仍然无法被 Reranker 获取。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图 3. 量化 HNSW 检索和更高精度精排的概念工作流。基础搜索请求 TopK 乘以 refine_k 的候选结果，使用 refine_type 进行重排，并返回 TopK 结果。</p>
<p>ef 和 refine_k 分别解决这一过程中的不同部分。增大 ef 会拓宽图搜索范围；增大 refine_k 则要求基础索引提供更多候选结果用于重排。它们的效果应一起测量，包括查找扩展候选集的成本。</p>
<p>保留的精排表示会增加索引存储和运行时内存开销。FP32 精排需要访问全精度向量，尽管它们的物理内存驻留情况取决于内存映射、页缓存、加载行为和访问模式。</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">我们基准测试的内容<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们使用相同的数据集和图构建参数来比较四种索引类型的选定配置。这些测试同时考察了基础索引和通过精排恢复召回率的成本。</p>
<table>
<thead>
<tr><th><strong>项目</strong></th><th><strong>配置</strong></th></tr>
</thead>
<tbody>
<tr><td>服务器和客户端</td><td>Milvus milvusdb/milvus:v2.6.17，Docker Standalone；PyMilvus 2.6.15；客户端和服务器位于同一台机器上</td></tr>
<tr><td>硬件</td><td>KVM 虚拟机；Intel Xeon Gold 6226R @ 2.90 GHz；16 个 vCPU；64 GB 内存；一个 NUMA 节点；支持 AVX2 和 AVX-512</td></tr>
<tr><td>系统和存储</td><td>Ubuntu 20.04.6 LTS；Linux 5.15.0-139-generic；QEMU 虚拟块设备；ext4；Docker 26.1.3；无额外的 CPU、内存或 cpuset 限制</td></tr>
<tr><td>数据集</td><td>VectorDBBench Cohere 1M；100 万个存储向量；1,000 个查询向量；768 维</td></tr>
<tr><td>检索</td><td>COSINE；TopK=100；ef=128/256/512；启用精排时 refine_k=1/2/4/8</td></tr>
<tr><td>索引配置</td><td>M=16，efConstruction=200；SQ8、SQ6 和 SQ4U；PQ：m=96，nbits=8；PRQ：相同参数再加 nrq=2</td></tr>
</tbody>
</table>
<p>M 控制图连通性，efConstruction 控制构建过程中的候选广度。我们将它们固定为 16 和 200，而不是为每种表示单独优化图参数。</p>
<p>我们对每个查询计算 <strong>Recall@100</strong>，即返回的向量 ID 中同时出现在 COSINE 距离的真实前 100 结果中的比例，然后对 1,000 个查询的结果取平均。<strong>串行延迟</strong>来自顺序执行这些查询。<strong>峰值 QPS</strong> 是并发负载测试中观察到的最高吞吐量；其对应的 P95 来自同一并发测试，与串行 P95 分开统计。</p>
<p>关键配置在 8、16 和 32 的并发级别下进行测试并运行三次，主要对比通常报告 QPS 和延迟的中位数。参数扫描使用 8 和 16 的并发级别，并作为独立的测量序列。因此，同一配置的值在主要对比和参数扫描之间可能会有所不同。</p>
<p>资源测量使用以下定义：</p>
<ul>
<li><p><strong>内存</strong>是加载 Collection 前后容器内存的增加量，使用 docker stats --no-stream 测量。它包含分配行为、段元数据、页缓存和内存映射等影响；并非严格的 Milvus 进程 RSS。</p></li>
<li><p><strong>索引产物</strong>估算构建过程中产生的额外索引文件，不包括实例其余部分的磁盘使用量。</p></li>
<li><p><strong>构建时间</strong>从 create_index 开始直到构建完成，不包括数据导入。</p></li>
</ul>
<p>客户端和 Milvus 共享一台虚拟机，并竞争 CPU 资源。结果不包括跨主机网络延迟。这些测量结果用于在此环境内比较配置，不应直接用于规划其他部署的规模。</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">索引比较说明了什么<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>主比较使用配置的 ef=256。精化配置使用 FP32 和 refine_k=4。仅匹配配置的 ef 并不会使查询工作量相等：精化要求基础搜索返回更大的候选集，然后重新计算距离。</p>
<p>在表中，<strong>+ FP32</strong> 或 <strong>+ SQ8</strong> 表示精化精度。单独的量化索引名称表示精化已禁用。</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>并发数</strong></th><th><strong>串行 P95</strong><br><strong>(ms)</strong></th><th><strong>峰值时的 P95</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>表 1：在配置的 ef=256 下的召回率和查询性能。每个峰值 QPS 值都有其对应的并发数和相应的 P95 延迟。</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>内存</strong><br><strong>(MB)</strong></th><th><strong>索引产物</strong><br><strong>(MB)</strong></th><th><strong>构建时间</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>表 2：相同配置下的资源测量结果。内存和索引产物为按上文定义测量的增量。</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 是一个很有竞争力的首选压缩选项</h3><p>未启用精化的 SQ8 将召回率保持在接近 FP32 参考值：0.9761 对 0.9807，相差 <strong>0.46 个百分点</strong>。其峰值吞吐量为 793.1 QPS，而 FP32 参考为 614.8 QPS，约为后者的 1.29 倍，不过两者峰值出现在不同的并发级别。</p>
<p>加载后的内存增量从 3,217 MB 降至 1,006 MB，为 <strong>FP32 参考值的 31.3%</strong>，即减少了约 68.7%。索引产物从 3,071 MB 降至 874 MB，构建时间从 284.7 秒降至 161.5 秒。对于可以接受这种召回率差异的工作负载，SQ8 是一个值得评估的首选配置。</p>
<p>更低的 SQ 位宽进一步改变了这种平衡：</p>
<table>
<thead>
<tr><th><strong>SQ 类型</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>内存</strong><br><strong>(MB)</strong></th><th><strong>索引产物</strong><br><strong>(MB)</strong></th><th><strong>构建</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>表 3：ef=256 下未启用精化的 SQ 配置。延迟为串行延迟；内存和产物大小以 MB 为单位。</p>
<p>与 SQ8 相比，SQ6 又节省了 178 MB 内存，而召回率下降了约 2.0 个百分点，峰值吞吐量几乎不变。SQ4U 提供了更高的吞吐量和更低的内存使用量，召回率为 0.8861。较低位宽的配置提供了额外的压缩，但需要一个能证明这种损失合理性的质量要求，或者一种恢复召回率的方法。</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ 和 PRQ 为更小的编码做出了不同的取舍</h3><p>未启用精化时，所测试的 PQ 配置内存增量最小，为 446 MB，Recall@100 为 0.6083。PRQ 更大的编码预算将召回率提高到 0.7869，并使用了 516 MB。在此设置下，两者的内存占用都远小于 SQ8，但在测试的 TopK 下召回率低得多。</p>
<p>构建成本进一步拉大了它们的差距。PQ 构建耗时 363.3 秒；PRQ 耗时 5,378.4 秒，约 89.6 分钟。PRQ 的额外阶段恢复了一些信息，但在本次测试中构建成本很高。当索引需要频繁重建或必须在较短的部署窗口内完成时，这一成本就很重要。</p>
<p>这些结果只描述了这些特定编码预算下的情况。它们并未确定 PQ 的固定召回率上限，也未确定 PRQ 的固有构建时间。改变 m、nbits 或 nrq 可能会改变对比结果。</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">FP32 精化改变了资源对比</h3><p>在 refine_k=4 时，SQ8 加上 FP32 精化达到了 0.9881 的 Recall@100，但其内存增量上升到 3,975 MB，超过了 FP32 HNSW 参考值的 3,217 MB。PQ 在 3,422 MB 内存下达到 0.9667，PRQ 在 3,508 MB 内存下达到 0.9869。</p>
<p>PRQ 还保留了较长的构建时间和较高的查询延迟。启用精化后，它在该工作点提供了 420.4 的峰值 QPS 和 109.5 ms 的 P95。精化使更高的召回率成为可能，但如果只比较基础编码，会严重低估最终配置的成本。</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">哪些调整恢复了召回率<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>基础比较揭示了在某一组搜索参数下的权衡。以下参数扫描测试了当配置未达到所需召回率时应更改哪些参数。</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">扩大图搜索范围对 SQ8 的帮助大于所测试的 PQ 编码</h3><table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>表 4：随着配置的 ef 增大的 Recall@100。精化配置使用 FP32 和 refine_k=4。</p>
<p>在此扫描的每个点上，精化配置都会请求 400 个候选向量进行重排。仅凭配置的 ef 值无法描述完整的检索和重排成本。</p>
<p>随着 ef 增大，未启用精化的 FP32 HNSW 和 SQ8 的召回率持续提高。<strong>SQ8 在 ef=512 且未启用精化时达到 0.9844</strong>，因此扩大搜索范围是在此工作负载下超过 0.98 召回率的一种选择。</p>
<p>所测试的 PQ 配置仅从 0.6068 提高到 0.6088，而 PRQ 从 0.7816 提高到 0.7896。对于这些未启用精化的配置，在此范围内扩大搜索范围只带来了很少的额外召回率。这种平台期是评估另一种编码预算或精化的一个理由。它并未将所有召回率损失归因于单一原因。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图 4：来自单独参数扫描的峰值 QPS 与配置的 ef 的关系。精化配置使用 FP32 和 refine_k=4。</p>
<p>扩大搜索范围通常会降低吞吐量。当由此带来的召回率提升值得付出延迟和吞吐量成本时，增大 ef 是有用的。</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">更多精化候选数提高了召回率并降低了吞吐量</h3><p>在启用 FP32 精化且配置 ef=256 的情况下，增大 refine_k 得到的召回率结果如下：</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>表 5：使用 FP32 精化时，不同 refine_k 值下的 Recall@100。</p>
<p>PQ 的提升最大，从 refine_k=1 时的 0.8629 上升到 refine_k=8 时的 0.9848。将更多候选向量传给 FP32 精化，显著提高了该编码的最终结果。</p>
<p>PRQ 从 0.9704 提高到 0.9931，同时峰值 QPS 从 560.1 降至 270.9，串行 P95 从 12.3 ms 升至 24.5 ms。SQ8 在 refine_k=1 和 2 时均为 0.9807，在 refine_k=8 时达到 0.9940；整个扫描过程中峰值 QPS 从 768.6 降至 443.0。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图 5：来自单独参数扫描的峰值 QPS 与配置 ef=256 下的 refine_k 的关系。这三种配置都使用 FP32 精化。</p>
<p>FP32 精化还缩小了不同 SQ 位宽之间的召回率差距。在 refine_k=4 和 8 时，Recall@100 分别为：</p>
<ul>
<li><p><strong>SQ4U：</strong>0.9830 和 0.9899。</p></li>
<li><p><strong>SQ6：</strong>0.9875 和 0.9936。</p></li>
<li><p><strong>SQ8：</strong>0.9881 和 0.9940。</p></li>
</ul>
<p>这些配置的召回率接近，但保留 FP32 数据仍然代价高昂。SQ4U 的内存增量从未启用精化时的 608 MB 上升到启用 FP32 精化后的 3,564 MB。一旦加入全精度精化数据，较低精度的基础索引便不再保持同样的内存优势。</p>
<p>SQ 参数扫描还表明，低位宽的基础编码在启用 FP32 精化时仍能保持吞吐量优势。在配置 ef=256 和 refine_k=8 时，测得的配置如下：</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>内存 (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>表 6：配置 ef=256 和 refine_k=8 时启用 FP32 精化的 SQ 配置。QPS 值来自 SQ 参数扫描；内存为加载后的容器增量。</p>
<p>SQ4U 保持了吞吐量优势，但其 0.9899 的召回率未达到严格的 0.99 最低要求。这些是相近的召回率点，而不是等召回率比较。即使 FP32 精化消耗了大部分内存节省，低位宽 SQ 在吞吐量重要时仍值得评估。</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">精化精度提供了另一种控制成本的方式</h3><p>FP32 是精化表示的一种选择。在 ef=256 和 refine_k=4 下，我们还为 SQ6 和 SQ4U 测试了 SQ8 精化：</p>
<table>
<thead>
<tr><th><strong>基础编码 + 精化</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>内存</strong><br><strong>(MB)</strong></th><th><strong>索引产物</strong><br><strong>(MB)</strong></th><th><strong>构建</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>表 7：精化精度对比。P95 为串行延迟；内存和产物大小以 MB 为单位。</p>
<p>对于 SQ6，将精化从 FP32 切换为 SQ8 后，内存增量从 3,764 MB 降至 <strong>1,555 MB</strong>，而召回率从 0.9875 降至 <strong>0.9818</strong>，相差 0.57 个百分点。在这些测量中，峰值 QPS 相近。该配置达到了 0.98 的召回率阈值，同时保留了更多内存节省。</p>
<p>使用 SQ8 精化的 SQ4U 占用 1,381 MB 内存，召回率达到 0.9779。当该召回率足够时，它可能有用，但在这些设置下未达到严格的 0.98 阈值。应同时选择精化精度和候选数；最高精度的表示可能超出应用的需求和承受能力。</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">这些实验未证实的内容</h3><p>该基准测试涵盖 Cohere 1M 的 768 维向量、COSINE 距离和 TopK=100。我们未对 M、efConstruction、m、nbits 或 nrq 进行扫描，也未测试 BF16 和 FP16 编码。虚拟机暴露的是 QEMU 虚拟块设备，因此无法观察到物理存储类型和主机级别的 I/O 争用。</p><p>实验还排除了标量过滤、混合检索、持续插入和删除、压缩、集群部署以及多租户争用。不同的向量分布、维度、度量、TopK 值和硬件都可能改变结果。这些测量结果缩小了值得测试的配置范围，但并不确定一个通用的最佳索引。</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">将索引匹配到您的工作负载<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>第一个决策是，在您的应用程序实际使用的 TopK 下，可接受的最低结果质量。之后，根据吞吐量、并发延迟、内存、索引存储和构建窗口要求来比较完整配置。</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">如需全精度参考，请从 HNSW 开始</h3><p>在量化之前，使用 FP32 HNSW 在固定 M 和 efConstruction 下扫描 ef，以建立召回率和延迟基准。这为您提供了一个参考，以便决定量化配置节省的资源是否足以弥补其召回率损失或额外的精炼工作。</p>
<p>如果内存允许且召回率要求苛刻，请在最终比较中保留该参考。经过精炼的量化配置若在某个 FP32 召回率点上胜出，可能是在进行更多的候选检索和重排序工作；请同时比较由此产生的服务性能。</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">如需平衡召回率和资源使用，请先评估 SQ8</h3><p>根据此基准，不带精炼的 SQ8 是一个有用的首选压缩候选方案。如果它能满足所需的召回率，其内存和构建时间的节省将使该配置易于采用。如果召回率不足，请在选择更复杂的编码之前，将更宽的搜索与精炼进行比较。</p>
<p>以下测得的配置在 ef=256 时接近 0.98 的 Recall@100。它们跨越不同的召回率水平和测量序列，因此这是围绕一个目标的比较，而不是等召回率的基准。</p>
<table>
<thead>
<tr><th><strong>配置</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>峰值 QPS</strong></th><th><strong>内存</strong><br><strong>(MB)</strong></th><th><strong>产物</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>表 8. 在 ef=256 时，测得的配置接近 0.98 的 Recall@100。内存和产物大小以 MB 为单位；QPS 值来自相应的测量序列。</p>
<p>如果 <strong>0.9761 足够</strong>，不带精炼的 SQ8 相比 FP32 参考提供了可观的节省和更高的峰值吞吐量。对于严格的 <strong>0.98 最低要求</strong>，该行以及 refine_k=2 的 PRQ 不符合条件。带 SQ8 精炼的 SQ6 是另一个候选方案：它达到了 0.9818，使用的内存远低于保留 FP32 精炼数据的配置。</p>
<p>还应包括 <strong>ef=512 下不带精炼的 SQ8</strong>，它在较早的扫描中达到了 0.9844。表格中固定的 ef=256 并不意味着必须进行精炼才能超过 0.98。请在所需的召回率和并发延迟下比较更宽的搜索和精炼。</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">如需更严格的内存限制，请测试更多压缩所带来的成本</h3><p>SQ6、SQ4U、PQ 和 PRQ 为减少基础表示提供了更多选项。根据您可以接受的召回率选择候选方案，然后衡量是否需要更宽的搜索或精炼。在内存和存储预算中包括保留的精炼数据。</p>
<p>对于将结果送入下游重排序器的检索阶段，请在实际传递给该模型的候选列表大小下测试候选覆盖率，并评估完整流水线。这些 Recall@100 结果并不能说明更大的候选列表会有怎样的表现。下游模型可以对检索到的候选进行重新排序，但无法恢复检索遗漏的相关项。</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">如需频繁重建，请在决策中纳入构建成本</h3><p>如果索引重建频繁，即使查询性能可接受，配置的离线成本也可能使其被排除。在此环境中，测试的 PRQ 构建在不带精炼的情况下耗时约 89.6 分钟，而 SQ 和 PQ 配置只需几秒到几分钟。请在比较中包括 SQ 和替代 PQ 的预算，并验证任何 PRQ 配置是否适合实际的构建窗口。</p>
<p>一旦您有了候选清单，请根据所需的召回率调整 ef、refine_type 和 refine_k。对于 PQ 和 PRQ，还要测试编码参数，而不是将本次基准的值视为默认值。记录 QPS 及其并发数和对应的 P95/P99，然后在目标环境中检查内存、索引产物和构建时间。</p>
<p>HNSW 变体为您提供了在向量精度和搜索成本之间进行平衡的不同方式。请选择完整检索路径满足工作负载质量和资源要求的配置，并使用这些结果来选择值得优先运行的实验。</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">实验代码和参考文档</h3><ul>
<li><p>实验脚本和结果：<a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
