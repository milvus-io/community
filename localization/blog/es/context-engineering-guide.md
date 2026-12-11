---
id: context-engineering-guide.md
title: >-
  I'll wait for the full content you'd like me to translate. You've provided
  only the title:


  **Context Engineering for AI Agents: A Practical Guide**


  Please paste the complete HTML article content, and I'll translate it into
  Spanish while preserving all HTML structure, tags, and code blocks.
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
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
  Ingeniería de contexto explicada: cómo se diferencia de la ingeniería de
  prompts, por qué falla el contexto del agente, un presupuesto de tokens y cómo
  construir el paso de selección en Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>La ingeniería de contexto es el trabajo de decidir qué tokens ve un LLM en cada llamada: instrucciones, definiciones de herramientas, conocimiento recuperado, memoria, estado de la conversación y notas. La ingeniería de prompts ajusta la redacción de una instrucción; la ingeniería de contexto construye el sistema que ensambla, recorta y actualiza todo lo que la rodea, paso a paso, dentro de un presupuesto fijo de tokens.</strong></p>
<p><em>Última actualización: noviembre de 2026</em></p>
<p>Un agente que ejecuta 50 pasos realiza 50 llamadas al modelo, cada una con un contexto diferente. Muchos fallos de los agentes no se deben a que «el modelo no es lo suficientemente inteligente», sino a que «al modelo se le mostraron las cosas equivocadas»: 40 esquemas de herramientas que no necesitaba, un error obsoleto del paso 3, un resumen que omitió la única restricción que importaba. Esta guía cubre qué compone el contexto del agente, cómo falla, las soluciones, un presupuesto de tokens práctico y cómo construir el paso de selección en <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: esquema, ruta de escritura y ruta de lectura por paso.</p>
<p><strong>Conclusiones clave</strong></p>
<ul>
<li>La ingeniería de contexto decide <em>qué ve el modelo</em>; la ingeniería de prompts decide <em>cómo se formula una instrucción</em>. La primera contiene a la segunda.</li>
<li>Un contexto más largo no es gratis. Chroma midió una caída de precisión a medida que crecía la entrada en 18 modelos, incluso en tareas simples (<a href="https://www.trychroma.com/research/context-rot">Chroma, julio de 2025</a>).</li>
<li>Un mal contexto falla de formas con nombre: deterioro, envenenamiento, distracción, confusión y conflicto. Cada una tiene una solución distinta.</li>
<li>La mayoría de las técnicas se reducen a cuatro movimientos: escribir el contexto, volver a seleccionarlo, comprimirlo o aislarlo en una ventana separada.</li>
<li>Asigna a cada componente un presupuesto de tokens y deja margen. La recuperación (herramientas, documentos, memoria, código) es la forma de mantener pequeñas las partes dinámicas.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">¿Qué es la ingeniería de contexto?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ingeniería de contexto es la práctica de seleccionar el conjunto completo de tokens que un LLM recibe en el momento de la inferencia para que el siguiente paso tenga probabilidades de éxito. Anthropic la describe como estrategias para «seleccionar y mantener el conjunto óptimo de tokens» durante la inferencia (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 de septiembre de 2025</a>).</p>
<p>El término se difundió en junio de 2025. El CEO de Shopify, Tobi Lütke, <a href="https://x.com/tobi/status/1935533422589399127">escribió</a> que prefería la «ingeniería de contexto» a la ingeniería de prompts porque nombra mejor la habilidad central: dar al modelo todo lo que necesita para que la tarea sea plausiblemente resoluble. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">coincidió una semana después</a>, describiendo las aplicaciones industriales de LLM como el llenado de la ventana de contexto con la información justa para el siguiente paso.</p>
<p>Importa más para los agentes que para los chatbots por el bucle: un agente ensambla el contexto en cada llamada a una herramienta, y cada resultado de herramienta se convierte en entrada de la siguiente llamada. Todo lo que dejes entrar se acumula.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Comparación: la ingeniería de prompts ajusta una sola llamada (instrucción, modelo, respuesta); la ingeniería de contexto reconstruye el contexto en cada paso de un bucle de agente, donde las instrucciones permanecen fijas, las herramientas, el conocimiento y la memoria se vuelven a seleccionar en cada paso, y cada resultado de herramienta se añade al estado del siguiente paso.</span>
  </span>

<em>Figura 1. Un prompt frente a un contexto reconstruido en cada paso. Conceptual.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Ingeniería de contexto frente a ingeniería de prompts: ¿cuál es la diferencia?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ingeniería de prompts optimiza el texto de la instrucción. La ingeniería de contexto optimiza la entrada completa y el sistema que la produce. Aun así escribes buenos prompts dentro de un sistema con ingeniería de contexto; solo dejas de esperar que el prompt contenga información que no puede contener.</p>
<table>
<thead>
<tr><th></th><th>Ingeniería de prompts</th><th>Ingeniería de contexto</th></tr>
</thead>
<tbody>
<tr><td>Pregunta principal</td><td>¿Cómo debería formular esto?</td><td>¿Qué debería ver el modelo en este paso?</td></tr>
<tr><td>Unidad de trabajo</td><td>Un prompt o plantilla</td><td>Cada llamada al modelo en una ejecución de varios pasos</td></tr>
<tr><td>Entradas principales</td><td>Instrucciones, ejemplos, formato de salida</td><td>Instrucciones + herramientas + datos recuperados + memoria + historial + notas</td></tr>
<tr><td>Fallo típico</td><td>Instrucción ambigua o mal especificada</td><td>Hecho faltante, tokens irrelevantes, estado obsoleto o contradictorio</td></tr>
<tr><td>Herramientas que usas</td><td>Plantillas de prompts, ejemplos few-shot, evaluaciones</td><td>Recuperación, búsqueda vectorial, resumidores, almacenes de memoria, subagentes, contadores de tokens, trazas</td></tr>
<tr><td>Cómo depuras</td><td>Reescribir y volver a ejecutar el prompt</td><td>Inspeccionar el contexto ensamblado en una traza y luego corregir el pipeline que lo construyó</td></tr>
</tbody>
</table>
<p>Una regla general: si la tarea se puede resolver con información que puedes pegar en un solo prompt, la ingeniería de prompts es suficiente. Una vez que el agente necesita conocimiento externo, continuidad entre turnos o más herramientas de las que caben cómodamente, el cuello de botella se traslada al contexto.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">¿Qué entra en la ventana de contexto de un agente?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ventana de contexto de un agente tiene seis partes, más espacio reservado para la respuesta. Algunas son estáticas y cambian rara vez; el resto se ensambla en cada paso mediante tu código.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagrama de la ventana de contexto de un agente: archivos de prompts, un registro de herramientas, un índice de conocimiento, un almacén de memoria, un registro de sesión y un almacén de notas alimentan seis bloques apilados en la ventana (instrucciones, definiciones de herramientas, conocimiento recuperado, memoria, estado de la conversación, bloc de notas) con espacio de salida reservado en la parte inferior.</span>
  </span>

<em>Figura 2. Las seis partes del contexto del agente y de dónde proviene cada una. Las partes en verde azulado suelen servirse mediante un índice vectorial.</em></p>
<ol>
<li><strong>Instrucciones.</strong> Prompt del sistema, rol, reglas, formato de salida y archivos de proyecto como <code translate="no">AGENTS.md</code> o <code translate="no">CLAUDE.md</code>. Son estables durante toda la sesión, por lo que debes ponerlos primero: los proveedores que admiten caché de prompts reutilizan un prefijo que no cambia.</li>
<li><strong>Definiciones de herramientas.</strong> Nombre, descripción y esquema JSON de cada herramienta invocable. Son fáciles de subestimar: conecta unos pocos servidores MCP y puedes enviar docenas de esquemas en cada llamada.</li>
<li><strong>Conocimiento recuperado.</strong> Documentación, tickets, fragmentos de código, filas de base de datos obtenidos para este paso.</li>
<li><strong>Memoria.</strong> Hechos y preferencias que sobreviven a la sesión: lo que el usuario decidió la semana pasada, qué enfoque ya falló. Cubrimos el lado del almacenamiento en <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memoria de agentes tras el ensayo «Dreaming» de Anthropic</a>.</li>
<li><strong>Estado de la conversación.</strong> Turnos del usuario, mensajes propios del agente, llamadas a herramientas y resultados de herramientas. Esta es la parte que crece en cada turno.</li>
<li><strong>Bloc de notas.</strong> El plan del agente, la lista de tareas pendientes y las notas de trabajo, idealmente mantenidos como un único registro que pueda reescribir en lugar de dispersos a lo largo del historial.</li>
</ol>
<p>El espacio restante es para la salida del modelo, incluidos los tokens de razonamiento. Nunca planifiques llenar la ventana al 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">¿Por qué fallan los contextos largos?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Los contextos largos fallan porque los modelos no usan todos los tokens por igual, y porque los tokens malos, una vez en la ventana, siguen influyendo en los pasos posteriores. Cinco modos de fallo con nombre cubren la mayor parte de lo que sale mal.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Cinco tarjetas que describen los modos de fallo del contexto: deterioro del contexto (la precisión cae a medida que crece la entrada), envenenamiento, distracción, confusión y conflicto, cada uno con un ejemplo y una solución.</span>
  </span>

<em>Figura 3. El deterioro del contexto es el efecto general de la longitud; los otros cuatro describen qué tipo de token malo entró.</em></p>
<p><strong>Deterioro del contexto.</strong> El término proviene del informe técnico de Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 de julio de 2025). En 18 modelos, el rendimiento se volvió menos fiable a medida que crecía la longitud de la entrada, incluso en tareas simples de recuperación. Los distractores lo empeoraron, y en LongMemEval todos los modelos obtuvieron una puntuación más alta con un prompt enfocado de unas 300 tokens que con el prompt completo de unas 113 mil tokens. Un resultado anterior apunta en la misma dirección: los modelos recuperan mejor la información del principio y del final de una entrada larga que la del medio (<a href="https://arxiv.org/abs/2307.03172">Liu et al., «Perdidos en el medio», 2023</a>). Para un análisis más profundo de por qué ocurre el deterioro y las estrategias de recuperación contra él, consulta <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Manteniendo a los agentes de IA con los pies en la tierra: estrategias de ingeniería de contexto que previenen el deterioro del contexto</a>.</p>
<p>Los otros cuatro nombres provienen del artículo de Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>Cómo fallan los contextos largos</em></a> (22 de junio de 2025), que atribuye al informe de DeepMind Gemini 2.5 haber señalado el envenenamiento:</p>
<ul>
<li><strong>Envenenamiento del contexto.</strong> Una alucinación o un dato erróneo entra en el contexto y se menciona una y otra vez. El agente de Pokémon de Gemini 2.5 persiguió objetivos imposibles después de que información errónea sobre el estado del juego entrara en sus notas.</li>
<li><strong>Distracción del contexto.</strong> El historial crece tanto que el modelo se apoya en él en lugar de en su entrenamiento, repitiendo acciones pasadas. Breunig cita al agente Gemini con más de unas 100 mil tokens (anecdótico) y un estudio de Databricks donde la corrección de Llama 3.1 405b empezaba a caer alrededor de los 32 mil tokens.</li>
<li><strong>Confusión del contexto.</strong> El contenido superfluo, a menudo demasiadas herramientas, reduce la calidad de las respuestas. En un estudio que cita, un Llama 3.1 8b cuantizado falló una tarea con 46 herramientas disponibles y tuvo éxito con 19.</li>
<li><strong>Conflicto del contexto.</strong> Partes del contexto se contradicen entre sí, típicamente un intento temprano erróneo junto a información correcta posterior. Cuando los investigadores de Microsoft y Salesforce dividieron los prompts de referencia en múltiples turnos, el rendimiento cayó un 39% en promedio (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Trátalos como un vocabulario de depuración: abre la traza, lee el contexto exacto del paso que falla y nombra cuál de los cinco estás viendo.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Técnicas de ingeniería de contexto que funcionan<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Casi todas las técnicas hacen una de cuatro cosas: escriben el contexto fuera de la ventana, lo seleccionan de vuelta, lo comprimen o lo aíslan en una ventana aparte. Esta agrupación proviene de <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> de LangChain (2 de julio de 2025); la guía de Anthropic describe el mismo conjunto como compactación, toma de notas, subagentes y recuperación justo a tiempo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Un mapa de cuatro columnas de técnicas: escribir (notas estructuradas, escrituras de memoria, salida de herramientas descargada, archivos de reglas), seleccionar (carga justo a tiempo, recuperación de conocimiento, herramientas, memoria y código), comprimir (compactación, limpieza de resultados de herramientas, recorte, filtros de salida), aislar (subagentes, sandboxes, campos de estado, alcance por tenant), con los modos de fallo que aborda cada una.</span>
  </span>

<em>Figura 4. Técnicas agrupadas según lo que hacen con la ventana de contexto. Los elementos en teal son cargas de trabajo de bases de datos vectoriales.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Recuperación y carga justo a tiempo (seleccionar)</h3><p>Mantén referencias ligeras en el contexto, como rutas de archivo, IDs o consultas de búsqueda, y carga el contenido solo cuando el agente lo necesite. Los agentes de codificación hacen esto con <code translate="no">grep</code> y lecturas de archivos. Para cualquier cosa que no se pueda direccionar por nombre exacto (un documento de diseño que analiza “rate limiting” sin usar tu término de búsqueda, un recuerdo de hace tres semanas, la herramienta correcta entre 200), necesitas recuperación semántica: incorpora la consulta, busca en un índice y coloca los mejores resultados en el contexto. La recuperación híbrida que combina vectores densos con <a href="https://milvus.io/docs/full-text-search.md">búsqueda de texto completo BM25</a> detecta tanto paráfrasis como identificadores exactos.</p>
<p>La recuperación también es la principal solución para la confusión. Menos fragmentos, pero más relevantes, superan a más fragmentos.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Compactación y resumen (comprimir)</h3><p>Cuando el historial se acerca a un umbral, resúmelo y continúa a partir del resumen. Anthropic recomienda empezar por la forma más ligera: limpiar los resultados de herramientas antiguos sobre los que el agente ya ha actuado. La compactación es con pérdidas, y un mal resumen puede contaminar todos los pasos posteriores, así que conserva los turnos recientes literalmente, preserva explícitamente las decisiones y las preguntas abiertas, y prueba tu prompt de resumidor con trazas de la misma manera que probarías cualquier otra cosa.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Antes y después de la compactación: en el disparador del 75% la ventana contiene instrucciones, conocimiento, turnos antiguos largos y literales y resultados de herramientas ya utilizados; después de limpiar los resultados de herramientas consumidos y resumir los turnos antiguos, contiene un breve resumen de las decisiones y preguntas abiertas, referencias a los resultados eliminados, turnos recientes literales y espacio libre</span>
  </span>

<em>Figura 5. Compactación, primero el paso más ligero. Alturas ilustrativas.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Subagentes y aislamiento (aislar)</h3><p>Entrega una tarea enfocada a un subagente con su propia ventana limpia y haz que devuelva solo un resultado condensado. Anthropic informa que los subagentes que exploran con decenas de miles de tokens suelen devolver entre 1.000 y 2.000 tokens al agente principal. El aislamiento es la solución más fuerte para el choque: los intentos fallidos permanecen en la ventana del subagente y nunca llegan a la principal. El costo es un mayor total de tokens y el riesgo de perder detalle en el traspaso.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Un agente principal envía tareas enfocadas a tres subagentes (buscar en el código, leer los documentos de diseño, reproducir el fallo); cada uno explora en su propia ventana con decenas de miles de tokens y devuelve un resultado de 1.000 a 2.000 tokens, de modo que los callejones sin salida nunca llegan a la ventana principal</span>
  </span>

<em>Figura 6. Aislamiento con subagentes.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Selección de herramientas mediante recuperación (seleccionar)</h3><p>En lugar de enviar cada esquema de herramienta en cada llamada, indexa las descripciones de las herramientas y recupera las pocas que coinciden con la solicitud actual. El artículo RAG-MCP reportó una precisión de selección de herramientas del 43,13% frente a un 13,62% de línea base cuando la lista completa de herramientas estaba en el prompt, al tiempo que reducía los tokens del prompt en más de la mitad (<a href="https://arxiv.org/abs/2505.03275">Gan y Sun, mayo de 2025</a>). Combina la coincidencia semántica con filtros estrictos: permisos, tenant, nivel de riesgo. El diseño siguiente muestra cómo.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Notas estructuradas (escribir)</h3><p>Deja que el agente mantenga su plan y sus notas de trabajo fuera de la ventana y que las vuelva a leer cuando lo necesite. Las notas sobreviven a la compactación, y el bloc de notas se convierte en un pequeño registro que el agente reescribe en lugar de una transcripción en constante crecimiento. Para la memoria que debe perdurar entre sesiones, escribe hechos duraderos en un almacén con procedencia (quién, cuándo, de qué fuente) para que una nota incorrecta pueda encontrarse y eliminarse. Nuestro <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria de agentes</a> muestra un diseño con Milvus para esto: un registro de eventos de solo añadir y una wiki curada reconstruida sin conexión.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Asociación de técnicas con fallos</h3><table>
<thead>
<tr><th>Síntoma en la traza</th><th>Modo de fallo probable</th><th>Lo primero que debes probar</th></tr>
</thead>
<tbody>
<tr><td>Se eligió la herramienta incorrecta, o se alucinó una herramienta a partir de un nombre similar</td><td>Confusión</td><td>Recupera las herramientas top-k; precisa las descripciones de las herramientas</td></tr>
<tr><td>El agente repite una acción que ya intentó</td><td>Distracción</td><td>Limpia los resultados de herramientas ya consumidos; compacta antes</td></tr>
<tr><td>El agente cita un “dato” que provino de su propio error anterior</td><td>Envenenamiento</td><td>Valida antes de escribir notas o memoria; reinicia desde un resumen limpio</td></tr>
<tr><td>La respuesta final mezcla una suposición inicial errónea con evidencia posterior</td><td>Choque</td><td>Elimina los intentos fallidos; lleva la exploración a un subagente</td></tr>
<tr><td>La calidad baja a medida que la sesión se alarga, sin un único elemento malo</td><td>Deterioro</td><td>Baja el umbral de compactación; recupera menos fragmentos, pero mejores</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Cómo presupuestar los tokens en la ventana de contexto<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Asigna a cada componente un presupuesto explícito de tokens, mide contra él en cada llamada y reserva margen para la salida y los picos. Sin un presupuesto, las partes que crecen (resultados de herramientas e historial) desplazan silenciosamente a las partes que importan (instrucciones y evidencia recuperada).</p>
<p>Este es un ejemplo desarrollado para una ventana de 128K tokens. Las asignaciones son un punto de partida para ajustarlas a partir de tus propias trazas, no óptimos medidos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Una barra apilada a escala de una ventana de 128K tokens: instrucciones 2K, definiciones de herramientas 4K, conocimiento recuperado 24K, memoria 3K, estado de la conversación 16K, bloc de notas 3K, resultados de herramientas actuales 20K, reserva de salida 16K y 40K de margen, con un disparador de compactación en 96K.</span>
  </span>

<em>Figura 7. Presupuesto de tokens ilustrativo, dibujado a escala. La compactación se dispara al 75% de la ventana.</em></p>
<table>
<thead>
<tr><th>Componente</th><th style="text-align:right">Presupuesto (tokens)</th><th style="text-align:right">Participación</th><th>Cómo se mantiene dentro del presupuesto</th></tr>
</thead>
<tbody>
<tr><td>Instrucciones</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>Prompt de sistema breve; detalles en archivos que se cargan bajo demanda</td></tr>
<tr><td>Definiciones de herramientas</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>Herramientas recuperadas top-k, no todas las herramientas conectadas</td></tr>
<tr><td>Conocimiento recuperado</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>Búsqueda híbrida, de 8 a 12 fragmentos reordenados</td></tr>
<tr><td>Memoria</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Filtrada por usuario y actualidad, deduplicada</td></tr>
<tr><td>Estado de la conversación</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>Resumen continuo más los últimos turnos literalmente</td></tr>
<tr><td>Bloc de notas / plan</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Un único registro de notas que el agente reescribe</td></tr>
<tr><td>Resultados de herramientas actuales</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>Trunca salidas grandes; limpia después de usarlas</td></tr>
<tr><td>Reserva de salida</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, incluyendo el razonamiento</td></tr>
<tr><td>Margen</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>Absorbe picos; la compactación se activa antes del límite</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Cuenta con el contador de tokens de tu proveedor y registra los números por componente con cada traza, en lugar de estimar. Escribe los umbrales como reglas aplicables (“compactar al 75%”, “como máximo 12 fragmentos recuperados”), no como “mantén el contexto pequeño”. El margen es deliberado: dado el deterioro del contexto, un último 30% vacío es más barato que depurar lo que ocurre cuando se llena. Todavía no hemos publicado números medidos por componente; registra los tuyos y ajusta las asignaciones a partir de ellos.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">¿Dónde encaja la búsqueda vectorial en la ingeniería de contexto?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La búsqueda vectorial es el paso de «selección» para cualquier cosa que no puedas buscar por una clave exacta. En los sistemas de agentes aparece en cuatro lugares, todos ellos sirven a las partes dinámicas y por paso del presupuesto anterior.</p>
<table>
<thead>
<tr><th>Uso</th><th>Qué se indexa</th><th>Filtro que sueles necesitar</th><th>Notas</th></tr>
</thead>
<tbody>
<tr><td>Recuperación de herramientas</td><td>Nombre de la herramienta + descripción</td><td>Permisos, nivel de riesgo, tenant</td><td>La mayor ganancia una vez que superas unas pocas docenas de herramientas</td></tr>
<tr><td>Recuperación de conocimiento</td><td>Fragmentos de documentos, tickets y wiki</td><td>Producto, versión, nivel de acceso</td><td>La búsqueda híbrida densa + BM25 ayuda con identificadores exactos</td></tr>
<tr><td>Recuperación de memoria</td><td>Hechos, decisiones, resúmenes de episodios</td><td>ID de usuario, rango de tiempo</td><td>Consulta el <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria de agentes</a></td></tr>
<tr><td>Búsqueda de código</td><td>Funciones y fragmentos de archivos</td><td>Repositorio, rama, ruta</td><td>Complementa a <code translate="no">grep</code>, no lo reemplaza</td></tr>
</tbody>
</table>
<p>Dos propiedades importan más que la velocidad bruta aquí. Primera, <strong>búsqueda filtrada</strong>: la recuperación para agentes casi siempre conlleva un ámbito (este usuario, este tenant, herramientas de solo lectura), y la <a href="https://milvus.io/docs/filtered-search.md">búsqueda filtrada en Milvus</a> aplica filtros escalares como parte de la consulta vectorial. Para la memoria por usuario a escala, la <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a> y las <a href="https://milvus.io/docs/multi_tenancy.md">estrategias de multi-tenancy</a> mantienen separados los datos de cada tenant. Segunda, <strong>recuperación híbrida</strong>: Milvus puede ejecutar búsquedas densas y dispersas (BM25) en una sola solicitud y fusionarlas con un reordenador como RRF, como se describe en la <a href="https://milvus.io/docs/multi-vector-search.md">búsqueda híbrida multi-vector</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Cómo construir el paso de selección en Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>El paso de selección es un pequeño servicio que se ejecuta antes de cada llamada al modelo: decide qué herramientas, documentos y recuerdos entran en la ventana, y aplica el presupuesto de tokens mencionado anteriormente. A continuación se muestra una forma de construirlo con Milvus como único almacén. Es un diseño de referencia, no un sistema con evaluación comparativa.</p>
<h3 id="Architecture" class="common-anchor-header">Arquitectura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Arquitectura de un ensamblador de contexto: para cada paso del agente, se construye una consulta a partir del mensaje del usuario y del paso actual del plan; el ensamblador recupera herramientas de una colección tool_registry con un filtro de políticas, conocimiento de una colección knowledge_chunks con búsqueda híbrida y coincidencia de palabras clave, y memoria de las colecciones memory_wiki y memory_events; un paso de presupuesto mantiene cada componente dentro de su límite de tokens, ordena primero las partes estables y envía el contexto ensamblado al modelo mientras registra los recuentos de tokens por componente</span>
  </span>

<em>Figura 8. Un ensamblador de contexto en Milvus. Conceptual.</em></p>
<p>Para cada paso, el ensamblador:</p>
<ol>
<li><strong>Construye una consulta</strong> a partir del mensaje más reciente del usuario y del paso actual del plan del agente, no de todo el historial.</li>
<li><strong>Selecciona herramientas</strong> de <code translate="no">tool_registry</code>, filtradas por política.</li>
<li><strong>Selecciona conocimiento</strong> de <code translate="no">knowledge_chunks</code>, por significado y por identificador exacto.</li>
<li><strong>Selecciona memoria</strong> de las dos colecciones de memoria descritas en <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">el ensayo «La memoria de los agentes después del ensayo “Dreaming” de Anthropic»</a>: busca en la wiki la dirección y examina el registro de eventos para los detalles.</li>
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
<tr><td><code translate="no">description</code></td><td>VARCHAR, con analizador y coincidencia habilitados</td><td>Nombre más descripción; entrada para BM25 y coincidencia de palabras clave</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Generado por la <a href="https://milvus.io/docs/full-text-search.md">función BM25</a> de Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> o <code translate="no">write</code>; el filtro de políticas principal</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY de VARCHAR</td><td>Qué roles de agente o inquilinos pueden ver la herramienta</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Desactivar una herramienta sin eliminarla</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Tokens que cuesta la definición completa en el prompt, contados una vez al registrarla</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>La definición completa de la herramienta que se entrega al modelo</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, una fila por fragmento de documentación, tickets o código:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Propósito</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, clave primaria</td><td>Identificador del documento más posición del fragmento</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>De dónde proviene el fragmento, para citas y reingesta</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filtros de alcance; las versiones antiguas siguen siendo buscables pero fuera de los resultados por defecto</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Quién puede verlo; se filtra en cada consulta</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, con analizador y coincidencia habilitados</td><td>El fragmento; entrada para BM25 y coincidencia de palabras clave</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vectores</td><td>Embedding y BM25 para búsqueda híbrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY de VARCHAR</td><td>Códigos de error, números de ticket y nombres de símbolos extraídos en la ingesta, para búsquedas exactas</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Tokens que cuesta el fragmento, contados en la ingesta</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Frescura, para desempates y comprobaciones de contenido obsoleto</td></tr>
</tbody>
</table>
<p>Dos campos hacen la mayor parte del trabajo. **<code translate="no">token_count</code> y <code translate="no">token_cost</code>** permiten al ensamblador llenar un presupuesto sumando números almacenados en lugar de tokenizar candidatos en cada llamada. **Los campos de política** (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) convierten los permisos en <a href="https://milvus.io/docs/filtered-search.md">búsqueda filtrada</a>: un paso de diagnóstico que filtra por <code translate="no">risk == "read"</code> nunca ve una herramienta de escritura, por muy similar que sea su descripción. Para muchos inquilinos, una <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a> en el campo del inquilino y las <a href="https://milvus.io/docs/multi_tenancy.md">estrategias de multiinquilino</a> mantienen separados los datos de cada inquilino.</p>
<h3 id="Write-path" class="common-anchor-header">Ruta de escritura</h3><ul>
<li><strong>Herramientas</strong> se escriben cuando un servidor MCP se conecta o cambia. El ensamblador incorpora nombre más descripción, cuenta los tokens de la definición completa y hace upsert por <code translate="no">tool_id</code>. El registro ocurre raramente, por lo que es barato.</li>
<li><strong>Conocimiento</strong> se ingiere mediante una canalización: dividir en fragmentos, incrustar, contar tokens, insertar. Una primera carga grande es más rápida como importación masiva (el <a href="https://milvus.io/docs/integrate_with_spark.md">conector de Spark</a> escribe Parquet y lo importa); las actualizaciones posteriores son inserciones o upserts por <code translate="no">chunk_id</code>.</li>
<li><strong>Memoria</strong> es escrita por el agente mientras trabaja, en un registro de eventos de solo añadir, y curada fuera de línea. Ese diseño se cubre en el <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artículo sobre memoria</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Ruta de lectura: qué ocurre en cada paso</h3><ol>
<li><strong>Herramientas.</strong> Ejecute una <a href="https://milvus.io/docs/multi-vector-search.md">búsqueda híbrida</a> (dense más BM25, fusionada con RRF) sobre <code translate="no">tool_registry</code>, filtrada por <code translate="no">enabled</code>, <code translate="no">risk</code> y rol. Recorra los resultados en orden y agregue herramientas mientras la suma de <code translate="no">token_cost</code> se mantenga por debajo del presupuesto de herramientas (4,000 tokens en el ejemplo anterior). Incluya siempre una pequeña meta-herramienta <code translate="no">search_tools</code>, para que el agente pueda solicitar más herramientas cuando los mejores resultados fallan.</li>
<li><strong>Conocimiento.</strong> Ejecute una búsqueda híbrida en <code translate="no">knowledge_chunks</code>, filtrada por producto, versión y nivel de acceso. Cuando la solicitud contenga un identificador exacto (un código de error, un nombre de función, un número de ticket), ejecute también una búsqueda literal, de modo que el fragmento que lo contiene nunca se pierda ante una paráfrasis con mayor puntuación. Una <a href="https://milvus.io/docs/keyword-match.md">coincidencia de palabras clave</a> simple no es suficiente por sí sola: el analizador puede dividir <code translate="no">PAY-1042</code> en <code translate="no">pay</code> y <code translate="no">1042</code> y hacer coincidir cualquiera de los tokens. Extraiga los identificadores en un <a href="https://milvus.io/docs/array_data_type.md">campo de matriz</a> <code translate="no">identifiers</code> en la ingesta y filtre sobre él, o use <a href="https://milvus.io/docs/phrase-match.md">coincidencia de frases</a> o un patrón <code translate="no">LIKE</code> sobre el texto indexado con NGRAM. Reordene y luego agregue fragmentos mientras la suma de <code translate="no">token_count</code> se mantenga por debajo del presupuesto de conocimiento.</li>
<li><strong>Memoria.</strong> Busque en la wiki de memoria el tema relevante y luego examine el registro de eventos dentro de los eventos que esa página cita, dentro del presupuesto de memoria.</li>
<li><strong>Ensamblar.</strong> Coloque las instrucciones y las definiciones de herramientas primero, ya que son las que menos cambian; luego conocimiento, memoria, estado de la conversación y el bloc de notas. Registre el recuento de tokens de cada componente con la traza.</li>
<li><strong>Compactar si es necesario.</strong> Si el total supera el umbral de compactación (75% de la ventana en el ejemplo), primero borre los resultados de herramientas ya consumidos y luego resuma las conversaciones más antiguas.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Ejemplo práctico de cómo llenar un presupuesto de herramientas de 4,000 tokens: la búsqueda híbrida clasifica herramientas de solo lectura, una herramienta de escritura se elimina con el filtro, el ensamblador agrega costos de tokens almacenados en orden de clasificación y se detiene antes de la herramienta que cruzaría los 4,000, enviando seis herramientas con un total de 3,850 tokens más una meta-herramienta search_tools</span>
  </span>

<em>Figura 9. Llenado del presupuesto de herramientas a partir de costos de tokens almacenados. Números ilustrativos.</em></p>
<p>El mismo patrón cubre la búsqueda de código: indexe funciones y fragmentos de archivos con repo, rama y ruta como filtros, y use la coincidencia de palabras clave para nombres de símbolos. Para código estructurado, los índices de símbolos y el <code translate="no">grep</code> simple siguen siendo la opción inicial más económica; la búsqueda semántica gana su lugar en repositorios grandes o poco familiares. Nuestra recopilación de <a href="https://milvus.io/blog/claude-code-context-management-tools.md">herramientas de código abierto para la gestión de contexto en Claude Code</a> compara ambos enfoques.</p>
<p><strong>¿Por qué recuperar herramientas?</strong> Con una docena de herramientas podrías enviarlas todas. El patrón vale la pena una vez que los servidores MCP conectados te llevan a docenas o cientos de herramientas, que es de donde provienen los resultados de confusión anteriores. Todavía no hemos ejecutado nuestro propio benchmark de selección de herramientas, por lo que los números RAG-MCP anteriores son la mejor referencia pública sobre el tamaño del efecto.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Una lista de verificación para la ingeniería de contexto en producción<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Registre el contexto ensamblado para cada llamada al modelo, con recuentos de tokens por componente.</li>
<li>Presupueste cada componente; compacte muy por debajo del tamaño de la ventana.</li>
<li>Coloque el contenido estable primero para que el almacenamiento en caché de prefijos funcione.</li>
<li>Recupere herramientas, documentos y recuerdos por paso, con filtros de alcance.</li>
<li>Limpie los resultados de herramientas consumidos; mueva las salidas grandes fuera de la ventana y conserve una referencia.</li>
<li>Valide antes de escribir en notas o memoria, y mantenga la procedencia.</li>
<li>Empuje la exploración ruidosa hacia subagentes.</li>
<li>Clasifique un fallo (putrefacción, envenenamiento, distracción, confusión, conflicto) antes de cambiar los prompts.</li>
</ol>
<p>Los agentes que se ejecutan en múltiples sesiones también necesitan memoria duradera, que es tanto un problema de almacenamiento como de contexto. <strong><a href="https://cloud.zilliz.com/signup">Construye el paso de selección y la memoria de agentes en Zilliz Cloud — plan gratuito</a></strong>, o ejecuta <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> localmente en Docker.</p>
<h2 id="FAQ" class="common-anchor-header">Preguntas frecuentes<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">¿Qué es la ingeniería de contexto en términos simples?</h3><p>La ingeniería de contexto consiste en elegir qué ve un modelo de IA en cada llamada. Para un agente, eso significa seleccionar las instrucciones, las definiciones de herramientas, los documentos recuperados, las memorias, el historial de conversación y las notas que van a la ventana de contexto, y mantener fuera todo lo demás. El objetivo es dar al modelo la información suficiente para que el siguiente paso tenga éxito sin abrumarlo con tokens irrelevantes o contradictorios.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">¿Está la ingeniería de contexto reemplazando a la ingeniería de prompts?</h3><p>No. La ingeniería de prompts es parte de la ingeniería de contexto. Aún necesitas instrucciones claras y bien estructuradas, pero en los sistemas de agentes las instrucciones suelen ser una pequeña parte de los tokens. La mayor parte del contexto son definiciones de herramientas, datos recuperados e historial, por lo que la mayoría de los problemas de calidad provienen de lo que se selecciona y se conserva, que es la parte de la ingeniería de contexto del trabajo.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">¿Qué es la degradación del contexto?</h3><p>La degradación del contexto es la caída en la precisión de los LLM a medida que crece la longitud de la entrada, incluso cuando la tarea sigue siendo simple. Chroma acuñó el término en un informe técnico de julio de 2025 en el que probó 18 modelos y encontró que el rendimiento se volvía menos fiable con entradas más largas y con contenido que distrae. La lección práctica es enviar menos tokens y más relevantes, en lugar de depender de una ventana de contexto grande. Profundizamos en <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Manteniendo a los agentes de IA fundamentados</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">¿Qué tamaño debe tener el contexto de mi agente?</h3><p>Dimensiona el contexto según el presupuesto, no según el máximo del modelo. Un punto de partida viable es asignar límites explícitos de tokens por componente (instrucciones, herramientas, conocimiento recuperado, memoria, historial, notas, salida) y activar la compactación alrededor del 70-80% de la ventana, dejando el resto como margen. Luego mide los recuentos reales de tokens por componente en tus trazas y ajusta a partir de ahí.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">¿Cómo ayuda una base de datos vectorial con la ingeniería de contexto?</h3><p>Una base de datos vectorial se encarga del paso de “selección” para el contenido que no se puede buscar por clave exacta. Recupera las pocas herramientas, fragmentos de documentos, fragmentos de código o memorias relevantes para el paso actual, filtrados por usuario, inquilino o permiso, de modo que solo esos lleguen al modelo. Esto mantiene pequeñas las partes dinámicas del contexto, lo que aborda la confusión y la degradación del contexto.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">¿Debo usar subagentes o compactación para tareas largas?</h3><p>Usa la compactación cuando el historial de un agente crece pero el trabajo es un único hilo; mantiene la continuidad a costa de perder algo de detalle. Usa subagentes cuando la tarea tiene partes separables, como buscar en una base de código o leer muchos documentos, porque cada subagente explora en una ventana limpia y devuelve solo un resultado breve. Muchos agentes de producción usan ambas.</p>
