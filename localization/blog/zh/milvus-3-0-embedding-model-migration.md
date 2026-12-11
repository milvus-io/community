---
id: milvus-3-0-embedding-model-migration.md
title: 如何在不重建 Collection 的情况下切换 Milvus 中的 Embedding 模型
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
desc: 了解如何在 Milvus 3.0 中升级 Embedding 模型，同时保持搜索在线，并掌握向量回填、检索评估、灰度发布和回滚。
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>升级 Embedding 模型意味着为现有文档重新生成向量，同时搜索请求仍持续到达。您还需要评估替代模型，并保留一种回滚方式，以防其检索质量或延迟不达标。</p>
<p>Milvus 3.0 支持在线添加和移除向量字段。您可以让当前模型继续服务查询，同时用替代模型的向量填充一个单独字段，评估结果，并逐步切换流量。本教程以文档知识库为例，演示从 BGE-small-en-v1.5 升级到 BGE-base-en-v1.5 的完整过程。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">图 1. Embedding 模型迁移的六个阶段。</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">设置实验<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>本示例使用 BEIR 的 SciFact 数据集：5,183 篇科学文档和 300 条带有相关性标注的测试查询。每篇文档的标题和摘要组成一个文本块，作为一个实体存储。在整个迁移过程中，主键、分块和文本准备保持不变，以便评估结果只反映模型变化。</p>
<p>请使用以下环境复现所提供的实验：</p>
<ul>
<li>Milvus 3.0.2 和 PyMilvus 3.0.2。</li>
<li>Linux x86_64、Python 3.12 和 uv。设置命令会安装固定的依赖版本。</li>
<li>通过 Sentence Transformers 和 <code translate="no">pymilvus.model</code> 0.3.4 在 CPU 上进行 FP32 推理。</li>
<li>首次运行时需要网络访问以下载 SciFact 数据集和两个 BGE 模型。</li>
</ul>
<p>从一个可访问的 Milvus 3.0.2 实例开始。如果需要新实例，请按照随附仓库中的 Docker Compose 设置进行操作。然后获取代码并运行实验：</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>如有需要，请将 <code translate="no">--uri</code> 替换为您的 Milvus 端点。脚本会下载数据，并在一个专用的测试 Collection 中运行完整的迁移流程，包括评估、流量切换、回滚检查和旧字段移除。</p>
<p>成功运行会以状态 <code translate="no">0</code> 退出。检查 <code translate="no">artifacts/LATEST_SUCCESS</code> 获取运行目录，并确认其中的 <code translate="no">summary.json</code> 包含 <code translate="no">"success": true</code>。</p>
<p>下面的代码片段解释了脚本实现的各个阶段。运行脚本后，您无需再次执行这些片段。它们共享相同的客户端、模型实例和 Collection 名称。第 5 步中的 HTTP 示例展示了脚本的接口；自动化运行会自行控制这些请求。</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">第 1 步 使用当前模型构建检索<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<table>
<thead>
<tr><th><strong>角色</strong></th><th><strong>模型</strong></th><th><strong>维度</strong></th></tr>
</thead>
<tbody>
<tr><td>当前模型</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>替代模型</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>表 1. Embedding 模型及其输出维度。</p>
<p>两个模型每个输入最多接受 512 个 token；更长的输入会被截断。报告的检索指标使用该限制以及上述文本准备方式。</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">初始化模型和客户端<button data-href="#Initialize-the-models-and-client" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3>
<p>使用 <code translate="no">SentenceTransformerEmbeddingFunction</code> 加载两个模型。代码通过仓库中的 <code translate="no">MODEL_REVISIONS</code> 固定了两个模型的 revision。在本教程中，<code translate="no">model_a</code>、<code translate="no">vector_a</code> 和路由 <code translate="no">"A"</code> 指代 BGE-small-en-v1.5；对应的 B 版本指代 BGE-base-en-v1.5。</p>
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
<p>查询指令通过 <code translate="no">query_instruction</code> 一次性配置。使用 <code translate="no">encode_queries()</code> 处理查询文本，使用 <code translate="no">encode_documents()</code> 处理文档文本；这些方法会应用相应的指令设置。</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">创建 Collection 并插入文档<button data-href="#Create-the-collection-and-insert-documents" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3>
<p>初始 Collection 存储文档 ID、标题、源文本和当前模型的向量：</p>
<table>
<thead>
<tr><th><strong>字段</strong></th><th><strong>类型</strong></th><th><strong>内容</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR 主键</td><td>SciFact 文档 ID，迁移期间保持不变</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>搜索结果中返回的文档标题</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>用作 Embedding 输入的标题、换行符和摘要</td></tr>
<tr><td>vector_a</td><td>384 维 FLOAT_VECTOR</td><td>由 BGE-small-en-v1.5 生成的 Embedding</td></tr>
</tbody>
</table>
<p align="center">表 2. 初始 Collection 字段。
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>仓库中的 <code translate="no">load_data()</code> 辅助函数会从 BEIR 下载完整语料库。将每篇文档转换为一个实体，生成其当前模型的 Embedding，并分批插入记录：</p>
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
<p>在 <code translate="no">vector_a</code> 上创建 HNSW 索引并加载 Collection。该辅助函数还会在第 2 步中创建替代字段的索引。</p>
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
<p>该 Collection 已准备好用于搜索：使用 BGE-small-en-v1.5 编码查询并检索 <code translate="no">vector_a</code>。在准备替代模型期间，让这一配对继续服务请求。</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">第 2 步 添加替代向量字段<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>BGE-small-en-v1.5 生成 384 维向量；BGE-base-en-v1.5 生成 768 维向量。因此，替代模型需要自己的字段和索引。将其向量写入 <code translate="no">vector_a</code> 会因维度校验而失败。即使维度一致，不同模型的 Embeddings 通常也不应共享检索空间。</p>
<p>保留 <code translate="no">vector_a</code>，然后添加 <code translate="no">vector_b</code> 并创建其索引：</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>添加的字段必须使用 <code translate="no">nullable=True</code>。现有记录还没有替代模型向量，因此 Milvus 会将该值表示为 <code translate="no">NULL</code>。添加字段不会运行 Embedding 推理；应用程序必须自行计算并写入向量。查询仍然使用当前模型和 <code translate="no">vector_a</code>。</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">第 3 步 回填替代向量<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>分批读取源文本，使用 BGE-base-en-v1.5 进行编码，然后利用现有主键将向量写入 <code translate="no">vector_b</code>。设置 <code translate="no">partial_update=True</code> 以保留每次 upsert 中未包含的标题、源文本和 <code translate="no">vector_a</code> 值。</p>
<p>如果源文本保存在其他系统中，请从该系统检索源文本，并按主键与 Milvus 中的记录进行匹配。</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>第一批之后，示例在加载的字段中包含了 <code translate="no">vector_b</code> 并刷新加载。源实验验证了可以通过该字段检索回填的记录，而 <code translate="no">vector_b</code> 仍为 <code translate="no">NULL</code> 的记录在搜索该字段时会被排除。</p>
<p>评估使用固定的语料库。在实时应用中，您还必须同步在回填期间创建或更改的文档。在回滚窗口期内保持当前模型向量最新，并在切换流量之前确认替换模型的向量已经赶上。</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">第 4 步：验证回填并比较检索结果<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在将流量切换到替换模型之前，请确认所有必需的向量均已写入、增量同步已完成、新索引已就绪，并且 <code translate="no">vector_b</code> 已加载。搜索新字段以验证检索效果。完整的脚本还会逐条记录检查存储的文本和向量。如果任何检查失败，请继续使用当前模型。</p>
<p>以下代码片段会 flush Collection、刷新加载，并最多等待 180 秒，直到替换字段的索引完成：</p>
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
<p>索引就绪状态本身并不能确认每个文档都已生成替换向量。请在评估或切换流量之前完成回填检查。</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">使用相同的查询评估两个模型</h3><p>该实验比较了全部 300 个 SciFact 测试查询上的两个指标：</p>
<ul>
<li><strong>Recall@10</strong> 衡量前 10 个结果中检索到的相关文档的比例。</li>
<li><strong>nDCG@10</strong> 同时考虑这些结果中的相关性和排名位置。</li>
</ul>
<p>这两个指标均按查询取平均值。每个查询都使用生成目标字段文档向量的模型进行编码。对于替换模型，使用原始查询文本调用 <code translate="no">encode_queries()</code>；它会应用初始化时配置的指令，因此不要再次添加该指令。</p>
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
<p>对于基线，使用 <code translate="no">model_a</code> 对相同的查询进行编码，并搜索 <code translate="no">vector_a</code>。完整的脚本会计算指标，并保存相关性判断、检索到的文档 ID 以及逐查询结果，方便您检查个别改进和回退。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">图 2：SciFact 上模型升级前后的检索质量。
</p><p>在源实验中，Recall@10 从 0.8362 提升到 0.8742，nDCG@10 从 0.7127 提升到 0.7404。这些结果仅适用于该语料库、查询集和配置。在将生产流量切换过去之前，请在您自己的工作负载上评估替换模型。</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">第 5 步：切换流量并保留回滚能力<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一旦验证通过，先将一小部分请求发送到替换模型。在提高该比例之前，监控检索质量、延迟和错误率。在观察期间，保持当前模型可用于推理，并保持其文档向量最新。</p>
<p>将每个模型与其目标向量字段绑定为一个检索版本。在请求开始时解析该配对，并同时用于查询编码和搜索，这样默认路由的变化就不会在请求执行中途改变请求的配置。</p>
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
<p>实验的 HTTP 接口接受显式版本。将 <code translate="no">version</code> 设置为 <code translate="no">"B"</code> 会选择 BGE-base-en-v1.5 和 <code translate="no">vector_b</code>：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>HTTP 服务器仅在实验脚本运行期间运行。这些命令仅用于说明其接口；在自动运行期间手动更改路由可能会干扰实验。</p>
<p>实验使用 30 个请求检查混合版本路由：其中 6 个使用替换模型，24 个使用当前模型。这只能验证低并发下的路由行为，并不能证明生产可用性，也不能衡量真实用户的检索质量。</p>
<p>在生产环境中，请按用户、租户或会话一致地分配流量。当渐进式发布通过验证后，将替换检索版本设为默认版本：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>如果在观察期间检索质量、延迟或错误率不达标，将后续请求路由回当前模型：</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>保留两个向量字段，解决问题，并在再次尝试切换之前重复第 4 步的验证。</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">第 6 步：删除旧的向量字段<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>观察期结束后，确认不再需要回滚。将所有请求路由到替换模型，停止写入当前模型向量，并等待所有使用当前模型的进行中请求完成。然后删除 <code translate="no">vector_a</code>：</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>检查 <code translate="no">describe_collection()</code> 不再列出 <code translate="no">vector_a</code>，并且 <code translate="no">list_indexes()</code> 不再列出 <code translate="no">vector_a_hnsw</code>。在源实验中，该删除操作移除了字段及其关联索引，同时保留了 <code translate="no">vector_b</code>、文档 ID、标题和源文本。仅包含替换模型向量的新记录仍然可以搜索。</p>
<p>删除该字段后，简单的回滚路径即告结束：仅更改路由将无法再恢复当前模型的检索。实验在低并发下使用固定的观察间隔；生产部署需要请求计数或排空机制，以确认旧版本请求已完成。</p>
<p>对象存储中的物理空间稍后由后台进程回收。在迁移期间，请为两组向量和索引以及额外的 Embedding 推理成本做好预算。</p>
<h2 id="Complete-the-migration" class="common-anchor-header">完成迁移<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当搜索使用 BGE-base-en-v1.5 和 <code translate="no">vector_b</code>、新写入会填充该字段、并且未使用的字段和索引已被移除时，迁移即告完成。在回填、评估和发布期间保留两个检索版本，可以让您在最终确认替换前有足够的时间进行验证。在规划您自己的模型升级时，请使用具有代表性的语料库和查询集执行相同的流程。</p><h2 id="References" class="common-anchor-header">参考文献<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">完整的实验和复现说明</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Milvus 模型集成库</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR 与 SciFact 数据集</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE 模型规范与查询说明</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Milvus Collection Schema 更改</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Milvus 部分更新</a></p>
