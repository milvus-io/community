---
id: milvus-patch-roundup-307.md
title: Milvus 3.0 补丁汇总：截至 3.0.7 的更新内容
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: 回顾 Milvus 3.0.1–3.0.7 中对 StructArray、外部 Collections 和混合搜索的更新，以及生产修复和升级注意事项。
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1 至 3.0.7 使得更新和演进 StructArray、直接从外部文件搜索稀疏向量和嵌套记录，以及通过加权排名融合和重新排序来调整混合搜索变得更加容易。本综述还涵盖了缺失或过期查询结果的修复、Pulsar 数据丢失场景，以及更快的过滤、更快的故障转移、索引构建改进，以及升级前需要检查的内容。您可以在<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">发行说明</a>中找到完整列表。</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">更新原生 StructArray 中的值<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 引入了<a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a>，用于具有父子关系的数据。假设购物目录中的每个产品都包含一个变体记录列表，每个记录都有自己的 SKU、图像 Embedding、颜色、尺寸和库存数量。StructArray 将每个子级的数据保存在一个 struct 中，作为父级下的列表嵌套。然后，元素级过滤器可以要求红色和大型匹配同一条记录。同一模型适用于包含多个段落或产品包含多个图像的情况。</p>
<p>一旦您以这种方式建模记录，下一个问题就是如何让它们保持最新。两个补丁可以帮到您。</p>
<ul>
<li><strong>更新单个元素或值（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>部分更新可以替换一个现有的 Array 元素、一个完整的 StructArray 元素，或 StructArray 元素中的一个子值。例如，如果某件夹克在第二条记录中售罄，可将 <code translate="no">records[1].stock</code> 替换为 <code translate="no">0</code>，而无需发送其他记录。</li>
<li><strong>添加或删除子字段（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>）：</strong>您可以向现有的 <code translate="no">StructArray</code> 添加可空子字段，或者删除一个已停用的子字段。在您更新现有变体之前，它们会针对此子字段返回 NULL。例如，添加子字段 <code translate="no">material</code> 后，在用该面料制成的变体上将其设置为 <code translate="no">"gore-tex"</code>。</li>
</ul>
<p>SDK 有其自己的发布版本。<a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> 添加了 <code translate="no">FieldOp.path_replace()</code>，当时的文档建议将其与 Milvus 3.0.6 配合使用。<a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> 添加了 <code translate="no">WithPathReplace()</code>。</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">搜索外部文件中已有的更多数据<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 引入了<a href="https://milvus.io/blog/milvus-3-0-external-collection.md">外部 Collections</a>，使团队无需先将源记录复制到原生 Collection，即可对对象存储中的数据进行索引和搜索。两个补丁扩展了 Milvus 可以从这些文件中使用的字段类型。</p>
<ul>
<li><strong>预计算的稀疏向量（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>）：</strong>如果您的 Embedding 任务已经将稀疏向量写入 Parquet、Lance 或 Vortex，Milvus 可以直接从这些文件中索引兼容列。<a href="https://github.com/milvus-io/milvus/pull/53894">稀疏向量支持</a></li>
<li><strong>嵌套记录（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>）：</strong>外部 Collection 可以将兼容的记录列表映射到 Milvus StructArray 字段。假设您的 Parquet 文件中的每个文档都有一个包含文本和页码的段落列表，并且您的应用程序需要返回段落文本和相应的页码引用。Milvus 不仅可以提供这些，还允许您选择要暴露哪些子字段，同时保留它们的顺序和配对关系。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">嵌套字段映射</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">追踪混合搜索结果从候选到最终排名<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>购物者搜索<strong>“TrailPro 7 雨衣。”</strong> 关键词搜索将 TrailPro 排在第一位，因为其型号名称匹配。向量搜索则偏向于一款被描述为“全天候外壳”的竞品夹克。购物者应该先看到哪一个？</p>
<p>Milvus 3.0 引入了<a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a>，让您可以在单个搜索请求中指定一系列排名步骤。两个补丁让您能够控制列表的合并方式以及重新排序发生的位置。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>更重视某个列表（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>）：</strong>Milvus 添加了加权<a href="https://github.com/milvus-io/milvus/pull/52891">倒数排名融合</a>。标准 RRF 使用每个产品在每个列表中的排名来合并列表。加权版本让您可以调整每个列表对最终排名的影响程度。对于包含确切型号名称的查询，您可以将关键词列表的权重设得更高，这样 TrailPro 就能保持首位，而不会被“全天候外壳”以更多票数击败。</li>
<li><strong>在合并前后进行重新排序（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>Milvus 将<a href="https://github.com/milvus-io/milvus/pull/53541">Function Chains 扩展到混合搜索</a>。您可以先对向量匹配结果进行重新排序，将其与关键词匹配结果合并，然后对合并后的列表应用最终的 Reranker。Milvus 在一个请求中运行所有这些阶段，因此您的应用程序不再需要代码来将中间结果从一个阶段传递到下一个阶段。</li>
</ul>
<p>这些功能共同让您决定购物者先看到什么，并将该逻辑保留在搜索请求中，而不是您的应用程序中。</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">可能改变查询结果的生产修复<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>主键查找和字段比较：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> 修复了两种可能导致查询漏掉匹配行的情况。一种影响排序段上的主键查找。另一种影响在增长段上比较两个字段的过滤器。</li>
<li><strong>恢复期间已删除的实体：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 修复了一个恢复问题，即删除操作的乱序重放可能导致已删除实体仍出现在搜索或查询结果中。</li>
<li><strong>以 Pulsar 作为 WAL 的已提交写入：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> 修复了一种可能导致已提交数据丢失的通道切换场景。该修复将默认 Pulsar 生产者访问模式更改为 <code translate="no">exclusive</code>，并要求<strong>Pulsar 2.8.0 或更高版本</strong>。</li>
<li><strong>从 2.6 到 3.0 的滚动升级：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> 修复了滚动升级期间的 <code translate="no">count(*)</code> 错误，以及另一个问题：升级前启动的导入作业可能卡在 99% 处。</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">更快的过滤、更快的故障转移和更优的索引构建<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>过滤：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> 减少了标量过滤路径中的 CPU 争用。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> 优化了 <code translate="no">ARRAY_LENGTH</code> 过滤器。在发行说明中报告的工作负载中，吞吐量从 <strong>102 QPS 上升到 270 QPS</strong>。</li>
<li><strong>故障恢复：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> 修复了由瞬时 etcd 故障导致的协调器崩溃。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 将默认 gRPC keepalive 超时时间从 <strong>20 秒减少到 2 秒</strong>，帮助 Milvus 在节点断电或网络连接中断时更快地检测到不可达节点并切换到健康的副本。</li>
<li><strong>DataNode 调度和索引构建：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 使用估算的 CPU 和内存需求来调度 DataNode 任务。它还对索引数据准备、构建和上传进行流水线化处理，使这些阶段可以重叠。</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">升级前<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>REST 和导入权限（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>如果您的客户端使用指标端口上的旧版 REST（<code translate="no">/api/v1/*</code>）路由，请将这些调用迁移到 REST v2 API 或 gRPC SDK。如果您导入 binlog 备份（<code translate="no">backup=true</code>）或 L0 段，请确保运行这些作业的角色具有集群级 <code translate="no">ImportBinlog</code> 权限。</li>
<li><strong>有界一致性：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 将默认陈旧窗口从 <strong>5 秒增加到 60 秒</strong>。如果您的应用程序依赖最近写入的数据在之前的默认窗口内可见，请检查此设置。</li>
<li><strong>Import V3：</strong>。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> 会自动启用 Import V3。一旦启用，就无法关闭。如果导入是您生产工作流的一部分，请在升级验证中包含一个具有代表性的作业。</li>
</ul>
<p>正在计划升级或试用这些功能之一？预订一次 <a href="https://milvus.io/office-hours">Milvus Office Hours</a> 会话来讨论您的设置，或在社区 <a href="https://milvus.io/slack">Slack</a> 中提问。</p>
