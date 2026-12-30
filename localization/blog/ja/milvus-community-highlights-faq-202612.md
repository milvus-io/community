---
id: milvus-community-highlights-faq-202612.md
title: Milvus コミュニティのハイライトと FAQ | 2026年12月
author: Jael Gu
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_community_highlights_faq_202612_7ed6d4e8d7.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: >-
  Milvus, filtered search, consistency levels, replica scaling, Milvus Backup,
  vector database
meta_title: Milvus Community Highlights and FAQ | December 2026
desc: >-
  Milvusコミュニティから寄せられた、フィルター検索、書き込みパフォーマンス、一貫性、レプリカのスケーリング、バックアップ、ストレージ移行、およびローカルビルドに関する12の質問をご覧ください。
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202612.md'
---
<p>単一のベクトルを取得するのに、なぜこんなにCPUを使用するのでしょうか？ また、2億5000万ベクトルを復元したばかりの場合、バックアップ以降に追加された行だけを持ってくることができますか？</p>
<p>これらは、12月のMilvusコミュニティのディスカッションから選んだ12の質問のうちの2つです。さらに、挿入直後に行を読み取った場合の挙動や、トラフィックの急増後にスケールバックする際の検索速度の低下を抑える方法についても解説します。</p>
<p>ご自身の質問を <a href="https://milvus.io/slack">Milvus Community Slack</a> に持ち込むか、<a href="https://milvus.io/office-hours">Milvus Office Hours セッションを予約</a>して、チームと一緒にセットアップを確認してください。</p>
<h2 id="Search--Filtering" class="common-anchor-header">検索 &amp; フィルタリング<button data-href="#Search--Filtering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-How-do-I-debug-a-heavily-filtered-search-that-doesn’t-return-an-item-I-expected" class="common-anchor-header">1. 強いフィルタリングを行った検索で、期待したアイテムが返されない場合、どうデバッグすればよいですか？</h3><p>トップKに入ると思っていた行がありません。比較用に別のFLATコレクションを保持すべきでしょうか、それとも正確な結果をオフラインで計算すべきでしょうか？ 小さなランダムサンプルで十分でしょうか？</p>
<p>単一の欠落ヒットについては、ライブコレクションから始めてください。再現可能な再現率テストには、通常はオフラインでベースラインを計算します。ライブのFLATミラーを使用すると、挿入、アップサート、削除に追従する作業が追加されます。</p>
<ol>
<li><strong>可視性とフィルタリングを確認します。</strong> Strong整合性の場合、まず <code translate="no">id == 42</code> をクエリし、次に元のフィルタ、例えば <code translate="no">id == 42 and (region == "EU" and price &lt; 100)</code> を追加します。最初のクエリが何も返さない場合は、コレクション、パーティション、書き込み履歴を確認してください。2番目のクエリだけが空の場合、保存された値とフィルタを比較してください。読み取り間の書き込みを考慮に入れてください。</li>
<li><strong>カットオフを確認します。</strong> 保存されているベクトルを同じメトリックでクエリと照合してスコア付けします。<a href="https://milvus.io/docs/metric.md">L2</a>の場合は、二乗距離を比較します。L2では低い方が良く、コサイン類似度と内積では高い方が良いです。最後に返されたヒットを上回る場合は調査が必要です。他の欠落行がまだこの行よりも上位にある可能性があります。</li>
<li><strong>正確なトップKを確立します。</strong> データを固定し、同じクエリベクトル、フィルタ、メトリック、Kを使用します。サンプリングが必要な場合は、クエリから始めてください。候補行をダウンサンプリングすると、カットオフとインデックス構造の両方が変わる可能性があります。単純なフィルタの場合は、すべての一致行をオフラインでスコア付けします。複雑なフィルタの場合は、<a href="https://milvus.io/docs/get-and-scalar-query.md">QueryIterator</a>を使用して候補を取得するか、固定データ上に一時的な<a href="https://milvus.io/docs/flat.md">FLATインデックス</a>を構築します。</li>
</ol>
<p>行が正確なトップKの外にある場合は、そのスコアとカットオフでのタイを確認してください。余裕を持って内側に入っている場合は、フィルタ選択率ごとに再現率を比較してください。HNSWの<code translate="no">ef</code>などの検索予算を変え、<a href="https://milvus.io/docs/filtered-search.md">反復フィルタリング</a>を個別にテストしてください。</p>
<h3 id="2-Why-is-a-single-row-lookup-slow-when-I-return-the-raw-vector" class="common-anchor-header">2. 生のベクトルを返すとき、単一行のルックアップが遅いのはなぜですか？</h3><p>コレクションには数千万行あります。<code translate="no">item_key == "sample_001"</code>という文字列フィールドでフィルタリングし、<code translate="no">limit=1</code>を設定して、生のベクトルを返しています。類似性検索を実行していないのに、なぜこれほどQueryNodeのCPUを使用するのでしょうか？ スカラーインデックスとベクターインデックスのどちらを変更すべきですか？</p>
<p><strong>まず、<code translate="no">item_key</code>のスカラーインデックスを確認してください。</strong> ベクターインデックスは文字列比較を高速化しません。このクエリが時間を費やす可能性のある場所は2つあります。</p>
<ul>
<li><strong>行の特定。</strong> <code translate="no">limit=1</code>はMilvusが返す行数を制限します。Milvusは複数のセグメントにわたってフィルタを評価し、結果をマージする場合があります。クエリが触れるセグメントの数と、それらが<code translate="no">item_key</code>に使用可能なスカラーインデックスを持っているかどうかを確認してください。<a href="https://milvus.io/docs/inverted.md">転置インデックス</a>は、頻繁な等価ルックアップに役立ちます。 <code translate="no">item_key</code>がコレクションの主キーである場合は、<a href="https://milvus.io/docs/get-and-scalar-query.md"><code translate="no">get(ids=...)</code></a>を直接使用できます。</li>
<li><strong>生のベクトルの返却。</strong> 512次元のFloat32ベクトルはわずか2KiBですが、キャッシュミスが発生すると、はるかに大きなブロックの読み取りとデコードが必要になる場合があります。キャッシュが温かい場合でも、ベクトルのコピー、シリアライズ、転送には追加の作業が発生します。一部のインデックスは生のベクトルを保持するのに対し、他のインデックスではMilvusがそれらを<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2453-L2472">個別に取得</a>する必要があるため、ベクターインデックスはこのステップに影響を与える可能性があります。</li>
</ul>
<p>スカラーインデックスが関連するセグメントを既にカバーしている場合は、代表的なキー範囲でのキャッシュヒットとオブジェクトストレージ読み取りを確認してください。ストレージ読み取りが低いままCPU使用率が高い場合は、インデックスを変更する前に、フィルタ評価、結果アセンブリ、シリアライズをプロファイリングしてください。</p>
<h3 id="3-How-can-I-tell-whether-my-switch-from-Parquet-to-Vortex-took-effect" class="common-anchor-header">3. ParquetからVortexへの切り替えが有効になったかどうかを確認するにはどうすればよいですか？</h3><p>Storage V3でVortexを選択した後、HNSWベンチマークでは同じデータでQPSとレイテンシがほぼ同じになりました。報告されたランダム読み取りの25倍の高速化が、なぜ検索の高速化につながらなかったのでしょうか？</p>
<p><strong>ベンチマーク内のセグメントの形式を確認してください。</strong> Milvus 3.0 では、<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/architecture/storage-v3.md#L22-L31">Storage V3 のオプションとして Vortex</a> が追加されました。<code translate="no">common.storage.useLoonFFI</code> が有効になっていることを確認してください。<code translate="no">dataNode.storage.format</code> を <code translate="no">vortex</code> に変更した場合は、データを書き込むコンポーネントやデータをコンパクトするコンポーネントを再起動して、この <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/util/paramtable/component_param.go#L8545-L8550">起動時設定</a> を適用してください。既存のParquetファイルは、再書き込みされるまでその形式が保持されます。</p>
<p>隔離されたテストクラスタで、新しいコレクションにデータを書き込んでください。書き込み前とデータのフラッシュ後に、<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/metrics/datacoord_metrics.go#L45-L57">Prometheus のセグメント数</a> を比較してください。<code translate="no">milvus_datacoord_segment_num{segment_state="Flushed",segment_format="vortex"}</code> の増加を確認してください。この数はコレクション全体にわたります。共有クラスタでは、ベンチマークセグメントのメタデータ内の <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/flushcommon/syncmgr/pack_writer_v3.go#L398-L406">各カラムグループに記録された形式</a> を確認してください。</p>
<p><a href="https://milvus.io/blog/why-we-built-loon-a-storage-engine-for-ai-data-that-never-stops-changing.md#What-the-benchmark-shows">Loon ベンチマーク</a>では、40,000行のローカルファイルから1,000行のランダム行を取得する場合、Vortexは1MBの行グループを持つParquetよりも約25倍高速であることがわかりました。IDとスコアだけを返すインメモリの<a href="https://milvus.io/docs/hnsw.md">HNSW検索</a>では、ファイルの読み取りに費やす時間が非常に短い場合があります。違いを測定するには、同じデータを2つの新しいコレクション（各形式1つ）に取り込みます。インデックス設定、クエリ、同時実行性を固定してください。同様の再現率で、IDとスコアだけの場合、次にテキストフィールドを含めた場合のp95レイテンシとストレージ読み取りを比較してください。検索が実際にストレージから読み取る場合に違いが見られます。</p>
<h3 id="4-Why-is-Milvus-still-scanning-raw-vectors-when-the-index-task-says-Finished" class="common-anchor-header">4. インデックスタスクが<code translate="no">Finished</code>と表示されているのに、Milvusがまだ生のベクトルをスキャンしているのはなぜですか？</h3><p><code translate="no">StructArray</code>に1行あたり20個のベクトルを格納しています。1つのシールドセグメントには500行しかありませんが、10,000ベクトルがあります。Milvusがインデックスを構築するには十分でしょうか？ 新しいセグメントがオンラインになったときに検索が遅くなる理由を、インデックスの欠落で説明できるでしょうか？</p>
<p><strong>Milvusは小さなセグメントをスキップした後、タスクを完了としてマークできます。</strong> 1つの検索で、あるセグメントのインデックスを使用し、別のセグメントの生のベクトルをスキャンすることができます。<a href="https://milvus.io/docs/configure_indexcoord.md">インデックス作成のしきい値</a>（<code translate="no">indexCoord.segment.minSegmentNumRowsToEnableIndex</code>）はデフォルトで<strong>1,024</strong>です。この例では、Milvusが500行、10,000ベクトル、またはその両方を数えるかが重要な質問です。</p>
<ul>
<li><strong>Milvus 2.6.19以前</strong>では、<a href="https://github.com/milvus-io/milvus/blob/v2.6.18/internal/datacoord/task_index.go#L176-L189">しきい値チェックは行数を数えていました</a>。500行しかない場合、Milvusはビルドをスキップします。このベクトル配列の<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2402-L2414">一時インデックス</a>がないと、QueryNodeは生のベクトルをスキャンします。</li>
<li><strong><a href="https://github.com/milvus-io/milvus/blob/v2.6.19/internal/datacoord/task_index.go#L211-L242">Milvus 2.6.19</a>では、要素レベルのインデックスに対してベクトル数のチェックが導入されました</strong>。推定10,000ベクトルはしきい値をクリアします。<code translate="no">MAX_SIM</code>メトリックの場合、実効行数も条件を満たす必要があるため、500行ではまだ不足します。</li>
</ul>
<p>スパイクを調査するには、<strong>検索がいつ遅くなるか</strong>を確認してください。</p>
<ul>
<li><strong>最初の検索だけが遅い。</strong> レイテンシが回復するにつれてストレージ読み取りが減少する場合は、キャッシュの動作とウォームアップを確認してください。データのウォームアップではインデックスは作成されません。</li>
<li><strong>繰り返しの検索でもCPU集中が続く。</strong> フィールドのインデックスが新しいセグメントに構築およびロードされているかどうかを確認してください。トレーシングが有効な場合、<a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L873-L915">検索トレース</a>には、インデックス検索の場合は <code translate="no">finish_searching_vector_index</code>、生のベクトルスキャンの場合は <code translate="no">finish_searching_vector_data</code> が表示されます。</li>
<li><strong>既存の検索が新しいセグメントのトラフィック提供前に遅くなる。</strong> セグメントのロードがクエリとCPU、ディスク、またはネットワーク帯域幅を競合しているかどうかを確認してください。</li>
</ul>
<h2 id="Writes--Consistency" class="common-anchor-header">書き込み &amp; 一貫性<button data-href="#Writes--Consistency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="5-Why-is-my-insert-throughput-so-low-when-I-send-one-row-at-a-time" class="common-anchor-header">5. 一度に1行ずつ送信する場合、挿入スループットが非常に低いのはなぜですか？</h3><p>次の行を送信する前に、各<code translate="no">insert()</code>の完了を待っています。これからクラスタの書き込み容量について何がわかるでしょうか？ 複数のバッチを一度に送信すると、スループットが急上昇します。各行の確認も早くなりますか？</p>
<p>1つのリクエストが進行中の場合、挿入レートは主にクライアントが各応答を待つのにかかる時間を反映します。クラスタの容量を推定するには、同時リクエスト数を徐々に増やし、スループットとレイテンシの両方を追跡してください。<strong>各行の確認に同じかそれ以上時間がかかる場合でも、1秒あたりにより多くの行を書き込むことができます。</strong></p>
<p>各リクエストが100ミリ秒かかり、リトライや一時停止がないとします。リクエストごとに1行の場合、1秒あたり10行になります。同じリクエストレイテンシで、10行のバッチでは1秒あたり100行になります。そのようなバッチを4つ同時に実行すると400行になります。各バッチの最初の行も、他の行が到着するのを待つことになります。</p>
<p>バッチサイズと同時実行性は一度に1つずつ変更してください。1秒あたりの成功行数と、各行がクライアントに到着してから確認応答までのp99時間を追跡してください。p99が上昇する一方でスループットが横ばいになった場合は、キューの発生を確認してください。</p>
<p>行がその時間をどこで費やしているかを調べるには、バッチが満たされるのを待つ時間、<code translate="no">insert()</code>呼び出し、および個別の<code translate="no">flush()</code>呼び出しを測定してください。バッチを満たすのに時間がかかりすぎる場合は、行数制限または時間制限に達したときに送信してください。</p>
<h3 id="6-Why-was-Session-slower-than-Strong-in-my-read-after-insert-test" class="common-anchor-header">6. 挿入後読み取りテストで、SessionがStrongよりも遅かったのはなぜですか？</h3><p>行を挿入して、すぐにIDで検索します。Strongの方がより新しいデータを必要とするため、時間がかかると予想していました。しかし、私のテストではSessionの方が時間がかかりました。<code translate="no">proxy.timeTickInterval</code>を短縮すると、SessionとBounded（<code translate="no">common.gracefulTime=0</code>の場合）には効果がありましたが、Strongにはほとんど影響がありませんでした。StrongはオンデマンドでTimeTickをトリガーできますか？</p>
<p>はい、場合によっては可能です。<strong>Strongはより厳格な鮮度要件がありますが、それがより長い待ち時間を保証するわけではありません。</strong> <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L25-L43">Strong</a>は、読み取り開始までのすべてのクライアントからの書き込みを考慮する必要があります。Sessionは、クライアントがそのコレクションについて追跡した最新の書き込みのみをカバーする必要があります。</p>
<p>挿入が成功するのを待って同じセッションで読み取る場合、<strong>両方のレベルがその書き込みを含める必要があります</strong>。行がまだ表示されていない場合、Session読み取りは<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/querynodev2/delegator/delegator.go#L1196-L1246">Milvusが追いつくのを待ちます</a>。挿入を追跡していない別のリーダーは、Sessionで古いデータを依然として見ることができます。</p>
<p>Milvusはどの書き込みが表示可能かを定期的に通知します。この通知は<a href="https://milvus.io/docs/time_sync.md">TimeTick</a>と呼ばれます。Sessionは次のTimeTickを待つ場合があります。Boundedは通常、一部の最近の書き込みが欠落することを許可しますが、猶予期間をゼロに設定するとその柔軟性が失われます。<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/server/wal/interceptors/timetick/inspector/impls.go#L65-L85">間隔を短くする</a>と、両方のケースで待ち時間を減らすことができます。</p><p>Milvus 2.6以降、<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/querynodev2/delegator/delegator.go#L922-L942">Strong読み取り</a>は、<a href="https://milvus.io/docs/streaming_service.md">ストリーミングサービス</a>が有効な場合に<a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/streamingnode/server/wal/adaptor/wal_adaptor.go#L110-L122">オンデマンドでTimeTickを要求</a>できます。これが、テストで間隔を短くしてもStrongにほとんど効果がなかった理由かもしれません。この最適化には、シャードの<a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/client/handler/handler_client_impl.go#L45-L68">書き込み先行ログへのローカルアクセス</a>が必要です。Standaloneでは、クエリコンポーネントとストリーミングコンポーネントが一緒に実行されます。分散クラスターでは、ローカルアクセスはシャードの配置に依存します。</p>
<p>より代表的な比較を行うには、通常の書き込み負荷でテストを繰り返してください。短い可視性遅延が許容できる場合は、デフォルトのグレース期間付きでBoundedを含めてください。</p>
<h3 id="7-Why-do-Bounded-searches-time-out-when-Kafka-looks-healthy" class="common-anchor-header">7. Kafkaが正常に見えるのに、なぜBounded検索がタイムアウトするのですか？</h3><p>検索がタイムアウトすると、同じブローカーに対するKafkaフェッチタイムアウトが発生します。ブローカーのログは正常に見え、他のコンシューマーは読み取りを続けており、影響を受けたコンシューマーが再接続すると検索は回復します。停止がどこで発生したか、またそれが書き込みの一時停止も説明できるかどうかを、どのように特定すればよいでしょうか？</p>
<p><strong>1つのコンシューマーが停止すると、Kafkaが他のクライアントにサービスを提供している間でも、検索が滞留する可能性があります。</strong><a href="https://milvus.io/docs/tune_consistency.md">Bounded整合性</a>では、Milvusはある程度の遅延を許容できます。チャネルが<code translate="no">common.gracefulTime</code>より遅れると、そのチャネルを必要とする検索は、追いつくまで待たなければなりません。この待機時間がリクエストの期限を超える可能性があります。</p>
<p>トレースが有効な場合は、検索トレースで長い<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/querynodev2/delegator/delegator.go#L1209-L1255"><code translate="no">Delegator-waitTSafe</code>スパン</a>を探してください。これは、QueryNodeがチャネルの<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L15-L19">セーフタイムスタンプ</a>が読み取りに必要な時点に達するまで待機した時間を示します。</p>
<ul>
<li><strong>なぜ同じブローカーなのか？</strong> コレクションにシャードが1つしかない場合、関連するKafkaパーティションをリードしているため、同じブローカーが繰り返し出現する可能性があります。ブローカーIDだけでは、障害がどこで発生したかはわかりません。</li>
<li><strong>最初にどこを確認すべきか？</strong> タイムアウト中に別のコンシューマーが同じパーティションを読み取り続けていたかどうかを確認してください。その場合は、影響を受けたコンシューマーの接続とホストから調べ始めてください。複数のコンシューマーが同時に停止した場合は、ブローカーと共有ネットワークパスを確認してください。</li>
<li><strong>書き込みを別途トレースする。</strong> アプリケーションの送信とリトライを、Milvus Proxyでの受信リクエストおよびエラーと比較してください。書き込みのギャップが検索障害より早く始まったか、長く続いた場合は、共通の原因を特定する前に、両方のタイムラインを調査してください。</li>
</ul>
<p>デプロイメントの<code translate="no">common.gracefulTime</code>の値を確認してください。これは、リクエストタイムアウトとは独立して、データがどの程度古くてもよいかを制御します。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L1098">Milvus 2.6.28</a>および<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/configs/milvus.yaml#L1244">3.0.7</a>では、デフォルトが5秒から60秒に引き上げられました。ウィンドウが大きいほど、アプリケーションが古い結果を許容できる場合、短時間の停止中も検索を実行し続けることができます。</p>
<h2 id="Scaling-Under-Load" class="common-anchor-header">負荷時のスケーリング<button data-href="#Scaling-Under-Load" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-How-can-we-reduce-latency-spikes-when-removing-replicas" class="common-anchor-header">8. レプリカを削除する際のレイテンシースパイクを軽減するにはどうすればよいですか？</h3><p>各レプリカを独自のリソースグループに配置しています。トラフィックスパイクの前にレプリカを追加するのはうまく機能します。しかし、オフピーク時のコスト削減のために、より少ないレプリカで<code translate="no">load_collection()</code>を呼び出すと、レイテンシーが急上昇し、スループットが低下します。</p>
<p>ロード済みコレクションの場合は、<a href="https://milvus.io/docs/resource_group.md#A-good-practice-to-manage-cluster-scaling"><code translate="no">alter_collection_properties()</code></a>を使用して、レプリカ数とリソースグループを一緒に更新してください。このAPIに切り替えることで、このケースではパフォーマンス低下が解消されました。</p>
<p><a href="https://github.com/milvus-io/milvus/blob/v3.0.7/tests/integration/replicas/load/load_test.go#L525-L537"><code translate="no">load_collection()</code>でレプリカ数を減らす</a>こともできますが、その動作はリリースによって異なります。ここで使用されているバージョンであるMilvus 3.0.7では、この方法でスケールダウンすると、コレクションが<code translate="no">Loading</code>状態に戻る可能性があります。<strong>どちらの方法も、安定したレイテンシーやスループットを保証するものではありません。</strong></p>
<p>スケールダウンする前に、維持する予定のグループがすべてのシャードにサービスを提供できることを確認してください。<a href="https://github.com/milvus-io/milvus/blob/v2.6.25/internal/coordinator/restful_replica.go#L61-L111">Milvus 2.6.25</a>および<a href="https://github.com/milvus-io/milvus/blob/v3.0.2/internal/coordinator/restful_replica.go#L59-L109">3.0.2</a>で、グループごとのレディネスレポートが追加されました。MixCoordで<code translate="no">GET /management/replica/loadconfig/compliance?output=per_resource_group</code>を呼び出し、各グループの<code translate="no">Ready</code>を確認してください。<a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/coordinator/restful_replica.go#L206-L230">グループは、コレクションのレプリカが意図したものとは異なるグループにある場合でも、Ready状態になることができます</a>。</p>
<p><a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/milvus_client/milvus_client.py#L2709-L2728"><code translate="no">client.describe_replica(collection_name="products")</code></a>で現在の配置を確認してください。維持する予定のグループを、想定されるQPSと目標p99レイテンシーでロードテストしてください。たとえば、3つのレプリカから2つにスケールダウンするには、<code translate="no">rg_a</code>と<code translate="no">rg_b</code>のそれぞれに1つのレプリカを保持します。</p>
<pre><code translate="no" class="language-python">client.<span class="hljs-title function_">alter_collection_properties</span>(
    collection_name=<span class="hljs-string">"products"</span>,
    properties={
        <span class="hljs-string">"collection.replica.number"</span>: <span class="hljs-string">"2"</span>,
        <span class="hljs-string">"collection.resource_groups"</span>: <span class="hljs-string">"rg_a,rg_b"</span>,
    },
)
<button class="copy-code-btn"></button></code></pre>
<p>変更後、<code translate="no">client.describe_replica(collection_name="products")</code>を再度実行してください。2つのレプリカの<a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/client/types.py#L635-L637"><code translate="no">resource_group</code>値</a>が<code translate="no">rg_a</code>と<code translate="no">rg_b</code>であることを確認してください。QueryNodeを削除する前に、スループットとレイテンシーが安定するまで待機してください。</p>
<h2 id="Backup--Migration" class="common-anchor-header">バックアップと移行<button data-href="#Backup--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="9-My-backup-failed-with-segment--has-no-insert-logs-Did-I-lose-data" class="common-anchor-header">9. バックアップが<code translate="no">segment … has no insert logs</code>で失敗しました。データは失われましたか？</h3><p>etcdではセグメントを確認できますが、オブジェクトストレージにその挿入ログが見つかりません。なぜ<code translate="no">milvus-backup check</code>は成功したのでしょうか。次に何を確認すべきでしょうか？</p>
<p><strong>このエラーだけでは、データが失われたかどうかはわかりません。</strong>Milvus Backupは、<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L623-L635">セグメントの挿入ログを期待しているのに見つからない場合</a>にこのエラーを発生させます。レベル0（L0）セグメントは削除を保持します。ツールがそれを正しく識別した場合、挿入ログの欠落はこのエラーを引き起こしません。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/app/check.go#L127-L203"><code translate="no">milvus-backup check</code></a>は、一時オブジェクトを使用してストレージアクセスをテストします。すべてのセグメントのファイルを検証するわけではありません。</p>
<p>まず、ソースエンドポイント、バケット、<code translate="no">rootPath</code>を実行中のMilvus構成と比較してください。バックアップ先とは別に、ソースバケットを確認してください。有効なバケットでも、プレフィックスが間違っている可能性があります。次に、Birdwatcherで<code translate="no">show segment --segment=123456 --detail</code>を実行し、サンプルIDをエラー内のIDに置き換えてください。</p>
<ul>
<li><strong>BirdwatcherがL0と表示する場合</strong>、Milvus Backupが<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L289-L301">正しいセグメントレベルを受け取ったかどうか</a>を確認してください。レベルが欠落しているか誤っていると、削除専用セグメントに対して挿入ログを期待する可能性があります。</li>
<li><strong>アクティブな通常セグメントの場合</strong>、参照されている各オブジェクトが存在し、バックアップIDがそれを読み取れることを確認してください。オブジェクトが欠落している場合は、メタデータとストレージのバージョン履歴を保持してください。etcdエントリの削除や空のファイルの作成は避けてください。</li>
</ul>
<p>問題を解決したら、バックアップを繰り返し、分離した環境で復元してください。既知の主キー、フィールド値、および削除されたレコードが削除されたままであることを確認してください。</p>
<h3 id="10-We-restored-250-million-vectors-Can-we-copy-just-the-rows-added-since-the-backup" class="common-anchor-header">10. 2億5000万ベクトルを復元しました。バックアップ以降に追加された行だけをコピーできますか？</h3><p>ソースは最初のバックアップ後も書き込みを受け付け続けました。復元したコレクションを削除したり、別の完全復元を実行したりせずに、その変更だけを適用できますか？</p>
<p><strong>Milvus Backupは、Milvus 2.6のbinlogバックアップ以降の変更だけを適用することはできません。</strong><a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109">Milvus 3.0スナップショット</a>も、単一の時点をキャプチャします。</p>
<p>バックアップが見逃した書き込み（復元中に行われた書き込みを含む）の信頼できる記録があれば、復元したコレクションを維持できます。</p>
<ul>
<li><strong>どの行が追加されたかわかっている場合</strong>、アプリケーションからそれらの挿入をリプレイしてください。元の主キーを保持し、リトライ時の<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/insert-and-delete/insert-update-delete.md#L15">重複挿入</a>を防いでください。ターゲットがAutoIDを使用する場合、まず<a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/collections/modify-collection.md#L423-L425">ソースIDを受け入れるかどうか</a>を確認してください。既存の行も変更された場合は、挿入、アップサート、削除を元の順序でリプレイしてください。</li>
<li><strong>バックアップにどの書き込みが含まれるか判断できない場合</strong>、新しいバックアップを取得してください。開始前に書き込みを一時停止し、後続の変更をキャプチャできない限り、カットオーバーまで一時停止したままにしてください。容量が許せば、<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L64-L80">新しい名前で復元</a>し、何かを削除する前に置き換えを検証してください。</li>
<li><strong>継続的なレプリケーションの場合</strong>、バックアップを取得する前に<a href="https://milvus.io/docs/milvus_cdc_overview.md">Milvus CDC</a>を計画してください。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L5-L17">必要なレプリケーションメタデータ</a>を含むバックアップを使用し、新しいスタンバイを構成してください。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L19-L27">セカンダリ復元</a>が成功するまでCDCを停止し、その後、結果のチェックポイントからレプリケーションを開始してください。通常の復元後にCDCを有効にしても、以前のギャップが自動的に埋まることはありません。</li>
</ul>
<h3 id="11-Can-we-move-from-MinIO-to-Azure-Blob-Storage-without-another-full-restore" class="common-anchor-header">11. フル復元を別途実行せずに、MinIOからAzure Blob Storageに移行できますか？</h3><p>データの復元には長い時間がかかります。MinIOからAzureにオブジェクトをコピーし、Milvusのストレージ設定を変更できますか？</p>
<p><strong>稼働中のMinIOバケットをコピーしてエンドポイントを切り替えるのは避けることをお勧めします。</strong>ファイルとクラスターメタデータが異なる時点を反映する可能性があります。Milvus 2.6では、有効なバックアップを再利用できますが、ターゲットは依然としてデータをインポートする必要があります。</p>
<ul>
<li><strong>Binlogバックアップ（Milvus 2.6）。</strong><a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/transfer.md#L7-L19">Milvus Backup転送ガイド</a>は、ストリーミング転送でAzureをサポートしていないと記載しています。<strong>Azureでのバックアップのステージングは、検証されていない回避策です。</strong>これを評価する場合は、完全なバックアップをメタデータも含めて、ターゲットのAzureアカウント内の別のコンテナにコピーしてください。お使いの正確なバージョンとストレージ設定で、代表的な復元を分離してテストしてください。カットオーバーを計画する前に、行数、既知のレコード、検索結果を検証してください。</li>
<li><strong>スナップショットバックアップ（Milvus 3.0）。</strong>デフォルトの復元では、バックアップとターゲットが同じストレージサービスを使用する場合、<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L64-L72">ファイルをコピーし、既存のインデックスを再利用</a>します。ターゲットが別のサービスからスナップショットを読み取れる場合、<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109"><code translate="no">--strategy=import_snap</code></a>は行を再度インポートします。インデックスファイルは再利用されません。<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_ddl_task.go#L415-L451"><code translate="no">--rebuild_index</code></a>を追加して、バックアップメタデータからインデックスを再作成してください。<code translate="no">import_snap</code>の場合は、<a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L519-L543">Milvus Backup v0.6.2以降</a>を使用し、スナップショットのデータセグメントを確認してください。<a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/datacoord/bulkimport/snapshot.go#L349-L363">Milvus 3.0.4〜3.0.6</a>を実行しているターゲットには、Storage V3データセグメントが必要です。Storage V2またはV2/V3混在スナップショットの場合は、<a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md#L149">Milvus 3.0.7以降</a>を使用してください。</li>
</ul>
<p>binlog復元が遅い場合は、ファイル転送、インポート、インデックス構築の時間をそれぞれ測定してください。このケースでは、DataNodeを追加することで復元が高速化されました。インポートが<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L937-L938">DataNodeタスクスロット</a>を待っていて、ストレージに帯域幅の余裕がある場合は、これを試してください。</p><h2 id="Building-Milvus" class="common-anchor-header">Milvus のビルド<button data-href="#Building-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="12-Why-is-my-local-Milvus-build-taking-days-and-using-so-much-disk-space" class="common-anchor-header">12. ローカルの Milvus ビルドに何日もかかり、ディスク領域を大量に消費するのはなぜですか？<button data-href="#12-Why-is-my-local-Milvus-build-taking-days-and-using-so-much-disk-space" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Milvus をソースからビルドする必要があります。ビルドはすでに数十ギガバイトのディスク領域を使用しており、<code translate="no">make</code> はまだ依存関係の処理を続けています。これらのパッケージはすべて必要なのでしょうか、それともこの手順を省略できますか？</p>
<p><strong>クリーンビルドでは依存関係の手順を維持してください。</strong> Conan がビルドに必要なパッケージを選択します。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/3rdparty_build.sh#L147-L162">Milvus ビルドスクリプト</a>は、プレビルドバイナリが利用できない場合にパッケージをローカルでコンパイルできます。そのため、ビルドが進行している間もパッケージ数が変わらないことがあります。</p>
<ul>
<li><strong>何が増えているかを確認してください。</strong> Conan キャッシュ、C++ ビルド出力、Go モジュールキャッシュ、ビルダーイメージごとにダウンロードされたバイト数を個別に測定してください。同じダウンロードが再試行され続けているのか、コンパイラが大きなパッケージを処理しているのかを確認するには、ビルドログを確認してください。</li>
<li><strong>ビルド環境内のリソースを確認してください。</strong> VM またはコンテナでビルドする場合は、使用できる CPU とメモリの量を確認してください。<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/core_build.sh#L19-L32">コアビルドスクリプト</a>は、デフォルトで検出された CPU 数を使用します。アイドル状態のコアと余裕のあるメモリで単一のジョブが実行されている場合は、並列度を段階的に増やしてください。</li>
<li><strong>繰り返しビルドする場合は</strong>、キャッシュを保持してください。必要な依存関係がインストールされ、それらがビルドと一致することを確認した後にのみ、<a href="https://github.com/milvus-io/milvus/blob/v2.6.28/DEVELOPMENT.md#L211-L227"><code translate="no">make SKIP_3RDPARTY=1</code></a> を使用してください。</li>
</ul>
<h2 id="See-you-in-2027" class="common-anchor-header">2027年にまたお会いしましょう<button data-href="#See-you-in-2027" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus コミュニティの皆様、2026年に質問をしたりアイデアを共有したり、コードを書いたり互いに助け合ったりと、さまざまな形でご貢献いただきありがとうございました。</p>
<p>皆様と一緒に Milvus をビルドできることに感謝しています。新年おめでとうございます！</p>
