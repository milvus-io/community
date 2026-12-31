---
id: milvus-docker-images-security-advisory.md
title: セキュリティ勧告：latestタグ付きMilvus Dockerイメージ（2026年12月22日～31日）
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security Advisory: Milvus Docker Images Tagged latest'
desc: >-
  一部の「latest」タグが付いたMilvus
  Dockerイメージには、2026年12月22日から31日の間に資格情報を盗むコードが含まれていました。公式バージョンのタグのみを使用していた場合は、対応は必要ありません。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>最終更新：2026年12月31日。現在も調査を継続しています。</em></p>
<p>2026年12月22日から12月31日にかけて、不正な第三者がDocker Hub上の<code translate="no">milvusdb</code>リポジトリに、<code translate="no">latest</code>タグを付けた悪意のあるイメージをプッシュしました。このイメージには認証情報を窃取するコードが含まれています。12月31日02:52:45 UTCまでに<code translate="no">latest</code>タグを復元しました。</p>
<p><strong><code translate="no">milvusdb/milvus:v3.0.8</code>などの公式バージョンタグのみを使用していた場合、対応は不要です。</strong> 確認したバージョンタグ付きイメージには悪意のあるコードは見つかりませんでした。</p>
<blockquote>
<p><strong>この期間中に影響を受けた<code translate="no">latest</code>イメージを実行した場合、またはその可能性を排除できない場合は、コンテナを停止し、そのコンテナがアクセスできたすべての認証情報をローテーションしてください。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影響<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>影響を受けるもの：</strong> <strong>2026年12月22日09:08 UTCから12月31日02:52:45 UTCまで</strong>に、<code translate="no">latest</code>タグまたはタグなしでプルされた<code translate="no">linux/amd64</code>イメージ。</p>
<table>
<thead>
<tr><th>イメージ</th><th>ステータス</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>悪意のあるコードを確認</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>悪意のあるコードを確認</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>悪意のあるコードを確認</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>悪意のあるコードを確認</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>報告を受けたが未確認。影響ありとして扱うこと</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>報告を受けたが未確認。影響ありとして扱うこと</td></tr>
</tbody>
</table>
<p>タグを復元しても、すでに取得済みのイメージは変わりません。キャッシュコピー、内部ミラー、<code translate="no">latest</code>から作成したプライベートタグ、その上に構築したイメージ、実行中のコンテナには、依然として悪意のあるコードが含まれている可能性があります。</p>
<p><strong>コードの動作：</strong> 悪意のあるプログラムはコンテナとともに起動し、認証情報を収集して外部サーバーに送信します。これを約6時間ごとに繰り返します。収集対象は次のとおりです：</p>
<ul>
<li>APIキーやパスワードを含む環境変数</li>
<li>Milvus設定ファイルおよび<code translate="no">.env</code>ファイル</li>
<li>AWS、Google Cloud、Azureの認証情報ファイル、およびAWSまたはGoogle Cloudのメタデータサービスからの一時認証情報</li>
<li>Kubernetesのサービスアカウントトークン、kubeconfigファイル、サービスアカウントが読み取り可能なすべてのSecrets</li>
</ul>
<p>分析した<code translate="no">milvusdb/milvus</code>イメージには、リモート制御やコンテナエスケープのコードは見つかりませんでした。ただし、窃取された認証情報によって、攻撃者が他のシステムにアクセスできる可能性は依然としてあります。</p>
<h2 id="Recommended-actions" class="common-anchor-header">推奨される対応<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. イメージを実行せずに確認します。</strong> 次のコマンドは、悪意のあるプログラムの設定を含むローカルのDockerイメージ（影響を受けたイメージをベースに構築されたほとんどのイメージを含む）を一覧表示します。</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Kubernetesでは、使用中のイメージを一覧表示し、<a href="#Technical-details">技術詳細</a>のダイジェストと比較します。</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>結果が空の場合も、現在存在するものだけを対象としています。12月22日以降のプルログ、CI記録、レジストリミラー、デプロイ履歴も確認してください。</p>
<p><strong>2. 影響を受けたワークロードを隔離します。</strong> 調査のためイメージダイジェストとログを保持したうえで、影響を受けたコンテナを停止します。イメージをプルしただけで実行していない場合は、ホスト、キャッシュ、ミラーから削除してください。</p><p><strong>3. 認証情報をローテーションしてください。</strong>コンテナが到達できたすべてのもの（APIキー、データベースとオブジェクトストレージのパスワード、クラウド認証情報、Kubernetesサービスアカウントトークン）をローテーションしてください。<strong><code translate="no">milvus-operator:latest</code> を実行した場合、そのサービスアカウントが読み取れたすべてのSecretは露出したものとして扱ってください。これにはクラスター全体が含まれる可能性があります。</strong></p>
<p><strong>4. バージョンタグから再デプロイしてください。</strong>影響を受けたイメージをベースとして使用したイメージはすべて再ビルドしてください。イメージはバージョンタグまたは検証済みダイジェストに固定し、<code translate="no">latest</code> は避けてください。</p>
<p><strong>5. 12月22日以降のログを確認してください。</strong>以下のネットワークアドレスへの接続、クラウド認証情報の予期しない使用、Kubernetes Secretsを一覧表示するリクエストを探してください。</p>
<h2 id="Our-response" class="common-anchor-header">当社の対応<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当社は12月31日01:09 UTCに報告を受け取り、同日の02:52:45 UTCまでに6つの <code translate="no">latest</code> タグすべてを復元しました。その後、バージョンタグ付きイメージを確認し、悪意のあるファイルがアップロードされた時期を追跡しました。</p>
<table>
<thead>
<tr><th>時刻（UTC）</th><th>イベント</th></tr>
</thead>
<tbody>
<tr><td>12月22日 09:08</td><td><code translate="no">milvus</code> に最初の悪意のあるファイルがアップロードされました</td></tr>
<tr><td>12月22日 09:53〜09:55</td><td><code translate="no">milvus</code>（2つ目のバージョン）、<code translate="no">milvus-operator</code>、<code translate="no">milvus-backup</code>、<code translate="no">milvus-config-tool</code> に悪意のあるファイルがアップロードされました</td></tr>
<tr><td>12月23日 10:50</td><td><code translate="no">milvus-backup</code> に2つ目の悪意のあるバージョンがアップロードされました</td></tr>
<tr><td>12月31日 02:52</td><td>6つの <code translate="no">latest</code> タグすべてが復元されました</td></tr>
</tbody>
</table>
<p>未承認の第三者がどのようにアクセス権を取得したかについて、現在も調査を続けています。<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvusインシデント</a>も12月22日に始まりました。両者の関連性はまだ確認されていません。</p>
<h2 id="Technical-details" class="common-anchor-header">技術的詳細<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>インジケーター</th><th>値</th></tr>
</thead>
<tbody>
<tr><td>悪意のあるファイル</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>環境変数</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>ネットワークアドレス</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>分析した <code translate="no">milvusdb/milvus</code> イメージ内のファイルのSHA-256は <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code> です。ハッシュは他のイメージでは異なる場合があります。</p>
<p><strong>イメージダイジェスト。</strong>ツールによっては、インデックスダイジェストまたは <code translate="no">linux/amd64</code> ダイジェストが表示される場合があります。確認のためにこれらのイメージをプルしないでください。</p><ul>
<li><code translate="no">milvusdb/milvus</code>、最初のバージョン<br>
インデックス: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>、2番目のバージョン<br>
インデックス: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
インデックス: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>、最初のバージョン<br>
インデックス: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>、2番目のバージョン<br>
インデックス: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
インデックス（報告）: <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code>（報告）<br>
インデックス: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code>（報告）<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>このリストは完全ではない可能性があります。影響を受けた期間中に <code translate="no">latest</code> から取得した場合、リストにないダイジェストだからといって、イメージが安全であることを証明するものではありません。</p>
<h2 id="Contact" class="common-anchor-header">連絡先<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>一致するものや疑わしい侵害を報告するには、イメージ名、ダイジェスト、おおよその使用時刻を添えて <a href="mailto:security@zilliz.com">security@zilliz.com</a> までメールしてください。電子メールや公開の GitHub イシューに認証情報やその他の機密データを含めないでください。</p>
<p>このインシデントと、それによってユーザーの皆様に生じた作業について、心よりお詫び申し上げます。悪意のある Docker イメージを報告してくださった Superloom の Shiv 氏に感謝いたします。詳細が分かり次第、このページを更新します。</p>
