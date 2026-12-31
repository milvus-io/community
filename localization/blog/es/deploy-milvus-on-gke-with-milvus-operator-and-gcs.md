---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Cómo desplegué Milvus 3.0 en GKE con Milvus Operator y GCS
author: mangohero
date: 2026-12-30T00:00:00.000Z
cover: >-
  raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-cover.jpeg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, Kubernetes, GKE'
meta_keywords: >-
  deploy Milvus on GKE, Milvus Operator, GCS instead of MinIO, GKE Workload
  Identity, Woodpecker WAL
meta_title: |
  How I Deployed Milvus 3.0 on GKE with Milvus Operator and GCS
desc: >-
  Usé GCS y Woodpecker integrado para implementar Milvus en GKE sin ejecutar
  MinIO, Kafka ni Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Publicado originalmente en japonés por <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero en Qiita</a> como parte del <a href="https://qiita.com/advent-calendar/2026/milvus">Calendario de Adviento de Milvus 2026</a>.</em></p>
<p>Cuando necesité configurar la búsqueda vectorial, decidí probar a alojar Milvus yo mismo en Google Kubernetes Engine (GKE).</p>
<p>Con Docker Compose, pude poner Milvus en marcha localmente en un abrir y cerrar de ojos. Pero en cuanto empecé a pensar en desplegar un clúster en Kubernetes, me surgieron algunas dudas.</p>
<ul>
<li><p>¿Tendría que ejecutar MinIO yo mismo?</p></li>
<li><p>¿Necesitaría también Kafka o Pulsar?</p></li>
<li><p>¿Podría usar simplemente Google Cloud Storage (GCS)?</p></li>
</ul>
<p>Tampoco quería tener que gestionar las claves JSON de las cuentas de servicio. Y, sinceramente, ejecutar una base de datos en Kubernetes me parecía mucho trabajo.</p>
<p>La mayoría de las aplicaciones con las que trabajo no tienen estado. Quería mantener lo más corta posible la lista de cosas que tendría que gestionar.</p>
<p>Usé <strong>Milvus Operator</strong> para gestionar el clúster y <strong>Workload Identity</strong> para darle acceso a <strong>GCS</strong>. Al usar GCS para el almacenamiento y <strong>Woodpecker</strong> para el registro de escritura anticipada (WAL), no tuve que ejecutar MinIO, Kafka ni Pulsar. Te explicaré cómo los combiné en GKE, con qué problemas me encontré y cómo comprobé la conexión desde mi ordenador con la API REST y con el SDK de Python.</p>
<h2 id="What-I-Built" class="common-anchor-header">Lo que construí<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Así es como se veía mi clúster.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="El diagrama simplifica la ruta de búsqueda. Un StreamingNode no siempre trabaja con el mismo QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>El diagrama simplifica la ruta de búsqueda. Un StreamingNode no siempre trabaja con el mismo QueryNode.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Componente</th><th>Mi configuración</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Gestión del despliegue</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Almacenamiento de objetos</td><td>Google Cloud Storage</td></tr>
<tr><td>Registro de escritura anticipada (WAL)</td><td>Woodpecker en modo embebido</td></tr>
<tr><td>Metadatos</td><td>3 miembros etcd</td></tr>
<tr><td>Autenticación de GCS</td><td>Workload Identity</td></tr>
<tr><td>Tipo de servicio</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>He fijado Milvus y Milvus Operator en las versiones que probé. Si te preguntas por qué ejecuté dos StreamingNodes además de dos QueryNodes, lo explicaré en el <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>Paso 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Por qué elegí esta configuración<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Gestionar el despliegue con Milvus Operator</h3><p>Un clúster de Milvus tiene bastantes piezas móviles. ¿La idea de gestionar todos esos Deployments, Services y StatefulSets tú mismo te hace dar vueltas la cabeza? A mí sí.</p>
<p>Ahí es donde entra <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. Una vez que lo instalas, puedes definir un recurso personalizado (CR) de Kubernetes como este.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>El Operator lee el CR y luego crea y gestiona los recursos de Kubernetes que Milvus necesita. Si ya trabajas con Kubernetes, esto debería resultarte bastante familiar.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Usar GCS en lugar de MinIO</h3><p>Como ya estaba en Google Cloud, quería usar GCS para el almacenamiento de objetos. Milvus es compatible con almacenamiento de objetos externo, así que pude apuntarlo directamente a un bucket de GCS. Eso me evitó configurar MinIO dentro del clúster y tener que vigilar cuánto espacio en disco le quedaba.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Omitir Kafka y Pulsar con Woodpecker</h3><p>Esta fue mi parte favorita de toda la configuración.</p><p>Milvus utiliza un registro de escritura anticipada (WAL) para mantener los datos duraderos y recuperarse de fallos. Las implementaciones distribuidas han utilizado tradicionalmente Kafka o Pulsar para el WAL.</p>
<p>Opté por <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>, un sistema WAL nativo de la nube. En modo integrado, Woodpecker se ejecuta dentro del StreamingNode y escribe el registro en el almacenamiento de objetos. Eso significó que también pude usar GCS para el WAL.</p>
<p>Esto es lo que me quedó.</p>
<table>
<thead>
<tr><th>Componente</th><th>¿Tuve que ejecutarlo en el clúster?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Sí</td></tr>
<tr><td>etcd</td><td>Sí</td></tr>
<tr><td>MinIO</td><td>No</td></tr>
<tr><td>Kafka</td><td>No</td></tr>
<tr><td>Pulsar</td><td>No</td></tr>
<tr><td>Un servidor Woodpecker separado</td><td>No</td></tr>
</tbody>
</table>
<p>Ahora sí era una lista con la que podía vivir.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Paso 0. Verifica tu clúster de GKE<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Empecé con un clúster GKE Standard existente. Esto es lo que necesitarás para continuar.</p>
<ul>
<li><p>Un proyecto de Google Cloud para pruebas con la API de credenciales de cuentas de servicio de IAM habilitada</p></li>
<li><p>Un clúster GKE Standard con Workload Identity Federation para GKE habilitada</p></li>
<li><p>La StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>La CLI de <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">el complemento de autenticación de GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>) y <code translate="no">kubectl</code></p></li>
<li><p>Permiso para configurar Identity and Access Management (IAM) e instalar definiciones de recursos personalizados (CRDs)</p></li>
</ul>
<p>Estos son los node pools que usé. Los recuentos de nodos son totales para cada pool en todas las zonas.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Node pool</th><th>Tipo de máquina</th><th>Nodos</th><th>Componentes</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div>
<p>Los QueryNodes manejan las solicitudes de búsqueda. Les asigné su propio node pool para poder escalarlos de forma independiente a medida que creciera el tráfico de búsqueda. Ambos pods de StreamingNode fueron al <code translate="no">default-pool</code>. Usé la anti-afinidad de pods para mantenerlos en nodos de Kubernetes separados.</p>
<p>Si solo quieres probar esto, un solo node pool con suficiente CPU y memoria será suficiente. Ajusta la configuración de <code translate="no">nodeSelector</code> en el YAML del <a href="#Step-4-Configure-the-Milvus-Cluster">Paso 4</a> para que coincida con tu entorno. Aún necesitarás <strong>al menos tres nodos de Kubernetes elegibles</strong> si quieres colocar cada uno de los tres pods de etcd en un nodo separado, como hice yo.</p>
<blockquote>
<p><strong>Una nota sobre el costo.</strong> Esta es una configuración de prueba. Los nodos de GKE, el Persistent Disk y GCS generan cargos. Recomiendo usar un proyecto de prueba dedicado.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Configura las variables de entorno</h3><p>Actualiza estos valores para tu entorno.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> PROJECT_ID=<span class="hljs-string">"your-project-id"</span>
<span class="hljs-built_in">export</span> CLUSTER_NAME=<span class="hljs-string">"your-gke-cluster"</span>
<span class="hljs-built_in">export</span> LOCATION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> REGION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> BUCKET_NAME=<span class="hljs-string">"your-unique-milvus-bucket"</span>

<span class="hljs-built_in">export</span> NAMESPACE=<span class="hljs-string">"milvus-demo"</span>
<span class="hljs-built_in">export</span> KSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_EMAIL=<span class="hljs-string">"<span class="hljs-variable">${GSA_NAME}</span>@<span class="hljs-variable">${PROJECT_ID}</span>.iam.gserviceaccount.com"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Si estás usando un clúster zonal, establece <code translate="no">LOCATION</code> en el nombre de la zona.</p>
<p>Conéctate a GKE y verifica el contexto actual, los node pools, las zonas y la StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Si trabajas con varios clústeres de Kubernetes, tómate un segundo para comprobar a cuál estás conectado. Descubrir que elegiste el equivocado <em>después</em> de implementar una base de datos no es nada divertido.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Paso 1. Instalar Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Usé <code translate="no">kubectl apply</code> con el manifiesto del proyecto Milvus Operator. No necesitarás instalar la CLI de Helm localmente. La etiqueta de versión en la URL fija el Operator a la versión que probé.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Espera a que el Operator se inicie y luego comprueba que Kubernetes haya registrado los recursos de Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Deberías ver algo como esto.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Usé el recurso <code translate="no">Milvus</code> bajo <code translate="no">milvus.io/v1beta1</code>. Puedes encontrar las instrucciones completas de instalación en la <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">guía de implementación de Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Paso 2. Crear un bucket de GCS para Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Crea un bucket dedicado para Milvus en la misma región que tu clúster de GKE.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Usé la siguiente ruta para los datos de Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Paso 3. Dar acceso a Milvus a GCS con Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ahora los pods de Milvus necesitan una forma de autenticarse en GCS. Podría haber generado una clave JSON para una cuenta de servicio y almacenarla en un secreto de Kubernetes. Quería evitar gestionar una clave de larga duración, así que usé Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>El pod de Milvus usa una cuenta de servicio de Kubernetes vinculada a una cuenta de servicio de Google. IAM controla lo que esa cuenta de servicio de Google puede hacer en el bucket.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Verifica que Workload Identity esté habilitado</h3><p>Empieza con el clúster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Si Workload Identity está habilitado, deberías ver un nombre de workload pool como este.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Ahora revisa los nodos.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Busca <code translate="no">true</code> en los nodos donde planeas ejecutar Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Crea una cuenta de servicio de Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Concede acceso al bucket</h3><p>Primero, deja que la cuenta de servicio de Google (GSA) lea los metadatos del bucket y liste los objetos.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>A continuación, concédele acceso de lectura y escritura a los objetos bajo <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Hay un detalle que vale la pena observar aquí. GCS concede <code translate="no">storage.objects.list</code> a nivel de bucket. Incluso con la condición de prefijo anterior, la cuenta puede ver los nombres de los objetos y los metadatos devueltos al listar objetos <strong>en todo el bucket</strong>. Por eso usé un bucket dedicado para Milvus.</p>
<p>Consulta <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">las condiciones de IAM en Cloud Storage</a> para más detalles.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Crea una cuenta de servicio de Kubernetes</h3><p>Crea el namespace y la cuenta de servicio de Kubernetes (KSA) que usarán los pods de Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Vincula las dos cuentas de servicio</h3><p>Permite que la KSA actúe como la GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Luego añade la anotación al KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Eso resolvió la autenticación. No tuve que crear una clave JSON, una clave de acceso ni una clave secreta.</p>
<p>Si aún no puedes acceder a GCS, consulta <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>«Donde Me Quedé Atascado»</strong></a> más abajo. Google también documenta la configuración en <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Federación de identidades de cargas de trabajo para GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Paso 4. Configurar el clúster de Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>¡Por fin es hora de configurar Milvus!</p>
<p>Guarda lo siguiente como <code translate="no">milvus.yaml</code>. Si cambiaste <code translate="no">NAMESPACE</code> o <code translate="no">KSA_NAME</code> en el <a href="#Set-the-Environment-Variables">Paso 0</a>, actualiza aquí <code translate="no">metadata.namespace</code> o <code translate="no">spec.components.serviceAccountName</code> para que coincidan. Si tus grupos de nodos tienen nombres diferentes, actualiza las tres entradas de <code translate="no">nodeSelector</code>, incluida la de etcd. El comando <code translate="no">sed</code> del <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">Paso 5</a> solo reemplaza el nombre del bucket.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: demo
  namespace: milvus-demo

spec:
  mode: cluster

  components:
    image: milvusdb/milvus:v3.0.6
    serviceAccountName: milvus-runtime

    nodeSelector:
      cloud.google.com/gke-nodepool: default-pool
      iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

    proxy:
      replicas: 1
      serviceType: ClusterIP
      resources:
        requests:
          cpu: 250m
          memory: 512Mi

    mixCoord:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 1Gi

    dataNode:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    streamingNode:
      replicas: 2

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: streamingnode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    queryNode:
      replicas: 2

      nodeSelector:
        cloud.google.com/gke-nodepool: milvus-query
        iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: querynode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: <span class="hljs-string">"2"</span>
          memory: 6Gi
        limits:
          memory: 10Gi

  dependencies:
    msgStreamType: woodpecker

    woodpecker:
      external: <span class="hljs-literal">false</span>

    storage:
      external: <span class="hljs-literal">true</span>
      <span class="hljs-built_in">type</span>: S3
      endpoint: storage.googleapis.com:443

    etcd:
      inCluster:
        chartVersion: etcd-v8
        deletionPolicy: Retain
        pvcDeletion: <span class="hljs-literal">false</span>

        values:
          replicaCount: 3

          nodeSelector:
            cloud.google.com/gke-nodepool: default-pool

          podAntiAffinityPreset: hard

          pdb:
            create: <span class="hljs-literal">true</span>
            minAvailable: 2

          persistence:
            enabled: <span class="hljs-literal">true</span>
            storageClass: premium-rwo
            size: 10Gi

          resources:
            requests:
              cpu: 250m
              memory: 512Mi

  config:
    minio:
      bucketName: <span class="hljs-string">"YOUR_BUCKET_NAME"</span>
      rootPath: milvus-data
      cloudProvider: gcp
      useIAM: <span class="hljs-literal">true</span>
      useSSL: <span class="hljs-literal">true</span>

    woodpecker:
      storage:
        <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>¡Es bastante YAML! Veamos con más detalle cinco partes.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">¿Por qué la configuración dice MinIO si estoy usando GCS?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>La primera vez que vi esto, pensé: “Espera, ¿necesito MinIO después de todo?”</p>
<p>Milvus utiliza la sección <code translate="no">minio</code> para configurar su conexión con el almacenamiento de objetos. Un poco más arriba en el archivo, le indiqué al Operator que usara almacenamiento externo.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Con <code translate="no">external: true</code>, el Operator no despliega MinIO en el clúster. El endpoint aquí es la interfaz compatible con S3 para GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Cómo Woodpecker comparte el mismo bucket</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>¡Ahí está <code translate="no">minio</code> otra vez! Esto le indica al Woodpecker integrado que use el mismo almacenamiento de objetos que Milvus. En mi caso, el WAL también va a GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Por qué puse los tres pods de etcd en nodos separados</h3><p>etcd contiene los metadatos del clúster, así que quería asegurarme de que los tres miembros se ejecutaran en nodos de Kubernetes diferentes. Para ello, usé una anti-afinidad de pods estricta.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>También le di a cada miembro su propio disco persistente usando la StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Por qué QueryNode tiene su propio grupo de nodos</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Con los QueryNodes en su propio grupo, puedo darles más recursos a medida que crece el tráfico de búsqueda sin tener que escalar los otros componentes.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Por qué también ejecuté dos pods de StreamingNode</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Esta es la parte que pasé por alto al principio. Había planeado tener dos QueryNodes para manejar las búsquedas. Un StreamingNode debería ser suficiente, ¿verdad?</p>
<p>Resulta que en mi configuración de Milvus v3.0.6, los StreamingNodes también participan en las búsquedas. Revisé el <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">código de QueryCoord</a> y descubrí que también comprueba cuántos StreamingNodes están disponibles cuando asigna réplicas.</p>
<p><strong>Para cargar una colección con dos réplicas en esta configuración, necesitaría al menos dos QueryNodes y dos StreamingNodes.</strong> Los campos <code translate="no">replicas</code> en mi YAML establecen el número de pods para cada componente. La cantidad de réplicas de la colección se define por separado.</p>
<p>Cada pod de StreamingNode solicita <code translate="no">500m</code> de CPU y <code translate="no">2Gi</code> de memoria. Eso suma un núcleo de CPU y <code translate="no">4Gi</code> de memoria en total. Debido a la regla de anti-afinidad, necesitaba dos nodos diferentes en <code translate="no">default-pool</code>, cada uno con suficiente espacio para un pod.</p>
<p>Para obtener más información sobre cómo funcionan las búsquedas, consulta <a href="https://milvus.io/docs/data_processing.md">Procesamiento de datos en Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Paso 5. Desplegar el clúster y verificar su estado<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Primero, verifica el YAML con una ejecución de prueba en el lado del servidor.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Para un nuevo recurso de Milvus, una prueba en seco (dry run) exitosa se ve así. Te indica que el servidor de la API aceptó el manifiesto. Los pods aún no han sido programados.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Usé <code translate="no">kubectl create</code> para el primer despliegue. Si ya existe un recurso de Milvus con el mismo nombre, el comando se detiene con un error y lo deja intacto. Incluí <code translate="no">--save-config</code> para poder usar <code translate="no">kubectl apply</code> en futuros cambios.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Ahora toma el control el Operator. Observemos cómo se levantan los pods.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Después de un momento, esto fue lo que vi.</p>
<pre><code translate="no" class="language-plaintext">NAME                                  READY   STATUS    RESTARTS
demo-etcd-0                           1/1     Running   0
demo-etcd-1                           1/1     Running   0
demo-etcd-2                           1/1     Running   0
demo-milvus-datanode-xxxxx            1/1     Running   0
demo-milvus-mixcoord-xxxxx            1/1     Running   0
demo-milvus-proxy-xxxxx               1/1     Running   0
demo-milvus-querynode-0-xxxxx         1/1     Running   0
demo-milvus-querynode-0-yyyyy         1/1     Running   0
demo-milvus-streamingnode-xxxxx       1/1     Running   0
demo-milvus-streamingnode-yyyyy       1/1     Running   0
<button class="copy-code-btn"></button></code></pre>
<p>Contando Milvus y etcd juntos, tenía diez pods, todos en estado <code translate="no">Running</code>. Una vez que los diez pods muestren <code translate="no">1/1</code> en la columna <code translate="no">READY</code>, presiona <code translate="no">Ctrl+C</code> para dejar de observar.</p>
<table>
<thead>
<tr><th>Componente</th><th>Pods</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>Total</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>Y mira eso. Nada de MinIO, Kafka ni Pulsar en la lista.</p>
<p>A continuación, verifica el estado del propio Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Cuando <code translate="no">STATUS</code> indique <code translate="no">Healthy</code>, el clúster ha pasado la verificación de salud del Operator.</p>
<p>Ahora revisa las reclamaciones de volúmenes persistentes (PVC).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>En mi clúster, los tres pods de etcd fueron los únicos que usaron volúmenes persistentes.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Paso 6. Verifica la ubicación de los pods y la exposición del servicio<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>¿Aterrizaron los pods en los nodos que tenía en mente?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Comparé la columna <code translate="no">NODE</code> de la lista de pods con la lista de nodos y verifiqué tres cosas.</p>
<ul>
<li><p>Los tres pods de etcd se ejecutaron en tres nodos distintos de <code translate="no">default-pool</code>.</p></li>
<li><p>Los dos pods de StreamingNode se ejecutaron en dos nodos distintos de <code translate="no">default-pool</code>.</p></li>
<li><p>Los dos pods de QueryNode se ejecutaron en dos nodos distintos de <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>No necesitaba exponer Milvus fuera del clúster, así que configuré el tipo de Service como <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>El Service que se debe usar aquí es <code translate="no">demo-milvus</code>. Su <code translate="no">TYPE</code> es <code translate="no">ClusterIP</code>, y <code translate="no">EXTERNAL-IP</code> muestra <code translate="no">&lt;none&gt;</code>. Kubernetes no le ha asignado una dirección IP externa.</p>
<p>En este punto, Milvus estaba <code translate="no">Healthy</code>, y había verificado la ubicación de los pods, los PVC de etcd y cómo estaba expuesto el Service.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Paso 7. Conéctate a Milvus desde tu computadora<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ahora tocaba comprobar si realmente podía conectarme desde mi computadora.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Configura el reenvío de puertos</h3><p>Con <code translate="no">kubectl port-forward</code>, podía dejar el Service como <code translate="no">ClusterIP</code> y aun así conectarme a Milvus localmente.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Deja esa terminal abierta y ejecuta los siguientes comandos en una segunda terminal. No había habilitado la autenticación de Milvus en este entorno de prueba. Usé la API REST y el SDK de Python para pedirle a Milvus la lista de colecciones.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Prueba la conexión con la API REST</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
  -X POST \
  http://127.0.0.1:19530/v2/vectordb/collections/list \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"dbName":"default"}'</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-json">{
  <span class="hljs-string">"code"</span>: <span class="hljs-number">0</span>,
  <span class="hljs-string">"data"</span>: []
}
<button class="copy-code-btn"></button></code></pre>
<p>Un <code translate="no">code</code> de <code translate="no">0</code> significa que la solicitud se realizó correctamente. Acababa de implementar Milvus, por lo que la base de datos estaba vacía. Por eso <code translate="no">data</code> volvió como un arreglo vacío.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Prueba la conexión con PyMilvus</h3><p>Vamos a obtener la misma lista con el SDK de Python.</p>
<blockquote>
<p>Como precaución, verificaría las vulnerabilidades conocidas y fijaría una versión estable específica con al menos dos semanas de uso sin problemas.</p>
</blockquote>
<p><strong>Nota del editor.</strong> El <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">aviso de seguridad de PyMilvus</a> se refiere al SDK de Python. El servidor Milvus v3.0.6 utilizado aquí no se vio afectado. Para evitar PyMilvus 3.0.6, el comando de instalación de esta edición en inglés fija PyMilvus 3.0.7, como se recomienda en el aviso.</p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<div style="line-break: anywhere;">
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://127.0.0.1:19530"</span>, db_name=<span class="hljs-string">"default"</span>)
<span class="hljs-keyword">try</span>:
    <span class="hljs-built_in">print</span>(client.list_collections(timeout=<span class="hljs-number">10</span>))
<span class="hljs-keyword">finally</span>:
    client.close()
<button class="copy-code-btn"></button></code></pre>
</div>
<p>Obtuve <code translate="no">[]</code>, igual que con la API REST. ¡Mi computadora podía comunicarse con Milvus en GKE!</p>
<p>Cuando termines, vuelve a la primera terminal y presiona <code translate="no">Ctrl+C</code> para detener el reenvío de puertos.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Dónde me quedé atascado<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Habilité Workload Identity pero aun así no pude acceder a GCS</h3><p>Habilitar Workload Identity en el clúster de GKE fue solo el primer paso. Esto es todo lo que tuve que comprobar.</p>
<ul>
<li><p>El grupo de cargas de trabajo (workload pool) en el clúster de GKE</p></li>
<li><p>El servidor de metadatos de GKE en cada grupo de nodos</p></li>
<li><p>La anotación en la cuenta de servicio de Kubernetes</p></li>
<li><p>La vinculación de IAM en la cuenta de servicio de Google</p></li>
<li><p>La política de IAM en el bucket de GCS</p></li>
</ul>
<p>Es especialmente fácil pasar por alto un grupo de nodos que agregaste más tarde.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Antes de implementar Milvus, ejecuté un Job de Kubernetes con la misma cuenta de servicio que usarían los pods de Milvus. Hice que intentara estas cinco operaciones.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Operación</th><th>Permiso a verificar</th></tr>
</thead>
<tbody>
<tr><td>Obtener metadatos del bucket</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Crear un objeto</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Listar objetos</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Leer un objeto</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Eliminar un objeto</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Probar esto primero hizo que fuera mucho más fácil saber si necesitaba revisar mi configuración de Milvus o mis ajustes de IAM.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Mi contenedor de prueba no pudo encontrar Python</h3><p>Usé una imagen de contenedor de Google Cloud CLI para probar el acceso a GCS y me encontré directamente con este error.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Supuse que si Google Cloud CLI funcionaba, sin duda podría ejecutar <code translate="no">python3</code>. La imagen sí incluía Python. Solo que su directorio no estaba en <code translate="no">PATH</code>.</p>
<p>Finalmente logré que Python se ejecutara, solo para encontrarme con esto.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Lo solucioné estableciendo <code translate="no">SSL_CERT_FILE</code> en la ruta del paquete de certificados de CA dentro del contenedor.</p>
<p>Se acabó lo de una verificación rápida de conexión. ¡Ni siquiera había iniciado Milvus todavía!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Limpieza<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Cuando termines de probar, recuerda eliminar los recursos que creaste.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Había puesto estos dos ajustes en el YAML para evitar eliminar datos por accidente.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Eso significa que los recursos de etcd y los PVC permanecen incluso después de eliminar el CR de Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Para eliminar todo el entorno de prueba, revisa los recursos de etcd que el Operator estaba gestionando, junto con los discos persistentes, el bucket de GCS, los ajustes de IAM y los nodos de GKE. Presta especial atención a esos discos. Se te seguirá facturando por ellos incluso cuando estén inactivos.</p><h2 id="What-I-Learned" class="common-anchor-header">Lo que aprendí<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Recordando las preguntas que tenía cuando empecé, así es como terminé ejecutando Milvus 3.0 en GKE.</p>
<table>
<thead>
<tr><th>Lo que quería hacer</th><th>Lo que usé</th></tr>
</thead>
<tbody>
<tr><td>Hacer que el clúster sea más fácil de gestionar en Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Dejar la gestión del almacenamiento de objetos a Google Cloud</td><td>GCS</td></tr>
<tr><td>Evitar ejecutar Kafka o Pulsar</td><td>Woodpecker integrado</td></tr>
<tr><td>Evitar gestionar claves de larga duración</td><td>Workload Identity</td></tr>
<tr><td>Escalar la búsqueda de forma independiente</td><td>Un grupo de nodos dedicado para QueryNodes</td></tr>
<tr><td>Preparar la carga de una colección con dos réplicas</td><td>Dos QueryNodes y dos StreamingNodes</td></tr>
<tr><td>Mantener el Servicio fuera de la internet pública</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Empecé esto pensando que ejecutar una base de datos vectorial distribuida en Kubernetes sería complicado.</p>
<p>Una vez que lo probé, Milvus Operator se encargó de gestionar los componentes, y usar GCS y Woodpecker me dejó con mucha menos infraestructura que mantener.</p>
<p>Antes de ejecutar esto en producción, todavía querría abordar las copias de seguridad, el monitoreo, la autenticación, los controles de acceso a la red, la redundancia de cada componente y las pruebas de carga.</p>
<p>Pero para un primer intento de alojar Milvus yo mismo, fue mucho más fácil de lo que esperaba.</p>
<p>Si estás buscando ejecutar una base de datos vectorial en GKE o pensando en alojar Milvus tú mismo, ¡espero que esto te ayude!</p>
<h2 id="References" class="common-anchor-header">Referencias<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Documentación de Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator en GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Instalar un clúster de Milvus con Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Configurar el almacenamiento de objetos con Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Federación de Workload Identity para GKE</a></p></li>
</ul>
