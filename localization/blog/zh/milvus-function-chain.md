---
id: milvus-function-chain.md
title: Milvus 函数链：在单个请求中使用您的业务逻辑进行搜索与重排序
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: Milvus 3.0 函数链在单个搜索请求内运行重排序逻辑，涵盖从新鲜度衰减到 XGBoost 模型的多种策略。
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>假设有人搜索“适合小型办公室的深色木质办公桌”。向量搜索返回了几款照片和描述与查询匹配的办公桌。然而，最接近的匹配结果可能远超购物者的预算，或者差评多得让人犹豫。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>图 2：针对“适合小型办公室的深色木质办公桌”的语义搜索结果。最强的语义匹配售价 7,999 美元，30 天内售出 10 件。</span>
  </span>
</p>
<p>最接近的语义匹配并不总是对业务最有利的结果。价格、销量和客户评分都会影响哪款办公桌应该排在第一位。同样的问题也出现在企业知识库中，文档的版本、最后更新时间和来源可能与语义相关性同样重要。</p>
<p>其中一些需求属于过滤条件。如果购物者设置了最高价格或最低评分，你可以排除超出这些限制的产品。排序则不同：可能有多个商品符合条件，而价格偏好、评分和销量等信号决定了它们的顺序。</p>
<p>开发人员通常在应用程序中处理这种排序。他们从向量数据库中检索候选结果，为每个结果计算特征，调用排序模型，然后对结果重新排序。如果你曾经从 Milvus 拉取过比 top-K 大得多的结果集，只是为了在自己的代码中按评分或上架日期重新排序，你就会知道其中的代价：额外的数据传输、一个需要维护的额外服务，以及那些根本没有进入 top-K 的候选结果。Milvus 3.0 引入了 Function Chain，将特征计算、分数组合和模型重排直接融入搜索请求本身。你可以在搜索过程中应用业务排序，而无需在应用程序中维护单独的排序工作流。它在同一个搜索请求中与过滤条件协同工作：过滤条件缩小候选范围，Function Chain 决定它们的顺序。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>图 3：借助 Function Chain，Milvus 在一个请求中完成候选检索、业务特征计算、XGBoost 评分，并返回重排后的结果。</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">将重排功能迁入数据库<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当你请求前三条结果时，仅按语义相似度计算，前三条可能是 A、B 和 C。一旦加入产品属性，前三条可能会变成 E、C 和 A。如果应用程序只收到 A、B 和 C，它就永远没有机会对 E 进行评分。</p>
<p>在数据库内部运行排序逻辑，让你可以在候选池被缩小到应用程序收到的结果之前，将这些信号应用于更大的候选池。这样，像 E 这样更合适的商品就能入选。应用程序需要传输的候选结果更少，需要协调的步骤也更少。</p>
<p>从一个简单的示例开始：将语义相关性与商品新鲜度相结合来重排候选结果。原始的上架时间戳只记录了商品的上架时间。它与相似度分数不在同一个量纲上，也无法表达较旧商品应以多快的速度降低权重。因此，该示例使用 <code translate="no">decay</code> 将上架时间戳转换为 0 到 1 之间的 <code translate="no">freshness</code> 分数，然后使用 <code translate="no">num_combine</code> 将语义相关性权重设为 0.8、<code translate="no">freshness</code> 权重设为 0.2。</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>这两个 <code translate="no">.map()</code> 调用执行不同的任务。第一个对 <code translate="no">release_epoch</code> 应用指数衰减，并将结果存储到 <code translate="no">freshness</code> 中。当 scale 设置为 180 天时，180 天前上架的商品会获得 0.5 的新鲜度分数。</p>
<p>第二个 <code translate="no">.map()</code> 读取原始的 <code translate="no">$score</code> 和新计算出的 <code translate="no">freshness</code>，取它们的加权和，然后将其写回 <code translate="no">$score</code>。由于链在 L0 阶段运行，Milvus 会自行按新的 <code translate="no">$score</code> 对候选结果重新排序。</p>
<p><code translate="no">freshness</code> 只存在于链内部，因此你无需提前将其存储到 Collection 中。要添加另一个排序信号，只需添加一个 <code translate="no">.map()</code> 步骤，并复用链中先前计算的特征即可。</p>
<p>在设置权重之前，请检查向量搜索结果的分数量级和排序方向，尤其是在使用不同的<a href="https://milvus.io/docs/metric.md">距离度量</a>时。</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Function Chain 能计算什么<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>除了 <code translate="no">decay</code> 和 <code translate="no">num_combine</code> 之外，Function Chain 还支持取整和基于模型的评分：</p>
<table>
<thead>
<tr><th>能力</th><th>用法</th><th>阶段</th></tr>
</thead>
<tbody>
<tr><td>组合数值信号（<code translate="no">num_combine</code>）</td><td>将点击量和销量组合成流行度分数，或为相关性和质量分数分配不同的权重。</td><td>L0, L1, L2</td></tr>
<tr><td>应用衰减（<code translate="no">decay</code>）</td><td>将时间、距离或价格偏好转换为连续分数。结果离偏好值越远，分数越低。</td><td>L0, L1, L2</td></tr>
<tr><td>对数值进行取整（<code translate="no">round_decimal</code>）</td><td>将数值四舍五入到下一步计算所需的小数位数。</td><td>L0, L1, L2</td></tr>
<tr><td>使用 XGBoost 评分（<code translate="no">xgboost</code>）</td><td>使用经过训练的 XGBoost 模型对多个结构化特征进行候选评分，捕捉固定权重难以表达的关系。</td><td>L0</td></tr>
<tr><td>对文本进行重排（<code translate="no">rerank_model</code>）</td><td>使用受支持的重排服务来评估每个候选文本对查询的回答程度。</td><td>L2</td></tr>
</tbody>
</table>
<p>当偏好逐渐变化时，<code translate="no">decay</code> 非常有用。例如，在新闻搜索中，较旧的文章可以逐步降低权重，而不是突然被截断。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>图 4：指数衰减将商品年龄转化为新鲜度分数：新上架时为 1.00，180 天时为 0.50，360 天时为 0.25。</span>
  </span>
</p>
<p>同样的模式也适用于距离和价格等其他数值字段。调整参考点、衰减规模和权重可以形成不同的排序策略。对历史记录的搜索可以围绕用户关心的日期展开，而对最新新闻的搜索则可以给新鲜度更高的权重。</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">从手工规则到基于模型的重排<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当你只有少数几个关系清晰的信号时，手工规则通常就足够了。一旦排序涉及许多以非线性方式交互的特征，固定权重就很难捕捉实际的业务目标。</p>
<p>Function Chain 可以运行经过训练的 XGBoost 模型，将特征计算与模型评分连接起来。在电商搜索中，你可以使用 <code translate="no">num_combine</code> 从点击量和销量中得出流行度，使用 <code translate="no">decay</code> 对价格偏好和新鲜度进行评分，然后将这些特征连同语义分数和评分一起传入 XGBoost，生成新的排序分数。</p>
<p>你可以离线训练 XGBoost 模型，以 UBJ 格式导出，将其作为文件资源注册到 Milvus 中，并在 L0 阶段运行推理。模型直接消费链中计算的特征，因此应用程序无需重新组装候选数据。<a href="https://milvus.io/docs/rerank-with-xgboost.md">使用 XGBoost 进行重排</a>一文会逐步介绍这些步骤。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>图 5：Function Chain 将商品字段转化为特征（价格亲和度、新鲜度和流行度），并将这些特征连同语义分数和评分一起传递给 XGBoost 模型。</span>
  </span>
</p>
<p>除 XGBoost 之外，你还可以使用 <code translate="no">rerank_model</code> 调用受支持的文本重排模型或服务，例如 cross-encoder、Voyage AI 或 Cohere。这些模型会同时读取查询和每个候选文本，因此能更精确地判断哪个段落真正回答了问题。</p>
<p>这两种模型类型满足不同的需求。XGBoost 更适合组合结构化业务特征，而文本重排器则侧重于内容与查询的匹配程度。请选择与你的排序目标相匹配的函数和模型。</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">选择重排运行时机：L0、L1 或 L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>除了选择如何对候选结果进行评分之外，Function Chain 还允许你选择何时进行评分。Milvus 搜索分阶段运行：每个 QueryNode 搜索其 segment 并合并结果，然后 Proxy 合并所有 QueryNode 的结果。Function Chain 可以挂载到该流程中的三个位置：</p>
<table>
<thead>
<tr><th>阶段</th><th>运行位置</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>在每个 segment 上，在 QueryNode 合并 segment 结果之前</td><td>尽早对候选结果重新评分，让业务信号决定哪些结果胜出，或使用 XGBoost 进行评分。</td></tr>
<tr><td>L1</td><td>在每个 QueryNode 上，在它合并完自身 segment 结果之后</td><td>在候选结果被发送到上游之前，在本地重新排序或修剪。需要 Milvus 3.0.1 或更高版本。</td></tr>
<tr><td>L2</td><td>在 Proxy 中，合并所有 QueryNode 的结果之后</td><td>应用最终的多信号排序，或调用外部重排模型。</td></tr>
</tbody>
</table><p>L0 和 L1 在 Milvus 全局合并结果之前运行，并且 Milvus 在每一步之后会根据 <code translate="no">$score</code> 对候选结果重新排序。因此，在较早阶段引入业务评分可能会改变哪些候选结果能进入最终的 Top-K。回想一下桌子 E：如果它的价格和评分应该让它进入前三名，那么这些信号需要在 E 仍在候选池中时生效。</p>
<p>L2 在 Milvus 合并结果之后运行。它会在合并后的候选项池上优化排序，该池可以大于最终 Top-K，但它无法恢复在较早阶段被丢弃的候选结果。对于大多数排序策略，单个 L2 链就足够了。当某个信号需要改变哪些候选结果能够存活时，请使用 L0 或 L1。</p>
<p><strong>对于上面的新鲜度规则和原生 XGBoost 评分，Milvus 在服务器端执行计算。</strong> 应用程序提交一个带有 Function Chain 的搜索请求，并接收重新排序的结果。 <strong>如果您使用外部重排 API，Milvus 会代表应用程序发起该调用。</strong> 应用程序仍然发送一个请求，但外部调用会带来自身的网络延迟和推理成本。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="图 6：应用程序端编排需要单独的重排服务和额外的往返。使用 Function Chain，应用程序发送一次搜索请求，Milvus 返回重新排序的结果。" class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>图 6：应用程序端编排需要单独的重排服务和额外的往返。使用 Function Chain，应用程序发送一次搜索请求，Milvus 返回重新排序的结果。</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain 还是内置 Ranker？<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果您已经在使用 Milvus 重排函数，例如 Weighted、RRF、Decay、Boost 或 Model Ranker，它仍然可以正常工作。当一个标准策略能满足您的需求时，内置 Ranker 是更简单的选择。Function Chain 适用于排序需求超出单个环节的场景：</p>
<ul>
<li><p>您希望按顺序组合多个信号，例如新鲜度、流行度和语义得分。</p></li>
<li><p>您希望在 <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">混合搜索</a> 融合后进行业务评分或使用外部重排模型（Milvus 3.0.3 或更高版本）。</p></li>
<li><p>您希望在 L0 或 L1 阶段提前重新评分或修剪候选结果，或使用 XGBoost 对它们进行评分。</p></li>
</ul>
<p>有一些规则适用。Function Chain 需要 Milvus 3.0 或更高版本。在普通搜索请求中，它不能与内置 Ranker、搜索迭代器或 <code translate="no">order_by</code> 结合使用。与 Decay Ranker 不同，<code translate="no">fn.decay</code> 只返回衰减因子，因此您需要通过 <code translate="no">num_combine</code> 自行将其与 <code translate="no">$score</code> 组合。<a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">在 Function Chain 和 Rerank Functions 之间选择</a> 说明了如何转换现有的 Ranker。</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">超越电商搜索<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain 适用于当语义相似度之外的信号应帮助对结果进行排序的场景。在新闻和社区搜索中，发布时间、内容质量和流行度有助于对帖子进行排序。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="图 7：按最新度、流行度和与读者兴趣的匹配度对文章进行排序的新闻搜索。" class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>图 7：按最新度、流行度和与读者兴趣的匹配度对文章进行排序的新闻搜索。</span>
  </span>
</p>
<p>在企业知识库中，文档版本、更新时间、来源可信度可能与语义相关性同样重要。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="图 8：知识库搜索中，两篇指南相关度相同，最新版本应排在首位。" class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>图 8：知识库搜索中，两篇指南相关度相同，最新版本应排在首位。</span>
  </span>
</p>
<p>对于 agent 工具检索，排序可以衡量每个工具的适用时机、历史成功率以及调用成本。对于记忆检索，记录的时间新近程度以及它与当前任务的关联程度更为重要。在所有这些场景中，检索提供候选结果，而业务特征和模型决定最终顺序。</p>
<p>您可以在电子商务搜索演示中直接比较仅基于语义的排序和基于信号的重排：<a href="https://demos.milvus.io/function-chain-rerank/">试用 Function Chain 演示</a>。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">结论<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>语义搜索能发现相关的内容。Function Chain 让您可以在同一次搜索请求中，利用业务已在跟踪的信号来决定哪些结果优先。从简单规则（如新鲜度）开始，当信号增多时转向 XGBoost，并根据某个信号是应决定哪些候选结果存活，还是仅决定最终结果的顺序，来选择合适的阶段。</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">在您自己的搜索中试用 Function Chain<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">试试 Function Chain 演示</a>，看看业务信号如何改变排序。</p></li>
<li><p>按照 <a href="https://milvus.io/docs/get-started-with-function-chain.md">Function Chain 入门</a> 构建您的第一个链，并查看 <a href="https://milvus.io/docs/function-chain-reference.md">Function Chain 参考</a> 了解每个操作符和阶段规则。</p></li>
<li><p>加入 <a href="https://milvus.io/slack">Milvus Slack 社区</a>，分享您的排序设置并提出问题。</p></li>
<li><p>预订 <a href="https://milvus.io/office-hours">免费的 Milvus Office Hours 会话</a>，与我们的工程师一起探讨您的排序需求。</p></li>
</ul>
