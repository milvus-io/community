---
id: jev-vs-llms-in-agentic-search.md
title: Jev 對比 LLMs：代理式搜尋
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
  We tested Jev in DeepSearcher, MemSearch, and Vector Graph RAG to see where it
  improves decision latency and cost—and where dedicated rerankers and LLMs
  still win.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> 近來備受關注，我能理解原因。</p>
<p>大多數 LLM 是設計來生成文字。<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> 是 TypeSafe AI 首款 System One 模型，採取不同的做法。只要提供一些上下文和一個問題，它就會直接回傳一個決策：一個選擇、一個分數，或一個真假判斷。不需要生成冗長的回覆，這意味著這些決策可以更快、更便宜。</p>
<p>我首先想到的使用場景是 <strong>代理式搜尋</strong>。</p>
<p>搜尋代理程式隨時都在做決策。它們該繼續搜尋還是停下？哪些檢索到的記憶值得保留？應該追蹤哪些關係來找到答案？目前，許多這類決策都是由通用型 LLM 處理，儘管預期的輸出往往只是一個分數或一個是／否。</p>
<p>如果 Jev 也能做出同樣好的決策，而且更快、成本更低，就可能改變我們建構代理式搜尋管線的方式。</p>
<p>所以我決定實測看看。</p>
<p>我把 Jev 整合到我們三個開放原始碼專案——<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>、<a href="https://github.com/zilliztech/memsearch">MemSearch</a> 和 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>——並與它們檢索工作流程中原本使用的模型進行比較。</p>
<p>三項實驗涵蓋難度漸增的任務，從決定何時停止搜尋，到記憶重新排序，以及多跳檢索中的關係篩選。結果讓我更清楚看到 Jev 在哪些地方表現良好，以及哪些地方仍適合使用更專門或更強大的模型。</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev 與 LLM 的代理式搜尋：召回率相同，Jev 決策快 4 倍<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>2025 年，OpenAI 的 Deep Research 讓代理式搜尋受到大量關注：代理程式不再只是檢索一次資訊並立即產生答案，而是反覆搜尋，並利用已學到的內容來決定下一步。</p>
<p>我們圍繞這個想法建構並開源了 <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>，讓代理程式可以反覆搜尋私有資料來回答複雜問題。這個過程中有一個決策特別有趣：<strong>代理程式是否已蒐集到足夠證據，可以停止搜尋？</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>我們通常使用 LLM 來做這個判斷。但這個模型並不需要回答使用者的問題，它只需要查看目前的搜尋歷史，決定是否還需要另一輪檢索。</p>
<p>這看起來正是 Jev 的理想工作。</p>
<p>我使用了 DeepSearcher 評估資料中的 100 個多跳問題，並將 Jev 1.13.0 與我們現有工作流程中所使用的 DeepSeek Flash 服務進行比較。兩個模型都收到相同的記錄搜尋歷史，並針對相同的搜尋軌跡做出停止決策，最多七輪。</p>
<p>以下是我們的發現。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>檢索結果幾乎完全相同。兩個模型都達到 93.25% 的 Recall@5，而 Jev 所需的搜尋輪數也大致相同。</p>
<p>但 Jev 快得多。API 回應延遲中位數從 2.23 秒降至 0.55 秒——約<strong>改善了 4 倍</strong>。停止決策的估計成本也約<strong>降低了 7.5 倍</strong>。</p>
<p>這是相當划算的交易。</p>
<p>精確來說，這些數據衡量的是「停止決策」這個步驟，而非整個代理式搜尋管線。成本估算不包含檢索、中間答案生成，以及其他模型呼叫。Recall@5 衡量的也是證據檢索，而非最終答案的正確率。</p>
<p>而且，儘管兩個模型達到了相同的整體召回率，它們並非總是做出完全相同的停止決策。不過，就這個工作負載而言，Jev 以極低的決策延遲與成本，提供了相同的整體檢索品質。</p>
<p>我認為原因很直接。這個模型不需要生成解釋，也不需要針對開放式問題逐步推理。任務始終相同：根據目前為止蒐集到的證據，是否有足夠資訊可以回答？</p>
<p>一旦問題被如此框架化，系統就只需要一個結構化的決策。</p>
<p><strong>對於搜尋迴圈中這類狹義定義的決策，我會放心用 Jev 取代通用型 LLM。</strong></p>
<p>當然，決定何時停止搜尋相對簡單。我想知道，當判斷本身變得更具挑戰性時，Jev 是否還能表現得一樣好。</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev 與 LLM 的代理記憶重新排序：Jev 有幫助，但專門的重新排序器仍然勝出<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們先前曾在公開檢索基準上測試 Jev，發現它在面對專門的重新排序器時表現意外地好，有時甚至勝過它們。但公開基準不一定能反映在特定應用資料上實際發生的情況。</p>
<p>在第二個實驗中，我選擇了一個與一般文件檢索截然不同的工作負載：搜尋程式碼代理程式的記憶。</p>
<p>我們的開放原始碼專案 <a href="https://github.com/zilliztech/memsearch">MemSearch</a> 為 Claude Code 和 Codex 這類程式碼代理程式提供持久記憶。它將開發對話與累積的經驗儲存在 Markdown 檔案中，讓代理程式即使在工作階段結束後，仍能檢索相關上下文。</p>
<p>在這個測試中，我們使用了 MemSearch 既有的 2,172 個問題，涵蓋中文查詢及其英文翻譯。我們固定使用 BGE-M3 稠密嵌入進行初始候選檢索，並比較三種方法：未經重新排序的原始嵌入排序、Jev，以及 Voyage rerank-3。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev 明顯改善了結果。</p>
<p>它將 Recall@5 從 74.71% 提升到 79.41%，增加了 4.70 個百分點。因此，它不只是簡單地重現原始嵌入的排序，還能辨識出初始檢索排序不夠高的有用記憶。不過，Voyage rerank-3 表現仍然更好，達到了 81.87% 的 Recall@5。</p>
<p>在 MRR@10 方面，差距更明顯；Voyage 在將第一個相關結果置於頂端附近的能力上明顯更強。我們在中文和英文資料上都看到相同的整體模式。</p>
<p>讓我驚訝的是成本比較。就這個工作負載而言，Jev 的估計重新排序成本約為 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120（給 Voyage）。Jev 也沒有比較便宜。</p>
<p>我猜記憶重新排序所需的推理可能比表面上看起來更多。程式碼代理程式的記憶不只是獨立事實的集合，它往往包含一連串事件：一個錯誤、幾次嘗試修復、一個失敗的方法，最後是可行的解決方案。要正確排序這些記憶，模型可能需要理解這些事件之間的關聯。這超出了判斷兩段文字是否語意相似的能力範圍。</p>
<p>這個實驗並不能證明 Jev 落後的原因就是如此，但這是個合理的解釋。Jev 的設計目的是快速做出決策，而非生成延伸的推理過程；而有些排序任務可能確實會受益於額外的推理。</p>
<p>目前來說，<strong>針對這個特定的記憶搜尋工作負載，我仍會選擇 Voyage 這類專門的重新排序器。</strong>它提供了更好的檢索品質和更低的估計成本。</p>
<p>這個結果也提醒我，為什麼在實際應用資料上測試很重要。一個在公開基準上看起來很優秀的模型，一旦要排序你的應用程式真正使用的、混亂且高度依賴上下文資訊時，可能會有截然不同的表現。</p>
<p>下一個實驗更進一步考驗 Jev，進入一個理解證據之間關係是取得正確答案關鍵的檢索任務。</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev 與 LLM 的多跳圖形檢索：Jev 優於 GPT-4o-mini，但不如 GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們的第三個專案 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a> 結合了向量搜尋與實體關係。它不只是依賴個別檢索到的文件，還能追蹤實體之間的關聯，來回答需要多項資訊的問題。</p>
<p>在 Vector Graph RAG 中，原本是由一個通用型 LLM 處理這個關係排序與篩選步驟。這也是管線中較慢的部分之一。可能回傳許多候選關係；輸入會變長，模型必須逐一處理後才回傳它的選擇。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>所以我把那個步驟換成 Jev，並與 GPT-4o-mini 和 GPT-5-mini 進行比較。</p>
<p>我們分別從 MuSiQue 和 HotpotQA 各評估 500 個問題，在我們比較的各個模型間使用相同的候選關係與段落檢索設定。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev 在兩個資料集上都勝過 GPT-4o-mini。</p>
<p>在 HotpotQA 上，它達到 93.50% 的 Recall@5，只比 GPT-5-mini 落後一個百分點。對於一個以快速、結構化決策為設計核心的模型來說，這是相當不錯的成績。</p>
<p>但在 MuSiQue 上，差距擴大了。</p>
<p>Jev 達到 68.87%，而 GPT-5-mini 為 73.00%，差距為 4.13 個百分點。已發表的 HippoRAG 2 結果也更高，不過這些歷史數據來自不同的評測設定，並非直接的對決比較。</p>
<p>MuSiQue 的結果特別有意思。</p>
<p>在這種檢索類型中，你不能總是靠單獨看一個關係來判斷關聯性。候選項目可能只有在理解它與其他幾個事實之間的關聯後，才會變得有用。</p>
<p>生成式 LLM 在選擇要保留的內容之前，有更多彈性去處理這些依賴關係。Jev 不會生成這類中間推理。</p>
<p>這並不一定代表 Jev 無法處理複雜的判斷。但它確實顯示，<strong>當關係變得更複雜時，跨多項證據進行推理的能力，可能比單純的決策速度更重要。</strong></p>
<p>對於困難的多跳問題，我仍傾向選擇更強大的生成式模型。</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jev 能在成本與延遲方面彌補品質差距嗎？<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>不像第一個實驗那樣戲劇化。</p><p>我們估算關係篩選階段的 API 成本約為 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30（GPT-4o-mini），而 GPT-5-mini 則為 6–9 美元。</p>
<p>因此在這些假設下，Jev 明顯比 GPT-5-mini 便宜，但只比 GPT-4o-mini 稍微便宜一些。某些 HippoRAG 2 配置仍可能更便宜，主要因為它們的篩選提示詞簡短得多。</p>
<p><strong>Jev 在此的主要潛在優勢是延遲。</strong></p>
<p>在我們的延遲情境中，Jev 約需 1.2–4 秒，GPT-4o-mini 約需 4–10 秒，GPT-5-mini 則約需 10–30 秒。這些是示意性質的 API 回應時間估算，而非受控且實測的延遲基準，但它們說明了為什麼在回應時間很重要時，Jev 值得考慮。</p>
<p><strong>我會在這種工作負載下使用 Jev 嗎？視情況而定。</strong></p>
<p>如果我在困難的多跳問題上需要最佳檢索品質，我會保留較強的模型。如果我能接受證據召回率低幾個百分點，以換取更快的關係篩選，Jev 就值得測試。</p>
<p>我也會考慮另一種完全不同的做法：與其建立更複雜的關係篩選管線，不如使用迭代式代理搜尋，讓 Jev 負責停止決策。我們的第一個實驗顯示，這可能是個有前景的方向，不過我們需要另外的評估來比較完整的系統。</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">這些實驗讓我對 Jev 有了更多認識<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在這三個專案中測試過 Jev 之後，我更清楚它擅長什麼了。我不會把它當成 LLM 的通用替代品。它的表現很大程度取決於你要求它做哪一種決策。</p>
<p>對我來說，最強的使用情境是 <strong>高頻率、需要簡短且結構化輸出的語意決策</strong>。這涵蓋我們測試的搜尋停止決策，但我也看到它在查詢路由、資料篩選、品質評估、語意快取，以及依特定業務條件進行重排序等方面的潛力。工具選擇、Skill 呼叫和瀏覽器操作則是其他有趣的應用可能。</p>
<p>當然，這些應用仍然需要各自獨立的評估。</p>
<p>吸引人的地方在於，過去若要讓這些決策又快又便宜，往往需要各自獨立、針對特定任務的模型。有了 Jev，我們可以透過改變所提供的上下文和條件，在不同決策之間重複使用同一個模型。這可能大幅簡化 agent 架構。</p>
<p>同時，我們的 MemSearch 實驗提醒我們，通用決策模型不一定比專用模型更可取。如果專門的重排序器既更好又更便宜，就沒什麼理由更換它。</p>
<p><strong>我認為 Jev 最大的機會在於 agent 工作流程中，我們使用 LLM 純粹是因為需要語意判斷，而不是因為需要文字生成或延伸推理。</strong></p>
<p>這些決策在現代 agent 系統中頻繁發生。讓這些決策變得更快、更便宜，就能為真正需要強大生成式模型的昂貴推理騰出更多空間。</p>
<p>這就是我接下來會關注的方向。</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">程式碼、基準測試與延伸閱讀<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們已公開這項評估工作，方便任何人重現結果，或在自己的搜尋工作負載上試用 Jev。</p>
<p>你可以在 GitHub 上找到 <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">DeepSearcher 停止決策實驗</a>、<a href="https://github.com/zilliztech/memsearch/pull/758">MemSearch 重排序實作與評估</a>，以及 <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">Vector Graph RAG 關係重排序實驗</a>。</p>
<p>想進一步了解 Jev，可以參考 <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">TypeSafe AI 的介紹</a>和 <a href="https://docs.typesafe.ai/introduction">API 文件</a>。另外還有一個有趣的社群專案 <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>，正在嘗試將 Jev 用於瀏覽器 agent。</p>
<p>如果你正在建置代理式搜尋系統，我會建議從目前由生成式 LLM 處理的那些頻繁且定義明確的決策開始。衡量改用 Jev 之後會有哪些變化——不只是 API 延遲，還包括下游結果的品質。</p>
<p>你也許會和我們一樣發現，有些 LLM 呼叫根本不需要是 LLM 呼叫。</p>
