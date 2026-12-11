---
id: agent-memory-dreaming-retrieval.md
title: Anthropic《Dreaming》文章发布后的 Agent 记忆：检索将有何变化
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: Anthropic 的智能体记忆文章将记忆划分为四个层次，并展示了精选维基与搜索相结合的效果优于单独使用搜索。这对检索技术栈意味着什么。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Agent 记忆</strong>是 Agent 从自身工作中学习并在多个会话之间保留的内容。Anthropic 在 2026 年 11 月 6 日的文章将其拆分为四个层级（会话记录、记忆笔记、记忆表征、注入上下文），外加一个离线的“Dreaming”流程来整理这些内容。其面向检索构建者的核心结论是：经过整理的记忆与搜索结合，得分高于单独使用搜索。</p>
<p><em>最后更新：2026 年 11 月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">核心要点<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic 的文章“<a href="https://www.anthropic.com/research/components-of-agent-memory">Agent 记忆的组成要素</a>”（2026 年 11 月 6 日）定义了一个四层记忆层级，并将权重更新、上下文内学习和压缩排除在“Agent 记忆”之外。</li>
<li>在约 350,000 个文件的文档语料库上，经过 Dreaming 的 wiki 加搜索达到了评分标准的 61%，而单独搜索为 53%，并且每个问题少用约 20,000 个 token（Anthropic，2026 年 11 月 6 日）。</li>
<li>搜索并没有消失。文章中的最佳配置在整理层级之下保留了一个搜索层。</li>
<li>Dreaming 是一个真实的 API：一个异步任务，处理一个记忆存储和 1 到 100 个历史会话，目前以研究预览的形式在 Claude API 上提供（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic 文档</a>，访问于 2026 年 11 月 19 日）。</li>
<li>如果自行构建，Milvus 可以成为唯一存储：一个仅追加写入的事件 Collection 供你 grep 细节，一个 wiki Collection 供你搜索方向，以及一个离线重建 wiki 的 Spark 任务。设计见下文。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic 到底发布了什么？<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 发布了一篇工程文章，而不是一个新模型。文章作者是 Lance Martin，日期为 2026 年 11 月 6 日，文中解释了 Claude 的各项记忆功能如何协同工作，并报告了在多个基准测试上的实验结果。Dreaming 功能本身在更早时，也就是 2026 年 5 月的 Code with Claude 上就已发布（<a href="https://siliconangle.com/?p=748056">SiliconANGLE，2026 年 5 月 6 日</a>）；11 月的文章才将设计和数据公之于众。</p>
<p>它的定义是刻意收窄的：不是微调，不是上下文内学习，也不是压缩（用摘要替换新上下文窗口中较早轮次的做法）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>一个四层金字塔：底部是会话记录，往上是记忆笔记、记忆表征（如 wiki），顶部是注入上下文；Dreaming 流程读取会话记录并重写上层内容。</span>
  </span>

<em>图 1：Anthropic 文章中所描述的记忆层级。层宽仅为示意。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Agent 记忆的四个层级是什么？<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>四个层级从原始庞大到精炼小巧。自下而上：</p>
<ol>
<li><strong>Transcripts（会话记录）。</strong>一个可搜索的事件日志，记录 Agent 所做的事情。</li>
<li><strong>Memory notes（记忆笔记）。</strong>Agent 在会话期间写下的重要观察，通常是记忆文件夹或记忆存储中的文件。</li>
<li><strong>Memory representations（记忆表征）。</strong>由笔记构建的结构化形式，例如由相互链接的页面组成的 wiki。</li>
<li><strong>Injected context（注入上下文）。</strong>一个加载到每个新会话中的小型层级，Agent 永远不必再搜索它。文章指出，Claude Code 的自动记忆只会加载 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB。</li>
</ol>
<p><strong>Dreaming</strong> 是连接各层级的流程。在会话之间，Claude 会重读会话记录和已有笔记，纠正事后被证明有误的笔记，构建表征，并把重要的内容提升到注入上下文中。文章将这一想法归功于 Letta 和 UC Berkeley 的睡眠时间计算研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">经过整理的记忆能胜过搜索吗？<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在文章自身的任务上，经过整理的记忆加搜索胜过了单独搜索，单独使用经过整理的记忆有时也能胜出。以下数据来自 Anthropic 11 月 6 日的文章；文章没有公布置信区间，而且部分比较来自少量运行次数。</p>
<table>
<thead>
<tr><th>任务（Anthropic，2026 年 11 月 6 日）</th><th>仅搜索</th><th>经过整理的记忆</th><th>整理 + 搜索</th></tr>
</thead>
<tbody>
<tr><td>Stainless 文档，约 350K 个文件（约 420M tokens），25 个问题</td><td>53%</td><td>48%（128 次 Dreaming 会话后的 wiki；开始时为 13%）</td><td><strong>61%</strong>，每题少约 20K tokens</td></tr>
<tr><td>Harvey LAB 并购任务，多文档问题</td><td>73%</td><td><strong>87%</strong>（wiki）</td><td>未报告</td></tr>
<tr><td>CL-Bench 数据库任务，Opus 5.5 平均奖励</td><td>0.655（无记忆）</td><td><strong>0.838</strong>（有记忆）</td><td>不适用</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>按比例绘制的水平条形图：在 Stainless 文档上，Dreaming 前 wiki 为 13%，128 次 Dreaming 后 wiki 为 48%，仅搜索为 53%，wiki 加搜索为 61%；在 Harvey LAB 上，仅搜索为 73%，wiki 为 87%。</span>
  </span>

<em>图 2：Anthropic 文章中报告的分值，按比例绘制。</em></p>
<p>同一篇文章还给出了两点提醒：在另一个 Harvey 任务上，wiki 膨胀到了其源语料库的 1.77 倍（203 KB 对 115 KB）；而只记录失败使 Opus 5 在 CL-Bench 上的增益减少了 0.234。Agent 选择记录什么至关重要。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Agent 记忆和 RAG 是一回事吗？<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>不是，但它们共享检索这一步。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> 从别人撰写的语料库中检索；Agent 记忆则从 Agent 关于自身工作的记录中检索，并增加了一条写入路径和一个整理步骤。</p>
<p>文章仍将搜索保留在方案中（可搜索的会话记录，以及最佳 Stainless 结果中的搜索），但<strong>没有</strong>说明该搜索是如何工作的。它提到了文件、文本和会话记录搜索，却从未提到 embeddings 或向量搜索。Anthropic 的托管记忆存储以目录形式挂载到 Agent 沙箱的 <code translate="no">/mnt/memory/</code> 下，并通过标准 Agent 文件工具读取（<a href="https://platform.claude.com/docs/en/managed-agents/memory">记忆文档</a>，访问于 2026 年 11 月 19 日）。因此，任何“Anthropic 使用向量搜索来管理记忆”的说法都应被视为缺乏依据。</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建 Agent 记忆？<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 的托管记忆存储是沙箱中的文件。自建的记忆存储完全不需要文件：Milvus 可以是唯一的存储，既保存原始历史，也保存整理后的 wiki。下面的设计使用两个 Collections 和两种搜索方式：<strong>搜索 wiki 获取方向，grep 事件日志获取细节。</strong>这是一个参考设计，而非经过基准测试的系统；文中被称为起点的阈值需要根据你自己的数据进行调优。</p>
<h3 id="Architecture" class="common-anchor-header">架构</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>架构：Agent 会话搜索 memory_wiki Collection（一个指向当前版本的别名）以获取方向，grep memory_events Collection 以获取精确细节，并将轮次、工具调用和笔记追加到 memory_events；一个离线 Spark Dream 任务读取 memory_events 的快照，批量导入新版本的 wiki，并切换别名。</span>
  </span>

<em>图 3：两个 Collections、两种搜索方式、一个离线任务。概念示意。</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> 是原始基础：每一轮、每次工具调用和每条笔记都只追加写入。它是事实的唯一来源。</li>
<li><strong><code translate="no">memory_wiki</code></strong> 是 Dreaming 的产物：每个主题一页，外加几条注入的事实。会话通过一个指向当前版本的<a href="https://milvus.io/docs/manage-aliases.md">别名</a>来读取它。</li>
<li><strong>在线时</strong>，会话向 <code translate="no">memory_events</code> 追加内容，搜索 wiki 以找到正确的主题，并通过 grep 从事件中获取精确细节。</li>
<li><strong>离线时</strong>，一个 Dream 任务读取 <code translate="no">memory_events</code> 的快照，将新版本的 wiki 构建为一个新的 Collection，然后切换别名。会话永远不会等待它。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema：两个 Collections</h3><p><code translate="no">memory_events</code>，在线写入，永不编辑：</p><table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR，主键</td><td>每个事件的唯一标识</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR，<a href="https://milvus.io/docs/use-partition-key.md">分区键</a></td><td>每个代理或用户对应一个租户；每个请求都基于它进行过滤</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>该事件所属的会话</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Epoch 毫秒；用于时间窗口和排序</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code> 或 <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR，启用分词和匹配</td><td>内容；作为 BM25 的输入、关键词匹配（<code translate="no">TEXT_MATCH</code> 需要同时启用 <code translate="no">enable_analyzer</code> 和 <code translate="no">enable_match</code>）以及子串匹配的输入</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code> 的 Embedding</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函数</a>从 <code translate="no">text</code> 生成</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>工具名称、退出码、文件路径、错误码</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>，由一次 dream 运行写入，之后只读：</p>
<table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR，主键</td><td>每个主题保持稳定，因此页面在不同版本间保持相同的 ID</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR，分区键</td><td>与事件相同的租户边界</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（主题页面）或 <code translate="no">injected</code>（会话开始时加载的短事实）</td></tr>
<tr><td><code translate="no">title</code>、<code translate="no">text</code></td><td>VARCHAR</td><td>页面内容；<code translate="no">text</code> 启用了分词器</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>向量</td><td>页面的 Embedding 和 BM25，用于混合搜索</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>VARCHAR 数组</td><td>页面所基于的事件：从摘要回溯到证据的路径</td></tr>
<tr><td><code translate="no">support_count</code>、<code translate="no">session_count</code>、<code translate="no">last_seen_at</code></td><td>INT64</td><td>有多少证据、来自多少会话、信息有多新</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>哪次运行生成了此版本</td></tr>
</tbody>
</table>
<p>索引：两个 collection 中 <code translate="no">dense</code> 上建立向量索引、<code translate="no">sparse</code> 上建立稀疏倒排索引；在 <code translate="no">memory_events</code> 上，<code translate="no">text</code> 上建立 <a href="https://milvus.io/docs/ngram.md">NGRAM 索引</a>以支持子串匹配，并在 <code translate="no">kind</code> 和 <code translate="no">created_at</code> 上建立标量索引。</p>
<p>为什么用两个 collection 而不是带层字段的单个 collection：</p>
<ul>
<li><strong>不同的生命周期。</strong>事件全天陆续到达。wiki 以批量方式重新计算。将两者分开意味着 dream 重写永远不会与实时写入竞争。</li>
<li><strong>原子发布和回滚。</strong>每次运行都会写入一个完整的新 wiki collection；只有检查通过后才会切换别名，之前的版本保留用于回滚。</li>
<li><strong>原始日志保持不可变。</strong>dream 之后 <code translate="no">memory_events</code> 中的任何内容都不需要标记或重写。页面吸收了哪些事件会一次性记录在 <code translate="no">source_event_ids</code> 中。</li>
<li><strong>这与批处理引擎写入 Milvus 的方式一致。</strong>批量导入新 collection 是 Spark 作业的自然输出，远比逐行更新更便宜。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">写入路径</h3><p>只有 <code translate="no">memory_events</code> 是在线写入的。每个轮次和工具调用都对应一行（较长的工具输出会被拆分成多个块），笔记则是 <code translate="no">kind = note</code> 的一行。你的应用程序在写入时计算 <code translate="no">dense</code>；Milvus 计算 BM25 向量并维护 NGRAM 索引，因此新的错误码或文件路径在写入后立即可被 grep 到。笔记在写入时不会去重；这是 dream 作业的工作，这保证了热路径只是简单的插入。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">搜索：用 wiki 把握方向，用 grep 查找细节</h3><p>这两个 collection 回答不同的问题，代理会同时使用两者。</p>
<p><strong>搜索 wiki 以把握方向。</strong>“关于发布我们了解什么？”或“这个失败与什么相关？”是语义问题。对 <code translate="no">memory_wiki</code> 进行<a href="https://milvus.io/docs/multi-vector-search.md">混合搜索</a>（dense 加 BM25，使用 <a href="https://milvus.io/docs/rrf-ranker.md">RRF 排序器</a>融合）会返回正确的主题页面，而最近的其他页面则显示相关的内容。每个命中都带有 <code translate="no">source_event_ids</code>：证据所在的位置。</p>
<p><strong>用 grep 查找事件细节。</strong>“签名者到底打印了什么？”或“哪个命令修复了它？”需要原始文本，而不是摘要。在 <code translate="no">memory_events</code> 上这是过滤，而不是相似性：</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">关键词匹配</a>（<code translate="no">TEXT_MATCH</code>），用于 <code translate="no">E1042</code> 这样的完整词元；</li>
<li><code translate="no">LIKE</code> 模式，由 NGRAM 索引加速，用于路径片段或函数名等部分匹配；</li>
<li>对 <code translate="no">meta</code> 的 <a href="https://milvus.io/docs/json-field-overview.md">JSON 过滤</a>，例如只筛选失败的工具调用；</li>
<li>时间范围和 <code translate="no">session_id</code>，按时间顺序返回。</li>
</ul>
<p><strong>组合使用。</strong>典型的召回流程是：先搜索 wiki，然后只在页面引用的事件或相关会话中 grep。wiki 告诉代理去哪里查找；grep 读取实际发生了什么。如果 wiki 中还没有相关内容（主题比上一次 dream 更新），代理会直接 grep 并对近期事件进行混合搜索。Injected 事实不会被搜索；它们会在会话开始时通过 <code translate="no">kind == "injected"</code> 的简单过滤加载。</p>
<p>这镜像了文章中的最佳配置：上层是精选的记忆，下层是对原始材料的搜索。摘要可能过时或错误；事件才是实际发生的内容。我们尚未在真实代理记录上测量每个部分的贡献度，因此可以将这种划分视为一个起点，在自己的工作负载上进行测试。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">使用 Spark 离线运行 dreaming</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="一次 dream 运行作为一个 Spark 作业：读取事件快照和当前 wiki，按代理聚类，分析主题，使用 LLM 编写页面，对照引用的事件验证每条声明，然后批量导入新的 wiki collection 并切换别名" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>一次 dream 运行作为一个 Spark 作业：读取事件快照和当前 wiki，按代理聚类，分析主题，使用 LLM 编写页面，对照引用的事件验证每条声明，然后批量导入新的 wiki collection 并切换别名</span>
  </span>

<em>图 4. 一次 dream 运行作为一个 Spark 作业。概念图。</em></p>
<p>Dreaming 是对大型表的批处理作业，这正是 Spark 的用途。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus 的 Spark connector</a> 将 collection 读入 DataFrame，并通过批量导入将 DataFrame 写回（包括写入 Zilliz Cloud），同时提供了 Databricks 配置文档。一次运行包含以下步骤：</p>
<ol>
<li><strong>读取。</strong>将自上次运行以来的 <code translate="no">memory_events</code> 快照以及当前 wiki 版本加载到 DataFrame 中。作业基于固定副本运行，因此实时会话可以继续写入。</li>
<li><strong>聚类。</strong>按代理使用 Spark MLlib（例如 k-means）对事件向量进行聚类。接近现有 wiki 页面的事件会归入该页面的主题，而不是开启新页面，因此页面 ID 保持稳定。</li>
<li><strong>分析。</strong>根据规模、新近度和涉及的会话数量对每个主题进行评分。查找近似重复的笔记，以及接近但相互矛盾的配对，例如同一错误的两个不同修复方案；时间顺序和证据决定哪个是当前有效的。</li>
<li><strong>编写页面。</strong>对于每个有变化的主题，从执行器调用 LLM 来编写或更新一个页面：当前什么是正确的、如何操作、已知的失败。每条声明都引用其来源的事件 ID。</li>
<li><strong>验证。</strong>对照每条声明引用的事件进行检查，就像代理会运行的 grep 一样。没有证据的声明会被丢弃。这就是文章中描述的“对照记录修正笔记”的步骤。</li>
<li><strong>发布。</strong>对页面进行 Embedding，将未变化的页面向前保留，通过批量导入将结果写入新的 collection <code translate="no">memory_wiki_&lt;run&gt;</code>，检查行数和几个已知查询，然后切换别名。保留之前的版本用于回滚。跨会话最常用的事实会成为 <code translate="no">injected</code> 行，在固定预算内（Claude Code 的等效物是 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB）。</li>
</ol>
<p>可以每天晚上调度，或在每个代理达到一定数量的新会话后运行。每次运行只会重新计算有新事件的代理；其他内容直接向前复制。任何能够读取 collection 快照并批量导入新 collection 的引擎都适用于相同的模式；我们在这里使用 Spark，因为它的 Milvus connector 是公开且有文档的。</p>
<p>注意你生成内容的规模。在 Anthropic 文章中的一个 Harvey 任务中，wiki 增长到了其源语料库的 1.77 倍，所以要限制页面长度，并跟踪每个代理的 wiki 与事件比率。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">你应该使用 Anthropic 的托管 dreaming 还是自己构建？<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你已经在运行 Claude Managed Agents，并且希望在不维护管道的情况下获得内容整理，可以使用托管 dreaming。如果你需要不同的模型、自己的搜索或对数据处理的控制，则自己构建。决定因素来自 Anthropic 的 <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams 文档</a>（截至 2026 年 11 月 19 日）：</p>
<table>
<thead>
<tr><th>问题</th><th>托管 dreaming（Anthropic）</th><th>自建（例如 Milvus + Spark dream 作业）</th></tr>
</thead>
<tbody>
<tr><td>状态</td><td>研究预览；按需申请访问</td><td>取决于你发布的内容</td></tr>
<tr><td>输入</td><td>一个记忆库加上 1 到 100 个会话</td><td>你记录的任何内容</td></tr>
<tr><td>输出</td><td>新的记忆库；输入不会被修改</td><td>由你决定；保留旧版本用于回滚</td></tr>
<tr><td>运行时间</td><td>几分钟到几小时，异步</td><td>取决于你的作业</td></tr>
<tr><td>成本</td><td>所选模型的标准 token 费率</td><td>模型 token 加上索引存储和计算</td></tr>
<tr><td>数据处理</td><td>除自托管 Managed Agents 外不适用于 ZDR；不符合 HIPAA 条件</td><td>你的基础设施，你的策略</td></tr>
<tr><td>记忆搜索</td><td>沙箱中的文件工具；没有文档化的向量索引</td><td>在 wiki 上进行混合搜索，在事件上使用 grep（关键词、子串、JSON 过滤）</td></tr>
</tbody>
</table>
<p>文档还链接了一个 cookbook 配方，用于运行你自己的 dream。这两者可以结合：托管或自运行的 dream 负责整理记忆，而 Milvus 让每一层都可搜索。</p>
<h2 id="Try-it" class="common-anchor-header">试试看<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 Docker 中的 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> 上，或免费的 <a href="https://cloud.zilliz.com/signup">Zilliz Cloud 集群</a>（Zilliz Cloud 是托管的 Milvus）上原型验证完整设计。Milvus Lite 在这里过于受限：该设计依赖 NGRAM 索引和 Spark 批量导入，这需要服务器部署。关于数据库，请参阅 <a href="https://github.com/milvus-io/milvus">GitHub 上的 Milvus</a>；关于离线作业，请参阅 <a href="https://milvus.io/docs/integrate_with_spark.md">Spark connector 指南</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常见问题<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">什么是代理记忆？</h3><p>代理记忆是 AI 代理从自身工作中获得并在跨会话间保留的知识。Anthropic 在 2026 年 11 月 6 日发布的文章将其组织为四个层次：可搜索的 Transcript、代理书写的记忆笔记、类似 wiki 的结构化表示，以及在每个会话开始时加载的一小段注入上下文。它不包括微调、上下文学习和压缩。</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">什么是 Claude dreaming？</h3><p>Dreaming 是一个离线过程，Claude 在其中审阅过去的会话记录和现有的记忆存储，然后生成一个重新组织的存储：合并重复项，替换过期或相互矛盾的条目，并添加新的洞见。在 Claude API 中，这是一个针对单个记忆存储和 1 到 100 个会话的异步任务，截至 2026 年 11 月处于研究预览阶段。输入存储绝不会被修改。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">agent 记忆会取代 RAG 或向量搜索吗？</h3><p>根据 Anthropic 自己的结果，并非如此。在一个约 350,000 份文件的文档语料库上，经 Dreaming 处理过的 wiki 加上搜索，满足了 61% 的评分标准，而仅用搜索为 53%，仅用 wiki 则达到 48%。经过整理的记忆减少了 agent 需要搜索的量，但最佳结果仍然在原始材料之上保留了一个搜索层。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建 agent 记忆？</h3><p>使用两个 Collections。一个仅追加的 <code translate="no">memory_events</code> Collection 保存每一轮对话、工具调用和笔记；agents 使用关键字匹配、子字符串匹配和 JSON 过滤器在其中检索精确细节。一个 <code translate="no">memory_wiki</code> Collection 为每个主题保存一个页面；agents 使用混合稠密向量与 BM25 搜索来查找方向和相关主题。一个离线的 Spark 任务对事件进行聚类，编写并验证 wiki 页面，将它们作为新的 Collection 版本批量导入并切换别名，从而会话永远不会被阻塞，且每个版本都可以回滚。</p>
