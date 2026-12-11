---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: 使用两阶段 Jev 重排序改进向量图 RAG
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: 向量图 RAG 结合了 Milvus 中的多跳检索与两阶段 Jev 重排序，以提升证据召回率并改善所观察到的质量-延迟权衡。
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>在 <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLMs in Agentic Search</a> 中，我们测试了 Jev——一个返回结构化决策的模型——在诸如决定搜索 Agent 何时停止以及对其记忆进行重排等任务上的表现。这些判断在搜索工作流中频繁出现，而应用通常只需要一个分数或一个是/否答案。</p>
<p>这一次，我们在 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a> 中继续了这项工作，这是我们基于 Milvus 的开源多跳检索项目。它将实体、关系和源段落存储在 Milvus 中，并通过 ID 相互关联。向量搜索找到起始点，ID 查找扩展关联图，而无需单独的图数据库。</p>
<p>原始设计已经通过单次 LLM 关系选择过程实现了强大的多跳召回率。我们希望保留这种检索质量，同时减少重排时间。我们的首次 Jev 集成保持了 Milvus 搜索和图扩展不变；最新版本还会评估这些关系返回的源段落。</p>
<p>现在，我们已将两阶段 Jev 流水线集成到项目中。Jev 首先选择关系，然后对其源段落与直接向量搜索得到的候选段落一起排序。在 MuSiQue 和 2Wiki 上，更新后的流水线将 Jev 1.13 的平均 Recall@5 提升了 6.03 个百分点。两阶段 Jev 1.14 达到 86.61%，在我们比较的配置中最高。</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">两阶段 Jev 重排带来了哪些变化<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>更新后的流水线保留相同的实体搜索、关系搜索和图扩展。随后，Jev 会做出两组判断。</p>
<p><strong>第一阶段：选择关系。</strong> Jev 根据问题对扩展后的关系进行评分。它需要保留通向证据的连接，包括那些本身无法回答问题的中间关系。我们检索这些关系的来源段落，并将其与通过直接向量搜索找到的段落合并。去重后，两条检索路径都会为段落候选池做出贡献。</p>
<p><strong>第二阶段：对段落进行排序。</strong> Jev 评估完整的候选段落，并根据它们对回答问题的帮助程度进行评分。我们使用这些分数对最终检索结果进行排序。</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">两个 Jev 阶段如何融入 Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>多跳检索需要连接可能分散在不同段落、并以不同名称表述的事实。如果问题遗漏了将段落与答案联系起来的实体，相关段落可能很难被找到。Vector Graph RAG 将语义搜索与实体关系相结合，使检索能够沿着这些连接进行。</p>
<p>在索引期间，我们从源文本中提取实体和关系。实体、关系和段落分别存储在 Milvus 中，并通过 ID 相互关联。实体和关系嵌入用于支持初始相似度搜索；随后通过 ID 查找沿图连接获取对应的源文本。</p>
<p>这为项目带来了一个实际的架构优势：向量数据库同时保存了逻辑图。多跳证据检索使用 Milvus 同时进行相似度搜索和关联数据查询，无需额外引入独立的图数据库。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG 将其逻辑图存储在 Milvus 中，并结合向量搜索与基于 ID 的扩展来检索关联证据。</p>
<p>考虑一个这样的问题：</p>
<p><em>对于 2 型糖尿病的一线治疗，应考虑哪些副作用？</em></p>
<p>假设语料库在一个段落中将二甲双胍确定为一线治疗药物，并在另一个段落中描述了其不良反应。问题从未提到二甲双胍。检索需要识别该药物，然后沿着其连接找到副作用证据。</p>
<p>下面的前四个步骤描述了原始检索路径。Jev 的改动在适用处标注，随后是新增的段落排序步骤。</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1. 检索起始实体和关系</h3><p>系统从问题中提取实体并搜索匹配的实体。与此同时，它使用完整问题搜索相关关系。两种搜索都使用向量相似度。在此示例中，实体“2 型糖尿病”和“不良反应”，以及“糖尿病影响血糖”这样的关系，成为扩展的起始点。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>实体搜索和关系搜索为图扩展建立了互补的起始点。</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2. 扩展子图</h3><p>ID 查找沿着检索到的实体和关系上记录的连接进行。从糖尿病和不良反应实体出发，扩展可以到达二甲双胍，以及将该药物与疾病及其副作用联系起来的关系。再一跳可以引入研发历史。未命名的药物现在已进入检索范围，同时还有可能需要过滤的分支。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>图扩展通过 ID 查找发现未命名的药物以及其他关联关系。</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3. 选择有助于回答问题的关系</h3><p>原始流水线在一次选择过程中将问题和扩展后的候选关系发送给 LLM。它保留治疗关系 R1 和不良反应关系 R2，同时过滤掉药物研发历史和血糖影响等分支。有用的中间连接仍然可用，可引导检索找到证据。标识二甲双胍的连接就是其中之一。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>一次关系选择过程保留了问题所需的治疗和不良反应连接。</p>
<p>在两阶段配置中，第一个 Jev 阶段接管了同样的关系选择任务。</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4. 检索源段落</h3><p>系统沿着选定的关系返回到它们的源段落。在此示例中，R1 指向 P01 和 P03，而 R2 指向 P02。这些 ID 导向原始文本，成为生成答案的证据。图关系一路引导检索回到支持它们的段落。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>选定的关系通过存储在 Milvus 中的段落 ID 返回到原始源文本。</p>
<p>整个检索路径使用 Milvus 来存储实体、关系和段落。它在进行单次关系选择之前跨多跳连接证据，因此无需迭代的 Agent 搜索循环即可检索关联事实。</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5. 使用 Jev 合并并重排源段落</h3><p>在关系选择之后，我们还发现了一个机会。R1 可能同时检索到 P01（治疗概述）和 P03（侧重研发历史的段落）。两者都支持选定的关系，但它们在回答副作用问题方面的价值不同。</p>
<p>过滤掉研发历史关系并不一定会移除 P03：它仍然可能是保留的治疗关系 R1 的来源。对段落本身进行评估，为流水线提供了另一种改善最终证据排序的方法。</p>
<p>在固定的基准测试方案中，我们最多保留 64 个关系，并按照轮流顺序扩展它们的来源。我们将这些段落与直接检索结果的前 10 个交错合并，按全文去重，并将候选池上限设为 16 个段落。Jev 对完整段落进行评分；平分时保持原有顺序。</p>
<p>在此示例中，图检索返回 P01、P02 和 P03。直接向量搜索再次找到 P02，并新增 P04。去重后剩下以下四个段落：</p>
<table>
<thead>
<tr><th><strong>段落</strong></th><th><strong>检索途径</strong></th><th><strong>段落中的证据</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>选定的关系</td><td>确定一线治疗</td></tr>
<tr><td>P02</td><td>关系与直接搜索</td><td>描述不良反应</td></tr>
<tr><td>P03</td><td>选定的关系</td><td>讨论研发历史</td></tr>
<tr><td>P04</td><td>直接向量搜索</td><td>提供用药注意事项</td></tr>
</tbody>
</table>
<p>现在，Jev 会根据问题对这四个段落进行评分。P02 应该排名靠前，因为它直接回应了问题。P01 确定了问题所指的药物，P04 补充了相关注意事项。P03 可能会在排序中下降，尽管它仍然是治疗关系的合法来源。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>第二阶段根据内容对合并后的段落进行排序。此处显示的分数仅供说明。</p>
<p>Jev 在此处的角色是重排。我们仍然在数据摄取期间使用 LLM 进行文档三元组提取、查询实体提取和最终答案生成。</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">从原始流水线到两阶段 Jev 的评估<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">原始流水线已经带来了强大的召回率</h3><p>在项目最初的三个数据集评估中，Vector Graph RAG 达到了 <strong>87.8% 的平均 Recall@5</strong>，是所比较方法中的最高平均值。历史对比包括 NV-Embed-v2（80.2%）和 HippoRAG 2（87.1%）。</p>
<table>
<thead>
<tr><th><strong>历史配置</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>平均值</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>这些<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">历史结果</a>确立了原始设计的检索质量。本文后续的两阶段 Jev 结果涵盖 MuSiQue 和 2Wiki，并有其自身的双数据集平均值。</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">首次 Jev 集成保持了检索架构不变</h3><p>随着多跳检索路径就位，我们关注了关系选择所花费的时间。向量搜索和 ID 查找相对较快。LLM 仍然需要阅读并评估扩展后的关系集（可能包含数百或数千个候选），然后返回其选择。</p>
<p>我们的首次 Jev 实验保留了搜索、图扩展和段落查找。我们只更改了关系重排器：将问题和候选关系发送给 Jev，并使用其结构化判断对它们进行排序和过滤。这让我们能够在相同的基于 Milvus 的检索架构中测试决策模型。</p>
<p>在早期的 MuSiQue 和 HotpotQA 评估中，Jev 的表现优于 GPT-4o-mini，但落后于 GPT-5-mini，在 MuSiQue 更难的多跳问题上差距更大。更强的 LLM 配置仍然是有效的检索选项；下一个任务是在保留基于图的证据发现的同时改进 Jev 配置。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>早期的 MuSiQue 和 HotpotQA 对比展示了首次 Jev 实验中使用的 Vector Graph RAG 配置。</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">两阶段的召回率与额外的模型 API 时间</h3><p>当前的对比涵盖 MuSiQue 和 2Wiki 各 1,000 个问题，两个数据集权重相同。Recall@5 度量在前五个检索结果中找到的真实支持证据所占比例。它独立于答案生成，衡量证据检索。</p>
<p>这是与之前文章中的 MuSiQue 和 HotpotQA 实验不同的评估。该表包含 Vector Graph RAG 配置的项目运行结果，以及 NV-Embed-v2 和 HippoRAG 2 的已发布基线汇总。</p><table>
<thead>
<tr><th><strong>检索配置</strong></th><th><strong>平均 Recall@5</strong></th><th><strong>额外模型 API 时间</strong></th><th><strong>计时依据</strong></th></tr>
</thead>
<tbody>
<tr><td>使用 NV-Embed-v2 的纯向量检索</td><td>73.10%</td><td>0 秒</td><td>无额外调用</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 秒</td><td>参考</td></tr>
<tr><td>使用 GPT-6 Luna 的向量图 RAG</td><td>82.70%</td><td>5.35 秒</td><td>实测</td></tr>
<tr><td>使用 DeepSeek V4.1 Flash 的向量图 RAG</td><td>83.34%</td><td>10.97 秒</td><td>实测</td></tr>
<tr><td>使用 Jev 1.13 单阶段的向量图 RAG</td><td>80.04%</td><td>2.28 秒</td><td>实测</td></tr>
<tr><td>使用 Jev 1.13 两阶段的向量图 RAG</td><td>86.07%</td><td>3.13 秒</td><td>实测</td></tr>
<tr><td>使用 Jev 1.14 两阶段的向量图 RAG</td><td>86.61%</td><td>≈4.9 秒</td><td>直接 API 估算</td></tr>
</tbody>
</table>
<p>LLM 配置使用中等推理的 GPT-6 Luna 和低推理的 DeepSeek V4.1 Flash。Luna 的 xhigh 设置速度较慢，但召回率相似；Flash 的 high 设置在部分问题上耗尽了输出限制。</p>
<p>将模型保持为 Jev 1.13，从仅关系评分转向更新的两阶段流程，平均 Recall@5 提高了<strong>6.03 个百分点</strong>，而记录的额外模型时间从 2.28 秒增加到 3.13 秒。该比较同时包含段落重排序和变更后的段落候选池；它没有单独区分任一变更的贡献。</p>
<p>两阶段 Jev 1.13 配置在 Recall@5 上也超过了两种 LLM 重排序器，并且在这些运行中记录的额外模型时间更少。对于这种检索设计来说，这是一个有用的结果，但受下文所述的时间差异影响。</p>
<p>Jev 1.14 将平均 Recall@5 提升至<strong>86.61%</strong>。它提供了本次比较中召回率最高的选项，而 Jev 1.13 保留了更低的记录模型时间。根据所显示的计时，两种两阶段配置均位于质量-延迟帕累托前沿。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>两阶段 Jev 配置扩展了观察到的召回率/API 时间前沿。Jev 1.14 和 HippoRAG 2 包含估算时间。</p>
<p>这些时间不包括嵌入、检索和答案生成。零表示没有额外的模型调用。Jev 1.14 的约 4.9 秒是校准后的直接 API 估算值，HippoRAG 2 的时间是参考估算值。不同运行中的服务提供商条件、并发性和测试日期有所不同。该图描述的是观察到的权衡关系；它并不是受控的端到端延迟基准。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">评估报告</a>记录了测量详情。</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">使用两阶段决策评分扩展向量图 RAG<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量图 RAG 已经在 Milvus 中提供了多跳证据检索，具有高召回率，且无需单独的图数据库。两阶段 Jev 流程建立在这一基础之上：图关系负责发现连接，段落评分改善源证据的排序方式。Jev 1.13 的增益显示了在现有检索架构中优化这些决策的价值。</p>
<p>现在，在选择向量图 RAG 设置时，我会将两阶段 Jev 配置与 LLM 关系重排序放在一起评估。当前的比较提供了两个有用的选项：Jev 1.13 的记录额外模型时间较低，Jev 1.14 在测试配置中召回率最高。</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">试用两阶段 Jev 重排序的向量图 RAG<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/zilliztech/vector-graph-rag">向量图 RAG 仓库</a>和<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">重排序指南</a>涵盖了配置。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">评估报告</a>包含固定的配置方案、计时方法，以及重放已保存分数或评估您自己的索引的说明。您可以在<a href="https://github.com/zilliztech/vector-graph-rag/issues">项目的 GitHub Issues</a>中分享问题和结果。</p>
<p>如需更多背景信息，请参阅<a href="https://docs.typesafe.ai/introduction">Jev 文档</a>和<a href="https://arxiv.org/abs/2502.14802">HippoRAG 2 论文</a>。</p>
