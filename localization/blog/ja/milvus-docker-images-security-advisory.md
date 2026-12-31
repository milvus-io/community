---
id: milvus-docker-images-security-advisory.md
title: 「latest」タグが付いた6つのMilvus Dockerイメージに対するセキュリティアドバイザリ
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  「latest」タグが付いた6つのDocker
  Hubイメージに関する報告を調査しています。実行する前に、プル記録とキャッシュされたイメージを報告されたダイジェストと照合してください。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>2026年12月31日 · 調査進行中</em></p>
<p>2026年12月22日から23日にかけて、Docker Hub上の6つの<code translate="no">milvusdb</code>リポジトリへの不正な可能性のあるプッシュの報告を調査しています。この報告は、<code translate="no">latest</code>タグが付けられたLinux AMD64（<code translate="no">linux/amd64</code>）イメージに関するものです。報告されたイメージの内容や、それによりデータが露出した可能性があるかどうかは、独自には確認していません。</p>
<p><strong>12月22日以降に以下のいずれかのイメージをプル、ミラーリング、ビルド、または実行した場合は、それらのイメージを再度使用する前に記録を確認してください。</strong> タグもダイジェストも指定せず、結果として<code translate="no">latest</code>を使用したデプロイも含めてください。CIランナー、レジストリミラー、再タグ付けされたコピーも確認してください。</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">どのイメージを確認すべきですか？<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上記の日付は報告されたプッシュを示しています。正確な露出期間は確認していません。以下のダイジェストは報告からの識別子です。一致する場合、調査が必要です。</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code>（インデックス）<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code>（インデックス）<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code>（インデックス）<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code>（インデックス）<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code>（インデックス）<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code>（マニフェスト）<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>12月31日に、Docker Hub上の6つの<code translate="no">latest</code>タグすべてが、上記の報告されたダイジェストとは異なるダイジェストを指していることを確認しました。新しくプルしても、以前にどのイメージを使用したかを知ることはできません。キャッシュされたコピーやそこからビルドされたイメージは、タグが変更された後も残る可能性があります。</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">コンテナを起動せずに確認する方法<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>まず記録を保持してください。</strong> プルログ、イメージ参照、CIビルド記録、レジストリ監査ログ、デプロイ履歴を保管してください。確認のために、疑わしいイメージをプルまたは実行することは避けてください。</p></li>
<li><p><strong>ローカルコピーを確認してください。</strong> Dockerを使用している場合は、ホスト上にあるイメージを一覧表示します。このコマンドはイメージをプルしたり起動したりしません。結果が空でも、以前の使用を除外できません。</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>同じ種類のダイジェストを比較してください。</strong> マルチプラットフォームのインデックスは、個別のプラットフォームマニフェストを指します。KubernetesのイメージIDやローカルのDockerイメージIDは、インデックスのダイジェストとは異なる場合があります。プラットフォームのダイジェストしかない場合は、レジストリまたはビルド記録を使用して親インデックスを特定してください。ダイジェストがない場合や種類が異なる場合は、結果は未解決のままです。<a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">Dockerイメージダイジェストの仕組み</a>を参照してください。</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">一致が見つかった場合、または露出を除外できない場合の対処<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>検証できないコピーの使用を一時停止してください。新しいデプロイには、信頼できるリリース記録で検証済みのダイジェストを使用してください。</p><ul>
<li><strong>プルまたはキャッシュのみ。</strong> 一致するコピーを隔離し、調査用にメタデータを保持します。プルだけではコンテナが実行されたことは確認できません。</li>
<li><strong>ビルドで使用。</strong> 派生イメージとそのデプロイ先を特定します。クリーンな環境で再ビルドします。ビルドステップがイメージからコードを実行した場合は、次のステップをビルド環境にも適用します。</li>
<li><strong>イメージを実行した、または実行を除外できない。</strong> セキュリティチームを関与させ、影響を受けたワークロードを隔離し、証拠を保存します。アクセスログを確認し、それらのワークロードで利用可能な認証情報を取り消すかローテーションし、検証済みイメージから再デプロイします。</li>
</ul>
<p>この調査は<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus Python SDK アドバイザリ</a>とは別ものです。2つの報告の間に関連性は確認されていません。</p>
<h2 id="Contact" class="common-anchor-header">連絡先<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>イメージ名、ダイジェスト、プラットフォーム、およびタイムゾーンを含むおおよそのプルまたは実行時刻を、<a href="mailto:security@zilliz.com">security@zilliz.com</a> にメールしてください。認証情報、生のログ、その他の機密情報は含めないでください。詳細を確認次第、このページを更新します。</p>
