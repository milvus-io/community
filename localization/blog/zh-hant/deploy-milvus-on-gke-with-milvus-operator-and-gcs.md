---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: 我如何透過 Milvus Operator 和 GCS 在 GKE 上部署 Milvus 3.0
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
desc: 我使用 GCS 和內嵌的 Woodpecker 在 GKE 上部署 Milvus，無需執行 MinIO、Kafka 或 Pulsar。
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>原文由 <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero 於 Qiita</a> 以日文發表，為 <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a> 的一部分。</em></p>
<p>當我需要建立向量搜尋時，我決定試著在 Google Kubernetes Engine（GKE）上自行託管 Milvus。</p>
<p>使用 Docker Compose，我可以在本地端很快地把 Milvus 跑起來。但當我開始考慮在 Kubernetes 上部署叢集時，我心裡浮現了幾個疑問。</p>
<ul>
<li><p>我必須自己執行 MinIO 嗎？</p></li>
<li><p>我也需要 Kafka 或 Pulsar 嗎？</p></li>
<li><p>我可以直接使用 Google Cloud Storage（GCS）嗎？</p></li>
</ul>
<p>我也真的不想管理服務帳戶的 JSON 金鑰。而且老實說，在 Kubernetes 上執行資料庫聽起來很費工。</p>
<p>我處理的大多數應用程式都是無狀態的。我希望需要管理的項目愈少愈好。</p>
<p>我使用 <strong>Milvus Operator</strong> 管理叢集，並使用 <strong>Workload Identity</strong> 授予其存取 <strong>GCS</strong> 的權限。使用 GCS 作為儲存、<strong>Woodpecker</strong> 作為預寫日誌，代表我不需要執行 MinIO、Kafka 或 Pulsar。接下來我會逐步說明我如何在 GKE 上把它們整合起來、我遇到哪些問題，以及我如何從自己的電腦上分別透過 REST API 和 Python SDK 確認連線。</p>
<h2 id="What-I-Built" class="common-anchor-header">我建置的架構<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以下是我的叢集架構。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>此圖簡化了搜尋路徑。StreamingNode 不一定會與同一個 QueryNode 搭配運作。</span>
  </span>
</p>
<table>
<thead>
<tr><th>元件</th><th>我的設定</th></tr>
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
<tr><td>物件儲存</td><td>Google Cloud Storage</td></tr>
<tr><td>預寫日誌（WAL）</td><td>內嵌模式的 Woodpecker</td></tr>
<tr><td>中繼資料</td><td>3 個 etcd 成員</td></tr>
<tr><td>GCS 驗證</td><td>Workload Identity</td></tr>
<tr><td>服務類型</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>我已將 Milvus 和 Milvus Operator 固定在我實際測試過的版本。如果你好奇為什麼我在兩個 QueryNode 之外還執行了兩個 StreamingNode，我會在 <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>步驟 4</strong></a> 中說明。</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">為什麼選擇這個架構<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">使用 Milvus Operator 管理部署<button data-href="#Managing-the-Deployment-with-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Milvus 叢集牽涉的元件相當多。想到要自己管理所有這些 Deployment、Service 和 StatefulSet，會不會讓你覺得有點眼花撩亂？我當時就是這樣。</p>
<p>這就是 <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a> 的用武之地。安裝之後，你可以定義像這樣的 Kubernetes 自訂資源（CR）。</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Operator 會讀取 CR，然後建立並管理 Milvus 所需的 Kubernetes 資源。如果你已經在操作 Kubernetes，這應該會讓你覺得相當熟悉。</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">使用 GCS 取代 MinIO<button data-href="#Using-GCS-Instead-of-MinIO" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>既然我已經在使用 Google Cloud，我想用 GCS 作為物件儲存。Milvus 支援外部物件儲存，所以我可以直接指向 GCS 儲存桶。這樣我就不用在叢集內設定 MinIO，也不必一直追蹤它還剩多少磁碟空間。</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">使用 Woodpecker 略過 Kafka 與 Pulsar<button data-href="#Skipping-Kafka-and-Pulsar-with-Woodpecker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>這是整個架構中我最喜歡的部分。</p><p>Milvus 使用預寫日誌（WAL）來確保資料的持久性，並在故障時進行復原。分散式部署傳統上會使用 Kafka 或 Pulsar 作為 WAL。</p>
<p>我選擇了 <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>，這是一個雲原生的 WAL 系統。在嵌入式模式下，Woodpecker 在 StreamingNode 內部執行，並將日誌寫入物件儲存。這表示我也可以將 GCS 用於 WAL。</p>
<p>以下是我最終得到的結果。</p>
<table>
<thead>
<tr><th>元件</th><th>我是否必須在叢集中執行它？</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>是</td></tr>
<tr><td>etcd</td><td>是</td></tr>
<tr><td>MinIO</td><td>否</td></tr>
<tr><td>Kafka</td><td>否</td></tr>
<tr><td>Pulsar</td><td>否</td></tr>
<tr><td>獨立的 Woodpecker 伺服器</td><td>否</td></tr>
</tbody>
</table>
<p>這是一份我可以接受的清單。</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">步驟 0：檢查您的 GKE 叢集<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我從一個現有的 GKE Standard 叢集開始。以下是您需要準備的項目。</p>
<ul>
<li><p>一個用於測試的 Google Cloud 專案，並啟用 IAM Service Account Credentials API</p></li>
<li><p>一個啟用 GKE Workload Identity Federation 的 GKE Standard 叢集</p></li>
<li><p>名為 <code translate="no">premium-rwo</code> 的 StorageClass</p></li>
<li><p><code translate="no">gcloud</code> CLI、<a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">GKE 驗證外掛程式</a>（<code translate="no">gke-gcloud-auth-plugin</code>）以及 <code translate="no">kubectl</code></p></li>
<li><p>設定 Identity and Access Management（IAM）及安裝自訂資源定義（CRD）的權限</p></li>
</ul>
<p>以下是我使用的節點池。節點數量是每個節點池在所有可用區中的總數。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>節點池</th><th>機器類型</th><th>節點數</th><th>元件</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>QueryNodes 負責處理搜尋請求。我為它們配置了獨立的節點池，以便在搜尋流量增長時可以獨立擴展。兩個 StreamingNode Pod 都放入了 <code translate="no">default-pool</code>。我使用了 Pod 反親和性（anti-affinity）將它們分散到不同的 Kubernetes 節點上。</p>
<p>如果你只是想試用看看，單一節點池搭配足夠的 CPU 和記憶體就可以了。請調整<a href="#Step-4-Configure-the-Milvus-Cluster">步驟 4</a> 中 YAML 的 <code translate="no">nodeSelector</code> 設定，以符合你的環境。如果你想像我一樣將三個 etcd Pod 分別放在不同的節點上，你仍然需要<strong>至少三個符合條件的 Kubernetes 節點</strong>。</p>
<blockquote>
<p><strong>關於成本的說明。</strong> 這是一個測試環境。GKE 節點、Persistent Disk 和 GCS 都會產生費用。我建議使用獨立的測試專案。</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">設定環境變數</h3><p>請根據你的環境更新下列數值。</p>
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
<p>如果你使用的是單一可用區（zonal）叢集，請將 <code translate="no">LOCATION</code> 設定為可用區名稱。</p>
<p>連線到 GKE，並檢查目前的 context、節點池、可用區和 StorageClass。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>如果你同時管理多個 Kubernetes 叢集，請花點時間確認目前連接的是哪一個。在部署資料庫<em>之後</em>才發現選錯叢集，那可就一點都不好玩了。</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">步驟 1：安裝 Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我使用 Milvus Operator 專案中的 manifest，搭配 <code translate="no">kubectl apply</code> 進行安裝。你不需要在本機安裝 Helm CLI。URL 中的 release tag 會將 Operator 固定在我測試過的版本上。</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>等待 Operator 啟動，然後確認 Kubernetes 已註冊 Milvus 資源。</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>你應該會看到類似以下的輸出。</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>我使用了 <code translate="no">milvus.io/v1beta1</code> 底下的 <code translate="no">Milvus</code> 資源。你可以在 <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus Operator 部署指南</a> 中找到完整的安裝說明。</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">步驟 2：為 Milvus 建立 GCS Bucket<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在與 GKE 叢集相同的區域中，為 Milvus 建立一個專用的 bucket。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>我使用了以下路徑來存放 Milvus 資料。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">步驟 3：使用 Workload Identity 授予 Milvus 存取 GCS 的權限<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>現在，Milvus pods 需要一種方式向 GCS 進行身分驗證。我原本可以為服務帳戶產生 JSON 金鑰，並將它儲存在 Kubernetes Secret 中。但我想避免管理長時間有效的金鑰，所以我使用了 Workload Identity。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Milvus pod 使用連結到 Google 服務帳戶的 Kubernetes 服務帳戶。IAM 控制該 Google 服務帳戶在儲存桶中可以執行的操作。</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">確認 Workload Identity 已啟用</h3><p>從叢集開始。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>如果 Workload Identity 已啟用，您應該會看到類似這樣的 workload pool 名稱。</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>接著檢查節點。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>在您計畫執行 Milvus 的節點上尋找 <code translate="no">true</code>。</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">建立 Google 服務帳戶</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">授予儲存桶存取權限</h3><p>首先，讓 Google 服務帳戶 (GSA) 讀取儲存桶中繼資料並列出物件。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>接著，授予它對 <code translate="no">milvus-data/</code> 下物件的讀寫存取權限。</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>這裡有一個值得注意的細節。GCS 在儲存桶層級授予 <code translate="no">storage.objects.list</code> 權限。即使有上述的前綴條件，該帳戶仍可看到<strong>整個儲存桶</strong>中物件的名稱及列出物件時回傳的中繼資料。這就是為什麼我為 Milvus 使用專用儲存桶的原因。</p>
<p>詳情請參閱 <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Cloud Storage 中的 IAM 條件</a>。</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">建立 Kubernetes 服務帳戶</h3><p>建立 Milvus pods 將使用的命名空間和 Kubernetes 服務帳戶 (KSA)。</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">連結兩個服務帳戶</h3><p>允許 KSA 以 GSA 的身分運作。</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>然後將註解新增至 KSA。</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>這樣就解決了驗證問題。我不需要建立 JSON 金鑰、存取金鑰或私密金鑰。</p>
<p>如果你仍然無法存取 GCS，請參閱下方<a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>「我卡住的地方」</strong></a>。Google 也記錄了此設定，見<a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation for GKE</a>。</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">步驟 4：設定 Milvus 叢集<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>最後，是時候設定 Milvus 了！</p>
<p>將以下內容儲存為 <code translate="no">milvus.yaml</code>。如果您在<a href="#Set-the-Environment-Variables">步驟 0</a> 中變更了 <code translate="no">NAMESPACE</code> 或 <code translate="no">KSA_NAME</code>，請在此更新 <code translate="no">metadata.namespace</code> 或 <code translate="no">spec.components.serviceAccountName</code> 以保持一致。如果您的節點池名稱不同，請更新所有三個 <code translate="no">nodeSelector</code> 項目，包括 etcd 的那個。<a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">步驟 5</a> 中的 <code translate="no">sed</code> 指令只會取代儲存桶名稱。</p>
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
<p>這 YAML 的內容可真不少！讓我們仔細看看其中的五個部分。</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">如果我使用的是 GCS，為什麼設定中會提到 MinIO？<button data-href="#Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>第一次看到這個時，我想：「等等，我到底還需不需要 MinIO？」</p>
<p>Milvus 使用 <code translate="no">minio</code> 區段來設定它與物件儲存的連線。在檔案稍早的地方，我告訴 Operator 使用外部儲存。</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>有了 <code translate="no">external: true</code>，Operator 就不會在叢集中部署 MinIO。這裡的 endpoint 是 GCS 的 S3 相容介面。</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Woodpecker 如何共用同一個儲存桶</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>又出現了 <code translate="no">minio</code>！這告訴內嵌的 Woodpecker 使用與 Milvus 相同的物件儲存。在我的案例中，WAL 也會進入 GCS。</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">為什麼我把三個 etcd Pod 放在不同的節點上</h3><p>etcd 保存叢集的中繼資料，所以我想確保三個成員都執行在不同的 Kubernetes 節點上。為此，我使用了硬性的 Pod 反親和性（hard pod anti-affinity）。</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>我也使用 <code translate="no">premium-rwo</code> StorageClass 為每個成員提供各自的持久磁碟。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">為什麼 QueryNode 要有自己的節點池</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>把 QueryNode 放在自己的節點池後，我就能在搜尋流量增加時，為它們提供更多資源，而不必擴充其他元件。</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">為什麼我也執行了兩個 StreamingNode Pod</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>這是我一開始忽略的部分。我原本計劃用兩個 QueryNode 來處理搜尋。一個 StreamingNode 應該就夠了，對吧？</p>
<p>事實證明，在我使用的 Milvus v3.0.6 設定中，StreamingNode 也會參與搜尋。我深入研究了 <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">QueryCoord 程式碼</a>，發現它在指派副本時，也會檢查有多少可用的 StreamingNode。</p>
<p><strong>要在這個設定中載入具有兩個副本的集合，我至少需要兩個 QueryNode 和兩個 StreamingNode。</strong> 在我的 YAML 中，<code translate="no">replicas</code> 欄位設定了每個元件的 Pod 數量。集合本身的副本數則需要另外設定。</p>
<p>每個 StreamingNode Pod 要求 <code translate="no">500m</code> 的 CPU 和 <code translate="no">2Gi</code> 的記憶體。加總起來就是一個 CPU 核心和 <code translate="no">4Gi</code> 的記憶體。由於反親和性規則，我需要在 <code translate="no">default-pool</code> 中有兩個不同的節點，每個節點都要有足夠的空間容納一個 Pod。</p>
<p>想進一步了解搜尋如何運作，請參閱 <a href="https://milvus.io/docs/data_processing.md">Milvus 中的資料處理</a>。</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">步驟 5：部署叢集並檢查其健康狀態<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>首先，用伺服器端的 dry run 檢查 YAML。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>對於新的 Milvus 資源，成功的試跑看起來像這樣。它告訴你 API 伺服器已接受該 manifest。Pod 尚未被排程。</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>我第一次部署使用了 <code translate="no">kubectl create</code>。如果已經存在相同名稱的 Milvus 資源，該指令會因錯誤而停止，並且不會更動它。我加入了 <code translate="no">--save-config</code>，以便日後可以使用 <code translate="no">kubectl apply</code> 來進行變更。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>現在輪到 Operator 接手了。讓我們觀察 Pod 啟動。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>過了一會兒，我看到的是這樣。</p>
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
<p>將 Milvus 和 etcd 合計起來，我總共有十個 Pod，全部都是 <code translate="no">Running</code>。一旦十個 Pod 都在 <code translate="no">READY</code> 欄位顯示 <code translate="no">1/1</code>，請按下 <code translate="no">Ctrl+C</code> 停止觀察。</p>
<table>
<thead>
<tr><th>元件</th><th>Pod 數量</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>總計</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>你看看，清單中完全沒有 MinIO、Kafka 或 Pulsar！</p>
<p>接下來，檢查 Milvus 本身的狀態。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>當 <code translate="no">STATUS</code> 顯示為 <code translate="no">Healthy</code> 時，表示叢集已通過 Operator 的健康檢查。</p>
<p>現在檢查持久磁碟區宣告（PVCs）。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>在我的叢集中，只有三個 etcd Pod 使用了持久磁碟區。</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">步驟 6：檢查 Pod 放置與服務暴露<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Pod 是否落在我想像的節點上？</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>我將 Pod 清單中的 <code translate="no">NODE</code> 欄位與節點清單進行比對，並檢查了三件事。</p>
<ul>
<li><p>三個 etcd Pod 分別在 <code translate="no">default-pool</code> 中的三個不同節點上執行。</p></li>
<li><p>兩個 StreamingNode Pod 分別在 <code translate="no">default-pool</code> 中的兩個不同節點上執行。</p></li>
<li><p>兩個 QueryNode Pod 分別在 <code translate="no">milvus-query</code> 中的兩個不同節點上執行。</p></li>
</ul>
<p>我不需要將 Milvus 公開到叢集外部，所以我將 Service 類型設為 <code translate="no">ClusterIP</code>。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>這裡要使用的 Service 是 <code translate="no">demo-milvus</code>。其 <code translate="no">TYPE</code> 是 <code translate="no">ClusterIP</code>，而 <code translate="no">EXTERNAL-IP</code> 顯示 <code translate="no">&lt;none&gt;</code>。Kubernetes 尚未為它指派外部 IP 位址。</p>
<p>此時，Milvus 的狀態為 <code translate="no">Healthy</code>，而我也已檢查過 Pod 的放置位置、etcd 的 PVC，以及 Service 的對外暴露方式。</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">步驟 7：從您的電腦連線至 Milvus<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>現在來看看我是否能真的從自己的電腦連線。</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">設定連接埠轉送</h3><p>透過 <code translate="no">kubectl port-forward</code>，我可以讓 Service 維持 <code translate="no">ClusterIP</code> 類型，同時還是能從本機連線到 Milvus。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>請保持該終端機開啟，然後在第二個終端機中執行接下來的指令。在這個測試環境中，我沒有啟用 Milvus 身分驗證。我使用 REST API 和 Python SDK 向 Milvus 查詢集合清單。</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">使用 REST API 測試連線</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>若 <code translate="no">code</code> 為 <code translate="no">0</code>，表示請求成功。我剛部署好 Milvus，所以資料庫是空的。這就是 <code translate="no">data</code> 會回傳空陣列的原因。</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">使用 PyMilvus 測試連線</h3><p>現在我們用 Python SDK 來取得相同的清單。</p>
<blockquote>
<p>為了預防起見，我會檢查已知漏洞，並鎖定一個已穩定運作至少兩週的特定版本。</p>
</blockquote>
<p><strong>編者按。</strong>這份 <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 安全公告</a>與 Python SDK 有關。此處使用的 Milvus v3.0.6 伺服器並未受到影響。為了避開 PyMilvus 3.0.6，本英文版的安裝指令會依公告建議鎖定 PyMilvus 3.0.7。</p>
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
<p>我得到 <code translate="no">[]</code>，與使用 REST API 時完全相同。我的電腦可以和 GKE 上的 Milvus 通訊了！</p>
<p>完成後，回到第一個終端機，按下 <code translate="no">Ctrl+C</code> 來停止連接埠轉送。</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">我卡在哪裡<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">我已啟用 Workload Identity 但仍無法存取 GCS</h3><p>在 GKE 叢集上啟用 Workload Identity 只是第一步。以下是我必須檢查的所有項目。</p>
<ul>
<li><p>GKE 叢集上的 workload pool</p></li>
<li><p>每個節點池上的 GKE metadata server</p></li>
<li><p>Kubernetes 服務帳號上的 annotation</p></li>
<li><p>Google 服務帳號上的 IAM 繫結</p></li>
<li><p>GCS 儲存桶上的 IAM 政策</p></li>
</ul>
<p>尤其是之後新增的節點池，很容易被忽略。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>在部署 Milvus 之前，我用了 Milvus pods 將使用的同一個服務帳號執行一個 Kubernetes Job，並讓它嘗試以下五種操作。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>操作</th><th>要檢查的權限</th></tr>
</thead>
<tbody>
<tr><td>取得儲存桶中繼資料</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>建立物件</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>列出物件</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>讀取物件</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>刪除物件</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>先測試這些項目，能讓我更輕鬆判斷該檢查 Milvus 設定，還是 IAM 設定。</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">我的測試容器找不到 Python</h3><p>我使用 Google Cloud CLI 容器映像檔來測試對 GCS 的存取，結果立刻遇到這個錯誤。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>我原本以為，如果 Google Cloud CLI 能運作，那一定可以執行 <code translate="no">python3</code>。這個映像檔確實附帶 Python，只是它的目錄不在 <code translate="no">PATH</code> 中。</p>
<p>我終於讓 Python 跑起來，結果卻看到這個。</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>我藉由將 <code translate="no">SSL_CERT_FILE</code> 設定為容器內 CA 憑證組合包的路徑來解決這個問題。</p>
<p>快速連線檢查就此泡湯。我那時候根本還沒啟動 Milvus！</p>
<h2 id="Cleaning-Up" class="common-anchor-header">清理<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>測試完成後，記得刪除你建立的資源。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>我在 YAML 中放了這兩個設定，以避免意外刪除資料。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>這表示即使你刪除 Milvus CR，etcd 資源和 PVC 仍會保留下來。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>若要移除整個測試環境，請檢查 Operator 管理的 etcd 資源，以及持久化磁碟、GCS 儲存桶、IAM 設定和 GKE 節點。特別留意那些磁碟，即使閒置不使用，仍會持續向你收費。</p><h2 id="What-I-Learned" class="common-anchor-header">我學到的東西<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>回顧我一開始時的問題，以下是我最終如何在 GKE 上運行 Milvus 3.0 的。</p>
<table>
<thead>
<tr><th>我想做的事</th><th>我使用的工具</th></tr>
</thead>
<tbody>
<tr><td>讓叢集在 Kubernetes 上更容易管理</td><td>Milvus Operator</td></tr>
<tr><td>將物件儲存管理交給 Google Cloud</td><td>GCS</td></tr>
<tr><td>避免執行 Kafka 或 Pulsar</td><td>內嵌式 Woodpecker</td></tr>
<tr><td>避免管理長期有效的金鑰</td><td>Workload Identity</td></tr>
<tr><td>獨立擴展搜尋</td><td>專門用於 QueryNode 的節點池</td></tr>
<tr><td>準備載入具有兩個副本的 collection</td><td>兩個 QueryNode 和兩個 StreamingNode</td></tr>
<tr><td>讓 Service 不暴露在公共網際網路上</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>我一開始以為，在 Kubernetes 上運行分散式向量資料庫會是一件棘手的事。</p>
<p>當我實際嘗試後，Milvus Operator 負責管理元件，而使用 GCS 和 Woodpecker 讓我需要維護的基礎架構少了很多。</p>
<p>在正式環境中執行之前，我仍然需要處理備份、監控、身分驗證、網路存取控制、每個元件的冗餘，以及負載測試。</p>
<p>但以第一次自行託管 Milvus 來說，這比我預期的要容易得多。</p>
<p>如果你正在尋找在 GKE 上執行向量資料庫的方法，或考慮自行託管 Milvus，希望這篇文章對你有幫助！</p>
<h2 id="References" class="common-anchor-header">參考資料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Milvus 文件</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">GitHub 上的 Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">使用 Milvus Operator 安裝 Milvus 叢集</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">使用 Milvus Operator 設定物件儲存</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">適用於 GKE 的 Workload Identity Federation</a></p></li>
</ul>
