---
id: context-engineering-guide.md
title: 'Ingeniería de Contexto para Agentes de IA: Una Guía Práctica'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  Explicación de la ingeniería de contexto: en qué se diferencia de la
  ingeniería de prompts, por qué falla el contexto de los agentes, un
  presupuesto de tokens y cómo construir el paso de selección en Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>La ingeniería de contexto es el trabajo de decidir qué tokens ve un LLM en cada llamada: instrucciones, definiciones de herramientas, conocimiento recuperado, memoria, estado de la conversación y notas. La ingeniería de prompts ajusta la redacción de una instrucción; la ingeniería de contexto construye el sistema que ensambla, recorta y actualiza todo lo que la rodea, paso a paso, dentro de un presupuesto fijo de tokens.</strong></p>
<p><em>Última actualización: noviembre de 2026</em></p>
<p>Un agente que ejecuta 50 pasos realiza 50 llamadas al modelo, cada una con un contexto diferente. Muchos fallos de los agentes no se deben a que «el modelo no es lo bastante inteligente», sino a que «al modelo se le mostraron las cosas equivocadas»: 40 esquemas de herramientas que no necesitaba, un error obsoleto del paso 3, un resumen que omitió la única restricción que importaba. Esta guía cubre qué incluye el contexto del agente, cómo falla, las soluciones, un presupuesto de tokens detallado y cómo construir el paso de selección en <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: esquema, ruta de escritura y ruta de lectura por paso.</p>
<p><strong>Puntos clave</strong></p>
<ul>
<li>La ingeniería de contexto decide <em>qué ve el modelo</em>; la ingeniería de prompts decide <em>cómo se formula una instrucción</em>. La primera contiene a la segunda.</li>
<li>Un contexto más largo no es gratis. Chroma midió una caída de precisión a medida que la entrada crece en 18 modelos, incluso en tareas simples (<a href="https://www.trychroma.com/research/context-rot">Chroma, julio de 2025</a>).</li>
<li>Un contexto deficiente falla de formas específicas: deterioro, envenenamiento, distracción, confusión y conflicto. Cada una tiene una solución diferente.</li>
<li>La mayoría de las técnicas se agrupan en cuatro movimientos: escribir el contexto, volver a seleccionarlo, comprimirlo o aislarlo en una ventana separada.</li>
<li>Asigna a cada componente un presupuesto de tokens y deja margen. La recuperación (herramientas, documentos, memoria, código) es la forma de mantener pequeñas las partes dinámicas.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">¿Qué es la ingeniería de contexto?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ingeniería de contexto es la práctica de seleccionar el conjunto completo de tokens que un LLM recibe en el momento de la inferencia para que el siguiente paso tenga probabilidades de éxito. Anthropic la describe como estrategias para «seleccionar y mantener el conjunto óptimo de tokens» durante la inferencia (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 de septiembre de 2025</a>).</p>
<p>El término se difundió en junio de 2025. El CEO de Shopify, Tobi Lütke, <a href="https://x.com/tobi/status/1935533422589399127">escribió</a> que prefería «ingeniería de contexto» a «ingeniería de prompts» porque nombra mejor la habilidad central: dar al modelo todo lo que necesita para que la tarea sea plausiblemente solucionable. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">estuvo de acuerdo una semana después</a>, describiendo las aplicaciones industriales de LLM como el llenado de la ventana de contexto con la información justa para el siguiente paso.</p>
<p>Importa más para los agentes que para los chatbots por el bucle: un agente ensambla el contexto en cada llamada a herramienta, y cada resultado de herramienta se convierte en entrada de la siguiente llamada. Todo lo que permitas entrar se acumula.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparación: la ingeniería de prompts ajusta una sola llamada (instrucción, modelo, respuesta); la ingeniería de contexto reconstruye el contexto en cada paso de un bucle de agente, donde las instrucciones permanecen fijas, las herramientas, el conocimiento y la memoria se vuelven a seleccionar en cada paso, y cada resultado de herramienta se añade al estado del siguiente paso" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Comparación: la ingeniería de prompts ajusta una sola llamada (instrucción, modelo, respuesta); la ingeniería de contexto reconstruye el contexto en cada paso de un bucle de agente, donde las instrucciones permanecen fijas, las herramientas, el conocimiento y la memoria se vuelven a seleccionar en cada paso, y cada resultado de herramienta se añade al estado del siguiente paso</span>
  </span>

<em>Figura 1. Un prompt frente a un contexto reconstruido en cada paso. Conceptual.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Ingeniería de contexto frente a ingeniería de prompts: ¿cuál es la diferencia?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ingeniería de prompts optimiza el texto de la instrucción. La ingeniería de contexto optimiza la entrada completa y el sistema que la produce. Sigues escribiendo buenos prompts dentro de un sistema con ingeniería de contexto; simplemente dejas de esperar que el prompt transporte información que no puede contener.</p><table>
<thead>
<tr><th></th><th>Ingeniería de prompts</th><th>Ingeniería de contexto</th></tr>
</thead>
<tbody>
<tr><td>Pregunta central</td><td>¿Cómo debería expresar esto?</td><td>¿Qué debería ver el modelo en este paso?</td></tr>
<tr><td>Unidad de trabajo</td><td>Un prompt o plantilla</td><td>Cada llamada al modelo en una ejecución de varios pasos</td></tr>
<tr><td>Entradas principales</td><td>Instrucciones, ejemplos, formato de salida</td><td>Instrucciones + herramientas + datos recuperados + memoria + historial + notas</td></tr>
<tr><td>Fallo típico</td><td>Instrucción ambigua o subespecificada</td><td>Dato faltante, tokens irrelevantes, estado obsoleto o contradictorio</td></tr>
<tr><td>Herramientas que usas</td><td>Plantillas de prompts, ejemplos few-shot, evaluaciones</td><td>Recuperación, búsqueda vectorial, resumidores, almacenes de memoria, subagentes, contadores de tokens, trazados</td></tr>
<tr><td>Cómo depuras</td><td>Reescribir y volver a ejecutar el prompt</td><td>Inspeccionar el contexto ensamblado en un trazado, y luego corregir el pipeline que lo construyó</td></tr>
</tbody>
</table>
<p>Una regla práctica: si la tarea se puede resolver con información que puedes pegar en un único prompt, la ingeniería de prompts es suficiente. En cuanto el agente necesita conocimiento externo, continuidad entre turnos, o más herramientas de las que caben cómodamente, el cuello de botella se traslada al contexto.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">¿Qué entra en la ventana de contexto de un agente?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ventana de contexto de un agente tiene seis partes, más un espacio reservado para la respuesta. Algunas son estáticas y cambian rara vez; el resto se ensambla paso a paso mediante tu código.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagrama de la ventana de contexto de un agente: archivos de prompts, un registro de herramientas, un índice de conocimiento, un almacén de memoria, un registro de sesión y un almacén de notas alimentan seis bloques apilados en la ventana (instrucciones, definiciones de herramientas, conocimiento recuperado, memoria, estado de conversación, bloc de notas) con espacio de salida reservado en la parte inferior.</span>
  </span>

<em>Figura 2. Las seis partes del contexto del agente y de dónde proviene cada una. Las partes en color teal suelen ser atendidas por un índice vectorial.</em></p>
<ol>
<li><strong>Instrucciones.</strong> Prompt del sistema, rol, reglas, formato de salida y archivos de proyecto como <code translate="no">AGENTS.md</code> o <code translate="no">CLAUDE.md</code>. Son estables durante una sesión, así que ponlos primero: los proveedores que admiten el almacenamiento en caché de prompts reutilizan un prefijo sin cambios.</li>
<li><strong>Definiciones de herramientas.</strong> Nombre, descripción y esquema JSON para cada herramienta invocable. Estas son fáciles de subestimar: conecta unos pocos servidores MCP y puedes enviar decenas de esquemas en cada llamada.</li>
<li><strong>Conocimiento recuperado.</strong> Documentación, tickets, fragmentos de código, filas de base de datos obtenidas para este paso.</li>
<li><strong>Memoria.</strong> Hechos y preferencias que sobreviven a la sesión: lo que el usuario decidió la semana pasada, qué enfoque ya falló. Cubrimos el lado del almacenamiento en <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">La memoria del agente después del ensayo “Dreaming” de Anthropic</a>.</li>
<li><strong>Estado de la conversación.</strong> Turnos del usuario, mensajes propios del agente, llamadas a herramientas y resultados de herramientas. Esta es la parte que crece en cada turno.</li>
<li><strong>Bloc de notas.</strong> El plan del agente, la lista de tareas y las notas de trabajo, idealmente mantenidos como un único registro que puede reescribir en lugar de estar dispersos en el historial.</li>
</ol>
<p>El espacio restante es para la salida del modelo, incluidos los tokens de razonamiento. Nunca planees llenar la ventana al 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">¿Por qué fallan los contextos largos?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Los contextos largos fallan porque los modelos no usan todos los tokens por igual, y porque los tokens malos, una vez en la ventana, siguen influyendo en los pasos posteriores. Cinco modos de fallo nombrados cubren la mayor parte de lo que sale mal.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Cinco tarjetas que describen los modos de fallo del contexto: pudrición del contexto (la precisión cae a medida que crece la entrada), envenenamiento, distracción, confusión y conflicto, cada uno con un ejemplo y una solución.</span>
  </span>

<em>Figura 3. La pudrición del contexto es el efecto general de la longitud; los otros cuatro describen qué tipo de token no deseado se introdujo.</em></p>
<p><strong>Pudrición del contexto.</strong> El término proviene del informe técnico de Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 de julio de 2025). En 18 modelos, el rendimiento se volvió menos confiable a medida que crecía la longitud de la entrada, incluso en tareas simples de recuperación. Los distractores lo empeoraron y, en LongMemEval, todos los modelos obtuvieron una puntuación más alta con un prompt enfocado de unas 300 tokens que con el prompt completo de unas 113 000 tokens. Un resultado anterior apunta en la misma dirección: los modelos recuperan mejor la información al principio y al final de una entrada larga que en el medio (<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>). Para un análisis más profundo de por qué ocurre la pudrición y las estrategias de recuperación contra ella, consulte <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded: Context Engineering Strategies that Prevent Context Rot</a>.</p>
<p>Los otros cuatro nombres provienen de la publicación de Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22 de junio de 2025), que atribuye al informe de DeepMind Gemini 2.5 haber señalado el envenenamiento:</p>
<ul>
<li><strong>Envenenamiento del contexto.</strong> Una alucinación o un dato erróneo entra en el contexto y se referencia una y otra vez. El agente Pokémon de Gemini 2.5 persiguió objetivos imposibles después de que información errónea sobre el estado del juego llegara a sus notas.</li>
<li><strong>Distracción del contexto.</strong> El historial se vuelve tan largo que el modelo se apoya en él en lugar de en su entrenamiento, repitiendo acciones pasadas. Breunig cita al agente Gemini más allá de unas 100 000 tokens (anecdótico) y un estudio de Databricks donde la exactitud de Llama 3.1 405b comenzó a caer alrededor de los 32 000 tokens.</li>
<li><strong>Confusión del contexto.</strong> El contenido superfluo, a menudo demasiadas herramientas, reduce la calidad de las respuestas. En un estudio que cita, un Llama 3.1 8b cuantizado falló una tarea con 46 herramientas disponibles y tuvo éxito con 19.</li>
<li><strong>Conflicto del contexto.</strong> Partes del contexto se contradicen entre sí, típicamente un intento erróneo temprano junto a información correcta posterior. Cuando investigadores de Microsoft y Salesforce dividieron los prompts de referencia en múltiples turnos, el rendimiento cayó un 39% en promedio (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Trátalos como un vocabulario de depuración: abre la traza, lee el contexto exacto del paso que falla y nombra cuál de los cinco estás viendo.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Técnicas de ingeniería de contexto que funcionan<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Casi todas las técnicas hacen una de cuatro cosas: escriben el contexto fuera de la ventana, lo seleccionan de nuevo, lo comprimen o lo aíslan en una ventana separada. Esta agrupación proviene de <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> de LangChain (2 de julio de 2025); la guía de Anthropic describe el mismo conjunto como compactación, toma de notas, subagentes y recuperación justo a tiempo.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Un mapa de técnicas en cuatro columnas: escribir (notas estructuradas, escrituras de memoria, salida de herramientas descargada, archivos de reglas), seleccionar (carga justo a tiempo, recuperación de conocimiento, herramientas, memoria y código), comprimir (compactación, limpieza de resultados de herramientas, recorte, filtros de salida), aislar (subagentes, sandboxes, campos de estado, alcance por inquilino), con los modos de fallo que aborda cada una.</span>
  </span>

<em>Figura 4. Técnicas agrupadas por lo que hacen con la ventana de contexto. Los elementos en verde azulado son cargas de trabajo de bases de datos vectoriales.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Recuperación y carga justo a tiempo (select)</h3><p>Mantén referencias ligeras en el contexto, como rutas de archivo, identificadores o consultas de búsqueda, y carga el contenido solo cuando el agente lo necesite. Los agentes de código hacen esto con <code translate="no">grep</code> y lecturas de archivos. Para cualquier cosa que no se pueda direccionar por nombre exacto (un documento de diseño que hable sobre “rate limiting” sin usar tu término de búsqueda, un recuerdo de hace tres semanas, la herramienta correcta entre 200), necesitas recuperación semántica: genera el embedding de la consulta, busca en un índice y coloca los mejores resultados en el contexto. La recuperación híbrida, que combina vectores densos con <a href="https://milvus.io/docs/full-text-search.md">búsqueda de texto completo BM25</a>, captura tanto paráfrasis como identificadores exactos.</p>
<p>La recuperación también es la principal solución para la confusión. Menos fragmentos, pero más relevantes, superan a más fragmentos.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Compactación y resumen (compress)</h3><p>Cuando el historial se acerca a un umbral, resúmelo y continúa a partir del resumen. Anthropic recomienda empezar por la forma más ligera: limpiar los resultados de herramientas antiguos sobre los que el agente ya ha actuado. La compactación es con pérdida, y un mal resumen puede envenenar todos los pasos posteriores, así que conserva los turnos recientes palabra por palabra, preserva las decisiones y las preguntas abiertas de forma explícita, y prueba tu prompt de resumidor con trazas del mismo modo que probarías cualquier otra cosa.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Antes y después de la compactación: en el disparador del 75 %, la ventana contiene instrucciones, conocimiento, turnos antiguos largos literales y resultados de herramientas ya utilizados; después de limpiar los resultados de herramientas consumidos y resumir los turnos anteriores, contiene un breve resumen de decisiones y preguntas abiertas, referencias a los resultados limpiados, turnos recientes literales y espacio libre.</span>
  </span>

<em>Figura 5. Compactación, primero el paso más ligero. Las alturas son ilustrativas.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Subagentes y aislamiento (isolate)</h3><p>Asigna una tarea enfocada a un subagente con su propia ventana limpia y haz que devuelva solo un resultado condensado. Anthropic informa que los subagentes que exploran con decenas de miles de tokens normalmente devuelven de 1.000 a 2.000 tokens al agente principal. El aislamiento es la solución más fuerte para los conflictos: los intentos fallidos permanecen en la ventana del subagente y nunca llegan a la principal. El costo es un mayor total de tokens y el riesgo de perder detalle en el traspaso.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Un agente principal envía tareas enfocadas a tres subagentes (buscar en el código base, leer los documentos de diseño, reproducir el fallo); cada uno explora en su propia ventana con decenas de miles de tokens y devuelve un resultado de 1.000 a 2.000 tokens, de modo que los callejones sin salida nunca llegan a la ventana principal.</span>
  </span>

<em>Figura 6. Aislamiento con subagentes.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Selección de herramientas mediante recuperación (select)</h3><p>En lugar de enviar cada esquema de herramienta en cada llamada, indexa las descripciones de las herramientas y recupera las pocas que coinciden con la solicitud actual. El artículo de RAG-MCP informó una precisión de selección de herramientas del 43,13 % frente a una línea base del 13,62 % cuando la lista completa de herramientas estaba en el prompt, a la vez que redujo los tokens del prompt a más de la mitad (<a href="https://arxiv.org/abs/2505.03275">Gan y Sun, mayo de 2025</a>). Combina la coincidencia semántica con filtros estrictos: permisos, inquilino, nivel de riesgo. El diseño siguiente muestra cómo.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Notas estructuradas (escritura)</h3><p>Deja que el agente mantenga su plan y sus notas de trabajo fuera de la ventana y los vuelva a leer cuando sea necesario. Las notas sobreviven a la compactación, y el bloc de notas se convierte en un pequeño registro que el agente reescribe en lugar de una transcripción en constante crecimiento. Para la memoria que debe durar entre sesiones, escribe hechos duraderos en un almacén con procedencia (quién, cuándo, de qué fuente) para que una nota errónea pueda encontrarse y eliminarse. Nuestro <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria de agentes</a> muestra un diseño de Milvus para esto: un registro de eventos de solo añadir y una wiki curada reconstruida sin conexión.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Correspondencia de técnicas con fallos</h3><table>
<thead>
<tr><th>Síntoma en la traza</th><th>Posible modo de fallo</th><th>Primera medida a probar</th></tr>
</thead>
<tbody>
<tr><td>Se eligió una herramienta equivocada, o se alucinó una herramienta a partir de un nombre similar</td><td>Confusión</td><td>Recupera las k mejores herramientas; afina las descripciones de las herramientas</td></tr>
<tr><td>El agente repite una acción que ya intentó</td><td>Distracción</td><td>Limpia los resultados de herramientas consumidas; compacta antes</td></tr>
<tr><td>El agente cita un “hecho” que provino de su propio error anterior</td><td>Envenenamiento</td><td>Valida antes de escribir notas o memoria; reinicia desde un resumen limpio</td></tr>
<tr><td>La respuesta final mezcla una suposición equivocada inicial con evidencia posterior</td><td>Conflicto</td><td>Poda los intentos fallidos; deriva la exploración hacia un subagente</td></tr>
<tr><td>La calidad cae a medida que la sesión se alarga, sin un único elemento malo</td><td>Deterioro</td><td>Baja el umbral de compactación; recupera menos fragmentos, pero mejores</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Cómo presupuestar tokens a lo largo de la ventana de contexto<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Asigna a cada componente un presupuesto de tokens explícito, mídelo en cada llamada y reserva margen para la salida y los picos. Sin un presupuesto, las partes que crecen (resultados de herramientas e historial) desplazan silenciosamente a las partes que importan (instrucciones y evidencia recuperada).</p>
<p>Aquí hay un ejemplo práctico para una ventana de 128K tokens. Las asignaciones son un punto de partida para ajustar a partir de tus propias trazas, no óptimos medidos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="Una barra apilada a escala de una ventana de 128K tokens: instrucciones 2K, definiciones de herramientas 4K, conocimiento recuperado 24K, memoria 3K, estado de la conversación 16K, bloc de notas 3K, resultados de herramientas actuales 20K, reserva de salida 16K y 40K de margen, con un disparador de compactación en 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Una barra apilada a escala de una ventana de 128K tokens: instrucciones 2K, definiciones de herramientas 4K, conocimiento recuperado 24K, memoria 3K, estado de la conversación 16K, bloc de notas 3K, resultados de herramientas actuales 20K, reserva de salida 16K y 40K de margen, con un disparador de compactación en 96K.</span>
  </span>

<em>Figura 7. Presupuesto de tokens ilustrativo, dibujado a escala. La compactación se dispara al 75% de la ventana.</em></p><table>
<thead>
<tr><th>Componente</th><th style="text-align:right">Presupuesto (tokens)</th><th style="text-align:right">Proporción</th><th>Cómo se mantiene dentro del presupuesto</th></tr>
</thead>
<tbody>
<tr><td>Instrucciones</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>Prompt de sistema breve; los detalles en archivos se cargan bajo demanda</td></tr>
<tr><td>Definiciones de herramientas</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>Herramientas recuperadas top-k, no todas las herramientas conectadas</td></tr>
<tr><td>Conocimiento recuperado</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>Búsqueda híbrida, de 8 a 12 fragmentos reordenados</td></tr>
<tr><td>Memoria</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Filtrada por usuario y actualidad, deduplicada</td></tr>
<tr><td>Estado de la conversación</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>Resumen continuo más las últimas intervenciones textualmente</td></tr>
<tr><td>Bloc de notas / plan</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Un registro de notas que el agente reescribe</td></tr>
<tr><td>Resultados actuales de las herramientas</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>Truncar salidas grandes; limpiar después de usarlas</td></tr>
<tr><td>Reserva de salida</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, incluyendo el razonamiento</td></tr>
<tr><td>Margen</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>Absorbe picos; la compactación se activa antes del límite</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Cuenta con el contador de tokens de tu proveedor y registra los números por componente con cada traza, en lugar de estimar. Escribe los umbrales como reglas aplicables («compactar al 75%», «como máximo 12 fragmentos recuperados»), no como «mantén el contexto pequeño». El margen es deliberado: dado el deterioro del contexto, un último 30% vacío es más barato que depurar lo que ocurre cuando se llena. Aún no hemos publicado cifras medidas por componente; registra las tuyas y ajusta las asignaciones a partir de ellas.</p><h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">¿Dónde encaja la búsqueda vectorial en la ingeniería de contexto?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La búsqueda vectorial es el paso de “selección” para cualquier cosa que no puedas buscar por clave exacta. En los sistemas de agentes aparece en cuatro lugares, todos los cuales sirven para las partes dinámicas y por paso del presupuesto anterior.</p>
<table>
<thead>
<tr><th>Uso</th><th>Qué se indexa</th><th>Filtro que normalmente necesitas</th><th>Notas</th></tr>
</thead>
<tbody>
<tr><td>Recuperación de herramientas</td><td>Nombre de la herramienta + descripción</td><td>Permisos, nivel de riesgo, tenant</td><td>Mayor beneficio una vez que superas unas pocas docenas de herramientas</td></tr>
<tr><td>Recuperación de conocimiento</td><td>Fragmentos de documentos, tickets y wikis</td><td>Producto, versión, nivel de acceso</td><td>La búsqueda híbrida densa + BM25 ayuda con identificadores exactos</td></tr>
<tr><td>Recuperación de memoria</td><td>Hechos, decisiones, resúmenes de episodios</td><td>ID de usuario, rango de tiempo</td><td>Ver el <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria de agentes</a></td></tr>
<tr><td>Búsqueda de código</td><td>Funciones y fragmentos de archivos</td><td>Repositorio, rama, ruta</td><td>Complementa a <code translate="no">grep</code>, no lo reemplaza</td></tr>
</tbody>
</table>
<p>Aquí importan dos propiedades más que la velocidad bruta. Primero, la <strong>búsqueda filtrada</strong>: la recuperación para agentes casi siempre conlleva un ámbito (este usuario, este tenant, herramientas de solo lectura), y la <a href="https://milvus.io/docs/filtered-search.md">búsqueda filtrada en Milvus</a> aplica filtros escalares como parte de la consulta vectorial. Para la memoria por usuario a escala, la <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a> y las <a href="https://milvus.io/docs/multi_tenancy.md">estrategias de multi-tenencia</a> mantienen separados los datos de cada tenant. Segundo, la <strong>recuperación híbrida</strong>: Milvus puede ejecutar búsquedas densas y dispersas (BM25) en una sola solicitud y combinarlas con un reordenador como RRF, como se describe en la <a href="https://milvus.io/docs/multi-vector-search.md">búsqueda híbrida multi-vector</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Cómo construir el paso de selección en Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El paso de selección es un pequeño servicio que se ejecuta antes de cada llamada al modelo: decide qué herramientas, documentos y recuerdos entran en la ventana y aplica el presupuesto de tokens mencionado anteriormente. A continuación se muestra una forma de construirlo con Milvus como único almacén. Es un diseño de referencia, no un sistema sometido a pruebas de rendimiento.</p>
<h3 id="Architecture" class="common-anchor-header">Arquitectura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Arquitectura de un ensamblador de contexto: para cada paso del agente, se construye una consulta a partir del mensaje del usuario y del paso actual del plan; el ensamblador recupera herramientas de una colección tool_registry con un filtro de políticas, conocimiento de una colección knowledge_chunks con búsqueda híbrida y coincidencia por palabras clave, y memoria de las colecciones memory_wiki y memory_events; un paso de presupuesto mantiene cada componente dentro de su límite de tokens, ordena primero las partes estables y envía el contexto ensamblado al modelo mientras registra los recuentos de tokens por componente.</span>
  </span>

<em>Figura 8. Un ensamblador de contexto en Milvus. Conceptual.</em></p>
<p>Para cada paso, el ensamblador:</p>
<ol>
<li><strong>Construye una consulta</strong> a partir del mensaje más reciente del usuario y del paso actual del plan del agente, no de todo el historial.</li>
<li><strong>Selecciona herramientas</strong> de <code translate="no">tool_registry</code>, filtradas por política.</li>
<li><strong>Selecciona conocimiento</strong> de <code translate="no">knowledge_chunks</code>, por significado y por identificador exacto.</li>
<li><strong>Selecciona memoria</strong> de las dos colecciones de memoria descritas en <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memoria del agente tras el ensayo «Dreaming» de Anthropic</a>: busca en la wiki la dirección y haz grep en el registro de eventos para obtener los detalles.</li>
<li><strong>Aplica el presupuesto</strong>: cada componente se recorta hasta su límite, las partes estables van primero para que el almacenamiento en caché de prefijos funcione, y los recuentos de tokens por componente se registran con la traza.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Esquema</h3><p><code translate="no">tool_registry</code>, una fila por herramienta invocable:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Propósito</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, clave primaria</td><td>Servidor más nombre de la herramienta, de modo que volver a registrar un servidor hace un upsert en lugar de duplicar</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Servidor MCP o grupo de funciones al que pertenece la herramienta</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, analizador y coincidencia habilitados</td><td>Nombre más descripción; entrada para BM25 y la coincidencia por palabras clave</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Generado por la <a href="https://milvus.io/docs/full-text-search.md">función BM25</a> de Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> o <code translate="no">write</code>; el filtro de política principal</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY de VARCHAR</td><td>Qué roles de agente o inquilinos pueden ver la herramienta</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Desactivar una herramienta sin eliminarla</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Tokens que cuesta la definición completa en el prompt, contados una vez en el registro</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>La definición completa de la herramienta entregada al modelo</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, una fila por fragmento de documentación, tickets o código:</p><table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Propósito</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, clave primaria</td><td>ID del documento más la posición del fragmento</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>De dónde proviene el fragmento, para citas y re-ingesta</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filtros de ámbito; las versiones antiguas siguen siendo buscables pero quedan fuera de los resultados predeterminados</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Quién puede verlo; se filtra en cada consulta</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, con analizador y coincidencia habilitados</td><td>El fragmento; entrada para BM25 y coincidencia por palabras clave</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vectores</td><td>Embedding y BM25 para búsqueda híbrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY de VARCHAR</td><td>Códigos de error, números de ticket y nombres de símbolos extraídos en la ingesta, para búsquedas exactas</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Tokens que cuesta el fragmento, contados en la ingesta</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Actualidad, para desempates y comprobaciones de contenido obsoleto</td></tr>
</tbody>
</table>
<p>Dos campos hacen la mayor parte del trabajo. <strong><code translate="no">token_count</code> y <code translate="no">token_cost</code></strong> permiten al ensamblador llenar un presupuesto sumando números almacenados en lugar de tokenizar candidatos en cada llamada. <strong>Los campos de política</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) convierten los permisos en <a href="https://milvus.io/docs/filtered-search.md">búsqueda filtrada</a>: un paso de diagnóstico que filtra por <code translate="no">risk == "read"</code> nunca ve una herramienta de escritura, por muy similar que sea su descripción. Para muchos inquilinos, una <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a> en el campo de inquilino y las <a href="https://milvus.io/docs/multi_tenancy.md">estrategias de multi-tenencia</a> mantienen separados los datos de cada inquilino.</p>
<h3 id="Write-path" class="common-anchor-header">Ruta de escritura</h3><ul>
<li><strong>Herramientas</strong>: se escriben cuando un servidor MCP se conecta o cambia. El ensamblador incorpora nombre más descripción, cuenta los tokens de la definición completa y hace upsert por <code translate="no">tool_id</code>. El registro ocurre raramente, por lo que es barato.</li>
<li><strong>Conocimiento</strong>: se ingesta mediante un pipeline: fragmentar, embedding, contar tokens, insertar. Una primera carga grande va más rápido como importación masiva (el <a href="https://milvus.io/docs/integrate_with_spark.md">conector de Spark</a> escribe Parquet y lo importa); las actualizaciones posteriores son inserciones o upserts por <code translate="no">chunk_id</code>.</li>
<li><strong>Memoria</strong>: la escribe el agente mientras trabaja, en un registro de eventos de solo apéndice, y se cura sin conexión. Ese diseño se cubre en el <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Ruta de lectura: qué ocurre en cada paso</h3><ol>
<li><strong>Herramientas.</strong> Ejecuta una <a href="https://milvus.io/docs/multi-vector-search.md">búsqueda híbrida</a> (dense más BM25, fusionada con RRF) en <code translate="no">tool_registry</code>, filtrada por <code translate="no">enabled</code>, <code translate="no">risk</code> y rol. Recorre los resultados en orden y añade herramientas mientras la suma de <code translate="no">token_cost</code> se mantenga por debajo del presupuesto de herramientas (4.000 tokens en el ejemplo anterior). Incluye siempre una pequeña meta-herramienta <code translate="no">search_tools</code>, para que el agente pueda solicitar más herramientas cuando los mejores resultados no acierten.</li>
<li><strong>Conocimiento.</strong> Ejecuta una búsqueda híbrida en <code translate="no">knowledge_chunks</code>, filtrada por producto, versión y nivel de acceso. Cuando la solicitud contiene un identificador exacto (un código de error, un nombre de función, un número de ticket), ejecuta también una búsqueda literal, para que el fragmento que lo contiene nunca se pierda ante una paráfrasis que puntúe más alto. Una <a href="https://milvus.io/docs/keyword-match.md">coincidencia por palabras clave</a> simple no es suficiente por sí sola: el analizador puede dividir <code translate="no">PAY-1042</code> en <code translate="no">pay</code> y <code translate="no">1042</code> y coincidir con cualquiera de los dos tokens. Extrae los identificadores en un <a href="https://milvus.io/docs/array_data_type.md">campo de array</a> <code translate="no">identifiers</code> en la ingesta y filtra por él, o utiliza <a href="https://milvus.io/docs/phrase-match.md">coincidencia de frase</a> o un patrón <code translate="no">LIKE</code> sobre el texto indexado con NGRAM. Reordena y luego añade fragmentos mientras la suma de <code translate="no">token_count</code> se mantenga por debajo del presupuesto de conocimiento.</li>
<li><strong>Memoria.</strong> Busca el tema relevante en la wiki de memoria y luego haz grep en el registro de eventos dentro de los eventos que cita esa página, dentro del presupuesto de memoria.</li>
<li><strong>Ensamblar.</strong> Coloca primero las instrucciones y las definiciones de herramientas, ya que son lo que menos cambia; luego el conocimiento, la memoria, el estado de la conversación y el bloc de notas. Registra el recuento de tokens de cada componente junto con la traza.</li>
<li><strong>Compactar si es necesario.</strong> Si el total supera el umbral de compactación (75% de la ventana en el ejemplo), limpia primero los resultados de herramientas ya consumidos y luego resume los turnos más antiguos.</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Ejemplo práctico de cómo llenar un presupuesto de herramientas de 4,000 tokens: la búsqueda híbrida clasifica las herramientas de solo lectura, un filtro elimina una herramienta de escritura, el ensamblador agrega los costos de tokens almacenados en orden de clasificación y se detiene antes de la herramienta que superaría los 4,000, enviando seis herramientas que suman 3,850 tokens más una metapherramienta search_tools</span>
  </span>

<em>Figura 9. Llenando el presupuesto de herramientas a partir de los costos de tokens almacenados. Números ilustrativos.</em></p>
<p>El mismo patrón se aplica a la búsqueda de código: indexa funciones y fragmentos de archivos con el repositorio, la rama y la ruta como filtros, y usa la coincidencia por palabras clave para los nombres de símbolos. Para código estructurado, los índices de símbolos y el <code translate="no">grep</code> simple siguen siendo el primer paso más económico; la búsqueda semántica se gana su lugar en repositorios grandes o poco familiares. Nuestro resumen de <a href="https://milvus.io/blog/claude-code-context-management-tools.md">herramientas de código abierto para la gestión de contexto de Claude Code</a> compara ambos enfoques.</p>
<p><strong>¿Por qué recuperar herramientas siquiera?</strong> Con una docena de herramientas, podrías enviarlas todas. El patrón vale la pena una vez que los servidores MCP conectados te empujan a docenas o cientos de herramientas, que es de donde provienen los resultados de confusión anteriores. Aún no hemos ejecutado nuestro propio benchmark de selección de herramientas, por lo que los números RAG-MCP anteriores son la mejor referencia pública sobre la magnitud del efecto.</p><h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Una lista de verificación para la ingeniería de contexto en producción<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Registra el contexto ensamblado en cada llamada al modelo, con recuentos de tokens por componente.</li>
<li>Asigna un presupuesto a cada componente; comprime muy por debajo del tamaño de la ventana.</li>
<li>Coloca primero el contenido estable para que el caché de prefijos funcione.</li>
<li>Recupera herramientas, documentos y memorias en cada paso, con filtros de alcance.</li>
<li>Elimina los resultados de herramientas consumidos; saca las salidas grandes de la ventana y conserva una referencia.</li>
<li>Valida antes de escribir en notas o en memoria, y conserva la procedencia.</li>
<li>Delega la exploración ruidosa en los subagentes.</li>
<li>Clasifica una falla (deterioro, envenenamiento, distracción, confusión, conflicto) antes de cambiar las indicaciones.</li>
</ol>
<p>Los agentes que se ejecutan entre sesiones también necesitan memoria duradera, lo cual es tanto un problema de almacenamiento como de contexto. <strong><a href="https://cloud.zilliz.com/signup">Construye el paso de selección y la memoria del agente en Zilliz Cloud: nivel gratuito</a></strong>, o ejecuta <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> localmente en Docker.</p>
<h2 id="FAQ" class="common-anchor-header">Preguntas frecuentes<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">¿Qué es la ingeniería de contexto en términos simples?</h3><p>La ingeniería de contexto consiste en elegir qué ve un modelo de IA cada vez que se invoca. Para un agente, eso significa seleccionar las instrucciones, las definiciones de herramientas, los documentos recuperados, los recuerdos, el historial de conversación y las notas que entran en la ventana de contexto, y dejar fuera todo lo demás. El objetivo es dar al modelo la información suficiente para que el siguiente paso tenga éxito sin enterrarlo en tokens irrelevantes o contradictorios.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">¿Está la ingeniería de contexto reemplazando a la ingeniería de prompts?</h3><p>No. La ingeniería de prompts es parte de la ingeniería de contexto. Aún se necesitan instrucciones claras y bien estructuradas, pero en los sistemas de agentes las instrucciones suelen representar una pequeña parte de los tokens. La mayor parte del contexto son definiciones de herramientas, datos recuperados e historial, por lo que la mayoría de los problemas de calidad provienen de lo que se selecciona y se conserva, que es la parte del trabajo correspondiente a la ingeniería de contexto.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">¿Qué es la podredumbre de contexto?</h3><p>La pudrición de contexto es la caída en la precisión de los LLM a medida que crece la longitud de la entrada, incluso cuando la tarea sigue siendo simple. Chroma acuñó el término en un informe técnico de julio de 2025 que probó 18 modelos y encontró que el rendimiento se volvía menos confiable con entradas más largas y con contenido que distrae. La lección práctica es enviar menos tokens, pero más relevantes, en lugar de depender de una ventana de contexto grande. Profundizamos en <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">¿Qué tan grande debería ser el contexto de mi agente?</h3><p>Ajústalo por presupuesto, no por el máximo del modelo. Un punto de partida viable es asignar límites de tokens explícitos por componente (instrucciones, herramientas, conocimiento recuperado, memoria, historial, notas, salida) y activar la compactación alrededor del 70-80% de la ventana, dejando el resto como margen. Luego mide los recuentos reales de tokens por componente en tus trazas y ajusta desde ahí.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">¿Cómo ayuda una base de datos vectorial con la ingeniería de contexto?</h3><p>Una base de datos vectorial maneja el paso de "seleccionar" contenido que no se puede buscar por clave exacta. Recupera las pocas herramientas, fragmentos de documentos, fragmentos de código o recuerdos relevantes para el paso actual, filtrados por usuario, inquilino o permiso, de modo que solo esos lleguen al modelo. Esto mantiene pequeñas las partes dinámicas del contexto, lo que aborda la confusión y la pudrición de contexto.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">¿Debería usar subagentes o compactación para tareas largas?</h3><p>Usa compactación cuando el historial de un agente crece pero el trabajo es un solo hilo; mantiene la continuidad a costa de algunos detalles. Usa subagentes cuando la tarea tiene partes separables, como buscar en un código base o leer muchos documentos, porque cada subagente explora en una ventana limpia y devuelve solo un resultado breve. Muchos agentes de producción usan ambos.</p>
