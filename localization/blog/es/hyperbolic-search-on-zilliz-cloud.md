---
id: hyperbolic-search-on-zilliz-cloud.md
title: Búsqueda hiperbólica en Zilliz Cloud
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
  Con un cambio de signo en el momento de la consulta y centrado en la ingesta,
  Zilliz Cloud busca embeddings hiperbólicos con un recall@10 de aproximadamente
  0.98 en unos 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Esta es la parte 3 de una serie de cuatro partes sobre incrustaciones hiperbólicas en la búsqueda vectorial: cómo buscarlas en Milvus y Zilliz Cloud con producto interno simple, y cuándo merece la pena usarlas. Esta entrada mide la recuperación, la capacidad y la latencia en Zilliz Cloud.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a> explica
por qué funciona el producto interno simple,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> lo ejecuta en Milvus, y
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">parte 4</a> compara un
modelo hiperbólico con CLIP.</em></p>
<p>Un breve repaso de la <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">parte 1</a>. Cada
incrustación hiperbólica son 513 números sobre una superficie con forma de cuenco, el <em>hiperboloide de Lorentz</em>.
El primer número es la <strong>altura</strong> del punto sobre el cuenco,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> que aumenta con su
<em>radio</em>, la distancia desde el centro:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>La curva es el cuenco visto de lado: al alejarse del centro en cualquier dirección (eje horizontal), la altura, el primer número, aumenta (eje vertical). El eje vertical comienza en 3.1, lo que exagera la curva; cada punto tiene al menos 3.16 de altura, por eso las alturas brutas rondan todas 3.2.</span>
  </span>
</p>
<p>La búsqueda hiperbólica funciona entonces en cualquier base de datos que ofrezca búsqueda por producto interno simple y sin normalizar. Si se invierte el signo de la altura de la consulta, los primeros resultados de la base de datos son exactamente los primeros resultados hiperbólicos. Si se resta la altura media del corpus a cada documento almacenado (<em>centrado</em>), los vectores se indexan bien, sin rerank. En Milvus autoalojado, esto permitió que HNSW alcanzara un recall@10 de 0.996
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>).</p>
<p>Esta entrada pregunta qué hacen los mismos vectores en un servicio gestionado: unas 1.28 millones
de imágenes de ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> incrustadas como vectores de 513 dimensiones por Hyper3-CLIP V1
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). ¿Cuánta
recuperación, cuánta capacidad y a qué velocidad?</p>
<p>En resumen: con el centrado, una sola búsqueda alcanza un recall@10 de aproximadamente 0.98 en unos 4 ms; una
lista corta y un rerank alcanzan 0.999 con un poco más de latencia; y un clúster de 1 CU alberga al
menos 2.8 millones de estos vectores.</p>
<h2 id="A-managed-index" class="common-anchor-header">Un índice gestionado<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En Zilliz Cloud no eliges un tipo de índice ni ajustas el <code translate="no">ef</code> de HNSW ni el <code translate="no">nprobe</code> de IVF. El
servicio elige y gestiona el índice por ti (<code translate="no">AUTOINDEX</code>), y expone un único <code translate="no">level</code>
de búsqueda del 1 al 10: los niveles más altos buscan con más esfuerzo, para obtener mejor recall a costa de algo de
latencia. También eliges un <em>nivel de construcción</em> al construir el índice, que intercambia capacidad de almacenamiento
por precisión
(<a href="https://docs.zilliz.com/docs/tune-index-build-level">Ajustar el nivel de construcción del índice</a>).</p>
<p>Usamos la construcción <a href="https://docs.zilliz.com/docs/tune-index-build-level">priorizando la precisión</a> (<code translate="no">build_level=2</code>) en un clúster dedicado <a href="https://docs.zilliz.com/docs/cu-types-explained">optimizado para rendimiento</a> en <code translate="no">aws-eu-west-1</code>. Siguiendo la Estrategia A de la <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>
(un vector de 513 números por imagen, buscado por producto interno), cargamos los vectores sin centrar y centrados
lado a lado y pedimos a cada uno sus 10 primeros resultados con <code translate="no">level=10</code>. También pedimos listas cortas
más amplias y comprobamos cuántos de los 10 primeros reales contenía cada lista corta, ya que una lista corta es
el punto de partida de un paso de reranking. Cada ± es un intervalo de confianza del 95%.</p>
<table>
<thead>
<tr><th></th><th>sin centrar</th><th>centrado</th><th>mejora</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>10 primeros reales encontrados en una lista corta de 50 resultados</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… en una lista corta de 200 resultados</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… en una lista corta de 1.000 resultados</td><td>0.980 ± 0.004</td><td>más de 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Más a la derecha hay una lista corta más grande (escala logarítmica); más arriba significa que contiene más de los 10 primeros reales. El centrado (azul) comienza cerca de la cima con una búsqueda simple de 10 resultados; el sin centrar (naranja) necesita una lista corta de 1.000 resultados y un rerank para acercarse.</span>
  </span>
</p>
<p>El centrado es tan importante en un índice gestionado como en Milvus autoalojado. Sin centrar, el servicio
pierde 0.147 de los 10 primeros reales; centrado, pierde 0.018. Eso es un <strong>88% menos de fallos</strong>,
y los vectores centrados alcanzan un recall@10 de 0.982 en una sola petición. Centrado, una
búsqueda de 10 resultados ya iguala lo que los vectores sin centrar consiguen con una lista corta de 1.000 resultados.</p>
<p>Las puntuaciones que devuelve el servicio también son precisas. Una vez eliminado el desplazamiento constante del centrado,
suelen estar dentro de 0.000011 de la puntuación exacta de Lorentz, <strong>unas diez veces menos</strong> que la diferencia típica entre los resultados 10.º y 11.º,
por lo que el orden se conserva.</p>
<h2 id="Capacity" class="common-anchor-header">Capacidad<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Elegimos la construcción priorizando la precisión en un tipo de clúster optimizado para rendimiento, que intercambia densidad de datos por un recall y una latencia óptimos. Los clústeres de
Zilliz Cloud se dimensionan en <em>CUs</em> (unidades de cómputo, la unidad de capacidad del clúster del servicio). En un
clúster nuevo de 1 CU optimizado para rendimiento que contenía solo la colección centrada, los 1.28 millones de
incrustaciones consumieron el 34.2% de la capacidad del clúster.</p>
<p>Manteniendo un <em>watermark</em> del 80% (un margen de seguridad que deja espacio para el crecimiento y el trabajo en
segundo plano), se obtienen al menos 2.8 millones de incrustaciones por CU. La
<a href="https://zilliz.com/pricing">calculadora de precios</a> convierte eso en un coste mensual para tu
región y tamaño del corpus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Una CU dibujada como una barra de 0 a 100%. El gris es la sobrecarga del clúster vacío, el azul oscuro nuestros 1.28 millones de vectores, y el azul pálido el margen restante antes del watermark del 80% (línea naranja).</span>
  </span>
</p>
<p>Los conjuntos de datos más grandes se beneficiarán de la optimización a escala, así que trátalo como una capacidad mínima conservadora. Los campos e índices adicionales también consumirán una pequeña cantidad de capacidad, por lo que siempre recomendamos desplegar un clúster de prueba de concepto para medir la capacidad real para tus requisitos.</p>
<h2 id="Latency" class="common-anchor-header">Latencia<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ejecutamos el benchmark desde una instancia EC2 c7i.large (una pequeña máquina virtual de AWS) en
<code translate="no">eu-west-1a</code>, la misma región de AWS que el clúster. Eso importa más que cualquier ajuste. Solo
abrir una conexión tarda 1.48 ms dentro de la región (mediana), frente a 15.04 ms desde un portátil en el
Reino Unido: <strong>diez veces más antes de que se ejecute búsqueda alguna</strong>. Desde el portátil, todas las configuraciones
midieron de 16 a 17 ms y parecían iguales.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Más corto es mejor. Desde el portátil, solo abrir una conexión tarda más que cualquier búsqueda que medimos, lo suficiente para ocultar las diferencias entre configuraciones, por eso hicimos el benchmark dentro de la región.</span>
  </span>
</p>
<p>Comparamos la Estrategia A centrada con la Estrategia B de la
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>, que almacena la dirección de 512 números más
la altura y el radio como campos escalares, obtiene candidatos con una búsqueda por coseno y
los reordena exactamente. El coseno por sí solo encuentra solo 0.745 de los 10 primeros reales, porque ignora
lo lejos que está cada elemento del centro, pero 200 candidatos contienen más de 0.999 de ellos, por lo que
el rerank recupera casi todos los 10 primeros reales.</p>
<p>Las cifras siguientes son dentro de la región: 500 consultas, top 10, 3 repeticiones, descartando las primeras 50
consultas como calentamiento. Cada colección usa la construcción priorizando la precisión, y todas las
configuraciones se ejecutaron en la misma sesión. <em>p50</em> es la latencia mediana; <em>QPS</em> son consultas por
segundo, y el <em>pico de QPS</em> es el mayor rendimiento que medimos. Las medianas variaron de una ejecución a
otra, así que ejecutamos cada configuración cuatro veces con una consulta a la vez: p50 es la mediana de esas
cuatro ejecuciones, y el recall y el pico de QPS provienen de la primera.</p>
<table>
<thead>
<tr><th>configuración</th><th>recall@10</th><th>p50</th><th>pico de QPS</th></tr>
</thead>
<tbody>
<tr><td>A centrado, level=10</td><td>0.977</td><td>3.75 ms</td><td>1.698</td></tr>
<tr><td>A centrado, level=5</td><td>0.888</td><td>3.26 ms</td><td>2.345</td></tr>
<tr><td>B, 200 candidatos, level=1</td><td>0.995</td><td>4.37 ms</td><td>1.314</td></tr>
<tr><td>B, 1.000 candidatos, level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>Los dos diseños intercambian recall por velocidad. La A centrada con <code translate="no">level=10</code> alcanza un recall@10 de
0.977 en 3.75 ms, con el mayor rendimiento de cualquier configuración por encima de 0.9 de recall, y
fue la más estable: su mediana se movió solo entre 3.67 y 3.80 ms en las cuatro ejecuciones.
B con 200 candidatos encuentra más, 0.995, en 4.37 ms, pero de forma menos estable: su mediana osciló
entre 3.80 y 5.19 ms, y su rendimiento máximo es un 23% menor. Subir el level de B a 10 lo eleva a 0.999 por unos 0.9 ms más en la
mediana; 1.000 candidatos también dan 0.999, por unos 2.2 ms más. El rerank en sí es
barato: dentro de la región, tardó 0.15 ms con 200 candidatos y 0.51 ms con 1.000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Rerank dentro de Zilliz Cloud</h3><p>El rerank de la Estrategia B también puede ejecutarse en la base de datos, como una cadena de funciones
(la <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> tiene el código). Tu aplicación
envía entonces una sola petición y recibe los 10 primeros hiperbólicos, sin código de rerank propio.
Probamos las cadenas de funciones en Milvus 3.0.1, así que asegúrate de que tu despliegue de Zilliz ejecute
3.0.1 o posterior.</p>
<p>Lo medimos en la misma sesión, sobre la misma colección, comparándolo con B con el rerank en la
aplicación, ambos con <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>configuración</th><th>recall@10</th><th>p50</th><th>pico de QPS</th></tr>
</thead>
<tbody>
<tr><td>B, rerank en la aplicación, 200 candidatos</td><td>0.999</td><td>5.27 ms</td><td>1.211</td></tr>
<tr><td>B, rerank en la base de datos, 200 candidatos</td><td>0.999</td><td>4.70 ms</td><td>1.124</td></tr>
<tr><td>B, rerank en la aplicación, 1.000 candidatos</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B, rerank en la base de datos, 1.000 candidatos</td><td>más de 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Ambos métodos devuelven los mismos resultados: los mismos 10 primeros en 499 de 500 consultas con 200
candidatos, y en 497 de 500 con 1.000. Con 200 candidatos, los dos están cerca. El rerank en
la base de datos tuvo la mediana más baja, 4.70 ms frente a 5.27 ms, pero las medianas se solaparon
de una ejecución a otra (4.63 a 5.64 ms en la base de datos, 4.67 a 6.10 ms en la aplicación), y
su rendimiento máximo fue un 7% menor. Con 1.000 candidatos, cuando la aplicación tendría que
recibir y reordenar 1.000 resultados por consulta, el rerank en la base de datos fue
más rápido en todas las ejecuciones (6.41 a 7.39 ms frente a 7.67 a 8.89 ms), con 1.8 veces el rendimiento
máximo.</p><p>Esto depende del nivel, de una manera que no hemos explicado. En <code translate="no">level=1</code>, el rerank en la base de datos fue más lento en cada ejecución, por aproximadamente 1.1 ms en la mediana con 200 candidatos y 1.6 ms con 1,000. Dentro de la base de datos, la latencia fue más baja en <code translate="no">level=5</code> con 200 candidatos (4.11 ms) y más alta allí con 1,000 (10.14 ms), en cada ejecución. Prueba algunos niveles en tu propio clúster.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">Contra un índice coseno plano<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>¿Qué cuesta la búsqueda hiperbólica en comparación con una configuración convencional? Cargamos 1.28 millones de vectores de imagen CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (de 512 dimensiones, buscados con coseno, misma construcción con prioridad de precisión) en el mismo clúster. Los cronometramos en la misma ejecución que la Estrategia A centrada, usando consultas de texto CLIP reales. El recall de cada modelo se mide contra su propio top 10 exacto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Cada línea sigue a un modelo a medida que el nivel de búsqueda aumenta (de izquierda a derecha); la altura es el recall, y la etiqueta junto a cada punto es su latencia mediana. Las latencias coinciden en cada nivel, por lo que una búsqueda cuesta lo mismo para ambos. La línea hiperbólica comienza más abajo y necesita el nivel 10 para acercarse a CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>nivel</th><th>hiperbólico, A centrada</th><th>p50</th><th>CLIP, coseno</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>Con el mismo <code translate="no">level</code>, una búsqueda cuesta lo mismo: un producto interno de 513 dimensiones no es más lento que un coseno de 512 dimensiones. La diferencia está en lo difíciles que son de navegar los vectores. CLIP alcanza un recall@10 de 0.972 en <code translate="no">level=1</code>; los vectores hiperbólicos centrados necesitan <code translate="no">level=10</code> para el mismo recall.</p>
<p>Los vectores hiperbólicos no siempre son los más difíciles de navegar. Los autores de HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> indexaron su modelo de texto, HyTE-FH, y una línea base plana, EucBERT, con HNSW de Faiss, y reportan que los vectores hiperbólicos con signo invertido se encuentran <em>de manera más fiable</em> (recall@10 0.906 frente a 0.891) y más rápido. Ellos no centran, y nosotros no hemos medido el centrado en sus vectores. Sus modelos, datos e índice difieren de los nuestros, por lo que los dos resultados no entran en conflicto: lo fáciles que son de navegar los vectores depende del modelo que los creó. Mide los tuyos.</p>
<h2 id="Takeaway" class="common-anchor-header">Conclusiones<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>El centrado es esencial también en el índice gestionado.</strong> Sin él, Zilliz Cloud pierde más de un vecino verdadero de cada siete; con él, el servicio alcanza un recall@10 de 0.982 en una sola solicitud, sin rerank, en aproximadamente 4 ms por búsqueda.</li>
<li><strong>La capacidad es predecible.</strong> Un clúster de 1 CU mantiene al menos 2.8 millones de estos vectores de 513 dimensiones en un umbral del 80%.</li>
<li><strong>El costo de lo hiperbólico.</strong> Frente a un índice coseno CLIP simple en el mismo clúster, cada búsqueda en un nivel dado cuesta lo mismo. Igualar el recall de CLIP cuesta 0.61 ms más en la mediana y un 23% menos de rendimiento máximo (aún más de 2,000 QPS en el pequeño clúster de prueba).</li>
</ul>
<p>Qué diseño implementar depende de lo que más necesites. Usa la construcción con prioridad de precisión para cualquiera de los dos, y centra los documentos para la Estrategia A.</p>
<table>
<thead>
<tr><th>Objetivo</th><th>Diseño</th><th>Configuración</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>más simple; latencia más baja y estable; mayor rendimiento</td><td>A, centrada</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>mayor recall</td><td>B, 200 candidatos, rerank en la aplicación</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>mayor recall, sin código de rerank en la aplicación</td><td>B, 200 candidatos, rerank en la base de datos</td><td><code translate="no">level=10</code>, Milvus 3.0.1 o posterior</td><td>0.999</td></tr>
</tbody>
</table>
<p>El enfoque de preselección y rerank aporta alrededor de 0.02 más de recall a costa de algo de latencia y rendimiento, y los dos lugares para hacer rerank devuelven el mismo top 10 en 499 de 500 consultas. Ten en cuenta que el ajuste <code translate="no">level</code> de búsqueda es un parámetro de tiempo de solicitud, por lo que puedes experimentar con diferentes niveles sin reconstruir el índice.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Parte 4</a> pregunta si la clasificación hiperbólica vale la pena.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Los artículos y el código llaman a este número la <em>coordenada temporal</em>. El modelo de Lorentz toma prestadas sus matemáticas de la relatividad especial, donde una coordenada es el tiempo y el resto son el espacio; nada aquí involucra tiempo. En esta serie, el nombre solo sobrevive en el nombre del campo <code translate="no">h_time</code>, en la Estrategia B de la parte 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: Una base de datos de imágenes jerárquica a gran escala”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Aprendiendo modelos visuales transferibles a partir de supervisión en lenguaje natural”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Recuperación densa hiperbólica para generación aumentada por recuperación”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
