---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: Milvus における SVS：再現率・メモリ・速度のトレードオフを再定義する
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  LeanVec圧縮を採用したSVS Vamanaは、95%のリコール率におけるQPSとレイテンシーでHNSW SQ8を上回り、HNSW
  SQ8が性能を維持できなくなる98%および99%のリコール率でも性能は伸び続けます。さらに、HNSW
  FP16よりも高速にその領域へ到達し、メモリフットプリントも小さいため、大規模環境でもコストを抑えることができます。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>更新（2026年12月）：</strong> SVS は今後、x86-64 向け Milvus v3.0.7+ イメージでデフォルトで有効になって出荷されます。以下の「SVS を有効にする」を参照してください。</p>
</blockquote>
<p>あらゆる本番ベクターインデックスは、検索時に同じトレードオフを強制します。つまり、<strong>高い再現率、小さなメモリフットプリント、そして高速なクエリ</strong> — この3つを同時にすべて得ることは滅多にありません。再現率を上げようとすると、通常はメモリ（圧縮をやめる）またはレイテンシ（スループットが崩壊するまで検索ウィンドウを広げる）の形で代償を払うことになります。そして、これは検索時だけの話ではありません。インデックスの構築自体もコストであり、特にグラフインデックスではそうです。Milvus の<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">コスト最適化ガイド</a>はこのトレードオフを明確に示しています。コスト重視のワークロードには、約4倍のメモリ削減が可能な<code translate="no">IVF_SQ8</code>を推奨し、HNSW は「レイテンシがコストよりも重要になる場合にのみ」手を出すメモリを大量消費する選択肢として位置づけています。</p>
<p>しかし、多くの本番ワークロードは<em>確かに</em> HNSW クラスの速度と再現率を必要としています。RAG パイプライン、エージェント型検索、レコメンデーションシステムはすべて、top-k から欠落しているものに敏感で、量子化された HNSW が余裕を持って提供する約95%の再現率を超えて押し上げたいというニーズが高まっています。HNSW のメモリコストを抑える一般的な方法はスカラー量子化です。<code translate="no">HNSW_SQ</code>（<a href="https://github.com/facebookresearch/faiss">Faiss</a> をベース）と <code translate="no">SQ8</code> は、各次元を8ビットに量子化し、フル精度メモリのわずかなコストで高速で約95%の再現率の検索を実現します。これは、ほとんどのチームが採用する実用的な高性能ベースラインであり、95%を超える再現率が必要になった瞬間に破綻し始めるものなのです。</p>
<p><strong>SVS Vamana</strong> は、Intel の <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> ライブラリ上に構築された Milvus の新しいインデックスであり、この計算方法を変えます。<strong>LeanVec</strong> 圧縮を有効にすると — これを <strong>SVS LeanVec</strong> と呼びます — その再現率対QPSカーブは、動作範囲全体で HNSW SQ8 と HNSW FP16 の両方の上に位置します。つまり、任意の再現率においてより高いスループットとより低いレイテンシを実現し、再現率を高めるほどリードは広がり、FP16 のメモリコストをはるかに下回る水準を維持します。これは、ほとんどのチームが固定されたものとして扱っている再現率 / メモリ / パフォーマンスのトレードオフを<strong>大幅に変える</strong>ものです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M、k=10：SVS LeanVec は、再現率範囲全体においてスループット（左、高いほど良い）とレイテンシ（右、低いほど良い）でリードしています。</em></p><p>この投稿では、SVS VamanaとLeanVecが実際に何を行うのか、なぜメモリが請求額を左右する軸になるのかを解説し、本番環境で重要となるメトリクスについて、4つのデータセットにわたる数値を示します：<strong>1秒あたりのクエリ数（QPS）、P99レイテンシ、ロード時間、メモリフットプリント、そしてそれらすべてを結び付ける指標である1ギガバイトあたりのスループット。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">なぜこのトレードオフは実際にはコストの問題なのか<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>再現率、メモリ、スピード</strong>は、結局のところコストに帰着するため、互いに絡み合っています。インメモリのベクトルインデックスでは、コストがかかるのはメモリです。この<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">コスト最適化ガイド</a>でも、支出の<strong>85〜90%</strong>がメモリに充てられるとされています。ベクトルとそのグラフをRAMに常駐させることが検索を高速化するからです。つまり、調整できる要素はシンプルです：</p>
<ul>
<li><strong>圧縮を強める</strong> → コストは下がるが、検索範囲を広げなければ再現率が低下する。</li>
<li><strong>検索範囲を広げる</strong> → 再現率は回復するが、レイテンシとクエリあたりのコストが上昇する。</li>
<li><strong>フル精度で保存する</strong> → 再現率は簡単に得られるが、メモリ、そして請求額が膨らむ。</li>
</ul>
<p>再現率95%であれば、HNSW SQ8を使うことでその罠を回避できます。95%を超えると、量子化されたHNSWではフル精度のストレージか、実用にならないほど広い検索範囲に戻らざるを得ません。SVS LeanVecは、トラバースする対象を非常に積極的に圧縮する一方で、再ランク付けに用いる対象の忠実度を、精度を回復できる程度に維持します。そして、それを全体にわたって量子化されたベクトルのみで実現し、フル精度のコピーは一切使いません。その仕組みは次のとおりです。</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">SVS Vamanaとは何か？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana は <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana グラフ</strong></a> に基づいています — <a href="https://milvus.io/docs/diskann.md">DiskANN</a> の背後にあるのと同じインメモリ近傍グラフで、検索が近傍から近傍へと這うように進むのではなく、少数の長距離ホップでクエリに向かって「ジャンプ」するように枝刈りされています。それだけでも堅牢なグラフインデックスになります。メモリ制約のある本番環境で魅力的なのは、その上に重ねられた圧縮、つまり <strong>LeanVec</strong> です。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: 次元削減 <em>と</em> 量子化を同時に</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> はベクトルを一度に2つの方法で圧縮します:</p>
<ul>
<li><strong>次元削減。</strong> 各ベクトルは、元の次元の一部（半分、4分の1、6分の1、設定次第）まで線形射影されます。Vamana グラフはこの削減された<strong>プライマリ</strong>表現に基づいて構築・検索されるため、トラバーサル中の距離計算のほとんどは、はるかに小さな空間で行われます。</li>
<li><strong>量子化。</strong> 削減されたプライマリベクトルと、全次元の<strong>セカンダリ</strong>コピーの両方が、<a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局所適応ベクトル量子化）で圧縮されます。通常、トラバーサル中に主要な処理を行うプライマリ構造には次元あたり<strong>4ビット</strong>、最終候補を再ランク付けして次元削減で失われた精度を回復するために使用されるセカンダリ構造には次元あたり<strong>8ビット</strong>です。セカンダリコピーは<em>全次元でありながら量子化されている</em>ことに注意してください。LeanVec は float32 の完全精度コピーを決して保持しません。次元あたり8ビットのセカンダリは、元の float32 埋め込みよりもすでに約4倍小さいですが、「高忠実度」なのは、積極的に圧縮されたプライマリと比較した場合に限られ、完全精度ではありません。</li>
</ul><p>ここが重要な直感であり、以下のすべての数値の背後にあるメカニズムです。SQ8はすべての次元を8ビットに縮小しますが、それでも<em>全次元</em>ベクトルを<em>各ホップ</em>で検索します。LeanVecは<em>はるかに小さな低次元</em>ベクトルを各ホップで検索し、生き残った小さな候補セットを全次元（ただし8ビットのままの）セカンダリコピーに対して再ランク付けします。ホットパスではメモリを通過するデータが少なくなり、再ランク付けのパスでさえ完全精度のベクトルに触れることはありません。それが、高速で、より小さく、<em>そして</em>リコール曲線の上位を同時に実現する理由です。</p>
<p>デフォルトでは、LeanVecは<strong>分布外（OOD）</strong>モードを使用します。これは、より単純な分布内（ID）ビルドの単一の共有射影ではなく、ベースベクトル用とクエリ用の<em>2つ</em>の射影を学習します。この追加の柔軟性は、クエリとインデックス化されたベクトルが異なる分布に従う場合（典型的なケースはクロスモーダルのテキストから画像への検索）に特に威力を発揮し、分布内でも役立ちます。OODはビルド時間が少し余分にかかるため、ビルド速度がより重要な場合はIDビルドに切り替えることができます。私たちは両方をベンチマークしています。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre><h2 id="Trying-It-in-Milvus" class="common-anchor-header">Milvus で試す<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>それが仕組みです。実際に動かしてみましょう。インデックスの作成は、他の Milvus インデックスとまったく同じように行われます。</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>検索時には、<code translate="no">search_window_size</code> が再現率とレイテンシのトレードオフを制御します。これは HNSW における <code translate="no">ef</code> とまったく同じです。さらに、<code translate="no">search_buffer_capacity</code> は <code translate="no">search_window_size</code> 以上である必要があります。</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>SVS Vamana インデックスの詳細なパラメータリファレンスについては、<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana インデックスドキュメント</a>を参照してください。グラフ構築のチューニング、OOD、およびその他のストレージ種類（非圧縮 SVS Vamana 向けの FP32、FP16、SQ8、次元削減を行わない LVQ 量子化向けの LVQ4x0/LVQ4x4/LVQ4x8）などが含まれます。</p>
<p><strong>SVS の有効化。</strong>Milvus v3.0.7 以降、SVS は Linux x86-64 向けの公式 Milvus イメージでデフォルトで有効化されています（例: <code translate="no">milvusdb/milvus:v3.0.7</code>）。イメージをプルして、上記のようにインデックスを作成するだけで使えます。SVS は ARM64 イメージには含まれていません。それ以前のバージョンでは、<code translate="no">make milvus USE_SVS=ON</code> でソースコードから Milvus をビルドしてください。</p>
<p><strong>ストレージ種類の選定。</strong><code translate="no">LeanVec4x8</code> はよいデフォルトです。次元削減に加えて 4ビット/8ビットの LVQ を組み合わせたもので、この記事のベンチマークでも使用しています。ここから次のように調整できます。</p>
<ul>
<li>より高い再現率 / 忠実度（メモリコストは増加）が必要ですか？ 次元削減を行わない LVQ（<code translate="no">LVQ4x8</code>）を使用するか、LeanVec の次元を上げてください（ファクトリ文字列の <code translate="no">_N</code> サフィックス）。</li>
<li>より小さなフットプリント（再現率は低下）が欲しいですか？ より積極的な設定にしてください。LeanVec の次元を下げる、4ビットのセカンダリ（<code translate="no">LeanVec4x4</code>）にする、セカンダリなしの 4ビット LVQ（<code translate="no">LVQ4x0</code>）にする、などがあります。</li>
<li>Intel 以外の環境ですか？ <code translate="no">FP16</code> または <code translate="no">SQ8</code> を使用してください。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">セットアップ<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私たちは、SVS LeanVec（<code translate="no">LeanVec4x8</code> ストレージ、すなわち 4ビットのプライマリと 8ビットのセカンダリ。OOD あり/なしの両方を、複数の検索ウィンドウサイズでテスト）を、Milvus の Faiss ベースの <code translate="no">HNSW_SQ</code> インデックス（<code translate="no">FP16</code> および <code translate="no">SQ8</code> のスカラー量子化ストレージモード）と比較ベンチマークしました。データセットとスケールの組み合わせは以下の4つです。</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>次元数</strong></th><th><strong>ベクトル数</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>各データセットについて、すべてのインデックスの検索パラメータを、再現率の範囲にわたってスイープし、完全な再現率と QPS のカーブを取得しました。これを <strong>k=10 と k=100</strong> の両方で行いました。また、<strong>インデックス読み込み時間</strong>、<strong>1秒あたりのクエリ数（QPS）</strong>、<strong>P99 レイテンシ</strong>を、100 クライアントスレッドの固定同時実行数で測定しました。</p><p>当社は、重いベースラインとして非圧縮の32ビットFP32ではなく、HNSWの<strong>16ビットFP16</strong>モードを使用します。FP32はベクトルあたり2倍のバイト数（FP16のメモリの約2倍）を格納する一方、検索スループットの利点はなく、再現率も実質的に同じであるため、FP16の方が比較対象としてより強力でコスト競争力のあるHNSWです。SVSのメモリ優位性は、通常のFP32 HNSWと比較するとさらに広がるだけです。</p>
<p><strong>セットアップの詳細。</strong> SVSビルドは、Vamanaグラフの最大次数を64（構築ウィンドウ200）とし、LeanVecの次元を256（Cohere、OpenAI）/512（Bioasq）に設定しました。HNSWはM=32（ベースレイヤーの各ノードあたり最大<code translate="no">2M = 64</code>近傍）とefConstruction=200を使用しました。つまり、最大次数64のSVSの単層Vamanaグラフは、HNSWのベースレイヤーの接続性と一致します。すべてのインデックスは<strong>COSINE</strong>メトリックを使用しました。すべてを<a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>で実行し、MilvusはAWS <code translate="no">r8id.4xlarge</code>サーバー（16 vCPU、Intel Xeon 6、128 GiB RAM、950 GB NVMe SSD）上で、<code translate="no">c8i.4xlarge</code>クライアント（16 vCPU、Intel Xeon 6）によって駆動しました。Milvus 3.0（プレリリース、コミット<code translate="no">67c0a23f5a</code>）。</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">再現率–QPSの全体像<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>冒頭の図はCohereのものです。同じパターンは4つのデータセットすべてと再現率の全範囲にわたって当てはまります。以下の表と図はk=10でのものですが、k=100でも評価しており、同じ結果が得られています。つまり、SVS LeanVecが再現率の全範囲にわたってトップです。SVSの数値は、OODを有効にしたLeanVecを使用しています。OODは、より高速にビルドできるインディストリビューション（ID）バリアントよりもクエリスループットを向上させます。これは約95%の再現率ではわずかな差ですが、より高い目標では広がり（クロスモーダルデータではさらに大きくなります）、その代わりにビルド時間が長くなります（ロード時間を参照）。全体の比較はどちらの場合でも成り立ちます。ここでのマージンはOOD有効時です。主流の運用ポイントである約95%の再現率から始めると、SVS LeanVecは、最も安価なHNSW構成であるHNSW SQ8を、<strong>すべてのデータセット</strong>で、QPSとP99レイテンシーの<strong>両方</strong>で既に上回っています:</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS向上率</strong></th><th><strong>レイテンシー削減率</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>すべての再現率はk=10で95%に調整されています。同時実行数は100です。</em></p>
<p><strong>主な発見:</strong></p>
<ul>
<li>HNSW SQ8と比較して、同じ95%の再現率で、最大<strong>×1.84のQPS向上</strong>、最大<strong>−38%のP99レイテンシー削減</strong>。</li>
<li>この利得は、より高次元かつ大規模なデータセット（Bioasq 1024D、OpenAI 5M）で最も大きくなります。これは、全次元のベクトルをメモリ経由で移動するコストが最も厳しく、LeanVecの次元削減が最も効果を発揮する箇所と正確に一致します。</li>
<li>SVS LeanVecはここにあるすべてのデータセットでHNSW FP16も<strong>上回ります</strong>。FP16は次元削減を一切行わず、すべての次元を16ビットで格納しているにもかかわらずです。</li>
</ul>
<p>しかし、95%は曲線上の1つの点にすぎません。そして<strong>より高い再現率を要求するほど、SVSの優位性は拡大します。</strong>冒頭の図が示すように、再現率が上がるにつれてSVS LeanVecのスループットは緩やかに低下しますが、量子化されたHNSW SQ8のスループットは急落します。Cohere-1Mの数値はその乖離を具体的に示しています:</p>
<table>
<thead>
<tr><th><strong>再現率ターゲット</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>SVSの優位性は、95%の再現率での×1.4から、98%では×1.9、99%では×4.6へと<strong>拡大します。</strong> 99%の時点で、HNSW SQ8のスループットは95%時の約<strong>5分の1</strong>にまで落ち込み、P99レイテンシーは<strong>4倍以上</strong>に増加しています。量子化されたベクトルに必要な検索ウィンドウがそれほど広いということです。一方、SVS LeanVecの低下ははるかに小さくなっています。</p><p>このパターンはデータセット全体で同じであり、より大規模で高次元のデータセットではさらに顕著です：<strong>ここで使用した検索設定では、HNSW SQ8のスループットは再現率範囲の上限に近づくにつれて崩壊し</strong>、OpenAI-500K、OpenAI-5M、Bioasqでは最高目標値に達しないまま停滞します。OpenAI-5Mがそれを明確に示しています：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M（1536次元、500万件）、k=10：SVS LeanVecは再現率範囲全体でスループット（左）とレイテンシ（右）の両方でリードし、HNSW SQ8は全範囲で劣後、HNSW FP16はごく高い再現率でのみ差を縮めます（詳細は後述）。</em></p>
<p>これにより、<strong>HNSW FP16</strong>がより高忠実度の代替手段として残ります——ただし、HNSWの完全な16ビット/次元のメモリコストを伴い、SVSはそこでもFP16に匹敵するか、それを上回ります：</p>
<ul>
<li><strong>Cohere 1M、99%：</strong>SVS LeanVecは7,252 QPSを維持し、FP16の4,873 QPSに対し——<strong>49%のQPSリードと28%低いP99レイテンシ</strong>を達成。</li>
<li><strong>OpenAI 500K、99%：</strong>SVS LeanVecは4,523 QPS / 35.95 ms P99 vs. FP16の3,868 QPS / 42.14 ms——両方で先行。</li>
<li><strong>OpenAI 5M、99%：</strong>FP16が勝つ唯一のケース（1,186 QPS / 114.28 ms vs. 1,011 QPS / 131.44 ms）。この規模で使用した積極的な6倍の次元削減では、広い検索ウィンドウが必要です。SVS LeanVecはまさにこのためにLeanVec次元を公開しています——より緩やかな削減（÷6ではなく÷3または÷4）は、メモリの一部を速度と引き換えにし、ここで最初に調整すべきノブです。</li>
</ul>
<p>この唯一の例外を意図的に指摘します：OpenAI-5Mの範囲の最上位ではFP16がわずかに先行します——これは調整可能なLeanVec次元ノブによるものであり、根本的な限界ではありません。他のすべての場所では、再現率範囲全体を通じて、<strong>SVS LeanVecの曲線がトップを維持しています。</strong></p>
<p><strong>Bioasqは単純に難しいデータセットです：</strong>ここで使用したグラフの最大次数では、どのインデックスも0.99の再現率に到達しません——HNSW FP16でさえも——しかし、サポートする範囲全体で、SVS LeanVecは依然としてスループットでリードし、HNSW SQ8を上回る再現率を達成します。</p>
<p>これらの数値は、完全なSVS LeanVecスタック——Vamanaグラフ、LeanVec次元削減、LVQ量子化による組み込みリファインメントをx86チューニング実装で統合したもの——のエンドツーエンドの結果であり、各構成要素の貢献度を分離しようとするものではありません。実際に重要なのは複合効果であり、これらの数値はそれを反映しています。</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCOの全体像: GiBあたりのメモリとスループット<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>速度は物語の半分にすぎません。もう半分は、その速度を維持し続けるためのコストです。そして冒頭で述べたように、コストの大部分はメモリが占めています。ベクトルあたりのおおよそのメモリ使用量は、(次元数 <em>d</em> の場合)簡単に見積もれます。HNSW FP16 は約 2·<em>d</em> バイト、HNSW SQ8 は約 <em>d</em> バイト、<code translate="no">LeanVec4x8</code> は約 <em>d</em>/4 + <em>d</em> バイトを格納します。したがって、SVS は FP16 をはるかに下回り、SQ8 に近い値になるはずです。その上、各グラフインデックスはノードごとの近傍リストを格納します(≈ 出力次数 × 4 バイト/ノード — Vamana 次数、HNSW では 2·M)。これは次元に依存しないコストで、低次元の <em>d</em> では重要ですが、高次元で M が適度な場合は影響が小さくなります。</p>
<p>実際に測定したのは、クエリ処理中にロードされたインデックスの<strong>常駐メモリ</strong>です。これは Milvus での継続的なコストを決定する数値であり、各 QueryNode が RAM に保持するメモリ量に相当するため、ノードあたりに格納できるベクトル数が決まり、ロードするレプリカごとにそのコストが倍増します。</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>QueryNodeでロードされクエリ処理中のベクトルインデックスの常駐メモリ(Milvus の報告では</em> <code translate="no">_vector_index_</code> <em>メトリクス)、ベンチマークホスト上で測定。SVS構成:</em> <code translate="no">_LeanVec4x8_</code><em>、LeanVec次元 = 256 (Cohere / OpenAI)、512 (Bioasq)。</em></p><p>一時的な点について一つ注記しておくと、インデックスをQueryNodeにロードする際、セグメントをメモリに読み込んでいる間は、常駐フットプリントより一時的に多くのメモリが必要になります。ただし、そのオーバーヘッドは3つのインデックスすべてで比率が同程度であるため、ランキングは変わりません。SVS LeanVecのロード中のピークはHNSW FP16のピークをかなり下回り、定常状態のフットプリント優位性と一致しています。</p><p>すべてのデータセットにおいて、<strong>SVS LeanVecのサービス提供時のフットプリントはHNSW FP16の57～68%</strong>であり、任意の再現率レベルでスループットがFP16と同等かそれ以上である一方、HNSW SQ8と同じ低メモリ領域（その約10～20%以内）に位置し、最も低コストな選択肢です。これこそが要点です。FP16クラス以上の速度を、SQ8に近いメモリで実現します。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">GiBあたりのスループット：速度とコストが交わるところ</h3><p>そのフットプリントが実際に何をもたらすかは、スループットをそれで割ると最も明確になります。<strong>インデックスのGiBあたりの1秒あたりのクエリ数</strong> — 各GiBのRAMがもたらすスループットです。高いほど低コストです。以下は再現率99%での結果で、メモリと速度の利点が複合的に現れます。</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>99%未満でストール</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>99%未満でストール</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (再現率99%でのQPS、並行性100) ÷ (常駐インデックスメモリ（GiB）)。ここではBioasqは省略しています。このデータセットでは99%の再現率に達するインデックスがないためです（上記の注を参照）。SQ8は両方のOpenAIデータセットで99%未満でストールします。</em></p>
<p><strong>SVS LeanVecは、99%の再現率でHNSW FP16の1.5～2.3倍のGiBあたりの1秒あたりのクエリ数を実現します。</strong>この指標がSVSに有利に見えるのは計算上のトリックではなく、SVSが高い再現率で<em>高速</em>（分子）かつ<em>小型</em>（分母）である唯一のインデックスだからです。FP16は高速ですがメモリを多く消費し、SQ8は小型ですがほとんどのデータセットで99%に到達できません。最も明確な例はOpenAI-5Mです。FP16のほうが生のQPSがわずかに<em>高い</em>（1,186対1,011）にもかかわらず、SVSは15.6 GiBではなく9.0 GiBで実現するため、GiBあたりのスループットは依然として約1.5倍です。</p>
<h2 id="Load-Time" class="common-anchor-header">ロード時間<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>もう1つの実用的な側面は、<strong>ビルド時間とロード時間</strong>です。LeanVecはより小さく圧縮された構造を構築するため、SVS LeanVecはHNSWよりも速くロードできます。また、オプションのOODモードを使用すると、ビルド速度の一部をクエリパフォーマンスの向上と引き換えにできるため、両方の設定を測定しました。クエリスループットがそれほど重要でない場合にビルドパフォーマンスを向上させるためにOODモードを無効にする方法の詳細は、<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamanaドキュメント</a>を参照してください。</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (OODなし)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>合計ビルド/ロード時間。×値はHNSW FP16に対する相対値です。この投稿内の他のクエリ結果はOODビルドを使用しています。</em></p>
<p>明確な傾向が2つあります：</p>
<ul>
<li><strong>OODをオフにした場合、SVS LeanVecはテストしたすべてのデータセットでHNSWより22～39%速くロードされます</strong> — より小さく、低次元で、より積極的に量子化された構造を構築することによる直接的な利点です。</li>
<li><strong>OODをオンにした場合、結果はまちまちです</strong> — HNSWとほぼ同等（OpenAI-5M）から、Bioasqではそれを大幅に上回る時間（HNSW FP16のビルド時間の約1.9倍）まであります。OODは、より高速なクエリのために表現を改善する追加のビルド作業を伴う、実際のトレードオフです。</li>
</ul>
<p>つまり、2つのLeanVecビルドのどちらかを選択することになります。<strong>LeanVec IDはHNSWよりもはるかに速くビルドでき、一般的な（約95%）再現率ではOODのクエリスループットに近い値を実現します</strong>。一方、<strong>OODはより多くのビルド時間を費やしてクエリ性能をさらに向上させ、特に最高の再現率目標でその差が大きくなります。</strong>ビルド時間が重要である場合や再現率の目標が中程度の場合はIDを選択し、高い再現率で最大のクエリスループットを求める場合はOODを選択してください。</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">実際にどのインデックスを使うべきか？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>あなたの状況</strong></th><th><strong>これを使う</strong></th><th><strong>理由</strong></th></tr>
</thead>
<tbody>
<tr><td>再現率約95%で十分、メモリ予算が最も厳しい</td><td>SVS LeanVec <em>または</em> HNSW SQ8</td><td>どちらも低コストです。SVSは同じ再現率でより高いQPSと低レイテンシを提供し、アーキテクチャを変えずに後から再現率を上げる余地を残します。</td></tr>
<tr><td>再現率98～99%が必要</td><td>SVS LeanVec</td><td>HNSW SQ8はスループットが落ち込むか、そもそも目標に調整できない場合があります。SVSは高速なまま目標に到達します。</td></tr>
<tr><td>現在、高再現率のためにHNSW FP16を使用している</td><td>SVS LeanVec</td><td>メモリのごく一部でFP16のQPS/レイテンシに匹敵するか上回る——私たちのデータで最も明確なTCOのメリットです。</td></tr>
<tr><td>クロスモーダル / 分布がシフトしたクエリ</td><td>SVS LeanVec（OOD、デフォルト）</td><td>OODのベースとクエリを分離した射影は、クエリとインデックス化されたベクトルが異なる分布に従う場合に最も効果的です。</td></tr>
<tr><td>最速のビルド、または再現率約95%</td><td>OODをオフにしたSVS LeanVec（ID）</td><td>デフォルトより速くビルドでき、主流の再現率ではOODに近いクエリ性能を発揮します。</td></tr>
<tr><td>大規模（数百万規模、高次元）での非常に高い再現率</td><td>SVS LeanVec、LeanVec次元を調整</td><td>より緩やかな次元削減は、メモリを少し犠牲にしてスループットを得ます。生のFP16がまだわずかに勝ることのできる唯一の場面です。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">まとめ<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ベクトルインデックス圧縮の一般的な話は「再現率かレイテンシを犠牲にしてメモリを減らす——どれか2つを選べ」というものです。SVS LeanVecはテストしたほとんどのワークロードでその前提を大きく変えます。95%再現率でHNSW SQ8を上回り、量子化HNSWのスループットが急落するより高い再現率に進むほどさらに差を広げます。また、HNSW FP16よりも高速で、メモリフットプリントは低コスト側の端に近く、これはどれだけ遠くまで、どれだけ手頃に拡張できるかを左右します。</p>
<p>現在HNSWを運用している場合（量子化しているかどうかにかかわらず）、再現率が重要であれば、SVS LeanVecを自分のデータで比較テストする価値があります。<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamanaドキュメント</a>を手に取って始め、<a href="https://milvus.io/community">Milvusコミュニティ</a>で結果を教えてください——皆さんが投げかけるすべてのベンチマークを読んでいます。</p>
<h2 id="Acknowledgements" class="common-anchor-header">謝辞<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>インテルSVSライブラリをMilvusに統合するために協力してくださったインテルとZillizのすべての方々に感謝いたします。インテルからはAndreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev、Yue Jiao、ZillizからはLi Liu、Alexandr Guzhva、そしてKnowhereとMilvusでSVSの統合と検証を行ったKnowhereチームとMilvusチーム全体に感謝します。</p>
