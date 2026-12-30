---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: GPU 在 Embedding 上比 CPU 快多少？DGX Spark 基准测试
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: 在 DGX Spark 上，GPU BF16 嵌入数据比 CPU 快 18–24 倍，并在 50 ms P95 预算内持续保持 24–51 倍的 QPS。
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>这是我们关于为向量搜索管道选择硬件的系列文章中的第二篇。<a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">第 1 部分</a>比较了 Milvus 中用于向量搜索的 CPU 与 GPU 索引。本文涵盖搜索之前的步骤：将文档、图像和用户查询转换为 Embeddings。</em></p>
<p>如果你自行托管开源 Embedding 模型，硬件问题会出现两次。在摄取期间，你需要为数千或数百万个条目生成 Embedding，总运行时间才是关键。在在线服务期间，每个用户查询都必须在延迟预算内完成 Embedding，问题就变成一台机器能处理多少个请求。GPU 对这两项工作是否都值得？如果改用 BF16 来提速，检索质量会受损吗？</p>
<p>为了找出答案，我们在 <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> 上以三种设置运行了一个文本模型 <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a> 和一个图像模型 <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>：CPU FP32、GPU FP32 和 GPU BF16。根据结果，我们会这样做：</p>
<ul>
<li><p><strong>批量摄取：在 GPU 上生成 Embedding，并调整 batch size。</strong>与 CPU FP32 相比，在 GPU FP32 上对完整数据集生成 Embedding 的速度约快 7 倍，在 GPU BF16 上快 19–24 倍。最快的 batch size 随模型和精度而变化，因此并非越大越好。</p></li>
<li><p><strong>流量稳定的在线服务：使用支持动态批处理的 GPU。</strong>在 50 ms 的 P95 延迟预算下，GPU BF16 每秒处理的文本请求数是 CPU 的 51 倍，图像请求数是 CPU 的 24 倍。对于文本，仅动态批处理一项就将 GPU BF16 的吞吐量提升到逐个处理请求时的 7.8 倍。</p></li>
<li><p><strong>轻量流量：先测量你的 CPU。</strong>在 50 ms 的 P95 预算内，CPU 能维持每秒约 48 个文本请求和 26 个图像请求。如果你的流量保持在这个范围内，CPU 可能已经足够。</p></li>
<li><p><strong>BF16：用自己的数据验证，但预计变化很小。</strong>BF16 向量在数值上与 FP32 不同，但 SciFact 的 Recall@10 在三种设置下完全相同，Imagenette 的准确率在 3,925 张图像中仅相差一张。</p></li>
</ul>
<p>已经在 GPU 上运行 Embedding 但没有看到明显提升？请跳转到<a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">如果 GPU Embedding 没有快很多，该检查什么</a>。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">我们如何运行基准测试<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们在同一台 DGX Spark 上测试了两种常见的 Embedding 工作负载：</p>
<ul>
<li><p><strong>使用 <code translate="no">BGE-base-en-v1.5</code> 进行文本 Embedding。</strong>它生成 768 维向量，输入截断为 512 个 token。离线运行对 <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a> 数据集中 5,183 篇论文的标题和摘要生成 Embedding。在线运行使用从 SciFact 的 300 个测试查询中抽取的短查询。</p></li>
<li><p><strong>使用 <code translate="no">CLIP ViT-B/32</code> 进行图像 Embedding。</strong>它生成 512 维向量。离线运行对 <a href="https://github.com/fastai/imagenette">Imagenette</a>（160px v2）验证集中的 3,925 张 JPEG 图像生成 Embedding。在线运行每个请求发送一张压缩 JPEG，在测试期间解码并调整大小到模型的 224×224 输入。</p></li>
</ul>
<p>我们比较了三种设置：</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>设置</th><th>运行于</th><th>精度</th><th>在比较中的角色</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>32 位浮点数</td><td>CPU 基线</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>32 位浮点数（已禁用 TF32）</td><td>相同精度下的 CPU 与 GPU 对比</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>低精度带来的速度提升及其对质量的影响</td></tr>
</tbody>
</table>
</div>
<p>三种设置都运行一份常驻模型，并在推理侧使用相同的 10 个 CPU 核心。我们在计时前对每个模型进行了预热，为 GPU FP32 关闭了 TF32，并让每种设置都返回归一化的 FP32 向量。</p>
<p>我们单独测试了 BF16，因为在支持它的 GPU 上 16 位运算速度更快，但较低的精度会略微改变向量值。因此有必要检查检索结果是否也会变化。</p>
<p>基准测试涵盖两种场景：</p>
<ul>
<li><p><strong>离线摄取。</strong>调用方将条目分组为批次。我们测量了单条延迟和生成完整数据集 Embedding 的时间。</p></li>
<li><p><strong>在线服务。</strong>每个请求携带一个条目。我们测试了服务器逐个处理请求以及使用服务端动态批处理的情况。</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>图 1：离线摄取发送调用方准备好的批次。在线服务接收单条请求，服务器可以将其分组为批次。</span>
  </span>
</p>
<p>关于范围的说明：所有测试都在一台 DGX Spark（GB10）上运行，其 CPU 和 GPU 共享 128 GB 内存。CPU 基线使用了其 20 个 Arm 核心中的 10 个，两个模型都是 base 规模。不同的 CPU、不同的 GPU 或更大的模型都会改变这些比例，因此请将它们视为参考点而非固定值。</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">离线摄取：GPU 能节省多少时间<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">单条延迟已经有利于 GPU</h3><p>我们选取了 300 个文本样本和 300 个图像样本，对每种设置运行五轮，一次处理一个条目：每个条目只有在前一个条目返回后才开始。我们报告 P50 中位数和第 95 百分位（P95），后者展示尾部延迟。</p>
<p><strong>单条延迟，P50 / P95（毫秒）</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（文本）</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32（图像）</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>对于文本，中位延迟从 CPU FP32 上的约 67 ms 下降到 GPU FP32 上的略高于 10 ms，以及 GPU BF16 上的约 3.5 ms。对于图像，它从 16.28 ms 下降到 6.65 ms 和 3.07 ms。即使一次只处理一个条目，GPU 也明显更快。</p>
<p>不过，真实的摄取任务不会一次只运行一个条目。它们将条目分组为批次，这正是 GPU 的并行性更有用武之地的地方。</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">完整数据集运行时间</h3><p>Batch size 是模型在一次推理调用中处理的条目数量。批次太小会留下算力闲置。批次太大会遇到各种限制，如 GPU 内存、输入长度以及预处理向模型提供数据的速度。因此我们测试了 1、8、32 和 64 这些 batch size。每种设置都按相同顺序处理完整数据集，每个 batch size 运行三轮。我们选出中位运行时间最快的 batch size，然后用它再运行三轮进行确认。计时包括最后的不完整批次。</p>
<p>离线运行使用四个常驻预处理 worker 和一个模型实例。图像计时从内存中的压缩 JPEG 开始，涵盖解码、预处理、推理、数据传输和归一化，直到所有向量在 CPU 内存中可读为止。不包括磁盘 I/O、模型加载、向量插入和索引构建。</p>
<p><strong>生成完整数据集 Embedding 所需的时间</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型（数据集大小）</th><th>设置</th><th>测试中最快的 batch size</th><th>完整数据集耗时</th><th>相比 CPU 的加速比</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（5,183 个条目）</td><td>CPU FP32</td><td>1</td><td>370.76 s</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183 个条目）</td><td>GPU FP32</td><td>8</td><td>51.33 s</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183 个条目）</td><td>GPU BF16</td><td>8</td><td>15.68 s</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 张图像）</td><td>CPU FP32</td><td>64</td><td>36.62 s</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 张图像）</td><td>GPU FP32</td><td>64</td><td>5.35 s</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32（3,925 张图像）</td><td>GPU BF16</td><td>32</td><td>1.96 s</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>对于 5,183 个文本条目，GPU FP32 将总时间从 370.76 秒缩短到 51.33 秒（7.22 倍），GPU BF16 将其缩短到 15.68 秒（23.64 倍）。对于 3,925 张图像，GPU FP32 将其从 36.62 秒缩短到 5.35 秒（6.85 倍），GPU BF16 缩短到 1.96 秒（18.65 倍），即每秒约 2,000 张图像。</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">为什么更大的 batch 并不总是更快</h3><p>最佳 batch size 因模型和设置而异：</p>
<ul>
<li><p>在使用 GPU BF16 的 <code translate="no">CLIP ViT-B/32</code> 上，将 batch size 从 8 增加到 32，总时间从 2.57 秒缩短到 1.99 秒，但增加到 64 时略有回升，达到 2.02 秒。</p></li>
<li><p>在使用 GPU BF16 的 <code translate="no">BGE-base-en-v1.5</code> 上，batch size 8 和 64 的完成时间几乎相同：15.81 秒和 15.82 秒。</p></li>
<li><p>在使用 CPU FP32 的 <code translate="no">BGE-base-en-v1.5</code> 上，batch size 1 是我们测试过的最快设置。</p></li>
</ul>
<p>在不同模型、输入长度、硬件和管道之间，不存在唯一的最佳 batch size。在确定摄取配置之前，请先在自己的输入上测试几种大小。</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">在线服务：延迟预算内能容纳多少个请求<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在线流量与摄取的工作方式不同。调用方无法准备批次；用户独立发送请求，每个请求一个条目，新请求经常在之前的请求仍在运行或排队等待时到达。</p>
<p>高 QPS 只有在请求按时完成时才有意义。服务器可能会报出很高的 QPS 数字，而请求却在长队列中等待，这对实时应用没有帮助。重要的是服务器在延迟预算内能维持的最高吞吐量，因此我们同时跟踪两个指标：</p>
<ul>
<li><p><strong>P95 延迟：</strong>95% 的请求在此时间内完成。</p></li>
<li><p><strong>QPS：</strong>每秒成功完成的请求数。</p></li>
</ul>
<p>我们为 Embedding 服务设置了两个 P95 预算：50 ms 和 100 ms。计时从客户端发送请求开始，直到它收到完整向量为止，包括排队、预处理、推理和响应。客户端和服务器运行在同一台机器上，通过 TCP 环回通信，各自拥有 10 个 CPU 核心。</p>
<p>这些预算只涵盖 Embedding 服务。一个完整的 RAG 请求还需要网络、向量搜索和 LLM 生成的时间。</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">通过固定并发找到负载范围</h3><p>在测量吞吐量之前，我们通过固定并发测试找到了每种设置的工作范围。固定并发保持一定数量的请求在途：一个请求一完成，客户端就发送下一个。我们逐步提高该数字，每个级别运行 60 秒，并重复三次。例如，在 CPU FP32 上，50 ms 的 P95 预算在文本和图像上分别能承受最多 3 个和 2 个并发请求。在 100 ms 时，我们测试过仍能满足预算的最高级别分别是 8 和 6。</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">延迟预算下的持续吞吐量</h3><p>接下来，我们模拟了独立到达。客户端以随机间隔发送请求，无论之前的请求是否已经返回。每个发送速率运行五分钟，使用不同的随机种子重复三次。只有满足以下所有四个条件，速率才算可持续：</p>
<ol>
<li><p>所有三轮都在 P95 预算之内。</p></li>
<li><p>每轮中的失败和超时保持在 0.1% 或以下。</p></li>
<li><p>服务器跟上了客户端的发送速率。</p></li>
<li><p>队列没有持续增长。</p></li>
</ol>
<p>对于每种设置，我们都测试了逐个处理和动态批处理两种方式，然后报告较高的可持续 QPS，取三轮的中位数。每个请求携带一个输入，因此这里的 QPS 等于每秒生成的向量数。</p>
<p><strong>P95 预算内的最高可持续 QPS</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>模型</th><th>P95 预算</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（文本）</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2,467.15</td></tr>
<tr><td>BGE-base-en-v1.5（文本）</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2,488.39</td></tr>
<tr><td>CLIP ViT-B/32（图像）</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32（图像）</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table><p>在 50 毫秒的延迟预算下，GPU FP32 处理文本的 QPS 是 CPU 的 16.92 倍，处理图像的是 13.21 倍。GPU BF16 处理文本达到 51.31 倍，处理图像达到 23.83 倍。将预算翻倍至 100 毫秒后，CPU 的文本吞吐量从 48 QPS 提升到 76 QPS，但 GPU BF16 几乎未变，仅从 2,467 微升至 2,488。</p>
<p>GPU 的计算能力只是其中一部分。服务器如何调度传入请求也产生了巨大差异。</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">动态批处理：GPU 如何应对逐个到达的请求<button data-href="#Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>GPU 最适合处理批量数据，但在线客户端每个请求只发送一个条目。如果服务器在请求到达时立即处理，GPU 的大部分并行能力将处于闲置状态。动态批处理是常见的解决方案。服务器将传入请求在队列中保留极短的时间窗口，将已到达的请求组合成一个批次，运行一次推理，然后将每个结果返回给对应的调用方。</p>
<p>对于在 GPU BF16 上运行、延迟预算为 50 毫秒的 <code translate="no">BGE-base-en-v1.5</code>，逐个处理请求的最高吞吐量为 316.62 QPS。启用动态批处理（最大等待 3 毫秒，最大批量大小为 16）后，持续吞吐量提升至 2,467.15 QPS，提高了 7.8 倍。三轮测试中最差的 P95 延迟为 36.94 毫秒，仍在 50 毫秒的预算之内。动态批处理是 GPU 在线性能大幅领先的主要原因之一。</p>
<p>但并非所有场景下它都有帮助。等待凑齐批次会消耗一部分延迟预算。如果请求到达过于稀疏，等待的代价可能超过批处理带来的收益。</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">BF16 会降低检索质量吗？<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>更快的 Embeddings 只有在检索质量保持不变的情况下才有意义。因此，我们检验了每种配置生成的向量在文本检索任务和图像分类任务上的表现是否存在差异。</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">SciFact 上的文本检索<button data-href="#Text-retrieval-on-SciFact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>我们使用了 SciFact 的 300 条测试查询。每种配置都以各自的精度对查询和文档进行嵌入。三种配置随后都在 CPU 上以 FP32 执行完全相同的内积搜索，因此近似索引设置不会影响对比结果；只有 Embeddings 不同。</p>
<ul>
<li><p><strong>Recall@10：</strong> 每条查询的相关文档出现在前 10 条结果中的比例。</p></li>
<li><p><strong>nDCG@10：</strong> 同时考虑了相关文档是否出现以及它们的排名高低。</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指标</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>三种配置下的 Recall@10 完全相同。BF16 的 nDCG@10 没有下降，反而略微更高（0.7424 vs. 0.7404），这一差异足够小，可以视为没有变化。</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Imagenette 上的图像分类<button data-href="#Image-classification-on-Imagenette" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>我们使用了 Imagenette 的 3,925 张验证图像。10 个类别名称的文本 Embeddings 在每种配置下都来自 CPU FP32。每种配置对图像进行嵌入，每张图像被分配与它相似度最高的类别。我们统计了 top-1 准确率。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指标</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Imagenette top-1 准确率</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>正确预测数（共 3,925 张）</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>三种配置的准确率基本相同。BF16 多正确分类了一张图像。</p>
<p>BF16 向量在数值上确实与 FP32 向量存在差异，但在这些模型、数据集和任务上，我们未发现下游指标有任何下降。这并不意味着 BF16 在其他模型或数据上永远不会带来质量损失。如果准确性对您的应用至关重要，请在您自己的数据和真实检索任务上比较 BF16 和 FP32。</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">如何为 Embedding 选择 CPU 或 GPU<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>工作负载</th><th>建议起点</th></tr>
</thead>
<tbody>
<tr><td>批量导入或回填</td><td>GPU。测试几种批量大小，并在质量检查后尝试 BF16。</td></tr>
<tr><td>流量稳定或较高的在线服务</td><td>GPU 并启用动态批处理。根据您的请求到达率和延迟预算调整最大等待时间和最大批量大小。</td></tr>
<tr><td>流量较低的在线服务</td><td>先在真实流量下评估 CPU 的处理能力。它可能已经满足您的延迟和 QPS 目标。</td></tr>
<tr><td>对准确性敏感的应用</td><td>先建立 FP32 基线，然后在 Recall@K、排序质量和真实查询上比较 BF16，而不只是比较原始向量的差异。</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">如果 GPU Embedding 没有快很多，该检查什么<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一个常见的抱怨是这样的：有人将 Embedding 模型迁移到 GPU 上，逐个请求地提供服务，然后发现 GPU 利用率很低，吞吐量几乎没有提升。根据这些测试结果，可以检查以下五个方面：</p>
<ol>
<li><p><strong>条目是否被逐个嵌入？</strong> 对于导入，请发送批次。对于在线服务，请启用动态批处理。在此次测试中，动态批处理将 GPU BF16 的文本吞吐量从 316.62 QPS 提升到 2,467.15 QPS。</p></li>
<li><p><strong>批量大小是否经过调优？</strong> 太小会让 GPU 闲置。太大会遇到内存、输入长度或预处理限制。像我们测试 1、8、32 和 64 那样，测试几种不同的批量大小。</p></li>
<li><p><strong>预处理能否跟上？</strong> 文本的分词和图像的解码发生在模型运行之前，它们的速度限制着更大批次能带来多少收益。我们的离线测试使用了四个常驻的预处理进程。</p></li>
<li><p><strong>您是否仍在使用 FP32？</strong> GPU BF16 完成完整数据集的速度约为 GPU FP32 的 3 倍（文本为 15.68 秒 vs. 51.33 秒，图像为 1.96 秒 vs. 5.35 秒）。切换前请检查质量。</p></li>
<li><p><strong>流量是否过于稀疏而无法批处理？</strong> 当请求很少时，动态批处理几乎没有请求可聚合，等待时间会消耗您的延迟预算。在这种流量水平下，CPU 可能同样能很好地满足您的需求。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">结论<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在这台 DGX Spark 上，只要任务以批次方式到达，GPU 就能大幅缩短批量导入的嵌入时间，并在相同的延迟预算内服务更多的在线请求。BF16 带来了另一个显著的加速，而且在我们这两项任务上没有任何可测量的质量下降。CPU 仍有一席之地：对于流量较低的在线服务，它可能无需额外硬件即可满足您的目标。</p>
<p>Embedding 是整个流水线的前半部分。关于搜索部分，请参阅 <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">第 1 部分：GPU 是否总是比 CPU 更快地进行向量搜索？</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">在您自己的数据上对 Embedding 进行基准测试<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/embeddings.md">PyMilvus 模型库</a>封装了 Sentence Transformers 和 BGE-M3 等开源模型，因此您可以通过一个脚本生成 Embeddings 并将其插入 Milvus。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社区</a>，与其他开发者交流 Embedding 配置和基准测试经验。</p></li>
<li><p><a href="https://milvus.io/office-hours">预约一次免费的 Milvus Office Hours 时段</a>，与我们的工程师一起梳理您的流水线。</p></li>
</ul>
