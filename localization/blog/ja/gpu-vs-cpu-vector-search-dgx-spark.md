---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Is a GPU Always Faster Than a CPU for Vector Search? A Milvus Benchmark on DGX
  Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  DGX Spark上で4つのMilvusインデックスをベンチマークしました。CPU
  HNSWは単一クエリのレイテンシで優位に立ち、GPUブルートフォースは正確な検索とバッチ処理で先頭に立ちました。最初にテストすべきことはこちらです。
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>GPU上でembeddingsとLLM推論をすでに実行している <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAGパイプライン</a> があるなら、ベクトル検索もそこで実行すべきでしょうか？</p>
<p>「はい」と言いたくなるのは自然なことです。多くのMilvusユーザーはそれを試します。すると、驚く人もいます。GPUインデックスに切り替え、クエリを一度に1つ送り続けても、検索は速くなりません。むしろ遅くなることもあります。この種の質問は、<a href="https://milvus.io/community">Milvusコミュニティ</a>でよく耳にします。「すでにGPUに費用を払っているのに、GPUインデックスはCPUインデックスよりも検索が速くなるのだろうか？」</p>
<p>それに答えるため、<a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a>上で、100万件の768次元ベクトルを用いて4つのMilvusインデックスをベンチマークしました。リクエストごとに1つのクエリベクトルを送るか、256個を同時に送ります。答えは、クエリがどのように到着するか、どのインデックスを使うかによって異なります。</p>
<p>各ワークロードについて、最初に試すべきものは次のとおりです（NQは1リクエスト内のクエリベクトルの数です）。</p>
<ul>
<li><p>1リクエストにつき1クエリで、近似結果でよければ、<a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a> から始めます。CPU HNSW と <a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> はどちらも約99.3%の再現率に達し、CPU HNSW はリクエストあたり平均6.6ミリ秒に対し、GPU CAGRA は7.9ミリ秒でした。</p></li>
<li><p>1リクエストにつき1クエリで、完全一致の結果が必要なら、GPUがある場合は <a href="https://milvus.io/docs/gpu-brute-force.md">GPUブルートフォース</a> から始めます。GPUブルートフォースと <a href="https://milvus.io/docs/flat.md">CPU FLAT</a> はどちらも正確なトップKを返します。GPUブルートフォースはリクエストあたり平均57.5ミリ秒に対し、CPU FLATは102.5ミリ秒でした。</p></li>
<li><p>一括送信できる大きなバッチ（NQ = 256）の場合、GPUブルートフォースから始めます。これは、4つのインデックスの中で最高のスループットである約4,495クエリベクトル/秒で正確な結果を返しました。近似結果で十分なら、GPU CAGRA と比較してください。約1,748/秒に達しました。</p></li>
</ul>
<p>ここで疑問が生じます。1リクエストにつき1クエリの場合、グラフインデックスではCPUの方が速いのに、フルスキャンではGPUの方が速いのはなぜでしょうか。それを説明するには、各インデックスがどのベクトルを比較するのか、そしてその比較のうちどれを同時に実行できるのかを調べる必要があります。まず原理から説明し、次にこれら3つの結論の背後にあるベンチマークを詳しく見ていきます。</p>
<p>すでにGPUインデックスに移行しても高速化しなかった場合は、<a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>GPUインデックスがCPUより速くない場合に確認すべきこと</strong></a>に進んでください。</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">ベクトル検索でCPUがGPUより速い場合がある理由<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">FLAT、IVF、グラフインデックスが処理を決める仕組み</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">ベクトル検索</a>は、クエリベクトルに最も類似したK個のベクトル、いわゆるトップK結果を見つけます。インデックスはどのベクトルをどのように比較するかを決定し、CPUまたはGPUがその比較を実行します。</p>
<p>FLATはブルートフォース検索です。コレクション内のすべてのベクトルとクエリベクトルを比較し、最も近いK個を保持します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="図1: FLATはクエリベクトルをすべてのベクトルと比較し、最も近いK個を保持する" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>図1: FLATはクエリベクトルをすべてのベクトルと比較し、最も近いK個を保持する</span>
  </span>
</p>
<p>単一の比較、つまりqとAの比較を拡大してみましょう。距離は次元ごとに計算され、それから合計されます。そのため、1つの比較でさえ、並列に実行できる作業に分割されます。</p>
<p>コレクション全体と比較すると、計算量が多くなる可能性があります。<a href="https://milvus.io/docs/ivf-flat.md">IVFインデックス</a>は、類似したベクトルを事前にクラスターにグループ化することで、この計算量を削減します。クエリは通常、最も近い数個のクラスターだけを検索し、その中の比較は依然として並列に実行できます。</p>
<p>HNSW（<a href="https://arxiv.org/abs/1603.09320">Malkov & Yashunin, 2018</a>）やCAGRA（<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>）などのグラフインデックスは、接続をたどってステップバイステップで検索します。各ラウンドでは、クエリに近い可能性が高い候補ベクトルのセットを比較し、次にどこへ進むかを決定します。ラウンド内の比較は同時に実行できますが、次のラウンドが訪問するベクトルは、このラウンドの結果に依存します。</p>
<p>つまり、インデックスは、どのベクトルをチェックするかと、その作業のどれだけを同時に実行できるかの両方を決定します。</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">CPUとGPUがそれぞれ得意なこと</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="図2: CPUとGPUが同じ一連のベクトル比較を処理する方法" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>図2: CPUとGPUが同じ一連のベクトル比較を処理する方法</span>
  </span>
</p><p>CPUの汎用コアは、判断を伴う処理を担当します。例えば、グラフ検索で前回の結果に基づいて次に訪れるベクトルを選択するといった処理です。GPUは、ベクトルのバッチに対する距離計算など、同じ種類の演算を多数の計算ユニットで同時に実行します。</p>
<p>そのため、ハードウェアだけではこの問いに決着がつきません。CPU上のHNSWはコレクションの一部しか訪問しないため、全ベクトルをスキャンするGPUよりも高速になり得ます。<strong>処理量を決めるのはインデックスであり、その処理の実行方法を決めるのはプロセッサです。</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">バッチ処理がGPUにより多くの並列処理をもたらす仕組み</h3><p>これまでは、一度に1つのクエリベクトルだけを見てきました。これはナレッジベースQ&amp;Aのパターンです。ユーザーが質問をすると、システムが1回の検索を実行します。他のワークロードでは、夜間にユーザーグループ向けのレコメンデーションを生成する場合のように、すでにバッチのベクトルを手にしていることがあります。これらのベクトルは、Milvusにまとめて <a href="https://milvus.io/docs/single-vector-search.md">1回の検索リクエスト</a> で送ることができます。NQとは、<code translate="no">data</code> に渡すベクトルの数にすぎません。</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>図3: NQ = 4の場合、比較はクエリ間でも並列に実行できます。NQは1つのリクエスト内のクエリベクトルの数です。</span>
  </span>
</p>
<p>バッチリクエストでは、各クエリは依然として独自の上位Kを見つけますが、2番目のクエリは最初のクエリが終了するのを待つ必要はありません。リクエストには、同時に実行できる距離計算がはるかに多く含まれるようになります。</p>
<p>CPUとGPUの両方がその追加の並列性を利用できますが、GPUにははるかに多くの計算ユニットがあります。1つのクエリでそれらを忙しく保てない場合でも、バッチ内の他のクエリがそれを可能にします。これにより、単一クエリからバッチへの切り替えは、CPUスループットよりもGPUスループットを向上させるはずだという仮説が示唆されます。</p>
<p>バッチ処理はまた、各リクエストの起動とスケジューリングのオーバーヘッドを多数のクエリに分散させます。欠点は、クエリが1つずつ到着する場合、バッチを埋めるために後続のクエリを待つと、最初のユーザーの待ち時間が長くなることです。</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">ベンチマークの実行方法<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">インデックスの組み合わせと再現率の目標</h3><table>
<thead>
<tr><th>検索タイプ</th><th>CPUインデックス</th><th>GPUインデックス</th><th>再現率目標</th></tr>
</thead>
<tbody>
<tr><td>完全一致（フルスキャン）</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>近似（グラフ）</td><td>HNSW</td><td>GPU_CAGRA</td><td>99%以上</td></tr>
</tbody>
</table>
<p>両方の完全一致インデックスは、コレクション内のすべてのベクトルを比較します。両方の近似インデックスはグラフを検索しますが、HNSWとCAGRAは異なるアルゴリズムを使用するため、速度を比較する前に両方が99%を超える再現率を達成することを要求しました。各インデックスはNQ = 1とNQ = 256の2つのバッチサイズで実行し、両サイズで同じインデックスパラメータを使用し、同時実行数は4としました。</p>
<h3 id="Test-environment" class="common-anchor-header">テスト環境</h3><table>
<thead>
<tr><th>項目</th><th>構成</th></tr>
</thead>
<tbody>
<tr><td>ハードウェア</td><td>NVIDIA DGX Spark (GB10): 20-core Arm CPU, 128 GB unified memory</td></tr>
<tr><td>ソフトウェア</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>データ</td><td>1M indexed vectors, 1,000 query vectors; Cohere embeddings, 768-dim Float32</td></tr>
<tr><td>距離</td><td><a href="https://milvus.io/docs/metric.md">L2距離</a>、すべてのベクトルは正規化済み</td></tr>
<tr><td>検索</td><td>上位K = 100、フィルタなし、IDのみ</td></tr>
<tr><td>リクエスト</td><td>NQ = 1または256、同時実行数 = 4</td></tr>
<tr><td>リソース制限</td><td>12-CPUクォータ、32 GiBコンテナメモリ、16 GiB Milvus GPUメモリプール</td></tr>
</tbody>
</table>
<p>CPUクォータは、CPU時間を12の完全にロードされたコア相当に制限します。どちらのコアが処理を行うかはオペレーティングシステムが決定します。DGX SparkのCPUとGPUは物理メモリを共有し、GPUメモリプールの制限は <a href="https://milvus.io/docs/configure_gpu.md">Milvus GPU構成</a> で設定されます。</p>
<h3 id="How-we-measured" class="common-anchor-header">測定方法</h3><ul>
<li><p><strong>実行。</strong> 各構成は最初にウォームアップされ、その後3回の計測ラウンドを実行しました。各ラウンドは少なくとも60秒間続き、同じクエリベクトルのセットを巡回しながら、少なくとも30件の成功したリクエストを完了しました。</p></li>
<li><p><strong>Recall@100。</strong> 計測ラウンドとは別に測定しました。1,000個のクエリベクトルのそれぞれについて、正確なトップ100の結果がいくつ返ってきたかを数え、平均しました。</p></li>
<li><p><strong>スループット (QPS)。</strong> 1秒あたりに処理されるクエリベクトル数です。完了した256件のバッチは256として数えます。</p></li>
<li><p><strong>レイテンシ。</strong> クライアントが検索APIを呼び出してから、完全な結果を受信して処理するまでの時間です。クライアントは同じマシン上にあります。NQ = 256 の場合、これはバッチ全体の時間です。</p></li>
</ul>
<p>4つのインデックスはすべて、同じデータ、リソース制限、クライアントプログラムを使用しました。</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">ベンチマーク結果: CPU vs. GPU のスループットとレイテンシ<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>図4と図5は、3回のラウンドの平均スループットを示しています。エラーバーは最低値と最高値のラウンドを示しています。</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">厳密検索: GPUブルートフォースは両方のバッチサイズで高速</h3><p>CPU FLAT と GPU ブルートフォースはどちらも、1,000 個のクエリベクトルすべてに対して正確なトップ100を返し、再現率100%を達成しました。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>図4: 1秒あたりのクエリベクトル数 (CPU FLAT vs. GPUブルートフォース、NQ = 1 および NQ = 256)</span>
  </span>
</p>
<p>GPUブルートフォースは、単一クエリではすでに高速で（69.4 QPS 対 39.0 QPS）、バッチではその差はさらに大きく広がりました（4,495.1 QPS 対 66.0 QPS）。NQ = 256 では、実行ログによると CPU FLAT はコンテナの CPU クォータのほぼすべてを使用しており、テスト中に CPU スロットリングが発生しました。</p><h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">グラフ検索：CPU HNSWは単一クエリに強く、GPU CAGRAはバッチに強い</h3><p>CPU HNSWは両方のバッチサイズで再現率99.255%に達し、GPU CAGRAは約99.28%でした。再現率がこれほど近いので、スループットを比較するのが妥当です。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>図5：NQ = 1およびNQ = 256における、CPU HNSWとGPU CAGRAの1秒あたりのクエリベクトル数</span>
  </span>
</p>
<p>CPU HNSWは単一クエリで高速（598.4 QPS 対 499.1 QPS）で、GPU CAGRAは256件のバッチで高速（1,748.2 QPS 対 905.8 QPS）でした。それでも、NQ = 256では、GPUブルートフォースは毎秒約4,495件のクエリベクトルを処理し、GPU CAGRAの1,748件を大きく上回りました。</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">リクエストレイテンシ：各リクエストにかかる時間</h3><p>バッチ処理はスループットを向上させます。しかし、結果を待つユーザーにとって、1つのリクエストはどれくらいの時間がかかるのでしょうか？</p>
<p><strong>平均リクエストレイテンシ（ms）、3ラウンドの平均</strong></p>
<table>
<thead>
<tr><th>インデックス</th><th>NQ = 1</th><th>NQ = 256（バッチ全体）</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPUブルートフォース</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>オンラインサービスがまずリクエストをバッチに収集する必要がある場合、ユーザーはこれらの時間に加えて、バッチが埋まるまで待つ必要があります。</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">結果の意味<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>NQ = 1からNQ = 256にかけて、GPUのスループットはCPUのスループットよりも両方のペアで上昇し、仮説の通りでした。</p>
<p>単一クエリはインデックスに依存します。1つのクエリベクトルでも、フルスキャンでは100万件のベクトル比較が行われ、GPUが並列処理で効果を発揮するのに十分な作業量になります。グラフインデックスの場合、各ラウンドでGPUに渡されるのは次のステップまでの小さな比較セットだけであり、単一クエリではCPU HNSWの方が高速でした。</p><p>このDGX Spark上では、Milvusコンテナはフル稼働の12コア相当のCPU時間を使用できました。その予算に対して、GPUブルートフォースはNQ = 256におけるCPU FLATのスループットの約68.1倍を達成しました。</p><p>なぜ一度クエリをバッチ処理すると、同じGPU上で力任せ探索（ブルートフォース）がCAGRAに勝ったのか。ブルートフォースは同じ距離計算を繰り返すが、データセットのベクトルブロックをロードすれば、バッチ内のすべてのクエリがそれを利用できる。CAGRAは計算する距離は少ないものの、各ステップでグラフから近傍ベクトルを読み取り、次の候補をフィルタリングする。この100万ベクトルのテストでは、そのオーバーヘッドが、距離計算数の削減による利得を上回った。ブルートフォースの作業量はコレクションのサイズに応じて増えるため、はるかに大規模なスケールでも同じ結果になるとは限らない。</p>
<p>適用範囲に関する注意: これらはデスクトップクラスのGB10上で、同時実行数4でのMilvusのエンドツーエンドのリクエスト時間です。クラウドGPU(NVIDIA T4およびA10G)では、<a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">以前のMilvusテスト</a>で、バッチサイズ1でもCAGRAが先行していました。ご自身のハードウェアとトラフィックでテストしてください。</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">MilvusにおけるCPUインデックスとGPUインデックスの選び方<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">インデックスをクエリパターンに合わせる</h3><p>単一クエリの場合、まず1つの質問から始めます。10個の最近傍ベクトルのうち1つが結果から欠けても、アプリケーションが許容できますか? もし許容できないなら、正確な検索が必要です。</p>
<ol>
<li><p><strong>単一クエリで、近似結果が許容できる場合。</strong> 例: ナレッジベースのQ&amp;A。各ユーザーの質問が1回の検索をトリガーします。まずCPU HNSWから始め、ピークトラフィック時に十分な関連ドキュメントを時間内に返すか確認します。また、GPUを埋め込みとLLM推論用に空けておくこともできます。</p></li>
<li><p><strong>単一クエリで、正確な結果が必要な場合。</strong> 例: ベクトル距離でクエリに最も近い10個の画像を、欠落なしで見つける。GPUがあるなら、まずGPUブルートフォースから始め、CPU FLATをベースラインとして使用します。</p></li>
<li><p><strong>大規模なクエリバッチの場合。</strong> 例: すべてのクエリベクトルが準備できており、レコメンデーション候補を夜間に生成する。まずGPUブルートフォースから始めます。この100万ベクトルのテストでは、4つのインデックスの中で最高のスループットで正確な結果を返しました。近似結果が許容できる場合は、GPU CAGRAと比較します。</p></li>
</ol>
<table>
<thead>
<tr><th>クエリパターン</th><th>最初にテストするインデックス</th></tr>
</thead>
<tbody>
<tr><td>単一クエリ、近似OK</td><td>CPU HNSW</td></tr>
<tr><td>単一クエリ、正確必須</td><td>GPUブルートフォース (ベースライン: CPU FLAT)</td></tr>
<tr><td>大規模バッチ</td><td>GPUブルートフォース (近似がOKならGPU CAGRAもテスト)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">メモリとGPUメモリのサイズ設定</h3><p>まず生ベクトルから始めます。100万個の768次元Float32ベクトルは、次元あたり4バイトなので、約3.07 GBになります。次に、インデックス構造、一時的なクエリメモリ、そしてMilvus自体の分も確保します。生ベクトルだけでマシンのサイズを決めないでください。GPUインデックスの場合、<a href="https://milvus.io/docs/gpu_index.md">Milvusドキュメント</a>によると、GPU_CAGRAは生データの約1.8倍、GPU_BRUTE_FORCEは生データとほぼ同じサイズです。</p>
<p>DGX Sparkでは、CPUとGPUは同じ物理メモリを共有します。ディスクリートGPUの場合は、メモリを別途予算化してください。</p>
<p>同じGPUが<a href="https://zilliz.com/glossary/vector-embeddings">埋め込みモデル</a>やLLMも実行している場合、計算とメモリを共有するため、モデルと検索を一緒にテストしてください。GPUをすでに所有しているなら試す価値はありますが、アプリケーション全体の応答が速くなるかどうかで判断してください。このベンチマークは、モデルと検索の同時実行は対象にしていません。</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">自社のワークロードで検証する</h3><p>インデックスの候補を絞り込み、メモリが十分にあることを確認したら、実際のデータとリクエストでテストします:</p>
<ul>
<li><p><strong>再現率 (Recall)。</strong> 実際のクエリベクトル、上位K、<a href="https://milvus.io/docs/filtered-search.md">フィルター条件</a>を使用し、結果が要件を満たしているか確認します。</p></li>
<li><p><strong>レイテンシとスループット。</strong> 単一クエリの場合は、ピーク時の待ち時間とリクエスト成功率を確認します。バッチジョブの場合は、バッチ全体の時間と1秒あたりのクエリベクトル数も確認します。サービスがリクエストをバッチ処理する場合は、バッチを満たすのにかかる時間も数えます。</p></li>
<li><p><strong>コスト。</strong> CPUとGPUの両方が要件を満たす場合、想定トラフィックでの総コストを比較します。</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">GPUインデックスがCPUより速くない場合に確認すべきこと<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSWからGPUインデックスに移行しても、単一クエリの検索が高速化されなかった場合、このベンチマークと同じパターンが見えています。リクエストごとに1つのクエリベクトルしかなく、同時実行中のリクエストが少ない場合、グラフ検索ではGPUに十分な並列処理を与えられません。<a href="https://milvus.io/docs/gpu_index.md">Milvus GPUインデックスのドキュメント</a>も同じことを述べています。GPUインデックスはCPUインデックスと比較して必ずしもレイテンシを削減するわけではなく、ピーク時のGPUスループットには大きなリクエスト負荷または多数のクエリベクトルが必要です。</p>
<p>インデックスパラメータを調整する前に、次の4つの項目を確認してください:</p>
<ol>
<li><p><strong>クエリベクトルをバッチで送信できますか?</strong> オフラインジョブや評価実行のようにクエリをまとめて用意できる場合は、1回の<code translate="no">search</code>呼び出しで渡してください。このテストでは、NQ = 1からNQ = 256に増やすことで、GPU CAGRAのスループットは約3.5倍、GPUブルートフォースのスループットは約65倍に向上しました。</p></li>
<li><p><strong>同時に実行中のリクエストはいくつありますか?</strong> 同時リクエストもGPUにより多くの処理を与えます。このテストでは同時実行数を4に保ちました。本番トラフィックがそれよりはるかに高い場合は、その負荷でベンチマークを取ってから判断してください。</p></li>
<li><p><strong>正確な結果が必要ですか?</strong> その場合は、GPUは一度に1クエリでも役立ちます。GPUブルートフォースは単一の正確なクエリに57.5msで応答しました。一方、CPU FLATは102.5msでした。</p></li>
<li><p><strong>これらのいずれも該当しない場合は、CPU HNSWで検索を提供し、GPUは他の用途に使いましょう。</strong> GPUは埋め込みモデルやLLMの実行、またはインデックスの構築に使えます。MilvusはGPU上でGPU_CAGRAインデックスを構築し、<code translate="no">adapt_for_cpu</code>オプションを通じて<a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">CPU上で検索を提供できます</a>。このモードは今回のテストでは試していません。</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">まとめ<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>単一のDGX Spark上で、2つのMilvus GPUインデックス(GPU_BRUTE_FORCEとGPU_CAGRA)を、対応するCPUインデックスと比較する基本テストを実行しました。GPUが勝つかどうかは、各リクエストが運ぶクエリベクトルの数とインデックスに依存します。CPU HNSWが単一の近似クエリで最速でしたが、GPUブルートフォースが100万ベクトルでの正確な検索とバッチスループットでリードしました。</p>
<p>Milvusはまた、<a href="https://milvus.io/docs/gpu-ivf-flat.md">GPU_IVF_FLATインデックス</a>と<a href="https://milvus.io/docs/gpu-ivf-pq.md">GPU_IVF_PQインデックス</a>も提供しており、それぞれにトレードオフがあります。データサイズ、NQ、同時実行数、再現率の目標値は多様すぎるため、1つの記事ですべてのケースを網羅することはできません。過去7年間にわたり、私たちは多くのチームがMilvusを本番環境で運用するのを支援してきました。特定のワークロードや質問がある場合は、ぜひお聞かせください。</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">独自のデータでCPUインデックスとGPUインデックスを比較する<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">MilvusのGPUビルドを実行する</a>。このベンチマークと同様に、CPUインデックスとGPUインデックスの両方が実行されるため、同じ設定でHNSW、FLAT、GPU_CAGRA、GPU_BRUTE_FORCEを独自のクエリでテストできます。</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slackコミュニティ</a>に参加して、質問したり、他の開発者とベンチマークのメモを比較したりしましょう。</p></li>
<li><p><a href="https://milvus.io/office-hours">無料のMilvus Office Hoursセッションを予約して</a>、エンジニアと一緒にワークロードを確認しましょう。</p></li>
</ul>
