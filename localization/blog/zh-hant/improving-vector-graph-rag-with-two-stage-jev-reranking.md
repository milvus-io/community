---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: 以兩階段 Jev 重排序改進向量圖形 RAG
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: Vector Graph RAG 結合 Milvus 中的多跳檢索與兩階段 Jev 重新排序，以提升證據召回率並改善觀察到的品質與延遲之間的權衡。
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>在<a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">〈Jev vs. LLMs in Agentic Search〉</a>中，我們測試了 Jev（一種回傳結構化決策的模型）在諸如判斷搜尋代理何時應停止以及重新排序其記憶等任務上的表現。這些判斷在搜尋流程中發生頻率高，而應用程式通常只需要一個分數或一個是/否答案。</p>
<p>這次，我們在<a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>（我們使用 Milvus 進行多跳檢索的開源專案）中延續了這項工作。該專案將實體、關係與來源段落儲存在 Milvus 中，並以 ID 相互連結。向量搜尋找出起點，ID 查詢則擴展相連的圖譜，無需另外使用圖形資料庫。</p>
<p>原始設計已透過一次 LLM 關係選取流程達成強大的多跳召回。我們希望在維持檢索品質的同時縮短重新排序時間。我們的第一次 Jev 整合保留了 Milvus 搜尋與圖譜擴展；最新版本更進一步評估這些關係所回傳的來源段落。</p>
<p>我們現在已將兩階段 Jev 流程整合到專案中。Jev 首先選取關係，然後將這些關係的來源段落與直接向量搜尋所得的候選項目一起排序。在 MuSiQue 和 2Wiki 上，更新後的流程使 Jev 1.13 的平均 Recall@5 提升了 6.03 個百分點。兩階段 Jev 1.14 達到 86.61%，是我們比較的組態中最高者。</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">兩階段 Jev 重新排序帶來了什麼改變<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>更新後的流程保留了相同的實體搜尋、關係搜尋與圖譜擴展。接著 Jev 會做出兩組判斷。</p>
<p><strong>第一階段選取關係。</strong>Jev 針對問題對擴展後的關係進行評分。它需要保留能引向證據的連結，包括那些本身無法回答問題的中繼關係。我們會取出這些關係的來源，並將它們與透過直接向量搜尋找到的段落合併。去重後，兩條檢索路徑都會對段落候選池有所貢獻。</p>
<p><strong>第二階段排序段落。</strong>Jev 評估完整的候選段落，並對它們有助於回答問題的程度進行評分。我們使用這些分數來排列最終檢索結果的順序。</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">兩個 Jev 階段如何融入 Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>多跳檢索需要連結那些可能分散在不同段落中、並以不同名稱表達的事實。如果問題遺漏了將某個相關段落與答案連結起來的實體，那麼這個段落就很難被找到。Vector Graph RAG 將語意搜尋與實體關係結合，使檢索能夠沿著這些連結前進。</p>
<p>在建立索引期間，我們會從來源文字中抽取實體與關係。實體、關係與段落會分開儲存在 Milvus 中，並以 ID 相互連結。實體與關係的嵌入支援最初的相似度搜尋；接著 ID 查詢會沿著圖譜連結前進，並取回它們的來源文字。</p>
<p>這為專案帶來了一個實用的架構優勢：向量資料庫同時也存放了邏輯圖譜。多跳證據檢索同時使用 Milvus 進行相似度搜尋與連結資料查詢，而無需額外的圖形資料庫。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG 將邏輯圖譜儲存在 Milvus 中，並結合向量搜尋與基於 ID 的擴展來檢索相連的證據。</p>
<p>請考慮這樣一個問題：</p>
<p><em>第二型糖尿病的第一線治療應考量哪些副作用？</em></p>
<p>假設語料庫中某個段落指出 metformin 是第一線治療，另一個段落則描述其不良反應。問題從未提及 metformin。檢索必須先找出該藥物，然後沿著它的連結找到副作用證據。</p>
<p>下方前四個步驟描述原始檢索路徑。Jev 的變更會在套用處標示，接著是新增的段落排序步驟。</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 檢索起始實體與關係</h3><p>系統從問題中抽取實體，並搜尋相符的實體。同時，它使用完整問題來搜尋相關關係。兩種搜尋都使用向量相似度。在此範例中，實體「type 2 diabetes」與「adverse effects」，以及諸如「diabetes affects blood sugar」的關係，成為擴展的起點。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>實體與關係搜尋建立了互補的起點，供圖譜擴展使用。</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 擴展子圖譜</h3><p>ID 查詢沿著所檢索到的實體與關係上記錄的連結前進。從糖尿病與不良反應實體出發，擴展可以抵達 metformin，以及將該藥物與疾病及其副作用連結起來的關係。再一跳可以帶入開發歷史。這個未被命名的藥物現在已納入檢索範圍，同時也包含可能需要過濾的分支。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>圖譜擴展透過 ID 查詢發現未命名的藥物與額外的相連關係。</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 選取有助於回答問題的關係</h3><p>原始流程將問題與擴展後的候選關係在一次選取流程中送給 LLM。它保留治療關係 R1 與不良反應關係 R2，同時過濾掉藥物開發歷史與血糖影響等分支。有用的中繼連結仍然可用，以引導檢索找到證據。指出 metformin 的連結便是這樣一個連結。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>一次關係選取流程保留問題所需的治療與不良反應連結。</p>
<p>在兩階段組態中，第一個 Jev 階段接手執行這項相同的關係選取任務。</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 檢索來源段落</h3><p>系統沿著所選取的關係回到它們的來源段落。在此範例中，R1 指向 P01 與 P03，而 R2 指向 P02。這些 ID 引向原始文字，這些文字成為答案生成的證據。圖譜關係一路引導檢索回到支持它們的段落。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>所選取的關係透過儲存在 Milvus 中的段落 ID 引回原始來源文字。</p>
<p>整個檢索路徑使用 Milvus 存放實體、關係與段落。它在進行一次關係選取流程之前，就先跨越多次跳數連結證據，因此無需迭代式的代理搜尋迴圈即可檢索到相連的事實。</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 使用 Jev 合併並重新排序來源段落</h3><p>我們也在關係選取之後發現了一個機會。R1 可能同時檢索到 P01（治療概覽）與 P03（聚焦於開發歷史的段落）。兩者都支持所選取的關係，但它們對於回答副作用問題的價值有所不同。</p>
<p>過濾掉開發歷史關係並不一定會移除 P03：它仍然可能是被保留的治療關係 R1 的來源。直接評估段落本身，能為流程提供另一種改善最終證據排序的方式。</p>
<p>在凍結的基準測試配方中，我們保留最多 64 個關係，並以循環順序擴展它們的來源。我們將這些段落與直接檢索結果的前 10 名交錯排列，依全文去重，並將候選池上限設為 16 個段落。Jev 對完整段落進行評分；平手時保留原有順序。</p>
<p>在此範例中，圖譜檢索回傳 P01、P02 與 P03。直接向量搜尋再次找到 P02，並加入 P04。去重後留下這四個段落：</p>
<table>
<thead>
<tr><th><strong>段落</strong></th><th><strong>檢索途徑</strong></th><th><strong>段落中的證據</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>所選取的關係</td><td>指出第一線治療</td></tr>
<tr><td>P02</td><td>關係與直接搜尋</td><td>描述不良反應</td></tr>
<tr><td>P03</td><td>所選取的關係</td><td>討論開發歷史</td></tr>
<tr><td>P04</td><td>直接向量搜尋</td><td>提供用藥注意事項</td></tr>
</tbody>
</table>
<p>Jev 現在會針對問題對這四個段落評分。P02 應排名很高，因為它直接回應了問題。P01 確立了問題所指的藥物，而 P04 增加了相關的注意事項。P03 可以往後排名，即使它仍然是治療關係的合法來源。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>第二階段會依內容對合併後的段落進行排序。此處顯示的分數僅供示意。</p>
<p>Jev 在此的角色是重新排序。我們仍然在資料攝入期間使用 LLM 進行文件三元組抽取、查詢實體抽取，以及最終答案生成。</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">從原始流程到兩階段 Jev 的評估<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">原始流程已提供強大的召回率</h3><p>在專案最初的三資料集評估中，Vector Graph RAG 達到<strong>87.8% 的平均 Recall@5</strong>，是所比較方法中平均值最高者。歷史比較包含 NV-Embed-v2 的 80.2% 與 HippoRAG 2 的 87.1%。</p>
<table>
<thead>
<tr><th><strong>歷史組態</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>平均值</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>這些<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">歷史結果</a>確立了原始設計的檢索品質。本文後段的兩階段 Jev 結果涵蓋 MuSiQue 與 2Wiki，且有它們自己的兩資料集平均值。</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">第一次 Jev 整合保留了檢索架構的完整性</h3><p>在多跳檢索路徑就緒後，我們檢視了關係選取所花費的時間。向量搜尋與 ID 查詢相對快速。LLM 仍必須在回傳選取結果之前，讀取並評估可能包含數百或數千個候選項的擴展關係集合。</p>
<p>我們的第一次 Jev 實驗保留了搜尋、圖譜擴展與段落查詢。我們只更換了關係重新排序器，將問題與候選關係送給 Jev，並使用它的結構化判斷來排序與過濾它們。這讓我們得以在相同的 Milvus 基礎檢索架構中測試決策模型。</p>
<p>在先前那次 MuSiQue 與 HotpotQA 評估中，Jev 的表現優於 GPT-4o-mini，但落後於 GPT-5-mini，其中在 MuSiQue 較困難的多跳問題上差距較大。較強的 LLM 組態仍然是有效的檢索選項；下一個任務是在保留圖譜式證據發現的同時，改善 Jev 組態。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>先前的 MuSiQue 與 HotpotQA 比較顯示了第一次 Jev 實驗中使用的 Vector Graph RAG 組態。</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">兩階段召回率與額外的模型 API 時間</h3><p>目前的比較涵蓋 MuSiQue 與 2Wiki 各 1,000 個問題，兩個資料集權重相同。Recall@5 衡量前五個檢索結果中找到 ground-truth 支持證據的比例。它衡量的是證據檢索，與答案生成無關。</p>
<p>這是一項與先前文章中 MuSiQue 與 HotpotQA 實驗分開的評估。表格包含 Vector Graph RAG 組態的專案執行結果，以及 NV-Embed-v2 與 HippoRAG 2 的已發布基準聚合值。</p><table>
<thead>
<tr><th><strong>檢索配置</strong></th><th><strong>平均 Recall@5</strong></th><th><strong>額外模型 API 時間</strong></th><th><strong>計時基準</strong></th></tr>
</thead>
<tbody>
<tr><td>使用 NV-Embed-v2 的純向量檢索</td><td>73.10%</td><td>0 s</td><td>無額外呼叫</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 s</td><td>參考</td></tr>
<tr><td>使用 GPT-6 Luna 的 Vector Graph RAG</td><td>82.70%</td><td>5.35 s</td><td>實測</td></tr>
<tr><td>使用 DeepSeek V4.1 Flash 的 Vector Graph RAG</td><td>83.34%</td><td>10.97 s</td><td>實測</td></tr>
<tr><td>使用 Jev 1.13 單階段的 Vector Graph RAG</td><td>80.04%</td><td>2.28 s</td><td>實測</td></tr>
<tr><td>使用 Jev 1.13 兩階段的 Vector Graph RAG</td><td>86.07%</td><td>3.13 s</td><td>實測</td></tr>
<tr><td>使用 Jev 1.14 兩階段的 Vector Graph RAG</td><td>86.61%</td><td>≈4.9 s</td><td>直接 API 估算</td></tr>
</tbody>
</table>
<p>LLM 配置使用 GPT-6 Luna 搭配中等推理，以及 DeepSeek V4.1 Flash 搭配低推理。Luna 的 xhigh 設定速度較慢但召回率相近；Flash 的 high 設定在某些問題上觸及了輸出上限。</p>
<p>將模型保持在 Jev 1.13，從僅以關係計分轉為更新的兩階段管線後，平均 Recall@5 提升了 <strong>6.03 個百分點</strong>，而已記錄的額外模型時間從 2.28 秒增加到 3.13 秒。該比較同時涵蓋了段落重新排序與變更後的段落候選池；並未單獨區分任一變更的貢獻。</p>
<p>兩階段 Jev 1.13 配置在 Recall@5 上也超越了兩款 LLM 重新排序器，同時在這些執行中記錄了較少的額外模型時間。對於此檢索設計而言，這是一個有用的結果，但須考量下文所述的計時差異。</p>
<p>Jev 1.14 將平均 Recall@5 提升至 <strong>86.61%</strong>。它在此比較中提供了最高召回率的選項，而 Jev 1.13 則保持了較低的已記錄模型時間。根據顯示的計時，兩個兩階段配置都位於品質–延遲 Pareto 前緣。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>兩階段 Jev 配置擴展了觀測到的召回率/API 時間前緣。Jev 1.14 和 HippoRAG 2 包含估算計時。</p>
<p>這些計時不包含嵌入、檢索和答案生成。零表示沒有額外的模型呼叫。Jev 1.14 的約 4.9 秒是經過校準的直接 API 估算，而 HippoRAG 2 的時間則是參考估算。供應商條件、並發程度和測試日期在不同執行中有所不同。此圖描述的是觀測到的權衡；並非受控的端對端延遲基準。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">評估報告</a>記錄了測量細節。</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">使用兩階段決策計分擴展 Vector Graph RAG<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG 已在 Milvus 中提供多跳證據檢索，具有強大的召回率，且無需獨立的圖形資料庫。兩階段 Jev 管線建立在該基礎之上：圖形關係找出關聯，段落計分則改善來源證據的排序方式。Jev 1.13 帶來的提升顯示了在現有檢索架構中最佳化這些決策的價值。</p>
<p>在選擇 Vector Graph RAG 設定時，我現在會同時評估兩階段 Jev 配置與 LLM 關係重新排序。目前的比較提供了兩個實用的選項：Jev 1.13 具有較低的已記錄額外模型時間，而 Jev 1.14 在測試配置中具有最高的召回率。</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">嘗試使用兩階段 Jev 重新排序的 Vector Graph RAG<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG 儲存庫</a>和<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">重新排序指南</a>涵蓋了配置方式。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">評估報告</a>包含固定配方、計時方法，以及重現已儲存的分數或評估自有索引的說明。您可以在<a href="https://github.com/zilliztech/vector-graph-rag/issues">專案的 GitHub issues</a>中分享問題和結果。</p>
<p>如需更多背景資訊，請參閱<a href="https://docs.typesafe.ai/introduction">Jev 文件</a>和<a href="https://arxiv.org/abs/2502.14802">HippoRAG 2 論文</a>。</p>
