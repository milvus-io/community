---
id: milvus-3-0-embedding-model-migration.md
title: Как сменить модели эмбеддингов в Milvus без перестроения вашей коллекции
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
  <div class="article-content">

  <p>Узнайте, как обновлять модели эмбеддингов в Milvus 3.0, сохраняя поиск в
  онлайн-режиме, с помощью обратного заполнения векторов, оценки результатов
  поиска, постепенного развертывания и отката.</p>

  </div>
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Обновление модели эмбеддингов означает пересоздание векторов для существующих документов, в то время как поисковые запросы продолжают поступать. Также необходимо оценить модель замены и сохранить возможность отката, если качество поиска или задержки окажутся ниже ожидаемого.</p>
<p>Milvus 3.0 позволяет добавлять и удалять векторные поля в режиме онлайн. Вы можете оставить текущую модель обслуживающей запросы, пока вы заполняете отдельное поле векторами модели замены, оцениваете результаты и постепенно переключаете трафик. Этот учебный пример следует данному процессу для базы знаний документов, выполняя обновление с BGE-small-en-v1.5 на BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Рисунок 1. Шесть этапов миграции модели эмбеддингов.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Подготовка эксперимента<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>В примере используется набор данных SciFact из BEIR: 5&nbsp;183 научных документа и 300 тестовых запросов с оценками релевантности. Название и аннотация каждого документа образуют один текстовый фрагмент, который хранится как одна сущность. Первичные ключи, разбиение на фрагменты и подготовка текста остаются неизменными на протяжении всей миграции, чтобы оценка изолировала именно изменение модели.</p>
<p>Для воспроизведения приведенного эксперимента используйте следующее окружение:</p>
<ul>
<li>Milvus 3.0.2 и PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 и uv. Команды установки закрепляют зависимости через пиннинг.</li>
<li>Инференс на CPU в FP32 через Sentence Transformers и <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Доступ в сеть для скачивания набора данных SciFact и двух моделей BGE при первом запуске.</li>
</ul>
<p>Начните с доступного экземпляра Milvus 3.0.2. Если нужен новый экземпляр, следуйте инструкции по Docker Compose в прилагаемом репозитории. Затем получите код и запустите эксперимент:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>При необходимости замените <code translate="no">--uri</code> на адрес вашего экземпляра Milvus. Скрипт загружает данные и выполняет полную миграцию в выделенной тестовой коллекции, включая оценку, переключение трафика, проверки отката и удаление старого поля.</p>
<p>Успешный запуск завершается с кодом <code translate="no">0</code>. Проверьте каталог запуска в <code translate="no">artifacts/LATEST_SUCCESS</code> и убедитесь, что его файл <code translate="no">summary.json</code> содержит <code translate="no">"success": true</code>.</p>
<p>Фрагменты кода ниже поясняют этапы, реализованные скриптом. Вам не нужно выполнять их снова после запуска. Они используют тот же клиент, экземпляры моделей и имя коллекции. Примеры HTTP в шаге 5 иллюстрируют интерфейс скрипта; автоматический запуск сам управляет этими запросами.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Шаг 1. Построение поиска с текущей моделью<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Роль</strong></th><th><strong>Модель</strong></th><th><strong>Размерность</strong></th></tr>
</thead>
<tbody>
<tr><td>Текущая модель</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Модель замены</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>Таблица 1. Модели эмбеддингов и размерности их выходных векторов.</p>
<p>Обе модели принимают до 512 токенов на вход; более длинные входные данные обрезаются. Приведенные метрики поиска получены с этим ограничением и описанной выше подготовкой текста.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Инициализация моделей и клиента</h3><p>Загрузите обе модели с помощью <code translate="no">SentenceTransformerEmbeddingFunction</code>. Код закрепляет их ревизии через <code translate="no">MODEL_REVISIONS</code> в репозитории. На протяжении всего руководства <code translate="no">model_a</code>, <code translate="no">vector_a</code> и маршрут <code translate="no">"A"</code> относятся к BGE-small-en-v1.5; аналогичные обозначения с индексом B — к BGE-base-en-v1.5.</p>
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
<p>Инструкция для запросов настраивается один раз через <code translate="no">query_instruction</code>. Используйте <code translate="no">encode_queries()</code> для текста запросов и <code translate="no">encode_documents()</code> для текста документов; эти методы применяют соответствующие настройки инструкций.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Создание коллекции и вставка документов</h3><p>Первоначальная коллекция хранит идентификатор документа, заголовок, исходный текст и вектор текущей модели:</p>
<table>
<thead>
<tr><th><strong>Поле</strong></th><th><strong>Тип</strong></th><th><strong>Содержимое</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR, первичный ключ</td><td>Идентификатор документа SciFact, не изменяется при миграции</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Заголовок документа, возвращаемый в результатах поиска</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Заголовок, новая строка и аннотация, используемые как вход для эмбеддингов</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR, 384 измерения</td><td>Эмбеддинг, созданный BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Таблица 2. Поля первоначальной коллекции.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Вспомогательная функция <code translate="no">load_data()</code> из репозитория загружает полный корпус из BEIR. Преобразуйте каждый документ в сущность, создайте его эмбеддинг текущей моделью и вставьте записи пакетами:</p>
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
<p>Создайте индекс HNSW для <code translate="no">vector_a</code> и загрузите коллекцию. Вспомогательная функция также создаст индекс для поля замены на шаге 2.</p>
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
<p>Коллекция готова к поисковым запросам, которые кодируют запросы с помощью BGE-small-en-v1.5 и обращаются к <code translate="no">vector_a</code>. Оставьте эту пару обслуживающей запросы во время подготовки модели замены.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Шаг 2. Добавление векторного поля модели замены<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 создает векторы размерности 384; BGE-base-en-v1.5 — векторы размерности 768. Поэтому модели замены требуется собственное поле и индекс. Запись ее векторов в <code translate="no">vector_a</code> не пройдет проверку размерности. Даже при совпадении размерностей эмбеддинги разных моделей, как правило, не должны использовать одно общее пространство поиска.</p>
<p>Сохраните <code translate="no">vector_a</code>, затем добавьте <code translate="no">vector_b</code> и создайте для него индекс:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Добавляемые поля должны использовать <code translate="no">nullable=True</code>. У существующих записей еще нет вектора модели замены, поэтому Milvus представляет это значение как <code translate="no">NULL</code>. Добавление поля не запускает инференс эмбеддингов; приложение должно само вычислить и записать векторы. Запросы по-прежнему используют текущую модель и <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Шаг 3. Обратное заполнение векторами модели замены<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Читайте исходный текст пакетами, кодируйте его с помощью BGE-base-en-v1.5 и записывайте векторы в <code translate="no">vector_b</code>, используя существующие первичные ключи. Установите <code translate="no">partial_update=True</code>, чтобы сохранить заголовок, исходный текст и значения <code translate="no">vector_a</code>, не включенные в каждый апсерт.</p>
<p>Если исходный текст хранится в другой системе, получите его там и сопоставьте с записями Milvus по первичному ключу.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>После первого пакета пример включает <code translate="no">vector_b</code> в загруженные поля и обновляет загрузку. Исходный эксперимент подтверждает, что записи, заполненные в ходе обратной дозагрузки, можно находить через это поле, тогда как записи, в которых <code translate="no">vector_b</code> по-прежнему <code translate="no">NULL</code>, исключаются из поиска по нему.</p>
<p>Оценка выполняется на фиксированном корпусе. В работающем приложении необходимо также синхронизировать документы, созданные или изменённые во время обратной дозагрузки. Держите векторы текущей модели актуальными на протяжении всего окна отката и убедитесь, что векторы заменяющей модели полностью готовы, прежде чем переключать трафик.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Шаг 4. Проверка обратной дозагрузки и сравнение поиска<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Прежде чем направлять трафик на заменяющую модель, убедитесь, что все необходимые векторы записаны, инкрементальная синхронизация завершена, новый индекс готов, а <code translate="no">vector_b</code> загружен. Выполните поиск по новому полю, чтобы проверить извлечение результатов. Полный скрипт также проверяет сохранённый текст и векторы для каждой записи. Если какая-либо проверка не пройдена, продолжайте использовать текущую модель.</p>
<p>Следующий фрагмент выполняет flush коллекции, обновляет загрузку и ожидает до 180 секунд завершения построения индекса заменяющего поля:</p>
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
<p>Состояние готовности индекса само по себе не подтверждает, что для каждого документа создан заменяющий вектор. Завершите проверки обратной дозагрузки перед оценкой или переключением трафика.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Оцените обе модели на одних и тех же запросах</h3><p>Эксперимент сравнивает две метрики по всем 300 тестовым запросам SciFact:</p>
<ul>
<li><strong>Recall@10</strong> показывает долю релевантных документов, найденных в первых 10 результатах.</li>
<li><strong>nDCG@10</strong> учитывает как релевантность, так и позицию документа в ранжировании этих результатов.</li>
</ul>
<p>Обе метрики усредняются по всем запросам. Кодируйте каждый запрос моделью, которая создала векторные представления документов целевого поля. Для заменяющей модели вызывайте <code translate="no">encode_queries()</code> с необработанным текстом запроса; она применяет инструкцию, заданную при инициализации, поэтому не добавляйте инструкцию повторно.</p>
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
<p>Для базовой линии закодируйте те же запросы с помощью <code translate="no">model_a</code> и выполните поиск по <code translate="no">vector_a</code>. Полный скрипт вычисляет метрики и сохраняет оценки релевантности, идентификаторы извлечённых документов и результаты по каждому запросу, что позволяет изучить отдельные улучшения и регрессии.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Рисунок 2. Качество поиска на SciFact до и после обновления модели.
</p><p>В исходном эксперименте Recall@10 вырос с 0.8362 до 0.8742, а nDCG@10 — с 0.7127 до 0.7404. Эти результаты относятся к данному корпусу, набору запросов и конфигурации. Прежде чем переводить продакшн-трафик, оцените заменяющую модель на своей собственной нагрузке.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Шаг 5. Переключение трафика и сохранение возможности отката<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Когда проверка пройдена, направьте небольшую долю запросов на заменяющую модель. Следите за качеством поиска, задержками и частотой ошибок, прежде чем увеличивать эту долю. В течение наблюдательного периода держите текущую модель доступной для инференса, а её векторные представления документов — актуальными.</p>
<p>Свяжите каждую модель с её целевым векторным полем как один вариант поиска. Определяйте эту пару в начале запроса и используйте её как для кодирования запроса, так и для поиска, чтобы изменение маршрута по умолчанию не могло изменить конфигурацию запроса в процессе его выполнения.</p>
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
<p>HTTP-интерфейс эксперимента принимает явно указанную версию. Установка <code translate="no">version</code> в значение <code translate="no">"B"</code> выбирает BGE-base-en-v1.5 и <code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>HTTP-сервер работает только пока активен скрипт эксперимента. Эти команды иллюстрируют его интерфейс; ручное изменение маршрутизации во время автоматического запуска может помешать эксперименту.</p>
<p>Эксперимент проверяет маршрутизацию смешанных версий на 30 запросах: 6 используют заменяющую модель, а 24 — текущую. Это проверяет поведение маршрутизации при низкой конкурентности; оно не подтверждает готовность к продакшену и не измеряет качество поиска на реальных пользователях.</p>
<p>В продакшене распределяйте трафик согласованно по пользователю, тенанту или сессии. Когда постепенное развёртывание пройдёт проверку, сделайте заменяющую версию поиска версией по умолчанию:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Если в течение наблюдательного периода качество поиска, задержки или частота ошибок окажутся неудовлетворительными, направьте последующие запросы обратно на текущую модель:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Сохраните оба векторных поля, устраните проблему и перед повторной попыткой переключения снова выполните проверку из шага 4.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Шаг 6. Удаление старого векторного поля<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>После наблюдательного периода убедитесь, что откат больше не нужен. Направьте все запросы на заменяющую модель, прекратите запись векторов текущей модели и дождитесь завершения всех выполняющихся запросов, использующих текущую модель. Затем удалите <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Проверьте, что <code translate="no">describe_collection()</code> больше не перечисляет <code translate="no">vector_a</code>, а <code translate="no">list_indexes()</code> больше не перечисляет <code translate="no">vector_a_hnsw</code>. В исходном эксперименте удаление убрало поле и связанный с ним индекс, сохранив <code translate="no">vector_b</code>, идентификаторы документов, заголовки и исходный текст. Новые записи только с векторами заменяющей модели остались доступными для поиска.</p>
<p>Удаление поля завершает простой путь отката: только лишь изменение маршрута больше не позволит восстановить поиск с текущей моделью. В эксперименте используется фиксированный интервал наблюдения при низкой конкурентности; для продакшен-развёртывания нужен подсчёт запросов или механизм дренажа, чтобы убедиться, что запросы старой версии завершены.</p>
<p>Физическое пространство в объектном хранилище будет освобождено позже фоновыми процессами. При миграции заложите в бюджет оба набора векторов и индексов, а также дополнительные затраты на инференс эмбеддингов.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Завершение миграции<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Миграция завершена, когда поиск использует BGE-base-en-v1.5 с <code translate="no">vector_b</code>, новые записи заполняют это поле, а неиспользуемое поле и индекс удалены. Поддержание обеих версий поиска доступными на этапах обратной дозагрузки, оценки и развёртывания даёт вам время на проверку заменяющей модели, прежде чем окончательно перейти на неё. При планировании собственного обновления модели используйте ту же последовательность с репрезентативным корпусом и набором запросов.</p><h2 id="References" class="common-anchor-header">Ссылки<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Полные инструкции по эксперименту и воспроизведению</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Библиотека интеграции моделей Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR и набор данных SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Спецификации модели BGE и инструкции по запросам</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Изменения схемы коллекции Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Частичные обновления Milvus</a></p>
