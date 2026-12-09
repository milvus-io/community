---
id: milvus-3-0-embedding-model-migration.md
title: Cómo cambiar los modelos de embeddings en Milvus sin reconstruir tu colección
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
  Aprende cómo actualizar los modelos de embedding en Milvus 3.0 mientras
  mantienes la búsqueda en línea, con retrorellenado de vectores, evaluación de
  recuperación, despliegue gradual y reversión.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Actualizar un modelo de incrustación implica regenerar los vectores de tus documentos existentes mientras siguen llegando solicitudes de búsqueda. También debes evaluar el modelo de reemplazo y conservar una forma de revertir el cambio si su calidad de recuperación o su latencia no cumplen las expectativas.</p>
<p>Milvus 3.0 permite añadir y eliminar campos vectoriales en línea. Puedes mantener el modelo actual atendiendo las consultas mientras llenas un campo aparte con los vectores del modelo de reemplazo, evalúas los resultados y cambias el tráfico gradualmente. Este tutorial sigue ese proceso para una base de conocimiento de documentos, actualizando de BGE-small-en-v1.5 a BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 1. Las seis etapas de una migración de modelo de incrustación.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Configurar el experimento<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El ejemplo utiliza el conjunto de datos SciFact de BEIR: 5.183 documentos científicos y 300 consultas de prueba con juicios de relevancia. El título y el resumen de cada documento forman un fragmento de texto, almacenado como una entidad. Las claves primarias, la segmentación y la preparación del texto permanecen iguales durante toda la migración, de modo que la evaluación aísla el cambio de modelo.</p>
<p>Usa el siguiente entorno para reproducir el experimento proporcionado:</p>
<ul>
<li>Milvus 3.0.2 y PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 y uv. Los comandos de configuración instalan las dependencias fijadas.</li>
<li>Inferencia por CPU en FP32 mediante Sentence Transformers y <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Acceso a la red para descargar el conjunto de datos SciFact y los dos modelos BGE en la primera ejecución.</li>
</ul>
<p>Comienza con una instancia accesible de Milvus 3.0.2. Si necesitas una instancia nueva, sigue la configuración de Docker Compose del repositorio adjunto. Luego obtén el código y ejecuta el experimento:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Reemplaza <code translate="no">--uri</code> con tu endpoint de Milvus si es necesario. El script descarga los datos y ejecuta la migración completa en una colección de prueba dedicada, incluyendo la evaluación, el cambio de tráfico, las comprobaciones de reversión y la eliminación del campo antiguo.</p>
<p>Una ejecución correcta finaliza con el estado <code translate="no">0</code>. Revisa <code translate="no">artifacts/LATEST_SUCCESS</code> para encontrar el directorio de la ejecución y confirma que su <code translate="no">summary.json</code> contiene <code translate="no">"success": true</code>.</p>
<p>Los fragmentos siguientes explican las etapas implementadas por el script. No necesitas volver a ejecutarlos después de correrlo. Comparten el mismo cliente, las mismas instancias de modelo y el mismo nombre de colección. Los ejemplos HTTP del Paso 5 ilustran la interfaz del script; la ejecución automatizada controla esas solicitudes por sí misma.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Paso 1: Construir la recuperación con el modelo actual<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Rol</strong></th><th><strong>Modelo</strong></th><th><strong>Dimensiones</strong></th></tr>
</thead>
<tbody>
<tr><td>Modelo actual</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Modelo de reemplazo</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p align="center">Tabla 1. Modelos de incrustación y sus dimensiones de salida.</p>
<p>Ambos modelos aceptan hasta 512 tokens por entrada; las entradas más largas se truncan. Las métricas de recuperación indicadas usan este límite y la preparación de texto descrita anteriormente.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Inicializar los modelos y el cliente<button data-href="#Initialize-the-models-and-client" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Carga ambos modelos con <code translate="no">SentenceTransformerEmbeddingFunction</code>. El código fija sus revisiones mediante <code translate="no">MODEL_REVISIONS</code> en el repositorio. A lo largo del tutorial, <code translate="no">model_a</code>, <code translate="no">vector_a</code> y la ruta <code translate="no">"A"</code> se refieren a BGE-small-en-v1.5; sus contrapartes B se refieren a BGE-base-en-v1.5.</p>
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
<p>La instrucción de consulta se configura una vez mediante <code translate="no">query_instruction</code>. Usa <code translate="no">encode_queries()</code> para el texto de las consultas y <code translate="no">encode_documents()</code> para el texto de los documentos; estos métodos aplican la configuración de instrucciones adecuada.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Crear la colección e insertar documentos<button data-href="#Create-the-collection-and-insert-documents" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>La colección inicial almacena el ID del documento, el título, el texto fuente y el vector del modelo actual:</p>
<table>
<thead>
<tr><th><strong>Campo</strong></th><th><strong>Tipo</strong></th><th><strong>Contenido</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>Clave primaria VARCHAR</td><td>ID del documento SciFact, sin cambios durante la migración</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Título del documento devuelto en los resultados de búsqueda</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Título, salto de línea y resumen usados como entrada de la incrustación</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR de 384 dimensiones</td><td>Incrustación generada por BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tabla 2. Campos de la colección inicial.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>La función auxiliar <code translate="no">load_data()</code> del repositorio descarga el corpus completo de BEIR. Convierte cada documento en una entidad, genera su incrustación con el modelo actual e inserta los registros por lotes:</p>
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
<p>Crea un índice HNSW en <code translate="no">vector_a</code> y carga la colección. La función auxiliar también creará el índice del campo de reemplazo en el Paso 2.</p>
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
<p>La colección está lista para las búsquedas que codifican consultas con BGE-small-en-v1.5 y apuntan a <code translate="no">vector_a</code>. Mantén ese par atendiendo solicitudes mientras preparas el modelo de reemplazo.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Paso 2: Añadir el campo vectorial de reemplazo<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 produce vectores de 384 dimensiones; BGE-base-en-v1.5 produce vectores de 768 dimensiones. Por lo tanto, el modelo de reemplazo necesita su propio campo e índice. Escribir sus vectores en <code translate="no">vector_a</code> haría fallar la validación de dimensiones. Incluso cuando las dimensiones coinciden, las incrustaciones de modelos diferentes generalmente no deberían compartir un espacio de recuperación.</p>
<p>Mantén <code translate="no">vector_a</code>, luego añade <code translate="no">vector_b</code> y crea su índice:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Los campos añadidos deben usar <code translate="no">nullable=True</code>. Los registros existentes aún no tienen un vector del modelo de reemplazo, por lo que Milvus representa ese valor como <code translate="no">NULL</code>. Añadir el campo no ejecuta la inferencia de incrustaciones; la aplicación debe calcular y escribir los vectores. Las consultas siguen usando el modelo actual y <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Paso 3: Rellenar los vectores del modelo de reemplazo<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lee el texto fuente por lotes, codifícalo con BGE-base-en-v1.5 y escribe los vectores en <code translate="no">vector_b</code> usando las claves primarias existentes. Establece <code translate="no">partial_update=True</code> para conservar el título, el texto fuente y los valores de <code translate="no">vector_a</code> que se omiten en cada upsert.</p>
<p>Si otro sistema contiene el texto fuente, recupéralo allí y relaciónalo con los registros de Milvus por clave primaria.
</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>Después del primer lote, el ejemplo incluye <code translate="no">vector_b</code> en los campos cargados y actualiza la carga. El experimento de origen verifica que los registros rellenados se pueden recuperar a través de este campo, mientras que los registros cuyo <code translate="no">vector_b</code> sigue siendo <code translate="no">NULL</code> quedan excluidos de las búsquedas en él.</p>
<p>La evaluación utiliza un corpus fijo. En una aplicación en vivo, también debe sincronizar los documentos creados o modificados durante el relleno. Mantenga los vectores del modelo actual actualizados durante toda la ventana de reversión y confirme que los vectores del modelo de reemplazo se han puesto al día antes de cambiar el tráfico.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Paso 4: Validar el relleno y comparar la recuperación<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Antes de enviar tráfico al modelo de reemplazo, confirme que todos los vectores requeridos se han escrito, que la sincronización incremental está completa, que el nuevo índice está listo y que <code translate="no">vector_b</code> está cargado. Busque en el nuevo campo para verificar la recuperación. El script completo también comprueba el texto almacenado y los vectores registro por registro. Continúe usando el modelo actual si falla alguna verificación.</p>
<p>El siguiente fragmento vacía la colección, actualiza la carga y espera hasta 180 segundos a que termine el índice del campo de reemplazo:</p>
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
<p>Un estado de índice listo no confirma por sí solo que cada documento tenga un vector de reemplazo. Complete las verificaciones de relleno antes de evaluar o cambiar el tráfico.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Evaluar ambos modelos con las mismas consultas</h3><p>El experimento compara dos métricas en las 300 consultas de prueba de SciFact:</p>
<ul>
<li><strong>Recall@10</strong> mide la proporción de documentos relevantes recuperados en los 10 primeros resultados.</li>
<li><strong>nDCG@10</strong> tiene en cuenta tanto la relevancia como la posición de clasificación dentro de esos resultados.</li>
</ul>
<p>Ambas métricas se promedian entre las consultas. Codifique cada consulta con el modelo que generó los vectores de documentos del campo objetivo. Para el modelo de reemplazo, llame a <code translate="no">encode_queries()</code> con el texto de consulta sin procesar; este aplica la instrucción configurada durante la inicialización, por lo que no debe volver a anteponer la instrucción.</p>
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
<p>Para la línea base, codifique las mismas consultas con <code translate="no">model_a</code> y busque en <code translate="no">vector_a</code>. El script completo calcula las métricas y guarda los juicios de relevancia, los identificadores de documentos recuperados y los resultados por consulta, lo que le permite inspeccionar mejoras y regresiones individuales.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 2. Calidad de recuperación en SciFact antes y después de la actualización del modelo.</p>
<p>En el experimento de origen, Recall@10 aumentó de 0.8362 a 0.8742, y nDCG@10 aumentó de 0.7127 a 0.7404. Estos resultados se aplican a este corpus, conjunto de consultas y configuración. Evalúe el modelo de reemplazo con su propia carga de trabajo antes de mover el tráfico de producción.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Paso 5: Cambiar el tráfico y conservar la reversión<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Una vez que la validación pase, envíe una pequeña parte de las solicitudes al modelo de reemplazo. Supervise la calidad de recuperación, la latencia y las tasas de error antes de aumentar esa parte. Durante el período de observación, mantenga el modelo actual disponible para inferencia y sus vectores de documentos actualizados.</p>
<p>Vincule cada modelo a su campo vectorial objetivo como una versión de recuperación. Resuelva ese par al inicio de una solicitud y úselo tanto para la codificación de consultas como para la búsqueda, de modo que un cambio en la ruta predeterminada no pueda alterar la configuración de una solicitud a mitad de ejecución.</p>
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
<p>La interfaz HTTP del experimento acepta una versión explícita. Establecer <code translate="no">version</code> en <code translate="no">"B"</code> selecciona BGE-base-en-v1.5 y <code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>El servidor HTTP solo se ejecuta mientras el script del experimento está activo. Estos comandos ilustran su interfaz; los cambios manuales de enrutamiento durante una ejecución automatizada pueden interferir con el experimento.</p>
<p>El experimento comprueba el enrutamiento de versiones mixtas con 30 solicitudes: 6 usan el modelo de reemplazo y 24 usan el modelo actual. Esto verifica el comportamiento del enrutamiento bajo concurrencia baja; no establece la disponibilidad de producción ni mide la calidad de recuperación con usuarios reales.</p>
<p>En producción, asigne el tráfico de manera consistente por usuario, inquilino o sesión. Cuando el despliegue gradual pase la validación, haga que la versión de recuperación de reemplazo sea la predeterminada:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Si la calidad de recuperación, la latencia o las tasas de error no alcanzan el nivel esperado durante el período de observación, enrute las solicitudes posteriores de vuelta al modelo actual:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Conserve ambos campos vectoriales, solucione el problema y repita la validación del Paso 4 antes de intentar el cambio nuevamente.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Paso 6: Eliminar el campo vectorial anterior<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Después del período de observación, confirme que la reversión ya no es necesaria. Enrute todas las solicitudes al modelo de reemplazo, deje de escribir vectores del modelo actual y espere a que terminen todas las solicitudes en curso que usan el modelo actual. Luego elimine <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Verifique que <code translate="no">describe_collection()</code> ya no liste <code translate="no">vector_a</code> y que <code translate="no">list_indexes()</code> ya no liste <code translate="no">vector_a_hnsw</code>. En el experimento de origen, la eliminación quitó el campo y su índice asociado, preservando <code translate="no">vector_b</code>, los identificadores de documentos, los títulos y el texto fuente. Los registros nuevos con solo vectores del modelo de reemplazo siguieron siendo buscables.</p>
<p>Eliminar el campo pone fin a la ruta de reversión simple: cambiar la ruta por sí solo ya no puede restaurar la recuperación del modelo actual. El experimento utiliza un intervalo de observación fijo bajo concurrencia baja; un despliegue de producción necesita conteo de solicitudes o un mecanismo de drenaje para confirmar que las solicitudes de la versión anterior han terminado.</p>
<p>El espacio físico en el almacenamiento de objetos se recupera más tarde mediante procesos en segundo plano. Durante la migración, presupueste ambos conjuntos de vectores e índices, junto con el costo adicional de inferencia de embeddings.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Completar la migración<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La migración está completa cuando las búsquedas usan BGE-base-en-v1.5 con <code translate="no">vector_b</code>, las nuevas escrituras pueblan ese campo, y el campo e índice no utilizados han sido eliminados. Mantener ambas versiones de recuperación disponibles durante el relleno, la evaluación y el despliegue gradual le da tiempo para validar el reemplazo antes de comprometerse con él. Use la misma secuencia con un corpus y conjunto de consultas representativos al planificar su propia actualización de modelo.</p><h2 id="References" class="common-anchor-header">Referencias<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Instrucciones completas del experimento y reproducción</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Biblioteca de integración de modelos de Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR y el conjunto de datos SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Especificaciones del modelo BGE e instrucciones de consulta</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Cambios en el esquema de colecciones de Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Actualizaciones parciales de Milvus</a></p>
