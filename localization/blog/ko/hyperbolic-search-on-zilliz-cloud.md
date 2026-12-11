---
id: hyperbolic-search-on-zilliz-cloud.md
title: Zilliz Cloud에서의 Hyperbolic 검색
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
  쿼리 시간에 한 번의 부호 변환과 수집 시 중심화만으로 Zilliz Cloud는 쌍곡 임베딩을 약 4ms 만에 recall@10 약
  0.98의 정확도로 검색합니다.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>이 글은 벡터 검색에서의 하이퍼볼릭 임베딩에 관한 4부작 시리즈 중 3부입니다. 밀버스와 질리즈 클라우드에서 일반 내적으로 이를 검색하는 방법과 언제 사용할 가치가 있는지 다룹니다. 이 포스트에서는 질리즈 클라우드에서 재현율, 용량, 지연 시간을 측정합니다.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">1부</a>에서는 일반 내적이 왜 작동하는지 설명하고,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2부</a>에서는 밀버스에서 실행하며,
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">4부</a>에서는 하이퍼볼릭 모델과 CLIP을 비교합니다.</em></p>
<p><a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">1부</a>에서 간단히 요약하겠습니다. 각 하이퍼볼릭 임베딩은 그릇 모양의 표면인 <em>로렌츠 쌍곡면</em> 위의 513개 숫자입니다. 첫 번째 숫자는 그릇을 따라 올라간 점의 <strong>높이</strong>이며,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> 중심으로부터의 거리인 <em>반경</em>에 따라 증가합니다:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>이 곡선은 옆에서 본 그릇입니다. 중심에서 어떤 방향으로든 멀어지면(가로축) 첫 번째 숫자인 높이가 증가합니다(세로축). 세로축은 3.1부터 시작하므로 곡선이 과장되어 보입니다. 모든 점은 최소 3.16 높이에 있으며, 그래서 원시 높이 값은 모두 3.2 부근에 분포합니다.</span>
  </span>
</p>
<p>하이퍼볼릭 검색은 일반적이고 정규화되지 않은 내적 검색을 제공하는 모든 데이터베이스에서 실행됩니다. 쿼리 높이의 부호를 바꾸면 데이터베이스의 상위 결과가 정확히 하이퍼볼릭 상위 결과가 됩니다. 저장된 모든 문서에서 코퍼스 평균 높이를 빼면(<em>센터링</em>) 벡터가 재순위화 없이도 잘 인덱싱됩니다. 자체 호스팅 밀버스에서 HNSW는 recall@10 0.996에 도달했습니다(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2부</a>).</p>
<p>이 포스트는 동일한 벡터가 관리형 서비스에서 어떻게 작동하는지 묻습니다. Hyper3-CLIP V1이 513차원 벡터로 임베딩한 약 128만 개의 ImageNet 이미지(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>)를 사용합니다. 재현율은 얼마나 되고, 용량은 얼마나 되며, 속도는 얼마나 빠를까요?</p>
<p>요약하자면, 센터링된 상태에서 단일 검색은 약 4ms 내에 recall@10 약 0.98에 도달합니다. 숏리스트와 재순위화를 사용하면 약간 더 큰 지연 시간으로 0.999에 도달합니다. 그리고 1 CU 클러스터에는 이러한 벡터가 최소 280만 개 들어갑니다.</p>
<h2 id="A-managed-index" class="common-anchor-header">관리형 인덱스<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>질리즈 클라우드에서는 인덱스 유형을 선택하거나 HNSW의 <code translate="no">ef</code> 또는 IVF의 <code translate="no">nprobe</code>를 조정하지 않습니다. 서비스가 인덱스를 선택하고 관리해 줍니다(<em>AUTOINDEX</em>). 또한 1부터 10까지의 단일 검색 <code translate="no">level</code>을 제공합니다. 레벨이 높을수록 더 깊이 검색하여 지연 시간은 다소 늘어나지만 재현율이 향상됩니다. 인덱스를 빌드할 때 <em>빌드 레벨</em>도 선택하는데, 이는 저장 용량과 정밀도를 맞바꿉니다(<a href="https://docs.zilliz.com/docs/tune-index-build-level">인덱스 빌드 레벨 튜닝</a>).</p>
<p>우리는 <code translate="no">aws-eu-west-1</code> 리전의 <a href="https://docs.zilliz.com/docs/cu-types-explained">성능 최적화</a> 전용 클러스터에서 <a href="https://docs.zilliz.com/docs/tune-index-build-level">정밀도 우선</a> 빌드(<code translate="no">build_level=2</code>)를 사용했습니다. <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2부</a>의 전략 A(이미지당 513개 숫자 벡터 하나, 내적 검색)를 사용하여 원시 벡터와 센터링된 벡터를 나란히 로드하고 각각에 <code translate="no">level=10</code>에서 상위 10개를 요청했습니다. 또한 더 넓은 <em>숏리스트</em>를 요청하고 각 숏리스트에 실제 상위 10개가 몇 개 포함되어 있는지 확인했습니다. 숏리스트는 재순위화 단계가 작업할 대상이기 때문입니다. 각 ±는 95% 신뢰 구간입니다.</p>
<table>
<thead>
<tr><th></th><th>원시</th><th>센터링</th><th>향상</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>50개 결과 숏리스트에서 실제 상위 10개 발견</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… 200개 결과 숏리스트에서</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… 1,000개 결과 숏리스트에서</td><td>0.980 ± 0.004</td><td>0.999 초과</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>오른쪽으로 갈수록 더 큰 숏리스트(로그 스케일)를 의미하며, 위로 갈수록 그 안에 실제 상위 10개가 더 많이 포함된다는 뜻입니다. 센터링(파란색)은 일반 10개 결과 검색으로 상단 근처에서 시작합니다. 원시(주황색)는 1,000개 결과 숏리스트와 재순위화가 있어야 근접할 수 있습니다.</span>
  </span>
</p>
<p>센터링은 자체 호스팅 밀버스에서와 마찬가지로 관리형 인덱스에서도 중요합니다. 원시 상태에서는 서비스가 실제 상위 10개 중 0.147을 놓치지만, 센터링된 상태에서는 0.018만 놓칩니다. 이는 <strong>누락이 88% 감소</strong>함을 의미하며, 센터링된 벡터는 단일 요청으로 recall@10 0.982에 도달합니다. 센터링된 상태에서 10개 결과 검색은 원시 벡터가 1,000개 결과 숏리스트로 얻는 결과와 이미 동일합니다.</p>
<p>서비스가 반환하는 점수도 정확합니다. 센터링으로 인한 일정한 오프셋을 제거하면 일반적으로 정확한 로렌츠 점수와 0.000011 이내의 차이를 보입니다. 이는 10번째와 11번째 결과 사이의 일반적인 간격보다 <strong>약 10배 작은</strong> 값이므로 순서가 유지됩니다.</p>
<h2 id="Capacity" class="common-anchor-header">용량<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>우리는 성능 최적화 클러스터 유형에서 정밀도 우선 빌드를 선택했습니다. 이는 데이터 밀도를 최적의 재현율과 지연 시간으로 맞바꿉니다. 질리즈 클라우드 클러스터는 <em>CU</em>(컴퓨트 유닛, 클러스터 용량의 서비스 단위)로 크기가 정해집니다. 센터링된 컬렉션만 담은 새로운 1 CU 성능 최적화 클러스터에서 128만 개의 임베딩이 클러스터 용량의 34.2%를 사용했습니다.</p>
<p>80% <em>워터마크</em>(성장과 백그라운드 작업을 위한 여유를 두는 안전 여유)를 유지하면 CU당 최소 280만 개의 임베딩을 수용할 수 있습니다. <a href="https://zilliz.com/pricing">가격 계산기</a>를 사용하면 리전과 코퍼스 크기에 따른 월 비용으로 환산할 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>하나의 CU를 0~100% 막대로 나타냈습니다. 회색은 빈 클러스터의 오버헤드, 진한 파란색은 128만 개의 벡터, 연한 파란색은 80% 워터마크(주황색 선)까지 남은 여유 공간입니다.</span>
  </span>
</p>
<p>더 큰 데이터 세트는 규모에 따른 최적화의 이점을 얻을 수 있으므로, 이 값을 보수적인 최소 용량으로 간주하십시오. 추가 필드와 인덱스도 약간의 용량을 소비하므로, 항상 개념 증명 클러스터를 배포하여 요구 사항에 맞는 실제 용량을 측정하는 것이 좋습니다.</p>
<h2 id="Latency" class="common-anchor-header">지연 시간<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>우리는 클러스터와 동일한 AWS 리전인 <code translate="no">eu-west-1a</code>에 있는 c7i.large EC2 인스턴스(작은 AWS 가상 머신)에서 벤치마크를 실행했습니다. 이는 어떤 튜닝보다 중요합니다. 단순히 연결을 여는 것만 해도 같은 리전 내에서는 1.48ms(중앙값)이지만, 영국의 노트북에서는 15.04ms가 걸렸습니다. <strong>검색이 시작되기 전에 이미 10배 더 오래 걸립니다.</strong> 노트북에서는 모든 구성이 16~17ms로 측정되어 모두 동일해 보였습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>짧을수록 좋습니다. 노트북에서는 연결을 여는 것만 해도 측정한 어떤 검색보다 오래 걸려 구성 간 차이를 숨길 만큼 충분했습니다. 그래서 우리는 같은 리전 내에서 벤치마크를 진행했습니다.</span>
  </span>
</p>
<p>우리는 센터링된 전략 A와 <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2부</a>의 전략 B를 비교했습니다. 전략 B는 512개 숫자로 된 방향과 높이, 반경을 스칼라 필드로 저장하고, 코사인 검색으로 후보를 가져온 뒤 정확하게 재순위화합니다. 코사인 검색만으로는 실제 상위 10개 중 0.745만 찾을 수 있습니다. 각 항목이 중심에서 얼마나 떨어져 있는지 무시하기 때문입니다. 그러나 200개 후보에는 그중 0.999 이상이 포함되므로, 재순위화를 거치면 실제 상위 10개를 거의 모두 회복할 수 있습니다.</p>
<p>아래 수치는 같은 리전 내에서 측정한 결과입니다. 500개 프롬프트, 상위 10개, 3회 반복이며, 처음 50개 쿼리는 워밍업으로 버렸습니다. 모든 컬렉션은 정밀도 우선 빌드를 사용했고, 모든 구성은 동일한 세션에서 실행되었습니다. <em>p50</em>은 지연 시간의 중앙값이고, <em>QPS</em>는 초당 쿼리 수이며, <em>peak QPS</em>는 측정한 최고 처리량입니다. 중앙값은 실행마다 달라졌기 때문에 각 구성을 한 번에 하나의 쿼리로 네 번 실행했습니다. p50은 그 네 번의 실행 중앙값이고, recall@10과 peak QPS는 첫 번째 실행에서 가져왔습니다.</p>
<table>
<thead>
<tr><th>구성</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>A 센터링, level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A 센터링, level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B, 200개 후보, level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B, 1,000개 후보, level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>두 설계는 재현율과 속도를 맞바꿉니다. 센터링된 A는 <code translate="no">level=10</code>에서 recall@10 0.977에 3.75ms로 도달하며, recall@10 0.9를 넘는 구성 중 최고 처리량을 보였고, 가장 안정적이었습니다. 네 번의 실행에서 중앙값이 3.67ms에서 3.80ms 사이에서만 움직였습니다. B는 200개 후보에서 더 많은 결과(0.995)를 4.37ms에 찾지만 안정성은 떨어집니다. 중앙값이 3.80ms에서 5.19ms까지 범위가 넓었고, 최고 처리량은 23% 낮습니다. B의 레벨을 10으로 올리면 중앙값 기준 약 0.9ms가 더 추가되어 0.999에 도달합니다. 1,000개 후보도 약 2.2ms 더 추가되어 0.999를 제공합니다. 재순위화 자체는 저렴합니다. 같은 리전 내에서 200개 후보에 0.15ms, 1,000개 후보에 0.51ms가 걸렸습니다.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Zilliz Cloud 내부에서의 재순위화</h3><p>전략 B의 재순위화는 함수 체인으로 데이터베이스 안에서 실행할 수도 있습니다(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2부</a>에 코드가 있습니다). 그러면 애플리케이션은 하나의 요청을 보내고 자체 재순위화 코드 없이 하이퍼볼릭 상위 10개를 받습니다. 우리는 Milvus 3.0.1에서 함수 체인을 테스트했으므로, Zilliz 배포가 3.0.1 이상인지 확인하십시오.</p>
<p>우리는 동일한 세션, 동일한 컬렉션에서 애플리케이션 내 재순위화를 사용하는 B와 비교하여 측정했으며, 둘 다 <code translate="no">level=10</code>입니다:</p>
<table>
<thead>
<tr><th>구성</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>B, 애플리케이션 내 재순위화, 200개 후보</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B, 데이터베이스 내 재순위화, 200개 후보</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B, 애플리케이션 내 재순위화, 1,000개 후보</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B, 데이터베이스 내 재순위화, 1,000개 후보</td><td>0.999 초과</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>두 방식 모두 동일한 결과를 반환합니다. 200개 후보에서는 500개 쿼리 중 499개에서 동일한 상위 10개를, 1,000개 후보에서는 500개 중 497개에서 동일한 결과를 얻었습니다. 200개 후보에서는 두 방식이 비슷합니다. 데이터베이스 내 재순위화는 중앙값이 4.70ms로 5.27ms보다 낮았지만, 실행마다 중앙값이 겹쳤습니다(데이터베이스는 4.63~5.64ms, 애플리케이션은 4.67~6.10ms). 최고 처리량은 7% 낮았습니다. 1,000개 후보에서는 애플리케이션이 쿼리당 1,000개 결과를 받아 재순위화해야 하는 상황인데, 데이터베이스 내 재순위화가 모든 실행에서 더 빨랐습니다(6.41~7.39ms 대 7.67~8.89ms). 최고 처리량은 1.8배였습니다.</p><p>이것은 우리가 아직 설명하지 않은 방식으로 레벨에 따라 달라집니다. <code translate="no">level=1</code>에서 데이터베이스 내
rerank는 모든 실행에서 더 느렸으며, 중앙값 기준으로 200개 후보에서 약 1.1ms, 1,000개에서
1.6ms 더 느렸습니다. 데이터베이스 내에서 지연 시간은 200개 후보에서 <code translate="no">level=5</code>일 때 가장 낮았고
(4.11ms), 1,000개에서는 가장 높았습니다(10.14ms). 이는 모든 실행에서 동일했습니다. 자체
클러스터에서 몇 가지 레벨을 시도해 보세요.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">일반 코사인 인덱스와의 비교<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>하이퍼볼릭 검색은 기존 방식과 비교했을 때 어떤 비용이 들까요? 동일한 클러스터에 128만 개의 CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> 이미지 벡터(512차원, 코사인으로 검색, 동일한 precision-first 빌드)를 로드했습니다. 실제 CLIP 텍스트 쿼리를 사용하여 중앙화된 Strategy A와 동일한 실행에서 시간을 측정했습니다. 각 모델의 recall은 자체 정확한 상위 10개에 대해 측정됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>각 선은 검색 레벨이 올라감에 따라(왼쪽에서 오른쪽으로) 하나의 모델을 나타냅니다. 높이는 recall이고, 각 점 옆의 레이블은 중앙값 지연 시간입니다. 모든 레벨에서 지연 시간이 일치하므로 두 모델 모두 검색 비용이 동일합니다. 하이퍼볼릭 선은 더 낮은 곳에서 시작하며 CLIP에 근접하려면 level 10이 필요합니다.</span>
  </span>
</p>
<table>
<thead>
<tr><th>level</th><th>하이퍼볼릭, A 중앙화</th><th>p50</th><th>CLIP, 코사인</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>동일한 <code translate="no">level</code>에서 검색 비용은 동일합니다. 513차원 내적은 512차원 코사인보다 더 느리지 않습니다. 차이는 벡터 탐색의 난이도에 있습니다. CLIP은 <code translate="no">level=1</code>에서 recall@10이 0.972에 도달하지만, 중앙화된 하이퍼볼릭 벡터는 동일한 recall을 얻으려면 <code translate="no">level=10</code>이 필요합니다.</p>
<p>하이퍼볼릭 벡터가 항상 탐색하기 더 어려운 것은 아닙니다. HypRAG의 저자들은<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> 그들의 텍스트 모델인 HyTE-FH와 평면 기준 모델인 EucBERT를 Faiss의 HNSW로 인덱싱하여, 부호를 반전시킨 하이퍼볼릭 벡터가 <em>더</em> 안정적으로(recall@10 0.906 대 0.891) 그리고 더 빠르게 발견되었다고 보고합니다. 그들은 중앙화를 수행하지 않았으며, 우리는 그들의 벡터에 대해 중앙화를 측정하지 않았습니다. 그들의 모델, 데이터, 인덱스는 우리와 다르므로 두 결과는 충돌하지 않습니다. 벡터 탐색의 용이성은 그것을 만든 모델에 따라 달라집니다. 여러분의 벡터를 직접 측정해 보세요.</p>
<h2 id="Takeaway" class="common-anchor-header">핵심 정리<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>관리형 인덱스에서도 중앙화는 필수입니다.</strong> 중앙화 없이는 Zilliz Cloud가 7개 중 1개 이상의 실제 이웃을 놓칩니다. 중앙화를 적용하면 서비스는 rerank 없이 한 요청에서 recall@10 0.982에 도달하며, 검색당 약 4ms가 걸립니다.</li>
<li><strong>용량은 예측 가능합니다.</strong> 1 CU 클러스터는 80% 워터마크에서 이러한 513차원 벡터를 최소 280만 개 저장할 수 있습니다.</li>
<li><strong>하이퍼볼릭의 비용.</strong> 동일한 클러스터의 일반 CLIP 코사인 인덱스와 비교할 때, 주어진 레벨에서 각 검색 비용은 동일합니다. CLIP의 recall을 맞추려면 중앙값 기준 0.61ms가 더 들고 최대 처리량이 23% 낮아집니다(소형 테스트 클러스터에서 여전히 2,000 QPS 이상).</li>
</ul>
<p>어떤 설계를 배포할지는 가장 필요한 것이 무엇인지에 따라 달라집니다. 두 경우 모두 precision-first 빌드를 사용하고 Strategy A에서는 문서를 중앙화하세요.</p>
<table>
<thead>
<tr><th>목표</th><th>설계</th><th>설정</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>가장 단순함; 가장 낮고 일정한 지연 시간; 최고 처리량</td><td>A, 중앙화</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>최고 recall</td><td>B, 200개 후보, 애플리케이션에서 rerank</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>최고 recall, 애플리케이션에 rerank 코드 없음</td><td>B, 200개 후보, 데이터베이스에서 rerank</td><td><code translate="no">level=10</code>, Milvus 3.0.1 이상</td><td>0.999</td></tr>
</tbody>
</table>
<p>후보 선정 및 rerank(shortlist-and-rerank)는 약 0.02의 추가 recall을 얻는 대신 일부 지연 시간과 처리량을 소모합니다. rerank를 수행하는 두 위치는 500개 중 499개 쿼리에 대해 동일한 상위 10개를 반환합니다. 검색 <code translate="no">level</code> 설정은 요청 시 매개변수이므로 인덱스를 다시 구축하지 않고도 다양한 레벨을 실험할 수 있습니다.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">파트 4</a>에서는 하이퍼볼릭 순위가 가질 만한 가치가 있는지 묻습니다.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>논문과 코드는 이 숫자를 <em>시간 좌표</em>라고 부릅니다. 로렌츠 모델은 특수 상대성 이론에서 수학을 차용했는데, 특수 상대성 이론에서는 하나의 좌표가 시간이고 나머지는 공간입니다. 여기에는 시간이 관련되지 않습니다. 이 시리즈에서 그 이름은 2부의 Strategy B에 있는 필드 이름 <code translate="no">h_time</code>에만 남아 있습니다. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
