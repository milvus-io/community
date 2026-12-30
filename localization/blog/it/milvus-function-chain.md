---
id: milvus-function-chain.md
title: >-
  Milvus Function Chain: Ricerca e Rerank con la Tua Logica di Business in
  un'unica Richiesta
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  La Function Chain di Milvus 3.0 esegue la logica di ri-ranking, dal
  decadimento della freschezza a un modello XGBoost, all'interno di una singola
  richiesta di ricerca.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Supponiamo che qualcuno cerchi “una scrivania in legno scuro per un piccolo ufficio”. La ricerca vettoriale restituisce diverse scrivanie le cui foto e descrizioni corrispondono alla query. Tuttavia, la corrispondenza più vicina potrebbe essere ben oltre il budget dell’acquirente, oppure avere recensioni negative sufficienti a farlo esitare.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Figura 2: Risultati della ricerca semantica per "Scrivania in legno scuro per un piccolo ufficio". La corrispondenza semantica più forte costa 7.999 $ e ha venduto 10 unità in 30 giorni.</span>
  </span>
</p>
<p>La corrispondenza semantica più vicina non è sempre il risultato migliore per l’azienda. Prezzo, vendite e valutazioni dei clienti influiscono tutti sulla scrivania che dovrebbe apparire per prima. Lo stesso problema si presenta in una knowledge base aziendale, dove la versione di un documento, l’ultimo aggiornamento e la fonte possono contare tanto quanto la rilevanza semantica.</p>
<p>Alcuni di questi requisiti appartengono a un filtro. Se l’acquirente imposta un prezzo massimo o una valutazione minima, puoi escludere i prodotti al di fuori di questi limiti. Il ranking è diverso: diversi articoli possono essere idonei e segnali come preferenza di prezzo, valutazioni e vendite determinano il loro ordine.</p>
<p>Gli sviluppatori hanno spesso gestito quel ranking nell’applicazione. Recuperano i candidati dal database vettoriale, calcolano le feature per ciascuno, chiamano un modello di ranking e riordinano i risultati. Se hai mai estratto da Milvus un top-K molto più ampio solo per riordinarlo in base alla valutazione o alla data di inserimento nel tuo codice, conosci il costo: trasferimento dati extra, un servizio aggiuntivo da mantenere e candidati che non entrano mai nel top-K. <strong>Milvus 3.0 introduce Function Chain, che porta il calcolo delle feature, la combinazione dei punteggi e il reranking dei modelli direttamente nella richiesta di ricerca.</strong> Puoi applicare il ranking aziendale durante la ricerca senza mantenere un flusso di ranking separato nella tua applicazione. Funziona insieme ai filtri nella stessa richiesta di ricerca: il filtro restringe i candidati e Function Chain decide il loro ordine.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Figura 3: Con Function Chain, Milvus recupera i candidati, calcola le feature aziendali, li valuta con XGBoost e restituisce i risultati riordinati, tutto in una sola richiesta.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Portare il reranking nel database<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando richiedi i primi tre risultati, i primi tre potrebbero essere A, B e C in base alla sola similarità semantica. Una volta considerati gli attributi del prodotto, i primi tre potrebbero essere E, C e A. Se l’applicazione riceve solo A, B e C, non ha mai la possibilità di valutare E.</p>
<p>Eseguire la logica di ranking all’interno del database consente di applicare questi segnali a un pool più ampio prima che venga ristretto ai risultati che l’applicazione riceve. Un articolo più adatto come E può quindi superare il taglio. L’applicazione ha anche meno candidati da trasferire e meno passaggi da coordinare.</p>
<p>Inizia con un esempio semplice: <strong>riordinare i candidati combinando la rilevanza semantica con la freschezza dell’articolo</strong>. Un timestamp grezzo di inserimento registra solo quando un articolo è stato inserito. Non si trova sulla stessa scala di un punteggio di similarità e non può esprimere quanto velocemente gli articoli più vecchi dovrebbero perdere peso. Quindi l’esempio usa <code translate="no">decay</code> per trasformare il timestamp di inserimento in un punteggio di <code translate="no">freshness</code> compreso tra 0 e 1, e poi usa <code translate="no">num_combine</code> per pesare la rilevanza semantica a 0.8 e la <code translate="no">freshness</code> a 0.2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>Le due chiamate <code translate="no">.map()</code> svolgono lavori diversi. La prima applica il decadimento esponenziale a <code translate="no">release_epoch</code> e memorizza il risultato in <code translate="no">freshness</code>. Con la scala impostata a 180 giorni, un articolo inserito 180 giorni fa ottiene un punteggio di freschezza di 0.5.</p>
<p>La seconda chiamata <code translate="no">.map()</code> legge il <code translate="no">$score</code> originale e la <code translate="no">freshness</code> appena calcolata, calcola la loro somma ponderata e la riscrive in <code translate="no">$score</code>. Poiché la catena viene eseguita nello stadio L0, Milvus riordina quindi i candidati in base al nuovo <code translate="no">$score</code> autonomamente.</p>
<p><code translate="no">freshness</code> esiste solo all’interno della catena, quindi non è necessario memorizzarla nella collection in anticipo. Per aggiungere un altro segnale di ranking, aggiungi un altro passaggio <code translate="no">.map()</code> e riutilizza le feature calcolate in precedenza nella catena.</p>
<p>Prima di impostare i pesi, controlla l’intervallo dei punteggi e la direzione di ranking dei risultati della ricerca vettoriale, soprattutto quando utilizzi <a href="https://milvus.io/docs/metric.md">metriche di distanza</a> diverse.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Cosa può calcolare Function Chain<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Oltre a <code translate="no">decay</code> e <code translate="no">num_combine</code>, Function Chain supporta anche l’arrotondamento e la valutazione basata su modelli:</p>
<table>
<thead>
<tr><th>Capacità</th><th>Come usarla</th><th>Fasi</th></tr>
</thead>
<tbody>
<tr><td>Combinare segnali numerici (<code translate="no">num_combine</code>)</td><td>Combina clic e vendite in un punteggio di popolarità, oppure assegna pesi diversi ai punteggi di rilevanza e qualità.</td><td>L0, L1, L2</td></tr>
<tr><td>Applicare decay (<code translate="no">decay</code>)</td><td>Converte preferenze di tempo, distanza o prezzo in punteggi continui. Più un risultato è lontano dal valore preferito, più basso è il suo punteggio.</td><td>L0, L1, L2</td></tr>
<tr><td>Arrotondare valori numerici (<code translate="no">round_decimal</code>)</td><td>Arrotonda i valori al numero di cifre decimali richiesto dal calcolo successivo.</td><td>L0, L1, L2</td></tr>
<tr><td>Valutare con XGBoost (<code translate="no">xgboost</code>)</td><td>Valuta i candidati con un modello XGBoost addestrato su più feature strutturate, catturando relazioni che i pesi fissi non possono esprimere facilmente.</td><td>L0</td></tr>
<tr><td>Riordinare il testo (<code translate="no">rerank_model</code>)</td><td>Usa un servizio di reranking supportato per valutare quanto il testo di ciascun candidato risponde alla query.</td><td>L2</td></tr>
</tbody>
</table>
<p>Decay è utile quando una preferenza cambia gradualmente. Nella ricerca di notizie, ad esempio, gli articoli più vecchi possono perdere peso passo dopo passo anziché subire un taglio netto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Figura 4: Il decadimento esponenziale trasforma l’età del prodotto in un punteggio di freschezza: 1.00 quando appena inserito, 0.50 a 180 giorni e 0.25 a 360 giorni.</span>
  </span>
</p>
<p>Lo stesso schema si applica ad altri campi numerici come distanza e prezzo. La regolazione del punto di riferimento, della scala di decay e del peso definisce diverse politiche di ranking. Una ricerca su record storici può concentrarsi su una data importante per l’utente, mentre una ricerca di notizie recenti può dare più peso alla freschezza.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">Dalle regole scritte a mano al reranking basato su modelli<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le regole scritte a mano sono spesso sufficienti quando hai pochi segnali con relazioni chiare. Quando il ranking coinvolge molte feature che interagiscono in modi non lineari, i pesi fissi faticano a catturare l’obiettivo aziendale reale.</p>
<p>Function Chain può eseguire un modello XGBoost addestrato, collegando il calcolo delle feature alla valutazione del modello. Nella ricerca e-commerce, puoi usare <code translate="no">num_combine</code> per derivare la popolarità da clic e vendite, usare <code translate="no">decay</code> per valutare preferenza di prezzo e freschezza, e passare queste feature insieme al punteggio semantico e alla valutazione a XGBoost per produrre un nuovo punteggio di ranking.</p>
<p>Puoi addestrare il modello XGBoost offline, esportarlo in formato UBJ, registrarlo in Milvus come risorsa file ed eseguire l’inferenza nello stadio L0. Il modello consuma direttamente le feature calcolate nella catena, quindi l’applicazione non deve riassemblare i dati dei candidati. <a href="https://milvus.io/docs/rerank-with-xgboost.md">Rerank con XGBoost</a> illustra i passaggi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Figura 5: Function Chain trasforma i campi del prodotto in feature (affinità di prezzo, freschezza e popolarità) e le passa, insieme al punteggio semantico e alla valutazione, a un modello XGBoost.</span>
  </span>
</p>
<p>Oltre a XGBoost, puoi usare <code translate="no">rerank_model</code> per chiamare un modello o servizio di reranking testuale supportato, come un cross-encoder, Voyage AI o Cohere. Questi modelli leggono insieme la query e il testo di ciascun candidato, quindi possono determinare con maggiore precisione quale passaggio risponde effettivamente alla domanda.</p>
<p>I due tipi di modello rispondono a esigenze diverse. XGBoost è più adatto a combinare feature aziendali strutturate, mentre i reranker testuali si concentrano su quanto il contenuto corrisponde alla query. Scegli le funzioni e i modelli che corrispondono al tuo obiettivo di ranking.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Scegliere quando eseguire il reranking: L0, L1 o L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Oltre a scegliere come valutare un candidato, Function Chain consente di scegliere quando valutarlo. Una ricerca Milvus viene eseguita in fasi: ogni QueryNode cerca nei suoi segmenti e combina i risultati, quindi il Proxy combina i risultati di tutti i QueryNode. Function Chain può agganciarsi a tre punti di questo flusso:</p>
<table>
<thead>
<tr><th>Fase</th><th>Dove viene eseguita</th><th>Come usarla</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>Su ogni segmento, prima che il QueryNode combini i risultati dei segmenti</td><td>Rivaluta i candidati in anticipo così che i segnali aziendali decidano quali sopravvivono, oppure valuta con XGBoost.</td></tr>
<tr><td>L1</td><td>Su ogni QueryNode, dopo che ha combinato i risultati dei suoi segmenti</td><td>Riordina o riduci i candidati localmente prima che vengano inviati a monte. Richiede Milvus 3.0.1 o successivo.</td></tr>
<tr><td>L2</td><td>Nel Proxy, dopo che i risultati di tutti i QueryNode sono stati combinati</td><td>Applica il ranking finale multi-segnale o chiama un modello di rerank esterno.</td></tr>
</tbody>
</table><p>L0 e L1 vengono eseguite prima che Milvus combini i risultati a livello globale, e Milvus riordina i candidati in base a <code translate="no">$score</code> dopo ciascuna di esse. Introdurre un punteggio di business in una fase precedente può quindi cambiare quali candidati raggiungono la Top-K finale. Pensa alla scrivania E: se prezzo e valutazione dovrebbero metterla tra le prime tre, quei segnali devono essere applicati mentre E è ancora nel pool.</p>
<p>L2 viene eseguita dopo che Milvus ha combinato i risultati. Affina la classifica sul pool di candidati combinati, che può essere più ampio della Top-K finale, ma non può recuperare i candidati scartati in una fase precedente. Per la maggior parte delle politiche di ranking, una singola catena L2 è sufficiente. Ricorri a L0 o L1 quando un segnale deve cambiare quali candidati sopravvivono.</p>
<p><strong>Per la regola di freschezza e il punteggio XGBoost nativo descritti sopra, Milvus esegue il calcolo sul server.</strong> L'applicazione invia una singola richiesta di ricerca con una Function Chain e riceve risultati riordinati. <strong>Se utilizzi un'API di reranking esterna, Milvus effettua quella chiamata per conto dell'applicazione.</strong> L'applicazione invia comunque una sola richiesta, ma la chiamata esterna aggiunge la propria latenza di rete e il costo di inferenza.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Figura 6: L'orchestrazione lato applicazione richiede un servizio di reranking separato e un viaggio di andata e ritorno aggiuntivo. Con Function Chain, l'app invia una richiesta di ricerca e Milvus restituisce risultati riordinati.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain o un ranker integrato?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se utilizzi già una funzione di rerank di Milvus, come Weighted, RRF, Decay, Boost o Model Ranker, continuerà a funzionare. Un ranker integrato è la scelta più semplice quando una strategia standard copre le tue esigenze. Function Chain è per quando il ranking supera un singolo passaggio:</p>
<ul>
<li><p>Vuoi combinare più segnali in sequenza, come freschezza, popolarità e punteggio semantico.</p></li>
<li><p>Vuoi un punteggio di business o un modello di rerank esterno dopo la fusione della <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">ricerca ibrida</a> (Milvus 3.0.3 o versioni successive).</p></li>
<li><p>Vuoi ricalcolare o ridurre i candidati in una fase iniziale, a L0 o L1, oppure valutarli con XGBoost.</p></li>
</ul>
<p>Si applicano alcune regole. Function Chain richiede Milvus 3.0 o versioni successive. In una normale richiesta di ricerca, non può essere combinata con un ranker integrato, un iteratore di ricerca o <code translate="no">order_by</code>. E a differenza del Decay Ranker, <code translate="no">fn.decay</code> restituisce solo il fattore di decadimento, quindi lo combini tu stesso con <code translate="no">$score</code> tramite <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Scegliere tra Function Chain e funzioni di rerank</a> mostra come convertire un ranker esistente.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Oltre la ricerca e-commerce<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain si applica ogni volta che segnali oltre la similarità semantica devono aiutare a ordinare i risultati. Nella ricerca di notizie e community, tempo di pubblicazione, qualità dei contenuti e popolarità aiutano a classificare i post.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Figura 7: Ricerca di notizie che classifica gli articoli per attualità, popolarità e corrispondenza con gli interessi del lettore.</span>
  </span>
</p>
<p>In una knowledge base aziendale, versione del documento, data di aggiornamento e credibilità della fonte possono contare tanto quanto la rilevanza semantica.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Figura 8: Ricerca nella knowledge base in cui due guide sono ugualmente pertinenti e la versione più recente dovrebbe classificarsi al primo posto.</span>
  </span>
</p>
<p>Per il recupero di strumenti per gli agenti, il ranking può ponderare quando ogni strumento è applicabile, il suo tasso di successo storico e il suo costo di chiamata. Per il recupero dalla memoria, contano di più quanto è recente un record e quanto è strettamente correlato al compito corrente. In tutti questi scenari, il recupero fornisce i candidati, mentre le caratteristiche di business e i modelli decidono l'ordine finale.</p>
<p>Puoi confrontare il ranking puramente semantico con il reranking basato su segnali direttamente nella demo di ricerca e-commerce: <a href="https://demos.milvus.io/function-chain-rerank/">prova la demo di Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Conclusione<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ricerca semantica trova ciò che è rilevante. Function Chain ti consente di decidere cosa viene prima, utilizzando i segnali che la tua azienda già traccia, all'interno della stessa richiesta di ricerca. Inizia con una regola semplice come la freschezza, passa a XGBoost quando i segnali si moltiplicano e scegli la fase in base al fatto che un segnale debba decidere quali candidati sopravvivono o solo come vengono ordinati i risultati finali.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Prova Function Chain sulla tua ricerca<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Prova la demo di Function Chain</a> per vedere come i segnali di business cambiano la classifica.</p></li>
<li><p>Segui la guida <a href="https://milvus.io/docs/get-started-with-function-chain.md">Inizia con Function Chain</a> per creare la tua prima catena e consulta il <a href="https://milvus.io/docs/function-chain-reference.md">Riferimento di Function Chain</a> per ogni operatore e regola di fase.</p></li>
<li><p>Unisciti alla <a href="https://milvus.io/slack">community Slack di Milvus</a> per condividere la tua configurazione di ranking e fare domande.</p></li>
<li><p><a href="https://milvus.io/office-hours">Prenota una sessione gratuita di Milvus Office Hours</a> per esaminare i tuoi requisiti di ranking con i nostri ingegneri.</p></li>
</ul>
