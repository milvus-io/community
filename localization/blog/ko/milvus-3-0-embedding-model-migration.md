---
id: milvus-3-0-embedding-model-migration.md
title: Milvus에서 컬렉션을 재구축하지 않고 임베딩 모델을 전환하는 방법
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
desc: >-
  Milvus 3.0에서 검색 서비스를 중단하지 않고 임베딩 모델을 업그레이드하는 방법을 알아보세요: 벡터 백필, 검색 평가, 단계적 롤아웃,
  롤백을 포함합니다.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>임베딩 모델을 업그레이드한다는 것은 검색 요청이 계속 도착하는 동안 기존 문서의 벡터를 다시 생성하는 것을 의미합니다. 또한 교체 모델을 평가하고, 검색 품질이나 지연 시간이 기준에 미치지 못할 경우 롤백할 방법을 유지해야 합니다.</p>
<p>Milvus 3.0을 사용하면 온라인으로 벡터 필드를 추가하고 제거할 수 있습니다. 현재 모델이 쿼리를 계속 처리하도록 유지하면서 별도의 필드에 교체 모델의 벡터를 채우고, 결과를 평가한 후 트래픽을 점진적으로 전환할 수 있습니다. 이 튜토리얼은 문서 지식 베이스에서 BGE-small-en-v1.5를 BGE-base-en-v1.5로 업그레이드하는 과정을 다룹니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">그림 1. 임베딩 모델 마이그레이션의 여섯 단계.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">실험 설정<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이 예제는 관련성 판단이 포함된 5,183개의 과학 문서와 300개의 테스트 쿼리로 구성된 BEIR의 SciFact 데이터셋을 사용합니다. 각 문서의 제목과 초록이 하나의 텍스트 청크를 이루며, 하나의 엔티티로 저장됩니다. 마이그레이션 전반에 걸쳐 기본 키, 청크 분할, 텍스트 준비를 동일하게 유지하여 모델 변경의 영향만 평가에 반영되도록 합니다.</p>
<p>제공된 실험을 재현하려면 다음 환경을 사용합니다:</p>
<ul>
<li>Milvus 3.0.2 및 PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 및 uv. 설정 명령이 고정된(pinned) 종속성을 설치합니다.</li>
<li>Sentence Transformers 및 <code translate="no">pymilvus.model</code> 0.3.4를 통한 FP32 CPU 추론.</li>
<li>최초 실행 시 SciFact 데이터셋과 두 BGE 모델을 다운로드하기 위한 네트워크 액세스.</li>
</ul>
<p>액세스 가능한 Milvus 3.0.2 인스턴스로 시작합니다. 새 인스턴스가 필요하면 함께 제공되는 저장소의 Docker Compose 설정을 따르세요. 그런 다음 코드를 받아 실험을 실행합니다:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs_built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>필요한 경우 <code translate="no">--uri</code>를 자신의 Milvus 엔드포인트로 바꾸세요. 이 스크립트는 데이터를 다운로드하고 전용 테스트 컬렉션에서 평가, 트래픽 전환, 롤백 확인, 기존 필드 제거를 포함한 전체 마이그레이션을 실행합니다.</p>
<p>실행이 성공하면 상태 코드 <code translate="no">0</code>으로 종료됩니다. <code translate="no">artifacts/LATEST_SUCCESS</code>에서 실행 디렉터리를 확인하고 해당 디렉터리의 <code translate="no">summary.json</code>에 <code translate="no">"success": true</code>가 포함되어 있는지 확인합니다.</p>
<p>아래 스니펫은 스크립트가 구현하는 단계를 설명합니다. 스크립트를 실행한 후에는 다시 실행할 필요가 없습니다. 동일한 클라이언트, 모델 인스턴스 및 컬렉션 이름을 공유합니다. 5단계의 HTTP 예제는 스크립트의 인터페이스를 보여주며, 자동 실행은 해당 요청을 자체적으로 제어합니다.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">1단계: 현재 모델로 검색 구축<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>역할</strong></th><th><strong>모델</strong></th><th><strong>차원</strong></th></tr>
</thead>
<tbody>
<tr><td>현재 모델</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>교체 모델</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p align="center">표 1. 임베딩 모델 및 출력 차원.
</p><p>두 모델 모두 입력당 최대 512개의 토큰을 허용하며, 더 긴 입력은 잘립니다. 보고된 검색 지표는 이 제한과 앞서 설명한 텍스트 준비 방식을 사용합니다.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">모델 및 클라이언트 초기화</h3><p>두 모델을 모두 <code translate="no">SentenceTransformerEmbeddingFunction</code>으로 로드합니다. 코드는 저장소의 <code translate="no">MODEL_REVISIONS</code>를 통해 모델 리비전을 고정합니다. 이 튜토리얼 전체에서 <code translate="no">model_a</code>, <code translate="no">vector_a</code> 및 라우트 <code translate="no">"A"</code>는 BGE-small-en-v1.5를 가리키며, B 접미사가 붙은 항목은 BGE-base-en-v1.5를 가리킵니다.</p>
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
<p>쿼리 지침은 <code translate="no">query_instruction</code>을 통해 한 번만 구성합니다. 쿼리 텍스트에는 <code translate="no">encode_queries()</code>를, 문서 텍스트에는 <code translate="no">encode_documents()</code>를 사용합니다. 이 메서드는 적절한 지침 설정을 적용합니다.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">컬렉션 생성 및 문서 삽입</h3><p>초기 컬렉션은 문서 ID, 제목, 원본 텍스트 및 현재 모델의 벡터를 저장합니다:</p>
<table>
<thead>
<tr><th><strong>필드</strong></th><th><strong>유형</strong></th><th><strong>내용</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR 기본 키</td><td>마이그레이션 중에도 변경되지 않는 SciFact 문서 ID</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>검색 결과에 반환되는 문서 제목</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>임베딩 입력으로 사용되는 제목, 줄바꿈, 초록</td></tr>
<tr><td>vector_a</td><td>384차원 FLOAT_VECTOR</td><td>BGE-small-en-v1.5로 생성된 임베딩</td></tr>
</tbody>
</table>
<p align="center">표 2. 초기 컬렉션 필드.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>저장소의 <code translate="no">load_data()</code> 헬퍼가 BEIR에서 전체 코퍼스를 다운로드합니다. 각 문서를 엔티티로 변환하고 현재 모델의 임베딩을 생성한 다음 레코드를 배치 단위로 삽입합니다:</p>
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
<p><code translate="no">vector_a</code>에 HNSW 인덱스를 만들고 컬렉션을 로드합니다. 헬퍼는 2단계에서 교체 필드의 인덱스도 생성합니다.</p>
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
<p>컬렉션은 BGE-small-en-v1.5로 쿼리를 인코딩하고 <code translate="no">vector_a</code>를 대상으로 하는 검색에 사용할 준비가 되었습니다. 교체 모델을 준비하는 동안 이 쌍이 요청을 계속 처리하도록 유지합니다.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">2단계: 교체 벡터 필드 추가<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5는 384차원 벡터를 생성하고 BGE-base-en-v1.5는 768차원 벡터를 생성합니다. 따라서 교체 모델에는 자체 필드와 인덱스가 필요합니다. <code translate="no">vector_a</code>에 해당 벡터를 쓰면 차원 검증에 실패합니다. 차원이 일치하더라도 서로 다른 모델의 임베딩은 일반적으로 검색 공간을 공유해서는 안 됩니다.</p>
<p><code translate="no">vector_a</code>를 유지한 다음 <code translate="no">vector_b</code>를 추가하고 해당 인덱스를 생성합니다:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>추가된 필드는 <code translate="no">nullable=True</code>를 사용해야 합니다. 기존 레코드에는 아직 교체 모델 벡터가 없으므로 Milvus는 해당 값을 <code translate="no">NULL</code>로 표현합니다. 필드를 추가한다고 해서 임베딩 추론이 실행되는 것은 아니며, 애플리케이션이 직접 벡터를 계산하고 작성해야 합니다. 쿼리는 여전히 현재 모델과 <code translate="no">vector_a</code>를 사용합니다.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">3단계: 교체 벡터 백필<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>원본 텍스트를 배치 단위로 읽고 BGE-base-en-v1.5로 인코딩한 다음 기존 기본 키를 사용하여 벡터를 <code translate="no">vector_b</code>에 씁니다. <code translate="no">partial_update=True</code>를 설정하면 각 업서트에서 생략된 제목, 원본 텍스트 및 <code translate="no">vector_a</code> 값이 보존됩니다.</p>
<p>원본 텍스트가 다른 시스템에 있다면 해당 시스템에서 가져온 뒤 기본 키를 기준으로 Milvus 레코드와 매칭합니다.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>첫 번째 배치 이후, 예제는 로드된 필드에 <code translate="no">vector_b</code>를 포함하고 로드를 새로고침합니다. 소스 실험에서는 백필된 레코드가 이 필드를 통해 검색 가능한 반면, <code translate="no">vector_b</code>가 여전히 <code translate="no">NULL</code>인 레코드는 해당 필드 검색에서 제외되는 것을 확인합니다.</p>
<p>평가에는 고정 코퍼스(corpus)가 사용됩니다. 실제 운영 애플리케이션에서는 백필 중에 생성되거나 변경된 문서도 동기화해야 합니다. 롤백 기간 전체에 걸쳐 현재 모델의 벡터를 최신 상태로 유지하고, 트래픽을 전환하기 전에 교체 모델의 벡터가 따라잡았는지 확인하세요.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">4단계: 백필 검증 및 검색 결과 비교<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>교체 모델로 트래픽을 보내기 전에 필요한 모든 벡터가 기록되었는지, 증분 동기화가 완료되었는지, 새 인덱스가 준비되었는지, 그리고 <code translate="no">vector_b</code>가 로드되었는지 확인하세요. 새 필드를 검색하여 검색 품질을 확인합니다. 전체 스크립트는 저장된 텍스트와 벡터도 레코드 단위로 검사합니다. 어떤 검사라도 실패하면 계속 현재 모델을 사용하세요.</p>
<p>다음 코드 조각은 컬렉션을 플러시하고 로드를 새로고침한 다음, 교체 필드의 인덱스가 완료될 때까지 최대 180초 동안 대기합니다:</p>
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
<p>인덱스가 준비된 상태만으로는 모든 문서에 교체 벡터가 있다는 것이 보장되지 않습니다. 평가하거나 트래픽을 전환하기 전에 백필 검사를 완료하세요.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">동일한 쿼리로 두 모델 평가</h3><p>실험은 SciFact 테스트 쿼리 300개 전체에 대해 두 가지 지표를 비교합니다.</p>
<ul>
<li><strong>Recall@10</strong>은 상위 10개 결과에서 검색된 관련 문서의 비율을 측정합니다.</li>
<li><strong>nDCG@10</strong>은 해당 결과 내에서 관련성과 순위 위치를 모두 고려합니다.</li>
</ul>
<p>두 지표 모두 모든 쿼리에 걸쳐 평균을 냅니다. 각 쿼리는 대상 필드의 문서 벡터를 생성한 모델로 인코딩하세요. 교체 모델의 경우 원시 쿼리 텍스트로 <code translate="no">encode_queries()</code>를 호출합니다. 초기화 중에 구성된 지시문(instruction)이 적용되므로 지시문을 다시 앞에 붙이지 마세요.</p>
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
<p>기준선(baseline)의 경우 동일한 쿼리를 <code translate="no">model_a</code>로 인코딩하고 <code translate="no">vector_a</code>를 검색합니다. 전체 스크립트는 지표를 계산하고 관련성 판정, 검색된 문서 ID, 쿼리별 결과를 저장하므로 개별 개선 및 성능 저하를 확인할 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">그림 2. 모델 업그레이드 전후 SciFact의 검색 품질.
</p><p>소스 실험에서 Recall@10은 0.8362에서 0.8742로, nDCG@10은 0.7127에서 0.7404로 증가했습니다. 이 결과는 해당 코퍼스, 쿼리 세트, 구성에만 적용됩니다. 프로덕션 트래픽을 전환하기 전에 실제 워크로드에서 교체 모델을 평가하세요.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">5단계: 트래픽 전환 및 롤백 유지<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>검증이 통과되면 요청의 일부를 교체 모델로 보냅니다. 비율을 늘리기 전에 검색 품질, 지연 시간, 오류율을 모니터링하세요. 관찰 기간 동안 현재 모델의 추론 및 문서 벡터를 최신 상태로 유지하세요.</p>
<p>각 모델을 대상 벡터 필드에 하나의 검색 버전으로 바인딩하세요. 요청 시작 시 이 쌍을 결정하고 쿼리 인코딩과 검색 모두에 사용합니다. 그러면 기본 라우트가 변경되어도 실행 중에 요청 구성이 바뀌지 않습니다.</p>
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
<p>실험의 HTTP 인터페이스는 명시적 버전을 받습니다. <code translate="no">version</code>을 <code translate="no">"B"</code>로 설정하면 BGE-base-en-v1.5와 <code translate="no">vector_b</code>가 선택됩니다:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>HTTP 서버는 실험 스크립트가 실행되는 동안에만 동작합니다. 이 명령들은 인터페이스를 보여주기 위한 것입니다. 자동 실행 중 수동 라우팅 변경은 실험을 방해할 수 있습니다.</p>
<p>실험은 30개의 요청으로 혼합 버전 라우팅을 확인합니다. 6개는 교체 모델을, 24개는 현재 모델을 사용합니다. 이는 낮은 동시성에서 라우팅 동작을 검증할 뿐이며, 프로덕션 가용성을 입증하거나 실제 사용자로 검색 품질을 측정하지는 않습니다.</p>
<p>프로덕션에서는 사용자, 테넌트, 세션별로 트래픽을 일관되게 배정하세요. 점진적 배포가 검증을 통과하면 교체 검색 버전을 기본값으로 설정합니다:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>관찰 기간 동안 검색 품질, 지연 시간, 오류율이 기준에 미치지 못하면 이후 요청을 현재 모델로 다시 라우팅하세요:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>두 벡터 필드를 유지하고 문제를 해결한 다음, 다시 전환을 시도하기 전에 4단계의 검증을 반복하세요.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">6단계: 이전 벡터 필드 제거<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>관찰 기간이 끝나면 롤백이 더 이상 필요하지 않은지 확인하세요. 모든 요청을 교체 모델로 라우팅하고, 현재 모델 벡터 쓰기를 중단하며, 현재 모델을 사용하는 진행 중인 요청이 모두 완료될 때까지 기다립니다. 그런 다음 <code translate="no">vector_a</code>를 제거하세요:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">describe_collection()</code>에서 더 이상 <code translate="no">vector_a</code>가 표시되지 않고, <code translate="no">list_indexes()</code>에서 더 이상 <code translate="no">vector_a_hnsw</code>가 표시되지 않는지 확인하세요. 소스 실험에서 이 드롭(drop)은 <code translate="no">vector_b</code>, 문서 ID, 제목, 원본 텍스트는 보존하면서 필드와 관련 인덱스를 제거했습니다. 교체 모델 벡터만 있는 새 레코드도 계속 검색할 수 있었습니다.</p>
<p>필드를 제거하면 간단한 롤백 경로는 끝납니다. 라우트만 변경해서는 더 이상 현재 모델 검색을 복원할 수 없습니다. 실험은 낮은 동시성에서 고정된 관찰 간격을 사용합니다. 프로덕션 배포에서는 이전 버전 요청이 완료되었는지 확인하기 위해 요청 카운팅 또는 드레이닝(draining) 메커니즘이 필요합니다.</p>
<p>객체 스토리지의 실제 공간은 이후 백그라운드 프로세스에 의해 회수됩니다. 마이그레이션 기간 동안 두 벡터 세트와 인덱스, 그리고 추가 임베딩 추론 비용을 예산에 반영하세요.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">마이그레이션 완료<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>검색이 <code translate="no">vector_b</code>와 함께 BGE-base-en-v1.5를 사용하고, 새 쓰기가 해당 필드를 채우며, 더 이상 사용되지 않는 필드와 인덱스가 제거되면 마이그레이션이 완료됩니다. 백필, 평가, 롤아웃 전반에 걸쳐 두 검색 버전을 모두 유지하면 새 모델을 확정하기 전에 검증할 시간을 얻을 수 있습니다. 자체 모델 업그레이드를 계획할 때도 대표 코퍼스와 쿼리 세트로 동일한 절차를 사용하세요.</p><h2 id="References" class="common-anchor-header">참고 자료<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">전체 실험 및 재현 지침</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Milvus 모델 통합 라이브러리</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR 및 SciFact 데이터셋</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE 모델 사양 및 쿼리 지침</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Milvus 컬렉션 스키마 변경</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Milvus 부분 업데이트</a></p>
