---
id: context-engineering-guide.md
title: 面向 AI Agents 的上下文工程：实用指南
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: 上下文工程详解：它与提示工程有何不同、智能体上下文为何失效、Token 预算，以及如何在 Milvus 上构建选择步骤。
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>上下文工程是指决定 LLM 在每次调用中看到哪些 token 的工作：指令、工具定义、检索到的知识、记忆、对话状态和笔记。提示词工程调整的是单条指令的措辞；上下文工程构建的是一个完整的系统，在固定的 token 预算内，一步步地组装、修剪并刷新围绕指令的一切内容。</strong></p>
<p><em>最后更新：2026 年 11 月</em></p>
<p>一个运行 50 步的智能体会进行 50 次模型调用，每次调用的上下文都不同。许多智能体失败的原因并非“模型不够聪明”，而是“模型看到了错误的内容”：40 个它不需要的工具 Schema、来自第 3 步的过期错误、一个遗漏了唯一关键约束的摘要。本指南涵盖智能体上下文的构成、失败的方式、修复方法、一个可操作的 token 预算，以及如何在 <a href="https://milvus.io/docs/quickstart.md">Milvus</a> 上构建选择步骤：Schema、写入路径和每一步的读取路径。</p>
<p><strong>要点</strong></p>
<ul>
<li>上下文工程决定<em>模型看到什么</em>；提示词工程决定<em>一条指令如何措辞</em>。前者包含后者。</li>
<li>更长的上下文并非免费。Chroma 的测量显示，在 18 个模型上，随着输入增长，准确率会下降，即使在简单任务上也是如此（<a href="https://www.trychroma.com/research/context-rot">Chroma，2025 年 7 月</a>）。</li>
<li>糟糕的上下文会以命名的模式失败：腐化、投毒、干扰、混淆和冲突。每种模式各有不同的修复方法。</li>
<li>大多数技术可以归结为四种动作：把上下文写出来、将其检索回来、压缩它，或者把它隔离在单独的窗口中。</li>
<li>为每个组件分配 token 预算并留出余量。检索（工具、文档、记忆、代码）是保持动态部分小而精的方法。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">什么是上下文工程？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上下文工程是指在推理时精心组织 LLM 接收的全部 token，以使下一步更有可能成功。Anthropic 将其描述为推理期间“精心组织和维护最优 token 集合”的策略（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic，2025 年 9 月 29 日</a>）。</p>
<p>这个术语在 2025 年 6 月流行开来。Shopify CEO Tobi Lütke <a href="https://x.com/tobi/status/1935533422589399127">写道</a>，他更倾向于“上下文工程”而非提示词工程，因为它更好地命名了核心技能：为模型提供完成任务所需的一切，使任务有望解决。一周后，Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">表示赞同</a>，将工业级 LLM 应用描述为用恰好正确的信息填充上下文窗口，以支持下一步。</p>
<p>由于循环的存在，上下文工程对智能体比对聊天机器人的影响更大：智能体在每次工具调用时组装上下文，而每次工具结果又会成为下一次调用的输入。你允许进入的任何内容都会不断累积。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="比较：提示词工程调整单次调用（指令、模型、回答）；上下文工程则在智能体循环的每一步重新构建上下文，其中指令保持不变，工具、知识和记忆在每一步被重新选择，每个工具结果都会添加到下一步的状态中" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>比较：提示词工程调整单次调用（指令、模型、回答）；上下文工程则在智能体循环的每一步重新构建上下文，其中指令保持不变，工具、知识和记忆在每一步被重新选择，每个工具结果都会添加到下一步的状态中</span>
  </span>

<em>图 1：一个提示词与每一步重建的上下文。概念示意图。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">上下文工程与提示词工程：有何区别？<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>提示词工程优化的是指令文本。上下文工程优化的是整个输入以及生成该输入的系统。你仍然需要在上下文工程化的系统中写出好的提示词；只是不再指望提示词承载它无法容纳的信息。</p><table>
<thead>
<tr><th></th><th>提示工程</th><th>上下文工程</th></tr>
</thead>
<tbody>
<tr><td>核心问题</td><td>我应该如何措辞？</td><td>在此步骤中，模型应该看到什么？</td></tr>
<tr><td>工作单元</td><td>一个提示或模板</td><td>多步骤运行中的每次模型调用</td></tr>
<tr><td>主要输入</td><td>指令、示例、输出格式</td><td>指令 + 工具 + 检索到的数据 + 记忆 + 历史 + 笔记</td></tr>
<tr><td>典型失败</td><td>模糊或不够明确的指令</td><td>缺失事实、无关的令牌、过时或矛盾的状态</td></tr>
<tr><td>你使用的工具</td><td>提示模板、少样本示例、评估</td><td>检索、向量搜索、摘要器、记忆存储、子智能体、令牌计数器、痕迹</td></tr>
<tr><td>如何调试</td><td>重写并重新运行提示</td><td>在痕迹中检查组装好的上下文，然后修复构建它的管道</td></tr>
</tbody>
</table>
<p>经验法则：如果任务可以通过你可以粘贴到一个提示中的信息来解决，那么提示工程就足够了。一旦智能体需要外部知识、跨轮次的连续性，或者超出舒适范围的更多工具，瓶颈就会转移到上下文。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">智能体的上下文窗口包含什么？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>智能体的上下文窗口有六个部分，另外还有为答案预留的空间。有些部分是静态的，很少改变；其余部分由你的代码在每一步中组装。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="智能体上下文窗口示意图：提示文件、工具注册表、知识索引、记忆存储、会话日志和笔记存储为窗口中的六个堆叠块（指令、工具定义、检索到的知识、记忆、对话状态、草稿板）提供输入，并在底部预留输出空间。" class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>智能体上下文窗口示意图：提示文件、工具注册表、知识索引、记忆存储、会话日志和笔记存储为窗口中的六个堆叠块（指令、工具定义、检索到的知识、记忆、对话状态、草稿板）提供输入，并在底部预留输出空间。</span>
  </span>

<em>图 2. 智能体上下文的六个部分及其来源。青绿色部分通常由向量索引提供。</em></p>
<ol>
<li><strong>指令。</strong>系统提示、角色、规则、输出格式，以及诸如 <code translate="no">AGENTS.md</code> 或 <code translate="no">CLAUDE.md</code> 这样的项目文件。在一个会话中保持稳定，所以把它们放在前面：支持提示缓存的提供商会重用不变的前缀。</li>
<li><strong>工具定义。</strong>每个可调用工具的名称、描述和 JSON schema。这些很容易被低估：连接几个 MCP 服务器，你就能在每次调用时发出几十个 schema。</li>
<li><strong>检索到的知识。</strong>为这一步获取的文档、工单、代码片段、数据库行。</li>
<li><strong>记忆。</strong>比会话更持久的事实和偏好：用户上周决定的内容，哪种方法已经失败。我们在 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic 的“做梦”文章之后的智能体记忆</a> 中介绍了存储方面。</li>
<li><strong>对话状态。</strong>用户的轮次、智能体自己的消息、工具调用和工具结果。这是每一轮都会增长的部分。</li>
<li><strong>草稿板。</strong>智能体的计划、待办事项列表和工作笔记，理想情况下作为一个它可以重写的记录保存，而不是分散在历史中。</li>
</ol>
<p>剩余空间用于模型的输出，包括任何推理令牌。千万不要计划把窗口填满到 100%。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">为什么长上下文会失败？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>长上下文会失败，因为模型不会平等地使用每个令牌，而且糟糕的令牌一旦进入窗口，就会持续影响后续步骤。五种命名的失败模式涵盖了大部分出错情况。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>五张卡片描述了上下文失败模式：context rot（准确性随输入增长而下降）、poisoning、distraction、confusion 和 clash，每种都配有示例和修复方法。</span>
  </span>

<em>图 3. Context rot 是长度带来的普遍影响；其他四种描述的是哪一种错误的 token 进入了上下文。</em></p>
<p><strong>Context rot（上下文退化）。</strong> 这个术语来自 Chroma 的技术报告 <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot：输入 token 数量增加如何影响 LLM 性能</em></a>（Hong、Troynikov、Huber；2025 年 7 月 14 日）。在 18 个模型中，随着输入长度增长，性能变得不那么可靠，即使在简单的检索任务上也是如此。干扰项让情况更糟；在 LongMemEval 上，每个模型在约 300 个 token 的聚焦提示词上的得分都高于约 113k 个 token 的完整提示词。一个更早的结果也指向同样的方向：模型在长输入的开头和结尾检索信息的效果优于中间部分（<a href="https://arxiv.org/abs/2307.03172">Liu 等人，《Lost in the Middle》，2023</a>）。想深入了解 context rot 发生的原因以及应对它的检索策略，请参阅 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">让 AI Agents 保持有据可依：防止 Context Rot 的上下文工程策略</a>。</p>
<p>另外四个名称来自 Drew Breunig 的博文 <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>长篇上下文如何失效</em></a>（2025 年 6 月 22 日）。该文将“poisoning”问题的提出归功于 DeepMind 的 Gemini 2.5 报告。</p>
<ul>
<li><strong>Context poisoning（上下文注入）。</strong> 幻觉或错误事实进入上下文并被反复引用。Gemini 2.5 Pokemon agent 在关于游戏状态的错误信息进入其笔记后，开始追求不可能实现的目标。</li>
<li><strong>Context distraction（上下文分心）。</strong> 历史记录变得过长，模型依赖它而非自身训练，不断重复过去的动作。Breunig 引用了超过约 100k 个 token 的 Gemini agent（轶事性证据），以及一项 Databricks 研究，其中 Llama 3.1 405b 的正确率在约 32k 个 token 左右开始下降。</li>
<li><strong>Context confusion（上下文混淆）。</strong> 多余的内容（通常是工具过多）会降低回答质量。在他引用的一项研究中，量化版 Llama 3.1 8b 在可用工具为 46 个时任务失败，而在 19 个工具时成功了。</li>
<li><strong>Context clash（上下文冲突）。</strong> 上下文的各个部分互相矛盾，典型的是早期错误的尝试紧挨着后来正确的信息。当 Microsoft 和 Salesforce 的研究人员将基准测试提示词拆分到多轮时，性能平均下降了 39%（<a href="https://arxiv.org/abs/2505.06120">Laban 等人，2025</a>）。</li>
</ul>
<p>把它们当作一套调试词汇：打开 trace，读取失败步骤的确切上下文，并说出你看到的是五种失败模式中的哪一种。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">行之有效的上下文工程技术<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>几乎每种技术都在做四件事之一：把上下文写出窗口、把它重新选回、压缩它，或把它隔离在单独的窗口中。这种分组来自 LangChain 的 <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>面向 Agents 的上下文工程</em></a>（2025 年 7 月 2 日）；Anthropic 的指南将同一组方法描述为 compaction（压缩）、note-taking（记笔记）、sub-agents（子代理）和 just-in-time retrieval（即时检索）。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>一张四列的技术方法图：写入（结构化笔记、记忆写入、工具输出卸载、规则文件），选择（即时加载、知识、工具、记忆与代码检索），压缩（压缩整合、工具结果清理、裁剪、输出过滤器），隔离（子代理、沙箱、状态字段、按租户隔离），以及每种方法所应对的故障模式。</span>
  </span>

<em>图 4. 按对上下文窗口的作用分组的技术。青绿色的项目是向量数据库工作负载。</em></p><h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">检索与即时加载 (select)</h3><p>在上下文中保留轻量级引用，例如文件路径、ID 或搜索查询，并且仅在智能体需要时加载内容。编程智能体通过 <code translate="no">grep</code> 和文件读取来实现这一点。对于无法通过确切名称寻址的任何内容（例如讨论“限流”但未使用你的搜索词的设计文档、三周前的记忆、200 个工具中正确的那个），你需要语义检索：对查询进行 embedding，搜索索引，并将排名靠前的几个结果放入上下文中。将稠密向量与 <a href="https://milvus.io/docs/full-text-search.md">BM25 全文搜索</a>相结合的混合检索既能捕捉释义，也能捕捉精确标识符。</p>
<p>检索也是解决困惑的主要方法。更少但更相关的分块胜过更多的分块。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">压缩与摘要生成 (compress)</h3><p>当历史记录接近阈值时，对其进行总结，并从该总结继续。Anthropic 建议从最轻量的形式开始：清除智能体已经处理过的旧工具结果。压缩是有损的，糟糕的摘要可能会污染后续的每一步，因此请逐字保留最近的轮次，明确保留决策和未解决的问题，并像测试其他任何内容一样，用轨迹测试你的摘要器提示词。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="压缩前后对比：在 75% 触发点时，窗口包含指令、知识、较早轮次的逐字长文本以及已使用的工具结果；清除已消耗的工具结果并总结较早轮次后，窗口包含决策和未决问题的简短摘要、已清除结果的引用、近期轮次的逐字内容和可用空间" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>压缩前后对比：在 75% 触发点时，窗口包含指令、知识、较早轮次的逐字长文本以及已使用的工具结果；清除已消耗的工具结果并总结较早轮次后，窗口包含决策和未决问题的简短摘要、已清除结果的引用、近期轮次的逐字内容和可用空间</span>
  </span>

<em>图 5. 压缩——先做最轻量的一步。高度仅作示意。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">子代理与隔离（isolate）</h3><p>将聚焦的任务交给拥有独立干净窗口的子代理，并让它只返回浓缩后的结果。Anthropic 报告称，使用数万 token 进行探索的子代理通常只向主代理返回 1,000 到 2,000 个 token。隔离是解决冲突的最强手段：失败的尝试会留在子代理的窗口中，永远不会到达主代理。代价是总 token 消耗更多，以及交接时可能丢失细节的风险。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="主代理向三个子代理发送聚焦任务（搜索代码库、阅读设计文档、复现故障）；每个子代理在自己的窗口中用数万 token 进行探索，并返回 1,000 到 2,000 个 token 的结果，因此死胡同永远不会进入主窗口" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>主代理向三个子代理发送聚焦任务（搜索代码库、阅读设计文档、复现故障）；每个子代理在自己的窗口中用数万 token 进行探索，并返回 1,000 到 2,000 个 token 的结果，因此死胡同永远不会进入主窗口</span>
  </span>

<em>图 6. 通过子代理实现隔离。</em></p><h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">通过检索选择工具（select）</h3><p>与其在每次调用时发送所有工具 Schema，不如为工具描述建立索引，并检索少数与当前请求匹配的工具。RAG-MCP 论文报告称，当完整工具列表位于提示词中时，工具选择准确率为 43.13%，而基线为 13.62%，同时提示词 token 减少了超过一半（<a href="https://arxiv.org/abs/2505.03275">Gan and Sun, May 2025</a>）。将语义匹配与硬性过滤结合：权限、租户、风险级别。下面的设计展示了具体做法。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">结构化笔记（写入）</h3><p>让智能体将计划和工作笔记保存在上下文窗口之外，并在需要时重新读取。笔记在压缩后仍然存在，草稿区变成智能体重写的小型记录，而不是不断增长的会话记录。对于需要跨会话保留的记忆，将持久事实写入带有溯源（谁、何时、来自哪个来源）的存储中，以便发现并移除错误的笔记。我们的<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">智能体记忆文章</a>展示了 Milvus 的相应设计：只追加事件日志和离线重建的精选 wiki。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">对症下药：匹配技术与故障</h3><table>
<thead>
<tr><th>轨迹中的症状</th><th>可能的故障模式</th><th>首选尝试方法</th></tr>
</thead>
<tbody>
<tr><td>选错工具，或根据相似名称幻觉出工具</td><td>混淆</td><td>检索 top-k 工具；收紧工具描述</td></tr>
<tr><td>智能体重复已尝试过的操作</td><td>分心</td><td>清除已消费的工具结果；提前压缩</td></tr>
<tr><td>智能体引用的“事实”来自其早期的错误</td><td>污染</td><td>在写入笔记或记忆前验证；从干净的摘要重新开始</td></tr>
<tr><td>最终答案混合了早期错误猜测和后期证据</td><td>冲突</td><td>剪除失败的尝试；将探索推给子智能体</td></tr>
<tr><td>会话变长后质量下降，无法归因于单个错误项</td><td>劣化</td><td>降低压缩阈值；检索更少但更好的块</td></tr>
</tbody>
</table><h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">如何在上下文窗口中规划 Token 预算<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>为每个组件设定明确的 Token 预算，在每次调用时对照预算进行衡量，并为输出和峰值预留余量。如果没有预算，不断增长的部分（工具结果和历史记录）会悄然挤占重要部分（指令和检索到的证据）的空间。</p><p>以下是一个针对 128K Token 窗口的示例。这些分配只是根据您自己的跟踪记录进行调整的起点，并非实测最优值。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>一个按比例绘制的 128K token 窗口堆叠条形图：指令 2K、工具定义 4K、检索知识 24K、记忆 3K、对话状态 16K、草稿区 3K、当前工具结果 20K、输出预留 16K 和 40K 余量，压缩触发点为 96K。</span>
  </span>

<em>图 7. 示例性 token 预算，按比例绘制。压缩触发点为窗口的 75%。</em></p><table>
<thead>
<tr><th>组件</th><th style="text-align:right">预算（tokens）</th><th style="text-align:right">占比</th><th>如何保持在预算内</th></tr>
</thead>
<tbody>
<tr><td>指令</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>简短的系统提示词；详细信息在按需加载的文件中</td></tr>
<tr><td>工具定义</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>检索前 k 个工具，而不是每个已连接的工具</td></tr>
<tr><td>检索到的知识</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>混合搜索，8-12 个重排序后的分块</td></tr>
<tr><td>记忆</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>按用户和时效性过滤，并去重</td></tr>
<tr><td>对话状态</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>滚动摘要加上最近几轮对话的逐字记录</td></tr>
<tr><td>草稿/计划</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>一个笔记记录，代理会重写它</td></tr>
<tr><td>当前工具结果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>截断大量输出；使用后清除</td></tr>
<tr><td>输出预留</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>，包括推理</td></tr>
<tr><td>缓冲空间</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>吸收峰值；在达到限制前触发压缩</td></tr>
<tr><td><strong>总计</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>使用你的提供商的令牌计数器进行统计，并在每次跟踪时记录各组件的数值，而不是进行估算。将阈值写成可执行的规则（“达到 75% 时压缩”、“最多检索 12 个分块”），而不是“保持上下文较小”。预留缓冲空间是有意为之：考虑到上下文衰减，空着最后 30% 比调试上下文填满时发生的问题更划算。我们尚未公布实测的组件级数值；请自行记录并根据这些数值调整分配。</p><h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">向量搜索在上下文工程中处于什么位置？<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量搜索是对任何无法按精确键查找的内容执行的“select”步骤。在 Agents 系统中，它会出现在四个位置，全部服务于上述预算中动态的、按步骤执行的部分。</p>
<table>
<thead>
<tr><th>用途</th><th>索引的内容</th><th>通常需要的过滤条件</th><th>备注</th></tr>
</thead>
<tbody>
<tr><td>工具检索</td><td>工具名称 + 描述</td><td>权限、风险等级、租户</td><td>工具数量超过几十个后收益最大</td></tr>
<tr><td>知识检索</td><td>文档、工单和 Wiki 分块</td><td>产品、版本、访问级别</td><td>稠密 + BM25 混合检索有助于处理精确标识符</td></tr>
<tr><td>记忆检索</td><td>事实、决策、情景摘要</td><td>用户 ID、时间范围</td><td>参见 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent 记忆文章</a></td></tr>
<tr><td>代码搜索</td><td>函数和文件分块</td><td>仓库、分支、路径</td><td>补充 <code translate="no">grep</code>，但不能取代它</td></tr>
</tbody>
</table>
<p>在这里，有两个属性比原始速度更重要。首先是<strong>过滤搜索</strong>：Agents 的检索几乎总是带有范围（当前用户、当前租户、只读工具），而 <a href="https://milvus.io/docs/filtered-search.md">Milvus 中的过滤搜索</a> 会将标量过滤器作为向量查询的一部分来应用。对于大规模场景下的按用户记忆，<a href="https://milvus.io/docs/use-partition-key.md">Partition Key</a> 和 <a href="https://milvus.io/docs/multi_tenancy.md">多租户策略</a> 可以将每个租户的数据相互隔离。其次是<strong>混合检索</strong>：Milvus 可以在一次请求中运行稠密和稀疏（BM25）搜索，并使用 RRF 等 Reranker 进行融合，如 <a href="https://milvus.io/docs/multi-vector-search.md">多向量混合搜索</a> 中所述。</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">如何在 Milvus 上构建 select 步骤<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>select 步骤是一个在每次模型调用之前运行的小型服务：它决定哪些工具、文档和记忆进入上下文窗口，并强制实施上述 token 预算。下面是一种以 Milvus 作为唯一存储来构建它的方式。这是一个参考设计，而非经过基准测试的系统。</p>
<h3 id="Architecture" class="common-anchor-header">架构</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>上下文组装器的架构：对于每个 agent 步骤，会从用户消息和当前计划步骤构建一个查询；组装器通过策略过滤器从 tool_registry Collection 中检索工具，通过混合搜索和关键词匹配从 knowledge_chunks Collection 中检索知识，并从 memory_wiki 和 memory_events Collections 中检索记忆；预算步骤将每个组件控制在其 token 限制以内，将稳定部分排在前面，然后将组装好的上下文发送给模型，同时记录每个组件的 token 数量</span>
  </span>

<em>图 8. 基于 Milvus 的上下文组装器。概念图。</em></p>
<p>对于每个步骤，组装器：</p><ol>
<li><strong>构建查询</strong>，基于用户的最新消息和 Agent 当前的规划步骤，而非整个历史记录。</li>
<li><strong>选择工具</strong>，从 <code translate="no">tool_registry</code> 中根据策略过滤。</li>
<li><strong>选择知识</strong>，从 <code translate="no">knowledge_chunks</code> 中按语义和精确标识符选取。</li>
<li><strong>选择记忆</strong>，从 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic 的《“Dreaming”随笔》之后的 Agent 记忆</a>所述的两个记忆 Collections 中选择：搜索 wiki 获取方向，grep 事件日志获取细节。</li>
<li><strong>应用预算</strong>：每个组件都被裁剪到其上限，稳定部分优先，以便前缀缓存生效，每个组件的 token 数量会随 trace 一起记录。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Schema</h3><p><code translate="no">tool_registry</code>，每个可调用工具一行：</p><table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR，主键</td><td>服务器加工具名称，因此重新注册服务器时会执行 upsert 而不是产生重复记录</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>该工具所属的 MCP server 或功能组</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR，启用 analyzer 和 match</td><td>名称加描述；作为 BM25 和关键词匹配的输入</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code> 的 embedding</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函数</a>生成</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 或 <code translate="no">write</code>；主要策略过滤器</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY of VARCHAR</td><td>哪些 Agent 角色或租户可以查看该工具</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>在不删除工具的情况下将其停用</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>完整定义在 prompt 中消耗的 token 数量，注册时只计算一次</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>提供给模型的完整工具定义</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>，每个文档、工单或代码分块对应一行：</p><table>
<thead>
<tr><th>字段</th><th>类型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR，主键</td><td>文档 ID 加分块位置</td></tr>
<tr><td><code translate="no">doc_id</code>、<code translate="no">source</code></td><td>VARCHAR</td><td>分块来源，用于引用和重新导入</td></tr>
<tr><td><code translate="no">product</code>、<code translate="no">version</code></td><td>VARCHAR</td><td>范围过滤；旧版本仍可搜索，但不在默认结果中</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>谁可以查看；每次查询都会过滤</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR，启用 analyzer 和 match</td><td>分块内容；作为 BM25 和关键词匹配的输入</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>向量</td><td>Embedding 和 BM25，用于混合搜索</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>在摄入时提取的错误码、工单号和符号名称，用于精确查找</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>分块消耗的 Token 数量，在摄入时统计</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>新鲜度，用于并列排序和过期内容检查</td></tr>
</tbody>
</table>
<p>两个字段承担了大部分工作。 <strong><code translate="no">token_count</code> 和 <code translate="no">token_cost</code></strong> 让组装器通过累加存储的数字来填满预算，而不必在每次调用时对候选内容进行分词。 <strong>策略字段</strong> （<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）将权限转换为 <a href="https://milvus.io/docs/filtered-search.md">过滤搜索</a>：一个诊断步骤，过滤条件为 <code translate="no">risk == "read"</code> 的步骤永远不会看到写入工具，无论其描述多么相似。对于许多租户，在租户字段上使用 <a href="https://milvus.io/docs/use-partition-key.md">Partition Key</a> 以及 <a href="https://milvus.io/docs/multi_tenancy.md">多租户策略</a> 可以将每个租户的数据隔离开来。</p>
<h3 id="Write-path" class="common-anchor-header">写入路径</h3><ul>
<li><strong>工具</strong>在 MCP 服务器连接或变更时写入。装配器会嵌入名称和描述，计算完整定义的 token 数量，并按 <code translate="no">tool_id</code> 执行 upsert。注册很少发生，因此这一操作成本很低。</li>
<li><strong>知识</strong>通过流水线摄取：分块、嵌入、计算 token 数量并插入。首次的大规模数据加载采用批量导入方式会更快（<a href="https://milvus.io/docs/integrate_with_spark.md">Spark 连接器</a>会写入 Parquet 并导入）；后续更新则是按 <code translate="no">chunk_id</code> 进行插入或 upsert。</li>
<li><strong>记忆</strong>由 agent 在工作时写入一个仅追加的事件日志，并在离线状态下进行整理。该设计在<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">记忆文章</a>中有详细说明。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">读取路径：每一步会发生什么</h3><ol>
<li><strong>工具。</strong>在 <code translate="no">tool_registry</code> 上运行混合搜索（稠密向量加 BM25，使用 RRF 融合），按 <code translate="no">enabled</code>、<code translate="no">risk</code> 和角色过滤。按顺序遍历结果并添加工具，同时保持 <code translate="no">token_cost</code> 的总和低于工具预算（上例中为 4,000 个 token）。始终包含一个小型 <code translate="no">search_tools</code> 元工具，以便智能体在顶部结果未命中时可以请求更多工具。</li>
<li><strong>知识。</strong>在 <code translate="no">knowledge_chunks</code> 上运行混合搜索，按产品、版本和访问级别过滤。当请求包含精确标识符（错误代码、函数名、工单号）时，还应运行字面量查找，以确保包含该标识符的文本块不会因改述后得分更高而丢失。单纯的 <a href="https://milvus.io/docs/keyword-match.md">关键字匹配</a> 本身是不够的：分析器可以将 <code translate="no">PAY-1042</code> 拆分为 <code translate="no">pay</code> 和 <code translate="no">1042</code>，并匹配其中任一 token。在摄取时将标识符提取到 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">Array 字段</a>中并对其进行过滤，或者对 NGRAM 索引的文本使用 <a href="https://milvus.io/docs/phrase-match.md">短语匹配</a>或 <code translate="no">LIKE</code> 模式。重排序，然后添加文本块，同时保持 <code translate="no">token_count</code> 的总和低于知识预算。</li>
<li><strong>记忆。</strong>在记忆 wiki 中搜索相关主题，然后在该页面引用的事件中 grep 事件日志，保持在记忆预算之内。</li>
<li><strong>组装。</strong>将指令和工具定义放在最前面，因为它们变化最少，然后是知识、记忆、对话状态和草稿区。在追踪中记录每个组件的 token 数量。</li>
<li><strong>必要时压缩。</strong>如果总数超过压缩触发阈值（示例中为窗口的 75%），先清除已消费的工具结果，然后总结较早的轮次。</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>填充 4,000 Token 工具预算的工作示例：混合搜索对只读工具进行排名，写入工具被过滤器移除，汇编器按排名顺序累加存储的 Token 成本，并在即将跨过 4,000 的工具之前停止，最终发送六个工具，总计 3,850 Tokens，外加一个 search_tools 元工具</span>
  </span>

<em>图 9. 根据存储的 Token 成本填充工具预算。示例数字。</em></p>
<p>同样的模式也适用于代码搜索：将函数和文件块建立索引，并以仓库、分支和路径作为过滤器，同时使用关键字匹配来匹配符号名称。对于结构化代码，符号索引和普通的 <code translate="no">grep</code> 仍然是最经济的第一步；语义搜索在大型或不熟悉的代码库中才真正发挥作用。我们整理的 <a href="https://milvus.io/blog/claude-code-context-management-tools.md">用于 Claude Code 上下文管理的开源工具</a> 对这两种方法进行了比较。</p>
<p><strong>为什么还要检索工具？</strong> 如果只有十几个工具，你完全可以全部发送。一旦连接的 MCP 服务器将你带到数十甚至数百个工具，这种模式就会带来回报——上面那些令人困惑的结果正是由此而来。我们还没有运行自己的工具选择基准测试，因此上面的 RAG-MCP 数据是衡量该效应规模的最佳公开参考。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">生产环境中的上下文工程检查清单<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>记录每次模型调用时组装出的完整上下文，并包含各组件的 Token 计数。</li>
<li>为每个组件设定预算；将其压缩到远低于窗口大小。</li>
<li>将稳定的内容放在最前面，以便前缀缓存生效。</li>
<li>按步骤检索工具、文档和记忆，并使用范围过滤器。</li>
<li>清除已消费的工具结果；将大型输出移出窗口并保留引用。</li>
<li>在写入笔记或记忆之前进行验证，并保留来源。</li>
<li>将嘈杂的探索交给子代理处理。</li>
<li>在修改提示词之前，先对失败进行分类（腐化、中毒、分心、混淆、冲突）。</li>
</ol>
<p>跨会话运行的代理还需要持久记忆，这既是一个存储问题，也是一个上下文问题。 <strong><a href="https://cloud.zilliz.com/signup">在 Zilliz Cloud 上构建选择步骤和代理记忆 — 免费套餐</a></strong>，或者在 Docker 中本地运行 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常见问题<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">简单来说，什么是上下文工程？</h3><p>上下文工程就是选择 AI 模型每次被调用时看到的内容。对于代理来说，这意味着挑选进入上下文窗口的指令、工具定义、检索到的文档、记忆、对话历史和笔记，并排除其他一切内容。目标是为模型提供足够的信息以使其下一步成功，而不会让它淹没在无关或矛盾的 Token 中。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">上下文工程正在取代提示工程吗？</h3><p>不。提示工程是上下文工程的一部分。你仍然需要清晰、结构良好的指令，但在代理系统中，指令通常只占 Token 的一小部分。上下文的大部分内容是工具定义、检索到的数据和历史记录，因此大多数质量问题都源于选择和保留了哪些内容，而这正是上下文工程所负责的部分。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">什么是上下文腐化？</h3><p>上下文退化指的是，当输入长度增长时，即使任务保持简单，LLM 的准确度也会下降。Chroma 在 2025 年 7 月的一份技术报告中创造了该术语，该报告测试了 18 个模型，发现较长的输入和干扰性内容会使性能变得更加不可靠。实际的教训是，发送更少但更相关的 token，而不是依赖庞大的上下文窗口。我们在 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">保持 AI Agents 接地</a> 中进行了更深入的探讨。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">我的 Agent 的上下文应该多大？</h3><p>按预算调整大小，而不是按模型的最大值。一个可行的起点是为每个组件（指令、工具、检索到的知识、记忆、历史、笔记、输出）分配明确的 token 限制，并在窗口的 70-80% 左右触发压缩，其余部分留作余量。然后，在追踪记录中测量每个组件的实际 token 数量，并据此调整。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">向量数据库如何帮助进行上下文工程？</h3><p>向量数据库处理的是“选择”这一步，针对那些无法通过精确键查找的内容。它会为当前步骤检索少量相关的工具、文档块、代码片段或记忆，并根据用户、租户或权限进行过滤，因此只有这些内容会到达模型。这使上下文的动态部分保持较小，从而解决上下文混淆和退化问题。</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">对于长任务，我应该使用子 Agents 还是压缩？</h3><p>当一个 Agent 的历史记录不断增长，但工作是单一任务线时，使用压缩；它能保持连续性，但会牺牲一些细节。当任务具有可分离的部分（例如搜索代码库或阅读大量文档）时，使用子 Agents，因为每个子 Agent 都会在一个干净的窗口中探索，并且只返回简短的结果。许多生产环境中的 Agents 会同时使用这两种方法。</p>
