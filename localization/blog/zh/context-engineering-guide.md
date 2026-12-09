---
id: context-engineering-guide.md
title: 面向 AI Agents 的上下文工程：实用指南
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: 上下文工程解析：它与提示工程的区别、Agent 上下文为何失效、Token 预算，以及如何在 Milvus 上构建选择步骤。
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>上下文工程是决定 LLM 在每次调用时看到哪些 token 的工作：指令、工具定义、检索到的知识、记忆、对话状态和笔记。提示工程调整一条指令的措辞；上下文工程则构建系统，在固定的 token 预算内，一步接一步地组装、裁剪和刷新围绕它的所有内容。</strong></p>
<p><em>最后更新：2026 年 11 月</em></p>
<p>一个运行 50 步的智能体会进行 50 次模型调用，每次调用都有不同的上下文。许多智能体失败并不是“模型不够聪明”，而是“给模型看了错误的东西”：40 个它不需要的工具 Schema、第 3 步的过期错误、一个漏掉了关键约束的摘要。本指南涵盖智能体上下文的组成、失败原因、修复方法、一个实际的 token 预算，以及如何在 <a href="https://milvus.io/docs/quickstart.md">Milvus</a> 上构建选择步骤：Schema、写入路径和每步读取路径。</p>
<p><strong>核心要点</strong></p>
<ul>
<li>上下文工程决定<em>模型看到什么</em>；提示工程决定<em>一条指令的措辞</em>。前者包含后者。</li>
<li>更长的上下文并非没有代价。Chroma 测量到，随着输入增长，18 个模型的准确率都在下降，即使是简单任务也是如此（<a href="https://www.trychroma.com/research/context-rot">Chroma，2025 年 7 月</a>）。</li>
<li>不良上下文会以有名字的方式失效：腐化、污染、分心、混淆和冲突。每一种都有不同的修复方法。</li>
<li>大多数技术可归结为四种操作：将上下文写出来、将其选择回来、压缩它，或者将其隔离在单独的窗口中。</li>
<li>给每个组件分配 token 预算并留出余量。检索（工具、文档、记忆、代码）是让动态部分保持小体积的方法。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">什么是上下文工程？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>上下文工程是这样一种实践：精心策划 LLM 在推理时接收的完整 token 集合，以使下一步更有可能成功。Anthropic 将其描述为在推理期间“策划并维护最优 token 集合”的策略（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic，2025 年 9 月 29 日</a>）。</p>
<p>这个词于 2025 年 6 月传播开来。Shopify 首席执行官 Tobi Lütke <a href="https://x.com/tobi/status/1935533422589399127">写道</a>，他更喜欢“上下文工程”而不是提示工程，因为它更好地命名了核心技能：给模型提供任务合理可解所需的一切。Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">一周后也表示同意</a>，他将工业级 LLM 应用描述为用恰好的信息填充上下文窗口以进行下一步。</p>
<p>对于智能体来说，这比聊天机器人更重要，因为循环：智能体在每次工具调用时组装上下文，每个工具结果都会成为下一次调用的输入。你放进去的任何内容都会复合。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>对比：提示工程调优单次调用（指令、模型、答案）；上下文工程在每个智能体循环步骤上重建上下文，其中指令保持不变，工具、知识和记忆在每一步重新选择，每个工具结果都会被添加到下一步的状态中。</span>
  </span>

<em>图 1. 单个提示词与每一步重建的上下文。概念示意。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">上下文工程与提示工程：有什么区别？<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>提示工程优化指令文本。上下文工程优化整个输入以及生成它的系统。在上下文工程化的系统内部，你仍然需要编写好的提示词；只是不再期望提示词承载它无法容纳的信息。</p>
<table>
<thead>
<tr><th></th><th>提示工程</th><th>上下文工程</th></tr>
</thead>
<tbody>
<tr><td>核心问题</td><td>我应该如何措辞？</td><td>模型在这一步应该看到什么？</td></tr>
<tr><td>工作单元</td><td>一个提示词或模板</td><td>多步运行中的每次模型调用</td></tr>
<tr><td>主要输入</td><td>指令、示例、输出格式</td><td>指令 + 工具 + 检索数据 + 记忆 + 历史 + 笔记</td></tr>
<tr><td>典型失败</td><td>模糊或不明确的指令</td><td>缺失事实、无关 token、过期或矛盾的状态</td></tr>
<tr><td>你使用的工具</td><td>提示词模板、少样本示例、评估</td><td>检索、向量搜索、摘要器、记忆存储、子智能体、token 计数器、追踪</td></tr>
<tr><td>如何调试</td><td>重写并重新运行提示词</td><td>在追踪中检查组装好的上下文，然后修复构建它的流水线</td></tr>
</tbody>
</table>
<p>经验法则：如果任务可以通过粘贴到一个提示词中的信息来解决，那么提示工程就足够了。一旦智能体需要外部知识、跨轮次的连续性，或者需要比舒适容纳更多的工具，瓶颈就转移到上下文上。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">智能体的上下文窗口中包含什么？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>智能体的上下文窗口有六个部分，加上为答案预留的空间。有些是静态的，很少变化；其余部分由你的代码逐步组装。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>智能体上下文窗口示意图：提示文件、工具注册表、知识索引、记忆存储、会话日志和笔记存储为窗口中的六个堆叠块（指令、工具定义、检索到的知识、记忆、对话状态、暂存区）提供内容，底部预留输出空间。</span>
  </span>

<em>图 2. 智能体上下文的六个部分以及各自的来源。青绿色部分通常由向量索引提供。</em></p>
<ol>
<li><strong>指令。</strong>系统提示词、角色、规则、输出格式，以及项目文件，如 <code translate="no">AGENTS.md</code> 或 <code translate="no">CLAUDE.md</code>。在整个会话中保持稳定，所以把它们放在最前面：支持提示词缓存的提供商会复用未更改的前缀。</li>
<li><strong>工具定义。</strong>每个可调用工具的名称、描述和 JSON Schema。这些很容易被低估：连接几个 MCP 服务器，你就可以在每次调用时发送数十个 Schema。</li>
<li><strong>检索到的知识。</strong>为此步骤获取的文档、工单、代码块、数据库行。</li>
<li><strong>记忆。</strong>比会话更持久的事实和偏好：用户上周做了什么决定，哪种方法已经失败。我们在 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic 的“Dreaming”文章之后的智能体记忆</a> 中介绍了存储方面。</li>
<li><strong>对话状态。</strong>用户轮次、智能体自己的消息、工具调用和工具结果。这是每一轮都会增长的部分。</li>
<li><strong>暂存区。</strong>智能体的计划、待办事项清单和工作笔记，理想情况下作为一个它可以重写的记录来保存，而不是散落在历史中。</li>
</ol>
<p>剩余空间留给模型的输出，包括任何推理 token。永远不要计划把窗口填满到 100%。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">为什么长上下文会失败？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>长上下文之所以会失败，是因为模型不会同等地使用每个 token，而且一旦坏 token 进入窗口，就会持续影响后续步骤。五种已命名的失败模式涵盖了大多数问题。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>五张卡片描述上下文失败模式：上下文腐化（随输入增长准确率下降）、污染、分心、混淆和冲突，每种都附有示例和修复方法。</span>
  </span>

<em>图 3. 上下文腐化是长度带来的普遍影响；另外四种描述了哪种坏 token 进入了上下文。</em></p>
<p><strong>上下文腐化。</strong>这个词来自 Chroma 的技术报告<a href="https://www.trychroma.com/research/context-rot"><em>《上下文腐化：输入 token 的增加如何影响 LLM 性能》</em></a>（Hong、Troynikov、Huber；2025 年 7 月 14 日）。在 18 个模型上，随着输入长度的增加，性能变得越来越不可靠，即使在简单的检索任务上也是如此。干扰项使情况更糟，在 LongMemEval 上，每个模型在约 300 个 token 的聚焦提示词上的得分都高于约 113k 个 token 的完整提示词。一个更早的结果也表明了同样的方向：模型在长输入的开头和结尾检索信息的效果比中间更好（<a href="https://arxiv.org/abs/2307.03172">Liu 等人，“Lost in the Middle”，2023</a>）。要更深入探讨腐化发生的原因以及对抗它的检索策略，请参阅<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">《让 AI Agents 保持务实：防止上下文腐化的上下文工程策略》</a>。</p>
<p>另外四个名字来自 Drew Breunig 的文章<a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>《长上下文如何失败》</em></a>（2025 年 6 月 22 日），该文指出 DeepMind Gemini 2.5 报告提出了污染问题：</p>
<ul>
<li><strong>上下文污染。</strong>幻觉或错误事实进入上下文并被反复引用。Gemini 2.5 Pokemon 智能体在关于游戏状态的错误信息进入其笔记后，追求不可能的目标。</li>
<li><strong>上下文分心。</strong>历史变得太长，模型依赖历史而不是其训练，重复过去的行动。Breunig 引用了超过约 100k token 的 Gemini 智能体（轶事）以及 Databricks 的一项研究，其中 Llama 3.1 405b 的正确性在约 32k token 时开始下降。</li>
<li><strong>上下文混淆。</strong>多余的内容（通常是太多工具）降低了答案质量。在他引用的一项研究中，量化的 Llama 3.1 8b 在有 46 个工具可用时未能完成任务，而在有 19 个工具时成功了。</li>
<li><strong>上下文冲突。</strong>上下文的各个部分相互矛盾，通常是早期错误的尝试与后来正确的信息相邻。当 Microsoft 和 Salesforce 的研究人员将基准提示词分散到多个轮次时，性能平均下降 39%（<a href="https://arxiv.org/abs/2505.06120">Laban 等人，2025</a>）。</li>
</ul>
<p>把这些当作调试词汇：打开追踪，阅读失败步骤的确切上下文，并命名你正在看的是五种中的哪一种。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">有效的上下文工程技术<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>几乎每种技术都在做四件事之一：将上下文写出窗口、将其选回窗口、压缩它，或者将其隔离在单独的窗口中。这种分组方式源自 LangChain 的<a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>面向 Agent 的上下文工程</em></a>（2025 年 7 月 2 日）；Anthropic 的指南则将同一组技术描述为压实、笔记、子 Agent 和即时检索。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>一张四列技术图：写入（结构化笔记、记忆写入、卸载的工具输出、规则文件），选择（即时加载、知识、工具、记忆和代码检索），压缩（压实、工具结果清理、裁剪、输出过滤器），隔离（子 Agent、沙箱、状态字段、按租户划定范围），并附有每种技术所应对的故障模式。</span>
  </span>

<em>图 4. 技术依据其对上下文窗口的作用进行分组。青色项目为向量数据库工作负载。</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">检索与即时加载（选择）</h3><p>在上下文中保留轻量级引用，例如文件路径、ID 或搜索查询，并仅在 Agent 需要时才加载内容。编码 Agent 通过 <code translate="no">grep</code> 和文件读取来实现这一点。对于任何无法通过精确名称定位的内容（例如讨论了“限流”却没有使用你的搜索词的设计文档、三周前的一段记忆、200 个工具中正确的那个），你需要语义检索：对查询进行嵌入，搜索索引，然后将最靠前的几条结果放入上下文。将稠密向量与 <a href="https://milvus.io/docs/full-text-search.md">BM25 全文搜索</a>相结合的混合检索，既能捕捉改写表述，也能捕捉精确标识符。</p>
<p>检索也是解决混淆的主要手段。更少但更相关的文本块胜过更多的文本块。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">压实与总结（压缩）</h3><p>当历史记录接近阈值时，对其进行总结，然后基于总结继续。Anthropic 建议从最轻量的形式开始：清除 Agent 已经处理过的旧工具结果。压实是有损的，糟糕的总结可能会污染后续每一步。因此，请逐字保留最近的轮次，明确保留决策和未决问题，并像测试其他任何内容一样，用轨迹测试你的总结提示词。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>压实前后对比：在 75% 触发点时，窗口中包含指令、知识、逐字保留的较早轮次以及已使用的工具结果；清除已消费的工具结果并总结较早轮次后，窗口中包含决策和未决问题的简短总结、已清除结果的引用、逐字保留的最近轮次以及可用空间</span>
  </span>

<em>图 5. 压实，先从最轻量的步骤开始。高度仅为示意。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">子 Agent 与隔离（隔离）</h3><p>将一项聚焦的任务交给拥有自己干净窗口的子 Agent，并让它只返回一个精简后的结果。Anthropic 报告称，使用数万 token 进行探索的子 Agent，通常只会向主导 Agent 返回 1,000 到 2,000 个 token。隔离是解决冲突最有力的手段：失败尝试会留在子 Agent 的窗口中，永远不会进入主窗口。代价是总 token 数更多，以及在交接时丢失细节的风险。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>一个主导 Agent 将聚焦的任务分发给三个子 Agent（搜索代码库、阅读设计文档、复现故障）；每个子 Agent 在自己的窗口中使用数万 token 进行探索，并返回 1,000 到 2,000 token 的结果，因此死路永远不会进入主导窗口</span>
  </span>

<em>图 6. 使用子 Agent 进行隔离。</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">通过检索进行工具选择（选择）</h3><p>与其在每次调用时发送所有工具 Schema，不如对工具描述进行索引，并检索与当前请求匹配的少量工具。RAG-MCP 论文报告称，在完整工具列表位于提示词中时，工具选择准确率为 43.13%，对比基线的 13.62%，同时提示词 token 数量减少了一半以上（<a href="https://arxiv.org/abs/2505.03275">Gan 和 Sun，2025 年 5 月</a>）。将语义匹配与硬性过滤相结合：权限、租户、风险级别。下面的设计展示了具体做法。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">结构化笔记（写入）</h3><p>让 Agent 将计划和工作笔记保存在窗口之外，并在需要时重新读取。笔记在压实后仍会保留，草稿区也成为一份 Agent 会重写的小记录，而不是一份不断增长的流水账。对于必须跨会话持久化的记忆，请将持久事实写入带来源信息（谁、何时、来自哪个来源）的存储中，以便发现并移除错误的笔记。我们的<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent 记忆文章</a>展示了一个用于此场景的 Milvus 设计：只追加的事件日志，以及离线重建的精选 wiki。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">将技术与故障模式相匹配</h3><table>
<thead>
<tr><th>轨迹中的症状</th><th>可能的故障模式</th><th>首先尝试的方法</th></tr>
</thead>
<tbody>
<tr><td>选择了错误的工具，或因名称相似而幻觉出一个工具</td><td>混淆</td><td>检索 top-k 工具；收紧工具描述</td></tr>
<tr><td>Agent 重复执行它已经尝试过的操作</td><td>分心</td><td>清除已消费的工具结果；更早进行压实</td></tr>
<tr><td>Agent 引用了一个源自其自身先前错误的“事实”</td><td>污染</td><td>在写入笔记或记忆之前进行验证；从干净的总结重新开始</td></tr>
<tr><td>最终答案将早期错误猜测与后来的证据混在一起</td><td>冲突</td><td>剪除失败的尝试；将探索推入子 Agent</td></tr>
<tr><td>随着会话变长，质量下降，但找不到单个明确的问题项</td><td>退化</td><td>降低压实阈值；检索更少但更好的文本块</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">如何在整个上下文窗口中分配 token 预算<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>为每个组件设定明确的 token 预算，在每次调用时对照预算进行衡量，并为输出和峰值预留余量。没有预算的话，那些不断增长的部分（工具结果和历史记录）会悄然挤掉真正重要的部分（指令和检索到的证据）。</p>
<p>下面是一个 128K token 窗口的实例。这些分配只是供你根据自己的轨迹进行调整的起点，并非实测的最优值。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>一个按比例绘制的 128K token 窗口堆叠条形图：指令 2K、工具定义 4K、检索到的知识 24K、记忆 3K、会话状态 16K、草稿区 3K、当前工具结果 20K、输出预留 16K 和 40K 余量，压实触发点为 96K。</span>
  </span>

<em>图 7. 示例性 token 预算，按比例绘制。压实将在窗口占用 75% 时触发。</em></p>
<table>
<thead>
<tr><th>组件</th><th style="text-align:right">预算（token）</th><th style="text-align:right">占比</th><th>控制预算的方式</th></tr>
</thead>
<tbody>
<tr><td>指令</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>简短的系统提示词；详细信息存放在按需加载的文件中</td></tr>
<tr><td>工具定义</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>检索 top-k 个工具，而非所有已连接的工具</td></tr>
<tr><td>检索到的知识</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>混合搜索，8-12 个重排序后的文本块</td></tr>
<tr><td>记忆</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>按用户和时效性过滤，并去重</td></tr>
<tr><td>会话状态</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>滚动总结加上逐字保留的最后几个轮次</td></tr>
<tr><td>草稿区 / 计划</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>一份 Agent 会重写的笔记记录</td></tr>
<tr><td>当前工具结果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>截断大型输出；使用后清除</td></tr>
<tr><td>输出预留</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>，包括推理</td></tr>
<tr><td>余量</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>吸收峰值；在达到上限之前触发压实</td></tr>
<tr><td><strong>总计</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>请使用提供商的 token 计数器进行计数，并在每条轨迹中记录各组件的 token 数字，而不是估算。将阈值写成可执行的规则（“在 75% 时压实”、“最多 12 个检索到的文本块”），而不是“保持上下文精简”。余量是刻意留出的：鉴于上下文退化问题，让最后 30% 保持空白，比重用完时再调试要划算得多。我们尚未公布实测的逐组件数字；请自行记录，并据此调整分配。</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">向量搜索在上下文工程中处于什么位置？<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量搜索是“选择”步骤，适用于任何无法通过精确键查找的内容。在 Agent 系统中，它出现在四个位置，所有这些位置都服务于上述预算中动态、随每一步变化的部分。</p>
<table>
<thead>
<tr><th>用途</th><th>索引内容</th><th>通常需要的过滤条件</th><th>备注</th></tr>
</thead>
<tbody>
<tr><td>工具检索</td><td>工具名称 + 描述</td><td>权限、风险级别、租户</td><td>工具数量超过几十个后收益最大</td></tr>
<tr><td>知识检索</td><td>文档、工单和 wiki 文本块</td><td>产品、版本、访问级别</td><td>稠密向量 + BM25 混合有助于精确标识符检索</td></tr>
<tr><td>记忆检索</td><td>事实、决策、片段总结</td><td>用户 ID、时间范围</td><td>参见<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent 记忆文章</a></td></tr>
<tr><td>代码搜索</td><td>函数和文件文本块</td><td>仓库、分支、路径</td><td>补充 <code translate="no">grep</code>，但不替代它</td></tr>
</tbody>
</table>
<p>在这里，有两个属性比原始速度更重要。首先，<strong>过滤搜索</strong>：Agent 的检索几乎总是带有范围（当前用户、当前租户、只读工具），<a href="https://milvus.io/docs/filtered-search.md">Milvus 中的过滤搜索</a>将标量过滤作为向量查询的一部分来应用。对于大规模按用户记忆，<a href="https://milvus.io/docs/use-partition-key.md">分区键</a>和<a href="https://milvus.io/docs/multi_tenancy.md">多租户策略</a>可保持每个租户的数据相互隔离。其次，<strong>混合检索</strong>：Milvus 可以在一个请求中运行稠密和稀疏（BM25）搜索，并使用 RRF 等 Reranker 进行融合，详见<a href="https://milvus.io/docs/multi-vector-search.md">多向量混合搜索</a>。</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建选择步骤<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>选择步骤是一个小型服务，在每次模型调用之前运行：它决定哪些工具、文档和记忆进入上下文窗口，并强制执行上述 token 预算。下面介绍一种仅以 Milvus 作为存储来构建它的方式。这是一个参考设计，而非经过基准测试的系统。</p>
<h3 id="Architecture" class="common-anchor-header">架构</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>上下文组装器的架构：对于每个 Agent 步骤，根据用户消息和当前计划步骤构建查询；组装器通过策略过滤器从 tool_registry Collection 中检索工具，通过混合搜索和关键词匹配从 knowledge_chunks Collection 中检索知识，并从 memory_wiki 和 memory_events Collections 中检索记忆；预算步骤将每个组件限制在其 token 限额内，先对稳定部分排序，然后将组装好的上下文发送给模型，同时记录每个组件的 token 数量。</span>
  </span>

<em>图 8. Milvus 上的上下文组装器。概念图。</em></p>
<p>对于每一步，组装器会：</p>
<ol>
<li><strong>构建查询</strong>：根据用户的最新消息和 Agent 当前的计划步骤构建查询，而不是基于完整历史。</li>
<li><strong>选择工具</strong>：从 <code translate="no">tool_registry</code> 中选择工具，并按策略过滤。</li>
<li><strong>选择知识</strong>：从 <code translate="no">knowledge_chunks</code> 中既按语义、也按精确标识符选择知识。</li>
<li><strong>选择记忆</strong>：从<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic 的“Dreaming”文章之后的 Agent 记忆</a>中描述的两个记忆 Collection 中选择记忆：搜索 wiki 以确定方向，grep 事件日志以获取细节。</li>
<li><strong>应用预算</strong>：每个组件都被限制在其限额内，稳定部分优先排列，以便前缀缓存生效；同时记录每个组件的 token 数量并写入 trace。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Schema</h3><p><code translate="no">tool_registry</code>，每个可调用工具对应一行：</p>
<table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR，主键</td><td>服务器加上工具名称，这样重新注册服务器时会进行 upsert 而不是重复。</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>工具所属的 MCP server 或函数组。</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR，已启用 analyzer 和 match</td><td>名称加描述；作为 BM25 和关键词匹配的输入。</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code> 的 Embedding。</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的<a href="https://milvus.io/docs/full-text-search.md">BM25 函数</a>生成。</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 或 <code translate="no">write</code>；主要的策略过滤器。</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>VARCHAR 的 ARRAY</td><td>哪些 Agent 角色或租户可以查看该工具。</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>在不删除工具的情况下将其停用。</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>完整定义在 prompt 中所占的 token 数，在注册时一次性统计。</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>提供给模型的完整工具定义。</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>，每个文档、工单或代码分块对应一行：</p>
<table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR，主键</td><td>文档 ID 加上分块位置。</td></tr>
<tr><td><code translate="no">doc_id</code>、<code translate="no">source</code></td><td>VARCHAR</td><td>该分块的来源，用于引用和重新导入。</td></tr>
<tr><td><code translate="no">product</code>、<code translate="no">version</code></td><td>VARCHAR</td><td>范围过滤器；旧版本仍可搜索，但不会出现在默认结果中。</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>谁可以查看；在每次查询时进行过滤。</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR，已启用 analyzer 和 match</td><td>分块内容；作为 BM25 和关键词匹配的输入。</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>向量</td><td>用于混合搜索的 Embedding 和 BM25。</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHAR 的 ARRAY</td><td>在导入时提取的错误码、工单号和符号名，用于精确查找。</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>分块所占的 token 数，在导入时统计。</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>新鲜度，用于打破平局和检查过期内容。</td></tr>
</tbody>
</table>
<p>两个字段承担了大部分工作。<strong><code translate="no">token_count</code> 和 <code translate="no">token_cost</code></strong> 让组装器通过累加已存储的数字来填充预算，而无需在每次调用时对候选内容进行 tokenize。<strong>策略字段</strong>（<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）将权限转换为<a href="https://milvus.io/docs/filtered-search.md">过滤搜索</a>：一个以 <code translate="no">risk == "read"</code> 过滤的诊断步骤永远不会看到写工具，无论其描述多么相似。对于多租户场景，在租户字段上使用<a href="https://milvus.io/docs/use-partition-key.md">分区键</a>以及<a href="https://milvus.io/docs/multi_tenancy.md">多租户策略</a>可以将各租户的数据分隔开。</p>
<h3 id="Write-path" class="common-anchor-header">写入路径</h3><ul>
<li><strong>工具</strong>：当 MCP server 连接或发生变化时写入工具。组装器会嵌入名称和描述，统计完整定义的 token 数，并按 <code translate="no">tool_id</code> 进行 upsert。注册很少发生，因此成本很低。</li>
<li><strong>知识</strong>：由流水线导入：分块、嵌入、统计 token、插入。首次大规模加载使用批量导入会更快（<a href="https://milvus.io/docs/integrate_with_spark.md">Spark connector</a> 写入 Parquet 并导入）；后续更新则按 <code translate="no">chunk_id</code> 插入或 upsert。</li>
<li><strong>记忆</strong>：由 Agent 在运行过程中写入，存入一个仅追加的事件日志，并在离线状态整理。该设计在<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">记忆文章</a>中有详细介绍。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">读取路径：每一步会发生什么</h3><ol>
<li><strong>工具</strong>：对 <code translate="no">tool_registry</code> 运行<a href="https://milvus.io/docs/multi-vector-search.md">混合搜索</a>（dense 加 BM25，使用 RRF 融合），并按 <code translate="no">enabled</code>、<code translate="no">risk</code> 和角色过滤。按顺序遍历结果，在 <code translate="no">token_cost</code> 总和保持在工具预算（上例中为 4,000 tokens）以内时添加工具。始终包含一个小型的 <code translate="no">search_tools</code> 元工具，以便 Agent 在顶部结果有遗漏时请求更多工具。</li>
<li><strong>知识</strong>：对 <code translate="no">knowledge_chunks</code> 运行混合搜索，并按 product、version 和 access level 过滤。当请求包含精确标识符（错误码、函数名、工单号）时，同时执行字面量查找，这样包含该标识符的分块就不会因为某个改写表述得分更高而丢失。单独的<a href="https://milvus.io/docs/keyword-match.md">关键词匹配</a>并不足够：analyzer 可以将 <code translate="no">PAY-1042</code> 拆分成 <code translate="no">pay</code> 和 <code translate="no">1042</code>，并匹配其中任意一个 token。在导入时将标识符提取到 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">数组字段</a>中并对其过滤，或者对 NGRAM 索引的文本使用<a href="https://milvus.io/docs/phrase-match.md">短语匹配</a>或 <code translate="no">LIKE</code> 模式。重新排序，然后在 <code translate="no">token_count</code> 总和保持在知识预算以内时添加分块。</li>
<li><strong>记忆</strong>：在记忆 wiki 中搜索相关主题，然后在记忆预算内，从该页面引用的事件里 grep 事件日志。</li>
<li><strong>组装</strong>：将指令和工具定义放在最前面，因为它们变化最少；然后是知识、记忆、对话状态和 scratchpad。在 trace 中记录每个组件的 token 数量。</li>
<li><strong>必要时压缩</strong>：如果总量超过压缩触发阈值（上例中为窗口的 75%），先清除已消费的工具结果，再对较早的轮次进行总结。</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>填充 4,000 token 工具预算的示例：混合搜索对只读工具进行排序，写工具被过滤器移除，组装器按排序顺序累加已存储的 token 成本，并在会导致超过 4,000 的工具之前停止，最终发送 6 个工具共 3,850 tokens，外加一个 search_tools 元工具。</span>
  </span>

<em>图 9. 从存储的 token 成本中填充工具预算。示例性数字。</em></p>
<p>同样的模式也适用于代码搜索：将函数和文件分块建立索引，使用 repo、branch 和 path 作为过滤器，并使用<a href="https://milvus.io/docs/keyword-match.md">关键词匹配</a>来查找符号名称。对于结构化代码，符号索引和普通的 <code translate="no">grep</code> 仍然是最廉价的优先手段；语义搜索在大型或不熟悉的代码库中才能发挥其价值。我们在<a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code 上下文管理开源工具盘点</a>中比较了这两种方法。</p>
<p><strong>为什么要检索工具？</strong> 如果只有十几个工具，你完全可以把它们全部发送。当接入的 MCP server 让你面对几十个甚至几百个工具时，这种模式就值得了；上文中的混淆结果正是来源于此。我们还没有运行自己的工具选择基准测试，因此上面的 RAG-MCP 数据是衡量该效果大小的最佳公开参考。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">生产环境中上下文工程的检查清单<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>记录每次模型调用的组装上下文，包括每个组件的 token 数量。</li>
<li>为每个组件设置预算；在远低于窗口大小的阈值时进行压缩。</li>
<li>将稳定内容放在前面，以便前缀缓存生效。</li>
<li>按步骤检索工具、文档和记忆，并应用范围过滤器。</li>
<li>清除已消费的工具结果；将大型输出移出窗口，并保留引用。</li>
<li>在写入笔记或记忆之前进行验证，并保留来源信息。</li>
<li>将噪音较多的探索任务推给子 Agent。</li>
<li>在修改 prompt 之前，先对失败进行分类（rot、poisoning、distraction、confusion、clash）。</li>
</ol>
<p>跨会话运行的 Agent 还需要持久化记忆，这既是上下文问题，也是存储问题。<strong><a href="https://cloud.zilliz.com/signup">在 Zilliz Cloud 免费版上构建选择步骤和 Agent 记忆</a></strong>，或通过 Docker 在本地运行<a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>。</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">用简单的话说，什么是上下文工程？</h3><p>上下文工程就是选择 AI 模型每次被调用时看到的内容。对于一个 Agent，这意味着要挑选出进入上下文窗口的指令、工具定义、检索到的文档、记忆、对话历史和笔记，并把其他一切内容排除在外。目标是给模型足够的信息，让下一步能够成功，而不被无关或相互矛盾的 token 淹没。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">上下文工程会取代提示词工程吗？</h3>
<p>不会。提示词工程是上下文工程的一部分。你仍然需要清晰、结构良好的指令，但在 Agent 系统中，指令通常只占 token 的一小部分。上下文的大部分内容是工具定义、检索到的数据和历史，因此大多数质量问题来自选择并保留了哪些内容，而这正是上下文工程所负责的部分。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">什么是上下文腐化？</h3>
<p>上下文腐化是指随着输入长度增长，LLM 的准确率下降的现象，即使任务保持简单也是如此。Chroma 在 2025 年 7 月的一份技术报告中创造了这一术语，该报告测试了 18 个模型，发现较长的输入和具有干扰性的内容都会使性能变得不那么可靠。实际的经验是发送更少、更相关的 token，而不是依赖一个大的上下文窗口。我们在<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">《让 AI Agents 保持有据可依》</a>中做了更深入的探讨。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">我的 Agent 的上下文应该多大？</h3>
<p>按预算来规划大小，而不是按模型支持的最大值。一个可行的起点是为每个组件（指令、工具、检索到的知识、记忆、历史、笔记、输出）分配明确的 token 限制，并在窗口使用到约 70-80% 时触发压缩，其余部分留作余量。然后在你的追踪数据中衡量每个组件的实际 token 数量，并据此进行调整。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">向量数据库如何助力上下文工程？</h3>
<p>对于无法通过精确键查找的内容，向量数据库负责执行“选择”这一步。它会为当前步骤检索少量相关的工具、文档分块、代码片段或记忆，并按用户、租户或权限进行过滤，因此只有这些内容会到达模型。这样可以让上下文的动态部分保持精简，从而解决上下文混淆和上下文腐化问题。</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">对于长任务，我应该使用子Agent 还是压缩？</h3>
<p>当一个 Agent 的历史记录不断增长、但任务仍是单一脉络时，使用压缩；它以牺牲部分细节为代价来保持连续性。当任务具有可拆分部分时（例如搜索代码库或阅读大量文档），使用子Agent，因为每个子Agent 会在干净的上下文窗口中探索，并且只返回简短的结果。许多生产环境中的 Agent 会同时使用这两种方式。</p>
