---
id: pymilvus-3-0-6-security-advisory.md
title: セキュリティアドバイザリ：PyMilvus Python SDK サプライチェーンインシデント（3.0.6 および 3.1.0rc122）
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 および 3.1.0rc122 には悪意のあるコードが含まれていました。いずれかのバージョンをインストールした場合は、3.0.7
  にアップグレードし、影響を受けるすべての環境を再構築してください。
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>最終更新: 2026年12月24日</em></p>
<p>2026年12月22日、不正な第三者がPyMilvusのCIアカウントを使用して、Milvus用Python SDKであるPyMilvusの2つのリリース（悪意のあるコードを含む）を公開しました。当社は両方のリリースを削除し、アカウントの認証情報をローテーションし、リリース管理を強化しました。</p>
<p><strong>これまでの調査では、悪意のあるコードがデータを送信したという証拠は見つかっていません。</strong></p>
<blockquote>
<p><strong>PyPIから<code translate="no">pymilvus==3.0.6</code>、またはTestPyPIから<code translate="no">pymilvus==3.1.0rc122</code>をインストールした場合は、PyMilvus 3.0.7にアップグレードし、影響を受けた環境を再構築してください。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影響<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>影響を受けたもの</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI) 公開時間は40分未満</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li><code translate="no">master</code>ブランチから12月22日07:06〜07:25 UTCにソースインストールされたもの</li>
</ul>
<p><strong>影響を受けないもの</strong></p>
<ul>
<li>2.6.xを含むその他すべてのPyMilvusリリース</li>
<li>サーバーバージョン3.0.6を含むMilvusサーバー</li>
<li>Java、Go、Node.js SDK</li>
</ul>
<p>影響を受けたバージョンは、インポートされると、環境変数や、クラウドサービス、Git、AIツールのローカル認証情報を読み取ろうとします。当社の分析では、悪意のあるコードのエラーにより、データを送信する前に失敗しました。<a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Upwindによる独立したサンドボックステスト</a>も同じ結論に達しています。</p>
<h2 id="Recommended-actions" class="common-anchor-header">推奨される対応<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>影響を受けたバージョンをインストールしていない場合、対応は不要です。それ以外の場合は、以下の手順を実行してください。</p>
<p><strong>1. インストール済みバージョンを確認する。</strong> 影響を受けたバージョンをインポートすると悪意のあるコードが実行されるため、確認のためにPyMilvusをインポートしないでください。</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>ロックファイル、コンテナイメージ、ビルドパイプラインも確認してください。<code translate="no">langchain-milvus</code>などのライブラリはPyMilvusを依存関係としてインストールすることがあります。</p>
<p><strong>2. 3.0.7にアップグレードする。</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. 残っているコピーを削除する。</strong> ロックファイルを更新し、影響を受けたイメージと仮想環境を再構築し、パッケージキャッシュと内部ミラーをクリアしてください。</p>
<p><strong>4. 念のため認証情報をローテーションする。</strong> 影響を受けたバージョンをインポートした場合、または不明な場合は、その環境からアクセス可能だったすべての認証情報をローテーションしてください。</p>
<h2 id="Our-response" class="common-anchor-header">当社の対応<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当社は12月22日07:41 UTCに報告を受け取りました。08:02 UTCまでに両方のリリースを削除し、CIアカウントの認証情報をローテーションしました。</p>
<p>インシデント当時、GitHubリリースを作成すると、個別の承認手順なしにPyPIへの公開がトリガーされていました。現在は、すべての本番リリースに指定されたメンテナーの承認が必要であり、管理者もこの要件を迂回できません。また、リリースタグを作成・変更・削除できる人も制限しました。</p>
<p>詳細なタイムラインは、<a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">PyMilvus 3.0.7リリースノート</a>を参照してください。</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">PyMilvus 3.0.7の検証<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>当社は影響を受けていない<code translate="no">3.0</code>ブランチからPyMilvus 3.0.7をビルドし、両方のパッケージファイルをソースコードと照合して検証し、悪意のあるコードが含まれていないことを確認しました。ダウンロードしたファイルを検証するには、<code translate="no">python -m pip hash &lt;file&gt;</code>を実行し、SHA-256値を比較してください。</p>
<table>
<thead>
<tr><th>ファイル</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">技術的詳細<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>項目</th><th>詳細</th></tr>
</thead>
<tbody>
<tr><td>ネットワークアドレス</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>悪意のあるファイル <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>3.0.6のダウンロード数</td><td><a href="https://clickpy.clickhouse.com/dashboard/pymilvus">公開PyPIダウンロードデータ</a>によると2,624。この数には自動ビルド、ミラー、繰り返しのダウンロードが含まれる場合があり、影響を受けたユーザー数を示すものではありません。</td></tr>
</tbody>
</table>
<p>影響を受けたパッケージのハッシュは<a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a>に記載されています。ログに上記のネットワークアドレスへの接続が記録されている場合は、その環境の認証情報が漏えいしたものとして扱い、当社までご連絡ください。</p>
<h2 id="Contact" class="common-anchor-header">お問い合わせ<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ご質問や疑わしい侵害の報告は、<a href="mailto:security@zilliz.com">security@zilliz.com</a>までメールでお願いします。メールや公開GitHub issueに認証情報やその他の機密データを含めないでください。</p>
<p>このインシデントと、ユーザーの皆様に生じた追加の作業について、心よりお詫び申し上げます。迅速な報告と分析をいただいたLidor Machluf氏とUpwindセキュリティリサーチチームに感謝いたします。</p>
