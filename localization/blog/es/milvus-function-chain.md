---
id: milvus-function-chain.md
title: >-
  Cadena de Funciones de Milvus: Búsqueda y Reordenamiento con su Lógica de
  Negocio en una Sola Solicitud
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
  Milvus 3.0 Function Chain ejecuta la lógica de reranking, desde la degradación
  por novedad hasta un modelo XGBoost, dentro de una única solicitud de
  búsqueda.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Supongamos que alguien busca “un escritorio de madera oscura para una oficina pequeña”. La búsqueda vectorial devuelve varios escritorios cuyas fotos y descripciones coinciden con la consulta. Sin embargo, la coincidencia más cercana podría estar muy por fuera del presupuesto del comprador, o tener suficientes reseñas negativas como para hacerlo dudar.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Figura 2: Resultados de la búsqueda semántica para "Escritorio de madera oscura para una oficina pequeña". La coincidencia semántica más fuerte cuesta $7,999 y vendió 10 unidades en 30 días.</span>
  </span>
</p>
<p>La coincidencia semántica más cercana no siempre es el mejor resultado para el negocio. El precio, las ventas y las calificaciones de los clientes afectan qué escritorio debería aparecer primero. El mismo problema se presenta en una base de conocimiento empresarial, donde la versión de un documento, su última actualización y su fuente pueden importar tanto como la relevancia semántica.</p>
<p>Algunos de estos requisitos pertenecen a un filtro. Si el comprador fija un precio máximo o una calificación mínima, puedes excluir productos fuera de esos límites. La clasificación es diferente: varios artículos pueden ser elegibles, y señales como la preferencia de precio, las calificaciones y las ventas deciden su orden.</p>
<p>Los desarrolladores han manejado a menudo esa clasificación en la aplicación. Recuperan candidatos de la base de datos vectorial, calculan características para cada uno, llaman a un modelo de clasificación y reordenan los resultados. Si alguna vez has extraído un top-K mucho más grande de Milvus solo para reordenarlo por calificación o fecha de publicación en tu propio código, conoces el costo: transferencia de datos adicional, un servicio extra que mantener y candidatos que nunca llegan al top-K. <strong>Milvus 3.0 presenta Function Chain, que incorpora el cálculo de características, la combinación de puntuaciones y el reordenamiento mediante modelos dentro de la propia solicitud de búsqueda.</strong> Puedes aplicar la clasificación de negocio durante la búsqueda sin mantener un flujo de trabajo de reordenamiento separado en tu aplicación. Funciona junto con los filtros en la misma solicitud de búsqueda: el filtro reduce los candidatos y Function Chain decide su orden.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Figura 3: Con Function Chain, Milvus recupera los candidatos, calcula las características de negocio, los puntúa con XGBoost y devuelve los resultados reordenados, todo en una sola solicitud.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Trasladar el reordenamiento a la base de datos<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Cuando solicitas los tres mejores resultados, los tres primeros podrían ser A, B y C solo por similitud semántica. Una vez que se consideran los atributos del producto, los tres mejores podrían ser E, C y A. Si la aplicación recibe solo A, B y C, nunca tiene la oportunidad de puntuar a E.</p>
<p>Ejecutar la lógica de clasificación dentro de la base de datos te permite aplicar esas señales a un grupo más grande antes de reducirlo a los resultados que recibe la aplicación. Un artículo con mejor ajuste, como E, puede entonces entrar en la selección. La aplicación también tiene menos candidatos que transferir y menos pasos que coordinar.</p>
<p>Comencemos con un ejemplo sencillo: <strong>reordenar candidatos combinando la relevancia semántica con la novedad del artículo</strong>. Una marca de tiempo de publicación en bruto solo registra cuándo se publicó un artículo. No se encuentra en la misma escala que una puntuación de similitud y no puede expresar con qué rapidez los artículos más antiguos deberían perder peso. Por eso el ejemplo usa <code translate="no">decay</code> para convertir la marca de tiempo de publicación en una puntuación de <code translate="no">freshness</code> entre 0 y 1, y luego usa <code translate="no">num_combine</code> para ponderar la relevancia semántica en 0.8 y la <code translate="no">freshness</code> en 0.2.</p>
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
<p>Las dos llamadas a <code translate="no">.map()</code> hacen trabajos diferentes. La primera aplica la descomposición exponencial a <code translate="no">release_epoch</code> y almacena el resultado en <code translate="no">freshness</code>. Con la escala fijada en 180 días, un artículo publicado hace 180 días obtiene una puntuación de novedad de 0.5.</p>
<p>La segunda llamada a <code translate="no">.map()</code> lee el <code translate="no">$score</code> original y la <code translate="no">freshness</code> recién calculada, toma su suma ponderada y la escribe de vuelta en <code translate="no">$score</code>. Debido a que la cadena se ejecuta en la etapa L0, Milvus vuelve a ordenar los candidatos por el nuevo <code translate="no">$score</code> por su cuenta.</p>
<p><code translate="no">freshness</code> existe solo dentro de la cadena, por lo que no necesitas almacenarla en la colección de antemano. Para añadir otra señal de clasificación, agrega otro paso de <code translate="no">.map()</code> y reutiliza las características calculadas antes en la cadena.</p>
<p>Antes de fijar los pesos, revisa el rango de puntuación y la dirección de clasificación de tus resultados de búsqueda vectorial, especialmente cuando uses diferentes <a href="https://milvus.io/docs/metric.md">métricas de distancia</a>.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Qué puede calcular Function Chain<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Además de <code translate="no">decay</code> y <code translate="no">num_combine</code>, Function Chain también admite el redondeo y la puntuación basada en modelos:</p>
<table>
<thead>
<tr><th>Capacidad</th><th>Cómo usarla</th><th>Etapas</th></tr>
</thead>
<tbody>
<tr><td>Combinar señales numéricas (<code translate="no">num_combine</code>)</td><td>Combinar clics y ventas en una puntuación de popularidad, o asignar diferentes pesos a las puntuaciones de relevancia y calidad.</td><td>L0, L1, L2</td></tr>
<tr><td>Aplicar descomposición (<code translate="no">decay</code>)</td><td>Convertir preferencias de tiempo, distancia o precio en puntuaciones continuas. Cuanto más lejos esté un resultado del valor preferido, menor será su puntuación.</td><td>L0, L1, L2</td></tr>
<tr><td>Redondear valores numéricos (<code translate="no">round_decimal</code>)</td><td>Redondear valores al número de decimales que necesite el siguiente cálculo.</td><td>L0, L1, L2</td></tr>
<tr><td>Puntuar con XGBoost (<code translate="no">xgboost</code>)</td><td>Puntuar candidatos con un modelo XGBoost entrenado sobre múltiples características estructuradas, capturando relaciones que los pesos fijos no pueden expresar fácilmente.</td><td>L0</td></tr>
<tr><td>Reordenar texto (<code translate="no">rerank_model</code>)</td><td>Usar un servicio de reordenamiento compatible para evaluar qué tan bien el texto de cada candidato responde a la consulta.</td><td>L2</td></tr>
</tbody>
</table>
<p>La descomposición es útil cuando una preferencia cambia gradualmente. En la búsqueda de noticias, por ejemplo, los artículos más antiguos pueden perder peso paso a paso en lugar de alcanzar un corte abrupto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Figura 4: La descomposición exponencial convierte la antigüedad del producto en una puntuación de novedad: 1.00 cuando se publica recientemente, 0.50 a los 180 días y 0.25 a los 360 días.</span>
  </span>
</p>
<p>El mismo patrón se aplica a otros campos numéricos como la distancia y el precio. Ajustar el punto de referencia, la escala de descomposición y el peso da forma a diferentes políticas de clasificación. Una búsqueda en registros históricos puede centrarse en una fecha que le interese al usuario, mientras que una búsqueda de noticias recientes puede dar más peso a la novedad.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">De reglas escritas a mano al reordenamiento basado en modelos<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Las reglas escritas a mano suelen ser suficientes cuando tienes pocas señales con relaciones claras. Una vez que la clasificación involucra muchas características que interactúan de maneras no lineales, los pesos fijos tienen dificultades para capturar el objetivo de negocio real.</p>
<p>Function Chain puede ejecutar un modelo XGBoost entrenado, conectando el cálculo de características con la puntuación del modelo. En la búsqueda de comercio electrónico, puedes usar <code translate="no">num_combine</code> para derivar la popularidad a partir de clics y ventas, usar <code translate="no">decay</code> para puntuar la preferencia de precio y la novedad, y pasar esas características junto con la puntuación semántica y la calificación a XGBoost para producir una nueva puntuación de clasificación.</p>
<p>Puedes entrenar el modelo XGBoost fuera de línea, exportarlo en formato UBJ, registrarlo en Milvus como un recurso de archivo y ejecutar la inferencia en la etapa L0. El modelo consume directamente las características calculadas en la cadena, por lo que la aplicación no necesita volver a ensamblar los datos de los candidatos. <a href="https://milvus.io/docs/rerank-with-xgboost.md">Reordenar con XGBoost</a> repasa los pasos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Figura 5: Function Chain convierte los campos del producto en características (afinidad de precio, novedad y popularidad) y las pasa, junto con la puntuación semántica y la calificación, a un modelo XGBoost.</span>
  </span>
</p>
<p>Más allá de XGBoost, puedes usar <code translate="no">rerank_model</code> para llamar a un modelo o servicio de reordenamiento de texto compatible, como un codificador cruzado, Voyage AI o Cohere. Estos modelos leen la consulta y el texto de cada candidato juntos, por lo que pueden determinar con mayor precisión qué pasaje realmente responde la pregunta.</p>
<p>Los dos tipos de modelo abordan necesidades diferentes. XGBoost es más adecuado para combinar características de negocio estructuradas, mientras que los reordenadores de texto se centran en qué tan bien el contenido coincide con la consulta. Elige las funciones y los modelos que se ajusten a tu objetivo de clasificación.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Elegir cuándo se ejecuta el reordenamiento: L0, L1 o L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Además de elegir cómo puntuar a un candidato, Function Chain te permite elegir cuándo puntuarlo. Una búsqueda de Milvus se ejecuta en etapas: cada QueryNode busca en sus segmentos y combina sus resultados, luego el Proxy combina los resultados de todos los QueryNodes. Function Chain puede adjuntarse a tres puntos de ese flujo:</p>
<table>
<thead>
<tr><th>Etapa</th><th>Dónde se ejecuta</th><th>Úsala para</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>En cada segmento, antes de que el QueryNode combine los resultados de los segmentos</td><td>Reevaluar a los candidatos temprano para que las señales de negocio decidan cuáles sobreviven, o puntuar con XGBoost.</td></tr>
<tr><td>L1</td><td>En cada QueryNode, después de que combine los resultados de sus segmentos</td><td>Reordenar o recortar candidatos localmente antes de enviarlos río arriba. Requiere Milvus 3.0.1 o posterior.</td></tr>
<tr><td>L2</td><td>En el Proxy, después de que se combinen los resultados de todos los QueryNodes</td><td>Aplicar la clasificación final de múltiples señales o llamar a un modelo de reordenamiento externo.</td></tr>
</tbody>
</table><p>L0 y L1 se ejecutan antes de que Milvus combine los resultados a nivel global, y Milvus reordena los candidatos por <code translate="no">$score</code> después de cada una de ellas. Introducir una puntuación de negocio en una fase anterior puede, por tanto, cambiar qué candidatos llegan al Top-K final. Recuerde el escritorio E: si su precio y valoración deberían situarlo entre los tres primeros, esas señales deben aplicarse mientras E siga en el conjunto de candidatos.</p>
<p>L2 se ejecuta después de que Milvus haya combinado los resultados. Refina la clasificación sobre el conjunto combinado de candidatos, que puede ser mayor que el Top-K final, pero no puede recuperar candidatos descartados en una fase anterior. Para la mayoría de las políticas de clasificación, una única cadena L2 es suficiente. Recurra a L0 o L1 cuando una señal necesite cambiar qué candidatos sobreviven.</p>
<p><strong>Para la regla de frescura y la puntuación nativa con XGBoost descritas anteriormente, Milvus realiza el cálculo en el servidor.</strong> La aplicación envía una única solicitud de búsqueda con una Function Chain y recibe los resultados reordenados. <strong>Si utiliza una API de reranking externa, Milvus realiza esa llamada en nombre de la aplicación.</strong> La aplicación sigue enviando una sola solicitud, pero la llamada externa añade su propia latencia de red y coste de inferencia.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Figura 6: La orquestación en el lado de la aplicación necesita un servicio de reranking independiente y un viaje de ida y vuelta adicional. Con Function Chain, la aplicación envía una única solicitud de búsqueda y Milvus devuelve los resultados reordenados.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">¿Function Chain o un ranker integrado?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si ya utiliza una función de reranking de Milvus, como Weighted, RRF, Decay, Boost o Model Ranker, esta sigue funcionando. Un ranker integrado es la opción más sencilla cuando una estrategia estándar cubre sus necesidades. Function Chain es para cuando la clasificación supera un único paso:</p>
<ul>
<li><p>Quiere combinar varias señales en secuencia, como frescura, popularidad y la puntuación semántica.</p></li>
<li><p>Quiere puntuación de negocio o un modelo de reranking externo después de la fusión de la <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">búsqueda híbrida</a> (Milvus 3.0.3 o posterior).</p></li>
<li><p>Quiere volver a puntuar o recortar candidatos en una fase temprana, en L0 o L1, o puntuarlos con XGBoost.</p></li>
</ul>
<p>Se aplican algunas reglas. Function Chain requiere Milvus 3.0 o posterior. En una solicitud de búsqueda ordinaria, no se puede combinar con un ranker integrado, un iterador de búsqueda o <code translate="no">order_by</code>. Y a diferencia del Decay Ranker, <code translate="no">fn.decay</code> devuelve solo el factor de decadencia, por lo que usted lo combina con <code translate="no">$score</code> mediante <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Cómo elegir entre Function Chain y funciones de reranking</a> muestra cómo convertir un ranker existente.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Más allá de la búsqueda de comercio electrónico<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain se aplica siempre que señales más allá de la similitud semántica deban ayudar a ordenar los resultados. En la búsqueda de noticias y comunidades, la fecha de publicación, la calidad del contenido y la popularidad ayudan a clasificar las publicaciones.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Figura 7: Búsqueda de noticias que clasifica los artículos por actualidad, popularidad y coincidencia con los intereses del lector.</span>
  </span>
</p>
<p>En una base de conocimiento empresarial, la versión del documento, la fecha de actualización y la credibilidad de la fuente pueden importar tanto como la relevancia semántica.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Figura 8: Búsqueda en una base de conocimiento donde dos guías son igualmente relevantes, y la versión más reciente debería ocupar el primer lugar.</span>
  </span>
</p>
<p>Para la recuperación de herramientas de agentes, la clasificación puede ponderar cuándo se aplica cada herramienta, su tasa de éxito histórica y su coste de llamada. Para la recuperación de memoria, importan más la antigüedad de un registro y lo relacionado que esté con la tarea actual. En todos estos escenarios, la recuperación aporta los candidatos, mientras que las características y los modelos de negocio deciden el orden final.</p>
<p>Puede comparar la clasificación solo semántica con el reranking basado en señales directamente en la demo de búsqueda de comercio electrónico: <a href="https://demos.milvus.io/function-chain-rerank/">pruebe la demo de Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Conclusión<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La búsqueda semántica encuentra lo que es relevante. Function Chain le permite decidir qué va primero, utilizando las señales que su negocio ya rastrea, dentro de la misma solicitud de búsqueda. Empiece con una regla sencilla como la frescura, pase a XGBoost cuando las señales se multipliquen, y elija la fase según si una señal debe decidir qué candidatos sobreviven o solo cómo se ordenan los resultados finales.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Pruebe Function Chain en su propia búsqueda<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Pruebe la demo de Function Chain</a> para ver cómo las señales de negocio cambian la clasificación.</p></li>
<li><p>Siga la <a href="https://milvus.io/docs/get-started-with-function-chain.md">Guía de inicio con Function Chain</a> para crear su primera cadena, y consulte la <a href="https://milvus.io/docs/function-chain-reference.md">Referencia de Function Chain</a> para conocer todos los operadores y reglas de fase.</p></li>
<li><p>Únase a la <a href="https://milvus.io/slack">comunidad de Milvus en Slack</a> para compartir su configuración de clasificación y hacer preguntas.</p></li>
<li><p><a href="https://milvus.io/office-hours">Reserve una sesión gratuita de Milvus Office Hours</a> para revisar sus requisitos de clasificación con nuestros ingenieros.</p></li>
</ul>
