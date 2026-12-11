---
id: milvus-patch-roundup-307.md
title: 'Milvus 3.0 パッチまとめ: 3.0.7までの変更点'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Milvus
  3.0.1〜3.0.7のアップデートをレビュー：StructArray、外部コレクション、ハイブリッド検索、本番環境の修正、アップグレード時の考慮事項
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1から3.0.7では、StructArrayの更新と進化が容易になり、外部ファイルから直接スパースベクトルやネストされたレコードを検索し、重み付けランク融合とリランキングによるハイブリッド検索を調整できるようになりました。このまとめでは、クエリ結果の欠落や古い結果の修正、Pulsarのデータ損失シナリオへの対応に加え、フィルタリングの高速化、フェイルオーバーの迅速化、インデックス構築の改善、アップグレード前に確認すべき事項についても説明します。完全なリストは<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">リリースノート</a>にあります。</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">ネイティブStructArray内の値を更新<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0では、親子関係を持つデータ向けに<a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a>が導入されました。ショッピングカタログ内の各商品が、それぞれ独自のSKU、画像埋め込み、色、サイズ、在庫数を持つバリアントレコードのリストを保持しているとします。StructArrayは各子データを構造体として保持し、親の下にリストとしてネストします。要素レベルのフィルターを使用すると、redとlargeが同じレコードに一致することを要求できます。同じモデルは、複数のパッセージを持つドキュメントや複数の画像を持つ商品にも適用されます。</p>
<p>このようにレコードをモデル化したら、次の課題はそれらを最新の状態に保つ方法です。2つのパッチが役立ちます。</p>
<ul>
<li><strong>1つの要素または値を更新（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>部分更新では、既存のArray要素、StructArray要素全体、またはStructArray要素内の1つの子値を置き換えることができます。たとえば、2番目のレコードでジャケットが売り切れた場合、他のレコードを送信せずに<code translate="no">records[1].stock</code>を<code translate="no">0</code>に置き換えます。</li>
<li><strong>サブフィールドの追加または削除（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>）：</strong>既存の<code translate="no">StructArray</code>にNULL許容のサブフィールドを追加したり、廃止したサブフィールドを削除したりできます。既存のバリアントは、更新するまでこのサブフィールドに対してNULLを返します。たとえば、<code translate="no">material</code>サブフィールドを追加した後、その生地で作られたバリアントに<code translate="no">"gore-tex"</code>を設定します。</li>
</ul>
<p>SDKにはそれぞれ独自のリリースバージョンがあります。<a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a>では<code translate="no">FieldOp.path_replace()</code>が追加され、当時のドキュメントではMilvus 3.0.6と組み合わせて使用することが推奨されていました。<a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a>では<code translate="no">WithPathReplace()</code>が追加されました。</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">外部ファイルにすでにあるデータをさらに検索<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0では、ソースレコードを事前にネイティブコレクションにコピーすることなく、オブジェクトストレージ内のデータをインデックス化して検索できるように、<a href="https://milvus.io/blog/milvus-3-0-external-collection.md">External Collections</a>が導入されました。2つのパッチにより、Milvusがこれらのファイルから使用できるフィールドの種類が拡張されました。</p>
<ul>
<li><strong>事前計算されたスパースベクトル（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>）：</strong>埋め込みジョブがすでにスパースベクトルをParquet、Lance、またはVortexに書き込んでいる場合、Milvusは互換性のある列をこれらのファイルから直接インデックス化できます。<a href="https://github.com/milvus-io/milvus/pull/53894">スパースベクトルサポート</a></li>
<li><strong>ネストされたレコード（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>）：</strong>外部コレクションは、互換性のあるレコードのリストをMilvusのStructArrayフィールドにマッピングできます。Parquetファイル内の各ドキュメントに、テキストとページ番号を持つパッセージのリストがあり、アプリケーションがパッセージテキストと対応するページ引用を返す必要があるとします。Milvusはそれを実現できるだけでなく、順序とペアリングを維持しながら公開する子フィールドを選択することもできます。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">ネストされたフィールドのマッピング</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">ハイブリッド結果を候補から最終ランクまで追跡<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>買い物客が<strong>「TrailPro 7レインジャケット」</strong>を検索するとします。キーワード検索ではモデル名が一致するため、TrailProが最初に表示されます。ベクトル検索では、「オールウェザーシェル」と説明された競合ジャケットが優先されます。買い物客に最初に表示されるのはどちらでしょうか？</p>
<p>Milvus 3.0では、単一の検索リクエスト内でランキングステップのシーケンスを指定できる<a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a>が導入されました。2つのパッチにより、リストのマージ方法とリランキングが行われる場所を制御できます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>1つのリストをより重く重み付け（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>）：</strong>Milvusに重み付け<a href="https://github.com/milvus-io/milvus/pull/52891">リシブロカルランク融合</a>が追加されました。標準のRRFは、各リスト内の各商品のランクを使用してリストを結合します。重み付けバージョンでは、各リストが最終ランキングに与える影響の度合いを調整できます。正確なモデル名を含むクエリの場合、キーワードリストの重みを高くできるため、「オールウェザーシェル」に多数決で負けてTrailProが上位を維持できなくなることを防げます。</li>
<li><strong>マージ前とマージ後のリランキング（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>Milvusは<a href="https://github.com/milvus-io/milvus/pull/53541">Function Chainsをハイブリッド検索に拡張</a>しました。まずベクトル一致をリランキングし、キーワード一致とマージしてから、結合されたリストに最終リランカーを適用できます。Milvusはこれらすべてのステージを1つのリクエストで実行するため、アプリケーションで中間結果をあるステージから次のステージに渡すコードは不要になります。</li>
</ul>
<p>これらを組み合わせることで、買い物客に最初に表示されるものを決定し、そのロジックをアプリケーションではなく検索リクエスト内に保持できます。</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">クエリ結果を変える可能性のある本番環境の修正<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>プライマリキーのルックアップとフィールド比較：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>では、クエリが一致する行を見逃す可能性がある2つのケースを修正しました。1つはソート済みセグメントでのプライマリキーのルックアップに影響するものでした。もう1つは、成長中のセグメントで2つのフィールドを比較するフィルターに影響するものでした。</li>
<li><strong>リカバリ中の削除エンティティ：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>では、削除の順序が乱れたリプレイにより、削除されたエンティティが検索結果やクエリ結果に表示されたままになる可能性があるリカバリの問題を修正しました。</li>
<li><strong>PulsarをWALとして使用する場合のコミット済み書き込み：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>では、コミット済みデータが失われる可能性があるチャネルハンドオーバーのシナリオを修正しました。この修正により、デフォルトのPulsarプロデューサーアクセスモードが<code translate="no">exclusive</code>に変更され、<strong>Pulsar 2.8.0以降</strong>が必要になります。</li>
<li><strong>2.6から3.0へのローリングアップグレード：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>では、ローリングアップグレード中の<code translate="no">count(*)</code>エラーと、アップグレード前に開始されたインポートジョブが99%で停止する可能性がある別の問題を修正しました。</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">より高速なフィルター、より迅速なフェイルオーバー、より優れたインデックス構築<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>フィルタリング：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a>では、スカラーフィルタリングパスでのCPU競合を削減しました。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>では、<code translate="no">ARRAY_LENGTH</code>フィルターを最適化しました。リリースノートで報告されたワークロードでは、スループットが<strong>102 QPSから270 QPS</strong>に向上しました。</li>
<li><strong>障害回復：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a>では、一時的なetcd障害によって引き起こされるコーディネーターのクラッシュを修正しました。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>では、デフォルトのgRPCキープアライブタイムアウトを<strong>20秒から2秒</strong>に短縮し、ノードが電源やネットワーク接続を失ったときに、Milvusが到達不能なノードを検出して正常なレプリカにより早く切り替えられるようにしました。</li>
<li><strong>DataNodeのスケジューリングとインデックス構築：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>では、推定CPUおよびメモリ要件を使用してDataNodeタスクをスケジューリングします。また、インデックスデータの準備、構築、アップロードをパイプライン化し、これらのステージがオーバーラップできるようにしました。</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">アップグレード前の確認事項<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>RESTおよびインポート権限（<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>）：</strong>クライアントがメトリクスポートでレガシーREST（<code translate="no">/api/v1/*</code>）ルートを使用している場合は、それらの呼び出しをREST v2 APIまたはgRPC SDKに移行してください。binlogバックアップ（<code translate="no">backup=true</code>）またはL0セグメントをインポートする場合は、それらのジョブを実行するロールがクラスターレベルの<code translate="no">ImportBinlog</code>権限を持っていることを確認してください。</li>
<li><strong>有界整合性：</strong><a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>では、デフォルトの陳腐化ウィンドウが<strong>5秒から60秒</strong>に増加しました。アプリケーションが以前のデフォルトウィンドウ内で最近書き込まれたデータが表示されることに依存している場合は、この設定を確認してください。</li>
<li><strong>Import V3：</strong>。<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>ではImport V3が自動的に有効になります。一度有効にすると、無効にすることはできません。インポートが本番環境のワークフローの一部である場合は、アップグレード検証に代表的なジョブを含めてください。</li>
</ul>
<p>アップグレードを計画中ですか、またはこれらの機能のいずれかを試していますか？<a href="https://milvus.io/office-hours">Milvusオフィスアワー</a>セッションを予約してセットアップについて相談するか、コミュニティ<a href="https://milvus.io/slack">Slack</a>で質問してください。</p>
