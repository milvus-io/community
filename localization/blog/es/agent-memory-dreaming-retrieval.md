---
id: agent-memory-dreaming-retrieval.md
title: >-
  Memoria de agentes después del ensayo 'Dreaming' de Anthropic: qué cambia para
  la recuperación
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  El ensayo de Anthropic sobre memoria de agentes divide la memoria en cuatro
  capas y muestra que las wikis curadas más la búsqueda superan a la búsqueda
  por sí sola. Qué significa para los stacks de recuperación.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>La memoria del agente</strong> es lo que un agente aprende de su propio trabajo y conserva entre sesiones. El ensayo de Anthropic del 6 de noviembre de 2026 la divide en cuatro capas (transcripciones, notas, representaciones, contexto inyectado) más un proceso offline de “sueño” que las selecciona. Su resultado principal para los creadores de recuperación: la memoria seleccionada combinada con la búsqueda obtuvo una puntuación más alta que la búsqueda sola.</p>
<p><em>Última actualización: noviembre de 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Puntos clave<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>El ensayo de Anthropic “<a href="https://www.anthropic.com/research/components-of-agent-memory">Los componentes de la memoria del agente</a>” (6 de noviembre de 2026) define una jerarquía de memoria de cuatro capas y excluye de la “memoria del agente” las actualizaciones de pesos, el aprendizaje en contexto y la compactación.</li>
<li>En un corpus de documentación de aproximadamente 350,000 archivos, una wiki soñada más la búsqueda cumplió el 61% de los criterios evaluados, frente al 53% de la búsqueda sola, y usó unos 20,000 tokens menos por pregunta (Anthropic, 6 de noviembre de 2026).</li>
<li>La búsqueda no desapareció. La mejor configuración del ensayo mantuvo una capa de búsqueda bajo las capas seleccionadas.</li>
<li>El sueño es una API real: un trabajo asíncrono sobre un almacén de memoria y de 1 a 100 sesiones pasadas, en vista previa de investigación en la API de Claude (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentación de Anthropic</a>, consultada el 19 de noviembre de 2026).</li>
<li>Si construyes la tuya propia, Milvus puede ser el único almacén: una colección de eventos de solo anexar (append-only) que consultas con grep para obtener detalles, una colección wiki que buscas para orientarte, y un trabajo de Spark que reconstruye la wiki offline. El diseño está a continuación.</li>
</ul><h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">¿Qué publicó realmente Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic publicó un ensayo de ingeniería, no un modelo nuevo. Escrito por Lance Martin y con fecha del 6 de noviembre de 2026, explica cómo se combinan las funciones de memoria de Claude y presenta experimentos en varios benchmarks. La función de dreaming en sí se anunció antes, en Code with Claude en mayo de 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 de mayo de 2026</a>); el ensayo de noviembre es el que hizo públicos el diseño y los datos.</p>
<p>Su definición es deliberadamente restringida: no es fine-tuning, ni aprendizaje en contexto, ni compactación (resúmenes que reemplazan turnos anteriores en una ventana de contexto nueva).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Una pirámide de cuatro capas: transcripciones en la base, luego notas de memoria, representaciones de memoria como una wiki y contexto inyectado en la parte superior, con un proceso de dreaming que lee las transcripciones y reescribe las capas superiores</span>
  </span>

<em>Figura 1. La jerarquía de memoria descrita en el ensayo de Anthropic. Los anchos de las capas son ilustrativos.</em></p><h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">¿Cuáles son las cuatro capas de la memoria del agente?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Las cuatro capas van desde crudas y grandes hasta curadas y pequeñas. Desde abajo:</p><ol>
<li><strong>Transcripciones.</strong> Un registro de eventos buscable de lo que hizo el agente.</li>
<li><strong>Notas de memoria.</strong> Observaciones relevantes que el agente escribe durante una sesión, normalmente archivos en una carpeta o almacén de memoria.</li>
<li><strong>Representaciones de memoria.</strong> Formas estructuradas construidas a partir de notas, como una wiki de páginas enlazadas.</li>
<li><strong>Contexto inyectado.</strong> Una pequeña capa cargada en cada nueva sesión para que el agente nunca tenga que buscarla. El ensayo señala que la memoria automática de Claude Code carga solo las primeras 200 líneas o 25 KB de <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Soñar</strong> es el proceso que conecta las capas. Entre sesiones, Claude relee las transcripciones y las notas existentes, corrige las notas que resultaron incorrectas, construye representaciones y promueve lo que importa al contexto inyectado. El ensayo atribuye la idea a la investigación sobre cómputo en tiempo de sueño de Letta y UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">¿Supera la memoria curada a la búsqueda?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En las propias tareas del ensayo, la memoria curada más búsqueda superó a la búsqueda sola, y la memoria curada sola también lo hizo en ocasiones. Los números siguientes son de Anthropic, del ensayo del 6 de noviembre; el ensayo no publica intervalos de confianza, y algunas comparaciones provienen de un número reducido de ejecuciones.</p>
<table>
<thead>
<tr><th>Tarea (Anthropic, 6 nov 2026)</th><th>Solo búsqueda</th><th>Memoria curada</th><th>Curada + búsqueda</th></tr>
</thead>
<tbody>
<tr><td>Docs de Stainless, ~350K archivos (~420M tokens), 25 preguntas</td><td>53%</td><td>48% (wiki tras 128 sesiones de sueño; 13% al inicio)</td><td><strong>61%</strong>, ~20K tokens menos por pregunta</td></tr>
<tr><td>Tarea de fusión LAB de Harvey, preguntas multidocumento</td><td>73%</td><td><strong>87%</strong> (wiki)</td><td>no informado</td></tr>
<tr><td>Tarea de base de datos CL-Bench, recompensa media de Opus 5.5</td><td>0.655 (sin memoria)</td><td><strong>0.838</strong> (con memoria)</td><td>n/a</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Gráfico de barras horizontales a escala: en docs de Stainless, wiki antes de soñar 13%, wiki tras 128 sueños 48%, solo búsqueda 53%, wiki más búsqueda 61%; en Harvey LAB, solo búsqueda 73%, wiki 87%" class="doc-image" id="gráfico-de-barras-horizontales-a-escala:-en-docs-de-stainless,-wiki-antes-de-soñar-13%,-wiki-tras-128-sueños-48%,-solo-búsqueda-53%,-wiki-más-búsqueda-61%;-en-harvey-lab,-solo-búsqueda-73%,-wiki-87%">
    <span>Gráfico de barras horizontales a escala: en docs de Stainless, wiki antes de soñar 13%, wiki tras 128 sueños 48%, solo búsqueda 53%, wiki más búsqueda 61%; en Harvey LAB, solo búsqueda 73%, wiki 87%</span>
  </span>

<em>Figura 2. Puntajes informados del ensayo de Anthropic, dibujados a escala.</em></p>
<p>Dos advertencias del mismo ensayo: en otra tarea de Harvey la wiki creció hasta 1.77 veces su corpus fuente (203 KB frente a 115 KB), y registrar solo los fallos redujo la ganancia de CL-Bench de Opus 5 en 0.234. Lo que el agente elige escribir importa.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">¿Es la memoria del agente lo mismo que RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>No, pero comparten el paso de recuperación. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> recupera de un corpus que alguien más escribió; la memoria del agente recupera de lo que el agente escribió sobre su propio trabajo, y añade una ruta de escritura y un paso de curación.</p>
<p>El ensayo mantiene la búsqueda en el panorama (transcripciones buscables y búsqueda en el mejor resultado de Stainless), pero <strong>no</strong> dice cómo funciona esa búsqueda. Menciona búsqueda de archivos, texto y transcripciones, y nunca menciona embeddings ni búsqueda vectorial. Los almacenes de memoria gestionada de Anthropic se montan en el sandbox del agente como un directorio bajo <code translate="no">/mnt/memory/</code> y se leen con las herramientas estándar de archivos del agente (<a href="https://platform.claude.com/docs/en/managed-agents/memory">documentación de memoria</a>, consultada el 19 nov 2026). Por lo tanto, trate cualquier afirmación de que "Anthropic usa búsqueda vectorial para la memoria" como no respaldada.</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">¿Cómo se construye la memoria de un agente en Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La memoria gestionada de Anthropic se almacena en archivos dentro de un sandbox. Una memoria construida por uno mismo no necesita archivos en absoluto: Milvus puede ser el único almacén, tanto para el historial crudo como para la wiki curada. El diseño siguiente usa dos colecciones y dos formas de buscar en ellas: <strong>busca en la wiki para orientarte, haz grep en el registro de eventos para obtener detalles.</strong> Es un diseño de referencia, no un sistema evaluado con benchmarks; los umbrales denominados puntos de partida requieren ajustes con tus propios datos.</p>
<h3 id="Architecture" class="common-anchor-header">Arquitectura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Arquitectura: una sesión de agente busca orientación en una colección memory_wiki (un alias que apunta a la versión en vivo) y hace grep en una colección memory_events para obtener detalles exactos, y añade turnos, llamadas a herramientas y notas a memory_events; un trabajo de sueño (dream job) offline de Spark lee una instantánea de memory_events, importa masivamente una nueva versión de la wiki y cambia el alias.</span>
  </span>

<em>Figura 3. Dos colecciones, dos formas de buscar, un trabajo offline. Conceptual.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> es la base cruda: cada turno, llamada a herramienta y nota, de solo adición. Es la fuente de verdad.</li>
<li><strong><code translate="no">memory_wiki</code></strong> es lo que produce el proceso de dream: una página por tema más algunos hechos inyectados. Las sesiones lo leen a través de un <a href="https://milvus.io/docs/manage-aliases.md">alias</a> que apunta a la versión actual.</li>
<li><strong>Online</strong>, una sesión añade a <code translate="no">memory_events</code>, busca en la wiki el tema correcto y hace grep en los eventos para obtener detalles exactos.</li>
<li><strong>Offline</strong>, un trabajo de dream lee una instantánea de <code translate="no">memory_events</code>, construye una nueva versión de la wiki como una colección nueva y cambia el alias. Las sesiones nunca lo esperan.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Esquema: dos colecciones</h3><p><code translate="no">memory_events</code>, escrito online, nunca editado:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Propósito</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, clave primaria</td><td>Único por evento</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a></td><td>Un inquilino por agente o usuario; cada solicitud filtra por él</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sesión a la que pertenece el evento</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Milisegundos desde la época; ventanas de tiempo y ordenamiento</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> o <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, con analizador y coincidencia habilitados</td><td>El contenido; entrada para BM25, coincidencia de palabras clave (<code translate="no">TEXT_MATCH</code> necesita tanto <code translate="no">enable_analyzer</code> como <code translate="no">enable_match</code>) y coincidencia de subcadenas</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Generado por la <a href="https://milvus.io/docs/full-text-search.md">función BM25</a> de Milvus a partir de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nombre de la herramienta, código de salida, rutas de archivo, códigos de error</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, escrito por una ejecución de dream, solo lectura después:</p><table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Propósito</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, clave primaria</td><td>Estable por tema, de modo que una página conserva su id entre versiones</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, clave de partición</td><td>El mismo límite de tenant que los eventos</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (una página de tema) o <code translate="no">injected</code> (un dato breve cargado al inicio de la sesión)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>La página; <code translate="no">text</code> tiene el analizador activado</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vectores</td><td>Embedding y BM25 de la página, para búsqueda híbrida</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY de VARCHAR</td><td>Eventos en los que se basa la página: el camino desde el resumen hasta la evidencia</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Cuánta evidencia, de cuántas sesiones y cuán reciente</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Qué ejecución produjo esta versión</td></tr>
</tbody>
</table>
<p>Índices: un índice vectorial sobre <code translate="no">dense</code> y un índice invertido disperso sobre <code translate="no">sparse</code> en ambas colecciones; en <code translate="no">memory_events</code>, un <a href="https://milvus.io/docs/ngram.md">índice NGRAM</a> sobre <code translate="no">text</code> para coincidencias de subcadenas, e índices escalares sobre <code translate="no">kind</code> y <code translate="no">created_at</code>.</p>
<p>Por qué dos colecciones en lugar de una con un campo de capa:</p>
<ul>
<li><strong>Ciclos de vida diferentes.</strong> Los eventos llegan uno a uno, todo el día. La wiki se recalcula por lotes. Mantenerlos separados significa que una reescritura de dream nunca compite con las escrituras en vivo.</li>
<li><strong>Publicación atómica y rollback.</strong> Cada ejecución escribe una colección wiki nueva completa; el alias se mueve solo después de que las comprobaciones pasan, y la versión anterior permanece para el rollback.</li>
<li><strong>El registro bruto permanece inmutable.</strong> Nada en <code translate="no">memory_events</code> tiene que ser marcado o reescrito después de un dream. Qué eventos absorbió una página se registra una vez, en <code translate="no">source_event_ids</code>.</li>
<li><strong>Coincide con cómo los motores por lotes escriben en Milvus.</strong> Importar en masa una colección nueva es la salida natural de un trabajo de Spark, y mucho más barato que las actualizaciones fila por fila.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Ruta de escritura</h3><p>Solo <code translate="no">memory_events</code> se escribe en línea. Cada turno y llamada de herramienta se convierte en una fila (la salida larga de herramienta se divide en fragmentos), y una nota es una fila con <code translate="no">kind = note</code>. Tu aplicación calcula <code translate="no">dense</code> en el momento de la escritura; Milvus calcula el vector BM25 y mantiene el índice NGRAM, de modo que un nuevo código de error o ruta de archivo se puede buscar con grep tan pronto como la fila llega. Las notas no se deduplican en el momento de la escritura; ese es el trabajo del sueño, lo que mantiene la ruta caliente como una inserción simple.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Búsqueda: la wiki para orientación, grep para detalles</h3><p>Las dos colecciones responden a preguntas diferentes, y un agente utiliza ambas.</p>
<p><strong>Busca en la wiki para orientarte.</strong> “¿Qué sabemos sobre los lanzamientos?” o “¿qué está relacionado con este fallo?” es una pregunta semántica. Una <a href="https://milvus.io/docs/multi-vector-search.md">búsqueda híbrida</a> en <code translate="no">memory_wiki</code> (dense más BM25, fusionada con el <a href="https://milvus.io/docs/rrf-ranker.md">clasificador RRF</a>) devuelve las páginas de tema correctas, y las demás páginas más cercanas muestran qué está relacionado. Cada coincidencia lleva <code translate="no">source_event_ids</code>: dónde vive la evidencia.</p>
<p><strong>Usa grep en los eventos para obtener detalles.</strong> “¿Qué imprimió exactamente el firmante?” o “¿qué comando lo solucionó?” necesita el texto original, no un resumen. En <code translate="no">memory_events</code> esto es filtrado, no similitud:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">coincidencia de palabras clave</a> (<code translate="no">TEXT_MATCH</code>) para tokens completos como <code translate="no">E1042</code>;</li>
<li>patrones <code translate="no">LIKE</code>, acelerados por el índice NGRAM, para fragmentos como parte de una ruta o un nombre de función;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">filtros JSON</a> en <code translate="no">meta</code>, por ejemplo solo llamadas de herramienta fallidas;</li>
<li>rangos de tiempo y <code translate="no">session_id</code>, devueltos en orden temporal.</li>
</ul>
<p><strong>Combínalos.</strong> Una recuperación típica busca primero en la wiki, luego usa grep solo dentro de los eventos que esa página cita, o las sesiones que los rodean. La wiki le dice al agente dónde mirar; grep lee lo que realmente sucedió. Si la wiki aún no tiene nada (un tema más reciente que el último sueño), el agente usa grep y realiza búsquedas híbridas directamente en los eventos recientes. Los hechos inyectados no se buscan en absoluto; se cargan al inicio de la sesión con un filtro simple en <code translate="no">kind == "injected"</code>.</p><p>Esto refleja la mejor configuración del ensayo: memoria curada en la parte superior, con búsqueda sobre el material bruto debajo. Un resumen puede estar desactualizado o ser incorrecto; los eventos son lo que sucedió. Aún no hemos medido cuánto contribuye cada parte en transcripciones reales de agentes, así que trata la división como un punto de partida para probar en tu propia carga de trabajo.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Ejecutando dreaming offline con Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Una ejecución del ensueño como trabajo de Spark: leer una instantánea de eventos y la wiki actual, agrupar por agente, analizar temas, escribir páginas con un LLM, verificar cada afirmación contra los eventos citados, importar en bloque una nueva colección de wiki y cambiar el alias.</span>
  </span>

<em>Figura 4. Una ejecución del ensueño como trabajo de Spark. Conceptual.</em></p>
<p>El ensueño es un trabajo por lotes sobre una tabla grande, que es para lo que sirve Spark. El <a href="https://milvus.io/docs/integrate_with_spark.md">conector de Spark para Milvus</a> lee una colección en un DataFrame y escribe DataFrames de vuelta mediante importación en bloque, incluso en Zilliz Cloud, con una configuración de Databricks documentada. Una ejecución:</p>
<ol>
<li><strong>Lectura.</strong> Carga una instantánea de <code translate="no">memory_events</code> desde la última ejecución, junto con la versión actual de la wiki, en DataFrames. El trabajo opera sobre una copia fija, así que las sesiones activas siguen escribiendo.</li>
<li><strong>Agrupación.</strong> Por cada agente, agrupa los vectores de eventos con Spark MLlib (por ejemplo, k-means). Los eventos cercanos a una página wiki existente se unen al tema de esa página en lugar de iniciar uno nuevo, de modo que los identificadores de página se mantienen estables.</li>
<li><strong>Análisis.</strong> Puntúa cada tema por tamaño, actualidad y número de sesiones implicadas. Encuentra notas casi duplicadas y pares que están cerca pero discrepan, como dos correcciones distintas para el mismo error; el orden temporal y la evidencia deciden cuál es la vigente.</li>
<li><strong>Escritura de páginas.</strong> Para cada tema modificado, llama a un LLM desde los ejecutores para escribir o actualizar una página: qué es verdad ahora, cómo hacerlo, fallos conocidos. Cada afirmación cita los identificadores de evento de los que procede.</li>
<li><strong>Verificación.</strong> Comprueba cada afirmación contra los eventos que cita, el mismo grep que ejecutaría un agente. Las afirmaciones sin evidencia se descartan. Este es el paso de «corregir notas contra las transcripciones» que describe el ensayo.</li>
<li><strong>Publicación.</strong> Genera los embeddings de las páginas, traslada las páginas sin cambios, escribe el resultado como una nueva colección <code translate="no">memory_wiki_&lt;run&gt;</code> mediante importación en bloque, comprueba el número de filas y algunas consultas conocidas, y luego cambia el alias. Mantén la versión anterior para la reversión. Los datos más usados entre sesiones se convierten en filas <code translate="no">injected</code>, dentro de un presupuesto fijo (el equivalente en Claude Code son las primeras 200 líneas o 25 KB de <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Puedes programarlo para que se ejecute cada noche, o después de un número determinado de sesiones nuevas por agente. Cada ejecución solo recalcula los agentes con eventos nuevos; todo lo demás se copia hacia adelante. Cualquier motor que pueda leer una instantánea de colección e importar en bloque una nueva colección se ajusta al mismo patrón; aquí usamos Spark porque su conector de Milvus es público y está documentado.</p>
<p>Vigila el tamaño de lo que generas. En una tarea de Harvey en el ensayo de Anthropic, la wiki creció hasta 1,77 veces su corpus fuente; por tanto, limita la longitud de las páginas y controla la proporción wiki-eventos por agente.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">¿Deberías usar el ensueño gestionado de Anthropic o construir el tuyo propio?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Usa el ensueño gestionado si ya ejecutas Claude Managed Agents y quieres curación sin mantener un pipeline propio. Construye el tuyo si necesitas un modelo diferente, tu propia búsqueda o control sobre el manejo de datos. Los datos que lo deciden, según la documentación de <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams</a> de Anthropic al 19 de noviembre de 2026:</p>
<table>
<thead>
<tr><th>Pregunta</th><th>Ensueño gestionado (Anthropic)</th><th>Construcción propia (p. ej., Milvus + un trabajo de ensueño con Spark)</th></tr>
</thead>
<tbody>
<tr><td>Estado</td><td>Vista previa de investigación; acceso bajo solicitud</td><td>Lo que tú implementes</td></tr>
<tr><td>Entradas</td><td>Un almacén de memoria más entre 1 y 100 sesiones</td><td>Todo lo que registres</td></tr>
<tr><td>Salida</td><td>Un nuevo almacén de memoria; la entrada nunca se modifica</td><td>Tu elección; conserva versiones antiguas para la reversión</td></tr>
<tr><td>Tiempo de ejecución</td><td>De minutos a unas pocas horas, asíncrono</td><td>Depende de tu trabajo</td></tr>
<tr><td>Coste</td><td>Tarifas estándar de tokens para el modelo elegido</td><td>Los tokens del modelo más el almacenamiento del índice y el cómputo</td></tr>
<tr><td>Manejo de datos</td><td>No apto para ZDR excepto con Managed Agents autohospedados; no apto para HIPAA</td><td>Tu infraestructura, tu política</td></tr>
<tr><td>Búsqueda sobre la memoria</td><td>Herramientas de archivo en el sandbox; no hay índice vectorial documentado</td><td>Búsqueda híbrida en la wiki, grep (palabra clave, subcadena, filtros JSON) sobre los eventos</td></tr>
</tbody>
</table>
<p>La documentación también enlaza una receta del cookbook para ejecutar tu propio ensueño. Ambos enfoques pueden combinarse: un ensueño gestionado o propio cura la memoria, y Milvus mantiene cada capa buscable.</p><h2 id="Try-it" class="common-anchor-header">Pruébelo<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototipe el diseño completo en <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> en Docker, o en un <a href="https://cloud.zilliz.com/signup">cluster gratuito de Zilliz Cloud</a> (Zilliz Cloud es Milvus gestionado). Milvus Lite es demasiado limitado aquí: el diseño depende de un índice NGRAM y de la importación masiva con Spark, que requieren un despliegue de servidor. Para la base de datos, consulte <a href="https://github.com/milvus-io/milvus">Milvus en GitHub</a>; para el trabajo fuera de línea, la <a href="https://milvus.io/docs/integrate_with_spark.md">guía del conector Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">Preguntas frecuentes<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">¿Qué es la memoria del agente?</h3><p>La memoria del agente es el conocimiento que un agente de IA obtiene de su propio trabajo y conserva entre sesiones. El ensayo de Anthropic del 6 de noviembre de 2026 la organiza en cuatro capas: transcripciones buscables, notas de memoria que escribe el agente, representaciones estructuradas como una wiki y un pequeño contexto inyectado que se carga al inicio de cada sesión. Excluye el ajuste fino, el aprendizaje en contexto y la compactación.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">¿Qué es el "dreaming" de Claude?</h3><p>El "dreaming" es un proceso fuera de línea en el que Claude revisa transcripciones de sesiones anteriores y un almacén de memoria existente, y luego produce un almacén reorganizado: duplicados fusionados, entradas obsoletas o contradictorias reemplazadas, y nuevas perspectivas añadidas. En la API de Claude es un trabajo asíncrono sobre un almacén de memoria y de 1 a 100 sesiones, en vista previa de investigación a partir de noviembre de 2026. El almacén de entrada nunca se modifica.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">¿La memoria del agente reemplaza la búsqueda RAG o vectorial?</h3><p>No según los propios resultados de Anthropic. En un corpus de documentación de aproximadamente 350 000 archivos, una wiki "soñada" más búsqueda cumplió el 61% de los criterios evaluados frente al 53% de la búsqueda sola, y la wiki sola alcanzó el 48%. La memoria curada reduce cuánto tiene que buscar un agente, pero el mejor resultado mantuvo una capa de búsqueda sobre el material bruto.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">¿Cómo construyo la memoria del agente en Milvus?</h3><p>Utilice dos colecciones. Una colección <code translate="no">memory_events</code> de solo añadidura contiene cada turno, llamada a herramienta y nota; los agentes la consultan para obtener detalles exactos mediante coincidencia de palabras clave, coincidencia de subcadenas y filtros JSON. Una colección <code translate="no">memory_wiki</code> contiene una página por tema; los agentes la buscan con búsqueda híbrida densa y BM25 para encontrar dirección y temas relacionados. Un trabajo fuera de línea con Spark agrupa los eventos, escribe y verifica las páginas de la wiki, las importa masivamente como una nueva versión de la colección y cambia un alias, de modo que las sesiones nunca se bloquean y cada versión puede revertirse.</p>
