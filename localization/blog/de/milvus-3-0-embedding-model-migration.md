---
id: milvus-3-0-embedding-model-migration.md
title: >-
  So wechseln Sie Embedding-Modelle in Milvus, ohne Ihre Collection neu
  aufzubauen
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
  Lernen Sie, wie Sie Embedding-Modelle in Milvus 3.0 upgraden, während die
  Suche online bleibt – mit Vektor-Backfill, Retrieval-Evaluierung,
  schrittweisem Rollout und Rollback.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Ein Upgrade eines Embedding-Modells bedeutet, die Vektoren für Ihre vorhandenen Dokumente neu zu generieren, während weiterhin Suchanfragen eingehen. Außerdem müssen Sie das Ersatzmodell evaluieren und eine Möglichkeit zum Rollback bereithalten, falls seine Abrufqualität oder Latenz nicht ausreicht.</p>
<p>Milvus 3.0 ermöglicht es Ihnen, Vektorfelder online hinzuzufügen und zu entfernen. Sie können das aktuelle Modell für die Beantwortung von Anfragen im Einsatz lassen, während Sie ein separates Feld mit den Vektoren des Ersatzmodells befüllen, die Ergebnisse auswerten und den Datenverkehr schrittweise umstellen. Dieses Tutorial zeigt diesen Prozess für eine Dokumenten-Wissensbasis, mit einem Upgrade von BGE-small-en-v1.5 auf BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Abbildung 1. Die sechs Phasen einer Embedding-Modell-Migration.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Experiment einrichten<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Das Beispiel verwendet den BEIR-Datensatz SciFact: 5.183 wissenschaftliche Dokumente und 300 Testanfragen mit Relevanzurteilen. Titel und Abstract jedes Dokuments bilden einen Textabschnitt, der als eine Entität gespeichert wird. Primärschlüssel, Chunking und Textaufbereitung bleiben während der gesamten Migration unverändert, sodass die Bewertung die Modelländerung isoliert.</p>
<p>Verwenden Sie die folgende Umgebung, um das bereitgestellte Experiment zu reproduzieren:</p>
<ul>
<li>Milvus 3.0.2 und PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 und uv. Die Setup-Befehle installieren die festgelegten Abhängigkeiten.</li>
<li>CPU-Inferenz in FP32 über Sentence Transformers und <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Netzwerkzugriff, um den SciFact-Datensatz und die beiden BGE-Modelle beim ersten Start herunterzuladen.</li>
</ul>
<p>Starten Sie mit einer erreichbaren Milvus-3.0.2-Instanz. Falls Sie eine neue Instanz benötigen, folgen Sie dem Docker-Compose-Setup im zugehörigen Repository. Holen Sie sich dann den Code und führen Sie das Experiment aus:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Ersetzen Sie bei Bedarf <code translate="no">--uri</code> durch Ihren Milvus-Endpunkt. Das Skript lädt die Daten herunter und führt die vollständige Migration in einer eigenen Testkollektion aus, einschließlich Bewertung, Umschalten des Datenverkehrs, Rollback-Prüfungen und Entfernung des alten Felds.</p>
<p>Ein erfolgreicher Lauf wird mit Status <code translate="no">0</code> beendet. Prüfen Sie in <code translate="no">artifacts/LATEST_SUCCESS</code> das Verzeichnis des Laufs und stellen Sie sicher, dass dessen <code translate="no">summary.json</code> <code translate="no">"success": true</code> enthält.</p>
<p>Die folgenden Codeausschnitte erläutern die Phasen, die das Skript implementiert. Sie müssen sie nach der Ausführung nicht erneut ausführen. Sie verwenden denselben Client, dieselben Modellinstanzen und denselben Kollektionsnamen. Die HTTP-Beispiele in Schritt 5 veranschaulichen die Schnittstelle des Skripts; der automatisierte Lauf steuert diese Anfragen selbst.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Schritt 1 Abruf mit dem aktuellen Modell aufbauen<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Rolle</strong></th><th><strong>Modell</strong></th><th><strong>Dimensionen</strong></th></tr>
</thead>
<tbody>
<tr><td>Aktuelles Modell</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Ersatzmodell</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p align="center">Tabelle 1. Embedding-Modelle und ihre Ausgabedimensionen.
</p><p>Beide Modelle akzeptieren bis zu 512 Token pro Eingabe; längere Eingaben werden gekürzt. Die angegebenen Abrufmetriken verwenden dieses Limit und die oben beschriebene Textaufbereitung.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Modelle und Client initialisieren</h3><p>Laden Sie beide Modelle mit <code translate="no">SentenceTransformerEmbeddingFunction</code>. Der Code fixiert ihre Revisionen über <code translate="no">MODEL_REVISIONS</code> im Repository. Im gesamten Tutorial beziehen sich <code translate="no">model_a</code>, <code translate="no">vector_a</code> und die Route <code translate="no">"A"</code> auf BGE-small-en-v1.5; ihre Pendants mit B beziehen sich auf BGE-base-en-v1.5.</p>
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
<p>Die Abfrageanweisung wird einmal über <code translate="no">query_instruction</code> konfiguriert. Verwenden Sie <code translate="no">encode_queries()</code> für Abfragetext und <code translate="no">encode_documents()</code> für Dokumenttext; diese Methoden wenden die entsprechenden Anweisungseinstellungen an.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Die Kollektion erstellen und Dokumente einfügen</h3><p>Die anfängliche Kollektion speichert die Dokument-ID, den Titel, den Quelltext und den Vektor des aktuellen Modells:</p>
<table>
<thead>
<tr><th><strong>Feld</strong></th><th><strong>Typ</strong></th><th><strong>Inhalt</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR-Primärschlüssel</td><td>SciFact-Dokument-ID, während der Migration unverändert</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Dokumenttitel, der in den Suchergebnissen zurückgegeben wird</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Titel, Zeilenumbruch und Abstract, die als Embedding-Eingabe verwendet werden</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR mit 384 Dimensionen</td><td>Embedding, erzeugt durch BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tabelle 2. Felder der anfänglichen Kollektion.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Der Helfer <code translate="no">load_data()</code> aus dem Repository lädt das vollständige Korpus von BEIR. Konvertieren Sie jedes Dokument in eine Entität, erzeugen Sie dessen Embedding mit dem aktuellen Modell und fügen Sie die Datensätze in Stapeln ein:</p>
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
<p>Erstellen Sie einen HNSW-Index auf <code translate="no">vector_a</code> und laden Sie die Kollektion. Der Helfer erstellt in Schritt 2 auch den Index für das Ersatzfeld.</p>
<pre><code translate="no" class="language-python"><span class="hljs-function">def <span class="hljs-title">create_vector_index</span>(<span class="hljs-params">field</span>):
    <span class="hljs-keyword">params</span> = client.prepare_index_params()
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
<p>Die Kollektion ist bereit für Suchen, die Abfragen mit BGE-small-en-v1.5 kodieren und auf <code translate="no">vector_a</code> zielen. Lassen Sie dieses Paar die Anfragen bearbeiten, während Sie das Ersatzmodell vorbereiten.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Schritt 2 Das Ersatz-Vektorfeld hinzufügen<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 erzeugt 384-dimensionale Vektoren; BGE-base-en-v1.5 erzeugt 768-dimensionale Vektoren. Das Ersatzmodell benötigt daher ein eigenes Feld und einen eigenen Index. Das Schreiben seiner Vektoren in <code translate="no">vector_a</code> würde die Dimensionsvalidierung fehlschlagen lassen. Selbst wenn die Dimensionen übereinstimmen, sollten die Embeddings verschiedener Modelle im Allgemeinen keinen gemeinsamen Abrufraum nutzen.</p>
<p>Behalten Sie <code translate="no">vector_a</code> und fügen Sie dann <code translate="no">vector_b</code> hinzu und erstellen Sie dessen Index:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Hinzugefügte Felder müssen <code translate="no">nullable=True</code> verwenden. Vorhandene Datensätze haben noch keinen Vektor des Ersatzmodells, daher stellt Milvus diesen Wert als <code translate="no">NULL</code> dar. Das Hinzufügen des Felds führt keine Embedding-Inferenz aus; die Anwendung muss die Vektoren berechnen und schreiben. Abfragen verwenden weiterhin das aktuelle Modell und <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Schritt 3 Die Ersatzvektoren nachträglich befüllen<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lesen Sie den Quelltext in Stapeln, kodieren Sie ihn mit BGE-base-en-v1.5 und schreiben Sie die Vektoren mithilfe der vorhandenen Primärschlüssel in <code translate="no">vector_b</code>. Setzen Sie <code translate="no">partial_update=True</code>, um Titel, Quelltext und die <code translate="no">vector_a</code>-Werte zu erhalten, die in jedem Upsert ausgelassen werden.</p>
<p>Wenn ein anderes System den Quelltext enthält, rufen Sie ihn dort ab und gleichen Sie ihn über den Primärschlüssel mit den Milvus-Datensätzen ab.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>Nach dem ersten Batch enthält das Beispiel <code translate="no">vector_b</code> in den geladenen Feldern und aktualisiert den Load. Das Quell-Experiment verifiziert, dass nachgefüllte Datensätze über dieses Feld abgerufen werden können, während Datensätze, deren <code translate="no">vector_b</code> noch <code translate="no">NULL</code> ist, von Suchen darauf ausgeschlossen sind.</p>
<p>Die Bewertung verwendet ein festes Korpus. In einer Live-Anwendung müssen Sie auch Dokumente synchronisieren, die während der Nachbefüllung erstellt oder geändert wurden. Halten Sie die Vektoren des aktuellen Modells während des gesamten Rollback-Fensters aktuell und stellen Sie sicher, dass die Vektoren des Ersatzmodells aufgeholt haben, bevor Sie den Datenverkehr umstellen.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Schritt 4: Backfill validieren und Abruf vergleichen<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bevor Sie Datenverkehr an das Ersatzmodell senden, bestätigen Sie, dass alle erforderlichen Vektoren geschrieben wurden, die inkrementelle Synchronisierung abgeschlossen ist, der neue Index bereit ist und <code translate="no">vector_b</code> geladen ist. Durchsuchen Sie das neue Feld, um den Abruf zu verifizieren. Das vollständige Skript prüft auch den gespeicherten Text und die Vektoren Datensatz für Datensatz. Verwenden Sie weiterhin das aktuelle Modell, wenn eine Prüfung fehlschlägt.</p>
<p>Der folgende Ausschnitt führt ein Flush der Collection aus, aktualisiert den Load und wartet bis zu 180 Sekunden darauf, dass der Index des Ersatzfelds fertig wird:</p>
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
<p>Ein index-bereiter Zustand bestätigt für sich genommen nicht, dass jedes Dokument einen Ersatzvektor hat. Schließen Sie die Backfill-Prüfungen ab, bevor Sie auswerten oder Datenverkehr umstellen.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Beide Modelle mit denselben Abfragen auswerten</h3><p>Das Experiment vergleicht zwei Metriken über alle 300 SciFact-Testabfragen:</p>
<ul>
<li><strong>Recall@10</strong> misst den Anteil der relevanten Dokumente, die unter den Top-10-Ergebnissen abgerufen werden.</li>
<li><strong>nDCG@10</strong> berücksichtigt sowohl die Relevanz als auch die Rangposition innerhalb dieser Ergebnisse.</li>
</ul>
<p>Beide Metriken werden über die Abfragen gemittelt. Kodieren Sie jede Abfrage mit dem Modell, das die Dokumentvektoren des Zielfelds erzeugt hat. Für das Ersatzmodell rufen Sie <code translate="no">encode_queries()</code> mit dem rohen Abfragetext auf; es wendet die bei der Initialisierung konfigurierte Anweisung an. Fügen Sie die Anweisung also nicht erneut voran.</p>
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
<p>Für die Baseline kodieren Sie dieselben Abfragen mit <code translate="no">model_a</code> und durchsuchen <code translate="no">vector_a</code>. Das vollständige Skript berechnet die Metriken und speichert die Relevanzurteile, die abgerufenen Dokument-IDs und die Ergebnisse pro Abfrage, sodass Sie einzelne Verbesserungen und Regressionen untersuchen können.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Abbildung 2. Abrufqualität auf SciFact vor und nach dem Modell-Upgrade.
</p><p>Im Quell-Experiment stieg Recall@10 von 0,8362 auf 0,8742, und nDCG@10 stieg von 0,7127 auf 0,7404. Diese Ergebnisse gelten für dieses Korpus, dieses Abfrage-Set und diese Konfiguration. Bewerten Sie das Ersatzmodell anhand Ihrer eigenen Workload, bevor Sie Produktionsdatenverkehr umstellen.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Schritt 5: Datenverkehr umstellen und Rollback beibehalten<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sobald die Validierung erfolgreich ist, senden Sie einen kleinen Anteil der Anfragen an das Ersatzmodell. Überwachen Sie Abrufqualität, Latenz und Fehlerraten, bevor Sie diesen Anteil erhöhen. Während des Beobachtungszeitraums halten Sie das aktuelle Modell für die Inferenz verfügbar und aktualisieren dessen Dokumentvektoren.</p>
<p>Binden Sie jedes Modell an sein Zielvektorfeld als eine Retrieval-Version. Lösen Sie dieses Paar zu Beginn einer Anfrage auf und verwenden Sie es sowohl für die Abfragekodierung als auch für die Suche, damit eine Änderung der Standardroute die Konfiguration einer Anfrage nicht mitten in der Ausführung ändern kann.</p>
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
<p>Die HTTP-Schnittstelle des Experiments akzeptiert eine explizite Version. Wenn Sie <code translate="no">version</code> auf <code translate="no">"B"</code> setzen, werden BGE-base-en-v1.5 und <code translate="no">vector_b</code> ausgewählt:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Der HTTP-Server läuft nur, solange das Experiment-Skript aktiv ist. Diese Befehle veranschaulichen die Schnittstelle; manuelle Routing-Änderungen während eines automatisierten Laufs können das Experiment stören.</p>
<p>Das Experiment prüft gemischtes Routing mit 30 Anfragen: 6 verwenden das Ersatzmodell und 24 das aktuelle Modell. Dies verifiziert das Routing-Verhalten bei geringer Nebenläufigkeit; es bestätigt weder die Produktionsverfügbarkeit noch misst es die Abrufqualität mit echten Benutzern.</p>
<p>In der Produktion weisen Sie Datenverkehr konsistent nach Benutzer, Mandant oder Sitzung zu. Wenn die schrittweise Einführung die Validierung besteht, machen Sie die Ersatz-Retrieval-Version zur Standardversion:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Falls Abrufqualität, Latenz oder Fehlerraten während des Beobachtungszeitraums zu wünschen übrig lassen, leiten Sie nachfolgende Anfragen wieder an das aktuelle Modell:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Behalten Sie beide Vektorfelder, beheben Sie das Problem und wiederholen Sie die Validierung aus Schritt 4, bevor Sie den Wechsel erneut versuchen.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Schritt 6: Altes Vektorfeld entfernen<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nach dem Beobachtungszeitraum bestätigen Sie, dass kein Rollback mehr erforderlich ist. Leiten Sie alle Anfragen an das Ersatzmodell, stoppen Sie das Schreiben der Vektoren des aktuellen Modells und warten Sie, bis alle laufenden Anfragen mit dem aktuellen Modell abgeschlossen sind. Entfernen Sie dann <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Prüfen Sie, dass <code translate="no">describe_collection()</code> <code translate="no">vector_a</code> nicht mehr auflistet und dass <code translate="no">list_indexes()</code> <code translate="no">vector_a_hnsw</code> nicht mehr auflistet. Im Quell-Experiment entfernte das Drop das Feld und den zugehörigen Index, während <code translate="no">vector_b</code>, Dokument-IDs, Titel und Quelltext erhalten blieben. Neue Datensätze mit ausschließlich Vektoren des Ersatzmodells blieben durchsuchbar.</p>
<p>Das Entfernen des Felds beendet den einfachen Rollback-Pfad: Eine Änderung der Route allein kann den Abruf über das aktuelle Modell nicht mehr wiederherstellen. Das Experiment verwendet ein festes Beobachtungsintervall unter geringer Nebenläufigkeit; eine Produktionsbereitstellung benötigt eine Anfragezählung oder einen Drain-Mechanismus, um zu bestätigen, dass Anfragen der alten Version abgeschlossen wurden.</p>
<p>Physischer Speicherplatz im Objektspeicher wird später von Hintergrundprozessen zurückgewonnen. Planen Sie während der Migration sowohl beide Sätze von Vektoren und Indizes als auch die zusätzlichen Kosten für die Embedding-Inferenz ein.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Migration abschließen<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Migration ist abgeschlossen, wenn Suchen BGE-base-en-v1.5 mit <code translate="no">vector_b</code> verwenden, neue Schreibvorgänge dieses Feld befüllen und das ungenutzte Feld sowie der Index entfernt wurden. Wenn Sie beide Retrieval-Versionen während Backfill, Auswertung und Einführung verfügbar halten, haben Sie Zeit, das Ersatzmodell zu validieren, bevor Sie sich darauf festlegen. Verwenden Sie dieselbe Abfolge mit einem repräsentativen Korpus und Abfrage-Set, wenn Sie Ihr eigenes Modell-Upgrade planen.</p><h2 id="References" class="common-anchor-header">Referenzen<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Vollständige Experiment- und Reproduktionsanweisungen</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Milvus-Modellintegrationsbibliothek</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR und der SciFact-Datensatz</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-Modellspezifikationen und Abfrageanweisungen</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Änderungen am Milvus-Collection-Schema</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Milvus-Teilaktualisierungen</a></p>
