---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Como implantei o Milvus 3.0 no GKE com o Milvus Operator e o GCS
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
  Eu usei GCS e o Woodpecker embutido para implantar o Milvus no GKE sem
  executar MinIO, Kafka ou Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Publicado originalmente em japonês por <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero no Qiita</a> como parte do <a href="https://qiita.com/advent-calendar/2026/milvus">Calendário do Advento Milvus 2026</a>.</em></p>
<p>Quando precisei configurar a busca vetorial, decidi tentar hospedar o Milvus eu mesmo no Google Kubernetes Engine (GKE).</p>
<p>Com o Docker Compose, eu conseguia colocar o Milvus para rodar localmente rapidinho. Mas assim que comecei a pensar em implantar um cluster no Kubernetes, surgiram algumas dúvidas.</p>
<ul>
<li><p>Eu teria que executar o MinIO por conta própria?</p></li>
<li><p>Eu também precisaria do Kafka ou do Pulsar?</p></li>
<li><p>Eu poderia simplesmente usar o Google Cloud Storage (GCS)?</p></li>
</ul>
<p>Eu também não queria de jeito nenhum ficar gerenciando chaves JSON de contas de serviço. E, sinceramente, rodar um banco de dados no Kubernetes parecia dar bastante trabalho.</p>
<p>A maioria dos aplicativos com que trabalho são stateless (sem estado). Eu queria manter a lista de coisas que precisaria gerenciar o mais curta possível.</p>
<p>Usei o <strong>Milvus Operator</strong> para gerenciar o cluster e o <strong>Workload Identity</strong> para dar a ele acesso ao <strong>GCS</strong>. Usar o GCS para armazenamento e o <strong>Woodpecker</strong> para o log write-ahead (WAL) significou que não precisei executar MinIO, Kafka nem Pulsar. Vou mostrar como juntei tudo no GKE, o que me pegou de surpresa e como verifiquei a conexão a partir do meu computador usando tanto a API REST quanto o Python SDK.</p>
<h2 id="What-I-Built" class="common-anchor-header">O Que Eu Construí<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Veja como ficou o meu cluster.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>O diagrama simplifica o caminho de busca. Um StreamingNode nem sempre trabalha com o mesmo QueryNode.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Componente</th><th>Minha configuração</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Gerenciamento da implantação</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Armazenamento de objetos</td><td>Google Cloud Storage</td></tr>
<tr><td>Log write-ahead (WAL)</td><td>Woodpecker em modo embarcado</td></tr>
<tr><td>Metadados</td><td>3 membros etcd</td></tr>
<tr><td>Autenticação GCS</td><td>Workload Identity</td></tr>
<tr><td>Tipo de serviço</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Fixei as versões do Milvus e do Milvus Operator que testei. Se você está se perguntando por que executei dois StreamingNodes além de dois QueryNodes, vou explicar isso na <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>Etapa 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Por Que Escolhi Esta Configuração<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Gerenciando a implantação com o Milvus Operator</h3><p>Um cluster Milvus tem várias partes móveis. A ideia de gerenciar todos aqueles Deployments, Services e StatefulSets por conta própria faz sua cabeça girar um pouco? A minha fez.</p>
<p>É aí que entra o <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. Depois de instalá-lo, você pode definir um recurso personalizado (CR) do Kubernetes como este.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>O Operator lê o CR e então cria e gerencia os recursos do Kubernetes que o Milvus precisa. Se você já trabalha com Kubernetes, isso deve parecer bem familiar.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Usando GCS em vez de MinIO</h3><p>Como eu já estava no Google Cloud, queria usar o GCS para armazenamento de objetos. O Milvus oferece suporte a armazenamento de objetos externo, então pude apontá-lo diretamente para um bucket do GCS. Isso me poupou de configurar o MinIO dentro do cluster e de ficar de olho no espaço em disco restante.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Pulando Kafka e Pulsar com Woodpecker</h3><p>Essa foi a minha parte favorita de toda a configuração.</p><p>O Milvus usa um log de write-ahead (WAL) para manter os dados duráveis e se recuperar de falhas. Implantações distribuídas tradicionalmente usam Kafka ou Pulsar para o WAL.</p>
<p>Optei pelo <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>, um sistema WAL nativo da nuvem. No modo embutido, o Woodpecker executa dentro do StreamingNode e grava o log no armazenamento de objetos. Isso significou que eu também poderia usar o GCS para o WAL.</p>
<p>Foi com isso que fiquei.</p>
<table>
<thead>
<tr><th>Componente</th><th>Eu precisava executá-lo no cluster?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Sim</td></tr>
<tr><td>etcd</td><td>Sim</td></tr>
<tr><td>MinIO</td><td>Não</td></tr>
<tr><td>Kafka</td><td>Não</td></tr>
<tr><td>Pulsar</td><td>Não</td></tr>
<tr><td>Um servidor Woodpecker separado</td><td>Não</td></tr>
</tbody>
</table>
<p>Agora essa era uma lista com a qual eu podia conviver.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Etapa 0. Verifique seu cluster GKE<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Comecei com um cluster GKE Standard existente. Veja o que você vai precisar para acompanhar.</p>
<ul>
<li><p>Um projeto do Google Cloud para testes com a API IAM Service Account Credentials ativada</p></li>
<li><p>Um cluster GKE Standard com Workload Identity Federation para GKE ativado</p></li>
<li><p>A StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>A CLI do <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">o plug-in de autenticação do GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>) e o <code translate="no">kubectl</code></p></li>
<li><p>Permissão para configurar o Identity and Access Management (IAM) e instalar definições de recursos personalizados (CRDs)</p></li>
</ul>
<p>Estes são os node pools que usei. As contagens de nós são totais para cada pool em todas as zonas.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Node pool</th><th>Tipo de máquina</th><th>Nós</th><th>Componentes</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>Os QueryNodes processam solicitações de busca. Eu dei a eles seu próprio pool de nós para poder escalá-los independentemente à medida que o tráfego de busca crescesse. Ambos os pods do StreamingNode foram para <code translate="no">default-pool</code>. Usei anti-afinidade de pods para mantê-los em nós separados do Kubernetes.</p>
<p>Se você só quiser testar isso, um único pool de nós com CPU e memória suficientes será suficiente. Ajuste as configurações de <code translate="no">nodeSelector</code> no YAML na <a href="#Step-4-Configure-the-Milvus-Cluster">Etapa 4</a> para corresponder ao seu ambiente. Você ainda precisará de <strong>pelo menos três nós Kubernetes elegíveis</strong> se quiser colocar cada um dos três pods do etcd em um nó separado, como eu fiz.</p>
<blockquote>
<p><strong>Uma nota sobre custos.</strong> Esta é uma configuração de teste. Nós do GKE, Persistent Disk e GCS todos geram cobranças. Recomendo usar um projeto de teste dedicado.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Defina as Variáveis de Ambiente</h3><p>Atualize esses valores para o seu ambiente.</p>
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
<p>Se você estiver usando um cluster zonal, defina <code translate="no">LOCATION</code> para o nome da zona.</p>
<p>Conecte-se ao GKE e verifique o contexto atual, os pools de nós, as zonas e a StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Se você trabalha com vários clusters Kubernetes, reserve um momento para verificar em qual deles você está conectado. Descobrir que você escolheu o errado <em>depois</em> de implantar um banco de dados não é nada divertido.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Passo 1. Instalar o Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Usei <code translate="no">kubectl apply</code> com o manifesto do projeto Milvus Operator. Você não precisará instalar a CLI do Helm localmente. A tag de versão na URL fixa o Operator à versão que testei.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Aguarde o Operator iniciar e, em seguida, verifique se o Kubernetes registrou os recursos do Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Você deve ver algo parecido com isto.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Usei o recurso <code translate="no">Milvus</code> sob <code translate="no">milvus.io/v1beta1</code>. Você pode encontrar as instruções completas de instalação no <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">guia de implantação do Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Passo 2. Criar um bucket do GCS para o Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Crie um bucket dedicado para o Milvus na mesma região do seu cluster GKE.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Usei o seguinte caminho para os dados do Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Passo 3. Conceder ao Milvus acesso ao GCS com Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Agora os pods do Milvus precisam de uma forma de autenticar no GCS. Eu poderia ter gerado uma chave JSON para uma conta de serviço e a armazenado em um Secret do Kubernetes. Eu queria evitar gerenciar uma chave de longa duração, então usei Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="O pod do Milvus usa uma conta de serviço do Kubernetes vinculada a uma conta de serviço do Google. O IAM controla o que essa conta de serviço do Google pode fazer no bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>O pod do Milvus usa uma conta de serviço do Kubernetes vinculada a uma conta de serviço do Google. O IAM controla o que essa conta de serviço do Google pode fazer no bucket.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Verifique se o Workload Identity está ativado</h3><p>Comece pelo cluster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Se o Workload Identity estiver ativado, você deve ver um nome de workload pool como este.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Agora verifique os nós.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Procure por <code translate="no">true</code> nos nós onde você planeja executar o Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Crie uma conta de serviço do Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Conceda acesso ao bucket</h3><p>Primeiro, permita que a conta de serviço do Google (GSA) leia os metadados do bucket e liste os objetos.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Em seguida, conceda a ela acesso de leitura e gravação aos objetos em <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Há um detalhe que vale a pena observar aqui. O GCS concede <code translate="no">storage.objects.list</code> no nível do bucket. Mesmo com a condição de prefixo acima, a conta pode ver os nomes dos objetos e os metadados retornados ao listar objetos <strong>em todo o bucket</strong>. Por isso usei um bucket dedicado para o Milvus.</p>
<p>Consulte <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">condições de IAM no Cloud Storage</a> para obter detalhes.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Crie uma conta de serviço do Kubernetes</h3><p>Crie o namespace e a conta de serviço do Kubernetes (KSA) que os pods do Milvus usarão.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Vincule as duas contas de serviço</h3><p>Permita que a KSA atue como a GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Em seguida, adicione a anotação à KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Isso resolveu a autenticação. Não precisei criar uma chave JSON, uma chave de acesso ou uma chave secreta.</p>
<p>Se você ainda não conseguir acessar o GCS, consulte <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>“Onde Eu Travei”</strong></a> abaixo. O Google também documenta essa configuração em <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation for GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Etapa 4. Configure o Cluster Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Finalmente, é hora de configurar o Milvus!</p>
<p>Salve o seguinte como <code translate="no">milvus.yaml</code>. Se você alterou <code translate="no">NAMESPACE</code> ou <code translate="no">KSA_NAME</code> na <a href="#Set-the-Environment-Variables">Etapa 0</a>, atualize <code translate="no">metadata.namespace</code> ou <code translate="no">spec.components.serviceAccountName</code> aqui para corresponder. Se os seus node pools tiverem nomes diferentes, atualize todas as três entradas <code translate="no">nodeSelector</code>, inclusive a do etcd. O comando <code translate="no">sed</code> na <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">Etapa 5</a> substitui apenas o nome do bucket.</p>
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
<p>É bastante YAML! Vamos examinar mais de perto cinco partes dele.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Por que a configuração diz MinIO se estou usando o GCS?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>A primeira vez que vi isso, pensei: “Espera, afinal, preciso do MinIO?”</p>
<p>O Milvus usa a seção <code translate="no">minio</code> para configurar sua conexão com o armazenamento de objetos. Um pouco mais acima no arquivo, eu disse ao Operator para usar armazenamento externo.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Com <code translate="no">external: true</code>, o Operator não implanta o MinIO no cluster. O endpoint aqui é a interface compatível com S3 para o GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Como o Woodpecker Compartilha o Mesmo Bucket<button data-href="#How-Woodpecker-Shares-the-Same-Bucket" class="anchor-icon" translate="no">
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
<p>Lá está <code translate="no">minio</code> de novo! Isso diz ao Woodpecker embutido para usar o mesmo armazenamento de objetos que o Milvus. No meu caso, o WAL também vai para o GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Por que coloquei os três pods do etcd em nós separados<button data-href="#Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>O etcd contém os metadados do cluster, então eu queria garantir que os três membros rodassem em nós do Kubernetes diferentes. Usei anti-afinidade de pod rígida para isso.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>Também dei a cada membro seu próprio disco persistente usando a StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Por que o QueryNode tem seu próprio pool de nós<button data-href="#Why-QueryNode-Gets-Its-Own-Node-Pool" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Com os QueryNodes em seu próprio pool, posso dar a eles mais recursos à medida que o tráfego de busca cresce, sem precisar escalar os outros componentes.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Por que também executei dois pods do StreamingNode<button data-href="#Why-I-Also-Ran-Two-StreamingNode-Pods" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Esta é a parte que me passou despercebida no início. Eu planejei dois QueryNodes para lidar com as buscas. Um StreamingNode deveria ser suficiente, certo?</p>
<p>Acontece que na minha configuração do Milvus v3.0.6, os StreamingNodes também participam das buscas. Investiguei o <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">código do QueryCoord</a> e descobri que ele também verifica quantos StreamingNodes estão disponíveis ao atribuir réplicas.</p>
<p><strong>Para carregar uma coleção com duas réplicas nesta configuração, eu precisaria de pelo menos dois QueryNodes e dois StreamingNodes.</strong> Os campos <code translate="no">replicas</code> no meu YAML definem o número de pods para cada componente. Você define a contagem de réplicas para a coleção separadamente.</p>
<p>Cada pod do StreamingNode solicita <code translate="no">500m</code> de CPU e <code translate="no">2Gi</code> de memória. Isso totaliza um núcleo de CPU e <code translate="no">4Gi</code> de memória no total. Por causa da regra de anti-afinidade, eu precisava de dois nós diferentes no <code translate="no">default-pool</code>, cada um com espaço suficiente para um pod.</p>
<p>Para saber mais sobre como funcionam as buscas, consulte <a href="https://milvus.io/docs/data_processing.md">Processamento de Dados no Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Etapa 5. Implantar o Cluster e Verificar Sua Saúde<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Primeiro, verifique o YAML com um dry run do lado do servidor.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Para um novo recurso Milvus, um dry run bem-sucedido tem esta aparência. Ele informa que o servidor da API aceitou o manifesto. Os pods ainda não foram agendados.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Usei <code translate="no">kubectl create</code> para a primeira implantação. Se um recurso Milvus com o mesmo nome já existir, o comando para com um erro e não o altera. Incluí <code translate="no">--save-config</code> para poder usar <code translate="no">kubectl apply</code> em alterações futuras.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Agora o Operator assume o controle. Vamos observar os pods subindo.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Depois de um tempo, foi isto que vi.</p>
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
<p>Contando Milvus e etcd juntos, eu tinha dez pods, todos em <code translate="no">Running</code>. Assim que todos os dez pods mostrarem <code translate="no">1/1</code> na coluna <code translate="no">READY</code>, pressione <code translate="no">Ctrl+C</code> para parar de observar.</p>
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
<p>E olha só. Nada de MinIO, Kafka ou Pulsar em lugar algum da lista!</p>
<p>Em seguida, verifique o status do próprio Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Quando <code translate="no">STATUS</code> exibir <code translate="no">Healthy</code>, o cluster passou na verificação de saúde do Operator.</p>
<p>Agora verifique os persistent volume claims (PVCs).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>No meu cluster, os três pods etcd foram os únicos que usaram volumes persistentes.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Etapa 6. Verifique o Posicionamento dos Pods e a Exposição do Serviço<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Os pods caíram nos nós que eu tinha em mente?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Comparei a coluna <code translate="no">NODE</code> na lista de pods com a lista de nós e verifiquei três coisas.</p>
<ul>
<li><p>Os três pods etcd rodaram em três nós diferentes no <code translate="no">default-pool</code>.</p></li>
<li><p>Os dois pods StreamingNode rodaram em dois nós diferentes no <code translate="no">default-pool</code>.</p></li>
<li><p>Os dois pods QueryNode rodaram em dois nós diferentes no <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Não precisei expor o Milvus para fora do cluster, então defini o tipo do Service como <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>O Service a usar aqui é <code translate="no">demo-milvus</code>. O seu <code translate="no">TYPE</code> é <code translate="no">ClusterIP</code>, e <code translate="no">EXTERNAL-IP</code> mostra <code translate="no">&lt;none&gt;</code>. O Kubernetes não lhe atribuiu um endereço IP externo.</p>
<p>Nesse ponto, o Milvus estava <code translate="no">Healthy</code>, e eu havia verificado a colocação dos pods, os PVCs do etcd e como o Service estava exposto.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Etapa 7. Conectar ao Milvus a partir do seu computador<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hora de ver se eu conseguia realmente conectar a partir do meu computador.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Configurar o encaminhamento de portas</h3><p>Com <code translate="no">kubectl port-forward</code>, eu poderia deixar o Service como <code translate="no">ClusterIP</code> e ainda assim conectar ao Milvus localmente.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Deixe esse terminal aberto e execute os próximos comandos em um segundo terminal. Eu não havia habilitado a autenticação do Milvus neste ambiente de teste. Usei a API REST e o SDK Python para pedir ao Milvus a lista de coleções.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Testar a conexão com a API REST</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>Um <code translate="no">code</code> de <code translate="no">0</code> significa que a solicitação foi bem-sucedida. Eu acabara de implantar o Milvus, então o banco de dados estava vazio. Por isso o <code translate="no">data</code> retornou como um array vazio.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Testar a conexão com o PyMilvus</h3><p>Vamos obter a mesma lista com o SDK Python.</p>
<blockquote>
<p>Como precaução, eu verificaria se há vulnerabilidades conhecidas e fixaria uma versão estável específica com pelo menos duas semanas de uso sem problemas.</p>
</blockquote>
<p><strong>Nota do editor.</strong> O <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">aviso de segurança do PyMilvus</a> diz respeito ao SDK Python. O servidor Milvus v3.0.6 usado aqui não foi afetado. Para evitar o PyMilvus 3.0.6, o comando de instalação nesta edição em inglês fixa o PyMilvus 3.0.7, conforme recomendado no aviso.</p>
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
<p>Eu obtive <code translate="no">[]</code>, assim como tinha feito com a API REST. Meu computador conseguiu falar com o Milvus no GKE!</p>
<p>Quando terminar, volte ao primeiro terminal e pressione <code translate="no">Ctrl+C</code> para interromper o encaminhamento de portas.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Onde Eu Travei<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Habilitei a Workload Identity, mas ainda não conseguia acessar o GCS</h3><p>Habilitar a Workload Identity no cluster GKE foi apenas o primeiro passo. Aqui está tudo o que tive que verificar.</p>
<ul>
<li><p>O workload pool no cluster GKE</p></li>
<li><p>O servidor de metadados do GKE em cada pool de nós</p></li>
<li><p>A anotação na conta de serviço do Kubernetes</p></li>
<li><p>O vínculo de IAM na conta de serviço do Google</p></li>
<li><p>A política de IAM no bucket do GCS</p></li>
</ul>
<p>É especialmente fácil ignorar um pool de nós que você adicionou depois.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Antes de implantar o Milvus, executei um Job no Kubernetes com a mesma conta de serviço que os pods do Milvus usariam. Fiz com que ele tentasse estas cinco operações.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Operação</th><th>Permissão a verificar</th></tr>
</thead>
<tbody>
<tr><td>Obter metadados do bucket</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Criar um objeto</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Listar objetos</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Ler um objeto</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Excluir um objeto</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Testar isso primeiro tornou muito mais fácil saber se eu precisava olhar para a configuração do Milvus ou para as configurações de IAM.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Meu Contêiner de Teste Não Encontrava o Python</h3><p>Usei uma imagem de contêiner do Google Cloud CLI para testar o acesso ao GCS e me deparei diretamente com este erro.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Imaginei que, se o Google Cloud CLI funcionasse, certamente conseguiria executar <code translate="no">python3</code>. A imagem até vinha com Python. Só que o diretório não estava no <code translate="no">PATH</code>.</p>
<p>Finalmente consegui fazer o Python rodar, apenas para ser recebido por isto.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Corrigi definindo <code translate="no">SSL_CERT_FILE</code> para o caminho do pacote de certificados CA dentro do contêiner.</p>
<p>Nada de verificação rápida de conexão. Eu ainda nem tinha iniciado o Milvus!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Limpando Tudo<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando terminar os testes, lembre-se de excluir os recursos que você criou.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Eu tinha colocado estas duas configurações no YAML para evitar excluir dados por acidente.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Isso significa que os recursos do etcd e os PVCs permanecem mesmo depois de você excluir o CR do Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Para remover todo o ambiente de teste, verifique os recursos do etcd que o Operador estava gerenciando, junto com os discos persistentes, o bucket do GCS, as configurações de IAM e os nós do GKE. Fique de olho especialmente nesses discos. Você ainda será cobrado por eles mesmo quando estiverem ociosos.</p><h2 id="What-I-Learned" class="common-anchor-header">O que eu aprendi<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Olhando para trás para as perguntas que eu tinha quando comecei, foi assim que acabei executando o Milvus 3.0 no GKE.</p>
<table>
<thead>
<tr><th>O que eu queria fazer</th><th>O que eu usei</th></tr>
</thead>
<tbody>
<tr><td>Tornar o cluster mais fácil de gerenciar no Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Deixar o gerenciamento do armazenamento de objetos para o Google Cloud</td><td>GCS</td></tr>
<tr><td>Evitar executar Kafka ou Pulsar</td><td>Woodpecker incorporado</td></tr>
<tr><td>Evitar gerenciar chaves de longa duração</td><td>Workload Identity</td></tr>
<tr><td>Escalar a busca de forma independente</td><td>Um pool de nós dedicado para QueryNodes</td></tr>
<tr><td>Preparar para carregar uma coleção com duas réplicas</td><td>Dois QueryNodes e dois StreamingNodes</td></tr>
<tr><td>Manter o Service fora da internet pública</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Eu entrei nisso pensando que executar um banco de dados vetorial distribuído no Kubernetes seria um desafio.</p>
<p>Quando tentei, o Milvus Operator cuidou do gerenciamento dos componentes, e usar GCS e Woodpecker me deixou com muito menos infraestrutura para administrar.</p>
<p>Antes de executar isso em produção, eu ainda gostaria de lidar com backups, monitoramento, autenticação, controles de acesso à rede, redundância para cada componente e testes de carga.</p>
<p>Mas para uma primeira tentativa de hospedar o Milvus por conta própria, foi muito mais fácil do que eu esperava.</p>
<p>Se você está procurando executar um banco de dados vetorial no GKE ou pensando em hospedar o Milvus por conta própria, espero que isso ajude!</p>
<h2 id="References" class="common-anchor-header">Referências<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Documentação do Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator no GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Instalar um Cluster Milvus com o Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Configurar o Armazenamento de Objetos com o Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Federação de Identidade de Workload para GKE</a></p></li>
</ul>
