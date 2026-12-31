---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Comment j'ai déployé Milvus 3.0 sur GKE avec Milvus Operator et GCS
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
  J'ai utilisé GCS et Woodpecker embarqué pour déployer Milvus sur GKE sans
  exécuter MinIO, Kafka, ou Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Publié à l'origine en japonais par <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero sur Qiita</a> dans le cadre du <a href="https://qiita.com/advent-calendar/2026/milvus">Calendrier de l'Avent Milvus 2026</a>.</em></p>
<p>Lorsque j'ai eu besoin de mettre en place une recherche vectorielle, j'ai décidé d'essayer d'héberger moi-même Milvus sur Google Kubernetes Engine (GKE).</p>
<p>Avec Docker Compose, je pouvais faire tourner Milvus localement en un rien de temps. Mais dès que j'ai commencé à penser à déployer un cluster sur Kubernetes, j'ai eu quelques questions.</p>
<ul>
<li><p>Devrais-je exécuter MinIO moi-même ?</p></li>
<li><p>Aurais-je aussi besoin de Kafka ou de Pulsar ?</p></li>
<li><p>Pouvais-je simplement utiliser Google Cloud Storage (GCS) ?</p></li>
</ul>
<p>Je ne voulais vraiment pas non plus gérer les clés JSON des comptes de service. Et honnêtement, faire tourner une base de données sur Kubernetes semblait demander beaucoup de travail.</p>
<p>La plupart des applications avec lesquelles je travaille sont sans état. Je voulais garder la liste des choses à gérer aussi courte que possible.</p>
<p>J'ai utilisé <strong>Milvus Operator</strong> pour gérer le cluster et <strong>Workload Identity</strong> pour lui donner accès à <strong>GCS</strong>. Utiliser GCS pour le stockage et <strong>Woodpecker</strong> pour le journal de pré-écriture (write-ahead log) m'a permis de ne pas avoir à exécuter MinIO, Kafka ou Pulsar. Je vais vous expliquer comment je les ai assemblés sur GKE, ce qui m'a posé problème, et comment j'ai vérifié la connexion depuis mon ordinateur avec l'API REST et le SDK Python.</p>
<h2 id="What-I-Built" class="common-anchor-header">Ce que j'ai construit<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Voici à quoi ressemblait mon cluster.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>Le diagramme simplifie le chemin de recherche. Un StreamingNode ne travaille pas toujours avec le même QueryNode.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Composant</th><th>Ma configuration</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Gestion du déploiement</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Stockage d'objets</td><td>Google Cloud Storage</td></tr>
<tr><td>Journal de pré-écriture (WAL)</td><td>Woodpecker en mode embarqué</td></tr>
<tr><td>Métadonnées</td><td>3 membres etcd</td></tr>
<tr><td>Authentification GCS</td><td>Workload Identity</td></tr>
<tr><td>Type de service</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>J'ai épinglé Milvus et Milvus Operator aux versions que j'ai testées. Si vous vous demandez pourquoi j'ai exécuté deux StreamingNodes ainsi que deux QueryNodes, j'y reviendrai à l'<a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>étape 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Pourquoi j'ai choisi cette configuration<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Gérer le déploiement avec Milvus Operator</h3><p>Un cluster Milvus comporte pas mal de pièces mobiles. L'idée de gérer vous-même tous ces Deployments, Services et StatefulSets ne vous donne-t-elle pas un peu le vertige ? Moi si.</p>
<p>C'est là qu'intervient <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. Une fois que vous l'avez installé, vous pouvez définir une ressource personnalisée Kubernetes (CR) comme celle-ci.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>L'Operator lit la CR, puis crée et gère les ressources Kubernetes dont Milvus a besoin. Si vous travaillez déjà avec Kubernetes, cela devrait vous sembler assez familier.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Utiliser GCS au lieu de MinIO</h3><p>Comme j'étais déjà sur Google Cloud, je voulais utiliser GCS pour le stockage d'objets. Milvus prend en charge le stockage d'objets externe, je pouvais donc le pointer directement vers un bucket GCS. Cela m'a évité d'installer MinIO dans le cluster et de surveiller l'espace disque restant.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Éviter Kafka et Pulsar avec Woodpecker</h3><p>C'était ma partie préférée de toute la configuration.</p><p>Milvus utilise un journal d'écriture anticipée (WAL) pour garantir la durabilité des données et se remettre des pannes. Les déploiements distribués ont traditionnellement utilisé Kafka ou Pulsar pour le WAL.</p>
<p>J'ai choisi <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>, un système WAL natif du cloud. En mode intégré, Woodpecker s'exécute dans le StreamingNode et écrit le journal dans le stockage d'objets. Cela signifiait que je pouvais aussi utiliser GCS pour le WAL.</p>
<p>Voici ce que cela m'a laissé.</p>
<table>
<thead>
<tr><th>Composant</th><th>Ai-je dû l'exécuter dans le cluster ?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Oui</td></tr>
<tr><td>etcd</td><td>Oui</td></tr>
<tr><td>MinIO</td><td>Non</td></tr>
<tr><td>Kafka</td><td>Non</td></tr>
<tr><td>Pulsar</td><td>Non</td></tr>
<tr><td>Un serveur Woodpecker séparé</td><td>Non</td></tr>
</tbody>
</table>
<p>Voilà une liste avec laquelle je pouvais vivre.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Étape 0. Vérifier votre cluster GKE<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>J'ai commencé avec un cluster GKE Standard existant. Voici ce dont vous aurez besoin pour suivre.</p>
<ul>
<li><p>Un projet Google Cloud destiné aux tests avec l'API IAM Service Account Credentials activée</p></li>
<li><p>Un cluster GKE Standard avec Workload Identity Federation pour GKE activé</p></li>
<li><p>La StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>L'outil CLI <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">le plugin d'authentification GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>), et <code translate="no">kubectl</code></p></li>
<li><p>La permission de configurer Identity and Access Management (IAM) et d'installer les définitions de ressources personnalisées (CRDs)</p></li>
</ul>
<p>Voici les pools de nœuds que j'ai utilisés. Le nombre de nœuds est le total pour chaque pool dans toutes les zones.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Pool de nœuds</th><th>Type de machine</th><th>Nœuds</th><th>Composants</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div>
<p>Les QueryNodes traitent les requêtes de recherche. Je leur ai attribué leur propre pool de nœuds afin de pouvoir les dimensionner indépendamment à mesure que le trafic de recherche augmentait. Les deux pods StreamingNode sont allés dans <code translate="no">default-pool</code>. J'ai utilisé l'anti-affinité de pods pour les maintenir sur des nœuds Kubernetes séparés.</p>
<p>Si vous voulez simplement essayer, un seul pool de nœuds avec suffisamment de CPU et de mémoire suffira. Ajustez les paramètres <code translate="no">nodeSelector</code> dans le YAML à l'<a href="#Step-4-Configure-the-Milvus-Cluster">étape 4</a> pour correspondre à votre environnement. Vous aurez toujours besoin d'<strong>au moins trois nœuds Kubernetes éligibles</strong> si vous voulez placer chacun des trois pods etcd sur un nœud séparé, comme je l'ai fait.</p>
<blockquote>
<p><strong>Une note sur les coûts.</strong> Il s'agit d'une configuration de test. Les nœuds GKE, le Persistent Disk et GCS engendrent tous des frais. Je recommande d'utiliser un projet de test dédié.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Définir les variables d'environnement</h3><p>Mettez à jour ces valeurs pour votre environnement.</p>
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
<p>Si vous utilisez un cluster zonal, définissez <code translate="no">LOCATION</code> sur le nom de la zone.</p>
<p>Connectez-vous à GKE et vérifiez le contexte actuel, les pools de nœuds, les zones et la StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Si vous travaillez avec plusieurs clusters Kubernetes, prenez un instant pour vérifier à quel cluster vous êtes connecté. Découvrir que vous avez choisi le mauvais <em>après</em> avoir déployé une base de données n'est pas agréable.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Étape 1. Installer l'opérateur Milvus<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>J'ai utilisé <code translate="no">kubectl apply</code> avec le manifeste du projet Milvus Operator. Vous n'aurez pas besoin d'installer la CLI Helm localement. Le tag de version dans l'URL fixe l'opérateur à la version que j'ai testée.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Attendez que l'opérateur démarre, puis vérifiez que Kubernetes a enregistré les ressources Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Vous devriez voir quelque chose comme ceci.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>J'ai utilisé la ressource <code translate="no">Milvus</code> sous <code translate="no">milvus.io/v1beta1</code>. Vous pouvez trouver les instructions d'installation complètes dans le <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">guide de déploiement de Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Étape 2. Créer un bucket GCS pour Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Créez un bucket dédié pour Milvus dans la même région que votre cluster GKE.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>J'ai utilisé le chemin suivant pour les données Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Étape 3. Accorder à Milvus l'accès à GCS avec Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Maintenant, les pods Milvus ont besoin d'un moyen de s'authentifier auprès de GCS. J'aurais pu générer une clé JSON pour un compte de service et la stocker dans un Secret Kubernetes. Je voulais éviter de gérer une clé à longue durée de vie, j'ai donc utilisé Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Le pod Milvus utilise un compte de service Kubernetes lié à un compte de service Google. IAM contrôle ce que ce compte de service Google peut faire dans le bucket.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Vérifier que Workload Identity est activé</h3><p>Commencez par le cluster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Si Workload Identity est activé, vous devriez voir un nom de pool de workloads comme celui-ci.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Maintenant, vérifiez les nœuds.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Cherchez <code translate="no">true</code> sur les nœuds où vous prévoyez d'exécuter Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Créer un compte de service Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Accorder l'accès au bucket</h3><p>Tout d'abord, autorisez le compte de service Google (GSA) à lire les métadonnées du bucket et à lister les objets.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Ensuite, accordez-lui un accès en lecture et en écriture aux objets sous <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Il y a un détail à surveiller ici. GCS accorde <code translate="no">storage.objects.list</code> au niveau du bucket. Même avec la condition de préfixe ci-dessus, le compte peut voir les noms d'objets et les métadonnées renvoyées lors de la liste des objets <strong>dans l'ensemble du bucket</strong>. C'est pourquoi j'ai utilisé un bucket dédié pour Milvus.</p>
<p>Voir <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Conditions IAM dans Cloud Storage</a> pour plus de détails.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Créer un compte de service Kubernetes</h3><p>Créez le namespace et le compte de service Kubernetes (KSA) que les pods Milvus utiliseront.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Lier les deux comptes de service</h3><p>Autorisez le KSA à agir en tant que GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Ensuite, ajoutez l’annotation au KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Cela a réglé l’authentification. Je n’ai pas eu à créer de clé JSON, de clé d’accès ni de clé secrète.</p>
<p>Si vous ne pouvez toujours pas accéder à GCS, consultez <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>« Là où j’ai bloqué »</strong></a> ci-dessous. Google documente également la configuration dans <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Fédération d’identité de charge de travail pour GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Étape 4. Configurer le cluster Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Enfin, il est temps de configurer Milvus !</p>
<p>Enregistrez ce qui suit sous <code translate="no">milvus.yaml</code>. Si vous avez modifié <code translate="no">NAMESPACE</code> ou <code translate="no">KSA_NAME</code> à l’<a href="#Set-the-Environment-Variables">étape 0</a>, mettez à jour <code translate="no">metadata.namespace</code> ou <code translate="no">spec.components.serviceAccountName</code> ici pour qu’ils correspondent. Si vos pools de nœuds portent des noms différents, mettez à jour les trois entrées <code translate="no">nodeSelector</code>, y compris celle d’etcd. La commande <code translate="no">sed</code> de l’<a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">étape 5</a> ne remplace que le nom du bucket.</p>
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
<p>C’est pas mal de YAML ! Examinons de plus près cinq de ses parties.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Pourquoi la configuration indique MinIO alors que j’utilise GCS ?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>La première fois que j'ai vu cela, je me suis dit : « Attends, ai-je vraiment besoin de MinIO ? »</p>
<p>Milvus utilise la section <code translate="no">minio</code> pour configurer sa connexion au stockage d'objets. Un peu plus haut dans le fichier, j'ai indiqué à l'Operator d'utiliser un stockage externe.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Avec <code translate="no">external: true</code>, l'Operator ne déploie pas MinIO dans le cluster. L'endpoint ici est l'interface compatible S3 pour GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Comment Woodpecker partage le même bucket</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Encore <code translate="no">minio</code> ! Ceci indique à Woodpecker intégré d'utiliser le même stockage d'objets que Milvus. Dans mon cas, le WAL va aussi dans GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Pourquoi j'ai placé les trois pods etcd sur des nœuds séparés</h3><p>etcd contient les métadonnées du cluster, donc je voulais m'assurer que les trois membres s'exécutent sur des nœuds Kubernetes différents. J'ai utilisé une anti-affinité de pod stricte pour cela.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>J'ai également attribué à chaque membre son propre disque persistant en utilisant la StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Pourquoi QueryNode dispose de son propre pool de nœuds</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Avec les QueryNodes dans leur propre pool, je peux leur donner plus de ressources à mesure que le trafic de recherche augmente, sans avoir à mettre à l'échelle les autres composants.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Pourquoi j'ai aussi exécuté deux pods StreamingNode</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>C'est la partie que j'ai manquée au début. J'avais prévu deux QueryNodes pour gérer les recherches. Un StreamingNode devrait suffire, non ?</p>
<p>Il s'avère que dans ma configuration Milvus v3.0.6, les StreamingNodes participent aussi aux recherches. J'ai fouillé dans le <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">code de QueryCoord</a> et j'ai découvert qu'il vérifie également combien de StreamingNodes sont disponibles lorsqu'il assigne les répliques.</p>
<p><strong>Pour charger une collection avec deux répliques dans cette configuration, j'aurais besoin d'au moins deux QueryNodes et deux StreamingNodes.</strong> Les champs <code translate="no">replicas</code> dans mon YAML définissent le nombre de pods pour chaque composant. Vous définissez le nombre de répliques pour la collection séparément.</p>
<p>Chaque pod StreamingNode demande <code translate="no">500m</code> de CPU et <code translate="no">2Gi</code> de mémoire. Cela représente un cœur de CPU et <code translate="no">4Gi</code> de mémoire au total. En raison de la règle d'anti-affinité, j'avais besoin de deux nœuds différents dans <code translate="no">default-pool</code>, chacun avec suffisamment d'espace pour un pod.</p>
<p>Pour en savoir plus sur le fonctionnement des recherches, consultez <a href="https://milvus.io/docs/data_processing.md">Traitement des données dans Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Étape 5. Déployer le cluster et vérifier sa santé<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Tout d'abord, vérifiez le YAML avec un dry run côté serveur.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Pour une nouvelle ressource Milvus, un dry run réussi ressemble à ceci. Cela vous indique que le serveur API a accepté le manifeste. Les pods n'ont pas encore été planifiés.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>J'ai utilisé <code translate="no">kubectl create</code> pour le premier déploiement. Si une ressource Milvus portant le même nom existe déjà, la commande s'arrête avec une erreur et la laisse telle quelle. J'ai inclus <code translate="no">--save-config</code> afin de pouvoir utiliser <code translate="no">kubectl apply</code> pour les modifications ultérieures.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Maintenant, l'Operator prend le relais. Regardons les pods apparaître.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Au bout d'un moment, voici ce que j'ai vu.</p>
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
<p>En comptant Milvus et etcd ensemble, j'avais dix pods, tous <code translate="no">Running</code>. Une fois que les dix pods affichent <code translate="no">1/1</code> dans la colonne <code translate="no">READY</code>, appuyez sur <code translate="no">Ctrl+C</code> pour arrêter l'observation.</p>
<table>
<thead>
<tr><th>Composant</th><th>Pods</th></tr>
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
<p>Et regardez-moi ça. Pas de MinIO, Kafka ou Pulsar dans la liste !</p>
<p>Ensuite, vérifiez l'état de Milvus lui-même.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Lorsque <code translate="no">STATUS</code> indique <code translate="no">Healthy</code>, le cluster a réussi la vérification de santé de l'Operator.</p>
<p>Vérifiez maintenant les revendications de volume persistant (PVC).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>Dans mon cluster, les trois pods etcd étaient les seuls à utiliser des volumes persistants.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Étape 6. Vérifier le placement des pods et l'exposition du service<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les pods ont-ils atterri sur les nœuds que j'avais en tête ?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>J'ai comparé la colonne <code translate="no">NODE</code> de la liste des pods avec la liste des nœuds et j'ai vérifié trois points.</p>
<ul>
<li><p>Les trois pods etcd ont été exécutés sur trois nœuds différents dans <code translate="no">default-pool</code>.</p></li>
<li><p>Les deux pods StreamingNode ont été exécutés sur deux nœuds différents dans <code translate="no">default-pool</code>.</p></li>
<li><p>Les deux pods QueryNode ont été exécutés sur deux nœuds différents dans <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Je n'avais pas besoin d'exposer Milvus à l'extérieur du cluster, j'ai donc défini le type de Service sur <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>Le service à utiliser ici est <code translate="no">demo-milvus</code>. Son <code translate="no">TYPE</code> est <code translate="no">ClusterIP</code>, et <code translate="no">EXTERNAL-IP</code> affiche <code translate="no">&lt;none&gt;</code>. Kubernetes ne lui a pas attribué d’adresse IP externe.</p>
<p>À ce stade, Milvus était <code translate="no">Healthy</code>, et j’avais vérifié le placement des pods, les PVC etcd et la manière dont le Service était exposé.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Étape 7. Connecter Milvus depuis votre ordinateur<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il était temps de voir si je pouvais réellement me connecter depuis mon ordinateur.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Configurer le transfert de port</h3><p>Avec <code translate="no">kubectl port-forward</code>, je pouvais laisser le Service en <code translate="no">ClusterIP</code> et continuer à me connecter à Milvus localement.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Laissez ce terminal ouvert et exécutez les commandes suivantes dans un second terminal. Je n’avais pas activé l’authentification Milvus dans cet environnement de test. J’ai utilisé l’API REST et le SDK Python pour demander à Milvus la liste des collections.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Tester la connexion avec l’API REST</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>Un <code translate="no">code</code> de <code translate="no">0</code> signifie que la requête a réussi. Je venais de déployer Milvus, la base de données était donc vide. C’est pourquoi <code translate="no">data</code> est revenu sous forme de tableau vide.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Tester la connexion avec PyMilvus</h3><p>Obtenons la même liste avec le SDK Python.</p>
<blockquote>
<p>Par précaution, je vérifierais les vulnérabilités connues et j’épinglerais une version stable spécifique avec au moins deux semaines d’utilisation sans problème.</p>
</blockquote>
<p><strong>Note de la rédaction.</strong> L’<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">avis de sécurité PyMilvus</a> concerne le SDK Python. Le serveur Milvus v3.0.6 utilisé ici n’est pas concerné. Pour éviter PyMilvus 3.0.6, la commande d’installation de cette édition anglaise épingle PyMilvus 3.0.7 comme recommandé dans l’avis.</p>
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
<p>J’ai obtenu <code translate="no">[]</code>, comme avec l’API REST. Mon ordinateur pouvait communiquer avec Milvus sur GKE !</p>
<p>Lorsque vous avez terminé, revenez au premier terminal et appuyez sur <code translate="no">Ctrl+C</code> pour arrêter le transfert de port.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Où je me suis retrouvé coincé<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">J’ai activé Workload Identity mais je n’arrivais toujours pas à accéder à GCS</h3><p>Activer Workload Identity sur le cluster GKE n’était que la première étape. Voici tout ce que j’ai dû vérifier.</p>
<ul>
<li><p>Le pool de workloads sur le cluster GKE</p></li>
<li><p>Le serveur de métadonnées GKE sur chaque pool de nœuds</p></li>
<li><p>L’annotation sur le compte de service Kubernetes</p></li>
<li><p>La liaison IAM sur le compte de service Google</p></li>
<li><p>La politique IAM sur le bucket GCS</p></li>
</ul>
<p>Il est particulièrement facile de négliger un pool de nœuds ajouté ultérieurement.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Avant de déployer Milvus, j’ai exécuté un Job Kubernetes avec le même compte de service que celui qu’utiliseraient les pods Milvus. Je lui ai fait essayer ces cinq opérations.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Opération</th><th>Permission à vérifier</th></tr>
</thead>
<tbody>
<tr><td>Obtenir les métadonnées du bucket</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Créer un objet</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Lister les objets</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Lire un objet</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Supprimer un objet</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Tester ces opérations en premier m’a permis de déterminer beaucoup plus facilement si je devais examiner ma configuration Milvus ou mes paramètres IAM.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Mon conteneur de test ne trouvait pas Python</h3><p>J’ai utilisé une image de conteneur Google Cloud CLI pour tester l’accès à GCS et je suis tombé directement sur cette erreur.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Je me suis dit que si la Google Cloud CLI fonctionnait, je pouvais sûrement exécuter <code translate="no">python3</code>. L’image était bien fournie avec Python. C’est juste que son répertoire n’était pas dans <code translate="no">PATH</code>.</p>
<p>J’ai finalement réussi à faire fonctionner Python, pour être accueilli par ceci.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Je l’ai corrigé en définissant <code translate="no">SSL_CERT_FILE</code> sur le chemin du bundle de certificats CA à l’intérieur du conteneur.</p>
<p>Voilà pour une vérification rapide de connexion. Je n’avais même pas encore démarré Milvus !</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Nettoyage<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lorsque vous avez fini de tester, pensez à supprimer les ressources que vous avez créées.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>J’avais placé ces deux paramètres dans le YAML pour éviter de supprimer des données par accident.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Cela signifie que les ressources etcd et les PVC persistent même après la suppression de la ressource personnalisée Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Pour supprimer tout l’environnement de test, vérifiez les ressources etcd gérées par l’Operator, ainsi que les disques persistants, le bucket GCS, les paramètres IAM et les nœuds GKE. Surveillez tout particulièrement ces disques. Vous serez toujours facturé pour eux, même lorsqu’ils sont inactifs.</p><h2 id="What-I-Learned" class="common-anchor-header">Ce que j'ai appris<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En repensant aux questions que je me posais au départ, voici comment j'ai fini par exécuter Milvus 3.0 sur GKE.</p>
<table>
<thead>
<tr><th>Ce que je voulais faire</th><th>Ce que j'ai utilisé</th></tr>
</thead>
<tbody>
<tr><td>Rendre le cluster plus facile à gérer sur Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Laisser la gestion du stockage d'objets à Google Cloud</td><td>GCS</td></tr>
<tr><td>Éviter d'exécuter Kafka ou Pulsar</td><td>Woodpecker intégré</td></tr>
<tr><td>Éviter de gérer des clés à longue durée de vie</td><td>Workload Identity</td></tr>
<tr><td>Faire évoluer la recherche indépendamment</td><td>Un pool de nœuds dédié aux QueryNodes</td></tr>
<tr><td>Préparer le chargement d'une collection avec deux réplicas</td><td>Deux QueryNodes et deux StreamingNodes</td></tr>
<tr><td>Garder le Service hors d'Internet public</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>J'ai abordé ce projet en pensant que l'exécution d'une base de données vectorielles distribuée sur Kubernetes serait une affaire compliquée.</p>
<p>Une fois que j'ai essayé, Milvus Operator s'est occupé de gérer les composants, et l'utilisation de GCS et de Woodpecker m'a laissé beaucoup moins d'infrastructure à surveiller.</p>
<p>Avant de passer en production, je voudrais encore travailler sur les sauvegardes, la surveillance, l'authentification, les contrôles d'accès réseau, la redondance de chaque composant et les tests de charge.</p>
<p>Mais pour une première tentative d'hébergement de Milvus moi-même, c'était beaucoup plus facile que prévu.</p>
<p>Si vous cherchez à exécuter une base de données vectorielles sur GKE ou si vous envisagez d'héberger Milvus vous-même, j'espère que cela vous aidera !</p>
<h2 id="References" class="common-anchor-header">Références<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Documentation Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator sur GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Installer un cluster Milvus avec Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Configurer le stockage d'objets avec Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation pour GKE</a></p></li>
</ul>
