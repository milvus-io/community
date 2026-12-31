---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Wie ich Milvus 3.0 auf GKE mit Milvus Operator und GCS bereitgestellt habe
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
  Ich habe GCS und den eingebetteten Woodpecker verwendet, um Milvus auf GKE
  bereitzustellen, ohne MinIO, Kafka oder Pulsar auszuführen.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Ursprünglich auf Japanisch veröffentlicht von <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero auf Qiita</a> im Rahmen des <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus-Adventskalender 2026</a>.</em></p>
<p>Als ich Vektorsuche einrichten musste, beschloss ich, Milvus selbst auf Google Kubernetes Engine (GKE) zu hosten.</p>
<p>Mit Docker Compose konnte ich Milvus in kürzester Zeit lokal zum Laufen bringen. Aber sobald ich darüber nachdachte, einen Cluster auf Kubernetes bereitzustellen, hatte ich ein paar Fragen.</p>
<ul>
<li><p>Müsste ich MinIO selbst betreiben?</p></li>
<li><p>Würde ich auch Kafka oder Pulsar benötigen?</p></li>
<li><p>Könnte ich einfach Google Cloud Storage (GCS) verwenden?</p></li>
</ul>
<p>Ich wollte auch keine JSON-Schlüssel für Dienstkonten verwalten müssen. Und ehrlich gesagt klang es nach einer Menge Arbeit, eine Datenbank auf Kubernetes zu betreiben.</p>
<p>Die meisten Anwendungen, mit denen ich arbeite, sind zustandslos. Ich wollte die Liste der Dinge, die ich verwalten müsste, so kurz wie möglich halten.</p>
<p>Ich habe <strong>Milvus Operator</strong> verwendet, um den Cluster zu verwalten, und <strong>Workload Identity</strong>, um ihm Zugriff auf <strong>GCS</strong> zu gewähren. Durch die Verwendung von GCS für die Speicherung und von <strong>Woodpecker</strong> für das Write-Ahead-Log musste ich MinIO, Kafka oder Pulsar nicht betreiben. Ich zeige Ihnen, wie ich sie auf GKE zusammengesetzt habe, welche Stolpersteine es gab und wie ich die Verbindung von meinem Computer aus sowohl mit der REST-API als auch mit dem Python-SDK geprüft habe.</p>
<h2 id="What-I-Built" class="common-anchor-header">Was ich gebaut habe<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>So sah mein Cluster aus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>Das Diagramm vereinfacht den Suchpfad. Ein StreamingNode arbeitet nicht immer mit demselben QueryNode zusammen.</span>
  </span>
</p><table>
<thead>
<tr><th>Komponente</th><th>Mein Setup</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Deployment-Verwaltung</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Objektspeicher</td><td>Google Cloud Storage</td></tr>
<tr><td>Write-Ahead-Log (WAL)</td><td>Woodpecker im eingebetteten Modus</td></tr>
<tr><td>Metadaten</td><td>3 etcd-Mitglieder</td></tr>
<tr><td>GCS-Authentifizierung</td><td>Workload Identity</td></tr>
<tr><td>Service-Typ</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Ich habe Milvus und Milvus Operator auf die Versionen festgelegt, die ich getestet habe. Wenn Sie sich fragen, warum ich sowohl zwei StreamingNodes als auch zwei QueryNodes betrieben habe: Dazu komme ich in <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>Schritt 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Warum ich dieses Setup gewählt habe<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Verwaltung des Deployments mit Milvus Operator</h3><p>Ein Milvus-Cluster besteht aus einer ganzen Reihe beweglicher Teile. Dreht sich Ihnen bei dem Gedanken, all diese Deployments, Services und StatefulSets selbst zu verwalten, ein wenig der Kopf? Mir ging es so.</p>
<p>Genau hier kommt <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a> ins Spiel. Sobald Sie ihn installiert haben, können Sie eine benutzerdefinierte Kubernetes-Ressource (CR) wie die folgende definieren.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Der Operator liest die CR und erstellt und verwaltet anschließend die Kubernetes-Ressourcen, die Milvus benötigt. Wenn Sie bereits mit Kubernetes arbeiten, kommt Ihnen das ziemlich vertraut vor.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">GCS statt MinIO verwenden</h3><p>Da ich bereits in Google Cloud arbeitete, wollte ich GCS für den Objektspeicher nutzen. Milvus unterstützt externen Objektspeicher, also konnte ich es direkt auf einen GCS-Bucket ausrichten. Das ersparte mir, MinIO im Cluster einzurichten und den verbleibenden Speicherplatz im Auge zu behalten.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Kafka und Pulsar mit Woodpecker überspringen</h3><p>Das war mein Lieblingsteil des gesamten Aufbaus.</p><p>Milvus verwendet ein Write-Ahead-Log (WAL), um Daten dauerhaft zu speichern und nach Ausfällen wiederherzustellen. Verteilte Bereitstellungen haben traditionell Kafka oder Pulsar für das WAL verwendet.</p>
<p>Ich habe mich für <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a> entschieden, ein cloud-natives WAL-System. Im eingebetteten Modus läuft Woodpecker im StreamingNode und schreibt das Log in den Objektspeicher. Das bedeutete, dass ich auch GCS für das WAL verwenden konnte.</p>
<p>Das ist, was mir übrig blieb.</p>
<table>
<thead>
<tr><th>Komponente</th><th>Musste ich sie im Cluster betreiben?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Ja</td></tr>
<tr><td>etcd</td><td>Ja</td></tr>
<tr><td>MinIO</td><td>Nein</td></tr>
<tr><td>Kafka</td><td>Nein</td></tr>
<tr><td>Pulsar</td><td>Nein</td></tr>
<tr><td>Ein separater Woodpecker-Server</td><td>Nein</td></tr>
</tbody>
</table>
<p>Das war eine Liste, mit der ich leben konnte.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Schritt 0. Überprüfe deinen GKE-Cluster<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Ich habe mit einem bestehenden GKE-Standardcluster angefangen. Folgendes brauchst du, um mitzumachen.</p>
<ul>
<li><p>Ein Google Cloud-Projekt zum Testen mit aktivierter IAM Service Account Credentials API</p></li>
<li><p>Einen GKE-Standardcluster mit aktivierter Workload Identity Federation für GKE</p></li>
<li><p>Die StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>Die <code translate="no">gcloud</code>-CLI, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">das GKE-Authentifizierungs-Plugin</a> (<code translate="no">gke-gcloud-auth-plugin</code>) und <code translate="no">kubectl</code></p></li>
<li><p>Die Berechtigung, Identity and Access Management (IAM) zu konfigurieren und benutzerdefinierte Ressourcendefinitionen (CRDs) zu installieren</p></li>
</ul>
<p>Hier sind die Knotenpools, die ich verwendet habe. Die Knotenanzahlen sind Gesamtzahlen für jeden Pool über alle Zonen hinweg.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Knotenpool</th><th>Maschinentyp</th><th>Knoten</th><th>Komponenten</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div>
<p>QueryNodes verarbeiten Suchanfragen. Ich habe ihnen einen eigenen Knotenpool gegeben, um sie bei wachsendem Suchverkehr unabhängig skalieren zu können. Beide StreamingNode-Pods kamen in den <code translate="no">default-pool</code>. Ich habe Pod-Anti-Affinität verwendet, um sie auf getrennten Kubernetes-Knoten zu halten.</p>
<p>Wenn du das nur ausprobieren möchtest, reicht ein einzelner Knotenpool mit genügend CPU und Arbeitsspeicher. Passe die <code translate="no">nodeSelector</code>-Einstellungen im YAML in <a href="#Step-4-Configure-the-Milvus-Cluster">Schritt 4</a> an deine Umgebung an. Du benötigst weiterhin <strong>mindestens drei geeignete Kubernetes-Knoten</strong>, wenn du jeden der drei etcd-Pods wie ich auf einem eigenen Knoten platzieren möchtest.</p>
<blockquote>
<p><strong>Ein Hinweis zu den Kosten.</strong> Dies ist eine Testumgebung. GKE-Knoten, Persistent Disk und GCS verursachen Kosten. Ich empfehle die Verwendung eines separaten Testprojekts.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Umgebungsvariablen setzen</h3>
<p>Aktualisiere diese Werte für deine Umgebung.</p>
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
<p>Wenn du einen zonalen Cluster verwendest, setze <code translate="no">LOCATION</code> auf den Namen der Zone.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Verbinde dich mit GKE und überprüfe den aktuellen Kontext, die Knotenpools, Zonen und die StorageClass.</p>
<pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Wenn Sie mit mehreren Kubernetes-Clustern arbeiten, nehmen Sie sich einen Augenblick Zeit, um zu prüfen, mit welchem Sie verbunden sind. Wenn Sie feststellen, dass Sie den falschen ausgewählt haben, <em>nachdem</em> Sie eine Datenbank bereitgestellt haben, ist das kein Vergnügen.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Schritt 1. Milvus Operator installieren<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ich habe <code translate="no">kubectl apply</code> mit dem Manifest aus dem Milvus-Operator-Projekt verwendet. Sie müssen die Helm-CLI nicht lokal installieren. Das Release-Tag in der URL legt den Operator auf die von mir getestete Version fest.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Warten Sie, bis der Operator gestartet ist, und prüfen Sie dann, ob Kubernetes die Milvus-Ressourcen registriert hat.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Sie sollten etwa Folgendes sehen.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Ich habe die <code>Milvus</code>-Ressource unter <code>milvus.io/v1beta1</code> verwendet. Die vollständigen Installationsanweisungen finden Sie im <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus-Operator-Bereitstellungsanleitung</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Schritt 2. Einen GCS-Bucket für Milvus erstellen<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Erstellen Sie einen dedizierten Bucket für Milvus in derselben Region wie Ihr GKE-Cluster.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Ich habe den folgenden Pfad für Milvus-Daten verwendet.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Schritt 3. Milvus Zugriff auf GCS mit Workload Identity gewähren<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jetzt benötigen die Milvus-Pods eine Möglichkeit, sich bei GCS zu authentifizieren. Ich hätte einen JSON-Schlüssel für ein Dienstkonto generieren und in einem Kubernetes-Secret speichern können. Ich wollte die Verwaltung eines langlebigen Schlüssels vermeiden, also habe ich Workload Identity verwendet.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Der Milvus-Pod verwendet ein Kubernetes-Dienstkonto, das mit einem Google-Dienstkonto verknüpft ist. IAM steuert, was dieses Google-Dienstkonto im Bucket tun kann.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Prüfen Sie, ob Workload Identity aktiviert ist</h3><p>Beginnen Sie mit dem Cluster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Wenn Workload Identity aktiviert ist, sollten Sie einen Workload-Pool-Namen wie diesen sehen.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Überprüfen Sie nun die Knoten.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Suchen Sie auf den Knoten, auf denen Sie Milvus ausführen möchten, nach <code translate="no">true</code>.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Erstellen Sie ein Google-Dienstkonto</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Gewähren Sie Zugriff auf den Bucket</h3><p>Erlauben Sie dem Google-Dienstkonto (GSA) zunächst, Bucket-Metadaten zu lesen und Objekte aufzulisten.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Als Nächstes erteilen Sie ihm Lese- und Schreibzugriff auf Objekte unter <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Hier gibt es ein Detail, das Sie beachten sollten. GCS gewährt <code translate="no">storage.objects.list</code> auf Bucket-Ebene. Selbst mit der obigen Präfixbedingung kann das Konto Objektnamen und die Metadaten sehen, die beim Auflisten von Objekten <strong>im gesamten Bucket</strong> zurückgegeben werden. Deshalb habe ich einen dedizierten Bucket für Milvus verwendet.</p>
<p>Einzelheiten finden Sie unter <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">IAM-Bedingungen in Cloud Storage</a>.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Erstellen Sie ein Kubernetes-Dienstkonto</h3><p>Erstellen Sie den Namespace und das Kubernetes-Dienstkonto (KSA), das die Milvus-Pods verwenden werden.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Verknüpfen Sie die beiden Dienstkonten</h3><p>Ermöglichen Sie dem KSA, als GSA zu handeln.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Fügen Sie dann die Anmerkung zum KSA hinzu.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Das hat die Authentifizierung übernommen. Ich musste weder einen JSON-Schlüssel, noch einen Zugriffsschlüssel oder einen geheimen Schlüssel erstellen.</p>
<p>Wenn Sie weiterhin nicht auf GCS zugreifen können, finden Sie weitere Informationen unter <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>„Wo ich hängen geblieben bin“</strong></a> weiter unten. Google dokumentiert die Einrichtung außerdem unter <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation für GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Schritt 4: Den Milvus-Cluster konfigurieren<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Endlich ist es Zeit, Milvus zu konfigurieren!</p>
<p>Speichern Sie das Folgende als <code translate="no">milvus.yaml</code>. Wenn Sie <code translate="no">NAMESPACE</code> oder <code translate="no">KSA_NAME</code> in <a href="#Set-the-Environment-Variables">Schritt 0</a> geändert haben, aktualisieren Sie hier entsprechend <code translate="no">metadata.namespace</code> oder <code translate="no">spec.components.serviceAccountName</code>. Wenn Ihre Node-Pools andere Namen haben, aktualisieren Sie alle drei <code translate="no">nodeSelector</code>-Einträge, einschließlich des für etcd. Der <code translate="no">sed</code>-Befehl in <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">Schritt 5</a> ersetzt nur den Bucket-Namen.</p>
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
<p>Das ist einiges an YAML! Schauen wir uns fünf Teile davon genauer an.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Warum steht in der Konfiguration MinIO, wenn ich GCS verwende?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>Als ich das zum ersten Mal sah, dachte ich: „Moment, brauche ich am Ende doch MinIO?“</p>
<p>Milvus verwendet den Bereich <code translate="no">minio</code>, um die Verbindung zum Objektspeicher zu konfigurieren. Etwas weiter oben in der Datei habe ich dem Operator mitgeteilt, externen Speicher zu verwenden.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Mit <code translate="no">external: true</code> stellt der Operator MinIO nicht im Cluster bereit. Der Endpunkt hier ist die S3-kompatible Schnittstelle für GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Wie Woodpecker denselben Bucket teilt</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Da ist wieder <code translate="no">minio</code>! Das sagt dem eingebetteten Woodpecker, denselben Objektspeicher wie Milvus zu verwenden. In meinem Fall geht auch das WAL nach GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Warum ich die drei etcd-Pods auf getrennte Knoten verteilt habe</h3><p>etcd speichert die Metadaten des Clusters. Deshalb wollte ich sicherstellen, dass alle drei Mitglieder auf verschiedenen Kubernetes-Knoten laufen. Dafür habe ich harte Pod-Anti-Affinität verwendet.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>Außerdem habe ich jedem Mitglied mit der StorageClass <code translate="no">premium-rwo</code> eine eigene persistente Festplatte zugewiesen.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Warum QueryNode einen eigenen Knotenpool erhält</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Mit den QueryNodes in einem eigenen Pool kann ich ihnen mehr Ressourcen geben, wenn der Suchverkehr wächst, ohne die anderen Komponenten hochskalieren zu müssen.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Warum ich auch zwei StreamingNode-Pods betrieben habe</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Das war der Teil, den ich zunächst übersehen habe. Ich hatte geplant, zwei QueryNodes für die Suche einzusetzen. Ein StreamingNode sollte doch wohl reichen, oder?</p>
<p>Es stellte sich heraus, dass in meiner Milvus-v3.0.6-Umgebung auch StreamingNodes an der Suche teilnehmen. Ich habe mich in den <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">QueryCoord-Code</a> vertieft und festgestellt, dass er beim Zuweisen von Replikaten auch prüft, wie viele StreamingNodes verfügbar sind.</p>
<p><strong>Um in dieser Umgebung eine Collection mit zwei Replikaten zu laden, brauche ich mindestens zwei QueryNodes und zwei StreamingNodes.</strong> Die <code translate="no">replicas</code>-Felder in meinem YAML legen die Anzahl der Pods für jede Komponente fest. Die Replikatanzahl für die Collection setzen Sie separat.</p>
<p>Jeder StreamingNode-Pod fordert <code translate="no">500m</code> CPU und <code translate="no">2Gi</code> Arbeitsspeicher an. Das ergibt insgesamt einen CPU-Kern und <code translate="no">4Gi</code> Speicher. Wegen der Anti-Affinitätsregel brauchte ich zwei verschiedene Knoten im <code translate="no">default-pool</code>, die jeweils genügend Platz für einen Pod haben.</p>
<p>Weitere Informationen zur Funktionsweise der Suche finden Sie unter <a href="https://milvus.io/docs/data_processing.md">Datenverarbeitung in Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Schritt 5. Den Cluster bereitstellen und seine Gesundheit prüfen<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prüfen Sie zuerst das YAML mit einem serverseitigen Dry-Run.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Für eine neue Milvus-Ressource sieht ein erfolgreicher Trockenlauf so aus. Er zeigt dir, dass der API-Server das Manifest akzeptiert hat. Die Pods wurden noch nicht eingeplant.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ich habe für die erste Bereitstellung <code translate="no">kubectl create</code> verwendet. Wenn bereits eine Milvus-Ressource mit demselben Namen existiert, bricht der Befehl mit einem Fehler ab und lässt sie unverändert. Ich habe <code translate="no">--save-config</code> eingefügt, damit ich für spätere Änderungen <code translate="no">kubectl apply</code> verwenden kann.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Jetzt übernimmt der Operator. Beobachten wir, wie die Pods hochkommen.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Nach kurzer Zeit sah ich Folgendes:</p>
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
<p>Zählt man Milvus und etcd zusammen, waren es zehn Pods, alle <code translate="no">Running</code>. Sobald alle zehn Pods in der Spalte <code translate="no">READY</code> <code translate="no">1/1</code> anzeigen, drücke <code translate="no">Ctrl+C</code>, um die Beobachtung zu beenden.</p>
<table>
<thead>
<tr><th>Komponente</th><th>Pods</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>Gesamt</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>Und sieh einer an! Weder MinIO, Kafka noch Pulsar tauchen in der Liste auf!</p>
<p>Als Nächstes prüfen wir den Status von Milvus selbst.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Wenn <code translate="no">STATUS</code> den Wert <code translate="no">Healthy</code> anzeigt, hat der Cluster die Zustandsprüfung des Operators bestanden.</p>
<p>Jetzt prüfen wir die Persistent Volume Claims (PVCs).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>In meinem Cluster waren die drei etcd-Pods die einzigen, die Persistent Volumes verwendeten.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Schritt 6. Pod-Platzierung und Service-Exposition prüfen<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sind die Pods auf den Knoten gelandet, die ich im Sinn hatte?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Ich habe die Spalte <code translate="no">NODE</code> in der Pod-Liste mit der Knotenliste verglichen und drei Dinge geprüft.</p>
<ul>
<li><p>Die drei etcd-Pods liefen auf drei verschiedenen Knoten im <code translate="no">default-pool</code>.</p></li>
<li><p>Die zwei StreamingNode-Pods liefen auf zwei verschiedenen Knoten im <code translate="no">default-pool</code>.</p></li>
<li><p>Die zwei QueryNode-Pods liefen auf zwei verschiedenen Knoten im <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Ich musste Milvus nicht außerhalb des Clusters verfügbar machen, also habe ich den Service-Typ auf <code translate="no">ClusterIP</code> gesetzt.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>Der hier zu verwendende Service ist <code translate="no">demo-milvus</code>. Sein <code translate="no">TYPE</code> ist <code translate="no">ClusterIP</code>, und <code translate="no">EXTERNAL-IP</code> zeigt <code translate="no">&lt;none&gt;</code>. Kubernetes hat ihm keine externe IP-Adresse zugewiesen.</p>
<p>Zu diesem Zeitpunkt war Milvus <code translate="no">Healthy</code>, und ich hatte die Pod-Platzierung, die etcd-PVCs und die Art der Service-Exposition geprüft.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Schritt 7. Von Ihrem Computer aus mit Milvus verbinden<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Zeit zu prüfen, ob ich tatsächlich von meinem Computer aus eine Verbindung herstellen konnte.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Port-Weiterleitung einrichten<button data-href="#Set-Up-Port-Forwarding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Mit <code translate="no">kubectl port-forward</code> konnte ich den Service als <code translate="no">ClusterIP</code> belassen und mich dennoch lokal mit Milvus verbinden.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Lassen Sie dieses Terminal geöffnet und führen Sie die nächsten Befehle in einem zweiten Terminal aus. Ich hatte die Milvus-Authentifizierung in dieser Testumgebung nicht aktiviert. Ich habe die REST-API und das Python-SDK verwendet, um Milvus nach der Liste der Sammlungen zu fragen.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Die Verbindung mit der REST-API testen<button data-href="#Test-the-Connection-with-the-REST-API" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>Ein <code translate="no">code</code> von <code translate="no">0</code> bedeutet, dass die Anfrage erfolgreich war. Ich hatte Milvus gerade erst bereitgestellt, daher war die Datenbank leer. Deshalb kam <code translate="no">data</code> als leeres Array zurück.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Die Verbindung mit PyMilvus testen<button data-href="#Test-the-Connection-with-PyMilvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Lassen Sie uns dieselbe Liste mit dem Python-SDK abrufen.</p>
<blockquote>
<p>Als Vorsichtsmaßnahme würde ich nach bekannten Sicherheitslücken suchen und eine bestimmte stabile Version festlegen, die seit mindestens zwei Wochen problemlos läuft.</p>
</blockquote>
<p><strong>Hinweis der Redaktion.</strong> Der <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus-Sicherheitshinweis</a> betrifft das Python-SDK. Der hier verwendete Milvus-v3.0.6-Server war nicht betroffen. Um PyMilvus 3.0.6 zu vermeiden, legt der Installationsbefehl in dieser englischen Ausgabe PyMilvus 3.0.7 fest, wie im Sicherheitshinweis empfohlen.</p>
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
<p>Ich erhielt <code translate="no">[]</code>, genau wie bei der REST-API. Mein Computer konnte mit Milvus auf GKE kommunizieren!</p>
<p>Wenn Sie fertig sind, gehen Sie zurück zum ersten Terminal und drücken Sie <code translate="no">Ctrl+C</code>, um die Port-Weiterleitung zu beenden.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Wo ich nicht weiterkam<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Ich habe Workload Identity aktiviert, konnte aber trotzdem nicht auf GCS zugreifen</h3><p>Die Aktivierung von Workload Identity auf dem GKE-Cluster war nur der erste Schritt. Hier ist alles, was ich überprüfen musste.</p>
<ul>
<li><p>Der Workload-Pool auf dem GKE-Cluster</p></li>
<li><p>Der GKE-Metadatenserver auf jedem Node-Pool</p></li>
<li><p>Die Annotation auf dem Kubernetes-Dienstkonto</p></li>
<li><p>Die IAM-Bindung auf dem Google-Dienstkonto</p></li>
<li><p>Die IAM-Richtlinie auf dem GCS-Bucket</p></li>
</ul>
<p>Besonders leicht übersieht man einen Node-Pool, den man später hinzugefügt hat.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Bevor ich Milvus bereitgestellt habe, habe ich einen Kubernetes-Job mit demselben Dienstkonto ausgeführt, das auch die Milvus-Pods verwenden würden. Ich habe ihn diese fünf Operationen ausführen lassen.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Operation</th><th>Zu prüfende Berechtigung</th></tr>
</thead>
<tbody>
<tr><td>Bucket-Metadaten abrufen</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Ein Objekt erstellen</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Objekte auflisten</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Ein Objekt lesen</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Ein Objekt löschen</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Indem ich diese zuerst getestet habe, konnte ich viel leichter feststellen, ob ich meine Milvus-Konfiguration oder meine IAM-Einstellungen untersuchen musste.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Mein Testcontainer konnte Python nicht finden</h3><p>Ich habe ein Google-Cloud-CLI-Container-Image verwendet, um den Zugriff auf GCS zu testen, und bin direkt auf diesen Fehler gestoßen.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ich dachte mir: Wenn die Google Cloud CLI funktioniert, kann ich doch sicher auch <code translate="no">python3</code> ausführen. Das Image enthielt zwar Python. Sein Verzeichnis war nur nicht im <code translate="no">PATH</code>.</p>
<p>Ich habe Python schließlich zum Laufen gebracht, nur um von diesem Fehler begrüßt zu werden.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Ich habe es behoben, indem ich <code translate="no">SSL_CERT_FILE</code> auf den Pfad des CA-Zertifikatbündels im Container gesetzt habe.</p>
<p>So viel zum schnellen Verbindungstest. Ich hatte noch nicht einmal Milvus gestartet!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Aufräumen<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn du mit dem Testen fertig bist, denke daran, die von dir erstellten Ressourcen zu löschen.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Ich hatte diese beiden Einstellungen in das YAML eingefügt, um ein versehentliches Löschen von Daten zu verhindern.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Das bedeutet, dass die etcd-Ressourcen und PVCs auch nach dem Löschen der Milvus-CR erhalten bleiben.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Um die gesamte Testumgebung zu entfernen, überprüfe die etcd-Ressourcen, die der Operator verwaltet hat, zusammen mit den persistenten Festplatten, dem GCS-Bucket, den IAM-Einstellungen und den GKE-Knoten. Behalte besonders diese Festplatten im Auge. Sie werden weiterhin abgerechnet, auch wenn sie ungenutzt herumliegen.</p><h2 id="What-I-Learned" class="common-anchor-header">Was ich gelernt habe<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn ich auf die Fragen zurückblicke, die ich am Anfang hatte, so habe ich Milvus 3.0 auf GKE letztendlich wie folgt betrieben.</p>
<table>
<thead>
<tr><th>Was ich tun wollte</th><th>Was ich verwendet habe</th></tr>
</thead>
<tbody>
<tr><td>Den Cluster auf Kubernetes einfacher verwalten</td><td>Milvus Operator</td></tr>
<tr><td>Die Verwaltung des Objektspeichers Google Cloud überlassen</td><td>GCS</td></tr>
<tr><td>Kafka oder Pulsar nicht betreiben müssen</td><td>Embedded Woodpecker</td></tr>
<tr><td>Langfristige Schlüssel nicht verwalten müssen</td><td>Workload Identity</td></tr>
<tr><td>Die Suche unabhängig skalieren</td><td>Einen dedizierten Node-Pool für QueryNodes</td></tr>
<tr><td>Vorbereiten, eine Collection mit zwei Replikaten zu laden</td><td>Zwei QueryNodes und zwei StreamingNodes</td></tr>
<tr><td>Den Service vom öffentlichen Internet fernhalten</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Ich bin mit der Annahme an die Sache herangegangen, dass der Betrieb einer verteilten Vektordatenbank auf Kubernetes eine echte Herausforderung sein würde.</p>
<p>Als ich es dann ausprobiert habe, hat der Milvus Operator die Verwaltung der Komponenten übernommen, und mit GCS und Woodpecker blieb mir deutlich weniger Infrastruktur, um die ich mich kümmern musste.</p>
<p>Bevor ich das in der Produktion einsetzen würde, müsste ich mich noch mit Backups, Monitoring, Authentifizierung, Netzwerkzugriffskontrollen, Redundanz für jede Komponente und Lasttests befassen.</p>
<p>Aber für einen ersten Versuch, Milvus selbst zu hosten, war es viel einfacher, als ich erwartet hatte.</p>
<p>Wenn du eine Vektordatenbank auf GKE betreiben möchtest oder darüber nachdenkst, Milvus selbst zu hosten, hoffe ich, dass dir das hilft!</p>
<h2 id="References" class="common-anchor-header">Referenzen<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Milvus-Dokumentation</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator auf GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Einen Milvus-Cluster mit dem Milvus Operator installieren</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Objektspeicher mit dem Milvus Operator konfigurieren</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation für GKE</a></p></li>
</ul>
