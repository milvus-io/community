---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Milvus における HNSW インデックスの選び方
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Milvus
  HNSW、SQ、PQ、およびPRQのベンチマークを比較して、リコール、レイテンシー、スループット、メモリ、およびリファインメントコストのバランスを取る。
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvusは、グラフベースのベクトル検索向けにHNSW、HNSW_SQ、HNSW_PQ、HNSW_PRQを提供しています。4つの方式はすべて階層グラフを使って近傍ベクトルを探索しますが、ベクトルの格納方法と比較方法が異なります。この違いは、再現率、クエリ性能、メモリ使用量、インデックス構築コストに影響します。</p>
<p>これらの選択肢の判断は、まず検索段階が何を提供する必要があるかに基づきます。アプリケーションに直接結果を返すインデックスと、後段のリランカー用に大きな候補セットを生成するインデックスとでは、要件が異なります。メモリ制限やインデックスを再構築する頻度も選択に影響します。オプションのリファインメントも考慮すべき点です。圧縮インデックスは、より高精度な表現を使って候補を再ランク付けできるため、追加コストと引き換えに再現率を向上させられます。</p>
<p>これらの選択肢を比較するため、<strong>VectorDBBench Cohere 1M</strong>データセットを使用して、<strong>Milvus 2.6.17</strong>で4種類すべてのインデックスタイプをベンチマークしました。再現率、スループット、レイテンシ、メモリ、構築コストを測定し、量子化精度、検索幅、リファインメントを変化させました。その結果は、テストした各構成がどのような場合に有効か、再現率が不足した場合にどの調整が価値があるかを示しています。</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">4つのHNSWインデックスタイプの違い<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSWはベクトルを階層的な近傍グラフに編成します。検索はまばらな上位層から始まり、有望な領域へ移動し、最下層で候補を展開します。MilvusのHNSWバリアントはこの検索フレームワークを共有しています。主な違いは、グラフ構築と距離計算に使用されるベクトル表現です。</p>
<table>
<thead>
<tr><th><strong>インデックス</strong></th><th><strong>ベクトル表現</strong></th><th><strong>評価のタイミング</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>全精度FP32ベクトル</td><td>ベクトル量子化なしの基準を確立する。</td></tr>
<tr><td>HNSW_SQ</td><td>各次元のビット数削減</td><td>ベクトルメモリを削減し、ビット幅ごとの再現率の低下を比較する。</td></tr>
<tr><td>HNSW_PQ</td><td>次元グループのコードブックインデックス</td><td>設定可能なコード長で、より強い圧縮を評価する。</td></tr>
<tr><td>HNSW_PRQ</td><td>PQ近似に残差コードを追加</td><td>PQ近似で失われる情報が大きすぎる場合に、追加の符号化段階を評価する。</td></tr>
</tbody>
</table>
<p>これらは評価の出発点です。各量子化インデックスタイプ内でも、符号化パラメータとオプションのリファインメント設定によって、結果は大幅に変わります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>図1. MilvusのHNSWインデックスバリアントは、異なるベクトル表現を使用しながら同じグラフ検索フレームワークを共有しています。オプションのリファインメントは量子化バリアントに適用されます。それらのグラフ接続はFP32 HNSWと一致する必要はありません。</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSWは完全なベクトル表現を保持<button data-href="#HNSW-keeps-the-full-vector-representation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>標準のHNSW構成はFP32ベクトルを使用し、ベクトル量子化は行いません。これは、圧縮によって何が変わるのか（再現率の差、クエリ性能、メモリ使用量、構築時間）を測定するための基準となります。</p>
<p>全精度ベクトルでもHNSW検索が正確になるわけではありません。どの候補が見つかるかは依然としてグラフ探索によって決まります。したがって、FP32の基準を確立するには、量子化されていないインデックスがすべての真の最近傍を返すと想定するのではなく、グラフ探索のチューニングも含める必要があります。</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQは次元ごとに精度を削減<button data-href="#HNSWSQ-reduces-precision-dimension-by-dimension" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>スカラ量子化（SQ）</strong>は、各次元をより少ないビット数で表現します。SQ8とSQ6はそれぞれ1次元あたり8ビットと6ビットを使用し、各次元ごとに範囲を個別に推定します。個々の値の精度を下げる一方で、ベクトルの次元構造は維持します。</p>
<p>SQ4Uは、Milvus 2.6.8以降で利用可能で、共有のグローバルレンジを持つ4ビットの符号なし値を使用します。この共有レンジにより、正規化されたベクトルや、次元間で値の分布が類似したデータセットに適しています。表現を小さくするとスペースを節約できますが、再現率とスループットへの影響は測定が必要です。ビット幅を下げても、必ずしも有用なパフォーマンス向上を保証するわけではありません。</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQは次元グループを圧縮<button data-href="#HNSWPQ-compresses-groups-of-dimensions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>積量子化（PQ）</strong>は、ベクトルをm個のサブベクトルに分割し、学習されたコードブックへのインデックスでそれぞれを表現します。パラメータnbitsは、各コードブックインデックスに使用するビット数を決定します。mとnbitsを組み合わせることで、コード長と近似の予算を制御します。</p>
<p>768次元のベクトルの場合、m=96ではサブベクトルあたり8次元になります。nbits=8の場合、各コードブックインデックスは1バイトを占め、ベクトルあたり96バイトのコードになります。これは同じテストの768バイトのSQ8表現よりもはるかに小さいですが、圧縮予算も異なります。両者を比較するには、インデックスサイズだけでなく、結果として得られる再現率も考慮する必要があります。</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQは残った近似誤差も符号化する<button data-href="#HNSWPRQ-also-encodes-the-remaining-approximation-error" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>積残差量子化（PRQ）</strong>は、追加の段階を使用して、以前の近似によって残された誤差を符号化します。最初のPQ近似の後、別の段階がその残差を符号化します。段階を増やすと追加情報が保持されますが、符号化、トレーニング、検索の負荷も増えます。</p>
<p>PRQ構成はm=96、nbits=8、nrq=2を使用し、2段階の量子化でベクトルあたり192バイトのコードになります。したがって、96バイトのPQ構成との比較は、残差符号化とより大きなコード予算の両方の影響を測定することになります。同じ圧縮率での比較ではありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>図2. SQは個々の次元を量子化し、PQは次元グループを符号化し、PRQは残差誤差を符号化する段階を追加します。理論上のコード長には、グラフ、コードブック、メタデータ、リファインメントのオーバーヘッドは含まれていません。</p>
<p>このベンチマークで使用した各表現の理論上のペイロードサイズは次のとおりです。</p>
<table>
<thead>
<tr><th><strong>インデックス</strong></th><th><strong>テストした表現</strong></th><th><strong>ベクトルあたりのバイト数</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>PQの場合、コード長はm×nbits/8バイトです。PRQはこの予算にnrqを掛けます。これらのペイロードサイズには、HNSWグラフ、コードブック、メタデータ、オプションのリファインメントデータは含まれません。実際のインデックスファイルとランタイムメモリはこれより大きくなります。</p>
<p>ベクトル表現はグラフ自体にも影響を与える可能性があります。量子化誤差により、構築時の近傍選択や検索時の候補順序が変わる可能性があるため、同じグラフパラメータを使用しても、インデックスタイプ間で同一の接続が保証されるわけではありません。</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">選択肢におけるリファインメントの位置づけ<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>量子化は、候補を探索してランク付けするために使用される距離に影響します。<strong>リファインメント</strong>は、量子化インデックスに最終ランク付け用の別の表現を提供します。ベースインデックスが候補を取得し、Milvusがrefine_typeを使用して距離を再計算し、再ランク付け後に最良のTopK結果を返します。</p>
<p>この区別はインデックスを選択する際に重要です。ベースの符号化はメモリ予算に収まるほど小さいかもしれませんが、リファインメント用に保持する表現によって、構成全体がはるかに大きくなる可能性があります。</p>
<table>
<thead>
<tr><th><strong>パラメータ</strong></th><th><strong>設定タイミング</strong></th><th><strong>目的</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>インデックス構築時</td><td>リファインメントを有効にし、リファインメントデータを保持する。</td></tr>
<tr><td>refine_type</td><td>インデックス構築時</td><td>再ランク付けに使用する表現を選択する。</td></tr>
<tr><td>ef</td><td>検索時</td><td>グラフ検索の幅を制御する。</td></tr>
<tr><td>refine_k</td><td>検索時</td><td>リファインメント用にTopK×refine_kの候補数を要求する。</td></tr>
</tbody>
</table>
<p>HNSW_SQの場合、リファインメント表現はベースのsq_typeより高精度でなければなりません。たとえば、SQ6はSQ8またはFP32リファインメントを使用できます。SQ8はBF16、FP16、FP32を使用できます。FP32は全精度の再ランク付けを提供しますが、SQ8リファインメントは依然として表現誤差を導入します。</p>
<p>refine_kはTopKに対する候補数を設定します。TopK=100、refine_k=4の場合、ベース検索は最大400件の候補を要求され、それらを再ランク付けして100件の結果を返します。候補セットが大きいほど、リファインメントは初期の上位100件より下にランク付けされた真の近傍を回復する機会が増えます。一方で、取得、距離計算、メモリアクセスのコストも増えます。候補セットに含まれない近傍は、リランカーが利用できません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>図3. 量子化HNSW検索と高精度リファインメントの概念的なワークフロー。ベース検索はTopK×refine_kの候補を要求し、refine_typeを使用して再ランク付けし、TopK結果を返します。</p>
<p>efとrefine_kはこのプロセスの異なる部分に対応します。efを増やすとグラフ検索が広がり、refine_kを増やすとベースインデックスがより多くの再ランク付け候補を要求します。拡大された候補セットを見つけるコストも含めて、それらの影響をまとめて測定する必要があります。</p>
<p>保持されるリファインメント表現は、インデックスストレージとランタイムメモリのコストを追加します。FP32リファインメントは全精度ベクトルへのアクセスを必要としますが、それらの物理メモリ上への常駐は、メモリマッピング、ページキャッシュ、ロード動作、アクセスパターンによって異なります。</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">ベンチマークの内容<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>4種類すべてのインデックスタイプで選択した構成を比較するため、同じデータセットとグラフ構築パラメータを使用しました。テストでは、ベースインデックスと、リファインメントによって再現率を回復するコストの両方を調べました。</p>
<table>
<thead>
<tr><th><strong>項目</strong></th><th><strong>設定</strong></th></tr>
</thead>
<tbody>
<tr><td>サーバーとクライアント</td><td>Milvus milvusdb/milvus:v2.6.17、Docker Standalone。PyMilvus 2.6.15。クライアントとサーバーは同一マシン上</td></tr>
<tr><td>ハードウェア</td><td>KVM仮想マシン。Intel Xeon Gold 6226R @ 2.90 GHz。16 vCPU。64 GB RAM。NUMAノード1基。AVX2およびAVX-512サポート</td></tr>
<tr><td>システムとストレージ</td><td>Ubuntu 20.04.6 LTS。Linux 5.15.0-139-generic。QEMU仮想ブロックデバイス。ext4。Docker 26.1.3。CPU、メモリ、cpusetの追加制限なし</td></tr>
<tr><td>データセット</td><td>VectorDBBench Cohere 1M。100万件の格納ベクトル。1,000件のクエリベクトル。768次元</td></tr>
<tr><td>検索</td><td>COSINE。TopK=100。ef=128/256/512。リファインメント有効時はrefine_k=1/2/4/8</td></tr>
<tr><td>インデックス構成</td><td>M=16、efConstruction=200。SQ8、SQ6、SQ4U。PQ: m=96、nbits=8。PRQ: 同じパラメータにnrq=2を追加</td></tr>
</tbody>
</table>
<p>Mはグラフの接続性を制御し、efConstructionは構築時の候補の広がりを制御します。各表現ごとにグラフを個別に最適化するのではなく、M=16、efConstruction=200に固定しました。</p>
<p>各クエリの<strong>Recall@100</strong>は、返されたベクトルIDのうちCOSINEの正解上位100件にも含まれる割合として計算し、1,000クエリ全体で平均しました。<strong>シリアルレイテンシ</strong>は、これらのクエリを順次実行したときのレイテンシです。<strong>ピークQPS</strong>は、同時実行負荷テストで観測された最大スループットです。対応するP95は、同じ同時実行テストから取得され、シリアルのP95とは別です。</p>
<p>主要な構成は、並行度8、16、32でテストし、それぞれ3回実行しました。主な比較では、通常QPSとレイテンシの中央値を報告しています。パラメータスイープは並行度8と16を使用し、別の測定シリーズとして実施しました。したがって、同じ構成でも主な比較とスイープでは値が異なる場合があります。</p>
<p>リソース測定には、次の定義を使用します。</p>
<ul>
<li><p><strong>メモリ</strong>は、コレクションのロード前後におけるコンテナメモリの増加量で、docker stats --no-streamで測定します。割り当て動作、セグメントメタデータ、ページキャッシュ、メモリマッピングなどの影響が含まれます。厳密なMilvusプロセスのRSSではありません。</p></li>
<li><p><strong>インデックス成果物</strong>は、構築中に生成される追加のインデックスファイルの見積もりで、インスタンスのその他のディスク使用量は除きます。</p></li>
<li><p><strong>構築時間</strong>は、create_indexから構築完了までの時間で、データ取り込みは除きます。</p></li>
</ul>
<p>クライアントとMilvusは1台のVMを共有し、CPUリソースを競合しました。結果にはクロスホストのネットワークレイテンシは含まれません。これらの測定は、この環境内での構成比較を目的としており、別のデプロイメントの規模見積もりに直接使用すべきではありません。</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">インデックス比較が示すもの<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>主な比較では、設定されたef=256を使用しました。リファインメント構成ではFP32とrefine_k=4を使用しました。設定されたefを一致させても、クエリ処理は同等になりません。リファインメントは、ベース検索に大きな候補セットを要求し、その後距離を再計算します。</p>
<p>表では、<strong>+ FP32</strong> または <strong>+ SQ8</strong> がリファインメントの精度を示します。量子化インデックス名のみの場合は、リファインメントが無効であることを意味します。</p>
<table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>Recall@100</strong></th><th><strong>ピークQPS</strong></th><th><strong>同時実行数</strong></th><th><strong>シリアルP95</strong><br><strong>(ms)</strong></th><th><strong>ピーク時P95</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>表1. 設定されたef=256での再現率とクエリパフォーマンス。各ピークQPS値には、それぞれの同時実行数と対応するP95レイテンシがあります。</p>
<table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>メモリ</strong><br><strong>(MB)</strong></th><th><strong>インデックス成果物</strong><br><strong>(MB)</strong></th><th><strong>ビルド時間</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>表2. 同じ構成でのリソース測定。メモリとインデックス成果物は、上記で定義されたとおりに測定された増加量です。</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8は有力な最初の圧縮オプションでした</h3><p>リファインメントなしのSQ8は、再現率をFP32参照値に近い水準に保ちました：0.9761対0.9807、その差は<strong>0.46パーセンテージポイント</strong>です。ピークスループットは793.1 QPS対614.8 QPSで、約1.29倍ですが、ピークは異なる同時実行レベルで発生しました。</p>
<p>ロード後のメモリ増加量は3,217 MBから1,006 MB（<strong>FP32参照値の31.3%</strong>）に減少し、約68.7%の削減となりました。インデックス成果物は3,071 MBから874 MBに減少し、ビルド時間は284.7秒から161.5秒に短縮されました。再現率の差を受け入れられるワークロードにとって、SQ8は評価に適した最初の構成です。</p>
<p>より低いSQビット幅は、バランスをさらに変化させました：</p>
<table>
<thead>
<tr><th><strong>SQタイプ</strong></th><th><strong>Recall@100</strong></th><th><strong>ピークQPS</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>メモリ</strong><br><strong>(MB)</strong></th><th><strong>成果物</strong><br><strong>(MB)</strong></th><th><strong>ビルド</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>表3. ef=256でのリファインメントなしのSQ構成。レイテンシはシリアル実行時の値で、メモリと成果物のサイズはMB単位です。</p>
<p>SQ6はSQ8と比較してさらに178 MBのメモリを節約しましたが、再現率は約2.0パーセンテージポイント低下し、ピークスループットはほぼ変わりませんでした。SQ4Uはより高いスループットとより低いメモリ使用量を実現し、再現率は0.8861でした。低ビット構成はさらなる圧縮を提供しますが、その損失を正当化する品質要件か、それを回復する手段が必要です。</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQとPRQは、より小さなコードに対して異なるトレードオフを選択しました</h3><p>リファインメントなしの場合、テストしたPQ構成は最小のメモリ増加量446 MBで、Recall@100は0.6083でした。PRQのより大きなコード予算は再現率を0.7869に改善し、516 MBを使用しました。この設定では両者ともSQ8より大幅に小さく、テストしたTopKでの再現率ははるかに低くなりました。</p>
<p>ビルドコストがさらに両者を分けました。PQのビルドには363.3秒かかり、PRQには5,378.4秒（約89.6分）かかりました。PRQの追加ステージは一部の情報を回復しましたが、このテストでは構築にコストがかかりました。このコストは、インデックスの再構築が頻繁に必要な場合や、短いデプロイ期間に収める必要がある場合に重要です。</p>
<p>これらの結果は、特定のコード予算について説明しています。PQの再現率に固定の上限があるとか、PRQに固有のビルド時間があるといったことを立証するものではありません。m、nbits、またはnrqを変更すると、比較結果は変わる可能性があります。</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">FP32リファインメントがリソース比較を変えた</h3><p>refine_k=4の場合、SQ8とFP32リファインメントを組み合わせるとRecall@100は0.9881に達しましたが、メモリ増加量は3,975 MBに上昇し、3,217 MBのFP32 HNSW参照値を上回りました。PQは3,422 MBで0.9667に達し、PRQは3,508 MBで0.9869に達しました。</p>
<p>PRQはまた、長いビルド時間とより高いクエリレイテンシを維持しました。リファインメントを使用すると、その動作ポイントでピークQPS 420.4、P95 109.5 msを達成しました。リファインメントにより高い再現率が可能になりましたが、ベースコードのみを比較すると、結果として得られる構成のコストを大幅に過小評価することになります。</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">どの調整が再現率を回復したか<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>基本比較は、1組の検索パラメータでのトレードオフを示しています。以下のスイープでは、構成が必要な再現率を満たさない場合に何を変更すべきかをテストします。</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">グラフ検索の拡大は、テストしたPQエンコーディングよりもSQ8に効果があった</h3><table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>表4. 設定されたefが増加するにつれてのRecall@100。リファインメント構成はFP32とrefine_k=4を使用します。</p>
<p>リファインメント構成は、このスイープのすべてのポイントで再ランキングのために400件の候補を要求しました。設定されたef値だけでは、完全な検索と再ランキングのコストを説明できません。</p>
<p>FP32 HNSWとリファインメントなしのSQ8は、efが増加するにつれて再現率が向上し続けました。<strong>SQ8はリファインメントなしでef=512のときに0.9844に達し</strong>、このワークロードで0.98の再現率を超えるための選択肢の1つとして、より広い検索が挙げられます。</p>
<p>テストしたPQ構成は0.6068から0.6088にしか改善せず、PRQは0.7816から0.7896に改善しました。これらのリファインメントなし構成では、この範囲でのより広い検索はほとんど追加の再現率をもたらしませんでした。この頭打ちは、別のエンコーディング予算またはリファインメントを評価する理由になります。これは、すべての再現率低下の単一の原因を特定するものではありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>図4. 別のパラメータスイープによる、設定されたefに対するピークQPS。リファインメント構成はFP32とrefine_k=4を使用します。</p>
<p>検索範囲を広げると、一般的にスループットが低下しました。efの増加は、結果として得られる再現率の向上がレイテンシとスループットのコストに見合う場合に有効です。</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">リファインメント候補の増加は再現率を改善し、スループットを低下させた</h3><p>FP32リファインメントを有効にし、設定されたef=256で、refine_kを増加させると、以下の再現率結果が得られました：</p>
<table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>表5. FP32リファインメントを使用した場合の、異なるrefine_k値でのRecall@100。</p>
<p>PQは最大の向上を示し、refine_k=1の0.8629からrefine_k=8の0.9848に上昇しました。より多くの候補をFP32リファインメントに渡すことで、このエンコーディングの最終結果が大幅に改善されました。</p>
<p>PRQは0.9704から0.9931に改善しましたが、ピークQPSは560.1から270.9に低下し、シリアルP95は12.3 msから24.5 msに上昇しました。SQ8はrefine_k=1と2の両方で0.9807を記録し、その後8で0.9940に達しました。ピークQPSはスイープ全体で768.6から443.0に低下しました。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>図5. 別のパラメータスイープによる、設定されたef=256でのrefine_kに対するピークQPS。3つの構成すべてがFP32リファインメントを使用しています。</p>
<p>FP32リファインメントはまた、SQビット幅間の再現率の差を縮めました。refine_k=4と8で、それぞれRecall@100は次のようになりました：</p>
<ul>
<li><p><strong>SQ4U：</strong>0.9830および0.9899。</p></li>
<li><p><strong>SQ6：</strong>0.9875および0.9936。</p></li>
<li><p><strong>SQ8：</strong>0.9881および0.9940。</p></li>
</ul>
<p>これらの構成は同様の再現率に近づきましたが、FP32データを保持することは依然としてコストがかかりました。SQ4Uのメモリ増加量は、リファインメントなしの608 MBから、FP32リファインメントを使用した場合の3,564 MBに上昇しました。フル精度のリファインメントデータが含まれると、ベースインデックスの低精度化によるメモリ上の利点は同じように維持されませんでした。</p>
<p>SQパラメータスイープはまた、低ビットのベースエンコーディングがFP32リファインメントを使用してもスループット上の利点を維持できることを示しました。設定されたef=256およびrefine_k=8で、測定された構成は次のとおりです：</p>
<table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>Recall@100</strong></th><th><strong>ピークQPS</strong></th><th><strong>メモリ (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>表6. 設定されたef=256およびrefine_k=8での、FP32リファインメントを使用したSQ構成。QPS値はSQパラメータスイープによるもので、メモリはロード後のコンテナ増加量です。</p>
<p>SQ4Uはスループットの利点を維持しましたが、その0.9899の再現率は厳格な0.99の最低要件を満たしませんでした。これらは近接した再現率のポイントであり、同等の再現率での比較ではありません。FP32リファインメントがメモリ節約の多くを吸収しても、スループットが重要な場合には、低ビットSQは評価する価値があります。</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">リファインメントの精度は、コストを制御するもう1つの方法を提供しました</h3><p>FP32はリファインメント表現の1つの選択肢です。ef=256およびrefine_k=4で、SQ6とSQ4Uに対してSQ8リファインメントもテストしました：</p>
<table>
<thead>
<tr><th><strong>ベース + リファインメント</strong></th><th><strong>Recall@100</strong></th><th><strong>ピークQPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>メモリ</strong><br><strong>(MB)</strong></th><th><strong>成果物</strong><br><strong>(MB)</strong></th><th><strong>ビルド</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>表7. リファインメント精度の比較。P95はシリアル実行時のレイテンシで、メモリと成果物のサイズはMB単位です。</p>
<p>SQ6の場合、リファインメントをFP32からSQ8に切り替えると、メモリ増加量は3,764 MBから<strong>1,555 MB</strong>に削減されましたが、再現率は0.9875から<strong>0.9818</strong>に低下し、その差は0.57パーセンテージポイントです。これらの測定ではピークQPSは同程度でした。この構成は、メモリ節約の大部分を維持しながら、0.98の再現率しきい値を満たしました。</p>
<p>SQ8リファインメントを使用したSQ4Uは1,381 MBを使用し、0.9779の再現率を達成しました。その再現率で十分な場合には有用かもしれませんが、これらの設定では厳格な0.98のしきい値を満たしませんでした。リファインメントの精度と候補数は一緒に選択してください。最高精度の表現は、アプリケーションが必要とし、許容できる範囲を超える可能性があります。</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">これらの実験が立証しないこと</h3><p>このベンチマークは、Cohere 1Mの768次元ベクトル、COSINE、およびTopK=100を対象としています。M、efConstruction、m、nbits、またはnrqのスイープは行わず、BF16およびFP16エンコーディングのテストも行いませんでした。VMにはQEMU仮想ブロックデバイスが公開されていたため、物理ストレージの種類とホストレベルのI/O競合は観測できませんでした。</p><p>また、実験ではスカラーフィルター、ハイブリッド検索、実行中の挿入・削除、コンパクション、クラスターデプロイメント、マルチテナントの競合は対象外としました。ベクトルの分布、次元数、メトリック、TopK値、ハードウェアが異なれば、結果も変わり得ます。この測定結果は、テストする価値のある構成を絞り込むものであり、普遍的に最適なインデックスを決めるものではありません。</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">インデックスをワークロードに合わせる<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>最初に決めるのは、アプリケーションが実際に使用するTopKにおける、許容できる最小限の結果品質です。その上で、完全な構成をスループット、並行レイテンシ、メモリ、インデックスストレージ、構築ウィンドウの要件と比較します。</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">全精度のリファレンスには、まずHNSWから始める</h3><p>量子化の前に、FP32 HNSWを使用して、MとefConstructionを固定したままefをスイープし、再現率とレイテンシの基準を確立します。これにより、量子化構成が、再現率の低下や追加のリファインメント処理を正当化できるだけのリソース節約になるかどうかを判断するための基準が得られます。</p>
<p>メモリが許す範囲で、再現率の要件が厳しい場合は、その基準を最終比較に残してください。FP32のある再現率ポイントを上回るリファインメント付き量子化構成は、より多くの候補検索や再ランキング処理を行っている可能性があります。その結果として得られるサービス性能も比較してください。</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">再現率とリソース使用量のバランスを取るには、まずSQ8を評価する</h3><p>このベンチマークに基づくと、リファインメントなしのSQ8は、最初に検討すべき有用な圧縮候補です。必要な再現率を満たすなら、メモリと構築時間の削減により、その構成を簡単に採用できます。再現率が不足する場合は、より複雑なエンコーディングを選ぶ前に、より広い検索とリファインメントを比較してください。</p>
<p>以下の測定構成は、ef=256においてRecall@100が約0.98付近にあります。それぞれ再現率レベルと測定系列が異なるため、これは目標値を中心とした比較であり、同一再現率でのベンチマークではありません。</p>
<table>
<thead>
<tr><th><strong>構成</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>ピークQPS</strong></th><th><strong>メモリ</strong><br><strong>(MB)</strong></th><th><strong>アーティファクト</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>表8: ef=256におけるRecall@100が約0.98の測定構成。メモリとアーティファクトのサイズはMB単位。QPS値は対応する測定系列によるものです。</p>
<p><strong>0.9761で十分な場合</strong>、リファインメントなしのSQ8は、FP32の基準と比べて大幅なリソース節約とより高いピークスループットを実現しました。厳格な<strong>0.98の最低基準</strong>を求める場合、その行とrefine_k=2のPRQは条件を満たしません。SQ6とSQ8リファインメントの組み合わせも別の候補です。FP32のリファインメントデータを保持する構成より大幅に少ないメモリで0.9818を達成しました。</p>
<p>また、<strong>ef=512でリファインメントなしのSQ8</strong>も含めてください。前述のスイープでは0.9844に達しました。表のef=256固定は、0.98を超えるためにリファインメントが必要であることを意味するわけではありません。必要な再現率と並行レイテンシの下で、より広い検索とリファインメントを比較してください。</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">メモリ制限がより厳しい場合は、さらなる圧縮のコストをテストする</h3><p>SQ6、SQ4U、PQ、PRQは、ベース表現をさらに削減するための追加オプションです。許容できる再現率に応じて候補を選び、より広い検索やリファインメントが必要かどうかを測定してください。保持するリファインメントデータもメモリとストレージの予算に含めてください。</p>
<p>下流の再ランカーへ渡す検索段階では、実際にそのモデルへ渡すショートリストサイズで候補カバレッジをテストし、パイプライン全体を評価してください。これらのRecall@100の結果は、より大きなショートリストがどの程度機能するかを示すものではありません。下流のモデルは取得済みの候補を再ランク付けできますが、検索で見逃された関連アイテムを復元することはできません。</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">頻繁に再構築する場合は、構築コストを判断に含める</h3><p>インデックスの再構築が頻繁な場合、クエリ性能が許容範囲でも、オフラインでのコストが原因で構成を除外できることがあります。テストしたPRQの構築には、リファインメントなしで約89.6分かかりました。これに対し、この環境でのSQとPQの構成は数秒から数分でした。SQと代替PQの予算を比較に含め、PRQ構成が実際の構築ウィンドウに収まることを確認してください。</p>
<p>候補構成が決まったら、ef、refine_type、refine_kを必要な再現率に合わせて調整します。PQとPRQでは、このベンチマークの値をデフォルトとして扱わず、エンコーディングパラメータもテストしてください。QPSをその並行度と対応するP95/P99とともに記録し、ターゲット環境でのメモリ、インデックスアーティファクト、構築時間を確認してください。</p>
<p>HNSWの各バリアントは、ベクトルの精度と検索コストのバランスを取るさまざまな方法を提供します。これらの結果を利用して最初に実施する価値のある実験を選び、完全な検索パスがワークロードの品質要件とリソース要件を満たす構成を選択してください。</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">実験コードと参考ドキュメント</h3><ul>
<li><p>実験スクリプトと結果: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
