---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: GPU가 벡터 검색에서 항상 CPU보다 빠를까? DGX Spark에서의 Milvus 벤치마크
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
  DGX Spark에서 4개의 Milvus 인덱스를 벤치마킹했습니다. CPU HNSW는 단일 쿼리 지연 시간에서 우위를 보였고, GPU 브루트
  포스는 정확 검색과 배치 처리에서 선두를 차지했습니다. 먼저 테스트해야 할 사항은 다음과 같습니다.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>RAG 파이프라인에서 이미 임베딩과 LLM 추론을 GPU에서 실행하고 있다면, 벡터 검색도 GPU에서 실행해야 할까요?</p>
<p>그렇다고 답하는 것이 자연스러워 보이며, 많은 Milvus 사용자가 시도합니다. 그런데 일부 사용자는 놀라게 됩니다. GPU 인덱스로 전환하고 쿼리를 한 번에 하나씩 계속 보내면 검색 속도가 빨라지지 않고, 오히려 느려지는 경우도 있습니다. 우리는 <a href="https://milvus.io/community">Milvus 커뮤니티</a>에서 이런 질문을 자주 접합니다. “이미 GPU 비용을 지불했는데, GPU 인덱스가 CPU 인덱스보다 검색도 더 빠르지 않을까요?”</p>
<p>이에 답하기 위해, 우리는 <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a>에서 100만 개의 768차원 벡터를 대상으로 네 가지 Milvus 인덱스를 벤치마킹했습니다. 요청당 쿼리 벡터 1개 또는 256개를 한 번에 보내는 방식으로 테스트했습니다. 답은 쿼리가 도착하는 방식과 어떤 인덱스를 사용하는지에 따라 달라집니다.</p>
<p>각 워크로드에 대해 가장 먼저 테스트해볼 것을 정리하면 다음과 같습니다 (NQ는 한 요청의 쿼리 벡터 수입니다):</p>
<ul>
<li><p><strong>요청당 쿼리 1개, 근사 결과 허용: <a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a>로 시작하세요.</strong> HNSW와 <a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> 모두 약 99.3%의 재현율을 보였으며, CPU HNSW는 요청당 평균 6.6ms, GPU CAGRA는 7.9ms였습니다.</p></li>
<li><p><strong>요청당 쿼리 1개, 정확한 결과 필요: GPU가 있다면 <a href="https://milvus.io/docs/gpu-brute-force.md">GPU brute force</a>로 시작하세요.</strong> GPU brute force와 <a href="https://milvus.io/docs/flat.md">CPU FLAT</a> 모두 정확한 상위 K개를 반환합니다. GPU brute force는 요청당 평균 57.5ms, CPU FLAT는 102.5ms였습니다.</p></li>
<li><p><strong>한 번에 제출할 큰 배치(NQ = 256): GPU brute force로 시작하세요.</strong> GPU brute force는 초당 약 4,495개의 쿼리 벡터를 처리하여 네 인덱스 중 가장 높은 처리량으로 정확한 결과를 반환했습니다. 근사 결과로 충분하다면 초당 약 1,748개를 처리한 GPU CAGRA와 비교해보세요.</p></li>
</ul>
<p>여기서 질문이 생깁니다. 요청당 쿼리가 하나일 때, 그래프 인덱스에서는 CPU가 더 빨랐고 전체 스캔에서는 GPU가 더 빨랐던 이유는 무엇일까요? 이를 설명하려면 각 인덱스가 어떤 벡터를 비교하는지, 그리고 그 비교 중 얼마나 많은 작업이 동시에 실행될 수 있는지 살펴봐야 합니다. 먼저 원리부터 설명한 다음, 이 세 가지 결론의 기반이 된 벤치마크를 살펴보겠습니다.</p>
<p>이미 GPU 인덱스로 전환했는데 속도 향상이 없었나요? <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>GPU 인덱스가 CPU보다 빠르지 않을 때 확인할 사항</strong></a>으로 건너뛰세요.</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">벡터 검색에서 CPU가 GPU보다 때때로 더 빠른 이유<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">FLAT, IVF 및 그래프 인덱스가 작업을 결정하는 방식</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">벡터 검색</a>은 쿼리 벡터와 가장 유사한 K개의 벡터, 즉 상위 K개 결과를 찾습니다. 인덱스는 어떤 벡터를 비교할지와 그 방법을 결정하고, CPU 또는 GPU가 비교를 수행합니다.</p>
<p>FLAT은 brute-force 검색입니다. 쿼리 벡터를 컬렉션의 모든 벡터와 비교한 다음 가장 가까운 K개를 유지합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="그림 1: FLAT은 쿼리 벡터를 모든 벡터와 비교한 후 가장 가까운 K개를 유지합니다" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>그림 1: FLAT은 쿼리 벡터를 모든 벡터와 비교한 후 가장 가까운 K개를 유지합니다</span>
  </span>
</p>
<p>q와 A 사이의 단일 비교를 자세히 보면, 거리가 차원별로 계산된 다음 합산됩니다. 따라서 단일 비교도 병렬로 실행될 수 있는 작업으로 나뉩니다.</p>
<p>전체 컬렉션과 비교하는 것은 많은 계산을 의미할 수 있습니다. <a href="https://milvus.io/docs/ivf-flat.md">IVF 인덱스</a>는 유사한 벡터를 미리 클러스터로 그룹화하여 이 작업을 줄입니다. 쿼리는 일반적으로 가장 가까운 몇 개의 클러스터만 검색하며, 그 안의 비교는 여전히 병렬로 실행될 수 있습니다.</p>
<p>HNSW(<a href="https://arxiv.org/abs/1603.09320">Malkov and Yashunin, 2018</a>) 및 CAGRA(<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>)를 포함한 그래프 인덱스는 연결을 단계별로 따라가며 검색합니다. 각 라운드는 쿼리와 가까울 가능성이 있는 후보 벡터 집합을 비교한 다음 다음에 이동할 위치를 결정합니다. 한 라운드 내의 비교는 동시에 실행될 수 있지만, 다음 라운드가 방문할 벡터는 이번 라운드의 결과에 따라 달라집니다.</p>
<p>따라서 인덱스는 어떤 벡터가 검사되는지와 해당 작업 중 얼마나 많은 부분이 한 번에 실행될 수 있는지를 모두 결정합니다.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">CPU와 GPU가 각각 잘하는 것</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="그림 2: 동일한 벡터 비교 집합을 CPU와 GPU가 처리하는 방식" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>그림 2: 동일한 벡터 비교 집합을 CPU와 GPU가 처리하는 방식</span>
  </span>
</p><p>CPU의 범용 코어는 결정을 수반하는 작업을 처리합니다. 예를 들어 그래프 검색에서 이전 라운드의 결과에 따라 다음에 방문할 벡터를 선택하는 작업이 여기에 해당합니다. GPU는 여러 계산 유닛에서 동시에 동일한 종류의 연산을 실행합니다. 예를 들어 배치 단위 벡터의 거리 계산이 이에 해당합니다.</p>
<p>그렇기 때문에 하드웨어만으로는 문제가 결정되지 않습니다. CPU의 HNSW는 컬렉션의 일부만 방문하므로, 모든 벡터를 스캔하는 GPU를 이길 수 있습니다. <strong>인덱스가 수행할 작업량을 결정하고, 프로세서가 그 작업이 완료되는 방식을 결정합니다.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">배칭(Batching)이 GPU에 더 많은 병렬 작업을 제공하는 방법</h3><p>지금까지는 한 번에 하나의 쿼리 벡터를 살펴봤습니다. 이는 지식 베이스 Q&amp;A에서 흔히 볼 수 있는 패턴입니다. 사용자가 질문을 하면 시스템이 검색을 한 번 실행합니다. 다른 워크로드에서는 이미 벡터 배치를 확보하고 있습니다. 예를 들어 밤새 사용자 그룹을 위한 추천을 생성하는 경우가 그렇습니다. 이러한 벡터는 <a href="https://milvus.io/docs/single-vector-search.md">하나의 검색 요청</a>으로 Milvus에 함께 전달될 수 있습니다. NQ는 단순히 <code translate="no">data</code>에 전달하는 벡터의 수입니다.</p>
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
    <span>그림 3: NQ = 4일 때 비교 작업이 여러 쿼리에서도 병렬로 실행될 수 있습니다. NQ는 하나의 요청에 포함된 쿼리 벡터의 수입니다.</span>
  </span>
</p>
<p>배치 요청에서는 각 쿼리가 여전히 자신의 상위 K를 찾지만, 두 번째 쿼리가 첫 번째 쿼리가 끝날 때까지 기다릴 필요는 없습니다. 이제 요청에는 동시에 실행될 수 있는 훨씬 더 많은 거리 계산이 포함됩니다.</p>
<p>CPU와 GPU 모두 이러한 추가 병렬성을 활용할 수 있지만, GPU에는 훨씬 더 많은 계산 유닛이 있습니다. 하나의 쿼리가 이 유닛들을 충분히 사용하지 못하면 배치의 다른 쿼리가 그 역할을 할 수 있습니다. 여기서 가설을 세울 수 있습니다. 단일 쿼리에서 배치로 전환하면 CPU 처리량보다 GPU 처리량이 더 크게 증가할 것입니다.</p>
<p>배칭은 또한 각 요청의 시작 및 스케줄링 오버헤드를 여러 쿼리로 분산시킵니다. 문제는 쿼리가 하나씩 도착하는 경우, 배치를 채우기 위해 나중 쿼리를 기다리면 가장 먼저 온 사용자가 더 오래 기다려야 한다는 점입니다.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">벤치마크 실행 방법<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">인덱스 쌍 및 재현율 목표</h3><table>
<thead>
<tr><th>검색 유형</th><th>CPU 인덱스</th><th>GPU 인덱스</th><th>재현율 목표</th></tr>
</thead>
<tbody>
<tr><td>정확(전체 스캔)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>근사(그래프)</td><td>HNSW</td><td>GPU_CAGRA</td><td>99% 이상</td></tr>
</tbody>
</table>
<p>두 정확 인덱스 모두 컬렉션의 모든 벡터를 비교합니다. 두 근사 인덱스 모두 그래프를 검색하지만, HNSW와 CAGRA는 서로 다른 알고리즘을 사용하므로 속도를 비교하기 전에 두 인덱스 모두 99% 이상의 재현율을 달성하도록 요구했습니다. 각 인덱스는 NQ = 1과 NQ = 256 두 가지 배치 크기로 실행되었으며, 두 크기 모두 동일한 인덱스 파라미터와 동시성 4를 사용했습니다.</p>
<h3 id="Test-environment" class="common-anchor-header">테스트 환경</h3><table>
<thead>
<tr><th>항목</th><th>구성</th></tr>
</thead>
<tbody>
<tr><td>하드웨어</td><td>NVIDIA DGX Spark (GB10): 20코어 Arm CPU, 128GB 통합 메모리</td></tr>
<tr><td>소프트웨어</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>데이터</td><td>1M 인덱스 벡터, 1,000개의 쿼리 벡터; Cohere 임베딩, 768차원 Float32</td></tr>
<tr><td>거리</td><td><a href="https://milvus.io/docs/metric.md">L2 거리</a>, 모든 벡터 정규화</td></tr>
<tr><td>검색</td><td>상위 K = 100, 필터 없음, ID만</td></tr>
<tr><td>요청</td><td>NQ = 1 또는 256, 동시성 = 4</td></tr>
<tr><td>리소스 제한</td><td>12-CPU 쿼터, 32GiB 컨테이너 메모리, 16GiB Milvus GPU 메모리 풀</td></tr>
</tbody>
</table>
<p>CPU 쿼터는 CPU 시간을 12개 코어가 완전히 로드된 것과 동일한 수준으로 제한합니다. 운영 체제가 어떤 코어에서 작업을 수행할지 결정합니다. DGX Spark의 CPU와 GPU는 물리적 메모리를 공유하며, GPU 메모리 풀 한도는 <a href="https://milvus.io/docs/configure_gpu.md">Milvus GPU 구성</a>에서 설정됩니다.</p>
<h3 id="How-we-measured" class="common-anchor-header">측정 방법</h3><ul>
<li><p><strong>실행(Runs).</strong> 각 구성은 먼저 워밍업한 후 세 차례 시간 측정 라운드를 실행했습니다. 각 라운드는 최소 60초 동안 지속되었고 동일한 쿼리 벡터 세트를 순환하며 최소 30개의 성공적인 요청을 완료했습니다.</p></li>
<li><p><strong>재현율@100(Recall@100).</strong> 시간 측정 라운드와 별도로 측정했습니다. 1,000개의 쿼리 벡터 각각에 대해 정확한 상위 100개 결과 중 몇 개가 반환되었는지 센 다음 평균을 냈습니다.</p></li>
<li><p><strong>처리량(QPS).</strong> 초당 처리된 쿼리 벡터 수입니다. 완료된 256개 배치는 256으로 계산됩니다.</p></li>
<li><p><strong>지연 시간(Latency).</strong> 클라이언트가 검색 API를 호출한 시점부터 전체 결과를 수신하고 처리할 때까지의 시간입니다(클라이언트는 동일한 머신에 있음). NQ = 256에서 이는 전체 배치에 대한 시간입니다.</p></li>
</ul>
<p>네 가지 인덱스 모두 동일한 데이터, 리소스 제한 및 클라이언트 프로그램을 사용했습니다.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">벤치마크 결과: CPU 대 GPU 처리량 및 지연 시간<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>그림 4와 5는 세 라운드의 평균 처리량을 보여줍니다. 오차 막대는 가장 낮은 라운드와 가장 높은 라운드를 표시합니다.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">정확 검색: GPU 브루트 포스가 두 배치 크기 모두에서 더 빠름</h3><p>CPU FLAT과 GPU 브루트 포스는 모두 1,000개의 쿼리 벡터에 대해 정확한 상위 100개를 반환하여 100% 재현율을 보였습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>그림 4: 초당 쿼리 벡터 수, CPU FLAT 대 GPU 브루트 포스 (NQ = 1 및 NQ = 256)</span>
  </span>
</p>
<p>GPU 브루트 포스는 단일 쿼리에서 이미 더 빨랐고(69.4 대 39.0 QPS), 배치에서는 격차가 크게 벌어졌습니다(4,495.1 대 66.0 QPS). NQ = 256에서 실행 로그를 보면 CPU FLAT이 컨테이너의 CPU 할당량을 거의 모두 사용했고, 테스트 중 CPU 스로틀링이 발생했습니다.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">그래프 검색: 단일 쿼리는 CPU HNSW, 배치는 GPU CAGRA가 우세</h3><p>CPU HNSW는 두 배치 크기 모두에서 99.255% 재현율을 달성했고, GPU CAGRA는 약 99.28%였습니다. 재현율이 이렇게 비슷하다면 처리량을 비교하는 것이 공정합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>그림 5: 초당 쿼리 벡터 수, CPU HNSW 대 GPU CAGRA (NQ = 1 및 NQ = 256)</span>
  </span>
</p>
<p>CPU HNSW는 단일 쿼리에서 더 빨랐고(598.4 대 499.1 QPS), GPU CAGRA는 256개 배치에서 더 빨랐습니다(1,748.2 대 905.8 QPS). 그래도 NQ = 256에서 GPU 브루트 포스는 초당 약 4,495개의 쿼리 벡터를 처리하여 GPU CAGRA의 1,748개를 크게 웃돌았습니다.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">요청 지연 시간: 각 요청이 소요되는 시간</h3><p>배칭은 처리량을 높입니다. 하지만 결과를 기다리는 사용자 입장에서 하나의 요청은 얼마나 걸릴까요?</p>
<p><strong>평균 요청 지연 시간(ms), 세 라운드 평균</strong></p>
<table>
<thead>
<tr><th>인덱스</th><th>NQ = 1</th><th>NQ = 256 (전체 배치)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>GPU 브루트 포스</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>온라인 서비스가 먼저 요청을 배치로 수집해야 한다면, 사용자는 이러한 시간 외에도 배치가 채워질 때까지 기다려야 합니다.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">결과가 의미하는 바<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>NQ = 1에서 NQ = 256으로 갈수록 두 쌍 모두에서 GPU 처리량이 CPU 처리량보다 더 크게 증가했으며, 이는 가설이 예측한 대로입니다.</p>
<p>단일 쿼리는 인덱스에 따라 달라집니다. 쿼리 벡터가 하나뿐이어도 전체 스캔은 백만 건의 벡터 비교를 수행하므로 GPU가 성과를 낼 만큼 충분한 병렬 작업이 있습니다. 그래프 인덱스에서는 각 라운드가 다음 단계 전에 GPU에 소량의 비교 작업만 전달하므로, 단일 쿼리에서는 CPU HNSW가 더 빨랐습니다.</p>
<p>이 DGX Spark에서 Milvus 컨테이너는 완전히 로드된 12개 코어에 해당하는 CPU 시간을 사용할 수 있었습니다. 그 예산과 비교할 때 GPU 브루트 포스는 NQ = 256에서 CPU FLAT보다 약 68.1배의 처리량을 제공했습니다.</p><p>쿼리를 배치 처리했을 때 왜 동일한 GPU에서 brute force가 CAGRA를 이겼을까요? Brute force는 동일한 거리 계산을 반복해서 수행합니다. 데이터셋 벡터 블록이 로드되면 배치의 모든 쿼리가 이를 사용할 수 있습니다. CAGRA는 더 적은 거리를 계산하지만, 각 단계에서 그래프의 이웃 벡터를 읽은 다음 다음 후보를 필터링합니다. 이 100만 벡터 테스트에서 이러한 오버헤드가 더 적은 거리 계산으로 얻은 절감분을 상쇄했습니다. Brute force 작업은 컬렉션 크기에 따라 증가하므로 훨씬 더 큰 규모에서도 동일한 결과가 나올 것이라고 가정하지 마세요.</p>
<p>범위에 대한 참고 사항: 이는 데스크톱급 GB10에서 동시성 4로 실행한 엔드투엔드 Milvus 요청 시간입니다. 클라우드 GPU(NVIDIA T4 및 A10G)에서는 <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">이전 Milvus 테스트</a>에서 배치 크기가 1인 경우에도 CAGRA가 더 우수한 성능을 보였으므로, 자체 하드웨어와 트래픽에서 테스트해 보세요.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Milvus에서 CPU와 GPU 인덱스 중 선택하는 방법<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">쿼리 패턴에 맞는 인덱스 선택</h3><p>단일 쿼리의 경우 한 가지 질문으로 시작하세요. 결과에서 가장 가까운 10개 벡터 중 하나가 누락되어도 애플리케이션이 이를 수용할 수 있나요? 그렇지 않다면 정확 검색이 필요합니다.</p>
<ol>
<li><p><strong>단일 쿼리, 근사 결과 허용 가능.</strong> 예: 각 사용자 질문이 하나의 검색을 트리거하는 지식 기반 Q&amp;A. CPU HNSW로 시작하고, 피크 트래픽에서 충분한 관련 문서를 제때 반환하는지 확인하세요. 또한 CPU HNSW는 임베딩 및 LLM 추론을 위해 GPU를 비워 둡니다.</p></li>
<li><p><strong>단일 쿼리, 정확한 결과 필요.</strong> 예: 벡터 거리 기준으로 쿼리에 가장 가까운 10개 이미지를 하나도 빠짐없이 찾는 경우. GPU가 있다면 GPU brute force로 시작하고 CPU FLAT을 기준선으로 사용하세요.</p></li>
<li><p><strong>대규모 쿼리 배치.</strong> 예: 모든 쿼리 벡터가 준비된 상태에서 밤새 추천 후보를 생성하는 경우. GPU brute force로 시작하세요. 이 100만 벡터 테스트에서 GPU brute force는 네 가지 인덱스 중 가장 높은 처리량으로 정확한 결과를 반환했습니다. 근사 결과가 허용 가능하다면 GPU CAGRA도 비교해 보세요.</p></li>
</ol>
<table>
<thead>
<tr><th>쿼리 패턴</th><th>가장 먼저 테스트할 인덱스</th></tr>
</thead>
<tbody>
<tr><td>단일 쿼리, 근사 허용</td><td>CPU HNSW</td></tr>
<tr><td>단일 쿼리, 정확 결과 필요</td><td>GPU brute force (기준선: CPU FLAT)</td></tr>
<tr><td>대규모 배치</td><td>GPU brute force (근사가 허용되면 GPU CAGRA도 테스트)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">메모리 및 GPU 메모리 크기 산정</h3><p>원시 벡터부터 시작하세요. 차원당 4바이트인 100만 개의 768차원 Float32 벡터는 약 3.07GB를 차지합니다. 그런 다음 인덱스 구조, 임시 쿼리 메모리, Milvus 자체를 위한 공간을 확보하세요. 원시 벡터만으로 머신 크기를 산정하지 마세요. GPU 인덱스의 경우 <a href="https://milvus.io/docs/gpu_index.md">Milvus 문서</a>에 따르면 GPU_CAGRA는 원시 데이터의 약 1.8배, GPU_BRUTE_FORCE는 원시 데이터 크기 정도입니다.</p>
<p>DGX Spark에서 CPU와 GPU는 동일한 물리적 메모리를 사용합니다. 개별(이산형) GPU를 사용하는 경우 GPU 메모리는 별도로 예산을 책정하세요.</p>
<p>동일한 GPU가 <a href="https://zilliz.com/glossary/vector-embeddings">임베딩 모델</a>이나 LLM도 실행한다면, 모델과 검색이 컴퓨팅과 메모리를 공유하므로 함께 테스트하세요. 이미 GPU를 보유하고 있다면 시도해 볼 만하지만, 전체 애플리케이션의 응답이 더 빠른지 여부로 판단하세요. 이 벤치마크는 모델과 검색을 함께 실행하는 경우를 다루지 않았습니다.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">자체 워크로드로 검증하기</h3><p>인덱스를 추려내고 충분한 메모리를 확보했다면, 자체 데이터와 요청으로 테스트하세요:</p>
<ul>
<li><p><strong>리콜(재현율).</strong> 실제 쿼리 벡터, top K, <a href="https://milvus.io/docs/filtered-search.md">필터 조건</a>을 사용하여 결과가 요구 사항을 충족하는지 확인하세요.</p></li>
<li><p><strong>지연 시간 및 처리량.</strong> 단일 쿼리의 경우 피크 시간대의 대기 시간과 요청 성공률을 확인하세요. 배치 작업의 경우 전체 배치 시간과 초당 쿼리 벡터 수도 확인하세요. 서비스가 요청을 배치 처리하는 경우 배치를 채우는 데 걸리는 시간도 고려하세요.</p></li>
<li><p><strong>비용.</strong> CPU와 GPU가 모두 요구 사항을 충족한다면, 예상 트래픽에서 총비용을 비교하세요.</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">GPU 인덱스가 CPU보다 빠르지 않은 경우 확인할 사항<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW에서 GPU 인덱스로 전환했는데 단일 쿼리 검색이 더 빨라지지 않았다면, 이 벤치마크와 같은 패턴을 보고 있는 것입니다. 요청당 쿼리 벡터가 하나이고 동시에 처리되는 요청이 몇 개뿐이면, 그래프 검색은 GPU에 충분한 병렬 작업을 제공할 수 없습니다. <a href="https://milvus.io/docs/gpu_index.md">Milvus GPU 인덱스 문서</a>도 같은 내용을 말합니다: GPU 인덱스가 CPU 인덱스에 비해 반드시 지연 시간을 줄여주는 것은 아니며, GPU의 최대 처리량을 활용하려면 높은 요청 압력이나 많은 수의 쿼리 벡터가 필요합니다.</p>
<p>인덱스 파라미터를 튜닝하기 전에 다음 네 가지를 확인하세요:</p>
<ol>
<li><p><strong>쿼리 벡터를 배치로 보낼 수 있나요?</strong> 오프라인 작업이나 평가 실행처럼 쿼리가 함께 준비되는 경우, 하나의 <code translate="no">search</code> 호출로 전달하세요. 이 테스트에서 NQ = 1에서 NQ = 256으로 늘리자 GPU CAGRA 처리량은 약 3.5배, GPU brute-force 처리량은 약 65배 증가했습니다.</p></li>
<li><p><strong>동시에 처리되는 요청이 몇 개인가요?</strong> 동시 요청도 GPU에 더 많은 작업을 제공합니다. 이 테스트에서는 동시성을 4로 유지했습니다. 프로덕션 트래픽이 훨씬 더 높다면, 결정하기 전에 해당 부하에서 벤치마크를 실행하세요.</p></li>
<li><p><strong>정확한 결과가 필요한가요?</strong> 그렇다면 GPU는 한 번에 하나의 쿼리에도 도움이 될 수 있습니다. GPU brute force는 단일 정밀 검색 쿼리에 57.5ms, CPU FLAT은 102.5ms로 응답했습니다.</p></li>
<li><p><strong>위의 어느 것도 해당되지 않는다면, CPU HNSW로 서비스하고 GPU는 다른 용도로 사용하세요.</strong> GPU는 임베딩 모델이나 LLM을 실행하거나 인덱스를 구축할 수 있습니다: Milvus는 GPU에서 GPU_CAGRA 인덱스를 구축하고 <code translate="no">adapt_for_cpu</code> 옵션을 통해 CPU에서 검색을 서비스할 수 있습니다. 이 테스트에서는 해당 모드를 테스트하지 않았습니다.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">결론<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>단일 DGX Spark에서 두 가지 Milvus GPU 인덱스(GPU_BRUTE_FORCE와 GPU_CAGRA)를 해당 CPU 인덱스와 비교하여 기본 테스트를 실행했습니다. GPU가 더 나은 성능을 내는지 여부는 각 요청이 담고 있는 쿼리 벡터 수와 인덱스 종류에 따라 달라집니다: CPU HNSW는 단일 근사 검색 쿼리에서 가장 빨랐고, GPU brute force는 100만 벡터 규모에서 정밀 검색과 배치 처리량에서 가장 우수했습니다.</p>
<p>Milvus는 또한 <a href="https://milvus.io/docs/gpu-ivf-flat.md">GPU_IVF_FLAT 인덱스</a>와 <a href="https://milvus.io/docs/gpu-ivf-pq.md">GPU_IVF_PQ 인덱스</a>를 제공하며, 각각 고유한 장단점이 있습니다. 데이터 크기, NQ, 동시성, 재현율 목표는 경우에 따라 너무 다양해서 하나의 게시물에서 모든 사례를 다루기 어렵습니다. 지난 7년 동안 우리는 많은 팀이 Milvus를 프로덕션 환경에서 운영하도록 지원해 왔습니다. 특정 워크로드나 질문이 있다면 언제든지 문의해 주세요.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">자체 데이터에서 CPU 및 GPU 인덱스 비교<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Milvus GPU 빌드를 실행하세요</a>. 이 벤치마크와 마찬가지로 CPU 및 GPU 인덱스를 모두 실행하므로, 동일한 설정에서 자체 쿼리로 HNSW, FLAT, GPU_CAGRA, GPU_BRUTE_FORCE를 테스트할 수 있습니다.</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slack 커뮤니티</a>에 참여하여 질문하고 다른 개발자들과 벤치마크 경험을 비교해 보세요.</p></li>
<li><p><a href="https://milvus.io/office-hours">무료 Milvus Office Hours 세션을 예약</a>하여 엔지니어와 함께 워크로드를 검토해 보세요.</p></li>
</ul>
