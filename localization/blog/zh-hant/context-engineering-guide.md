---
id: context-engineering-guide.md
title: 語境工程（Context Engineering）for AI Agents：實務指南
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
desc: 上下文工程解析：它與提示工程有何不同、代理上下文為何會失敗、Token 預算，以及如何在 Milvus 上建立選取步驟。
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>上下文工程是決定 LLM 在每次呼叫中看到哪些 token 的工作：指令、工具定義、檢索到的知識、記憶、對話狀態與筆記。提示工程調整單一指令的措辭；上下文工程則建構系統，在固定的 token 預算內，一步步組裝、修剪並重新整理其周遭的一切。</strong></p>
<p><em>最後更新：2026 年 11 月</em></p>
<p>執行 50 個步驟的代理會進行 50 次模型呼叫，每次的上下文都不同。許多代理失敗不是「模型不夠聰明」，而是「模型看到了錯誤的內容」：40 個它不需要的工具 schema、從步驟 3 就過時的錯誤、一份遺漏了最重要約束條件的摘要。本指南涵蓋代理上下文的組成、失敗方式、修復方法、實際的 token 預算範例，以及如何在 <a href="https://milvus.io/docs/quickstart.md">Milvus</a> 上建構選擇步驟：schema、寫入路徑與每步讀取路徑。</p>
<p><strong>重點摘要</strong></p>
<ul>
<li>上下文工程決定<em>模型看到什麼</em>；提示工程決定<em>單一指令如何措辭</em>。前者包含後者。</li>
<li>更長的上下文不是免費的。Chroma 在 18 個模型上測量到，隨著輸入增加，準確率下降，即使在簡單任務上也是如此（<a href="https://www.trychroma.com/research/context-rot">Chroma, 2025 年 7 月</a>）。</li>
<li>不良的上下文會以可命名的模式失敗：腐化（rot）、中毒（poisoning）、分心（distraction）、混淆（confusion）與衝突（clash）。每一種都有不同的修復方法。</li>
<li>大多數技術可分為四種操作：將上下文寫出、篩選回來、壓縮，或將其隔離在單獨的視窗中。</li>
<li>為每個元件設定 token 預算並保留餘裕。檢索（工具、文件、記憶、程式碼）是保持動態部分精簡的方法。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">什麼是上下文工程？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上下文工程是在推論時精心挑選 LLM 接收的完整 token 集合，以提高下一步成功的機率。Anthropic 將其描述為在推論期間「精心挑選並維護最佳 token 集合」的策略（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 2025 年 9 月 29 日</a>）。</p>
<p>這個術語在 2025 年 6 月開始廣為流傳。Shopify 執行長 Tobi Lütke <a href="https://x.com/tobi/status/1935533422589399127">寫道</a>，他偏好「上下文工程」勝過提示工程，因為它更能精確描述核心技能：為模型提供完成任務所需的一切，使任務合理可解。Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">一週後也表示同意</a>，將工業級 LLM 應用描述為在上下文視窗中填入適合下一步的資訊。</p>
<p>由於循環的緣故，上下文工程對代理的重要性高於聊天機器人：代理在每次工具呼叫時組裝上下文，而每次工具結果都會成為下一次呼叫的輸入。你允許進入的任何內容都會疊加累積。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>比較：提示工程調整單次呼叫（指令、模型、答案）；上下文工程在代理循環的每一步重建上下文，其中指令保持固定，工具、知識和記憶在每一步重新選擇，並且每個工具結果都加入下一步的狀態</span>
  </span>

<em>圖 1. 單一提示與每一步重建的上下文之比較。概念圖。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">上下文工程 vs 提示工程：有什麼不同？<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>提示工程最佳化指令文字。上下文工程最佳化整個輸入及產生輸入的系統。你仍然需要在上下文工程化的系統中撰寫良好的提示；只是不再期待提示承載它無法容納的資訊。</p>
<table>
<thead>
<tr><th></th><th>提示工程</th><th>上下文工程</th></tr>
</thead>
<tbody>
<tr><td>核心問題</td><td>我該如何措辭？</td><td>這一步應該讓模型看到什麼？</td></tr>
<tr><td>工作單位</td><td>單一提示或模板</td><td>多步驟執行中的每一次模型呼叫</td></tr>
<tr><td>主要輸入</td><td>指令、範例、輸出格式</td><td>指令 + 工具 + 檢索資料 + 記憶 + 歷史 + 筆記</td></tr>
<tr><td>典型失敗</td><td>模糊或規格不足的指令</td><td>缺少事實、無關的 token、過時或矛盾的狀態</td></tr>
<tr><td>使用的工具</td><td>提示模板、少樣本範例、評估</td><td>檢索、向量搜尋、摘要器、記憶儲存、子代理、token 計數器、追蹤</td></tr>
<tr><td>如何除錯</td><td>重寫並重新執行提示</td><td>在追蹤中檢查組裝好的上下文，然後修復建構它的管線</td></tr>
</tbody>
</table>
<p>經驗法則：如果任務可以用貼進單一提示的資訊來解決，提示工程就足夠了。一旦代理需要外部知識、跨回合的連續性，或超出舒適容納範圍的更多工具，瓶頸就會轉移到上下文。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">代理的上下文視窗包含哪些內容？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>代理的上下文視窗有六個部分，加上保留給輸出的空間。有些部分是靜態且很少變動；其餘則由你的程式碼在每一步組裝。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>代理上下文視窗的圖示：提示檔案、工具登錄、知識索引、記憶儲存、工作階段記錄和筆記儲存，提供視窗中六個堆疊區塊（指令、工具定義、檢索知識、記憶、對話狀態、暫存筆記），底部保留輸出空間。</span>
  </span>

<em>圖 2. 代理上下文的六個部分及其來源。青綠色的部分通常由向量索引提供。</em></p>
<ol>
<li><strong>指令。</strong>系統提示、角色、規則、輸出格式，以及像是 <code translate="no">AGENTS.md</code> 或 <code translate="no">CLAUDE.md</code> 的專案檔案。在整個工作階段中保持穩定，因此應放在最前面：支援提示快取的提供者會重複使用未變更的前綴。</li>
<li><strong>工具定義。</strong>每個可呼叫工具的名稱、描述和 JSON schema。這些很容易被低估：連接幾個 MCP 伺服器，你就可能在每次呼叫中送出數十個 schema。</li>
<li><strong>檢索到的知識。</strong>為此步驟取出的文件、工單、程式碼片段、資料庫列。</li>
<li><strong>記憶。</strong>比工作階段更長久的事實與偏好：使用者上週做了什麼決定、哪種方法已經失敗。我們在<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic《做夢》文章之後的代理記憶</a>中討論了儲存層面。</li>
<li><strong>對話狀態。</strong>使用者的輪次、代理自己的訊息、工具呼叫和工具結果。這是在每一輪中不斷增長的部分。</li>
<li><strong>暫存筆記。</strong>代理的計畫、待辦事項清單和工作筆記，理想狀態是保存在一個可供其重寫的記錄中，而不是散落於歷史記錄各處。</li>
</ol>
<p>剩餘的空間保留給模型的輸出，包括任何推理 token。永遠不要把視窗規劃填滿到 100%。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">為什麼長上下文會失敗？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>長上下文會失敗，是因為模型不會平等地使用每個 token，也因為壞 token 一旦進入視窗，就會持續影響後續步驟。五種可命名的失敗模式涵蓋了大部分問題。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>五張卡片描述上下文失敗模式：上下文腐化（準確度隨輸入增長而下降）、中毒、分心、混淆與衝突，每一種都有範例與修復方法。</span>
  </span>

<em>圖 3. 上下文腐化是長度的整體效應；其他四種則描述是哪一種壞 token 進入。</em></p>
<p><strong>上下文腐化（Context rot）。</strong>這個詞出自 Chroma 的技術報告<a href="https://www.trychroma.com/research/context-rot"><em>《上下文腐化：增加輸入 token 如何影響 LLM 效能》</em></a>（Hong, Troynikov, Huber；2025 年 7 月 14 日）。在 18 個模型上，隨著輸入長度增加，效能變得更不可靠，即使在簡單的檢索任務上也是如此。干擾項會讓情況更糟；在 LongMemEval 上，每個模型在使用約 300 個 token 的聚焦提示時，得分都高於使用約 113k 個 token 的完整提示。較早的結果也指向相同方向：模型對長輸入開頭和結尾資訊的檢索成效，優於中間部分（<a href="https://arxiv.org/abs/2307.03172">Liu 等人, "Lost in the Middle", 2023</a>）。若想更深入探討腐化發生的原因與對抗腐化的檢索策略，請參閱<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">《讓 AI 代理保持接地：以 Milvus 防止上下文腐化的上下文工程策略》</a>。</p>
<p>另外四個名稱來自 Drew Breunig 的文章<a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>《長上下文如何失敗》</em></a>（2025 年 6 月 22 日），該文將指出「中毒」現象歸功於 DeepMind Gemini 2.5 報告：</p>
<ul>
<li><strong>上下文中毒（Context poisoning）。</strong>幻覺或錯誤事實進入上下文後，被一再引用。Gemini 2.5 Pokemon 代理在關於遊戲狀態的錯誤資訊進入其筆記後，便開始追求不可能的目標。</li>
<li><strong>上下文分心（Context distraction）。</strong>歷史記錄變得太長，模型因而依賴它而非自己的訓練，重複過去的動作。Breunig 引用的是超過約 100k token 的 Gemini 代理（軼事性）以及一項 Databricks 研究，其中 Llama 3.1 405b 的正確率在約 32k token 時開始下降。</li>
<li><strong>上下文混淆（Context confusion）。</strong>多餘的內容（通常是太多工具）會降低回答品質。在他引用的一項研究中，量化版的 Llama 3.1 8b 在提供 46 個工具時無法完成任務，但在只有 19 個工具時卻成功了。</li>
<li><strong>上下文衝突（Context clash）。</strong>上下文各部分彼此矛盾，通常是早期的錯誤嘗試與後來的正確資訊並存。當 Microsoft 和 Salesforce 的研究人員將基準提示拆分到多個回合時，效能平均下降 39%（<a href="https://arxiv.org/abs/2505.06120">Laban 等人, 2025</a>）。</li>
</ul>
<p>將這些視為除錯詞彙：打開追蹤紀錄，閱讀失敗步驟的確切上下文，並指出你正在處理的是這五種中的哪一種。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">有效的上下文工程技術<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>幾乎每一種技術都在做以下四件事之一：將上下文寫出視窗、將其選回、壓縮它，或將其隔離在獨立的視窗中。這個分類來自 LangChain 的<a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>《代理的上下文工程》</em></a>（2025 年 7 月 2 日）；Anthropic 的指南則將同一組技巧描述為壓縮、筆記、子代理，以及即時檢索。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>一份四欄技術地圖：寫入（結構化筆記、記憶寫入、卸載的工具輸出、規則檔案）、選取（即時載入、知識、工具、記憶與程式碼檢索）、壓縮（壓縮、清除工具結果、截斷、輸出過濾）、隔離（子代理、沙盒、狀態欄位、每個租戶的範圍），以及各自對應的失敗模式。</span>
  </span>

<em>圖 4. 依它們對上下文視窗的作用方式分類的技術。淺藍色（teal）項目是向量資料庫的工作負載。</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">檢索與即時載入（選取類）</h3><p>在上下文裡保留輕量級的參考資料，例如檔案路徑、ID，或搜尋查詢，並只在代理需要時才載入內容。編寫程式碼的代理會透過 <code translate="no">grep</code> 和檔案讀取來做到這一點。對於任何無法用精確名稱定址的內容（例如一份討論「速率限制」卻未使用你搜尋詞的設計文件、三週前的記憶，或是 200 個工具中正確的那一個），你都需要語意檢索：對查詢進行嵌入、搜尋索引，然後將最相關的幾筆結果放入上下文。結合稠密向量與 <a href="https://milvus.io/docs/full-text-search.md">BM25 全文檢索</a> 的混合檢索，可以同時捕捉改寫的語意與精確的識別碼。</p>
<p>檢索也是解決混淆的主要方式。更少但更相關的區塊，勝過更多區塊。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">壓縮與摘要（壓縮類）</h3><p>當歷史接近某個門檻時，對其進行摘要，然後從摘要繼續。Anthropic 建議從最輕量的形式開始：清除代理已經處理過的舊工具結果。壓縮是有損的，糟糕的摘要可能污染之後的每一步，因此要原封不動地保留最近的幾輪對話，明確保留決策和未解問題，並像測試其他任何東西一樣，用軌跡紀錄來測試你的摘要提示詞。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>壓縮前後對比：在 75% 的觸發點，視窗中有指令、知識、冗長且逐字保留的舊對話，以及已經使用過的工具結果；在清除已使用的工具結果並摘要舊對話後，視窗中保留了關於決策和未解問題的簡短摘要、被清除結果的參考、最近幾輪對話的逐字內容，以及空白空間</span>
  </span>

<em>圖 5. 壓縮，先從最輕量的步驟開始。高度僅為示意。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">子代理與隔離（隔離類）</h3><p>將一個聚焦的任務交給擁有乾淨獨立視窗的子代理，並讓它只回傳濃縮後的結果。Anthropic 報告指出，使用數萬個 token 進行探索的子代理，通常只回傳 1,000 到 2,000 個 token 給主代理。隔離是解決衝突最強的方法：失敗的嘗試會留在子代理的視窗中，永遠不會進入主視窗。代價是總 token 數更高，以及在交接時遺失細節的風險。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>一個主代理將聚焦的任務交給三個子代理（搜尋程式碼庫、閱讀設計文件、重現失敗）；每個子代理在自己的視窗中以數萬個 token 進行探索，並回傳 1,000 到 2,000 個 token 的結果，因此死胡同永遠不會到達主視窗</span>
  </span>

<em>圖 6. 使用子代理進行隔離。</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">透過檢索進行工具選取（選取類）</h3><p>與其每次呼叫都傳送每個工具的模式（schema），不如索引工具描述，並檢索與目前請求相符的少數幾個。RAG-MCP 論文報告，當完整工具清單放在提示中時，工具選取的準確率為 43.13%，而基準為 13.62%，同時提示 token 減少了超過一半（<a href="https://arxiv.org/abs/2505.03275">Gan 和 Sun，2025 年 5 月</a>）。將語意匹配與硬性過濾器結合：權限、租戶、風險等級。下面的設計展示了做法。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">結構化筆記（寫入類）</h3><p>讓代理將它的計畫和工作筆記保留在視窗之外，並在需要時重新讀取。筆記在壓縮後依然存在，而暫存區變成代理會重寫的小型記錄，而不是不斷增長的完整紀錄。對於必須跨工作階段持久保存的記憶，請將持久的事實寫入帶有來源（誰、何時、來自哪個來源）的儲存體中，這樣一來，錯誤的筆記就能被找到並移除。我們的<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">代理記憶文章</a>展示了一個 Milvus 設計來實現這點：一個只能附加的事件日誌，以及一個離線重建的策展 wiki。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">將技術與失敗模式對應</h3><table>
<thead>
<tr><th>軌跡中的症狀</th><th>可能的失敗模式</th><th>首先要嘗試的做法</th></tr>
</thead>
<tbody>
<tr><td>選錯工具，或因相似名稱而幻覺出一個工具</td><td>混淆</td><td>檢索前 k 個工具；收緊工具描述</td></tr>
<tr><td>代理重複它已經嘗試過的動作</td><td>分心</td><td>清除已使用的工具結果；提早壓縮</td></tr>
<tr><td>代理引用了一個來自它先前錯誤的「事實」</td><td>污染</td><td>在寫入筆記或記憶前進行驗證；從乾淨的摘要重新開始</td></tr>
<tr><td>最終答案混雜了早期的錯誤猜測與後來的證據</td><td>衝突</td><td>修剪失敗的嘗試；將探索推給子代理</td></tr>
<tr><td>工作階段變長時品質下降，且沒有單一明顯的壞項目</td><td>衰化</td><td>調低壓縮觸發門檻；檢索更少但更好的區塊</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">如何為上下文視窗配置 token 預算<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>為每個元件設定明確的 token 預算，每次呼叫時都比對預算，並保留餘裕給輸出和突發峰值。如果沒有預算，那些會增長的部份（工具結果和歷史）會悄悄排擠掉重要的部份（指令和檢索到的證據）。</p>
<p>以下是以 128K-token 視窗為例的實際範例。這些配置是讓你可根據自己的軌跡來調整的起點，並非實測的最佳數值。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>一個按比例繪製的 128K-token 視窗堆疊長條圖：指令 2K、工具定義 4K、檢索到的知識 24K、記憶 3K、對話狀態 16K、暫存區 3K、目前的工具結果 20K、輸出保留區 16K，以及 40K 的餘裕，並在 96K 時觸發壓縮。</span>
  </span>

<em>圖 7. 示意性 token 預算，按比例繪製。壓縮在視窗的 75% 時觸發。</em></p>
<table>
<thead>
<tr><th>元件</th><th style="text-align:right">預算（tokens）</th><th style="text-align:right">佔比</th><th>如何保持在預算內</th></tr>
</thead>
<tbody>
<tr><td>指令</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>簡短的系統提示；細節放在按需載入的檔案中</td></tr>
<tr><td>工具定義</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>檢索前 k 個工具，而非所有已連線的工具</td></tr>
<tr><td>檢索到的知識</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>混合檢索，8-12 個重新排序的區塊</td></tr>
<tr><td>記憶</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>依使用者與時間近新過濾，並去重</td></tr>
<tr><td>對話狀態</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>滾動式摘要加上最近幾輪對話的逐字內容</td></tr>
<tr><td>暫存區 / 計畫</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>單一筆記記錄，代理會重寫它</td></tr>
<tr><td>目前的工具結果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>截斷大型輸出；使用後清除</td></tr>
<tr><td>輸出保留區</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>，包括推理</td></tr>
<tr><td>餘裕</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>吸收突發峰值；壓縮在到達上限前觸發</td></tr>
<tr><td><strong>總計</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>請使用你的供應商的 token 計數器來計算，並隨每次軌跡記錄每個元件的數值，而不是用估計的。將門檻寫成可執行的規則（「在 75% 時壓縮」、「最多 12 個檢索到的區塊」），而不是寫成「讓上下文保持精簡」。保留餘裕是有意的：考量到上下文衰化，最後 30% 保持空白，比除錯它塞滿時會發生什麼事更省成本。我們尚未發布實測的各元件數值；請記錄你自己的數值，並據此調整配置。</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">向量搜尋在上下文工程中扮演什麼角色？<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量搜尋是針對那些無法用精確鍵查詢之物件的「選取」步驟。在代理系統中，它出現在四個地方，全部都是為了上述預算中動態的、每一步的部分服務。</p>
<table>
<thead>
<tr><th>用途</th><th>索引了什麼</th><th>你通常需要的過濾器</th><th>備註</th></tr>
</thead>
<tbody>
<tr><td>工具檢索</td><td>工具名稱 + 描述</td><td>權限、風險等級、租戶</td><td>一旦工具數量超過數十個，這是最顯著的效益</td></tr>
<tr><td>知識檢索</td><td>文件、工單和 wiki 區塊</td><td>產品、版本、存取等級</td><td>混合稠密向量 + BM25 有助於精確識別碼</td></tr>
<tr><td>記憶檢索</td><td>事實、決策、事件摘要</td><td>使用者 ID、時間範圍</td><td>請參閱<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">代理記憶文章</a></td></tr>
<tr><td>程式碼搜尋</td><td>函式與檔案區塊</td><td>儲存庫、分支、路徑</td><td>輔助 <code translate="no">grep</code>，而不是取代它</td></tr>
</tbody>
</table>
<p>在這裡，有兩項特性比原始速度更重要。首先，<strong>過濾搜尋</strong>：代理的檢索幾乎總是帶有範圍（這個使用者、這個租戶、唯讀工具），而 Milvus 的<a href="https://milvus.io/docs/filtered-search.md">過濾搜尋</a>會將純量過濾器作為向量查詢的一部分套用。對於大規模的每使用者記憶，<a href="https://milvus.io/docs/use-partition-key.md">分區鍵</a>和<a href="https://milvus.io/docs/multi_tenancy.md">多租戶策略</a>能讓每個租戶的資料保持隔離。其次，<strong>混合檢索</strong>：Milvus 可以在單一請求中執行稠密向量與稀疏（BM25）搜尋，並用像是 RRF 的重新排序器將它們融合，如 <a href="https://milvus.io/docs/multi-vector-search.md">多向量混合搜尋</a>所述。</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">如何在 Milvus 上建置選擇步驟<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>選擇步驟是在每次模型呼叫前執行的小型服務：它決定哪些工具、文件與記憶進入視窗，並執行上述的 token 預算。以下是以 Milvus 作為唯一儲存來建置它的一種方式。這是參考設計，而非經過基準測試的系統。</p>
<h3 id="Architecture" class="common-anchor-header">架構</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="上下文組裝器的架構：針對每個代理步驟，從使用者訊息與目前計劃步驟建立查詢；組裝器從 tool_registry 集合以政策過濾器檢索工具，從 knowledge_chunks 集合以混合搜尋與關鍵字比對檢索知識，並從 memory_wiki 與 memory_events 集合檢索記憶；預算步驟讓每個元件維持在其 token 上限內，將穩定部分排在前面，並將組裝後的上下文傳送給模型，同時記錄每個元件的 token 計數" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>上下文組裝器的架構：針對每個代理步驟，從使用者訊息與目前計劃步驟建立查詢；組裝器從 tool_registry 集合以政策過濾器檢索工具，從 knowledge_chunks 集合以混合搜尋與關鍵字比對檢索知識，並從 memory_wiki 與 memory_events 集合檢索記憶；預算步驟讓每個元件維持在其 token 上限內，將穩定部分排在前面，並將組裝後的上下文傳送給模型，同時記錄每個元件的 token 計數</span>
  </span>

<em>圖 8：Milvus 上的上下文組裝器。概念示意。</em></p>
<p>對於每個步驟，組裝器：</p>
<ol>
<li><strong>建立查詢</strong>：從使用者的最新訊息與代理的目前計劃步驟建立，而非從整個歷史。</li>
<li><strong>選取工具</strong>：從 <code translate="no">tool_registry</code> 選取，並依政策過濾。</li>
<li><strong>選取知識</strong>：從 <code translate="no">knowledge_chunks</code> 選取，依語意與精確識別碼。</li>
<li><strong>選取記憶</strong>：從 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic’s “Dreaming” Essay</a> 中描述的兩個記憶集合選取：搜尋 wiki 以取得方向，grep 事件日誌以取得細節。</li>
<li><strong>套用預算</strong>：每個元件被截斷至其上限，穩定部分優先，以便前綴快取生效，並以追蹤記錄每個元件的 token 計數。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">結構</h3><p><code translate="no">tool_registry</code>，每個可呼叫的工具一列：</p>
<table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, 主鍵</td><td>伺服器加上工具名稱，因此重新註冊伺服器時會 upsert 而非重複</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>工具所屬的 MCP 伺服器或函式群組</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, 啟用分析器與比對</td><td>名稱加上描述；BM25 與關鍵字比對的輸入</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code> 的嵌入向量</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函式</a>產生</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 或 <code translate="no">write</code>；主要的政策過濾器</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>VARCHAR 陣列</td><td>哪些代理角色或租戶可以看見此工具</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>關閉工具而不刪除它</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>完整定義在提示中花費的 token 數，於註冊時計算一次</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>交給模型的完整工具定義</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>，每個文件、票證或程式碼區塊一列：</p>
<table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, 主鍵</td><td>文件 ID 加上區塊位置</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>區塊的來源，用於引用與重新擷取</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>範圍過濾器；舊版本仍可搜尋，但不在預設結果中</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>誰可以看見它；每次查詢都會過濾</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 啟用分析器與比對</td><td>區塊內容；BM25 與關鍵字比對的輸入</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vectors</td><td>用於混合搜尋的嵌入向量與 BM25</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHAR 陣列</td><td>在攝入時擷取的錯誤代碼、票號與符號名稱，用於精確查詢</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>區塊花費的 token 數，於攝入時計算</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>新舊程度，用於平手決斷與過時內容檢查</td></tr>
</tbody>
</table>
<p>兩個欄位承擔了大部分工作。<strong><code translate="no">token_count</code> 與 <code translate="no">token_cost</code></strong> 讓組裝器透過加總已儲存的數字來填滿預算，而不是在每次呼叫時對候選項目進行 tokenize。<strong>政策欄位</strong>（<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）將權限轉為<a href="https://milvus.io/docs/filtered-search.md">過濾搜尋</a>：過濾 <code translate="no">risk == "read"</code> 的診斷步驟永遠不會看到寫入工具，即使其描述多麼相似。對於多租戶，租戶欄位上的<a href="https://milvus.io/docs/use-partition-key.md">分割鍵</a>以及<a href="https://milvus.io/docs/multi_tenancy.md">多租戶策略</a>可將各租戶的資料分開。</p>
<h3 id="Write-path" class="common-anchor-header">寫入路徑</h3><ul>
<li><strong>工具</strong>會在 MCP 伺服器連線或變更時寫入。組裝器將名稱與描述嵌入，計算完整定義的 token 數，並以 <code translate="no">tool_id</code> 進行 upsert。註冊很少發生，因此成本低廉。</li>
<li><strong>知識</strong>透過管道攝入：切分、嵌入、計算 token、插入。大型首次載入可藉由大量匯入（<a href="https://milvus.io/docs/integrate_with_spark.md">Spark connector</a> 寫入 Parquet 並匯入）更快完成；後續更新則是以 <code translate="no">chunk_id</code> 進行插入或 upsert。</li>
<li><strong>記憶</strong>由代理在運作時寫入僅追加（append-only）的事件日誌，並離線整理。該設計在<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">記憶文章</a>中有所涵蓋。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">讀取路徑：每個步驟發生什麼事</h3><ol>
<li><strong>工具。</strong>對 <code translate="no">tool_registry</code> 執行<a href="https://milvus.io/docs/multi-vector-search.md">混合搜尋</a>（dense 加上 BM25，以 RRF 融合），並以 <code translate="no">enabled</code>、<code translate="no">risk</code> 和 role 過濾。依序走訪結果並加入工具，同時 <code translate="no">token_cost</code> 的總和維持在工具預算內（上例為 4,000 token）。永遠包含一個小型 <code translate="no">search_tools</code> 元工具，以便當頂部結果遺漏時，代理可以要求更多工具。</li>
<li><strong>知識。</strong>對 <code translate="no">knowledge_chunks</code> 執行混合搜尋，並以 product、version 和 access level 過濾。當請求包含精確識別碼（錯誤代碼、函式名稱、票號）時，也執行字面查詢，如此包含該識別碼的區塊就不會因語意改寫而分數較高而遺失。僅靠<a href="https://milvus.io/docs/keyword-match.md">關鍵字比對</a>還不夠：分析器可能將 <code translate="no">PAY-1042</code> 拆分為 <code translate="no">pay</code> 和 <code translate="no">1042</code>，並比對任一 token。在攝入時將識別碼擷取到 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">陣列欄位</a>並對其過濾，或使用<a href="https://milvus.io/docs/phrase-match.md">片語比對</a>或在 NGRAM 索引的文字上使用 <code translate="no">LIKE</code> 模式。重新排序，然後加入區塊，同時 <code translate="no">token_count</code> 的總和維持在知識預算內。</li>
<li><strong>記憶。</strong>在記憶 wiki 中搜尋相關主題，然後在該頁面引用的事件內 grep 事件日誌，並維持在記憶預算內。</li>
<li><strong>組裝。</strong>先放置指令與工具定義，因為它們變動最少，然後依序是知識、記憶、對話狀態與草稿區。以追蹤記錄每個元件的 token 計數。</li>
<li><strong>視需要壓縮。</strong>如果總量超過壓縮觸發值（範例中為視窗的 75%），先清除已消耗的工具結果，然後摘要較舊的回合。</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="填滿 4,000 token 工具預算的實際範例：混合搜尋對唯讀工具排序，寫入工具被過濾器移除，組裝器依序加入已儲存的 token 成本，並在會超過 4,000 的工具前停止，送出六個工具共 3,850 token，加上一個 search_tools 元工具" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>填滿 4,000 token 工具預算的實際範例：混合搜尋對唯讀工具排序，寫入工具被過濾器移除，組裝器依序加入已儲存的 token 成本，並在會超過 4,000 的工具前停止，送出六個工具共 3,850 token，加上一個 search_tools 元工具</span>
  </span>

<em>圖 9：從已儲存的 token 成本填滿工具預算。示意數字。</em></p>
<p>同樣的模式涵蓋程式碼搜尋：以 repo、branch 和 path 作為過濾器來索引函式與檔案區塊，並對符號名稱使用關鍵字比對。對於結構化程式碼，符號索引與純 grep 仍然是最便宜的第一步；語意搜尋在大型或不熟悉的儲存庫中才發揮價值。我們對<a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code 上下文管理開源工具</a>的整理比較了這兩種方法。</p>
<p><strong>為何要檢索工具？</strong>若只有十幾個工具，你可以全部送出。一旦連線的 MCP 伺服器讓你進入數十或數百個工具，這個模式就有回報，而上述的混淆結果正是來自這裡。我們尚未執行自己的工具選擇基準測試，因此上述的 RAG-MCP 數字是效果大小的最佳公開參考。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">生產環境中上下文工程的檢查清單<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>為每次模型呼叫記錄組裝後的上下文，並包含每個元件的 token 計數。</li>
<li>為每個元件設定預算；在遠低於視窗大小時進行壓縮。</li>
<li>將穩定內容放在前面，以便前綴快取生效。</li>
<li>依步驟檢索工具、文件與記憶，並帶有範圍過濾器。</li>
<li>清除已消耗的工具結果；將大型輸出移出視窗並保留參考。</li>
<li>在寫入筆記或記憶前進行驗證，並保留來源。</li>
<li>將噪音較多的探索推給子代理。</li>
<li>在變更提示前，先分類失敗類型（腐化、中毒、分心、混淆、衝突）。</li>
</ol>
<p>跨工作階段執行的代理也需要持久記憶，這既是儲存問題，也是上下文問題。<strong><a href="https://cloud.zilliz.com/signup">在 Zilliz Cloud 上建置選擇步驟與代理記憶——免費方案</a></strong>，或在本機 Docker 中執行 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常見問題<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">簡單來說，什麼是上下文工程？</h3><p>情境工程（Context engineering）是在每次呼叫 AI 模型時，決定要讓模型看見哪些內容。對代理系統（agent）而言，這意味著要挑選進入情境視窗（context window）的指令、工具定義、檢索到的文件、記憶、對話歷史與備註，並將其他一切排除在外。目標是提供模型足夠的資訊，讓下一步能順利成功，同時避免用無關或相互矛盾的 token 淹沒模型。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">情境工程是否正在取代提示工程（prompt engineering）？</h3><p>不是。提示工程是情境工程的一部分。你仍然需要清晰、結構良好的指令，但在代理系統中，指令通常只佔 token 的一小部分。情境的大多數內容是工具定義、檢索到的資料與歷史記錄，因此大多數的品質問題來自於選取了什麼、保留了什麼，而這正是情境工程的核心工作。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">什麼是情境腐化（context rot）？</h3><p>情境腐化是指當輸入長度增加時，大型語言模型（LLM）的準確度下降，即使任務本身保持簡單也會發生。Chroma 在 2025 年 7 月的技術報告中首創了這個詞彙，該報告測試了 18 個模型，發現輸入越長、夾雜干擾內容越多，效能就越不可靠。實際的教訓是：應傳送更少、更相關的 token，而不是依賴巨大的情境視窗。我們在<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">《讓 AI 代理保持根基穩固》</a>一文中有更深入的探討。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">我的代理情境應該多大？</h3><p>應根據預算來決定大小，而不是根據模型的上限。一個可行的起點是為每個元件（指令、工具、檢索到的知識、記憶、歷史、備註、輸出）分配明確的 token 限制，並在視窗使用率達 70-80% 時觸發壓縮（compaction），其餘保留作為緩衝空間。然後在追蹤記錄中量測每個元件的實際 token 數，並據此調整。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">向量資料庫如何協助情境工程？</h3><p>向量資料庫負責處理無法以精確鍵值查詢的內容的「篩選」步驟。它會為當前步驟檢索少數相關的工具、文件片段、程式碼片段或記憶，並依使用者、租戶或權限進行過濾，因此只有這些內容會送達模型。這能讓情境中的動態部分保持精簡，從而應對情境混淆（context confusion）與情境腐化的問題。</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">在處理長時間任務時，應該使用子代理（sub-agents）還是壓縮（compaction）？</h3><p>當單一代理的歷史不斷增長、但工作內容屬於單一脈絡時，應使用壓縮；它能在犧牲部分細節的情況下延續連續性。當任務具有可拆分的部分時，例如搜尋程式碼庫或閱讀大量文件，則應使用子代理，因為每個子代理會在乾淨的視窗中探索，並只回傳簡短的結果。許多正式環境中的代理系統兩者並用。</p>
