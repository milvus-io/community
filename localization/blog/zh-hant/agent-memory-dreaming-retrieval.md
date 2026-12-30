---
id: agent-memory-dreaming-retrieval.md
title: 'Agent Memory After Anthropic''s "Dreaming" Essay: What Changes for Retrieval'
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
desc: Anthropic的智能體記憶文章將記憶劃分為四個層級，並顯示經過整理的維基加上搜尋，表現優於單純的搜尋。這對檢索架構意味著什麼。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Agent 記憶</strong>是 Agent 從自身工作中學習並跨工作階段保留的內容。Anthropic 於 2026 年 11 月 6 日發布的文章將其分為四個層次（對話紀錄、筆記、表徵、注入的上下文），外加一個離線的「作夢」（dreaming）流程來整理這些內容。對檢索建構者而言，最引人注目的結果是：經過整理的記憶結合搜尋，得分高於單獨使用搜尋。</p>
<p><em>最後更新：2026 年 11 月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">重點摘要<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic 的文章〈<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>〉（2026 年 11 月 6 日）定義了四層記憶階層，並將權重更新、情境內學習與壓縮排除在「agent memory」之外。</li>
<li>在約 35 萬個檔案的文件語料庫上，經「作夢」產生的 wiki 搭配搜尋達到了 61% 的評分標準，而單獨使用搜尋為 53%，且每個問題少用了約 20,000 個 token（Anthropic，2026 年 11 月 6 日）。</li>
<li>搜尋並沒有被淘汰。文章中的最佳配置在經過整理的記憶層之下保留了一個搜尋層。</li>
<li>Dreaming 是真實存在的 API：一個非同步作業，可處理單一記憶儲存庫與 1 到 100 個過去的工作階段，目前於 Claude API 上提供研究預覽（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic 文件</a>，2026 年 11 月 19 日存取）。</li>
<li>如果你想自行建置，Milvus 可以作為唯一的儲存庫：一個僅可附加的事件集合，可用 grep 找出細節；一個 wiki 集合，可用來搜尋方向；以及一個在離線重建 wiki 的 Spark 作業。設計如下。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic 實際上發布了什麼？<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 發布的是一篇工程文章，而非新模型。文章由 Lance Martin 撰寫，日期為 2026 年 11 月 6 日，說明了 Claude 的記憶功能如何相互配合，並報告了多個基準測試的實驗結果。Dreaming 功能本身在更早之前——2026 年 5 月的 Code with Claude 活動中——就已宣布（<a href="https://siliconangle.com/?p=748056">SiliconANGLE，2026 年 5 月 6 日</a>）；而 11 月的這篇文章公開了設計與數據。</p>
<p>其定義刻意保持狹窄：不包括微調、情境內學習，也不包括壓縮（以摘要取代新上下文視窗中較早的對話輪次）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>一個四層金字塔：底層是對話紀錄，接著是記憶筆記、記憶表徵（例如 wiki），頂層是注入的上下文；另有一個「作夢」流程會閱讀對話紀錄並改寫上層內容</span>
  </span>

<em>圖 1：Anthropic 文章中所描述的記憶階層。層級寬度僅為示意。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Agent 記憶的四個層次是什麼？<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>這四個層次從原始且龐大，到精心整理且精簡。由下而上依序為：</p><ol>
<li><strong>逐字稿。</strong>一個可搜尋的事件日誌，記錄 Agent 做了什麼。</li>
<li><strong>記憶筆記。</strong>Agent 在一次會話期間寫下的顯著觀察，通常是記憶資料夾或儲存空間中的檔案。</li>
<li><strong>記憶表徵。</strong>由筆記建構而成的結構化形式，例如由相互連結頁面組成的 wiki。</li>
<li><strong>注入的上下文。</strong>一個載入每次新會話的小型層，讓 Agent 永遠不必去搜尋它。該文章指出，Claude Code 的自動記憶只會載入 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB。</li>
</ol>
<p><strong>做夢（Dreaming）</strong>是連結各層的過程。在每次會話之間，Claude 會重讀逐字稿與既有筆記、修正事後證明有誤的筆記、建立表徵，並將重要的內容提升到注入的上下文之中。該文章將這個想法歸功於 Letta 與 UC Berkeley 的睡眠時段運算研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">策展記憶能勝過搜尋嗎？<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在該文章自身的測試任務中，策展記憶加上搜尋的組合勝過單獨使用搜尋，而單獨使用策展記憶有時也勝過搜尋。以下數字來自 Anthropic 於 11 月 6 日發表的文章；該文章未公布信賴區間，且部分比較來自少數幾次執行。</p>
<table>
<thead>
<tr><th>任務（Anthropic，2026 年 11 月 6 日）</th><th>僅用搜尋</th><th>策展記憶</th><th>策展＋搜尋</th></tr>
</thead>
<tbody>
<tr><td>Stainless 文件，約 35 萬個檔案（約 4.2 億個 token），25 個問題</td><td>53%</td><td>48%（經過 128 次做夢會話後的 wiki；一開始為 13%）</td><td><strong>61%</strong>，每個問題少了約 2 萬個 token</td></tr>
<tr><td>Harvey LAB 合併任務，多文件問題</td><td>73%</td><td><strong>87%</strong>（wiki）</td><td>未公布</td></tr>
<tr><td>CL-Bench 資料庫任務，Opus 5.5 平均獎勵</td><td>0.655（無記憶）</td><td><strong>0.838</strong>（有記憶）</td><td>不適用</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="依比例繪製的水平長條圖：在 Stainless 文件上，做夢前 wiki 為 13%、經過 128 次做夢後 wiki 為 48%、僅用搜尋為 53%、wiki 加搜尋為 61%；在 Harvey LAB 上，僅用搜尋為 73%、wiki 為 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>依比例繪製的水平長條圖：在 Stainless 文件上，做夢前 wiki 為 13%、經過 128 次做夢後 wiki 為 48%、僅用搜尋為 53%、wiki 加搜尋為 61%；在 Harvey LAB 上，僅用搜尋為 73%、wiki 為 87%</span>
  </span>

<em>圖 2：Anthropic 文章中所回報的分數，依比例繪製。</em></p>
<p>同一篇文章提出兩點注意事項：在另一個 Harvey 任務中，wiki 成長到其來源語料庫的 1.77 倍（203 KB 對 115 KB）；而只記錄失敗案例會讓 Opus 5 在 CL-Bench 的增益減少 0.234。Agent 選擇寫下什麼至關重要。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Agent 記憶等同於 RAG 嗎？<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>不，但它們共享檢索這一步。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> 從別人寫好的語料庫中檢索；Agent 記憶則從 Agent 針對自身工作所寫下的內容中檢索，並且多了一條寫入路徑和一個策展步驟。</p>
<p>該文章仍將搜尋納入考量（可搜尋的逐字稿，以及最佳 Stainless 結果中的搜尋），但並未說明搜尋是如何運作的。它提到了檔案、文字與逐字稿搜尋，卻從未提及嵌入（embeddings）或向量搜尋。Anthropic 的受管記憶儲存會以 <code translate="no">/mnt/memory/</code> 下的目錄形式掛載到 Agent 的沙盒中，並使用標準的 Agent 檔案工具讀取（<a href="https://platform.claude.com/docs/en/managed-agents/memory">記憶文件</a>，2026 年 11 月 19 日存取）。因此，任何「Anthropic 使用向量搜尋來做記憶」的主張都應視為缺乏根據。</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上建置 agent 記憶體？<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 的受管記憶體是以沙箱中的檔案來儲存。自行建置的記憶體完全不需要檔案：Milvus 可以作為唯一的儲存空間，同時存放原始歷史與精心整理的 wiki。以下設計使用兩個集合與兩種搜尋方式：<strong>搜尋 wiki 以取得方向，以 grep 搜尋事件日誌以取得細節。</strong> 這是參考設計，而非經過基準測試的系統；被稱作起點的門檻值需要依您自己的資料進行調整。</p>
<h3 id="Architecture" class="common-anchor-header">架構</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>架構：一個 agent session 會搜尋 memory_wiki 集合（指向目前版本的別名）以取得方向，並以 grep 搜尋 memory_events 集合以取得確切細節，同時將每一輪、工具呼叫與筆記附加到 memory_events；一個離線的 Spark dream job 會讀取 memory_events 的快照，批次匯入新的 wiki 版本，並切換別名。</span>
  </span>

<em>圖 3：兩個集合、兩種搜尋方式、一個離線作業。概念示意。</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> 是原始基礎：每一輪、工具呼叫與筆記，都是只新增（append-only）。它是事實的來源。</li>
<li><strong><code translate="no">memory_wiki</code></strong> 是 dreaming 產生的結果：每個主題一頁，加上一些注入的事實。Session 透過指向目前版本的<a href="https://milvus.io/docs/manage-aliases.md">別名</a>來讀取它。</li>
<li><strong>線上（Online）</strong>時，session 會附加到 <code translate="no">memory_events</code>，搜尋 wiki 以找到正確的主題，並以 grep 搜尋事件以取得確切細節。</li>
<li><strong>離線（Offline）</strong>時，dream job 會讀取 <code translate="no">memory_events</code> 的快照，建立新版本的 wiki 作為新集合，並切換別名。Session 永遠不需等待它。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema：兩個集合</h3><p><code translate="no">memory_events</code>，線上寫入，永不編輯：</p>
<table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR，主鍵</td><td>每個事件唯一</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR，<a href="https://milvus.io/docs/use-partition-key.md">分割區鍵</a></td><td>每個 agent 或使用者一個租戶；每個請求都會依此進行篩選</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>事件所屬的 session</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Epoch 毫秒；時間視窗與排序</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code> 或 <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR，啟用 analyzer 與 match</td><td>內容；作為 BM25、關鍵字比對（<code translate="no">TEXT_MATCH</code> 需要同時啟用 <code translate="no">enable_analyzer</code> 與 <code translate="no">enable_match</code>）與子字串比對的輸入</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code> 的 Embedding</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的<a href="https://milvus.io/docs/full-text-search.md">BM25 函式</a>從 <code translate="no">text</code> 產生</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>工具名稱、退出碼、檔案路徑、錯誤碼</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>，由單一 dream run 寫入，之後唯讀：</p><table>
<thead>
<tr><th>欄位</th><th>類型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR、主鍵</td><td>每個主題維持穩定，因此頁面在不同版本間保留其 ID</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR、分區鍵</td><td>與事件使用相同的租戶邊界</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（主題頁面）或 <code translate="no">injected</code>（工作階段開始時載入的簡短事實）</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>頁面內容；<code translate="no">text</code> 已啟用分析器</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>向量</td><td>頁面的嵌入向量與 BM25，用於混合搜尋</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>VARCHAR 陣列</td><td>頁面所依據的事件：從摘要回溯到證據的路徑</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>證據數量、來源工作階段數與最近出現時間</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>哪次執行產生了此版本</td></tr>
</tbody>
</table>
<p>索引：兩個集合中 <code translate="no">dense</code> 上都有向量索引，<code translate="no">sparse</code> 上都有稀疏反向索引；在 <code translate="no">memory_events</code> 上，<code translate="no">text</code> 有 <a href="https://milvus.io/docs/ngram.md">NGRAM 索引</a>以支援子字串比對，<code translate="no">kind</code> 和 <code translate="no">created_at</code> 上有純量索引。</p>
<p>為什麼用兩個集合而非一個帶有 layer 欄位的集合：</p>
<ul>
<li><strong>不同的生命週期。</strong>事件全天一個接一個到來；維基則以批次方式重新計算。將兩者分開意味著 dream 重寫永遠不會與即時寫入競爭。</li>
<li><strong>原子發布與回滾。</strong>每次執行都會寫入一個完整的新維基集合；只有在檢查通過後別名才會切換，且先前的版本會保留以供回滾。</li>
<li><strong>原始日誌保持不可變。</strong>dream 之後，<code translate="no">memory_events</code> 中的任何內容都不需要標記或重寫。頁面吸收了哪些事件會一次性記錄在 <code translate="no">source_event_ids</code> 中。</li>
<li><strong>這符合批次引擎寫入 Milvus 的方式。</strong>大量匯入新集合是 Spark 工作的自然輸出，而且比逐列更新便宜得多。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">寫入路徑</h3><p>只有 <code translate="no">memory_events</code> 會線上寫入。每一輪對話和工具呼叫都會成為一列（較長的工具輸出會分割成多個區塊），而 note 則是 <code translate="no">kind = note</code> 的列。您的應用程式在寫入時計算 <code translate="no">dense</code>；Milvus 負責計算 BM25 向量並維護 NGRAM 索引，因此新的錯誤碼或檔案路徑在資料列一落地時即可被 grep 到。Note 在寫入時不會去重；那是 dream 工作的職責，這使得熱路徑保持為單純的插入操作。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">搜尋：維基指引方向，grep 查細節</h3><p>這兩個集合回答不同的問題，agent 會同時使用兩者。</p>
<p><strong>搜尋維基以獲得方向。</strong>「我們對發佈版本了解多少？」或「這個失敗與什麼相關？」是語意問題。在 <code translate="no">memory_wiki</code> 上進行混合搜尋（dense 加上 BM25，並以 <a href="https://milvus.io/docs/rrf-ranker.md">RRF 排序器</a>融合）會回傳正確的主題頁面，而最接近的其他頁面則顯示相關內容。每個命中結果都帶有 <code translate="no">source_event_ids</code>：即證據所在位置。</p>
<p><strong>grep 事件以取得細節。</strong>「簽章器到底輸出了什麼？」或「哪個指令修好了它？」需要原始文字，而不是摘要。在 <code translate="no">memory_events</code> 上這是篩選，而非相似度比對：</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">關鍵字比對</a>（<code translate="no">TEXT_MATCH</code>），用於比對 <code translate="no">E1042</code> 這類完整詞彙；</li>
<li><code translate="no">LIKE</code> 模式，由 NGRAM 索引加速，用於比對路徑的一部分或函式名稱等片段；</li>
<li>對 <code translate="no">meta</code> 進行 <a href="https://milvus.io/docs/json-field-overview.md">JSON 篩選</a>，例如只篩選失敗的工具呼叫；</li>
<li>時間範圍和 <code translate="no">session_id</code>，按時間順序回傳。</li>
</ul>
<p><strong>結合兩者。</strong>典型的召回流程會先搜尋維基，然後只在該頁面引用的事件或相關工作階段中進行 grep。維基告訴 agent 去哪裡找；grep 則讀取實際發生的事情。如果維基中還沒有內容（主題比最近一次 dream 更新），agent 會直接 grep 並混合搜尋近期事件。Injected 事實完全不會被搜尋；它們在工作階段開始時以 <code translate="no">kind == "injected"</code> 的簡單篩選載入。</p>
<p>這呼應了文章中最佳配置：上層是精心整理的記憶，底層則可搜尋原始素材。摘要可能過時或出錯；事件才是實際發生的事。我們尚未在真實的 agent 轉錄資料上衡量各部分的貢獻程度，因此請將此拆分視為在自己工作負載上進行測試的起點。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">使用 Spark 離線執行 dreaming</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="一次以 Spark 任務執行的 dream 運行：讀取事件快照與目前 wiki，按 agent 分群，分析主題，用 LLM 撰寫頁面，根據引用的事件驗證每項陳述，然後批量導入新的 wiki 集合並切換別名" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>一次以 Spark 任務執行的 dream 運行：讀取事件快照與目前 wiki，按 agent 分群，分析主題，用 LLM 撰寫頁面，根據引用的事件驗證每項陳述，然後批量導入新的 wiki 集合並切換別名</span>
  </span>

<em>圖 4. 一次以 Spark 任務執行的 dream 運行。概念圖。</em></p>
<p>Dreaming 是針對大型資料表的批次任務，而這正是 Spark 的用途。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus 的 Spark connector</a> 會將集合讀入 DataFrame，並透過批量導入將 DataFrame 寫回，包括寫入 Zilliz Cloud，且已記錄 Databricks 的設定方式。一次運行：</p>
<ol>
<li><strong>讀取。</strong>將上次運行以來的 <code translate="no">memory_events</code> 快照，加上目前的 wiki 版本，載入 DataFrame。任務作用於固定的副本上，因此進行中的 session 仍可持續寫入。</li>
<li><strong>分群。</strong>對每個 agent，使用 Spark MLlib（例如 k-means）對事件向量進行分群。與既有 wiki 頁面相近的事件會加入該頁面的主題，而不是建立新主題，因此頁面 id 能保持穩定。</li>
<li><strong>分析。</strong>根據規模、新近程度以及涉及的 session 數量，為每個主題評分。找出近乎重複的筆記，以及相近但內容有所出入的配對，例如針對同一錯誤的兩種不同修復方式；以時間順序和證據來判斷何者為目前正確的版本。</li>
<li><strong>撰寫頁面。</strong>對於每個有變動的主題，從 executor 呼叫 LLM 來撰寫或更新一個頁面：目前正確的事實、做法、已知的失敗情況。每項陳述都會引用其來源的事件 id。</li>
<li><strong>驗證。</strong>針對每項陳述所引用的事件進行檢查，也就是 agent 會執行的 grep。沒有證據支持的陳述會被捨棄。這就是文章中所描述的「以逐字稿校正筆記」步驟。</li>
<li><strong>發布。</strong>為頁面建立嵌入向量，將未變更的頁面向前保留，透過批量導入將結果寫成新的集合 <code translate="no">memory_wiki_&lt;run&gt;</code>，檢查列數與幾個已知查詢，然後切換別名。保留先前的版本以供復原。跨 session 最常使用的事實會成為 <code translate="no">injected</code> 資料列，且有固定的預算限制（Claude Code 的對應做法是 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB）。</li>
</ol>
<p>可以排定每天晚上執行，或在每個 agent 累積一定數量的新 session 之後執行。每次運行只會重新計算有新事件的 agent；其餘部分直接複製向前。任何能夠讀取集合快照並批量導入新集合的引擎都符合相同的模式；我們在此使用 Spark，因為它的 Milvus connector 是公開且有文件記載的。</p>
<p>請留意所產生內容的規模。在 Anthropic 文章中的一個 Harvey 任務中，wiki 成長到其原始語料庫的 1.77 倍，因此應限制頁面長度，並追蹤每個 agent 的 wiki 與事件比例。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">你應該使用 Anthropic 的受管 dreaming，還是自行建置？<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你已經在運行 Claude Managed Agents，而且希望有整理好的記憶卻不想自行維護管線，可以採用受管 dreaming。如果你需要不同的模型、自己的搜尋方式，或想要掌控資料處理方式，則自行建置。以下整理自 Anthropic 的 <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams 文件</a>（截至 2026 年 11 月 19 日）的關鍵事實，可作為決策依據：</p>
<table>
<thead>
<tr><th>問題</th><th>受管 dreaming（Anthropic）</th><th>自行建置（例如 Milvus + 一個 Spark dream 任務）</th></tr>
</thead>
<tbody>
<tr><td>狀態</td><td>研究預覽；需提出申請才能使用</td><td>視你所交付的內容而定</td></tr>
<tr><td>輸入</td><td>一個記憶儲存區加上 1 到 100 個 session</td><td>任何你記錄的內容</td></tr>
<tr><td>輸出</td><td>一個新的記憶儲存區；輸入絕不會被修改</td><td>由你選擇；保留舊版本以供復原</td></tr>
<tr><td>運行時間</td><td>數分鐘到數小時，非同步</td><td>取決於你的任務</td></tr>
<tr><td>成本</td><td>所選模型的標準 token 費率</td><td>模型 token 加上索引儲存與運算費用</td></tr>
<tr><td>資料處理</td><td>除了自架 Managed Agents 之外，不符合 ZDR 資格；不符合 HIPAA 資格</td><td>你的基礎設施，你的政策</td></tr>
<tr><td>記憶搜尋</td><td>sandbox 中的檔案工具；沒有文件記載的向量索引</td><td>在 wiki 上進行混合搜尋，在事件上使用 grep（關鍵字、子字串、JSON 篩選）</td></tr>
</tbody>
</table>
<p>文件中也連結了一份 cookbook 配方，說明如何執行你自己的 dream。兩者可以結合：由受管或自行執行的 dream 來整理記憶，而 Milvus 讓每一層資料都可被搜尋。</p><h2 id="Try-it" class="common-anchor-header">試試看<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 Docker 中的 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> 上建立完整設計的原型，或是在 <a href="https://cloud.zilliz.com/signup">免費的 Zilliz Cloud 叢集</a>（Zilliz Cloud 是託管式 Milvus）上進行。Milvus Lite 在這種場景下過於受限：此設計依賴於 NGRAM 索引和 Spark 批次匯入，而這兩者都需要伺服器部署。有關資料庫，請參閱 <a href="https://github.com/milvus-io/milvus">GitHub 上的 Milvus</a>；離線作業則請參閱 <a href="https://milvus.io/docs/integrate_with_spark.md">Spark 連接器指南</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常見問題<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">什麼是 Agent 記憶體？</h3><p>Agent 記憶體是 AI agent 從自身工作中獲取並跨工作階段保存的知識。Anthropic 於 2026 年 11 月 6 日發表的文章將其分為四層：可搜尋的對話紀錄（transcripts）、agent 自行撰寫的記憶筆記、結構化表示（例如 wiki），以及在每次工作階段開始時載入的一小段注入式上下文。它不包括微調（fine-tuning）、上下文學習（in-context learning）和壓縮（compaction）。</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">什麼是 Claude dreaming？</h3><p>Dreaming 是一種離線程序，Claude 會回顧過去的工作階段紀錄和現有的記憶儲存庫，然後產出重新組織後的儲存庫：合併重複項目、取代過時或互相矛盾的條目，並加入新的洞察。在 Claude API 中，這是對一個記憶儲存庫和 1 到 100 個工作階段執行的非同步作業，截至 2026 年 11 月仍處於研究預覽階段。輸入的儲存庫絕不會被修改。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Agent 記憶體會取代 RAG 或向量搜尋嗎？</h3><p>根據 Anthropic 自己的結果，並不會。在一個約 35 萬個文件的文件語料庫上，經 dreaming 處理的 wiki 加上搜尋滿足了 61% 的評分標準，而僅使用搜尋為 53%，僅使用 wiki 則達到 48%。經整理的記憶能減少 agent 需要搜尋的量，但最佳結果仍是在原始材料之上保留搜尋層。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上建立 Agent 記憶體？</h3><p>使用兩個集合（collection）。一個僅可附加的 <code translate="no">memory_events</code> 集合保存每一輪對話、工具呼叫和筆記；agent 可以透過關鍵字比對、子字串比對和 JSON 篩選器在其中搜尋確切細節。一個 <code translate="no">memory_wiki</code> 集合每個主題保存一個頁面；agent 使用混合的稠密（dense）和 BM25 搜尋來搜尋方向與相關主題。一個離線 Spark 作業會對事件進行分群、撰寫並驗證 wiki 頁面，將其批次匯入為新的集合版本並切換別名（alias），如此一來工作階段永遠不會被阻斷，而且每個版本都可以回滾。</p>
