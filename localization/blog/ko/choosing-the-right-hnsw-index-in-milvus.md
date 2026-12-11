---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Milvus에서 적합한 HNSW 인덱스 선택하기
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
desc: 'Milvus HNSW, SQ, PQ, PRQ 벤치마크 비교: 재현율, 지연 시간, 처리량, 메모리 및 정제 비용의 균형'
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus는 그래프 기반 벡터 검색을 위해 HNSW, HNSW_SQ, HNSW_PQ, HNSW_PRQ를 제공합니다. 네 가지 모두 계층적 그래프를 사용하여 인접 벡터를 찾지만, 벡터를 저장하고 비교하는 방식은 서로 다릅니다. 이러한 차이는 재현율, 쿼리 성능, 메모리 사용량, 인덱스 구축 비용에 영향을 미칩니다.</p>
<p>이 중에서 선택할 때 가장 먼저 고려할 것은 검색 단계가 무엇을 제공해야 하는지입니다. 애플리케이션에 결과를 직접 반환하는 인덱스는 다운스트림 리랭커를 위해 더 큰 후보 집합을 생성하는 인덱스와 요구 사항이 다릅니다. 메모리 제한과 인덱스 재구축 빈도도 선택에 영향을 줍니다. 선택적 정제(refinement)도 고려 사항을 하나 더 추가합니다. 압축된 인덱스는 더 높은 정밀도의 표현을 사용하여 후보를 재순위화할 수 있으며, 이로 인해 추가 비용이 들지만 재현율이 향상됩니다.</p>
<p>이러한 선택지를 비교하기 위해 VectorDBBench Cohere 1M 데이터셋에서 <strong>Milvus 2.6.17</strong>의 네 가지 인덱스 유형을 모두 벤치마킹했습니다. 재현율, 처리량, 지연 시간, 메모리, 구축 비용을 측정한 다음 양자화 정밀도, 검색 범위, 정제를 다양하게 조정했습니다. 결과는 각 테스트 구성이 효과적이었던 영역과 재현율이 부족할 때 어떤 조정이 가치 있었는지를 보여줍니다.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">네 가지 HNSW 인덱스 유형의 차이점<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW는 벡터를 계층적 근접 그래프로 구성합니다. 검색은 희소한 상위 레이어에서 시작하여 유망한 영역으로 이동한 다음, 최하위 레이어에서 후보를 확장합니다. Milvus의 HNSW 변형들은 이 검색 프레임워크를 공유하며, 주요 차이점은 그래프 구축과 거리 계산에 사용되는 벡터 표현입니다.</p>
<table>
<thead>
<tr><th><strong>인덱스</strong></th><th><strong>벡터 표현</strong></th><th><strong>평가해야 하는 경우</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>전체 정밀도 FP32 벡터</td><td>벡터 양자화 없이 기준선을 설정합니다.</td></tr>
<tr><td>HNSW_SQ</td><td>차원당 더 적은 비트 수</td><td>벡터 메모리를 줄이고 다양한 비트 폭에서 재현율 손실을 비교합니다.</td></tr>
<tr><td>HNSW_PQ</td><td>차원 그룹에 대한 코드북 인덱스</td><td>구성 가능한 코드 길이로 더 강력한 압축을 평가합니다.</td></tr>
<tr><td>HNSW_PRQ</td><td>PQ 근사에 잔차 코드를 더한 표현</td><td>PQ 근사가 너무 많은 정보를 손실할 때 추가 인코딩 단계를 평가합니다.</td></tr>
</tbody>
</table>
<p>이는 평가의 출발점입니다. 각 양자화 인덱스 유형 내에서 인코딩 파라미터와 선택적 정제 설정에 따라 결과가 크게 달라질 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그림 1. Milvus HNSW 인덱스 변형들은 서로 다른 벡터 표현을 사용하면서도 동일한 그래프 검색 프레임워크를 공유합니다. 선택적 정제는 양자화된 변형들에 적용되며, 이들의 그래프 연결은 FP32 HNSW와 일치할 필요가 없습니다.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW는 전체 벡터 표현을 유지합니다<button data-href="#HNSW-keeps-the-full-vector-representation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>표준 HNSW 구성은 벡터 양자화 없이 FP32 벡터를 사용합니다. 여기서 압축이 무엇을 변화시키는지, 즉 재현율 차이, 쿼리 성능, 메모리 사용량, 구축 시간을 측정하는 기준을 제공합니다.</p>
<p>전체 정밀도 벡터라고 해서 HNSW 검색이 정확해지는 것은 아닙니다. 어떤 후보가 발견될지는 여전히 그래프 탐색이 결정합니다. 따라서 FP32 기준선을 설정할 때는 양자화되지 않은 인덱스가 모든 실제 최근접 이웃을 반환할 것이라고 가정하는 대신, 그래프 검색 튜닝이 포함됩니다.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ는 차원별로 정밀도를 낮춥니다<button data-href="#HNSWSQ-reduces-precision-dimension-by-dimension" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>스칼라 양자화(SQ)는 각 차원을 더 적은 비트로 표현합니다. SQ8과 SQ6는 각각 차원당 8비트와 6비트를 사용하며, 차원별로 범위를 별도로 추정합니다. 개별 값의 정밀도를 낮추면서도 벡터의 차원 구조는 유지합니다.</p>
<p>Milvus 2.6.8 이상에서 사용할 수 있는 SQ4U는 공유 전역 범위를 사용하는 4비트 부호 없는 값을 사용합니다. 공유 범위 덕분에 정규화된 벡터나 차원 간 값 분포가 유사한 데이터셋에 더 적합합니다. 더 작은 표현은 더 많은 공간을 절약할 수 있지만, 재현율과 처리량에 미치는 영향을 측정해야 합니다. 비트 폭을 낮추는 것이 항상 유용한 성능 향상을 보장하지는 않기 때문입니다.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ는 차원 그룹을 압축합니다<button data-href="#HNSWPQ-compresses-groups-of-dimensions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>프로덕트 양자화(PQ)는 벡터를 m개의 서브벡터로 나누고, 각각을 학습된 코드북의 인덱스로 표현합니다. nbits 파라미터는 각 코드북 인덱스에 사용되는 비트 수를 결정합니다. m과 nbits는 함께 코드 길이와 근사 예산을 제어합니다.</p>
<p>768차원 벡터의 경우 m=96이면 서브벡터당 8개의 차원이 됩니다. nbits=8에서는 각 코드북 인덱스가 1바이트를 차지하므로 벡터당 96바이트 코드가 생성됩니다. 이는 같은 테스트에서 768바이트인 SQ8 표현보다 훨씬 작지만, 압축 예산도 다릅니다. 둘을 비교할 때는 인덱스 크기뿐만 아니라 결과적인 재현율도 고려해야 합니다.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ는 남은 근사 오차도 인코딩합니다<button data-href="#HNSWPRQ-also-encodes-the-remaining-approximation-error" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>프로덕트 잔차 양자화(PRQ)는 이전 근사에서 남은 오차를 인코딩하기 위해 추가 스테이지를 사용합니다. 첫 번째 PQ 근사 이후, 다른 스테이지가 그 잔차를 인코딩합니다. 스테이지가 많을수록 더 많은 정보를 유지하지만 인코딩, 학습, 검색 작업도 추가됩니다.</p>
<p>우리의 PRQ 구성은 m=96, nbits=8, nrq=2를 사용하여 두 개의 양자화 스테이지와 벡터당 192바이트 코드를 생성했습니다. 따라서 96바이트 PQ 구성과의 비교는 잔차 인코딩의 효과와 더 큰 코드 예산의 효과를 모두 측정합니다. 동일한 압축 비율에서의 비교가 아닙니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그림 2. SQ는 개별 차원을 양자화하고, PQ는 차원 그룹을 인코딩하며, PRQ는 잔차 오차를 인코딩하는 스테이지를 추가합니다. 이론적 코드 길이는 그래프, 코드북, 메타데이터, 정제 오버헤드를 제외합니다.</p>
<p>이 벤치마크에서 사용된 표현의 이론적 페이로드 크기는 다음과 같습니다:</p>
<table>
<thead>
<tr><th><strong>인덱스</strong></th><th><strong>테스트된 표현</strong></th><th><strong>벡터당 바이트 수</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>PQ의 코드 길이는 m × nbits / 8바이트이며, PRQ는 이 예산에 nrq를 곱합니다. 이러한 페이로드 크기는 HNSW 그래프, 코드북, 메타데이터, 선택적 정제 데이터를 제외합니다. 실제 인덱스 파일과 런타임 메모리는 더 큽니다.</p>
<p>벡터 표현은 그래프 자체에도 영향을 줄 수 있습니다. 양자화 오차는 구축 중 이웃 선택과 검색 중 후보 순서를 바꿀 수 있으므로, 동일한 그래프 파라미터를 사용한다고 해서 인덱스 유형 간에 동일한 연결이 보장되지는 않습니다.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">선택 과정에서 정제의 역할<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>양자화는 후보를 찾고 순위를 매기는 데 사용되는 거리에 영향을 줍니다. <strong>정제(refinement)</strong>는 양자화된 인덱스에 최종 순위 지정 단계를 위한 또 다른 표현을 제공합니다. 기본 인덱스가 후보를 검색하고, Milvus가 refine_type을 사용하여 이들의 거리를 다시 계산하며, 검색은 재순위화 후 최상위 TopK 결과를 반환합니다.</p>
<p>인덱스를 선택할 때 이러한 구분이 중요합니다. 기본 인코딩은 메모리 예산에 맞게 충분히 작을 수 있지만, 정제를 위해 유지되는 표현 때문에 전체 구성이 훨씬 커질 수 있습니다.</p>
<table>
<thead>
<tr><th><strong>파라미터</strong></th><th><strong>설정 시점</strong></th><th><strong>용도</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>인덱스 구축</td><td>정제를 활성화하고 정제 데이터를 유지합니다.</td></tr>
<tr><td>refine_type</td><td>인덱스 구축</td><td>재순위화에 사용되는 표현을 선택합니다.</td></tr>
<tr><td>ef</td><td>검색</td><td>그래프 검색의 범위를 제어합니다.</td></tr>
<tr><td>refine_k</td><td>검색</td><td>정제를 위해 TopK에 refine_k를 곱한 후보 수를 요청합니다.</td></tr>
</tbody>
</table>
<p>HNSW_SQ의 경우 정제 표현은 기본 sq_type보다 더 정밀해야 합니다. 예를 들어, SQ6는 SQ8 또는 FP32 정제를 사용할 수 있고, SQ8은 BF16, FP16 또는 FP32를 사용할 수 있습니다. FP32는 전체 정밀도 재순위화를 제공하지만, SQ8 정제는 여전히 표현 오차를 도입합니다.</p>
<p>refine_k는 TopK 대비 후보 수를 설정합니다. TopK=100이고 refine_k=4인 경우 기본 검색은 최대 400개의 후보를 요청받으며, 이 후보들은 재순위화를 거쳐 100개의 결과로 반환됩니다. 후보 집합이 클수록 정제가 초기 상위 100개 아래에 순위가 매겨진 실제 이웃을 복구할 기회가 더 많아집니다. 또한 검색, 거리 계산, 메모리 액세스 비용도 추가됩니다. 후보 집합에 포함되지 않은 이웃은 리랭커가 사용할 수 없습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그림 3. 양자화된 HNSW 검색과 더 높은 정밀도 정제의 개념적 워크플로우입니다. 기본 검색은 TopK에 refine_k를 곱한 후보를 요청하고, refine_type으로 재순위화한 다음 TopK 결과를 반환합니다.</p>
<p>ef와 refine_k는 이 프로세스의 서로 다른 부분을 다룹니다. ef를 늘리면 그래프 검색 범위가 넓어지고, refine_k를 늘리면 기본 인덱스가 재순위화할 후보를 더 많이 요청받습니다. 이 둘의 효과는 확장된 후보 집합을 찾는 비용을 포함해 함께 측정해야 합니다.</p>
<p>유지되는 정제 표현은 인덱스 저장 공간과 런타임 메모리 비용을 추가합니다. FP32 정제는 전체 정밀도 벡터에 대한 액세스를 필요로 하지만, 물리적 메모리 상주 여부는 메모리 매핑, 페이지 캐시, 로딩 동작, 액세스 패턴에 따라 달라집니다.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">벤치마크 구성<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>네 가지 인덱스 유형 전반에 걸쳐 선택된 구성을 비교하기 위해 동일한 데이터셋과 그래프 구축 파라미터를 사용했습니다. 테스트는 기본 인덱스와 정제를 통해 재현율을 회복하는 비용을 모두 살펴보았습니다.</p>
<table>
<thead>
<tr><th><strong>항목</strong></th><th><strong>구성</strong></th></tr>
</thead>
<tbody>
<tr><td>서버 및 클라이언트</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; 클라이언트와 서버가 동일한 머신에 있음</td></tr>
<tr><td>하드웨어</td><td>KVM 가상 머신; Intel Xeon Gold 6226R @ 2.90 GHz; 16 vCPU; 64 GB RAM; NUMA 노드 1개; AVX2 및 AVX-512 지원</td></tr>
<tr><td>시스템 및 스토리지</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; QEMU 가상 블록 디바이스; ext4; Docker 26.1.3; 추가 CPU, 메모리 또는 cpuset 제한 없음</td></tr>
<tr><td>데이터셋</td><td>VectorDBBench Cohere 1M; 저장된 벡터 100만 개; 쿼리 벡터 1,000개; 768차원</td></tr>
<tr><td>검색</td><td>COSINE; TopK=100; ef=128/256/512; 정제 활성화 시 refine_k=1/2/4/8</td></tr>
<tr><td>인덱스 구성</td><td>M=16, efConstruction=200; SQ8, SQ6, SQ4U; PQ: m=96, nbits=8; PRQ: 동일한 파라미터에 nrq=2 추가</td></tr>
</tbody>
</table>
<p>M은 그래프 연결성을 제어하고, efConstruction은 구축 중 후보 범위를 제어합니다. 각 표현에 대해 그래프를 개별적으로 최적화하는 대신 M은 16, efConstruction은 200으로 고정했습니다.</p>
<p>각 쿼리에 대해 <strong>Recall@100</strong>을 COSINE 정답(ground truth) 상위 100에 포함된 반환 벡터 ID의 비율로 계산한 다음, 1,000개 쿼리에 걸쳐 결과를 평균화했습니다. <strong>직렬 지연 시간</strong>은 쿼리를 순차적으로 실행하여 얻은 값입니다. <strong>최대 QPS</strong>는 동시성 부하 테스트에서 관찰된 최고 처리량이며, 해당 P95는 직렬 P95와 별도로 동일한 동시성 테스트에서 얻은 값입니다.</p>
<p>주요 구성은 동시성 수준 8, 16, 32에서 세 번 실행하여 테스트했으며, 주요 비교에서는 일반적으로 중앙값 QPS와 지연 시간을 보고했습니다. 파라미터 스윕은 동시성 수준 8과 16을 사용했으며 별도의 측정 시리즈로 진행했습니다. 따라서 동일한 구성이라도 주요 비교와 스윕 간에 값이 다를 수 있습니다.</p>
<p>리소스 측정에는 다음 정의가 사용됩니다:</p>
<ul>
<li><p><strong>메모리</strong>는 컬렉션 로드 전후의 컨테이너 메모리 증가분으로, docker stats --no-stream으로 측정합니다. 여기에는 할당 동작, 세그먼트 메타데이터, 페이지 캐시, 메모리 매핑과 같은 효과가 포함되며, 엄밀한 Milvus 프로세스 RSS는 아닙니다.</p></li>
<li><p><strong>인덱스 아티팩트</strong>는 구축 중 생성된 추가 인덱스 파일의 추정치이며, 인스턴스의 나머지 디스크 사용량은 제외합니다.</p></li>
<li><p><strong>구축 시간</strong>은 create_index부터 구축이 완료될 때까지의 시간이며, 데이터 수집은 제외합니다.</p></li>
</ul>
<p>클라이언트와 Milvus는 하나의 VM을 공유하며 CPU 리소스를 두고 경쟁했습니다. 결과는 호스트 간 네트워크 지연 시간을 제외합니다. 이러한 측정값은 이 환경 내에서 구성을 비교하기 위한 것으로, 다른 배포 환경의 규모를 산정하는 데 직접 사용해서는 안 됩니다.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">인덱스 비교가 보여주는 것<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>주요 비교는 구성된 ef=256을 사용했습니다. 정밀화 구성은 FP32와 refine_k=4를 사용했습니다. 구성된 ef를 일치시킨다고 해서 쿼리 작업이 동일해지지는 않습니다. 정밀화는 기본 검색에 더 큰 후보 집합을 요청한 다음 거리를 다시 계산합니다.</p>
<p>표에서 <strong>+ FP32</strong> 또는 <strong>+ SQ8</strong>은 정밀화 정밀도를 나타냅니다. 양자화된 인덱스 이름만 있는 경우 정밀화가 비활성화되었음을 의미합니다.</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>Concurrency</strong></th><th><strong>Serial P95</strong><br><strong>(ms)</strong></th><th><strong>P95 at peak</strong><br><strong>(ms)</strong></th></tr>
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
<p>표 1. 구성된 ef=256에서의 재현율 및 쿼리 성능. 각 피크 QPS 값은 고유한 동시성과 해당 P95 지연 시간을 가집니다.</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Memory</strong><br><strong>(MB)</strong></th><th><strong>Index artifacts</strong><br><strong>(MB)</strong></th><th><strong>Build time</strong><br><strong>(s)</strong></th></tr>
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
<p>표 2. 동일한 구성에 대한 리소스 측정값. 메모리 및 인덱스 아티팩트는 위에 정의된 대로 측정된 증가량입니다.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8은 강력한 첫 번째 압축 옵션이었습니다</h3><p>정밀화가 없는 SQ8은 재현율을 FP32 기준에 가깝게 유지했습니다: 0.9761 대 0.9807로, <strong>0.46퍼센트 포인트</strong> 차이입니다. 피크 처리량은 614.8 QPS 대비 793.1 QPS로 약 1.29배 높았지만, 피크는 서로 다른 동시성 수준에서 발생했습니다.</p>
<p>로딩 후 메모리 증가량은 3,217 MB에서 1,006 MB로 줄어들어 FP32 기준의 <strong>31.3%</strong>에 해당하며, 약 68.7% 감소입니다. 인덱스 아티팩트는 3,071 MB에서 874 MB로 줄었고, 빌드 시간은 284.7초에서 161.5초로 줄었습니다. 재현율 차이를 수용할 수 있는 워크로드의 경우 SQ8은 평가해 볼 만한 유용한 첫 번째 구성입니다.</p>
<p>더 낮은 SQ 비트 폭은 균형을 더욱 이동시켰습니다:</p>
<table>
<thead>
<tr><th><strong>SQ type</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Memory</strong><br><strong>(MB)</strong></th><th><strong>Artifacts</strong><br><strong>(MB)</strong></th><th><strong>Build</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>표 3. ef=256에서 정밀화가 없는 SQ 구성. 지연 시간은 직렬이며, 메모리 및 아티팩트 크기는 MB 단위입니다.</p>
<p>SQ6은 SQ8 대비 메모리를 178 MB 더 절약했지만, 재현율은 약 2.0퍼센트 포인트 하락했고 피크 처리량은 거의 변하지 않았습니다. SQ4U는 더 높은 처리량과 더 낮은 메모리 사용량을 제공했으며 재현율은 0.8861이었습니다. 더 낮은 비트 구성은 추가 압축을 제공하지만, 그 손실을 정당화하는 품질 요구 사항이나 이를 회복할 방법이 필요합니다.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ와 PRQ는 더 작은 코드에 대해 서로 다른 절충안을 만들었습니다</h3><p>정밀화 없이 테스트한 PQ 구성은 446 MB로 가장 작은 메모리 증가량을 보였으며 Recall@100은 0.6083이었습니다. PRQ의 더 큰 코드 예산은 재현율을 0.7869로 개선했고 516 MB를 사용했습니다. 둘 다 이 설정에서 SQ8보다 훨씬 작았으며, 테스트한 TopK에서 훨씬 낮은 재현율을 보였습니다.</p>
<p>빌드 비용은 둘을 더욱 갈라놓았습니다. PQ는 빌드하는 데 363.3초가 걸렸고, PRQ는 5,378.4초, 약 89.6분이 걸렸습니다. PRQ의 추가 단계는 일부 정보를 복구했지만 이 테스트에서 구축 비용이 많이 들었습니다. 이러한 비용은 인덱스를 자주 재구축해야 하거나 짧은 배포 기간에 맞춰야 할 때 중요합니다.</p>
<p>이 결과는 이러한 특정 코드 예산을 설명합니다. PQ에 대한 고정된 재현율 상한이나 PRQ의 고유한 빌드 시간을 확립하는 것은 아닙니다. m, nbits 또는 nrq를 변경하면 비교 결과가 달라질 수 있습니다.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">FP32 정밀화가 리소스 비교를 변경했습니다</h3><p>refine_k=4에서 SQ8에 FP32 정밀화를 적용하면 Recall@100이 0.9881에 도달했지만 메모리 증가량은 3,975 MB로 올라가 3,217 MB인 FP32 HNSW 기준을 초과했습니다. PQ는 3,422 MB에서 0.9667에 도달했고, PRQ는 3,508 MB에서 0.9869에 도달했습니다.</p>
<p>PRQ는 또한 긴 빌드 시간과 더 높은 쿼리 지연 시간을 유지했습니다. 정밀화를 적용하면 해당 운영 지점에서 420.4 피크 QPS와 109.5 ms P95를 제공했습니다. 정밀화는 더 높은 재현율을 가능하게 했지만, 기본 코드만 비교하면 결과 구성의 비용을 크게 과소평가하게 됩니다.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">어떤 조정이 재현율을 회복했는가<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>기본 비교는 한 세트의 검색 매개변수에서의 절충안을 식별합니다. 다음 스윕은 구성이 요구되는 재현율을 충족하지 못할 때 무엇을 변경해야 하는지 테스트합니다.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">그래프 검색 범위를 넓히는 것이 테스트한 PQ 인코딩보다 SQ8에 더 도움이 되었습니다</h3><table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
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
<p>표 4. 구성된 ef가 증가함에 따른 Recall@100. 정밀화 구성은 FP32와 refine_k=4를 사용합니다.</p>
<p>정밀화 구성은 이 스윕의 모든 지점에서 재순위화를 위해 400개의 후보를 요청했습니다. 구성된 ef 값만으로는 전체 검색 및 재순위화 비용을 설명할 수 없습니다.</p>
<p>정밀화가 없는 FP32 HNSW와 SQ8은 ef가 증가함에 따라 계속해서 재현율을 확보했습니다. <strong>SQ8은 정밀화 없이 ef=512에서 0.9844에 도달하여</strong>, 이 워크로드에서 0.98 재현율을 초과하는 한 가지 옵션으로 더 넓은 검색을 가능하게 했습니다.</p>
<p>테스트한 PQ 구성은 0.6068에서 0.6088로만 개선된 반면, PRQ는 0.7816에서 0.7896으로 개선되었습니다. 정밀화되지 않은 이러한 구성의 경우 이 범위에서 더 넓은 검색은 추가 재현율을 거의 생성하지 않았습니다. 이러한 정체는 다른 인코딩 예산이나 정밀화를 평가해야 하는 이유입니다. 이는 모든 재현율 손실의 단일 원인을 분리하는 것은 아닙니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그림 4. 별도의 매개변수 스윕에서 구성된 ef에 따른 피크 QPS. 정밀화 구성은 FP32와 refine_k=4를 사용합니다.</p>
<p>더 넓은 검색은 일반적으로 처리량을 감소시켰습니다. ef 증가는 결과적인 재현율 이득이 지연 시간 및 처리량 비용만큼 가치가 있을 때 유용합니다.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">더 많은 정밀화 후보가 재현율을 개선하고 처리량을 감소시켰습니다</h3><p>FP32 정밀화를 활성화하고 ef=256으로 구성했을 때, refine_k를 증가시키면 다음과 같은 재현율 결과가 나왔습니다:</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>표 5. FP32 정밀화에서 다양한 refine_k 값에 따른 Recall@100.</p>
<p>PQ는 가장 큰 개선을 보여 refine_k=1에서 0.8629에서 8에서 0.9848로 상승했습니다. FP32 정밀화에 더 많은 후보를 전달하면 이 인코딩의 최종 결과가 크게 개선되었습니다.</p>
<p>PRQ는 0.9704에서 0.9931로 개선된 반면, 피크 QPS는 560.1에서 270.9로 떨어졌고 직렬 P95는 12.3 ms에서 24.5 ms로 상승했습니다. SQ8은 refine_k=1과 2 모두에서 0.9807을 기록한 후 8에서 0.9940에 도달했습니다. 피크 QPS는 스윕 전반에 걸쳐 768.6에서 443.0으로 떨어졌습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그림 5. 별도의 매개변수 스윕에서 구성된 ef=256에서 refine_k에 따른 피크 QPS. 세 가지 구성 모두 FP32 정밀화를 사용합니다.</p>
<p>FP32 정밀화는 또한 SQ 비트 폭 간의 재현율 격차를 좁혔습니다. refine_k=4 및 8에서 각각 Recall@100은 다음과 같았습니다:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0.9830 및 0.9899.</p></li>
<li><p><strong>SQ6:</strong> 0.9875 및 0.9936.</p></li>
<li><p><strong>SQ8:</strong> 0.9881 및 0.9940.</p></li>
</ul>
<p>이러한 구성은 유사한 재현율에 접근했지만 FP32 데이터를 유지하는 것은 여전히 비용이 많이 들었습니다. SQ4U의 메모리 증가량은 정밀화 없이 608 MB에서 FP32 정밀화로 3,564 MB로 상승했습니다. 기본 인덱스의 더 낮은 정밀도는 전체 정밀도 정밀화 데이터가 포함되면 동일한 메모리 이점을 유지하지 못했습니다.</p>
<p>SQ 매개변수 스윕은 또한 더 낮은 비트의 기본 인코딩이 FP32 정밀화에서 처리량 이점을 유지할 수 있음을 보여주었습니다. 구성된 ef=256 및 refine_k=8에서 측정된 구성은 다음과 같았습니다:</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>Memory (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>표 6. 구성된 ef=256 및 refine_k=8에서 FP32 정밀화를 사용한 SQ 구성. QPS 값은 SQ 매개변수 스윕에서 가져온 것이며, 메모리는 로딩 후 컨테이너 증가량입니다.</p>
<p>SQ4U는 처리량 이점을 유지했지만 0.9899의 재현율은 엄격한 0.99 최소 기준을 충족하지 못했습니다. 이는 동일한 재현율 비교가 아니라 근접한 재현율 지점입니다. 더 낮은 비트의 SQ는 FP32 정밀화가 메모리 절감의 상당 부분을 흡수하더라도 처리량이 중요할 때 여전히 평가할 가치가 있습니다.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">정밀화 정밀도는 비용을 제어하는 또 다른 방법을 제공했습니다</h3><p>FP32는 정밀화 표현의 한 가지 선택입니다. ef=256 및 refine_k=4에서 SQ6 및 SQ4U에 대한 SQ8 정밀화도 테스트했습니다:</p>
<table>
<thead>
<tr><th><strong>Base + refinement</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Memory</strong><br><strong>(MB)</strong></th><th><strong>Artifacts</strong><br><strong>(MB)</strong></th><th><strong>Build</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>표 7. 정밀화 정밀도 비교. P95는 직렬 지연 시간이며, 메모리 및 아티팩트 크기는 MB 단위입니다.</p>
<p>SQ6의 경우 정밀화를 FP32에서 SQ8로 전환하면 메모리 증가량이 3,764 MB에서 <strong>1,555 MB</strong>로 줄어든 반면, 재현율은 0.9875에서 <strong>0.9818</strong>로 떨어져 0.57퍼센트 포인트 차이가 났습니다. 피크 QPS는 이러한 측정에서 유사했습니다. 이 구성은 메모리 절감의 상당 부분을 유지하면서 0.98 재현율 임계값을 충족했습니다.</p>
<p>SQ8 정밀화를 사용한 SQ4U는 1,381 MB를 사용했고 0.9779의 재현율에 도달했습니다. 이는 해당 재현율로 충분할 때 유용할 수 있지만, 이러한 설정에서는 엄격한 0.98 임계값을 충족하지 못했습니다. 정밀화 정밀도와 후보 수를 함께 선택하십시오. 가장 높은 정밀도의 표현은 애플리케이션이 필요로 하고 감당할 수 있는 수준을 초과할 수 있습니다.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">이 실험들이 입증하지 못하는 것</h3><p>이 벤치마크는 Cohere 1M의 768차원 벡터, COSINE 및 TopK=100을 다룹니다. M, efConstruction, m, nbits 또는 nrq를 스윕하지 않았으며 BF16 및 FP16 인코딩도 테스트하지 않았습니다. VM은 QEMU 가상 블록 디바이스를 노출했으므로 물리적 스토리지 유형과 호스트 수준 I/O 경합은 관찰할 수 없었습니다.</p><p>실험에서는 또한 스칼라 필터, 하이브리드 검색, 지속적인 삽입 및 삭제, 컴팩션, 클러스터 배포, 멀티테넌트 경합을 제외했습니다. 벡터 분포, 차원, 메트릭, TopK 값, 하드웨어가 다르면 결과가 달라질 수 있습니다. 이러한 측정 결과는 테스트할 가치가 있는 구성을 좁혀 주지만, 보편적으로 최적인 인덱스를 결정하지는 않습니다.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">워크로드에 맞는 인덱스 선택<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>첫 번째 결정은 애플리케이션이 실제로 사용하는 TopK에서 허용 가능한 최소 결과 품질입니다. 그 다음에는 처리량, 동시 지연 시간, 메모리, 인덱스 저장 공간, 빌드 시간 요구 사항을 기준으로 전체 구성을 비교해야 합니다.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">완전한 정밀도 기준이 필요하면 HNSW부터 시작하세요</h3><p>양자화 전에 고정된 M과 efConstruction 아래에서 ef를 스위핑하며 FP32 HNSW를 사용하여 재현율과 지연 시간을 설정하십시오. 이렇게 하면 양자화된 구성이 재현율 손실이나 추가 리파인먼트 작업을 정당화할 만큼 충분한 리소스를 절약하는지 판단하는 기준을 얻을 수 있습니다.</p>
<p>메모리가 허용되고 재현율 요구 사항이 까다롭다면 해당 기준을 최종 비교에 유지하십시오. 하나의 FP32 재현율 지점을 능가하는 리파인먼트된 양자화 구성은 더 많은 후보 검색과 리랭킹 작업을 수행하고 있을 수 있습니다. 결과적인 서비스 성능도 함께 비교하십시오.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">균형 잡힌 재현율과 리소스 사용을 원한다면 SQ8을 먼저 평가하세요</h3><p>이 벤치마크 기준으로 리파인먼트가 없는 SQ8은 유용한 첫 번째 압축 후보입니다. 필요한 재현율을 충족한다면 메모리와 빌드 시간 절약 덕분에 해당 구성을 간단히 채택할 수 있습니다. 재현율이 부족하다면 더 복잡한 인코딩을 선택하기 전에 더 넓은 검색과 리파인먼트를 비교해 보십시오.</p>
<p>다음 측정 구성들은 ef=256에서 Recall@100 0.98 부근에 위치합니다. 이들은 서로 다른 재현율 수준과 측정 시리즈에 걸쳐 있으므로, 동일 재현율 벤치마크가 아니라 목표값 주변에서의 비교입니다.</p>
<table>
<thead>
<tr><th><strong>구성</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>최대 QPS</strong></th><th><strong>메모리</strong><br><strong>(MB)</strong></th><th><strong>아티팩트</strong><br><strong>(MB)</strong></th></tr>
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
<p>표 8. ef=256에서 Recall@100 0.98 주변의 측정 구성들. 메모리와 아티팩트 크기는 MB 단위이며, QPS 값은 해당 측정 시리즈에서 가져온 것입니다.</p>
<p><strong>0.9761이 충분하다면</strong>, 리파인먼트가 없는 SQ8은 FP32 기준 대비 상당한 절약과 더 높은 최대 처리량을 제공했습니다. 엄격한 <strong>0.98 최소 기준</strong>에서는 해당 행과 refine_k=2의 PRQ는 자격을 충족하지 못합니다. SQ8 리파인먼트를 사용하는 SQ6이 또 다른 후보입니다. FP32 리파인먼트 데이터를 유지하는 구성들보다 훨씬 적은 메모리로 0.9818을 달성했습니다.</p>
<p>또한 이전 스위프에서 0.9844를 달성한 <strong>ef=512에서 리파인먼트가 없는 SQ8</strong>도 포함하십시오. 표의 고정된 ef=256은 0.98을 초과하기 위해 리파인먼트가 필요하다는 것을 의미하지 않습니다. 필요한 재현율과 동시 지연 시간에서 더 넓은 검색과 리파인먼트를 비교하십시오.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">메모리 제한이 더 빡빡하다면 추가 압축 비용을 테스트하세요</h3><p>SQ6, SQ4U, PQ, PRQ는 기본 표현을 줄이는 추가 옵션을 제공합니다. 수용 가능한 재현율에 따라 후보를 선택한 다음 더 넓은 검색이나 리파인먼트가 필요한지 측정하십시오. 유지되는 리파인먼트 데이터를 메모리 및 저장 공간 예산에 포함하십시오.</p>
<p>다운스트림 리랭커로 전달되는 검색 단계의 경우, 해당 모델에 실제로 전달되는 숏리스트 크기에서 후보 커버리지를 테스트하고 전체 파이프라인을 평가하십시오. 이러한 Recall@100 결과는 훨씬 더 큰 숏리스트가 얼마나 잘 작동할지를 입증하지 않습니다. 다운스트림 모델은 검색된 후보의 순서를 바꿀 수 있지만, 검색에서 누락된 관련 항목을 복구할 수는 없습니다.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">재빌드가 빈번하다면 결정에 구축 비용을 포함하세요</h3><p>인덱스 재빌드가 빈번하다면 쿼리 성능이 허용 가능하더라도 구성의 오프라인 비용 때문에 배제될 수 있습니다. 테스트된 PRQ 빌드는 리파인먼트 없이 약 89.6분이 걸렸으며, 이 환경에서 SQ 및 PQ 구성은 수초에서 수분이 걸렸습니다. 비교에 SQ와 대체 PQ 예산을 포함하고 PRQ 구성이 실제 빌드 시간 범위에 맞는지 확인하십시오.</p>
<p>후보 목록을 확보한 후에는 필요한 재현율에 맞춰 ef, refine_type, refine_k를 조정하십시오. PQ와 PRQ의 경우 이 벤치마크의 값을 기본값으로 취급하지 말고 인코딩 매개변수도 테스트하십시오. 동시성과 해당 P95/P99와 함께 QPS를 기록한 다음 대상 환경에서 메모리, 인덱스 아티팩트, 빌드 시간을 확인하십시오.</p>
<p>HNSW 변형은 벡터 정밀도와 검색 비용의 균형을 맞추는 다양한 방법을 제공합니다. 전체 검색 경로가 워크로드의 품질 및 리소스 요구 사항을 충족하는 구성을 선택하고, 이러한 결과를 활용하여 먼저 실행할 가치가 있는 실험을 선택하십시오.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">실험 코드 및 참조 문서</h3><ul>
<li><p>실험 스크립트 및 결과: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
