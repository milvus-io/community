---
id: milvus-3-0-embedding-model-migration.md
title: 如何在 Milvus 中切換嵌入模型而不重建您的 Collection
author: Jack Li
date: 2026-10-22T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/How_to_Switch_Embedding_Models_cover_image_1f20d44e26.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, embedding model migration, RAG retrieval, vector field updates,
  embedding model evaluation
meta_title: |
  How to Switch Embedding Models in Milvus Without Rebuilding Your Collection
desc: 了解如何在 Milvus 3.0 中升級嵌入模型，同時保持搜尋服務在線，並運用向量回填、檢索評估、漸進式部署與回滾機制。
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>升級嵌入模型意味著在搜尋請求持續送達的同時，為既有文件重新產生向量。您還需要評估替代模型，並保留一種方式，以便在其檢索品質或延遲不符合要求時進行回滾。</p>
<p>Milvus 3.0 讓您可以在線上新增和移除向量欄位。您可以先讓目前的模型持續服務查詢，同時用替代模型的向量填入另一個欄位、評估結果，然後逐步切換流量。本教學將對文件知識庫執行此流程，將模型從 BGE-small-en-v1.5 升級至 BGE-base-en-v1.5。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">圖 1. 嵌入模型遷移的六個階段。</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">設定實驗<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>本範例使用 BEIR 的 SciFact 資料集：5,183 篇科學文件，以及 300 個帶有相關性判斷的測試查詢。每篇文件的標題與摘要組成一個文字區塊，並儲存為一個實體。在整個遷移過程中，主鍵、分塊與文字準備方式保持不變，以便評估能單獨反映模型變更的影響。</p>
<p>請使用以下環境來重現所附的實驗：</p>
<ul>
<li>Milvus 3.0.2 與 PyMilvus 3.0.2。</li>
<li>Linux x86_64、Python 3.12 與 uv。設定指令會安裝鎖定的相依套件。</li>
<li>透過 Sentence Transformers 與 <code translate="no">pymilvus.model</code> 0.3.4 在 CPU 上以 FP32 進行推論。</li>
<li>首次執行時需具備網路連線，以下載 SciFact 資料集與兩個 BGE 模型。</li>
</ul>
<p>請先準備一個可存取的 Milvus 3.0.2 實例。如果需要新的實例，請依照隨附儲存庫中的 Docker Compose 設定進行。接著取得程式碼並執行實驗：</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>如有需要，請將 <code translate="no">--uri</code> 替換為您的 Milvus 端點。此指令碼會下載資料，並在一個專用的測試集合中執行完整遷移流程，包括評估、流量切換、回滾檢查，以及移除舊欄位。</p>
<p>成功執行後會以狀態碼 <code translate="no">0</code> 結束。請檢查 <code translate="no">artifacts/LATEST_SUCCESS</code> 以取得執行目錄，並確認其中的 <code translate="no">summary.json</code> 包含 <code translate="no">"success": true</code>。</p>
<p>以下程式碼片段說明此指令碼所實作的各階段。執行指令碼後，您不需要再次執行這些片段。它們共用相同的用戶端、模型實例與集合名稱。步驟 5 中的 HTTP 範例說明此指令碼的介面；自動化執行會自行處理這些請求。</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">步驟 1：使用目前模型建立檢索<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>角色</strong></th><th><strong>模型</strong></th><th><strong>維度</strong></th></tr>
</thead>
<tbody>
<tr><td>目前模型</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>替代模型</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>表 1. 嵌入模型及其輸出維度。</p>
<p>兩個模型每個輸入最多接受 512 個 token；較長的輸入會被截斷。所報告的檢索指標採用此限制以及先前描述的文字準備方式。</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">初始化模型與用戶端</h3><p>使用 <code translate="no">SentenceTransformerEmbeddingFunction</code> 載入兩個模型。程式碼透過儲存庫中的 <code translate="no">MODEL_REVISIONS</code> 固定其修訂版本。在整個教學中，<code translate="no">model_a</code>、<code translate="no">vector_a</code> 與路由 <code translate="no">"A"</code> 均指 BGE-small-en-v1.5；其 B 對應項目則指 BGE-base-en-v1.5。</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> torch
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> DataType, MilvusClient
<span class="hljs-keyword">from</span> pymilvus.model.dense <span class="hljs-keyword">import</span> SentenceTransformerEmbeddingFunction
<span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> MODEL_REVISIONS

torch.set_num_threads(<span class="hljs-number">2</span>)

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)
name = <span class="hljs-string">"scifact_model_upgrade"</span>
prefix = <span class="hljs-string">"Represent this sentence for searching relevant passages: "</span>

options = <span class="hljs-built_in">dict</span>(
    device=<span class="hljs-string">"cpu"</span>,
    batch_size=<span class="hljs-number">8</span>,
    normalize_embeddings=<span class="hljs-literal">True</span>,
    query_instruction=prefix,
    doc_instruction=<span class="hljs-string">""</span>,
    cache_folder=<span class="hljs-string">"./models"</span>,
)

model_a = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-small-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"A"</span>],
    **options,
)

model_b = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-base-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"B"</span>],
    **options,
)

model_a.model.max_seq_length = <span class="hljs-number">512</span>
model_b.model.max_seq_length = <span class="hljs-number">512</span>
<button class="copy-code-btn"></button></code></pre>
<p>查詢指令透過 <code translate="no">query_instruction</code> 設定一次。查詢文字請使用 <code translate="no">encode_queries()</code>，文件文字請使用 <code translate="no">encode_documents()</code>；這些方法會套用適當的指令設定。</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">建立集合並插入文件</h3><p>初始集合會儲存文件 ID、標題、來源文字，以及目前模型的向量：</p>
<table>
<thead>
<tr><th><strong>欄位</strong></th><th><strong>類型</strong></th><th><strong>內容</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR 主鍵</td><td>SciFact 文件 ID，遷移期間保持不變</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>搜尋結果中回傳的文件標題</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>作為嵌入輸入的標題、換行與摘要</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR，384 維</td><td>由 BGE-small-en-v1.5 產生的嵌入</td></tr>
</tbody>
</table>
<p align="center">表 2. 初始集合欄位。</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>儲存庫中的 <code translate="no">load_data()</code> 輔助函式會從 BEIR 下載完整語料庫。將每份文件轉換為一個實體、產生其目前模型的嵌入，然後分批插入記錄：</p>
<pre><code translate="no" class="language-sql"><span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> load_data

docs, queries, qrels = load_data()

rows = [
    {
        <span class="hljs-string">"id"</span>: d[<span class="hljs-string">"_id"</span>],
        <span class="hljs-string">"title"</span>: d[<span class="hljs-string">"title"</span>],
        <span class="hljs-string">"text"</span>: d[<span class="hljs-string">"title"</span>] + <span class="hljs-string">"\n"</span> + d[<span class="hljs-string">"text"</span>],
    }
    <span class="hljs-keyword">for</span> d <span class="hljs-keyword">in</span> docs
]

<span class="hljs-keyword">for</span> start <span class="hljs-keyword">in</span> <span class="hljs-built_in">range</span>(<span class="hljs-number">0</span>, <span class="hljs-built_in">len</span>(rows), <span class="hljs-number">32</span>):
    batch = rows[start:start + <span class="hljs-number">32</span>]
    vectors = model_a.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
    client.insert(
        name,
        data=[
            {**r, <span class="hljs-string">"vector_a"</span>: v.tolist()}
            <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
        ],
    )
<button class="copy-code-btn"></button></code></pre>
<p>在 <code translate="no">vector_a</code> 上建立 HNSW 索引並載入集合。此輔助函式也會在步驟 2 中建立替代欄位的索引。</p>
<pre><code translate="no" class="language-python"><span class="hljs-function">def <span class="hljs-title">create_vector_index</span>(<span class="hljs-params">field</span>):
    <span class="hljs-keyword">params</span></span> = client.prepare_index_params()
    <span class="hljs-keyword">params</span>.add_index(
        field_name=field,
        index_name=field + <span class="hljs-string">"_hnsw"</span>,
        index_type=<span class="hljs-string">"HNSW"</span>,
        metric_type=<span class="hljs-string">"COSINE"</span>,
        <span class="hljs-keyword">params</span>={<span class="hljs-string">"M"</span>: <span class="hljs-number">16</span>, <span class="hljs-string">"efConstruction"</span>: <span class="hljs-number">100</span>},
    )
    client.create_index(name, index_params=<span class="hljs-keyword">params</span>)

client.flush(name)
create_vector_index(<span class="hljs-string">"vector_a"</span>)
client.load_collection(name)
<button class="copy-code-btn"></button></code></pre>
<p>集合已可進行搜尋，搜尋時會以 BGE-small-en-v1.5 編碼查詢，並以 <code translate="no">vector_a</code> 為目標。在準備替代模型的同時，請持續讓這組配對服務請求。</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">步驟 2：新增替代向量欄位<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 產生 384 維向量；BGE-base-en-v1.5 產生 768 維向量。因此，替代模型需要自己的欄位與索引。將其向量寫入 <code translate="no">vector_a</code> 會無法通過維度驗證。即使維度相同，不同模型的嵌入一般而言也不應共用同一個檢索空間。</p>
<p>保留 <code translate="no">vector_a</code>，然後新增 <code translate="no">vector_b</code> 並建立其索引：</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>新增的欄位必須使用 <code translate="no">nullable=True</code>。既有記錄尚無替代模型向量，因此 Milvus 會將該值表示為 <code translate="no">NULL</code>。新增欄位不會執行嵌入推論；應用程式必須自行計算並寫入向量。查詢仍使用目前模型與 <code translate="no">vector_a</code>。</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">步驟 3：回填替代向量<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>分批讀取來源文字，使用 BGE-base-en-v1.5 進行編碼，並以既有的主鍵將向量寫入 <code translate="no">vector_b</code>。設定 <code translate="no">partial_update=True</code>，以保留每次 upsert 中未包含的標題、來源文字與 <code translate="no">vector_a</code> 值。</p>
<p>如果來源文字由另一個系統持有，請從該處取得，並以主鍵將其與 Milvus 記錄進行比對。</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
    name,
    <span class="hljs-built_in">filter</span>=<span class="hljs-string">""</span>,
    output_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"text"</span>],
    batch_size=<span class="hljs-number">32</span>,
    consistency_level=<span class="hljs-string">"Strong"</span>,
)

first_batch = <span class="hljs-literal">True</span>

<span class="hljs-keyword">try</span>:
    <span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
        batch = iterator.<span class="hljs-built_in">next</span>()
        <span class="hljs-keyword">if</span> <span class="hljs-keyword">not</span> batch:
            <span class="hljs-keyword">break</span>

        vectors = model_b.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
        client.upsert(
            name,
            data=[
                {<span class="hljs-string">"id"</span>: r[<span class="hljs-string">"id"</span>], <span class="hljs-string">"vector_b"</span>: v.tolist()}
                <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
            ],
            partial_update=<span class="hljs-literal">True</span>,
        )

        <span class="hljs-keyword">if</span> first_batch:
            client.flush(name)
            client.load_collection(
                name,
                load_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"text"</span>, <span class="hljs-string">"vector_a"</span>, <span class="hljs-string">"vector_b"</span>],
            )
            client.refresh_load(name)
            first_batch = <span class="hljs-literal">False</span>
<span class="hljs-keyword">finally</span>:
    iterator.close()
<button class="copy-code-btn"></button></code></pre>
<p>在第一個批次之後，此範例將 <code translate="no">vector_b</code> 納入已載入的欄位，並重新整理載入。原始實驗驗證了可透過此欄位檢索回填的記錄，而 <code translate="no">vector_b</code> 仍為 <code translate="no">NULL</code> 的記錄則會被排除在以該欄位進行的搜尋之外。</p>
<p>評估使用固定的語料庫。在實際運作的應用程式中，您也必須同步回填期間新增或變更的文件。在整個回溯視窗期間維持目前模型向量的最新狀態，並在轉移流量前確認替代模型向量已跟上進度。</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">步驟 4：驗證回填並比較檢索結果<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在將流量導向替代模型之前，請確認所有必要向量皆已寫入、增量同步已完成、新索引已就緒，且 <code translate="no">vector_b</code> 已載入。搜尋新欄位以驗證檢索結果。完整指令碼也會逐筆檢查已儲存的文字與向量。如果任何檢查失敗，請繼續使用目前模型。</p>
<p>以下片段會刷新集合、重新整理載入，並等待替代欄位的索引最多 180 秒完成：</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time

client.flush(name)
client.refresh_load(name)

deadline = time.monotonic() + <span class="hljs-number">180</span>
<span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
    state = client.describe_index(name, <span class="hljs-string">"vector_b_hnsw"</span>)
    <span class="hljs-keyword">if</span> (
        state.get(<span class="hljs-string">"state"</span>) == <span class="hljs-string">"Finished"</span>
        <span class="hljs-keyword">and</span> state.get(<span class="hljs-string">"pending_index_rows"</span>, <span class="hljs-number">0</span>) == <span class="hljs-number">0</span>
    ):
        <span class="hljs-keyword">break</span>
    <span class="hljs-keyword">if</span> time.monotonic() &gt; deadline:
        <span class="hljs-keyword">raise</span> TimeoutError(<span class="hljs-built_in">str</span>(state))
    time.sleep(<span class="hljs-number">1</span>)
<button class="copy-code-btn"></button></code></pre>
<p>索引就緒狀態本身並不能確認每份文件都有替代向量。在評估或切換流量之前，請先完成回填檢查。</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">在相同查詢上評估兩個模型</h3><p>此實驗在全部 300 個 SciFact 測試查詢上比較兩項指標：</p>
<ul>
<li><strong>Recall@10</strong> 衡量前 10 筆結果中檢索到的相關文件比例。</li>
<li><strong>nDCG@10</strong> 同時考量這些結果中的相關性與排名位置。</li>
</ul>
<p>兩項指標皆以所有查詢的平均值表示。請使用產生目標欄位文件向量的模型來編碼每個查詢。對於替代模型，請以原始查詢文字呼叫 <code translate="no">encode_queries()</code>；該方法會套用初始化時設定的指令，因此請勿再自行前置該指令。</p>
<pre><code translate="no" class="language-python">query_ids = <span class="hljs-built_in">sorted</span>(qrels, key=<span class="hljs-built_in">int</span>)
query_vectors_b = model_b.encode_queries([
    queries[qid] <span class="hljs-keyword">for</span> qid <span class="hljs-keyword">in</span> query_ids
])
results_b = client.search(
    name,
    anns_field=<span class="hljs-string">"vector_b"</span>,
    data=[v.tolist() <span class="hljs-keyword">for</span> v <span class="hljs-keyword">in</span> query_vectors_b],
    limit=<span class="hljs-number">10</span>,
    search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
    consistency_level=<span class="hljs-string">"Strong"</span>,
)
<button class="copy-code-btn"></button></code></pre>
<p>對於基線，請使用 <code translate="no">model_a</code> 編碼相同查詢並搜尋 <code translate="no">vector_a</code>。完整指令碼會計算指標，並儲存相關性判斷、檢索到的文件 ID 與各查詢結果，以便您檢視個別的改善與退步情形。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">圖 2：模型升級前後在 SciFact 上的檢索品質。
</p><p>在原始實驗中，Recall@10 從 0.8362 提升至 0.8742，nDCG@10 從 0.7127 提升至 0.7404。這些結果僅適用於此語料庫、查詢集與組態。在將正式流量切換過去之前，請在您自己的工作負載上評估替代模型。</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">步驟 5：轉移流量並保留回溯機制<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一旦驗證通過，請將一小部分請求導向替代模型。在提高比例之前，監控檢索品質、延遲與錯誤率。在觀察期間，維持目前模型可供推論使用，並讓目前模型的文件向量保持在最新狀態。</p>
<p>將每個模型與其目標向量欄位綁定為一個檢索版本。在請求開始時解析此配對，並同時用於查詢編碼與搜尋；這樣一來，預設路由的變更就不會在執行途中改變請求的組態。</p>
<pre><code translate="no" class="language-python">routes = {
    <span class="hljs-string">"A"</span>: (model_a, <span class="hljs-string">"vector_a"</span>),
    <span class="hljs-string">"B"</span>: (model_b, <span class="hljs-string">"vector_b"</span>),
}

<span class="hljs-keyword">def</span> <span class="hljs-title function_">search</span>(<span class="hljs-params">question, version</span>):
    model, field = routes[version]  <span class="hljs-comment"># Fix the model-field pair at request start.</span>
    vector = model.encode_queries([question])[<span class="hljs-number">0</span>].tolist()
    <span class="hljs-keyword">return</span> client.search(
        name,
        data=[vector],
        anns_field=field,
        limit=<span class="hljs-number">10</span>,
        output_fields=[<span class="hljs-string">"title"</span>],
        search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
        consistency_level=<span class="hljs-string">"Strong"</span>,
    )
<button class="copy-code-btn"></button></code></pre>
<p>實驗的 HTTP 介面接受明確的版本參數。將 <code translate="no">version</code> 設為 <code translate="no">"B"</code>，即可選用 BGE-base-en-v1.5 與 <code translate="no">vector_b</code>：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>HTTP 伺服器只有在實驗指令碼執行期間才會運作。這些指令僅用於說明其介面；在自動化執行期間手動變更路由，可能會干擾實驗。</p>
<p>實驗以 30 個請求檢查混合版本路由：其中 6 個使用替代模型，24 個使用目前模型。這可驗證低並行下的路由行為；但不代表已具備正式環境可用性，也未以真實使用者衡量檢索品質。</p>
<p>在正式環境中，請依使用者、租戶或工作階段來一致地分配流量。當漸進式發布通過驗證後，將替代檢索版本設為預設：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>如果在觀察期間，檢索品質、延遲或錯誤率未達標準，請將後續請求重新導向至目前模型：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>請保留兩個向量欄位、解決問題，並在再次嘗試切換之前，重複步驟 4 的驗證。</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">步驟 6：移除舊向量欄位<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>觀察期結束後，確認不再需要回溯。將所有請求導向替代模型，停止寫入目前模型的向量，並等待所有使用目前模型的進行中請求完成。然後移除 <code translate="no">vector_a</code>：</p>
<pre><code translate="no" class="language-python">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>請確認 <code translate="no">describe_collection()</code> 不再列出 <code translate="no">vector_a</code>，且 <code translate="no">list_indexes()</code> 不再列出 <code translate="no">vector_a_hnsw</code>。在原始實驗中，刪除作業移除了該欄位及其關聯索引，同時保留 <code translate="no">vector_b</code>、文件 ID、標題與原始文字。僅含替代模型向量的新記錄仍可被搜尋。</p>
<p>刪除欄位後，簡單的回溯路徑便告結束：僅變更路由將無法再回復目前模型的檢索。此實驗在低並行下使用固定的觀察間隔；正式環境部署則需要請求計數或排空機制，以確認舊版請求已完成。</p>
<p>物件儲存中的實體空間稍後會由背景程序回收。在遷移期間，請為兩組向量與索引編列預算，並將額外的嵌入推論成本納入考量。</p>
<h2 id="Complete-the-migration" class="common-anchor-header">完成遷移<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>當搜尋使用 BGE-base-en-v1.5 搭配 <code translate="no">vector_b</code>、新的寫入會填入該欄位，且未使用的欄位與索引皆已移除時，遷移即完成。在回填、評估與逐步發布期間同時保留兩個檢索版本，可讓您在正式採用前有時間驗證替代模型。在規劃您自己的模型升級時，請使用具代表性的語料庫與查詢集，遵循相同的流程。</p><h2 id="References" class="common-anchor-header">參考資料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">完整的實驗與重現說明</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Milvus 模型整合函式庫</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR 與 SciFact 資料集</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE 模型規格與查詢說明</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Milvus 集合結構變更</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Milvus 部分更新</a></p>
