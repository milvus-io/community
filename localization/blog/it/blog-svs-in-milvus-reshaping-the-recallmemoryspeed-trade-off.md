---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS in Milvus: Rimodellare il compromesso tra Recall–Memoria–Velocità'
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana con compressione LeanVec supera HNSW SQ8 in QPS e latenza con un
  recall al 95%, continua a salire fino al 98% e 99% di recall dove HNSW SQ8
  crolla, e ci arriva più velocemente di HNSW FP16 — con un'impronta di memoria
  che mantiene i tuoi costi sotto controllo su larga scala.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Ogni indice vettoriale in produzione impone lo stesso compromesso in fase di ricerca: <strong>elevato richiamo, un'impronta di memoria ridotta e query veloci</strong> — raramente ottieni tutti e tre insieme. Aumenta il richiamo e di solito lo paghi in memoria (abbandoni la compressione) o in latenza (allarghi la finestra di ricerca finché il throughput non crolla). E questo vale solo per la ricerca: la costruzione dell'indice è un costo a sé, soprattutto per gli indici a grafo. La <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guida all'ottimizzazione dei costi</a> di Milvus espone chiaramente il compromesso: per carichi di lavoro sensibili ai costi raccomanda <code translate="no">IVF_SQ8</code> per il suo risparmio di memoria di circa 4×, e indica HNSW come la scelta avida di memoria a cui ricorrere “solo quando la latenza conta più del costo”.</p>
<p>Ma molti carichi di lavoro in produzione <em>davvero</em> hanno bisogno della velocità e del richiamo di classe HNSW — le pipeline RAG, il recupero agentico e i sistemi di raccomandazione sono tutti sensibili a ciò che manca nel top-k, e vogliono sempre più spingere il richiamo oltre il ~95% che l'HNSW quantizzato offre con comodità. Il modo usuale per ridurre il costo di memoria di HNSW è la quantizzazione scalare: <code translate="no">HNSW_SQ</code> (basato su <a href="https://github.com/facebookresearch/faiss">Faiss</a>) con <code translate="no">SQ8</code> quantizza ogni dimensione a 8 bit, offrendo una ricerca rapida con un richiamo di circa il 95% a una frazione della memoria a piena precisione. Questa è la baseline ad alte prestazioni pragmatica su cui la maggior parte dei team si assesta — ed è quella che inizia a incrinarsi nel momento in cui serve un richiamo superiore al 95%.</p>
<p><strong>SVS Vamana</strong>, un nuovo indice in Milvus basato sulla libreria <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> di Intel, cambia le carte in tavola. Con la compressione <strong>LeanVec</strong> abilitata — la chiameremo <strong>SVS LeanVec</strong> — la sua curva richiamo-QPS si colloca al di sopra sia di HNSW SQ8 che di HNSW FP16 in tutto l'intervallo operativo: più throughput e latenza più bassa per qualsiasi livello di richiamo, con il vantaggio che si allarga man mano che si spinge il richiamo più in alto, restando ben lontani dal costo di memoria di FP16. <strong>Sposta in modo significativo</strong> il compromesso richiamo / memoria / prestazioni che la maggior parte dei team considera fisso.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec è in testa per throughput (a sinistra, più alto è meglio) e latenza (a destra, più bassa è meglio) in tutto l'intervallo di richiamo.</em></p>
<p>Questo post illustra cosa fanno concretamente SVS Vamana e LeanVec, perché la memoria è l'asse che determina la tua spesa, e poi mostra i numeri su quattro dataset in base alle metriche che contano in produzione: <strong>query al secondo, latenza P99, tempo di caricamento, impronta di memoria e quella che le lega insieme, throughput per gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Perché questo compromesso è in realtà un problema di costi<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Richiamo, memoria e velocità</strong> sono intrecciati perché tutto si riduce al costo. Per un indice vettoriale in memoria, la memoria è dove va a finire la spesa — la stessa <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guida all'ottimizzazione dei costi</a> colloca lì <strong>85–90%</strong> del tuo budget, perché mantenere i vettori e il loro grafo residenti in RAM è ciò che rende veloce la ricerca. Le leve sono semplici:</p>
<ul>
<li><strong>Comprimere di più</strong> → costa meno, ma il richiamo cala a meno che non si allarghi la ricerca.</li>
<li><strong>Allargare la ricerca</strong> → il richiamo si riprende, ma la latenza e il costo per query salgono.</li>
<li><strong>Archiviare in piena precisione</strong> → il richiamo è facile, ma la memoria — e la spesa — lievitano.</li>
</ul>
<p>Con un richiamo del 95% puoi sfuggire a questa trappola con HNSW SQ8. Oltre il 95%, l'HNSW quantizzato ti riporta verso l'archiviazione a piena precisione o verso ricerche così ampie da risultare impraticabili. SVS LeanVec comprime <em>ciò che attraversi</em> in modo molto aggressivo, mantenendo <em>ciò con cui fai il re-rank</em> abbastanza fedele da recuperare l'accuratezza — e lo fa con vettori quantizzati ovunque, senza mai una copia a piena precisione. Ecco come.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Cos'è SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana si basa su un <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>grafo Vamana</strong></a> — lo stesso grafo di prossimità in memoria alla base di <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, potato in modo che la ricerca “salti” verso la query in pochi passi a lungo raggio invece di strisciare da un vicino all'altro. Già da solo questo lo rende un indice a grafo solido. Ciò che lo rende interessante per la produzione con memoria limitata è la compressione stratificata sopra: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: riduzione della dimensionalità <em>e</em> quantizzazione insieme<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> comprime i vettori in due modi contemporaneamente:</p>
<ul>
<li><strong>Riduzione della dimensionalità.</strong> Ogni vettore viene sottoposto a una proiezione lineare che lo riduce a una frazione della dimensionalità originale — metà, un quarto, un sesto, come preferisci configurare. Il grafo Vamana viene costruito e interrogato su questa rappresentazione <strong>primaria</strong> ridotta, quindi la maggior parte dei calcoli delle distanze durante l'attraversamento avviene in uno spazio molto più piccolo.</li>
<li><strong>Quantizzazione.</strong> Sia i vettori primari ridotti sia una copia <strong>secondaria</strong> a dimensionalità completa vengono compressi con <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (quantizzazione vettoriale localmente adattativa) — tipicamente <strong>4 bit</strong> per dimensione per la struttura primaria che fa il lavoro pesante durante l'attraversamento, e <strong>8 bit</strong> per dimensione per la struttura secondaria usata per riordinare i candidati finali e recuperare l'accuratezza persa con la riduzione della dimensionalità. Nota che la copia secondaria è <em>a dimensionalità completa ma comunque quantizzata</em> — LeanVec non conserva mai una copia float32 a piena precisione. La secondaria a 8 bit per dimensione è già circa 4× più piccola dell'embedding float32 originale; è “ad alta fedeltà” solo rispetto alla primaria compressa in modo aggressivo, non a piena precisione.</li>
</ul>
<p>Ecco l'intuizione chiave, il meccanismo dietro ogni numero qui sotto. SQ8 riduce ogni dimensione a 8 bit ma continua a cercare il vettore <em>a dimensionalità completa</em> a <em>ogni passo</em>. LeanVec cerca un vettore <em>molto più piccolo e a dimensionalità ridotta</em> a ogni passo, e riordina il piccolo insieme di candidati sopravvissuti confrontandolo con la copia secondaria a dimensionalità completa (ma comunque a 8 bit). Meno dati da far passare per la memoria nel percorso critico, e anche il passaggio di re-ranking non tocca mai un vettore a piena precisione — è così che risulta simultaneamente più veloce, più piccolo <em>e</em> in alto sulla curva di richiamo.</p>
<p>Di default, LeanVec utilizza una modalità <strong>out-of-distribution (OOD)</strong> che apprende <em>due</em> proiezioni — una per i vettori di base, una per le query — invece dell'unica proiezione condivisa della più semplice costruzione in-distribution (ID). Questa flessibilità extra brilla quando query e vettori indicizzati seguono distribuzioni diverse (il caso canonico è il cross-modale testo-immagine), ed è utile anche in-distribution. OOD comporta un tempo di costruzione aggiuntivo, quindi puoi passare alla costruzione ID quando la velocità di costruzione è più importante; valutiamo entrambe.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Provarlo in Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Questo è il meccanismo — ecco come metterlo in pratica. La creazione dell'indice è simile a quella di qualsiasi altro indice Milvus:</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>In fase di ricerca, <code translate="no">search_window_size</code> controlla il compromesso richiamo/latenza, esattamente come fa <code translate="no">ef</code> per HNSW. Inoltre, <code translate="no">search_buffer_capacity</code> deve essere almeno <code translate="no">search_window_size</code>.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>Fai riferimento alla <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentazione dell'indice SVS Vamana</a> per il riferimento completo dei parametri: ottimizzazione della costruzione del grafo, OOD e gli altri tipi di archiviazione (FP32, FP16, SQ8 per SVS Vamana non compresso; LVQ4x0/LVQ4x4/LVQ4x8 per la quantizzazione LVQ senza riduzione della dimensionalità).</p>
<p><strong>Abilitare SVS.</strong> Il supporto SVS non è abilitato nelle immagini predefinite di Milvus, quindi compila Milvus dal sorgente con <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> per provarlo.</p>
<p><strong>Scegliere un tipo di archiviazione.</strong> <code translate="no">LeanVec4x8</code> è un buon default: riduzione della dimensionalità più LVQ a 4/8 bit — ed è ciò che valutiamo qui. Da qui:</p>
<ul>
<li>Vuoi <strong>più richiamo / fedeltà più alta</strong> (a scapito di un po' di memoria)? Usa LVQ <em>senza</em> riduzione della dimensionalità (<code translate="no">LVQ4x8</code>), oppure alza la dim di LeanVec (il suffisso <code translate="no">_N</code> nella stringa della factory).</li>
<li>Vuoi un'<strong>impronta più piccola</strong> (a scapito di un po' di richiamo)? Spingi più in là: una dim LeanVec più bassa, una secondaria a 4 bit (<code translate="no">LeanVec4x4</code>) oppure una LVQ a 4 bit senza secondaria (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Non sei su Intel?</strong> Usa <code translate="no">FP16</code> o <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Configurazione<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo valutato SVS LeanVec (archiviazione <code translate="no">LeanVec4x8</code> — primaria a 4 bit, secondaria a 8 bit — sia con che senza OOD, con diverse dimensioni della finestra di ricerca) confrontandolo con l'indice <code translate="no">HNSW_SQ</code> basato su Faiss di Milvus, in entrambe le modalità di archiviazione a quantizzazione scalare <code translate="no">FP16</code> e <code translate="no">SQ8</code>, su quattro combinazioni di dataset/scala:</p><table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>Dimensioni</strong></th><th><strong>Vettori</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Per ogni dataset, abbiamo esplorato i parametri di ricerca di ogni indice su un intervallo di valori di richiamo — tracciando le curve complete richiamo-QPS — sia a <strong>k=10 che a k=100</strong>. Abbiamo misurato <strong>il tempo di caricamento dell'indice</strong>, <strong>le query al secondo (QPS)</strong> e <strong>la latenza P99</strong>, con una concorrenza fissa di 100 thread client.</p>
<p>Utilizziamo la modalità <strong>FP16 a 16 bit</strong> di HNSW come baseline di peso maggiore, piuttosto che la FP32 non compressa a 32 bit. La FP32 memorizza il doppio dei byte per vettore (≈2× la memoria della FP16) senza alcun vantaggio in termini di throughput di ricerca e con un richiamo essenzialmente identico, quindi la FP16 è l'HNSW più forte e più competitivo in termini di costi da confrontare — il vantaggio di memoria di SVS rispetto al semplice HNSW FP32 sarebbe solo più ampio.</p>
<p><strong>Dettagli di configurazione.</strong> Le build di SVS utilizzavano un grado massimo del grafo Vamana pari a 64 (finestra di costruzione 200) e una dimensione LeanVec di 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW utilizzava M=32 (fino a <code translate="no">2M = 64</code> vicini per nodo nel suo livello base) e efConstruction=200 — quindi il grafo Vamana a strato singolo di SVS con grado massimo 64 corrisponde alla connettività del livello base di HNSW. Tutti gli indici utilizzavano la metrica <strong>COSINE</strong>. Abbiamo eseguito tutto con <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus su un server AWS <code translate="no">r8id.4xlarge</code> (16 vCPU, Intel Xeon 6, 128 GiB di RAM, 950 GB NVMe SSD), pilotato da un client <code translate="no">c8i.4xlarge</code> (16 vCPU, Intel Xeon 6). Milvus 3.0 (pre-release, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Il quadro completo Richiamo–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La figura nell'introduzione riguarda Cohere; lo stesso pattern vale per tutti e quattro i dataset e per l'intero intervallo di richiamo. Le tabelle e le figure che seguono sono a k=10; abbiamo valutato anche k=100, che racconta la stessa storia — SVS LeanVec in testa in tutto l'intervallo di richiamo. I numeri SVS utilizzano LeanVec con OOD attivo. OOD migliora il throughput delle query rispetto alla variante in-distribuzione (ID) più veloce da costruire — un piccolo vantaggio a ~95% di richiamo che si allarga a obiettivi più alti (e ancora maggiore su dati cross-modali) — in cambio di un tempo di costruzione aggiuntivo (vedi Tempo di caricamento). Il confronto complessivo rimane valido in entrambi i casi; i margini qui sono con OOD attivo. Iniziamo da un punto operativo standard — circa 95% di richiamo — dove SVS LeanVec batte già HNSW SQ8, la configurazione HNSW più economica, su <strong>ogni dataset</strong>, su <strong>entrambi</strong> QPS e latenza P99:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>QPS HNSW SQ8</strong></th><th><strong>P99 HNSW SQ8</strong></th><th><strong>QPS SVS LeanVec</strong></th><th><strong>P99 SVS LeanVec</strong></th><th><strong>Guadagno QPS</strong></th><th><strong>Riduzione latenza</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Tutti i valori di richiamo calibrati al 95% a k=10; concorrenza = 100.</em></p>
<p><strong>Risultati chiave:</strong></p>
<ul>
<li>Fino a <strong>×1.84 di QPS in più</strong> e <strong>fino a −38% di latenza P99</strong> rispetto a HNSW SQ8, allo stesso 95% di richiamo.</li>
<li>I guadagni sono maggiori sui dataset ad alta dimensionalità e su larga scala (Bioasq 1024D, OpenAI 5M) — proprio dove il costo di far passare vettori a dimensionalità completa attraverso la memoria è più pesante, e proprio dove la riduzione della dimensionalità di LeanVec ripaga di più.</li>
<li>SVS LeanVec <strong>supera anche HNSW FP16</strong> su ogni dataset qui — nonostante FP16 memorizzi ogni dimensione a 16 bit senza alcuna riduzione della dimensionalità.</li>
</ul>
<p>Ma il 95% è solo un punto sulla curva — e <strong>il vantaggio di SVS cresce man mano che si richiede un richiamo più alto.</strong> Come mostra la figura iniziale, il throughput di SVS LeanVec diminuisce dolcemente all'aumentare del richiamo, mentre quello dell'HNSW SQ8 quantizzato crolla. I numeri su Cohere-1M rendono concreta la divergenza:</p>
<table>
<thead>
<tr><th><strong>Obiettivo di richiamo</strong></th><th><strong>QPS HNSW SQ8</strong></th><th><strong>P99 HNSW SQ8</strong></th><th><strong>QPS SVS LeanVec</strong></th><th><strong>P99 SVS LeanVec</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>Il vantaggio di SVS <strong>cresce da ×1.4 al 95% di richiamo a ×1.9 al 98% e ×4.6 al 99%.</strong> Al 99%, il throughput di HNSW SQ8 è crollato a circa un <strong>quinto</strong> del suo valore al 95%, e la sua latenza P99 è più che <strong>quadruplicata</strong> — la finestra di ricerca necessaria su vettori quantizzati è così ampia — mentre SVS LeanVec ha rinunciato molto meno.</p>
<p>Lo stesso pattern vale per tutti i dataset, e su quelli più grandi e ad alta dimensionalità è ancora più evidente: <strong>con le impostazioni di ricerca utilizzate qui, il throughput di HNSW SQ8 crolla mentre si avvicina alla parte alta dell'intervallo di richiamo</strong>, fermandosi al di sotto degli obiettivi più alti su OpenAI-500K, OpenAI-5M e Bioasq. OpenAI-5M lo mostra chiaramente:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec è in testa sul throughput (a sinistra) e sulla latenza (a destra) in tutto l'intervallo di richiamo; HNSW SQ8 è in ritardo ovunque, e HNSW FP16 colma il divario solo al richiamo più alto (maggiori dettagli sotto).</em></p>
<p>Questo lascia <strong>HNSW FP16</strong> come alternativa a maggiore fedeltà — ma comporta il costo di memoria completo di 16 bit per dimensione di HNSW, e SVS la eguaglia o la supera anche lì:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec mantiene 7,252 QPS contro i 4,873 della FP16 — un <strong>vantaggio del 49% sul QPS e una latenza P99 inferiore del 28%</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4,523 QPS / 35.95 ms P99 vs FP16 3,868 QPS / 42.14 ms — in vantaggio su entrambi.</li>
<li><strong>OpenAI 5M, 99%:</strong> l'unico caso in cui FP16 vince (1,186 QPS / 114.28 ms vs 1,011 QPS / 131.44 ms). L'aggressiva riduzione della dimensionalità di 6× che abbiamo usato richiede un'ampia finestra di ricerca a questa scala. SVS LeanVec espone la dimensione LeanVec proprio per questo — una riduzione più dolce (÷3 o ÷4 invece di ÷6) scambia un po' di memoria per velocità, ed è la prima manopola che gireremmo qui.</li>
</ul>
<p>Segnaliamo volutamente quest'unica eccezione: su OpenAI-5M, nella parte più alta dell'intervallo, la FP16 è leggermente avanti — una manopola regolabile della dimensione LeanVec, non un limite fondamentale. Ovunque altro, in tutto l'intervallo di richiamo, <strong>la curva di SVS LeanVec rimane in testa.</strong></p>
<p><strong>Bioasq è semplicemente un dataset difficile:</strong> con il grado massimo del grafo usato qui, nessun indice raggiunge un richiamo di 0.99 — nemmeno HNSW FP16 — ma nell'intervallo che riesce a coprire, SVS LeanVec è ancora in testa sul throughput e supera HNSW SQ8 in termini di richiamo.</p>
<p>Questi numeri sono il risultato end-to-end dell'intero stack SVS LeanVec — il grafo Vamana, la riduzione della dimensionalità di LeanVec e il raffinamento integrato con quantizzazione LVQ, in un'implementazione ottimizzata per x86 — non un tentativo di isolare il contributo di ogni singolo componente. Ciò che conta in pratica è l'effetto combinato, e questi numeri lo riflettono.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Il quadro del TCO: memoria e throughput per GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La velocità è solo metà della storia; l'altra metà è quanto costa mantenere online quella velocità — e come abbiamo detto all'inizio, la memoria è dove va la maggior parte del conto. L'impronta approssimativa per vettore è facile da calcolare (a dimensionalità <em>d</em>): HNSW FP16 memorizza circa 2·<em>d</em> byte, HNSW SQ8 ~<em>d</em>, e <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — quindi SVS dovrebbe collocarsi ben al di sotto di FP16 e vicino a SQ8. In aggiunta, ogni indice grafico memorizza le liste dei vicini per nodo (≈ grado in uscita × 4 byte per nodo — il grado di Vamana, o 2·M per HNSW): un costo indipendente dalla dimensionalità che conta di più a basso <em>d</em> e svanisce ad alta dimensionalità con M modesto.</p>
<p>Ecco cosa abbiamo misurato davvero: la <strong>memoria residente dell'indice caricato durante il servizio delle query</strong> — il numero che determina il costo continuativo in Milvus, poiché è ciò che ogni QueryNode tiene in RAM, decidendo quanti vettori entrano per nodo e moltiplicandosi con ogni replica caricata.</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>Memoria residente dell'indice vettoriale caricato e attivo sul QueryNode (metrica</em> <code translate="no">_vector_index_</code> <em>riportata da Milvus), misurata sull'host di benchmark. Config SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, dimensione LeanVec = 256 (Cohere / OpenAI) e 512 (Bioasq).</em></p>
<p>Una nota sul transitorio: caricare un indice in un QueryNode richiede brevemente più della sua impronta residente mentre il segmento viene portato in memoria — ma questo overhead è proporzionalmente simile in tutti e tre gli indici, quindi la classifica non cambia: il picco di SVS LeanVec durante il caricamento rimane ben al di sotto di quello di HNSW FP16, in linea con il suo vantaggio di impronta a regime.</p>
<p>Su ogni dataset, <strong>l'impronta di servizio di SVS LeanVec è pari al 57–68% di quella di HNSW FP16</strong> — mentre eguaglia o supera FP16 sul throughput a ogni livello di richiamo — e si colloca nello stesso regime di bassa memoria di HNSW SQ8 (entro ~10–20%), l'opzione più economica. È proprio questo il punto: velocità di classe FP16 o superiore con memoria vicina a quella di SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Throughput per GiB: dove si incontrano velocità e costi</h3><p>Cosa compra davvero quell'impronta è più chiaro se si divide il throughput per essa: <strong>query al secondo per GiB di indice</strong> — quanto throughput compra ogni GiB di RAM. Più alto, più conveniente. Ecco i valori al 99% di richiamo, dove le storie di memoria e velocità si combinano:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>si blocca sotto il 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>si blocca sotto il 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS al 99% di richiamo, concorrenza 100) ÷ (memoria residente dell'indice in GiB). Bioasq è omesso qui — nessun indice raggiunge il 99% di richiamo su di esso (vedi la nota sopra). SQ8 si blocca sotto il 99% su entrambi i dataset OpenAI.</em></p>
<p><strong>SVS LeanVec offre da 1.5 a 2.3 volte in più di query al secondo per GiB rispetto a HNSW FP16 al 99% di richiamo.</strong> La metrica lusinga SVS non per aritmetica, ma perché SVS è l'unico indice qui che è contemporaneamente <em>veloce</em> (numeratore) e <em>compatto</em> (denominatore) ad alto richiamo — FP16 è veloce ma avido di memoria; SQ8 è compatto ma non raggiunge il 99% sulla maggior parte dei dataset. L'illustrazione più chiara è OpenAI-5M: anche se FP16 registra un QPS grezzo leggermente <em>più alto</em> lì (1,186 vs 1,011), SVS offre comunque ~1.5× in più di throughput per GiB, perché lo fa in 9.0 GiB invece di 15.6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Tempo di caricamento<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Un'ulteriore dimensione pratica: <strong>tempo di costruzione e caricamento.</strong> Poiché LeanVec costruisce una struttura più piccola e compressa, SVS LeanVec si carica anche più velocemente di HNSW — e la sua modalità OOD opzionale permette di scambiare parte di quella velocità di costruzione con una migliore performance delle query, quindi abbiamo misurato entrambe le impostazioni. Consulta la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentazione di SVS Vamana</a> per i dettagli su come disabilitare la modalità OOD per accelerare la costruzione quando il throughput delle query è meno critico.</p><table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (senza OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Tempo totale di build/caricamento; i valori × sono relativi a HNSW FP16. I risultati delle query altrove in questo post usano la build OOD.</em></p>
<p>Due chiari pattern:</p>
<ul>
<li><strong>Con OOD disattivato, SVS LeanVec si carica dal 22% al 39% più velocemente di HNSW su ogni dataset testato</strong> — il beneficio diretto di costruire una struttura più piccola, a dimensionalità ridotta e quantizzata in modo più aggressivo.</li>
<li><strong>Con OOD attivo, il quadro è misto</strong> — da circa alla pari con HNSW (OpenAI-5M) fino a ben al di sopra su Bioasq (~1,9× il tempo di build di HNSW FP16). OOD aggiunge lavoro in fase di build per migliorare la rappresentazione e velocizzare le query — un vero compromesso.</li>
</ul>
<p>Il risultato è una scelta tra le due build di LeanVec: <strong>LeanVec ID costruisce molto più velocemente di HNSW e offre una throughput delle query vicina a quella di OOD con un recall standard (~95%)</strong>, mentre <strong>OOD impiega più tempo in build per portarsi ulteriormente avanti sulle query — in misura crescente con gli obiettivi di recall più elevati.</strong> Scegli ID quando il tempo di build è importante o gli obiettivi di recall sono moderati; scegli OOD quando vuoi la massima throughput delle query con recall elevato.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Quale indice dovresti usare davvero?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>La tua situazione</strong></th><th><strong>Usa questo</strong></th><th><strong>Perché</strong></th></tr>
</thead>
<tbody>
<tr><td>Un recall del ~95% è sufficiente, budget di memoria molto ristretto</td><td>SVS LeanVec <em>o</em> HNSW SQ8</td><td>Entrambi sono economici; SVS offre più QPS e una latenza inferiore allo stesso recall e ti lascia spazio per aumentare il recall in seguito senza ridefinire l'architettura.</td></tr>
<tr><td>Ti serve un recall del 98–99%</td><td>SVS LeanVec</td><td>HNSW SQ8 o crolla in termini di throughput o non riesce affatto a raggiungere l'obiettivo; SVS resta veloce e ci arriva.</td></tr>
<tr><td>Oggi usi HNSW FP16 per un recall elevato</td><td>SVS LeanVec</td><td>Uguaglia o supera QPS/latenza di FP16 con una frazione della memoria — il vantaggio TCO più chiaro nei nostri dati.</td></tr>
<tr><td>Query cross-modali / con distribuzione differente</td><td>SVS LeanVec (OOD, il predefinito)</td><td>Le proiezioni separate base/query di OOD aiutano soprattutto quando le query e i vettori indicizzati seguono distribuzioni diverse.</td></tr>
<tr><td>Build più veloci, o recall intorno al ~95%</td><td>SVS LeanVec con OOD disattivato (ID)</td><td>Costruisce più velocemente del predefinito, con prestazioni di query quasi pari a OOD a un recall standard.</td></tr>
<tr><td>Recall molto elevato su scala molto ampia (multi-milioni, alta dimensionalità)</td><td>SVS LeanVec, ottimizza la dimensione di LeanVec</td><td>Una riduzione della dimensionalità più graduale scambia un po' di memoria per throughput; è l'unico caso in cui il FP16 puro può ancora prevalere.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">In conclusione<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La solita storia della compressione degli indici vettoriali è: "scambia recall o latenza per meno memoria — scegline due." SVS LeanVec sposta significativamente questo equilibrio nella maggior parte dei carichi di lavoro che abbiamo testato: batte HNSW SQ8 al 95% di recall e si porta ulteriormente avanti man mano che si punta a recall più elevati, dove la throughput di HNSW quantizzato crolla verticalmente — e resta più veloce di HNSW FP16, con un ingombro di memoria vicino all'estremità economica della scala, che è ciò che determina quanto lontano e a quale costo puoi crescere.</p>
<p>Se oggi stai eseguendo HNSW — quantizzato o meno — e il recall è importante per te, SVS LeanVec merita un test comparativo sui tuoi dati. Consulta la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentazione su SVS Vamana</a> per iniziare, e vieni a raccontarci come va nella <a href="https://milvus.io/community">community di Milvus</a> — leggiamo ogni benchmark che ci lanci.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Riconoscimenti<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vorremmo ringraziare tutti coloro che in Intel e Zilliz hanno lavorato insieme per portare la libreria Intel SVS in Milvus. Da Intel, questo include Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev e Yue Jiao; da Zilliz, Li Liu, Alexandr Guzhva e l'intero team di Knowhere e Milvus, che hanno integrato e validato SVS in Knowhere e Milvus.</p>
