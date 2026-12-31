---
id: milvus-docker-images-security-advisory.md
title: Aviso de seguridad para seis imágenes Docker de Milvus etiquetadas como latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Estamos investigando un informe sobre seis imágenes de Docker Hub etiquetadas
  como latest. Compruebe sus registros de pull e imágenes en caché contra los
  digests reportados antes de ejecutarlas.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 de diciembre de 2026 · Investigación en curso</em></p>
<p>Estamos investigando un informe sobre posibles envíos no autorizados a seis repositorios <code translate="no">milvusdb</code> en Docker Hub entre el 22 y el 23 de diciembre de 2026. El informe se refiere a imágenes Linux AMD64 (<code translate="no">linux/amd64</code>) etiquetadas como <code translate="no">latest</code>. No hemos confirmado de forma independiente qué contenían las imágenes notificadas ni si expusieron algún dato.</p>
<p><strong>Si extrajo, duplicó, compiló o ejecutó alguna de las siguientes imágenes desde el 22 de diciembre, revise sus registros antes de volver a usar esas imágenes.</strong> Incluya las implementaciones que no especificaban ni una etiqueta ni un digest y que usaban <code translate="no">latest</code> por defecto. Compruebe también los runners de CI, los espejos de registro y las copias con nuevas etiquetas.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">¿Qué imágenes debo revisar?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Las fechas anteriores se refieren a envíos notificados. No hemos establecido una ventana exacta de exposición. Los digest que aparecen a continuación son identificadores del informe. Una coincidencia justifica una investigación.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (índice)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (índice)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (índice)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (índice)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (índice)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (manifiesto)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>El 31 de diciembre verificamos que las seis etiquetas <code translate="no">latest</code> de Docker Hub apuntaban a digest diferentes de los notificados anteriormente. Una extracción reciente no puede indicarle qué imagen utilizó antes. Las copias en caché y las imágenes compiladas a partir de ellas pueden persistir después de que una etiqueta cambie.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Cómo comprobar sin iniciar un contenedor<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Conserve primero sus registros.</strong> Guarde los registros de extracción, las referencias de imágenes, los registros de compilación de CI, los registros de auditoría del registro y el historial de implementaciones. Evite extraer o ejecutar una imagen sospechosa para comprobarla.</p></li>
<li><p><strong>Compruebe las copias locales.</strong> Si usa Docker, enumere las imágenes ya presentes en el host. Este comando no extrae ni inicia imágenes. Un resultado vacío no puede descartar un uso anterior.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Compare el mismo tipo de digest.</strong> Un índice multiplataforma apunta a manifiestos de plataforma separados. Un ID de imagen de Kubernetes o un ID de imagen local de Docker puede diferir del digest del índice. Si solo dispone de un digest de plataforma, use su registro o los registros de compilación para identificar el índice principal. Un digest ausente o de tipo distinto deja el resultado sin resolver. Consulte <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">cómo funcionan los digest de imágenes de Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Qué hacer si encuentra una coincidencia o no puede descartar la exposición<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Suspenda el uso de cualquier copia que no pueda verificar. Para nuevas implementaciones, use un digest verificado contra un registro de publicación de confianza.</p><ul>
<li><strong>Solo extraída o en caché.</strong> Ponga en cuarentena la copia coincidente y conserve sus metadatos para la investigación. Una extracción por sí sola no establece que un contenedor se haya ejecutado.</li>
<li><strong>Utilizada en una compilación.</strong> Identifique las imágenes derivadas y dónde se implementaron. Reconstruya las mismas en un entorno limpio. Si un paso de compilación ejecutó código de la imagen, aplique el siguiente paso también al entorno de compilación.</li>
<li><strong>Ejecutó la imagen, o no se puede descartar la ejecución.</strong> Involucre a su equipo de seguridad, aísle las cargas de trabajo afectadas y conserve las pruebas. Revise los registros de acceso, revoque o rote las credenciales disponibles para esas cargas de trabajo y vuelva a implementar a partir de una imagen verificada.</li>
</ul>
<p>Esta investigación es independiente del <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">aviso del SDK de Python de PyMilvus</a>. No hemos establecido una conexión entre los dos informes.</p>
<h2 id="Contact" class="common-anchor-header">Contacto<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Envíe un correo electrónico a <a href="mailto:security@zilliz.com">security@zilliz.com</a> con el nombre de la imagen, el digest, la plataforma y la hora aproximada de extracción o ejecución, incluida la zona horaria. Omita credenciales, registros sin procesar y otra información sensible. Actualizaremos esta página a medida que verifiquemos más detalles.</p>
