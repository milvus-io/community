---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: より高速な復元、インデックス再構築不要'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6
  はデータとともにインデックスも復元するため、コレクションをすぐにロードできます。新機能、使い方、アップグレード方法をご確認ください
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Milvusコレクションを復元する際、データを取り戻すことは待ち時間の一部にすぎません。誰かが検索できるようになるまでにはインデックスを再構築する必要があり、大規模なコレクションでは長い時間がかかる可能性があります。</p>
<p><strong>Milvus Backup 0.6は、インデックスをデータと一緒に保存します。</strong> Milvus 3.0.1以降では、復元すると両方が戻り、コレクションはすぐにロードできる状態になります。私たちのテストでは、復元も1.6倍高速でした。</p>
<p>Milvus Backup 0.6は、より明確な設定ファイルと一般的なバックアップジョブ用のプリセットにより、セットアップも簡単になりました。</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6の新機能<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">インデックスもデータと一緒に戻ります</h3><p>これまで、Milvus Backupはデータと各インデックス定義を保存していました。コレクションを復元するには、Milvusがデータを1行ずつインポートし、インデックスを再構築する必要がありました。Milvus Backup 0.6では、インデックスファイルを含むスナップショット形式が追加され、復元はファイルをコピーし戻すだけで済みます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="binlogバックアップとスナップショットバックアップの復元比較" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>binlogバックアップとスナップショットバックアップの復元比較</span>
  </span>
</p>
<p>同じ3つのコレクションを両方の形式で復元しました。それぞれに768次元のベクトルが1,000万件ありました。</p>
<table>
<thead>
<tr><th></th><th>Binlog形式</th><th>新しいスナップショット形式</th></tr>
</thead>
<tbody>
<tr><td>復元時間</td><td>505秒</td><td>324秒</td></tr>
<tr><td>復元されたデータ</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>復元されたインデックス</td><td>なし。まだ再構築が必要でした。</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Milvus Backup 0.6.0およびMilvus 3.0.1でテスト済み。</em></p>
<p>Milvus 3.0では、Milvus Backupはデフォルトでスナップショット形式を使用します。このバックアップはインデックスを含むためより多くの容量を占有し、同じストレージサービスに復元する必要があります。異なるクラウドプロバイダーに移行する場合は、バックアップ作成時に<code translate="no">--format binlog</code>を追加してください。</p>
<p>Milvus 2.5および2.6では、バックアップはbinlog形式のままですが、復元は引き続き高速化できます。Milvus Backup 0.6.1以降では、多数の小さなインポートジョブを、より少ない大きなジョブにまとめます。</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">セットアップがより簡単に</h3><p><strong>より明確な設定ファイル。</strong>設定は、その制御対象ごとにグループ化されるようになりました：Milvusへの接続、Milvusが使用するストレージ、バックアップの保存先です。数値コードが単語になり、<code translate="no">tlsMode: 1</code>は<code translate="no">tlsMode: server</code>になりました。設定が期待どおりに動作しない場合、<code translate="no">config show</code>でその値と設定元を確認できます。</p>
<p><strong>一般的なジョブ用のプリセット。</strong><code translate="no">create</code>コマンドにバックアップの目的を伝えると、適切なオプションが選択されます：</p>
<ul>
<li><p><code translate="no">--for clone</code> はデータを別のクラスターにコピーします。</p></li>
<li><p><code translate="no">--for archive</code> は、最も広い互換性のためにbinlog形式でバックアップを長期保存します。</p></li>
<li><p><code translate="no">--for secondary</code> は、レプリケーション用のセカンダリクラスターをセットアップします。</p></li>
</ul>
<p><strong>プログレスバー。</strong>Milvus Backup 0.6.1以降、<code translate="no">create</code>、<code translate="no">restore</code>、<code translate="no">delete</code>、<code translate="no">migrate</code>コマンドがターミナルで進行状況を表示します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6の使い方<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以下の手順では、<code translate="no">demo_vectors</code>という名前のコレクションをバックアップし、コピーとして復元するため、元のコレクションは変更されません。インデックス付きで復元するには、Milvus 3.0.8以降を推奨します。</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">ステップ1：Milvus Backupのインストール</h3><p><a href="https://github.com/zilliztech/milvus-backup/releases">リリースページ</a>から最新バージョンをダウンロードするか、macOSではHomebrewを使用します：</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">ステップ2：設定ファイルのセットアップ</h3><p><a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">サンプル設定</a>を<code translate="no">backup-v2.yaml</code>として保存します。次に、Milvusアドレス、Milvusが使用するストレージ、バックアップの保存先を入力します。</p>
<p>すでにMilvus Backupを使用している場合は、以下のアップグレードセクションで説明されているように、既存のファイルを変換してください。</p>
<p>次に、Milvus BackupがMilvusとストレージに接続できることを確認します：</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">ステップ3：コレクションのバックアップ</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">ステップ4：コピーの復元と確認</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>これにより、<code translate="no">demo_vectors_recover</code>という名前のコレクションが作成されます。Milvus 2.xでは、復元の一部としてインデックスを再構築するために<code translate="no">--rebuild_index</code>を追加してください。</p>
<p>新しいコレクションをロードし、行数を元のコレクションと比較し、両方でいくつかの検索を実行します。復元の開始から最初の検索結果までの時間を記録してください。それが実際のリカバリにかかる時間だからです。</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6へのアップグレード方法<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus BackupをアップグレードしてもMilvusデータベースは変更されず、以前のバックアップを引き続き復元できます。Milvus Backup 0.6を別のディレクトリにインストールし、新しいバージョンをテストするまでは古いバージョンを保持してください。</p>
<p>以下の手順はMilvus Backup 0.5向けに書かれています。それより前のバージョンを使用している場合は、同じ手順に従い、切り替える前に既存のバックアップの1つを復元できることを確認してください。</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">ステップ1：設定ファイルの変換</h3><p>Milvus Backup 0.6は既存の設定ファイルを引き続き読み取れますが、古い形式のサポートは将来のリリースで削除される予定です。各設定を手動で書き直す必要はありません。代わりに移行コマンドを実行してください：</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>このコマンドは、新しい設定ファイルと移行レポートを生成します。レポートには、環境変数の変更など、手動での調整が必要な変更がリストされます。新しい形式では、<code translate="no">MILVUS_USER</code>や<code translate="no">MILVUS_PASSWORD</code>などの認証情報のみを環境変数から受け入れるため、その他の設定はファイルに移動してください。</p>
<p>移行後、次のコマンドを実行して、有効な設定と各値の由来を確認します：</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>値が期待と異なる場合は、まず優先度の高い設定が上書きしていないか確認してください。設定の優先順位は、高いものから低いものの順に次のとおりです：</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">ステップ2：スクリプトの更新</h3><p>Milvus Backup 0.6では、以下の古いフラグは使用できなくなりました：</p>
<table>
<thead>
<tr><th>コマンド</th><th>削除されたフラグ</th><th>代わりに使用するもの</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>、<code translate="no">--databases</code>、<code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>、<code translate="no">--databases</code>、<code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>3つの変更はエラーを引き起こさないため、自分で確認してください：</p>
<ul>
<li><p><code translate="no">restore</code>では、<code translate="no">--filter</code>は元のコレクション名ではなく、<code translate="no">demo_vectors_recover</code>などの新しいコレクション名を受け取ります。</p></li>
<li><p>Milvus 3.0では、新しいバックアップはスナップショット形式を使用します。binlog形式を維持するには、<code translate="no">--format binlog</code>を追加してください。</p></li>
<li><p>外部コレクションはバックアップ中にスキップされます。</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">ステップ3：切り替える前に1つのコレクションをテスト</h3><p>前のセクションの手順に従って、新しいバージョンで単一のコレクションをバックアップおよび復元します。復元されたコピーが正しく見えたら、スケジュールされたジョブをMilvus Backup 0.6に移行します。以前のバックアップはスナップショット形式に変換されないため、より高速な復元のために新しいバックアップを作成してください。</p>
<p><a href="https://milvus.io/docs/milvus_backup_upgrade.md">アップグレードガイド</a>にはより詳細な情報が記載されており、<a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">リリースノート</a>にはすべての変更がリストされています。私たちはすでにスナップショット復元のさらなる高速化に取り組んでいます。次のリリースでご希望の機能があれば、<a href="https://github.com/zilliztech/milvus-backup/issues">GitHubでお知らせください</a>。</p>
