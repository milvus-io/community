---
id: jev-vs-llms-in-agentic-search.md
title: Jev 与 LLMs 在智能体搜索中的对比
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  我们在 DeepSearcher、MemSearch 和 Vector Graph RAG 中测试了
  Jev，以了解它在哪些方面改善了决策延迟和成本，以及专门的 rerankers 和 LLMs 仍然胜出的地方。
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> 最近备受关注，我能理解其中的原因。</p>
<p>大多数 LLM 都设计用于生成文本。<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> 是 TypeSafe AI 推出的第一款 System One 模型，采用了不同的思路。只要给它一些上下文和一个问题，它就会直接返回一个决策：一个选择、一个分数，或一个真/假判断。无需生成长篇回复，这意味着这些决策可以更快、更便宜。</p>
<p>我首先想到的用例是<strong>智能体搜索</strong>。</p>
<p>搜索智能体需要不断做决策。它们应该继续搜索还是停下来？哪些检索到的记忆值得保留？要找到答案，应该沿着哪些关系继续追踪？如今，这些决策很多都由通用 LLM 处理，尽管预期的输出往往只是一个分数或一个“是/否”。</p>
<p>如果 Jev 能在做出同样出色的决策的同时，速度更快、成本更低，它就可能改变我们构建智能体搜索流水线的方式。</p>
<p>所以我决定对它进行测试。</p>
<p>我把 Jev 集成到了我们的三个开源项目中——<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>、<a href="https://github.com/zilliztech/memsearch">MemSearch</a> 和 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>——并将其与这些项目检索流程中已在使用的模型进行了比较。</p>
<p>这三个实验覆盖了难度递增的任务，从决定何时停止搜索，到对记忆进行重排序，再到多跳检索中的关系过滤。结果让我更清楚地看到，Jev 在哪些场景表现出色，以及在哪些场景使用更专门或更强大的模型仍然更有意义。</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev 与 LLM 在智能体搜索中的对比：召回率相同，Jev 的决策速度快 4 倍<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>2025 年，OpenAI 的 Deep Research 让智能体搜索备受关注：智能体不再是只检索一次信息并立即给出答案，而是通过迭代搜索，利用已学到的信息来决定下一步做什么。</p>
<p>我们围绕这一想法构建并开源了 <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>，让智能体能够迭代搜索私有数据来回答复杂问题。这个过程中有一个决策特别有趣：<strong>智能体是否已经收集到足够证据，可以停止搜索？</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>我们通常使用 LLM 来做这个判断。但模型并不是被要求回答用户的问题，它只需要查看当前的搜索历史，决定是否还需要再进行一轮检索。</p>
<p>这看起来像是 Jev 的理想任务。</p>
<p>我使用了来自 DeepSearcher 评估数据的 100 个多跳问题，并将 Jev 1.13.0 与我们现有工作流中使用的 DeepSeek Flash 服务进行了比较。两个模型都接收到相同的记录搜索历史，并在相同的搜索轨迹上做出停止决策，最多进行七轮。</p>
<p>以下是我们的发现。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>检索结果几乎完全相同。两个模型都达到了 93.25% 的 Recall@5，Jev 所需的搜索轮数也大致相同。</p>
<p>但 Jev 快得多。API 响应延迟中位数从 2.23 秒下降到 0.55 秒——大约 <strong>提升了 4 倍</strong>。停止决策的预估成本也 <strong>降低了约 7.5 倍</strong>。</p>
<p>这是一个相当划算的交易。</p>
<p>准确来说，这些衡量的是停止决策这一步，而不是整个智能体搜索流水线。成本估算不包括检索、中间答案生成和其他模型调用。Recall@5 衡量的也是证据召回，而不是最终答案的准确率。</p>
<p>另外，虽然两个模型在总体召回率上相同，但它们并不总是做出相同的停止决策。不过，对于这个工作负载，Jev 以远低于后者的决策延迟和成本，实现了相同的总体检索质量。</p>
<p>我认为原因很简单。模型不需要生成解释，也不需要在开放式问题中推理。任务始终相同：给定目前收集到的证据，信息是否足够回答问题？</p>
<p>一旦问题以这种方式设定，系统就只需要一个结构化决策。</p>
<p>**对于搜索循环中这类范围明确的决策，我会很愿意用 Jev 替换通用 LLM。**</p>
<p>当然，决定何时停止搜索相对简单。我想看看，当判断本身变得更具挑战性时，Jev 是否也能表现得同样出色。</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev 与 LLM 在智能体记忆重排序中的对比：Jev 有帮助，但专用 Reranker 仍然更胜一筹<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们之前曾在公开检索基准上测试 Jev，发现它在与专用 Reranker 的对比中表现出了惊人的水平，有时甚至能超越它们。但公开基准并不总能反映在专门、特定应用数据上的实际表现。</p>
<p>在第二个实验中，我选择了一个与普通文档检索截然不同的工作负载：搜索编码智能体的记忆。</p>
<p>我们的开源项目 <a href="https://github.com/zilliztech/memsearch">MemSearch</a> 为 Claude Code、Codex 等编码智能体提供持久记忆。它把开发对话和积累的经验存储在 Markdown 文件中，让智能体即使在会话结束后也能检索到相关上下文。</p>
<p>在这项测试中，我们使用了 MemSearch 现有的 2,172 个问题，涵盖中文查询及其英文翻译。我们使用 BGE-M3 稠密 Embeddings 固定初始候选检索，并比较了三种方法：不做重排序的原始 Embedding 排序、Jev，以及 Voyage rerank-3。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev 明显改善了结果。</p>
<p>它将 Recall@5 从 74.71% 提升到 79.41%，提高了 4.70 个百分点。因此，它不仅仅是复现了原始的 Embedding 排序。它能识别出初始检索没有排得足够靠前的有用记忆。但 Voyage rerank-3 的表现仍然更好，达到了 81.87% 的 Recall@5。</p>
<p>在 MRR@10 上，差距更加明显。Voyage 在将第一个相关结果排到接近顶部的位置上明显更胜一筹。我们在中文和英文中都看到了同样的总体模式。</p>
<p>让我惊讶的是成本对比。对于这个工作负载，Jev 的预估重排序成本约为 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120（Voyage）。Jev 也并不更便宜。</p>
<p>我的猜测是，记忆重排序所要求的推理，可能比它表面上看起来的要多。编码智能体的记忆并不只是一堆独立的事实。它往往包含一系列事件：一个错误、几次尝试性的修复、一种失败的方法，以及最终可行的解决方案。要正确排序这些记忆，模型可能需要理解这些事件之间如何关联。这已经超出了判断两段文本是否语义相似的范畴。</p>
<p>这个实验并不能证明这就是 Jev 落后的原因，但这是一种合理的解释。Jev 的设计目标是快速决策，而不是生成扩展的推理过程，而某些排序任务可能会从额外的推理中受益。</p>
<p>就目前而言，**对于这种特定的记忆搜索工作负载，我仍然会选择像 Voyage 这样的专用 Reranker。** 它为我们带来了更好的检索质量和更低的预估成本。</p>
<p>这个结果也让我再次认识到，为什么在真实应用数据上测试很重要。一个在公开基准上表现出色的模型，一旦开始排序你的应用真正使用的那些杂乱且高度上下文相关的信息，可能会有截然不同的表现。</p>
<p>下一个实验把 Jev 推向了更深的层次，进入了一个检索任务：理解证据之间的关系是得出正确答案的核心。</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev 与 LLM 在多跳图检索中的对比：Jev 优于 GPT-4o-mini，但不及 GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们的第三个项目 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a> 将向量搜索与实体关系结合在一起。它不是只依赖单独检索到的文档，而是可以沿着实体之间的连接，回答那些需要多条信息的问题。</p>
<p>在 Vector Graph RAG 中，这个关系排序和过滤步骤最初由通用 LLM 处理。这也是流水线中较慢的部分之一。可能返回大量候选关系；输入可能变得很长，模型需要在返回选择之前逐一处理它们。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>于是我用 Jev 替换了这个步骤，并与 GPT-4o-mini 和 GPT-5-mini 进行了对比测试。</p>
<p>我们分别从 MuSiQue 和 HotpotQA 中评估了 500 个问题，在比较的模型中使用了相同的候选关系和段落检索设置。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev 在两个数据集上都优于 GPT-4o-mini。</p>
<p>在 HotpotQA 上，Jev 达到了 93.50% 的 Recall@5，仅比 GPT-5-mini 低一个百分点。对于一个围绕快速、结构化决策而设计的模型来说，这是一个相当不错的结果。</p>
<p>但在 MuSiQue 上，差距拉大了。</p>
<p>Jev 达到了 68.87%，而 GPT-5-mini 为 73.00%，相差 4.13 个百分点。已发表的 HippoRAG 2 结果也更高，不过这些历史数据来自不同的评估配置，并不是直接的正面比较。</p>
<p>MuSiQue 的结果尤其令人感兴趣。</p>
<p>在这类检索中，你并不能总是通过孤立地查看某个关系来判断其相关性。一个候选关系可能只有在理解了它与其他多个事实之间的关联之后才会变得有用。</p>
<p>生成式 LLM 在选择保留什么之前，有更大的灵活性来处理这些依赖关系。Jev 不会生成那种中间推理。</p>
<p>这并不一定意味着 Jev 无法处理复杂的判断。但它确实表明，**随着关系变得更加复杂，跨多条证据进行推理的能力可能比原始的决策速度更重要。**</p>
<p>对于困难的多跳问题，我仍然倾向于使用更强大的生成式模型。</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jev 能在成本和延迟上弥补质量差距吗？<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>没有像第一个实验那样显著。</p><p>我们估算关系过滤阶段的 API 成本约为 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>每</mi><mi></mi><mi></mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>次查询</mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi>的</mi><mi></mi><mi></mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>而</mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">每</span><span class="mord mathnormal" style="margin-right:0.02778em;"></span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">次查询</span><span class="mord mathnormal"></span><span class="mord mathnormal" style="margin-right:0.02778em;"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal" style="margin-right:0.10764em;">的</span><span class="mord mathnormal" style="margin-right:0.02778em;"></span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">而</span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span></span></span></span>3.30（GPT-4o-mini）和 6–9 美元（GPT-5-mini）。</p>
<p>因此，在这些假设下，Jev 比 GPT-5-mini 便宜得多，但只比 GPT-4o-mini 略便宜一些。某些 HippoRAG 2 配置的成本仍可能更低，这主要是因为它们的过滤提示词要短得多。</p>
<p><strong>Jev 在此的主要潜在优势是延迟。</strong></p>
<p>我们的延迟场景估算 Jev 为 1.2–4 秒，而 GPT-4o-mini 为 4–10 秒，GPT-5-mini 为 10–30 秒。这些只是说明性的 API 响应估算，而非受控条件下测得的延迟基准，但它们说明了为什么在响应时间至关重要时，Jev 值得考虑。</p>
<p><strong>我会在这种工作负载下使用 Jev 吗？视情况而定。</strong></p>
<p>如果我在困难的多跳问题上需要最佳的检索质量，我会保留更强的模型。如果我能接受证据召回率下降几个百分点，以换取更快的关系选择，Jev 就值得一试。</p>
<p>我还会考虑一种完全不同的方法：不构建更复杂的关系过滤流水线，而是使用迭代式智能体搜索，让 Jev 负责停止决策。我们的第一个实验表明这可能是一个很有前景的方向，不过我们需要单独进行一次评估来比较完整系统。</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">这些实验让我对 Jev 有了哪些认识<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在这三个项目中测试过 Jev 之后，我对它的优势有了更清晰的认识。我不会把它当作 LLM 的通用替代方案。它的性能在很大程度上取决于你要求它做出的决策类型。</p>
<p>对我来说，最强的用例是<strong>输出简短、结构化结果的高频语义决策</strong>。这包括我们测试过的搜索停止决策，但我也看到它在查询路由、数据过滤、质量评估、语义缓存以及基于特定业务标准进行重排序方面的潜力。Tool 选择、Skill 调用和浏览器操作也是其他值得关注的潜在方向。</p>
<p>当然，这些应用仍然需要各自的评估。</p>
<p>吸引人之处在于，过去如果我们想让这些决策又快又便宜，往往需要为不同任务专门准备不同的模型。而有了 Jev，我们可以通过改变提供的上下文和标准，在不同决策之间复用同一个模型。这有望大幅简化智能体架构。</p>
<p>与此同时，我们的 MemSearch 实验提醒我们，通用决策模型并不一定优于专用模型。如果专用的 reranker 既更好又更便宜，那就几乎没有理由替换它。</p>
<p><strong>我认为 Jev 最大的机会在于智能体工作流中那些我们之所以使用 LLM、仅仅是因为需要语义判断，而不是因为需要文本生成或长程推理的部分。</strong></p>
<p>在现代智能体系统中，这类决策无处不在。让它们变得更快、更便宜，可以为那些真正需要强大生成式模型的昂贵推理留出更多空间。</p>
<p>这就是我接下来要探索的方向。</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">代码、基准测试与延伸阅读<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们已公开相关评估工作，任何人都可以复现结果，或在自己的搜索工作负载上尝试 Jev。</p>
<p>你可以在 GitHub 上找到<a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">DeepSearcher 停止决策实验</a>、<a href="https://github.com/zilliztech/memsearch/pull/758">MemSearch 重排序实现与评估</a>以及<a href="https://github.com/zilliztech/vector-graph-rag/pull/48">Vector Graph RAG 关系重排序实验</a>。</p>
<p>关于 Jev 的更多背景信息，请参阅<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">TypeSafe AI 的官方介绍</a>和<a href="https://docs.typesafe.ai/introduction">API 文档</a>。此外，还有一个有趣的社区项目<a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>，正在尝试将 Jev 用于浏览器智能体。</p>
<p>如果你正在构建智能体搜索系统，我建议从目前由生成式 LLM 处理的一个频繁出现且定义明确的决策开始。衡量将其换成 Jev 后会发生什么变化——不仅是 API 延迟，还包括下游结果的质量。</p>
<p>你可能会像我们一样发现，其中一些 LLM 调用根本不需要是 LLM 调用。</p>
