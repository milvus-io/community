---
id: hyperbolic-search-on-zilliz-cloud.md
title: Zilliz Cloud における双曲線検索
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  クエリ時に符号を1つ反転させ、取り込み時にセンタリングすることで、Zilliz
  Cloudは約4ミリ秒で双曲埋め込みを検索し、recall@10は約0.98を達成します。
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>これは、ベクトル検索における双曲埋め込みに関する全4回シリーズの第3回です。Milvus と Zilliz Cloud でどのように素の内積を使って検索するか、そしてそれらが使う価値があるのはどのような場合かを説明します。この投稿では、Zilliz Cloud での再現率、容量、レイテンシを測定します。
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第1回</a>では、なぜ素の内積が機能するのかを説明し、
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2回</a>ではそれを Milvus で実行し、
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">第4回</a>では双曲モデルとCLIPを比較します。</em></p>
<p><a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第1回</a>からの簡単な復習です。各双曲埋め込みは、ボウル状の曲面である<em>ローレンツ双曲面</em>上の513個の数値です。最初の数値は、ボウルを上る点の<strong>高さ</strong>であり、<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>これはその<em>半径</em>（中心からの距離）とともに上昇します:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>曲線はボウルを横から見たものです: 中心から任意の方向（横軸）に離れると、高さ（最初の数値）が上昇します（縦軸）。縦軸は3.1から始まるため、曲線が誇張されています。すべての点の高さは少なくとも3.16であり、そのため生の高さはすべて約3.2になります。</span>
  </span>
</p>
<p>双曲検索は、素の非正規化内積検索を提供する任意のデータベースで実行できます。クエリの高さの符号を反転させると、データベースの上位結果は正確に双曲の上位結果になります。保存された各ドキュメントからコーパスの平均高さを差し引くと（<em>センタリング</em>）、ベクトルは再ランクなしで適切にインデックス化されます。セルフホストの Milvus では、これにより HNSW は recall@10 0.996 を達成しました
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2回</a>)。</p>
<p>この投稿では、同じベクトルがマネージドサービス上で何をするのかを検証します: 約128万件の ImageNet 画像を、Hyper3-CLIP V1
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>) によって513次元ベクトルとして埋め込んだものです。再現率はどのくらいか、容量はどのくらいか、そして速度はどのくらいか?</p>
<p>要約すると、センタリングされた場合、単一の検索は約4msでrecall@10約0.98に達します。ショートリストと再ランクでは、もう少しレイテンシをかけて0.999に達します。また、1 CUクラスターには、これらのベクトルを少なくとも280万件保持できます。</p>
<h2 id="A-managed-index" class="common-anchor-header">マネージドインデックス<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Zilliz Cloud では、インデックスタイプを選択したり、HNSWの<code translate="no">ef</code>やIVFの<code translate="no">nprobe</code>を調整したりする必要はありません。サービスがインデックスを選択して管理します（<em>AUTOINDEX</em>）。また、1から10までの単一の検索<code translate="no">level</code>を公開しています。レベルが高いほど、より多くの検索を行い、再現率は向上しますが、レイテンシが多少犠牲になります。また、インデックスが構築されるときに<em>build level</em>を選択します。これにより、ストレージ容量と精度がトレードオフになります
(<a href="https://docs.zilliz.com/docs/tune-index-build-level">インデックス構築レベルの調整</a>)。</p>
<p>私たちは、<code translate="no">aws-eu-west-1</code> の <a href="https://docs.zilliz.com/docs/cu-types-explained">パフォーマンス最適化</a> Dedicated クラスター上で、<a href="https://docs.zilliz.com/docs/tune-index-build-level">精度優先</a> ビルド（<code translate="no">build_level=2</code>）を使用しました。<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2回</a>の戦略A（画像ごとに1つの513次元ベクトルを内積で検索）を使用して、生のベクトルとセンタリングされたベクトルを並べてロードし、それぞれに<code translate="no">level=10</code>での上位10件を要求しました。また、より広い<em>ショートリスト</em>も要求し、各ショートリストに真の上位10件がいくつ含まれているかを確認しました。ショートリストは再ランク手順が基づくものだからです。各±は95%信頼区間です。</p>
<table>
<thead>
<tr><th></th><th>生</th><th>センタリング</th><th>改善</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>50件のショートリスト内に見つかった真の上位10件</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… 200件のショートリスト内</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… 1,000件のショートリスト内</td><td>0.980 ± 0.004</td><td>over 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>右に行くほどショートリストは大きくなります（対数スケール）。上にあるほど、その中に真の上位10件が多く含まれています。センタリング（青）は、素の10件の検索でほぼ最上部から始まります。生（オレンジ）は、近づくために1,000件のショートリストと再ランクを必要とします。</span>
  </span>
</p>
<p>センタリングは、セルフホストのMilvusと同様に、マネージドインデックスでも重要です。生のままでは、サービスは真の上位10件のうち0.147を見逃しますが、センタリングすると0.018しか見逃しません。これは<strong>見逃しが88%少ない</strong>ことを意味し、センタリングされたベクトルは単一のリクエストでrecall@10 0.982に達します。センタリングされた場合、10件の検索は、生のベクトルが1,000件のショートリストで達成する結果にすでに匹敵します。</p>
<p>サービスが返すスコアも正確です。センタリングによる一定のオフセットを除去すると、通常、正確なローレンツスコアとの差は0.000011以内です。これは、10位と11位の結果の典型的な差と比べて<strong>約10分の1</strong>であり、そのため順序は維持されます。</p>
<h2 id="Capacity" class="common-anchor-header">容量<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私たちは、パフォーマンス最適化クラスタタイプで精度優先ビルドを選択しました。これは、データ密度を犠牲にして最適な再現率とレイテンシを実現します。Zilliz Cloud クラスターは、<em>CU</em>（コンピュートユニット、クラスター容量のサービス単位）でサイズが決まります。新規の1 CU Performance-optimizedクラスターでセンタリングされたコレクションのみを保持した場合、128万の埋め込みがクラスター容量の34.2%を消費しました。</p>
<p>80%の<em>ウォーターマーク</em>（成長やバックグラウンド作業のための余裕を残す安全マージン）を維持する場合、1 CUあたり少なくとも280万の埋め込みが可能になります。<a href="https://zilliz.com/pricing">価格計算ツール</a>を使用すると、お住まいの地域とコーパスのサイズに応じた月額コストに換算できます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>1 CUを0から100%までのバーとして描いています。グレーは空のクラスターのオーバーヘッド、濃い青は私たちの128万ベクトル、淡い青は80%のウォーターマーク（オレンジ色の線）の前に残された余裕です。</span>
  </span>
</p>
<p>より大規模なデータセットは、スケールでの最適化の恩恵を受けるため、これを控えめな最小容量と見なしてください。追加のフィールドやインデックスも少量の容量を消費します。そのため、要件に合った実際の容量を測定するために、概念実証（PoC）クラスターの導入を常にお勧めします。</p>
<h2 id="Latency" class="common-anchor-header">レイテンシ<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私たちは、クラスターと同じAWSリージョンである<code translate="no">eu-west-1a</code>のc7i.large EC2インスタンス（小さなAWS仮想マシン）からベンチマークを実行しました。これは、どのようなチューニングよりも重要です。リージョン内では、接続を開くだけで1.48ms（中央値）かかりますが、英国のラップトップからは15.04msかかります。つまり、<strong>検索が実行される前に10倍長くかかります</strong>。ラップトップからは、すべての構成で16〜17msと測定され、同じに見えました。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>短い方が良いです。ラップトップからでは、接続を開くだけで、測定したどの検索よりも時間がかかり、構成間の違いを隠すのに十分でした。そのため、リージョン内でベンチマークを行いました。</span>
  </span>
</p>
<p>私たちは、<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2回</a>のセンタリングされた戦略Aと戦略Bを比較しました。戦略Bは、512個の数値からなる方向と、高さと半径をスカラーフィールドとして格納し、コサイン検索で候補を取得し、それらを正確に再ランク付けします。コサインだけでは真の上位10件のうち0.745しか見つかりません。これは、各項目が中心からどれだけ離れているかを無視するためです。しかし、200件の候補にはそのうち0.999以上が含まれるため、再ランクによってほぼ完全な真の上位10件が回復します。</p>
<p>以下の数値はリージョン内のものです: 500プロンプト、上位10件、3回の繰り返しで、最初の50クエリはウォームアップとして破棄しました。すべてのコレクションは精度優先ビルドを使用し、すべての構成は同じセッションで実行しました。<em>p50</em>はレイテンシの中央値、<em>QPS</em>は1秒あたりのクエリ数、<em>peak QPS</em>は測定した最大スループットです。中央値は実行ごとに変動するため、各構成を1クエリずつ4回実行しました。p50はそれら4回の実行の中央値であり、再現率とpeak QPSは最初の実行から得られています。</p>
<table>
<thead>
<tr><th>構成</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>A センタリング、level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A センタリング、level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B、200候補、level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B、1,000候補、level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>2つの設計は、再現率と速度をトレードオフします。センタリングされたAは<code translate="no">level=10</code>で、再現率@10 0.977を3.75msで達成し、0.9以上の再現率を持つどの構成よりも高いスループットを発揮し、最も安定していました。中央値は4回の実行で3.67msから3.80msの間しか変動しませんでした。Bは200候補でより多くの0.995を4.37msで見つけますが、安定性は劣ります。中央値は3.80msから5.19msの範囲で、ピークスループットは23%低くなっています。Bのlevelを10に上げると、中央値で約0.9ms多くかかり、0.999に達します。1,000候補でも0.999が得られますが、約2.2ms多くかかります。再ランク自体は安価で、リージョン内では200候補で0.15ms、1,000候補で0.51msかかりました。</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Zilliz Cloud内での再ランク<button data-href="#Rerank-inside-Zilliz-Cloud" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>戦略Bの再ランクは、関数チェーンとしてデータベース内でも実行できます
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2回</a>にコードがあります)。アプリケーションは1つのリクエストを送信するだけで、独自の再ランクコードなしに双曲の上位10件を受け取ります。私たちは Milvus 3.0.1 で関数チェーンをテストしたため、お使いの Zilliz デプロイが 3.0.1 以降であることを確認してください。</p>
<p>同じセッション、同じコレクションで、アプリケーション内で再ランクを行うBと比較して測定しました。両方とも<code translate="no">level=10</code>です:</p>
<table>
<thead>
<tr><th>構成</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>B、アプリケーション内再ランク、200候補</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B、データベース内再ランク、200候補</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B、アプリケーション内再ランク、1,000候補</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B、データベース内再ランク、1,000候補</td><td>over 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>どちらの方法でも同じ結果が返ります。200候補では500クエリ中499件で同じ上位10件が返り、1,000候補では500件中497件で同じでした。200候補の場合、両者は近い結果です。データベース内の再ランクは中央値が低く、4.70ms対5.27msでしたが、実行ごとに中央値は重なっていました（データベース内では4.63〜5.64ms、アプリケーション内では4.67〜6.10ms）。また、ピークスループットは7%低くなっていました。1,000候補の場合、アプリケーションがクエリごとに1,000件の結果を受信して再ランクする必要があるのに対し、データベース内の再ランクはすべての実行で高速で（6.41〜7.39ms対7.67〜8.89ms）、ピークスループットは1.8倍でした。</p><p>これは、これまで説明していなかったレベルに依存します。<code translate="no">level=1</code>では、データベース内でのリランクは毎回の実行で遅く、200候補では中央値で約1.1ミリ秒、1,000候補では1.6ミリ秒でした。データベース内では、レイテンシは200候補の<code translate="no">level=5</code>で最も低く（4.11ミリ秒）、1,000候補では最も高く（10.14ミリ秒）なり、これは毎回の実行で同じでした。ご自身のクラスターでいくつかのレベルを試してみてください。</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">通常のコサインインデックスとの比較<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>双曲線検索は、従来の構成と比べてどのようなコストがかかるのでしょうか。私たちは、同じクラスターに128万件のCLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup>画像ベクトル（512次元、コサインで検索、同じ高精度優先ビルド）を読み込みました。実際のCLIPテキストクエリを使用し、中心化した戦略Aと同じ実行で時間を測定しました。各モデルのリコールは、それぞれの正確な上位10件に対して測定されます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>各線は1つのモデルを表し、検索レベルが上がるにつれて（左から右へ）変化します。高さはリコールで、各点のラベルはその中央値レイテンシです。すべてのレベルでレイテンシは一致するため、両者の検索コストは同じです。双曲線の線は低い位置から始まり、CLIPに近づくにはレベル10が必要です。</span>
  </span>
</p>
<table>
<thead>
<tr><th>level</th><th>双曲線（A、中心化後）</th><th>p50</th><th>CLIP（コサイン）</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>同じ<code translate="no">level</code>では、検索コストは同じです。513次元の内積は、512次元のコサインより遅くありません。違いは、ベクトルがどれだけナビゲートしやすいかです。CLIPは<code translate="no">level=1</code>でrecall@10 0.972に達します。中心化した双曲線ベクトルは同じリコールに<code translate="no">level=10</code>が必要です。</p>
<p>双曲線ベクトルが常にナビゲートしにくいわけではありません。HypRAGの著者ら<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup>は、テキストモデルHyTE-FHとフラットなベースラインEucBERTをFaissのHNSWでインデックス化し、符号反転した双曲線ベクトルの方がより確実に（recall@10 0.906 対 0.891）かつ高速に見つかったと報告しています。彼らは中心化を行っておらず、私たちも彼らのベクトルに対する中心化の効果は測定していません。彼らのモデル、データ、インデックスは私たちのものと異なるため、2つの結果は矛盾しません。ベクトルのナビゲートしやすさは、そのベクトルを生成したモデルに依存します。ご自身のベクトルで測定してください。</p>
<h2 id="Takeaway" class="common-anchor-header">まとめ<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>中心化はマネージドインデックスでも不可欠です。</strong>中心化しない場合、Zilliz Cloudは真の近傍7件のうち1件以上を見逃します。中心化すれば、サービスはリランクなしで1リクエストでrecall@10 0.982に達し、検索あたり約4ミリ秒です。</li>
<li><strong>容量は予測可能です。</strong>1 CUクラスターは、80%ウォーターマークでこれらの513次元ベクトルを少なくとも280万件保持できます。</li>
<li><strong>双曲線のコスト。</strong>同じクラスター上の通常のCLIPコサインインデックスと比較すると、指定されたレベルでの各検索のコストは同じです。CLIPのリコールに合わせるには、中央値で0.61ミリ秒多くかかり、ピークスループットは23%低下します（小規模テストクラスターでも2,000 QPS超）。</li>
</ul>
<p>どちらの設計を導入するかは、何を最も必要とするかによります。どちらの設計でも高精度優先ビルドを使用し、戦略Aではドキュメントを中心化してください。</p>
<table>
<thead>
<tr><th>目標</th><th>設計</th><th>設定</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>最もシンプル、最も低く安定したレイテンシ、最高スループット</td><td>A、中心化後</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>最高のリコール</td><td>B、200候補、アプリケーションでリランク</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>最高のリコール、アプリケーションにリランクコードなし</td><td>B、200候補、データベースでリランク</td><td><code translate="no">level=10</code>、Milvus 3.0.1以降</td><td>0.999</td></tr>
</tbody>
</table>
<p>候補絞り込みとリランクは、若干のレイテンシとスループットと引き換えに、約0.02のリコール向上をもたらします。また、2つのリランク場所は、500クエリ中499件で同じ上位10件を返します。検索の<code translate="no">level</code>設定はリクエスト時のパラメータなので、インデックスを再構築せずにさまざまなレベルを試すことができます。</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">パート4</a>では、双曲線ランキングに価値があるかどうかを問います。</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>論文やコードでは、この数を<em>時間座標</em>と呼びます。ローレンツモデルは特殊相対性理論から数学を借用しています。そこでは1つの座標が時間で、残りが空間ですが、ここでは時間は一切関与しません。このシリーズでは、その名前はパート2の戦略Bのフィールド名<code translate="no">h_time</code>にのみ残っています。<a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
