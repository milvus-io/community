---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Milvus OperatorとGCSを使ってGKEにMilvus 3.0をデプロイした方法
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
desc: GCSと組み込みのWoodpeckerを使用して、MinIO、Kafka、Pulsarを実行せずにGKE上にMilvusをデプロイしました。
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>この記事は、もともと日本語で<a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">Qiitaの@mangohero</a>によって<a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a>の一環として公開されました。</em></p>
<p>ベクトル検索をセットアップする必要があったとき、Google Kubernetes Engine（GKE）上で自分でMilvusをホスティングしてみることにしました。</p>
<p>Docker Composeを使えば、あっという間にローカルでMilvusを起動できました。しかし、Kubernetes上でクラスタをデプロイすることを考え始めると、いくつか疑問が出てきました。</p>
<ul>
<li><p>MinIOも自分で動かす必要があるのか？</p></li>
<li><p>KafkaやPulsarも必要になるのか？</p></li>
<li><p>Google Cloud Storage（GCS）をそのまま使えないのか？</p></li>
</ul>
<p>また、サービスアカウントのJSONキーを管理したくありませんでした。正直なところ、Kubernetes上でデータベースを運用するのは大変そうに思えました。</p>
<p>私が扱うアプリケーションのほとんどはステートレスです。管理すべきものをできるだけ少なくしたかったのです。</p>
<p>クラスタ管理には<strong>Milvus Operator</strong>を、<strong>GCS</strong>へのアクセス権を付与するには<strong>Workload Identity</strong>を使いました。ストレージにGCS、書き込み前ログに<strong>Woodpecker</strong>を使うことで、MinIO、Kafka、Pulsarを動かす必要がなくなりました。GKE上での構築方法、つまずいたポイント、そして自分のPCからREST APIとPython SDKの両方で接続を確認した方法を順を追って説明します。</p>
<h2 id="What-I-Built" class="common-anchor-header">構築したもの<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>クラスタの構成は次のとおりです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>この図は検索パスを簡略化しています。StreamingNodeは常に同じQueryNodeと連携するとは限りません。</span>
  </span>
</p>
<table>
<thead>
<tr><th>コンポーネント</th><th>私の構成</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>デプロイ管理</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>オブジェクトストレージ</td><td>Google Cloud Storage</td></tr>
<tr><td>書き込み前ログ（WAL）</td><td>組み込みモードのWoodpecker</td></tr>
<tr><td>メタデータ</td><td>etcdメンバー3つ</td></tr>
<tr><td>GCS認証</td><td>Workload Identity</td></tr>
<tr><td>サービス種別</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Milvus と Milvus Operator は、私がテストしたバージョンに固定しています。StreamingNodeを2つとQueryNodeを2つ動かした理由が気になる方は、<a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>ステップ4</strong></a>で説明します。</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">この構成を選んだ理由<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Milvus Operatorによるデプロイ管理</h3><p>Milvusクラスタには、動く部品がかなりたくさんあります。それらすべてのDeployment、Service、StatefulSetを自分で管理することを考えると、少し頭がクラクラしませんか？私はしました。</p>
<p>そこで登場するのが<a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>です。これをインストールすると、次のようなKubernetesカスタムリソース（CR）を定義できます。</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>OperatorはCRを読み取り、Milvusが必要とするKubernetesリソースを作成・管理します。すでにKubernetesを扱ったことがあれば、かなり馴染みやすいはずです。</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">MinIOの代わりにGCSを使う</h3><p>すでにGoogle Cloudを使っていたので、オブジェクトストレージにはGCSを使いたいと思いました。Milvusは外部オブジェクトストレージをサポートしているため、そのままGCSバケットを指定できます。これで、クラスタ内にMinIOを構築したり、残りのディスク容量を気にしたりする手間がなくなりました。</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">WoodpeckerでKafkaとPulsarをスキップ</h3><p>これはこの構成全体の中で、私が一番気に入った部分です。</p><p>Milvusはwrite-ahead log (WAL)を使用してデータの永続性を確保し、障害から回復します。分散デプロイメントでは、従来はKafkaまたはPulsarがWALに使用されてきました。</p>
<p>私はクラウドネイティブなWALシステムである<a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>を採用しました。組み込みモードでは、WoodpeckerはStreamingNode内で実行され、ログをオブジェクトストレージに書き込みます。つまり、WALにもGCSを使用できるということでした。</p>
<p>その結果、私に残されたものは次のとおりです。</p>
<table>
<thead>
<tr><th>コンポーネント</th><th>クラスタ内で実行する必要がありましたか？</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>はい</td></tr>
<tr><td>etcd</td><td>はい</td></tr>
<tr><td>MinIO</td><td>いいえ</td></tr>
<tr><td>Kafka</td><td>いいえ</td></tr>
<tr><td>Pulsar</td><td>いいえ</td></tr>
<tr><td>独立したWoodpeckerサーバー</td><td>いいえ</td></tr>
</tbody>
</table>
<p>これなら受け入れられるリストでした。</p><h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">ステップ 0. GKE クラスターを確認する<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私は既存のGKE Standardクラスターから始めました。以下が、この手順を追うために必要なものです。</p><ul>
<li><p>IAM Service Account Credentials API を有効にしたテスト用の Google Cloud プロジェクト</p></li>
<li><p>Workload Identity Federation for GKE を有効にした GKE Standard クラスタ</p></li>
<li><p><code translate="no">premium-rwo</code> StorageClass</p></li>
<li><p><code translate="no">gcloud</code> CLI、<a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">GKE 認証プラグイン</a>（<code translate="no">gke-gcloud-auth-plugin</code>）、および <code translate="no">kubectl</code></p></li>
<li><p>Identity and Access Management（IAM）を構成し、カスタムリソース定義（CRD）をインストールする権限</p></li>
</ul>
<p>使用したノードプールは次のとおりです。ノード数は、各プールの全ゾーンにわたる合計です。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>ノードプール</th><th>マシンタイプ</th><th>ノード数</th><th>コンポーネント</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd、Proxy、MixCoord、DataNode、StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>QueryNodes は検索リクエストを処理します。検索トラフィックの増加に応じて個別にスケールできるよう、QueryNodes に専用のノードプールを用意しました。StreamingNode の両方のポッドは <code translate="no">default-pool</code> に入れました。ポッドのアンチアフィニティを使用して、それらを別々の Kubernetes ノードに配置しました。</p>
<p>試してみるだけなら、十分な CPU とメモリを備えた単一のノードプールで十分です。YAML 内の <code translate="no">nodeSelector</code> 設定を <a href="#Step-4-Configure-the-Milvus-Cluster">ステップ4</a> で環境に合わせて調整してください。私が行ったように、3 つの etcd ポッドをそれぞれ別のノードに配置したい場合は、<strong>少なくとも 3 つの有効な Kubernetes ノード</strong>が必要です。</p>
<blockquote>
<p><strong>コストに関する注意。</strong> これはテスト用のセットアップです。GKE ノード、Persistent Disk、GCS にはすべて料金がかかります。専用のテストプロジェクトを使用することをお勧めします。</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">環境変数を設定する</h3><p>これらの値をご自身の環境に合わせて更新してください。</p>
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
<p>ゾーンクラスタを使用している場合は、<code translate="no">LOCATION</code> をゾーン名に設定してください。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>複数の Kubernetes クラスターを扱っている場合、接続先のクラスターを一瞬確認してください。データベースをデプロイした<em>後で</em>間違ったクラスターを選んでいたことに気づくのは楽しいことではありません。</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">ステップ 1. Milvus Operator をインストールする<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私は、Milvus Operator プロジェクトのマニフェストで <code translate="no">kubectl apply</code> を使用しました。ローカルに Helm CLI をインストールする必要はありません。URL 内のリリースタグにより、Operator は私がテストしたバージョンに固定されます。</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Operator の起動を待ってから、Kubernetes が Milvus リソースを登録したことを確認します。</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>以下のように表示されるはずです。</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>私は <code translate="no">milvus.io/v1beta1</code> の下の <code translate="no">Milvus</code> リソースを使用しました。完全なインストール手順は <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus Operator デプロイガイド</a> にあります。</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">ステップ 2. Milvus 用の GCS バケットを作成する<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>GKE クラスターと同じリージョンに、Milvus 専用のバケットを作成します。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Milvus データには次のパスを使用しました。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">ステップ 3. Workload Identity を使用して Milvus に GCS へのアクセスを許可する<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>次に、Milvus ポッドが GCS に対して認証を行う方法が必要です。サービスアカウントの JSON キーを生成して Kubernetes シークレットに保存することもできましたが、長期間有効なキーの管理を避けたかったため、Workload Identity を使用しました。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Milvus ポッドは、Google サービス アカウントにリンクされた Kubernetes サービス アカウントを使用します。IAM は、その Google サービス アカウントがバケット内で実行できる操作を制御します。</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Workload Identity が有効であることを確認する</h3><p>まずはクラスターから確認します。</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Workload Identity が有効な場合、次のような workload pool 名が表示されるはずです。</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>次にノードを確認します。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Milvus を実行する予定のノードで <code translate="no">true</code> を探します。</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Google サービス アカウントを作成する</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">バケットへのアクセスを許可する</h3><p>まず、Google サービス アカウント (GSA) にバケットのメタデータの読み取りとオブジェクトの一覧表示を許可します。</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>次に、<code translate="no">milvus-data/</code> 以下のオブジェクトへの読み取りおよび書き込みアクセス権を付与します。</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>ここで注目すべき点があります。GCS は <code translate="no">storage.objects.list</code> をバケットレベルで許可します。上記のプレフィックス条件があっても、アカウントはオブジェクト名と、<strong>バケット全体</strong>のオブジェクト一覧取得時に返されるメタデータを確認できます。そのため、Milvus 専用のバケットを使用しました。</p>
<p>詳細は <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">Cloud Storage の IAM 条件</a> を参照してください。</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Kubernetes サービス アカウントを作成する</h3><p>Milvus ポッドが使用する名前空間と Kubernetes サービス アカウント (KSA) を作成します。</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">2 つのサービス アカウントをリンクする</h3><p>KSA が GSA として動作できるようにします。</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>次に、KSA にアノテーションを追加します。</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>これで認証は完了です。JSON キーやアクセスキー、シークレットキーを作成する必要はありませんでした。</p>
<p>それでも GCS にアクセスできない場合は、下の <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>「問題が発生した箇所」</strong></a> を参照してください。Google も <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">GKE の Workload Identity 連携</a> でセットアップを説明しています。</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">ステップ 4: Milvus クラスタを構成する<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>いよいよ Milvus を構成します。</p>
<p>以下を <code translate="no">milvus.yaml</code> として保存します。<a href="#Set-the-Environment-Variables">ステップ 0</a> で <code translate="no">NAMESPACE</code> または <code translate="no">KSA_NAME</code> を変更した場合は、ここで <code translate="no">metadata.namespace</code> または <code translate="no">spec.components.serviceAccountName</code> も合わせて更新してください。ノードプールの名前が異なる場合は、etcd 用を含む 3 つの <code translate="no">nodeSelector</code> エントリをすべて更新してください。<a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">ステップ 5</a> の <code translate="no">sed</code> コマンドはバケット名のみを置換します。</p>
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
<p>かなりの量の YAML ですね。このうち 5 つの部分を詳しく見てみましょう。</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">GCS を使っているのに、なぜ構成に MinIO と書いてあるのですか?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>これを初めて見たとき、「ちょっと待って、結局MinIOが必要なのか？」と思いました。</p>
<p>Milvusはオブジェクトストレージへの接続を設定するために<code translate="no">minio</code>セクションを使います。ファイルの少し上で、Operatorに外部ストレージを使うように指示しました。</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">external: true</code> の場合、Operatorはクラスター内にMinIOをデプロイしません。このendpointはGCSのS3互換インターフェースです。</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Woodpeckerが同じバケットを共有する仕組み</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>また<code translate="no">minio</code>ですね！これにより、組み込みのWoodpeckerがMilvusと同じオブジェクトストレージを使うようになります。私の場合、WALもGCSに入ります。</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">3つのetcd Podを別々のノードに配置した理由</h3><p>etcdはクラスターのメタデータを保持しているため、3つのメンバーすべてが異なるKubernetesノードで実行されるようにしたかったのです。そのために、hard pod anti-affinityを使用しました。</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>また、各メンバーに<code translate="no">premium-rwo</code>ストレージクラスを使った専用の永続ディスクを割り当てました。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">QueryNodeに専用のノードプールを用意した理由</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>QueryNodesを専用プールに置くことで、検索トラフィックが増えたときに他のコンポーネントをスケールアップすることなく、QueryNodesに多くのリソースを割り当てられます。</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">StreamingNode Podも2つ実行した理由</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>これは私が最初に見落としていた部分です。検索を処理するためにQueryNodeを2つ計画していました。StreamingNodeは1つで十分だろう、と思っていましたよね？</p>
<p>私のMilvus v3.0.6のセットアップでは、StreamingNodeも検索に参加することがわかりました。私は<a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">QueryCoordコード</a>を調べて、レプリカを割り当てる際にStreamingNodeの数もチェックしていることを発見しました。</p>
<p><strong>この構成で2つのレプリカを持つコレクションをロードするには、少なくとも2つのQueryNodeと2つのStreamingNodeが必要です。</strong> YAML内の<code translate="no">replicas</code>フィールドは、各コンポーネントのポッド数を設定します。コレクションのレプリカ数は別途設定します。</p>
<p>各StreamingNodeポッドは、CPU <code translate="no">500m</code>、メモリ<code translate="no">2Gi</code>を要求します。合計でCPUコア1つと<code translate="no">4Gi</code>のメモリになります。アンチアフィニティルールのため、<code translate="no">default-pool</code>内に、それぞれ1ポッド分の十分なスペースを持つ2つの異なるノードが必要でした。</p>
<p>検索の仕組みの詳細は、<a href="https://milvus.io/docs/data_processing.md">Milvusにおけるデータ処理</a>を参照してください。</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">ステップ5. クラスターをデプロイしてヘルスを確認する<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>まず、サーバーサイドのドライランでYAMLを確認します。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>新しいMilvusリソースの場合、成功したドライランは次のようになります。APIサーバーがマニフェストを受け付けたことがわかります。ポッドはまだスケジュールされていません。</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>最初のデプロイには <code translate="no">kubectl create</code> を使用しました。同じ名前のMilvusリソースがすでに存在する場合、コマンドはエラーで停止し、そのままにします。将来の変更に <code translate="no">kubectl apply</code> を使用できるように、<code translate="no">--save-config</code> を含めました。</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>ここからOperatorが引き継ぎます。ポッドが起動するのを見守りましょう。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>しばらくすると、次のようになりました。</p>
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
<p>Milvusとetcdを合わせて10個のポッドがあり、すべて <code translate="no">Running</code> 状態でした。10個すべてのポッドの <code translate="no">READY</code> 列に <code translate="no">1/1</code> と表示されたら、<code translate="no">Ctrl+C</code> を押して監視を停止します。</p>
<table>
<thead>
<tr><th>コンポーネント</th><th>ポッド</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>合計</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>そして見てください。リストにはMinIO、Kafka、Pulsarがどこにもありません！</p>
<p>次に、Milvus自体のステータスを確認します。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">STATUS</code> が <code translate="no">Healthy</code> と表示されたら、クラスターはOperatorのヘルスチェックを通過したことになります。</p>
<p>次に、永続ボリューム要求（PVC）を確認します。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>私のクラスターでは、3つのetcdポッドだけが永続ボリュームを使用していました。</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">ステップ6. ポッドの配置とサービス公開の確認<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ポッドは意図したノードに配置されたでしょうか？</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>ポッド一覧の <code translate="no">NODE</code> 列をノードのリストと比較し、3つのことを確認しました。</p>
<ul>
<li><p>3つのetcdポッドは、<code translate="no">default-pool</code> の3つの異なるノードで実行されました。</p></li>
<li><p>2つのStreamingNodeポッドは、<code translate="no">default-pool</code> の2つの異なるノードで実行されました。</p></li>
<li><p>2つのQueryNodeポッドは、<code translate="no">milvus-query</code> の2つの異なるノードで実行されました。</p></li>
</ul>
<p>クラスター外部にMilvusを公開する必要がなかったため、Serviceタイプを <code translate="no">ClusterIP</code> に設定していました。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>ここで使用する Service は <code translate="no">demo-milvus</code> です。その <code translate="no">TYPE</code> は <code translate="no">ClusterIP</code> であり、<code translate="no">EXTERNAL-IP</code> は <code translate="no">&lt;none&gt;</code> と表示されています。Kubernetes はこの Service に外部 IP アドレスを割り当てていません。</p>
<p>この時点で、Milvus は <code translate="no">Healthy</code> であり、ポッドの配置、etcd の PVC、Service の公開方法を確認済みでした。</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">ステップ7. コンピュータから Milvus に接続する<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>いよいよ、自分のコンピュータから実際に接続できるかどうかを試す時です。</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">ポートフォワーディングの設定</h3><p><code translate="no">kubectl port-forward</code> を使えば、Service を <code translate="no">ClusterIP</code> のままにして、ローカルから Milvus に接続できました。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre><p>そのターミナルは開いたままにして、次のコマンドを別のターミナルで実行してください。私はこのテスト環境でMilvusの認証を有効にしていませんでした。REST APIとPython SDKを使って、Milvusにコレクションのリストを問い合わせました。</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">REST API での接続テスト</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p><code translate="no">code</code> が <code translate="no">0</code> の場合は、リクエストが成功したことを意味します。私はちょうどMilvusをデプロイしたばかりだったので、データベースは空でした。そのため、<code translate="no">data</code> は空の配列として返ってきました。</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">PyMilvus での接続テスト</h3><p>Python SDKでも同じリストを取得してみましょう。</p>
<blockquote>
<p>予防措置として、既知の脆弱性を確認し、少なくとも2週間問題なく使用されている特定の安定版リリースに固定することをお勧めします。</p>
</blockquote>
<p><strong>編集者注。</strong> <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus セキュリティアドバイザリ</a> はPython SDKに関するものです。ここで使用したMilvus v3.0.6サーバーは影響を受けませんでした。PyMilvus 3.0.6を避けるために、この英語版のインストールコマンドは、アドバイザリで推奨されているPyMilvus 3.0.7に固定しています。</p>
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
</div><p>REST API の場合と同じように、<code translate="no">[]</code> が返ってきました。自分のコンピュータは GKE 上の Milvus と通信できました！</p>
<p>完了したら、最初のターミナルに戻って <code translate="no">Ctrl+C</code> を押し、ポートフォワーディングを停止してください。</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">行き詰まったところ<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Workload Identityを有効にしたのに、GCSにアクセスできなかった</h3><p>GKEクラスタでWorkload Identityを有効にしたのは最初の一歩にすぎませんでした。確認する必要があったのは、以下のすべてです。</p>
<ul>
<li><p>GKEクラスタ上のワークロードプール</p></li>
<li><p>各ノードプールのGKEメタデータサーバー</p></li>
<li><p>Kubernetesサービスアカウントのアノテーション</p></li>
<li><p>GoogleサービスアカウントのIAMバインディング</p></li>
<li><p>GCSバケットのIAMポリシー</p></li>
</ul>
<p>後から追加したノードプールは、特に見落としがちです。</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Milvusをデプロイする前に、MilvusのPodが使用するのと同じサービスアカウントでKubernetes Jobを実行しました。そのJobに次の5つの操作を試させました。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>操作</th><th>確認する権限</th></tr>
</thead>
<tbody>
<tr><td>バケットのメタデータを取得</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>オブジェクトを作成</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>オブジェクトを一覧表示</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>オブジェクトを読み取る</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>オブジェクトを削除</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>これらを先にテストしたおかげで、Milvusの構成とIAM設定のどちらを確認すべきかを、ずっと簡単に見分けられました。</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">テスト用コンテナがPythonを見つけられなかった</h3><p>GCSへのアクセスをテストするためにGoogle Cloud CLIコンテナイメージを使用したところ、すぐにこのエラーに遭遇しました。</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Google Cloud CLIが動くなら、<code translate="no">python3</code>も実行できるはずだと思いました。イメージには実際にPythonが含まれていました。ただ、そのディレクトリが<code translate="no">PATH</code>に通っていなかっただけです。</p>
<p>ようやくPythonを実行できるようになったと思ったら、今度はこれが出ました。</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>コンテナ内のCA証明書バンドルのパスを<code translate="no">SSL_CERT_FILE</code>に設定することで修正しました。</p>
<p>簡単な接続確認のはずが、そうはいきませんでした。まだMilvusを起動すらしていません！</p>
<h2 id="Cleaning-Up" class="common-anchor-header">後片付け<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>テストが終わったら、作成したリソースを削除することを忘れないでください。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>誤ってデータを削除しないように、YAMLに次の2つの設定を入れていました。</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>つまり、Milvus CRを削除した後も、etcdリソースとPVCは残るということです。</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>テスト環境全体を削除するには、Operatorが管理していたetcdリソースに加えて、永続ディスク、GCSバケット、IAM設定、GKEノードを確認してください。特にディスクには注意してください。アイドル状態のままでも、それらのディスクは課金され続けます。</p><h2 id="What-I-Learned" class="common-anchor-header">学んだこと<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>始めたときに抱いていた疑問を振り返ると、最終的にGKEでMilvus 3.0を実行するに至った方法は次のとおりです。</p>
<table>
<thead>
<tr><th>やりたかったこと</th><th>使用したもの</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes上でクラスターを管理しやすくする</td><td>Milvus Operator</td></tr>
<tr><td>オブジェクトストレージの管理はGoogle Cloudに任せる</td><td>GCS</td></tr>
<tr><td>KafkaやPulsarの実行を避ける</td><td>組み込みWoodpecker</td></tr>
<tr><td>長期間有効なキーの管理を避ける</td><td>Workload Identity</td></tr>
<tr><td>検索を独立してスケールする</td><td>QueryNodes専用のノードプール</td></tr>
<tr><td>2つのレプリカを持つコレクションをロードする準備</td><td>2つのQueryNodesと2つのStreamingNodes</td></tr>
<tr><td>Serviceをパブリックインターネットに公開しない</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Kubernetes上で分散ベクトルデータベースを実行するのは大変だろうと考えて、この作業に取り組みました。</p>
<p>実際に試してみると、Milvus Operatorがコンポーネントの管理を担当してくれ、GCSとWoodpeckerを使うことで、管理すべきインフラが大幅に減りました。</p>
<p>本番環境で実行する前に、バックアップ、モニタリング、認証、ネットワークアクセス制御、各コンポーネントの冗長性、ロードテストにまだ取り組む必要があります。</p>
<p>しかし、Milvusを自分でホストする最初の試みとしては、思っていたよりもずっと簡単でした。</p>
<p>GKEでベクトルデータベースを実行したい方や、Milvusを自分でホストしようと考えている方にとって、この記事が役立つことを願っています！</p>
<h2 id="References" class="common-anchor-header">参考資料<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Milvusドキュメント</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">GitHub上のMilvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Milvus OperatorでMilvusクラスターをインストールする</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Milvus Operatorでオブジェクトストレージを設定する</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">GKEのWorkload Identity連携</a></p></li>
</ul>
