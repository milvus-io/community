---
id: ecommerce-search-with-milvus.md
title: >-
  Cómo construir un motor de búsqueda de comercio electrónico de nivel de
  producción con Milvus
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
  Aprende a construir un motor de búsqueda de comercio electrónico listo para
  producción con Milvus utilizando búsqueda multimodal, filtrado, reordenamiento
  y agregación.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>El comercio electrónico es uno de los casos de uso más exigentes para los motores de búsqueda, ya que requiere una amplia gama de capacidades. Por un lado, los compradores esperan encontrar los productos adecuados en una fracción de segundo, incluso en un catálogo de millones de artículos. Por otro lado, los comerciantes quieren ayudar a los compradores a encontrar lo que necesitan y, al mismo tiempo, mostrar los productos que desean promocionar. Decidir qué productos mostrar y en qué orden implica sopesar la relevancia, el precio, las valoraciones de los clientes y una serie de otras consideraciones comerciales.</p>
<p>Atender estas demandas a gran escala presenta cuatro desafíos clave para los equipos de búsqueda de comercio electrónico. Milvus los aborda combinando recuperación, filtrado, reordenamiento y agregación en un solo motor.</p>
<table>
<thead>
<tr><th><strong>Desafío de búsqueda de comercio electrónico</strong></th><th><strong>Cómo ayuda Milvus</strong></th></tr>
</thead>
<tbody>
<tr><td>Los compradores suelen expresar lo que quieren con solo unas pocas palabras clave o una foto subida.</td><td><strong>La recuperación multimodal</strong> permite a los compradores buscar fotos de productos mediante texto o una imagen. Para las consultas de texto, la búsqueda híbrida también puede coincidir con palabras clave del título de los productos.</td></tr>
<tr><td>A menudo se necesitan reglas de filtrado estrictas para excluir productos de la categoría incorrecta o con atributos incorrectos.</td><td><strong>Los filtros de atributos y de texto</strong> pueden restringir los resultados por categoría, imponer un límite de ancho o exigir una frase en la descripción del producto.</td></tr>
<tr><td>La clasificación suele implicar reglas de negocio complejas que sopesan la relevancia junto con el precio, las valoraciones de los clientes y la fecha de publicación.</td><td><strong>Function Chain</strong> calcula las señales comerciales y las pasa a un modelo de clasificación junto con la puntuación de relevancia.</td></tr>
<tr><td>Las cifras de marcas y los precios iniciales deben reflejar los filtros actuales del comprador.</td><td><strong>La agregación de búsqueda</strong> agrupa los candidatos filtrados por marca y calcula la cantidad y el precio mínimo de cada grupo.</td></tr>
</tbody>
</table>
<p>Veamos qué sucede cuando un comprador escribe <em>escritorio compacto de nogal oscuro</em> en el cuadro de búsqueda impulsado por Milvus en el sitio web de un minorista de muebles.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Búsqueda de fotos y títulos de productos<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Consideremos el <em>Escritorio de estudio de nogal personalizado Timbermark</em> (SKU 101) en el catálogo de la tienda. Su título contiene <em>nogal</em> y <em>escritorio</em>, pero dice poco sobre lo oscuro del acabado. Ahí es donde ayuda la foto del producto.</p>
<p>Un modelo de tipo CLIP asigna el texto y las imágenes a un espacio vectorial compartido, de modo que los compradores pueden buscar en el mismo índice de fotos de productos con una descripción o una imagen subida.</p>
<p>En nuestro ejemplo, codificamos las fotos de los productos al cargar el catálogo y el texto del comprador en el momento de la búsqueda. Milvus compara el vector de consulta con los embeddings de las fotos y utiliza BM25 para buscar en los títulos de los productos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Recuperación de fotos de producto y títulos para un escritorio compacto de nogal oscuro</span>
  </span>
</p>
<p>BM25 y la similitud del coseno utilizan escalas de puntuación diferentes. La fusión de rangos recíprocos (RRF) combina los resultados según la posición de cada producto en las dos listas.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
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
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Filtrado por categoría, atributos del producto y texto<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La búsqueda en el comercio electrónico a menudo requiere un filtrado preciso por categoría de producto y atributos como tamaño y material. Milvus admite varias formas de aplicar estos filtros durante la recuperación, según cómo se almacene la información del producto en el catálogo.</p>
<table>
<thead>
<tr><th><strong>Filtro</strong></th><th><strong>Caso de uso</strong></th><th><strong>Ejemplo</strong></th></tr>
</thead>
<tbody>
<tr><td>Escalar</td><td>Categorías y etiquetas</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Especificaciones del producto</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Palabras clave en descripciones</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Frases en descripciones</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Supongamos que el comprador solo tiene 120 cm de espacio para un escritorio. Con las dimensiones almacenadas en un campo JSON, un simple filtro de rango sobre el ancho descarta cualquier opción más ancha.</p>
<p>El material es un poco más complicado. Algunos vendedores lo especifican en un campo dedicado, mientras que otros solo lo mencionan en la descripción del producto.</p>
<p>Para un comprador que busca un <em>escritorio de madera maciza</em>, un filtro por palabras clave podría devolver un <em>escritorio laminado con patas de madera maciza</em>. La descripción contiene las tres palabras, pero <em>madera maciza</em> describe solo las patas. Un filtro por frase también comprueba el orden y los espacios entre palabras, por lo que descarta ese anuncio en este ejemplo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Coincidencia de palabras clave y frases para escritorios de madera maciza</span>
  </span>
</p>
<p>El parámetro <code translate="no">slop</code> limita cuánto pueden desplazarse las palabras de sus posiciones en una coincidencia exacta. Al establecerlo en 2 también se permiten descripciones como <em>escritorio de oficina en casa de madera maciza</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Reordenamiento de productos con señales de negocio<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Cuando dos escritorios coinciden igualmente bien con la consulta, ¿debería el más barato superar al que tiene mejores reseñas?</p>
<p>Supongamos que el minorista ha entrenado un modelo XGBoost para tomar esa decisión. Con Function Chain, Milvus prepara las entradas y ejecuta el modelo en el servidor durante la búsqueda.</p>
<p>El modelo utiliza cinco entradas, incluidos la puntuación de similitud semántica y la calificación del cliente. Function Chain calcula las tres restantes a partir de los datos del catálogo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Cinco entradas para el modelo de reordenamiento XGBoost</span>
  </span>
</p>
<ul>
<li><strong>Popularidad</strong> combina clics y ventas de los últimos 30 días, con un peso separado para cada uno.</li>
<li><strong>Afinidad de precio</strong> favorece precios más bajos. En la demo, esta característica cae linealmente a 0.5 en $500 y se mantiene plana por encima de ese precio.</li>
<li><strong>Novedad</strong> otorga una puntuación más alta a los listados más recientes.</li>
</ul>
<p>Las primeras tres llamadas a <code translate="no">.map()</code> calculan estas características. La llamada final pasa las cinco entradas a XGBoost y escribe la predicción del modelo en <code translate="no">$score</code>.</p>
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
<p>Cuando se ordena únicamente por similitud semántica, el escritorio de $7,999 (SKU 101) queda primero.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Ranking de escritorios por similitud semántica y después del reordenamiento con XGBoost</span>
  </span>
</p>
<p>Una vez que XGBoost tiene en cuenta el precio, las calificaciones de los clientes y otras señales de negocio, ese escritorio baja al sexto lugar, y el escritorio de $155.90 (SKU 102) pasa del segundo al primero.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Cómo Function Chain Facilita el Mantenimiento de la Lógica de Clasificación</h3><p>En el flujo de trabajo nativo de Learning to Rank de Elasticsearch, la solicitud de búsqueda hace referencia al modelo desplegado por su ID. Para verificar cómo se calcula una característica como la popularidad, los desarrolladores deben buscar su plantilla de consulta en la configuración del modelo.</p>
<p>Con Milvus, los desarrolladores pueden ver cómo los clics y las ventas se combinan en una puntuación de popularidad y cómo esa puntuación se pasa a XGBoost, todo dentro de la misma Function Chain. Esto hace que la lógica de clasificación sea más fácil de entender y mantener. El reordenamiento con XGBoost mediante Function Chain está integrado en Milvus de código abierto.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Construcción de filtros de marca con agregación de búsqueda<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En la página de resultados para <em>escritorio compacto de nogal oscuro</em>, la barra lateral ayuda a los compradores a comparar marcas antes de acotar su búsqueda. Cada nombre de marca aparece junto con un recuento de coincidencias y un precio inicial.</p>
<p>La lista de productos muestra los escritorios mejor clasificados, mientras que los filtros de marca resumen un grupo más amplio de candidatos. Para la barra lateral, ejecutamos una búsqueda vectorial independiente sobre las fotos de los productos utilizando los mismos filtros de categoría y atributos. <code translate="no">SearchAggregation</code> agrupa los candidatos por marca.</p>
<p>En este ejemplo, <code translate="no">TopHits(size=2)</code> conserva hasta dos candidatos por marca.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Para Timbermark, el menor de los dos precios se convierte en el precio inicial que ven los compradores en la barra lateral.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Filtros de marca con recuentos de productos coincidentes y precios iniciales</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Cómo reduce Milvus la latencia de búsqueda de extremo a extremo<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En una arquitectura de búsqueda de comercio electrónico tradicional, la aplicación suele obtener muchos más productos de los que muestra. Necesita datos de cada candidato para calcular los recuentos de facetas y preparar las entradas para un servicio de puntuación independiente. A medida que crece el grupo de candidatos, mover esos datos entre servicios consume una mayor parte del presupuesto de latencia.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Flujo de datos en la búsqueda de comercio electrónico con y sin reordenamiento y agregación en el servidor</span>
  </span>
</p>
<p>Ejecutar la recuperación, el filtrado, el reordenamiento y la agregación dentro de Milvus mantiene los resultados intermedios en el servidor y elimina el viaje de ida y vuelta a un servicio de puntuación independiente.</p>
<p>Para los equipos de comercio electrónico, el tiempo ahorrado en la transferencia de datos deja más margen para mejorar la calidad de la búsqueda. Podrían usar ese tiempo para evaluar un conjunto más amplio de productos o ejecutar un modelo de clasificación más sofisticado mientras cumplen el mismo objetivo de latencia.</p>
<h2 id="References" class="common-anchor-header">Referencias<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Demo interactiva de reordenamiento para comercio electrónico</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Repositorio de código fuente de la demo</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Referencia de Function Chain</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Coincidencia de palabras clave</a>, <a href="https://milvus.io/docs/phrase-match.md">Coincidencia de frases</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">Campos JSON</a>, <a href="https://milvus.io/docs/json-operators.md">Operadores JSON</a>, <a href="https://milvus.io/docs/json-indexing.md">Indexación JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Referencia de agregación de búsqueda</a></li>
</ul>
