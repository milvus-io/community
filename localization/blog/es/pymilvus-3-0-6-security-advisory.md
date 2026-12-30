---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Aviso de seguridad: Incidente en la cadena de suministro del SDK de Python de
  PyMilvus (3.0.6 y 3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 y 3.1.0rc122 contenían código malicioso. Si instaló alguna de
  estas versiones, actualice a la 3.0.7 y reconstruya cualquier entorno
  afectado.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Última actualización: 24 de diciembre de 2026</em></p>
<p>El 22 de diciembre de 2026, una parte no autorizada utilizó una cuenta de CI de PyMilvus para publicar dos versiones de PyMilvus, el SDK de Python para Milvus, que contenían código malicioso. Hemos eliminado ambas versiones, rotado las credenciales de la cuenta y reforzado nuestros controles de publicación.</p>
<p><strong>Según nuestra investigación hasta la fecha, no hemos encontrado evidencia de que el código malicioso transmitiera datos con éxito.</strong></p>
<blockquote>
<p><strong>Si instaló <code translate="no">pymilvus==3.0.6</code> desde PyPI o <code translate="no">pymilvus==3.1.0rc122</code> desde TestPyPI, actualice a PyMilvus 3.0.7 y reconstruya cualquier entorno afectado.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impacto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Afectados</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), disponible durante menos de 40 minutos</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Instalaciones desde el código fuente de la rama <code translate="no">master</code> entre las 07:06 y 07:25 UTC del 22 de diciembre</li>
</ul>
<p><strong>No afectados</strong></p>
<ul>
<li>Todas las demás versiones de PyMilvus, incluidas las 2.6.x</li>
<li>El servidor Milvus, incluida la versión del servidor 3.0.6</li>
<li>Los SDK de Java, Go y Node.js</li>
</ul>
<p>Al importarse, las versiones afectadas intentan leer variables de entorno y credenciales locales de servicios en la nube, Git y herramientas de IA. En nuestro análisis, un error en el código malicioso hizo que fallara antes de enviar datos. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Las pruebas independientes en entorno aislado de Upwind</a> llegaron a la misma conclusión.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Acciones recomendadas<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si nunca instaló una versión afectada, no se requiere ninguna acción. De lo contrario, complete los siguientes pasos.</p>
<p><strong>1. Compruebe su versión instalada.</strong> No importe PyMilvus para comprobarlo, ya que importar una versión afectada ejecuta el código malicioso.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Compruebe también los archivos de bloqueo (lockfiles), las imágenes de contenedor y las canalizaciones de compilación. Bibliotecas como <code translate="no">langchain-milvus</code> pueden instalar PyMilvus como dependencia.</p>
<p><strong>2. Actualice a 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Elimine las copias restantes.</strong> Actualice los archivos de bloqueo, reconstruya las imágenes y los entornos virtuales afectados, y limpie las cachés de paquetes y los espejos internos.</p>
<p><strong>4. Rote las credenciales como precaución.</strong> Si se importó una versión afectada, o si no está seguro, rote cualquier credencial que fuera accesible desde ese entorno.</p>
<h2 id="Our-response" class="common-anchor-header">Nuestra respuesta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Recibimos el informe a las 07:41 UTC del 22 de diciembre. A las 08:02 UTC, ya habíamos eliminado ambas versiones y rotado las credenciales de la cuenta de CI.</p>
<p>En el momento del incidente, la creación de un release de GitHub desencadenaba la publicación en PyPI sin un paso de aprobación separado. Ahora, cada versión de producción requiere la aprobación de un mantenedor designado, y los administradores no pueden omitir este requisito. También hemos restringido quién puede crear, modificar o eliminar etiquetas de versión.</p>
<p>Para obtener un cronograma detallado, consulte las <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">notas de la versión PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Verificación de PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Compilamos PyMilvus 3.0.7 desde la rama <code translate="no">3.0</code> no afectada, verificamos ambos archivos del paquete contra el código fuente y confirmamos que el código malicioso estaba ausente. Para verificar un archivo descargado, ejecute <code translate="no">python -m pip hash &lt;file&gt;</code> y compare el valor SHA-256.</p>
<table>
<thead>
<tr><th>Archivo</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Detalles técnicos<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Elemento</th><th>Detalles</th></tr>
</thead>
<tbody>
<tr><td>Dirección de red</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>Archivo malicioso <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>ID de OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Descargas de 3.0.6</td><td>2,624, según los <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">datos públicos de descargas de PyPI</a>. Este recuento puede incluir compilaciones automatizadas, espejos y descargas repetidas. No representa el número de usuarios afectados.</td></tr>
</tbody>
</table>
<p>Los hashes de los paquetes afectados se enumeran en el <a href="https://github.com/milvus-io/pymilvus/issues/4037">problema #4037 de GitHub</a>. Si sus registros muestran una conexión a la dirección de red anterior, considere que las credenciales en ese entorno están comprometidas y contáctenos.</p>
<h2 id="Contact" class="common-anchor-header">Contacto<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si tiene preguntas o desea informar sobre un posible compromiso, envíe un correo electrónico a <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Por favor, no incluya credenciales ni otros datos confidenciales en correos electrónicos o problemas públicos de GitHub.</p>
<p>Nos disculpamos sinceramente por este incidente y por el trabajo adicional que ha generado para nuestros usuarios. Agradecemos a Lidor Machluf y al equipo de investigación de seguridad de Upwind su rápido informe y análisis.</p>
