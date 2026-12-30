---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  Quanto è più veloce una GPU rispetto a una CPU per l'embedding? Un benchmark
  DGX Spark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  Su DGX Spark, i dati incorporati in BF16 su GPU sono 18–24 volte più veloci
  rispetto alla CPU e hanno mantenuto 24–51 volte il QPS entro un budget P95 di
  50 ms.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Questo è il secondo articolo della nostra serie sulla scelta dell'hardware per una pipeline di ricerca vettoriale. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Parte 1</a> ha confrontato gli indici CPU e GPU per la ricerca vettoriale in Milvus. Questo articolo copre il passaggio che precede la ricerca: trasformare documenti, immagini e query degli utenti in embedding.</em></p>
<p>Se ospiti da te un modello di embedding open source, la questione dell'hardware si presenta due volte. Durante l'ingestione, generi embedding per migliaia o milioni di elementi, e ciò che conta è il tempo di esecuzione totale. Durante il serving online, ogni query utente deve essere convertita in embedding entro un budget di latenza, e la domanda diventa quante richieste può gestire una singola macchina. Una GPU vale la pena per uno di questi compiti? E se passi a BF16 per andare più veloce, la qualità del recupero ne risente?</p>
<p>Per scoprirlo, abbiamo eseguito un modello di testo, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, e un modello di immagini, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, su un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> in tre configurazioni: CPU FP32, GPU FP32 e GPU BF16. Ecco cosa faremmo in base ai risultati:</p>
<ul>
<li><p><strong>Ingestione in blocco: genera embedding su una GPU e regola la dimensione del batch.</strong> La generazione degli embedding dell'intero dataset è stata circa 7× più veloce su GPU FP32 e 19–24× più veloce su GPU BF16 rispetto a CPU FP32. La dimensione del batch più veloce cambiava con il modello e la precisione, quindi più grande non significa automaticamente migliore.</p></li>
<li><p><strong>Serving online con traffico costante: usa una GPU con batching dinamico.</strong> Con un budget di latenza P95 di 50 ms, GPU BF16 ha servito 51× le richieste al secondo della CPU per il testo e 24× per le immagini. Per il testo, il solo batching dinamico ha aumentato il throughput di GPU BF16 di 7,8× rispetto alla gestione delle richieste una alla volta.</p></li>
<li><p><strong>Traffico leggero: misura prima la tua CPU.</strong> Entro un budget P95 di 50 ms, la CPU ha sostenuto circa 48 richieste di testo al secondo e 26 richieste di immagini al secondo. Se il tuo traffico rimane in questo intervallo, una CPU potrebbe già bastare.</p></li>
<li><p><strong>BF16: valida sui tuoi dati, ma aspettati pochi cambiamenti.</strong> I vettori BF16 differiscono numericamente da quelli FP32, eppure il Recall@10 su SciFact è stato identico in tutte e tre le configurazioni, e l'accuratezza su Imagenette è differita di un'immagine su 3.925.</p></li>
</ul>
<p>Stai già generando embedding su una GPU e non vedi grandi miglioramenti? Vai direttamente a <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">Cosa verificare se l'embedding su GPU non è molto più veloce</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Come abbiamo eseguito il benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo testato due workload di embedding comuni sullo stesso DGX Spark:</p>
<ul>
<li><p><strong>Embedding di testo con <code translate="no">BGE-base-en-v1.5</code>.</strong> Produce vettori a 768 dimensioni, con input troncati a 512 token. Le esecuzioni offline hanno generato gli embedding dei titoli e degli abstract di 5.183 articoli dal dataset <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>. Le esecuzioni online hanno utilizzato query brevi tratte dalle 300 query di test di SciFact.</p></li>
<li><p><strong>Embedding di immagini con <code translate="no">CLIP ViT-B/32</code>.</strong> Produce vettori a 512 dimensioni. Le esecuzioni offline hanno generato gli embedding delle 3.925 immagini JPEG nello split di validazione di <a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). Le esecuzioni online hanno inviato un JPEG compresso per richiesta, decodificato e ridimensionato all'input 224×224 del modello durante il test.</p></li>
</ul>
<p>Abbiamo confrontato tre configurazioni:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Configurazione</th><th>Esegue su</th><th>Precisione</th><th>Ruolo nel confronto</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>virgola mobile a 32 bit</td><td>baseline CPU</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>virgola mobile a 32 bit (TF32 disattivato)</td><td>CPU vs GPU alla stessa precisione</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Guadagno di velocità dalla precisione inferiore e suo effetto sulla qualità</td></tr>
</tbody>
</table>
</div>
<p>Tutte e tre le configurazioni hanno eseguito una copia residente del modello e utilizzato gli stessi 10 core CPU sul lato inferenza. Abbiamo riscaldato ogni modello prima delle misurazioni, disattivato TF32 per GPU FP32 e fatto sì che ogni configurazione restituisse vettori FP32 normalizzati.</p>
<p>Abbiamo testato BF16 separatamente perché il calcolo a 16 bit è più veloce sulle GPU che lo supportano, ma la precisione inferiore modifica leggermente i valori dei vettori. Vale quindi la pena verificare se cambiano anche i risultati del recupero.</p>
<p>Il benchmark copre due scenari:</p>
<ul>
<li><p><strong>Ingestione offline.</strong> Il chiamante raggruppa gli elementi in batch. Abbiamo misurato la latenza di un singolo elemento e il tempo per generare gli embedding di un intero dataset.</p></li>
<li><p><strong>Serving online.</strong> Ogni richiesta contiene un elemento. Abbiamo testato il server sia gestendo le richieste una alla volta, sia con il batching dinamico lato server.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figura 1: L'ingestione offline invia batch preparati dal chiamante. Il serving online riceve richieste con un singolo elemento, che il server può raggruppare in batch." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Figura 1: L'ingestione offline invia batch preparati dal chiamante. Il serving online riceve richieste con un singolo elemento, che il server può raggruppare in batch.</span>
  </span>
</p>
<p>Una nota sull'ambito: tutti i test sono stati eseguiti su un singolo DGX Spark (GB10), la cui CPU e GPU condividono 128 GB di memoria. La baseline CPU ha utilizzato 10 dei suoi 20 core Arm, ed entrambi i modelli sono di dimensione base. Una CPU diversa, una GPU diversa o un modello più grande cambieranno i rapporti, quindi considerateli un punto di riferimento piuttosto che una costante.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Ingestione offline: quanto tempo fa risparmiare una GPU<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">La latenza per singolo elemento è già a favore della GPU<button data-href="#Single-item-latency-already-favors-the-GPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Abbiamo preso 300 campioni di testo e 300 campioni di immagini ed eseguito cinque round per configurazione, un elemento alla volta: ogni elemento partiva solo dopo che il precedente era stato completato. Riportiamo la mediana (P50) e il 95° percentile (P95), che mostra la latenza di coda.</p>
<p><strong>Latenza per singolo elemento, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modello</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (testo)</td><td>66,95 / 103,32</td><td>10,45 / 13,28</td><td>3,47 / 4,75</td></tr>
<tr><td>CLIP ViT-B/32 (immagine)</td><td>16,28 / 17,14</td><td>6,65 / 7,76</td><td>3,07 / 3,64</td></tr>
</tbody>
</table>
</div>
<p>Per il testo, la latenza mediana è scesa da circa 67 ms su CPU FP32 a poco più di 10 ms su GPU FP32 e a circa 3,5 ms su GPU BF16. Per le immagini, è scesa da 16,28 ms a 6,65 ms e a 3,07 ms. Anche con un elemento alla volta, la GPU è chiaramente più veloce.</p>
<p>I lavori di ingestione reali, però, non elaborano un elemento alla volta. Raggruppano gli elementi in batch, ed è qui che il parallelismo di una GPU ha più margine per dare i suoi frutti.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Tempo di esecuzione sull'intero dataset<button data-href="#Full-dataset-runtime" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>La dimensione del batch è il numero di elementi che il modello elabora in una singola chiamata di inferenza. Un batch troppo piccolo lascia la potenza di calcolo inattiva. Un batch troppo grande incontra limiti come la memoria GPU, la lunghezza dell'input e la velocità con cui il preprocessing riesce ad alimentare il modello. Abbiamo quindi testato dimensioni del batch di 1, 8, 32 e 64. Ogni configurazione ha processato l'intero dataset nello stesso ordine, con tre round per dimensione del batch. Abbiamo scelto la dimensione con il runtime mediano più veloce e poi eseguito altri tre round per confermare. La misurazione include l'ultimo batch parziale.</p>
<p>Le esecuzioni offline hanno utilizzato quattro worker di preprocessing persistenti e una singola istanza del modello. La misurazione dei tempi per le immagini partiva da JPEG compressi in memoria e includeva decodifica, preprocessing, inferenza, trasferimento dati e normalizzazione, terminando quando tutti i vettori erano leggibili nella memoria della CPU. I/O su disco, caricamento del modello, inserimento dei vettori e costruzione dell'indice non sono stati inclusi.</p>
<p><strong>Tempo per generare gli embedding dell'intero dataset</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modello (dimensione del dataset)</th><th>Configurazione</th><th>Dimensione batch più veloce testata</th><th>Tempo sull'intero dataset</th><th>Velocizzazione vs CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5.183 elementi)</td><td>CPU FP32</td><td>1</td><td>370,76 s</td><td>1,00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 elementi)</td><td>GPU FP32</td><td>8</td><td>51,33 s</td><td>7,22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 elementi)</td><td>GPU BF16</td><td>8</td><td>15,68 s</td><td>23,64×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 immagini)</td><td>CPU FP32</td><td>64</td><td>36,62 s</td><td>1,00×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 immagini)</td><td>GPU FP32</td><td>64</td><td>5,35 s</td><td>6,85×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 immagini)</td><td>GPU BF16</td><td>32</td><td>1,96 s</td><td>18,65×</td></tr>
</tbody>
</table>
</div>
<p>Per 5.183 elementi di testo, GPU FP32 ha ridotto il tempo totale da 370,76 s a 51,33 s (7,22×), e GPU BF16 lo ha ridotto a 15,68 s (23,64×). Per 3.925 immagini, GPU FP32 lo ha ridotto da 36,62 s a 5,35 s (6,85×), e GPU BF16 a 1,96 s (18,65×), ovvero circa 2.000 immagini al secondo.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Perché un batch più grande non è sempre più veloce<button data-href="#Why-a-bigger-batch-isnt-always-faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><p>Con <code translate="no">CLIP ViT-B/32</code> su GPU BF16, passare dalla dimensione del batch 8 a 32 ha ridotto il tempo totale da 2,57 s a 1,99 s, ma passare a 64 lo ha leggermente aumentato, portandolo a 2,02 s.</p></li>
<li><p>Con <code translate="no">BGE-base-en-v1.5</code> su GPU BF16, le dimensioni del batch 8 e 64 hanno terminato quasi nello stesso tempo: 15,81 s e 15,82 s.</p></li>
<li><p>Con <code translate="no">BGE-base-en-v1.5</code> su CPU FP32, la dimensione del batch 1 è stata l'impostazione più veloce tra quelle testate.</p></li>
</ul>
<p>Non esiste un'unica dimensione del batch migliore per tutti i modelli, le lunghezze degli input, l'hardware e le pipeline. Prova alcune dimensioni sui tuoi input prima di scegliere una configurazione di ingestione.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Serving online: quante richieste rientrano in un budget di latenza<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il traffico online funziona in modo diverso dall'ingestione. Il chiamante non può preparare batch; gli utenti inviano richieste in modo indipendente, ciascuna con un elemento, e spesso arrivano nuove richieste mentre le precedenti sono ancora in esecuzione o in attesa in coda.</p>
<p>Un QPS elevato è utile solo se le richieste vengono completate in tempo. Un server può mostrare un QPS alto mentre le richieste aspettano in una lunga coda, il che non aiuta un'applicazione in tempo reale. Ciò che conta è il throughput massimo che il server può sostenere entro un budget di latenza, quindi abbiamo monitorato due metriche insieme:</p>
<ul>
<li><p><strong>Latenza P95:</strong> il 95% delle richieste viene completato entro questo tempo.</p></li>
<li><p><strong>QPS:</strong> richieste completate con successo al secondo.</p></li>
</ul>
<p>Abbiamo impostato due budget P95 per il servizio di embedding: 50 ms e 100 ms. La misurazione del tempo partiva dal momento in cui il client inviava una richiesta fino a quando riceveva il vettore completo, includendo accodamento, preprocessing, inferenza e risposta. Client e server giravano sulla stessa macchina, comunicavano tramite loopback TCP e ognuno aveva il proprio set di 10 core CPU.</p>
<p>Questi budget coprono solo il servizio di embedding. Una richiesta RAG completa richiede tempo anche per la rete, la ricerca vettoriale e la generazione LLM.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Trovare l'intervallo di carico con concorrenza fissa<button data-href="#Finding-the-load-range-with-fixed-concurrency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Prima di misurare il throughput, abbiamo individuato l'intervallo operativo di ogni configurazione con test a concorrenza fissa. La concorrenza fissa mantiene un numero prefissato di richieste in corso: non appena una termina, il client ne invia un'altra. Abbiamo aumentato quel numero gradualmente, eseguito ogni livello per 60 secondi e ripetuto il test tre volte. Su CPU FP32, ad esempio, il budget P95 di 50 ms è stato rispettato fino a 3 richieste concorrenti per il testo e 2 per le immagini. A 100 ms, i livelli più alti testati che rispettavano ancora il budget erano 8 e 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Throughput sostenuto entro un budget di latenza<button data-href="#Sustained-throughput-under-a-latency-budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Successivamente, abbiamo simulato arrivi indipendenti. Il client inviava richieste a intervalli casuali, indipendentemente dal fatto che le richieste precedenti fossero state completate. Ogni tasso di invio è stato eseguito per cinque minuti, ripetuto tre volte con seed casuali diversi. Un tasso era considerato sostenibile solo se soddisfaceva tutte e quattro le condizioni:</p>
<ol>
<li><p>Tutti e tre i round sono rimasti entro il budget P95.</p></li>
<li><p>Errori e timeout sono rimasti pari o inferiori allo 0,1% in ogni round.</p></li>
<li><p>Il server ha tenuto il passo con il tasso di invio del client.</p></li>
<li><p>La coda non ha continuato a crescere.</p></li>
</ol>
<p>Per ogni configurazione, abbiamo testato sia la gestione una alla volta sia il batching dinamico, e riportiamo il QPS sostenibile più alto, utilizzando la mediana dei tre round. Ogni richiesta contiene un input, quindi qui QPS equivale ai vettori prodotti al secondo.</p>
<p><strong>QPS sostenibile più alto entro il budget P95</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modello</th><th>Budget P95</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (testo)</td><td>50 ms</td><td>48,08</td><td>813,62</td><td>2.467,15</td></tr>
<tr><td>BGE-base-en-v1.5 (testo)</td><td>100 ms</td><td>75,90</td><td>842,60</td><td>2.488,39</td></tr>
<tr><td>CLIP ViT-B/32 (immagine)</td><td>50 ms</td><td>26,29</td><td>347,34</td><td>626,45</td></tr>
<tr><td>CLIP ViT-B/32 (immagine)</td><td>100 ms</td><td>50,21</td><td>399,41</td><td>647,14</td></tr>
</tbody>
</table>
</div><p>Con un budget di 50 ms, la GPU in FP32 ha servito 16,92× il QPS della CPU per il testo e 13,21× per le immagini. La GPU in BF16 ha servito 51,31× per il testo e 23,83× per le immagini. Raddoppiando il budget a 100 ms, il throughput testuale della CPU è salito da 48 a 76 QPS, ma la GPU in BF16 si è spostata di poco, da 2.467 a 2.488.</p>
<p>La potenza di calcolo della GPU è solo una parte della storia. Anche il modo in cui il server pianifica le richieste in arrivo ha fatto una grande differenza.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Dynamic batching: come una GPU riesce a stare al passo con richieste una alla volta</h3><p>Le GPU funzionano al meglio con i batch, ma i client online inviano un singolo elemento per richiesta. Se il server esegue ogni richiesta appena arriva, gran parte della capacità parallela della GPU resta inattiva. Il dynamic batching è la soluzione più comune. Il server trattiene le richieste in arrivo in una coda per una finestra molto breve, raggruppa tutto ciò che è arrivato in un unico batch, esegue l'inferenza una volta e invia ciascun risultato al chiamante.</p>
<p>Per <code translate="no">BGE-base-en-v1.5</code> su GPU BF16 con un budget di 50 ms, gestire le richieste una alla volta ha raggiunto un massimo di 316,62 QPS. Con il dynamic batching (un'attesa massima di 3 ms e una dimensione massima del batch di 16), il throughput sostenuto è salito a 2.467,15 QPS, ovvero 7,8× in più. Il peggior P95 di latenza nelle tre tornate è stato di 36,94 ms, all'interno del budget di 50 ms. Il dynamic batching è una delle ragioni principali per cui la GPU ha staccato così tanto online.</p>
<p>Non aiuta in ogni caso. Attendere per riempire un batch consuma parte del budget di latenza. Se le richieste arrivano in modo troppo sparso, l'attesa può costare più di quanto il batching risparmi.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">Il BF16 Riduce la Qualità del Recupero?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Embedding più veloci aiutano solo se la qualità del recupero regge. Per questo abbiamo verificato se i vettori di ciascuna configurazione si comportassero in modo diverso in un compito di recupero testuale e in uno di classificazione delle immagini.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Recupero testuale su SciFact</h3><p>Abbiamo usato le 300 query di test di SciFact. Ogni configurazione ha generato gli embedding sia delle query sia dei documenti con la propria precisione. Tutte e tre hanno poi eseguito la stessa identica ricerca per prodotto interno sulla CPU in FP32, così le impostazioni dell'indice approssimato non potevano influenzare il confronto; solo gli embedding differivano.</p>
<ul>
<li><p><strong>Recall@10:</strong> la quota di documenti rilevanti per ciascuna query che compaiono nei primi 10 risultati.</p></li>
<li><p><strong>nDCG@10:</strong> tiene conto sia della presenza dei documenti rilevanti sia del loro posizionamento in alto nella classifica.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0,8742</td><td>0,8742</td><td>0,8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0,7404</td><td>0,7404</td><td>0,7424</td></tr>
</tbody>
</table>
</div>
<p>Il Recall@10 è risultato identico in tutte e tre le configurazioni. L'nDCG@10 non è calato con il BF16; anzi, è risultato leggermente più alto (0,7424 contro 0,7404), una differenza abbastanza piccola da essere considerata invariata.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Classificazione delle immagini su Imagenette</h3><p>Abbiamo usato le 3.925 immagini di validazione di Imagenette. Gli embedding testuali per i 10 nomi delle classi sono stati generati con CPU FP32 in ogni caso. Ogni configurazione ha generato gli embedding delle immagini e a ciascuna immagine è stata assegnata la classe con la similarità più alta. Abbiamo valutato l'accuratezza top-1.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Accuratezza top-1 su Imagenette</td><td>98,47%</td><td>98,47%</td><td>98,50%</td></tr>
<tr><td>Previsioni corrette (3.925 totali)</td><td>3.865</td><td>3.865</td><td>3.866</td></tr>
</tbody>
</table>
</div>
<p>L'accuratezza è rimasta sostanzialmente la stessa nelle tre configurazioni. Il BF16 ha classificato correttamente un'immagine in più.</p>
<p>I vettori BF16 differiscono numericamente dai vettori FP32, ma su questi modelli, dataset e compiti non abbiamo osservato alcun calo nelle metriche a valle. Questo non significa che il BF16 non costi mai qualità su altri modelli o dati. Se l'accuratezza è importante per la tua applicazione, confronta BF16 con FP32 sui tuoi dati e con compiti di recupero reali.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">Come scegliere tra CPU e GPU per gli embedding<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Carico di lavoro</th><th>Da cosa iniziare</th></tr>
</thead>
<tbody>
<tr><td>Ingestione in blocco o backfill</td><td>GPU. Prova alcune dimensioni del batch e, dopo un controllo di qualità, prova il BF16.</td></tr>
<tr><td>Servizio online con traffico costante o elevato</td><td>GPU con dynamic batching. Regola l'attesa massima e la dimensione massima del batch in base al tasso di arrivo e al budget di latenza.</td></tr>
<tr><td>Servizio online con traffico ridotto</td><td>Misura prima la capacità della CPU con un traffico realistico. Potrebbe già soddisfare i tuoi obiettivi di latenza e QPS.</td></tr>
<tr><td>Applicazioni sensibili all'accuratezza</td><td>Imposta una baseline FP32, poi confronta il BF16 su Recall@K, qualità del ranking e query reali, non solo sulle differenze grezze dei vettori.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">Cosa controllare se l'embedding su GPU non è molto più veloce<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Un reclamo comune suona così: qualcuno sposta un modello di embedding su una GPU, lo serve una richiesta alla volta e vede l'utilizzo della GPU rimanere basso mentre il throughput migliora appena. Sulla base di questi risultati, controlla cinque cose:</p>
<ol>
<li><p><strong>Gli elementi vengono generati uno alla volta?</strong> Per l'ingestione, invia batch. Per il servizio online, attiva il dynamic batching. In questo test, il dynamic batching ha aumentato il throughput testuale della GPU BF16 da 316,62 a 2.467,15 QPS.</p></li>
<li><p><strong>La dimensione del batch è ottimizzata?</strong> Troppo piccola lascia la GPU inattiva. Troppo grande incontra limiti di memoria, lunghezza dell'input o di preprocessamento. Prova alcune dimensioni, come abbiamo fatto noi con 1, 8, 32 e 64.</p></li>
<li><p><strong>Il preprocessamento riesce a stare al passo?</strong> La tokenizzazione del testo e la decodifica delle immagini avvengono prima dell'esecuzione del modello, e la loro velocità limita quanto possa aiutare un batch più grande. Le nostre esecuzioni offline hanno usato quattro worker di preprocessamento persistenti.</p></li>
<li><p><strong>Stai ancora usando FP32?</strong> La GPU in BF16 ha completato i dataset completi circa 3× più velocemente della GPU in FP32 (15,68 s contro 51,33 s per il testo, 1,96 s contro 5,35 s per le immagini). Controlla la qualità prima di passare.</p></li>
<li><p><strong>Il traffico è troppo sparso per fare batch?</strong> Con poche richieste, il dynamic batching ha poco da raggruppare e l'attesa intacca il budget di latenza. A quel livello, una CPU potrebbe servire il tuo traffico altrettanto bene.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusione<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Su questo DGX Spark, una GPU ha ridotto i tempi di embedding per l'ingestione in blocco e ha servito molte più richieste online all'interno dello stesso budget di latenza, a patto che il lavoro arrivasse a batch. Il BF16 ha aggiunto un altro grande aumento di velocità senza una riduzione misurabile della qualità nei nostri due compiti. Una CPU ha ancora il suo posto: per un traffico online ridotto, potrebbe soddisfare i tuoi obiettivi senza hardware aggiuntivo.</p>
<p>L'embedding è la prima metà della pipeline. Per la metà dedicata alla ricerca, vedi <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Parte 1: Una GPU è sempre più veloce di una CPU per la ricerca vettoriale?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Benchmark dell'embedding sui tuoi dati<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>La <a href="https://milvus.io/docs/embeddings.md">libreria di modelli PyMilvus</a> racchiude modelli open-source come Sentence Transformers e BGE-M3, così puoi generare embedding e inserirli in Milvus con un unico script.</p></li>
<li><p>Unisciti alla <a href="https://milvus.io/slack">community Slack di Milvus</a> per confrontare configurazioni di embedding e note di benchmark con altri sviluppatori.</p></li>
<li><p><a href="https://milvus.io/office-hours">Prenota una sessione gratuita di Milvus Office Hours</a> per analizzare la tua pipeline con i nostri ingegneri.</p></li>
</ul>
