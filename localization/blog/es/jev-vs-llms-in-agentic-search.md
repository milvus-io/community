---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLMs en Búsqueda Agéntica
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  Probamos Jev en DeepSearcher, MemSearch y Vector Graph RAG para ver dónde
  mejora la latencia de decisión y el costo—y dónde los rerankers dedicados y
  los LLM aún ganan.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> ha estado recibiendo mucha atención últimamente, y puedo ver por qué.</p>
<p>La mayoría de los LLM están diseñados para generar texto. <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, el primer modelo System One de TypeSafe AI, adopta un enfoque diferente. Dale algo de contexto y una pregunta, y devuelve una decisión directamente: una opción, una puntuación o un juicio de verdadero/falso. No hay una respuesta extensa que generar, lo que significa que estas decisiones pueden ser mucho más rápidas y económicas.</p>
<p>El primer caso de uso que me vino a la mente fue la <strong>búsqueda agéntica</strong>.</p>
<p>Los agentes de búsqueda toman decisiones constantemente. ¿Deberían seguir buscando o detenerse? ¿Qué memorias recuperadas merecen conservarse? ¿Qué relaciones deberían seguir para encontrar una respuesta? Hoy en día, muchas de estas decisiones las manejan LLM de propósito general, aunque el resultado esperado suele ser solo una puntuación o un sí/no.</p>
<p>Si Jev puede tomar esas decisiones igual de bien, pero más rápido y a un menor costo, podría cambiar la forma en que construimos pipelines de búsqueda agéntica.</p>
<p>Así que decidí ponerlo a prueba.</p>
<p>Integré a Jev en tres de nuestros proyectos de código abierto—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a> y <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—y lo comparé con los modelos ya utilizados en sus flujos de recuperación.</p>
<p>Los tres experimentos cubrieron tareas cada vez más difíciles, desde decidir cuándo detener la búsqueda hasta reordenar memorias y filtrar relaciones en la recuperación multi-hop. Los resultados me dieron una imagen mucho más clara de dónde Jev funciona bien y dónde aún tiene sentido un modelo más especializado o potente.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLMs en la búsqueda agéntica: mismo recall, decisiones 4 veces más rápidas con Jev<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En 2025, Deep Research de OpenAI atrajo mucha atención hacia la búsqueda agéntica: en lugar de recuperar información una sola vez y producir una respuesta de inmediato, un agente busca de forma iterativa, usando lo que ha aprendido para decidir qué hacer a continuación.</p>
<p>Construimos y publicamos como código abierto <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> en torno a esta idea, permitiendo a los agentes buscar datos privados de forma iterativa para responder preguntas complejas. Una decisión en este proceso es particularmente interesante: <strong>¿Tiene el agente suficiente evidencia para dejar de buscar?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Normalmente usamos un LLM para tomar ese juicio. Pero no se le pide al modelo que responda la pregunta del usuario. Solo necesita revisar el historial de búsqueda actual y decidir si otra ronda de recuperación es necesaria.</p>
<p>Eso parecía un trabajo ideal para Jev.</p>
<p>Usé 100 preguntas multi-hop de los datos de evaluación de DeepSearcher y comparé Jev 1.13.0 con el servicio DeepSeek Flash utilizado en nuestro flujo de trabajo actual. Ambos modelos recibieron el mismo historial de búsqueda registrado y tomaron decisiones de detención sobre las mismas trayectorias de búsqueda, con un máximo de siete rondas.</p>
<p>Esto es lo que encontramos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Los resultados de recuperación fueron casi idénticos. Ambos modelos alcanzaron un 93.25% de Recall@5, y Jev necesitó aproximadamente el mismo número de rondas de búsqueda.</p>
<p>Pero Jev fue mucho más rápido. La latencia mediana de respuesta de la API bajó de 2.23 segundos a 0.55 segundos—una mejora de aproximadamente <strong>4 veces</strong>. El costo estimado de las decisiones de detención también fue alrededor de <strong>7.5 veces menor</strong>.</p>
<p>Es un equilibrio bastante bueno.</p>
<p>Para ser precisos, estas métricas miden el paso de la decisión de detención, no todo el pipeline de búsqueda agéntica. Las estimaciones de costo excluyen la recuperación, la generación de respuestas intermedias y otras llamadas al modelo. Recall@5 también mide la recuperación de evidencia, no la precisión de la respuesta final.</p>
<p>Y aunque los dos modelos lograron el mismo recall agregado, no siempre tomaron decisiones de detención idénticas. Aun así, para esta carga de trabajo, Jev ofreció la misma calidad de recuperación agregada con una fracción de la latencia y el costo de decisión.</p>
<p>Creo que la razón es sencilla. El modelo no necesita generar una explicación ni razonar a lo largo de una pregunta abierta. La tarea es siempre la misma: dada la evidencia recopilada hasta ahora, ¿hay suficiente información para responder?</p>
<p>Una vez que la pregunta se plantea de esa manera, el sistema solo necesita una decisión estructurada.</p>
<p><strong>Para este tipo de decisión estrechamente definida dentro de un bucle de búsqueda, me sentiría cómodo reemplazando el LLM de propósito general por Jev.</strong></p>
<p>Por supuesto, decidir cuándo detener la búsqueda es relativamente simple. Quería ver si Jev podía desempeñarse igual de bien cuando el juicio en sí se volvía más exigente.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLMs en el reordenamiento de memoria del agente: Jev ayuda, pero un reranker dedicado sigue ganando<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anteriormente habíamos probado a Jev en benchmarks públicos de recuperación y descubrimos que podía desempeñarse sorprendentemente bien frente a rerankers dedicados, incluso superándolos a veces. Pero los benchmarks públicos no siempre reflejan lo que sucede con datos especializados y específicos de una aplicación.</p>
<p>Para el segundo experimento, elegí una carga de trabajo bastante diferente de la recuperación ordinaria de documentos: buscar a través de la memoria de un agente de codificación.</p>
<p>Nuestro proyecto de código abierto <a href="https://github.com/zilliztech/memsearch">MemSearch</a> otorga memoria persistente a agentes de codificación como Claude Code y Codex. Almacena conversaciones de desarrollo y experiencia acumulada en archivos Markdown, permitiendo a los agentes recuperar contexto relevante incluso después de que una sesión termina.</p>
<p>Para esta prueba, usamos las 2,172 preguntas existentes de MemSearch, que cubren tanto consultas en chino como sus traducciones al inglés. Mantuvimos fija la recuperación inicial de candidatos usando embeddings densos BGE-M3 y comparamos tres enfoques: el ranking original por embeddings sin reranking, Jev y Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev claramente mejoró los resultados.</p>
<p>Elevó Recall@5 del 74.71% al 79.41%, una ganancia de 4.70 puntos porcentuales. Así que hizo más que simplemente reproducir el orden original de los embeddings. Podía reconocer memorias útiles que la recuperación inicial no había rankeado lo suficientemente alto. Pero Voyage rerank-3 aún se desempeñó mejor, alcanzando un 81.87% de Recall@5.</p>
<p>La brecha fue aún más notable en MRR@10, donde Voyage fue sustancialmente mejor para colocar el primer resultado relevante cerca de la parte superior. Vimos el mismo patrón general tanto en chino como en inglés.</p>
<p>Lo que me sorprendió fue la comparación de costos. Para esta carga de trabajo, el costo estimado de reranking de Jev era de aproximadamente <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span> 0.120 para Voyage. Jev tampoco era más barato.</p>
<p>Supongo que el reranking de memoria puede requerir más razonamiento de lo que parece a primera vista. La memoria de un agente de codificación no es solo una colección de hechos independientes. A menudo contiene una secuencia de eventos: un error, varios intentos de corrección, un enfoque fallido y, finalmente, una solución funcional. Para rankear esas memorias correctamente, el modelo puede necesitar entender cómo se relacionan esos eventos entre sí. Eso va más allá de reconocer si dos textos son semánticamente similares.</p>
<p>Este experimento no prueba que esa sea la razón por la que Jev quedó rezagado, pero es una explicación plausible. Jev está diseñado para tomar decisiones rápidas en lugar de generar un proceso de razonamiento extenso, y algunas tareas de ranking pueden beneficiarse de ese razonamiento adicional.</p>
<p>Por ahora, <strong>todavía elegiría un reranker dedicado como Voyage para esta carga de trabajo específica de búsqueda en memoria.</strong> Nos dio mejor calidad de recuperación y un costo estimado más bajo.</p>
<p>El resultado también me recordó por qué importa probar con datos reales de la aplicación. Un modelo que se ve excelente en un benchmark público puede comportarse de manera muy diferente cuando rankea la información desordenada y altamente contextual que tu aplicación realmente usa.</p>
<p>El siguiente experimento llevó a Jev más lejos, a una tarea de recuperación donde comprender las relaciones entre piezas de evidencia es central para obtener la respuesta correcta.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLMs en la recuperación de grafos multi-hop: Jev es mejor que GPT-4o-mini, pero no que GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nuestro tercer proyecto, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, combina la búsqueda vectorial con relaciones entre entidades. En lugar de depender solo de documentos recuperados individualmente, puede seguir conexiones entre entidades para responder preguntas que requieren múltiples piezas de información.</p>
<p>En Vector Graph RAG, un LLM de propósito general manejaba originalmente este paso de ranking y filtrado de relaciones. También es una de las partes más lentas del pipeline. Se pueden devolver muchas relaciones candidatas; la entrada puede volverse larga, y el modelo tiene que procesarlas antes de devolver su selección.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Así que reemplacé ese paso con Jev y lo probé contra GPT-4o-mini y GPT-5-mini.</p>
<p>Evaluamos 500 preguntas de MuSiQue y 500 de HotpotQA, usando las mismas relaciones candidatas y la misma configuración de recuperación de pasajes en los modelos que comparamos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev superó a GPT-4o-mini en ambos conjuntos de datos.</p>
<p>En HotpotQA, alcanzó un 93.50% de Recall@5, solo un punto porcentual por detrás de GPT-5-mini. Es un resultado respetable para un modelo diseñado en torno a decisiones rápidas y estructuradas.</p>
<p>Pero la brecha se amplió en MuSiQue.</p>
<p>Jev logró un 68.87%, en comparación con el 73.00% de GPT-5-mini, una diferencia de 4.13 puntos porcentuales. Los resultados publicados de HippoRAG 2 también fueron más altos, aunque esos números históricos provienen de diferentes configuraciones de evaluación y no son una comparación directa cara a cara.</p>
<p>El resultado de MuSiQue es particularmente interesante.</p>
<p>En este tipo de recuperación, no siempre se puede juzgar la relevancia observando una relación de forma aislada. Un candidato solo puede volverse útil cuando se entiende cómo se conecta con varios otros hechos.</p>
<p>Un LLM generativo tiene más flexibilidad para procesar esas dependencias antes de elegir qué conservar. Jev no genera ese tipo de razonamiento intermedio.</p>
<p>Eso no significa necesariamente que Jev no pueda manejar juicios complicados. Pero sí sugiere que <strong>a medida que las relaciones se vuelven más complejas, la capacidad de razonar a través de varias piezas de evidencia puede importar más que la velocidad bruta de decisión.</strong></p>
<p>Para preguntas multi-hop difíciles, todavía me inclinaría por un modelo generativo más potente.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">¿Compensa Jev la brecha de calidad en costo y latencia?<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>No tan drásticamente como en el primer experimento.</p><p>Calculamos el costo de API de la etapa de filtrado de relaciones en aproximadamente <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30 para GPT-4o-mini y $6–9 para GPT-5-mini.</p>
<p>Así que Jev era considerablemente más barato que GPT-5-mini bajo estos supuestos, pero solo ligeramente más barato que GPT-4o-mini. Algunas configuraciones de HippoRAG 2 podrían seguir siendo más baratas, en gran parte porque sus indicaciones de filtrado son mucho más cortas.</p>
<p><strong>La principal ventaja potencial de Jev aquí era la latencia.</strong></p>
<p>Nuestros escenarios de latencia estimaron de 1,2 a 4 segundos para Jev, en comparación con 4 a 10 segundos para GPT-4o-mini y 10 a 30 segundos para GPT-5-mini. Estas son estimaciones ilustrativas de respuesta de API, más que un punto de referencia de latencia controlado y medido, pero muestran por qué vale la pena considerar a Jev cuando el tiempo de respuesta importa.</p>
<p><strong>¿Usaría Jev para esta carga de trabajo? Depende.</strong></p>
<p>Si necesitara la mejor calidad de recuperación en preguntas difíciles de múltiples saltos, me quedaría con el modelo más potente. Si pudiera aceptar unos pocos puntos porcentuales menos de recuperación de evidencia a cambio de una selección de relaciones más rápida, valdría la pena probar Jev.</p>
<p>También consideraría un enfoque completamente diferente: en lugar de construir un pipeline de filtrado de relaciones más complicado, usar búsqueda agéntica iterativa y dejar que Jev maneje las decisiones de detención. Nuestro primer experimento sugiere que esa podría ser una dirección prometedora, aunque necesitaríamos una evaluación separada para comparar los sistemas completos.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">Lo que estos experimentos me dicen sobre Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Después de probar Jev en estos tres proyectos, tengo una mejor idea de para qué sirve. No lo usaría como un reemplazo universal de los LLM. Su rendimiento depende en gran medida del tipo de decisión que le pidas que tome.</p>
<p>Para mí, el caso de uso más sólido son las <strong>decisiones semánticas de alta frecuencia con salidas cortas y estructuradas</strong>. Eso incluye las decisiones de detención de búsqueda que probamos, pero también veo potencial en el enrutamiento de consultas, el filtrado de datos, la evaluación de calidad, el caché semántico y el reranking con criterios comerciales específicos. La selección de herramientas, la invocación de habilidades y las acciones de navegador son otras posibilidades interesantes.</p>
<p>Esas aplicaciones todavía necesitan sus propias evaluaciones, por supuesto.</p>
<p>Lo atractivo es que muchas de estas decisiones solían requerir modelos separados y específicos para cada tarea si queríamos hacerlas rápidas y baratas. Con Jev, podemos reutilizar potencialmente un mismo modelo en diferentes decisiones cambiando el contexto y los criterios que proporcionamos. Eso podría simplificar considerablemente las arquitecturas de agentes.</p>
<p>Al mismo tiempo, nuestro experimento con MemSearch nos recuerda que un modelo de decisión general no siempre es preferible a uno especializado. Si un reranker dedicado es mejor y más barato, hay poca razón para reemplazarlo.</p>
<p><strong>Creo que la mayor oportunidad de Jev está en las partes de un flujo de trabajo de agente donde usamos un LLM simplemente porque necesitamos un juicio semántico, no porque necesitemos generación de texto o razonamiento extendido.</strong></p>
<p>Esas decisiones ocurren constantemente en los sistemas de agentes modernos. Hacerlas más rápidas y baratas podría dejar más espacio para el razonamiento costoso que realmente necesita un modelo generativo potente.</p>
<p>Ahí es donde buscaré a continuación.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Código, benchmarks y lecturas adicionales<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hemos puesto el trabajo de evaluación a disposición de cualquiera que quiera reproducir los resultados o probar Jev en sus propias cargas de trabajo de búsqueda.</p>
<p>Puedes encontrar el <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">experimento de decisión de detención de DeepSearcher</a>, la <a href="https://github.com/zilliztech/memsearch/pull/758">implementación y evaluación de reranking de MemSearch</a> y el <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">experimento de reranking de relaciones de Vector Graph RAG</a> en GitHub.</p>
<p>Para más contexto sobre Jev, consulta la <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">introducción de TypeSafe AI</a> y la <a href="https://docs.typesafe.ai/introduction">documentación de la API</a>. También hay un interesante proyecto de la comunidad, <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, que experimenta con Jev para agentes de navegador.</p>
<p>Si estás construyendo un sistema de búsqueda agéntico, empezaría por una de las decisiones frecuentes y bien definidas que actualmente maneja un LLM generativo. Mide qué cambia cuando lo reemplazas con Jev, no solo la latencia de la API, sino también la calidad de los resultados posteriores.</p>
<p>Puede que descubras, como nosotros, que algunas de esas llamadas al LLM no necesitan ser llamadas al LLM en absoluto.</p>
