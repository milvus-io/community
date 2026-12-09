---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'MilvusにおけるSVS: リコール・メモリ・スピードのトレードオフを再形成する'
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
  SVS VamanaのLeanVec圧縮は、95%のリコール率においてQPSとレイテンシでHNSW SQ8を上回り、HNSW
  SQ8が性能を維持できない98%および99%のリコール率でも性能を伸ばし続け、HNSW
  FP16よりも高速にそのリコール率に到達します。しかも、メモリフットプリントが小さいため、スケール時のコストを抑えることができます。
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>あらゆる本番環境のベクトルインデックスは、検索時に同じトレードオフを強制します。<strong>高い再現率、小さなメモリフットプリント、高速なクエリ</strong> — この3つを同時に満たせることはほとんどありません。再現率を上げると、通常はその代償をメモリ（圧縮をやめる）またはレイテンシ（検索ウィンドウを広げてスループットが崩壊するまで）で支払うことになります。そしてこれは検索時だけの話ではありません。インデックスの構築自体もコストであり、特にグラフインデックスでは顕著です。Milvusの<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">コスト最適化ガイド</a>はこのトレードオフを明確に示しています。コスト重視のワークロードには、<code translate="no">IVF_SQ8</code>が約4倍のメモリ削減になるとして推奨され、HNSWは「コストよりもレイテンシが重要になる場合にのみ手を伸ばす、メモリを大量に消費する選択肢」として挙げられています。</p>
<p>しかし、多くの本番環境ワークロードはHNSWクラスの速度と再現率を<em>実際に</em>必要としています。RAGパイプライン、エージェント型検索、レコメンデーションシステムはすべて、top-kから欠落するものに敏感であり、量子化されたHNSWが快適に提供する約95%の再現率を超えて押し上げたいとますます考えるようになっています。HNSWのメモリコストを和らげる一般的な方法はスカラー量子化です。それは<a href="https://github.com/facebookresearch/faiss">Faiss</a>をバックエンドに持つ<code translate="no">HNSW_SQ</code>で、<code translate="no">SQ8</code>が各次元を8ビットに量子化し、フル精度メモリの数分の一で高速な約95%再現率の検索を実現します。これはほとんどのチームが落ち着く実用的な高性能ベースラインであり、95%を超える再現率が必要になった瞬間に崩れ始めるものです。</p>
<p><strong>SVS Vamana</strong>は、Intelの<a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search（SVS）</a>ライブラリを基盤とするMilvusの新しいインデックスで、この計算を変えます。<strong>LeanVec</strong>圧縮を有効にすると（これを<strong>SVS LeanVec</strong>と呼びます）、その再現率-QPS曲線は、動作範囲全体を通じてHNSW SQ8とHNSW FP16の両方の上に位置します。任意の再現率においてスループットが高くレイテンシが低く、再現率を高めるほどリードは広がり、しかもFP16のメモリコストを大きく下回ります。これは、ほとんどのチームが固定とみなしている再現率・メモリ・パフォーマンスのトレードオフを<strong>大きく変える</strong>ものです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M、k=10：SVS LeanVecは再現率全体にわたってスループット（左、高いほど良い）とレイテンシ（右、低いほど良い）でリードします。</em></p>
<p>この記事では、SVS VamanaとLeanVecが実際に何を行うのか、メモリがなぜ請求額を左右する軸なのかを説明し、さらに本番環境で重要となるメトリクスを4つのデータセットにわたって示します。<strong>1秒あたりのクエリ数、P99レイテンシ、ロード時間、メモリフットプリント、そしてそれらを結び付ける、ギガバイトあたりのスループットです。</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">なぜこのトレードオフは実際にはコスト問題なのか<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>再現率、メモリ、速度</strong>が絡み合うのは、結局コストに行き着くからです。インメモリのベクトルインデックスでは、メモリが請求額の大部分を占めます。同じ<a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">コスト最適化ガイド</a>によると、支出の<strong>85〜90%</strong>はそこにかかります。ベクトルとそのグラフをRAMに常駐させることが検索を高速化するからです。つまり、レバーはシンプルです：</p>
<ul>
<li><strong>圧縮を強化する</strong> → 安くなるが、検索を広げない限り再現率は低下する。</li>
<li><strong>検索を広げる</strong> → 再現率は回復するが、レイテンシとクエリあたりのコストが上昇する。</li>
<li><strong>フル精度で保存する</strong> → 再現率は簡単だが、メモリと請求額が膨張する。</li>
</ul>
<p>95%の再現率では、HNSW SQ8でその罠から逃れられます。95%を超えると、量子化HNSWはフル精度の保存か非現実的なほど広い検索へと押し戻されます。SVS LeanVecは、<em>探索対象</em>を非常に強力に圧縮する一方で、<em>再ランク付けに使うもの</em>を精度を回復できる程度に忠実に保ちます。しかも全体を通して量子化ベクトルのみを使用し、フル精度のコピーは決して作りません。その仕組みは次のとおりです。</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">SVS Vamanaとは何か？<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamanaは<a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamanaグラフ</strong></a>を基盤としています。これは<a href="https://milvus.io/docs/diskann.md">DiskANN</a>の背後にあるものと同じインメモリ近傍グラフで、近傍から近傍への這うような探索ではなく、少数の長距離ホップでクエリに向かって「ジャンプ」するように枝刈りされています。それだけでも堅牢なグラフインデックスです。メモリ制約のある本番環境でこれを魅力的にしているのは、その上に重ねられた圧縮、すなわち<strong>LeanVec</strong>です。</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec：次元削減<em>と</em>量子化を同時に</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a>はベクトルを一度に2つの方法で圧縮します：</p>
<ul>
<li><strong>次元削減。</strong>各ベクトルは、元の次元の一部（半分、4分の1、6分の1など、構成に応じて）まで線形射影されます。Vamanaグラフはこの縮小された<strong>プライマリ</strong>表現に基づいて構築・探索されるため、トラバーサル中の距離計算のほとんどがはるかに小さな空間で行われます。</li>
<li><strong>量子化。</strong>縮小されたプライマリベクトルとフル次元の<strong>セカンダリ</strong>コピーの両方が、<a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>（局所適応ベクトル量子化）で圧縮されます。トラバーサルで主要な処理を担うプライマリ構造では通常、次元あたり<strong>4ビット</strong>、最終候補の再ランク付けと次元削減による精度低下の回復に使われるセカンダリ構造では次元あたり<strong>8ビット</strong>です。セカンダリコピーは<em>フル次元ではあるが量子化されたまま</em>であることに注意してください。LeanVecはfloat32のフル精度コピーを決して保持しません。次元あたり8ビットのセカンダリは、元のfloat32埋め込みよりもすでに約4倍小さいです。それは、大幅に圧縮されたプライマリと比較してのみ「高忠実度」であり、フル精度ではありません。</li>
</ul>
<p>ここが重要な直感であり、以下のすべての数値の背後にあるメカニズムです。SQ8はすべての次元を8ビットに縮めますが、それでも<em>毎ホップ</em>で<em>フル次元</em>ベクトルを探索します。LeanVecは毎ホップで<em>はるかに小さく低次元な</em>ベクトルを探索し、生き残った少数の候補セットをフル次元（ただし8ビットのまま）のセカンダリコピーに対して再ランク付けします。ホットパスでメモリを通過するデータが少なく、再ランク付けのパスでさえフル精度ベクトルには一切触れません。これにより、高速で、小さく、<em>そして</em>再現率曲線の高い位置を同時に実現しているのです。</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Milvusで試す<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>それがメカニズムです。では、どう使うかを見ていきましょう。インデックスの作成は、他のMilvusインデックスと同じように行えます：</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>検索時には、<code translate="no">search_window_size</code>が再現率とレイテンシのトレードオフを制御します。これはHNSWにおける<code translate="no">ef</code>とまったく同じです。さらに、<code translate="no">search_buffer_capacity</code>は<code translate="no">search_window_size</code>以上でなければなりません。</p>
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
<p>完全なパラメータリファレンスについては、<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamanaインデックスドキュメント</a>を参照してください。グラフ構築のチューニング、OOD、その他のストレージ種類（圧縮なしのSVS Vamana用のFP32、FP16、SQ8、次元削減なしのLVQ量子化用のLVQ4x0/LVQ4x4/LVQ4x8）が含まれます。</p>
<p><strong>SVSの有効化。</strong>SVSサポートはデフォルトのMilvusイメージでは有効になっていないため、試すにはソースから<code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code>でMilvusをビルドしてください。</p>
<p><strong>ストレージ種類の選択。</strong><code translate="no">LeanVec4x8</code>は優れたデフォルトです。次元削減に4ビット/8ビットのLVQを組み合わせたもので、今回のベンチマークで使用した構成でもあります。そこから以下のように選べます：</p>
<ul>
<li><strong>より高い再現率 / 忠実度</strong>（多少のメモリコストあり）が必要ですか？次元削減<em>なし</em>のLVQ（<code translate="no">LVQ4x8</code>）、またはLeanVec次元を上げます（ファクトリ文字列の<code translate="no">_N</code>サフィックス）。</li>
<li><strong>より小さなフットプリント</strong>（多少の再現率コストあり）が必要ですか？さらにアグレッシブにします。LeanVec次元を下げる、セカンダリを4ビットにする（<code translate="no">LeanVec4x4</code>）、セカンダリなしの4ビットLVQにする（<code translate="no">LVQ4x0</code>）などです。</li>
<li><strong>Intel以外の環境ですか？</strong><code translate="no">FP16</code>または<code translate="no">SQ8</code>を使用してください。</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">セットアップ<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS LeanVec（<code translate="no">LeanVec4x8</code>ストレージ、つまり4ビットのプライマリと8ビットのセカンダリ、OODありとなしの両方で、複数の検索ウィンドウサイズ）を、MilvusのFaissベースの<code translate="no">HNSW_SQ</code>インデックス（<code translate="no">FP16</code>と<code translate="no">SQ8</code>の両方のスカラー量子化ストレージモード）と、4つのデータセット/スケールの組み合わせでベンチマークしました：</p><table>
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
<p>各データセットに対して、すべてのインデックスの検索パラメータを、再現率の範囲にわたってスイープし、完全な再現率-QPS曲線を、<strong>k=10とk=100</strong>の両方で描きました。計測対象は、<strong>インデックスのロード時間</strong>、<strong>1秒あたりのクエリ数（QPS）</strong>、<strong>P99レイテンシ</strong>で、クライアントスレッド100の固定並行度で行いました。</p>
<p>ここでは、重装備のベースラインとして、非圧縮の32ビットFP32ではなく、HNSWの<strong>16ビットFP16</strong>モードを使用します。FP32はベクトルあたりのバイト数が2倍（≈2× FP16のメモリ）になり、検索スループットの利点はなく、再現率もほぼ同一です。そのため、FP16の方が比較対象としてより強力でコスト競争力のあるHNSWです。SVSのメモリ上の優位性は、単純なFP32 HNSWと比較するとさらに大きくなります。</p>
<p><strong>セットアップの詳細。</strong> SVSのビルドでは、Vamanaグラフの最大次数64（構築ウィンドウ200）、LeanVec次元256（Cohere、OpenAI）/ 512（Bioasq）を使用しました。HNSWはM=32（基本層では最大<code translate="no">2M = 64</code>近傍）とefConstruction=200を使用しました。つまり、最大次数64のSVSの単層Vamanaグラフは、HNSWの基本層の接続性に相当します。すべてのインデックスは<strong>COSINE</strong>メトリックを使用しました。すべてを<a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>で実行しました。MilvusはAWS <code translate="no">r8id.4xlarge</code>サーバー（16 vCPU、Intel Xeon 6、128 GiB RAM、950 GB NVMe SSD）上で、<code translate="no">c8i.4xlarge</code>クライアント（16 vCPU、Intel Xeon 6）で駆動しました。Milvus 3.0（プレリリース、コミット<code translate="no">67c0a23f5a</code>）。</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">完全な再現率–QPSの全体像<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>冒頭の図はCohereのものです。同じ傾向は4つすべてのデータセットと再現率の全範囲にわたって当てはまります。以下の表と図はk=10での結果です。k=100も評価しましたが、同じ傾向を示しています。つまり、再現率の範囲全体でSVS LeanVecが最上位です。SVSの数値はOODを有効にしたLeanVecを使用しています。OODは、構築が高速な分布内（ID）バリアントと比較してクエリスループットを向上させます。〜95%再現率ではわずかな差ですが、より高い目標では広がり（クロスモーダルデータではさらに大きくなります）、その代わりに構築時間が追加でかかります（「ロード時間」を参照）。全体の比較はどちらの場合でも成立します。ここでの差はOODを有効にした場合のものです。主流の運用ポイント、つまり約95%再現率から見てみましょう。そこでは、SVS LeanVecが最も安価なHNSW構成であるHNSW SQ8を、<strong>すべてのデータセット</strong>で、QPSとP99レイテンシの<strong>両方</strong>で既に上回っています：</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS向上</strong></th><th><strong>レイテンシ削減</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>すべての再現率はk=10で95%に調整済み。並行度=100。</em></p>
<p><strong>主な結果：</strong></p>
<ul>
<li>同じ95%再現率で、HNSW SQ8と比較して<strong>最大×1.84のQPS向上</strong>と<strong>最大−38%のP99レイテンシ削減</strong>を達成。</li>
<li>その効果が最も大きいのは、高次元かつ大規模なデータセット（Bioasq 1024D、OpenAI 5M）です。これは、完全な次元のベクトルをメモリ上で移動させるコストが最も厳しく、LeanVecの次元削減が最も効果を発揮するまさにその場面です。</li>
<li>SVS LeanVecはここでのすべてのデータセットで<strong>HNSW FP16をも上回りました</strong>。FP16は次元削減を一切行わず、すべての次元を16ビットで格納しているにもかかわらずです。</li>
</ul>
<p>しかし、95%は曲線上の一点にすぎません。そして、<strong>より高い再現率が要求されると、SVSの優位性はさらに拡大します。</strong> 冒頭の図が示すように、SVS LeanVecのスループットは再現率が上がるにつれて緩やかに低下するのに対し、量子化されたHNSW SQ8は急落します。Cohere-1Mの数値がこの差を具体的に示しています：</p>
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
<p>SVSの優位性は、<strong>再現率95%の×1.4から、98%の×1.9、99%の×4.6へと拡大します。</strong> 99%になると、HNSW SQ8のスループットは95%時の約<strong>5分の1</strong>まで落ち込み、P99レイテンシは<strong>4倍以上</strong>に増加します。量子化されたベクトルに必要な検索ウィンドウがそれほど広くなるのです。一方、SVS LeanVecの低下ははるかに小さく抑えられています。</p>
<p>同じ傾向はすべてのデータセットに当てはまり、より大規模で高次元のデータセットではさらに顕著です。<strong>ここで使用した検索設定では、HNSW SQ8は再現率範囲の上限に近づくにつれてスループットが崩壊し</strong>、OpenAI-500K、OpenAI-5M、Bioasqでは最高のターゲットに届かず停滞します。OpenAI-5Mがそれを明確に示しています：</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M（1536D、5M）、k=10：SVS LeanVecは再現率の範囲全体でスループット（左）とレイテンシ（右）をリード。HNSW SQ8は全範囲で見劣りし、HNSW FP16は最も高い再現率でのみ差を縮めます（詳細は後述）。</em></p>
<p>そのため、より高忠実度の代替として<strong>HNSW FP16</strong>が残ります。しかし、FP16はHNSWの完全な16ビット/次元のメモリコストを伴い、SVSはそこでも互角かそれ以上です：</p>
<ul>
<li><strong>Cohere 1M、99%：</strong> SVS LeanVecは7,252 QPSを維持し、FP16の4,873と比較して<strong>49%のQPSリードと28%低いP99レイテンシ</strong>を達成。</li>
<li><strong>OpenAI 500K、99%：</strong> SVS LeanVec 4,523 QPS / 35.95 ms P99 対 FP16 3,868 QPS / 42.14 ms — 両方で上回る。</li>
<li><strong>OpenAI 5M、99%：</strong> FP16が勝る唯一のケース（1,186 QPS / 114.28 ms 対 1,011 QPS / 131.44 ms）。ここで使用した大胆な6倍の次元削減は、この規模では広い検索ウィンドウを必要とします。SVS LeanVecはまさにこのためにLeanVec次元を公開しています。より緩やかな削減（÷6ではなく÷3や÷4）は、削減したメモリの一部を速度に戻すトレードオフであり、ここで最初に調整すべきノブです。</li>
</ul>
<p>この1つの例外は意図的に取り上げています。OpenAI-5Mの範囲の最上位では、FP16がわずかに先行しますが、これは調整可能なLeanVec次元のノブの問題であり、根本的な限界ではありません。他のすべての場面、再現率の全範囲にわたって、<strong>SVS LeanVecの曲線は最上位を維持しています。</strong></p>
<p><strong>Bioasqは単純に難しいデータセットです：</strong> ここで使用したグラフの最大次数では、HNSW FP16でさえ、どのインデックスも再現率0.99に達しません。しかし、サポートされる範囲全体では、SVS LeanVecは依然としてスループットでリードし、HNSW SQ8より高い再現率を達成します。</p>
<p>これらの数値は、SVS LeanVecスタック全体のエンドツーエンドの結果です。Vamanaグラフ、LeanVec次元削減、LVQ量子化による組み込みリファインメントを、x86向けにチューニングされた実装で構成しています。各要素がどれだけ貢献しているかを切り分けようとしたものではありません。実際に重要なのは複合的な効果であり、これらの数値はそれを反映しています。</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCOの全体像：メモリと1GiBあたりのスループット<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>速度は全体の半分にすぎません。もう半分は、その速度をオンラインに保つためのコストです。冒頭で述べたように、コストの大部分はメモリです。ベクトルあたりのおおよその占有量は簡単に見積もれます（次元<em>d</em>の場合）：HNSW FP16はおよそ2·<em>d</em>バイト、HNSW SQ8はおよそ<em>d</em>バイト、<code translate="no">LeanVec4x8</code>はおよそ<em>d</em>/4 + <em>d</em>バイトです。つまり、SVSはFP16を大きく下回り、SQ8に近い水準になるはずです。さらに、各グラフインデックスはノードごとの近傍リスト（≈出力次数×4バイト/ノード — Vamanaの次数、HNSWでは2·M）を格納します。これは次元に依存しないコストで、低い<em>d</em>では重要ですが、高次元で控えめなMの場合には影響が薄れます。</p>
<p>実際に計測したのは次のものです：クエリ提供中のロード済みインデックスの<strong>常駐メモリ</strong> — これはMilvusでのランニングコストを決める数値です。各QueryNodeがRAMに保持する量であり、ノードあたりに何ベクトル入るかを決定し、ロードするレプリカごとにそのコストが掛け算されるからです。</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（LeanVec4x8）</strong></th><th><strong>SVS対FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>QueryNode上でロードされクエリを提供しているベクトルインデックスの常駐メモリ（Milvusが報告する</em> <code translate="no">_vector_index_</code> <em>メトリック）。ベンチマークホスト上で測定。SVS設定：</em> <code translate="no">_LeanVec4x8_</code><em>、LeanVec次元=256（Cohere / OpenAI）、512（Bioasq）。</em></p>
<p>一時的な注意点：インデックスをQueryNodeにロードするとき、セグメントがメモリに読み込まれる間は、常駐フットプリントよりも一時的に多くのメモリが必要です。しかし、そのオーバーヘッドは3つのインデックスすべてでほぼ比例しているため、順位は変わりません。SVS LeanVecのロード中のピークは、HNSW FP16をはるかに下回り、定常状態のフットプリント上の優位性と一致します。</p>
<p>すべてのデータセットにおいて、<strong>SVS LeanVecの提供時フットプリントはHNSW FP16の57〜68%</strong>です。しかも、すべての再現率レベルでFP16と同等かそれ以上のスループットを達成し、最も安価なHNSW SQ8と同じ低メモリ帯域（その約10〜20%以内）に位置します。これがまさに要点です。FP16クラス以上の速度を、SQ8に近いメモリで実現します。</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">1GiBあたりのスループット：速度とコストの交点<button data-href="#Throughput-per-GiB-where-speed-and-cost-meet" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>そのフットプリントが実際にどれだけの価値を生むかは、スループットをフットプリントで割ると最も明確になります：<strong>インデックス1GiBあたりの1秒間のクエリ数</strong>。つまり、RAM 1GiBごとに得られるスループットです。高いほど安価です。以下は、メモリと速度のストーリーが複合する99%再現率での結果です：</p>
<table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16（QPS/GiB）</strong></th><th><strong>HNSW SQ8（QPS/GiB）</strong></th><th><strong>SVS LeanVec（QPS/GiB）</strong></th><th><strong>SVS対FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>99%未満で失速</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>99%未満で失速</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB =（99%再現率でのQPS、並行度100）÷（常駐インデックスメモリ（GiB））。Bioasqはここでは省略 — このデータセットで99%再現率に到達するインデックスはありません（前述の注を参照）。SQ8は両方のOpenAIデータセットで99%未満で失速します。</em></p>
<p><strong>SVS LeanVecは、99%再現率において、HNSW FP16の1.5〜2.3倍の1秒あたりクエリ数（GiBあたり）を実現します。</strong> この指標がSVSに有利なのは、計算上の話ではなく、SVSがここで唯一、高再現率で<em>高速</em>（分子）かつ<em>小型</em>（分母）を同時に満たすインデックスだからです。FP16は高速ですがメモリを多く消費し、SQ8は小型ですがほとんどのデータセットで99%に到達できません。最も明確な例はOpenAI-5Mです。FP16の方が生のQPSはわずかに<em>高い</em>（1,186対1,011）にもかかわらず、SVSは9.0 GiB（FP16は15.6 GiB）で実現するため、GiBあたりのスループットは約1.5倍になります。</p>
<h2 id="Load-Time" class="common-anchor-header">ロード時間<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>もう1つの実用的な側面：<strong>ビルド時間とロード時間です。</strong> LeanVecはより小さく圧縮された構造をビルドするため、SVS LeanVecはHNSWよりも速くロードされます。さらに、オプションのOODモードを使用すると、ビルド速度の一部をクエリ性能の向上と引き換えにできます。そのため、両方の設定で測定しました。クエリスループットがそれほど重要でない場合に、OODモードを無効にしてビルド性能を加速する方法の詳細は、<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamanaドキュメント</a>を参照してください。</p><table>
<thead>
<tr><th><strong>データセット</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec（OODなし）</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>合計ビルド／ロード時間。×値はHNSW FP16を基準とした比率です。この記事の他の場所でのクエリ結果はOODビルドを使用しています。</em></p>
<p>明確なパターンが2つあります：</p>
<ul>
<li><strong>OODオフの場合、SVS LeanVecはテストしたすべてのデータセットでHNSWより22～39%高速にロードされます</strong> — これは、より小型で低次元、より積極的に量子化された構造を構築することによる直接的な利点です。</li>
<li><strong>OODオンの場合、結果はさまざまです</strong> — HNSWとほぼ同等（OpenAI-5M）から、Bioasqではそれを大きく上回ります（HNSW FP16のビルド時間の約1.9倍）。OODは、クエリを高速化するための表現を改善するためにビルド時間の作業を追加します。これは実際のトレードオフです。</li>
</ul>
<p>結論として、2つのLeanVecビルドの選択になります。<strong>LeanVec IDはHNSWよりもはるかに高速にビルドでき、主流である（約95%の）リコールにおいてOODに近いクエリスループットを実現します</strong>。一方、<strong>OODはより多くのビルド時間を費やして、クエリでさらに差を広げます。特に最高のリコール目標においてその傾向が強まります。</strong> ビルド時間が重要である場合やリコール目標が中程度の場合はIDを選び、高いリコールで最大のクエリスループットを求める場合はOODを選びましょう。</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">実際にどのインデックスを使うべきか？<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>あなたの状況</strong></th><th><strong>こちらを使用</strong></th><th><strong>理由</strong></th></tr>
</thead>
<tbody>
<tr><td>約95%のリコールで十分、メモリ予算が最も厳しい</td><td>SVS LeanVec <em>または</em> HNSW SQ8</td><td>どちらもコストが低いです。SVSは同じリコールでより高いQPSと低いレイテンシを提供し、後でアーキテクチャを変更せずにリコールを上げる余地を残します。</td></tr>
<tr><td>98～99%のリコールが必要</td><td>SVS LeanVec</td><td>HNSW SQ8はスループットが大幅に低下するか、そもそも目標に調整できません。SVSは高速を保ったまま目標に到達します。</td></tr>
<tr><td>現在、高いリコールのためにHNSW FP16を使用している</td><td>SVS LeanVec</td><td>メモリのわずかな割合でFP16のQPS／レイテンシに匹敵するか、それを上回ります。私たちのデータの中で最も明確なTCOメリットです。</td></tr>
<tr><td>クロスモーダル／分布がシフトしたクエリ</td><td>SVS LeanVec（OOD、デフォルト）</td><td>OODのベース／クエリ用の別々の射影は、クエリとインデックス化されたベクトルが異なる分布に従う場合に最も役立ちます。</td></tr>
<tr><td>最速のビルド、または約95%のリコール</td><td>OODオフのSVS LeanVec（ID）</td><td>デフォルトより高速にビルドでき、主流のリコールでOODに近いクエリ性能を発揮します。</td></tr>
<tr><td>非常に大規模（数百万規模、高次元）での非常に高いリコール</td><td>SVS LeanVec（LeanVecの次元を調整）</td><td>より緩やかな次元削減は、メモリを少し犠牲にしてスループットを得ます。生のFP16が依然として優位に立てる唯一の領域です。</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">まとめ<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ベクトルインデックス圧縮に関する通説は、「リコールかレイテンシのどちらかを犠牲にしてメモリを減らす——どれを選ぶかは2つまで」というものです。SVS LeanVecは、テストしたほとんどのワークロードでその通説を大きく変えます。95%のリコールでHNSW SQ8を上回り、より高いリコールへ進むにつれてさらに差を広げます。そこでは量子化されたHNSWのスループットが急落します。また、メモリ使用量が低コスト側に近いまま、HNSW FP16よりも高速であり、これがどれだけ遠くまで、そしてどれだけ手頃な価格で拡張できるかを左右します。</p>
<p>現在HNSWを運用している場合（量子化の有無を問わず）、リコールが重要なら、SVS LeanVecを自身のデータで並行テストする価値があります。開始するには<a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamanaドキュメント</a>を入手してください。そして、<a href="https://milvus.io/community">Milvusコミュニティ</a>で結果をお知らせください。皆さんが送ってくるすべてのベンチマークを私たちは読んでいます。</p>
<h2 id="Acknowledgements" class="common-anchor-header">謝辞<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Intel SVSライブラリをMilvusにもたらすために協力してくれたIntelとZillizのすべての人々に感謝します。Intel側では、Andreas Huber、Dmitry Razdoburdin、Ethan Glaser、Igor Konopko、Rafik Saliev、Yue Jiaoが含まれます。Zilliz側では、Li Liu、Alexandr Guzhva、およびKnowhereとMilvusでSVSの統合と検証を行ったKnowhere／Milvusチーム全体に感謝します。</p>
