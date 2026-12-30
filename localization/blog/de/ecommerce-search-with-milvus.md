---
id: ecommerce-search-with-milvus.md
title: So bauen Sie eine produktionsreife E-Commerce-Suchmaschine mit Milvus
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
  Erfahren Sie, wie Sie mit Milvus eine produktionsreife E-Commerce-Suchmaschine
  mithilfe von multimodaler Suche, Filterung, Reranking und Aggregation
  erstellen.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>E-Commerce ist einer der anspruchsvollsten Anwendungsfälle für Suchmaschinen und erfordert ein breites Spektrum an Fähigkeiten. Auf der einen Seite stehen Käufer, die erwarten, die richtigen Produkte in Sekundenbruchteilen zu finden – selbst in einem Katalog mit Millionen von Artikeln. Auf der anderen Seite stehen Händler, die Käufern helfen möchten, das Gesuchte zu finden, während sie gleichzeitig Produkte hervorheben wollen, die sie bewerben möchten. Die Entscheidung, welche Produkte in welcher Reihenfolge angezeigt werden, bedeutet eine Abwägung von Relevanz, Preis, Kundenbewertungen und einer Vielzahl weiterer geschäftlicher Überlegungen.</p>
<p>Diese Anforderungen in großem Maßstab zu erfüllen, stellt E-Commerce-Suchteams vor vier zentrale Herausforderungen. Milvus begegnet ihnen, indem Retrieval, Filterung, Neubewertung (Reranking) und Aggregation in einer einzigen Engine kombiniert werden.</p>
<table>
<thead>
<tr><th><strong>Herausforderung bei der E-Commerce-Suche</strong></th><th><strong>Wie Milvus hilft</strong></th></tr>
</thead>
<tbody>
<tr><td>Käufer drücken ihre Wünsche oft nur mit wenigen Schlüsselwörtern oder einem hochgeladenen Foto aus.</td><td><strong>Multimodales Retrieval</strong> ermöglicht es Käufern, Produktfotos mithilfe von Text oder eines Bildes zu durchsuchen. Bei Textabfragen kann die Hybridsuche auch Schlüsselwörter in Produkttiteln abgleichen.</td></tr>
<tr><td>Strenge Filterregeln sind oft erforderlich, um Produkte in der falschen Kategorie oder mit falschen Attributen auszuschließen.</td><td><strong>Attribut- und Textfilter</strong> können Ergebnisse nach Kategorie einschränken, eine Breitenbegrenzung durchsetzen oder eine Formulierung in der Produktbeschreibung voraussetzen.</td></tr>
<tr><td>Das Ranking umfasst oft komplexe Geschäftsregeln, die Relevanz neben Preis, Kundenbewertungen und Einstelldatum gewichten.</td><td><strong>Function Chain</strong> berechnet geschäftliche Signale und übergibt sie zusammen mit dem Relevanzwert an ein Ranking-Modell.</td></tr>
<tr><td>Markenanzahl und Startpreise müssen die aktuellen Filter des Käufers widerspiegeln.</td><td><strong>Suchaggregation</strong> gruppiert gefilterte Kandidaten nach Marke und berechnet die Anzahl sowie den Mindestpreis für jede Gruppe.</td></tr>
</tbody>
</table>
<p>Sehen wir uns an, was passiert, wenn ein Käufer <em>kompakter dunkler Nussbaum-Schreibtisch</em> in das auf Milvus basierende Suchfeld der Website eines Möbelhändlers eingibt.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Suche in Produktfotos und -titeln<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Betrachten wir den <em>Timbermark Custom Walnut Studio Desk</em> (SKU 101) im Katalog des Geschäfts. Sein Titel enthält <em>Walnut</em> und <em>Desk</em>, sagt aber wenig darüber aus, wie dunkel die Oberfläche ist. Hier hilft das Produktfoto.</p>
<p>Ein CLIP-basiertes Modell bildet Text und Bilder in einen gemeinsamen Vektorraum ab, sodass Käufer denselben Index der Produktfotos mit einer Beschreibung oder einem hochgeladenen Bild durchsuchen können.</p>
<p>In unserem Beispiel kodieren wir die Produktfotos beim Laden des Katalogs und den Text des Käufers zum Zeitpunkt der Suche. Milvus vergleicht den Abfragevektor mit den Foto-Embeddings und verwendet BM25, um Produkttitel zu durchsuchen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Produktfoto- und Titelabruf für einen kompakten dunklen Nussbaum-Schreibtisch</span>
  </span>
</p>
<p>BM25 und Kosinus-Ähnlichkeit verwenden unterschiedliche Bewertungsskalen. Reciprocal Rank Fusion (RRF) kombiniert die Ergebnisse basierend darauf, wo jedes Produkt in den beiden Listen rangiert.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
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
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Filtern nach Kategorie, Produktattributen und Text<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Suche im E-Commerce erfordert oft präzises Filtern nach Produktkategorie und Attributen wie Größe und Material. Milvus unterstützt verschiedene Möglichkeiten, diese Filter während des Abrufs anzuwenden, je nachdem, wie die Produktinformationen im Katalog gespeichert sind.</p>
<table>
<thead>
<tr><th><strong>Filter</strong></th><th><strong>Anwendungsfall</strong></th><th><strong>Beispiel</strong></th></tr>
</thead>
<tbody>
<tr><td>Skalar</td><td>Kategorien und Tags</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Produktspezifikationen</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Schlüsselwörter in Beschreibungen</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Phrasen in Beschreibungen</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Angenommen, der Käufer hat nur 120 cm Platz für einen Schreibtisch. Wenn die Maße in einem JSON-Feld gespeichert sind, schließt ein einfacher Bereichsfilter für die Breite alles aus, was breiter ist.</p>
<p>Beim Material ist es etwas kniffliger. Manche Verkäufer geben es in einem eigenen Feld an, andere erwähnen es nur in der Produktbeschreibung.</p>
<p>Für einen Käufer, der nach einem <em>solid wood desk</em> sucht, könnte ein Schlüsselwortfilter einen <em>laminate desk with solid wood legs</em> zurückgeben. Die Beschreibung enthält alle drei Wörter, aber <em>solid wood</em> beschreibt nur die Beine. Ein Phrasenfilter prüft auch die Wortreihenfolge und den Abstand, sodass er dieses Angebot in diesem Beispiel ausschließt.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Keyword- und Phrasenabgleich für Schreibtische aus Massivholz</span>
  </span>
</p>
<p>Der Parameter <code translate="no">slop</code> begrenzt, wie weit Wörter von ihrer Position in einer exakten Übereinstimmung abweichen dürfen. Mit dem Wert 2 sind auch Beschreibungen wie <em>solid wood home office desk</em> zulässig.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Reranking von Produkten mit Geschäftssignalen<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn zwei Schreibtische die Abfrage gleichermaßen gut treffen, sollte der günstigere dann vor dem mit besseren Bewertungen rangieren?</p>
<p>Angenommen, der Händler hat ein XGBoost-Modell trainiert, um diesen Kompromiss zu erzielen. Mit Function Chain bereitet Milvus die Eingaben vor und führt das Modell während der Suche auf dem Server aus.</p>
<p>Das Modell verwendet fünf Eingaben, darunter den semantischen Ähnlichkeitswert und die Kundenbewertung. Function Chain berechnet die übrigen drei aus den Katalogdaten.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Fünf Eingaben für das XGBoost-Reranking-Modell</span>
  </span>
</p>
<ul>
<li><strong>Beliebtheit</strong> kombiniert Klicks und Verkäufe der letzten 30 Tage, jeweils mit eigenem Gewicht.</li>
<li><strong>Preisaffinität</strong> begünstigt niedrigere Preise. In der Demo fällt dieses Merkmal linear auf 0,5 bei 500 $ ab und bleibt oberhalb dieses Preises konstant.</li>
<li><strong>Aktualität</strong> gibt neueren Angeboten eine höhere Bewertung.</li>
</ul>
<p>Die ersten drei <code translate="no">.map()</code>-Aufrufe berechnen diese Merkmale. Der letzte Aufruf übergibt alle fünf Eingaben an XGBoost und schreibt die Vorhersage des Modells in <code translate="no">$score</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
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
<p>Bei reiner Sortierung nach semantischer Ähnlichkeit steht der Schreibtisch für 7.999 $ (SKU 101) an erster Stelle.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Schreibtisch-Rankings nach semantischer Ähnlichkeit und nach XGBoost-Reranking</span>
  </span>
</p>
<p>Sobald XGBoost Preis, Kundenbewertungen und andere Geschäftssignale einbezieht, fällt dieser Schreibtisch auf den sechsten Platz, und der Schreibtisch für 155,90 $ (SKU 102) rückt vom zweiten auf den ersten Platz.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Wie Function Chain die Rankings-Logik leichter wartbar macht</h3><p>Im nativen Learning-to-Rank-Workflow von Elasticsearch referenziert die Suchanfrage das bereitgestellte Modell über seine ID. Um zu prüfen, wie ein Merkmal wie Beliebtheit berechnet wird, müssen Entwickler die Abfragevorlage in der Modellkonfiguration nachschlagen.</p>
<p>Mit Milvus können Entwickler sehen, wie Klicks und Verkäufe zu einem Beliebtheitswert kombiniert werden und wie dieser Wert an XGBoost übergeben wird – alles innerhalb derselben Function Chain. Das macht die Rankings-Logik leichter verständlich und wartbar. XGBoost-Reranking mit Function Chain ist in Open-Source-Milvus integriert.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Aufbau von Markenfiltern mit Suchaggregation<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Auf der Ergebnisseite für <em>kompakten dunklen Walnussschreibtisch</em> hilft die Seitenleiste den Käufern, Marken zu vergleichen, bevor sie ihre Suche eingrenzen. Jeder Markenname erscheint zusammen mit einer Trefferanzahl und einem Startpreis.</p>
<p>Die Produktliste zeigt die am höchsten eingestuften Schreibtische, während die Markenfilter einen breiteren Pool von Kandidaten zusammenfassen. Für die Seitenleiste führen wir eine separate Vektorsuche über die Produktfotos mit denselben Kategorie- und Attributfiltern durch. <code translate="no">SearchAggregation</code> gruppiert die Kandidaten nach Marke.</p>
<p>In diesem Beispiel behält <code translate="no">TopHits(size=2)</code> bis zu zwei Kandidaten pro Marke.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Für Timbermark wird der niedrigere der beiden Preise zum Startpreis, den die Käufer in der Seitenleiste sehen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Markenfilter mit passenden Produktzahlen und Startpreisen</span>
  </span>
</p><h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Wie Milvus die Ende-zu-Ende-Suchlatenz reduziert<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In einer traditionellen E-Commerce-Sucharchitektur ruft die Anwendung häufig weit mehr Produkte ab, als sie anzeigt. Sie benötigt Daten zu jedem Kandidaten, um Facettenzahlen zu berechnen und Eingaben für einen separaten Bewertungsdienst vorzubereiten. Mit wachsendem Kandidatenpool nimmt die Übertragung dieser Daten zwischen den Diensten einen größeren Teil des Latenzbudgets in Anspruch.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Datenfluss in der E-Commerce-Suche mit und ohne serverseitiges Re-Ranking und Aggregation</span>
  </span>
</p>
<p>Die Ausführung von Retrieval, Filterung, Re-Ranking und Aggregation innerhalb von Milvus hält Zwischenergebnisse auf dem Server und eliminiert den Hin- und Rückweg zu einem separaten Bewertungsdienst.</p>
<p>Für E-Commerce-Teams schafft die bei der Datenübertragung gesparte Zeit mehr Spielraum zur Verbesserung der Suchqualität. Sie könnten diese Zeit nutzen, um eine breitere Produktpalette zu bewerten oder ein anspruchsvolleres Ranking-Modell auszuführen, während sie dasselbe Latenzziel einhalten.</p>
<h2 id="References" class="common-anchor-header">Referenzen<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Interaktive Demo zum E-Commerce-Reranking</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Quellcode-Repository der Demo</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Function-Chain-Referenz</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Keyword-Übereinstimmung</a>, <a href="https://milvus.io/docs/phrase-match.md">Phrasenübereinstimmung</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSON-Felder</a>, <a href="https://milvus.io/docs/json-operators.md">JSON-Operatoren</a>, <a href="https://milvus.io/docs/json-indexing.md">JSON-Indizierung</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Referenz zur Suchaggregation</a></li>
</ul>
