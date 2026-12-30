---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: 임베딩에서 GPU는 CPU보다 얼마나 빠를까? DGX Spark 벤치마크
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
  DGX Spark에서 GPU BF16 임베딩 데이터는 CPU보다 18~24배 더 빠르며, 50ms P95 예산 하에서 CPU 대비
  24~51배의 QPS를 유지했습니다.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>벡터 검색 파이프라인을 위한 하드웨어 선택 시리즈의 두 번째 게시물입니다. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">1부</a>에서는 Milvus의 벡터 검색을 위한 CPU와 GPU 인덱스를 비교했습니다. 이 게시물은 검색 이전 단계인 문서, 이미지, 사용자 쿼리를 임베딩으로 변환하는 과정을 다룹니다.</em></p>
<p>오픈소스 임베딩 모델을 자체 호스팅한다면 하드웨어 문제는 두 번 발생합니다. 수집 중에는 수천 또는 수백만 개의 항목을 임베딩하며, 총 실행 시간이 중요합니다. 온라인 서빙 중에는 모든 사용자 쿼리가 지연 시간 예산 내에서 임베딩되어야 하며, 문제는 머신 하나가 처리할 수 있는 요청 수가 얼마나 되는지가 됩니다. 두 작업 모두에 GPU가 가치가 있을까요? 그리고 더 빠르게 처리하기 위해 BF16으로 전환하면 검색 품질이 저하될까요?</p>
<p>이를 확인하기 위해 <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a> 텍스트 모델과 <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a> 이미지 모델을 <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a>에서 CPU FP32, GPU FP32, GPU BF16의 세 가지 구성으로 실행했습니다. 결과에 따른 권장 사항은 다음과 같습니다:</p>
<ul>
<li><p><strong>대량 수집: GPU에서 임베딩하고 배치 크기를 조정하세요.</strong> 전체 데이터셋을 임베딩하는 데 GPU FP32는 CPU FP32보다 약 7배, GPU BF16은 19~24배 더 빨랐습니다. 가장 빠른 배치 크기는 모델과 정밀도에 따라 달라졌으므로, 더 크다고 자동으로 더 나은 것은 아닙니다.</p></li>
<li><p><strong>안정적인 트래픽의 온라인 서빙: 동적 배칭과 함께 GPU를 사용하세요.</strong> 50ms P95 지연 시간 예산에서 GPU BF16은 텍스트의 경우 CPU의 초당 요청 수의 51배, 이미지의 경우 24배를 처리했습니다. 텍스트의 경우 동적 배칭만으로도 GPU BF16 처리량이 요청을 하나씩 처리할 때보다 7.8배 향상되었습니다.</p></li>
<li><p><strong>가벼운 트래픽: 먼저 CPU를 측정하세요.</strong> 50ms P95 예산 내에서 CPU는 초당 약 48개의 텍스트 요청과 26개의 이미지 요청을 처리했습니다. 트래픽이 이 범위 내에 머무른다면 CPU로 충분할 수 있습니다.</p></li>
<li><p><strong>BF16: 자체 데이터로 검증하되, 변화는 크지 않을 것으로 기대하세요.</strong> BF16 벡터는 FP32와 수치적으로 다르지만, SciFact Recall@10은 세 구성 모두에서 동일했고, Imagenette 정확도는 3,925개 이미지 중 1개 이미지에서만 차이가 났습니다.</p></li>
</ul>
<p>이미 GPU에서 임베딩을 실행 중인데 큰 이점을 보지 못했나요? <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">GPU 임베딩이 그다지 빠르지 않은 경우 확인할 사항</a>으로 건너뛰세요.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">벤치마크 실행 방법<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>동일한 DGX Spark에서 두 가지 일반적인 임베딩 워크로드를 테스트했습니다:</p>
<ul>
<li><p><strong><code translate="no">BGE-base-en-v1.5</code>를 사용한 텍스트 임베딩.</strong> 768차원 벡터를 생성하며, 입력은 512토큰에서 잘립니다. 오프라인 실행에서는 <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a> 데이터셋의 5,183개 논문 제목과 초록을 임베딩했습니다. 온라인 실행에서는 SciFact의 300개 테스트 쿼리에서 가져온 짧은 쿼리를 사용했습니다.</p></li>
<li><p><strong><code translate="no">CLIP ViT-B/32</code>를 사용한 이미지 임베딩.</strong> 512차원 벡터를 생성합니다. 오프라인 실행에서는 <a href="https://github.com/fastai/imagenette">Imagenette</a>(160px v2)의 검증 분할에 있는 3,925개의 JPEG 이미지를 임베딩했습니다. 온라인 실행에서는 요청당 압축된 JPEG 하나를 전송했으며, 테스트 중에 모델의 224×224 입력으로 디코딩 및 크기 조정되었습니다.</p></li>
</ul>
<p>세 가지 구성을 비교했습니다:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>구성</th><th>실행 환경</th><th>정밀도</th><th>비교에서의 역할</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>32비트 부동 소수점</td><td>CPU 기준</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>32비트 부동 소수점(TF32 비활성화)</td><td>동일한 정밀도에서 CPU vs. GPU</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>더 낮은 정밀도로 인한 속도 향상과 품질에 미치는 영향</td></tr>
</tbody>
</table>
</div>
<p>세 구성 모두 모델의 상주 복사본 하나를 실행하고 추론 측에서 동일한 10개의 CPU 코어를 사용했습니다. 각 모델을 타이밍 전에 워밍업했고, GPU FP32의 TF32를 비활성화했으며, 모든 구성이 정규화된 FP32 벡터를 반환하도록 했습니다.</p>
<p>BF16은 별도로 테스트했습니다. 16비트 연산은 이를 지원하는 GPU에서 더 빠르게 실행되지만, 더 낮은 정밀도는 벡터 값을 약간 변경하기 때문입니다. 따라서 검색 결과도 달라지는지 확인할 가치가 있습니다.</p>
<p>벤치마크는 두 가지 시나리오를 다룹니다:</p>
<ul>
<li><p><strong>오프라인 수집.</strong> 호출자가 항목을 배치로 그룹화합니다. 단일 항목 지연 시간과 전체 데이터셋을 임베딩하는 시간을 측정했습니다.</p></li>
<li><p><strong>온라인 서빙.</strong> 각 요청은 항목 하나를 담습니다. 서버가 요청을 하나씩 처리하는 경우와 서버 측 동적 배칭을 사용하는 경우를 테스트했습니다.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>그림 1: 오프라인 수집은 호출자가 준비한 배치를 전송합니다. 온라인 서빙은 단일 항목 요청을 수신하며, 서버가 이를 배치로 그룹화할 수 있습니다.</span>
  </span>
</p>
<p>범위에 대한 참고 사항: 모든 테스트는 CPU와 GPU가 128GB 메모리를 공유하는 단일 DGX Spark(GB10)에서 실행되었습니다. CPU 기준은 20개 Arm 코어 중 10개를 사용했으며, 두 모델 모두 기본 크기입니다. 다른 CPU, 다른 GPU, 또는 더 큰 모델은 비율을 바꾸므로, 이를 상수가 아닌 참조 지점으로 간주하세요.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">오프라인 수집: GPU가 절약하는 시간<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">단일 항목 지연 시간은 이미 GPU에 유리합니다<button data-href="#Single-item-latency-already-favors-the-GPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>300개의 텍스트 샘플과 300개의 이미지 샘플을 사용하여 구성별로 5회 실행했으며, 한 번에 하나의 항목씩 처리했습니다: 각 항목은 이전 항목이 반환된 후에만 시작되었습니다. 중앙값(P50)과 95번째 백분위수(P95)를 보고하며, 이는 꼬리 지연 시간을 보여줍니다.</p>
<p><strong>단일 항목 지연 시간, P50 / P95 (ms)</strong></p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>모델</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (텍스트)</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32 (이미지)</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>텍스트의 경우 중간 지연 시간이 CPU FP32에서 약 67 ms에서 GPU FP32에서 10 ms 조금 넘는 수준, GPU BF16에서는 약 3.5 ms로 떨어졌습니다. 이미지의 경우 16.28 ms에서 6.65 ms, 3.07 ms로 줄었습니다. 한 번에 하나씩 처리해도 GPU가 확실히 더 빠릅니다.</p>
<p>하지만 실제 수집 작업은 한 번에 하나씩 실행되지 않습니다. 항목을 배치로 묶는데, 바로 이 지점에서 GPU의 병렬 처리가 더 큰 효과를 발휘할 수 있습니다.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">전체 데이터셋 런타임</h3><p>배치 크기는 모델이 한 번의 추론 호출에서 처리하는 항목 수입니다. 너무 작은 배치는 컴퓨팅 자원을 유휴 상태로 만듭니다. 너무 큰 배치는 GPU 메모리, 입력 길이, 전처리가 모델에 데이터를 공급하는 속도와 같은 한계에 부딪힙니다. 그래서 배치 크기 1, 8, 32, 64를 테스트했습니다. 각 설정은 전체 데이터셋을 동일한 순서로 처리했고, 배치 크기마다 3회 반복했습니다. 중간 런타임이 가장 빠른 배치 크기를 선택한 후, 이를 확인하기 위해 3회를 더 실행했습니다. 타이밍에는 마지막 부분 배치도 포함됩니다.</p>
<p>오프라인 실행은 4개의 영구 전처리 워커와 1개의 모델 인스턴스를 사용했습니다. 이미지 타이밍은 메모리에 압축된 JPEG에서 시작하여 디코딩, 전처리, 추론, 데이터 전송, 정규화를 포함하며, 모든 벡터가 CPU 메모리에서 읽을 수 있을 때 종료됩니다. 디스크 I/O, 모델 로딩, 벡터 삽입, 인덱스 구축은 포함되지 않았습니다.</p>
<p><strong>전체 데이터셋을 임베딩하는 데 걸린 시간</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>모델 (데이터셋 크기)</th><th>설정</th><th>가장 빠른 테스트 배치 크기</th><th>전체 데이터셋 시간</th><th>CPU 대비 속도 향상</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5,183개 항목)</td><td>CPU FP32</td><td>1</td><td>370.76 s</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5,183개 항목)</td><td>GPU FP32</td><td>8</td><td>51.33 s</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5,183개 항목)</td><td>GPU BF16</td><td>8</td><td>15.68 s</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925개 이미지)</td><td>CPU FP32</td><td>64</td><td>36.62 s</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925개 이미지)</td><td>GPU FP32</td><td>64</td><td>5.35 s</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32 (3,925개 이미지)</td><td>GPU BF16</td><td>32</td><td>1.96 s</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>5,183개 텍스트 항목의 경우 GPU FP32는 총 시간을 370.76 s에서 51.33 s(7.22×)로 줄였고, GPU BF16은 15.68 s(23.64×)로 줄였습니다. 3,925개 이미지의 경우 GPU FP32는 36.62 s에서 5.35 s(6.85×)로, GPU BF16은 1.96 s(18.65×)로 줄였으며, 이는 약 초당 2,000개 이미지에 해당합니다.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">더 큰 배치가 항상 더 빠른 것은 아닌 이유</h3><p>최적의 배치 크기는 모델과 설정에 따라 달랐습니다:</p>
<ul>
<li><p><code translate="no">CLIP ViT-B/32</code> + GPU BF16에서 배치 크기를 8에서 32로 늘리면 총 시간이 2.57 s에서 1.99 s로 줄었지만, 64로 늘리면 2.02 s로 약간 증가했습니다.</p></li>
<li><p><code translate="no">BGE-base-en-v1.5</code> + GPU BF16에서 배치 크기 8과 64는 거의 같은 시간이 걸렸습니다: 15.81 s와 15.82 s.</p></li>
<li><p><code translate="no">BGE-base-en-v1.5</code> + CPU FP32에서 배치 크기 1이 테스트한 설정 중 가장 빨랐습니다.</p></li>
</ul>
<p>모델, 입력 길이, 하드웨어, 파이프라인에 걸쳐 단일한 최적 배치 크기는 없습니다. 수집 구성을 확정하기 전에 자체 입력으로 몇 가지 크기를 테스트해 보십시오.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">온라인 서빙: 대기 시간 예산 내에 얼마나 많은 요청을 처리할 수 있는가<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>온라인 트래픽은 수집과 다르게 작동합니다. 호출자는 배치를 준비할 수 없습니다. 사용자는 각자 하나의 항목으로 독립적으로 요청을 보내며, 이전 요청이 아직 실행 중이거나 큐에서 대기하는 동안 새 요청이 도착하는 경우가 많습니다.</p>
<p>높은 QPS는 요청이 제시간에 완료될 때만 의미가 있습니다. 서버가 긴 큐에서 요청이 대기하는 동안 큰 QPS 수치를 표시할 수 있지만, 이는 실시간 애플리케이션에 도움이 되지 않습니다. 중요한 것은 서버가 대기 시간 예산 내에서 유지할 수 있는 최고 처리량이므로 두 가지 지표를 함께 추적했습니다:</p>
<ul>
<li><p><strong>P95 지연 시간:</strong> 요청의 95%가 이 시간 내에 완료됩니다.</p></li>
<li><p><strong>QPS:</strong> 초당 성공적으로 완료된 요청 수.</p></li>
</ul>
<p>임베딩 서비스에 대해 두 가지 P95 예산을 설정했습니다: 50 ms 및 100 ms. 타이밍은 클라이언트가 요청을 보낸 순간부터 전체 벡터를 수신할 때까지로, 큐 대기, 전처리, 추론, 응답이 포함됩니다. 클라이언트와 서버는 같은 머신에서 실행되었고 TCP 루프백으로 통신했으며, 각각 10개의 CPU 코어를 할당받았습니다.</p>
<p>이 예산은 임베딩 서비스만 다룹니다. 전체 RAG 요청에는 네트워크, 벡터 검색, LLM 생성 시간도 필요합니다.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">고정 동시성으로 부하 범위 찾기</h3><p>처리량을 측정하기 전에 고정 동시성 테스트로 각 설정의 작동 범위를 찾았습니다. 고정 동시성은 일정한 수의 요청을 실행 중으로 유지합니다. 하나가 완료되면 클라이언트는 즉시 다른 요청을 보냅니다. 이 수를 단계적으로 높여 각 수준에서 60초 동안 실행하고 3회 반복했습니다. 예를 들어 CPU FP32에서 50 ms P95 예산은 텍스트의 경우 동시 요청 3개, 이미지의 경우 2개까지 유지되었습니다. 100 ms에서는 예산을 충족한 테스트 최고 수준이 각각 8과 6이었습니다.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">대기 시간 예산 하의 지속 처리량</h3><p>다음으로 독립적인 도착을 시뮬레이션했습니다. 클라이언트는 이전 요청이 반환되었는지와 관계없이 무작위 간격으로 요청을 보냈습니다. 각 전송 속도는 5분 동안 실행되었고, 서로 다른 무작위 시드로 3회 반복했습니다. 속도가 지속 가능한 것으로 간주되려면 다음 네 가지 조건을 모두 충족해야 했습니다:</p>
<ol>
<li><p>세 라운드 모두 P95 예산 내에 머물러야 합니다.</p></li>
<li><p>실패 및 시간 초과는 각 라운드에서 0.1% 이하로 유지되어야 합니다.</p></li>
<li><p>서버가 클라이언트의 전송 속도를 따라잡아야 합니다.</p></li>
<li><p>큐가 계속 증가하지 않아야 합니다.</p></li>
</ol>
<p>각 설정에 대해 한 번에 하나씩 처리하는 방식과 동적 배칭을 모두 테스트한 다음, 세 라운드의 중간값을 사용하여 더 높은 지속 가능한 QPS를 보고합니다. 각 요청은 하나의 입력을 전달하므로 여기서 QPS는 초당 생성된 벡터 수와 같습니다.</p>
<p><strong>P95 예산 내에서 가장 높은 지속 가능한 QPS</strong></p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>모델</th><th>P95 예산</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (텍스트)</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2,467.15</td></tr>
<tr><td>BGE-base-en-v1.5 (텍스트)</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2,488.39</td></tr>
<tr><td>CLIP ViT-B/32 (이미지)</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32 (이미지)</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table>
</div><p>50ms 예산에서 GPU FP32는 텍스트에서 CPU QPS의 16.92배, 이미지에서 13.21배의 성능을 제공했습니다. GPU BF16은 텍스트에서 51.31배, 이미지에서 23.83배의 성능을 제공했습니다. 예산을 100ms로 두 배로 늘리자 CPU 텍스트 처리량이 48에서 76 QPS로 증가했지만 GPU BF16은 2,467에서 2,488로 거의 움직이지 않았습니다.</p>
<p>GPU의 컴퓨팅 성능이 전부는 아닙니다. 서버가 들어오는 요청을 어떻게 스케줄링하는지도 큰 차이를 만들었습니다.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">동적 배칭: GPU가 요청을 하나씩 처리할 때 성능을 유지하는 방법<button data-href="#Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>GPU는 배치 처리에 가장 적합하지만, 온라인 클라이언트는 요청당 하나의 항목을 보냅니다. 서버가 각 요청이 도착하는 즉시 실행하면 GPU의 병렬 용량 대부분이 유휴 상태로 남습니다. 동적 배칭이 일반적인 해결책입니다. 서버는 들어오는 요청을 매우 짧은 시간 동안 큐에 보관하고, 도착한 요청을 하나의 배치로 묶어 추론을 한 번 실행한 후 각 결과를 요청자에게 다시 보냅니다.</p>
<p><code translate="no">BGE-base-en-v1.5</code>를 GPU BF16으로 50ms 예산에서 처리할 때, 요청을 하나씩 처리하면 최대 316.62 QPS에 그쳤습니다. 동적 배칭(최대 대기 시간 3ms, 최대 배치 크기 16)을 적용하면 지속 처리량이 2,467.15 QPS로 7.8배 증가했습니다. 세 차례 테스트에서 최악의 P95 지연 시간은 36.94ms로 50ms 예산 안에 있었습니다. 동적 배칭은 GPU가 온라인에서 이렇게 크게 앞선 주요 이유 중 하나입니다.</p>
<p>모든 경우에 도움이 되는 것은 아닙니다. 배치를 채우기 위해 기다리는 것은 지연 시간 예산의 일부를 사용합니다. 요청 도착 간격이 너무 길면 대기 시간이 배칭으로 절약되는 시간보다 더 클 수 있습니다.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">BF16은 검색 품질을 낮추나요?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>더 빠른 임베딩은 검색 품질이 유지될 때만 의미가 있습니다. 그래서 각 설정에서 생성된 벡터가 텍스트 검색 작업과 이미지 분류 작업에서 다르게 동작하는지 확인했습니다.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">SciFact에서의 텍스트 검색<button data-href="#Text-retrieval-on-SciFact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>SciFact의 300개 테스트 쿼리를 사용했습니다. 각 설정은 자체 정밀도로 쿼리와 문서를 모두 임베딩했습니다. 그런 다음 세 가지 모두 CPU에서 FP32로 동일한 내적 검색을 실행했으므로, 근사 인덱스 설정이 비교에 영향을 줄 수 없었습니다. 임베딩만 달랐습니다.</p>
<ul>
<li><p><strong>Recall@10:</strong> 각 쿼리의 관련 문서 중 상위 10개 결과에 나타난 비율입니다.</p></li>
<li><p><strong>nDCG@10:</strong> 관련 문서의 등장 여부와 순위가 얼마나 높은지를 모두 고려합니다.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>지표</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0.8742</td><td>0.8742</td><td>0.8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0.7404</td><td>0.7404</td><td>0.7424</td></tr>
</tbody>
</table>
</div>
<p>Recall@10은 세 설정 모두에서 동일했습니다. nDCG@10은 BF16에서 떨어지지 않았고 오히려 약간 높게 나왔습니다(0.7424 vs. 0.7404). 이 차이는 변화가 없는 것으로 간주할 만큼 작습니다.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Imagenette에서의 이미지 분류<button data-href="#Image-classification-on-Imagenette" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>3,925개의 Imagenette 검증 이미지를 사용했습니다. 10개 클래스 이름의 텍스트 임베딩은 모든 경우에 CPU FP32에서 생성되었습니다. 각 설정이 이미지를 임베딩했고, 각 이미지는 유사도가 가장 높은 클래스로 할당되었습니다. top-1 정확도를 측정했습니다.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>지표</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Imagenette top-1 정확도</td><td>98.47%</td><td>98.47%</td><td>98.50%</td></tr>
<tr><td>올바른 예측 (총 3,925개)</td><td>3,865</td><td>3,865</td><td>3,866</td></tr>
</tbody>
</table>
</div>
<p>정확도는 세 설정에서 본질적으로 동일했습니다. BF16은 이미지 하나를 더 정확하게 분류했습니다.</p>
<p>BF16 벡터는 숫자적으로 FP32 벡터와 다르지만, 이러한 모델, 데이터셋, 작업에서는 다운스트림 지표의 하락이 관찰되지 않았습니다. 이것이 BF16이 다른 모델이나 데이터에서 품질 저하를 일으키지 않는다는 의미는 아닙니다. 정확도가 중요한 애플리케이션이라면 자체 데이터와 실제 검색 작업에서 BF16을 FP32와 비교해 보세요.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">임베딩에 CPU 또는 GPU를 선택하는 방법<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>워크로드</th><th>시작 시 권장 사항</th></tr>
</thead>
<tbody>
<tr><td>대량 수집 또는 백필</td><td>GPU. 배치 크기를 몇 가지 테스트하고, 품질 확인 후 BF16을 시도하세요.</td></tr>
<tr><td>안정적이거나 높은 트래픽의 온라인 서빙</td><td>동적 배칭을 사용한 GPU. 최대 대기 시간과 최대 배치 크기를 요청 도착률과 지연 시간 예산에 맞게 조정하세요.</td></tr>
<tr><td>트래픽이 적은 온라인 서빙</td><td>먼저 실제 트래픽 조건에서 CPU 용량을 측정하세요. 이미 지연 시간과 QPS 목표를 충족할 수 있습니다.</td></tr>
<tr><td>정확도가 중요한 애플리케이션</td><td>FP32 기준을 설정한 다음 Recall@K, 순위 품질, 실제 쿼리에서 BF16을 비교하세요. 단순한 벡터 값 차이만 보지 마세요.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">GPU 임베딩이 크게 빠르지 않을 때 확인할 사항<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>흔한 불만은 이렇습니다. 누군가 임베딩 모델을 GPU로 옮기고 요청을 하나씩 처리하는데, GPU 사용률은 낮게 유지되고 처리량은 거의 개선되지 않는 경우입니다. 이번 결과를 바탕으로 다섯 가지를 확인해 보세요:</p>
<ol>
<li><p><strong>항목이 하나씩 임베딩되고 있나요?</strong> 수집의 경우 배치로 보내세요. 온라인 서빙의 경우 동적 배칭을 켜세요. 이번 테스트에서 동적 배칭은 GPU BF16 텍스트 처리량을 316.62에서 2,467.15 QPS로 높였습니다.</p></li>
<li><p><strong>배치 크기가 조정되었나요?</strong> 너무 작으면 GPU가 유휴 상태가 됩니다. 너무 크면 메모리, 입력 길이 또는 전처리 제한에 부딪힙니다. 우리가 1, 8, 32, 64로 테스트한 것처럼 몇 가지 크기를 시도해 보세요.</p></li>
<li><p><strong>전처리가 따라갈 수 있나요?</strong> 텍스트 토큰화와 이미지 디코딩은 모델 실행 전에 이루어지며, 이 속도가 더 큰 배치가 얼마나 도움이 되는지를 제한합니다. 우리의 오프라인 실행에서는 영구 전처리 워커 4개를 사용했습니다.</p></li>
<li><p><strong>여전히 FP32를 사용하고 있나요?</strong> GPU BF16은 전체 데이터셋을 GPU FP32보다 약 3배 빠르게 처리했습니다(텍스트 51.33초 vs. 15.68초, 이미지 5.35초 vs. 1.96초). 전환 전에 품질을 확인하세요.</p></li>
<li><p><strong>배칭하기에 트래픽이 너무 드문가요?</strong> 요청이 적으면 동적 배칭이 묶을 항목이 거의 없고, 대기 시간이 지연 시간 예산을 잠식합니다. 그 수준에서는 CPU가 트래픽을 충분히 처리할 수 있습니다.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">결론<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이 DGX Spark에서 GPU는 작업이 배치로 도달하기만 하면 대량 수집의 임베딩 시간을 단축하고 동일한 지연 시간 예산 내에서 훨씬 더 많은 온라인 요청을 처리했습니다. BF16은 두 작업에서 측정 가능한 품질 저하 없이 또 한 번의 큰 속도 향상을 더했습니다. CPU도 여전히 역할이 있습니다. 트래픽이 적은 온라인 서빙의 경우 추가 하드웨어 없이도 목표를 충족할 수 있습니다.</p>
<p>임베딩은 파이프라인의 전반부입니다. 검색 부분은 <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">1부: 벡터 검색에서 GPU가 항상 CPU보다 빠를까요?</a>를 참조하세요.</p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">자체 데이터로 임베딩 벤치마킹<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/embeddings.md">PyMilvus 모델 라이브러리</a>는 Sentence Transformers 및 BGE-M3와 같은 오픈소스 모델을 래핑하므로 하나의 스크립트에서 임베딩을 생성하고 Milvus에 삽입할 수 있습니다.</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slack 커뮤니티</a>에 참여하여 다른 개발자들과 임베딩 설정 및 벤치마크 노트를 비교해 보세요.</p></li>
<li><p><a href="https://milvus.io/office-hours">무료 Milvus Office Hours 세션을 예약</a>하여 엔지니어와 함께 파이프라인을 검토해 보세요.</p></li>
</ul>
