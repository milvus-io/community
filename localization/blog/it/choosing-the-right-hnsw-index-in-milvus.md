---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Scegliere l'indice HNSW giusto in Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Confronta i benchmark di Milvus per HNSW, SQ, PQ e PRQ per bilanciare recall,
  latenza, throughput, memoria e costi di refinement.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus offre HNSW, HNSW_SQ, HNSW_PQ e HNSW_PRQ per la ricerca vettoriale basata su grafi. Tutti e quattro utilizzano un grafo gerarchico per trovare i vettori vicini, ma memorizzano e confrontano questi vettori in modo diverso. Queste differenze influiscono su recall, prestazioni delle query, utilizzo della memoria e costo di costruzione dell'indice.</p>
<p>La scelta tra questi inizia da ciò che la fase di recupero deve fornire. Un indice che restituisce risultati direttamente a un'applicazione ha requisiti diversi da uno che genera un insieme di candidati più ampio per un reranker a valle. Anche i limiti di memoria e la frequenza con cui si ricostruisce l'indice influenzano la scelta. Un perfezionamento opzionale aggiunge un'ulteriore considerazione: un indice compresso può utilizzare una rappresentazione a maggiore precisione per riordinare i propri candidati, migliorando la recall a un costo aggiuntivo.</p>
<p>Per confrontare queste scelte, abbiamo eseguito benchmark su tutti e quattro i tipi di indice in <strong>Milvus 2.6.17</strong> sul dataset <strong>VectorDBBench Cohere 1M</strong>. Abbiamo misurato recall, throughput, latenza, memoria e costo di costruzione, quindi abbiamo variato la precisione della quantizzazione, l'ampiezza della ricerca e il perfezionamento. I risultati mostrano dove ogni configurazione testata funzionava bene e quali aggiustamenti valevano la pena quando la recall risultava insufficiente.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">Come differiscono i quattro tipi di indice HNSW<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW organizza i vettori in un grafo di prossimità gerarchico. La ricerca inizia negli strati superiori sparsi, si sposta verso una regione promettente e amplia i candidati nello strato inferiore. Le varianti HNSW di Milvus condividono questo framework di ricerca; la differenza principale è la rappresentazione vettoriale utilizzata per la costruzione del grafo e il calcolo delle distanze.</p>
<table>
<thead>
<tr><th><strong>Indice</strong></th><th><strong>Rappresentazione vettoriale</strong></th><th><strong>Quando valutarlo</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>Vettori FP32 a piena precisione</td><td>Stabilire un riferimento senza quantizzazione vettoriale.</td></tr>
<tr><td>HNSW_SQ</td><td>Meno bit per dimensione</td><td>Ridurre la memoria dei vettori e confrontare la perdita di recall a diverse larghezze di bit.</td></tr>
<tr><td>HNSW_PQ</td><td>Indici di codebook per gruppi di dimensioni</td><td>Valutare una compressione più forte con una lunghezza del codice configurabile.</td></tr>
<tr><td>HNSW_PRQ</td><td>Approssimazione PQ più codici residui</td><td>Valutare ulteriori fasi di codifica quando un'approssimazione PQ perde troppe informazioni.</td></tr>
</tbody>
</table>
<p>Questi sono punti di partenza per la valutazione. All'interno di ogni tipo di indice quantizzato, i parametri di codifica e le impostazioni di perfezionamento opzionali possono cambiare sostanzialmente il risultato.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 1. Le varianti dell'indice HNSW di Milvus condividono lo stesso framework di ricerca su grafo utilizzando diverse rappresentazioni vettoriali. Il perfezionamento opzionale si applica alle varianti quantizzate; le loro connessioni di grafo non devono necessariamente corrispondere a quelle dell'HNSW FP32.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW mantiene la rappresentazione vettoriale completa</h3><p>La nostra configurazione HNSW standard utilizza vettori FP32, senza quantizzazione vettoriale. Fornisce un riferimento per misurare cosa cambia con la compressione: la differenza di recall, le prestazioni delle query, l'utilizzo della memoria e il tempo di costruzione.</p>
<p>I vettori a piena precisione non rendono la ricerca HNSW esatta. L'attraversamento del grafo determina comunque quali candidati vengono trovati. Stabilire un riferimento FP32 include quindi la messa a punto della ricerca sul grafo, piuttosto che presupporre che un indice non quantizzato restituisca ogni vero vicino più prossimo.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ riduce la precisione dimensione per dimensione</h3><p><strong>La quantizzazione scalare (SQ)</strong> rappresenta ogni dimensione con meno bit. SQ8 e SQ6 utilizzano rispettivamente 8 e 6 bit per dimensione, con intervalli stimati separatamente per ciascuna dimensione. Mantengono la struttura dimensionale del vettore riducendo al contempo la precisione dei singoli valori.</p>
<p>SQ4U, disponibile in Milvus 2.6.8 e versioni successive, utilizza valori unsigned a 4 bit con un intervallo globale condiviso. Questo intervallo condiviso lo rende più adatto a vettori normalizzati o a dataset con distribuzioni di valori simili tra le dimensioni. Una rappresentazione più piccola può far risparmiare più spazio, ma il suo effetto su recall e throughput deve essere misurato; ridurre la larghezza di bit non garantisce un miglioramento utile delle prestazioni.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ comprime gruppi di dimensioni</h3><p><strong>La quantizzazione di prodotto (PQ)</strong> divide un vettore in m sottovettori e rappresenta ciascuno con un indice in un codebook appreso. Il parametro nbits determina il numero di bit utilizzati per ciascun indice del codebook. Insieme, m e nbits controllano la lunghezza del codice e il budget di approssimazione.</p>
<p>Per i nostri vettori a 768 dimensioni, m=96 dà otto dimensioni per sottovettore. Con nbits=8, ogni indice del codebook occupa un byte, producendo un codice di 96 byte per vettore. Questo è molto più piccolo della rappresentazione SQ8 di 768 byte nello stesso test, ma è anche un budget di compressione diverso. Il confronto tra i due richiede di considerare la recall risultante, non solo la dimensione dell'indice.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ codifica anche l'errore di approssimazione residuo</h3><p><strong>La quantizzazione residua di prodotto (PRQ)</strong> utilizza ulteriori fasi per codificare l'errore lasciato dalle approssimazioni precedenti. Dopo una prima approssimazione PQ, un'altra fase codifica il suo residuo. Più fasi conservano informazioni aggiuntive e aggiungono lavoro di codifica, addestramento e ricerca.</p>
<p>La nostra configurazione PRQ utilizzava m=96, nbits=8 e nrq=2, per due fasi di quantizzazione e un codice di 192 byte per vettore. Il suo confronto con la configurazione PQ da 96 byte misura quindi l'effetto sia della codifica residua che di un budget di codice più ampio. Non è un confronto allo stesso rapporto di compressione.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 2. SQ quantizza le singole dimensioni, PQ codifica gruppi di dimensioni e PRQ aggiunge fasi per codificare l'errore residuo. Le lunghezze teoriche del codice escludono grafo, codebook, metadati e overhead del perfezionamento.</p>
<p>Le rappresentazioni utilizzate in questo benchmark avevano le seguenti dimensioni teoriche del payload:</p>
<table>
<thead>
<tr><th><strong>Indice</strong></th><th><strong>Rappresentazione testata</strong></th><th><strong>Byte per vettore</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3.072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Per PQ, la lunghezza del codice è m × nbits / 8 byte; PRQ moltiplica quel budget per nrq. Queste dimensioni del payload escludono il grafo HNSW, i codebook, i metadati e i dati di perfezionamento opzionali. I file di indice effettivi e la memoria runtime sono più grandi.</p>
<p>La rappresentazione vettoriale può anche influenzare il grafo stesso. L'errore di quantizzazione può cambiare la selezione dei vicini durante la costruzione e l'ordinamento dei candidati durante la ricerca, quindi l'uso degli stessi parametri di grafo non garantisce connessioni identiche tra i tipi di indice.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Dove si colloca il perfezionamento nella scelta<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La quantizzazione influisce sulle distanze utilizzate per trovare e classificare i candidati. Il <strong>perfezionamento</strong> dà a un indice quantizzato un'altra rappresentazione per la fase di classificazione finale: l'indice di base recupera i candidati, Milvus ricalcola le loro distanze utilizzando refine_type e la ricerca restituisce i migliori risultati TopK dopo il riordinamento.</p>
<p>La distinzione è importante quando si seleziona un indice. Una codifica di base può essere abbastanza piccola per il proprio budget di memoria, ma la rappresentazione conservata per il perfezionamento può rendere la configurazione completa molto più grande.</p>
<table>
<thead>
<tr><th><strong>Parametro</strong></th><th><strong>Impostato durante</strong></th><th><strong>Scopo</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Costruzione dell'indice</td><td>Abilita il perfezionamento e conserva i dati di perfezionamento.</td></tr>
<tr><td>refine_type</td><td>Costruzione dell'indice</td><td>Sceglie la rappresentazione utilizzata per il riordinamento.</td></tr>
<tr><td>ef</td><td>Ricerca</td><td>Controlla l'ampiezza della ricerca sul grafo.</td></tr>
<tr><td>refine_k</td><td>Ricerca</td><td>Richiede un numero di candidati pari a TopK moltiplicato per refine_k per il perfezionamento.</td></tr>
</tbody>
</table>
<p>Per HNSW_SQ, la rappresentazione di perfezionamento deve essere più precisa del sq_type di base. Ad esempio, SQ6 può utilizzare il perfezionamento SQ8 o FP32; SQ8 può utilizzare BF16, FP16 o FP32. FP32 fornisce un riordinamento a piena precisione, mentre il perfezionamento SQ8 introduce ancora un errore di rappresentazione.</p>
<p>refine_k imposta il numero di candidati rispetto a TopK. Con TopK=100 e refine_k=4, alla ricerca di base vengono richiesti fino a 400 candidati, che vengono riordinati per restituire 100 risultati. Un insieme di candidati più ampio dà al perfezionamento più opportunità di recuperare i veri vicini classificati al di sotto dei primi 100 iniziali. Aggiunge anche costi di recupero, calcolo delle distanze e accesso alla memoria. Un vicino assente dall'insieme di candidati rimane non disponibile per il reranker.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 3. Flusso di lavoro concettuale per il recupero HNSW quantizzato e il perfezionamento a maggiore precisione. La ricerca di base richiede TopK moltiplicato per refine_k candidati, li riordina utilizzando refine_type e restituisce i risultati TopK.</p>
<p>ef e refine_k riguardano parti diverse di questo processo. Aumentare ef amplia la ricerca sul grafo; aumentare refine_k chiede all'indice di base più candidati da riordinare. I loro effetti dovrebbero essere misurati insieme, includendo il costo di trovare l'insieme di candidati ampliato.</p>
<p>La rappresentazione di perfezionamento conservata aggiunge costi di archiviazione dell'indice e memoria runtime. Il perfezionamento FP32 richiede l'accesso ai vettori a piena precisione, sebbene la loro presenza fisica in memoria dipenda dal memory mapping, dalla page cache, dal comportamento di caricamento e dai modelli di accesso.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">Cosa abbiamo testato<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo utilizzato lo stesso dataset e gli stessi parametri di costruzione del grafo per confrontare configurazioni selezionate su tutti e quattro i tipi di indice. I test hanno esaminato sia gli indici di base che il costo del recupero della recall tramite perfezionamento.</p>
<table>
<thead>
<tr><th><strong>Elemento</strong></th><th><strong>Configurazione</strong></th></tr>
</thead>
<tbody>
<tr><td>Server e client</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; client e server sulla stessa macchina</td></tr>
<tr><td>Hardware</td><td>Macchina virtuale KVM; Intel Xeon Gold 6226R @ 2,90 GHz; 16 vCPU; 64 GB di RAM; un nodo NUMA; supporto AVX2 e AVX-512</td></tr>
<tr><td>Sistema e storage</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; dispositivo a blocchi virtuale QEMU; ext4; Docker 26.1.3; nessun limite aggiuntivo di CPU, memoria o cpuset</td></tr>
<tr><td>Dataset</td><td>VectorDBBench Cohere 1M; 1 milione di vettori memorizzati; 1.000 vettori di query; 768 dimensioni</td></tr>
<tr><td>Recupero</td><td>COSINE; TopK=100; ef=128/256/512; refine_k=1/2/4/8 quando il perfezionamento era abilitato</td></tr>
<tr><td>Configurazioni dell'indice</td><td>M=16, efConstruction=200; SQ8, SQ6 e SQ4U; PQ: m=96, nbits=8; PRQ: gli stessi parametri più nrq=2</td></tr>
</tbody>
</table>
<p>M controlla la connettività del grafo e efConstruction controlla l'ampiezza dei candidati durante la costruzione. Li abbiamo fissati rispettivamente a 16 e 200 piuttosto che ottimizzare il grafo in modo indipendente per ogni rappresentazione.</p>
<p>Abbiamo calcolato la <strong>Recall@100</strong> per ogni query come frazione degli ID vettore restituiti presenti anche nei primi 100 della ground-truth COSINE, quindi abbiamo calcolato la media dei risultati su 1.000 query. La <strong>latenza seriale</strong> deriva dall'esecuzione sequenziale di queste query. Il <strong>picco di QPS</strong> è il throughput più alto osservato nei test di carico concorrente; il relativo P95 proviene dallo stesso test concorrente, separatamente dal P95 seriale.</p>
<p>Le configurazioni chiave sono state testate a livelli di concorrenza di 8, 16 e 32 ed eseguite tre volte, con il confronto principale che generalmente riporta QPS e latenza mediani. Gli sweep dei parametri hanno utilizzato livelli di concorrenza di 8 e 16 e sono state serie di misurazioni separate. I valori per la stessa configurazione possono quindi differire tra il confronto principale e gli sweep.</p>
<p>Le misurazioni delle risorse utilizzano queste definizioni:</p>
<ul>
<li><p><strong>Memoria</strong> è l'aumento della memoria del container prima e dopo il caricamento della collection, misurato con docker stats --no-stream. Include effetti come il comportamento di allocazione, i metadati dei segmenti, la page cache e il memory mapping; non è lo stretto RSS del processo Milvus.</p></li>
<li><p><strong>Artefatti dell'indice</strong> stimano i file di indice aggiuntivi prodotti durante la costruzione, escludendo il resto dell'utilizzo del disco dell'istanza.</p></li>
<li><p><strong>Tempo di costruzione</strong> va da create_index fino al completamento della costruzione, escludendo l'ingestione dei dati.</p></li>
</ul>
<p>Il client e Milvus condividevano una singola VM e competevano per le risorse della CPU. I risultati escludono la latenza di rete tra host. Queste misurazioni confrontano le configurazioni all'interno di questo ambiente e non dovrebbero essere utilizzate direttamente per dimensionare un'altra distribuzione.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">Che cosa mostra il confronto degli indici<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il confronto principale ha utilizzato ef=256 configurato. Le configurazioni raffinate hanno utilizzato FP32 e refine_k=4. Abbinare l'ef configurato non rende uguale il lavoro di query: il raffinamento chiede alla ricerca di base un insieme di candidati più ampio e poi ricalcola le distanze.</p>
<p>Nelle tabelle, <strong>+ FP32</strong> o <strong>+ SQ8</strong> identificano la precisione del raffinamento. Un nome di indice quantizzato da solo significa che il raffinamento è disabilitato.</p>
<table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS di picco</strong></th><th><strong>Concorrenza</strong></th><th><strong>P95 seriale</strong><br><strong>(ms)</strong></th><th><strong>P95 al picco</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>Tabella 1. Prestazioni di recall e query con ef=256 configurato. Ogni valore di QPS di picco ha la propria concorrenza e la corrispondente latenza P95.</p>
<table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefatti dell'indice</strong><br><strong>(MB)</strong></th><th><strong>Tempo di costruzione</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>Tabella 2. Misurazioni delle risorse per le stesse configurazioni. Memoria e artefatti dell'indice sono incrementi misurati come definito sopra.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 è stata una solida prima opzione di compressione<button data-href="#SQ8-was-a-strong-first-compression-option" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>SQ8 senza raffinamento ha mantenuto il recall vicino al riferimento FP32: 0.9761 contro 0.9807, una differenza di <strong>0.46 punti percentuali</strong>. Il suo throughput di picco è stato di 793.1 QPS contro 614.8 QPS, circa 1.29 volte più alto, sebbene i picchi si siano verificati a livelli di concorrenza diversi.</p>
<p>L'incremento di memoria dopo il caricamento è passato da 3,217 MB a 1,006 MB, <strong>il 31.3% del riferimento FP32</strong>, ovvero una riduzione di circa il 68.7%. Gli artefatti dell'indice sono passati da 3,071 MB a 874 MB e il tempo di costruzione è sceso da 284.7 secondi a 161.5 secondi. Per un carico di lavoro che può accettare la differenza di recall, SQ8 è una utile prima configurazione da valutare.</p>
<p>Le larghezze di bit SQ più basse hanno spostato ulteriormente l'equilibrio:</p>
<table>
<thead>
<tr><th><strong>Tipo di SQ</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS di picco</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefatti</strong><br><strong>(MB)</strong></th><th><strong>Costruzione</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>Tabella 3. Configurazioni SQ senza raffinamento con ef=256. La latenza è seriale; le dimensioni di memoria e artefatti sono in MB.</p>
<p>SQ6 ha risparmiato altri 178 MB di memoria rispetto a SQ8, mentre il recall è sceso di circa 2.0 punti percentuali e il throughput di picco è rimasto quasi invariato. SQ4U ha fornito throughput più elevato e un uso di memoria inferiore, con recall di 0.8861. Le configurazioni a bit più bassi offrono compressione aggiuntiva, ma richiedono un requisito di qualità che giustifichi tale perdita o un modo per recuperarla.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ e PRQ hanno fatto compromessi diversi per codici più piccoli<button data-href="#PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Senza raffinamento, la configurazione PQ testata ha avuto il più piccolo incremento di memoria, 446 MB, con Recall@100 di 0.6083. Il maggiore budget di codice di PRQ ha migliorato il recall a 0.7869 e ha utilizzato 516 MB. Entrambe erano sostanzialmente più piccole di SQ8 in questa configurazione, con un recall molto più basso al TopK testato.</p>
<p>Il costo di costruzione li ha ulteriormente separati. PQ ha impiegato 363.3 secondi per la costruzione; PRQ ha impiegato 5,378.4 secondi, circa 89.6 minuti. Le fasi aggiuntive di PRQ hanno recuperato alcune informazioni, ma sono state costose da costruire in questo test. Questo costo è rilevante quando un indice richiede ricostruzioni frequenti o deve rientrare in una breve finestra di distribuzione.</p>
<p>I risultati descrivono questi specifici budget di codice. Non stabiliscono un tetto fisso di recall per PQ né un tempo di costruzione intrinseco per PRQ. Modificare m, nbits o nrq può cambiare il confronto.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">Il raffinamento FP32 ha modificato il confronto delle risorse<button data-href="#FP32-refinement-changed-the-resource-comparison" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Con refine_k=4, SQ8 più il raffinamento FP32 ha raggiunto 0.9881 di Recall@100, ma il suo incremento di memoria è salito a 3,975 MB, superiore al riferimento FP32 HNSW di 3,217 MB. PQ ha raggiunto 0.9667 con 3,422 MB e PRQ ha raggiunto 0.9869 con 3,508 MB.</p>
<p>PRQ ha inoltre mantenuto il suo lungo tempo di costruzione e una latenza di query più elevata. Con il raffinamento, ha fornito 420.4 QPS di picco e 109.5 ms di P95 in quel punto operativo. Il raffinamento ha reso possibile un recall più elevato, ma confrontare solo i codici base sottostimerebbe sostanzialmente il costo della configurazione risultante.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Quali regolazioni hanno recuperato il recall<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il confronto di base identifica i compromessi a un insieme di parametri di ricerca. Le scansioni che seguono verificano cosa cambiare quando una configurazione non raggiunge il recall richiesto.</p><h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">L'ampliamento della ricerca nel grafo ha avvantaggiato SQ8 più della codifica PQ testata</h3><table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>Tabella 4. Recall@100 all'aumentare di ef configurato. Le configurazioni raffinate utilizzano FP32 e refine_k=4.</p>
<p>Le configurazioni raffinate hanno richiesto 400 candidati per il ri-rank a ogni punto di questa scansione. Il solo valore di ef configurato non descrive il costo completo di recupero e ri-rank.</p>
<p>FP32 HNSW e SQ8 senza raffinamento hanno continuato a guadagnare recall all'aumentare di ef. <strong>SQ8 ha raggiunto 0.9844 a ef=512 senza raffinamento</strong>, rendendo una ricerca più ampia un'opzione per superare la soglia di recall 0.98 in questo carico di lavoro.</p>
<p>La configurazione PQ testata è migliorata solo da 0.6068 a 0.6088, mentre PRQ è migliorata da 0.7816 a 0.7896. Per quelle configurazioni non raffinate, una ricerca più ampia su questo intervallo ha prodotto poco recall aggiuntivo. Questo plateau è un motivo per valutare un altro budget di codifica o una raffinazione. Non isola una singola causa per tutta la perdita di recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 4. Picco di QPS rispetto a ef configurato nella scansione separata dei parametri. Le configurazioni raffinate utilizzano FP32 e refine_k=4.</p>
<p>Una ricerca più ampia generalmente ha ridotto il throughput. Un aumento di ef è utile quando il guadagno di recall risultante vale il costo in latenza e throughput.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Più candidati di raffinamento hanno migliorato il recall e ridotto il throughput</h3><p>Con la raffinazione FP32 abilitata ed ef=256 configurato, l'aumento di refine_k ha prodotto questi risultati di recall:</p>
<table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>Tabella 5. Recall@100 a diversi valori di refine_k con raffinazione FP32.</p>
<p>PQ ha mostrato il guadagno più ampio, salendo da 0.8629 a refine_k=1 a 0.9848 a 8. Passare più candidati alla raffinazione FP32 ha migliorato sostanzialmente il risultato finale per questa codifica.</p>
<p>PRQ è migliorata da 0.9704 a 0.9931, mentre il picco di QPS è sceso da 560.1 a 270.9 e la P95 seriale è salita da 12.3 ms a 24.5 ms. SQ8 ha registrato 0.9807 sia a refine_k=1 che a 2, per poi raggiungere 0.9940 a 8; il picco di QPS è sceso da 768.6 a 443.0 nell'intera scansione.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 5. Picco di QPS rispetto a refine_k a ef=256 configurato nella scansione separata dei parametri. Tutte e tre le configurazioni utilizzano la raffinazione FP32.</p>
<p>La raffinazione FP32 ha anche ridotto il divario di recall tra le larghezze di bit SQ. A refine_k=4 e 8, rispettivamente, Recall@100 era:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0.9830 e 0.9899.</p></li>
<li><p><strong>SQ6:</strong> 0.9875 e 0.9936.</p></li>
<li><p><strong>SQ8:</strong> 0.9881 e 0.9940.</p></li>
</ul>
<p>Queste configurazioni hanno raggiunto un recall simile, ma conservare dati FP32 è rimasto costoso. L'aumento di memoria di SQ4U è passato da 608 MB senza raffinazione a 3,564 MB con raffinazione FP32. La precisione inferiore nell'indice di base non ha preservato lo stesso vantaggio di memoria una volta inclusi i dati di raffinazione a piena precisione.</p>
<p>La scansione dei parametri SQ ha anche mostrato che le codifiche di base a bit inferiori potevano mantenere un vantaggio di throughput con la raffinazione FP32. A ef=256 configurato e refine_k=8, le configurazioni misurate erano:</p>
<table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>Recall@100</strong></th><th><strong>Picco QPS</strong></th><th><strong>Memoria (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>Tabella 6. Configurazioni SQ con raffinazione FP32 a ef=256 configurato e refine_k=8. I valori QPS provengono dalla scansione dei parametri SQ; la memoria è l'aumento del container dopo il caricamento.</p>
<p>SQ4U ha mantenuto un vantaggio di throughput, ma il suo recall di 0.9899 non ha soddisfatto uno stretto minimo di 0.99. Questi sono punti di recall vicini, non un confronto a parità di recall. SQ a bit inferiori resta degno di valutazione quando il throughput è importante, anche se la raffinazione FP32 assorbe gran parte del risparmio di memoria.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">La precisione della raffinazione ha offerto un altro modo per controllare i costi</h3><p>FP32 è una scelta per la rappresentazione della raffinazione. A ef=256 e refine_k=4, abbiamo testato anche la raffinazione SQ8 per SQ6 e SQ4U:</p>
<table>
<thead>
<tr><th><strong>Base + raffinazione</strong></th><th><strong>Recall@100</strong></th><th><strong>Picco QPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefatti</strong><br><strong>(MB)</strong></th><th><strong>Build</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>Tabella 7. Confronto della precisione di raffinazione. P95 è la latenza seriale; memoria e dimensioni degli artefatti sono in MB.</p>
<p>Per SQ6, passare la raffinazione da FP32 a SQ8 ha ridotto l'aumento di memoria da 3,764 MB a <strong>1,555 MB</strong>, mentre il recall è sceso da 0.9875 a <strong>0.9818</strong>, una differenza di 0.57 punti percentuali. Il picco di QPS era simile in queste misurazioni. Questa configurazione ha soddisfatto una soglia di recall di 0.98 conservando sostanzialmente una parte maggiore del risparmio di memoria.</p>
<p>SQ4U con raffinazione SQ8 ha utilizzato 1,381 MB e ha raggiunto un recall di 0.9779. Può essere utile quando quel recall è sufficiente, ma non ha soddisfatto una soglia stretta di 0.98 con queste impostazioni. Seleziona insieme la precisione di raffinazione e il numero di candidati; la rappresentazione a precisione massima può superare ciò di cui l'applicazione ha bisogno e che può permettersi.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">Cosa questi esperimenti non stabiliscono</h3>Il benchmark copre i vettori 768-dimensionali di Cohere 1M, COSINE e TopK=100. Non abbiamo eseguito uno sweep di M, efConstruction, m, nbits o nrq, né testato le codifiche BF16 e FP16. La VM esponeva un dispositivo a blocchi virtuale QEMU, quindi il tipo di storage fisico e la contesa I/O a livello di host non erano osservabili.<p>Gli esperimenti hanno inoltre escluso filtri scalari, recupero ibrido, inserimenti ed eliminazioni in corso, compattazione, distribuzioni cluster e contesa multi-tenant. Diverse distribuzioni vettoriali, dimensioni, metriche, valori TopK e hardware possono modificare i risultati. Le misurazioni restringono le configurazioni che vale la pena testare; non determinano un indice universale migliore.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Abbinare un indice al proprio carico di lavoro<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La prima decisione riguarda la qualità minima accettabile dei risultati al TopK che la tua applicazione utilizza realmente. Dopodiché, confronta le configurazioni complete in base a throughput, latenza concorrente, memoria, archiviazione dell'indice e requisiti di finestra di costruzione.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Per un riferimento a piena precisione, inizia con HNSW</h3><p>Usa HNSW FP32 per stabilire recall e latenza prima della quantizzazione, variando ef con M ed efConstruction fissi. Questo fornisce un riferimento per decidere se una configurazione quantizzata fa risparmiare abbastanza risorse da giustificare la perdita di recall o il lavoro aggiuntivo di raffinamento.</p>
<p>Se la memoria lo consente e il requisito di recall è esigente, mantieni quel riferimento nel confronto finale. Una configurazione quantizzata raffinata che supera un punto di recall FP32 potrebbe svolgere più lavoro di recupero candidati e riordinamento; confronta anche le prestazioni di servizio risultanti.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Per un equilibrio tra recall e utilizzo delle risorse, valuta prima SQ8</h3><p>SQ8 senza raffinamento è un utile primo candidato di compressione sulla base di questo benchmark. Se soddisfa il recall richiesto, il risparmio di memoria e tempo di costruzione può rendere la configurazione semplice da adottare. Se il recall è insufficiente, confronta una ricerca più ampia con raffinamento prima di scegliere una codifica più complessa.</p>
<p>Le seguenti configurazioni misurate si collocano vicino a 0.98 Recall@100 con ef=256. Esse coprono diversi livelli di recall e serie di misurazioni, quindi si tratta di un confronto attorno a un obiettivo, non di un benchmark a parità di recall.</p>
<table>
<thead>
<tr><th><strong>Configurazione</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS di picco</strong></th><th><strong>Memoria</strong><br><strong>(MB)</strong></th><th><strong>Artefatti</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3.217</td><td>3.071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1.006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3.975</td><td>3.804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1.555</td><td>1.423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3.422</td><td>3.166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3.508</td><td>3.266</td></tr>
</tbody>
</table>
<p>Tabella 8. Configurazioni misurate intorno a 0.98 Recall@100 con ef=256. Le dimensioni di memoria e artefatti sono in MB; i valori QPS provengono dalla corrispondente serie di misurazioni.</p>
<p>Se <strong>0.9761 è sufficiente</strong>, SQ8 senza raffinamento ha offerto risparmi sostanziali e un throughput di picco superiore rispetto al riferimento FP32. Per uno <strong>0.98 minimo</strong> rigoroso, quella riga e PRQ con refine_k=2 non sono idonee. SQ6 con raffinamento SQ8 è un'altra candidata: ha raggiunto 0.9818 utilizzando sostanzialmente meno memoria rispetto alle configurazioni che mantengono i dati di raffinamento FP32.</p>
<p>Includi anche <strong>SQ8 senza raffinamento con ef=512</strong>, che ha raggiunto 0.9844 nella scansione precedente. Il valore fisso ef=256 nella tabella non implica che il raffinamento sia necessario per superare 0.98. Confronta ricerca più ampia e raffinamento al recall richiesto e alla latenza concorrente.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Per limiti di memoria più ristretti, testa il costo di una compressione maggiore</h3><p>SQ6, SQ4U, PQ e PRQ offrono ulteriori opzioni per ridurre la rappresentazione di base. Scegli i candidati in base al recall che puoi accettare, poi misura se è necessaria una ricerca più ampia o un raffinamento. Includi i dati di raffinamento mantenuti nel budget di memoria e archiviazione.</p>
<p>Per una fase di recupero che alimenta un reranker a valle, testa la copertura dei candidati alla dimensione della shortlist effettivamente passata a quel modello e valuta l'intera pipeline. Questi risultati Recall@100 non stabiliscono quanto bene funzionerà una shortlist molto più ampia. Un modello a valle può riordinare i candidati recuperati, ma non può recuperare un elemento rilevante omesso dal recupero.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Per ricostruzioni frequenti, includi il costo di costruzione nella decisione</h3><p>Se le ricostruzioni dell'indice sono frequenti, il costo offline di una configurazione può escluderla anche quando le prestazioni delle query sono accettabili. La build PRQ testata ha richiesto circa 89,6 minuti senza raffinamento, rispetto ai secondi o pochi minuti delle configurazioni SQ e PQ in questo ambiente. Includi SQ e budget PQ alternativi nel confronto e verifica che qualsiasi configurazione PRQ rientri nella finestra di costruzione effettiva.</p>
<p>Una volta ottenuta una shortlist, ottimizza ef, refine_type e refine_k in base al recall richiesto. Per PQ e PRQ, testa anche i parametri di codifica invece di trattare i valori di questo benchmark come predefiniti. Registra il QPS con la sua concorrenza e i corrispondenti P95/P99, poi controlla memoria, artefatti dell'indice e tempo di costruzione nell'ambiente di destinazione.</p>
<p>Le varianti HNSW offrono diversi modi per bilanciare precisione vettoriale e costo di ricerca. Seleziona la configurazione il cui percorso di recupero completo soddisfa i requisiti di qualità e risorse del carico di lavoro, usando questi risultati per scegliere gli esperimenti che vale la pena eseguire per primi.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Codice degli esperimenti e documentazione di riferimento</h3><ul>
<li><p>Script degli esperimenti e risultati: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
