---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Una GPU è sempre più veloce di una CPU per la ricerca vettoriale? Un benchmark
  Milvus su DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Abbiamo eseguito benchmark di 4 indici Milvus su DGX Spark. HNSW su CPU ha
  vinto per la latenza delle query singole; la forza bruta su GPU ha primeggiato
  nella ricerca esatta e nei batch. Ecco cosa testare per primo.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Se la tua <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">pipeline RAG</a> esegue già embeddings e inferenza LLM su una GPU, anche la ricerca vettoriale dovrebbe girare lì?</p>
<p>Dire di sì sembra naturale, e molti utenti Milvus ci provano. Alcuni poi si sorprendono: passano a un indice GPU, continuano a inviare una query alla volta, e la ricerca non diventa più veloce, a volte è più lenta. Sentiamo spesso una versione di questa domanda nella <a href="https://milvus.io/community">community di Milvus</a>: “Abbiamo già pagato per la GPU. Un indice GPU cercherà anche più velocemente di un indice CPU?”</p>
<p>Per rispondere, abbiamo confrontato quattro indici Milvus su un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> con 1 milione di vettori a 768 dimensioni, inviando un vettore di query per richiesta oppure 256 alla volta. La risposta dipende da come arrivano le tue query e da quale indice usi.</p>
<p>Ecco cosa testeremmo per primo per ogni carico di lavoro (NQ è il numero di vettori di query in una richiesta):</p>
<ul>
<li><p><strong>Una query per richiesta, risultati approssimativi accettabili: inizia con <a href="https://milvus.io/docs/hnsw.md">HNSW su CPU</a>.</strong> HNSW su CPU e <a href="https://milvus.io/docs/gpu-cagra.md">CAGRA su GPU</a> hanno entrambi raggiunto circa il 99,3% di recall, e HNSW su CPU ha registrato una media di 6,6 ms per richiesta contro 7,9 ms per CAGRA su GPU.</p></li>
<li><p><strong>Una query per richiesta, risultati esatti richiesti: inizia con <a href="https://milvus.io/docs/gpu-brute-force.md">la forza bruta su GPU</a> se hai una GPU.</strong> Sia questa che <a href="https://milvus.io/docs/flat.md">FLAT su CPU</a> restituiscono la top K esatta. La forza bruta su GPU ha registrato una media di 57,5 ms per richiesta contro 102,5 ms per FLAT su CPU.</p></li>
<li><p><strong>Grandi batch pronti da inviare insieme (NQ = 256): inizia con la forza bruta su GPU.</strong> Ha restituito risultati esatti a circa 4.495 vettori di query al secondo, la throughput più alta dei quattro indici. Se i risultati approssimativi vanno bene, confronta CAGRA su GPU, che ha raggiunto circa 1.748 al secondo.</p></li>
</ul>
<p>Questo solleva una domanda. Con una query per richiesta, perché la CPU è stata più veloce con un indice a grafo, mentre la GPU è stata più veloce con una scansione completa? Per spiegarlo, dobbiamo guardare quali vettori confronta ogni indice e quali di questi confronti possono essere eseguiti contemporaneamente. Inizieremo con i principi, poi analizzeremo il benchmark alla base di queste tre conclusioni.</p>
<p>Ti sei già spostato su un indice GPU e non hai visto alcun miglioramento? Vai direttamente a <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>Cosa controllare se un indice GPU non è più veloce della CPU</strong></a>.</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Perché la CPU a volte è più veloce della GPU per la ricerca vettoriale<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Come gli indici FLAT, IVF e a grafo decidono il lavoro</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">La ricerca vettoriale</a> trova i K vettori più simili a un vettore di query, noti come risultati top-K. L'indice decide quali vettori confrontare e come; la CPU o la GPU eseguono i confronti.</p>
<p>FLAT è una ricerca a forza bruta. Confronta il vettore di query con ogni vettore della collezione, poi mantiene i K più vicini.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figura 1: FLAT confronta il vettore di query con ogni vettore, poi mantiene i K più vicini" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Figura 1: FLAT confronta il vettore di query con ogni vettore, poi mantiene i K più vicini</span>
  </span>
</p>
<p>Osserviamo da vicino un singolo confronto, tra q e A. Una distanza viene calcolata dimensione per dimensione e poi sommata, quindi anche un singolo confronto si suddivide in lavoro che può essere eseguito in parallelo.</p>
<p>Confrontare l'intera collezione può significare molta computazione. Un <a href="https://milvus.io/docs/ivf-flat.md">indice IVF</a> la riduce raggruppando in anticipo i vettori simili in cluster. Una query di solito cerca solo nei pochi cluster più vicini, e i confronti al loro interno possono comunque essere eseguiti in parallelo.</p>
<p>Gli indici a grafo, inclusi HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov e Yashunin, 2018</a>) e CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), cercano seguendo le connessioni passo dopo passo. Ogni round confronta un insieme di vettori candidati probabilmente vicini alla query, poi decide dove andare dopo. I confronti all'interno di un round possono avvenire contemporaneamente, ma quali vettori visiterà il round successivo dipende dai risultati di questo round.</p>
<p>Quindi l'indice determina sia quali vettori vengono controllati sia quanto di quel lavoro può essere eseguito in una volta.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">In cosa sono brave rispettivamente CPU e GPU</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figura 2: Come una CPU e una GPU gestiscono lo stesso insieme di confronti vettoriali" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Figura 2: Come una CPU e una GPU gestiscono lo stesso insieme di confronti vettoriali</span>
  </span>
</p><p>I core generici di una CPU gestiscono compiti che implicano decisioni, come scegliere quali vettori visitare successivamente in una ricerca su grafo in base ai risultati dell’ultimo giro. Una GPU esegue lo stesso tipo di operazione su molte unità di calcolo contemporaneamente, come il calcolo delle distanze per un batch di vettori.</p>
<p>Ecco perché l’hardware da solo non risolve la questione. HNSW su CPU visita solo una parte della collezione, quindi può battere una GPU che scansiona ogni vettore. <strong>L’indice determina quanto lavoro c’è; il processore determina come quel lavoro viene svolto.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Come il batching offre più lavoro parallelo alla GPU</h3><p>Finora abbiamo considerato un solo vettore di query alla volta. Questo è il pattern nel Q&A su knowledge base: un utente fa una domanda e il sistema esegue una ricerca. Altri carichi di lavoro hanno già un batch di vettori a disposizione, come la generazione di raccomandazioni per un gruppo di utenti durante la notte. Questi vettori possono essere inviati a Milvus insieme in <a href="https://milvus.io/docs/single-vector-search.md">un’unica richiesta di ricerca</a>. NQ è semplicemente il numero di vettori che passi in <code translate="no">data</code>:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Figura 3: con NQ = 4, anche i confronti possono essere eseguiti in parallelo tra le query. NQ è il numero di vettori di query in una singola richiesta.</span>
  </span>
</p>
<p>In una richiesta batch, ogni query trova comunque la propria top K, ma la seconda query non deve aspettare che la prima finisca. La richiesta ora contiene molte più operazioni di calcolo delle distanze che possono essere eseguite contemporaneamente.</p>
<p>Sia le CPU che le GPU possono sfruttare questo parallelismo aggiuntivo, ma una GPU ha molte più unità di calcolo. Quando una singola query non riesce a tenerle occupate, le altre query nel batch possono farlo. Questo suggerisce un’ipotesi: passare da query singole a batch dovrebbe aumentare il throughput della GPU più di quello della CPU.</p>
<p>Il batching distribuisce anche l’overhead di avvio e pianificazione di ogni richiesta su molte query. Il problema: se le query arrivano una alla volta, aspettare quelle successive per riempire un batch fa attendere più a lungo i primi utenti.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Come abbiamo eseguito il benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Coppie di indici e obiettivi di recall</h3><table>
<thead>
<tr><th>Tipo di ricerca</th><th>Indice CPU</th><th>Indice GPU</th><th>Obiettivo di recall</th></tr>
</thead>
<tbody>
<tr><td>Esatta (scansione completa)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>Approssimata (grafo)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Oltre il 99%</td></tr>
</tbody>
</table>
<p>Entrambi gli indici esatti confrontano ogni vettore della collezione. Entrambi gli indici approssimati cercano in un grafo, anche se HNSW e CAGRA usano algoritmi diversi, quindi abbiamo richiesto che entrambi superassero il 99% di recall prima di confrontare la velocità. Ogni indice è stato eseguito con due dimensioni di batch, NQ = 1 e NQ = 256, con gli stessi parametri di indice in entrambe le dimensioni e una concorrenza di 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Ambiente di test</h3><table>
<thead>
<tr><th>Elemento</th><th>Configurazione</th></tr>
</thead>
<tbody>
<tr><td>Hardware</td><td>NVIDIA DGX Spark (GB10): CPU Arm a 20 core, 128 GB di memoria unificata</td></tr>
<tr><td>Software</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Dati</td><td>1 milione di vettori indicizzati, 1.000 vettori di query; embedding Cohere, Float32 a 768 dimensioni</td></tr>
<tr><td>Distanza</td><td><a href="https://milvus.io/docs/metric.md">Distanza L2</a>, con tutti i vettori normalizzati</td></tr>
<tr><td>Ricerca</td><td>Top K = 100, nessun filtro, solo ID</td></tr>
<tr><td>Richieste</td><td>NQ = 1 o 256, concorrenza = 4</td></tr>
<tr><td>Limiti delle risorse</td><td>Quota di 12 CPU, 32 GiB di memoria del container, 16 GiB di pool di memoria GPU di Milvus</td></tr>
</tbody>
</table>
<p>La quota CPU limita il tempo della CPU all’equivalente di 12 core completamente carichi; il sistema operativo decide quali core eseguono il lavoro. La CPU e la GPU del DGX Spark condividono la memoria fisica, e il limite del pool di memoria GPU è impostato nella <a href="https://milvus.io/docs/configure_gpu.md">configurazione GPU di Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">Come abbiamo misurato</h3><ul>
<li><p><strong>Esecuzioni.</strong> Ogni configurazione è stata prima riscaldata, poi ha eseguito tre round cronometrati. Ogni round è durato almeno 60 secondi e ha completato almeno 30 richieste riuscite, ciclando sullo stesso insieme di vettori di query.</p></li>
<li><p><strong>Recall@100.</strong> Misurato separatamente dalle esecuzioni cronometrate: per ciascuno dei 1,000 vettori di query, abbiamo contato quanti dei suoi primi 100 risultati esatti sono stati restituiti, poi abbiamo calcolato la media.</p></li>
<li><p><strong>Throughput (QPS).</strong> Vettori di query elaborati al secondo. Un batch completato di 256 conta come 256.</p></li>
<li><p><strong>Latenza.</strong> Tempo dalla chiamata dell'API di ricerca da parte del client alla ricezione e all'elaborazione del risultato completo, con il client sulla stessa macchina. Con NQ = 256, questo è il tempo per l'intero batch.</p></li>
</ul>
<p>Tutti e quattro gli indici hanno utilizzato gli stessi dati, gli stessi limiti di risorse e lo stesso programma client.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Risultati dei benchmark: throughput e latenza CPU vs. GPU<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le figure 4 e 5 mostrano il throughput medio dei tre round. Le barre di errore indicano il round più basso e quello più alto.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Ricerca esatta: GPU brute force è più veloce con entrambe le dimensioni del batch</h3><p>CPU FLAT e GPU brute force hanno entrambi restituito i primi 100 risultati esatti per tutti i 1,000 vettori di query, con un recall del 100%.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Figura 4: vettori di query al secondo, CPU FLAT vs. GPU brute force, con NQ = 1 e NQ = 256</span>
  </span>
</p>
<p>GPU brute force era già più veloce con le query singole (69.4 vs. 39.0 QPS), e il divario si è ampliato notevolmente con i batch (4,495.1 vs. 66.0 QPS). Con NQ = 256, i log di esecuzione mostrano che CPU FLAT utilizzava quasi tutta la quota CPU del container, e il throttling della CPU è scattato durante il test.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Ricerca su grafo: CPU HNSW vince con le query singole, GPU CAGRA vince con i batch</h3><p>CPU HNSW ha raggiunto un recall del 99.255% con entrambe le dimensioni del batch, e GPU CAGRA circa il 99.28%. Con un recall così vicino, confrontare il loro throughput è corretto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Figura 5: vettori di query al secondo, CPU HNSW vs. GPU CAGRA, con NQ = 1 e NQ = 256</span>
  </span>
</p>
<p>CPU HNSW è stato più veloce con le query singole (598.4 vs. 499.1 QPS), mentre GPU CAGRA è stato più veloce con batch di 256 (1,748.2 vs. 905.8 QPS). Tuttavia, con NQ = 256, GPU brute force ha elaborato circa 4,495 vettori di query al secondo, ben al di sopra dei 1,748 di GPU CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Latenza delle richieste: quanto tempo richiede ogni richiesta</h3><p>Il batching aumenta il throughput. Ma per un utente in attesa dei risultati, quanto tempo richiede una singola richiesta?</p>
<p><strong>Latenza media della richiesta (ms), calcolata su tre round</strong></p>
<table>
<thead>
<tr><th>Indice</th><th>NQ = 1</th><th>NQ = 256 (intero batch)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPU brute force</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>Se un servizio online deve prima raccogliere le richieste in un batch, gli utenti attendono anche che il batch si riempia, in aggiunta a questi tempi.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">Cosa significano i risultati<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Da NQ = 1 a NQ = 256, il throughput della GPU è aumentato più di quello della CPU in entrambe le coppie, come previsto dall'ipotesi.</p>
<p>Le query singole dipendono dall'indice. Anche con un solo vettore di query, una scansione completa comporta un milione di confronti tra vettori, un lavoro parallelo sufficiente perché la GPU ripaghi. Con un indice a grafo, ogni round affida alla GPU solo un piccolo insieme di confronti prima del passo successivo, e CPU HNSW è risultato più veloce per le query singole.</p>
<p>Su questo DGX Spark, il container Milvus poteva utilizzare una quantità di tempo CPU equivalente a 12 core a pieno carico. Rispetto a questo budget, GPU brute force ha fornito circa 68.1× il throughput di CPU FLAT con NQ = 256.</p><p>Perché la forza bruta ha battuto CAGRA sulla stessa GPU quando le query erano batch? La forza bruta ripete lo stesso calcolo di distanza più e più volte. Una volta caricato un blocco di vettori del dataset, ogni query nel batch può usarlo. CAGRA calcola meno distanze, ma ogni passaggio legge i vettori vicini dal grafo e poi filtra i candidati successivi. In questo test su 1 milione di vettori, questo sovraccarico ha superato il risparmio derivante dal calcolare meno distanze. Il lavoro della forza bruta cresce con la dimensione della collezione, quindi non dare per scontato lo stesso risultato a scale molto maggiori.</p>
<p>Una nota sull'ambito: questi sono tempi di richiesta Milvus end-to-end con una concorrenza di 4 su una GB10 di classe desktop. Su GPU cloud (NVIDIA T4 e A10G), <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">test Milvus precedenti</a> hanno rilevato CAGRA in vantaggio anche con batch di dimensione 1, quindi testa sul tuo hardware e sul tuo traffico.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Come scegliere tra indici CPU e GPU in Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Adatta l'indice al tuo modello di query</h3><p>Per singole query, inizia da una domanda: se uno dei 10 vettori più vicini manca dai risultati, la tua applicazione può accettarlo? Se no, ti serve la ricerca esatta.</p>
<ol>
<li><p><strong>Query singole, risultati approssimati accettabili.</strong> Esempio: Q&amp;A su knowledge-base, dove ogni domanda dell'utente attiva una ricerca. Inizia con HNSW su CPU e verifica se restituisce abbastanza documenti rilevanti in tempo al picco di traffico. Lascia inoltre la GPU libera per embedding e inferenza LLM.</p></li>
<li><p><strong>Query singole, risultati esatti richiesti.</strong> Esempio: trovare le 10 immagini più vicine a una query in base alla distanza vettoriale, senza che ne manchi nessuna. Se hai una GPU, inizia con la forza bruta su GPU e usa FLAT su CPU come baseline.</p></li>
<li><p><strong>Batch di query di grandi dimensioni.</strong> Esempio: generare candidati di raccomandazione durante la notte, con tutti i vettori delle query pronti. Inizia con la forza bruta su GPU. In questo test su 1 milione di vettori, ha restituito risultati esatti con la massima produttività tra i quattro indici. Se i risultati approssimati sono accettabili, confronta CAGRA su GPU.</p></li>
</ol><table>
<thead>
<tr><th>Tipo di query</th><th>Indice da testare per primo</th></tr>
</thead>
<tbody>
<tr><td>Query singole, approssimazione accettabile</td><td>CPU HNSW</td></tr>
<tr><td>Query singole, esattezza richiesta</td><td>GPU brute force (baseline: CPU FLAT)</td></tr>
<tr><td>Batch di grandi dimensioni</td><td>GPU brute force (se l'approssimazione è accettabile, testa anche GPU CAGRA)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Dimensionamento della memoria e della memoria GPU</h3><p>Inizia dai vettori grezzi. Un milione di vettori Float32 a 768 dimensioni, con 4 byte per dimensione, occupa circa 3,07 GB. Poi lascia spazio per le strutture dell'indice, la memoria temporanea delle query e Milvus stesso; non dimensionare una macchina basandoti solo sui vettori grezzi. Per gli indici GPU, la <a href="https://milvus.io/docs/gpu_index.md">documentazione Milvus</a> indica GPU_CAGRA a circa 1,8× i dati grezzi e GPU_BRUTE_FORCE a circa la dimensione dei dati grezzi.</p>
<p>Su DGX Spark, CPU e GPU attingono dalla stessa memoria fisica. Con una GPU discreta, pianifica la sua memoria separatamente.</p>
<p>Se la stessa GPU esegue anche il tuo <a href="https://zilliz.com/glossary/vector-embeddings">modello di embedding</a> o LLM, testa il modello e la ricerca insieme, poiché condividono calcolo e memoria. Se possiedi già la GPU, vale la pena provare, ma giudica in base alla reattività complessiva dell'applicazione. Questo benchmark non ha coperto modelli e ricerca eseguiti insieme.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Valida sul tuo carico di lavoro</h3><p>Una volta selezionati gli indici candidati e confermato di avere memoria sufficiente, testa con i tuoi dati e le tue richieste:</p>
<ul>
<li><p><strong>Recall.</strong> Usa i tuoi vettori di query reali, il top K e le <a href="https://milvus.io/docs/filtered-search.md">condizioni di filtro</a>, e verifica che i risultati soddisfino i tuoi requisiti.</p></li>
<li><p><strong>Latenza e throughput.</strong> Per le query singole, monitora i tempi di attesa e i tassi di successo delle richieste nei momenti di picco. Per i job batch, monitora anche il tempo totale del batch e i vettori di query al secondo. Se il tuo servizio raggruppa le richieste in batch, conta il tempo impiegato per riempire un batch.</p></li>
<li><p><strong>Costo.</strong> Se sia CPU che GPU soddisfano i tuoi requisiti, confronta il costo totale in base al traffico previsto.</p></li>
</ul><h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">Cosa controllare se un indice GPU non è più veloce della CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se sei passato da HNSW a un indice GPU e la ricerca a query singola non è diventata più veloce, stai osservando lo stesso schema di questo benchmark. Con un vettore di query per richiesta e solo poche richieste in volo, una ricerca su grafo non può dare alla GPU abbastanza lavoro parallelo. La <a href="https://milvus.io/docs/gpu_index.md">documentazione sugli indici GPU di Milvus</a> afferma lo stesso: un indice GPU non riduce necessariamente la latenza rispetto a un indice CPU, e il throughput di picco della GPU richiede un'elevata pressione di richieste o molti vettori di query.</p>
<p>Prima di ottimizzare i parametri dell'indice, verifica quattro cose:</p>
<ol>
<li><p><strong>Puoi inviare vettori di query in batch?</strong> Se le tue query sono pronte insieme, come in un job offline o in un'esecuzione di valutazione, passale in un'unica chiamata <code translate="no">search</code>. In questo test, passare da NQ = 1 a NQ = 256 ha aumentato il throughput di GPU CAGRA di circa 3,5× e quello di GPU brute-force di circa 65×.</p></li>
<li><p><strong>Quante richieste sono in volo contemporaneamente?</strong> Le richieste concorrenti danno anche più lavoro alla GPU. Abbiamo mantenuto la concorrenza a 4. Se il tuo traffico di produzione è molto più elevato, esegui il benchmark con quel carico prima di decidere.</p></li>
<li><p><strong>Hai bisogno di risultati esatti?</strong> In questo caso la GPU può aiutare anche con una query alla volta. GPU brute force ha risposto a singole query esatte in 57,5 ms, contro 102,5 ms per CPU FLAT.</p></li>
<li><p><strong>Se nessuna di queste condizioni si applica, servi le richieste con CPU HNSW e usa la GPU altrove.</strong> Può eseguire il tuo modello di embedding o LLM, oppure costruire l'indice: Milvus può <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">costruire un indice GPU_CAGRA sulla GPU e servire le ricerche sulla CPU</a> tramite la sua opzione <code translate="no">adapt_for_cpu</code>. Non abbiamo testato questa modalità in questo benchmark.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusione<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo eseguito test di base di due indici GPU di Milvus, GPU_BRUTE_FORCE e GPU_CAGRA, confrontandoli con le loro controparti CPU su un singolo DGX Spark. Se la GPU vince dipende da quanti vettori di query trasporta ogni richiesta e dall'indice: CPU HNSW ha servito le singole query approssimate più velocemente, mentre GPU brute force ha dominato la ricerca esatta e il throughput in batch a 1 milione di vettori.</p>
<p>Milvus offre anche l'<a href="https://milvus.io/docs/gpu-ivf-flat.md">indice GPU_IVF_FLAT</a> e l'<a href="https://milvus.io/docs/gpu-ivf-pq.md">indice GPU_IVF_PQ</a>, ciascuno con i propri compromessi. Le dimensioni dei dati, NQ, la concorrenza e gli obiettivi di recall variano troppo per coprire ogni caso in un singolo articolo. Negli ultimi sette anni, abbiamo aiutato molti team a eseguire Milvus in produzione. Se hai un carico di lavoro o una domanda specifica, saremo lieti di sentirti.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">Confronta gli Indici CPU e GPU sui Tuoi Dati<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Esegui la build GPU di Milvus</a>. Come in questo benchmark, esegue sia gli indici CPU che GPU, così puoi testare HNSW, FLAT, GPU_CAGRA e GPU_BRUTE_FORCE sulla stessa configurazione con le tue query.</p></li>
<li><p>Unisciti alla <a href="https://milvus.io/slack">community Slack di Milvus</a> per fare domande e confrontare le note sui benchmark con altri sviluppatori.</p></li>
<li><p><a href="https://milvus.io/office-hours">Prenota una sessione gratuita di Milvus Office Hours</a> per analizzare il tuo carico di lavoro con i nostri ingegneri.</p></li>
</ul>
