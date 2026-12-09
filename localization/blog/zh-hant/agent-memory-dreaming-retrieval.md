---
id: agent-memory-dreaming-retrieval.md
title: Anthropic 發表〈做夢〉文章之後的智能體記憶：檢索將迎來哪些改變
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
desc: Anthropic 的智能體記憶文章將記憶劃分為四個層級，並顯示了精心策劃的維基加上搜尋勝過純粹搜尋。這對檢索堆疊意味著什麼。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>代理記憶（Agent memory）</strong>是代理程式從自身工作中學習、並跨工作階段持續保留的內容。Anthropic 於 2026 年 11 月 6 日發布的文章將其劃分為四個層級（ transcripts、notes、representations、injected context），外加一個離線的「作夢」（dreaming）程序來整理這些內容。該文章對檢索建構者的重點結果是：經過整理的記憶結合搜尋，得分高於單獨使用搜尋。</p>
<p><em>最後更新：2026 年 11 月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">重點摘要<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic 的文章〈<a href="https://www.anthropic.com/research/components-of-agent-memory">代理記憶的組成元件</a>〉（2026 年 11 月 6 日）定義了四層記憶階層，並將權重更新、情境內學習（in-context learning）與壓縮（compaction）排除在「代理記憶」之外。</li>
<li>在約 35 萬個檔案的文檔語料庫上，經過作夢整理的 wiki 加上搜尋達到了 61% 的評分標準，而單獨使用搜尋只有 53%，且每個問題約少用了 20,000 個 token（Anthropic，2026 年 11 月 6 日）。</li>
<li>搜尋並沒有消失。該文章中表現最佳的設定，是在整理過的層級之下保留了一個搜尋層。</li>
<li>Dreaming 是一個真實的 API：一個非同步任務，作用於一個記憶存放區和 1 到 100 個過去的工作階段，目前處於研究預覽階段，可在 Claude API 上使用（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic 文件</a>，2026 年 11 月 19 日存取）。</li>
<li>如果你自行建置，Milvus 可以是唯一的儲存體：一個僅附加（append-only）的事件集合，供你搜尋細節；一個 wiki 集合，供你搜尋方向；以及一個離線重建 wiki 的 Spark 任務。設計如下。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic 實際上發布了什麼？<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 發布的是一篇工程文章，而非新模型。該文章由 Lance Martin 撰寫，日期為 2026 年 11 月 6 日，內容說明 Claude 的記憶功能如何整合運作，並報告了多項基準測試的實驗結果。Dreaming 功能本身則是在更早之前、於 2026 年 5 月的 Code with Claude 活動中發布（<a href="https://siliconangle.com/?p=748056">SiliconANGLE，2026 年 5 月 6 日</a>）；11 月的文章才是將設計與數據公開於世的作品。</p>
<p>其定義刻意保持狹窄：不包括微調（fine-tuning）、情境內學習（in-context learning），也不包括壓縮（compaction，即以摘要取代新情境視窗中較早的對話輪次）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>一個四層金字塔：底部是 transcripts，接著是 memory notes、memory representations（例如 wiki），頂端是 injected context，並有一個 dreaming 程序讀取 transcripts 並改寫上層內容</span>
  </span>

<em>圖 1. Anthropic 文章中所描述的記憶階層。層級寬度僅為示意。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">代理記憶的四個層級是什麼？<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>四個層級從原始且龐大，到經過整理且精簡。由下而上：</p>
<ol>
<li><strong>Transcripts（對話紀錄）。</strong>一個可搜尋的事件日誌，記錄代理程式做過什麼。</li>
<li><strong>Memory notes（記憶筆記）。</strong>代理程式在工作階段中寫下的重要觀察，通常是以記憶資料夾或存放區中的檔案形式存在。</li>
<li><strong>Memory representations（記憶表徵）。</strong>由筆記建構而成的結構化形式，例如由互相連結的頁面組成的 wiki。</li>
<li><strong>Injected context（注入情境）。</strong>一個小型的層級，會載入每個新的工作階段，讓代理程式永遠不需要搜尋它。文章中特別指出，Claude Code 的自動記憶只會載入 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB。</li>
</ol>
<p><strong>Dreaming（作夢）</strong>是連結這些層級的過程。在工作階段之間，Claude 會重新閱讀 transcripts 和既有的筆記，修正事後證明有誤的筆記，建立表徵，並將重要內容提升至 injected context。文章將這個概念歸功於 Letta 和加州大學柏克萊分校的睡眠時段運算研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">經過整理的記憶能勝過搜尋嗎？<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在該文章自身的任務中，經過整理的記憶加上搜尋勝過單獨使用搜尋，而有時單獨使用經過整理的記憶也能勝出。以下數據來自 Anthropic 於 11 月 6 日發表的文章；該文章並未公布信賴區間，部分比較僅來自少量執行次數。</p>
<table>
<thead>
<tr><th>任務（Anthropic，2026 年 11 月 6 日）</th><th>單獨搜尋</th><th>經過整理的記憶</th><th>整理 + 搜尋</th></tr>
</thead>
<tbody>
<tr><td>Stainless 文件，約 35 萬個檔案（約 4.2 億個 token），25 個問題</td><td>53%</td><td>48%（經過 128 次 dreaming 工作階段的 wiki；一開始為 13%）</td><td><strong>61%</strong>，每個問題約少 2 萬個 token</td></tr>
<tr><td>Harvey LAB 合併任務，多文件問題</td><td>73%</td><td><strong>87%</strong>（wiki）</td><td>未報告</td></tr>
<tr><td>CL-Bench 資料庫任務，Opus 5.5 平均獎勵</td><td>0.655（無記憶）</td><td><strong>0.838</strong>（有記憶）</td><td>不適用</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>按比例繪製的橫條圖：在 Stainless 文件上，作夢前的 wiki 為 13%，經過 128 次作夢後的 wiki 為 48%，單獨搜尋為 53%，wiki 加搜尋為 61%；在 Harvey LAB 上，單獨搜尋為 73%，wiki 為 87%</span>
  </span>

<em>圖 2. Anthropic 文章中報告的分數，按比例繪製。</em></p>
<p>同一篇文章中有兩點需要注意：在另一個 Harvey 任務中，wiki 膨脹到其來源語料庫的 1.77 倍（203 KB 對比 115 KB），而只記錄失敗案例會讓 Opus 5 的 CL-Bench 增益減少 0.234。代理程式選擇寫下什麼內容至關重要。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">代理記憶和 RAG 一樣嗎？<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>不一樣，但兩者都包含檢索這一步。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> 從別人撰寫的語料庫中檢索；代理記憶則從代理程式針對自身工作所寫下的內容中檢索，並額外加入了寫入路徑與整理步驟。</p>
<p>該文章保留了搜尋的角色（可搜尋的 transcripts，以及 Stainless 最佳結果中的搜尋），但<strong>並未</strong>說明該搜尋如何運作。它提到了檔案、文字和 transcripts 搜尋，但從未提到 embeddings 或向量搜尋。Anthropic 的受管記憶存放區是以目錄形式掛載到代理程式的沙盒中，位於 <code translate="no">/mnt/memory/</code> 下，並透過標準的代理程式檔案工具讀取（<a href="https://platform.claude.com/docs/en/managed-agents/memory">記憶文件</a>，2026 年 11 月 19 日存取）。因此，任何「Anthropic 使用向量搜尋來處理記憶」的說法，都應視為缺乏根據。</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上建置代理記憶？<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic 的受管記憶存放區是沙盒中的檔案。自行建置的記憶則完全不需要檔案：Milvus 可以是唯一的儲存體，同時存放原始歷史與整理過的 wiki。以下設計使用兩個集合和兩種搜尋方式：<strong>搜尋 wiki 以取得方向，grep 事件日誌以取得細節。</strong>這是一個參考設計，而非經過基準測試的系統；標示為起點的門檻值需要根據你自己的資料進行調整。</p>
<h3 id="Architecture" class="common-anchor-header">架構</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>架構：代理程式工作階段搜尋 memory_wiki 集合（一個指向目前使用中版本的別名）以取得方向，並 grep memory_events 集合以取得精確細節，同時將對話輪次、工具呼叫和筆記附加至 memory_events；一個離線的 Spark dream 任務讀取 memory_events 的快照，大量匯入新的 wiki 版本，並切換別名</span>
  </span>

<em>圖 3. 兩個集合、兩種搜尋方式、一個離線任務。概念圖。</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong>是原始基礎層：每一輪對話、工具呼叫和筆記，僅附加（append-only）。它是事實的來源。</li>
<li><strong><code translate="no">memory_wiki</code></strong>是 dreaming 的產物：每個主題一頁，加上少數注入的事實。工作階段透過一個指向目前版本的<a href="https://milvus.io/docs/manage-aliases.md">別名（alias）</a>來讀取它。</li>
<li><strong>線上（Online）</strong>，工作階段將內容附加至 <code translate="no">memory_events</code>，搜尋 wiki 以找到正確的主題，並 grep 事件以取得精確細節。</li>
<li><strong>離線（Offline）</strong>，dream 任務讀取 <code translate="no">memory_events</code> 的快照，以新集合的形式建立新的 wiki 版本，並切換別名。工作階段永遠不需要等待它。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema：兩個集合</h3><p><code translate="no">memory_events</code>，線上寫入，永不編輯：</p><pre><table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, 主鍵</td><td>每個事件唯一</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">分割鍵</a></td><td>每個 agent 或使用者一個租戶；每個請求都會依此篩選</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>事件所屬的工作階段</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>紀元毫秒；時間範圍與排序</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code> 或 <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 已啟用 analyzer 與 match</td><td>內容；作為 BM25 的輸入，可進行關鍵字比對（<code translate="no">TEXT_MATCH</code> 需要同時啟用 <code translate="no">enable_analyzer</code> 與 <code translate="no">enable_match</code>）與子字串比對</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code> 的嵌入向量</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>由 Milvus 的 <a href="https://milvus.io/docs/full-text-search.md">BM25 函數</a>從 <code translate="no">text</code> 產生</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>工具名稱、退出碼、檔案路徑、錯誤碼</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>，由單次 dream 執行寫入，之後唯讀：</p>
<table>
<thead>
<tr><th>欄位</th><th>型別</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, 主鍵</td><td>每個主題保持穩定，因此頁面在跨版本時維持相同的 id</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, 分割鍵</td><td>與事件的租戶邊界相同</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（主題頁面）或 <code translate="no">injected</code>（於工作階段開始時載入的簡短事實）</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>頁面；<code translate="no">text</code> 已啟用 analyzer</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>向量</td><td>頁面的嵌入向量與 BM25，用於混合搜尋</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>VARCHAR 陣列</td><td>頁面所依據的事件：從摘要回溯到證據的路徑</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>有多少證據、來自多少工作階段、多近期</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>哪一次執行產生此版本</td></tr>
</tbody>
</table>
<p>索引：兩個集合中 <code translate="no">dense</code> 上有向量索引、<code translate="no">sparse</code> 上有稀疏反向索引；在 <code translate="no">memory_events</code> 上，<code translate="no">text</code> 有 <a href="https://milvus.io/docs/ngram.md">NGRAM 索引</a>以支援子字串比對，<code translate="no">kind</code> 與 <code translate="no">created_at</code> 上則有純量索引。</p>
<p>為什麼用兩個集合，而不是一個帶有層級欄位的集合：</p>
<ul>
<li><strong>不同的生命週期。</strong>事件全天一個一個陸續到達。Wiki 則是以批次方式重新計算。將兩者分開，表示 dream 重寫永遠不會與即時寫入競爭。</li>
<li><strong>原子發布與復原。</strong>每次執行會寫入一個完整的新 wiki 集合；只有在檢查通過後才會切換別名，而先前版本會保留以供復原。</li>
<li><strong>原始記錄保持不可變。</strong>dream 之後，<code translate="no">memory_events</code> 中的任何內容都不需要被標記或重寫。頁面吸收了哪些事件，會在 <code translate="no">source_event_ids</code> 中記錄一次。</li>
<li><strong>這符合批次引擎寫入 Milvus 的方式。</strong>大量匯入新集合是 Spark 工作的自然輸出，而且遠比逐列更新便宜。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">寫入路徑</h3><p>只有 <code translate="no">memory_events</code> 會線上寫入。每一次 turn 與工具呼叫都會成為一列（較長的工具輸出會拆成多個區塊），而 note 則是 <code translate="no">kind = note</code> 的一列。你的應用程式在寫入時計算 <code translate="no">dense</code>；Milvus 則計算 BM25 向量並維護 NGRAM 索引，因此新的錯誤碼或檔案路徑在列一落地就能被 grep。Note 在寫入時不會去重；那是 dream 工作的職責，這讓熱門路徑保持為單純的插入。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">搜尋：用 wiki 找方向，用 grep 找細節</h3><p>這兩個集合回答不同的問題，而 agent 兩者都會使用。</p>
<p><strong>搜尋 wiki 找方向。</strong>「我們對 release 知道些什麼？」或「這個失敗與什麼相關？」是語義問題。在 <code translate="no">memory_wiki</code> 上進行<a href="https://milvus.io/docs/multi-vector-search.md">混合搜尋</a>（dense 加上 BM25，以<a href="https://milvus.io/docs/rrf-ranker.md">RRF 排名器</a>融合）會回傳正確的主題頁面，而最接近的其他頁面會顯示相關內容。每個命中都會帶有 <code translate="no">source_event_ids</code>：證據所在位置。</p>
<p><strong>用 grep 在事件中找細節。</strong>「簽署器到底輸出了什麼？」或「哪個指令修好了它？」需要原始文字，而不是摘要。在 <code translate="no">memory_events</code> 上，這是篩選，而不是相似度：</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">關鍵字比對</a>（<code translate="no">TEXT_MATCH</code>）適用於完整詞彙，例如 <code translate="no">E1042</code>；</li>
<li><code translate="no">LIKE</code> 模式（由 NGRAM 索引加速）適用於片段，例如路徑的一部分或函式名稱；</li>
<li>在 <code translate="no">meta</code> 上使用 <a href="https://milvus.io/docs/json-field-overview.md">JSON 篩選</a>，例如僅限失敗的工具呼叫；</li>
<li>時間範圍與 <code translate="no">session_id</code>，以時間順序回傳。</li>
</ul>
<p><strong>結合兩者。</strong>典型的召回流程會先搜尋 wiki，然後只在該頁面引用的事件（或其周圍的工作階段）中 grep。Wiki 告訴 agent 去哪裡找；grep 讀取實際發生的事情。如果 wiki 尚無相關內容（比最近一次 dream 還新的主題），agent 會直接 grep 並以混合搜尋搜尋近期事件。Injected 事實完全不參與搜尋；它們是在工作階段開始時以 <code translate="no">kind == "injected"</code> 的單純篩選載入。</p>
<p>這呼應了該篇文章的最佳配置：上方是經整理的記憶，下方是對原始材料的搜尋。摘要可能過時或錯誤；事件才是實際發生的情況。我們尚未在真實的 agent 轉錄上衡量每個部分各自貢獻多少，因此請將這種拆分視為一個起點，在自己的工作負載上測試。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">使用 Spark 離線執行 dreaming</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="一次 dream 執行作為 Spark 工作：讀取事件快照與目前的 wiki，依 agent 分群，分析主題，以 LLM 撰寫頁面，對照被引用的事件驗證每個主張，然後大量匯入新的 wiki 集合並切換別名" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>一次 dream 執行作為 Spark 工作：讀取事件快照與目前的 wiki，依 agent 分群，分析主題，以 LLM 撰寫頁面，對照被引用的事件驗證每個主張，然後大量匯入新的 wiki 集合並切換別名</span>
  </span>

<em>圖 4。一次 dream 執行作為 Spark 工作。概念圖。</em></p>
<p>Dreaming 是針對大型資料表的批次工作，這正是 Spark 的用途。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus 的 Spark connector</a> 會將集合讀入 DataFrame，並透過大量匯入將 DataFrame 寫回，包括寫入 Zilliz Cloud，且有已記載的 Databricks 設定。一次執行：</p>
<ol>
<li><strong>讀取。</strong>將自上次執行以來的 <code translate="no">memory_events</code> 快照，加上目前的 wiki 版本，載入 DataFrame。工作會基於一份固定的副本執行，因此進行中的工作階段可以持續寫入。</li>
<li><strong>分群。</strong>依 agent，使用 Spark MLlib（例如 k-means）對事件向量分群。與既有 wiki 頁面接近的事件會加入該頁面的主題，而不是開啟新主題，因此頁面 id 能保持穩定。</li>
<li><strong>分析。</strong>依大小、新近程度與涉及的工作階段數量，為每個主題評分。找出近乎重複的 note，以及相近但相互牴觸的配對，例如同一個錯誤的兩種不同修法；時間順序與證據會決定哪一個是目前的。</li>
<li><strong>撰寫頁面。</strong>針對每個有變更的主題，從 executor 呼叫 LLM 來撰寫或更新一個頁面：目前為真的事實、如何執行、已知的失敗。每個主張都會引用其來源的事件 id。</li>
<li><strong>驗證。</strong>比對每個主張與其所引用的事件，方式與 agent 會執行的 grep 相同。沒有證據的主張會被丟棄。這就是該篇文章所描述的「對照轉錄修正 note」步驟。</li>
<li><strong>發布。</strong>將頁面嵌入、將未變更的頁面向前帶、以大量匯入將結果寫成新的集合 <code translate="no">memory_wiki_&lt;run&gt;</code>、檢查列數與幾個已知查詢，然後切換別名。保留先前版本以供復原。跨工作階段最常使用的事實會變成 <code translate="no">injected</code> 列，並在固定預算內（Claude Code 的對應是 <code translate="no">MEMORY.md</code> 的前 200 行或 25 KB）。</li>
</ol>
<p>可以排程為每晚執行，或是在每個 agent 累積一定數量的新工作階段後執行。每次執行只會重新運算有新事件的 agent；其餘部分則直接往前複製。任何能夠讀取集合快照並大量匯入新集合的引擎都符合這個模式；我們在這裡使用 Spark，是因為它的 Milvus connector 是公開且已有文件記載的。</p>
<p>留意你產生的內容大小。在 Anthropic 那篇文章中的一個 Harvey 任務裡，wiki 成長到原始語料庫的 1.77 倍，因此請限制頁面長度，並追蹤每個 agent 的 wiki 對事件比例。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">你應該使用 Anthropic 的受管 dreaming，還是自行建置？<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你已經執行 Claude Managed Agents，而且想要策管功能卻不想自己維護管線，請使用受管 dreaming。如果你需要不同的模型、自己的搜尋，或對資料處理的控制權，請自行建置。以下是決策依據的事實，來自 Anthropic 的 <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams 文件</a>（截至 2026 年 11 月 19 日）：</p>
<table>
<thead>
<tr><th>問題</th><th>受管 dreaming（Anthropic）</th><th>自行建置（例如 Milvus + 一個 Spark dream 工作）</th></tr>
</thead>
<tbody>
<tr><td>狀態</td><td>研究預覽；需申請存取</td><td>取決於你交付的內容</td></tr>
<tr><td>輸入</td><td>一個記憶儲存加上 1 到 100 個工作階段</td><td>任何你記錄的內容</td></tr>
<tr><td>輸出</td><td>新的記憶儲存；輸入永不修改</td><td>由你決定；保留舊版本以供復原</td></tr>
<tr><td>執行時間</td><td>幾分鐘到幾小時，非同步</td><td>取決於你的工作</td></tr>
<tr><td>成本</td><td>所選模型的標準 token 費率</td><td>模型 token 加上索引儲存與運算</td></tr>
<tr><td>資料處理</td><td>除自架 Managed Agents 外不符合 ZDR 資格；不符合 HIPAA 資格</td><td>你的基礎設施，你的政策</td></tr>
<tr><td>記憶搜尋</td><td>沙箱中的檔案工具；沒有文件記載的向量索引</td><td>在 wiki 上進行混合搜尋，在事件上使用 grep（關鍵字、子字串、JSON 篩選）</td></tr>
</tbody>
</table>
<p>文件也連結了一份 cookbook 食譜，說明如何自行執行 dream。兩者可以結合：受管或自行執行的 dream 負責策管記憶，而 Milvus 讓每一層都可以被搜尋。</p>
<h2 id="Try-it" class="common-anchor-header">試試看<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在 Docker 中的 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>，或是在免費的 <a href="https://cloud.zilliz.com/signup">Zilliz Cloud 叢集</a>（Zilliz Cloud 是受管的 Milvus）上，為完整設計建立原型。Milvus Lite 在這裡太過受限：此設計依賴 NGRAM 索引與 Spark 大量匯入，而這兩者需要伺服器部署。關於資料庫，請參閱 <a href="https://github.com/milvus-io/milvus">GitHub 上的 Milvus</a>；關於離線工作，請參閱 <a href="https://milvus.io/docs/integrate_with_spark.md">Spark connector 指南</a>。</p>
<h2 id="FAQ" class="common-anchor-header">常見問題<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">什麼是 agent 記憶？</h3><p>Agent 記憶是 AI agent 從自身工作中獲取並跨工作階段保留的知識。Anthropic 於 2026 年 11 月 6 日發表的文章將其組織為四個層次：可搜尋的轉錄、agent 撰寫的記憶 note、結構化表示（例如 wiki），以及在每個工作階段開始時載入的小型 injected 上下文。它不包含微調、上下文學習（in-context learning）與壓縮（compaction）。</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">什麼是 Claude 的 dreaming？</h3><p>Dreaming 是一個離線程序，Claude 會在其中檢視過去的對話記錄與既有的記憶儲存，然後產生重新組織過的儲存：合併重複項目、取代過時或矛盾的條目，並加入新的洞察。在 Claude API 中，這是一個針對單一記憶儲存與 1 到 100 個工作階段的非同步任務，自 2026 年 11 月起處於研究預覽階段。輸入的儲存永遠不會被修改。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Agent 記憶會取代 RAG 或向量搜尋嗎？</h3><p>根據 Anthropic 自己的結果並非如此。在一個約 35 萬份文件的文件語料庫上，經由 dreaming 產生的 wiki 加上搜尋達到了 61% 的評分標準，而單獨使用搜尋只有 53%，單獨使用 wiki 則達到 48%。經過整理的記憶能減少 agent 需要搜尋的量，但最好的結果仍然在原始材料之上保留了一層搜尋。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">如何在 Milvus 上建構 Agent 記憶？</h3><p>使用兩個 collection。一個只能新增（append-only）的 <code translate="no">memory_events</code> collection 存放每一輪對話、工具呼叫與筆記；agent 可以用關鍵字比對、子字串比對與 JSON 篩選器對它進行 grep，找出確切的細節。另一個 <code translate="no">memory_wiki</code> collection 每個主題存放一個頁面；agent 使用混合式稠密（dense）與 BM25 搜尋來尋找方向與相關主題。一個離線的 Spark 任務會對事件進行分群、撰寫並驗證 wiki 頁面，將它們以新的 collection 版本大量匯入，然後切換別名（alias），因此工作階段永遠不會被阻斷，而且每個版本都可以回滾。</p>
