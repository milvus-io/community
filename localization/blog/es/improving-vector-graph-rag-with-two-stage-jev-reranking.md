---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Mejorando el RAG de gráfico vectorial con reordenamiento Jev de dos etapas
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  Vector Graph RAG combina la recuperación multi-salto en Milvus con el
  reranking Jev en dos etapas para mejorar el recall de evidencia y el
  equilibrio calidad-latencia observado.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>En <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLMs en la búsqueda agéntica</a>, probamos Jev, un modelo que devuelve decisiones estructuradas, en tareas como decidir cuándo un agente de búsqueda debe detenerse y reordenar sus memorias. Estos juicios ocurren con frecuencia en un flujo de trabajo de búsqueda, donde la aplicación a menudo solo necesita una puntuación o una respuesta de sí/no.</p>
<p>Esta vez, hemos continuado ese trabajo en <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, nuestro proyecto de código abierto para recuperación multi-salto con Milvus. Almacena entidades, relaciones y pasajes fuente en Milvus, vinculados por IDs. La búsqueda vectorial encuentra los puntos de partida, y las consultas por ID expanden el grafo conectado sin necesidad de una base de datos de grafos separada.</p>
<p>El diseño original ya ofrecía una sólida recuperación multi-salto con una única pasada de selección de relaciones mediante LLM. Queríamos preservar esa calidad de recuperación mientras reducíamos el tiempo de reordenamiento. Nuestra primera integración de Jev mantuvo intactas las búsquedas en Milvus y la expansión del grafo; la versión más reciente también evalúa los pasajes fuente que devuelven esas relaciones.</p>
<p>Ahora hemos integrado un pipeline de Jev de dos etapas en el proyecto. Jev primero selecciona las relaciones, luego ordena sus pasajes fuente junto con los candidatos de la búsqueda vectorial directa. En MuSiQue y 2Wiki, el pipeline actualizado mejoró el Recall@5 promedio de Jev 1.13 en 6,03 puntos porcentuales. Jev 1.14 de dos etapas alcanzó el 86,61 %, el más alto entre las configuraciones que comparamos.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">Qué cambia con el reordenamiento de Jev de dos etapas<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El pipeline actualizado mantiene la misma búsqueda de entidades, búsqueda de relaciones y expansión del grafo. Luego, Jev toma dos conjuntos de decisiones.</p>
<p><strong>La etapa 1 selecciona las relaciones.</strong> Jev puntúa las relaciones expandidas en función de la pregunta. Necesita preservar las conexiones que conducen a la evidencia, incluidas las relaciones intermedias que por sí solas no pueden responder la pregunta. Recuperamos las fuentes de esas relaciones y las fusionamos con los pasajes encontrados mediante la búsqueda vectorial directa. Tras la deduplicación, ambas rutas de recuperación contribuyen al conjunto de pasajes candidatos.</p>
<p><strong>La etapa 2 ordena los pasajes.</strong> Jev evalúa los pasajes candidatos completos y puntúa en qué medida ayudan a responder la pregunta. Usamos esas puntuaciones para ordenar los resultados finales de la recuperación.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Cómo encajan las dos etapas de Jev en Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La recuperación multi-salto necesita conectar hechos que pueden estar distribuidos en varios pasajes y expresados con nombres diferentes. Un pasaje relevante puede ser difícil de encontrar si la pregunta omite la entidad que lo vincula con la respuesta. Vector Graph RAG combina la búsqueda semántica con las relaciones entre entidades para que la recuperación pueda seguir esas conexiones.</p>
<p>Durante la indexación, extraemos entidades y relaciones del texto fuente. Las entidades, las relaciones y los pasajes se almacenan por separado en Milvus y se vinculan mediante IDs. Los embeddings de entidades y relaciones permiten las búsquedas de similitud iniciales; luego, las consultas por ID siguen las conexiones del grafo y recuperan su texto fuente.</p>
<p>Esto le brinda al proyecto una ventaja arquitectónica práctica: la base de datos vectorial también contiene el grafo lógico. La recuperación de evidencia multi-salto utiliza Milvus tanto para la búsqueda de similitud como para las consultas de datos conectados, sin añadir una base de datos de grafos separada.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG almacena su grafo lógico en Milvus y combina la búsqueda vectorial con la expansión basada en IDs para recuperar evidencia conectada.</p>
<p>Considere una pregunta como:</p>
<p><em>¿Qué efectos secundarios deben considerarse para el tratamiento de primera línea de la diabetes tipo 2?</em></p>
<p>Supongamos que el corpus identifica la metformina como tratamiento de primera línea en un pasaje y describe sus efectos adversos en otro. La pregunta nunca menciona la metformina. La recuperación necesita identificar el fármaco y luego seguir sus conexiones para encontrar la evidencia de los efectos secundarios.</p>
<p>Los primeros cuatro pasos a continuación describen la ruta de recuperación original. Los cambios de Jev se indican donde corresponden, seguidos del paso añadido de ordenación de pasajes.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Recuperar entidades y relaciones iniciales</h3><p>El sistema extrae entidades de la pregunta y busca entidades coincidentes. En paralelo, utiliza la pregunta completa para buscar relaciones relevantes. Ambas búsquedas usan similitud vectorial. En este ejemplo, las entidades “diabetes tipo 2” y “efectos adversos”, junto con una relación como “la diabetes afecta el azúcar en sangre”, se convierten en los puntos de partida para la expansión.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Las búsquedas de entidades y relaciones establecen puntos de partida complementarios para la expansión del grafo.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Expandir el subgrafo</h3><p>Las consultas por ID siguen las conexiones registradas en las entidades y relaciones recuperadas. Desde las entidades de diabetes y efectos adversos, la expansión puede llegar a la metformina y a las relaciones que conectan el fármaco con la enfermedad y sus efectos secundarios. Otro salto puede incorporar el historial de desarrollo. El fármaco no mencionado ahora está dentro del alcance de la recuperación, junto con ramas que pueden necesitar filtrado.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>La expansión del grafo descubre el fármaco no mencionado y relaciones adicionales conectadas mediante consultas por ID.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Seleccionar las relaciones que ayudan a responder la pregunta</h3><p>El pipeline original envía la pregunta y las relaciones candidatas expandidas a un LLM en una única pasada de selección. Conserva la relación de tratamiento R1 y la relación de efectos adversos R2, mientras filtra ramas como el historial de desarrollo del fármaco y los efectos sobre el azúcar en sangre. Las conexiones intermedias útiles permanecen disponibles para guiar la recuperación hacia la evidencia. El enlace que identifica la metformina es una de esas conexiones.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Una única pasada de selección de relaciones conserva las conexiones de tratamiento y efectos adversos que necesita la pregunta.</p>
<p>En la configuración de dos etapas, la primera etapa de Jev asume esta misma tarea de selección de relaciones.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Recuperar los pasajes fuente</h3><p>El sistema sigue las relaciones seleccionadas hasta sus pasajes fuente. En este ejemplo, R1 apunta a P01 y P03, mientras que R2 apunta a P02. Esos IDs conducen al texto original, que se convierte en evidencia para la generación de respuestas. Las relaciones del grafo guían la recuperación hasta los pasajes que las respaldan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Las relaciones seleccionadas conducen de vuelta al texto fuente original mediante los IDs de pasaje almacenados en Milvus.</p>
<p>Toda la ruta de recuperación utiliza Milvus para las entidades, las relaciones y los pasajes. Conecta evidencia a través de múltiples saltos antes de realizar una única pasada de selección de relaciones, por lo que puede recuperar hechos vinculados sin un bucle iterativo de búsqueda de agente.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Fusionar y reordenar los pasajes fuente con Jev</h3><p>También encontramos una oportunidad después de la selección de relaciones. R1 podría recuperar tanto P01, una descripción general del tratamiento, como P03, un pasaje centrado en el historial de desarrollo. Ambos respaldan la relación seleccionada, pero su valor para responder la pregunta sobre efectos secundarios difiere.</p>
<p>Filtrar la relación de historial de desarrollo no elimina necesariamente P03: este puede seguir siendo una fuente de la relación de tratamiento conservada R1. Evaluar los propios pasajes le da al pipeline otra forma de mejorar la clasificación final de la evidencia.</p>
<p>En la receta congelada del benchmark, conservamos hasta 64 relaciones y expandimos sus fuentes en orden round-robin. Intercalamos esos pasajes con los 10 mejores resultados de recuperación directa, deduplicamos por texto completo y limitamos el conjunto a 16 pasajes. Jev puntúa los pasajes completos; los empates conservan el orden existente.</p>
<p>En el ejemplo, la recuperación desde el grafo devuelve P01, P02 y P03. La búsqueda vectorial directa encuentra P02 nuevamente y añade P04. Después de la deduplicación quedan estos cuatro pasajes:</p>
<table>
<thead>
<tr><th><strong>Pasaje</strong></th><th><strong>Recuperado mediante</strong></th><th><strong>Evidencia en el pasaje</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Relación seleccionada</td><td>Identifica el tratamiento de primera línea</td></tr>
<tr><td>P02</td><td>Relación y búsqueda directa</td><td>Describe los efectos adversos</td></tr>
<tr><td>P03</td><td>Relación seleccionada</td><td>Trata el historial de desarrollo</td></tr>
<tr><td>P04</td><td>Búsqueda vectorial directa</td><td>Proporciona precauciones sobre la medicación</td></tr>
</tbody>
</table>
<p>Ahora Jev puntúa los cuatro pasajes en función de la pregunta. P02 debería ocupar un lugar alto porque aborda directamente la pregunta. P01 establece a qué fármaco se refiere la pregunta, y P04 añade precauciones relevantes. P03 puede bajar en la clasificación aunque siga siendo una fuente legítima de la relación de tratamiento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>La segunda etapa clasifica los pasajes fusionados según su contenido. Las puntuaciones que se muestran aquí son ilustrativas.</p>
<p>El papel de Jev aquí es el reordenamiento. Aún utilizamos LLMs para la extracción de tripletas de documentos durante la ingesta, la extracción de entidades de la consulta y la generación final de respuestas.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Evaluación desde el pipeline original hasta Jev de dos etapas<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">El pipeline original ya ofrecía un recall sólido</h3><p>En la evaluación original del proyecto con tres conjuntos de datos, Vector Graph RAG alcanzó un <strong>Recall@5 promedio del 87,8 %</strong>, el promedio más alto entre los métodos comparados. La comparación histórica incluyó a NV-Embed-v2 con 80,2 % y a HippoRAG 2 con 87,1 %.</p>
<table>
<thead>
<tr><th><strong>Configuración histórica</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Promedio</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>Estos <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">resultados históricos</a> establecen la calidad de recuperación del diseño original. Los resultados de Jev de dos etapas más adelante en este artículo cubren MuSiQue y 2Wiki, y tienen su propio promedio de dos conjuntos de datos.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">La primera integración de Jev mantuvo intacta la arquitectura de recuperación</h3><p>Con la ruta de recuperación multi-salto en marcha, analizamos el tiempo dedicado a la selección de relaciones. Las búsquedas vectoriales y las consultas por ID eran relativamente rápidas. El LLM aún tenía que leer y evaluar el conjunto expandido de relaciones, que podía contener cientos o miles de candidatos, antes de devolver su selección.</p>
<p>Nuestro primer experimento con Jev preservó las búsquedas, la expansión del grafo y las consultas de pasajes. Solo cambiamos el reordenador de relaciones, enviando a Jev la pregunta y las relaciones candidatas y usando sus decisiones estructuradas para ordenarlas y filtrarlas. Esto nos permitió probar un modelo de decisión dentro de la misma arquitectura de recuperación basada en Milvus.</p>
<p>En esa evaluación anterior de MuSiQue y HotpotQA, Jev superó a GPT-4o-mini pero quedó por detrás de GPT-5-mini, con una brecha mayor en las preguntas multi-salto más difíciles de MuSiQue. La configuración con el LLM más potente seguía siendo una opción de recuperación eficaz; la siguiente tarea era mejorar la configuración de Jev conservando el descubrimiento de evidencia basado en el grafo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>La comparación anterior de MuSiQue y HotpotQA muestra las configuraciones de Vector Graph RAG utilizadas en el primer experimento con Jev.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Recall de dos etapas y tiempo adicional de API del modelo</h3><p>La comparación actual cubre 1.000 preguntas de MuSiQue y 2Wiki, con el mismo peso para los dos conjuntos de datos. Recall@5 mide la proporción de evidencia de apoyo de la verdad fundamental encontrada en los cinco mejores resultados recuperados. Mide la recuperación de evidencia, independientemente de la generación de respuestas.</p>
<p>Esta es una evaluación separada del experimento anterior de MuSiQue y HotpotQA del artículo. La tabla incluye ejecuciones del proyecto con las configuraciones de Vector Graph RAG y los agregados de referencia publicados para NV-Embed-v2 y HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Configuración de recuperación</strong></th><th><strong>Recall@5 promedio</strong></th><th><strong>Tiempo adicional de API del modelo</strong></th><th><strong>Base de medición</strong></th></tr>
</thead>
<tbody>
<tr><td>Recuperación vectorial simple con NV-Embed-v2</td><td>73.10%</td><td>0 s</td><td>Sin llamada adicional</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 s</td><td>Referencia</td></tr>
<tr><td>Vector Graph RAG con GPT-6 Luna</td><td>82.70%</td><td>5.35 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG con DeepSeek V4.1 Flash</td><td>83.34%</td><td>10.97 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG con Jev 1.13 de una etapa</td><td>80.04%</td><td>2.28 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG con Jev 1.13 de dos etapas</td><td>86.07%</td><td>3.13 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG con Jev 1.14 de dos etapas</td><td>86.61%</td><td>≈4.9 s</td><td>API directa estimada</td></tr>
</tbody>
</table>
<p>Las configuraciones de LLM utilizan GPT-6 Luna con razonamiento medio y DeepSeek V4.1 Flash con razonamiento bajo. El ajuste xhigh de Luna fue más lento con un recall similar; el ajuste alto de Flash agotó el límite de salida en algunas preguntas.</p>
<p>Manteniendo el modelo en Jev 1.13, pasar de la puntuación basada únicamente en relaciones al pipeline actualizado de dos etapas elevó el Recall@5 promedio en <strong>6.03 puntos porcentuales</strong>, mientras que el tiempo adicional de modelo registrado aumentó de 2.28 a 3.13 segundos. Esa comparación incluye tanto el reranking de pasajes como el cambio en el conjunto de candidatos a pasajes; no aísla la contribución de ninguno de los dos cambios.</p>
<p>La configuración de Jev 1.13 de dos etapas también superó a ambos rerankers de LLM en Recall@5, registrando además menos tiempo adicional de modelo en estas ejecuciones. Ese es un resultado útil para este diseño de recuperación, sujeto a las diferencias de tiempo descritas a continuación.</p>
<p>Jev 1.14 elevó el Recall@5 promedio al <strong>86.61%</strong>. Ofrece la opción de mayor recall en esta comparación, mientras que Jev 1.13 mantiene el menor tiempo de modelo registrado. Con los tiempos mostrados, ambas configuraciones de dos etapas se encuentran en la frontera de Pareto entre calidad y latencia.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Las configuraciones de dos etapas de Jev amplían la frontera observada de recall/tiempo de API. Jev 1.14 y HippoRAG 2 incluyen tiempos estimados.</p>
<p>Estos tiempos excluyen el embedding, la recuperación y la generación de respuestas. Cero significa que no hay llamada adicional al modelo. Los aproximadamente 4.9 segundos de Jev 1.14 son una estimación calibrada de API directa, y el tiempo de HippoRAG 2 es una estimación de referencia. Las condiciones del proveedor, la concurrencia y las fechas de prueba difieren entre ejecuciones. El gráfico describe el equilibrio observado; no es un benchmark controlado de latencia de extremo a extremo. El <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">informe de evaluación</a> registra los detalles de la medición.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Ampliando Vector Graph RAG con puntuación de decisión en dos etapas<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG ya proporcionaba recuperación de evidencia de múltiples saltos en Milvus con un recall sólido y sin una base de datos de grafos separada. El pipeline de dos etapas de Jev se apoya en esa base: las relaciones del grafo encuentran las conexiones, y la puntuación de pasajes mejora la forma en que se ordena la evidencia fuente. La mejora con Jev 1.13 muestra el valor de optimizar esas decisiones dentro de la arquitectura de recuperación existente.</p>
<p>Ahora evaluaría la configuración de dos etapas de Jev junto con el reranking de relaciones por LLM al elegir una configuración de Vector Graph RAG. La comparación actual ofrece dos opciones útiles: Jev 1.13 con menor tiempo adicional de modelo registrado, y Jev 1.14 con la mayor recall entre las configuraciones probadas.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Pruebe Vector Graph RAG con reranking de dos etapas de Jev<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El <a href="https://github.com/zilliztech/vector-graph-rag">repositorio de Vector Graph RAG</a> y la <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">guía de reranking</a> cubren la configuración. El <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">informe de evaluación</a> incluye la receta fija, la metodología de tiempo e instrucciones para reproducir puntuaciones guardadas o evaluar su propio índice. Puede compartir preguntas y resultados en los <a href="https://github.com/zilliztech/vector-graph-rag/issues">issues de GitHub del proyecto</a>.</p>
<p>Para obtener más contexto, consulte la <a href="https://docs.typesafe.ai/introduction">documentación de Jev</a> y el <a href="https://arxiv.org/abs/2502.14802">artículo de HippoRAG 2</a>.</p>
