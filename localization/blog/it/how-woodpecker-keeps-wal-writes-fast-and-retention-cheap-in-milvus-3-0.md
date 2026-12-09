---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Come Woodpecker mantiene veloci le scritture WAL e conveniente la retention in
  Milvus 3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Esplora come la modalità Woodpecker Service in Milvus 3.0 separa le scritture
  WAL veloci dalla conservazione dei log con replica diretta, letture locali e
  archiviazione a oggetti.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>Il write-ahead logging (WAL) è sempre stato un esercizio di equilibrio tra tre obiettivi: durabilità, latenza e costi.</p>
<p>I sistemi di log distribuiti tradizionali come Kafka, Pulsar e BookKeeper sono diventati componenti fondamentali per database e piattaforme di streaming. Forniscono replicazione affidabile e persistenza scalabile, ma molti di questi sistemi sono stati progettati attorno ad assunzioni dell'era dei data center. Sebbene si siano evoluti per supportare implementazioni cloud, il traffico di replicazione, la conservazione locale e il recupero restano fattori di costo significativi.</p>
<p>Gli ambienti cloud introducono una serie di vincoli diversi. Un database che opera attraverso zone di disponibilità deve considerare più della sola correttezza della replicazione. Il traffico di rete cross-AZ incide direttamente sui costi operativi. La capacità SSD locale è costosa rispetto all'object storage. Il recupero e lo scaling devono funzionare in modo efficiente in ambienti in cui i nodi possono essere sostituiti dinamicamente.</p>
<p>Questo problema ci ha portato a sviluppare <strong>Woodpecker</strong>, il servizio WAL nativo di Milvus progettato per implementazioni cloud. Da RocksMQ nelle implementazioni standalone a Kafka e Pulsar nei cluster distribuiti, Milvus ha continuamente evoluto la sua architettura WAL. Woodpecker trae insegnamenti da sistemi di log distribuiti come BookKeeper, ma riprogetta il percorso dei dati attorno allo storage cloud e alla rete.</p>
<p>Milvus supporta due modalità di Woodpecker:</p>
<ul>
<li><strong>Modalità embedded (disponibile in Milvus 2.6+):</strong> ottimizzata per un overhead infrastrutturale minimo.</li>
<li><strong>Modalità service (disponibile in Milvus 3.0+):</strong> progettata per garantire bassa latenza mantenendo bassi i costi infrastrutturali.</li>
</ul>
<p>Questo articolo inizia con il percorso di scrittura embedded, poi esamina come la modalità Service riduce la latenza di scrittura e controlla i costi di storage e di rete cross-AZ.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">La modalità embedded scrive direttamente nell'object storage<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il percorso embedded è volutamente ridotto. Un client Woodpecker all'interno di Milvus raccoglie le scritture in memoria e invia un batch all'object storage. Etcd conserva i metadati del log. Non ci sono server di log dedicati tra il client e lo storage.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 1. La modalità embedded bufferizza le scritture all'interno di Milvus e invia i batch direttamente all'object storage.</em></p>
<p>Per carichi di lavoro che privilegiano la throughput rispetto alla latenza di una singola scrittura, questa è una soluzione economica. Elimina il costo di calcolo e operativo di un cluster di messaggistica separato. Il WAL consuma comunque memoria e comporta costi di storage e di richieste, ma c'è pochissima infrastruttura aggiuntiva da gestire.</p>
<p>La finestra di batching definisce il limite. Una scrittura non può essere completata finché il suo batch non raggiunge l'object storage. Ridurre questa attesa richiede un luogo diverso in cui riconoscere la scrittura, ed è ciò che offre la <strong>modalità Service di Woodpecker</strong>.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">La modalità Service completa le scritture su LogStore replicati<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La modalità Service posiziona repliche LogStore tra il client Woodpecker e l'object storage. Il client scrive sulle repliche, attende un quorum e può completare l'append prima che il log sia stato caricato nell'object storage. In questo modo il caricamento nell'object storage rimane fuori dal percorso di riconoscimento della scrittura.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 2. Le repliche LogStore riconoscono le nuove scritture; i segmenti chiusi vengono caricati nell'object storage condiviso.</em></p>
<p>Aggiungere repliche comporta i propri costi. Woodpecker li limita consentendo al client di coordinare direttamente la replicazione, scegliendo repliche vicine per le letture e spostando tempestivamente i segmenti completati dai dischi locali.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">Il client coordina la replicazione in un solo round trip<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>In un percorso di scrittura mediato da broker, il client invia prima il payload a un broker o leader. Quel nodo lo inoltra alle repliche e attende i riconoscimenti richiesti. Il salto iniziale avviene prima del lavoro di replicazione e può attraversare a sua volta il confine di una zona di disponibilità.</p>
<p>Woodpecker utilizza la replicazione guidata dal client. Il suo client invia il payload direttamente alle repliche in parallelo e raccoglie i loro riconoscimenti. La replicazione con quorum richiede un solo round trip di rete (RTT), evitando il passaggio aggiuntivo di inoltro attraverso un broker o leader.</p>
<p>Con tre repliche in tre zone di disponibilità (AZ), e il client in una di queste zone, due copie del payload attraversano i confini delle AZ. Un percorso mediato da broker può comportare le stesse trasmissioni di replicazione più la trasmissione iniziale dal client al broker. La replicazione diretta elimina quel salto aggiuntivo senza ridurre il numero di repliche.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">I lettori scelgono una replica vicina e vi accedono direttamente<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Una volta che il log ha repliche distribuite tra le AZ, un lettore spesso ha i dati che gli servono nelle vicinanze. Inviare la richiesta attraverso un broker remoto aggiunge un salto di rete e potenzialmente un costo cross-AZ, anche quando una replica locale potrebbe soddisfarla.</p>
<p>Il client di Woodpecker utilizza le informazioni di topologia per scegliere la replica disponibile più vicina e legge direttamente da essa. Quando una replica idonea è disponibile nell'AZ del lettore, la lettura rimane locale. Il client può ripiegare su una replica remota quando la replica locale non può servire la richiesta.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">La rotazione dei segmenti mantiene la cronologia conservata fuori dai dischi locali<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Le repliche LogStore forniscono un luogo veloce per accettare le scritture. Mantenere ore o giorni di dati di log lì ricreerebbe il costo di storage che l'object storage è pensato per evitare.</p>
<p>Woodpecker divide un flusso di log in segmenti e traccia il ciclo di vita di ciascun segmento, incluso se i suoi dati sono conservati localmente o nell'object storage. Quando un segmento viene chiuso, è possibile caricare l'intero segmento completato. Il suo stato identifica dove risiedono i dati, quindi spostarlo nell'object storage fa parte del normale ciclo di vita del log.</p>
<p>Questo differisce dall'aggiungere un livello remoto sotto un log gestito principalmente su dischi locali. Questo design deve mantenere mapping e metadati tra i due store. Woodpecker gestisce il posizionamento a livello di segmento e carica tempestivamente i segmenti chiusi, lasciando ai dischi locali le scritture recenti e i segmenti il cui caricamento non è ancora completato.</p>
<p>La finestra di conservazione è importante anche ad alta throughput. A 1 GB/s, ritardare i caricamenti di una sola ora lascia 3,6 TB di dati logici sui dischi locali prima della replicazione, usando unità decimali. La rotazione continua dei segmenti consente ai caricamenti di tenere il passo con l'ingestione. La throughput di caricamento conta comunque: se i caricamenti restano indietro, i segmenti in attesa continuano a occupare spazio locale.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Un nodo guasto non richiede la copia dell'intera cronologia del log<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Quando un nodo possiede un log conservato di grandi dimensioni, sostituirlo può richiedere la copia di quella cronologia dai nodi superstiti. L'operazione compete per la loro larghezza di banda su disco e rete e può comportare costi cross-AZ. Sostituire più nodi contemporaneamente crea un'operazione di copia molto più ampia, il che è particolarmente rischioso quando le istanze spot possono essere revocate.</p>
<p>Woodpecker mantiene i segmenti conservati nell'object storage condiviso. In caso di failover, le repliche superstiti possono caricare i dati di log in sospeso, così il recupero delle repliche può procedere senza attendere la copia dell'intera cronologia del log di un nodo su un sostituto.</p>
<p>Lo storage conservato quindi scala attraverso l'object storage, e il recupero evita il collo di bottiglia di larghezza di banda del ricostruire intere cronologie tramite copia da nodo a nodo. Anche le sostituzioni di grandi dimensioni di nodi evitano i picchi di disco e rete causati dalla ricopiatura di quelle cronologie. Le repliche locali restano responsabili delle scritture recenti; i loro dischi non devono sostenere l'intero periodo di conservazione.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Scritture in millisecondi con costi di rete e conservazione inferiori<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In una tipica implementazione a tre repliche su più AZ, la modalità Service mantiene la latenza di scrittura nell'intervallo dei millisecondi su hardware equivalente, comparabile in ordine di grandezza a un WAL tradizionale con tre repliche su disco locale. I risparmi derivano dai byte che non richiedono più un salto di rete aggiuntivo o uno storage a lungo termine su dischi replicati.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">Traffico cross-AZ<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Prendiamo un'implementazione a tre AZ con una replica per AZ e un client in una di queste zone. Se il broker o leader ha la stessa probabilità di trovarsi in qualsiasi AZ, il salto di scrittura iniziale attraversa un confine di AZ con probabilità 2/3. La replicazione aggiunge poi due copie del payload cross-AZ. Per le letture, il confronto presuppone una selezione delle repliche senza preferenza per l'AZ del lettore.</p>
<table>
<thead>
<tr><th><strong>Percorso</strong></th><th><strong>Baseline mediata da broker</strong></th><th><strong>Modalità Service di Woodpecker</strong></th></tr>
</thead>
<tbody>
<tr><td>Scrittura</td><td>2 + 2/3 copie del payload cross-AZ in media</td><td>2 copie del payload cross-AZ</td></tr>
<tr><td>Lettura</td><td>2/3 delle letture attraversano le AZ in media</td><td>Letture locali quando è disponibile una replica idonea nella stessa AZ</td></tr>
</tbody>
</table>
<p>Il percorso di scrittura risparmia in media 2/3 di una trasmissione di payload, ovvero il 25% del traffico di payload cross-AZ della baseline. Sul percorso di lettura, la località evita le trasmissioni che le letture remote della baseline comporterebbero.</p>
<p>A un flusso costante di 20 MB/s, un mese di 30 giorni contiene 51.840 GB di scritture (unità decimali). Con un presunto costo di trasmissione di $0,01/GB a ciascuna estremità di una trasmissione cross-AZ, il risparmio sul percorso di scrittura è:</p>
<p>51.840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691,20 al mese</p>
<p>Se anche le letture mantengono 20 MB/s e possono tutte utilizzare repliche locali, lo stesso calcolo produce altri $691,20 al mese di traffico di lettura evitato. Queste cifre descrivono la topologia e le ipotesi di routing specificate; altri posizionamenti di repliche e politiche di routing cambiano il confronto.</p>
<h3 id="Retained-storage" class="common-anchor-header">Storage conservato<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Un flusso costante di 20 MB/s produce 5.184 GB di dati di log logici in 72 ore. Conservare quel volume su tre repliche gp3 richiede 15.552 GB di capacità provisionata. Conservare la stessa cronologia in S3 Standard viene fatturato come una copia logica. Utilizzando tariffe indicative di <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0,023/GB-month per S3 Standard si ottiene:</p>
<table>
<thead>
<tr><th><strong>Approccio di storage</strong></th><th><strong>Volume di storage conservato</strong></th><th><strong>Costo mensile di capacità</strong></th></tr>
</thead>
<tbody>
<tr><td>Tre repliche gp3</td><td>15.552 GB</td><td>$1.866,24</td></tr>
<tr><td>Una copia logica in S3 Standard</td><td>5.184 GB</td><td>$119,23</td></tr>
</tbody>
</table>
<p>A quelle tariffe, la differenza di costo di capacità è di circa $1.747 al mese, con tre repliche gp3 che costano all'incirca 15,7 volte tanto per GB logico. Le tariffe sono indicative piuttosto che un preventivo AWS attuale; i prezzi effettivi dipendono dalla regione e dalla data.</p><p>Il volume conservato dipende dall'ingestione, dalle impostazioni di retention e dall'avanzamento del consumer. La modalità Service richiede anche risorse di calcolo LogStore, capacità locale per i dati recenti e i caricamenti in sospeso, e richieste di object storage. La tabella isola il costo del mantenimento della stessa cronologia sui due supporti di storage.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Distribuire la modalità Service con il chart Helm di Milvus<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La modalità Service viene eseguita come pod dedicati in una distribuzione distribuita di Milvus e può scalare in modo indipendente dagli altri componenti di Milvus. Con il repository Helm di Milvus configurato, il comando seguente la abilita:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> allontana Milvus dal percorso embedded, e <code translate="no">woodpecker.enabled=true</code> indica al chart di distribuire il servizio dedicato. La coppia di immagini sopra segue la raccomandazione nella <a href="https://milvus.io/docs/woodpecker.md">guida alla distribuzione di Woodpecker</a>.</p>
<p>Il chart distribuisce il servizio WAL insieme a Milvus, eliminando la necessità di installare e mantenere un cluster Kafka o Pulsar separato. La capacità LogStore può quindi essere adattata al carico di lavoro di scrittura in modo indipendente dagli altri componenti di Milvus.</p>
<custom-h1>Prova Woodpecker sul tuo carico di lavoro di scrittura</custom-h1><p>Le due modalità di Woodpecker collocano l'acknowledgment di scrittura in punti diversi. La modalità embedded attende che un batch raggiunga l'object storage e riduce al minimo l'infrastruttura WAL dedicata. La modalità Service riconosce le scritture tramite repliche, quindi utilizza l'object storage per retention e ripristino. La replica diretta e le letture locali impediscono al servizio aggiuntivo di introdurre salti di rete non necessari.</p>
<p>Se il tuo carico di lavoro richiede una bassa latenza di scrittura tra le AZ, prova la modalità Service di Woodpecker in Milvus 3.0. La <a href="https://milvus.io/docs/woodpecker.md">documentazione di Woodpecker</a> copre distribuzione e ottimizzazione, e le <a href="https://milvus.io/docs/release_notes.md">note di rilascio di Milvus 3.0</a> coprono il rilascio più ampio. Per discutere il tuo tasso di ingestione, i requisiti di latenza o la topologia di distribuzione con il team, unisciti alla <a href="https://discord.com/invite/8uyFbECzPX">comunità Discord di Milvus</a>.</p>
<custom-h1></custom-h1>
