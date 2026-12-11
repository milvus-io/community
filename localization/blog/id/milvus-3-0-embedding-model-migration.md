---
id: milvus-3-0-embedding-model-migration.md
title: Cara Mengganti Model Embedding di Milvus Tanpa Membangun Ulang Koleksi Anda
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
  Pelajari cara meng-upgrade model embedding di Milvus 3.0 sambil menjaga
  pencarian tetap online, dengan vector backfill, evaluasi pengambilan,
  peluncuran bertahap, dan rollback.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Meningkatkan model embedding berarti menghasilkan ulang vektor untuk dokumen yang sudah ada sementara permintaan pencarian terus berdatangan. Anda juga perlu mengevaluasi model pengganti dan menyiapkan cara untuk melakukan rollback jika kualitas pengambilan atau latensinya kurang memadai.</p>
<p>Milvus 3.0 memungkinkan Anda menambahkan dan menghapus kolom vektor secara daring (online). Anda dapat mempertahankan model saat ini untuk melayani kueri sambil mengisi kolom terpisah dengan vektor dari model pengganti, mengevaluasi hasilnya, dan secara bertahap mengalihkan lalu lintas. Tutorial ini mengikuti proses tersebut untuk basis pengetahuan dokumen, meningkat dari BGE-small-en-v1.5 ke BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Gambar 1. Enam tahap migrasi model embedding.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Menyiapkan eksperimen<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Contoh ini menggunakan dataset SciFact dari BEIR: 5.183 dokumen ilmiah dan 300 kueri uji dengan penilaian relevansi. Judul dan abstrak setiap dokumen membentuk satu potongan teks (text chunk), yang disimpan sebagai satu entitas. Kunci utama (primary keys), pemotongan teks, dan persiapan teks tetap sama sepanjang migrasi sehingga evaluasi mengisolasi perubahan model.</p>
<p>Gunakan lingkungan berikut untuk mereproduksi eksperimen yang disediakan:</p>
<ul>
<li>Milvus 3.0.2 dan PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12, dan uv. Perintah penyiapan menginstal dependensi yang sudah dikunci (pinned).</li>
<li>Inferensi CPU dalam FP32 melalui Sentence Transformers dan <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Akses jaringan untuk mengunduh dataset SciFact dan kedua model BGE pada saat pertama kali dijalankan.</li>
</ul>
<p>Mulailah dengan instance Milvus 3.0.2 yang dapat diakses. Jika Anda memerlukan instance baru, ikuti penyiapan Docker Compose di repositori yang disertakan. Kemudian ambil kodenya dan jalankan eksperimen:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Ganti <code translate="no">--uri</code> dengan endpoint Milvus Anda jika diperlukan. Skrip mengunduh data dan menjalankan migrasi lengkap dalam koleksi uji khusus, termasuk evaluasi, pengalihan lalu lintas, pemeriksaan rollback, dan penghapusan kolom lama.</p>
<p>Eksekusi yang berhasil keluar dengan status <code translate="no">0</code>. Periksa <code translate="no">artifacts/LATEST_SUCCESS</code> untuk direktori hasil eksekusi dan konfirmasikan bahwa <code translate="no">summary.json</code>-nya berisi <code translate="no">"success": true</code>.</p>
<p>Cuplikan kode di bawah menjelaskan tahapan yang diimplementasikan oleh skrip. Anda tidak perlu menjalankannya lagi setelah menjalankan skrip tersebut. Semuanya berbagi klien, instance model, dan nama koleksi yang sama. Contoh HTTP di Langkah 5 mengilustrasikan antarmuka skrip; eksekusi otomatis mengontrol permintaan tersebut sendiri.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Langkah 1 Membangun pengambilan dengan model saat ini<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Peran</strong></th><th><strong>Model</strong></th><th><strong>Dimensi</strong></th></tr>
</thead>
<tbody>
<tr><td>Model saat ini</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Model pengganti</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>Tabel 1. Model embedding dan dimensi outputnya.</p>
<p>Kedua model menerima hingga 512 token per input; input yang lebih panjang akan dipotong (truncated). Metrik pengambilan yang dilaporkan menggunakan batas ini dan persiapan teks yang dijelaskan di atas.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Menginisialisasi model dan klien</h3><p>Muat kedua model dengan <code translate="no">SentenceTransformerEmbeddingFunction</code>. Kode mengunci revisi model tersebut melalui <code translate="no">MODEL_REVISIONS</code> di repositori. Sepanjang tutorial, <code translate="no">model_a</code>, <code translate="no">vector_a</code>, dan rute <code translate="no">"A"</code> merujuk ke BGE-small-en-v1.5; pasangan B-nya merujuk ke BGE-base-en-v1.5.</p>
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
<p>Instruksi kueri dikonfigurasi satu kali melalui <code translate="no">query_instruction</code>. Gunakan <code translate="no">encode_queries()</code> untuk teks kueri dan <code translate="no">encode_documents()</code> untuk teks dokumen; metode-metode ini menerapkan pengaturan instruksi yang sesuai.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Membuat koleksi dan menyisipkan dokumen</h3><p>Koleksi awal menyimpan ID dokumen, judul, teks sumber, dan vektor model saat ini:</p>
<table>
<thead>
<tr><th><strong>Kolom</strong></th><th><strong>Tipe</strong></th><th><strong>Isi</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR kunci utama</td><td>ID dokumen SciFact, tidak berubah selama migrasi</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Judul dokumen yang dikembalikan dalam hasil pencarian</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Judul, baris baru, dan abstrak yang digunakan sebagai input embedding</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR dengan 384 dimensi</td><td>Embedding yang dihasilkan oleh BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tabel 2. Kolom koleksi awal.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Helper <code translate="no">load_data()</code> di repositori mengunduh korpus lengkap dari BEIR. Ubah setiap dokumen menjadi entitas, hasilkan embedding model saat ini, dan sisipkan rekaman secara bertahap (batch):</p>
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
<p>Buat indeks HNSW pada <code translate="no">vector_a</code> dan muat koleksinya. Helper juga akan membuat indeks kolom pengganti di Langkah 2.</p>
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
<p>Koleksi siap untuk pencarian yang mengenkode kueri dengan BGE-small-en-v1.5 dan menargetkan <code translate="no">vector_a</code>. Pertahankan pasangan tersebut untuk melayani permintaan sambil menyiapkan model pengganti.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Langkah 2 Menambahkan kolom vektor pengganti<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 menghasilkan vektor 384 dimensi; BGE-base-en-v1.5 menghasilkan vektor 768 dimensi. Oleh karena itu, model pengganti memerlukan kolom dan indeksnya sendiri. Menulis vektornya ke <code translate="no">vector_a</code> akan gagal dalam validasi dimensi. Bahkan ketika dimensinya cocok, embedding dari model yang berbeda umumnya tidak boleh berbagi ruang pengambilan (retrieval space).</p>
<p>Pertahankan <code translate="no">vector_a</code>, lalu tambahkan <code translate="no">vector_b</code> dan buat indeksnya:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Kolom yang ditambahkan harus menggunakan <code translate="no">nullable=True</code>. Rekaman yang ada belum memiliki vektor model pengganti, sehingga Milvus merepresentasikan nilai tersebut sebagai <code translate="no">NULL</code>. Menambahkan kolom tidak menjalankan inferensi embedding; aplikasi harus menghitung dan menulis vektornya. Kueri masih menggunakan model saat ini dan <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Langkah 3 Mengisi ulang vektor pengganti<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Baca teks sumber secara bertahap (batch), enkode dengan BGE-base-en-v1.5, dan tulis vektornya ke <code translate="no">vector_b</code> menggunakan kunci utama (primary keys) yang ada. Setel <code translate="no">partial_update=True</code> untuk mempertahankan judul, teks sumber, dan nilai <code translate="no">vector_a</code> yang tidak disertakan dalam setiap upsert.</p>
<p>Jika sistem lain menyimpan teks sumber, ambil dari sana dan cocokkan dengan rekaman Milvus berdasarkan kunci utama.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>Setelah batch pertama, contoh tersebut menyertakan <code translate="no">vector_b</code> dalam kolom yang dimuat dan menyegarkan pemuatan. Eksperimen sumber memverifikasi bahwa rekaman yang diisi ulang dapat diambil melalui kolom ini, sementara rekaman yang <code translate="no">vector_b</code>-nya masih <code translate="no">NULL</code> dikecualikan dari pencarian pada kolom tersebut.</p>
<p>Evaluasi menggunakan korpus yang tetap. Dalam aplikasi langsung, Anda juga harus menyinkronkan dokumen yang dibuat atau diubah selama pengisian ulang. Jaga agar vektor model saat ini tetap mutakhir selama periode rollback, dan pastikan vektor model pengganti telah mengejar ketinggalan sebelum mengalihkan lalu lintas.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Langkah 4: Validasi pengisian ulang dan bandingkan penelusuran<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sebelum mengalihkan lalu lintas ke model pengganti, pastikan semua vektor yang diperlukan telah ditulis, sinkronisasi inkremental selesai, indeks baru siap, dan <code translate="no">vector_b</code> telah dimuat. Lakukan pencarian pada kolom baru untuk memverifikasi pengambilan. Skrip lengkap juga memeriksa teks dan vektor yang tersimpan satu per satu. Terus gunakan model saat ini jika ada pemeriksaan yang gagal.</p>
<p>Cuplikan berikut melakukan flush pada koleksi, menyegarkan pemuatan, dan menunggu hingga 180 detik bagi indeks kolom pengganti untuk selesai:</p>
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
<p>Status indeks yang siap tidak dengan sendirinya mengonfirmasi bahwa setiap dokumen memiliki vektor pengganti. Selesaikan pemeriksaan pengisian ulang sebelum mengevaluasi atau mengalihkan lalu lintas.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Evaluasi kedua model pada kueri yang sama</h3><p>Eksperimen membandingkan dua metrik pada semua 300 kueri uji SciFact:</p>
<ul>
<li><strong>Recall@10</strong> mengukur proporsi dokumen relevan yang diambil dalam 10 hasil teratas.</li>
<li><strong>nDCG@10</strong> memperhitungkan relevansi dan posisi peringkat dalam hasil tersebut.</li>
</ul>
<p>Kedua metrik dirata-rata di semua kueri. Enkode setiap kueri dengan model yang menghasilkan vektor dokumen pada kolom target. Untuk model pengganti, panggil <code translate="no">encode_queries()</code> dengan teks kueri mentah; fungsi tersebut menerapkan instruksi yang dikonfigurasi selama inisialisasi, jadi jangan menambahkan instruksi lagi di depan.</p>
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
<p>Untuk garis dasar, enkode kueri yang sama dengan <code translate="no">model_a</code> dan lakukan pencarian pada <code translate="no">vector_a</code>. Skrip lengkap menghitung metrik dan menyimpan penilaian relevansi, ID dokumen yang diambil, serta hasil per kueri, sehingga Anda dapat memeriksa peningkatan dan penurunan secara individual.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Gambar 2. Kualitas pengambilan pada SciFact sebelum dan sesudah peningkatan model.
</p><p>Dalam eksperimen sumber, Recall@10 meningkat dari 0,8362 menjadi 0,8742, dan nDCG@10 meningkat dari 0,7127 menjadi 0,7404. Hasil ini berlaku untuk korpus, kumpulan kueri, dan konfigurasi ini. Evaluasi model pengganti pada beban kerja Anda sendiri sebelum memindahkan lalu lintas produksi.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Langkah 5 Alihkan lalu lintas dan pertahankan rollback<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Setelah validasi berhasil, kirim sebagian kecil permintaan ke model pengganti. Pantau kualitas pengambilan, latensi, dan tingkat kesalahan sebelum meningkatkan porsi tersebut. Selama periode pengamatan, tetap sediakan model saat ini untuk inferensi dan jaga agar vektor dokumennya mutakhir.</p>
<p>Ikat setiap model ke kolom vektor targetnya sebagai satu versi pengambilan. Selesaikan pasangan tersebut di awal permintaan dan gunakan untuk enkode kueri dan pencarian, sehingga perubahan rute default tidak dapat mengubah konfigurasi permintaan di tengah eksekusi.</p>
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
<p>Antarmuka HTTP eksperimen menerima versi eksplisit. Menetapkan <code translate="no">version</code> ke <code translate="no">"B"</code> memilih BGE-base-en-v1.5 dan <code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Server HTTP hanya berjalan selama skrip eksperimen aktif. Perintah-perintah ini mengilustrasikan antarmukanya; perubahan rute manual selama proses otomatis dapat mengganggu eksperimen.</p>
<p>Eksperimen memeriksa rute versi campuran dengan 30 permintaan: 6 menggunakan model pengganti dan 24 menggunakan model saat ini. Hal ini memverifikasi perilaku rute pada konkurensi rendah; ini tidak menetapkan ketersediaan produksi atau mengukur kualitas pengambilan dengan pengguna nyata.</p>
<p>Dalam produksi, tetapkan lalu lintas secara konsisten berdasarkan pengguna, penyewa, atau sesi. Setelah peluncuran bertahap lolos validasi, jadikan versi pengambilan pengganti sebagai default:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Jika kualitas pengambilan, latensi, atau tingkat kesalahan tidak memenuhi harapan selama periode pengamatan, arahkan permintaan berikutnya kembali ke model saat ini:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Pertahankan kedua kolom vektor, atasi masalahnya, dan ulangi validasi Langkah 4 sebelum mencoba peralihan lagi.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Langkah 6 Hapus kolom vektor lama<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Setelah periode pengamatan, pastikan rollback tidak lagi diperlukan. Arahkan semua permintaan ke model pengganti, berhenti menulis vektor model saat ini, dan tunggu semua permintaan yang sedang berjalan yang menggunakan model saat ini selesai. Kemudian hapus <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Periksa bahwa <code translate="no">describe_collection()</code> tidak lagi mencantumkan <code translate="no">vector_a</code> dan <code translate="no">list_indexes()</code> tidak lagi mencantumkan <code translate="no">vector_a_hnsw</code>. Dalam eksperimen sumber, penghapusan tersebut menghilangkan kolom beserta indeks terkaitnya sambil mempertahankan <code translate="no">vector_b</code>, ID dokumen, judul, dan teks sumber. Rekaman baru dengan hanya vektor model pengganti tetap dapat dicari.</p>
<p>Menghapus kolom mengakhiri jalur rollback sederhana: mengubah rute saja tidak dapat lagi memulihkan pengambilan model saat ini. Eksperimen menggunakan interval pengamatan tetap pada konkurensi rendah; penyebaran produksi memerlukan penghitungan permintaan atau mekanisme pengosongan (draining) untuk memastikan permintaan versi lama telah selesai.</p>
<p>Ruang fisik di penyimpanan objek akan diklaim kembali kemudian oleh proses latar belakang. Selama migrasi, alokasikan anggaran untuk kedua set vektor dan indeks, beserta biaya inferensi embedding tambahan.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Selesaikan migrasi<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Migrasi selesai ketika pencarian menggunakan BGE-base-en-v1.5 dengan <code translate="no">vector_b</code>, penulisan baru mengisi kolom tersebut, dan kolom serta indeks yang tidak digunakan telah dihapus. Menjaga kedua versi pengambilan tetap tersedia selama pengisian ulang, evaluasi, dan peluncuran memberi Anda waktu untuk memvalidasi pengganti sebelum berkomitmen. Gunakan urutan yang sama dengan korpus dan kumpulan kueri yang representatif saat merencanakan peningkatan model Anda sendiri.</p><h2 id="References" class="common-anchor-header">Referensi<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Instruksi lengkap eksperimen dan reproduksi</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Pustaka integrasi model Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR dan kumpulan data SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Spesifikasi model BGE dan instruksi kueri</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Perubahan skema koleksi Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Pembaruan parsial Milvus</a></p>
