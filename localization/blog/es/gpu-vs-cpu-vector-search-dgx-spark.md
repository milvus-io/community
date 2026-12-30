---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  ¿Es una GPU siempre más rápida que una CPU para la búsqueda vectorial? Un
  benchmark de Milvus en DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Comparamos 4 índices de Milvus en DGX Spark. HNSW de CPU ganó en latencia de
  consulta única; la fuerza bruta de GPU lideró en búsqueda exacta y lotes. Esto
  es lo que hay que probar primero.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Si su <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">pipeline de RAG</a> ya ejecuta embeddings e inferencia de LLM en una GPU, ¿debería la búsqueda vectorial ejecutarse también allí?</p>
<p>Decir que sí resulta natural, y muchos usuarios de Milvus lo prueban. Algunos se sorprenden entonces: cambian a un índice de GPU, siguen enviando una consulta a la vez, y la búsqueda no se vuelve más rápida, a veces incluso más lenta. Escuchamos una versión de esta pregunta a menudo en la <a href="https://milvus.io/community">comunidad de Milvus</a>: «Ya hemos pagado por la GPU. ¿Un índice de GPU también buscará más rápido que un índice de CPU?»</p>
<p>Para responderla, comparamos cuatro índices de Milvus en un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> con 1 millón de vectores de 768 dimensiones, enviando ya sea un vector de consulta por petición o 256 a la vez. La respuesta depende de cómo llegan sus consultas y de qué índice utilice.</p>
<p>Esto es lo que probaríamos primero para cada carga de trabajo (NQ es el número de vectores de consulta en una petición):</p>
<ul>
<li><p><strong>Una consulta por petición, resultados aproximados aceptables: comience con <a href="https://milvus.io/docs/hnsw.md">HNSW en CPU</a>.</strong> Tanto este como <a href="https://milvus.io/docs/gpu-cagra.md">CAGRA en GPU</a> alcanzaron aproximadamente un 99,3% de recall, y HNSW en CPU promedió 6,6 ms por petición frente a 7,9 ms de CAGRA en GPU.</p></li>
<li><p><strong>Una consulta por petición, resultados exactos requeridos: comience con <a href="https://milvus.io/docs/gpu-brute-force.md">fuerza bruta en GPU</a> si tiene una GPU.</strong> Tanto este como <a href="https://milvus.io/docs/flat.md">FLAT en CPU</a> devuelven el top K exacto. La fuerza bruta en GPU promedió 57,5 ms por petición frente a 102,5 ms de FLAT en CPU.</p></li>
<li><p><strong>Lotes grandes listos para enviarse juntos (NQ = 256): comience con fuerza bruta en GPU.</strong> Devolvió resultados exactos a aproximadamente 4.495 vectores de consulta por segundo, el mayor rendimiento de los cuatro índices. Si los resultados aproximados son aceptables, compare CAGRA en GPU, que alcanzó aproximadamente 1.748 por segundo.</p></li>
</ul>
<p>Eso plantea una pregunta. Con una consulta por petición, ¿por qué la CPU fue más rápida con un índice de grafo, mientras que la GPU fue más rápida con un escaneo completo? Para explicarlo, necesitamos observar qué vectores compara cada índice y cuáles de esas comparaciones pueden ejecutarse al mismo tiempo. Empezaremos con los principios y luego recorreremos el benchmark detrás de estas tres conclusiones.</p>
<p>¿Ya se cambió a un índice de GPU y no vio ninguna aceleración? Salte a <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>Qué Verificar Si un Índice de GPU No Es Más Rápido Que la CPU</strong></a>.</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Por Qué la CPU a Veces Es Más Rápida Que la GPU en la Búsqueda Vectorial<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Cómo deciden el trabajo los índices FLAT, IVF y de grafo</h3><p>La <a href="https://zilliz.com/learn/vector-similarity-search">búsqueda vectorial</a> encuentra los K vectores más similares a un vector de consulta, conocidos como los resultados top-K. El índice decide qué vectores comparar y cómo; la CPU o la GPU llevan a cabo las comparaciones.</p>
<p>FLAT es la búsqueda de fuerza bruta. Compara el vector de consulta con todos los vectores de la colección y luego conserva los K más cercanos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figure 1: FLAT compares the query vector with every vector, then keeps the K closest" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Figura 1: FLAT compara el vector de consulta con todos los vectores y luego conserva los K más cercanos</span>
  </span>
</p>
<p>Acérquese a una sola comparación, entre q y A. Se calcula una distancia dimensión por dimensión y luego se suma, de modo que incluso una sola comparación se divide en trabajo que puede ejecutarse en paralelo.</p>
<p>Comparar contra toda la colección puede implicar mucho cálculo. Un <a href="https://milvus.io/docs/ivf-flat.md">índice IVF</a> lo reduce agrupando vectores similares en clústeres de antemano. Una consulta generalmente busca solo los pocos clústeres más cercanos, y las comparaciones dentro de ellos aún pueden ejecutarse en paralelo.</p>
<p>Los índices de grafo, incluidos HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov y Yashunin, 2018</a>) y CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), buscan siguiendo conexiones paso a paso. Cada ronda compara un conjunto de vectores candidatos que probablemente estén cerca de la consulta y luego decide a dónde ir a continuación. Las comparaciones dentro de una ronda pueden ejecutarse al mismo tiempo, pero qué vectores visita la siguiente ronda depende de los resultados de esta ronda.</p>
<p>Entonces, el índice determina tanto qué vectores se revisan como cuánto de ese trabajo puede ejecutarse a la vez.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">En qué son buenas cada una las CPU y las GPU</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figure 2: How a CPU and a GPU handle the same set of vector comparisons" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Figura 2: Cómo una CPU y una GPU manejan el mismo conjunto de comparaciones vectoriales</span>
  </span>
</p><p>Los núcleos de propósito general de una CPU manejan trabajo que implica decisiones, como elegir qué vectores visitar a continuación en una búsqueda en un grafo según los resultados de la última ronda. Una GPU ejecuta el mismo tipo de operación en muchas unidades de cómputo a la vez, como calcular distancias para un lote de vectores.</p>
<p>Por eso el hardware por sí solo no resuelve la cuestión. HNSW en una CPU visita solo una parte de la colección, por lo que puede superar a una GPU que escanea todos los vectores. <strong>El índice decide cuánto trabajo hay; el procesador decide cómo se realiza ese trabajo.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Cómo el procesamiento por lotes da a la GPU más trabajo paralelo</h3><p>Hasta ahora hemos examinado un vector de consulta a la vez. Ese es el patrón en preguntas y respuestas de bases de conocimiento: un usuario hace una pregunta y el sistema ejecuta una búsqueda. Otras cargas de trabajo ya tienen un lote de vectores en mano, como generar recomendaciones para un grupo de usuarios durante la noche. Esos vectores pueden enviarse a Milvus juntos en <a href="https://milvus.io/docs/single-vector-search.md">una única solicitud de búsqueda</a>. NQ es simplemente el número de vectores que se pasan en <code translate="no">data</code>:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figura 3: Con NQ = 4, las comparaciones también pueden ejecutarse en paralelo entre consultas. NQ es el número de vectores de consulta en una solicitud." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Figura 3: Con NQ = 4, las comparaciones también pueden ejecutarse en paralelo entre consultas. NQ es el número de vectores de consulta en una solicitud.</span>
  </span>
</p>
<p>En una solicitud por lotes, cada consulta sigue encontrando su propio top K, pero la segunda consulta no tiene que esperar a que termine la primera. La solicitud ahora contiene muchos más cálculos de distancia que pueden ejecutarse al mismo tiempo.</p>
<p>Tanto las CPU como las GPU pueden aprovechar ese paralelismo adicional, pero una GPU tiene muchas más unidades de cómputo. Cuando una sola consulta no puede mantenerlas ocupadas, otras consultas del lote pueden hacerlo. Eso sugiere una hipótesis: pasar de consultas individuales a lotes debería aumentar el rendimiento de la GPU más que el de la CPU.</p>
<p>El procesamiento por lotes también distribuye el costo de inicio y de programación de cada solicitud entre muchas consultas. La desventaja: si las consultas llegan una a una, esperar a que las siguientes llenen un lote hace que los primeros usuarios esperen más tiempo.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Cómo ejecutamos la prueba de rendimiento<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Pares de índices y objetivos de recall</h3><table>
<thead>
<tr><th>Tipo de búsqueda</th><th>Índice de CPU</th><th>Índice de GPU</th><th>Objetivo de recall</th></tr>
</thead>
<tbody>
<tr><td>Exacta (escaneo completo)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>Aproximada (grafo)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Superior al 99%</td></tr>
</tbody>
</table>
<p>Ambos índices exactos comparan cada vector de la colección. Ambos índices aproximados buscan en un grafo, aunque HNSW y CAGRA usan algoritmos diferentes, por lo que exigimos que ambos superaran el 99% de recall antes de comparar la velocidad. Cada índice se ejecutó con dos tamaños de lote, NQ = 1 y NQ = 256, con los mismos parámetros de índice en ambos tamaños y una concurrencia de 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Entorno de prueba</h3><table>
<thead>
<tr><th>Elemento</th><th>Configuración</th></tr>
</thead>
<tbody>
<tr><td>Hardware</td><td>NVIDIA DGX Spark (GB10): CPU Arm de 20 núcleos, 128 GB de memoria unificada</td></tr>
<tr><td>Software</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Datos</td><td>1M de vectores indexados, 1.000 vectores de consulta; embeddings de Cohere, Float32 de 768 dimensiones</td></tr>
<tr><td>Distancia</td><td><a href="https://milvus.io/docs/metric.md">distancia L2</a>, con todos los vectores normalizados</td></tr>
<tr><td>Búsqueda</td><td>Top K = 100, sin filtro, solo IDs</td></tr>
<tr><td>Solicitudes</td><td>NQ = 1 o 256, concurrencia = 4</td></tr>
<tr><td>Límites de recursos</td><td>Cuota de 12 CPU, 32 GiB de memoria de contenedor, 16 GiB de grupo de memoria de GPU de Milvus</td></tr>
</tbody>
</table>
<p>La cuota de CPU limita el tiempo de CPU al equivalente de 12 núcleos completamente cargados; el sistema operativo decide qué núcleos hacen el trabajo. La CPU y la GPU de DGX Spark comparten memoria física, y el límite del grupo de memoria de la GPU se establece en la <a href="https://milvus.io/docs/configure_gpu.md">configuración de GPU de Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">Cómo medimos</h3><ul>
<li><p><strong>Ejecuciones.</strong> Cada configuración se calentó primero y luego ejecutó tres rondas cronometradas. Cada ronda duró al menos 60 segundos y completó al menos 30 solicitudes exitosas, recorriendo el mismo conjunto de vectores de consulta.</p></li>
<li><p><strong>Recall@100.</strong> Se midió por separado de las ejecuciones cronometradas: para cada uno de los 1,000 vectores de consulta, contamos cuántos de sus 100 resultados principales exactos regresaron y luego calculamos el promedio.</p></li>
<li><p><strong>Rendimiento (QPS).</strong> Vectores de consulta procesados por segundo. Un lote completado de 256 cuenta como 256.</p></li>
<li><p><strong>Latencia.</strong> Tiempo desde que el cliente llama a la API de búsqueda hasta que recibe y procesa el resultado completo, con el cliente en la misma máquina. Con NQ = 256, este es el tiempo para todo el lote.</p></li>
</ul>
<p>Los cuatro índices usaron los mismos datos, límites de recursos y programa cliente.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Resultados de las pruebas comparativas: rendimiento y latencia de CPU vs. GPU<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Las figuras 4 y 5 muestran el rendimiento medio de las tres rondas. Las barras de error marcan la ronda más baja y la más alta.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Búsqueda exacta: la fuerza bruta en GPU es más rápida con ambos tamaños de lote</h3><p>Tanto CPU FLAT como la fuerza bruta en GPU devolvieron el top 100 exacto para los 1,000 vectores de consulta, con un recall del 100%.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Figura 4: Vectores de consulta por segundo, CPU FLAT vs. fuerza bruta en GPU, con NQ = 1 y NQ = 256</span>
  </span>
</p>
<p>La fuerza bruta en GPU ya era más rápida con consultas individuales (69.4 vs. 39.0 QPS), y la brecha se amplió notablemente con lotes (4,495.1 vs. 66.0 QPS). Con NQ = 256, los registros de ejecución muestran que CPU FLAT usaba casi toda la cuota de CPU del contenedor, y la limitación de CPU (CPU throttling) se activó durante la prueba.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Búsqueda en grafo: CPU HNSW gana en consultas individuales, GPU CAGRA gana en lotes</h3><p>CPU HNSW alcanzó un recall del 99.255% en ambos tamaños de lote, y GPU CAGRA alrededor del 99.28%. Con un recall tan cercano, comparar su rendimiento es justo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Figura 5: Vectores de consulta por segundo, CPU HNSW vs. GPU CAGRA, con NQ = 1 y NQ = 256</span>
  </span>
</p>
<p>CPU HNSW fue más rápida con consultas individuales (598.4 vs. 499.1 QPS), y GPU CAGRA fue más rápida con lotes de 256 (1,748.2 vs. 905.8 QPS). Aun así, con NQ = 256, la fuerza bruta en GPU procesó alrededor de 4,495 vectores de consulta por segundo, muy por encima de los 1,748 de GPU CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Latencia de las solicitudes: cuánto tarda cada solicitud</h3><p>El procesamiento por lotes aumenta el rendimiento. Pero para un usuario que espera los resultados, ¿cuánto tarda una solicitud?</p>
<p><strong>Latencia media de las solicitudes (ms), promediada en tres rondas</strong></p>
<table>
<thead>
<tr><th>Índice</th><th>NQ = 1</th><th>NQ = 256 (lote completo)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPU brute force</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>Si un servicio en línea tiene que reunir solicitudes en un lote primero, los usuarios también esperan a que el lote se llene, además de estos tiempos.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">Qué significan los resultados<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>De NQ = 1 a NQ = 256, el rendimiento de la GPU aumentó más que el de la CPU en ambos pares, como predijo la hipótesis.</p>
<p>Las consultas individuales dependen del índice. Incluso con un solo vector de consulta, un escaneo completo realiza un millón de comparaciones vectoriales, trabajo paralelo suficiente para que la GPU valga la pena. Con un índice de grafo, cada ronda entrega a la GPU solo un pequeño conjunto de comparaciones antes del siguiente paso, y CPU HNSW fue más rápida para consultas individuales.</p>
<p>En esta DGX Spark, el contenedor de Milvus podía usar tiempo de CPU equivalente a 12 núcleos completamente cargados. Contra ese presupuesto, la fuerza bruta en GPU ofreció aproximadamente 68.1× el rendimiento de CPU FLAT con NQ = 256.</p><p>¿Por qué la fuerza bruta superó a CAGRA en la misma GPU una vez que las consultas se procesaron por lotes? La fuerza bruta repite el mismo cálculo de distancia una y otra vez. Una vez que se carga un bloque de vectores del conjunto de datos, cada consulta del lote puede usarlo. CAGRA calcula menos distancias, pero cada paso lee los vectores vecinos del grafo y luego filtra los siguientes candidatos. En esta prueba de 1 millón de vectores, esa sobrecarga superó el ahorro de calcular menos distancias. El trabajo de fuerza bruta crece con el tamaño de la colección, así que no asumas el mismo resultado en escalas mucho mayores.</p>
<p>Una nota sobre el alcance: estos son tiempos de solicitud de extremo a extremo de Milvus con una concurrencia de 4 en una GB10 de clase de escritorio. En GPUs en la nube (NVIDIA T4 y A10G), <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">pruebas anteriores de Milvus</a> encontraron que CAGRA iba por delante incluso con un tamaño de lote de 1, así que prueba en tu propio hardware y tráfico.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Cómo elegir entre índices CPU y GPU en Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Ajusta el índice a tu patrón de consulta</h3><p>Para consultas individuales, empieza con una pregunta: si uno de los 10 vectores más cercanos desaparece de los resultados, ¿puede tu aplicación aceptarlo? Si no, necesitas búsqueda exacta.</p>
<ol>
<li><p><strong>Consultas individuales, resultados aproximados aceptables.</strong> Ejemplo: Q&amp;A de base de conocimientos, donde cada pregunta de usuario desencadena una búsqueda. Empieza con HNSW en CPU y comprueba si devuelve suficientes documentos relevantes a tiempo en el tráfico máximo. Además, deja la GPU libre para embeddings e inferencia de LLM.</p></li>
<li><p><strong>Consultas individuales, resultados exactos requeridos.</strong> Ejemplo: encontrar las 10 imágenes más cercanas a una consulta por distancia vectorial, sin que falte ninguna. Si tienes una GPU, empieza con fuerza bruta en GPU y usa CPU FLAT como línea base.</p></li>
<li><p><strong>Lotes grandes de consultas.</strong> Ejemplo: generar candidatos de recomendación durante la noche, con todos los vectores de consulta listos. Empieza con fuerza bruta en GPU. En esta prueba de 1 millón de vectores, devolvió resultados exactos con el mayor rendimiento de los cuatro índices. Si los resultados aproximados son aceptables, compara GPU CAGRA.</p></li>
</ol><table>
<thead>
<tr><th>Patrón de consulta</th><th>Índice a probar primero</th></tr>
</thead>
<tbody>
<tr><td>Consultas individuales, aproximación aceptable</td><td>CPU HNSW</td></tr>
<tr><td>Consultas individuales, exactitud requerida</td><td>GPU brute force (base: CPU FLAT)</td></tr>
<tr><td>Lotes grandes</td><td>GPU brute force (si la aproximación es aceptable, prueba también GPU CAGRA)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Tamaño de la memoria y memoria de GPU</h3><p>Comience con los vectores sin procesar. Un millón de vectores Float32 de 768 dimensiones, a 4 bytes por dimensión, ocupan aproximadamente 3.07 GB. Luego deje espacio para las estructuras de índice, la memoria temporal de consultas y el propio Milvus; no dimensione una máquina únicamente según los vectores sin procesar. Para los índices de GPU, la <a href="https://milvus.io/docs/gpu_index.md">documentación de Milvus</a> sitúa GPU_CAGRA en aproximadamente 1.8× los datos sin procesar y GPU_BRUTE_FORCE aproximadamente en el tamaño de los datos sin procesar.</p>
<p>En DGX Spark, la CPU y la GPU se abastecen de la misma memoria física. Con una GPU discreta, presupueste su memoria por separado.</p>
<p>Si la misma GPU también ejecuta su <a href="https://zilliz.com/glossary/vector-embeddings">modelo de embeddings</a> o LLM, pruebe el modelo y la búsqueda juntos, ya que comparten cómputo y memoria. Si ya es dueño de la GPU, vale la pena intentarlo, pero evalúelo según si toda la aplicación responde más rápido. Este punto de referencia no cubrió la ejecución conjunta de modelos y búsqueda.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Valide con su propia carga de trabajo</h3><p>Una vez que haya preseleccionado los índices y confirmado que tiene suficiente memoria, pruebe con sus propios datos y solicitudes:</p>
<ul>
<li><p><strong>Recall.</strong> Use sus vectores de consulta reales, top K y <a href="https://milvus.io/docs/filtered-search.md">condiciones de filtro</a>, y verifique que los resultados cumplan con sus requisitos.</p></li>
<li><p><strong>Latencia y rendimiento.</strong> Para consultas individuales, observe los tiempos de espera y las tasas de éxito de las solicitudes en los picos. Para trabajos por lotes, observe también el tiempo total del lote y los vectores de consulta por segundo. Si su servicio agrupa solicitudes en lotes, cuente el tiempo dedicado a llenar un lote.</p></li>
<li><p><strong>Costo.</strong> Si tanto la CPU como la GPU cumplen con sus requisitos, compare el costo total con el tráfico esperado.</p></li>
</ul><h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">Qué comprobar si un índice de GPU no es más rápido que la CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si pasaste de HNSW a un índice de GPU y la búsqueda de una sola consulta no fue más rápida, estás viendo el mismo patrón que en este benchmark. Con un vector de consulta por solicitud y solo unas pocas solicitudes en curso, una búsqueda en grafo no puede darle a la GPU suficiente trabajo en paralelo. La <a href="https://milvus.io/docs/gpu_index.md">documentación del índice de GPU de Milvus</a> dice lo mismo: un índice de GPU no necesariamente reduce la latencia en comparación con un índice de CPU, y el rendimiento máximo de la GPU requiere una alta presión de solicitudes o muchos vectores de consulta.</p>
<p>Antes de ajustar los parámetros del índice, verifica cuatro cosas:</p>
<ol>
<li><p><strong>¿Puedes enviar los vectores de consulta en lotes?</strong> Si tus consultas están listas juntas, como en un trabajo offline o una ejecución de evaluación, pásalas en una sola llamada <code translate="no">search</code>. En esta prueba, pasar de NQ = 1 a NQ = 256 aumentó el rendimiento de GPU CAGRA aproximadamente 3.5× y el rendimiento de GPU brute-force aproximadamente 65×.</p></li>
<li><p><strong>¿Cuántas solicitudes están en curso a la vez?</strong> Las solicitudes concurrentes también le dan más trabajo a la GPU. Mantuvimos la concurrencia en 4. Si tu tráfico de producción es mucho mayor, haz el benchmark con esa carga antes de decidir.</p></li>
<li><p><strong>¿Necesitas resultados exactos?</strong> Entonces la GPU puede ayudar incluso con una consulta a la vez. GPU brute force respondió consultas exactas individuales en 57.5 ms, frente a 102.5 ms para CPU FLAT.</p></li>
<li><p><strong>Si nada de esto aplica, sirve con CPU HNSW y usa la GPU en otro lugar.</strong> Puede ejecutar tu modelo de embeddings o LLM, o construir el índice: Milvus puede <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">construir un índice GPU_CAGRA en la GPU y servir búsquedas en la CPU</a> mediante su opción <code translate="no">adapt_for_cpu</code>. No probamos ese modo aquí.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusión<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ejecutamos pruebas básicas de dos índices de GPU de Milvus, GPU_BRUTE_FORCE y GPU_CAGRA, frente a sus contrapartes de CPU en un solo DGX Spark. Si la GPU gana depende de cuántos vectores de consulta lleva cada solicitud y del índice: CPU HNSW sirvió consultas aproximadas individuales más rápido, mientras que GPU brute force lideró la búsqueda exacta y el rendimiento por lotes con 1 millón de vectores.</p>
<p>Milvus también ofrece el <a href="https://milvus.io/docs/gpu-ivf-flat.md">índice GPU_IVF_FLAT</a> y el <a href="https://milvus.io/docs/gpu-ivf-pq.md">índice GPU_IVF_PQ</a>, cada uno con sus propias compensaciones. El tamaño de los datos, el NQ, la concurrencia y los objetivos de recall varían demasiado como para cubrir todos los casos en una sola publicación. Durante los últimos siete años, hemos ayudado a muchos equipos a ejecutar Milvus en producción. Si tienes una carga de trabajo o una pregunta específica, nos encantaría saber de ti.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">Compara índices de CPU y GPU con tus propios datos<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Ejecuta la versión de Milvus para GPU</a>. Como en este benchmark, ejecuta tanto índices de CPU como de GPU, así que puedes probar HNSW, FLAT, GPU_CAGRA y GPU_BRUTE_FORCE en la misma configuración con tus propias consultas.</p></li>
<li><p>Únete a la <a href="https://milvus.io/slack">comunidad de Milvus en Slack</a> para hacer preguntas y comparar notas de benchmark con otros desarrolladores.</p></li>
<li><p><a href="https://milvus.io/office-hours">Reserva una sesión gratuita de Milvus Office Hours</a> para revisar tu carga de trabajo con nuestros ingenieros.</p></li>
</ul>
