---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: 我如何使用 Milvus Operator 和 GCS 在 GKE 上部署 Milvus 3.0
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
desc: 我使用了 GCS 和内嵌的 Woodpecker 在 GKE 上部署 Milvus，无需运行 MinIO、Kafka 或 Pulsar。
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>原文由 <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero 于 Qiita</a> 以日文发布，作为 <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a> 的一部分。</em></p>
<p>当我需要搭建向量搜索时，我决定尝试在 Google Kubernetes Engine (GKE) 上自行托管 Milvus。</p>
<p>使用 Docker Compose，我很快就能在本地运行 Milvus。但当我开始考虑在 Kubernetes 上部署集群时，我遇到了几个问题。</p>
<ul>
<li><p>我是否必须自己运行 MinIO？</p></li>
<li><p>我是否还需要 Kafka 或 Pulsar？</p></li>
<li><p>我能不能直接使用 Google Cloud Storage (GCS)？</p></li>
</ul>
<p>我也确实不想管理服务账号的 JSON 密钥。而且说实话，在 Kubernetes 上运行数据库听起来工作量很大。</p>
<p>我处理的大多数应用都是无状态的。我希望需要管理的事项列表尽可能短。</p>
<p>我使用 <strong>Milvus Operator</strong> 管理集群，并使用 <strong>Workload Identity</strong> 为其授予对 <strong>GCS</strong> 的访问权限。使用 GCS 进行存储、使用 <strong>Woodpecker</strong> 作为预写日志，意味着我不必运行 MinIO、Kafka 或 Pulsar。我将带你了解如何在 GKE 上组合它们、我踩过的坑，以及如何使用 REST API 和 Python SDK 从我的电脑验证连接。</p>
<h2 id="What-I-Built" class="common-anchor-header">我所构建的内容<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>下面是我的集群的样子。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>该图简化了搜索路径。StreamingNode 并不总是与同一个 QueryNode 协作。</span>
  </span>
</p>
<table>
<thead>
<tr><th>组件</th><th>我的配置</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>部署管理</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>对象存储</td><td>Google Cloud Storage</td></tr>
<tr><td>预写日志 (WAL)</td><td>Woodpecker（嵌入式模式）</td></tr>
<tr><td>元数据</td><td>3 个 etcd 成员</td></tr>
<tr><td>GCS 认证</td><td>Workload Identity</td></tr>
<tr><td>服务类型</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>我已将 Milvus 和 Milvus Operator 固定在我测试过的版本。如果你想知道我为什么同时运行两个 StreamingNode 和两个 QueryNode，我将在 <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>第 4 步</strong></a> 中说明。</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">我为什么选择这种设置<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">使用 Milvus Operator 管理部署</h3><p>Milvus 集群有很多动态组件。一想到要自己管理所有这些 Deployment、Service 和 StatefulSet，是不是有点头晕？我也有同感。</p>
<p>这时 <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a> 就派上了用场。安装之后，你可以定义一个 Kubernetes 自定义资源 (CR)，就像下面这样。</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Operator 会读取 CR，然后创建并管理 Milvus 所需的 Kubernetes 资源。如果你已经在使用 Kubernetes，这应该会感觉很熟悉。</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">使用 GCS 代替 MinIO</h3><p>由于我已经在使用 Google Cloud，所以我想用 GCS 作为对象存储。Milvus 支持外部对象存储，因此我可以直接将其指向 GCS 存储桶。这样我就不用在集群内搭建 MinIO，也不用操心它的剩余磁盘空间了。</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">使用 Woodpecker 跳过 Kafka 和 Pulsar</h3><p>这是整个配置中我最喜欢的部分。</p><p>Milvus 使用预写日志（WAL）来保证数据持久性并从故障中恢复。分布式部署传统上使用 Kafka 或 Pulsar 作为 WAL。</p>
<p>我选择了 <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>，一套云原生的 WAL 系统。在嵌入式模式下，Woodpecker 运行在 StreamingNode 内部，并将日志写入对象存储。这也意味着我也可以将 GCS 用作 WAL。</p>
<p>这就是我最终得到的部署清单。</p>
<table>
<thead>
<tr><th>组件</th><th>我是否必须在集群中运行它？</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>是</td></tr>
<tr><td>etcd</td><td>是</td></tr>
<tr><td>MinIO</td><td>否</td></tr>
<tr><td>Kafka</td><td>否</td></tr>
<tr><td>Pulsar</td><td>否</td></tr>
<tr><td>独立的 Woodpecker 服务器</td><td>否</td></tr>
</tbody>
</table>
<p>这个清单我可以接受。</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">步骤 0. 检查你的 GKE 集群<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我起初使用的是现有的 GKE Standard 集群。要跟着本教程操作，你需要准备以下内容。</p>
<ul>
<li><p>一个用于测试的 Google Cloud 项目，并启用 IAM Service Account Credentials API</p></li>
<li><p>一个启用了 GKE Workload Identity Federation 的 GKE Standard 集群</p></li>
<li><p><code translate="no">premium-rwo</code> StorageClass</p></li>
<li><p><code translate="no">gcloud</code> CLI、<a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">GKE 身份验证插件</a>（<code translate="no">gke-gcloud-auth-plugin</code>）以及 <code translate="no">kubectl</code></p></li>
<li><p>配置身份与访问管理（IAM）和安装自定义资源定义（CRD）的权限</p></li>
</ul>
<p>以下是我使用的节点池。节点数是每个节点池在所有可用区中的节点总数。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>节点池</th><th>机器类型</th><th>节点数</th><th>组件</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd、Proxy、MixCoord、DataNode、StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>QueryNodes 负责处理搜索请求。我为它们单独创建了一个节点池，以便在搜索流量增长时独立扩缩容。两个 StreamingNode Pod 都进入了 <code translate="no">default-pool</code>。我使用了 Pod 反亲和性，将它们调度到不同的 Kubernetes 节点上。</p>
<p>如果你只是想试用一下，单个节点池只要 CPU 和内存足够即可。调整<a href="#Step-4-Configure-the-Milvus-Cluster">步骤 4</a>中 YAML 的 <code translate="no">nodeSelector</code> 设置，以匹配你的环境。如果你想像我一样将三个 etcd Pod 分别部署到不同的节点上，仍需要<strong>至少三个符合条件的 Kubernetes 节点</strong>。</p>
<blockquote>
<p><strong>关于成本的说明。</strong>这是一个测试环境。GKE 节点、Persistent Disk 和 GCS 都会产生费用。我建议使用专用的测试项目。</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">设置环境变量</h3><p>请根据你的环境更新以下值。</p>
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
<p>如果你使用的是可用区级集群，请将 <code translate="no">LOCATION</code> 设置为可用区名称。</p>
<p>连接 GKE，并检查当前上下文、节点池、可用区和 StorageClass。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>如果你同时使用多个 Kubernetes 集群，请花点时间确认当前连接的是哪一个。在部署数据库<em>之后</em>才发现选错了集群，可一点也不好受。</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">步骤 1. 安装 Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我使用了 Milvus Operator 项目中的 manifest，并通过 <code translate="no">kubectl apply</code> 进行部署。你不需要在本地安装 Helm CLI。URL 中的 release tag 会将 Operator 固定在我测试过的版本上。</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>等待 Operator 启动，然后确认 Kubernetes 已注册 Milvus 资源。</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>你应该会看到类似下面的输出。</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>我使用了 <code translate="no">milvus.io/v1beta1</code> 下的 <code translate="no">Milvus</code> 资源。完整的安装说明可以在 <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus Operator 部署指南</a> 中找到。</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">步骤 2. 为 Milvus 创建 GCS Bucket<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在与你的 GKE 集群相同的区域中，为 Milvus 创建一个专用 bucket。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>我为 Milvus 数据使用了以下路径。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">步骤 3. 使用 Workload Identity 授予 Milvus 对 GCS 的访问权限<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>现在，Milvus Pod 需要一种向 GCS 进行身份验证的方式。我本可以为服务账号生成一个 JSON key，并将其存储在 Kubernetes Secret 中。但我不想管理长期有效的密钥，因此我使用了 Workload Identity。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="Milvus Pod 使用与 Google 服务账号关联的 Kubernetes 服务账号。IAM 控制该 Google 服务账号在存储桶中可以执行的操作。" class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Milvus Pod 使用与 Google 服务账号关联的 Kubernetes 服务账号。IAM 控制该 Google 服务账号在存储桶中可以执行的操作。</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">检查 Workload Identity 是否已启用</h3><p>从集群开始。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>如果 Workload Identity 已启用，您应该会看到一个类似这样的工作负载池名称。</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>现在检查节点。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>在您计划运行 Milvus 的节点上查找 <code translate="no">true</code>。</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">创建 Google 服务账号</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">授予存储桶访问权限</h3><p>首先，让 Google 服务账号（GSA）读取存储桶元数据并列出对象。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>接下来，授予其对 <code translate="no">milvus-data/</code> 下对象的读写访问权限。</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>这里有一个值得注意的细节。GCS 在存储桶级别授予 <code translate="no">storage.objects.list</code> 权限。即使有上述前缀条件，该账号也可以看到<strong>整个存储桶</strong>中列出对象时返回的对象名称和元数据。这就是为什么我为 Milvus 使用了一个专用存储桶。</p>
<p>有关详细信息，请参阅 <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Cloud Storage 中的 IAM 条件</a>。</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">创建 Kubernetes 服务账号</h3><p>创建 Milvus Pod 将使用的命名空间和 Kubernetes 服务账号（KSA）。</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">关联两个服务账号</h3><p>允许 KSA 充当 GSA。</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>然后，将注解添加到 KSA。</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>这样就完成了身份验证。我无需创建 JSON 密钥、访问密钥或秘密密钥。</p>
<p>如果你仍然无法访问 GCS，请参阅下面的<a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>“我卡住的地方”</strong></a>。Google 也在<a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">GKE 的工作负载身份联合</a>中记录了该设置。</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">步骤 4：配置 Milvus 集群<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>终于，是时候配置 Milvus 了！</p>
<p>将以下内容保存为 <code translate="no">milvus.yaml</code>。如果你在 <a href="#Set-the-Environment-Variables">步骤 0</a> 中更改了 <code translate="no">NAMESPACE</code> 或 <code translate="no">KSA_NAME</code>，请在此处更新 <code translate="no">metadata.namespace</code> 或 <code translate="no">spec.components.serviceAccountName</code> 以匹配。如果你的节点池名称不同，请更新全部三个 <code translate="no">nodeSelector</code> 条目，包括 etcd 的那个。<a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">步骤 5</a> 中的 <code translate="no">sed</code> 命令只会替换存储桶名称。</p>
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
<p>这段 YAML 可真不少！让我们仔细看看其中的五个部分。</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">我使用的是 GCS，为什么配置中写的却是 MinIO？<button data-href="#Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>我第一次看到这个时，心想：“等等，我到底还需不需要 MinIO？”</p>
<p>Milvus 使用 <code translate="no">minio</code> 部分来配置它与对象存储的连接。在文件稍上方，我告诉操作符使用外部存储。</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>当 <code translate="no">external: true</code> 时，操作符不会在集群中部署 MinIO。这里的端点是 GCS 的 S3 兼容接口。</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Woodpecker 如何共享同一个 Bucket</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>又是 <code translate="no">minio</code>！这告诉内嵌的 Woodpecker 使用与 Milvus 相同的对象存储。在我的情况下，WAL 也会存入 GCS。</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">我为什么将三个 etcd Pod 放在不同的节点上</h3><p>etcd 保存集群的元数据，所以我想确保所有三个成员都运行在不同的 Kubernetes 节点上。为此我使用了硬性 Pod 反亲和性。</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>我还使用 <code translate="no">premium-rwo</code> StorageClass 为每个成员提供了独立的持久化磁盘。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">为什么 QueryNode 拥有自己的节点池</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>QueryNode 位于自己的节点池中后，随着搜索流量的增长，我可以为它们提供更多资源，而无需扩容其他组件。</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">为什么我还运行了两个 StreamingNode Pod</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>这是我最初忽略的部分。我原本计划用两个 QueryNode 来处理搜索。一个 StreamingNode 应该足够了吧？</p>
<p>事实证明，在我的 Milvus v3.0.6 部署中，StreamingNode 也会参与搜索。我深入查看了 <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">QueryCoord 代码</a>，发现它在分配副本时也会检查有多少个可用的 StreamingNode。</p>
<p><strong>在这种部署下，要加载一个带有两个副本的 Collection，我至少需要两个 QueryNode 和两个 StreamingNode。</strong> 我的 YAML 中的 <code translate="no">replicas</code> 字段设置了每个组件的 Pod 数量。Collection 的副本数需要单独设置。</p>
<p>每个 StreamingNode Pod 请求 <code translate="no">500m</code> 的 CPU 和 <code translate="no">2Gi</code> 的内存。这总共是一个 CPU 核心和 <code translate="no">4Gi</code> 的内存。由于反亲和性规则，我需要在 <code translate="no">default-pool</code> 中有两个不同的节点，每个节点都有足够的空间容纳一个 Pod。</p>
<p>有关搜索工作原理的更多信息，请参阅 <a href="https://milvus.io/docs/data_processing.md">Milvus 中的数据处理</a>。</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">第 5 步：部署集群并检查其健康状况<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>首先，使用服务端 dry run 检查 YAML。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>对于一个新的 Milvus 资源，一次成功的 dry run 看起来是这样的。它告诉你 API 服务器接受了该 manifest。Pod 尚未被调度。</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>首次部署时我使用了 <code translate="no">kubectl create</code>。如果同名 Milvus 资源已经存在，命令会报错并停止，不会改动现有资源。我加上了 <code translate="no">--save-config</code>，这样以后可以用 <code translate="no">kubectl apply</code> 来做变更。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>现在 Operator 开始接管了。我们来观察 Pod 的启动情况。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>过了一会儿，我看到了以下输出。</p>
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
<p>把 Milvus 和 etcd 加在一起，我共有十个 Pod，全部处于 <code translate="no">Running</code> 状态。一旦所有十个 Pod 在 <code translate="no">READY</code> 列都显示 <code translate="no">1/1</code>，按 <code translate="no">Ctrl+C</code> 停止观察。</p>
<table>
<thead>
<tr><th>组件</th><th>Pod 数量</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>总计</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>看吧，列表中完全没有 MinIO、Kafka 或 Pulsar！</p>
<p>接下来，检查 Milvus 自身的状态。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>当 <code translate="no">STATUS</code> 显示为 <code translate="no">Healthy</code> 时，说明集群已通过 Operator 的健康检查。</p>
<p>现在检查持久卷声明（PVC）。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>在我的集群中，只有三个 etcd Pod 使用了持久卷。</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">步骤 6. 检查 Pod 放置与服务暴露<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pod 是否落在了我预期的节点上？</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>我将 Pod 列表中的 <code translate="no">NODE</code> 列与节点列表进行了对比，并检查了三项内容。</p>
<ul>
<li><p>三个 etcd Pod 分别运行在 <code translate="no">default-pool</code> 中的三个不同节点上。</p></li>
<li><p>两个 StreamingNode Pod 分别运行在 <code translate="no">default-pool</code> 中的两个不同节点上。</p></li>
<li><p>两个 QueryNode Pod 分别运行在 <code translate="no">milvus-query</code> 中的两个不同节点上。</p></li>
</ul>
<p>我不需要在集群外部暴露 Milvus，所以将 Service 类型设置为 <code translate="no">ClusterIP</code>。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>这里要使用的 Service 是 <code translate="no">demo-milvus</code>。它的 <code translate="no">TYPE</code> 是 <code translate="no">ClusterIP</code>，并且 <code translate="no">EXTERNAL-IP</code> 显示为 <code translate="no">&lt;none&gt;</code>。Kubernetes 没有为它分配外部 IP 地址。</p>
<p>此时，Milvus 处于 <code translate="no">Healthy</code> 状态，我已经检查了 Pod 的部署位置、etcd 的 PVC 以及 Service 的暴露方式。</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">第 7 步：从您的计算机连接到 Milvus<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>是时候看看我是否真的能从我的计算机连接到 Milvus 了。</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">设置端口转发</h3><p>使用 <code translate="no">kubectl port-forward</code>，我可以让 Service 保持为 <code translate="no">ClusterIP</code>，并且仍然在本地连接到 Milvus。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>让那个终端保持打开状态，并在第二个终端中运行接下来的命令。我没有在这个测试环境中启用 Milvus 的身份验证。我使用了 REST API 和 Python SDK 向 Milvus 查询 Collections 列表。</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">使用 REST API 测试连接</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>返回的 <code translate="no">code</code> 为 <code translate="no">0</code> 表示请求成功。我刚才部署了 Milvus，所以数据库是空的。这就是为什么 <code translate="no">data</code> 返回了一个空数组。</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">使用 PyMilvus 测试连接</h3><p>让我们用 Python SDK 获取同样的列表。</p>
<blockquote>
<p>作为预防措施，我会先检查已知漏洞，并锁定一个至少稳定运行两周的特定稳定版本。</p>
</blockquote>
<p><strong>编者按：</strong> <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 安全公告</a> 涉及 Python SDK。此处使用的 Milvus v3.0.6 服务器未受影响。为避免 PyMilvus 3.0.6，此英文版中的安装命令按照公告中的建议固定使用 PyMilvus 3.0.7。</p>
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
<p>我得到了 <code translate="no">[]</code>，这与使用 REST API 时得到的结果一致。我的计算机可以与 GKE 上的 Milvus 通信了！</p>
<p>完成后，回到第一个终端并按下 <code translate="no">Ctrl+C</code> 停止端口转发。</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">我卡在了哪里<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">我启用了 Workload Identity，但仍然无法访问 GCS</h3><p>在 GKE 集群上启用 Workload Identity 只是第一步。以下是我必须检查的所有内容。</p>
<ul>
<li><p>GKE 集群上的工作负载池</p></li>
<li><p>每个节点池上的 GKE 元数据服务器</p></li>
<li><p>Kubernetes service account 上的 annotation</p></li>
<li><p>Google service account 上的 IAM binding</p></li>
<li><p>GCS 存储桶上的 IAM policy</p></li>
</ul>
<p>尤其是后来添加的节点池，特别容易被忽略。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>在部署 Milvus 之前，我运行了一个 Kubernetes Job，使用与 Milvus pods 相同的 service account。我让它尝试了以下五种操作。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>操作</th><th>需要检查的权限</th></tr>
</thead>
<tbody>
<tr><td>获取存储桶元数据</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>创建对象</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>列出对象</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>读取对象</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>删除对象</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>先测试这些操作，能让我更容易判断问题出在 Milvus 配置还是 IAM 设置上。</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">我的测试容器找不到 Python</h3><p>我使用了一个 Google Cloud CLI 容器镜像来测试对 GCS 的访问，结果直接遇到了这个错误。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>我以为只要 Google Cloud CLI 能运行，就一定能运行 <code translate="no">python3</code>。这个镜像确实自带了 Python，只是它的目录不在 <code translate="no">PATH</code> 中。</p>
<p>我终于让 Python 运行起来了，结果却看到了这个。</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>我通过将 <code translate="no">SSL_CERT_FILE</code> 设置为容器内 CA 证书包的路径，解决了这个问题。</p>
<p>快速连接检查就此泡汤。我甚至还没启动 Milvus 呢！</p>
<h2 id="Cleaning-Up" class="common-anchor-header">清理<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>测试完成后，记得删除你创建的资源。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>我在 YAML 中设置了这两个配置，以防止意外删除数据。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>这意味着即使你删除了 Milvus CR，etcd 资源和 PVC 仍然会保留。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>要移除整个测试环境，请检查操作符管理的 etcd 资源，以及持久化磁盘、GCS 存储桶、IAM 设置和 GKE 节点。尤其要留意那些磁盘。即使它们处于闲置状态，你仍然需要为之付费。</p><h2 id="What-I-Learned" class="common-anchor-header">我学到的东西<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>回顾我刚开始时遇到的问题，以下是我最终在 GKE 上运行 Milvus 3.0 的方法。</p>
<table>
<thead>
<tr><th>我想做的事</th><th>我使用的工具</th></tr>
</thead>
<tbody>
<tr><td>让集群在 Kubernetes 上更易于管理</td><td>Milvus Operator</td></tr>
<tr><td>把对象存储管理交给 Google Cloud</td><td>GCS</td></tr>
<tr><td>避免运行 Kafka 或 Pulsar</td><td>嵌入式 Woodpecker</td></tr>
<tr><td>避免管理长期密钥</td><td>Workload Identity</td></tr>
<tr><td>独立扩展搜索</td><td>为 QueryNodes 准备的专用节点池</td></tr>
<tr><td>准备加载包含两个副本的 Collection</td><td>两个 QueryNodes 和两个 StreamingNodes</td></tr>
<tr><td>让 Service 不暴露在公网</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>我一开始以为，在 Kubernetes 上运行分布式向量数据库会很麻烦。</p>
<p>实际尝试后，Milvus Operator 负责管理各个组件，而使用 GCS 和 Woodpecker 也让我需要维护的基础设施少了很多。</p>
<p>在正式投入生产之前，我仍然需要处理备份、监控、身份验证、网络访问控制、各组件的冗余以及负载测试等问题。</p>
<p>不过，作为第一次尝试自行托管 Milvus，这比我预想的要容易得多。</p>
<p>如果你正考虑在 GKE 上运行向量数据库，或者打算自行托管 Milvus，希望这篇文章对你有帮助！</p>
<h2 id="References" class="common-anchor-header">参考资料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Milvus 文档</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">GitHub 上的 Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">使用 Milvus Operator 安装 Milvus 集群</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">使用 Milvus Operator 配置对象存储</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">适用于 GKE 的工作负载身份联合</a></p></li>
</ul>
