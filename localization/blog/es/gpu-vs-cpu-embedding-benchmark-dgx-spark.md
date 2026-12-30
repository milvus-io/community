---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  ¿Cuánto más rápida es una GPU que una CPU para Embedding? Un benchmark de DGX
  Spark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  En DGX Spark, los datos incrustados BF16 en GPU fueron 18–24 veces más rápidos
  que en CPU y mantuvieron un QPS de 24–51 veces superior bajo un presupuesto de
  P95 de 50 ms.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Esta es la segunda publicación de nuestra serie sobre cómo elegir hardware para un pipeline de búsqueda vectorial. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">La Parte 1</a> comparó los índices de CPU y GPU para la búsqueda vectorial en Milvus. Esta publicación cubre el paso que viene antes de la búsqueda: convertir documentos, imágenes y consultas de usuarios en embeddings.</em></p>
<p>Si alojas por tu cuenta un modelo de embeddings de código abierto, la pregunta del hardware surge dos veces. Durante la ingesta, generas embeddings de miles o millones de elementos, y lo que importa es el tiempo total de ejecución. Durante el servicio en línea, cada consulta de usuario debe convertirse en embedding dentro de un presupuesto de latencia, y la pregunta pasa a ser cuántas solicitudes puede manejar una sola máquina. ¿Vale la pena una GPU para alguna de las dos tareas? Y si cambias a BF16 para ir más rápido, ¿sufre la calidad de recuperación?</p>
<p>Para averiguarlo, ejecutamos un modelo de texto, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, y un modelo de imagen, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, en un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> en tres configuraciones: CPU FP32, GPU FP32 y GPU BF16. Esto es lo que haríamos según los resultados:</p>
<ul>
<li><p><strong>Ingesta masiva: genera embeddings en una GPU y ajusta el tamaño del lote.</strong> La generación de embeddings de los conjuntos de datos completos fue unas 7 veces más rápida en GPU FP32 y de 19 a 24 veces más rápida en GPU BF16 que en CPU FP32. El tamaño de lote más rápido cambió según el modelo y la precisión, así que un lote más grande no es automáticamente mejor.</p></li>
<li><p><strong>Servicio en línea con tráfico constante: usa una GPU con agrupación dinámica.</strong> Con un presupuesto de latencia P95 de 50 ms, la GPU BF16 sirvió 51 veces las solicitudes por segundo de la CPU para texto y 24 veces para imágenes. Para texto, la agrupación dinámica por sí sola aumentó el rendimiento de GPU BF16 7.8 veces en comparación con el manejo de solicitudes una a la vez.</p></li>
<li><p><strong>Tráfico ligero: mide primero tu CPU.</strong> Dentro de un presupuesto P95 de 50 ms, la CPU sostuvo unas 48 solicitudes de texto por segundo y 26 solicitudes de imagen por segundo. Si tu tráfico se mantiene en ese rango, una CPU puede ser suficiente.</p></li>
<li><p><strong>BF16: valida con tus propios datos, pero espera pocos cambios.</strong> Los vectores BF16 difieren numéricamente de los FP32, pero el Recall@10 de SciFact fue idéntico en las tres configuraciones, y la precisión de Imagenette difirió en una imagen de 3,925.</p></li>
</ul>
<p>¿Ya estás generando embeddings en una GPU y no ves mucha mejora? Salta a <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">Qué comprobar si la generación de embeddings en GPU no es mucho más rápida</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Cómo ejecutamos el benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Probamos dos cargas de trabajo de embeddings comunes en el mismo DGX Spark:</p>
<ul>
<li><p><strong>Embeddings de texto con <code translate="no">BGE-base-en-v1.5</code>.</strong> Produce vectores de 768 dimensiones, con entradas truncadas a 512 tokens. Las ejecuciones fuera de línea generaron embeddings de los títulos y resúmenes de 5,183 artículos del conjunto de datos <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>. Las ejecuciones en línea usaron consultas cortas extraídas de las 300 consultas de prueba de SciFact.</p></li>
<li><p><strong>Embeddings de imagen con <code translate="no">CLIP ViT-B/32</code>.</strong> Produce vectores de 512 dimensiones. Las ejecuciones fuera de línea generaron embeddings de las 3,925 imágenes JPEG en la partición de validación de <a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). Las ejecuciones en línea enviaron un JPEG comprimido por solicitud, decodificado y redimensionado a la entrada de 224×224 del modelo durante la prueba.</p></li>
</ul>
<p>Comparamos tres configuraciones:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Configuración</th><th>Se ejecuta en</th><th>Precisión</th><th>Rol en la comparación</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>Punto flotante de 32 bits</td><td>Línea base de CPU</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>Punto flotante de 32 bits (TF32 desactivado)</td><td>CPU vs. GPU con la misma precisión</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Ganancia de velocidad gracias a la menor precisión, y su efecto en la calidad</td></tr>
</tbody>
</table>
</div>
<p>Las tres configuraciones ejecutaron una copia residente del modelo y usaron los mismos 10 núcleos de CPU en el lado de la inferencia. Calentamos cada modelo antes de medir, desactivamos TF32 para GPU FP32, e hicimos que cada configuración devolviera vectores FP32 normalizados.</p>
<p>Probamos BF16 por separado porque las operaciones matemáticas de 16 bits se ejecutan más rápido en las GPU que lo admiten, pero la menor precisión cambia ligeramente los valores de los vectores. Por eso vale la pena comprobar si los resultados de recuperación también cambian.</p>
<p>El benchmark cubre dos escenarios:</p>
<ul>
<li><p><strong>Ingesta fuera de línea.</strong> El llamador agrupa los elementos en lotes. Medimos la latencia de un solo elemento y el tiempo para generar embeddings de un conjunto de datos completo.</p></li>
<li><p><strong>Servicio en línea.</strong> Cada solicitud lleva un elemento. Probamos el servidor manejando solicitudes una a la vez y con agrupación dinámica en el lado del servidor.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figura 1: La ingesta fuera de línea envía lotes que prepara el llamador. El servicio en línea recibe solicitudes de un solo elemento, que el servidor puede agrupar en lotes." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Figura 1: La ingesta fuera de línea envía lotes que prepara el llamador. El servicio en línea recibe solicitudes de un solo elemento, que el servidor puede agrupar en lotes.</span>
  </span>
</p>
<p>Una nota sobre el alcance: todas las pruebas se ejecutaron en un DGX Spark (GB10), cuya CPU y GPU comparten 128 GB de memoria. La línea base de CPU usó 10 de sus 20 núcleos Arm, y ambos modelos son de tamaño base. Una CPU diferente, una GPU diferente o un modelo más grande cambiarán las proporciones, así que trátalas como un punto de referencia en lugar de una constante.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Ingesta fuera de línea: cuánto tiempo ahorra una GPU<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">La latencia de un solo elemento ya favorece a la GPU</h3><p>Tomamos 300 muestras de texto y 300 muestras de imagen y ejecutamos cinco rondas por configuración, un elemento a la vez: cada elemento comenzaba solo después de que el anterior hubiera devuelto su resultado. Informamos la mediana (P50) y el percentil 95 (P95), que muestra la latencia de cola.</p>
<p><strong>Latencia de un solo elemento, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32 (imagen)</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>Para texto, la latencia mediana bajó de unos 67 ms en CPU FP32 a poco más de 10 ms en GPU FP32 y unos 3.5 ms en GPU BF16. Para imágenes, bajó de 16.28 ms a 6.65 ms y 3.07 ms. Incluso con un elemento a la vez, la GPU es claramente más rápida.</p>
<p>Sin embargo, los trabajos de ingesta reales no ejecutan un elemento a la vez. Agrupan los elementos en lotes, que es donde el paralelismo de una GPU tiene más margen para dar resultados.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Tiempo de ejecución del conjunto de datos completo</h3><p>El tamaño del lote es el número de elementos que el modelo procesa en una sola llamada de inferencia. Un lote demasiado pequeño deja la computación inactiva. Un lote demasiado grande se topa con límites como la memoria de la GPU, la longitud de la entrada y la velocidad a la que el preprocesamiento puede alimentar al modelo. Así que probamos tamaños de lote de 1, 8, 32 y 64. Cada configuración procesó el conjunto de datos completo en el mismo orden, tres rondas por tamaño de lote. Elegimos el tamaño de lote con el tiempo de ejecución mediano más rápido y luego ejecutamos tres rondas más con él para confirmarlo. La medición incluye el lote parcial final.</p>
<p>Las ejecuciones fuera de línea usaron cuatro trabajadores de preprocesamiento persistentes y una instancia del modelo. La medición de imágenes comenzó con JPEG comprimidos en memoria y cubrió decodificación, preprocesamiento, inferencia, transferencia de datos y normalización, terminando cuando todos los vectores eran legibles en la memoria de la CPU. La E/S de disco, la carga del modelo, la inserción de vectores y la construcción del índice no se incluyeron.</p>
<p><strong>Tiempo para generar embeddings del conjunto de datos completo</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo (tamaño del conjunto de datos)</th><th>Configuración</th><th>Tamaño de lote más rápido probado</th><th>Tiempo del conjunto de datos completo</th><th>Aceleración vs. CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5,183 elementos)</td><td>CPU FP32</td><td>1</td><td>370.76 s</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5,183 elementos)</td><td>GPU FP32</td><td>8</td><td>51.33 s</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5,183 elementos)</td><td>GPU BF16</td><td>8</td><td>15.68 s</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925 imágenes)</td><td>CPU FP32</td><td>64</td><td>36.62 s</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925 imágenes)</td><td>GPU FP32</td><td>64</td><td>5.35 s</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925 imágenes)</td><td>GPU BF16</td><td>32</td><td>1.96 s</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>Para 5,183 elementos de texto, GPU FP32 redujo el tiempo total de 370.76 s a 51.33 s (7.22×), y GPU BF16 lo redujo a 15.68 s (23.64×). Para 3,925 imágenes, GPU FP32 lo redujo de 36.62 s a 5.35 s (6.85×), y GPU BF16 a 1.96 s (18.65×), es decir, unas 2,000 imágenes por segundo.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Por qué un lote más grande no siempre es más rápido</h3><p>El mejor tamaño de lote varió según el modelo y la configuración:</p>
<ul>
<li><p>En <code translate="no">CLIP ViT-B/32</code> con GPU BF16, pasar del tamaño de lote 8 a 32 redujo el tiempo total de 2.57 s a 1.99 s, pero pasar a 64 lo aumentó ligeramente, a 2.02 s.</p></li>
<li><p>En <code translate="no">BGE-base-en-v1.5</code> con GPU BF16, los tamaños de lote 8 y 64 terminaron casi al mismo tiempo: 15.81 s y 15.82 s.</p></li>
<li><p>En <code translate="no">BGE-base-en-v1.5</code> con CPU FP32, el tamaño de lote 1 fue la configuración más rápida que probamos.</p></li>
</ul>
<p>No existe un único mejor tamaño de lote para todos los modelos, longitudes de entrada, hardware y pipelines. Prueba algunos tamaños con tus propias entradas antes de decidir una configuración de ingesta.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Servicio en línea: cuántas solicitudes caben en un presupuesto de latencia<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El tráfico en línea funciona de manera diferente a la ingesta. El llamador no puede preparar lotes; los usuarios envían solicitudes de forma independiente, un elemento cada una, y a menudo llegan nuevas solicitudes mientras las anteriores todavía se están ejecutando o esperando en una cola.</p>
<p>Un QPS alto solo es útil si las solicitudes terminan a tiempo. Un servidor puede presumir de un número alto de QPS mientras las solicitudes esperan en una cola larga, lo cual no ayuda a una aplicación en tiempo real. Lo que importa es el mayor rendimiento que el servidor puede mantener dentro de un presupuesto de latencia, así que medimos dos métricas juntas:</p>
<ul>
<li><p><strong>Latencia P95:</strong> el 95% de las solicitudes terminan dentro de este tiempo.</p></li>
<li><p><strong>QPS:</strong> solicitudes completadas con éxito por segundo.</p></li>
</ul>
<p>Establecimos dos presupuestos P95 para el servicio de embeddings: 50 ms y 100 ms. La medición abarcó desde el momento en que el cliente envió una solicitud hasta que recibió el vector completo, incluidos la cola, el preprocesamiento, la inferencia y la respuesta. El cliente y el servidor se ejecutaron en la misma máquina, se comunicaron mediante TCP loopback, y cada uno tenía su propio conjunto de 10 núcleos de CPU.</p>
<p>Estos presupuestos cubren únicamente el servicio de embeddings. Una solicitud RAG completa también necesita tiempo para la red, la búsqueda vectorial y la generación del LLM.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Cómo encontrar el rango de carga con concurrencia fija</h3><p>Antes de medir el rendimiento, encontramos el rango de trabajo de cada configuración con pruebas de concurrencia fija. La concurrencia fija mantiene un número determinado de solicitudes en vuelo: en cuanto una termina, el cliente envía otra. Aumentamos ese número paso a paso, ejecutamos cada nivel durante 60 segundos y lo repetimos tres veces. En CPU FP32, por ejemplo, el presupuesto P95 de 50 ms se mantuvo hasta con 3 solicitudes concurrentes para texto y 2 para imágenes. A 100 ms, los niveles más altos que probamos y que aún cumplían el presupuesto fueron 8 y 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Rendimiento sostenido bajo un presupuesto de latencia</h3><p>A continuación, simulamos llegadas independientes. El cliente envió solicitudes a intervalos aleatorios, sin importar si las solicitudes anteriores habían devuelto su resultado. Cada tasa de envío se ejecutó durante cinco minutos, repetida tres veces con semillas aleatorias diferentes. Una tasa se consideró sostenible solo si cumplía las cuatro condiciones:</p>
<ol>
<li><p>Las tres rondas se mantuvieron dentro del presupuesto P95.</p></li>
<li><p>Los fallos y los tiempos de espera agotados (timeouts) se mantuvieron en o por debajo del 0.1% en cada ronda.</p></li>
<li><p>El servidor siguió el ritmo de la tasa de envío del cliente.</p></li>
<li><p>La cola no siguió creciendo.</p></li>
</ol>
<p>Para cada configuración, probamos tanto el manejo uno a la vez como la agrupación dinámica, y luego informamos el QPS sostenible más alto, usando la mediana de las tres rondas. Cada solicitud lleva una entrada, así que el QPS aquí equivale a vectores producidos por segundo.</p>
<p><strong>QPS sostenible más alto dentro del presupuesto P95</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modelo</th><th>Presupuesto P95</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2,467.15</td></tr>
<tr><td>BGE-base-en-v1.5 (texto)</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2,488.39</td></tr>
<tr><td>CLIP ViT-B/32 (imagen)</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32 (imagen)</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table>
</div><p>Con un presupuesto de 50 ms, la GPU FP32 sirvió 16,92× el QPS de la CPU para texto y 13,21× para imágenes. La GPU BF16 sirvió 51,31× para texto y 23,83× para imágenes. Al duplicar el presupuesto a 100 ms, el rendimiento de texto de la CPU subió de 48 a 76 QPS, pero la GPU BF16 apenas se movió, de 2,467 a 2,488.</p>
<p>La capacidad de cómputo de la GPU es solo parte de la historia. Cómo el servidor programa las solicitudes entrantes también marcó una gran diferencia.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Batching dinámico: cómo una GPU se mantiene al día con solicitudes de una en una</h3><p>Las GPU funcionan mejor con lotes, pero los clientes en línea envían un elemento por solicitud. Si el servidor ejecuta cada solicitud en cuanto llega, la mayor parte de la capacidad paralela de la GPU queda inactiva. El batching dinámico es la solución habitual. El servidor mantiene las solicitudes entrantes en una cola durante un período muy corto, agrupa lo que haya llegado en un solo lote, ejecuta la inferencia una vez y envía cada resultado a su solicitante.</p>
<p>Para <code translate="no">BGE-base-en-v1.5</code> en GPU BF16 con presupuesto de 50 ms, manejar solicitudes de una en una alcanzó un máximo de 316.62 QPS. Con batching dinámico (espera máxima de 3 ms y tamaño máximo de lote de 16), el rendimiento sostenido subió a 2,467.15 QPS, 7.8× más. La peor latencia P95 en las tres rondas fue de 36.94 ms, dentro del presupuesto de 50 ms. El batching dinámico es una de las principales razones por las que la GPU se adelantó tanto en línea.</p>
<p>No ayuda en todos los casos. Esperar a llenar un lote consume parte del presupuesto de latencia. Si las solicitudes llegan muy espaciadas, la espera puede costar más de lo que ahorra el batching.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">¿BF16 Reduce la Calidad de Recuperación?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Las incrustaciones más rápidas solo ayudan si la calidad de recuperación se mantiene. Así que comprobamos si los vectores de cada configuración se comportaban de manera diferente en una tarea de recuperación de texto y una tarea de clasificación de imágenes.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Recuperación de texto en SciFact</h3><p>Usamos las 300 consultas de prueba de SciFact. Cada configuración incrustó las consultas y los documentos con su propia precisión. Las tres ejecutaron la misma búsqueda de producto interno exacta en la CPU en FP32, por lo que la configuración del índice aproximado no pudo afectar la comparación; solo diferían las incrustaciones.</p>
<ul>
<li><p><strong>Recall@10:</strong> la proporción de documentos relevantes de cada consulta que aparecen en los 10 primeros resultados.</p></li>
<li><p><strong>nDCG@10:</strong> tiene en cuenta tanto si aparecen documentos relevantes como el puesto que ocupan.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>El Recall@10 fue idéntico en las tres configuraciones. El nDCG@10 no bajó con BF16; resultó ligeramente más alto (0.7424 vs. 0.7404), una diferencia lo bastante pequeña como para considerar que no hubo cambios.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Clasificación de imágenes en Imagenette</h3><p>Usamos las 3,925 imágenes de validación de Imagenette. Las incrustaciones de texto de los 10 nombres de clase provinieron de CPU FP32 en todos los casos. Cada configuración incrustó las imágenes, y a cada imagen se le asignó la clase con mayor similitud. Evaluamos la precisión top-1.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrica</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Precisión top-1 en Imagenette</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>Predicciones correctas (3,925 en total)</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>La precisión fue esencialmente la misma en las tres configuraciones. BF16 clasificó correctamente una imagen más.</p>
<p>Los vectores BF16 difieren numéricamente de los vectores FP32, pero en estos modelos, conjuntos de datos y tareas, no vimos una caída en las métricas posteriores. Eso no significa que BF16 nunca afecte la calidad en otros modelos o datos. Si la precisión es importante para su aplicación, compare BF16 con FP32 con sus propios datos y tareas de recuperación reales.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">Cómo Elegir CPU o GPU para Incrustaciones<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Carga de trabajo</th><th>Por dónde empezar</th></tr>
</thead>
<tbody>
<tr><td>Ingesta masiva o relleno histórico</td><td>GPU. Pruebe algunos tamaños de lote y pruebe BF16 después de una verificación de calidad.</td></tr>
<tr><td>Servicio en línea con tráfico constante o alto</td><td>GPU con batching dinámico. Ajuste la espera máxima y el tamaño máximo de lote según su tasa de llegada y su presupuesto de latencia.</td></tr>
<tr><td>Servicio en línea con tráfico ligero</td><td>Mida primero la capacidad de la CPU con tráfico realista. Es posible que ya cumpla sus objetivos de latencia y QPS.</td></tr>
<tr><td>Aplicaciones sensibles a la precisión</td><td>Establezca una línea base FP32 y luego compare BF16 en Recall@K, calidad de clasificación y consultas reales, no solo diferencias vectoriales brutas.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">Qué Revisar si la Incrustación con GPU No Es Mucho Más Rápida<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Una queja común es esta: alguien mueve un modelo de incrustación a una GPU, lo sirve una solicitud a la vez, y ve que la utilización de la GPU se mantiene baja mientras el rendimiento apenas mejora. Con base en estos resultados, revise cinco cosas:</p>
<ol>
<li><p><strong>¿Se incrustan los elementos uno a la vez?</strong> Para la ingesta, envíe lotes. Para el servicio en línea, active el batching dinámico. En esta prueba, el batching dinámico elevó el rendimiento de texto de GPU BF16 de 316.62 a 2,467.15 QPS.</p></li>
<li><p><strong>¿Está ajustado el tamaño del lote?</strong> Un tamaño demasiado pequeño deja la GPU inactiva. Demasiado grande topa con límites de memoria, longitud de entrada o preprocesamiento. Pruebe algunos tamaños, como hicimos con 1, 8, 32 y 64.</p></li>
<li><p><strong>¿El preprocesamiento puede seguir el ritmo?</strong> La tokenización de texto y la decodificación de imágenes ocurren antes de que el modelo se ejecute, y su velocidad limita cuánto ayuda un lote más grande. Nuestras ejecuciones fuera de línea usaron cuatro trabajadores de preprocesamiento persistentes.</p></li>
<li><p><strong>¿Sigue usando FP32?</strong> GPU BF16 terminó los conjuntos de datos completos aproximadamente 3× más rápido que GPU FP32 (15.68 s vs. 51.33 s para texto, 1.96 s vs. 5.35 s para imágenes). Verifique la calidad antes de cambiar.</p></li>
<li><p><strong>¿El tráfico es demasiado escaso para formar lotes?</strong> Con pocas solicitudes, el batching dinámico tiene poco que agrupar, y la espera consume su presupuesto de latencia. A ese nivel, una CPU puede servir su tráfico igual de bien.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusión<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En este DGX Spark, una GPU redujo el tiempo de incrustación para la ingesta masiva y sirvió muchas más solicitudes en línea dentro del mismo presupuesto de latencia, siempre que el trabajo llegara en lotes. BF16 añadió otra gran aceleración sin una caída medible de calidad en nuestras dos tareas. Una CPU todavía tiene su lugar: para tráfico en línea ligero, puede cumplir sus objetivos sin hardware adicional.</p>
<p>La incrustación es la primera mitad del pipeline. Para la mitad de búsqueda, consulte <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Parte 1: ¿Es una GPU siempre más rápida que una CPU para la búsqueda vectorial?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Haga una Prueba de Rendimiento de Incrustación con Sus Propios Datos<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>La <a href="https://milvus.io/docs/embeddings.md">biblioteca de modelos PyMilvus</a> envuelve modelos de código abierto como Sentence Transformers y BGE-M3, por lo que puede generar incrustaciones e insertarlas en Milvus desde un solo script.</p></li>
<li><p>Únase a la <a href="https://milvus.io/slack">comunidad de Slack de Milvus</a> para comparar configuraciones de incrustación y notas de benchmark con otros desarrolladores.</p></li>
<li><p><a href="https://milvus.io/office-hours">Reserve una sesión gratuita de Milvus Office Hours</a> para revisar su pipeline con nuestros ingenieros.</p></li>
</ul>
