---
id: ecommerce-search-with-milvus.md
title: 如何使用 Milvus 构建生产级电子商务搜索引擎
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: 学习如何使用 Milvus 构建一个生产就绪的电商搜索引擎，采用多模态搜索、过滤、重排序和聚合技术。
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>电子商务是搜索引擎要求最高的用例之一，需要广泛的能力。一方面是购物者，他们期望在不到一秒的时间内找到合适的产品，即使在数百万商品的目录中也是如此。另一方面是商家，他们希望帮助购物者找到所需商品，同时展示他们希望推广的产品。决定展示哪些产品以及以什么顺序展示，意味着要权衡相关性、价格、客户评分以及其他诸多商业因素。</p>
<p>在大规模满足这些需求对电商搜索团队提出了四个关键挑战。Milvus 通过将检索、过滤、重排序和聚合结合在单一引擎中来解决这些挑战。</p>
<table>
<thead>
<tr><th><strong>电商搜索挑战</strong></th><th><strong>Milvus 如何帮助</strong></th></tr>
</thead>
<tbody>
<tr><td>购物者通常仅凭几个关键词或上传的照片来表达他们的需求。</td><td><strong>多模态检索</strong> 让购物者可以使用文本或图片搜索产品照片。对于文本查询，混合搜索还可以匹配产品标题中的关键词。</td></tr>
<tr><td>通常需要严格的过滤规则来排除错误类别或具有错误属性的产品。</td><td><strong>属性和文本过滤</strong> 可以按类别限制结果、强制宽度限制，或要求产品描述中包含某个短语。</td></tr>
<tr><td>排序通常涉及复杂的业务规则，需要将相关性与价格、客户评分和上架日期等因素一同权衡。</td><td><strong>Function Chain</strong> 计算业务信号，并将其与相关性评分一起传递给排序模型。</td></tr>
<tr><td>品牌数量和起始价格需要反映购物者当前的过滤条件。</td><td><strong>搜索聚合</strong> 按品牌对过滤后的候选结果进行分组，并计算每组的数量和最低价格。</td></tr>
</tbody>
</table>
<p>让我们看看当购物者在某家具零售商的网站上，向由 Milvus 驱动的搜索框中输入 <em>compact dark walnut desk</em> 时会发生什么。</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. 搜索产品照片和标题<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以商店目录中的 <em>Timbermark Custom Walnut Studio Desk</em>（SKU 101）为例。其标题包含 <em>walnut</em> 和 <em>desk</em>，但几乎没有说明饰面有多深。这时产品照片就派上了用场。</p>
<p>一个类 CLIP 模型将文本和图像映射到共享的向量空间，因此购物者可以使用描述或上传的图片在同一产品照片索引中搜索。</p>
<p>在我们的示例中，我们在加载目录时对产品照片进行编码，并在搜索时对购物者的文本进行编码。Milvus 将查询向量与照片 Embeddings 进行比较，并使用 BM25 搜索产品标题。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="紧凑型深色胡桃木书桌的产品照片和标题检索" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>紧凑型深色胡桃木书桌的产品照片和标题检索</span>
  </span>
</p>
<p>BM25 和余弦相似度使用不同的评分尺度。倒数排名融合（RRF）根据每个产品在两个列表中的排名来组合结果。</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. 按类别、产品属性和文本过滤<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>电商搜索通常需要按产品类别以及尺寸、材质等属性进行精确过滤。Milvus 支持在检索过程中应用这些过滤器的多种方式，具体取决于产品信息在目录中的存储方式。</p>
<table>
<thead>
<tr><th><strong>过滤器</strong></th><th><strong>使用场景</strong></th><th><strong>示例</strong></th></tr>
</thead>
<tbody>
<tr><td>标量</td><td>类别和标签</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>产品规格</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>描述中的关键词</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>描述中的短语</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>假设购物者只有 120 厘米的空间来放置书桌。由于尺寸存储在 JSON 字段中，对宽度进行简单的范围过滤即可排除任何更宽的选项。</p>
<p>材质则稍微复杂一些。有些卖家会在专门的字段中指定材质，而另一些卖家只在产品描述中提及。</p>
<p>对于寻找<em>实木书桌</em>的购物者，关键词过滤器可能会返回<em>带有实木桌腿的层压板书桌</em>。描述中包含全部三个词，但<em>实木</em>仅描述了桌腿。短语过滤还会检查词序和间隔，因此在此示例中会排除该商品。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>实木书桌的关键词与短语匹配</span>
  </span>
</p>
<p><code translate="no">slop</code> 参数限制了单词在精确匹配中偏离原始位置的最大距离。将其设置为 2 还可以匹配诸如<em>实木家庭办公书桌</em>之类的描述。</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. 使用业务信号对产品进行重排序<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当两款书桌与查询的匹配程度相同时，价格更便宜的那款是否应该排在评价更好的那款前面？</p>
<p>假设零售商已训练了一个 XGBoost 模型来进行这种权衡。借助 Function Chain，Milvus 在搜索过程中准备输入并在服务器上运行该模型。</p>
<p>该模型使用五个输入，包括语义相似度得分和客户评分。Function Chain 从目录数据中计算其余三个。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="XGBoost 重排序模型的五个输入" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>XGBoost 重排序模型的五个输入</span>
  </span>
</p>
<ul>
<li><strong>热度</strong>结合了过去 30 天的点击量和销量，并为两者分别设置权重。</li>
<li><strong>价格亲和度</strong>倾向于更低的价格。在演示中，该特征在 500 美元处线性降至 0.5，并在高于该价格时保持平稳。</li>
<li><strong>新鲜度</strong>为较新的商品提供更高的分数。</li>
</ul>
<p>前三个 <code translate="no">.map()</code> 调用计算这些特征。最后一个调用将所有五个输入传递给 XGBoost，并将模型的预测写入 <code translate="no">$score</code>。</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>当仅按语义相似度排序时，价格为 7,999 美元的书桌（SKU 101）排在第一位。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="按语义相似度排序和 XGBoost 重排序后的书桌排名" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>按语义相似度排序和 XGBoost 重排序后的书桌排名</span>
  </span>
</p>
<p>一旦 XGBoost 将价格、客户评分和其他业务信号纳入考虑，该书桌便跌至第六位，而价格为 155.90 美元的书桌（SKU 102）则从第二位升至第一位。</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Function Chain 如何让排序逻辑更易于维护<button data-href="#How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>在 Elasticsearch 原生的 Learning to Rank 工作流中，搜索请求通过 ID 引用已部署的模型。要检查诸如热度之类的特征是如何计算的，开发人员需要在模型配置中查找其查询模板。</p>
<p>借助 Milvus，开发人员可以在同一个 Function Chain 中看到点击量和销量如何合并为热度得分，以及该得分如何传递给 XGBoost。这使得排序逻辑更易于理解和维护。基于 Function Chain 的 XGBoost 重排序已内置到开源版 Milvus 中。</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. 使用搜索聚合构建品牌筛选<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在"紧凑型深色胡桃木书桌"的结果页面上，侧边栏帮助购物者在缩小搜索范围之前比较品牌。每个品牌名称旁边都会显示匹配数量和起始价格。</p>
<p>产品列表显示排名最高的书桌，而品牌筛选器则汇总更广泛的候选商品池。对于侧边栏，我们使用相同的类别和属性筛选器，对产品图片运行一次独立的向量搜索。<code translate="no">SearchAggregation</code> 按品牌对候选商品进行分组。</p>
<p>在此示例中，<code translate="no">TopHits(size=2)</code> 每个品牌最多保留两个候选商品。</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>对于 Timbermark，两个价格中较低的一个会成为购物者在侧边栏中看到的起始价格。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="带有匹配产品数量和起始价格的品牌筛选器" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>带有匹配产品数量和起始价格的品牌筛选器</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Milvus 如何降低端到端搜索延迟<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在传统的电商搜索架构中，应用程序获取的产品数量往往远超其展示的数量。它需要每个候选商品的数据来计算分面计数，并为独立的评分服务准备输入。随着候选池的扩大，在服务之间传输这些数据会占用更多的延迟预算。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="使用和不使用服务端重排序与聚合的电商搜索数据流" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>使用和不使用服务端重排序与聚合的电商搜索数据流</span>
  </span>
</p>
<p>在 Milvus 内部执行检索、过滤、重排序和聚合，可以将中间结果保留在服务器上，并消除往返独立评分服务的开销。</p>
<p>对于电商团队来说，数据传输节省的时间为提升搜索质量留下了更多空间。他们可以利用这些时间评估更广泛的产品集，或在满足相同延迟目标的同时运行更复杂的排序模型。</p>
<h2 id="References" class="common-anchor-header">参考资料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">交互式电商重排序演示</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">演示源码仓库</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Function Chain 参考</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">关键字匹配</a>、<a href="https://milvus.io/docs/phrase-match.md">短语匹配</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSON 字段</a>、<a href="https://milvus.io/docs/json-operators.md">JSON 操作符</a>、<a href="https://milvus.io/docs/json-indexing.md">JSON 索引</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Search Aggregation 参考</a></li>
</ul>
