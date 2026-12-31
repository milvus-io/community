---
id: milvus-import-v3.md
title: 'Milvus Import V3: より高速な一括インポート、I/O リクエストの削減'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: Milvus Import V3は、64パーティションのテストでインポート時間を79%削減しました。その仕組みとアップグレード方法をご覧ください。
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>パーティションを追加すると、Milvus が同じ Parquet ファイルのインポートに時間がかかるのはなぜですか？</p>
<p><code translate="no">tenant_id</code> を <a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a>として使っている場合、この現象を見たことがあるかもしれません。ジョブを確認すると、インポートされた行数は合計と一致しています。数分後もステータスはまだ <code translate="no">Importing</code> のままです。ファイルとパーティションの数が十分に多いと、ジョブは失敗することさえあります。</p>
<p>インポートが数ギガバイトから数百ギガバイトに増えるにつれて、これらの問題が見られるようになりました。その頃には、多くのチームが単一の<a href="https://milvus.io/docs/multi_tenancy.md">マルチテナントコレクション</a>で数十〜数百のパーティションを使っていました。Import V3 では、これらの問題に対処するためにバルクインポートパイプラインを再設計しました。Milvus 3.0.7 以降、クラスターがバージョン要件を満たしていれば、Import V3 がデフォルトで有効になります。新機能は次のとおりです:</p>
<ul>
<li><p><strong>より高速なバルクインポート。</strong> Import V3 はソースファイルの読み取りにかかる時間が短縮され、最後の行が書き込まれた後の待ち時間も削減されます。2シャード・64パーティションのテストでは、インポート時間が約84分から18分に79%短縮されました。単一パーティションでも、同じインポートにかかる時間は23%短縮されました。</p></li>
<li><p><strong>小さなセグメントとストレージリクエストの削減。</strong> データをより大きなバッチで書き込むため、小さなセグメントの生成が減り、オブジェクトストレージへのリクエストも少なくなります。ストレージプロバイダーがリクエストごとに課金している場合、コスト削減にもつながります。</p></li>
<li><p><strong>大規模・多パーティションのインポートに対するサポート向上。</strong> テストでは、Import V3 は、より多くのパーティション数で以前は失敗していたジョブを、同じ入力ファイルとクラスターリソースを使用して完了しました。</p></li>
</ul>
<p>同じファイルとAPI呼び出しを引き続き使用できます。Import V3 はオープンソースの Milvus の一部であり、GitHub の<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">デザインドキュメント</a>ですべての段階を詳しく説明しています。</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Import V2 から Import V3 への変更点<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 2.x のバルクインポートパイプラインを <em>Import V2</em> と呼んでいます。これは、インポートが小さく、コレクションのパーティションが少ない場合にうまく機能しました。両方が増えるにつれて、データの編成方法と書き込み方法を再検討する必要がありました。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>領域</th><th>Import V2</th><th>Import V3</th><th>あなたにとっての意味</th></tr>
</thead>
<tbody>
<tr><td>セグメント計画</td><td>各タスクが独自のセグメントを書き込む</td><td>セグメントはタスク間で計画される</td><td>小さなセグメントが少なくなる</td></tr>
<tr><td>オブジェクトストレージ</td><td>頻繁な小規模書き込み</td><td>より大きなバッチ書き込み</td><td>ストレージリクエストの削減</td></tr>
<tr><td>ソート</td><td>インポート後にセグメントをソートして書き直す</td><td>事前にソートされたフラグメントをマージする</td><td>最後の行が書き込まれた後の待ち時間が短縮</td></tr>
<tr><td>Parquetファイルの読み取り</td><td>2回のフルリード</td><td>フッターチェックと1回のフルリード</td><td>ソースデータを通過する回数が1回減る</td></tr>
<tr><td>メタデータ</td><td>すべてのファイルとバケットの統計</td><td>ファイルごとの行数、ID範囲、フラグメント割り当て</td><td>大規模インポートでメタデータサイズ制限を回避</td></tr>
<tr><td>DataNodeリソース</td><td>より低いメモリ使用量</td><td>より高いメモリ使用量とディスク上の一時ファイル</td><td>追加のメモリとローカルディスク容量が必要</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 は各 Parquet ファイルを2回読み取り、すべてのセグメントを書き直します。Import V3 は各ファイルを1回読み取り、Reshard 中に行をグループ化してソートし、ソート済みフラグメントをセグメントにマージします。</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">複数のタスクが1つのセグメントに貢献できるようになりました</h3><p>V3 では、ソースファイルの読み取りと、各行がどのセグメントに属するかの決定を分離しています。これにより、インポート時間がパーティション数に影響されにくくなります。</p>
<p><strong>では、なぜ V2 で同じファイルをより多くのパーティションを持つコレクションにインポートする方が時間がかかったのでしょうか？</strong> V2 では、DataCoord がソースファイルをサイズごとにグループ化し、各グループを個別のインポートタスクに割り当てていました。各タスクは自分のファイルを読み取り、独自のセグメントを書き込んでいました。</p>
<p>難しいのは、セグメントには同じシャードとパーティションに属する行しか含めることができない点です。この組み合わせを <em>バケット</em> と呼びます。同じバケットの行は、数百のソースファイルに分散している可能性があります。</p>
<p>たとえば、3つのインポートタスクがそれぞれ同じ4つのバケットのデータを持っているとします。バケットごとに1つのセグメントで十分であっても、V2 は少なくとも12個のセグメントを書き込みます。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>3つのタスクがそれぞれ4つのバケットの各バケットに対して別々のセグメントを書き込む</span>
  </span>
</p>
<p>パーティションが増えると、各タスクが書き込むバケットも増えます。書き込みバッファはそれらのバケットに分割されるため、それぞれに割り当てられる領域は少なくなります。その結果、タスクはより小さなバッチをより頻繁にフラッシュします。同じ量のデータがはるかに多くのセグメントに分散され、書き込みに必要なリクエストもはるかに多くなる可能性があります。</p>
<p>バッファを増やしたり、タスク数を減らしたりしても、この問題は解決しませんでした。問題はタイミングにありました。V2では、ソースファイルが互いの行を見ることのないタスクに分割された後、各タスクの書き込み中にのみ行がバケットに割り当てられていました。</p>
<p>V3でも、タスクは引き続きファイルを並行して読み取ります。ただし、セグメントに直接書き込む代わりに、<em>フラグメント</em>と呼ばれる中間ファイルを生成します。</p>
<p><strong>Reshard</strong>では、各DataNodeがソースファイルを読み取りながら、行をバケットごとにグループ化します。バケットバッファがいっぱいになると、DataNodeは行を主キーでソートしてエンコードし、読み取りを続けながらバックグラウンドでフラグメントをアップロードします。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>3つのファイルの行がバケットごとにグループ化され、主キーでソートされる</span>
  </span>
</p>
<p>MapReduceを使ったことがあれば、ここでのシャッフルとソートに気づくでしょう。バケットがグループ化キーになります。</p>
<p>最後のアップロード後、各タスクはすべてのフラグメントのバケット、行数、サイズをリストした<em>マニフェスト</em>を書き込みます。その後にのみ、DataCoordはタスクを完了としてマークします。</p>
<p><strong>Planning</strong>中に、DataCoordはすべてのタスクからマニフェストを収集し、フラグメントをバケットごとにグループ化し、サイズを合計してセグメント境界を決定します。</p>
<p>たとえば、<strong>同じバケットからの8つの128 MBフラグメントで1 GBのセグメントを満たせます</strong>。それらが3つの異なるタスクによって生成された場合でも同様です。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>3つのタスクがバケットB用に11個のフラグメントを生成します。8個は最初のセグメントに入り、3個は次のセグメントに入ります</span>
  </span>
</p>
<p>DataCoordは計画された各セグメントに一意のIDを割り当てます。フラグメントを分割したり、セグメント間で共有したりすることは決してありません。ターゲットサイズより大きいフラグメントは、それだけで1つのセグメントになります。</p>
<p>このようにして、ソースファイルを読み取るタスクの数に関係なく、各バケットのデータ量によってセグメントのサイズが決まります。</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">別途のソートと書き換えは不要</h3>
<p>これらのフラグメントにはもう1つの利点があります。主キーでソート済みであり、これはMilvusがインデックス作成と検索に必要とする順序です。</p>
<p>ここで、最初に挙げたもう1つの疑問に戻ります。<strong>インポートされた行数が合計と一致するのに、インポートジョブがまだ<code translate="no">Importing</code>と表示されるのはなぜですか？</strong></p>
<p>V2では、ソートされていないセグメントを書き込んでいました。最後の行が書き込まれた後も、各セグメントを読み戻し、主キーでソートして、再度オブジェクトストレージに書き込む必要がありました。このステップを<em>SortCompaction</em>と呼びます。</p>
<p>ソート自体はテストでは数秒しかかかりませんでした。ほとんどの時間はデータの移動に費やされました。そして、生成する小さいセグメントが多ければ多いほど、そのプロセスを繰り返す回数が増えました。</p>
<p>V3では、各<strong>Import</strong>タスクはソート済みフラグメントのリストを受け取り、<em>k-wayマージ</em>を使用してそれらを1つのセグメントにマージします。</p>
<p>各フラグメントの次の行を比較し、最小の主キーを持つ行を書き込みます。これにより、セグメント全体をメモリにロードすることなく、ソート済みセグメントを生成できます。</p>
<p>デフォルトでは、一度に最大128個のフラグメントをマージします。より大きなグループの場合は、段階的にマージし、中間結果をローカルディスクに保持します。各フラグメントはオブジェクトストレージから1回だけ読み取り、作業が完了したら一時ファイルを削除します。</p>
<p>また、標準のセグメントライターを再利用して、タイムスタンプの割り当て、主キー統計の収集、Bloomフィルターの構築、大きな<code translate="no">TEXT</code>値の別オブジェクトへの分割、BM25用の出現頻度の記録を行います。</p>
<p><strong>別途のソートと書き換えは不要になりました。</strong>インデックスの構築が完了するのを待つ間、ジョブは引き続き<code translate="no">Importing</code>と表示されることがあります。</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Parquetファイルごとに1回のフル読み取り</h3>
<p>Reshard後にセグメントを計画することで、インポート開始時の作業も削減されます。</p>
<p>V2では、各ソースファイルを2回読み取っていました。最初のパスで各バケットの行数とバイト数をカウントし、DataCoordがセグメントを計画できるようにしていました。その統計情報を保持し、行を破棄して、インポート中にファイルを再度読み取っていました。</p>
<p>V3では、フラグメントマニフェストから実際のデータ分布を取得します。<strong>PreImport</strong>中に必要なのは、各ファイルの総行数だけです。</p>
<p>ParquetファイルとNumPyファイルの場合、それぞれファイルのフッターとヘッダーからそれを取得できます。JSONファイルとCSVファイルは、行数を数えるためにフルスキャンが必要です。</p>
<p><strong>そもそもPreImportがまだ必要なのはなぜですか？</strong></p><p>Milvus は各行に内部 ID を割り当てます。AutoID が有効な場合、プライマリキーも生成されます。タスクが失敗して別の DataNode が再試行する場合、両方が同じ行に同じ ID を割り当てる必要があります。</p>
<p>行数が分かっていれば、Reshard が始まる前に各ファイルに固定の ID 範囲を予約できます。これらの範囲は書き込み先行ログ（WAL）とジョブメタデータに記録されるため、再試行時も常に同じ ID が使用されます。</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">大規模インポートの失敗を削減</h3><p>バケット単位の統計情報を廃止したことで、大規模インポートで発生していた別の問題も解決されました。</p>
<p>V2 では、DataCoord はそれらの統計情報を Milvus のメタデータストアである etcd に保存していました。統計情報テーブルのサイズは、ソースファイル数にバケット数を掛けた数に応じて増加しました。128 パーティションでのテストでは、テーブルが単一の etcd リクエストの 2 MB 制限を超え、インポートが失敗しました。</p>
<p>つまり、データセットがまったく同じでも、パーティションを追加するだけでインポートが失敗する可能性があったのです。</p>
<p>V3 ではこのテーブルが廃止されました。DataCoord は各ファイルの行数と ID 範囲、およびセグメントとフラグメントの対応関係のみを追跡すればよくなりました。これにより、数百のパーティションにまたがるデータインポート時の失敗原因の 1 つが解消されました。</p>
<p><strong>しかし、マージ中にノードが失敗したらどうなるのでしょうか？</strong></p>
<p>別のノードが同じセグメントプランを使用してマージを再試行できます。DataCoord は以前の試行からの遅延結果を無視するため、重複送信が防止されます。コレクションスキーマと一致しないファイルなどの入力エラーは、ジョブ全体を失敗させます。Milvus は部分的なインポートをコミットしません。</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">パーティション数増加に伴う固定バッファ予算</h3><p>パーティションが増えるということは、Reshard 中にバッファリングするバケットも増えるということです。どれだけのメモリが必要でしょうか？</p>
<p>フラグメントのデフォルトのターゲットサイズは 128 MB です。2 つのシャードと 1,024 のパーティションがある場合、2,048 個のバケットがあります。すべてのバケットに対して一度に 128 MB をバッファリングすると、<strong>単一タスクに 256 GB のメモリが必要になります。</strong></p>
<p>その代わりに、Reshard タスクごとに、行のバッファリング用の固定メモリ予算を割り当てます。データが収まり、ノードに十分な空きメモリがあれば、すべてがメモリ内に保持されます。</p>
<p>タスクが予算に達すると、最大のバケットバッファをローカルディスクにスピルします。最大のものを選択することで、より多くの容量を解放しつつ、小さいバッファはメモリ内に保持します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>この例では、24 個のバケットが 2 GB のメモリ予算を共有しています。最大のバッファが最初にローカルディスクへスピルします</span>
  </span>
</p>
<p>タスクがソースファイルの読み取りを完了すると、スピルした行を読み戻し、残りの行と一緒にソートしてフラグメントを書き込みます。一時ファイルは使用後に削除され、再起動時にもクリアされます。</p>
<p>DataNode は各バッチ後に利用可能なメモリもチェックし、メモリが不足している場合はより早くスピルできます。</p>
<p>同時実行されるタスク数を制御するために、DataCoord と DataNode は各タスクに対して同じメモリ見積もりを使用します。リソースが不足している場合、新しいタスクは待機します。</p>
<p><strong>Import V3 はメモリと引き換えに I/O リクエストを削減します。</strong> 32 GB メモリの DataNode でのベンチマークでは、V3 はノードあたり最大 26～30 GB に達しましたが、V2 は 11～26 GB でした。各タスクのバッファ予算が固定されているため、1 から 1,024 パーティションに増やしても、このピーク値は増加しませんでした。スピルした行用にローカルディスクの空き容量も必要です。</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">10 構成にわたる一括インポートのベンチマーク<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Import V2 と V3 を同じデータセットとクラスタでテストしました。10 構成にわたり、変更したのはシャード数とパーティション数のみです。</p>
<table>
<thead>
<tr><th>テスト設定</th><th>値</th></tr>
</thead>
<tbody>
<tr><td>データセットサイズ</td><td>約 111 GB</td></tr>
<tr><td>行数</td><td>約 3,800 万行</td></tr>
<tr><td>ソースファイル</td><td>1,100 個の Parquet ファイル（11 のインポートジョブとして送信）</td></tr>
<tr><td>スキーマ</td><td>13 フィールド（512 次元の <code translate="no">FLOAT16_VECTOR</code> フィールドと <code translate="no">FLAT</code> インデックスを含む）</td></tr>
<tr><td>DataNodes</td><td>10 ノード（各 8 CPU コア、32 GB メモリ）</td></tr>
<tr><td>シャード</td><td>1 または 2</td></tr>
<tr><td>パーティション</td><td>1～1,024（パーティションキーを使用）</td></tr>
<tr><td>ターゲットセグメントサイズ</td><td>1 GB</td></tr>
<tr><td>インポート時間</td><td>送信から <code translate="no">Completed</code> までのエンドツーエンド（インデックス構築を含む）</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">64 パーティションでインポート時間が 79% 短縮</h3><p>2 シャード・64 パーティションの構成で、Import V3 はインポート時間を 79% 短縮し、約 84 分から約 18 分になりました。</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>シャード × パーティション</th><th>Import V2</th><th>Import V3</th><th>短縮時間</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 秒</td><td>643 秒</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5,058 秒</td><td>1,069 秒</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>失敗</td><td>1,075 秒</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>失敗</td><td>1,036 秒</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="全10構成におけるインポート時間。縞模様のバーは失敗した2つのV2インポートの推定値です" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>全10構成におけるインポート時間。縞模様のバーは失敗した2つのV2インポートの推定値です</span>
  </span>
</p>
<p>すべての10構成において、Import V3はパーティション数が1から1,024に増えても、各インポートを約10〜18分で完了しました。V2が完了した8構成では、V3はインポート時間を14%〜79%短縮しました。128および1,024パーティションでは、V2はインポートを完了できませんでした。V3は両方のインポートを18分未満で完了しました。</p>
<p>64パーティションのテストでは、データがどれほど断片化されるかも示されました。V2では、1,100ファイルが12以上のインポートタスクに分割され、各タスクが128すべてのバケットに書き込みました。データ分布と1 GBのターゲットセグメントサイズを考慮すると、各バケットに必要なセグメントは1〜2個のみで、合計約200個でした。V3は256個を書き込み、バケットあたり2個です。V2は約2,000個を生成し、各セグメントの平均はわずか64 MBでした。</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">オブジェクトストレージリクエストを98%削減</h3><p>インポート時間の違いにもかかわらず、両バージョンが転送したデータ量はほぼ同じでした。各バージョンは約130 GBを読み取り、約215 GBを書き込みました。</p>
<p>違いは、必要なリクエスト数でした。2シャード・64パーティションでは、総リクエスト数は<strong>約217万件から43,000件</strong>に減少し、約98%の削減となりました。V2はデータを2,000セグメントに小分けにして書き込み、SortCompaction中にすべてのセグメントを読み戻して書き直しました。V3は最大128 MBのフラグメントを書き込み、マージ時におのおのを1回だけ読み取りました。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>シャード × パーティション</th><th>リクエスト種別</th><th>Import V2</th><th>Import V3</th><th>削減</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>読み取り</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>書き込み</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>読み取り</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>書き込み</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3読み取りリクエスト（左）と書き込みリクエスト（右）。縞模様のバーは失敗した2つのV2インポートの推定値です" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>S3読み取りリクエスト（左）と書き込みリクエスト（右）。縞模様のバーは失敗した2つのV2インポートの推定値です</span>
  </span>
</p>
<p>2シャードのテストでは、パーティション数を4から64に増やすと、V3の読み取りリクエストは17,000から21,000に増加し、書き込みリクエストは約22,000で安定していました。</p>
<p>1,024パーティションでは、V3の読み取りおよび書き込みリクエストは64パーティション時よりも多く、それぞれ約104,000件の読み取りと59,000件の書き込みでした。セグメントはバケットをまたげないため、2,048バケットは少なくとも2,048セグメントを意味し、そのほとんどが1 GBを大きく下回ります。それでも、2つのインポートはほぼ同じ時間で完了しました。</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Import V3の有効化と確認<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>以降、クラスタがバージョン要件を満たすと、Import V3は自動的に有効になります。同じファイルとAPI呼び出しを引き続き使用できます。</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Import V3へのアップグレード</h3><p><strong>アップグレードする前に、各DataNodeの利用可能なメモリとローカルディスク容量を確認してください。</strong>デフォルト設定は、ほとんどのデプロイメントで機能します。</p>
<ul>
<li><p><strong>メモリ。</strong><code translate="no">reshardResidentBucketCap</code>を16に、<code translate="no">fragmentSizeInMB</code>を128に設定すると、各Reshardタスクのバッファ予算は2 GB（16 × 128 MB）になります。ライトバッファとヘッドルームを含め、<strong>タスクあたり5〜6 GBのメモリ</strong>が必要と見積もっています。</p></li>
<li><p><strong>ローカルディスク。</strong>別のテストでは、8 GBと16 GBのメモリを搭載したノード上の128バケットに40 GBのデータをインポートしました。ジョブは正常に完了し、約40〜55 GBの一時データがディスクに書き込まれました。ボリュームをサイジングする前に、ご自身のワークロードでディスク使用量を確認してください。</p></li>
</ul><p><strong>標準アップグレードの場合、<code translate="no">dataCoord.import.enableImportV3</code> は <code translate="no">auto</code> に設定したままにしてください。</strong> オンラインのDataNode、StreamingNode、DataCoordがすべて1分間Milvus 3.0.7以降で稼働すると、新しいファイルインポートはV3を使用します。進行中のジョブは元のバージョンで継続されます。</p>
<blockquote>
<p><strong>重要。</strong> アクティベーションは一方通行です。Import V3がアクティブになると、V2に戻したり、互換性のないバージョンにダウングレードすることはできません。現時点でV2を維持する必要がある場合は、V3がアクティブになる前に <code translate="no">dataCoord.import.enableImportV3</code> を <code translate="no">false</code> に設定してください。</p>
</blockquote>
<p>一括インポートが本番ワークフローの一部である場合は、バージョン互換性を確認し、アップグレード前にテストクラスターで代表的なインポートを実行してください。</p>
<p>次の設定はV3を強制し、バージョンチェックをスキップします。すべてのDataNode、StreamingNode、DataCoordがV3をサポートしていることを確認した後にのみ使用してください。</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">インポートの実行と検証</h3><p><strong>すでに一括インポートを使用している場合</strong>、既存のスクリプトをテストコレクションに対して実行してください。ファイル、シャード数、パーティション数、インデックス設定を同じに保つことで、アップグレード前後のインポート時間を比較できます。</p>
<p><strong>一括インポートを初めて使用する場合</strong>、コレクションを作成し、スキーマに合わせて<a href="https://milvus.io/docs/prepare-source-data.md">データを準備</a>し、ファイルをオブジェクトストレージにアップロードします。次に<a href="https://milvus.io/docs/import-data.md">インポートジョブを送信</a>します。</p>
<p>いずれの場合も、ジョブIDを保存し、それを使って2つのことを確認します。</p>
<ol>
<li><p><strong>どのバージョンで実行されましたか？</strong> DataCoordログで、<code translate="no">import v3 planning packed segment plans</code> とともにジョブIDを探します。Milvus 3.0.7および3.0.8では、この<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">INFOメッセージ</a>によって、ジョブがV3プランニングに到達したことが確認できます。進捗API自体はインポートバージョンを報告しません。</p></li>
<li><p><strong>インポートは成功しましたか？</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">インポートの進行状況を確認</a>し、<code translate="no">Completed</code> を待ちます。行数を確認し、前回の実行と経過時間を比較します。ジョブが <code translate="no">Failed</code> を返した場合は、<code translate="no">reason</code> フィールドを確認します。</p></li>
</ol>
<p>インポートが遅くなったり、パーティションを追加するにつれて失敗し始めた場合は、テストクラスターをMilvus 3.0.7以降にアップグレードして、そのうちの1つを再実行してください。結果をお聞かせいただけると嬉しいです。アップグレード前後の数値を<a href="https://milvus.io/community">Milvusコミュニティ</a>で共有してください。</p>
