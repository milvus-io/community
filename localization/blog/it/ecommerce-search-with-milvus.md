---
id: ecommerce-search-with-milvus.md
title: >-
  Come costruire un motore di ricerca e-commerce di livello produttivo con
  Milvus
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: >-
  Scopri come costruire un motore di ricerca e-commerce pronto per la produzione
  con Milvus utilizzando ricerca multimodale, filtraggio, riordinamento e
  aggregazione.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>L'e-commerce è uno dei casi d'uso più impegnativi per i motori di ricerca, poiché richiede un'ampia gamma di funzionalità. Da un lato ci sono gli acquirenti che si aspettano di trovare i prodotti giusti in una frazione di secondo, anche in un catalogo di milioni di articoli. Dall'altro ci sono i commercianti che vogliono aiutare gli acquirenti a trovare ciò di cui hanno bisogno, mettendo in evidenza anche i prodotti che desiderano promuovere. Decidere quali prodotti mostrare e in quale ordine significa valutare pertinenza, prezzo, valutazioni dei clienti e una serie di altre considerazioni commerciali.</p>
<p>Rispondere a queste esigenze su larga scala presenta quattro sfide fondamentali per i team di ricerca dell'e-commerce. Milvus le affronta combinando recupero, filtraggio, re-ranking e aggregazione in un unico motore.</p>
<table>
<thead>
<tr><th><strong>Sfida della ricerca nell'e-commerce</strong></th><th><strong>Come Milvus aiuta</strong></th></tr>
</thead>
<tbody>
<tr><td>Gli acquirenti spesso esprimono ciò che desiderano con poche parole chiave o una foto caricata.</td><td><strong>Il recupero multimodale</strong> consente agli acquirenti di cercare foto di prodotti tramite testo o immagine. Per le query testuali, la ricerca ibrida può anche abbinare le parole chiave nei titoli dei prodotti.</td></tr>
<tr><td>Spesso sono necessarie regole di filtraggio rigorose per escludere prodotti nella categoria sbagliata o con attributi errati.</td><td><strong>I filtri per attributi e testo</strong> possono limitare i risultati per categoria, applicare un limite di larghezza o richiedere una frase nella descrizione del prodotto.</td></tr>
<tr><td>Il ranking spesso coinvolge complesse regole commerciali che valutano la pertinenza insieme a prezzo, valutazioni dei clienti e data di inserimento.</td><td><strong>La Function Chain</strong> calcola i segnali commerciali e li passa a un modello di ranking insieme al punteggio di pertinenza.</td></tr>
<tr><td>Il numero di marche e i prezzi di partenza devono riflettere i filtri attuali dell'acquirente.</td><td><strong>L'aggregazione della ricerca</strong> raggruppa i candidati filtrati per marca e calcola il conteggio e il prezzo minimo per ciascun gruppo.</td></tr>
</tbody>
</table>
<p>Vediamo cosa succede quando un acquirente digita <em>scrivania compatta in noce scuro</em> nella casella di ricerca basata su Milvus del sito web di un rivenditore di mobili.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Ricerca di foto e titoli dei prodotti<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Consideriamo la <em>Timbermark Custom Walnut Studio Desk</em> (SKU 101) nel catalogo del negozio. Il suo titolo contiene <em>walnut</em> e <em>desk</em> ma dice poco su quanto sia scura la finitura. È qui che la foto del prodotto aiuta.</p>
<p>Un modello in stile CLIP mappa testo e immagini in uno spazio vettoriale condiviso, così gli acquirenti possono cercare nello stesso indice di foto di prodotti con una descrizione o un'immagine caricata.</p>
<p>Nel nostro esempio, codifichiamo le foto dei prodotti quando carichiamo il catalogo e il testo dell'acquirente al momento della ricerca. Milvus confronta il vettore della query con gli embedding delle foto e usa BM25 per cercare nei titoli dei prodotti.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Recupero di foto e titoli dei prodotti per una scrivania compatta in noce scuro</span>
  </span>
</p>
<p>BM25 e la similarità del coseno usano scale di punteggio diverse. La fusione dei ranghi reciproci (RRF) combina i risultati in base alla posizione di ciascun prodotto nelle due liste.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Filtraggio per Categoria, Attributi del Prodotto e Testo<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ricerca nell'e-commerce richiede spesso un filtraggio preciso per categoria di prodotto e attributi come dimensioni e materiale. Milvus supporta diversi modi per applicare questi filtri durante il recupero, a seconda di come le informazioni sul prodotto sono memorizzate nel catalogo.</p>
<table>
<thead>
<tr><th><strong>Filtro</strong></th><th><strong>Caso d'uso</strong></th><th><strong>Esempio</strong></th></tr>
</thead>
<tbody>
<tr><td>Scalare</td><td>Categorie e tag</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Specifiche del prodotto</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Parole chiave nelle descrizioni</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Frasi nelle descrizioni</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Supponiamo che l'acquirente abbia solo 120 cm di spazio per una scrivania. Con le dimensioni memorizzate in un campo JSON, un semplice filtro di intervallo sulla larghezza esclude qualsiasi cosa più larga.</p>
<p>Il materiale è un po' più complicato. Alcuni venditori lo specificano in un campo dedicato, mentre altri lo menzionano solo nella descrizione del prodotto.</p>
<p>Per un acquirente che cerca una <em>scrivania in legno massello</em>, un filtro per parole chiave potrebbe restituire una <em>scrivania laminata con gambe in legno massello</em>. La descrizione contiene tutte e tre le parole, ma <em>legno massello</em> descrive solo le gambe. Un filtro per frasi controlla anche l'ordine delle parole e la spaziatura, quindi esclude quell'inserzione in questo esempio.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Corrispondenza per parole chiave e frasi per scrivanie in legno massello</span>
  </span>
</p>
<p>Il parametro <code translate="no">slop</code> limita di quanto le parole possono spostarsi dalle loro posizioni in una corrispondenza esatta. Impostandolo a 2 consente anche descrizioni come <em>scrivania da home office in legno massello</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Riordinamento dei prodotti con segnali aziendali<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando due scrivanie corrispondono altrettanto bene alla query, quella più economica dovrebbe superare in classifica quella con recensioni migliori?</p><p>Supponiamo che il rivenditore abbia addestrato un modello XGBoost per gestire questo compromesso. Con Function Chain, Milvus prepara gli input ed esegue il modello sul server durante la ricerca.</p>
<p>Il modello utilizza cinque input, tra cui il punteggio di similarità semantica e la valutazione del cliente. Function Chain calcola i restanti tre a partire dai dati del catalogo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Cinque input per il modello di ri-rank XGBoost</span>
  </span>
</p>
<ul>
<li><strong>Popolarità</strong> combina clic e vendite negli ultimi 30 giorni, con un peso separato per ciascuno.</li>
<li><strong>Affinità di prezzo</strong> favorisce prezzi più bassi. Nella demo, questa caratteristica scende linearmente a 0,5 a $500 e rimane piatta al di sopra di tale prezzo.</li>
<li><strong>Novità</strong> assegna un punteggio più alto agli annunci più recenti.</li>
</ul>Le prime tre chiamate <code translate="no">.map()</code> calcolano queste feature. La chiamata finale passa tutti e cinque gli input a XGBoost e scrive la previsione del modello in <code translate="no">$score</code>.<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>Quando la classifica si basa sulla sola similarità semantica, la scrivania da $7,999 (SKU 101) arriva prima.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Classifiche delle scrivanie per similarità semantica e dopo il reranking XGBoost</span>
  </span>
</p>
<p>Una volta che XGBoost tiene conto di prezzo, valutazioni dei clienti e altri segnali commerciali, quella scrivania scende al sesto posto, e la scrivania da $155.90 (SKU 102) passa dal secondo al primo.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Come la Function Chain rende la logica di ranking più facile da mantenere</h3><p>Nel flusso di lavoro nativo Learning to Rank di Elasticsearch, la richiesta di ricerca fa riferimento al modello distribuito tramite ID. Per verificare come viene calcolata una feature come la popolarità, gli sviluppatori devono cercare il relativo template di query nella configurazione del modello.</p><p>Con Milvus, gli sviluppatori possono vedere come clic e vendite vengono combinati in un punteggio di popolarità e come questo punteggio viene passato a XGBoost, tutto all'interno della stessa Function Chain. Questo rende la logica di ranking più facile da comprendere e mantenere. Il ri-ranking di XGBoost con Function Chain è integrato in Milvus open-source.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Costruire Filtri per Marca con l'Aggregazione delle Ricerche<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nella pagina dei risultati per <em>scrivania compatta in noce scuro</em>, la barra laterale aiuta gli acquirenti a confrontare i marchi prima di restringere la ricerca. Ogni nome di marchio appare insieme a un conteggio di corrispondenze e a un prezzo di partenza.</p>
<p>L'elenco dei prodotti mostra le scrivanie con il ranking più alto, mentre i filtri per marchio riassumono un insieme più ampio di candidati. Per la barra laterale, eseguiamo una ricerca vettoriale separata sulle foto dei prodotti utilizzando gli stessi filtri di categoria e attributi. <code translate="no">SearchAggregation</code> raggruppa i candidati per marchio.</p>
<p>In questo esempio, <code translate="no">TopHits(size=2)</code> mantiene fino a due candidati per marchio.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Per Timbermark, il prezzo più basso dei due diventa il prezzo di partenza che gli acquirenti vedono nella barra laterale.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Filtri per marchio con conteggi di prodotti corrispondenti e prezzi di partenza</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Come Milvus Riduce la Latenza End-to-End della Ricerca<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In un'architettura di ricerca e-commerce tradizionale, l'applicazione spesso recupera molti più prodotti di quanti ne mostri. Ha bisogno dei dati su ciascun candidato per calcolare i conteggi dei facet e preparare gli input per un servizio di scoring separato. Con la crescita del pool di candidati, lo spostamento di questi dati tra i servizi assorbe una parte maggiore del budget di latenza.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Flusso di dati nella ricerca e-commerce con e senza ri-ranking e aggregazione lato server</span>
  </span>
</p>
<p>Eseguire recupero, filtraggio, ri-ranking e aggregazione all'interno di Milvus mantiene i risultati intermedi sul server ed elimina il viaggio di andata e ritorno verso un servizio di scoring separato.</p>
<p>Per i team e-commerce, il tempo risparmiato sul trasferimento dei dati lascia più spazio per migliorare la qualità della ricerca. Potrebbero usare quel tempo per valutare un insieme più ampio di prodotti o eseguire un modello di ranking più sofisticato rispettando lo stesso obiettivo di latenza.</p>
<h2 id="References" class="common-anchor-header">Riferimenti<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Demo Interattiva di Ri-ranking per E-Commerce</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Repository Sorgente della Demo</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Riferimento alla Catena di Funzioni</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Corrispondenza per parole chiave</a>, <a href="https://milvus.io/docs/phrase-match.md">Corrispondenza per frasi</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">Campi JSON</a>, <a href="https://milvus.io/docs/json-operators.md">Operatori JSON</a>, <a href="https://milvus.io/docs/json-indexing.md">Indicizzazione JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Riferimento all'aggregazione della ricerca</a></li>
</ul>
