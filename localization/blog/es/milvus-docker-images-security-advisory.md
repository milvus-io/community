---
id: milvus-docker-images-security-advisory.md
title: >-
  Compruebe si utilizó una imagen Docker de Milvus etiquetada como “latest”
  entre el 22 y el 31 de diciembre de 2026.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Algunas imágenes de Docker de Milvus etiquetadas como "latest" contenían
  código que roba credenciales entre el 22 y el 31 de diciembre de 2026. Si solo
  usaste etiquetas de versión oficiales, no se necesita ninguna acción.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Última actualización: 31 de diciembre de 2026. Nuestra investigación está en curso.</em></p>
<p>Entre el 22 y el 31 de diciembre de 2026, un tercero no autorizado subió imágenes maliciosas a los repositorios <code translate="no">milvusdb</code> en Docker Hub bajo la etiqueta <code translate="no">latest</code>. Las imágenes contienen código que roba credenciales. Restauramos las etiquetas <code translate="no">latest</code> a las 02:52:45 UTC del 31 de diciembre.</p>
<p><strong>Si solo usaste etiquetas de versión oficiales, como <code translate="no">milvusdb/milvus:v3.0.8</code>, no necesitas hacer nada.</strong> No encontramos código malicioso en las imágenes con etiqueta de versión que comprobamos.</p>
<blockquote>
<p><strong>Si ejecutaste una imagen <code translate="no">latest</code> afectada durante este período, o no puedes descartarlo, detén el contenedor y rota cada credencial a la que pudiera tener acceso.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impacto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Afectadas:</strong> imágenes <code translate="no">linux/amd64</code> obtenidas con la etiqueta <code translate="no">latest</code>, o sin etiqueta, desde <strong>09:08 UTC del 22 de diciembre hasta las 02:52:45 UTC del 31 de diciembre de 2026</strong>.</p>
<table>
<thead>
<tr><th>Imagen</th><th>Estado</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Notificado a nosotros, aún no confirmado. Trátala como afectada</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Notificado a nosotros, aún no confirmado. Trátala como afectada</td></tr>
</tbody>
</table>
<p>Restaurar las etiquetas no cambia las imágenes que ya tienes. Las copias en caché, los espejos internos, las etiquetas privadas creadas a partir de <code translate="no">latest</code>, las imágenes construidas sobre ella y los contenedores en ejecución pueden contener el código malicioso.</p>
<p><strong>Caché de Docker Hub de Google:</strong> cuando comprobamos por última vez el 31 de diciembre, <code translate="no">mirror.gcr.io</code> aún servía una imagen maliciosa para <code translate="no">milvusdb/milvus-backup:latest</code>. Google Kubernetes Engine y Cloud Build consultan esta caché antes que Docker Hub. Usa una etiqueta de versión en lugar de <code translate="no">latest</code>.</p>
<p><strong>Qué hace el código:</strong> el programa malicioso se inicia con el contenedor, recopila credenciales y las envía a un servidor externo. Repite esto aproximadamente cada seis horas. Busca:</p>
<ul>
<li>Variables de entorno, incluidas claves de API y contraseñas</li>
<li>Archivos de configuración de Milvus y archivos <code translate="no">.env</code></li>
<li>Archivos de credenciales de AWS, Google Cloud y Azure, y credenciales temporales del servicio de metadatos de AWS o Google Cloud</li>
<li>Tokens de cuentas de servicio de Kubernetes, archivos kubeconfig y cualquier Secret que la cuenta de servicio pueda leer</li>
</ul>
<p>En la imagen <code translate="no">milvusdb/milvus</code> que analizamos, no encontramos código para control remoto ni escape de contenedor. Las credenciales robadas todavía podrían dar a un atacante acceso a otros sistemas.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Acciones recomendadas<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. Comprueba tus imágenes sin ejecutarlas.</strong> Este comando enumera las imágenes locales de Docker que contienen la configuración del programa malicioso, incluidas la mayoría de las imágenes construidas sobre una afectada.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>En Kubernetes, enumera las imágenes en uso y compáralas con los digests que aparecen en <a href="#Technical-details">Detalles técnicos</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Un resultado vacío cubre solo lo que está presente ahora. Revisa también los registros de extracción, los registros de CI, los espejos de registro y el historial de implementaciones hasta el 22 de diciembre.</p><p><strong>2. Contener las cargas de trabajo afectadas.</strong> Conserva el digest de la imagen y los registros para tu investigación y luego detén los contenedores afectados. Si solo extrajiste una imagen y nunca la ejecutaste, elimínala de los hosts, cachés y espejos.</p>
<p><strong>3. Rota las credenciales.</strong> Rota todo lo que el contenedor pudiera alcanzar, incluyendo claves de API, contraseñas de bases de datos y almacenamiento de objetos, credenciales de la nube y tokens de cuentas de servicio de Kubernetes. <strong>Si ejecutaste <code translate="no">milvus-operator:latest</code>, considera expuesto cada Secret que su cuenta de servicio pudiera leer, lo que puede incluir todo el clúster.</strong></p>
<p><strong>4. Redespliega desde una etiqueta de versión.</strong> Reconstruye cualquier imagen que haya usado una imagen afectada como base. Fija las imágenes a una etiqueta de versión o a un digest verificado y evita <code translate="no">latest</code>.</p>
<p><strong>5. Revisa tus registros desde el 22 de diciembre en adelante.</strong> Busca conexiones a la dirección de red que se indica debajo, uso inesperado de credenciales de la nube y solicitudes que enumeren Secrets de Kubernetes.</p>
<h2 id="Our-response" class="common-anchor-header">Nuestra respuesta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Recibimos el informe a las 01:09 UTC del 31 de diciembre y restauramos las seis etiquetas <code translate="no">latest</code> a las 02:52:45 UTC del mismo día. Luego revisamos las imágenes con etiqueta de versión y rastreamos cuándo se subieron los archivos maliciosos.</p>
<table>
<thead>
<tr><th>Hora (UTC)</th><th>Evento</th></tr>
</thead>
<tbody>
<tr><td>22 de diciembre, 09:08</td><td>Primer archivo malicioso subido para <code translate="no">milvus</code></td></tr>
<tr><td>22 de diciembre, 09:53–09:55</td><td>Archivos maliciosos subidos para <code translate="no">milvus</code> (segunda versión), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> y <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 de diciembre, 10:50</td><td>Segunda versión maliciosa subida para <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 de diciembre, 02:52</td><td>Se restauraron las seis etiquetas <code translate="no">latest</code></td></tr>
</tbody>
</table>
<p>Todavía estamos investigando cómo la parte no autorizada obtuvo acceso. El <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">incidente de PyMilvus</a> también comenzó el 22 de diciembre. No hemos establecido si los dos están relacionados.</p>
<h2 id="Technical-details" class="common-anchor-header">Detalles técnicos<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indicador</th><th>Valor</th></tr>
</thead>
<tbody>
<tr><td>Archivo malicioso</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Variable de entorno</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Dirección de red</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>El SHA-256 del archivo en la imagen <code translate="no">milvusdb/milvus</code> que analizamos es <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. El hash puede diferir en otras imágenes.</p>
<p><strong>Digests de imágenes.</strong> Tus herramientas pueden mostrar ya sea el digest del índice o el digest <code translate="no">linux/amd64</code>. No extraigas estas imágenes para verificarlas.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, primera versión<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, segunda versión<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, primera versión<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, segunda versión<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Index (reportado): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (reportado)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (reportado)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Esta lista puede no estar completa. Un digest que no figure en la lista no demuestra que una imagen sea segura si provino de <code translate="no">latest</code> durante el período afectado.</p>
<h2 id="Contact" class="common-anchor-header">Contacto<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Para informar de una coincidencia o un posible compromiso, envía un correo a <a href="mailto:security@zilliz.com">security@zilliz.com</a> con el nombre de la imagen, el digest y la hora aproximada de uso. No incluyas credenciales ni otros datos sensibles en los correos electrónicos ni en los problemas públicos de GitHub.</p>
<p>Nos disculpamos sinceramente por este incidente y por el trabajo que ha generado para nuestros usuarios. Actualizaremos esta página a medida que sepamos más.</p>
