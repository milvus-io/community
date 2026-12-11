---
id: milvus-3-0-embedding-model-migration.md
title: Milvusでコレクションを再構築せずに埋め込みモデルを切り替える方法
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
  Milvus
  3.0で埋め込みモデルをアップグレードする方法を学びましょう。検索をオンラインに保ちながら、ベクトルバックフィル、検索評価、段階的ロールアウト、ロールバックを実現します。
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>埋め込みモデルのアップグレードとは、検索リクエストが到着し続ける間に、既存ドキュメントのベクトルを再生成することを意味します。また、置き換え後のモデルを評価し、検索品質やレイテンシーが基準に満たない場合にロールバックできる手段も用意しておく必要があります。</p>
<p>Milvus 3.0では、ベクトルフィールドをオンラインで追加・削除できます。現在のモデルでクエリを処理し続けながら、置き換えモデルのベクトルを別のフィールドに投入し、結果を評価して、徐々にトラフィックを切り替えることができます。このチュートリアルでは、ドキュメント知識ベースを対象に、BGE-small-en-v1.5からBGE-base-en-v1.5へのアップグレードというプロセスを説明します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">図1. 埋め込みモデル移行の6つのステージ。</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">実験のセットアップ<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>この例では、BEIRのSciFactデータセットを使用します。5,183件の科学ドキュメントと、関連性判定付きの300件のテストクエリで構成されます。各ドキュメントのタイトルとアブストラクトが1つのテキストチャンクを形成し、1つのエンティティとして格納されます。主キー、チャンキング、テキスト準備は移行全体を通じて変わらないため、評価はモデルの変更だけを切り出して行えます。</p>
<p>提供された実験を再現するには、次の環境を使用してください。</p>
<ul>
<li>Milvus 3.0.2とPyMilvus 3.0.2。</li>
<li>Linux x86_64、Python 3.12、uv。セットアップコマンドは固定された依存関係をインストールします。</li>
<li>Sentence Transformersと<code translate="no">pymilvus.model</code> 0.3.4によるFP32のCPU推論。</li>
<li>初回実行時にSciFactデータセットと2つのBGEモデルをダウンロードするためのネットワークアクセス。</li>
</ul>
<p>アクセス可能なMilvus 3.0.2インスタンスから始めます。新しいインスタンスが必要な場合は、付属のリポジトリにあるDocker Composeセットアップに従ってください。次にコードを取得して実験を実行します。</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>必要に応じて、<code translate="no">--uri</code>を自分のMilvusエンドポイントに置き換えてください。スクリプトはデータをダウンロードし、評価、トラフィック切り替え、ロールバックチェック、旧フィールドの削除を含む完全な移行を専用のテストコレクションで実行します。</p>
<p>実行が成功すると、ステータス<code translate="no">0</code>で終了します。<code translate="no">artifacts/LATEST_SUCCESS</code>で実行ディレクトリを確認し、その中の<code translate="no">summary.json</code>に<code translate="no">"success": true</code>が含まれていることを確認してください。</p>
<p>以下のスニペットは、スクリプトが実装する各ステージを説明しています。スクリプトを実行した後、これらを再度実行する必要はありません。これらは同じクライアント、モデルインスタンス、コレクション名を共有します。ステップ5のHTTP例はスクリプトのインターフェースを示しており、自動実行ではそれらのリクエストをスクリプト自身が制御します。</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">ステップ1 現在のモデルで検索を構築する<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>役割</strong></th><th><strong>モデル</strong></th><th><strong>次元数</strong></th></tr>
</thead>
<tbody>
<tr><td>現在のモデル</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>置き換えモデル</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>表1. 埋め込みモデルとその出力次元数。</p>
<p>どちらのモデルも入力あたり最大512トークンを受け付け、それより長い入力は切り詰められます。報告されている検索メトリクスは、この制限と上記のテキスト準備を使用しています。</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">モデルとクライアントを初期化する</h3><p>両方のモデルを<code translate="no">SentenceTransformerEmbeddingFunction</code>で読み込みます。コードはリポジトリ内の<code translate="no">MODEL_REVISIONS</code>を通じてそれらのリビジョンを固定しています。このチュートリアルでは、<code translate="no">model_a</code>、<code translate="no">vector_a</code>、ルート<code translate="no">"A"</code>はBGE-small-en-v1.5を指し、Bに対応するものはBGE-base-en-v1.5を指します。</p>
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
<p>クエリ命令は<code translate="no">query_instruction</code>を通じて一度だけ設定されます。クエリテキストには<code translate="no">encode_queries()</code>を、ドキュメントテキストには<code translate="no">encode_documents()</code>を使用してください。これらのメソッドは適切な命令設定を適用します。</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">コレクションを作成してドキュメントを挿入する</h3><p>初期コレクションには、ドキュメントID、タイトル、ソーステキスト、現在のモデルのベクトルが格納されます。</p>
<table>
<thead>
<tr><th><strong>フィールド</strong></th><th><strong>型</strong></th><th><strong>内容</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR 主キー</td><td>SciFactドキュメントID。移行中は変更されません</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>検索結果に返されるドキュメントタイトル</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>埋め込み入力として使用されるタイトル、改行、アブストラクト</td></tr>
<tr><td>vector_a</td><td>384次元のFLOAT_VECTOR</td><td>BGE-small-en-v1.5によって生成された埋め込み</td></tr>
</tbody>
</table>
<p align="center">表2. 初期コレクションのフィールド。
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>リポジトリの<code translate="no">load_data()</code>ヘルパーは、BEIRから完全なコーパスをダウンロードします。各ドキュメントをエンティティに変換し、現在のモデルの埋め込みを生成して、レコードをバッチで挿入します。</p>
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
<p><code translate="no">vector_a</code>にHNSWインデックスを作成し、コレクションをロードします。このヘルパーはステップ2で置き換えフィールドのインデックスも作成します。</p>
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
<p>これでコレクションは、BGE-small-en-v1.5でクエリをエンコードし、<code translate="no">vector_a</code>を対象とする検索の準備ができました。置き換えモデルを準備している間、このペアでリクエストを処理し続けます。</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">ステップ2 置き換えベクトルフィールドを追加する<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5は384次元のベクトルを生成し、BGE-base-en-v1.5は768次元のベクトルを生成します。したがって、置き換えモデルには専用のフィールドとインデックスが必要です。そのベクトルを<code translate="no">vector_a</code>に書き込むと、次元の検証に失敗します。たとえ次元が一致していても、異なるモデルの埋め込みは一般に同じ検索空間を共有すべきではありません。</p>
<p><code translate="no">vector_a</code>を保持したまま、<code translate="no">vector_b</code>を追加して、そのインデックスを作成します。</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>追加するフィールドは<code translate="no">nullable=True</code>を使用する必要があります。既存のレコードにはまだ置き換えモデルのベクトルがないため、Milvusはその値を<code translate="no">NULL</code>として表現します。フィールドの追加では埋め込み推論は実行されません。アプリケーションがベクトルを計算して書き込む必要があります。クエリは引き続き現在のモデルと<code translate="no">vector_a</code>を使用します。</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">ステップ3 置き換えベクトルをバックフィルする<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ソーステキストをバッチで読み取り、BGE-base-en-v1.5でエンコードし、既存の主キーを使って<code translate="no">vector_b</code>にベクトルを書き込みます。各アップサートで省略されたタイトル、ソーステキスト、<code translate="no">vector_a</code>の値を保持するには、<code translate="no">partial_update=True</code>を設定します。</p>
<p>ソーステキストを別のシステムが保持している場合は、そこで取得し、主キーでMilvusレコードと照合してください。</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>最初のバッチの後、この例では読み込まれるフィールドに <code translate="no">vector_b</code> を含め、ロードを更新しています。元の実験では、バックフィルされたレコードがこのフィールドを通じて取得できる一方、<code translate="no">vector_b</code> がまだ <code translate="no">NULL</code> のレコードはそのフィールドの検索から除外されることを確認しています。</p>
<p>評価では固定コーパスを使用します。実稼働アプリケーションでは、バックフィル中に作成または変更されたドキュメントも同期する必要があります。ロールバック期間中は現在のモデルのベクトルを最新に保ち、トラフィックを切り替える前に置き換え先モデルのベクトルが追いついていることを確認してください。</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">ステップ4 バックフィルを検証し、検索を比較する<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>置き換え先モデルにトラフィックを送る前に、必要なベクトルがすべて書き込まれていること、増分同期が完了していること、新しいインデックスの準備ができていること、<code translate="no">vector_b</code> がロードされていることを確認します。新しいフィールドを検索して、取得が機能することを検証してください。完全なスクリプトは、保存されたテキストとベクトルをレコードごとにチェックします。いずれかのチェックが失敗した場合は、現在のモデルを引き続き使用します。</p>
<p>次のスニペットは、コレクションをフラッシュし、ロードを更新し、置き換え先フィールドのインデックスが完了するまで最大180秒待機します:</p>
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
<p>インデックスが準備完了の状態であっても、それ自体ではすべてのドキュメントに置き換え先のベクトルがあることを確認できません。評価やトラフィックの切り替えを行う前に、バックフィルのチェックを完了してください。</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">同じクエリで両モデルを評価する</h3><p>この実験では、SciFact のテストクエリ全300件に対して2つのメトリクスを比較します。</p>
<ul>
<li><strong>Recall@10</strong> は、上位10件の結果に含まれる関連ドキュメントの割合を測定します。</li>
<li><strong>nDCG@10</strong> は、それらの結果内の関連性とランキング位置の両方を考慮します。</li>
</ul>
<p>どちらのメトリクスもクエリ全体で平均化されます。各クエリは、対象フィールドのドキュメントベクトルを生成したモデルでエンコードします。置き換え先モデルでは、生のクエリテキストを指定して <code translate="no">encode_queries()</code> を呼び出してください。初期化時に設定された指示が適用されるため、指示を再度前置しないでください。</p>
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
<p>ベースラインについては、同じクエリを <code translate="no">model_a</code> でエンコードし、<code translate="no">vector_a</code> を検索します。完全なスクリプトがメトリクスを計算し、関連性の判定、取得されたドキュメントID、クエリごとの結果を保存するため、個々の改善と悪化を確認できます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">図2. モデルアップグレード前後のSciFactにおける検索品質。
</p><p>元の実験では、Recall@10 は 0.8362 から 0.8742 に、nDCG@10 は 0.7127 から 0.7404 に向上しました。これらの結果は、このコーパス、クエリセット、構成に適用されます。本番トラフィックを移行する前に、独自のワークロードで置き換え先モデルを評価してください。</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">ステップ5 トラフィックを移行し、ロールバックを維持する<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>検証に合格したら、リクエストの一部を置き換え先モデルに送ります。その割合を増やす前に、検索品質、レイテンシ、エラーレートを監視してください。観察期間中は、現在のモデルを推論に利用できる状態に保ち、そのドキュメントベクトルも最新に保ってください。</p>
<p>各モデルを対象のベクトルフィールドにバインドして、1つの検索バージョンとして扱います。リクエストの開始時にそのペアを決定し、クエリエンコードと検索の両方でそれを使用します。これにより、デフォルトルートの変更がリクエスト実行中に設定を変更することがなくなります。</p>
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
<p>実験のHTTPインターフェースは、明示的なバージョンを受け付けます。<code translate="no">version</code> を <code translate="no">"B"</code> に設定すると、BGE-base-en-v1.5 と <code translate="no">vector_b</code> が選択されます:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>HTTPサーバーは、実験スクリプトが動作している間だけ実行されます。これらのコマンドはそのインターフェースを示しています。自動実行中に手動でルーティングを変更すると、実験に干渉する可能性があります。</p>
<p>実験では、30件のリクエストで混合バージョンのルーティングを確認します。6件が置き換え先モデル、24件が現在のモデルを使用します。これにより低並行性でのルーティング動作を検証しますが、本番での可用性を立証したり、実ユーザーでの検索品質を測定したりするものではありません。</p>
<p>本番では、ユーザー、テナント、セッションごとにトラフィックを一貫して割り当ててください。段階的ロールアウトが検証に合格したら、置き換え先の検索バージョンをデフォルトにします:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>観察期間中に検索品質、レイテンシ、エラーレートが基準に達しない場合は、後続のリクエストを現在のモデルにルーティングし直します:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>両方のベクトルフィールドを保持し、問題に対処してから、再度切り替えを行う前にステップ4の検証を繰り返してください。</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">ステップ6 古いベクトルフィールドを削除する<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>観察期間後、ロールバックがもはや不要であることを確認します。すべてのリクエストを置き換え先モデルにルーティングし、現在のモデルのベクトルの書き込みを停止し、現在のモデルを使用中の進行中リクエストがすべて完了するまで待ちます。その後、<code translate="no">vector_a</code> を削除します:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">describe_collection()</code> が <code translate="no">vector_a</code> をリストアップしなくなり、<code translate="no">list_indexes()</code> が <code translate="no">vector_a_hnsw</code> をリストアップしなくなったことを確認します。元の実験では、この削除によりフィールドとそれに関連するインデックスが削除され、<code translate="no">vector_b</code>、ドキュメントID、タイトル、ソーステキストは保持されました。置き換え先モデルのベクトルのみを持つ新しいレコードは、引き続き検索可能でした。</p>
<p>フィールドを削除すると、単純なロールバック経路は終了します。ルートを変更するだけでは、現在のモデルの検索を復元できなくなります。実験では低並行性の下で固定の観察間隔を使用していますが、本番デプロイでは、旧バージョンのリクエストが完了したことを確認するために、リクエストのカウントやドレイン機構が必要です。</p>
<p>オブジェクトストレージ内の物理領域は、後でバックグラウンドプロセスによって再利用されます。移行中は、両方のベクトルセットとインデックス、および追加の埋め込み推論コストの分を予算に計上してください。</p>
<h2 id="Complete-the-migration" class="common-anchor-header">移行を完了する<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>検索が <code translate="no">vector_b</code> を備えた BGE-base-en-v1.5 を使用し、新しい書き込みがそのフィールドを入力し、未使用のフィールドとインデックスが削除された時点で、移行は完了です。バックフィル、評価、ロールアウトの間、両方の検索バージョンを利用可能にしておくことで、移行を確定する前に置き換え先を検証する時間が得られます。独自のモデルアップグレードを計画するときは、代表的なコーパスとクエリセットで同じ手順を使用してください。</p><h2 id="References" class="common-anchor-header">参考文献<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">完全な実験および再現手順</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Milvus モデル統合ライブラリ</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR と SciFact データセット</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE モデルの仕様とクエリ手順</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Milvus コレクションのスキーマ変更</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Milvus の部分更新</a></p>
