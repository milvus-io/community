---
id: milvus-import-v3.md
title: 'Milvus Import V3: Importaciones masivas más rápidas, menos solicitudes de I/O'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 redujo el tiempo de importación en un 79% en nuestra prueba
  de 64 particiones. Vea cómo funciona y cómo actualizar.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>¿Por qué Milvus tarda más en importar los mismos archivos Parquet cuando añades particiones?</p>
<p>Si utilizas <code translate="no">tenant_id</code> como <a href="https://milvus.io/docs/use-partition-key.md">clave de partición</a>, es posible que hayas visto que esto ocurre. Revisas el trabajo y el recuento de filas importadas coincide con el total. Minutos después, el estado todavía dice <code translate="no">Importing</code>. Con suficientes archivos y particiones, el trabajo puede incluso fallar.</p>
<p>Empezamos a ver estos problemas cuando las importaciones crecieron de unos pocos gigabytes a cientos de gigabytes. Para entonces, muchos equipos ya usaban docenas o incluso cientos de particiones en una sola <a href="https://milvus.io/docs/multi_tenancy.md">colección multi-tenant</a>. En Import V3, rediseñamos el pipeline de importación masiva para abordar estos problemas. A partir de Milvus 3.0.7, Import V3 se activa por defecto una vez que tu clúster cumple los requisitos de versión. Esto es lo que hay de nuevo:</p>
<ul>
<li><p><strong>Importaciones masivas más rápidas.</strong> Import V3 dedica menos tiempo a leer los archivos de origen y reduce la espera después de que se escribe la última fila. En nuestra prueba con dos shards y 64 particiones, redujo el tiempo de importación en un 79%, de unos 84 minutos a 18 minutos. Incluso con una sola partición, la misma importación tardó un 23% menos.</p></li>
<li><p><strong>Menos segmentos pequeños y menos solicitudes de almacenamiento.</strong> Escribimos datos en lotes más grandes, lo que produce menos segmentos pequeños y envía menos solicitudes al almacenamiento de objetos. Si tu proveedor de almacenamiento cobra por solicitud, esto también puede reducir tu factura.</p></li>
<li><p><strong>Mejor soporte para importaciones grandes y de múltiples particiones.</strong> En nuestras pruebas, Import V3 completó trabajos que antes fallaban con recuentos de particiones más altos, usando los mismos archivos de entrada y recursos del clúster.</p></li>
</ul>
<p>Puedes seguir usando los mismos archivos y llamadas a la API. Import V3 es parte de Milvus de código abierto, y su <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">documento de diseño</a> en GitHub cubre cada etapa en detalle.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Qué cambió de Import V2 a Import V3<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Llamamos al pipeline de importación masiva en Milvus 2.x <em>Import V2</em>. Funcionaba bien cuando las importaciones eran pequeñas y las colecciones tenían pocas particiones. A medida que ambas crecieron, tuvimos que replantearnos cómo organizábamos y escribíamos los datos.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Área</th><th>Import V2</th><th>Import V3</th><th>Qué significa para ti</th></tr>
</thead>
<tbody>
<tr><td>Planificación de segmentos</td><td>Cada tarea escribe sus propios segmentos</td><td>Los segmentos se planifican entre tareas</td><td>Menos segmentos pequeños</td></tr>
<tr><td>Almacenamiento de objetos</td><td>Escrituras pequeñas y frecuentes</td><td>Escrituras más grandes y por lotes</td><td>Menos solicitudes de almacenamiento</td></tr>
<tr><td>Ordenamiento</td><td>Ordenar y reescribir segmentos después de la importación</td><td>Fusionar fragmentos pre-ordenados</td><td>Menos espera después de escribir la última fila</td></tr>
<tr><td>Lectura de archivos Parquet</td><td>Dos lecturas completas</td><td>Una verificación del footer y una lectura completa</td><td>Una pasada menos sobre los datos de origen</td></tr>
<tr><td>Metadatos</td><td>Estadísticas de cada archivo y bucket</td><td>Recuentos de filas por archivo, rangos de ID y asignaciones de fragmentos</td><td>Las importaciones grandes evitan un límite de tamaño de metadatos</td></tr>
<tr><td>Recursos de DataNode</td><td>Menor uso de memoria</td><td>Mayor uso de memoria y archivos temporales en disco</td><td>Ten en cuenta memoria adicional y espacio en disco local</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 lee cada archivo Parquet dos veces y reescribe cada segmento. Import V3 lee cada archivo una vez, agrupa y ordena las filas durante Reshard, y fusiona los fragmentos ordenados en segmentos</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Múltiples tareas pueden contribuir ahora a un mismo segmento</h3>
<p>En V3, separamos el trabajo de leer los archivos de origen de la decisión de qué filas van en cada segmento. Esto hace que el tiempo de importación dependa menos del número de particiones.</p>
<p><strong>Entonces, ¿por qué en V2 tardaba más importar los mismos archivos en una colección con más particiones?</strong> En V2, DataCoord agrupaba los archivos de origen por tamaño y asignaba cada grupo a una tarea de importación separada. Cada tarea leía sus archivos y escribía sus propios segmentos.</p>
<p>La parte delicada es que un segmento solo puede contener filas que pertenezcan al mismo shard y a la misma partición. A esa combinación la llamamos <em>bucket</em>. Las filas del mismo bucket pueden estar repartidas entre cientos de archivos de origen.</p>
<p>Supongamos que tres tareas de importación tienen datos para los mismos cuatro buckets. Aunque un solo segmento por bucket sería suficiente, V2 escribe al menos 12 segmentos.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Tres tareas escriben cada una un segmento separado para cada uno de los cuatro buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Tres tareas escriben cada una un segmento separado para cada uno de los cuatro buckets</span>
  </span>
</p>
<p>Con más particiones, cada tarea tiene más buckets a los que escribir. Su búfer de escritura se divide entre esos buckets, dejando menos espacio para cada uno. Como resultado, la tarea vacía lotes más pequeños con más frecuencia. La misma cantidad de datos puede terminar en muchos más segmentos y requerir muchas más solicitudes de escritura.</p>
<p>Búferes más grandes o menos tareas no solucionarían esto. El problema era la sincronización: V2 asignaba filas a los buckets solo mientras cada tarea escribía, después de que los archivos de origen ya se hubieran dividido entre tareas que nunca veían las filas de las demás.</p>
<p>En V3, las tareas aún leen sus archivos en paralelo. Pero en lugar de escribir directamente en los segmentos, producen archivos intermedios llamados <em>fragmentos</em>.</p>
<p>Durante <strong>Reshard</strong>, cada DataNode agrupa las filas por bucket mientras lee los archivos de origen. Cuando el búfer de un bucket se llena, el DataNode ordena las filas por clave primaria, las codifica y sube el fragmento en segundo plano mientras continúa leyendo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Las filas de tres archivos se agrupan por bucket y se ordenan por clave primaria" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Las filas de tres archivos se agrupan por bucket y se ordenan por clave primaria</span>
  </span>
</p>
<p>Si has usado MapReduce, reconocerás aquí el barajado y la ordenación, con el bucket como clave de agrupación.</p>
<p>Después de la última subida, cada tarea escribe un <em>manifiesto</em> que lista el bucket, el recuento de filas y el tamaño de cada fragmento. Solo entonces DataCoord marca la tarea como completada.</p>
<p>Durante <strong>Planning</strong>, DataCoord recopila los manifiestos de todas las tareas, agrupa los fragmentos por bucket y suma sus tamaños para determinar los límites de los segmentos.</p>
<p>Por ejemplo, <strong>ocho fragmentos de 128 MB del mismo bucket pueden llenar un segmento de 1 GB</strong>, incluso si fueron producidos por tres tareas diferentes.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Tres tareas producen 11 fragmentos para el bucket B. Ocho van al primer segmento y tres al siguiente" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Tres tareas producen 11 fragmentos para el bucket B. Ocho van al primer segmento y tres al siguiente</span>
  </span>
</p>
<p>DataCoord asigna un ID único a cada segmento planificado. Nunca divide un fragmento ni lo comparte entre segmentos. Un fragmento más grande que el objetivo obtiene su propio segmento.</p>
<p>De esta manera, la cantidad de datos en cada bucket determina cómo dimensionamos los segmentos, sin importar cuántas tareas lean los archivos de origen.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Sin clasificación y reescritura por separado</h3><p>Esos fragmentos tienen otra ventaja. Ya están ordenados por clave primaria, el orden que Milvus necesita para la indexación y la búsqueda.</p>
<p>Esto nos devuelve a otra pregunta del principio. <strong>¿Por qué un trabajo de importación sigue mostrando <code translate="no">Importing</code> cuando el recuento de filas importadas coincide con el total?</strong></p>
<p>En V2, escribíamos segmentos sin ordenar. Una vez escrita la última fila, aún teníamos que volver a leer cada segmento, ordenarlo por clave primaria y escribirlo de nuevo en el almacenamiento de objetos. Llamamos a este paso <em>SortCompaction</em>.</p>
<p>La clasificación en sí solo tomaba unos segundos en nuestras pruebas. La mayor parte del tiempo se iba en mover datos. Y cuantos más segmentos pequeños producíamos, más veces teníamos que repetir ese proceso.</p>
<p>En V3, cada tarea de <strong>Import</strong> recibe una lista de fragmentos ordenados y los fusiona en un solo segmento mediante una <em>fusión k-way</em>.</p>
<p>Comparamos la siguiente fila en cada fragmento y escribimos la que tenga la clave primaria más pequeña. Esto nos permite producir un segmento ordenado sin cargar todo el segmento en memoria.</p>
<p>Por defecto, fusionamos hasta 128 fragmentos a la vez. Para grupos más grandes, fusionamos por etapas y mantenemos los resultados intermedios en el disco local. Leemos cada fragmento del almacenamiento de objetos solo una vez y eliminamos los archivos temporales cuando terminamos.</p>
<p>También reutilizamos el escritor estándar de segmentos para asignar marcas de tiempo, recopilar estadísticas de claves primarias, construir filtros Bloom, dividir valores grandes de <code translate="no">TEXT</code> en objetos separados y registrar frecuencias de términos para BM25.</p>
<p><strong>La clasificación y reescritura por separado han desaparecido.</strong> Un trabajo aún puede mostrar <code translate="no">Importing</code> mientras espera a que los índices terminen de construirse.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Una sola lectura completa por archivo Parquet</h3><p>Planificar los segmentos después de Reshard también nos ahorra trabajo al comienzo de una importación.</p>
<p>En V2, leíamos cada archivo de origen dos veces. La primera pasada contaba las filas y los bytes en cada bucket para que DataCoord pudiera planificar los segmentos. Conservábamos esas estadísticas, descartábamos las filas y volvíamos a leer el archivo durante la importación.</p>
<p>En V3, obtenemos la distribución real de los datos a partir de los manifiestos de fragmentos. Todo lo que necesitamos durante <strong>PreImport</strong> es el recuento total de filas de cada archivo.</p>
<p>Para los archivos Parquet y NumPy, podemos obtenerlo del pie y del encabezado del archivo, respectivamente. Los archivos JSON y CSV todavía requieren un escaneo completo para contar las filas.</p>
<p><strong>¿Por qué seguimos necesitando PreImport?</strong></p><p>Milvus asigna un ID interno a cada fila. Con AutoID habilitado, también genera la clave primaria. Si una tarea falla y otro DataNode la reintenta, ambos deben asignar los mismos IDs a las mismas filas.</p>
<p>Conocer el recuento de filas nos permite reservar un rango de IDs fijo para cada archivo antes de que comience Reshard. Registramos esos rangos en el registro de escritura anticipada (WAL) y en los metadatos del trabajo, de modo que cada reintento utilice los mismos IDs.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Menos fallos en importaciones de gran tamaño</h3><p>Eliminar las estadísticas por bucket también resolvió otro problema que encontramos con las importaciones de gran tamaño.</p>
<p>En V2, DataCoord almacenaba esas estadísticas en etcd, el almacén de metadatos de Milvus. El tamaño de la tabla de estadísticas crecía con el número de archivos fuente multiplicado por el número de buckets. En nuestra prueba con 128 particiones, la tabla superó el límite de 2 MB para una sola solicitud etcd y la importación falló.</p>
<p>Eso significaba que agregar particiones por sí solo podía hacer fallar una importación, incluso si el conjunto de datos permanecía exactamente igual.</p>
<p>V3 elimina esa tabla. DataCoord solo necesita rastrear el recuento de filas y el rango de IDs de cada archivo, junto con la asignación entre segmentos y fragmentos. Esto elimina una causa de fallo al importar datos a través de cientos de particiones.</p>
<p><strong>¿Pero qué sucede si un nodo falla durante una fusión?</strong></p>
<p>Otro nodo puede reintentar la fusión usando el mismo plan de segmentos. DataCoord ignora los resultados tardíos de intentos anteriores, evitando envíos duplicados. Los errores de entrada, como un archivo que no coincide con el esquema de la colección, siguen haciendo fallar todo el trabajo. Milvus no confirmará una importación parcial.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Un presupuesto de búfer fijo a medida que crece el número de particiones</h3><p>Más particiones también significan más buckets para almacenar en búfer durante Reshard. ¿Cuánta memoria se necesita?</p>
<p>Nuestro objetivo predeterminado para un fragmento es 128 MB. Con dos shards y 1.024 particiones, tenemos 2.048 buckets. Si almacenáramos 128 MB para cada bucket a la vez, <strong>una sola tarea necesitaría 256 GB de memoria.</strong></p>
<p>En cambio, le damos a cada tarea de Reshard un presupuesto de memoria fijo para almacenar filas en el búfer. Mientras los datos quepan y el nodo tenga suficiente memoria libre, todo permanece en memoria.</p>
<p>Cuando la tarea alcanza su presupuesto, vuelca el búfer del bucket más grande al disco local. Elegir el más grande libera la mayor cantidad de espacio mientras mantiene los búferes más pequeños en memoria.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>En este ejemplo, 24 buckets comparten un presupuesto de memoria de 2 GB. El búfer más grande se vuelca primero al disco local</span>
  </span>
</p>
<p>Una vez que la tarea termina de leer sus archivos fuente, vuelve a leer las filas volcadas, las ordena junto con las filas restantes y escribe los fragmentos. Los archivos temporales se eliminan después de su uso y se limpian al reiniciar.</p>
<p>El DataNode también verifica la memoria disponible después de cada lote y puede volcar antes si la memoria escasea.</p>
<p>Para controlar cuántas tareas se ejecutan simultáneamente, DataCoord y el DataNode usan la misma estimación de memoria para cada tarea. Cuando los recursos son limitados, las nuevas tareas esperan.</p>
<p><strong>Import V3 intercambia memoria por menos solicitudes de E/S.</strong> En nuestra prueba comparativa en DataNodes con 32 GB de memoria, V3 alcanzó un máximo de 26 a 30 GB por nodo, en comparación con 11 a 26 GB para V2. Debido a que el presupuesto de búfer de cada tarea es fijo, ese máximo no creció al pasar de 1 a 1.024 particiones. También necesitarás algo de espacio en disco local para las filas volcadas.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Pruebas comparativas de importación masiva en 10 configuraciones<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Probamos Import V2 y V3 en el mismo conjunto de datos y clúster. En las 10 configuraciones, variamos solo el número de shards y particiones.</p>
<table>
<thead>
<tr><th>Configuración de la prueba</th><th>Valor</th></tr>
</thead>
<tbody>
<tr><td>Tamano del conjunto de datos</td><td>Aproximadamente 111 GB</td></tr>
<tr><td>Número de filas</td><td>Aproximadamente 38 millones</td></tr>
<tr><td>Archivos fuente</td><td>1.100 archivos Parquet, enviados como 11 trabajos de importación</td></tr>
<tr><td>Esquema</td><td>13 campos, incluido un campo <code translate="no">FLOAT16_VECTOR</code> de 512 dimensiones con un índice <code translate="no">FLAT</code></td></tr>
<tr><td>DataNodes</td><td>10, cada uno con 8 núcleos de CPU y 32 GB de memoria</td></tr>
<tr><td>Shards</td><td>1 o 2</td></tr>
<tr><td>Particiones</td><td>de 1 a 1024, usando una clave de partición</td></tr>
<tr><td>Tamano objetivo del segmento</td><td>1 GB</td></tr>
<tr><td>Tiempo de importación</td><td>De principio a fin, desde el envío hasta <code translate="no">Completed</code>, incluida la construcción del índice</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">79% menos de tiempo de importación con 64 particiones</h3><p>Con dos shards y 64 particiones, Import V3 redujo el tiempo de importación en un 79%, de aproximadamente 84 minutos a aproximadamente 18 minutos.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × particiones</th><th>Import V2</th><th>Import V3</th><th>Tiempo ahorrado</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5,058 s</td><td>1,069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>Falló</td><td>1,075 s</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>Falló</td><td>1,036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Tiempo de importación en las 10 configuraciones. Las barras rayadas son estimaciones para las dos importaciones de V2 que fallaron</span>
  </span>
</p>
<p>En las 10 configuraciones, Import V3 completó cada importación en aproximadamente 10–18 minutos, incluso cuando el número de particiones aumentó de 1 a 1,024. En las ocho configuraciones que V2 completó, V3 redujo el tiempo de importación entre un 14% y un 79%. Con 128 y 1,024 particiones, V2 no logró completar la importación. V3 terminó ambas importaciones en menos de 18 minutos.</p>
<p>La prueba con 64 particiones también mostró cuán fragmentados podían llegar a estar los datos. En V2, los 1,100 archivos se dividieron en más de una docena de tareas de importación, y cada tarea escribía en los 128 buckets. Dada la distribución de los datos y nuestro tamaño objetivo de segmento de 1 GB, cada bucket necesitaba solo uno o dos segmentos, unos 200 en total. V3 escribió 256, dos por bucket. V2 produjo alrededor de 2,000, con un promedio de solo 64 MB cada uno.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">98% menos de solicitudes de almacenamiento de objetos</h3><p>A pesar de la diferencia en los tiempos de importación, ambas versiones transfirieron aproximadamente la misma cantidad de datos. Cada una leyó unos 130 GB y escribió unos 215 GB.</p>
<p>La diferencia estuvo en cuántas solicitudes se necesitaron. Con dos shards y 64 particiones, el total pasó de <strong>aproximadamente 2.17 millones de solicitudes a 43,000</strong>, una reducción de cerca del 98%. V2 escribió sus datos en pequeños lotes en 2,000 segmentos, y luego volvió a leer y reescribir cada segmento durante SortCompaction. V3 escribió fragmentos de hasta 128 MB y leyó cada uno solo una vez, durante la fusión.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × particiones</th><th>Tipo de solicitud</th><th>Import V2</th><th>Import V3</th><th>Reducción</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Lectura</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>Escritura</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>Lectura</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>Escritura</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>Solicitudes de lectura de S3 (izquierda) y solicitudes de escritura (derecha). Las barras rayadas muestran estimaciones para las dos importaciones de V2 que fallaron</span>
  </span>
</p>
<p>En nuestras pruebas con dos shards, al aumentar el número de particiones de 4 a 64, las solicitudes de lectura de V3 pasaron de 17,000 a 21,000, mientras que las de escritura se mantuvieron estables en alrededor de 22,000.</p>
<p>Con 1,024 particiones, V3 realizó más solicitudes de lectura y escritura que con 64: aproximadamente 104,000 lecturas y 59,000 escrituras. Un segmento no puede abarcar varios buckets, así que 2,048 buckets implicaban al menos 2,048 segmentos, la mayoría muy por debajo de 1 GB. Aun así, las dos importaciones terminaron en aproximadamente el mismo tiempo.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Habilitar y verificar Import V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A partir de <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>, Import V3 se habilita automáticamente una vez que tu clúster cumple los requisitos de versión. Puedes seguir usando los mismos archivos y llamadas a la API.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Actualización a Import V3</h3><p><strong>Antes de actualizar, comprueba la memoria disponible y el espacio en disco local de cada DataNode.</strong> La configuración predeterminada debería funcionar para la mayoría de las implementaciones.</p>
<ul>
<li><p><strong>Memoria.</strong> Con <code translate="no">reshardResidentBucketCap</code> establecido en 16 y <code translate="no">fragmentSizeInMB</code> en 128, cada tarea de Reshard tiene un presupuesto de búfer de 2 GB (16 × 128 MB). Incluyendo los búferes de escritura y el margen adicional, estimamos <strong>5–6 GB de memoria por tarea</strong>.</p></li>
<li><p><strong>Disco local.</strong> En una prueba aparte, importamos 40 GB de datos en 128 buckets en nodos con 8 GB y 16 GB de memoria. Los trabajos se completaron correctamente, escribiendo unos 40–55 GB de datos temporales en el disco. Comprueba el uso del disco con tu propia carga de trabajo antes de dimensionar el volumen.</p></li>
</ul><p><strong>Para una actualización estándar, deja <code translate="no">dataCoord.import.enableImportV3</code> establecido en <code translate="no">auto</code>.</strong> Una vez que todos los DataNodes, StreamingNodes y DataCoords en línea hayan estado ejecutando Milvus 3.0.7 o posterior durante un minuto, las nuevas importaciones de archivos usan V3. Los trabajos ya en curso continúan con su versión original.</p>
<blockquote>
<p><strong>Importante.</strong> La activación es unidireccional. Una vez que Import V3 está activo, no puedes volver a V2 ni degradar a una versión incompatible. Si necesitas permanecer en V2 por ahora, establece <code translate="no">dataCoord.import.enableImportV3</code> en <code translate="no">false</code> antes de que V3 se active.</p>
</blockquote>
<p>Si las importaciones masivas son parte de tu flujo de trabajo de producción, verifica la compatibilidad de versiones y ejecuta una importación representativa en un clúster de prueba antes de actualizar.</p>
<p>La siguiente configuración fuerza V3 y omite la verificación de versión. Úsala solo después de confirmar que cada DataNode, StreamingNode y DataCoord admite V3.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Ejecutar y verificar una importación</h3><p><strong>Si ya usas importación masiva</strong>, ejecuta tu script existente contra una colección de prueba. Mantén los archivos, el número de shards, el número de particiones y la configuración de índices iguales para que puedas comparar los tiempos de importación antes y después de la actualización.</p>
<p><strong>Si eres nuevo en la importación masiva</strong>, crea una colección, <a href="https://milvus.io/docs/prepare-source-data.md">prepara tus datos</a> para que coincidan con su esquema y sube los archivos al almacenamiento de objetos. Luego <a href="https://milvus.io/docs/import-data.md">envía un trabajo de importación</a>.</p>
<p>En cualquier caso, guarda el ID del trabajo y úsalo para verificar dos cosas.</p>
<ol>
<li><p><strong>¿Qué versión se ejecutó?</strong> En los registros de DataCoord, busca tu ID de trabajo junto a <code translate="no">import v3 planning packed segment plans</code>. En Milvus 3.0.7 y 3.0.8, este <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">mensaje INFO</a> confirma que el trabajo llegó a la planificación V3. La API de progreso en sí no informa la versión de importación.</p></li>
<li><p><strong>¿La importación se realizó correctamente?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Comprueba el progreso de la importación</a> y espera hasta que aparezca <code translate="no">Completed</code>. Verifica el recuento de filas y compara el tiempo transcurrido con tu ejecución anterior. Si el trabajo devuelve <code translate="no">Failed</code>, revisa el campo <code translate="no">reason</code>.</p></li>
</ol>
<p>Si tus importaciones se han vuelto más lentas o han comenzado a fallar a medida que agregas más particiones, actualiza un clúster de prueba a Milvus 3.0.7 o posterior y vuelve a ejecutar una de ellas. Nos encantaría saber cómo te ha funcionado. Comparte tus cifras de antes y después con la <a href="https://milvus.io/community">comunidad de Milvus</a>.</p>
