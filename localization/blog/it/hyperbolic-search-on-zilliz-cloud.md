---
id: hyperbolic-search-on-zilliz-cloud.md
title: Ricerca iperbolica su Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  Con un'inversione di segno al momento della query e la centratura durante
  l'ingestione, Zilliz Cloud cerca incorporamenti iperbolici con un recall@10 di
  circa 0.98 in circa 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Questo è la parte 3 di una serie di quattro articoli sugli embedding iperbolici nella ricerca vettoriale: come
cercarli in Milvus e Zilliz Cloud con il semplice prodotto interno, e quando vale la pena
usarli. Questo articolo misura recall, capacità e latenza su Zilliz Cloud.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a> spiega
perché funziona il semplice prodotto interno,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> lo esegue su Milvus, e
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">parte 4</a> confronta un
modello iperbolico con CLIP.</em></p>
<p>Un breve riepilogo dalla <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">parte 1</a>. Ogni
embedding iperbolico è composto da 513 numeri su una superficie a forma di ciotola, l'<em>iperboloide di Lorentz</em>.
Il primo numero è l'<strong>altezza</strong> del punto lungo la ciotola,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> che aumenta con il suo
<em>raggio</em>, ovvero la distanza dal centro:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>La curva è la ciotola vista di lato: allontanandosi dal centro in qualsiasi direzione (asse orizzontale), l'altezza, il primo numero, aumenta (asse verticale). L'asse verticale parte da 3.1, il che esagera la curva; ogni punto è almeno 3.16 in alto, ed è per questo che le altezze grezze si aggirano tutte intorno a 3.2.</span>
  </span>
</p>
<p>La ricerca iperbolica funziona quindi su qualsiasi database che offra la ricerca per prodotto interno semplice e non normalizzato.
Invertendo il segno dell'altezza della query, i primi risultati del database sono
esattamente i primi risultati iperbolici. Sottraendo l'altezza media del corpus da ogni
documento memorizzato (<em>centratura</em>), i vettori vengono indicizzati bene, senza bisogno di un re-rank. Su Milvus
self-hosted, questo ha permesso a HNSW di raggiungere un recall@10 di 0.996
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>).</p>
<p>Questo articolo chiede cosa fanno gli stessi vettori su un servizio gestito: circa 1,28 milioni
di immagini ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> incorporate come vettori a 513 dimensioni da Hyper3-CLIP V1
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). Quanto
recall, quanta capacità e quanto velocemente?</p>
<p>In breve: con la centratura, una singola ricerca raggiunge un recall@10 di circa 0.98 in circa 4 ms; una
shortlist con re-rank raggiunge 0.999 con un po' più di latenza; e un cluster da 1 CU contiene almeno
2,8 milioni di questi vettori.</p>
<h2 id="A-managed-index" class="common-anchor-header">Un indice gestito<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Su Zilliz Cloud non si sceglie un tipo di indice né si ottimizzano l'<code translate="no">ef</code> di HNSW o l'<code translate="no">nprobe</code> di IVF. Il
servizio sceglie e gestisce l'indice per te (<em>AUTOINDEX</em>) ed espone un singolo
<code translate="no">level</code> di ricerca da 1 a 10: livelli più alti cercano più a fondo, per un recall migliore a scapito di un po' di
latenza. Si sceglie anche un <em>build level</em> quando l'indice viene costruito, che bilancia la capacità di archiviazione
con la precisione
(<a href="https://docs.zilliz.com/docs/tune-index-build-level">Ottimizzare il build level dell'indice</a>).</p>
<p>Abbiamo usato la build <a href="https://docs.zilliz.com/docs/tune-index-build-level">precision-first</a> (<code translate="no">build_level=2</code>) su un cluster dedicato <a href="https://docs.zilliz.com/docs/cu-types-explained">Performance-optimized</a> in <code translate="no">aws-eu-west-1</code>. Usando la Strategia A della <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>
(un vettore di 513 numeri per immagine, cercato con prodotto interno), abbiamo caricato i vettori grezzi e centrati
fianco a fianco e abbiamo chiesto
a ciascuno i suoi primi 10 risultati a <code translate="no">level=10</code>. Abbiamo anche chiesto shortlist più ampie e verificato
quanti dei veri primi 10 risultati ciascuna shortlist contenesse, poiché una shortlist è ciò da cui partirebbe
un passaggio di re-ranking. Ogni ± è un intervallo di confidenza al 95%.</p>
<table>
<thead>
<tr><th></th><th>grezzi</th><th>centrati</th><th>guadagno</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>veri primi 10 trovati in una shortlist di 50 risultati</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… in una shortlist di 200 risultati</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… in una shortlist di 1.000 risultati</td><td>0.980 ± 0.004</td><td>oltre 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Più a destra c'è una shortlist più grande (scala logaritmica); più in alto significa più veri primi 10 al suo interno. I vettori centrati (blu) partono quasi in cima con una semplice ricerca a 10 risultati; quelli grezzi (arancione) hanno bisogno di una shortlist di 1.000 risultati, e di un re-rank, per avvicinarsi.</span>
  </span>
</p>
<p>La centratura conta tanto su un indice gestito quanto su Milvus self-hosted. Con i vettori grezzi, il servizio
perde 0.147 dei veri primi 10; con quelli centrati, perde 0.018. Ciò significa <strong>88% di errori in meno</strong>,
e i vettori centrati raggiungono un recall@10 di 0.982 con una singola richiesta. Con la centratura, una
ricerca a 10 risultati eguaglia già ciò che i vettori grezzi ottengono con una shortlist di 1.000 risultati.</p>
<p>Anche i punteggi restituiti dal servizio sono accurati. Una volta rimossa la costante offset dovuta alla centratura,
in genere sono entro 0.000011 dal punteggio di Lorentz esatto, <strong>circa dieci volte più piccoli</strong> del divario tipico tra il 10° e l'11°
risultato, quindi l'ordinamento rimane valido.</p>
<h2 id="Capacity" class="common-anchor-header">Capacità<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo scelto la build precision-first su un tipo di cluster performance-optimized, che scambia la densità dei dati per un recall e una latenza ottimali. I cluster
Zilliz Cloud sono dimensionati in <em>CU</em> (compute unit, l'unità di capacità del cluster del servizio). Su un
nuovo cluster Performance-optimized da 1 CU contenente solo la collection centrata, i 1,28 milioni di embedding hanno consumato il 34,2% della capacità del cluster.</p>
<p>Rimanendo entro l'80% di <em>watermark</em> (un margine di sicurezza che lascia spazio per la crescita e
il lavoro in background), si ottengono almeno 2,8 milioni di embedding per CU. Il
<a href="https://zilliz.com/pricing">calcolatore di prezzi</a> converte questo in un costo mensile per la tua
regione e la dimensione del corpus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Una CU rappresentata come una barra da 0 a 100%. Il grigio è l'overhead del cluster vuoto, il blu scuro i nostri 1,28 milioni di vettori, e l'azzurro lo spazio residuo prima del watermark dell'80% (linea arancione).</span>
  </span>
</p>
<p>I set di dati più grandi beneficeranno dell'ottimizzazione su larga scala, quindi considera questa una capacità minima prudenziale. Campi e indici aggiuntivi consumeranno anche una piccola quantità di capacità, quindi consigliamo sempre di implementare un cluster proof-of-concept per misurare la capacità reale per i tuoi requisiti.</p>
<h2 id="Latency" class="common-anchor-header">Latenza<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo eseguito il benchmark da un'istanza EC2 c7i.large (una piccola macchina virtuale AWS) in
<code translate="no">eu-west-1a</code>, la stessa regione AWS del cluster. Questo conta più di qualsiasi ottimizzazione. Solo
aprire una connessione richiede 1,48 ms in-region (mediana), contro 15,04 ms da un laptop nel
Regno Unito: <strong>dieci volte di più prima ancora che una ricerca venga eseguita</strong>. Dal laptop, ogni configurazione
misurava 16-17 ms e appariva identica.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Più corto è meglio. Dal laptop, solo l'apertura di una connessione richiede più tempo di qualsiasi ricerca misurabile, abbastanza da nascondere le differenze tra le configurazioni, quindi abbiamo eseguito il benchmark in-region.</span>
  </span>
</p>
<p>Abbiamo confrontato la Strategia A centrata con la Strategia B della
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>, che memorizza la direzione a 512 numeri più
l'altezza e il raggio come campi scalari, recupera i candidati con una ricerca del coseno e
li riordina in modo esatto. Il solo coseno trova solo 0.745 dei veri primi 10, perché ignora
quanto ogni elemento sia distante dal centro, ma 200 candidati contengono oltre 0.999 di essi,
quindi il re-rank recupera quasi tutti i veri primi 10.</p>
<p>Le cifre seguenti sono in-region: 500 prompt, primi 10, 3 ripetizioni, con le prime 50
query scartate come warm-up. Ogni collection usa la build precision-first e ogni
configurazione è stata eseguita nella stessa sessione. <em>p50</em> è la latenza mediana; <em>QPS</em> è query al
secondo, e <em>picco QPS</em> la throughput più alta che abbiamo misurato. Le mediane variavano da una
esecuzione all'altra, quindi abbiamo eseguito ogni configurazione quattro volte con una query alla volta: p50 è la
mediana di quelle quattro esecuzioni, mentre recall e picco QPS provengono dalla prima.</p>
<table>
<thead>
<tr><th>configurazione</th><th>recall@10</th><th>p50</th><th>picco QPS</th></tr>
</thead>
<tbody>
<tr><td>A centrata, level=10</td><td>0.977</td><td>3,75 ms</td><td>1.698</td></tr>
<tr><td>A centrata, level=5</td><td>0.888</td><td>3,26 ms</td><td>2.345</td></tr>
<tr><td>B, 200 candidati, level=1</td><td>0.995</td><td>4,37 ms</td><td>1.314</td></tr>
<tr><td>B, 1.000 candidati, level=1</td><td>0.999</td><td>6,61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>I due approcci scambiano recall e velocità. La A centrata a <code translate="no">level=10</code> raggiunge un recall@10 di
0.977 a 3,75 ms, con la throughput più alta tra tutte le configurazioni sopra 0.9 di recall,
ed è stata la più stabile: la sua mediana è variata solo tra 3,67 e 3,80 ms nelle quattro esecuzioni.
B con 200 candidati trova di più, 0.995, a 4,37 ms, ma in modo meno stabile: la sua mediana variava
da 3,80 a 5,19 ms, e la sua throughput massima è inferiore del 23%. Alzando il level di B a 10 la si porta a 0.999 per circa 0,9 ms in più alla
mediana; anche 1.000 candidati danno 0.999, per circa 2,2 ms in più. Il re-rank in sé è
economico: in-region, ha richiesto 0,15 ms su 200 candidati e 0,51 ms su 1.000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Re-rank all'interno di Zilliz Cloud</h3><p>Il re-rank della Strategia B può essere eseguito anche nel database, come function chain
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> contiene il codice). La tua applicazione
invia quindi una sola richiesta e riceve i primi 10 iperbolici, senza alcun codice di re-rank proprio.
Abbiamo testato le function chain su Milvus 3.0.1, quindi assicurati che la tua distribuzione Zilliz esegua
3.0.1 o versioni successive.</p>
<p>L'abbiamo misurata nella stessa sessione, sulla stessa collection, confrontandola con B con il re-rank
nell'applicazione, entrambe a <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>configurazione</th><th>recall@10</th><th>p50</th><th>picco QPS</th></tr>
</thead>
<tbody>
<tr><td>B, re-rank nell'applicazione, 200 candidati</td><td>0.999</td><td>5,27 ms</td><td>1.211</td></tr>
<tr><td>B, re-rank nel database, 200 candidati</td><td>0.999</td><td>4,70 ms</td><td>1.124</td></tr>
<tr><td>B, re-rank nell'applicazione, 1.000 candidati</td><td>0.999</td><td>8,05 ms</td><td>370</td></tr>
<tr><td>B, re-rank nel database, 1.000 candidati</td><td>oltre 0.999</td><td>6,47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Entrambi i modi restituiscono gli stessi risultati: gli stessi primi 10 per 499 query su 500 con 200
candidati, e 497 su 500 con 1.000. Con 200 candidati, i due sono vicini. Il re-rank nel
database aveva la mediana più bassa, 4,70 ms contro 5,27 ms, ma le mediane si sovrapponevano
da un'esecuzione all'altra (4,63-5,64 ms nel database, 4,67-6,10 ms nell'applicazione), e
la sua throughput massima era inferiore del 7%. Con 1.000 candidati, dove l'applicazione
dovrebbe altrimenti ricevere e riordinare 1.000 risultati per query, il re-rank nel database è stato
più veloce in ogni esecuzione (6,41-7,39 ms contro 7,67-8,89 ms), con 1,8 volte la throughput
massima.</p><p>Questo dipende dal livello, in un modo che non abbiamo ancora spiegato. A <code translate="no">level=1</code>, il re-rank nel
database è stato più lento in ogni esecuzione, di circa 1,1 ms alla mediana con 200 candidati e
1,6 ms con 1.000. All’interno del database, la latenza è stata minima a <code translate="no">level=5</code> con 200
candidati (4,11 ms) e massima lì con 1.000 (10,14 ms), in ogni esecuzione. Prova alcuni
livelli sul tuo cluster.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">A confronto con un indice coseno semplice<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quanto costa la ricerca iperbolica rispetto a una configurazione convenzionale? Abbiamo caricato 1,28
milioni di vettori immagine CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (a 512 dimensioni, cercati con coseno, stessa
build precision-first) sullo stesso cluster. Li abbiamo cronometrati nella stessa esecuzione della Strategia A centrata, usando
query testuali CLIP reali. La recall di ogni modello è misurata rispetto alla propria top 10 esatta.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Ogni linea segue un modello mentre il livello di ricerca sale (da sinistra a destra); l’altezza è la recall, e l’etichetta accanto a ogni punto è la sua latenza mediana. Le latenze coincidono a ogni livello, quindi una ricerca costa lo stesso per entrambi. La linea iperbolica parte più in basso e richiede il livello 10 per avvicinarsi a CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>level</th><th>iperbolico, A centrato</th><th>p50</th><th>CLIP, coseno</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0,682</td><td>3,42 ms</td><td>0,972</td><td>3,40 ms</td></tr>
<tr><td>5</td><td>0,888</td><td>3,57 ms</td><td>0,990</td><td>3,56 ms</td></tr>
<tr><td>10</td><td>0,977</td><td>4,01 ms</td><td>0,995</td><td>4,01 ms</td></tr>
</tbody>
</table>
<p>A parità di <code translate="no">level</code>, una ricerca costa lo stesso: un prodotto interno a 513 dimensioni non è
più lento di un coseno a 512 dimensioni. La differenza sta in quanto è difficile navigare tra i
vettori. CLIP raggiunge una recall@10 di 0,972 a <code translate="no">level=1</code>; i vettori iperbolici centrati
richiedono <code translate="no">level=10</code> per la stessa recall.</p>
<p>I vettori iperbolici non sono sempre i più difficili da navigare. Gli autori di HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> hanno indicizzato il loro modello testuale,
HyTE-FH, e una baseline piatta, EucBERT, con l’HNSW di Faiss, e riportano che i
vettori iperbolici con segno invertito sono stati trovati <em>più</em> affidabilmente (recall@10 0,906 contro 0,891)
e più rapidamente. Loro non centrano, e noi non abbiamo misurato la centratura sui loro vettori.
I loro modelli, dati e indici differiscono dai nostri, quindi i due risultati non sono in conflitto: quanto è facile
navigare tra i vettori dipende dal modello che li ha generati. Misura i tuoi.</p>
<h2 id="Takeaway" class="common-anchor-header">In sintesi<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>La centratura è essenziale anche sull’indice gestito.</strong> Senza, Zilliz Cloud perde
più di un vicino reale su sette; con essa, il servizio raggiunge una recall@10 di 0,982 in una singola richiesta,
senza re-rank, in circa 4 ms per ricerca.</li>
<li><strong>La capacità è prevedibile.</strong> Un cluster da 1 CU contiene almeno 2,8 milioni di questi
vettori a 513 dimensioni con un watermark all’80%.</li>
<li><strong>Quanto costa l’iperbolico.</strong> Rispetto a un indice coseno CLIP semplice sullo stesso cluster, ogni
ricerca a un dato livello costa lo stesso. Uguagliare la recall di CLIP costa 0,61 ms in più alla
mediana e una throughput di picco inferiore del 23% (comunque oltre 2.000 QPS sul piccolo cluster di test).</li>
</ul>
<p>Quale design distribuire dipende da ciò di cui hai più bisogno. Usa la build precision-first per
entrambi e centra i documenti per la Strategia A.</p>
<table>
<thead>
<tr><th>Obiettivo</th><th>Design</th><th>Impostazione</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>il più semplice; latenza più bassa e stabile; throughput più elevato</td><td>A, centrato</td><td><code translate="no">level=10</code></td><td>0,977</td></tr>
<tr><td>recall più alta</td><td>B, 200 candidati, re-rank nell’applicazione</td><td><code translate="no">level=10</code></td><td>0,999</td></tr>
<tr><td>recall più alta, nessun codice di re-rank nell’applicazione</td><td>B, 200 candidati, re-rank nel database</td><td><code translate="no">level=10</code>, Milvus 3.0.1 o successivo</td><td>0,999</td></tr>
</tbody>
</table>
<p>Shortlist e re-rank comprano circa 0,02 di recall in più a scapito di un po’ di latenza e throughput, e i
due punti in cui effettuare il re-rank restituiscono la stessa top 10 per 499 query su 500. Nota che l’impostazione <code translate="no">level</code> della ricerca è un parametro a livello di richiesta, quindi puoi sperimentare diversi livelli senza ricostruire l’indice.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Parte 4</a> si chiede se il ranking iperbolico valga la pena.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Articoli e codice chiamano questo numero <em>coordinata temporale</em>. Il modello di Lorentz
prende in prestito la sua matematica dalla relatività ristretta, dove una coordinata è il tempo e le altre
sono lo spazio; nulla qui riguarda il tempo. In questa serie il nome sopravvive solo nel
nome del campo <code translate="no">h_time</code>, nella Strategia B della parte 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
