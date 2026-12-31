---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS en Milvus: Redefiniendo el equilibrio entre recall, memoria y velocidad'
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana con compresión LeanVec supera a HNSW SQ8 en QPS y latencia con un
  recall del 95%, sigue subiendo hasta alcanzar un recall del 98% y 99% donde
  HNSW SQ8 se desploma, y llega allí más rápido que HNSW FP16, con una huella de
  memoria que mantiene tu factura bajo control a escala.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>Actualización (diciembre de 2026):</strong> SVS ahora viene habilitado por defecto en las imágenes de Milvus v3.0.7+ para x86-64. Consulte “Habilitación de SVS” a continuación.</p>
</blockquote>
<p>Todo índice vectorial de producción impone el mismo dilema en el momento de la búsqueda: <strong>alto recall, una huella de memoria reducida y consultas rápidas</strong> — rara vez se obtienen los tres a la vez. Si aumentas el recall, normalmente lo pagas, ya sea en memoria (eliminas la compresión) o en latencia (amplías la ventana de búsqueda hasta que el rendimiento colapsa). Y eso es solo en el momento de la búsqueda: construir el índice es un coste en sí mismo, especialmente para los índices de grafos. La <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guía de optimización de costes</a> de Milvus expone el dilema con claridad: para cargas de trabajo sensibles al coste recomienda <code translate="no">IVF_SQ8</code> por su ahorro de memoria de ~4×, y señala a HNSW como la opción que consume mucha memoria y a la que se recurre “solo cuando la latencia importa más que el coste”.</p>
<p>Pero muchas cargas de trabajo de producción <em>sí</em> necesitan la velocidad y el recall de la clase HNSW: los pipelines de RAG, la recuperación agéntica y los sistemas de recomendación son sensibles a lo que falta en el top-k, y cada vez más quieren superar el ~95% de recall que el HNSW cuantizado ofrece cómodamente. La forma habitual de mitigar el coste de memoria de HNSW es la cuantización escalar: <code translate="no">HNSW_SQ</code> (respaldado por <a href="https://github.com/facebookresearch/faiss">Faiss</a>) con <code translate="no">SQ8</code> cuantiza cada dimensión a 8 bits, lo que permite una búsqueda rápida con ~95% de recall a una fracción de la memoria de precisión completa. Esa es la base pragmática de alto rendimiento que la mayoría de los equipos adopta — y es la que empieza a resquebrajarse en cuanto necesitas más del 95% de recall.</p>
<p><strong>SVS Vamana</strong>, un nuevo índice en Milvus construido sobre la biblioteca <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> de Intel, cambia el cálculo. Con la compresión <strong>LeanVec</strong> habilitada — lo llamaremos <strong>SVS LeanVec</strong> — su curva de recall frente a QPS se sitúa por encima tanto de HNSW SQ8 como de HNSW FP16 en todo el rango operativo: más rendimiento y menor latencia para cualquier nivel de recall, con una ventaja que se amplía a medida que se exige más recall, todo ello sin acercarse al coste de memoria de FP16. <strong>Desplaza de forma significativa</strong> el equilibrio entre recall, memoria y rendimiento que la mayoría de los equipos trata como algo fijo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec lidera en rendimiento (izquierda, cuanto más alto mejor) y latencia (derecha, cuanto más bajo mejor) en todo el rango de recall.</em></p><p>Esta publicación explica qué hacen realmente SVS Vamana y LeanVec, por qué la memoria es el eje que decide tu factura, y luego muestra los números en cuatro conjuntos de datos con las métricas que importan en producción: <strong>consultas por segundo, latencia P99, tiempo de carga, huella de memoria, y la que las une a todas, rendimiento por gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Por Qué Esta Compensación Es en Realidad un Problema de Costos<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Recall, memoria y velocidad</strong> están entrelazados porque todo se reduce al costo. Para un índice vectorial en memoria, la memoria es hacia donde va la factura: esa misma <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guía de optimización de costos</a> sitúa el <strong>85–90%</strong> de tu gasto allí, ya que mantener los vectores y su grafo residentes en RAM es lo que hace que la búsqueda sea rápida. Así que las palancas son simples:</p>
<ul>
<li><strong>Comprimir más</strong> → más barato, pero el recall baja a menos que amplíes la búsqueda.</li>
<li><strong>Ampliar la búsqueda</strong> → el recall se recupera, pero la latencia y el costo por consulta aumentan.</li>
<li><strong>Almacenar en precisión completa</strong> → el recall es fácil, pero la memoria — y la factura — se disparan.</li>
</ul>
<p>Con un 95% de recall, puedes escapar de esa trampa con HNSW SQ8. Por encima del 95%, HNSW cuantizado te obliga a volver al almacenamiento de precisión completa o a búsquedas impracticablemente amplias. SVS LeanVec comprime <em>lo que recorres</em> de forma muy agresiva mientras mantiene <em>lo que usas para reordenar</em> lo suficientemente fiel como para recuperar precisión — y lo hace con vectores cuantizados en todo momento, nunca con una copia de precisión completa. Así es como funciona.</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">¿Qué es SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana se basa en un <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>grafo de Vamana</strong></a> — el mismo grafo de proximidad en memoria que está detrás de <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, podado para que la búsqueda “salte” hacia la consulta en unos pocos saltos de largo alcance en lugar de avanzar de vecino en vecino. Solo eso ya lo convierte en un índice de grafo sólido. Lo que lo hace atractivo para entornos de producción con memoria limitada es la compresión que se añade encima: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: reducción de dimensionalidad <em>y</em> cuantización combinadas</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> comprime los vectores de dos maneras a la vez:</p>
<ul>
<li><strong>Reducción de dimensionalidad.</strong> Cada vector recibe una proyección lineal que reduce su dimensionalidad a una fracción de la original — la mitad, un cuarto, un sexto, lo que configures. El grafo de Vamana se construye y se busca sobre esta representación <strong>primaria</strong> reducida, por lo que la mayoría de los cálculos de distancia durante el recorrido ocurren en un espacio mucho más pequeño.</li>
<li><strong>Cuantización.</strong> Tanto los vectores primarios reducidos como una copia <strong>secundaria</strong> de dimensionalidad completa se comprimen con <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (cuantización vectorial localmente adaptativa) — normalmente <strong>4 bits</strong> por dimensión para la estructura primaria que hace el trabajo pesado durante el recorrido, y <strong>8 bits</strong> por dimensión para la estructura secundaria que se usa para reordenar los candidatos finales y recuperar la precisión perdida por la reducción de dimensionalidad. Nótese que la copia secundaria es <em>de dimensionalidad completa pero sigue cuantizada</em> — LeanVec nunca mantiene una copia float32 de precisión completa. Esa copia secundaria de 8 bits por dimensión ya es ~4× más pequeña que el embedding float32 original; es de “alta fidelidad” solo en relación con la primaria comprimida agresivamente, no de precisión completa.</li>
</ul>
<p>Esta es la intuición clave y el mecanismo detrás de cada cifra que aparece a continuación. SQ8 reduce cada dimensión a 8 bits, pero aun así busca sobre el vector <em>de dimensionalidad completa</em> en <em>cada salto</em>. LeanVec busca un vector <em>mucho más pequeño y de menor dimensionalidad</em> en cada salto, y reordena el pequeño conjunto de candidatos supervivientes contra la copia secundaria de dimensionalidad completa (aunque también de 8 bits). Menos datos pasan por memoria en la ruta crítica, e incluso el pase de reordenamiento nunca toca un vector de precisión completa: así es como es a la vez más rápido, más pequeño <em>y</em> alto en la curva de recall.</p>
<p>De forma predeterminada, LeanVec usa un modo <strong>fuera de la distribución (OOD)</strong> que aprende <em>dos</em> proyecciones — una para los vectores base y otra para las consultas — en lugar de la única proyección compartida de la variante más simple dentro de la distribución (ID). Esa flexibilidad adicional brilla cuando las consultas y los vectores indexados siguen distribuciones diferentes (el caso canónico es el texto a imagen multimodal), y también ayuda en el caso dentro de la distribución. OOD cuesta algo más de tiempo de construcción, por lo que puedes cambiar a la variante ID cuando la velocidad de construcción sea más importante; comparamos ambas.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Probándolo en Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ese es el mecanismo: así es como ponerlo a trabajar. La creación del índice se ve igual que cualquier otro índice de Milvus:</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>En el momento de la búsqueda, <code translate="no">search_window_size</code> controla el equilibrio entre recall y latencia, exactamente igual que <code translate="no">ef</code> en HNSW. Además, <code translate="no">search_buffer_capacity</code> debe ser al menos <code translate="no">search_window_size</code>.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>Consulta la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentación del índice SVS Vamana</a> para la referencia completa de parámetros: ajuste de la construcción del grafo, OOD y los otros tipos de almacenamiento (FP32, FP16, SQ8 para SVS Vamana sin comprimir; LVQ4x0/LVQ4x4/LVQ4x8 para cuantización LVQ sin reducción de dimensionalidad).</p>
<p><strong>Cómo habilitar SVS.</strong> A partir de Milvus v3.0.7, SVS está habilitado por defecto en las imágenes oficiales de Milvus para Linux x86-64 (por ejemplo, <code translate="no">milvusdb/milvus:v3.0.7</code>). Simplemente descarga la imagen y crea el índice como se muestra arriba. SVS no está incluido en las imágenes ARM64. En versiones anteriores, compila Milvus desde el código fuente con <code translate="no">make milvus USE_SVS=ON</code>.</p>
<p><strong>Cómo elegir un tipo de almacenamiento.</strong> <code translate="no">LeanVec4x8</code> es un buen valor predeterminado: reducción de dimensionalidad más LVQ de 4 bits/8 bits, y es lo que evaluamos aquí. A partir de ahí:</p>
<ul>
<li>¿Quieres <strong>más recall / mayor fidelidad</strong> (a costa de algo de memoria)? Usa LVQ <em>sin</em> reducción de dimensionalidad (<code translate="no">LVQ4x8</code>), o aumenta la dimensión de LeanVec (el sufijo <code translate="no">_N</code> en la cadena de factory).</li>
<li>¿Quieres una <strong>huella más pequeña</strong> (a costa de algo de recall)? Sé más agresivo: una dimensión LeanVec más baja, un secundario de 4 bits (<code translate="no">LeanVec4x4</code>), o un LVQ de 4 bits sin secundario (<code translate="no">LVQ4x0</code>).</li>
<li>¿<strong>No estás en Intel?</strong> Usa <code translate="no">FP16</code> o <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">La configuración<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Evaluamos SVS LeanVec (almacenamiento <code translate="no">LeanVec4x8</code> — primario de 4 bits, secundario de 8 bits — tanto con OOD como sin OOD, en varios tamaños de ventana de búsqueda) frente al índice <code translate="no">HNSW_SQ</code> respaldado por Faiss de Milvus, en sus dos modos de almacenamiento con cuantización escalar <code translate="no">FP16</code> y <code translate="no">SQ8</code>, en cuatro combinaciones de conjunto de datos/escala:</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>Dimensiones</strong></th><th><strong>Vectores</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Para cada conjunto de datos, recorrimos los parámetros de búsqueda de cada índice a lo largo de un rango de valores de recall —trazando las curvas completas de recall frente a QPS— tanto para <strong>k=10 como para k=100</strong>. Medimos <strong>el tiempo de carga del índice</strong>, <strong>las consultas por segundo (QPS)</strong> y <strong>la latencia P99</strong>, con una concurrencia fija de 100 hilos de cliente.</p><p>Usamos el modo <strong>FP16 de 16 bits</strong> de HNSW como la línea base de peso pesado en lugar del FP32 no comprimido de 32 bits. FP32 almacena el doble de bytes por vector (≈2× la memoria de FP16) sin beneficio en el rendimiento de búsqueda y con un recall esencialmente idéntico, por lo que FP16 es el HNSW más fuerte y rentable con el que comparar: la ventaja de memoria de SVS sobre el HNSW con FP32 simple sería aún mayor.</p>
<p><strong>Detalles de configuración.</strong> Las compilaciones de SVS usaron un grafo Vamana con grado máximo de 64 (ventana de construcción 200) y una dimensión LeanVec de 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW usó M=32 (hasta <code translate="no">2M = 64</code> vecinos por nodo en su capa base) y efConstruction=200, por lo que el grafo Vamana de capa única de SVS con grado máximo 64 coincide con la conectividad de la capa base de HNSW. Todos los índices usaron la métrica <strong>COSINE</strong>. Ejecutamos todo con <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus en un servidor AWS <code translate="no">r8id.4xlarge</code> (16 vCPUs, Intel Xeon 6, 128 GiB de RAM, 950 GB de SSD NVMe), controlado por un cliente <code translate="no">c8i.4xlarge</code> (16 vCPUs, Intel Xeon 6). Milvus 3.0 (versión preliminar, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">El panorama completo de Recall–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La figura de la introducción es Cohere; el mismo patrón se mantiene en los cuatro conjuntos de datos y en todo el rango de recall. Las tablas y figuras que siguen son para k=10; también evaluamos k=100, que cuenta la misma historia: SVS LeanVec arriba en todo el rango de recall. Los números de SVS usan LeanVec con OOD activado. OOD mejora el rendimiento de consulta frente a la variante dentro de la distribución (ID), más rápida de construir: una pequeña ventaja con ~95% de recall que se amplía en objetivos más altos (y aún mayor en datos cross-modales), a cambio de un tiempo de construcción adicional (ver Tiempo de carga). La comparación general se mantiene en cualquier caso; los márgenes aquí son con OOD activado. Comience en un punto de operación común, alrededor del 95% de recall, donde SVS LeanVec ya supera a HNSW SQ8, la configuración más económica de HNSW, en <strong>cada conjunto de datos</strong> y en <strong>ambas</strong> métricas de QPS y latencia P99:</p><table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Ganancia de QPS</strong></th><th><strong>Reducción de latencia</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Todos los valores de recall se calibraron al 95% con k=10; concurrencia = 100.</em></p>
<p><strong>Hallazgos clave:</strong></p>
<ul>
<li>Hasta <strong>×1.84 más de QPS</strong> y <strong>hasta −38% de latencia P99</strong> frente a HNSW SQ8, con el mismo 95% de recall.</li>
<li>Las ganancias son mayores en los conjuntos de datos de mayor dimensionalidad y mayor escala (Bioasq 1024D, OpenAI 5M) — exactamente donde el costo de mover vectores de dimensionalidad completa por la memoria golpea con más fuerza, y exactamente donde la reducción de dimensionalidad de LeanVec da mejores resultados.</li>
<li>SVS LeanVec también <strong>superó a HNSW FP16</strong> en todos los conjuntos de datos aquí — a pesar de que FP16 almacena cada dimensión con 16 bits sin reducción de dimensionalidad alguna.</li>
</ul>
<p>Pero el 95% es solo un punto en la curva — y <strong>la ventaja de SVS crece a medida que se exige un mayor recall.</strong> Como muestra la figura de introducción, el rendimiento de SVS LeanVec disminuye suavemente a medida que el recall aumenta, mientras que el de HNSW SQ8 cuantizado se desploma. Los números de Cohere-1M hacen concreta la divergencia:</p>
<table>
<thead>
<tr><th><strong>Objetivo de recall</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table><p>La ventaja de SVS <strong>crece de ×1.4 al 95% de recall a ×1.9 al 98% y ×4.6 al 99%.</strong> Para el 99%, el rendimiento de HNSW SQ8 se ha desplomado hasta aproximadamente una <strong>quinta parte</strong> de su cifra del 95% y su latencia P99 se ha más que <strong>cuadruplicado</strong> — la ventana de búsqueda que necesita en vectores cuantizados es así de amplia — mientras que SVS LeanVec ha sacrificado mucho menos.</p><p>El mismo patrón se mantiene en todos los conjuntos de datos, y en los más grandes y de mayor dimensionalidad es aún más marcado: <strong>con la configuración de búsqueda utilizada aquí, el rendimiento de HNSW SQ8 se desploma al acercarse al extremo superior del rango de recall</strong>, estancándose por debajo de los objetivos más altos en OpenAI-500K, OpenAI-5M y Bioasq. OpenAI-5M lo muestra claramente:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec lidera en rendimiento (izquierda) y latencia (derecha) en todo el rango de recall; HNSW SQ8 va por detrás en todo momento, y HNSW FP16 solo cierra la brecha en los niveles más altos de recall (más sobre esto a continuación).</em></p>
<p>Eso deja a <strong>HNSW FP16</strong> como la alternativa de mayor fidelidad, pero conlleva el costo de memoria completo de 16 bits por dimensión de HNSW, y SVS lo iguala o lo supera incluso ahí:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec mantiene 7,252 QPS frente a los 4,873 de FP16 — una <strong>ventaja del 49% en QPS y una latencia P99 un 28% menor</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4,523 QPS / 35.95 ms P99 frente a FP16 3,868 QPS / 42.14 ms — superior en ambas.</li>
<li><strong>OpenAI 5M, 99%:</strong> el único caso en el que FP16 gana (1,186 QPS / 114.28 ms frente a 1,011 QPS / 131.44 ms). La agresiva reducción de dimensionalidad de 6× que utilizamos necesita una ventana de búsqueda amplia a esta escala. SVS LeanVec expone la dimensión LeanVec precisamente para esto: una reducción más suave (÷3 o ÷4 en lugar de ÷6) intercambia algo de memoria por velocidad, y es el primer ajuste que probaríamos aquí.</li>
</ul>
<p>Señalamos esa excepción deliberadamente: en OpenAI-5M, en el extremo superior del rango, FP16 se adelanta por poco — un ajuste configurable de la dimensión LeanVec, no un límite fundamental. En el resto, en todo el rango de recall, <strong>la curva de SVS LeanVec se mantiene en la cima.</strong></p>
<p><strong>Bioasq es simplemente un conjunto de datos difícil:</strong> con el grado máximo del grafo utilizado aquí, ningún índice alcanza un recall de 0.99 — ni siquiera HNSW FP16 — pero en el rango que sí admite, SVS LeanVec sigue liderando en rendimiento y supera a HNSW SQ8 en recall.</p>
<p>Estas cifras son el resultado de extremo a extremo de la pila completa de SVS LeanVec — el grafo Vamana, la reducción de dimensionalidad LeanVec y el refinamiento integrado con cuantización LVQ, en una implementación optimizada para x86 — no un intento de aislar cuánto contribuye cada componente. Lo que importa en la práctica es el efecto combinado, y estas cifras lo reflejan.</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">El panorama del TCO: memoria y rendimiento por GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La velocidad es solo la mitad de la historia; la otra mitad es lo que cuesta mantener esa velocidad en línea — y como señalamos desde el principio, la memoria es donde se va la mayor parte de la factura. El tamaño aproximado por vector es fácil de calcular (para dimensionalidad <em>d</em>): HNSW FP16 almacena ~2·<em>d</em> bytes, HNSW SQ8 ~<em>d</em>, y <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — por lo que SVS debería quedar muy por debajo de FP16 y cerca de SQ8. Además, cada índice de grafo guarda listas de vecinos por nodo (≈ grado de salida × 4 bytes/nodo — el grado de Vamana, o 2·M para HNSW): un costo independiente de la dimensión que importa más cuando <em>d</em> es bajo y pierde importancia en dimensiones altas con una M modesta.</p>
<p>Esto es lo que realmente medimos: la <strong>memoria residente del índice cargado al atender consultas</strong> — el número que define tu costo continuo en Milvus, ya que es lo que cada QueryNode mantiene en RAM, decidiendo cuántos vectores caben por nodo y multiplicándose con cada réplica que cargues.</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>Memoria residente del índice vectorial cargado y sirviendo en el QueryNode (lo reportado por Milvus</em> <code translate="no">_vector_index_</code> <em>como métrica), medida en el host del benchmark. Configuración de SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, dim de LeanVec = 256 (Cohere / OpenAI) y 512 (Bioasq).</em></p><p>Una nota sobre el aspecto transitorio: cargar un índice en un QueryNode necesita brevemente más que su huella residente mientras el segmento se trae a la memoria — pero esa sobrecarga es proporcionalmente similar en los tres índices, por lo que la clasificación no cambia: el pico de SVS LeanVec durante la carga se mantiene muy por debajo del de HNSW FP16, lo que coincide con su ventaja de huella en estado estable.</p><p>En todos los conjuntos de datos, la <strong>huella de servicio de SVS LeanVec es del 57–68% de la de HNSW FP16</strong> — igualando o superando a FP16 en rendimiento en todos los niveles de recall — y se sitúa en el mismo régimen de baja memoria que HNSW SQ8 (dentro de ~10–20% de este), la opción más económica. Ese es el punto clave: velocidad de clase FP16 o superior con una memoria cercana a la de SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Rendimiento por GiB: donde se encuentran la velocidad y el costo</h3><p>Lo que esa huella realmente te aporta se ve con claridad al dividir el rendimiento por ella: <strong>consultas por segundo por GiB de índice</strong> — cuánto rendimiento te aporta cada GiB de RAM. Cuanto más alto, más económico. Aquí se muestra al 99% de recall, donde se combinan los factores de memoria y velocidad:</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>se estanca por debajo del 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>se estanca por debajo del 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS al 99% de recall, concurrencia 100) ÷ (memoria residente del índice en GiB). Bioasq se omite aquí — ningún índice alcanza el 99% de recall en este conjunto (ver la nota anterior). SQ8 se estanca por debajo del 99% en ambos conjuntos de datos de OpenAI.</em></p>
<p><strong>SVS LeanVec ofrece entre 1.5 y 2.3× más consultas por segundo por GiB que HNSW FP16 al 99% de recall.</strong> La métrica favorece a SVS no por aritmética, sino porque SVS es el único índice aquí que es simultáneamente <em>rápido</em> (numerador) y <em>pequeño</em> (denominador) con un recall alto — FP16 es rápido pero consume mucha memoria; SQ8 es pequeño pero no alcanza el 99% en la mayoría de los conjuntos de datos. La ilustración más clara es OpenAI-5M: aunque FP16 registra un QPS bruto ligeramente <em>superior</em> allí (1,186 frente a 1,011), SVS sigue ofreciendo ~1.5× más rendimiento por GiB, porque lo hace en 9.0 GiB en lugar de 15.6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Tiempo de carga<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Una dimensión práctica más: <strong>tiempo de construcción y carga.</strong> Debido a que LeanVec construye una estructura más pequeña y comprimida, SVS LeanVec también carga más rápido que HNSW — y su modo OOD opcional te permite intercambiar parte de esa velocidad de construcción por un mejor rendimiento de consulta, así que medimos ambas configuraciones. Consulta la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentación de SVS Vamana</a> para obtener detalles sobre cómo desactivar el modo OOD para acelerar el rendimiento de construcción cuando el rendimiento de consulta es menos crítico.</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (sin OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Tiempo total de construcción/carga; los valores × son relativos a HNSW FP16. Los resultados de consulta en el resto de esta publicación utilizan la construcción con OOD.</em></p>
<p>Dos patrones claros:</p>
<ul>
<li><strong>Con OOD desactivado, SVS LeanVec carga entre un 22 y un 39% más rápido que HNSW en todos los conjuntos de datos que probamos</strong> — el beneficio directo de construir una estructura más pequeña, de menor dimensionalidad y cuantificada de forma más agresiva.</li>
<li><strong>Con OOD activado, el panorama es mixto</strong> — desde aproximadamente a la par con HNSW (OpenAI-5M) hasta muy por encima de este en Bioasq (~1.9× el tiempo de construcción de HNSW FP16). OOD añade trabajo de construcción para mejorar la representación en busca de consultas más rápidas — un verdadero intercambio.</li>
</ul>
<p>La conclusión es una elección entre las dos versiones de LeanVec: <strong>LeanVec ID se construye mucho más rápido que HNSW y ofrece un rendimiento de consulta cercano al de OOD con un recall habitual (~95%)</strong>, mientras que <strong>OOD invierte más tiempo de construcción para distanciarse aún más en las consultas — cada vez más en los objetivos de recall más altos.</strong> Recurre a ID cuando el tiempo de construcción importe o los objetivos de recall sean moderados; recurre a OOD cuando quieras el máximo rendimiento de consulta con un recall alto.</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">¿Qué índice deberías usar realmente?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Tu situación</strong></th><th><strong>Usa esto</strong></th><th><strong>Por qué</strong></th></tr>
</thead>
<tbody>
<tr><td>Basta con un recall de ~95%, presupuesto de memoria muy ajustado</td><td>SVS LeanVec <em>o</em> HNSW SQ8</td><td>Ambos son económicos; SVS te ofrece más QPS y menor latencia con el mismo recall y te deja margen para aumentar el recall más adelante sin rediseñar la arquitectura.</td></tr>
<tr><td>Necesitas un recall del 98–99%</td><td>SVS LeanVec</td><td>HNSW SQ8 se desploma en throughput o no puede calibrarse al objetivo; SVS se mantiene rápido y lo consigue.</td></tr>
<tr><td>Hoy usas HNSW FP16 para un recall alto</td><td>SVS LeanVec</td><td>Iguala o supera el QPS/latencia de FP16 con una fracción de la memoria: la victoria de TCO más clara en nuestros datos.</td></tr>
<tr><td>Consultas multimodales / con distribución desplazada</td><td>SVS LeanVec (OOD, el predeterminado)</td><td>Las proyecciones separadas de base/consulta de OOD ayudan sobre todo cuando las consultas y los vectores indexados siguen distribuciones diferentes.</td></tr>
<tr><td>Construcciones más rápidas, o recall alrededor del ~95%</td><td>SVS LeanVec con OOD desactivado (ID)</td><td>Es más rápido de construir que el predeterminado, con un rendimiento de consulta cercano al de OOD con un recall estándar.</td></tr>
<tr><td>Recall muy alto a escala muy grande (multi-M, alta dimensionalidad)</td><td>SVS LeanVec, ajusta la dimensión de LeanVec</td><td>Una reducción de dimensionalidad más suave intercambia un poco de memoria por throughput; es el único caso donde el FP16 puro todavía puede superarlo.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Conclusión<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La historia habitual con la compresión de índices vectoriales es "intercambia recall o latencia por menos memoria: elige dos". SVS LeanVec cambia significativamente esa ecuación en la mayoría de las cargas de trabajo que probamos: supera a HNSW SQ8 con un 95% de recall y se aleja aún más a medida que exiges un recall más alto, donde el throughput de HNSW cuantizado se desploma; además, se mantiene más rápido que HNSW FP16, con una huella de memoria cercana al extremo económico de la escala, que es lo que determina hasta dónde y con qué asequibilidad puedes crecer.</p>
<p>Si hoy estás usando HNSW —cuantizado o no— y el recall te importa, vale la pena probar SVS LeanVec comparándolo lado a lado con tus propios datos. Echa un vistazo a la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentación de SVS Vamana</a> para empezar y cuéntanos cómo te va en la <a href="https://milvus.io/community">comunidad de Milvus</a> — leemos cada benchmark que nos lanzas.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Agradecimientos<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Queremos agradecer a todos en Intel y Zilliz que trabajaron juntos para incorporar la biblioteca Intel SVS a Milvus. Por parte de Intel, esto incluye a Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev y Yue Jiao; por parte de Zilliz, a Li Liu, Alexandr Guzhva y a todo el equipo de Knowhere y Milvus, que integraron y validaron SVS en Knowhere y Milvus.</p>
