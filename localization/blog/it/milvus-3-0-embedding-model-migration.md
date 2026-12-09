---
id: milvus-3-0-embedding-model-migration.md
title: >-
  Come cambiare i modelli di embedding in Milvus senza ricostruire la tua
  collection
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
  Scopri come aggiornare i modelli di embedding in Milvus 3.0 mantenendo online
  la ricerca, con backfill dei vettori, valutazione del recupero, distribuzione
  graduale e rollback.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Aggiornare un modello di embedding significa rigenerare i vettori per i documenti esistenti mentre continuano ad arrivare richieste di ricerca. Devi anche valutare il modello sostitutivo e mantenere un modo per eseguire il rollback se la sua qualità di recupero o la latenza risultano insufficienti.</p>
<p>Milvus 3.0 consente di aggiungere e rimuovere campi vettoriali online. Puoi mantenere il modello attuale a servizio delle query mentre popoli un campo separato con i vettori del modello sostitutivo, valuti i risultati e sposti gradualmente il traffico. Questa esercitazione segue tale processo per una knowledge base di documenti, eseguendo l'upgrade da BGE-small-en-v1.5 a BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 1. Le sei fasi di una migrazione del modello di embedding.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Configurare l'esperimento<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'esempio usa il dataset SciFact di BEIR: 5.183 documenti scientifici e 300 query di test con giudizi di rilevanza. Il titolo e l'abstract di ciascun documento formano un unico blocco di testo, memorizzato come un'unica entità. Le chiavi primarie, la suddivisione in blocchi e la preparazione del testo rimangono invariate durante la migrazione, così la valutazione isola il cambiamento del modello.</p>
<p>Usa il seguente ambiente per riprodurre l'esperimento fornito:</p>
<ul>
<li>Milvus 3.0.2 e PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 e uv. I comandi di configurazione installano le dipendenze bloccate.</li>
<li>Inferenza CPU in FP32 tramite Sentence Transformers e <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Accesso alla rete per scaricare il dataset SciFact e i due modelli BGE al primo avvio.</li>
</ul>
<p>Inizia con un'istanza Milvus 3.0.2 accessibile. Se ti serve una nuova istanza, segui la configurazione Docker Compose nel repository allegato. Poi ottieni il codice ed esegui l'esperimento:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Sostituisci <code translate="no">--uri</code> con il tuo endpoint Milvus se necessario. Lo script scarica i dati ed esegue la migrazione completa in una collection di test dedicata, includendo valutazione, commutazione del traffico, verifiche di rollback e rimozione del vecchio campo.</p>
<p>Un'esecuzione riuscita termina con stato <code translate="no">0</code>. Controlla <code translate="no">artifacts/LATEST_SUCCESS</code> per la directory dell'esecuzione e conferma che il suo <code translate="no">summary.json</code> contenga <code translate="no">"success": true</code>.</p>
<p>I frammenti seguenti spiegano le fasi implementate dallo script. Non devi eseguirli di nuovo dopo averlo lanciato. Condividono lo stesso client, le stesse istanze di modello e lo stesso nome di collection. Gli esempi HTTP nel Passo 5 illustrano l'interfaccia dello script; l'esecuzione automatizzata gestisce da sé tali richieste.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Passo 1 Costruire il recupero con il modello attuale<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Ruolo</strong></th><th><strong>Modello</strong></th><th><strong>Dimensioni</strong></th></tr>
</thead>
<tbody>
<tr><td>Modello attuale</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Modello sostitutivo</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>Tabella 1. Modelli di embedding e relative dimensioni di output.</p>
<p>Entrambi i modelli accettano fino a 512 token per input; gli input più lunghi vengono troncati. Le metriche di recupero riportate usano questo limite e la preparazione del testo descritta sopra.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Inizializzare i modelli e il client</h3><p>Carica entrambi i modelli con <code translate="no">SentenceTransformerEmbeddingFunction</code>. Il codice fissa le loro revisioni tramite <code translate="no">MODEL_REVISIONS</code> nel repository. In tutta l'esercitazione, <code translate="no">model_a</code>, <code translate="no">vector_a</code> e la route <code translate="no">"A"</code> si riferiscono a BGE-small-en-v1.5; le loro controparti B si riferiscono a BGE-base-en-v1.5.</p>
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
<p>L'istruzione per le query è configurata una sola volta tramite <code translate="no">query_instruction</code>. Usa <code translate="no">encode_queries()</code> per il testo delle query e <code translate="no">encode_documents()</code> per il testo dei documenti; questi metodi applicano le impostazioni di istruzione appropriate.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Creare la collection e inserire i documenti</h3><p>La collection iniziale memorizza l'ID del documento, il titolo, il testo sorgente e il vettore del modello attuale:</p>
<table>
<thead>
<tr><th><strong>Campo</strong></th><th><strong>Tipo</strong></th><th><strong>Contenuto</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR chiave primaria</td><td>ID SciFact del documento, invariato durante la migrazione</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Titolo del documento restituito nei risultati di ricerca</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Titolo, a-capo e abstract usati come input per l'embedding</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR a 384 dimensioni</td><td>Embedding generato da BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tabella 2. Campi iniziali della collection.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>L'helper <code translate="no">load_data()</code> del repository scarica l'intero corpus da BEIR. Converti ogni documento in un'entità, genera il suo embedding con il modello attuale e inserisci i record in batch:</p>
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
<p>Crea un indice HNSW su <code translate="no">vector_a</code> e carica la collection. L'helper creerà anche l'indice del campo sostitutivo nel Passo 2.</p>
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
<p>La collection è pronta per le ricerche che codificano le query con BGE-small-en-v1.5 e puntano a <code translate="no">vector_a</code>. Mantieni in servizio quella coppia per gestire le richieste mentre prepari il modello sostitutivo.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Passo 2 Aggiungere il campo vettoriale sostitutivo<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 produce vettori a 384 dimensioni; BGE-base-en-v1.5 produce vettori a 768 dimensioni. Il modello sostitutivo richiede quindi un proprio campo e un proprio indice. Scrivere i suoi vettori in <code translate="no">vector_a</code> farebbe fallire la validazione delle dimensioni. Anche quando le dimensioni coincidono, gli embedding di modelli diversi generalmente non dovrebbero condividere uno spazio di recupero.</p>
<p>Mantieni <code translate="no">vector_a</code>, poi aggiungi <code translate="no">vector_b</code> e crea il suo indice:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>I campi aggiunti devono usare <code translate="no">nullable=True</code>. I record esistenti non hanno ancora un vettore del modello sostitutivo, quindi Milvus rappresenta tale valore come <code translate="no">NULL</code>. L'aggiunta del campo non esegue l'inferenza dell'embedding; l'applicazione deve calcolare e scrivere i vettori. Le query usano ancora il modello attuale e <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Passo 3 Backfill dei vettori sostitutivi<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Leggi il testo sorgente in batch, codificalo con BGE-base-en-v1.5 e scrivi i vettori in <code translate="no">vector_b</code> usando le chiavi primarie esistenti. Imposta <code translate="no">partial_update=True</code> per preservare il titolo, il testo sorgente e i valori di <code translate="no">vector_a</code> omessi da ogni upsert.</p>
<p>Se un altro sistema detiene il testo sorgente, recuperalo da lì e abbinalo ai record Milvus tramite la chiave primaria.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>Dopo il primo batch, l'esempio include <code translate="no">vector_b</code> nei campi caricati e aggiorna il caricamento. L'esperimento originale verifica che i record compilati tramite backfill possano essere recuperati tramite questo campo, mentre i record il cui <code translate="no">vector_b</code> è ancora <code translate="no">NULL</code> sono esclusi dalle ricerche su di esso.</p>
<p>La valutazione usa un corpus fisso. In un'applicazione reale, devi anche sincronizzare i documenti creati o modificati durante il backfill. Mantieni aggiornati i vettori del modello corrente per tutta la finestra di rollback e verifica che i vettori del modello sostitutivo siano allineati prima di spostare il traffico.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Passaggio 4: Convalida il backfill e confronta il recupero<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Prima di inviare traffico al modello sostitutivo, conferma che tutti i vettori richiesti siano stati scritti, che la sincronizzazione incrementale sia completa, che il nuovo indice sia pronto e che <code translate="no">vector_b</code> sia caricato. Cerca nel nuovo campo per verificare il recupero. Lo script completo controlla anche il testo e i vettori memorizzati, record per record. Se uno qualsiasi dei controlli fallisce, continua a usare il modello corrente.</p>
<p>Il seguente snippet esegue il flush della collection, aggiorna il caricamento e attende fino a 180 secondi che l'indice del campo sostitutivo sia completato:</p>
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
<p>Uno stato di indice pronto non conferma di per sé che ogni documento abbia un vettore sostitutivo. Completa i controlli del backfill prima di valutare o spostare il traffico.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Valuta entrambi i modelli sulle stesse query</h3>
<p>L'esperimento confronta due metriche su tutte le 300 query di test SciFact:</p>
<ul>
<li><strong>Recall@10</strong> misura la proporzione di documenti rilevanti recuperati tra i primi 10 risultati.</li>
<li><strong>nDCG@10</strong> tiene conto sia della rilevanza sia della posizione in classifica all'interno di questi risultati.</li>
</ul>
<p>Entrambe le metriche sono mediate su tutte le query. Codifica ogni query con il modello che ha generato i vettori dei documenti del campo di destinazione. Per il modello sostitutivo, chiama <code translate="no">encode_queries()</code> con il testo grezzo della query; il modello applica l'istruzione configurata durante l'inizializzazione, quindi non anteporre di nuovo l'istruzione.</p>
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
<p>Per la baseline, codifica le stesse query con <code translate="no">model_a</code> e cerca in <code translate="no">vector_a</code>. Lo script completo calcola le metriche e salva i giudizi di rilevanza, gli ID dei documenti recuperati e i risultati per query, consentendoti di esaminare i singoli miglioramenti e le regressioni.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 2. Qualità del recupero su SciFact prima e dopo l'aggiornamento del modello.
</p>
<p>Nell'esperimento originale, Recall@10 è passato da 0,8362 a 0,8742 e nDCG@10 da 0,7127 a 0,7404. Questi risultati valgono per questo corpus, per questo insieme di query e per questa configurazione. Valuta il modello sostitutivo sul tuo workload prima di spostare il traffico di produzione.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Passaggio 5: Sposta il traffico e mantieni il rollback<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Una volta superata la validazione, invia una piccola parte delle richieste al modello sostitutivo. Monitora la qualità del recupero, la latenza e i tassi di errore prima di aumentare quella quota. Durante il periodo di osservazione, mantieni disponibile il modello corrente per l'inferenza e tieni aggiornati i suoi vettori dei documenti.</p>
<p>Associa ogni modello al suo campo vettoriale di destinazione come una versione di recupero. Risolvi questa coppia all'inizio di una richiesta e usala sia per la codifica della query sia per la ricerca, in modo che una modifica alla rotta predefinita non possa cambiare la configurazione di una richiesta a metà esecuzione.</p>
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
<p>L'interfaccia HTTP dell'esperimento accetta una versione esplicita. Impostando <code translate="no">version</code> su <code translate="no">"B"</code> si selezionano BGE-base-en-v1.5 e <code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Il server HTTP viene eseguito solo mentre lo script dell'esperimento è attivo. Questi comandi illustrano la sua interfaccia; modifiche manuali all'instradamento durante un'esecuzione automatica possono interferire con l'esperimento.</p>
<p>L'esperimento verifica l'instradamento con versioni miste usando 30 richieste: 6 usano il modello sostitutivo e 24 il modello corrente. Questo verifica il comportamento dell'instradamento in condizioni di bassa concorrenza; non stabilisce la disponibilità in produzione né misura la qualità del recupero con utenti reali.</p>
<p>In produzione, assegna il traffico in modo coerente per utente, tenant o sessione. Quando il rollout graduale supera la validazione, rendi predefinita la versione di recupero sostitutiva:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Se la qualità del recupero, la latenza o i tassi di errore non soddisfano i requisiti durante il periodo di osservazione, reindirizza le richieste successive al modello corrente:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Mantieni entrambi i campi vettoriali, risolvi il problema e ripeti la validazione del Passaggio 4 prima di tentare nuovamente la commutazione.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Passaggio 6: Rimuovi il vecchio campo vettoriale<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Dopo il periodo di osservazione, conferma che il rollback non sia più necessario. Instrada tutte le richieste al modello sostitutivo, smetti di scrivere i vettori del modello corrente e attendi che tutte le richieste in corso che usano il modello corrente siano completate. Poi rimuovi <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Controlla che <code translate="no">describe_collection()</code> non elenchi più <code translate="no">vector_a</code> e che <code translate="no">list_indexes()</code> non elenchi più <code translate="no">vector_a_hnsw</code>. Nell'esperimento originale, la rimozione ha eliminato il campo e l'indice associato, preservando <code translate="no">vector_b</code>, gli ID dei documenti, i titoli e il testo sorgente. I nuovi record con solo i vettori del modello sostitutivo sono rimasti ricercabili.</p>
<p>Rimuovere il campo elimina il semplice percorso di rollback: modificare solo la rotta non può più ripristinare il recupero con il modello corrente. L'esperimento usa un intervallo di osservazione fisso in condizioni di bassa concorrenza; una distribuzione in produzione richiede un conteggio delle richieste o un meccanismo di drenaggio per confermare che le richieste della versione precedente siano state completate.</p>
<p>Lo spazio fisico nell'object storage viene recuperato successivamente da processi in background. Durante la migrazione, metti in conto entrambi gli insiemi di vettori e indici, oltre al costo aggiuntivo di inferenza per gli embedding.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Completa la migrazione<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>La migrazione è completa quando le ricerche usano BGE-base-en-v1.5 con <code translate="no">vector_b</code>, le nuove scritture popolano quel campo e il campo e l'indice inutilizzati sono stati rimossi. Mantenere disponibili entrambe le versioni di recupero durante backfill, valutazione e rollout ti dà il tempo di validare il sostituto prima di adottarlo definitivamente. Usa la stessa sequenza con un corpus e un insieme di query rappresentativi quando pianifichi il tuo aggiornamento del modello.</p><h2 id="References" class="common-anchor-header">Riferimenti<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Istruzioni complete per l'esperimento e la riproduzione</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Libreria di integrazione dei modelli Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR e il dataset SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Specifiche del modello BGE e istruzioni di interrogazione</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Modifiche allo schema delle collection Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Aggiornamenti parziali in Milvus</a></p>
