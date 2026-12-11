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
  recall del 95%, sigue subiendo hasta el 98% y 99% de recall donde HNSW SQ8
  falla, y llega más rápido que HNSW FP16 — con una huella de memoria que
  mantiene tu factura bajo control a escala.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Todo índice vectorial de producción impone la misma disyuntiva en el momento de la búsqueda: <strong>alta recuperación, una huella de memoria pequeña y consultas rápidas</strong> — rara vez se obtienen las tres a la vez. Si se aumenta la recuperación, normalmente se paga por ello, en memoria (se elimina la compresión) o en latencia (se amplía la ventana de búsqueda hasta que el rendimiento colapsa). Y eso es solo en la búsqueda: construir el índice tiene su propio costo, especialmente para los índices de grafo. La <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guía de optimización de costos</a> de Milvus expone la disyuntiva claramente: para cargas de trabajo sensibles al costo recomienda <code translate="no">IVF_SQ8</code> por su ahorro de memoria de ~4×, y señala a HNSW como la opción que consume mucha memoria y a la que se recurre “solo cuando la latencia importa más que el costo”.</p>
<p>Pero muchas cargas de trabajo de producción <em>sí</em> necesitan la velocidad y la recuperación de la clase HNSW — los pipelines de RAG, la recuperación agéntica y los sistemas de recomendación son sensibles a lo que falta en el top-k, y cada vez más quieren superar el ~95% de recuperación que el HNSW cuantizado ofrece cómodamente. La forma habitual de reducir el costo de memoria de HNSW es la cuantización escalar: <code translate="no">HNSW_SQ</code> (respaldado por <a href="https://github.com/facebookresearch/faiss">Faiss</a>) con <code translate="no">SQ8</code> cuantiza cada dimensión a 8 bits, lo que permite una búsqueda rápida con ~95% de recuperación a una fracción de la memoria de precisión completa. Esa es la línea base pragmática de alto rendimiento que la mayoría de los equipos adoptan — y es la que comienza a resquebrajarse en el momento en que se necesita más del 95% de recuperación.</p>
<p><strong>SVS Vamana</strong>, un nuevo índice en Milvus construido sobre la biblioteca <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> de Intel, cambia las reglas del juego. Con la compresión <strong>LeanVec</strong> habilitada — la llamaremos <strong>SVS LeanVec</strong> — su curva de recuperación vs. QPS se sitúa por encima de HNSW SQ8 y HNSW FP16 en todo el rango operativo: más rendimiento y menor latencia para cualquier nivel de recuperación, con una ventaja que se amplía a medida que se sube la recuperación, todo ello manteniéndose muy por debajo del costo de memoria de FP16. <strong>Desplaza significativamente</strong> la disyuntiva recuperación / memoria / rendimiento que la mayoría de los equipos considera fija.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec lidera en rendimiento (izquierda, más alto es mejor) y latencia (derecha, más bajo es mejor) en todo el rango de recuperación.</em></p>
<p>Esta publicación explica qué hacen realmente SVS Vamana y LeanVec, por qué la memoria es el eje que decide su factura, y luego muestra los números en cuatro conjuntos de datos en las métricas que importan en producción: <strong>consultas por segundo, latencia P99, tiempo de carga, huella de memoria y la que las une a todas, rendimiento por gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Por qué esta disyuntiva es en realidad un problema de costos<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>La recuperación, la memoria y la velocidad</strong> están entrelazadas porque todo se reduce al costo. En un índice vectorial en memoria, la memoria es a donde va la factura: esa misma <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guía de optimización de costos</a> sitúa el <strong>85–90%</strong> del gasto allí, ya que mantener los vectores y su grafo residentes en RAM es lo que hace que la búsqueda sea rápida. Así que las palancas son simples:</p>
<ul>
<li><strong>Comprimir más</strong> → más barato, pero la recuperación baja a menos que se amplíe la búsqueda.</li>
<li><strong>Ampliar la búsqueda</strong> → la recuperación se recupera, pero la latencia y el costo por consulta aumentan.</li>
<li><strong>Almacenar en precisión completa</strong> → la recuperación es fácil, pero la memoria — y la factura — se disparan.</li>
</ul>
<p>Con un 95% de recuperación, se puede escapar de esa trampa con HNSW SQ8. Por encima del 95%, el HNSW cuantizado obliga a volver al almacenamiento de precisión completa o a búsquedas increíblemente amplias. SVS LeanVec comprime <em>lo que se recorre</em> de forma muy agresiva mientras mantiene <em>lo que se usa para reordenar</em> con la fidelidad suficiente para recuperar la precisión — y lo hace con vectores cuantizados en todo momento, nunca con una copia de precisión completa. Así es como funciona.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">¿Qué es SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana se basa en un <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>grafo Vamana</strong></a> — el mismo grafo de proximidad en memoria detrás de <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, podado para que la búsqueda “salte” hacia la consulta en unos pocos saltos de largo alcance en lugar de arrastrarse de vecino a vecino. Solo eso lo convierte en un sólido índice de grafo. Lo que lo hace atractivo para la producción con restricciones de memoria es la compresión que se superpone: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: reducción de dimensionalidad <em>y</em> cuantización, juntas<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> comprime los vectores de dos maneras a la vez:</p>
<ul>
<li><strong>Reducción de dimensionalidad.</strong> Cada vector recibe una proyección lineal hasta una fracción de su dimensionalidad original: la mitad, un cuarto, un sexto, lo que se configure. El grafo Vamana se construye y se busca sobre esta representación <strong>primaria</strong> reducida, por lo que la mayoría de los cálculos de distancia durante el recorrido ocurren en un espacio mucho más pequeño.</li>
<li><strong>Cuantización.</strong> Tanto los vectores primarios reducidos como una copia <strong>secundaria</strong> de dimensionalidad completa se comprimen con <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Cuantización Vectorial Localmente Adaptativa, Locally-adaptive Vector Quantization) — típicamente <strong>4 bits</strong> por dimensión para la estructura primaria que hace el trabajo pesado durante el recorrido, y <strong>8 bits</strong> por dimensión para la estructura secundaria que se usa para reordenar los candidatos finales y recuperar la precisión perdida por la reducción de dimensionalidad. Nótese que la copia secundaria es <em>de dimensionalidad completa pero aún cuantizada</em> — LeanVec nunca mantiene una copia float32 de precisión completa. Esa secundaria de 8 bits por dimensión ya es ~4 veces más pequeña que el embedding float32 original; es de “alta fidelidad” solo en relación con la primaria comprimida agresivamente, no de precisión completa.</li>
</ul>
<p>Esta es la intuición clave y el mecanismo detrás de cada número más abajo. SQ8 reduce cada dimensión a 8 bits, pero sigue buscando el vector <em>de dimensionalidad completa</em> en <em>cada salto</em>. LeanVec busca un vector <em>mucho más pequeño y de menor dimensionalidad</em> en cada salto, y reordena el pequeño conjunto de candidatos supervivientes contra la copia secundaria de dimensionalidad completa (pero aún de 8 bits). Menos datos a través de la memoria en el camino crítico, e incluso el paso de reordenamiento nunca toca un vector de precisión completa — así es como es a la vez más rápido, más pequeño <em>y</em> alto en la curva de recuperación.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Probarlo en Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ese es el mecanismo: así es como se pone en práctica. La creación del índice se ve como cualquier otro índice de Milvus:</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>En el momento de la búsqueda, <code translate="no">search_window_size</code> controla la disyuntiva recuperación/latencia, exactamente igual que <code translate="no">ef</code> lo hace para HNSW. Además, <code translate="no">search_buffer_capacity</code> debe ser al menos <code translate="no">search_window_size</code>.</p>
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
<p><strong>Habilitar SVS.</strong> El soporte de SVS no está habilitado en las imágenes predeterminadas de Milvus, así que compila Milvus desde el código fuente con <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> para probarlo.</p>
<p><strong>Elegir un tipo de almacenamiento.</strong> <code translate="no">LeanVec4x8</code> es un buen valor predeterminado: reducción de dimensionalidad más LVQ de 4 bits/8 bits — y es lo que evaluamos aquí. A partir de ahí:</p>
<ul>
<li>¿Quieres <strong>más recuperación / mayor fidelidad</strong> (a costa de algo de memoria)? Usa LVQ <em>sin</em> reducción de dimensionalidad (<code translate="no">LVQ4x8</code>), o aumenta la dimensión de LeanVec (el sufijo <code translate="no">_N</code> en la cadena de fábrica).</li>
<li>¿Quieres una <strong>huella más pequeña</strong> (a costa de algo de recuperación)? Sé más agresivo: una dimensión de LeanVec más baja, una secundaria de 4 bits (<code translate="no">LeanVec4x4</code>), o un LVQ de 4 bits sin secundaria (<code translate="no">LVQ4x0</code>).</li>
<li><strong>¿No estás en Intel?</strong> Usa <code translate="no">FP16</code> o <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">La configuración<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Evaluamos SVS LeanVec (almacenamiento <code translate="no">LeanVec4x8</code> — primario de 4 bits, secundario de 8 bits — con y sin OOD, en varios tamaños de ventana de búsqueda) contra el índice <code translate="no">HNSW_SQ</code> de Milvus respaldado por Faiss en sus modos de almacenamiento de cuantización escalar <code translate="no">FP16</code> y <code translate="no">SQ8</code>, en cuatro combinaciones de conjunto de datos/escala:</p><table>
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
<p>Para cada conjunto de datos, barrimos los parámetros de búsqueda de cada índice a lo largo de un rango de valores de recall — trazando las curvas completas de recall vs. QPS — tanto a <strong>k=10 como a k=100</strong>. Medimos <strong>tiempo de carga del índice</strong>, <strong>consultas por segundo (QPS)</strong> y <strong>latencia P99</strong>, con una concurrencia fija de 100 hilos de cliente.</p>
<p>Usamos el modo <strong>FP16 de 16 bits</strong> de HNSW como referencia de peso pesado en lugar del FP32 de 32 bits sin comprimir. FP32 almacena el doble de bytes por vector (≈2× la memoria de FP16) sin beneficio en el rendimiento de búsqueda y con un recall esencialmente idéntico, por lo que FP16 es el HNSW más fuerte y más competitivo en costo para comparar — la ventaja de memoria de SVS sobre el HNSW FP32 simple sería aún mayor.</p>
<p><strong>Detalles de configuración.</strong> Las construcciones de SVS usaron un grado máximo de 64 en el grafo Vamana (ventana de construcción 200) y una dimensión LeanVec de 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW usó M=32 (hasta <code translate="no">2M = 64</code> vecinos por nodo en su capa base) y efConstruction=200 — por lo que el grafo Vamana de capa única de SVS con grado máximo 64 coincide con la conectividad de la capa base de HNSW. Todos los índices usaron la métrica <strong>COSINE</strong>. Ejecutamos todo con <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus en un servidor AWS <code translate="no">r8id.4xlarge</code> (16 vCPUs, Intel Xeon 6, 128 GiB de RAM, 950 GB de SSD NVMe), controlado por un cliente <code translate="no">c8i.4xlarge</code> (16 vCPUs, Intel Xeon 6). Milvus 3.0 (versión preliminar, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">El panorama completo de recall–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La figura de la introducción es Cohere; el mismo patrón se mantiene en los cuatro conjuntos de datos y en todo el rango de recall. Las tablas y figuras que siguen son a k=10; también evaluamos k=100, que cuenta la misma historia: SVS LeanVec a la cabeza en todo el rango de recall. Las cifras de SVS usan LeanVec con OOD activado. OOD mejora el rendimiento de consultas frente a la variante dentro de la distribución (ID), que es más rápida de construir: una pequeña ventaja a ~95% de recall que se amplía en objetivos más altos (y aún mayor en datos cross-modales), a cambio de tiempo adicional de construcción (ver Tiempo de Carga). La comparación general se mantiene de cualquier manera; los márgenes aquí son con OOD activado. Comencemos en un punto de operación estándar — alrededor del 95% de recall — donde SVS LeanVec ya supera a HNSW SQ8, la configuración de HNSW más económica, en <strong>cada conjunto de datos</strong> y en <strong>ambas</strong>, QPS y latencia P99:</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Ganancia en QPS</strong></th><th><strong>Reducción de latencia</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Todos los valores de recall calibrados al 95% a k=10; concurrencia = 100.</em></p>
<p><strong>Hallazgos clave:</strong></p>
<ul>
<li>Hasta <strong>×1.84 más de QPS</strong> y <strong>hasta un −38% de latencia P99</strong> frente a HNSW SQ8, al mismo 95% de recall.</li>
<li>Las ganancias son mayores en los conjuntos de datos de mayor dimensión y mayor escala (Bioasq 1024D, OpenAI 5M) — exactamente donde el costo de mover vectores de dimensionalidad completa a través de la memoria afecta más, y donde la reducción de dimensionalidad de LeanVec rinde más.</li>
<li>SVS LeanVec también <strong>superó a HNSW FP16</strong> en todos los conjuntos de datos aquí — a pesar de que FP16 almacena cada dimensión a 16 bits sin ninguna reducción de dimensionalidad.</li>
</ul>
<p>Pero el 95% es solo un punto en la curva — y <strong>la ventaja de SVS crece a medida que se exige un recall más alto.</strong> Como muestra la figura de la introducción, el rendimiento de SVS LeanVec disminuye suavemente a medida que sube el recall, mientras que el de HNSW SQ8 cuantizado se desploma. Los números de Cohere-1M hacen concreta la divergencia:</p>
<table>
<thead>
<tr><th><strong>Objetivo de recall</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>La ventaja de SVS <strong>crece de ×1.4 al 95% de recall a ×1.9 al 98% y ×4.6 al 99%.</strong> Para el 99%, el rendimiento de HNSW SQ8 se ha desplomado a aproximadamente una <strong>quinta parte</strong> de su valor al 95%, y su latencia P99 se ha más que <strong>cuadruplicado</strong> — la ventana de búsqueda que necesita sobre vectores cuantizados es así de amplia — mientras que SVS LeanVec ha cedido mucho menos.</p>
<p>El mismo patrón se mantiene en todos los conjuntos de datos, y en los más grandes y de mayor dimensión es aún más marcado: <strong>con la configuración de búsqueda utilizada aquí, el rendimiento de HNSW SQ8 se desploma a medida que se acerca a la parte superior del rango de recall</strong>, deteniéndose por debajo de los objetivos más altos en OpenAI-500K, OpenAI-5M y Bioasq. OpenAI-5M lo muestra claramente:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec lidera en rendimiento (izquierda) y latencia (derecha) a lo largo del rango de recall; HNSW SQ8 va detrás en todo momento, y HNSW FP16 solo cierra la brecha en el nivel más alto de recall (más sobre esto a continuación).</em></p>
<p>Eso deja a <strong>HNSW FP16</strong> como la alternativa de mayor fidelidad — pero conlleva el costo de memoria completo de 16 bits por dimensión de HNSW, y SVS lo iguala o supera incluso allí:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec mantiene 7,252 QPS frente a los 4,873 de FP16 — una <strong>ventaja del 49% en QPS y una latencia P99 un 28% menor</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4,523 QPS / 35.95 ms P99 frente a FP16 3,868 QPS / 42.14 ms — superior en ambas.</li>
<li><strong>OpenAI 5M, 99%:</strong> el único caso donde FP16 gana (1,186 QPS / 114.28 ms frente a 1,011 QPS / 131.44 ms). La agresiva reducción de dimensionalidad de 6× que usamos necesita una ventana de búsqueda amplia a esta escala. SVS LeanVec expone la dimensión LeanVec exactamente para esto — una reducción más suave (÷3 o ÷4 en lugar de ÷6) intercambia algo de memoria por velocidad, y es el primer parámetro que ajustaríamos aquí.</li>
</ul>
<p>Señalamos esa excepción deliberadamente: en OpenAI-5M, en el extremo superior del rango, FP16 se adelanta por poco — un parámetro ajustable de la dimensión LeanVec, no un límite fundamental. En cualquier otro lugar, a lo largo de todo el rango de recall, <strong>la curva de SVS LeanVec se mantiene en la cima.</strong></p>
<p><strong>Bioasq es simplemente un conjunto de datos difícil:</strong> con el grado máximo de grafo utilizado aquí, ningún índice alcanza un recall de 0.99 — ni siquiera HNSW FP16 — pero a lo largo del rango que sí soporta, SVS LeanVec sigue liderando en rendimiento y supera en recall a HNSW SQ8.</p>
<p>Estos números son el resultado de extremo a extremo de la pila completa de SVS LeanVec — el grafo Vamana, la reducción de dimensionalidad de LeanVec y el refinamiento integrado con cuantización LVQ, en una implementación optimizada para x86 — no un intento de aislar cuánto aporta cada componente. Lo que importa en la práctica es el efecto combinado, y estos números lo reflejan.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">El panorama del TCO: memoria y rendimiento por GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La velocidad es la mitad de la historia; la otra mitad es lo que cuesta mantener esa velocidad en línea — y como señalamos al principio, la memoria es donde se va la mayor parte de la factura. La huella aproximada por vector es fácil de calcular (con dimensionalidad <em>d</em>): HNSW FP16 almacena ~2·<em>d</em> bytes, HNSW SQ8 ~<em>d</em>, y <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — por lo que SVS debería quedar muy por debajo de FP16 y cerca de SQ8. Además, cada índice de grafo almacena listas de vecinos por nodo (≈ grado de salida × 4 bytes/nodo — el grado de Vamana, o 2·M para HNSW): un costo independiente de la dimensión que importa más a <em>d</em> baja y se desvanece con dimensionalidad alta y una M modesta.</p>
<p>Esto es lo que realmente medimos: la <strong>memoria residente del índice cargado mientras atiende consultas</strong> — el número que determina su costo continuo en Milvus, ya que es lo que cada QueryNode mantiene en RAM, decidiendo cuántos vectores caben por nodo y multiplicándose con cada réplica que cargue.</p>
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
<p><em>Memoria residente del índice vectorial cargado y sirviendo en el QueryNode (métrica</em> <code translate="no">_vector_index_</code> <em>reportada por Milvus), medida en el host de referencia. Configuración de SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, dimensión LeanVec = 256 (Cohere / OpenAI) y 512 (Bioasq).</em></p>
<p>Una nota sobre el transitorio: cargar un índice en un QueryNode requiere brevemente más que su huella residente mientras el segmento se lleva a la memoria — pero esa sobrecarga es proporcionalmente similar en los tres índices, por lo que la clasificación no cambia: el pico de SVS LeanVec durante la carga se mantiene muy por debajo del de HNSW FP16, igualando su ventaja de huella en estado estable.</p>
<p>En todos los conjuntos de datos, <strong>la huella de servicio de SVS LeanVec es del 57–68% de la de HNSW FP16</strong> — mientras iguala o supera a FP16 en rendimiento en cada nivel de recall — y se sitúa en el mismo régimen de bajo consumo de memoria que HNSW SQ8 (dentro de ~10–20% de ella), la opción más económica. Ese es el punto central: velocidad de clase FP16 o mejor con una memoria cercana a la de SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Rendimiento por GiB: donde se encuentran la velocidad y el costo</h3><p>Lo que esa huella realmente le compra se ve más claro al dividir el rendimiento por ella: <strong>consultas por segundo por GiB de índice</strong> — cuánto rendimiento le compra cada GiB de RAM. Cuanto más alto, más barato. Aquí está al 99% de recall, donde las historias de memoria y velocidad se combinan:</p>
<table>
<thead>
<tr><th><strong>Conjunto de datos</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>se detiene por debajo del 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>se detiene por debajo del 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS al 99% de recall, concurrencia 100) ÷ (memoria residente del índice en GiB). Bioasq se omite aquí — ningún índice alcanza el 99% de recall en él (ver la nota anterior). SQ8 se detiene por debajo del 99% en ambos conjuntos de datos de OpenAI.</em></p>
<p><strong>SVS LeanVec ofrece entre 1.5 y 2.3× más consultas por segundo por GiB que HNSW FP16 al 99% de recall.</strong> La métrica favorece a SVS no por aritmética, sino porque SVS es el único índice aquí que es simultáneamente <em>rápido</em> (numerador) y <em>pequeño</em> (denominador) a alto recall — FP16 es rápido pero hambriento de memoria; SQ8 es pequeño pero no puede alcanzar el 99% en la mayoría de los conjuntos de datos. La ilustración más clara es OpenAI-5M: aunque FP16 registra un QPS bruto ligeramente <em>más alto</em> allí (1,186 vs 1,011), SVS sigue ofreciendo ~1.5× más rendimiento por GiB, porque lo hace en 9.0 GiB en lugar de 15.6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Tiempo de Carga<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Una dimensión práctica más: <strong>tiempo de construcción y carga.</strong> Debido a que LeanVec construye una estructura más pequeña y más comprimida, SVS LeanVec también carga más rápido que HNSW — y su modo OOD opcional permite intercambiar parte de esa velocidad de construcción por un mejor rendimiento de consultas, por lo que medimos ambas configuraciones. Consulte la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentación de SVS Vamana</a> para obtener detalles sobre cómo desactivar el modo OOD para acelerar el rendimiento de construcción cuando el rendimiento de consultas es menos crítico.</p><table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (sin OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Tiempo total de construcción/carga; los valores × son relativos a HNSW FP16. Los resultados de las consultas en el resto de esta publicación utilizan la construcción OOD.</em></p>
<p>Dos patrones claros:</p>
<ul>
<li><strong>Con OOD desactivado, SVS LeanVec carga entre un 22 % y un 39 % más rápido que HNSW en todos los conjuntos de datos que probamos</strong> — el beneficio directo de construir una estructura más pequeña, de menor dimensionalidad y con una cuantización más agresiva.</li>
<li><strong>Con OOD activado, el panorama es mixto</strong> — desde aproximadamente el mismo nivel que HNSW (OpenAI-5M) hasta muy por encima en Bioasq (~1.9× el tiempo de construcción de HNSW FP16). OOD añade trabajo en tiempo de construcción para mejorar la representación y lograr consultas más rápidas: una compensación real.</li>
</ul>
<p>El resultado es una elección entre las dos opciones de construcción de LeanVec: <strong>LeanVec ID se construye mucho más rápido que HNSW y ofrece un rendimiento de consultas cercano al de OOD con una recuperación (~95 %) estándar</strong>, mientras que <strong>OOD dedica más tiempo de construcción para aventajarse aún más en las consultas, y cada vez más en los objetivos de recuperación más altos.</strong> Opte por ID cuando el tiempo de construcción sea importante o los objetivos de recuperación sean moderados; opte por OOD cuando desee el máximo rendimiento de consultas con una recuperación alta.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">¿Qué índice debería usar realmente?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Su situación</strong></th><th><strong>Use esto</strong></th><th><strong>Por qué</strong></th></tr>
</thead>
<tbody>
<tr><td>Una recuperación de ~95 % es suficiente y el presupuesto de memoria es el más ajustado</td><td>SVS LeanVec <em>o</em> HNSW SQ8</td><td>Ambas son económicas; SVS le ofrece más QPS y menor latencia con la misma recuperación, y le deja margen para aumentar la recuperación más adelante sin rediseñar la arquitectura.</td></tr>
<tr><td>Necesita una recuperación del 98–99 %</td><td>SVS LeanVec</td><td>HNSW SQ8 o se desploma en rendimiento o no puede calibrarse al objetivo en absoluto; SVS se mantiene rápido y lo consigue.</td></tr>
<tr><td>Actualmente usa HNSW FP16 para una recuperación alta</td><td>SVS LeanVec</td><td>Iguala o supera el QPS y la latencia de FP16 con una fracción de la memoria: la ventaja más clara en términos de TCO en nuestros datos.</td></tr>
<tr><td>Consultas transmodales / con distribución desplazada</td><td>SVS LeanVec (OOD, la opción predeterminada)</td><td>Las proyecciones separadas de base y consulta de OOD son más útiles cuando las consultas y los vectores indexados siguen distribuciones diferentes.</td></tr>
<tr><td>Construcciones más rápidas o recuperación de ~95 %</td><td>SVS LeanVec con OOD desactivado (ID)</td><td>Se construye más rápido que la opción predeterminada, con un rendimiento de consultas cercano al de OOD en niveles de recuperación estándar.</td></tr>
<tr><td>Recuperación muy alta a muy gran escala (multi-M, alta dimensionalidad)</td><td>SVS LeanVec, ajuste la dimensión de LeanVec</td><td>Una reducción de dimensionalidad más suave intercambia un poco de memoria por rendimiento; es el único lugar donde FP16 sin cuantizar aún puede tomar ventaja.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Conclusión<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La historia habitual con la compresión de índices vectoriales es «intercambie recuperación o latencia por menos memoria: elija dos». SVS LeanVec cambia significativamente esa dinámica en la mayoría de las cargas de trabajo que probamos: supera a HNSW SQ8 con una recuperación del 95 % y se distancia aún más a medida que se exige una recuperación más alta, donde el rendimiento de HNSW cuantizado se desploma; y sigue siendo más rápido que HNSW FP16, con una huella de memoria cercana al extremo inferior de la escala, que es lo que determina hasta dónde y con qué asequibilidad puede escalar.</p>
<p>Si hoy está ejecutando HNSW (cuantizado o no) y la recuperación le importa, vale la pena hacer una prueba comparativa de SVS LeanVec con sus propios datos. Consulte la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentación de SVS Vamana</a> para empezar, y cuéntenos cómo le va en la <a href="https://milvus.io/community">comunidad de Milvus</a>: leemos todos los benchmarks que nos envíe.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Agradecimientos<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Queremos agradecer a todos los integrantes de Intel y Zilliz que trabajaron juntos para incorporar la biblioteca Intel SVS a Milvus. Por parte de Intel, esto incluye a Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev y Yue Jiao; por parte de Zilliz, a Li Liu, Alexandr Guzhva y a todos los equipos de Knowhere y Milvus, que integraron y validaron SVS en Knowhere y Milvus.</p>
