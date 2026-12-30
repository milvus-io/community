---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: GPUはCPUよりもエンベディング処理でどれだけ高速か？DGX Sparkベンチマーク
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  On DGX Spark, GPU BF16 embedded data 18–24× faster than CPU and sustained
  24–51× the QPS under a 50 ms P95 budget.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>これは、ベクトル検索パイプライン向けハードウェア選定シリーズの第2回目の記事です。<a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">パート1</a>では、Milvusにおけるベクトル検索のCPUインデックスとGPUインデックスを比較しました。この記事では、検索の前段階にあたる、ドキュメント、画像、ユーザークエリをエンベディングに変換するステップを扱います。</em></p>
<p>オープンソースのエンベディングモデルをセルフホストする場合、ハードウェアの問題は2回発生します。取り込み時には、数千または数百万のアイテムをエンベディングする必要があり、総実行時間が重要になります。オンラインサービング時には、すべてのユーザークエリをレイテンシ予算内でエンベディングする必要があり、1台のマシンで処理できるリクエスト数が問題になります。どちらのジョブにおいてもGPUは価値があるのでしょうか？また、高速化のためにBF16に切り替えると、検索品質は低下するのでしょうか？</p>
<p>この疑問を解決するために、<a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a>上で、テキストモデルの<a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>と、画像モデルの<a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>を、CPU FP32、GPU FP32、GPU BF16の3つの構成で実行しました。結果に基づく私たちの推奨事項は以下のとおりです：</p>
<ul>
<li><p><strong>一括取り込み：GPUでエンベディングし、バッチサイズを調整する。</strong>データセット全体のエンベディングは、CPU FP32と比較して、GPU FP32では約7倍、GPU BF16では19〜24倍高速でした。最適なバッチサイズはモデルと精度によって変化したため、大きければ自動的に良いというわけではありません。</p></li>
<li><p><strong>安定したトラフィックを伴うオンラインサービング：動的バッチ処理を備えたGPUを使用する。</strong>50 msのP95レイテンシ予算では、GPU BF16はテキストでCPUの51倍、画像で24倍の1秒あたりリクエスト数を処理しました。テキストの場合、動的バッチ処理だけで、リクエストを1件ずつ処理する場合と比較して、GPU BF16のスループットは7.8倍に向上しました。</p></li>
<li><p><strong>軽いトラフィック：まずCPUを測定する。</strong>50 msのP95予算内で、CPUはテキストで約48リクエスト/秒、画像で約26リクエスト/秒を維持しました。トラフィックがこの範囲内に収まるのであれば、CPUで十分な場合があります。</p></li>
<li><p><strong>BF16：自社データで検証することをお勧めしますが、変化はほとんどないと予想されます。</strong>BF16ベクトルは数値的にはFP32と異なりますが、SciFactのRecall@10は3つの構成すべてで同一であり、Imagenetteの精度の差は3,925枚中1枚の画像のみでした。</p></li>
</ul>
<p>すでにGPUでエンベディングを実行しているのに、あまり効果が見られない場合は、<a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">GPUエンベディングがあまり高速でない場合に確認すべきこと</a>に進んでください。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">ベンチマークの実行方法<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>同じDGX Spark上で、2つの一般的なエンベディングワークロードをテストしました：</p>
<ul>
<li><p><strong><code translate="no">BGE-base-en-v1.5</code>によるテキストエンベディング。</strong>768次元のベクトルを生成し、入力は512トークンで切り詰められます。オフライン実行では、<a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>データセットの5,183件の論文のタイトルと要約をエンベディングしました。オンライン実行では、SciFactの300件のテストクエリから抽出した短いクエリを使用しました。</p></li>
<li><p><strong><code translate="no">CLIP ViT-B/32</code>による画像エンベディング。</strong>512次元のベクトルを生成します。オフライン実行では、<a href="https://github.com/fastai/imagenette">Imagenette</a>（160px v2）の検証用データセットに含まれる3,925枚のJPEG画像をエンベディングしました。オンライン実行では、リクエストごとに圧縮JPEGを1枚送信し、テスト中にデコードしてモデルの224×224入力にリサイズしました。</p></li>
</ul>
<p>3つの構成を比較しました：</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>構成</th><th>実行環境</th><th>精度</th><th>比較における役割</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>32ビット浮動小数点数</td><td>CPUベースライン</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>32ビット浮動小数点数（TF32無効）</td><td>同じ精度でのCPUとGPUの比較</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>低精度による速度向上と、その品質への影響</td></tr>
</tbody>
</table>
</div>
<p>3つの構成すべてで、モデルの常駐コピーを1つ実行し、推論側で同じ10個のCPUコアを使用しました。各モデルは計測前にウォームアップし、GPU FP32ではTF32を無効にし、すべての構成で正規化されたFP32ベクトルを返しました。</p>
<p>BF16を別途テストしたのは、16ビット演算は対応するGPUでは高速に動作しますが、低精度にするとベクトルの値がわずかに変化するためです。そのため、検索結果も変化するかどうかを確認する価値があります。</p>
<p>ベンチマークは2つのシナリオを対象としています：</p>
<ul>
<li><p><strong>オフライン取り込み。</strong>呼び出し側がアイテムをバッチにグループ化します。単一アイテムのレイテンシと、データセット全体のエンベディングにかかる時間を測定しました。</p></li>
<li><p><strong>オンラインサービング。</strong>各リクエストは1つのアイテムを運びます。サーバーがリクエストを1件ずつ処理する場合と、サーバー側の動的バッチ処理を使用する場合をテストしました。</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>図1: オフライン取り込みでは、呼び出し側が準備したバッチを送信します。オンラインサービングでは、単一項目のリクエストを受信し、サーバー側でバッチにグループ化できます。</span>
  </span>
</p>
<p>範囲に関する注意事項：すべてのテストは、CPUとGPUが128 GBのメモリを共有する1台のDGX Spark（GB10）で実行しました。CPUベースラインは20個のArmコアのうち10個を使用し、両モデルともベースサイズです。異なるCPU、異なるGPU、またはより大きなモデルを使用すると比率は変化するため、これらの数値は定数ではなく参考値として扱ってください。</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">オフライン取り込み：GPUが節約できる時間<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">単一アイテムのレイテンシは、すでにGPUが有利</h3><p>300件のテキストサンプルと300件の画像サンプルを使用し、構成ごとに5ラウンドを、1アイテムずつ実行しました。各アイテムは、前のアイテムが返ってきた後にのみ開始されます。中央値（P50）と95パーセンタイル（P95）を報告します。P95はテールレイテンシを示します。</p>
<p><strong>単一アイテムのレイテンシ、P50 / P95（ms）</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>モデル</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（テキスト）</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32（画像）</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>テキストの場合、中央値レイテンシはCPU FP32の約67 msから、GPU FP32では10 ms強、GPU BF16では約3.5 msに低下しました。画像の場合、16.28 msから6.65 ms、そして3.07 msに低下しました。1アイテムずつ処理する場合でも、GPUが明らかに高速です。</p>
<p>ただし、実際の取り込みジョブは1アイテムずつ実行されるわけではありません。アイテムをバッチにグループ化するため、GPUの並列処理がより効果を発揮する余地があります。</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">データセット全体の実行時間</h3><p>バッチサイズとは、モデルが1回の推論呼び出しで処理するアイテムの数です。小さすぎるバッチはコンピューティングリソースをアイドル状態にします。大きすぎるバッチは、GPUメモリ、入力長、前処理がモデルにデータを供給できる速度などの制限に達します。そこで、バッチサイズ1、8、32、64をテストしました。各構成は、データセット全体を同じ順序で処理し、バッチサイズごとに3ラウンド実行しました。中央値の実行時間が最も速かったバッチサイズを選択し、さらに3ラウンド実行して確認しました。タイミングには最後の部分的なバッチも含まれます。</p>
<p>オフライン実行では、4つの常駐前処理ワーカーと1つのモデルインスタンスを使用しました。画像のタイミングはメモリ内の圧縮JPEGから開始し、デコード、前処理、推論、データ転送、正規化をカバーし、すべてのベクトルがCPUメモリで読み取り可能になった時点で終了しました。ディスクI/O、モデルの読み込み、ベクトルの挿入、インデックス構築は含まれていません。</p>
<p><strong>データセット全体のエンベディングにかかる時間</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>モデル（データセットサイズ）</th><th>構成</th><th>最速だったテスト済みバッチサイズ</th><th>データセット全体の時間</th><th>CPUとの比較での高速化</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（5,183アイテム）</td><td>CPU FP32</td><td>1</td><td>370.76 s</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183アイテム）</td><td>GPU FP32</td><td>8</td><td>51.33 s</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5（5,183アイテム）</td><td>GPU BF16</td><td>8</td><td>15.68 s</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32（3,925画像）</td><td>CPU FP32</td><td>64</td><td>36.62 s</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32（3,925画像）</td><td>GPU FP32</td><td>64</td><td>5.35 s</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32（3,925画像）</td><td>GPU BF16</td><td>32</td><td>1.96 s</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>5,183件のテキストアイテムの場合、GPU FP32では総時間が370.76秒から51.33秒（7.22倍）に短縮され、GPU BF16では15.68秒（23.64倍）に短縮されました。3,925枚の画像の場合、GPU FP32では36.62秒から5.35秒（6.85倍）、GPU BF16では1.96秒（18.65倍）、つまり1秒あたり約2,000画像に短縮されました。</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">大きなバッチが必ずしも高速ではない理由</h3><p>最適なバッチサイズはモデルと構成によって異なりました：</p>
<ul>
<li><p><code translate="no">CLIP ViT-B/32</code>をGPU BF16で実行する場合、バッチサイズを8から32に増やすと総時間は2.57秒から1.99秒に短縮されましたが、64に増やすと2.02秒とわずかに増加しました。</p></li>
<li><p><code translate="no">BGE-base-en-v1.5</code>をGPU BF16で実行する場合、バッチサイズ8と64はほぼ同じ時間で完了しました：15.81秒と15.82秒。</p></li>
<li><p><code translate="no">BGE-base-en-v1.5</code>をCPU FP32で実行する場合、バッチサイズ1がテストした中で最も高速な設定でした。</p></li>
</ul>
<p>モデル、入力長、ハードウェア、パイプラインをまたいだ単一の最適バッチサイズはありません。取り込み構成を決定する前に、自社の入力でいくつかのサイズをテストしてください。</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">オンラインサービング：レイテンシ予算内に収まるリクエスト数<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>オンライントラフィックは取り込みとは動作が異なります。呼び出し側はバッチを準備できません。ユーザーは独立してリクエストを送信し、各リクエストは1つのアイテムを持ち、以前のリクエストがまだ実行中またはキューで待機中に、新しいリクエストが到着することがよくあります。</p>
<p>高いQPSは、リクエストが時間内に完了する場合にのみ有用です。サーバーは、リクエストが長いキューで待機している間に大きなQPS数値を示すことができますが、これはリアルタイムアプリケーションには役立ちません。重要なのは、サーバーがレイテンシ予算内で維持できる最高のスループットです。そのため、次の2つのメトリクスを一緒に追跡しました：</p>
<ul>
<li><p><strong>P95レイテンシ：</strong>リクエストの95%がこの時間内に完了します。</p></li>
<li><p><strong>QPS：</strong>1秒あたりに正常に完了したリクエスト数。</p></li>
</ul>
<p>エンベディングサービスのP95予算を50 msと100 msの2つに設定しました。タイミングは、クライアントがリクエストを送信してから完全なベクトルを受信するまでで、キューイング、前処理、推論、応答が含まれます。クライアントとサーバーは同じマシン上で実行され、TCPループバックで通信し、それぞれに10個の専用CPUコアがありました。</p>
<p>これらの予算はエンベディングサービスのみを対象としています。完全なRAGリクエストには、ネットワーク、ベクトル検索、LLM生成の時間も必要です。</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">固定並行度で負荷範囲を特定する</h3><p>スループットを測定する前に、固定並行度テストで各構成の動作範囲を特定しました。固定並行度は、処理中のリクエスト数を一定に保ちます。1つが完了するとすぐに、クライアントは別のリクエストを送信します。この数を段階的に増やし、各レベルを60秒間実行し、3回繰り返しました。たとえば、CPU FP32では、50 msのP95予算は、テキストで最大3件の並行リクエスト、画像で2件まで維持できました。100 msでは、予算を満たしながらテストした最高レベルは8と6でした。</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">レイテンシ予算内での持続スループット</h3><p>次に、独立した到着をシミュレートしました。クライアントは、以前のリクエストが返されたかどうかに関係なく、ランダムな間隔でリクエストを送信しました。各送信レートは5分間実行し、異なる乱数シードで3回繰り返しました。レートが持続可能とみなされるのは、次の4つの条件をすべて満たした場合のみです：</p>
<ol>
<li><p>3ラウンドすべてがP95予算内に収まった。</p></li>
<li><p>各ラウンドで、失敗とタイムアウトが0.1%以下に留まった。</p></li>
<li><p>サーバーがクライアントの送信レートに追いついた。</p></li>
<li><p>キューが増え続けなかった。</p></li>
</ol>
<p>各構成について、1件ずつの処理と動的バッチ処理の両方をテストし、3ラウンドの中央値を使用して、より高い持続可能なQPSを報告します。各リクエストは1つの入力を運ぶため、ここでのQPSは1秒あたりに生成されるベクトル数に等しくなります。</p>
<p><strong>P95予算内での最高の持続可能なQPS</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>モデル</th><th>P95予算</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5（テキスト）</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2,467.15</td></tr>
<tr><td>BGE-base-en-v1.5（テキスト）</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2,488.39</td></tr>
<tr><td>CLIP ViT-B/32（画像）</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32（画像）</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table>
</div><p>50ms の予算では、GPU FP32 はテキストで CPU の QPS の 16.92 倍、画像で 13.21 倍を処理しました。GPU BF16 はテキストで 51.31 倍、画像で 23.83 倍を処理しました。予算を 100ms に倍増すると、CPU のテキストスループットは 48 から 76 QPS に上昇しましたが、GPU BF16 は 2,467 から 2,488 とほとんど変わりませんでした。</p>
<p>GPU の計算能力は全容の一部にすぎません。サーバーが受信リクエストをどのようにスケジュールするかも大きな違いを生みました。</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">動的バッチ処理: GPU が 1 件ずつのリクエストにどう追従するか<button data-href="#Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>GPU はバッチ処理に最も適していますが、オンラインクライアントはリクエストごとに 1 件を送信します。サーバーが到着した各リクエストを即座に処理すると、GPU の並列処理能力の大部分がアイドル状態になります。動的バッチ処理が一般的な解決策です。サーバーは受信リクエストを非常に短い間キューに保持し、到着したものを 1 つのバッチにまとめて推論を一度実行し、各結果を呼び出し元に返します。</p>
<p><code translate="no">BGE-base-en-v1.5</code> を GPU BF16 で 50ms の予算にて処理する場合、リクエストを 1 件ずつ処理する方式では最大 316.62 QPS でした。動的バッチ処理（最大待機時間 3ms、最大バッチサイズ 16）では、持続スループットが 2,467.15 QPS に向上し、7.8 倍となりました。3 ラウンド全体での最悪の P95 レイテンシは 36.94ms で、50ms の予算内でした。動的バッチ処理は、GPU がオンラインでこれほど差をつけた主な理由の 1 つです。</p>
<p>ただし、すべてのケースで役立つわけではありません。バッチを満たすための待機は、レイテンシ予算の一部を消費します。リクエストの到着がまばらすぎる場合、待機によるコストがバッチ処理による節約を上回ることがあります。</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">BF16 は検索品質を低下させるのか？<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>高速な埋め込みは、検索品質が維持されて初めて意味を持ちます。そこで、各セットアップのベクトルがテキスト検索タスクと画像分類タスクで異なる性能を示すかどうかを確認しました。</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">SciFact でのテキスト検索</h3><p>SciFact の 300 件のテストクエリを使用しました。各セットアップは、それぞれの精度でクエリとドキュメントの両方を埋め込みました。その後、3 つのセットアップすべてが CPU 上で FP32 によるまったく同じ内積検索を実行したため、近似インデックスの設定が比較に影響することはありません。埋め込みだけが異なっていました。</p>
<ul>
<li><p><strong>Recall@10:</strong> 各クエリの関連ドキュメントのうち、上位 10 件の結果に含まれる割合。</p></li>
<li><p><strong>nDCG@10:</strong> 関連ドキュメントが含まれるかどうかと、その順位の高さの両方を考慮します。</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指標</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>Recall@10 は 3 つのセットアップすべてで同一でした。nDCG@10 は BF16 で低下せず、むしろわずかに高くなりました（0.7424 対 0.7404）。その差は、変化なしと見なせるほど小さいものです。</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Imagenette での画像分類</h3><p>Imagenette の検証画像 3,925 枚を使用しました。10 個のクラス名に対するテキスト埋め込みは、いずれの場合も CPU FP32 で生成しました。各セットアップが画像を埋め込み、各画像は類似度が最も高いクラスに割り当てられました。top-1 精度を評価しました。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>指標</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Imagenette top-1 精度</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>正解予測数（合計 3,925）</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>精度は 3 つのセットアップ間で実質的に同じでした。BF16 は、画像を 1 枚多く正しく分類しました。</p>
<p>BF16 ベクトルは数値的には FP32 ベクトルと異なりますが、これらのモデル、データセット、タスクにおいて、下流の指標の低下は見られませんでした。これは、BF16 が他のモデルやデータで品質を損なうことが決してないという意味ではありません。アプリケーションにとって精度が重要なら、自社のデータと実際の検索タスクで BF16 と FP32 を比較してください。</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">CPU と GPU のどちらを埋め込みに選ぶか<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>ワークロード</th><th>最初に試すべきもの</th></tr>
</thead>
<tbody>
<tr><td>一括取り込みまたはバックフィル</td><td>GPU。いくつかのバッチサイズをテストし、品質確認後に BF16 を試してください。</td></tr>
<tr><td>安定または高トラフィックのオンラインサービング</td><td>動的バッチ処理を備えた GPU。最大待機時間と最大バッチサイズを、リクエスト到着率とレイテンシ予算に合わせて調整してください。</td></tr>
<tr><td>低トラフィックのオンラインサービング</td><td>まず実際のトラフィックでの CPU 容量を測定してください。既にレイテンシと QPS の目標を満たしている可能性があります。</td></tr>
<tr><td>精度が重要なアプリケーション</td><td>FP32 ベースラインを設定し、生のベクトルの差だけでなく、Recall@K、ランキング品質、実際のクエリで BF16 を比較してください。</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">GPU 埋め込みがあまり高速でない場合に確認すべきこと<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>よくある不満は次のようなものです。埋め込みモデルを GPU に移し、1 件ずつリクエストを処理すると、GPU 使用率は低いままで、スループットもほとんど向上しない。今回の結果に基づき、5 つの点を確認してください。</p>
<ol>
<li><p><strong>アイテムが 1 件ずつ埋め込まれていませんか？</strong> 取り込みの場合はバッチで送信してください。オンラインサービングの場合は動的バッチ処理を有効にしてください。このテストでは、動的バッチ処理により GPU BF16 のテキストスループットが 316.62 から 2,467.15 QPS に向上しました。</p></li>
<li><p><strong>バッチサイズは調整されていますか？</strong> 小さすぎると GPU がアイドル状態になります。大きすぎると、メモリ、入力長、または前処理の制限に達します。私たちが 1、8、32、64 で試したように、いくつかのサイズをテストしてください。</p></li>
<li><p><strong>前処理は追いついていますか？</strong> テキストのトークン化と画像のデコードはモデルの実行前に行われ、その速度がバッチサイズを増やした場合の効果を制限します。オフライン実行では、4 つの常駐前処理ワーカーを使用しました。</p></li>
<li><p><strong>まだ FP32 を使っていませんか？</strong> GPU BF16 は、GPU FP32 よりもデータセット全体を約 3 倍速く処理しました（テキストは 51.33 秒に対して 15.68 秒、画像は 5.35 秒に対して 1.96 秒）。切り替える前に品質を確認してください。</p></li>
<li><p><strong>トラフィックがまばらすぎてバッチ処理できないのではありませんか？</strong> リクエストが少ないと、動的バッチ処理はグループ化できるものがほとんどなく、待機時間がレイテンシ予算を圧迫します。そのレベルでは、CPU でもトラフィックを同様に処理できる可能性があります。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">まとめ<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>この DGX Spark では、GPU が一括取り込みの埋め込み時間を短縮し、バッチで処理が届く限り、同じレイテンシ予算内でより多くのオンラインリクエストを処理しました。BF16 はさらに大きな高速化をもたらし、2 つのタスクでは測定可能な品質低下はありませんでした。CPU にも依然として役割があります。低トラフィックのオンラインサービスでは、追加のハードウェアなしで目標を達成できる可能性があります。</p>
<p>埋め込みはパイプラインの前半です。検索の後半については、<a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Part 1: ベクトル検索において GPU は常に CPU より高速なのか？</a> を参照してください。</p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">自社データでの埋め込みベンチマーク<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/embeddings.md">PyMilvus モデルライブラリ</a> は、Sentence Transformers や BGE-M3 などのオープンソースモデルをラップしているため、1 つのスクリプトで埋め込みを生成し、Milvus に挿入できます。</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slack コミュニティ</a> に参加して、埋め込みセットアップやベンチマークの情報を他の開発者と比較してください。</p></li>
<li><p><a href="https://milvus.io/office-hours">無料の Milvus Office Hours セッションを予約して</a>、当社のエンジニアとパイプラインについて相談してください。</p></li>
</ul>
