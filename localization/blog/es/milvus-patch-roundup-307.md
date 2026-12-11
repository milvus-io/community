---
id: milvus-patch-roundup-307.md
title: 'Milvus 3.0 Resumen de Parches: Qué Cambió Hasta la Versión 3.0.7'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Revise las actualizaciones de Milvus 3.0.1–3.0.7 para StructArray, colecciones
  externas y búsqueda híbrida, junto con las correcciones de producción y las
  consideraciones de actualización.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Las versiones 3.0.1 a 3.0.7 de Milvus facilitaron la actualización y evolución de StructArrays, la búsqueda de vectores dispersos y registros anidados directamente desde archivos externos, y el ajuste de la búsqueda híbrida con fusión de rango recíproco ponderado y reordenamiento. Este resumen también cubre correcciones para resultados de consultas faltantes o desactualizados y un escenario de pérdida de datos en Pulsar, además de un filtrado más rápido, una conmutación por error más ágil, mejoras en la construcción de índices y qué verificar antes de actualizar. Puede encontrar la lista completa en las <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">notas de la versión</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Actualizar valores dentro de un StructArray nativo<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 introdujo <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> para datos con relaciones de tipo padre-hijo. Supongamos que cada producto de un catálogo de compras contiene una lista de registros de variantes, cada uno con su propio SKU, embedding de imagen, color, tamaño y cantidad en stock. StructArray mantiene los datos de cada hijo en una estructura, anidada como una lista bajo el padre. Un filtro a nivel de elemento puede entonces exigir que rojo y grande coincidan en el mismo registro. El mismo modelo se aplica a documentos con múltiples pasajes o productos con múltiples imágenes.</p>
<p>Una vez que modelas los registros de esta manera, la siguiente pregunta es cómo mantenerlos al día. Dos parches ayudan.</p>
<ul>
<li><strong>Actualizar un elemento o valor (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Las actualizaciones parciales pueden reemplazar un elemento de Array existente, un elemento completo de StructArray o un valor hijo dentro de un elemento de StructArray. Por ejemplo, si una chaqueta se agota en el segundo registro, reemplaza <code translate="no">records[1].stock</code> por <code translate="no">0</code> sin enviar los demás registros.</li>
<li><strong>Añadir o eliminar subcampos (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> Puedes añadir subcampos anulables al <code translate="no">StructArray</code> existente, o eliminar uno que hayas retirado. Las variantes existentes devuelven NULL para este subcampo hasta que las actualices. Por ejemplo, después de añadir el subcampo <code translate="no">material</code>, establécelo en <code translate="no">"gore-tex"</code> en las variantes fabricadas con ese tejido.</li>
</ul>
<p>Los SDK tienen sus propias versiones de lanzamiento. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> añadió <code translate="no">FieldOp.path_replace()</code>, y la documentación en ese momento recomendaba combinarlo con Milvus 3.0.6. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> añadió <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Buscar más datos ya presentes en tus archivos externos<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 introdujo <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">Colecciones Externas</a> para que los equipos pudieran indexar y buscar datos en el almacenamiento de objetos sin tener que copiar primero los registros fuente a una colección nativa. Dos parches ampliaron los tipos de campos que Milvus puede utilizar de esos archivos.</p>
<ul>
<li><strong>Vectores dispersos precalculados (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> Si tu tarea de embedding ya escribe vectores dispersos en Parquet, Lance o Vortex, Milvus puede indexar columnas compatibles directamente desde esos archivos. <a href="https://github.com/milvus-io/milvus/pull/53894">Soporte para vectores dispersos</a></li>
<li><strong>Registros anidados (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> Una colección externa puede asignar una lista compatible de registros a un campo StructArray de Milvus. Supongamos que cada documento en tu archivo Parquet tiene una lista de pasajes con texto y números de página, y tu aplicación necesita devolver el texto del pasaje y la cita de página correspondiente. Milvus no solo puede entregar eso, sino que te permite elegir qué campos hijos exponer, preservando su orden y emparejamiento. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Mapeo de campos anidados</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Rastrear un resultado híbrido desde el candidato hasta el rango final<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Un comprador busca <strong>“TrailPro 7 rain jacket”.</strong> Una búsqueda por palabras clave coloca la TrailPro en primer lugar porque su nombre de modelo coincide. Una búsqueda vectorial favorece a una chaqueta competidora descrita como “all-weather shell”. ¿Cuál debería ver primero el comprador?</p>
<p>Milvus 3.0 introdujo <a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a>, que permiten especificar una secuencia de pasos de clasificación dentro de una única solicitud de búsqueda. Dos parches te dan control sobre cómo se fusionan las listas y dónde se produce el reordenamiento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Ponderar más una lista (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> Milvus añadió la <a href="https://github.com/milvus-io/milvus/pull/52891">fusión de rango recíproco</a> ponderada. La RRF estándar combina listas usando el rango de cada producto dentro de cada lista. La versión ponderada te permite ajustar cuánto influye cada lista en la clasificación final. Para una consulta que contiene un nombre de modelo exacto, puedes ponderar más la lista de palabras clave, de modo que TrailPro se mantenga arriba en lugar de ser superada por “all-weather shell”.</li>
<li><strong>Reordenar antes y después de fusionar (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Milvus amplió <a href="https://github.com/milvus-io/milvus/pull/53541">Function Chains a la búsqueda híbrida</a>. Puedes reordenar primero las coincidencias vectoriales, fusionarlas con las coincidencias por palabras clave y luego aplicar un reordenador final a la lista combinada. Milvus ejecuta todas estas etapas en una sola solicitud, por lo que tu aplicación ya no necesita código para pasar resultados intermedios de una etapa a la siguiente.</li>
</ul>
<p>En conjunto, estas opciones te permiten decidir qué ve primero el comprador y mantener esa lógica dentro de la solicitud de búsqueda en lugar de en tu aplicación.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Correcciones de producción que pueden cambiar los resultados de las consultas<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Búsquedas por clave primaria y comparaciones de campos:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> corrigió dos casos en los que las consultas podían omitir filas coincidentes. Uno afectaba las búsquedas por clave primaria en segmentos ordenados. El otro afectaba los filtros que comparan dos campos en segmentos en crecimiento.</li>
<li><strong>Entidades eliminadas durante la recuperación:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> corrigió un problema de recuperación en el que la reproducción desordenada de eliminaciones podía dejar entidades eliminadas visibles en los resultados de búsqueda o consulta.</li>
<li><strong>Escrituras confirmadas con Pulsar como WAL:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> corrigió un escenario de traspaso de canal que podía perder datos confirmados. La corrección cambia el modo de acceso predeterminado del productor de Pulsar a <code translate="no">exclusive</code> y requiere <strong>Pulsar 2.8.0 o posterior</strong>.</li>
<li><strong>Actualizaciones progresivas de 2.6 a 3.0:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> corrigió un error de <code translate="no">count(*)</code> durante las actualizaciones progresivas y un problema separado en el que los trabajos de importación iniciados antes de la actualización podían quedarse atascados al 99%.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Filtros más rápidos, conmutación por error más ágil y mejor construcción de índices<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Filtrado:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> redujo la contención de CPU en la ruta de filtrado escalar. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> optimizó los filtros <code translate="no">ARRAY_LENGTH</code>. En la carga de trabajo informada en las notas de la versión, el rendimiento aumentó de <strong>102 a 270 QPS</strong>.</li>
<li><strong>Recuperación de fallos:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> corrigió caídas del coordinador causadas por fallos transitorios de etcd. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> redujo el tiempo de espera predeterminado de keepalive de gRPC de <strong>20 segundos a 2 segundos</strong>, lo que ayuda a Milvus a detectar un nodo inaccesible y cambiar a una réplica saludable más rápidamente cuando un nodo pierde energía o conectividad de red.</li>
<li><strong>Programación de DataNode y construcción de índices:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> utiliza los requisitos estimados de CPU y memoria para programar las tareas de DataNode. También canaliza la preparación, construcción y carga de datos de índice para que esas etapas puedan superponerse.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Antes de actualizar<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Permisos de REST e importación (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Si tus clientes usan rutas REST heredadas (<code translate="no">/api/v1/*</code>) en el puerto de métricas, migra esas llamadas a la API REST v2 o a un SDK de gRPC. Si importas copias de seguridad binlog (<code translate="no">backup=true</code>) o segmentos L0, asegúrate de que el rol que ejecuta esos trabajos tenga el privilegio <code translate="no">ImportBinlog</code> a nivel de clúster.</li>
<li><strong>Consistencia acotada:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> aumenta la ventana de obsolescencia predeterminada de <strong>5 segundos a 60 segundos</strong>. Revisa la configuración si tu aplicación depende de que los datos recientemente escritos se vuelvan visibles dentro de la ventana predeterminada anterior.</li>
<li><strong>Import V3:</strong>. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> habilita Import V3 automáticamente. Una vez habilitado, no se puede desactivar. Si las importaciones son parte de tu flujo de trabajo de producción, incluye un trabajo representativo en la validación de la actualización.</li>
</ul>
<p>¿Planeas una actualización o quieres probar alguna de estas funciones? Reserva una sesión de <a href="https://milvus.io/office-hours">Milvus Office Hours</a> para hablar sobre tu configuración, o haz una pregunta en el <a href="https://milvus.io/slack">Slack</a> de la comunidad.</p>
