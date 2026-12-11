---
id: hyperbolic-search-on-zilliz-cloud.md
title: Zilliz Cloud 上的双曲搜索
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  通过在查询时进行一次符号翻转并在入库时进行中心化，Zilliz Cloud 可以在约 4 ms 内以约 0.98 的 recall@10 检索双曲
  Embeddings。
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>这是关于向量搜索中双曲嵌入的四篇系列文章的第 3 部分：如何在 Milvus 和 Zilliz Cloud 中使用普通内积搜索它们，以及何时值得使用。本文在 Zilliz Cloud 上衡量召回率、容量和延迟。
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第 1 部分</a>解释了为什么普通内积有效，
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>在 Milvus 上运行它，而
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">第 4 部分</a>则将双曲模型与 CLIP 进行比较。</em></p>
<p>快速回顾<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第 1 部分</a>。每个双曲嵌入都是碗状表面（<em>Lorentz 双曲曲面</em>）上的 513 个数字。第一个数字是点在碗壁上的<strong>高度</strong><sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>，它随<em>半径</em>（到中心的距离）的增大而升高：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>这条曲线是从侧面看到的碗：向任意方向（水平轴）远离中心，高度（第一个数字，垂直轴）就会升高。垂直轴从 3.1 开始，这放大了曲线的弯曲程度；每个点的高度至少为 3.16，这就是原始高度都集中在 3.2 左右的原因。</span>
  </span>
</p>
<p>双曲搜索随后可以在任何提供普通、未归一化的内积搜索的数据库上运行。翻转查询高度的符号，数据库的顶部结果就恰好是双曲的顶部结果。从每个存储的文档中减去语料库的平均高度（<em>居中</em>），向量就能很好地建索引，无需重新排序。在自托管的 Milvus 上，这让 HNSW 达到了 0.996 的 recall@10（<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>）。</p>
<p>这篇文章探讨的是同样的向量在托管服务上的表现：约 128 万张 ImageNet 图像，由 Hyper3-CLIP V1（<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>）嵌入为 513 维向量。召回率如何、容量如何、速度又如何？</p>
<p>简而言之：居中后，单次搜索在约 4 毫秒内即可达到约 0.98 的 recall@10；使用候选列表加重新排序，可以达到 0.999，但延迟稍高；一个 1 CU 的集群至少可以容纳 280 万个这样的向量。</p>
<h2 id="A-managed-index" class="common-anchor-header">托管索引<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 Zilliz Cloud 上，你不需要选择索引类型，也不需要调整 HNSW 的 <code translate="no">ef</code> 或 IVF 的 <code translate="no">nprobe</code>。该服务会为你选择并管理索引（<em>AUTOINDEX</em>），并提供一个从 1 到 10 的搜索 <code translate="no">level</code>：level 越高，搜索越努力，召回率越好，但会牺牲一些延迟。你还可以在构建索引时选择 <em>build level</em>，用来在存储容量和精度之间进行权衡（<a href="https://docs.zilliz.com/docs/tune-index-build-level">调整索引构建级别</a>）。</p>
<p>我们在 <code translate="no">aws-eu-west-1</code> 区域的一个 Performance-optimized Dedicated 集群上使用了 <a href="https://docs.zilliz.com/docs/tune-index-build-level">precision-first</a> 构建（<code translate="no">build_level=2</code>）。按照<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>中的策略 A（每张图像一个 513 维向量，使用内积搜索），我们将原始向量和居中后的向量并排加载，分别在 <code translate="no">level=10</code> 下请求各自的前 10 个结果。我们还请求了更宽的<em>候选列表</em>，并检查每个候选列表包含多少真正的 top 10，因为候选列表是重排序步骤的工作基础。每个 ± 都是 95% 置信区间。</p>
<table>
<thead>
<tr><th></th><th>原始</th><th>居中</th><th>提升</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>在 50 条结果的候选列表中找到真正的 top 10</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>……在 200 条结果的候选列表中</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>……在 1,000 条结果的候选列表中</td><td>0.980 ± 0.004</td><td>超过 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>越靠右表示候选列表越大（对数刻度）；越高表示真正的 top 10 越完整地包含在其中。居中（蓝色）仅用一次普通的 10 条结果搜索就已接近顶部；原始（橙色）则需要 1,000 条结果的候选列表加重新排序才能接近。</span>
  </span>
</p>
<p>在托管索引上，居中的重要性不亚于自托管 Milvus。对于原始向量，服务会漏掉真正 top 10 中的 0.147；居中后，只漏掉 0.018。这意味着漏报减少了 <strong>88%</strong>，居中后的向量只需一次请求即可达到 0.982 的 recall@10。居中后，一次 10 条结果的搜索已经相当于原始向量使用 1,000 条结果候选列表的效果。</p>
<p>服务返回的分数也很准确。一旦去除居中带来的恒定偏移，它们通常与精确的 Lorentz 分数相差在 0.000011 以内，<strong>大约比第 10 名和第 11 名结果之间的典型差距小十倍</strong>，因此顺序得以保持。</p>
<h2 id="Capacity" class="common-anchor-header">容量<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们选择了 performance-optimized 集群类型上的 precision-first 构建，它以数据密度换取最佳的召回率和延迟。Zilliz Cloud 集群以 <em>CU</em>（计算单元，服务的集群容量单位）来衡量规模。在一个仅包含居中 Collection 的全新 1 CU Performance-optimized 集群上，128 万个 Embeddings 消耗了集群容量的 34.2%。</p>
<p>若保持 80% 的 <em>watermark</em>（一种安全余量，为增长和后台任务留出空间），则每 CU 至少可容纳 280 万个 Embeddings。<a href="https://zilliz.com/pricing">定价计算器</a>可将其转换为适合你所在地区和语料库规模的月度成本。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>一个 CU 用一条从 0 到 100% 的条形表示。灰色是空集群的开销，深蓝色是我们的 128 万个向量，浅蓝色是 80% watermark（橙色线）之前剩余的空间。</span>
  </span>
</p>
<p>更大的数据集将受益于规模化优化，因此请将此视为保守的最小容量。额外的字段和索引也会消耗少量容量，因此我们始终建议部署一个概念验证集群，以测量满足你需求的实际容量。</p>
<h2 id="Latency" class="common-anchor-header">延迟<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们从 <code translate="no">eu-west-1a</code> 的一台 c7i.large EC2 实例（一台小型 AWS 虚拟机）运行基准测试，该区域与集群所在的 AWS 区域相同。这一点比任何调优都更重要。仅在区域内打开一个连接就需要 1.48 毫秒（中位数），而从英国的一台笔记本电脑上则需要 15.04 毫秒：<strong>在任何搜索运行之前，耗时已是十倍</strong>。从笔记本电脑上看，每种配置测得的时间都是 16 到 17 毫秒，看起来没有差别。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>越短越好。从笔记本电脑上，仅打开连接就比我们测得的任何搜索都要耗时，足以掩盖不同配置之间的差异，因此我们在区域内进行基准测试。</span>
  </span>
</p>
<p>我们将居中后的策略 A 与<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>中的策略 B 进行了比较。策略 B 将 512 维方向向量以及高度和半径存储为标量字段，通过余弦搜索获取候选结果，然后进行精确重排序。仅靠余弦搜索只能找到真正 top 10 中的 0.745，因为它忽略了每个条目离中心有多远，但 200 个候选结果可以包含超过 0.999 的真正的 top 10，因此重排序几乎能恢复完整的真正 top 10。</p>
<p>下图的数据来自区域内测试：500 个查询，top 10，重复 3 次，前 50 个查询作为预热被丢弃。每个 Collection 都使用 precision-first 构建，每种配置都在同一会话中运行。<em>p50</em> 是延迟中位数；<em>QPS</em> 是每秒查询数；<em>peak QPS</em> 是我们测得的最高吞吐量。中位数在每次运行之间会有波动，因此我们以每批一个查询的方式将每种配置运行了四次：p50 是这四次运行的中位数，召回率和 peak QPS 取自第一次运行。</p>
<table>
<thead>
<tr><th>配置</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>A 居中，level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A 居中，level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B，200 个候选结果，level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B，1,000 个候选结果，level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>这两种设计在召回率和速度之间进行权衡。居中后的 A 在 <code translate="no">level=10</code> 时，以 3.75 毫秒达到 0.977 的 recall@10，在召回率高于 0.9 的所有配置中吞吐量最高，而且也最稳定：四次运行的中位数仅在 3.67 到 3.80 毫秒之间波动。B 使用 200 个候选结果时能找到更多，0.995，耗时 4.37 毫秒，但稳定性稍差：其中位数在 3.80 到 5.19 毫秒之间，峰值吞吐量低 23%。将 B 的 level 提高到 10，中位数大约增加 0.9 毫秒，即可达到 0.999；使用 1,000 个候选结果也能达到 0.999，但大约增加 2.2 毫秒。重排序本身很便宜：在区域内，对 200 个候选结果重排序耗时 0.15 毫秒，对 1,000 个候选结果耗时 0.51 毫秒。</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">在 Zilliz Cloud 中进行重排序</h3><p>策略 B 的重排序也可以在数据库中作为函数链运行（<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>包含相关代码）。这样，你的应用程序只需发送一个请求，就能直接取回双曲 top 10，而无需自己编写任何重排序代码。我们是在 Milvus 3.0.1 上测试的函数链，因此请确保你的 Zilliz 部署运行的是 3.0.1 或更高版本。</p>
<p>我们在同一会话、同一个 Collection 上，将它与在应用程序中执行重排序的 B 进行了对比测试，两者都使用 <code translate="no">level=10</code>：</p>
<table>
<thead>
<tr><th>配置</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>B，在应用程序中重排序，200 个候选结果</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B，在数据库中重排序，200 个候选结果</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B，在应用程序中重排序，1,000 个候选结果</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B，在数据库中重排序，1,000 个候选结果</td><td>超过 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>两种方式返回的结果相同：在 200 个候选结果时，500 个查询中有 499 个的 top 10 相同；在 1,000 个候选结果时，500 个中有 497 个相同。在 200 个候选结果时，两者很接近。数据库内重排序的中位数更低，为 4.70 毫秒，而应用程序内重排序为 5.27 毫秒，但各次运行的中位数有重叠（数据库内为 4.63 到 5.64 毫秒，应用程序内为 4.67 到 6.10 毫秒），而且其峰值吞吐量低 7%。在 1,000 个候选结果时，应用程序原本需要为每个查询接收并重排序 1,000 条结果，此时数据库内重排序在每次运行中都更快（6.41 到 7.39 毫秒，对比 7.67 到 8.89 毫秒），峰值吞吐量则是其 1.8 倍。</p><p>这取决于 level，不过这一点我们尚未解释。在 <code translate="no">level=1</code> 时，数据库中的 rerank 在每次运行中都更慢：200 个候选时中位数约慢 1.1 ms，1000 个候选时慢 1.6 ms。在数据库内部，延迟在 200 个候选、<code translate="no">level=5</code> 时最低（4.11 ms），而在同一 level 下 1000 个候选时最高（10.14 ms），每次运行均如此。请在你的集群上尝试几个 level。</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">与普通余弦索引的对比<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>与常规配置相比，双曲搜索的成本如何？我们在同一集群上加载了 128 万个 CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> 图像向量（512 维，使用余弦搜索，采用相同的 precision-first 构建）。我们使用真实的 CLIP 文本查询，在与居中的策略 A 相同的运行中对它们计时。每个模型的召回率都是相对于其自身的精确 top 10 计算的。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>每条线对应一个模型，随搜索 level 升高（从左到右）；高度表示召回率，每个点旁边的标注是其中位延迟。各 level 的延迟一致，因此两种模型的搜索成本相同。双曲模型的曲线起点较低，需要 level 10 才接近 CLIP。</span>
  </span>
</p>
<table>
<thead>
<tr><th>level</th><th>双曲，A 居中</th><th>p50</th><th>CLIP，余弦</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>在相同的 <code translate="no">level</code> 下，一次搜索的成本相同：513 维内积并不比 512 维余弦慢。区别在于向量的导航难易程度。CLIP 在 <code translate="no">level=1</code> 时 recall@10 达到 0.972；而居中的双曲向量需要 <code translate="no">level=10</code> 才能达到相同的召回率。</p>
<p>双曲向量并不总是更难导航。HypRAG 的作者<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup>使用 Faiss 的 HNSW 索引了他们的文本模型 HyTE-FH 和一个扁平基线 EucBERT，并报告符号翻转的双曲向量被发现得更可靠（recall@10 为 0.906，对比 0.891）且更快。他们没有做居中处理，而我们也没有对他们的向量测量过居中效果。他们的模型、数据和索引与我们的不同，因此这两个结果并不冲突：向量的导航难易程度取决于生成它们的模型。请测量你自己的模型。</p>
<h2 id="Takeaway" class="common-anchor-header">要点<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<ul>
<li><strong>在托管索引上，居中同样不可或缺。</strong> 如果不居中，Zilliz Cloud 每 7 个真实近邻中会漏掉超过 1 个；居中后，该服务在一次请求中即可达到 0.982 的 recall@10，无需 rerank，每次搜索约 4 ms。</li>
<li><strong>容量可预测。</strong> 在 80% 水位线下，1 CU 集群至少能容纳 280 万个这样的 513 维向量。</li>
<li><strong>双曲搜索的代价。</strong> 与同一集群上的普通 CLIP 余弦索引相比，在给定 level 下每次搜索的成本相同。要达到与 CLIP 相同的召回率，中位延迟多 0.61 ms，峰值吞吐量低 23%（在小测试集群上仍超过 2,000 QPS）。</li>
</ul>
<p>部署哪种设计取决于你最需要什么。无论选择哪种，请使用 precision-first 构建，并为策略 A 对文档进行居中处理。</p>
<table>
<thead>
<tr><th>目标</th><th>设计</th><th>设置</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>最简单；延迟最低且最稳定；吞吐量最高</td><td>A（居中）</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>召回率最高</td><td>B，200 个候选，在应用中 rerank</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>召回率最高，应用中无需 rerank 代码</td><td>B，200 个候选，在数据库中 rerank</td><td><code translate="no">level=10</code>，Milvus 3.0.1 或更高版本</td><td>0.999</td></tr>
</tbody>
</table>
<p>先精选再 rerank（shortlist-and-rerank）会以一些延迟和吞吐量为代价，换取约 0.02 的额外召回率；两个 rerank 位置在 500 次查询中有 499 次返回相同的 top 10。请注意，搜索 <code translate="no">level</code> 设置是一个请求时参数，因此你无需重建索引即可尝试不同的 level。</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">第 4 部分</a>将探讨双曲排序是否值得采用。</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>论文和代码将这个数字称为<em>时间坐标</em>。Lorentz 模型借用了狭义相对论的数学，其中一个坐标是时间，其余的是空间；这里与时间无关。在本系列中，这个名称仅保留在字段名 <code translate="no">h_time</code> 中，见第 2 部分的策略 B。 <a href="#fnref1" class="footnote-backref">↩</a></p></li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p></li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p></li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p></li>
</ol>
</section>
