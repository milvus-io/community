---
id: agent-memory-dreaming-retrieval.md
title: Anthropic《Dreaming》文章发布后的 Agent 记忆：检索将有何变化
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: Anthropic 的 agent 记忆文章将记忆划分为四个层次，并展示了精心整理的 wiki 加搜索优于单独搜索。这对检索栈意味着什么。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>智能体记忆</strong> 是智能体从自身工作中学习并跨会话保留的内容。Anthropic 2026 年 11 月 6 日的文章将其分为四层（转录、笔记、表征、注入上下文），外加一个离线“dreaming”处理过程来整理这些内容。其面向检索构建者的头条结论是：经过整理的记忆与搜索结合，得分高于仅使用搜索。</p>
<p><em>最后更新：2026 年 11 月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">核心要点<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic 的文章《<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>》（2026 年 11 月 6 日）定义了一个四层记忆层级结构，并将权重更新、上下文学习和压缩排除在“智能体记忆”之外。</li>
<li>在一个约 350,000 个文件的文档语料库上，经过 dreaming 生成的 wiki 加上搜索，满足了 61% 的评分标准，而仅使用搜索为 53%，并且每个问题使用的 token 数减少了约 20,000 个（Anthropic，2026 年 11 月 6 日）。</li>
<li>搜索并没有消失。文章中的最佳配置在整理层之下保留了一个搜索层。</li>
<li>Dreaming 是一个真实的 API：一个异步任务，运行于一个记忆存储和 1 到 100 个历史会话之上，在 Claude API 上处于研究预览阶段（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic 文档</a>，访问于 2026 年 11 月 19 日）。</li>
<li>如果你自己构建，Milvus 可以是唯一的存储：一个只追加的事件 Collection，供你 grep 查找细节；一个 wiki Collection，供你搜索方向；以及一个离线重建 wiki 的 Spark 作业。具体设计如下。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic 到底发布了什么？<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 发布了一篇工程文章，而不是新模型。文章由 Lance Martin 撰写，日期为 2026 年 11 月 6 日，解释了 Claude 的记忆功能如何组合在一起，并报告了多个基准上的实验。Dreaming 功能本身更早已在 2026 年 5 月的 Code with Claude 大会上公布（<a href="https://siliconangle.com/?p=748056">SiliconANGLE，2026 年 5 月 6 日</a>）；而 11 月的文章将设计和数据公之于众。</p>
<p>其定义有意收窄：不包括微调、不包括上下文学习，也不包括压缩（在新上下文窗口中取代较早轮次的摘要）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>一个四层金字塔：底部是转录，然后是记忆笔记、记忆表征（例如 wiki），顶部是注入上下文，外加一个读取转录并重写上层内容的 dreaming 过程</span>
  </span>

<em>图 1. Anthropic 文章中所描述的记忆层级结构。层宽度仅为示意。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">智能体记忆的四层是什么？<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>这四层从原始而庞大到精炼而小巧。从底部开始：</p><ol>
<li><strong>转录记录。</strong> 可搜索的事件日志，记录 agent 做了什么。</li>
<li><strong>记忆笔记。</strong> agent 在会话期间写下的重要观察，通常是记忆文件夹或存储中的文件。</li>
<li><strong>记忆表征。</strong> 由笔记构建的结构化形式，例如链接页面的 wiki。</li>
<li><strong>注入上下文。</strong> 加载到每个新会话中的一小层内容，这样 agent 就无需再搜索。文章指出，Claude Code 的自动记忆只加载 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB。</li>
</ol>
<p><strong>做梦</strong> 是连接各层的过程。在会话之间，Claude 会重读转录记录和现有笔记，修正后来证明有误的笔记，构建表征，并将重要的内容纳入注入上下文。文章将这个想法归功于 Letta 和 UC Berkeley 的睡眠时计算研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">精选记忆能胜过搜索吗？<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在文章自身的任务中，精选记忆加搜索胜过单独搜索，有时仅精选记忆也能胜过。下面的数字来自 Anthropic，取自 11 月 6 日的文章；该文章没有公布置信区间，有些比较来自少量运行。</p>
<table>
<thead>
<tr><th>任务（Anthropic，2026年11月6日）</th><th>仅搜索</th><th>精选记忆</th><th>精选 + 搜索</th></tr>
</thead>
<tbody>
<tr><td>Stainless 文档，约 35 万个文件（约 4.2 亿 tokens），25 个问题</td><td>53%</td><td>48%（经过 128 次做梦会话后的 wiki；开始时为 13%）</td><td><strong>61%</strong>，每个问题少约 2 万个 token</td></tr>
<tr><td>Harvey LAB 合并任务，多文档问题</td><td>73%</td><td><strong>87%</strong>（wiki）</td><td>未报告</td></tr>
<tr><td>CL-Bench 数据库任务，Opus 5.5 平均奖励</td><td>0.655（无记忆）</td><td><strong>0.838</strong>（有记忆）</td><td>不适用</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>按比例绘制的水平条形图：在 Stainless 文档上，做梦前的 wiki 为 13%，128 次做梦后的 wiki 为 48%，仅搜索为 53%，wiki 加搜索为 61%；在 Harvey LAB 上，仅搜索为 73%，wiki 为 87%</span>
  </span>

<em>图 2. 来自 Anthropic 文章的报告得分，按比例绘制。</em></p>
<p>同一篇文章中的两个注意事项：在另一个 Harvey 任务中，wiki 增长到其源语料库的 1.77 倍（203 KB 对 115 KB），而只记录失败使得 Opus 5 的 CL-Bench 增益减少了 0.234。agent 选择写什么非常重要。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">agent 记忆与 RAG 相同吗？<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>不，但它们共享检索步骤。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> 从别人编写的语料库中检索；agent 记忆则从 agent 自己关于自身工作的记录中检索，并增加了写入路径和精选步骤。</p>
<p>文章将搜索保留在方案中（可搜索的转录记录，以及最佳 Stainless 结果中的搜索），但并<strong>没有</strong>说明该搜索是如何工作的。它提到了文件、文本和转录记录搜索，但从未提及 Embeddings 或向量搜索。Anthropic 的托管记忆存储作为 <code translate="no">/mnt/memory/</code> 下的目录挂载到 agent 的沙箱中，并使用标准的 agent 文件工具读取（<a href="https://platform.claude.com/docs/en/managed-agents/memory">记忆文档</a>，访问于 2026年11月19日）。因此，任何声称“Anthropic 使用向量搜索来管理记忆”的说法都应视为没有依据。</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建 Agent 记忆？<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 的托管记忆存储在沙箱中的文件里。自建的记忆则完全不需要文件：Milvus 可以成为唯一的存储，同时保存原始历史记录和精心整理的 wiki。下面的设计使用了两个 Collections 和两种搜索方式：<strong>搜索 wiki 以获取方向，grep 事件日志以获取细节。</strong>这是一个参考设计，而非经过基准测试的系统；被称为“起点”的阈值需要根据您自己的数据进行调优。</p>
<h3 id="Architecture" class="common-anchor-header">架构</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="架构：Agent 会话搜索 memory_wiki Collection（一个指向当前版本的别名）以获取方向，并在 memory_events Collection 中 grep 以获取精确细节，同时将对话轮次、工具调用和笔记追加到 memory_events；一个离线的 Spark dream 作业读取 memory_events 的快照，批量导入新的 wiki 版本，并切换别名" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>架构：Agent 会话搜索 memory_wiki Collection（一个指向当前版本的别名）以获取方向，并在 memory_events Collection 中 grep 以获取精确细节，同时将对话轮次、工具调用和笔记追加到 memory_events；一个离线的 Spark dream 作业读取 memory_events 的快照，批量导入新的 wiki 版本，并切换别名</span>
  </span>

<em>图 3. 两个 Collections、两种搜索方式、一个离线作业。概念示意图。</em></p><ul>
<li><strong><code translate="no">memory_events</code></strong> 是原始基础：每一轮、每次工具调用和每条笔记，仅可追加。它是事实来源。</li>
<li><strong><code translate="no">memory_wiki</code></strong> 是 dreaming 过程的产物：每个主题一个页面，外加一些注入的事实。会话通过指向当前版本的<a href="https://milvus.io/docs/manage-aliases.md">别名</a>来读取它。</li>
<li><strong>在线</strong>时，会话将内容追加到 <code translate="no">memory_events</code>，搜索 wiki 以找到正确的主题，并对事件进行 grep 搜索以获取精确细节。</li>
<li><strong>离线</strong>时，一个 dream 任务读取 <code translate="no">memory_events</code> 的快照，构建一个新的 wiki 版本作为新的 Collection，然后切换别名。会话永远无需等待它。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema：两个 Collections</h3><p><code translate="no">memory_events</code>，在线写入，永不编辑：</p><table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, 主键</td><td>每个事件唯一</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">partition key</a></td><td>每个 agent 或用户对应一个租户；每个请求都会基于它进行过滤</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>事件所属的会话</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Epoch 毫秒；时间窗口和排序</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code> 或 <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 已启用 analyzer 和 match</td><td>内容；BM25 的输入，关键词匹配（<code translate="no">TEXT_MATCH</code> 需要同时启用 <code translate="no">enable_analyzer</code> 和 <code translate="no">enable_match</code>）以及子串匹配</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code> 的 Embedding</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函数</a>根据 <code translate="no">text</code> 生成</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>工具名称、退出码、文件路径、错误码</td></tr>
</tbody>
</table><p><code translate="no">memory_wiki_&lt;run&gt;</code>，由一次 dream run 写入，之后只读：</p><table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, 主键</td><td>每个主题保持稳定，因此页面在不同版本间保留其 id</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, 分区键</td><td>与事件使用相同的租户边界</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（主题页面）或 <code translate="no">injected</code>（会话开始时加载的简短事实）</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>页面内容；<code translate="no">text</code> 字段启用了分析器</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>向量</td><td>页面的 Embedding 和 BM25，用于混合搜索</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY of VARCHAR</td><td>页面所基于的事件：从摘要回溯到证据的路径</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>有多少证据、来自多少个会话、最近有多新</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>哪个运行产生了此版本</td></tr>
</tbody>
</table>
<p>索引：两个 Collection 中，<code translate="no">dense</code> 上有向量索引，<code translate="no">sparse</code> 上有稀疏倒排索引；在 <code translate="no">memory_events</code> 上，<code translate="no">text</code> 字段使用 <a href="https://milvus.io/docs/ngram.md">NGRAM 索引</a> 支持子串匹配，<code translate="no">kind</code> 和 <code translate="no">created_at</code> 上有标量索引。</p>
<p>为什么使用两个 Collection，而不是带 layer 字段的单个 Collection：</p>
<ul>
<li><strong>生命周期不同。</strong>事件全天一条条到达；wiki 则批量重新计算。将它们分开意味着梦境重写永远不会与实时写入竞争。</li>
<li><strong>原子发布和回滚。</strong>每次运行都会写入一个全新的 wiki Collection；只有检查通过后别名才会切换，之前的版本保留用于回滚。</li>
<li><strong>原始日志保持不可变。</strong>梦境之后，<code translate="no">memory_events</code> 中没有任何内容需要被标记或重写。页面吸收了哪些事件会一次性记录在 <code translate="no">source_event_ids</code> 中。</li>
<li><strong>这与批处理引擎写入 Milvus 的方式一致。</strong>批量导入新 Collection 是 Spark 作业的自然输出，而且远比逐行更新便宜。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">写入路径</h3><p>只有 <code translate="no">memory_events</code> 是在线写入的。每一轮交互和工具调用都会变成一行（较长的工具输出会拆分成多个块），一条笔记就是一行，带有 <code translate="no">kind = note</code>。你的应用程序在写入时计算 <code translate="no">dense</code> 向量；Milvus 计算 BM25 向量并维护 NGRAM 索引，因此新的错误码或文件路径一旦写入就可以用 grep 搜索到。笔记在写入时不会去重；那是梦境任务的工作，这样热路径就只是一个普通的插入操作。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">搜索：用 wiki 找方向，用 grep 查细节</h3><p>这两个 Collection 回答不同类型的问题，agent 会同时使用两者。</p>
<p><strong>搜索 wiki 获取方向。</strong>“我们对发布有哪些了解？”或“这次失败与什么相关？”是语义问题。在 <code translate="no">memory_wiki</code> 上执行 <a href="https://milvus.io/docs/multi-vector-search.md">混合搜索</a>（dense 加 BM25，并使用 <a href="https://milvus.io/docs/rrf-ranker.md">RRF 排序器</a> 融合）会返回正确的主题页面，最邻近的其他页面则显示与之相关的内容。每个命中结果都带有 <code translate="no">source_event_ids</code>：即证据所在的位置。</p>
<p><strong>用 grep 搜索事件获取细节。</strong>“签名者到底打印了什么？”或“哪个命令修复了它？”需要的是原始文本，而不是摘要。在 <code translate="no">memory_events</code> 上，这是过滤，而不是相似度搜索：</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">关键字匹配</a>（<code translate="no">TEXT_MATCH</code>）用于匹配完整 token，例如 <code translate="no">E1042</code>；</li>
<li><code translate="no">LIKE</code> 模式，由 NGRAM 索引加速，用于匹配片段，例如路径的一部分或函数名；</li>
<li>对 <code translate="no">meta</code> 进行 <a href="https://milvus.io/docs/json-field-overview.md">JSON 过滤</a>，例如只查看失败的工具调用；</li>
<li>按时间范围和 <code translate="no">session_id</code> 过滤，并按时间顺序返回结果。</li>
</ul>
<p><strong>结合两者。</strong>一次典型的召回会先搜索 wiki，然后只在该页面引用的事件或这些事件所在的会话中进行 grep。wiki 告诉 agent 去哪里看；grep 读取的是实际发生的事情。如果 wiki 中还没有任何内容（主题比上次梦境更新），agent 会直接对近期事件进行 grep 和混合搜索。注入的事实完全不会被搜索；它们会在会话开始时通过一个简单的过滤条件 <code translate="no">kind == "injected"</code> 加载。</p>
<p>这与文章中的最佳配置一致：上层是精选的记忆，下层是对原始材料的搜索。摘要可能过期或出错；事件才是实际发生的事。我们还没有在真实的 agent 转录数据上衡量各部分各自的贡献，因此请将这种拆分视为一个起点，在自己的工作负载上进行测试。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">使用 Spark 离线运行梦境</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>一次 dream 运行就是一个 Spark 作业：读取事件快照和当前 wiki，按 agent 聚类，分析主题，用 LLM 编写页面，对照引用的事件验证每条陈述，然后批量导入新的 wiki Collection 并切换别名</span>
  </span>

<em>图 4. 一次 dream 运行作为一个 Spark 作业。概念图。</em></p>
<p>Dreaming 是对一个大表的批处理作业，这正是 Spark 的用途。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus 的 Spark connector</a> 将 Collection 读取为 DataFrame，并通过批量导入将 DataFrame 写回，包括写入 Zilliz Cloud，且有文档记录的 Databricks 配置。一次运行：</p>
<ol>
<li><strong>读取。</strong> 将自上次运行以来的 <code translate="no">memory_events</code> 快照以及当前 wiki 版本加载到 DataFrame 中。作业基于固定的副本运行，因此实时会话可以继续写入。</li>
<li><strong>聚类。</strong> 按 agent，使用 Spark MLlib（例如 k-means）对事件向量进行聚类。与现有 wiki 页面接近的事件会被归入该页面的主题，而不是开启新主题，因此页面 ID 保持稳定。</li>
<li><strong>分析。</strong> 按规模、最近活跃程度和涉及的会话数量对每个主题评分。找出近乎重复的笔记，以及相近但结论不一致的配对，例如同一错误的两个不同修复方案；以时间顺序和证据决定哪个是当前有效的。</li>
<li><strong>编写页面。</strong> 对于每个有变更的主题，从执行器调用 LLM 编写或更新一个页面：当前的真实情况是什么、如何操作、已知的失败。每条陈述都引用其来源的事件 ID。</li>
<li><strong>验证。</strong> 将每条陈述与其引用的事件进行核对，与 agent 会运行的 grep 相同。没有证据支持的陈述会被丢弃。这就是文章描述的“对照记录修正笔记”步骤。</li>
<li><strong>发布。</strong> 对页面进行 embedding，将未变更的页面向前复制，通过批量导入将结果写入新 Collection <code translate="no">memory_wiki_&lt;run&gt;</code>，检查行数和一些已知查询，然后切换别名。保留上一版本以便回滚。跨会话最高频使用的事实会成为 <code translate="no">injected</code> 行，在固定预算内（Claude Code 的等价物是 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB）。</li>
</ol>
<p>将其安排为每晚运行，或在每个 agent 达到一定数量的新会话后运行。每次运行只重新计算有新事件的 agent；其他内容均被向前复制。任何能够读取 Collection 快照并批量导入新 Collection 的引擎都适用于同样的模式；我们在这里使用 Spark，因为它的 Milvus connector 是公开且有文档的。</p>
<p>注意你生成内容的大小。在 Anthropic 文章中的一个 Harvey 任务里，wiki 增长到了其源语料库的 1.77 倍，因此要限制页面长度，并跟踪每个 agent 的 wiki 与事件比率。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">你应该使用 Anthropic 的托管 dreaming 还是自己构建？<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你已经在运行 Claude Managed Agents，并且希望在不需要自己维护流水线的情况下获得内容整理，请使用托管 dreaming。如果你需要不同的模型、自己的搜索能力，或希望控制数据处理方式，请自己构建。决定这一选择的关键事实，来自 Anthropic 的<a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams 文档</a>（截至 2026 年 11 月 19 日）：</p>
<table>
<thead>
<tr><th>问题</th><th>托管 dreaming（Anthropic）</th><th>自建（例如 Milvus + Spark dream 作业）</th></tr>
</thead>
<tbody>
<tr><td>状态</td><td>研究预览；需申请访问</td><td>你自己发布的任何状态</td></tr>
<tr><td>输入</td><td>一个记忆存储加上 1 到 100 个会话</td><td>你记录的任何内容</td></tr>
<tr><td>输出</td><td>一个新的记忆存储；输入永远不会被修改</td><td>由你决定；保留旧版本以便回滚</td></tr>
<tr><td>运行时间</td><td>几分钟到几小时，异步</td><td>取决于你的作业</td></tr>
<tr><td>成本</td><td>所选模型的标准 token 费率</td><td>模型 token 加上索引存储和计算</td></tr>
<tr><td>数据处理</td><td>除自托管 Managed Agents 外，不符合 ZDR 条件；不符合 HIPAA 条件</td><td>你的基础设施，你的策略</td></tr>
<tr><td>对记忆的搜索</td><td>沙箱中的文件工具；没有文档化的向量索引</td><td>对 wiki 进行混合搜索，对事件进行 grep（关键词、子字符串、JSON 过滤器）</td></tr>
</tbody>
</table>
<p>文档还链接了一个用于运行你自己的 dream 的 cookbook 配方。这两者可以结合：托管或自运行的 dream 负责整理记忆，而 Milvus 保持每一层都可搜索。</p><h2 id="Try-it" class="common-anchor-header">试一试<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>可以在 Docker 中的 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> 上对完整设计进行原型验证，或使用免费的 <a href="https://cloud.zilliz.com/signup">Zilliz Cloud 集群</a>（Zilliz Cloud 是 Milvus 的托管服务）。Milvus Lite 在这里过于受限：该设计依赖 NGRAM 索引和 Spark 批量导入，而这些需要服务器部署。数据库方面，请参阅 <a href="https://github.com/milvus-io/milvus">GitHub 上的 Milvus</a>；离线作业方面，请参阅 <a href="https://milvus.io/docs/integrate_with_spark.md">Spark 连接器指南</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常见问题<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">什么是智能体记忆？</h3><p>智能体记忆是 AI 智能体从自身工作中获得并在多次会话间保留的知识。Anthropic 于 2026 年 11 月 6 日发布的文章将其归纳为四个层次：可搜索的转录记录、智能体撰写的记忆笔记、类似 wiki 的结构化表示，以及在每次会话开始时加载的一小段注入上下文。它不包括微调、上下文学习和压缩。</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">什么是 Claude 的 dreaming？</h3><p>Dreaming 是一个离线过程：Claude 会回顾过去的会话转录记录和现有的记忆存储，然后生成重新组织后的存储：合并重复项、替换过时或相互矛盾的条目，并添加新的见解。在 Claude API 中，这是一个对单个记忆存储和 1 到 100 个会话执行的异步任务，截至 2026 年 11 月处于研究预览阶段。输入存储永远不会被修改。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">智能体记忆会取代 RAG 或向量搜索吗？</h3><p>Anthropic 自己的结果表明并非如此。在一个包含约 350,000 个文件的文档语料库上，经过 dreaming 的 wiki 加上搜索达到了 61% 的评分标准，而仅使用搜索为 53%，仅使用 wiki 则达到了 48%。精心整理的记忆减少了智能体必须搜索的内容量，但最佳结果仍然在原始材料之上保留了搜索层。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建智能体记忆？</h3><p>使用两个 Collections。一个仅追加的 <code translate="no">memory_events</code> Collection 保存每一轮对话、工具调用和笔记；智能体通过关键字匹配、子字符串匹配和 JSON 过滤器对其执行 grep，以查找精确细节。一个 <code translate="no">memory_wiki</code> Collection 每个主题保存一个页面；智能体使用稠密向量与 BM25 的混合搜索来查找方向和相关主题。一个离线 Spark 作业会对事件进行聚类，写入并验证 wiki 页面，将它们作为新的 Collection 版本批量导入并切换别名，从而会话永远不会被阻塞，且每个版本都可以回滚。</p>
