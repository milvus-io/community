---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Milvus Operator와 GCS를 사용하여 GKE에 Milvus 3.0을 배포한 방법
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
  저는 GCS와 임베디드 Woodpecker를 사용하여 MinIO, Kafka 또는 Pulsar를 실행하지 않고 GKE에 Milvus를
  배포했습니다.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>원문은 <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero가 Qiita에 게시한</a> <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a>의 일부로 일본어로 공개되었습니다.</em></p>
<p>벡터 검색을 구축해야 할 일이 생겨서 Google Kubernetes Engine(GKE)에 Milvus를 직접 호스팅해 보기로 했습니다.</p>
<p>Docker Compose를 사용하면 로컬에서 Milvus를 금방 실행할 수 있었습니다. 그런데 Kubernetes에 클러스터를 배포하려고 생각하기 시작하자 몇 가지 궁금증이 생겼습니다.</p>
<ul>
<li><p>MinIO도 직접 실행해야 하나?</p></li>
<li><p>Kafka나 Pulsar도 필요한가?</p></li>
<li><p>Google Cloud Storage(GCS)를 그냥 써도 되지 않나?</p></li>
</ul>
<p>서비스 계정의 JSON 키를 관리하고 싶지도 않았습니다. 그리고 솔직히 Kubernetes에서 데이터베이스를 운영하는 건 꽤 많은 작업이 될 것 같았습니다.</p>
<p>제가 작업하는 대부분의 애플리케이션은 상태가 없습니다(stateless). 관리해야 할 항목 목록은 최대한 짧게 유지하고 싶었습니다.</p>
<p>클러스터 관리는 <strong>Milvus Operator</strong>를 사용하고, GCS 접근 권한은 <strong>Workload Identity</strong>로 부여했습니다. 스토리지로는 <strong>GCS</strong>를, write-ahead log로는 <strong>Woodpecker</strong>를 사용해서 MinIO, Kafka, Pulsar를 실행할 필요가 없었습니다. GKE에서 이 구성 요소들을 어떻게 조합했는지, 어떤 문제에 부딪혔는지, 그리고 컴퓨터에서 REST API와 Python SDK로 연결을 어떻게 확인했는지 차근차근 설명하겠습니다.</p>
<h2 id="What-I-Built" class="common-anchor-header">구성한 내용<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>제가 구성한 클러스터는 다음과 같습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="이 다이어그램은 검색 경로를 단순화한 것입니다. StreamingNode가 항상 동일한 QueryNode와 함께 동작하는 것은 아닙니다." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>이 다이어그램은 검색 경로를 단순화한 것입니다. StreamingNode가 항상 동일한 QueryNode와 함께 동작하는 것은 아닙니다.</span>
  </span>
</p>
<table>
<thead>
<tr><th>구성 요소</th><th>제 설정</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>배포 관리</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>객체 스토리지</td><td>Google Cloud Storage</td></tr>
<tr><td>Write-ahead log(WAL)</td><td>Woodpecker(임베디드 모드)</td></tr>
<tr><td>메타데이터</td><td>etcd 3개 멤버</td></tr>
<tr><td>GCS 인증</td><td>Workload Identity</td></tr>
<tr><td>서비스 유형</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Milvus와 Milvus Operator는 제가 테스트한 버전으로 고정했습니다. StreamingNode를 2개, QueryNode도 2개를 실행한 이유가 궁금하시다면 <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>4단계</strong></a>에서 설명하겠습니다.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">이 구성을 선택한 이유<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Milvus Operator로 배포 관리하기</h3><p>Milvus 클러스터는 관리해야 할 요소가 꽤 많습니다. 이 모든 Deployment, Service, StatefulSet를 직접 관리해야 한다고 생각하면 머리가 아찔하지 않나요? 저는 그랬습니다.</p>
<p>바로 그때 <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>가 필요합니다. 설치하고 나면 다음과 같은 Kubernetes 커스텀 리소스(CR)를 정의할 수 있습니다.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Operator는 CR을 읽고 Milvus에 필요한 Kubernetes 리소스를 생성하고 관리합니다. 이미 Kubernetes를 다뤄봤다면 꽤 익숙하게 느껴질 것입니다.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">MinIO 대신 GCS 사용하기</h3><p>어차피 Google Cloud를 사용하고 있었기 때문에 객체 스토리지로 GCS를 사용하고 싶었습니다. Milvus는 외부 객체 스토리지를 지원하므로 GCS 버킷을 바로 지정할 수 있습니다. 덕분에 클러스터 안에 MinIO를 설치하고 남은 디스크 공간을 추적하는 수고를 덜 수 있었습니다.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Woodpecker로 Kafka와 Pulsar 건너뛰기</h3><p>이것이 전체 구성에서 제가 가장 마음에 들어 한 부분이었습니다.</p><p>Milvus는 데이터를 영구적으로 유지하고 장애로부터 복구하기 위해 WAL(Write-Ahead Log)을 사용합니다. 분산 배포에서는 전통적으로 WAL에 Kafka 또는 Pulsar를 사용했습니다.</p>
<p>저는 클라우드 네이티브 WAL 시스템인 <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>를 선택했습니다. 임베디드 모드에서 Woodpecker는 StreamingNode 내부에서 실행되며 로그를 객체 스토리지에 기록합니다. 즉, WAL에도 GCS를 사용할 수 있다는 뜻이었습니다.</p>
<p>그 결과 제가 실행해야 할 것은 다음과 같습니다.</p>
<table>
<thead>
<tr><th>구성 요소</th><th>클러스터에서 실행해야 했나요?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>예</td></tr>
<tr><td>etcd</td><td>예</td></tr>
<tr><td>MinIO</td><td>아니요</td></tr>
<tr><td>Kafka</td><td>아니요</td></tr>
<tr><td>Pulsar</td><td>아니요</td></tr>
<tr><td>별도의 Woodpecker 서버</td><td>아니요</td></tr>
</tbody>
</table>
<p>이 정도면 감당할 수 있는 목록이었습니다.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">0단계. GKE 클러스터 확인<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>저는 기존 GKE Standard 클러스터로 시작했습니다. 이 글을 따라 하려면 다음 항목이 필요합니다.</p>
<ul>
<li><p>IAM 서비스 계정 자격 증명 API가 사용 설정된 테스트용 Google Cloud 프로젝트</p></li>
<li><p>GKE용 Workload Identity Federation이 사용 설정된 GKE Standard 클러스터</p></li>
<li><p><code translate="no">premium-rwo</code> StorageClass</p></li>
<li><p><code translate="no">gcloud</code> CLI, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">GKE 인증 플러그인</a>(<code translate="no">gke-gcloud-auth-plugin</code>), <code translate="no">kubectl</code></p></li>
<li><p>Identity and Access Management(IAM)를 구성하고 사용자 정의 리소스 정의(CRD)를 설치할 수 있는 권한</p></li>
</ul>
<p>제가 사용한 노드 풀은 다음과 같습니다. 노드 수는 모든 영역에 걸친 각 풀의 총합입니다.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>노드 풀</th><th>머신 유형</th><th>노드 수</th><th>구성 요소</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>QueryNodes는 검색 요청을 처리합니다. 검색 트래픽이 증가함에 따라 독립적으로 확장할 수 있도록 QueryNodes 전용 노드 풀을 구성했습니다. 두 StreamingNode 파드는 모두 <code translate="no">default-pool</code>에 배치했습니다. 파드 안티-어피니티(anti-affinity)를 사용해 서로 다른 Kubernetes 노드에 유지했습니다.</p>
<p>이 구성을 시험해 보려면 충분한 CPU와 메모리를 갖춘 단일 노드 풀로 충분합니다. <a href="#Step-4-Configure-the-Milvus-Cluster">4단계</a>의 YAML에서 <code translate="no">nodeSelector</code> 설정을 사용자 환경에 맞게 조정하세요. 제가 한 것처럼 etcd 파드 3개를 각각 별도의 노드에 배치하려면 여전히 <strong>최소 3개의 적격 Kubernetes 노드</strong>가 필요합니다.</p>
<blockquote>
<p><strong>비용에 대한 참고 사항.</strong> 이는 테스트 환경입니다. GKE 노드, Persistent Disk, GCS 모두 비용이 발생합니다. 전용 테스트 프로젝트를 사용하는 것을 권장합니다.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">환경 변수 설정</h3><p>이 값을 사용자 환경에 맞게 업데이트하세요.</p>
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
<p>영역(zone) 단위 클러스터를 사용하는 경우 <code translate="no">LOCATION</code>을 영역 이름으로 설정하세요.</p>
<p>GKE에 연결하고 현재 컨텍스트, 노드 풀, 영역, StorageClass를 확인합니다.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>여러 Kubernetes 클러스터를 사용한다면, 현재 연결된 클러스터가 어떤 것인지 잠시 확인해 보세요. 데이터베이스를 배포한 <em>후에</em> 잘못된 클러스터를 선택했음을 알게 되면 곤란하니까요.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">1단계. Milvus Operator 설치<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>저는 Milvus Operator 프로젝트의 매니페스트로 <code translate="no">kubectl apply</code>를 사용했습니다. Helm CLI를 로컬에 설치할 필요는 없습니다. URL의 릴리스 태그는 제가 테스트한 버전으로 Operator를 고정합니다.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Operator가 시작될 때까지 기다린 다음, Kubernetes가 Milvus 리소스를 등록했는지 확인합니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>다음과 같은 결과가 표시됩니다.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>저는 <code translate="no">milvus.io/v1beta1</code>의 <code translate="no">Milvus</code> 리소스를 사용했습니다. 전체 설치 지침은 <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus Operator 배포 가이드</a>에서 확인할 수 있습니다.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">2단계. Milvus용 GCS 버킷 생성<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>GKE 클러스터와 동일한 리전에 Milvus 전용 버킷을 생성합니다.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Milvus 데이터에 다음 경로를 사용했습니다.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">3단계. Workload Identity로 Milvus에 GCS 액세스 권한 부여<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이제 Milvus 파드가 GCS에 인증할 방법이 필요합니다. 서비스 계정용 JSON 키를 생성해 Kubernetes Secret에 저장할 수도 있었습니다. 하지만 장기 유지 키 관리를 피하고 싶어서 Workload Identity를 사용했습니다.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Milvus 포드는 Google 서비스 계정에 연결된 Kubernetes 서비스 계정을 사용합니다. IAM은 해당 Google 서비스 계정이 버킷에서 수행할 수 있는 작업을 제어합니다.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Workload Identity가 활성화되어 있는지 확인</h3><p>클러스터부터 시작합니다.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Workload Identity가 활성화되어 있다면 다음과 같은 워크로드 풀 이름이 표시됩니다.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>이제 노드를 확인합니다.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Milvus를 실행하려는 노드에서 <code translate="no">true</code>를 찾으세요.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Google 서비스 계정 만들기</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">버킷에 액세스 권한 부여</h3><p>먼저 Google 서비스 계정(GSA)이 버킷 메타데이터를 읽고 객체를 나열할 수 있도록 합니다.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>다음으로 <code translate="no">milvus-data/</code> 아래의 객체에 대한 읽기 및 쓰기 액세스 권한을 부여합니다.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>여기서 주목할 만한 세부 사항이 있습니다. GCS는 버킷 수준에서 <code translate="no">storage.objects.list</code>를 부여합니다. 위의 접두어 조건이 있어도 계정은 전체 버킷에 걸쳐 객체를 나열할 때 반환되는 객체 이름과 메타데이터를 볼 수 있습니다. 이것이 제가 Milvus 전용 버킷을 사용한 이유입니다.</p>
<p>자세한 내용은 <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Cloud Storage의 IAM 조건</a>을 참조하세요.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Kubernetes 서비스 계정 만들기</h3><p>Milvus 포드가 사용할 네임스페이스와 Kubernetes 서비스 계정(KSA)을 만듭니다.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">두 서비스 계정 연결</h3><p>KSA가 GSA로 작동하도록 허용합니다.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>그런 다음 KSA에 어노테이션을 추가합니다.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>이렇게 하면 인증이 해결됩니다. JSON 키나 액세스 키, 시크릿 키를 만들 필요가 없습니다.</p>
<p>여전히 GCS에 액세스할 수 없다면 아래의 <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>“내가 막힌 부분”</strong></a>을 참조하세요. Google은 <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">GKE용 Workload Identity Federation</a>에서도 이 설정을 문서화하고 있습니다.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">4단계. Milvus 클러스터 구성<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>드디어 Milvus를 구성할 차례입니다!</p>
<p>다음 내용을 <code translate="no">milvus.yaml</code>로 저장합니다. <a href="#Set-the-Environment-Variables">0단계</a>에서 <code translate="no">NAMESPACE</code> 또는 <code translate="no">KSA_NAME</code>을 변경했다면 여기의 <code translate="no">metadata.namespace</code> 또는 <code translate="no">spec.components.serviceAccountName</code>도 일치하도록 업데이트하세요. 노드 풀 이름이 다르다면 etcd용 항목을 포함해 세 개의 <code translate="no">nodeSelector</code> 항목을 모두 업데이트하세요. <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">5단계</a>의 <code translate="no">sed</code> 명령은 버킷 이름만 교체합니다.</p>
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
<p>YAML이 꽤 길죠! 다섯 가지 부분을 자세히 살펴보겠습니다.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">GCS를 사용하는데 왜 구성에 MinIO라고 표시될까요?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>이것을 처음 봤을 때, “잠깐, 결국 MinIO가 필요한 건가?”라고 생각했습니다.</p>
<p>Milvus는 <code translate="no">minio</code> 섹션을 사용하여 객체 스토리지 연결을 구성합니다. 파일에서 조금 더 위쪽에서 Operator에게 외부 스토리지를 사용하도록 지시했습니다.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">external: true</code>로 설정하면 Operator는 클러스터에 MinIO를 배포하지 않습니다. 여기서 endpoint는 GCS의 S3 호환 인터페이스입니다.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Woodpecker가 동일한 버킷을 공유하는 방법</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>또 <code translate="no">minio</code>가 나옵니다! 이것은 내장된 Woodpecker가 Milvus와 동일한 객체 스토리지를 사용하도록 지시합니다. 제 경우 WAL도 GCS에 저장됩니다.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">세 개의 etcd Pod를 서로 다른 노드에 배치한 이유</h3><p>etcd는 클러스터의 메타데이터를 보관하므로 세 구성원 모두 서로 다른 Kubernetes 노드에서 실행되도록 하고 싶었습니다. 이를 위해 하드 파드 안티-어피니티(hard pod anti-affinity)를 사용했습니다.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>또한 각 구성원에게 <code translate="no">premium-rwo</code> StorageClass를 사용하는 전용 영구 디스크를 할당했습니다.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">QueryNode에 자체 노드 풀을 두는 이유</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>QueryNode를 전용 풀에 두면 검색 트래픽이 증가할 때 다른 구성 요소를 확장하지 않고도 QueryNode에 더 많은 리소스를 제공할 수 있습니다.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">StreamingNode Pod도 두 개 실행한 이유</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>이 부분이 처음에 놓쳤던 부분입니다. 검색을 처리하기 위해 QueryNode 두 개를 계획했습니다. StreamingNode 하나면 충분하리라 생각했습니다. 맞죠?</p>
<p>알고 보니 제 Milvus v3.0.6 환경에서는 StreamingNode도 검색에 참여합니다. <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">QueryCoord 코드</a>를 자세히 살펴보니, 복제본을 할당할 때 사용 가능한 StreamingNode 수량도 확인한다는 것을 발견했습니다.</p>
<p><strong>이 구성에서 두 개의 복제본으로 컬렉션을 로드하려면 최소한 두 개의 QueryNode와 두 개의 StreamingNode가 필요합니다.</strong> YAML의 <code translate="no">replicas</code> 필드는 각 구성 요소의 Pod 수를 설정합니다. 컬렉션의 복제본 수는 별도로 설정합니다.</p>
<p>각 StreamingNode Pod는 <code translate="no">500m</code> CPU와 <code translate="no">2Gi</code> 메모리를 요청합니다. 합계로는 CPU 코어 1개와 <code translate="no">4Gi</code> 메모리가 됩니다. 안티 어피니티 규칙 때문에 <code translate="no">default-pool</code>에서 서로 다른 두 노드가 필요했고, 각 노드에 Pod 하나를 수용할 충분한 공간이 있어야 했습니다.</p>
<p>검색 작동 방식에 대한 자세한 내용은 <a href="https://milvus.io/docs/data_processing.md">Milvus의 데이터 처리</a>를 참조하세요.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">5단계. 클러스터 배포 및 상태 확인<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>먼저 서버 측 dry run으로 YAML을 확인합니다.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>새 Milvus 리소스의 경우, 성공적인 드라이 런은 다음과 같은 형태입니다. 이는 API 서버가 매니페스트를 수락했음을 알려줍니다. 아직 파드가 스케줄되지는 않았습니다.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>첫 배포에는 <code translate="no">kubectl create</code>를 사용했습니다. 같은 이름의 Milvus 리소스가 이미 존재하면 명령이 오류와 함께 중단되고 해당 리소스는 그대로 둡니다. 나중에 변경 사항을 적용할 때 <code translate="no">kubectl apply</code>를 사용할 수 있도록 <code translate="no">--save-config</code>를 포함했습니다.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>이제 Operator가 작업을 이어받습니다. 파드가 생성되는 것을 지켜보겠습니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>잠시 후, 다음과 같이 표시되었습니다.</p>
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
<p>Milvus와 etcd를 합쳐 총 10개의 파드가 있었고 모두 <code translate="no">Running</code> 상태였습니다. 10개 파드가 모두 <code translate="no">READY</code> 열에 <code translate="no">1/1</code>로 표시되면 <code translate="no">Ctrl+C</code>를 눌러 감시를 중지합니다.</p>
<table>
<thead>
<tr><th>구성 요소</th><th>파드</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>합계</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>보세요. 목록에는 MinIO, Kafka, Pulsar가 전혀 없습니다!</p>
<p>다음으로 Milvus 자체의 상태를 확인합니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">STATUS</code>가 <code translate="no">Healthy</code>로 표시되면 클러스터가 Operator의 상태 점검을 통과한 것입니다.</p>
<p>이제 퍼시스턴트 볼륨 클레임(PVC)을 확인합니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>제 클러스터에서는 세 개의 etcd 파드만 영구 볼륨을 사용했습니다.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">6단계: 파드 배치 및 서비스 노출 확인<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>파드가 의도한 노드에 배치되었나요?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>파드 목록의 <code translate="no">NODE</code> 열과 노드 목록을 비교하여 세 가지를 확인했습니다.</p>
<ul>
<li><p>세 개의 etcd 파드가 <code translate="no">default-pool</code>의 서로 다른 세 노드에서 실행되었습니다.</p></li>
<li><p>두 개의 StreamingNode 파드가 <code translate="no">default-pool</code>의 서로 다른 두 노드에서 실행되었습니다.</p></li>
<li><p>두 개의 QueryNode 파드가 <code translate="no">milvus-query</code>의 서로 다른 두 노드에서 실행되었습니다.</p></li>
</ul>
<p>클러스터 외부에 Milvus를 노출할 필요가 없어서 Service 유형을 <code translate="no">ClusterIP</code>로 설정했습니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>여기서 사용할 Service는 <code translate="no">demo-milvus</code>입니다. <code translate="no">TYPE</code>은 <code translate="no">ClusterIP</code>이고, <code translate="no">EXTERNAL-IP</code>는 <code translate="no">&lt;none&gt;</code>으로 표시됩니다. Kubernetes가 외부 IP 주소를 할당하지 않았습니다.</p>
<p>이 시점에서 Milvus는 <code translate="no">Healthy</code> 상태였고, 저는 파드 배치, etcd PVC, 그리고 Service가 어떻게 노출되었는지 확인했습니다.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">7단계: 컴퓨터에서 Milvus에 연결하기<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이제 실제로 내 컴퓨터에서 연결할 수 있는지 확인할 차례였습니다.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">포트 포워딩 설정</h3><p><code translate="no">kubectl port-forward</code>를 사용하면 Service를 <code translate="no">ClusterIP</code>로 유지하면서도 로컬에서 Milvus에 연결할 수 있었습니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>그 터미널을 열어 둔 채로 두 번째 터미널에서 다음 명령을 실행하세요. 저는 이 테스트 환경에서 Milvus 인증을 활성화하지 않았습니다. REST API와 Python SDK를 사용하여 Milvus에 컬렉션 목록을 요청했습니다.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">REST API로 연결 테스트</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p><code translate="no">code</code>가 <code translate="no">0</code>이면 요청이 성공했음을 의미합니다. Milvus를 방금 배포했기 때문에 데이터베이스는 비어 있었습니다. 그래서 <code translate="no">data</code>가 빈 배열로 반환된 것입니다.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">PyMilvus로 연결 테스트</h3><p>Python SDK로도 동일한 목록을 가져와 보겠습니다.</p>
<blockquote>
<p>예방 차원에서 알려진 취약점을 확인하고, 최소 2주 동안 문제없이 사용된 특정 안정 버전을 고정했습니다.</p>
</blockquote>
<p><strong>편집자 주.</strong> <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 보안 권고</a>는 Python SDK에 관한 것입니다. 여기서 사용된 Milvus v3.0.6 서버는 영향을 받지 않았습니다. PyMilvus 3.0.6을 피하기 위해, 이 영문판의 설치 명령은 권고에서 권장하는 대로 PyMilvus 3.0.7을 고정합니다.</p>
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
<p>REST API에서와 마찬가지로 <code translate="no">[]</code>를 받았습니다. 이제 내 컴퓨터가 GKE의 Milvus와 통신할 수 있었습니다!</p>
<p>작업이 끝나면 첫 번째 터미널로 돌아가 <code translate="no">Ctrl+C</code>를 눌러 포트 포워딩을 중지하세요.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">내가 막힌 부분<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Workload Identity를 활성화했지만 여전히 GCS에 접근할 수 없었습니다</h3><p>GKE 클러스터에서 Workload Identity를 활성화하는 것은 첫 단계에 불과했습니다. 제가 확인해야 했던 모든 항목은 다음과 같습니다.</p>
<ul>
<li><p>GKE 클러스터의 워크로드 풀</p></li>
<li><p>각 노드 풀의 GKE 메타데이터 서버</p></li>
<li><p>Kubernetes 서비스 계정의 애너테이션</p></li>
<li><p>Google 서비스 계정의 IAM 바인딩</p></li>
<li><p>GCS 버킷의 IAM 정책</p></li>
</ul>
<p>나중에 추가한 노드 풀은 특히 놓치기 쉽습니다.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Milvus를 배포하기 전에 Milvus 파드가 사용할 동일한 서비스 계정으로 Kubernetes Job을 실행했습니다. 그 Job에서 다음 다섯 가지 작업을 시도하도록 했습니다.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>작업</th><th>확인할 권한</th></tr>
</thead>
<tbody>
<tr><td>버킷 메타데이터 가져오기</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>객체 생성</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>객체 나열</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>객체 읽기</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>객체 삭제</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>이 작업들을 먼저 테스트하면 Milvus 설정을 확인해야 하는지 IAM 설정을 확인해야 하는지 훨씬 쉽게 알 수 있었습니다.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">내 테스트 컨테이너가 Python을 찾지 못했습니다</h3><p>Google Cloud CLI 컨테이너 이미지를 사용해 GCS 접근을 테스트하다가 바로 이 오류를 만났습니다.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Google Cloud CLI가 작동한다면 당연히 <code translate="no">python3</code>도 실행할 수 있을 거라고 생각했습니다. 이미지에는 Python이 포함되어 있었습니다. 다만 그 디렉터리가 <code translate="no">PATH</code>에 없었을 뿐입니다.</p>
<p>마침내 Python을 실행하는 데 성공했지만, 이 오류를 마주했습니다.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>컨테이너 내부의 CA 인증서 번들 경로로 <code translate="no">SSL_CERT_FILE</code>을 설정하여 해결했습니다.</p>
<p>빠른 연결 확인은커녕, 아직 Milvus도 시작하지 못했습니다!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">정리하기<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>테스트가 끝나면 생성한 리소스를 삭제하는 것을 잊지 마세요.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>실수로 데이터를 삭제하지 않도록 YAML에 다음 두 가지 설정을 넣었습니다.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>즉, Milvus CR을 삭제한 후에도 etcd 리소스와 PVC가 남아 있습니다.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>전체 테스트 환경을 제거하려면 Operator가 관리하던 etcd 리소스와 영구 디스크, GCS 버킷, IAM 설정, GKE 노드를 확인하세요. 특히 디스크를 주의 깊게 살펴보세요. 사용하지 않는 상태로 방치해도 계속 비용이 청구됩니다.</p><h2 id="What-I-Learned" class="common-anchor-header">배운 점<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>처음 시작할 때 가졌던 궁금증을 돌아보면, 결국 GKE에서 Milvus 3.0을 이렇게 운영하게 되었습니다.</p>
<table>
<thead>
<tr><th>하고 싶었던 것</th><th>사용한 것</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes에서 클러스터를 더 쉽게 관리하기</td><td>Milvus Operator</td></tr>
<tr><td>객체 스토리지 관리는 Google Cloud에 맡기기</td><td>GCS</td></tr>
<tr><td>Kafka나 Pulsar 실행 피하기</td><td>임베디드 Woodpecker</td></tr>
<tr><td>장기 키 관리 피하기</td><td>Workload Identity</td></tr>
<tr><td>검색을 독립적으로 확장하기</td><td>QueryNodes 전용 노드 풀</td></tr>
<tr><td>두 개의 레플리카로 컬렉션 로드 준비</td><td>QueryNodes 2개와 StreamingNodes 2개</td></tr>
<tr><td>서비스를 공개 인터넷에 노출하지 않기</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>저는 Kubernetes에서 분산 벡터 데이터베이스를 운영하는 것이 꽤 까다로울 것이라고 생각하며 시작했습니다.</p>
<p>실제로 해보니 Milvus Operator가 컴포넌트 관리를 대신 처리해 주었고, GCS와 Woodpecker를 사용하면서 관리할 인프라가 훨씬 줄었습니다.</p>
<p>프로덕션에 적용하기 전에 백업, 모니터링, 인증, 네트워크 접근 제어, 각 컴포넌트의 이중화, 부하 테스트 등을 여전히 정리해 두고 싶습니다.</p>
<p>하지만 Milvus를 직접 호스팅하는 첫 시도치고는 예상보다 훨씬 수월했습니다.</p>
<p>GKE에서 벡터 데이터베이스를 운영하려고 하거나 Milvus를 직접 호스팅할 계획이라면, 이 글이 도움이 되길 바랍니다!</p>
<h2 id="References" class="common-anchor-header">참고 자료<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Milvus 문서</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">GitHub의 Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus Operator로 Milvus 클러스터 설치하기</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Milvus Operator로 객체 스토리지 구성하기</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">GKE용 Workload Identity Federation</a></p></li>
</ul>
