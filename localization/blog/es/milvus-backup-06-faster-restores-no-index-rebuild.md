---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Restauraciones más rápidas, sin reconstrucción de índices'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6 restaura sus índices junto con sus datos, para que las
  colecciones estén listas para cargarse de inmediato. Vea qué hay de nuevo,
  cómo usarlo y cómo actualizar.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Al restaurar una colección de Milvus, recuperar los datos es solo parte de la espera. Los índices deben reconstruirse antes de que alguien pueda buscar, y en una colección grande eso puede llevar mucho tiempo.</p>
<p><strong>Milvus Backup 0.6 guarda sus índices junto con sus datos.</strong> En Milvus 3.0.1 y versiones posteriores, una restauración recupera ambos y la colección queda lista para cargar. En nuestra prueba, las restauraciones también fueron 1.6× más rápidas.</p>
<p>Milvus Backup 0.6 también es más fácil de configurar, con un archivo de configuración más claro y ajustes predefinidos para tareas de copia de seguridad comunes.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Novedades de Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Sus índices vuelven con sus datos</h3><p>Hasta ahora, Milvus Backup guardaba sus datos y la definición de cada índice. Para restaurar una colección, Milvus tenía que importar los datos fila por fila y reconstruir los índices. Milvus Backup 0.6 añade un formato de instantánea que incluye los archivos de índice, por lo que restaurar solo requiere copiar los archivos de vuelta.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restaurar una copia de seguridad binlog frente a una instantánea" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Restaurar una copia de seguridad binlog frente a una instantánea</span>
  </span>
</p>
<p>Restauramos las mismas tres colecciones en ambos formatos. Cada una tenía 10 millones de vectores con 768 dimensiones.</p>
<table>
<thead>
<tr><th></th><th>Formato binlog</th><th>Nuevo formato de instantánea</th></tr>
</thead>
<tbody>
<tr><td>Tiempo de restauración</td><td>505 segundos</td><td>324 segundos</td></tr>
<tr><td>Datos restaurados</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>Índices restaurados</td><td>Ninguno. Todavía tenían que reconstruirse.</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Probado con Milvus Backup 0.6.0 y Milvus 3.0.1.</em></p>
<p>En Milvus 3.0, Milvus Backup utiliza el formato de instantánea de forma predeterminada. Estas copias de seguridad ocupan más espacio porque incluyen los índices y deben restaurarse en el mismo servicio de almacenamiento. Si va a cambiar de proveedor de nube, añada <code translate="no">--format binlog</code> cuando cree la copia de seguridad.</p>
<p>En Milvus 2.5 y 2.6, las copias de seguridad permanecen en el formato binlog, pero las restauraciones pueden ser aún más rápidas. Milvus Backup 0.6.1 y versiones posteriores combina muchos trabajos de importación pequeños en menos trabajos de mayor tamaño.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">La configuración es más sencilla</h3><p><strong>Un archivo de configuración más claro.</strong> Los ajustes ahora están agrupados por lo que controlan: la conexión a Milvus, el almacenamiento que utiliza Milvus y el lugar donde se guardan las copias de seguridad. Los códigos numéricos se han convertido en palabras, de modo que <code translate="no">tlsMode: 1</code> ahora es <code translate="no">tlsMode: server</code>. Si un ajuste no se comporta como espera, <code translate="no">config show</code> le indica su valor y de dónde proviene.</p>
<p><strong>Ajustes predefinidos para tareas comunes.</strong> Indique al comando <code translate="no">create</code> para qué es la copia de seguridad y él elige las opciones adecuadas:</p>
<ul>
<li><p><code translate="no">--for clone</code> copia los datos a otro clúster.</p></li>
<li><p><code translate="no">--for archive</code> conserva una copia de seguridad a largo plazo, en el formato binlog para la máxima compatibilidad.</p></li>
<li><p><code translate="no">--for secondary</code> configura un clúster secundario para la replicación.</p></li>
</ul>
<p><strong>Barras de progreso.</strong> A partir de Milvus Backup 0.6.1, <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> y <code translate="no">migrate</code> muestran su progreso en la terminal.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Cómo usar Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Estos pasos crean una copia de seguridad de una colección llamada <code translate="no">demo_vectors</code> y la restauran como una copia, de modo que la original no se modifica. Para restaurar con índices, recomendamos Milvus 3.0.8 o posterior.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Paso 1: Instalar Milvus Backup</h3><p>Descargue la última versión desde la <a href="https://github.com/zilliztech/milvus-backup/releases">página de versiones</a>, o utilice Homebrew en macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Paso 2: Configurar el archivo de configuración</h3><p>Guarde la <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">configuración de ejemplo</a> como <code translate="no">backup-v2.yaml</code>. Luego indique la dirección de Milvus, el almacenamiento que utiliza Milvus y dónde guardar las copias de seguridad.</p>
<p>Si ya usa Milvus Backup, convierta su archivo existente en su lugar, como se describe en la sección de actualización más abajo.</p>
<p>Luego compruebe que Milvus Backup puede conectarse a Milvus y al almacenamiento:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Paso 3: Crear una copia de seguridad de la colección</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Paso 4: Restaurar una copia y verificarla</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Esto crea una colección llamada <code translate="no">demo_vectors_recover</code>. En Milvus 2.x, añada <code translate="no">--rebuild_index</code> para reconstruir los índices como parte de la restauración.</p>
<p>Cargue la nueva colección, compare su número de filas con el de la original y ejecute algunas búsquedas en ambas. Anote el tiempo transcurrido desde que inicia la restauración hasta su primer resultado de búsqueda, porque ese es el tiempo que tardaría una recuperación real.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Cómo actualizar a Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Actualizar Milvus Backup no cambia su base de datos Milvus, y aún puede restaurar sus copias de seguridad anteriores. Instale Milvus Backup 0.6 en un directorio aparte y conserve la versión anterior hasta haber probado la nueva.</p>
<p>Estos pasos están escritos para Milvus Backup 0.5. Si usa una versión anterior, siga los mismos pasos y asegúrese de poder restaurar una de sus copias de seguridad existentes antes de cambiar.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Paso 1: Convertir su archivo de configuración</h3><p>Milvus Backup 0.6 todavía puede leer su archivo de configuración existente, pero la compatibilidad con el formato antiguo se eliminará en una versión posterior. No es necesario reescribir cada ajuste manualmente. Ejecute el comando de migración en su lugar:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Este comando genera un nuevo archivo de configuración y un informe de migración. El informe enumera los cambios que requieren ajustes manuales, como los cambios en las variables de entorno. El nuevo formato solo acepta credenciales de variables de entorno, como <code translate="no">MILVUS_USER</code> y <code translate="no">MILVUS_PASSWORD</code>, así que mueva el resto de ajustes al archivo.</p>
<p>Después de la migración, ejecute el siguiente comando para ver la configuración efectiva y de dónde proviene cada valor:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Si un valor difiere de lo que espera, compruebe primero si un ajuste de mayor prioridad lo anula. Los ajustes tienen prioridad en el siguiente orden, de mayor a menor:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Paso 2: Actualizar sus scripts</h3><p>Milvus Backup 0.6 ya no acepta estas opciones antiguas:</p>
<table>
<thead>
<tr><th>Comando</th><th>Opciones eliminadas</th><th>Utilice en su lugar</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Hay tres cambios que no causan un error, así que revíselos usted mismo:</p>
<ul>
<li><p>En <code translate="no">restore</code>, <code translate="no">--filter</code> toma el nombre de la nueva colección, como <code translate="no">demo_vectors_recover</code>, no el de la original.</p></li>
<li><p>En Milvus 3.0, las nuevas copias de seguridad usan el formato de instantánea. Para mantener el formato binlog, añada <code translate="no">--format binlog</code>.</p></li>
<li><p>Las colecciones externas se omiten durante la copia de seguridad.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Paso 3: Probar una colección antes de cambiar</h3><p>Haga una copia de seguridad y restaure una sola colección con la nueva versión, siguiendo los pasos de la sección anterior. Una vez que la copia restaurada se vea correcta, mueva sus tareas programadas a Milvus Backup 0.6. Sus copias de seguridad anteriores no se convierten al formato de instantánea, así que cree una nueva copia de seguridad para restauraciones más rápidas.</p>
<p>La <a href="https://milvus.io/docs/milvus_backup_upgrade.md">guía de actualización</a> cubre más detalles, y las <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">notas de la versión</a> enumeran todos los cambios. Ya estamos trabajando para hacer que las restauraciones de instantáneas sean aún más rápidas. Si hay algo que le gustaría ver a continuación, <a href="https://github.com/zilliztech/milvus-backup/issues">cuéntenos en GitHub</a>.</p>
