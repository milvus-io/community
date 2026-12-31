---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Come ho distribuito Milvus 3.0 su GKE con Milvus Operator e GCS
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
  Ho utilizzato GCS e Woodpecker integrato per distribuire Milvus su GKE senza
  eseguire MinIO, Kafka o Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Originariamente pubblicato in giapponese da <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero su Qiita</a> come parte del <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a>.</em></p>
<p>Quando ho avuto bisogno di configurare la ricerca vettoriale, ho deciso di provare a ospitare Milvus da solo su Google Kubernetes Engine (GKE).</p>
<p>Con Docker Compose, potevo far funzionare Milvus localmente in un attimo. Ma appena ho iniziato a pensare di distribuire un cluster su Kubernetes, ho avuto alcune domande.</p>
<ul>
<li><p>Avrei dovuto eseguire MinIO da solo?</p></li>
<li><p>Avrei avuto bisogno anche di Kafka o Pulsar?</p></li>
<li><p>Non potevo semplicemente usare Google Cloud Storage (GCS)?</p></li>
</ul>
<p>Non volevo nemmeno tenere traccia delle chiavi JSON per gli account di servizio. E, onestamente, eseguire un database su Kubernetes sembrava un sacco di lavoro.</p>
<p>La maggior parte delle applicazioni con cui lavoro sono senza stato. Volevo mantenere l'elenco delle cose da gestire il più corto possibile.</p>
<p>Ho usato <strong>Milvus Operator</strong> per gestire il cluster e <strong>Workload Identity</strong> per dargli accesso a <strong>GCS</strong>. Usare GCS per lo storage e <strong>Woodpecker</strong> per il write-ahead log significava che non dovevo eseguire MinIO, Kafka o Pulsar. Ti mostrerò come li ho messi insieme su GKE, quali problemi ho incontrato e come ho verificato la connessione dal mio computer sia con l'API REST che con l'SDK Python.</p>
<h2 id="What-I-Built" class="common-anchor-header">Cosa ho costruito<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Ecco come appariva il mio cluster.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>Il diagramma semplifica il percorso di ricerca. Uno StreamingNode non lavora sempre con lo stesso QueryNode.</span>
  </span>
</p><table>
<thead>
<tr><th>Componente</th><th>La mia configurazione</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Gestione del deployment</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Storage di oggetti</td><td>Google Cloud Storage</td></tr>
<tr><td>Write-ahead log (WAL)</td><td>Woodpecker in modalità embedded</td></tr>
<tr><td>Metadati</td><td>3 membri etcd</td></tr>
<tr><td>Autenticazione GCS</td><td>Workload Identity</td></tr>
<tr><td>Tipo di servizio</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Ho fissato Milvus e Milvus Operator alle versioni che ho testato. Se vi state chiedendo perché ho eseguito due StreamingNode e due QueryNode, lo chiarisco nel <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>Passaggio 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Perché ho scelto questa configurazione<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Gestire il deployment con Milvus Operator</h3><p>Un cluster Milvus ha parecchie parti mobili. Pensare di gestire da soli tutti quei Deployment, Service e StatefulSet vi fa girare un po' la testa? A me sì.</p>
<p>È qui che entra in gioco <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. Una volta installato, puoi definire una risorsa personalizzata (CR) di Kubernetes come questa.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>L'Operator legge la CR, poi crea e gestisce le risorse Kubernetes di cui Milvus ha bisogno. Se lavori già con Kubernetes, tutto ciò dovrebbe risultarti piuttosto familiare.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Usare GCS invece di MinIO</h3><p>Dato che ero già su Google Cloud, volevo usare GCS per l'object storage. Milvus supporta l'object storage esterno, quindi potevo puntarlo direttamente a un bucket GCS. Questo mi ha evitato di configurare MinIO all'interno del cluster e di tenere traccia di quanto spazio su disco fosse rimasto.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Saltando Kafka e Pulsar con Woodpecker</h3><p>Questa è stata la mia parte preferita dell'intera configurazione.</p><p>Milvus utilizza un log write-ahead (WAL) per mantenere i dati durevoli e recuperare dagli errori. I deployment distribuiti hanno tradizionalmente utilizzato Kafka o Pulsar per il WAL.</p>
<p>Ho scelto <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>, un sistema WAL cloud-native. In modalità embedded, Woodpecker viene eseguito all'interno dello StreamingNode e scrive il log nell'object storage. Questo significava che potevo usare GCS anche per il WAL.</p>
<p>Ecco cosa mi è rimasto.</p>
<table>
<thead>
<tr><th>Componente</th><th>Ho dovuto eseguirlo nel cluster?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Sì</td></tr>
<tr><td>etcd</td><td>Sì</td></tr>
<tr><td>MinIO</td><td>No</td></tr>
<tr><td>Kafka</td><td>No</td></tr>
<tr><td>Pulsar</td><td>No</td></tr>
<tr><td>Un server Woodpecker separato</td><td>No</td></tr>
</tbody>
</table>
<p>Ora sì che era una lista con cui potevo convivere.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Passo 0. Controlla il tuo cluster GKE<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ho iniziato con un cluster GKE Standard esistente. Ecco cosa ti servirà per proseguire.</p>
<ul>
<li><p>Un progetto Google Cloud per i test con l'API IAM Service Account Credentials abilitata</p></li>
<li><p>Un cluster GKE Standard con Workload Identity Federation per GKE abilitata</p></li>
<li><p>La <code translate="no">premium-rwo</code> StorageClass</p></li>
<li><p>La CLI <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">il plugin di autenticazione GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>) e <code translate="no">kubectl</code></p></li>
<li><p>L'autorizzazione a configurare Identity and Access Management (IAM) e installare le definizioni di risorse personalizzate (CRDs)</p></li>
</ul>
<p>Ecco i node pool che ho utilizzato. I conteggi dei nodi sono totali per ciascun pool in tutte le zone.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Node pool</th><th>Tipo di macchina</th><th>Nodi</th><th>Componenti</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>I QueryNodes gestiscono le richieste di ricerca. Ho dato loro un pool di nodi dedicato in modo da poterli scalare indipendentemente man mano che il traffico di ricerca cresceva. Entrambi i pod di StreamingNode sono finiti in <code translate="no">default-pool</code>. Ho usato l'anti-affinità dei pod per mantenerli su nodi Kubernetes separati.</p>
<p>Se vuoi solo provare, un singolo pool di nodi con CPU e memoria sufficienti può bastare. Modifica le impostazioni <code translate="no">nodeSelector</code> nel YAML nel <a href="#Step-4-Configure-the-Milvus-Cluster">Passaggio 4</a> per adattarle al tuo ambiente. Ti serviranno comunque <strong>almeno tre nodi Kubernetes idonei</strong> se vuoi mettere ciascuno dei tre pod etcd su un nodo separato, come ho fatto io.</p>
<blockquote>
<p><strong>Nota sui costi.</strong> Questa è una configurazione di test. I nodi GKE, il Persistent Disk e GCS comportano dei costi. Consiglio di utilizzare un progetto di test dedicato.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Imposta le variabili d'ambiente</h3>
<p>Aggiorna questi valori per il tuo ambiente.</p>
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
<p>Se stai usando un cluster zonale, imposta <code translate="no">LOCATION</code> sul nome della zona.</p>
<p>Connettiti a GKE e controlla il context corrente, i node pool, le zone e la StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Se lavori con più cluster Kubernetes, prenditi un secondo per verificare a quale sei connesso. Scoprire di aver scelto quello sbagliato <em>dopo</em> aver distribuito un database non è divertente.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Passaggio 1. Installare Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ho usato <code translate="no">kubectl apply</code> con il manifest del progetto Milvus Operator. Non avrai bisogno di installare la CLI di Helm localmente. Il tag di rilascio nell'URL fissa l'Operator alla versione che ho testato.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Attendi che l'Operator venga avviato, poi verifica che Kubernetes abbia registrato le risorse Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Dovresti vedere qualcosa di simile.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Ho usato la risorsa <code translate="no">Milvus</code> sotto <code translate="no">milvus.io/v1beta1</code>. Puoi trovare le istruzioni complete di installazione nella <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">guida alla distribuzione di Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Passaggio 2. Creare un bucket GCS per Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Crea un bucket dedicato per Milvus nella stessa regione del tuo cluster GKE.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Ho usato il seguente percorso per i dati di Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Passaggio 3. Dare a Milvus accesso a GCS con Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ora i pod Milvus hanno bisogno di un modo per autenticarsi a GCS. Avrei potuto generare una chiave JSON per un account di servizio e salvarla in un Secret Kubernetes. Volevo evitare di gestire una chiave di lunga durata, quindi ho usato Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Il pod Milvus utilizza un account di servizio Kubernetes collegato a un account di servizio Google. IAM controlla cosa può fare quell'account di servizio Google nel bucket.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Verifica che Workload Identity sia abilitato</h3><p>Inizia dal cluster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Se Workload Identity è abilitato, dovresti vedere un nome di workload pool come questo.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Ora controlla i nodi.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Cerca <code translate="no">true</code> sui nodi in cui prevedi di eseguire Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Crea un account di servizio Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Concedi l'accesso al bucket</h3><p>Innanzitutto, consenti all'account di servizio Google (GSA) di leggere i metadati del bucket ed elencare gli oggetti.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Successivamente, concedigli accesso in lettura e scrittura agli oggetti in <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>C'è un dettaglio che merita attenzione qui. GCS concede <code translate="no">storage.objects.list</code> a livello di bucket. Anche con la condizione di prefisso sopra, l'account può vedere i nomi degli oggetti e i metadati restituiti quando elenca gli oggetti <strong>nell'intero bucket</strong>. Ecco perché ho usato un bucket dedicato per Milvus.</p>
<p>Vedi <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Condizioni IAM in Cloud Storage</a> per i dettagli.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Crea un account di servizio Kubernetes</h3><p>Crea il namespace e l'account di servizio Kubernetes (KSA) che useranno i pod Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Collega i due account di servizio</h3><p>Consenti al KSA di agire come GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Quindi aggiungi l'annotazione al KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Questo si è occupato dell'autenticazione. Non ho dovuto creare una chiave JSON, una chiave di accesso o una chiave segreta.</p>
<p>Se ancora non riesci ad accedere a GCS, consulta <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>“Dove mi sono bloccato”</strong></a> qui sotto. Google documenta inoltre la configurazione in <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation for GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Passaggio 4. Configurare il cluster Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Finalmente, è il momento di configurare Milvus!</p>
<p>Salva il seguente contenuto come <code translate="no">milvus.yaml</code>. Se hai modificato <code translate="no">NAMESPACE</code> o <code translate="no">KSA_NAME</code> in <a href="#Set-the-Environment-Variables">Passaggio 0</a>, aggiorna qui <code translate="no">metadata.namespace</code> o <code translate="no">spec.components.serviceAccountName</code> di conseguenza. Se i tuoi pool di nodi hanno nomi diversi, aggiorna tutte e tre le voci <code translate="no">nodeSelector</code>, inclusa quella per etcd. Il comando <code translate="no">sed</code> in <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">Passaggio 5</a> sostituisce solo il nome del bucket.</p>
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
<p>È parecchio YAML! Diamo un'occhiata più da vicino a cinque parti.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Perché la configurazione dice MinIO se sto usando GCS?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>La prima volta che ho visto questo, ho pensato: “Aspetta, mi serve davvero MinIO?”</p>
<p>Milvus usa la sezione <code translate="no">minio</code> per configurare la connessione all’object storage. Poco più sopra nel file, ho detto all’Operator di usare storage esterno.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Con <code translate="no">external: true</code>, l’Operator non distribuisce MinIO nel cluster. L’endpoint qui è l’interfaccia compatibile S3 per GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Come Woodpecker condivide lo stesso bucket<button data-href="#How-Woodpecker-Shares-the-Same-Bucket" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Ecco di nuovo <code translate="no">minio</code>! Questo dice a Woodpecker integrato di usare lo stesso object storage di Milvus. Nel mio caso, anche il WAL finisce in GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Perché ho messo i tre pod etcd su nodi separati<button data-href="#Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>etcd contiene i metadati del cluster, quindi volevo assicurarmi che tutti e tre i membri girassero su nodi Kubernetes diversi. Per questo ho usato l’anti-affinità pod hard.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>Ho anche dato a ogni membro un proprio disco persistente usando la StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Perché QueryNode ha il proprio pool di nodi<button data-href="#Why-QueryNode-Gets-Its-Own-Node-Pool" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Con i QueryNode nel loro pool, posso dare loro più risorse man mano che il traffico di ricerca cresce, senza dover scalare gli altri componenti.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Perché ho eseguito anche due pod StreamingNode<button data-href="#Why-I-Also-Ran-Two-StreamingNode-Pods" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Questa è la parte che all’inizio mi era sfuggita. Avevo previsto due QueryNode per gestire le ricerche. Uno StreamingNode dovrebbe bastare, giusto?</p>
<p>Alla fine, nella mia configurazione con Milvus v3.0.6, anche gli StreamingNode partecipano alle ricerche. Ho esaminato il <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">codice QueryCoord</a> e ho scoperto che controlla anche quanti StreamingNode sono disponibili quando assegna le repliche.</p>
<p><strong>Per caricare una collection con due repliche in questa configurazione, mi servono almeno due QueryNode e due StreamingNode.</strong> I campi <code translate="no">replicas</code> nel mio YAML impostano il numero di pod per ogni componente. Il numero di repliche per la collection si imposta separatamente.</p>
<p>Ogni pod StreamingNode richiede <code translate="no">500m</code> di CPU e <code translate="no">2Gi</code> di memoria. In totale fanno un core CPU e <code translate="no">4Gi</code> di memoria. A causa della regola di anti-affinità, mi servivano due nodi diversi in <code translate="no">default-pool</code>, ciascuno con spazio sufficiente per un pod.</p>
<p>Per maggiori dettagli su come funzionano le ricerche, vedi <a href="https://milvus.io/docs/data_processing.md">Elaborazione dei dati in Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Passaggio 5. Distribuisci il cluster e controlla la sua salute<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Per prima cosa, controlla lo YAML con un dry run lato server.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Per una nuova risorsa Milvus, una dry run riuscita ha questo aspetto. Ti dice che il server API ha accettato il manifest. I pod non sono ancora stati pianificati.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ho usato <code translate="no">kubectl create</code> per il primo deployment. Se esiste già una risorsa Milvus con lo stesso nome, il comando si interrompe con un errore e la lascia invariata. Ho incluso <code translate="no">--save-config</code> così da poter usare <code translate="no">kubectl apply</code> per le modifiche future.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Ora l'Operator prende il controllo. Osserviamo i pod mentre si avviano.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Dopo qualche istante, ecco cosa ho visto.</p>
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
<p>Contando Milvus ed etcd insieme, avevo dieci pod, tutti in stato <code translate="no">Running</code>. Quando tutti e dieci i pod mostrano <code translate="no">1/1</code> nella colonna <code translate="no">READY</code>, premi <code translate="no">Ctrl+C</code> per smettere di osservare.</p>
<table>
<thead>
<tr><th>Componente</th><th>Pod</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>Totale</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>E guarda un po'. Niente MinIO, Kafka o Pulsar in tutta la lista!</p>
<p>Poi, controlla lo stato di Milvus stesso.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Quando <code translate="no">STATUS</code> indica <code translate="no">Healthy</code>, il cluster ha superato il controllo di salute dell'Operator.</p>
<p>Ora controlla le richieste di volumi persistenti (PVC).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>Nel mio cluster, i tre pod etcd erano gli unici a usare volumi persistenti.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Passaggio 6. Controlla il posizionamento dei pod e l'esposizione del servizio<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>I pod sono finiti sui nodi che avevo in mente?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Ho confrontato la colonna <code translate="no">NODE</code> nell'elenco dei pod con l'elenco dei nodi e ho verificato tre cose.</p>
<ul>
<li><p>I tre pod etcd erano in esecuzione su tre nodi diversi in <code translate="no">default-pool</code>.</p></li>
<li><p>I due pod StreamingNode erano in esecuzione su due nodi diversi in <code translate="no">default-pool</code>.</p></li>
<li><p>I due pod QueryNode erano in esecuzione su due nodi diversi in <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Non avevo bisogno di esporre Milvus all'esterno del cluster, quindi avevo impostato il tipo di Service su <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>Il Service da usare qui è <code translate="no">demo-milvus</code>. Il suo <code translate="no">TYPE</code> è <code translate="no">ClusterIP</code>, e <code translate="no">EXTERNAL-IP</code> mostra <code translate="no">&lt;none&gt;</code>. Kubernetes non gli ha assegnato un indirizzo IP esterno.</p>
<p>A questo punto, Milvus era <code translate="no">Healthy</code>, e avevo controllato il posizionamento dei pod, i PVC di etcd e come il Service era esposto.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Passaggio 7. Connettiti a Milvus dal tuo computer<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>È il momento di vedere se riuscivo davvero a connettermi dal mio computer.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Configura il port forwarding</h3><p>Con <code translate="no">kubectl port-forward</code>, potevo lasciare il Service come <code translate="no">ClusterIP</code> e connettermi comunque a Milvus localmente.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Lascia quel terminale aperto ed esegui i comandi successivi in un secondo terminale. Non avevo abilitato l'autenticazione di Milvus in questo ambiente di test. Ho usato la REST API e l'SDK Python per chiedere a Milvus l'elenco delle collection.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Testa la connessione con la REST API</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>Un <code translate="no">code</code> pari a <code translate="no">0</code> significa che la richiesta è riuscita. Avevo appena distribuito Milvus, quindi il database era vuoto. Ecco perché <code translate="no">data</code> è tornato come un array vuoto.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Testa la connessione con PyMilvus</h3><p>Otteniamo la stessa lista con l'SDK Python.</p>
<blockquote>
<p>Per precauzione, controllerei le vulnerabilità note e fisserei una versione stabile specifica con almeno due settimane di utilizzo senza problemi.</p>
</blockquote>
<p><strong>Nota dell'editore.</strong> L'<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">avviso di sicurezza PyMilvus</a> riguarda l'SDK Python. Il server Milvus v3.0.6 usato qui non era interessato. Per evitare PyMilvus 3.0.6, il comando di installazione in questa edizione inglese fissa PyMilvus 3.0.7 come raccomandato nell'avviso.</p>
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
<p>Ho ottenuto <code translate="no">[]</code>, proprio come con la REST API. Il mio computer poteva comunicare con Milvus su GKE!</p>
<p>Quando hai finito, torna al primo terminale e premi <code translate="no">Ctrl+C</code> per interrompere il port forwarding.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Dove mi sono bloccato<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Ho abilitato Workload Identity ma non riuscivo comunque ad accedere a GCS</h3><p>Abilitare Workload Identity sul cluster GKE era solo il primo passo. Ecco tutto quello che ho dovuto controllare.</p>
<ul>
<li><p>Il workload pool sul cluster GKE</p></li>
<li><p>Il server di metadati GKE su ogni node pool</p></li>
<li><p>L'annotazione sull'account di servizio Kubernetes</p></li>
<li><p>Il binding IAM sull'account di servizio Google</p></li>
<li><p>La policy IAM sul bucket GCS</p></li>
</ul>
<p>È particolarmente facile trascurare un node pool aggiunto successivamente.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Prima di distribuire Milvus, ho eseguito un Kubernetes Job con lo stesso account di servizio che avrebbero usato i pod di Milvus. Ho provato a eseguire queste cinque operazioni.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Operazione</th><th>Permesso da verificare</th></tr>
</thead>
<tbody>
<tr><td>Ottieni metadati del bucket</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Crea un oggetto</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Elenca oggetti</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Leggi un oggetto</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Elimina un oggetto</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Testare prima queste operazioni ha reso molto più semplice capire se dovevo guardare la configurazione di Milvus o le impostazioni IAM.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Il mio container di test non riusciva a trovare Python</h3><p>Ho usato un'immagine container di Google Cloud CLI per testare l'accesso a GCS e mi sono imbattuto direttamente in questo errore.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ho pensato che se Google Cloud CLI funzionava, sicuramente avrei potuto eseguire <code translate="no">python3</code>. L'immagine includeva Python. Semplicemente la sua directory non era nel <code translate="no">PATH</code>.</p>
<p>Sono riuscito finalmente a far funzionare Python, solo per essere accolto da questo.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>L'ho risolto impostando <code translate="no">SSL_CERT_FILE</code> sul percorso del bundle di certificati CA all'interno del container.</p>
<p>E così è andato in fumo il controllo rapido della connessione. Non avevo ancora nemmeno avviato Milvus!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Pulizia<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando hai finito di testare, ricordati di eliminare le risorse che hai creato.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Avevo inserito queste due impostazioni nel YAML per proteggermi dall'eliminazione accidentale dei dati.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ciò significa che le risorse etcd e le PVC rimangono anche dopo aver eliminato la CR di Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Per rimuovere l'intero ambiente di test, controlla le risorse etcd gestite dall'Operator, insieme ai dischi persistenti, al bucket GCS, alle impostazioni IAM e ai nodi GKE. Tieni d'occhio in particolare quei dischi. Ti verranno comunque addebitati anche quando sono inattivi.</p><h2 id="What-I-Learned" class="common-anchor-header">Cosa ho imparato<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ripensando alle domande che avevo quando ho iniziato, ecco come sono finito per eseguire Milvus 3.0 su GKE.</p>
<table>
<thead>
<tr><th>Cosa volevo fare</th><th>Cosa ho usato</th></tr>
</thead>
<tbody>
<tr><td>Rendere il cluster più facile da gestire su Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Lasciare la gestione dell'object storage a Google Cloud</td><td>GCS</td></tr>
<tr><td>Evitare di eseguire Kafka o Pulsar</td><td>Woodpecker integrato</td></tr>
<tr><td>Evitare di gestire chiavi di lunga durata</td><td>Workload Identity</td></tr>
<tr><td>Scalare la ricerca in modo indipendente</td><td>Un node pool dedicato per i QueryNode</td></tr>
<tr><td>Prepararsi a caricare una collection con due repliche</td><td>Due QueryNode e due StreamingNode</td></tr>
<tr><td>Mantenere il Service fuori da internet pubblico</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p> Sono partito pensando che eseguire un database vettoriale distribuito su Kubernetes sarebbe stato complicato.</p>
<p>Una volta provato, Milvus Operator si è occupato della gestione dei componenti, e l'uso di GCS e Woodpecker mi ha lasciato molta meno infrastruttura da gestire.</p>
<p>Prima di eseguire tutto questo in produzione, vorrei comunque affrontare backup, monitoraggio, autenticazione, controlli di accesso alla rete, ridondanza per ogni componente e test di carico.</p>
<p>Ma per un primo tentativo di hosting di Milvus da solo, è stato molto più facile di quanto mi aspettassi.</p>
<p>Se stai cercando di eseguire un database vettoriale su GKE o stai pensando di ospitare Milvus da solo, spero che questo sia d'aiuto!</p>
<h2 id="References" class="common-anchor-header">Riferimenti<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Documentazione di Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator su GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Installare un cluster Milvus con Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Configurare l'object storage con Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Federazione dell'identità dei carichi di lavoro per GKE</a></p></li>
</ul>
