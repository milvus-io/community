---
id: context-engineering-guide.md
title: AI 代理的上下文工程：實用指南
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
desc: >-
  情境工程（Context Engineering）解析：它與提示工程（Prompt
  Engineering）有何不同、為何代理（Agent）情境會失效、Token 預算（Token Budget），以及如何在 Milvus
  上建構選擇（Select）步驟。
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>上下文工程是決定 LLM 在每次呼叫中看到哪些 token 的工作：指令、工具定義、檢索到的知識、記憶、對話狀態與備註。提示工程調整單一指令的措辭；上下文工程則建構系統，在固定的 token 預算內，一步步地組裝、修剪並重新整理圍繞該指令的一切。</strong></p>
<p><em>最後更新：2026 年 11 月</em></p>
<p>一個執行 50 個步驟的代理會進行 50 次模型呼叫，每次的上下文都不同。許多代理失敗並非「模型不夠聰明」，而是「模型看到了錯誤的內容」：40 個它不需要的工具 schema、來自第 3 步的過時錯誤、一份遺漏了唯一重要限制條件的摘要。本指南涵蓋代理上下文的組成、其失敗方式、修復方法、一個實際演練的 token 預算，以及如何在 <a href="https://milvus.io/docs/quickstart.md">Milvus</a> 上建構選取步驟：schema、寫入路徑與逐步讀取路徑。</p>
<p><strong>重點整理</strong></p>
<ul>
<li>上下文工程決定<em>模型看到什麼</em>；提示工程決定<em>單一指令如何措辭</em>。前者包含後者。</li>
<li>更長的上下文並非沒有代價。Chroma 量測到隨著輸入增長，18 個模型即使在簡單任務上準確度也會下降（<a href="https://www.trychroma.com/research/context-rot">Chroma，2025 年 7 月</a>）。</li>
<li>不良上下文以具名的方式失敗：腐化（rot）、中毒（poisoning）、分心（distraction）、混淆（confusion）與衝突（clash）。每一種都有不同的修復方式。</li>
<li>大多數技術可歸為四種動作：將上下文寫出、重新選入、壓縮它，或將它隔離在獨立視窗中。</li>
<li>為每個元件設定 token 預算並保留餘裕。檢索（工具、文件、記憶、程式碼）是讓動態部分保持精簡的方法。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">什麼是上下文工程？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上下文工程是在推論時策劃 LLM 收到的完整 token 集合，以使下一步更可能成功的實務。Anthropic 將其描述為在推論期間「策劃並維持最佳 token 集合」的策略（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic，2025 年 9 月 29 日</a>）。</p><p>這個術語在 2025 年 6 月開始流傳。Shopify 執行長 Tobi Lütke <a href="https://x.com/tobi/status/1935533422589399127">撰文表示</a>，他偏好用「上下文工程」（context engineering）而非「提示工程」（prompt engineering），因為前者更精準地命名了這項核心技能：為模型提供完成任務所需的一切，讓任務有合理機會被解決。Andrej Karpathy 一週後<a href="https://x.com/karpathy/status/1937902205765607626">也表示認同</a>，他將工業級 LLM 應用描述為：在上下文視窗中填入下一步所需的恰到好處的資訊。</p>
<p>這對代理（agent）而言比對聊天機器人更為重要，原因在於迴圈：代理在每次工具呼叫時組裝上下文，而每次的工具結果又會成為下一次呼叫的輸入。任何你容許進入的內容都會不斷累積。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="比較：提示工程調整單次呼叫（指令、模型、答案）；上下文工程則在代理迴圈的每一步重新建構上下文，其中指令保持固定，工具、知識與記憶在每一步重新選取，每個工具結果都會加入下一步的狀態" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>比較：提示工程調整單次呼叫（指令、模型、答案）；上下文工程則在代理迴圈的每一步重新建構上下文，其中指令保持固定，工具、知識與記憶在每一步重新選取，每個工具結果都會加入下一步的狀態</span>
  </span>

<em>圖 1. 單一提示對比在每一步重新建構的上下文。概念示意。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">上下文工程與提示工程：兩者有何不同？<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>提示工程最佳化指令文字。上下文工程最佳化整個輸入，以及產生該輸入的系統。在上下文工程化的系統中，你仍然需要撰寫良好的提示；只是不再期望提示能承載它無法容納的資訊。</p><table>
<thead>
<tr><th></th><th>提示工程</th><th>上下文工程</th></tr>
</thead>
<tbody>
<tr><td>核心問題</td><td>我該如何措辭？</td><td>這個步驟應該讓模型看到什麼？</td></tr>
<tr><td>工作單位</td><td>單一提示或範本</td><td>多步驟執行中的每一次模型呼叫</td></tr>
<tr><td>主要輸入</td><td>指令、範例、輸出格式</td><td>指令 + 工具 + 檢索資料 + 記憶 + 歷史紀錄 + 筆記</td></tr>
<tr><td>典型失敗</td><td>模糊或規格不足的指令</td><td>遺漏的事實、無關的 token、過時或矛盾的狀態</td></tr>
<tr><td>使用的工具</td><td>提示範本、少樣本範例、評估</td><td>檢索、向量搜尋、摘要器、記憶儲存、子代理、token 計數器、追蹤紀錄</td></tr>
<tr><td>如何除錯</td><td>重寫並重新執行提示</td><td>在追蹤紀錄中檢查組裝好的上下文，然後修復建構它的管線</td></tr>
</tbody>
</table>
<p>一個經驗法則：如果任務可以透過貼進單一提示的資訊來解決，那麼提示工程就足夠了。一旦代理需要外部知識、跨回合的連續性，或是所需工具超出能舒適容納的範圍，瓶頸就會轉移到上下文。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">代理的上下文視窗中包含哪些內容？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>代理的上下文視窗有六個組成部分，另外還保留給答案的空間。有些部分屬於靜態、很少變動；其餘部分則由你的程式在每個步驟組裝。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>代理上下文視窗示意圖：提示檔案、工具登錄檔、知識索引、記憶儲存、工作階段日誌和筆記儲存，餵入視窗中六個堆疊區塊（指令、工具定義、檢索知識、記憶、對話狀態、草稿區），底部保留輸出空間。</span>
  </span>

<em>圖 2. 代理上下文的六個組成部分及其各自來源。青綠色的部分通常由向量索引提供。</em></p>
<ol>
<li><strong>指令。</strong>系統提示、角色、規則、輸出格式，以及像是 <code translate="no">AGENTS.md</code> 或 <code translate="no">CLAUDE.md</code> 的專案檔案。在整個工作階段中保持穩定，因此把它們放在最前面：支援提示快取的供應商會重複使用未變更的前綴。</li>
<li><strong>工具定義。</strong>每個可呼叫工具的名稱、描述和 JSON schema。這些很容易被低估：只要連上幾個 MCP 伺服器，每次呼叫就可能送出數十個 schema。</li>
<li><strong>檢索知識。</strong>為此步驟擷取的文件、工單、程式碼片段、資料庫資料列。</li>
<li><strong>記憶。</strong>比工作階段更長久的事實和偏好：使用者上週做了什麼決定、哪個方法已經失敗。我們在 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic's “Dreaming” Essay</a> 一文中涵蓋了儲存端的部分。</li>
<li><strong>對話狀態。</strong>使用者的回合、代理自己的訊息、工具呼叫和工具結果。這是每次回合都會成長的部分。</li>
<li><strong>草稿區。</strong>代理的計畫、待辦清單和工作筆記，理想上保存為一筆它可以重寫的記錄，而不是散落在歷史紀錄中。</li>
</ol>
<p>剩餘的空間是留給模型的輸出，包括任何推理 token。永遠不要計畫把視窗填滿到 100%。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">為什麼長上下文會失敗？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>長上下文之所以會失敗，是因為模型不會平等地使用每個 token，也因為不良的 token 一旦進入視窗，就會持續影響後續步驟。五個具名的失敗模式涵蓋了大部分出錯的情況。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>五張卡片描述上下文失效模式：上下文腐化（準確度隨輸入增長而下降）、中毒、分心、混淆與衝突，每種都附有範例與修正方式。</span>
  </span>

<em>圖 3. 上下文腐化是長度造成的普遍效應；另外四種則描述是哪一類壞 token 混了進來。</em></p>
<p><strong>上下文腐化。</strong> 這個詞源自 Chroma 的技術報告 <a href="https://www.trychroma.com/research/context-rot"><em>上下文腐化：增加輸入 token 如何影響 LLM 效能</em></a>（Hong、Troynikov、Huber；2025 年 7 月 14 日）。在 18 個模型中，效能隨著輸入長度增長而變得更不可靠，即使在簡單的檢索任務上也是如此。干擾項會讓情況更糟；在 LongMemEval 上，每個模型在以約 300 個 token 組成的聚焦提示詞上的得分，都高於約 113k 個 token 的完整提示詞。較早的結果也指向相同方向：模型對長輸入開頭與結尾的資訊，檢索效果優於中間部分（<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>）。想更深入了解腐化發生的原因以及對抗腐化的檢索策略，請見 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">讓 AI Agent 保持接地：防止上下文腐化的上下文工程策略</a>。</p>
<p>另外四個名稱來自 Drew Breunig 的文章 <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>長上下文如何失效</em></a>（2025 年 6 月 22 日），該文將「中毒」一詞歸功於 DeepMind Gemini 2.5 報告的點名：</p>
<ul>
<li><strong>上下文中毒。</strong> 幻覺或錯誤的事實進入上下文後，會被一再引用。Gemini 2.5 的 Pokemon agent 在關於遊戲狀態的錯誤資訊進入其筆記後，便開始追求不可能達成的目標。</li>
<li><strong>上下文分心。</strong> 歷史紀錄變得太長，模型便傾向依賴歷史紀錄而非自身訓練，重複過去的行動。Breunig 引用超過約 100k 個 token 的 Gemini agent（軼事性觀察），以及一項 Databricks 研究，其中 Llama 3.1 405b 的正確性在約 32k 個 token 時開始下降。</li>
<li><strong>上下文混淆。</strong> 多餘的內容（通常是太多工具）會降低回答品質。在他引用的一項研究中，量化版 Llama 3.1 8b 在有 46 個工具可用時無法完成任務，但在有 19 個工具時成功。</li>
<li><strong>上下文衝突。</strong> 上下文的各部分彼此矛盾，典型情況是早期的錯誤嘗試與後來的正確資訊並存。當 Microsoft 與 Salesforce 的研究人員將基準提示詞拆分到多輪對話中，效能平均下降了 39%（<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>）。</li>
</ul>
<p>請把這些視為除錯用的詞彙：開啟追蹤紀錄，讀取失敗步驟的確切上下文，然後指出你看到的是這五者中的哪一種。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">有效的上下文工程技術<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>幾乎每種技術都不外乎四種做法之一：把上下文寫出視窗、將它篩選回視窗、壓縮它，或將它隔離在另一個視窗中。這個分組來自 LangChain 的 <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Agent 的上下文工程</em></a>（2025 年 7 月 2 日）；Anthropic 的指南則把同一組技術描述為壓縮、筆記、子 agent，以及即時檢索。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>一張四欄的技術對照圖：寫入（結構化筆記、記憶寫入、卸載的工具輸出、規則檔案）、選取（即時載入、知識、工具、記憶與程式碼檢索）、壓縮（壓縮整理、清除工具結果、修剪、輸出過濾）、隔離（子代理、沙盒、狀態欄位、每個租戶的範圍），並列出各方法所解決的失敗模式。</span>
  </span>

<em>圖 4. 依其對上下文視窗的作用方式分組的技術。青色項目為向量資料庫工作負載。</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">檢索與即時載入（選取）</h3><p>在上下文視窗中保留輕量級的參照，例如檔案路徑、ID 或搜尋查詢，並且只在代理需要時載入內容。程式碼代理會透過 <code translate="no">grep</code> 和讀取檔案來做到這點。對於任何無法以精確名稱定址的內容（一份討論「速率限制」但未使用你的搜尋詞的設計文件、三個星期前的記憶、200 個工具中正確的那一個），你需要語意檢索：將查詢嵌入、搜尋索引，並將前幾筆結果放入上下文。結合稠密向量與 <a href="https://milvus.io/docs/full-text-search.md">BM25 全文檢索</a>的混合檢索，可以同時捕捉改寫的語句和精確的識別碼。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">壓縮與摘要（壓縮）</h3><p>當歷史記錄接近閾值時，將它摘要起來，並從摘要繼續。Anthropic 建議從最輕量的形式開始：清除代理已經處理過的舊工具結果。壓縮是有損的，不好的摘要可能會毒化後續的每一步，因此請保留最近的對話輪次原文、明確保留決策與待解決問題，並像測試其他任何東西一樣，用軌跡測試你的摘要提示詞。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>壓縮前後對比：在 75% 觸發點時，視窗容納指令、知識、較舊的完整逐字輪次和已使用的工具結果；清除已消耗的工具結果並摘要較舊輪次後，視窗容納決策與待解決問題的簡短摘要、已清除結果的參照、最近的逐字輪次，以及空閒空間。</span>
  </span>

<em>圖 5. 壓縮，最輕量的步驟優先。高度僅供示意。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">子代理與隔離（隔離）</h3><p>將一個聚焦的任務交給一個擁有自己乾淨視窗的子代理，並讓它只回傳濃縮後的結果。Anthropic 報告指出，以數萬個 token 探索的子代理，通常會回傳 1,000 至 2,000 個 token 給主代理。隔離是解決衝突最強力的方法：失敗的嘗試會留在子代理的視窗中，永遠不會到達主視窗。代價是總 token 數增加，以及在交接時可能遺失細節的風險。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>一個主代理將聚焦的任務分派給三個子代理（搜尋程式碼庫、閱讀設計文件、重現失敗）；每個子代理在自己的視窗中以數萬個 token 探索，並回傳 1,000 至 2,000 個 token 的結果，因此死路永遠不會到達主視窗。</span>
  </span>

<em>圖 6. 使用子代理的隔離。</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">透過檢索選擇工具（選取）</h3><p>與其每次呼叫都傳送所有工具結構描述，不如為工具描述建立索引，並檢索少數與目前請求相符的工具。RAG-MCP 論文報告指出，當完整工具清單放在提示詞中時，工具選擇準確率為 43.13%，對比基準值 13.62%，同時將提示詞 token 削減超過一半（<a href="https://arxiv.org/abs/2505.03275">Gan 和 Sun，2025 年 5 月</a>）。將語意比對與硬性篩選結合：權限、租戶、風險等級。下方的設計說明了具體做法。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">結構化筆記（寫入）</h3><p>讓代理程式將其計畫和工作筆記保存在視窗之外，並在需要時重新讀取。筆記在壓縮後仍會保留，暫存區變成代理程式會重寫的小型記錄，而非不斷增長的逐字稿。對於必須跨工作階段持續存在的記憶，請將持久的事實寫入帶有來源資訊（誰、何時、來自哪個來源）的存放區，以便找到並移除錯誤的筆記。我們的<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">代理程式記憶文章</a>展示了 Milvus 的此類設計：僅附加的事件日誌，以及離線重建的策展知識庫。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">將技術對應到失敗模式</h3><table>
<thead>
<tr><th>追蹤紀錄中的症狀</th><th>可能的失敗模式</th><th>首先嘗試的事項</th></tr>
</thead>
<tbody>
<tr><td>選錯工具，或因名稱相似而幻覺出工具</td><td>混淆</td><td>檢索前 k 個工具；收緊工具描述</td></tr>
<tr><td>代理程式重複它已嘗試過的動作</td><td>分心</td><td>清除已使用的工具結果；提早壓縮</td></tr>
<tr><td>代理程式引用了源自其自身先前錯誤的「事實」</td><td>污染</td><td>在寫入筆記或記憶前先驗證；從乾淨的摘要重新開始</td></tr>
<tr><td>最終答案混雜了早期的錯誤猜測與後續的證據</td><td>衝突</td><td>修剪失敗的嘗試；將探索推到子代理程式</td></tr>
<tr><td>工作階段變長時品質下降，但沒有任何單一明顯的錯誤項目</td><td>腐化</td><td>降低壓縮門檻；檢索更少但更好的區塊</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">如何在上下文視窗中分配 token 預算<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>為每個元件設定明確的 token 預算，在每次呼叫時據此衡量，並為輸出和突發情況保留餘裕空間。沒有預算時，會增長的部份（工具結果和歷史紀錄）會悄悄地排擠掉重要的部份（指令和檢索到的證據）。</p>
<p>以下是一個 128K token 視窗的實作範例。這些分配是根據您自己的追蹤紀錄進行調整的起點，而非量測出的最佳值。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>128K token 視窗的等比例堆疊長條圖：指令 2K、工具定義 4K、檢索知識 24K、記憶 3K、對話狀態 16K、暫存區 3K、目前工具結果 20K、輸出保留 16K 與 40K 餘裕空間，並在 96K 觸發壓縮。</span>
  </span>

<em>圖 7. 說明性的 token 預算，按比例繪製。壓縮在視窗的 75% 時觸發。</em></p><table>
<thead>
<tr><th>元件</th><th style="text-align:right">預算（tokens）</th><th style="text-align:right">佔比</th><th>如何維持在預算內</th></tr>
</thead>
<tbody>
<tr><td>指令</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>精簡的系統提示；詳細內容放在檔案中，按需載入</td></tr>
<tr><td>工具定義</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>擷取 Top-k 的工具，而非每個已連接的工具</td></tr>
<tr><td>檢索到的知識</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>混合搜尋，8-12 個重新排序的區塊</td></tr>
<tr><td>記憶</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>依使用者和時間近度篩選，並去除重複</td></tr>
<tr><td>對話狀態</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>滾動摘要加上最後幾輪的逐字內容</td></tr>
<tr><td>暫存區／計畫</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>一個記事記錄，代理程式會重寫</td></tr>
<tr><td>目前工具結果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>截斷大型輸出；使用後清除</td></tr>
<tr><td>輸出保留區</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>，包含推理</td></tr>
<tr><td>餘裕空間</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>吸收峰值；壓縮在達到上限前觸發</td></tr>
<tr><td><strong>總計</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>請使用你的供應商的 token 計數器來計算，並在每次追蹤中記錄各元件的數字，而非用估算的。將門檻寫成可執行的規則（例如「在 75% 時壓縮」、「最多擷取 12 個區塊」），而不是「保持上下文小一點」。預留空間是刻意的：考量到上下文會劣化，最後 30% 保持空白，比事後除錯填滿時的問題更便宜。我們尚未公佈實測的各元件數字；請記錄你自己的數據，並據此調整配置。</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">向量搜尋在上下文工程中扮演什麼角色？<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>向量搜尋是「選取」的步驟，適用於任何無法以精確鍵值查詢的內容。在代理程式系統中，它出現在四個地方，而這些地方都服務於上述預算中動態、逐步的部分。</p>
<table>
<thead>
<tr><th>用途</th><th>索引的內容</th><th>通常需要的篩選條件</th><th>備註</th></tr>
</thead>
<tbody>
<tr><td>工具擷取</td><td>工具名稱＋描述</td><td>權限、風險等級、租戶</td><td>一旦工具超過數十個，效益最大</td></tr>
<tr><td>知識擷取</td><td>文件、工單和 Wiki 區塊</td><td>產品、版本、存取層級</td><td>混合稠密向量＋BM25 有助於精確識別</td></tr>
<tr><td>記憶擷取</td><td>事實、決策、事件摘要</td><td>使用者 ID、時間範圍</td><td>參見<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">代理程式記憶文章</a></td></tr>
<tr><td>程式碼搜尋</td><td>函式和檔案區塊</td><td>儲存庫、分支、路徑</td><td>補充 <code translate="no">grep</code> 的功能，而非取代</td></tr>
</tbody>
</table>
<p>在這裡，有兩個特性比原始速度更重要。第一，<strong>篩選搜尋</strong>：代理程式的檢索幾乎總是帶有範圍（這個使用者、這個租戶、唯讀工具），而 <a href="https://milvus.io/docs/filtered-search.md">Milvus 的篩選搜尋</a>會將純量篩選器套用於向量查詢中。對於大規模的每位使用者記憶，<a href="https://milvus.io/docs/use-partition-key.md">分割區鍵</a>和<a href="https://milvus.io/docs/multi_tenancy.md">多租戶策略</a>能確保每個租戶的資料彼此隔離。第二，<strong>混合檢索</strong>：Milvus 可以在單一請求中執行稠密和稀疏（BM25）搜尋，並使用如 RRF 這樣的重排序器融合結果，詳見<a href="https://milvus.io/docs/multi-vector-search.md">多向量混合搜尋</a>。</p>
<h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">如何在 Milvus 上建構選取步驟<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>選擇步驟是一個在每次模型呼叫前執行的小型服務：它決定哪些工具、文件和記憶進入視窗，並執行上述的 token 預算。以下是以 Milvus 作為唯一儲存來建構它的一種方式。這是一個參考設計，而非經過基準測試的系統。</p>
<h3 id="Architecture" class="common-anchor-header">架構</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>上下文組裝器的架構：對於每個代理步驟，會根據使用者訊息和目前的計劃步驟建立一個查詢；組裝器使用策略篩選器從 tool_registry 集合中檢索工具，使用混合搜尋和關鍵字比對從 knowledge_chunks 集合中檢索知識，並從 memory_wiki 和 memory_events 集合中檢索記憶；預算步驟將每個組件維持在其 token 限制內，先排序穩定的部分，然後將組裝好的上下文傳送給模型，同時記錄每個組件的 token 計數</span>
  </span>

<em>圖 8. Milvus 上的上下文組裝器。概念圖。</em></p>
<p>對於每個步驟，組裝器會：</p><ol>
<li><strong>建立查詢</strong>：根據使用者最新的訊息與代理目前的計畫步驟，而非整個歷史記錄。</li>
<li><strong>選擇工具</strong>：從 <code translate="no">tool_registry</code> 中選取，並依策略過濾。</li>
<li><strong>選擇知識</strong>：從 <code translate="no">knowledge_chunks</code> 中選取，依語意與精確識別碼。</li>
<li><strong>選擇記憶</strong>：從 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic〈做夢〉文章之後的代理記憶</a> 所述的兩個記憶集合中選取——搜尋 wiki 以取得方向，並 grep 事件日誌以取得細節。</li>
<li><strong>套用預算</strong>：每個元件皆裁減至其上限，穩定部分優先，以便前綴快取能正常運作，並將每個元件的 token 計數與追蹤記錄一同記錄。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">結構描述</h3><p><code translate="no">tool_registry</code>，每個可呼叫工具一列：</p><table>
<thead>
<tr><th>欄位</th><th>型別</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR，主鍵</td><td>伺服器加上工具名稱，因此重新註冊伺服器時會更新（upsert）而非重複新增</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>該工具所屬的 MCP 伺服器或函式群組</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR，已啟用分析器與比對</td><td>名稱加上描述；作為 BM25 與關鍵字比對的輸入</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code> 的嵌入向量</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函式</a>產生</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 或 <code translate="no">write</code>；主要政策篩選器</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>VARCHAR 陣列</td><td>哪些代理角色或租戶可以看見此工具</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>停用工具而不刪除它</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>完整定義在提示詞中耗用的 token 數，註冊時計次一次</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>交給模型的完整工具定義</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>，每一列代表文件、工單或程式碼的一個區塊：</p><table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR，主鍵</td><td>文件 ID 加上區塊位置</td></tr>
<tr><td><code translate="no">doc_id</code>、<code translate="no">source</code></td><td>VARCHAR</td><td>區塊的來源，用於引用和重新攝取</td></tr>
<tr><td><code translate="no">product</code>、<code translate="no">version</code></td><td>VARCHAR</td><td>範圍篩選器；舊版本仍可搜尋，但預設結果中不包含</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>誰可以查看；每次查詢都會過濾</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR，啟用分析器和比對</td><td>區塊內容；作為 BM25 和關鍵字比對的輸入</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>向量</td><td>用於混合搜尋的嵌入向量和 BM25</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHAR 陣列</td><td>在攝取時擷取的錯誤代碼、工單號碼和符號名稱，用於精確查詢</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>區塊消耗的 token 數，在攝取時計算</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>新舊程度，用於平手判定和過期內容檢查</td></tr>
</tbody>
</table>
<p>有兩個欄位承擔了大部分工作。<strong><code translate="no">token_count</code> 和 <code translate="no">token_cost</code></strong> 讓組裝器可以透過加總已儲存的數字來填滿預算，而不必在每次呼叫時都對候選項目進行 token 化。<strong>策略欄位</strong>（<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）將權限轉換為<a href="https://milvus.io/docs/filtered-search.md">過濾式搜尋</a>：一個篩選 <code translate="no">risk == "read"</code> 的診斷步驟永遠不會看到寫入工具，無論其描述多麼相似。對許多租戶而言，在租戶欄位上使用<a href="https://milvus.io/docs/use-partition-key.md">分割區鍵</a>以及<a href="https://milvus.io/docs/multi_tenancy.md">多租戶策略</a>，可以將每個租戶的資料隔離開來。</p>
<h3 id="Write-path" class="common-anchor-header">寫入路徑</h3><ul>
<li><strong>工具</strong>在 MCP 伺服器連線或變更時寫入。組裝器會將名稱和描述進行嵌入向量化，計算完整定義的 token 數，並以 <code translate="no">tool_id</code> 進行 upsert。註冊很少發生，因此這個操作成本很低。</li>
<li><strong>知識</strong>透過管線攝取：切割區塊、嵌入向量化、計數 token、插入。大量初次載入以批次匯入方式進行會更快（<a href="https://milvus.io/docs/integrate_with_spark.md">Spark 連接器</a>寫入 Parquet 並匯入）；後續更新則是依 <code translate="no">chunk_id</code> 進行插入或 upsert。</li>
<li><strong>記憶</strong>由代理程式在運作時寫入，存到只能附加的事件日誌中，並在離線時進行整理。該設計在<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">記憶文章</a>中有所說明。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">讀取路徑：每一步會發生什麼</h3><ol>
<li><strong>工具。</strong>在 <code translate="no">tool_registry</code> 上執行<a href="https://milvus.io/docs/multi-vector-search.md">混合搜尋</a>（密集向量加上 BM25，以 RRF 融合），並以 <code translate="no">enabled</code>、<code translate="no">risk</code> 和 role 過濾。依序檢視結果並加入工具，同時讓 <code translate="no">token_cost</code> 的總和維持在工具預算內（上述範例為 4,000 個 token）。永遠包含一個小型 <code translate="no">search_tools</code> 元工具，這樣當最相關的結果遺漏時，代理程式可以請求更多工具。</li>
<li><strong>知識。</strong>在 <code translate="no">knowledge_chunks</code> 上執行混合搜尋，並以 product、version 和 access_level 過濾。當請求包含精確的識別符（錯誤代碼、函式名稱、工單號碼）時，也執行字面查詢，這樣包含該識別符的區塊就不會因為同義改寫得分較高而遺失。單純的<a href="https://milvus.io/docs/keyword-match.md">關鍵字比對</a>本身並不夠：分析器可能將 <code translate="no">PAY-1042</code> 拆分成 <code translate="no">pay</code> 和 <code translate="no">1042</code>，並比對其中任一個 token。請在攝取時將識別符擷取到 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">陣列欄位</a>中並對其過濾，或對 NGRAM 索引的文字使用<a href="https://milvus.io/docs/phrase-match.md">詞組比對</a>或 <code translate="no">LIKE</code> 模式。重新排序後，在 <code translate="no">token_count</code> 總和維持在知識預算內的條件下加入區塊。</li>
<li><strong>記憶。</strong>在記憶維基中搜尋相關主題，然後在記憶預算內，於該頁面引用的事件中 grep 事件日誌。</li>
<li><strong>組裝。</strong>先放入指令和工具定義，因為它們變動最少，接著是知識、記憶、對話狀態和暫存區。將每個元件的 token 計數與追蹤紀錄一起記錄。</li>
<li><strong>必要時壓縮。</strong>如果總數超過壓縮觸發閾值（範例中為視窗的 75%），先清除已消耗的工具結果，然後摘要較早的回合。</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>填入 4,000 token 工具預算的工作範例：混合搜尋將唯讀工具排序，過濾器移除了寫入工具，組裝器依排名順序累加已儲存的 token 成本，並在會超過 4,000 的那個工具前停住，送出總計 3,850 token 的六個工具，外加一個 search_tools 後設工具</span>
  </span>

<em>圖 9. 從儲存的 token 成本中填滿工具預算。說明性數字。</em></p>
<p>同樣的模式也適用於程式碼搜尋：以 repo、branch 和 path 作為篩選條件來索引函式與檔案區塊，並對符號名稱使用關鍵字比對。對於結構化程式碼，符號索引和純 grep 仍然是最省成本的第一步；而語意搜尋則在大型或不熟悉的儲存庫中派上用場。我們整理的 <a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code 上下文管理開源工具總覽</a>中，比較了這兩種方法。</p>
<p><strong>為何要檢索工具？</strong>只有十幾個工具時，你可以全部送出。一旦連接的 MCP 伺服器讓你面對數十甚至數百個工具，這個模式就值得了；上述令人困惑的結果正是來自這種情境。我們尚未執行自己的工具選擇基準測試，因此上面的 RAG-MCP 數字是衡量影響規模的最佳公開參考。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">生產環境中的上下文工程檢查清單<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>記錄每次模型呼叫的組裝上下文，並加上每個元件的 token 計數。</li>
<li>為每個元件設定預算；並壓縮至遠低於視窗大小。</li>
<li>將穩定內容放在前面，讓前置詞快取（prefix caching）能正常運作。</li>
<li>在每個步驟中檢索工具、文件和記憶，並套用範圍篩選條件。</li>
<li>清除已使用的工具結果；將大型輸出移出視窗，並保留一個參考。</li>
<li>在寫入筆記或記憶之前進行驗證，並保留來源資訊。</li>
<li>將帶有雜訊的探索工作交由子代理處理。</li>
<li>在變更提示之前，先分類失敗類型（腐化、污染、分心、混淆、衝突）。</li>
</ol>
<p>跨工作階段執行的代理也需要持久記憶，這既是儲存問題，也是上下文問題。<strong><a href="https://cloud.zilliz.com/signup">在 Zilliz Cloud 上建立選取步驟與代理記憶 — 免費方案</a></strong>，或在 Docker 中於本機執行 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常見問題<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">簡單來說，什麼是上下文工程？</h3><p>上下文工程是選擇每次呼叫 AI 模型時，模型所看到的內容。對代理來說，這表示要挑選指令、工具定義、檢索到的文件、記憶、對話歷史和筆記放入上下文視窗，並排除其他一切。目標是給模型足夠的資訊，讓下一步能成功，同時不讓它被無關或矛盾的 token 淹沒。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">上下文工程會取代提示工程嗎？</h3><p>不會。提示工程是上下文工程的一部分。你仍然需要清晰、結構良好的指令，但在代理系統中，指令通常只佔 token 的一小部分。上下文大部分是工具定義、檢索資料和歷史紀錄，因此多數品質問題來自於選取與保留的內容，而這正是上下文工程的工作。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">什麼是上下文腐化？</h3><p>上下文腐化是指當輸入長度增長時，LLM 準確度下降的現象，即使任務保持簡單也是如此。Chroma 在 2025 年 7 月的技術報告中創造了這個詞，該報告測試了 18 個模型，發現效能會因較長輸入和干擾性內容而變得不那麼可靠。實際的教訓是傳送更少但更相關的 token，而不是依賴大型上下文視窗。我們在 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">讓 AI 代理有據可依</a> 中更深入探討。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">我的代理的上下文應該有多大？</h3><p>根據預算來設定大小，而非依照模型的最大值。一個可行的起點是為每個元件分配明確的 token 限制（指令、工具、檢索到的知識、記憶、歷史紀錄、筆記、輸出），並在視窗使用約 70-80% 時觸發壓縮，保留其餘空間作為餘裕。然後在追蹤紀錄中測量每個元件的實際 token 數量，並據此調整。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">向量資料庫如何協助上下文工程？</h3><p>向量資料庫負責處理無法以確切鍵值查詢之內容的「選取」步驟。它會檢索目前步驟中少數相關的工具、文件區塊、程式碼片段或記憶，並依使用者、租戶或權限進行篩選，因此只有這些內容會送達模型。這使得上下文的動態部分保持精簡，進而解決上下文混淆與腐化的問題。</p><h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">長時間任務應該使用子代理還是壓縮？</h3><p>當單一代理的歷史記錄增長，但工作是單一執行緒時，請使用壓縮；它會以犧牲部分細節為代價來保持連續性。當任務具有可分隔的部分時，例如搜尋程式碼庫或閱讀許多文件，請使用子代理，因為每個子代理會在乾淨的視窗中探索，並僅回傳簡短的結果。許多生產環境的代理會兩者並用。</p>
