---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'Milvus의 SVS: 재현율-메모리-속도 트레이드오프의 재구성'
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
  LeanVec 압축을 적용한 SVS Vamana는 95% 재현율에서 QPS와 지연 시간 모두 HNSW SQ8을 능가하며, HNSW SQ8이
  무너지는 98% 및 99% 재현율까지 계속 상승합니다. 또한 HNSW FP16보다 더 빠르게 해당 수준에 도달하며, 확장 시에도 비용을
  통제할 수 있는 메모리 풋프린트를 제공합니다.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>모든 프로덕션 벡터 인덱스는 검색 시 동일한 트레이드오프를 강요합니다: <strong>높은 재현율, 작은 메모리 사용량, 빠른 쿼리</strong> — 이 세 가지를 동시에 얻는 경우는 드뭅니다. 재현율을 높이면 대개 메모리(압축을 포기) 또는 지연 시간(처리량이 무너질 때까지 검색 창을 넓힘)으로 비용을 지불하게 됩니다. 그리고 이는 검색 시점의 이야기일 뿐입니다. 인덱스를 구축하는 것도 특히 그래프 인덱스의 경우 그 자체로 비용이 듭니다. Milvus의 <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">비용 최적화 가이드</a>는 이 트레이드오프를 명확히 보여줍니다. 비용에 민감한 워크로드에는 약 4배의 메모리 절감 효과가 있는 <code translate="no">IVF_SQ8</code>을 권장하고, HNSW는 "비용보다 지연 시간이 더 중요할 때만" 선택하는 메모리 집약적인 옵션으로 꼽습니다.</p>
<p>하지만 많은 프로덕션 워크로드에는 HNSW급 속도와 재현율이 <em>실제로</em> 필요합니다. RAG 파이프라인, 에이전트 기반 검색, 추천 시스템은 모두 top-k에서 누락된 결과에 민감하며, 점점 더 양자화된 HNSW가 안정적으로 제공하는 약 95%를 넘어서는 재현율을 요구하고 있습니다. HNSW의 메모리 비용을 줄이는 일반적인 방법은 스칼라 양자화입니다. SQ8을 사용하는 <code translate="no">HNSW_SQ</code>(<a href="https://github.com/facebookresearch/faiss">Faiss</a> 기반)는 각 차원을 8비트로 양자화하여 전체 정밀도 메모리의 일부만으로 빠르고 약 95% 재현율의 검색을 제공합니다. 이것이 대부분의 팀이 채택하는 실용적인 고성능 기준선이며, 95% 이상의 재현율이 필요해지는 순간 무너지기 시작하는 방식이기도 합니다.</p>
<p><strong>SVS Vamana</strong>는 Intel의 <a href="https://github.com/intel/ScalableVectorSearch">SVS(Scalable Vector Search)</a> 라이브러리를 기반으로 구축된 Milvus의 새로운 인덱스로, 기존의 계산 방식을 바꿉니다. <strong>LeanVec</strong> 압축을 활성화한 상태(이를 <strong>SVS LeanVec</strong>이라고 부르겠습니다)에서 재현율-QPS 곡선은 전체 작동 범위에서 HNSW SQ8과 HNSW FP16보다 위에 위치합니다. 즉, 주어진 재현율에서 더 높은 처리량과 더 낮은 지연 시간을 제공하며, 재현율을 높일수록 그 격차는 더 벌어집니다. 그 모든 것을 FP16의 메모리 비용과는 거리를 유지하면서 달성합니다. 이는 대부분의 팀이 고정된 것으로 간주하는 재현율/메모리/성능 트레이드오프를 <strong>크게 바꿔 놓습니다</strong>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec은 전체 재현율 범위에서 처리량(왼쪽, 높을수록 좋음)과 지연 시간(오른쪽, 낮을수록 좋음) 모두에서 앞섭니다.</em></p>
<p>이 글에서는 SVS Vamana와 LeanVec이 실제로 하는 일, 메모리가 비용을 결정하는 축인 이유를 설명하고, 프로덕션에서 중요한 지표인 <strong>초당 쿼리 수, P99 지연 시간, 로드 시간, 메모리 사용량, 그리고 이 모든 것을 하나로 묶는 기가바이트당 처리량</strong>에 대한 네 개 데이터셋의 수치를 보여드립니다.</p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">이 트레이드오프가 본질적으로 비용 문제인 이유<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>재현율, 메모리, 속도</strong>가 얽혀 있는 이유는 결국 비용 때문입니다. 인메모리 벡터 인덱스에서 비용이 발생하는 곳은 바로 메모리입니다. 앞서 언급한 <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">비용 최적화 가이드</a>에 따르면 지출의 <strong>85~90%</strong>가 여기에 사용되는데, 벡터와 그래프를 RAM에 상주시키는 것이 검색을 빠르게 만드는 핵심이기 때문입니다. 따라서 조절할 수 있는 레버는 단순합니다:</p>
<ul>
<li><strong>압축을 더 강하게</strong> → 비용은 낮아지지만, 검색 범위를 넓히지 않으면 재현율이 떨어집니다.</li>
<li><strong>검색 범위를 넓힘</strong> → 재현율은 회복되지만, 지연 시간과 쿼리당 비용이 증가합니다.</li>
<li><strong>전체 정밀도로 저장</strong> → 재현율은 쉽게 달성되지만, 메모리와 비용이 급증합니다.</li>
</ul>
<p>95% 재현율에서는 HNSW SQ8으로 그 함정에서 벗어날 수 있습니다. 95% 이상에서는 양자화된 HNSW가 전체 정밀도 저장 또는 비현실적으로 넓은 검색 범위로 되돌아가게 만듭니다. SVS LeanVec은 탐색 중 거치는 대상을 매우 공격적으로 압축하면서, 재순위화에 사용하는 대상을 정확도를 회복할 수 있을 만큼 충실하게 유지합니다. 그리고 그 전체 과정에서 양자화된 벡터만 사용하며 전체 정밀도 사본은 절대 만들지 않습니다. 그 작동 방식은 다음과 같습니다.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">SVS Vamana란 무엇인가?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana는 <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana 그래프</strong></a>를 기반으로 합니다. <a href="https://milvus.io/docs/diskann.md">DiskANN</a>의 기반이 되는 것과 동일한 인메모리 근접 그래프로, 이웃 간을 기어가듯 탐색하는 대신 몇 번의 장거리 홉으로 쿼리 쪽으로 "점프"하도록 가지치기된 그래프입니다. 그것만으로도 탄탄한 그래프 인덱스입니다. 메모리가 제한된 프로덕션 환경에서 주목할 만한 이유는 그 위에 얹힌 압축, 즉 <strong>LeanVec</strong>입니다.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: 차원 축소 <em>와</em> 양자화의 결합</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a>은 벡터를 두 가지 방식으로 동시에 압축합니다:</p>
<ul>
<li><strong>차원 축소.</strong> 각 벡터는 원래 차원의 일부(절반, 1/4, 1/6 등 설정에 따라)로 선형 투영됩니다. Vamana 그래프는 이렇게 축소된 <strong>기본(primary)</strong> 표현을 기반으로 구축되고 검색되므로, 탐색 중 대부분의 거리 계산이 훨씬 더 작은 공간에서 이루어집니다.</li>
<li><strong>양자화.</strong> 축소된 기본 벡터와 전체 차원의 <strong>보조(secondary)</strong> 사본 모두 <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a>(국소 적응 벡터 양자화, Locally-adaptive Vector Quantization)로 압축됩니다. 일반적으로 탐색 중 대부분의 작업을 수행하는 기본 구조는 차원당 <strong>4비트</strong>, 최종 후보를 재순위화하고 차원 축소로 손실된 정확도를 회복하는 데 사용되는 보조 구조는 차원당 <strong>8비트</strong>입니다. 보조 사본은 전체 차원이지만 여전히 양자화되어 있다는 점에 유의하세요. LeanVec은 float32 전체 정밀도 사본을 절대 유지하지 않습니다. 차원당 8비트의 보조 구조는 이미 원래 float32 임베딩보다 약 4배 작습니다. 이는 공격적으로 압축된 기본 구조에 비해서만 "고충실도"일 뿐, 전체 정밀도는 아닙니다.</li>
</ul>
<p>여기 핵심 직관, 즉 아래 모든 수치의 배후 메커니즘이 있습니다. SQ8은 모든 차원을 8비트로 줄이지만 여전히 매 홉마다 <em>전체 차원</em>의 벡터를 검색합니다. LeanVec은 매 홉마다 <em>훨씬 더 작고 저차원인</em> 벡터를 검색하고, 살아남은 소수의 후보 집합을 전체 차원(여전히 8비트)의 보조 사본과 대조하여 재순위화합니다. 핫 경로에서 메모리를 통과하는 데이터가 적고, 재순위화 과정조차 전체 정밀도 벡터를 전혀 건드리지 않습니다. 이것이 동시에 더 빠르고, 더 작고, 재현율 곡선의 높은 위치를 차지하는 방식입니다.</p>
<p>기본적으로 LeanVec은 <strong>분포 외(OOD, out-of-distribution)</strong> 모드를 사용하는데, 이 모드는 두 개의 투영(기본 벡터용 하나, 쿼리용 하나)을 학습합니다. 더 단순한 분포 내(ID, in-distribution) 구축의 단일 공유 투영 대신 말이죠. 이러한 추가 유연성은 쿼리와 인덱싱된 벡터가 서로 다른 분포를 따를 때(대표적인 사례가 크로스모달 텍스트-이미지) 특히 빛을 발하며, 분포 내에서도 도움이 됩니다. OOD는 구축 시간이 다소 더 들기 때문에 구축 속도가 더 중요할 때는 ID 구축으로 전환할 수 있습니다. 이 글에서는 둘 다 벤치마킹했습니다.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Milvus에서 사용해 보기<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이상이 그 메커니즘입니다. 이제 실제로 적용하는 방법을 알아보겠습니다. 인덱스 생성은 다른 Milvus 인덱스와 동일한 방식입니다:</p>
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
<p>검색 시 <code translate="no">search_window_size</code>는 HNSW에서 <code translate="no">ef</code>가 그러하듯 정확히 동일한 방식으로 재현율/지연 시간 트레이드오프를 제어합니다. 또한 <code translate="no">search_buffer_capacity</code>는 <code translate="no">search_window_size</code> 이상이어야 합니다.</p>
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
<p>전체 파라미터 참조는 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 인덱스 문서</a>를 확인하세요. 그래프 구축 튜닝, OOD, 기타 저장 종류(압축되지 않은 SVS Vamana용 FP32, FP16, SQ8, 차원 축소 없는 LVQ 양자화용 LVQ4x0/LVQ4x4/LVQ4x8)에 대한 설명이 포함되어 있습니다.</p>
<p><strong>SVS 활성화.</strong> SVS 지원은 기본 Milvus 이미지에서 활성화되어 있지 않으므로, 소스에서 <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code>으로 Milvus를 빌드해야 사용할 수 있습니다.</p>
<p><strong>저장 종류 선택.</strong> <code translate="no">LeanVec4x8</code>이 좋은 기본값입니다. 차원 축소에 4비트/8비트 LVQ를 결합한 방식이며, 이 글에서 벤치마킹한 것도 바로 이것입니다. 여기서부터 선택은 다음과 같습니다:</p>
<ul>
<li>더 높은 <strong>재현율/충실도</strong>(메모리 비용을 일부 감수)가 필요하다면? 차원 축소 없는 LVQ(<code translate="no">LVQ4x8</code>)를 사용하거나 LeanVec 차원을 높이세요(팩토리 문자열의 <code translate="no">_N</code> 접미사).</li>
<li><strong>더 작은 메모리 사용량</strong>(재현율 비용을 일부 감수)이 필요하다면? 더 공격적으로 설정하세요. 더 낮은 LeanVec 차원, 4비트 보조 구조(<code translate="no">LeanVec4x4</code>), 또는 보조 구조 없는 4비트 LVQ(<code translate="no">LVQ4x0</code>)를 사용하세요.</li>
<li><strong>Intel이 아닌 환경인가요?</strong> <code translate="no">FP16</code> 또는 <code translate="no">SQ8</code>을 사용하세요.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">벤치마크 설정<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>우리는 SVS LeanVec(<code translate="no">LeanVec4x8</code> 저장 방식 — 4비트 기본 구조, 8비트 보조 구조 — OOD 적용/미적용, 여러 검색 창 크기)을 Milvus의 Faiss 기반 <code translate="no">HNSW_SQ</code> 인덱스의 <code translate="no">FP16</code> 및 <code translate="no">SQ8</code> 스칼라 양자화 저장 모드와 함께 네 가지 데이터셋/규모 조합에서 벤치마킹했습니다:</p><table>
<thead>
<tr><th><strong>데이터셋</strong></th><th><strong>차원</strong></th><th><strong>벡터</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>각 데이터셋에 대해 k=10 및 k=100에서 모든 인덱스의 검색 파라미터를 다양한 recall 값 범위에 걸쳐 스윕하여 전체 recall 대비 QPS 곡선을 추적했습니다. 100개의 클라이언트 스레드 고정 동시성에서 <strong>인덱스 로드 시간</strong>, <strong>초당 쿼리 수(QPS)</strong>, <strong>P99 지연 시간</strong>을 측정했습니다.</p>
<p>무압축 32비트 FP32 대신 HNSW의 <strong>16비트 FP16</strong> 모드를 헤비급(heavyweight) 베이스라인으로 사용합니다. FP32는 벡터당 2배의 바이트(≈FP16 메모리의 2배)를 저장하면서 검색 처리량 이점이 없고 recall이 실질적으로 동일하므로, FP16이 비교 대상으로 더 강력하고 비용 경쟁력이 있는 HNSW입니다. SVS의 메모리 우위는 일반 FP32 HNSW 대비 훨씬 더 컸을 것입니다.</p>
<p><strong>설정 세부 사항.</strong> SVS 빌드는 Vamana 그래프 최대 차수 64(구성 창 200)와 LeanVec 차원 256(Cohere, OpenAI) / 512(Bioasq)을 사용했습니다. HNSW는 M=32(베이스 레이어에서 노드당 최대 <code translate="no">2M = 64</code> 이웃)와 efConstruction=200을 사용했습니다. 따라서 최대 차수 64의 SVS 단일 레이어 Vamana 그래프는 HNSW의 베이스 레이어 연결성과 일치합니다. 모든 인덱스는 <strong>COSINE</strong> 메트릭을 사용했습니다. 모든 실험은 <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>로 실행했습니다: Milvus는 AWS <code translate="no">r8id.4xlarge</code> 서버(16 vCPU, Intel Xeon 6, 128GiB RAM, 950GB NVMe SSD)에서, 클라이언트는 <code translate="no">c8i.4xlarge</code>(16 vCPU, Intel Xeon 6)로 구동했습니다. Milvus 3.0(프리릴리스, 커밋 <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">전체 Recall–QPS 개요<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>서론의 그림은 Cohere 데이터셋이며, 동일한 패턴이 네 데이터셋 모두와 전체 recall 범위에 걸쳐 나타납니다. 아래의 표와 그림은 k=10 기준이며, k=100도 동일한 결과를 보여줍니다 — recall 범위 전반에 걸쳐 SVS LeanVec이 최상위를 차지합니다. SVS 수치는 OOD를 켠 LeanVec을 사용합니다. OOD는 빌드가 더 빠른 in-distribution(ID) 변형보다 쿼리 처리량을 향상시킵니다 — ~95% recall에서 약간의 우위로 시작해 더 높은 목표치로 갈수록 커지며(크로스모달 데이터에서는 더욱 커짐), 대신 빌드 시간이 추가됩니다(로드 시간 참조). 전체 비교는 어느 쪽이든 유효하며, 여기서의 격차는 OOD를 켠 기준입니다. 주류 운영 지점인 약 95% recall에서 시작해 보겠습니다. 이 지점에서 SVS LeanVec은 이미 가장 저렴한 HNSW 구성인 HNSW SQ8을 <strong>모든 데이터셋</strong>에서 QPS와 P99 지연 시간 <strong>모두</strong>로 능가합니다:</p>
<table>
<thead>
<tr><th><strong>데이터셋</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS 향상</strong></th><th><strong>지연 시간 단축</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>모든 recall 값은 k=10에서 95%로 보정됨; 동시성 = 100.</em></p>
<p><strong>주요 결과:</strong></p>
<ul>
<li>동일한 95% recall에서 HNSW SQ8 대비 최대 <strong>×1.84 더 높은 QPS</strong> 및 최대 <strong>−38% P99 지연 시간</strong> 단축.</li>
<li>이점은 고차원 및 대규모 데이터셋(Bioasq 1024D, OpenAI 5M)에서 가장 큽니다 — 전체 차원 벡터를 메모리를 통해 이동하는 비용이 가장 크게 작용하는 지점이자, LeanVec의 차원 축소가 가장 큰 효과를 발휘하는 지점입니다.</li>
<li>SVS LeanVec은 또한 여기의 모든 데이터셋에서 <strong>HNSW FP16을 능가했습니다</strong> — FP16이 차원 축소 없이 모든 차원을 16비트로 저장한다는 점을 감안하면 더욱 의미 있습니다.</li>
</ul>
<p>하지만 95%는 곡선 위의 한 지점에 불과하며, <strong>SVS의 이점은 더 높은 recall을 요구할수록 커집니다.</strong> 서론 그림에서 볼 수 있듯이, SVS LeanVec의 처리량은 recall이 높아질수록 완만하게 감소하는 반면 양자화된 HNSW SQ8의 처리량은 급락합니다. Cohere-1M 수치가 이러한 차이를 구체적으로 보여줍니다:</p>
<table>
<thead>
<tr><th><strong>Recall 목표</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>SVS의 이점은 <strong>95% recall에서 ×1.4에서 98%에서 ×1.9, 99%에서 ×4.6으로 커집니다.</strong> 99%에 이르면 HNSW SQ8의 처리량은 95% 수치의 약 <strong>5분의 1</strong>로 붕괴되고 P99 지연 시간은 <strong>4배 이상</strong> 증가합니다 — 양자화된 벡터에 필요한 검색 창이 그만큼 넓기 때문입니다 — 반면 SVS LeanVec은 훨씬 적은 손실을 보입니다.</p>
<p>동일한 패턴이 모든 데이터셋에 걸쳐 나타나며, 더 크고 고차원적인 데이터셋에서는 더욱 두드러집니다: <strong>여기서 사용된 검색 설정에서 HNSW SQ8의 처리량은 recall 범위의 상단에 가까워질수록 붕괴되어</strong> OpenAI-500K, OpenAI-5M 및 Bioasq에서는 최고 목표치에 도달하지 못합니다. OpenAI-5M이 이를 명확히 보여줍니다:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M(1536D, 5M), k=10: SVS LeanVec은 recall 범위 전반에 걸쳐 처리량(왼쪽)과 지연 시간(오른쪽) 모두에서 앞섭니다. HNSW SQ8은 내내 뒤처지며, HNSW FP16은 가장 높은 recall에서만 격차를 좁힙니다(자세한 내용은 아래 참조).</em></p>
<p>이로써 <strong>HNSW FP16</strong>이 더 높은 충실도의 대안으로 남지만, HNSW의 차원당 전체 16비트 메모리 비용을 부담하며, 그 경우에도 SVS는 FP16과 대등하거나 능가합니다:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec은 FP16의 4,873 대비 7,252 QPS를 유지합니다 — <strong>49%의 QPS 우위와 28% 더 낮은 P99 지연 시간</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec은 4,523 QPS / 35.95ms P99, FP16은 3,868 QPS / 42.14ms — 두 지표 모두에서 앞섭니다.</li>
<li><strong>OpenAI 5M, 99%:</strong> FP16이 승리한 유일한 사례입니다(1,186 QPS / 114.28ms vs. 1,011 QPS / 131.44ms). 우리가 사용한 공격적인 6배 차원 축소는 이 규모에서 넓은 검색 창이 필요합니다. SVS LeanVec은 정확히 이 문제를 위해 LeanVec 차원을 노출합니다 — ÷6 대신 ÷3 또는 ÷4의 완만한 축소는 일부 메모리를 속도와 맞바꾸는 것으로, 이 경우 가장 먼저 조정할 손잡이입니다.</li>
</ul>
<p>우리는 이 예외를 의도적으로 언급합니다: OpenAI-5M에서 범위의 최상단에서 FP16이 약간 앞서지만, 이는 조정 가능한 LeanVec 차원 손잡이일 뿐 근본적인 한계가 아닙니다. 다른 모든 경우, 전체 recall 범위에서 <strong>SVS LeanVec의 곡선은 최상위를 유지합니다.</strong></p>
<p><strong>Bioasq는 단순히 어려운 데이터셋입니다:</strong> 여기서 사용된 그래프 최대 차수에서 어떤 인덱스도 0.99 recall에 도달하지 못합니다 — HNSW FP16조차도요 — 하지만 지원하는 범위 내에서 SVS LeanVec은 여전히 처리량에서 앞서고 HNSW SQ8보다 높은 recall에 도달합니다.</p>
<p>이 수치는 전체 SVS LeanVec 스택의 엔드투엔드 결과입니다 — Vamana 그래프, LeanVec 차원 축소, LVQ 양자화를 통한 내장 리파인먼트가 x86에 최적화된 구현으로 결합된 것입니다 — 각 구성 요소의 기여도를 분리하려는 시도가 아닙니다. 실제로 중요한 것은 결합된 효과이며, 이 수치가 이를 반영합니다.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">TCO 관점: GiB당 메모리 및 처리량<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>속도는 이야기의 절반이며, 나머지 절반은 그 속도를 유지하는 데 드는 비용입니다 — 그리고 서두에서 언급했듯이 비용의 대부분은 메모리에서 발생합니다. 벡터당 대략적인 메모리 사용량은 쉽게 계산할 수 있습니다(차원 <em>d</em> 기준): HNSW FP16은 약 2·<em>d</em> 바이트, HNSW SQ8은 약 <em>d</em>, <code translate="no">LeanVec4x8</code>은 약 <em>d</em>/4 + <em>d</em>를 저장합니다 — 따라서 SVS는 FP16보다 훨씬 낮고 SQ8에 근접해야 합니다. 여기에 더해 각 그래프 인덱스는 노드별 이웃 목록(≈ 출력 차수 × 노드당 4바이트 — Vamana 차수 또는 HNSW의 경우 2·M)을 저장합니다: 이는 차원과 무관한 비용으로 낮은 <em>d</em>에서 더 중요하며 적절한 M으로 고차원에서는 영향이 줄어듭니다.</p>
<p>다음은 실제로 측정한 결과입니다: <strong>쿼리 서빙 중 로드된 인덱스의 상주 메모리</strong> — Milvus에서 지속 비용을 결정하는 수치입니다. 각 QueryNode가 RAM에 보유하는 메모리이므로 노드당 들어맞는 벡터 수를 결정하고 로드하는 모든 레플리카마다 배가됩니다.</p>
<table>
<thead>
<tr><th><strong>데이터셋</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>QueryNode에 로드되어 서빙 중인 벡터 인덱스의 상주 메모리(Milvus가 보고하는</em> <code translate="no">_vector_index_</code> <em>메트릭), 벤치마크 호스트에서 측정. SVS 구성:</em> <code translate="no">_LeanVec4x8_</code><em>, LeanVec 차원 = 256(Cohere / OpenAI) 및 512(Bioasq).</em></p>
<p>일시적 현상에 대한 참고: QueryNode에 인덱스를 로드할 때 세그먼트가 메모리로 유입되는 동안 상주 메모리보다 잠시 더 필요합니다 — 하지만 이 오버헤드는 세 인덱스 모두에서 비례적으로 유사하므로 순위는 변하지 않습니다: 로드 중 SVS LeanVec의 피크는 HNSW FP16보다 훨씬 낮아 꾸준한 상태의 메모리 이점과 일치합니다.</p>
<p>모든 데이터셋에서 <strong>SVS LeanVec의 서빙 메모리 사용량은 HNSW FP16의 57~68% 수준입니다</strong> — 모든 recall 수준에서 FP16의 처리량과 대등하거나 능가하면서 — 그리고 가장 저렴한 옵션인 HNSW SQ8과 동일한 저메모리 영역(약 10~20% 이내)에 위치합니다. 이것이 핵심입니다: <strong>SQ8에 근접한 메모리로 FP16급 이상의 속도.</strong></p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">GiB당 처리량: 속도와 비용이 만나는 지점</h3><p>메모리 사용량이 실제로 무엇을 제공하는지는 처리량을 그것으로 나누면 가장 명확해집니다: <strong>인덱스 GiB당 초당 쿼리 수</strong> — 각 GiB의 RAM이 제공하는 처리량입니다. 높을수록 저렴합니다. 메모리와 속도가 결합된 99% recall에서의 결과는 다음과 같습니다:</p>
<table>
<thead>
<tr><th><strong>데이터셋</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>99% 미만에서 정체</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>99% 미만에서 정체</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (99% recall, 동시성 100에서의 QPS) ÷ (GiB 단위의 상주 인덱스 메모리). Bioasq는 여기서 제외되었습니다 — 어떤 인덱스도 99% recall에 도달하지 못하기 때문입니다(위 참고 참조). SQ8은 두 OpenAI 데이터셋 모두에서 99% 미만으로 정체됩니다.</em></p>
<p><strong>SVS LeanVec는 99% recall에서 HNSW FP16보다 GiB당 초당 쿼리 수가 1.5~2.3배 더 많습니다.</strong> 이 지표가 SVS에 유리한 것은 산술 때문이 아니라, 높은 recall에서 동시에 <em>빠르고</em>(분자) <em>작은</em>(분모) 유일한 인덱스이기 때문입니다 — FP16은 빠르지만 메모리를 많이 소비하고, SQ8은 작지만 대부분의 데이터셋에서 99%에 도달하지 못합니다. 가장 명확한 예는 OpenAI-5M입니다: FP16이 원시 QPS에서 약간 더 높지만(1,186 vs 1,011), SVS는 15.6GiB 대신 9.0GiB로 처리하므로 여전히 GiB당 약 1.5배 더 높은 처리량을 제공합니다.</p>
<h2 id="Load-Time" class="common-anchor-header">로드 시간<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>한 가지 더 실용적인 측면: <strong>빌드 및 로드 시간.</strong> LeanVec은 더 작고 압축된 구조를 만들기 때문에 SVS LeanVec은 HNSW보다 로드도 더 빠릅니다. 또한 선택적 OOD 모드를 사용하면 빌드 속도 일부를 더 나은 쿼리 성능과 맞바꿀 수 있으므로 두 설정을 모두 측정했습니다. 쿼리 처리량이 덜 중요한 경우 빌드 성능을 높이기 위해 OOD 모드를 비활성화하는 방법에 대한 자세한 내용은 <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 문서</a>를 참조하세요.</p><table>
<thead>
<tr><th><strong>데이터셋</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (OOD 없음)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>전체 빌드/로드 시간입니다. × 값은 HNSW FP16 대비 비율입니다. 이 글의 다른 부분에 나오는 쿼리 결과는 OOD 빌드를 사용한 것입니다.</em></p>
<p>두 가지 분명한 패턴이 있습니다.</p>
<ul>
<li><strong>OOD를 끄면 SVS LeanVec는 테스트한 모든 데이터셋에서 HNSW보다 22~39% 더 빠르게 로드됩니다.</strong> 더 작고, 더 낮은 차원이며, 더 적극적으로 양자화된 구조를 만드는 데서 오는 직접적인 이점입니다.</li>
<li><strong>OOD를 켜면 결과가 엇갈립니다.</strong> HNSW와 거의 동등한 수준(OpenAI-5M)부터 Bioasq에서 훨씬 더 높은 수준(빌드 시간이 HNSW FP16의 약 1.9배)까지 다양합니다. OOD는 더 빠른 쿼리를 위해 표현을 개선하는 빌드 시간 작업을 추가하므로 실질적인 트레이드오프가 있습니다.</li>
</ul>
<p>결론적으로 두 LeanVec 빌드 중 하나를 선택해야 합니다. <strong>LeanVec ID는 HNSW보다 훨씬 빠르게 빌드되며 주류 수준(약 95%)의 재현율에서 OOD의 쿼리 처리량에 근접합니다.</strong> 반면 <strong>OOD는 빌드 시간을 더 투자하여 쿼리 성능을 더욱 앞서가며, 특히 가장 높은 재현율 목표에서 그 격차가 더 커집니다.</strong> 빌드 시간이 중요하거나 재현율 목표가 보통 수준이라면 ID를 선택하고, 높은 재현율에서 최대 쿼리 처리량을 원한다면 OOD를 선택하세요.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">실제로 사용해야 할 인덱스는 무엇일까요?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>사용자의 상황</strong></th><th><strong>사용할 것</strong></th><th><strong>이유</strong></th></tr>
</thead>
<tbody>
<tr><td>약 95% 재현율이면 충분하고 메모리 예산이 가장 빠듯한 경우</td><td>SVS LeanVec <em>또는</em> HNSW SQ8</td><td>둘 다 비용이 저렴합니다. SVS는 동일한 재현율에서 더 높은 QPS와 더 낮은 지연 시간을 제공하며, 아키텍처를 다시 설계하지 않고도 나중에 재현율을 높일 수 있는 여지를 남겨 둡니다.</td></tr>
<tr><td>98~99% 재현율이 필요한 경우</td><td>SVS LeanVec</td><td>HNSW SQ8은 처리량이 급락하거나 목표에 맞게 조정할 수 없습니다. SVS는 빠른 속도를 유지하면서 목표에 도달합니다.</td></tr>
<tr><td>현재 높은 재현율을 위해 HNSW FP16을 사용 중인 경우</td><td>SVS LeanVec</td><td>메모리의 일부만으로 FP16의 QPS/지연 시간을 따라잡거나 능가합니다. 이는 우리 데이터에서 가장 분명한 TCO(총소유비용) 이점입니다.</td></tr>
<tr><td>교차 모달 / 분포가 이동된 쿼리</td><td>SVS LeanVec (기본값인 OOD)</td><td>OOD의 분리된 베이스/쿼리 프로젝션은 쿼리와 인덱싱된 벡터가 서로 다른 분포를 따를 때 가장 큰 도움이 됩니다.</td></tr>
<tr><td>가장 빠른 빌드가 필요하거나 재현율이 약 95% 수준인 경우</td><td>OOD를 끈 SVS LeanVec (ID)</td><td>기본값보다 빠르게 빌드되며, 주류 수준의 재현율에서 OOD에 근접한 쿼리 성능을 제공합니다.</td></tr>
<tr><td>초대규모(수백만 이상, 고차원)에서 매우 높은 재현율이 필요한 경우</td><td>SVS LeanVec, LeanVec 차원(dim) 튜닝</td><td>더 완만한 차원 축소는 약간의 메모리를 되돌려 처리량을 확보합니다. 이는 원본 FP16이 여전히 근소하게 앞설 수 있는 유일한 지점입니다.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">마무리<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>벡터 인덱스 압축에 대한 흔한 이야기는 "재현율 또는 지연 시간을 맞바꿔 메모리를 줄이는데, 세 가지 중 두 가지만 고르라"는 것입니다. SVS LeanVec는 우리가 테스트한 대부분의 워크로드에서 이 공식을 크게 바꿔 놓습니다. 95% 재현율에서 HNSW SQ8을 능가하고, 더 높은 재현율로 갈수록 양자화된 HNSW의 처리량이 절벽처럼 떨어지는 구간에서 더 큰 격차로 앞서 나갑니다. 또한 HNSW FP16보다 빠르면서도 메모리 사용량은 저비용 축에 가깝습니다. 이 메모리 사용량이 얼마나 멀리, 얼마나 경제적으로 확장할 수 있는지를 결정합니다.</p>
<p>지금 HNSW를 실행 중이라면 — 양자화 여부와 관계없이 — 그리고 재현율이 중요하다면, SVS LeanVec를 자체 데이터로 나란히 비교 테스트해 볼 가치가 있습니다. <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS Vamana 문서</a>를 확인해 시작하고, <a href="https://milvus.io/community">Milvus 커뮤니티</a>에서 결과를 알려주세요. 여러분이 보내주는 모든 벤치마크를 읽습니다.</p>
<h2 id="Acknowledgements" class="common-anchor-header">감사의 말<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>인텔 SVS 라이브러리를 Milvus에 통합하기 위해 함께 작업한 Intel과 Zilliz의 모든 분들께 감사드립니다. Intel 측에서는 Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev, Yue Jiao가 참여했습니다. Zilliz 측에서는 Li Liu, Alexandr Guzhva, 그리고 Knowhere와 Milvus에서 SVS를 통합하고 검증한 Knowhere 및 Milvus 팀 전체가 참여했습니다.</p>
