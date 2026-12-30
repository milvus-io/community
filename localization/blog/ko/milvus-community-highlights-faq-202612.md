---
id: milvus-community-highlights-faq-202612.md
title: Milvus 커뮤니티 하이라이트 및 FAQ | 2026년 12월
author: Jael Gu
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_community_highlights_faq_202612_7ed6d4e8d7.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: >-
  Milvus, filtered search, consistency levels, replica scaling, Milvus Backup,
  vector database
meta_title: Milvus Community Highlights and FAQ | December 2026
desc: >-
  Milvus 커뮤니티에서 수집한 필터링 검색, 쓰기 성능, 일관성, 레플리카 확장, 백업, 스토리지 마이그레이션, 로컬 빌드에 관한 12가지
  질문을 살펴보세요.
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202612.md'
---
<p>단일 벡터를 가져오는 데 왜 이렇게 많은 CPU가 소모될까요? 그리고 방금 2억 5천만 개의 벡터를 복원했다면, 백업 이후에 추가된 행만 가져올 수 있을까요?</p>
<p>이것은 12월 Milvus 커뮤니티 논의에서 선별한 12개의 질문 중 두 가지입니다. 또한 행을 삽입한 직후 읽을 때 어떤 일이 발생하는지, 트래픽 급증 후 규모를 축소할 때 검색 속도 저하를 제한하는 방법도 살펴봅니다.</p>
<p>직접 질문을 <a href="https://milvus.io/slack">Milvus Community Slack</a>에 가져오거나 <a href="https://milvus.io/office-hours">Milvus Office Hours 세션을 예약</a>하여 팀과 함께 설정을 검토해 보세요.</p>
<h2 id="Search--Filtering" class="common-anchor-header">검색 및 필터링<button data-href="#Search--Filtering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-How-do-I-debug-a-heavily-filtered-search-that-doesn’t-return-an-item-I-expected" class="common-anchor-header">1. 예상했던 항목을 반환하지 않는 과도한 필터링 검색은 어떻게 디버깅하나요?</h3><p>상위 K에 있어야 할 행이 누락되었습니다. 비교를 위해 별도의 FLAT 컬렉션을 유지해야 할까요, 아니면 오프라인으로 정확한 결과를 계산해야 할까요? 작은 무작위 샘플로 충분할까요?</p>
<p>단일 누락 히트의 경우 라이브 컬렉션부터 시작하세요. 반복 가능한 재현율 테스트를 위해서는 일반적으로 오프라인에서 기준선을 계산합니다. 라이브 FLAT 미러는 삽입, 업서트, 삭제를 따라잡는 추가 작업이 필요합니다.</p>
<ol>
<li><strong>가시성 및 필터링을 확인하세요.</strong> Strong 일관성을 사용하는 경우 먼저 <code translate="no">id == 42</code>를 쿼리한 다음 원래 필터(예: <code translate="no">id == 42 and (region == "EU" and price &lt; 100)</code>)를 추가하세요. 첫 번째 쿼리가 아무것도 반환하지 않으면 컬렉션, 파티션 및 쓰기 기록을 확인하세요. 두 번째 쿼리만 비어 있으면 저장된 값과 필터를 비교하세요. 읽기 사이의 쓰기도 고려해야 합니다.</li>
<li><strong>컷오프를 확인하세요.</strong> 동일한 메트릭을 사용하여 저장된 벡터와 쿼리를 비교하여 점수를 매기세요. <a href="https://milvus.io/docs/metric.md">L2</a>의 경우 제곱 거리를 비교하세요. L2에서는 낮을수록 좋고, 코사인 유사도와 내적에서는 높을수록 좋습니다. 마지막으로 반환된 히트보다 점수가 높으면 조사할 가치가 있습니다. 다른 누락된 행이 이 행보다 더 높은 순위를 차지할 수도 있습니다.</li>
<li><strong>정확한 상위 K를 설정하세요.</strong> 데이터를 고정하고 동일한 쿼리 벡터, 필터, 메트릭 및 K를 사용하세요. 샘플링이 필요하다면 쿼리부터 시작하세요. 후보 행을 다운샘플링하면 컷오프와 인덱스 구조가 모두 변경될 수 있습니다. 단순한 필터의 경우 모든 일치 행을 오프라인으로 점수를 매기세요. 복잡한 필터의 경우 <a href="https://milvus.io/docs/get-and-scalar-query.md">QueryIterator</a>를 사용하여 후보를 검색하거나 고정된 데이터에 임시 <a href="https://milvus.io/docs/flat.md">FLAT 인덱스</a>를 구축하세요.</li>
</ol>
<p>행이 정확한 상위 K 밖에 있다면 점수와 컷오프 시점의 동률을 확인하세요. 행이 확실히 안에 있다면 필터 선택성을 기준으로 재현율을 비교하세요. HNSW의 <code translate="no">ef</code>와 같은 검색 예산을 변경하고 <a href="https://milvus.io/docs/filtered-search.md">반복 필터링</a>을 별도로 테스트하세요.</p>
<h3 id="2-Why-is-a-single-row-lookup-slow-when-I-return-the-raw-vector" class="common-anchor-header">2. 원시 벡터를 반환할 때 단일 행 조회가 왜 느린가요?</h3><p>컬렉션에 수천만 개의 행이 있습니다. <code translate="no">item_key == "sample_001"</code> 문자열 필드로 필터링하고 <code translate="no">limit=1</code>을 설정한 다음 원시 벡터를 반환합니다. 유사도 검색을 실행하지 않는데도 왜 QueryNode CPU를 이렇게 많이 사용할까요? 스칼라 인덱스나 벡터 인덱스를 변경해야 할까요?</p>
<p><strong>먼저 <code translate="no">item_key</code>의 스칼라 인덱스를 확인하세요.</strong> 벡터 인덱스는 문자열 비교를 빠르게 하지 않습니다. 이 쿼리가 시간을 소비할 수 있는 곳은 두 군데입니다.</p>
<ul>
<li><strong>행 찾기.</strong> <code translate="no">limit=1</code>은 Milvus가 반환하는 행 수를 제한합니다. Milvus는 여전히 여러 세그먼트에서 필터를 평가하고 결과를 병합할 수 있습니다. 쿼리가 접촉하는 세그먼트 수와 해당 세그먼트에 <code translate="no">item_key</code>에 사용 가능한 스칼라 인덱스가 있는지 확인하세요. 빈번한 동등성 조회에는 <a href="https://milvus.io/docs/inverted.md">역인덱스</a>가 도움이 될 수 있습니다. <code translate="no">item_key</code>가 컬렉션의 기본 키라면 <a href="https://milvus.io/docs/get-and-scalar-query.md"><code translate="no">get(ids=...)</code></a>를 직접 사용할 수 있습니다.</li>
<li><strong>원시 벡터 반환.</strong> 512차원 Float32 벡터는 2KiB에 불과하지만 캐시 미스가 발생하면 훨씬 더 큰 블록을 읽고 디코딩해야 할 수 있습니다. 캐시가 준비된 상태에서도 벡터를 복사, 직렬화 및 전송하는 작업이 추가됩니다. 일부 인덱스는 원시 벡터를 유지하는 반면 다른 인덱스는 Milvus가 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2453-L2472">별도로 가져와야</a> 하기 때문에 벡터 인덱스가 이 단계에 영향을 줄 수 있습니다.</li>
</ul>
<p>스칼라 인덱스가 관련 세그먼트를 이미 포함하고 있다면 대표적인 키 범위에 대해 캐시 적중률과 객체 스토리지 읽기를 확인하세요. 스토리지 읽기가 낮은데도 CPU 사용량이 높다면 인덱스를 변경하기 전에 필터 평가, 결과 어셈블리 및 직렬화를 프로파일링하세요.</p>
<h3 id="3-How-can-I-tell-whether-my-switch-from-Parquet-to-Vortex-took-effect" class="common-anchor-header">3. Parquet에서 Vortex로의 전환이 적용되었는지 어떻게 알 수 있나요?</h3><p>Storage V3에서 Vortex를 선택한 후 HNSW 벤치마크에서 동일한 데이터에 대해 QPS와 지연 시간이 거의 동일하게 나타났습니다. 보고된 25배 임의 읽기 속도 향상이 검색 속도 향상으로 이어지지 않은 이유는 무엇인가요?</p>
<p><strong>벤치마크에 사용된 세그먼트의 형식을 확인하세요.</strong> Milvus 3.0은 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/architecture/storage-v3.md#L22-L31">Storage V3용 옵션으로 Vortex</a>를 추가했습니다. <code translate="no">common.storage.useLoonFFI</code>가 활성화되어 있는지 확인하세요. <code translate="no">dataNode.storage.format</code>을 <code translate="no">vortex</code>로 변경했다면 데이터를 쓰거나 컴팩션하는 컴포넌트를 다시 시작하여 이 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/util/paramtable/component_param.go#L8545-L8550">시작 설정</a>을 적용하세요. 기존 Parquet 파일은 다시 쓰여질 때까지 형식이 유지됩니다.</p>
<p>격리된 테스트 클러스터에서 새 컬렉션에 데이터를 쓰세요. 쓰기 전과 데이터가 플러시된 후의 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/metrics/datacoord_metrics.go#L45-L57">Prometheus 세그먼트 수</a>를 비교하세요. <code translate="no">milvus_datacoord_segment_num{segment_state="Flushed",segment_format="vortex"}</code>의 증가를 확인하세요. 이 개수는 컬렉션 전체에 걸쳐 있습니다. 공유 클러스터에서는 벤치마크 세그먼트 메타데이터의 각 열 그룹에 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/flushcommon/syncmgr/pack_writer_v3.go#L398-L406">기록된 형식</a>을 확인하세요.</p>
<p><a href="https://milvus.io/blog/why-we-built-loon-a-storage-engine-for-ai-data-that-never-stops-changing.md#What-the-benchmark-shows">Loon 벤치마크</a>는 40,000개 행의 로컬 파일에서 1,000개의 임의 행을 가져올 때 1MB 행 그룹을 사용하는 Parquet보다 Vortex가 약 25배 빠른 것으로 나타났습니다. 인메모리 <a href="https://milvus.io/docs/hnsw.md">HNSW 검색</a>이 ID와 점수만 반환하는 경우 파일 읽기에 소요되는 시간이 매우 적을 수 있습니다. 차이를 측정하려면 동일한 데이터를 형식별로 하나씩, 두 개의 새 컬렉션에 수집하세요. 인덱스 설정, 쿼리 및 동시성을 고정하세요. 유사한 재현율에서 ID와 점수만 사용하여 p95 지연 시간과 스토리지 읽기를 비교한 다음 텍스트 필드를 포함하여 비교하세요. 검색이 실제로 스토리지에서 읽을 때 차이를 찾아보세요.</p>
<h3 id="4-Why-is-Milvus-still-scanning-raw-vectors-when-the-index-task-says-Finished" class="common-anchor-header">4. 인덱스 작업이 <code translate="no">Finished</code>라고 표시되는데 Milvus가 여전히 원시 벡터를 스캔하는 이유는 무엇인가요?</h3><p>행당 20개의 벡터를 <code translate="no">StructArray</code>에 저장합니다. 하나의 sealed 세그먼트에는 500개의 행만 있지만 10,000개의 벡터가 있습니다. Milvus가 인덱스를 구축하기에 충분한가요? 인덱스 누락이 새 세그먼트가 온라인 상태가 될 때 검색 속도가 느려지는 이유를 설명할 수 있나요?</p>
<p><strong>Milvus는 작은 세그먼트를 건너뛴 후 작업을 완료된 것으로 표시할 수 있습니다.</strong> 단일 검색은 한 세그먼트에서 인덱스를 사용하고 다른 세그먼트에서 원시 벡터를 스캔할 수 있습니다. <a href="https://milvus.io/docs/configure_indexcoord.md">인덱싱 임계값</a>(<code translate="no">indexCoord.segment.minSegmentNumRowsToEnableIndex</code>)의 기본값은 <strong>1,024</strong>입니다. 이 예에서 핵심 질문은 Milvus가 500개의 행, 10,000개의 벡터 또는 둘 다를 계산하는지 여부입니다.</p>
<ul>
<li><strong>Milvus 2.6.19 이전</strong>에는 <a href="https://github.com/milvus-io/milvus/blob/v2.6.18/internal/datacoord/task_index.go#L176-L189">임계값 검사에서 행 수를 계산</a>했습니다. 행이 500개뿐이면 Milvus는 빌드를 건너뜁니다. 이 벡터 배열에 대한 <a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2402-L2414">임시 인덱스</a>가 없으면 QueryNode는 원시 벡터를 스캔합니다.</li>
<li><strong><a href="https://github.com/milvus-io/milvus/blob/v2.6.19/internal/datacoord/task_index.go#L211-L242">Milvus 2.6.19</a>는 요소 수준 인덱스에 대한 벡터 수 검사를 도입</strong>했습니다. 10,000개의 벡터 추정치는 임계값을 충족합니다. <code translate="no">MAX_SIM</code> 메트릭의 경우 유효 행 수도 자격을 충족해야 하므로 500개의 행은 여전히 부족합니다.</li>
</ul>
<p>급증을 조사하려면 <strong>검색이 느려지는 시점</strong>을 살펴보세요.</p>
<ul>
<li><strong>처음 몇 번의 검색만 느립니다.</strong> 지연 시간이 회복되면서 스토리지 읽기가 감소하면 캐시 동작과 워밍업을 확인하세요. 데이터 워밍업은 인덱스를 생성하지 않습니다.</li>
<li><strong>반복된 검색이 계속 CPU 집약적입니다.</strong> 필드의 인덱스가 새 세그먼트에 구축 및 로드되었는지 확인하세요. 추적이 활성화된 경우 <a href="https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L873-L915">검색 추적</a>은 인덱스 검색의 경우 <code translate="no">finish_searching_vector_index</code>를, 원시 벡터 스캔의 경우 <code translate="no">finish_searching_vector_data</code>를 표시합니다.</li>
<li><strong>기존 검색이 새 세그먼트가 트래픽을 처리하기 전에 느려집니다.</strong> 세그먼트 로딩이 쿼리와 CPU, 디스크 또는 네트워크 대역폭을 두고 경쟁하는지 확인하세요.</li>
</ul>
<h2 id="Writes--Consistency" class="common-anchor-header">쓰기 및 일관성<button data-href="#Writes--Consistency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="5-Why-is-my-insert-throughput-so-low-when-I-send-one-row-at-a-time" class="common-anchor-header">5. 한 번에 한 행씩 보내면 삽입 처리량이 왜 이렇게 낮나요?</h3><p>각 <code translate="no">insert()</code>가 완료될 때까지 기다린 후 다음 행을 보냅니다. 이것이 클러스터의 쓰기 용량에 대해 무엇을 알려주나요? 여러 배치를 한 번에 보내면 처리량이 급증합니다. 각 행의 승인도 더 빨라지나요?</p>
<p>처리 중인 요청이 하나뿐이면 삽입 속도는 주로 클라이언트가 각 응답을 기다리는 시간을 반영합니다. 클러스터의 용량을 추정하려면 동시 요청 수를 점진적으로 늘리면서 처리량과 지연 시간을 모두 추적하세요. <strong>각 행의 승인 시간이 같거나 더 길어지더라도 초당 더 많은 행을 쓸 수 있습니다.</strong></p>
<p>각 요청이 재시도나 일시 중지 없이 100ms가 걸린다고 가정해 보겠습니다. 요청당 한 행이면 초당 10행을 얻습니다. 동일한 요청 지연 시간에서 10개 배치라면 초당 100행을 얻습니다. 이러한 배치 4개가 처리 중이면 400개를 얻습니다. 각 배치의 첫 번째 행도 다른 행이 도착할 때까지 기다립니다.</p>
<p>배치 크기와 동시성을 한 번에 하나씩 변경하세요. 초당 성공한 행 수와 각 행이 클라이언트에 도착한 시점부터 승인까지의 p99 시간을 추적하세요. 처리량이 정체되고 p99가 증가하면 대기열을 확인하세요.</p>
<p>행이 해당 시간을 어디에서 보내는지 확인하려면 배치가 차는 대기 시간, <code translate="no">insert()</code> 호출, 별도의 <code translate="no">flush()</code> 호출을 측정하세요. 배치를 채우는 데 너무 오래 걸리면 행 제한 또는 시간 제한에 도달했을 때 보내세요.</p>
<h3 id="6-Why-was-Session-slower-than-Strong-in-my-read-after-insert-test" class="common-anchor-header">6. 삽입 후 읽기 테스트에서 Session이 Strong보다 느린 이유는 무엇인가요?</h3><p>행을 삽입하고 즉시 ID로 조회합니다. Strong은 더 최근의 데이터가 필요하기 때문에 시간이 더 오래 걸릴 것으로 예상했습니다. 하지만 제 테스트에서는 Session이 더 오래 걸렸습니다. <code translate="no">proxy.timeTickInterval</code>을 줄이면 Session과 Bounded(<code translate="no">common.gracefulTime=0</code> 사용)에는 도움이 되었지만 Strong에는 거의 영향을 미치지 않았습니다. Strong이 온디맨드로 TimeTick을 트리거할 수 있나요?</p>
<p>네, 어떤 경우에는 그렇습니다. <strong>Strong은 더 엄격한 최신성 요구 사항이 있지만, 반드시 더 오래 기다려야 한다는 보장은 아닙니다.</strong> <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L25-L43">Strong</a>은 읽기 시작 시점까지 모든 클라이언트의 쓰기를 고려해야 합니다. Session은 클라이언트가 해당 컬렉션에 대해 추적한 최신 쓰기만 포함하면 됩니다.</p>
<p>삽입이 성공할 때까지 기다렸다가 동일한 세션에서 읽는다면 <strong>두 수준 모두 해당 쓰기를 포함해야 합니다</strong>. 행이 아직 표시되지 않으면 Session 읽기는 <a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/querynodev2/delegator/delegator.go#L1196-L1246">Milvus가 따라잡을 때까지 기다립니다</a>. 삽입을 추적하지 않은 별도의 리더는 Session으로도 이전 데이터를 계속 볼 수 있습니다.</p>
<p>Milvus는 주기적으로 어떤 쓰기가 표시되는지 신호를 보냅니다. 이 신호를 <a href="https://milvus.io/docs/time_sync.md">TimeTick</a>이라고 합니다. Session은 다음 TimeTick을 기다려야 할 수 있습니다. Bounded는 일반적으로 일부 최근 쓰기가 누락되는 것을 허용하지만 유예 기간을 0으로 설정하면 유연성이 사라집니다. <a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/server/wal/interceptors/timetick/inspector/impls.go#L65-L85">간격을 줄이면</a> 두 경우 모두 대기 시간을 줄일 수 있습니다.</p><p>Milvus 2.6부터 <a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/querynodev2/delegator/delegator.go#L922-L942">Strong 읽기는</a> <a href="https://github.com/milvus-io/milvus/blob/v2.6.0/internal/streamingnode/server/wal/adaptor/wal_adaptor.go#L110-L122">스트리밍 서비스</a>가 활성화된 경우 <a href="https://milvus.io/docs/streaming_service.md">TimeTick을 요청할 수 있습니다</a>. 이는 간격을 줄여도 테스트에서 Strong에 미치는 영향이 거의 없었던 이유를 설명할 수 있습니다. 이 최적화는 <a href="https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/client/handler/handler_client_impl.go#L45-L68">샤드의 write-ahead log에 대한 로컬 액세스</a>가 필요합니다. Standalone에서는 쿼리 및 스트리밍 컴포넌트가 함께 실행됩니다. 분산 클러스터에서는 로컬 액세스가 샤드 배치에 따라 달라집니다.</p>
<p>보다 대표적인 비교를 위해 일반적인 쓰기 부하에서 테스트를 반복해 보세요. 짧은 가시성 지연이 허용된다면 기본 유예 기간(grace period)을 사용하는 Bounded도 포함하세요.</p>
<h3 id="7-Why-do-Bounded-searches-time-out-when-Kafka-looks-healthy" class="common-anchor-header">7. Kafka가 정상으로 보이는데 Bounded 검색이 시간 초과되는 이유는 무엇인가요?</h3><p>검색이 시간 초과되면 동일한 브로커에 대한 Kafka fetch 시간 초과가 표시됩니다. 브로커 로그는 정상으로 보이고 다른 컨슈머는 계속 읽고 있으며 영향을 받은 컨슈머가 다시 연결되면 검색이 복구됩니다. 지연이 발생한 위치와 이것이 쓰기 일시 중지도 설명하는지 어떻게 알 수 있나요?</p>
<p><strong>Kafka가 다른 클라이언트에 서비스를 제공하는 동안에도 중단된 하나의 컨슈머는 검색을 지연시킬 수 있습니다.</strong> <a href="https://milvus.io/docs/tune_consistency.md">Bounded 일관성</a>에서 Milvus는 어느 정도의 지연을 허용할 수 있습니다. 채널이 <code translate="no">common.gracefulTime</code>보다 더 뒤처지면 해당 채널이 필요한 검색은 따라잡을 때까지 기다려야 합니다. 이 대기 시간은 요청 마감 시간을 초과할 수 있습니다.</p>
<p>추적(tracing)이 활성화되어 있으면 검색 추적에서 긴 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/querynodev2/delegator/delegator.go#L1209-L1255"><code translate="no">Delegator-waitTSafe</code> 스팬</a>을 찾아보세요. 이는 QueryNode가 채널의 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L15-L19">안전 타임스탬프</a>가 읽기에 필요한 시점에 도달할 때까지 얼마나 기다렸는지 보여줍니다.</p>
<ul>
<li><strong>왜 동일한 브로커인가요?</strong> 컬렉션에 샤드가 하나뿐인 경우 관련 Kafka 파티션을 리드하기 때문에 동일한 브로커가 계속 나타날 수 있습니다. 브로커 ID만으로는 실패가 발생한 위치를 알 수 없습니다.</li>
<li><strong>어디부터 확인해야 하나요?</strong> 시간 초과 동안 다른 컨슈머가 해당 파티션을 계속 읽었는지 확인하세요. 그렇다면 영향을 받은 컨슈머의 연결과 호스트부터 시작하세요. 여러 컨슈머가 함께 중단된 경우 브로커와 공유 네트워크 경로를 확인하세요.</li>
<li><strong>쓰기를 별도로 추적하세요.</strong> 애플리케이션의 전송 및 재시도를 Milvus Proxy에서의 수신 요청 및 오류와 비교하세요. 쓰기 공백이 검색 실패보다 먼저 시작되었거나 더 오래 지속되었다면 공통 원인을 할당하기 전에 두 타임라인을 모두 조사하세요.</li>
</ul>
<p>배포 환경에서 <code translate="no">common.gracefulTime</code> 값을 확인하세요. 이 값은 요청 시간 초과와 별개로 데이터가 얼마나 오래된 것일 수 있는지를 제어합니다. <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L1098">Milvus 2.6.28</a> 및 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/configs/milvus.yaml#L1244">3.0.7</a>에서는 기본값을 5초에서 60초로 올렸습니다. 더 큰 창은 짧은 중단 동안 검색을 계속 실행할 수 있게 해주며, 애플리케이션이 오래된 결과를 허용할 수 있다면 좋습니다.</p>
<h2 id="Scaling-Under-Load" class="common-anchor-header">부하 상태에서의 확장<button data-href="#Scaling-Under-Load" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-How-can-we-reduce-latency-spikes-when-removing-replicas" class="common-anchor-header">8. 복제본을 제거할 때 지연 시간 급증을 줄이려면 어떻게 해야 하나요?</h3><p>각 복제본을 자체 리소스 그룹에 유지하고 있습니다. 트래픽 급증 전에 복제본을 추가하는 것은 잘 작동합니다. 그러나 비수기 비용을 절감하기 위해 더 적은 복제본으로 <code translate="no">load_collection()</code>을 호출하면 지연 시간이 급증하고 처리량이 떨어집니다.</p>
<p>로드된 컬렉션의 경우 <a href="https://milvus.io/docs/resource_group.md#A-good-practice-to-manage-cluster-scaling"><code translate="no">alter_collection_properties()</code></a>를 사용하여 복제본 수와 리소스 그룹을 함께 업데이트하세요. 이 사례에서는 이 API로 전환하여 속도 저하를 해결했습니다.</p>
<p>또한 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/tests/integration/replicas/load/load_test.go#L525-L537"><code translate="no">load_collection()</code>으로 복제본 수를 줄일 수</a> 있지만 그 동작은 릴리스에 따라 다릅니다. 여기서 사용된 Milvus 3.0.7에서는 이렇게 축소하면 컬렉션이 다시 <code translate="no">Loading</code> 상태가 될 수 있습니다. <strong>어떤 방법도 안정적인 지연 시간이나 처리량을 보장하지는 않습니다.</strong></p>
<p>축소하기 전에 유지하려는 그룹이 모든 샤드를 제공할 수 있는지 확인하세요. <a href="https://github.com/milvus-io/milvus/blob/v2.6.25/internal/coordinator/restful_replica.go#L61-L111">Milvus 2.6.25</a> 및 <a href="https://github.com/milvus-io/milvus/blob/v3.0.2/internal/coordinator/restful_replica.go#L59-L109">3.0.2</a>에서는 그룹별 준비 상태 보고가 추가되었습니다. MixCoord에서 <code translate="no">GET /management/replica/loadconfig/compliance?output=per_resource_group</code>를 호출하여 각 그룹에서 <code translate="no">Ready</code>를 확인하세요. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/coordinator/restful_replica.go#L206-L230">그룹이 준비된 것처럼 보일 수</a> 있지만 실제로 컬렉션의 복제본이 의도한 것과 다른 그룹에 있을 수 있습니다.</p>
<p>현재 배치를 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/milvus_client/milvus_client.py#L2709-L2728"><code translate="no">client.describe_replica(collection_name="products")</code></a>로 확인하세요. 유지하려는 그룹을 예상 QPS와 목표 p99 지연 시간으로 부하 테스트하세요. 예를 들어 복제본 3개에서 2개로 축소하려면 <code translate="no">rg_a</code>와 <code translate="no">rg_b</code>에 각각 하나의 복제본을 유지하세요.</p>
<pre><code translate="no" class="language-python">client.<span class="hljs-title function_">alter_collection_properties</span>(
    collection_name=<span class="hljs-string">"products"</span>,
    properties={
        <span class="hljs-string">"collection.replica.number"</span>: <span class="hljs-string">"2"</span>,
        <span class="hljs-string">"collection.resource_groups"</span>: <span class="hljs-string">"rg_a,rg_b"</span>,
    },
)
<button class="copy-code-btn"></button></code></pre>
<p>변경 후 <code translate="no">client.describe_replica(collection_name="products")</code>를 다시 실행하세요. 두 복제본의 <a href="https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/client/types.py#L635-L637"><code translate="no">resource_group</code> 값</a>이 <code translate="no">rg_a</code>와 <code translate="no">rg_b</code>인지 확인하세요. QueryNode를 제거하기 전에 처리량과 지연 시간이 안정될 때까지 기다리세요.</p>
<h2 id="Backup--Migration" class="common-anchor-header">백업 및 마이그레이션<button data-href="#Backup--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="9-My-backup-failed-with-segment--has-no-insert-logs-Did-I-lose-data" class="common-anchor-header">9. 백업이 <code translate="no">segment … has no insert logs</code> 오류로 실패했습니다. 데이터가 손실되었나요?</h3><p>etcd에서 세그먼트를 볼 수 있지만 객체 스토리지에서 해당 insert 로그를 찾을 수 없습니다. <code translate="no">milvus-backup check</code>가 통과한 이유는 무엇이며, 다음에 무엇을 확인해야 하나요?</p>
<p><strong>이 오류만으로는 데이터가 손실되었는지 알 수 없습니다.</strong> Milvus Backup은 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L623-L635">세그먼트에 insert 로그가 있을 것으로 예상했지만 찾지 못한 경우</a> 이 오류를 발생시킵니다. 레벨 제로(L0) 세그먼트에는 삭제가 저장됩니다. 도구가 이를 올바르게 식별하면 누락된 insert 로그로 인해 이 오류가 발생하지 않습니다. <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/app/check.go#L127-L203"><code translate="no">milvus-backup check</code></a>는 임시 객체로 스토리지 액세스를 테스트하며 모든 세그먼트의 파일을 검증하지는 않습니다.</p>
<p>먼저 소스 엔드포인트, 버킷 및 <code translate="no">rootPath</code>를 실행 중인 Milvus 구성과 비교하세요. 소스 버킷을 백업 대상과 별도로 확인하세요. 유효한 버킷도 접두사가 잘못될 수 있습니다. 그런 다음 Birdwatcher에서 예제 ID를 오류에 있는 ID로 바꿔 <code translate="no">show segment --segment=123456 --detail</code>를 실행하세요.</p>
<ul>
<li><strong>Birdwatcher에 L0가 표시되면</strong> Milvus Backup이 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L289-L301">올바른 세그먼트 레벨을 수신했는지</a> 확인하세요. 레벨이 없거나 잘못되면 삭제 전용 세그먼트에 대해 insert 로그를 예상할 수 있습니다.</li>
<li><strong>활성 일반 세그먼트인 경우</strong> 각 참조된 객체가 존재하고 백업 ID가 이를 읽을 수 있는지 확인하세요. 객체가 없는 경우 메타데이터와 스토리지 버전 기록을 보존하세요. etcd 엔트리를 삭제하거나 빈 파일을 만들지 마세요.</li>
</ul>
<p>문제를 해결한 후 백업을 다시 수행하고 격리된 환경에서 복원하세요. 알려진 기본 키, 필드 값 및 삭제된 레코드가 계속 삭제된 상태로 유지되는지 확인하세요.</p>
<h3 id="10-We-restored-250-million-vectors-Can-we-copy-just-the-rows-added-since-the-backup" class="common-anchor-header">10. 2억 5천만 개의 벡터를 복원했습니다. 백업 이후 추가된 행만 복사할 수 있나요?</h3><p>초기 백업 후에도 소스는 쓰기를 계속 수용했습니다. 복원된 컬렉션을 삭제하거나 전체 복원을 다시 실행하지 않고 해당 변경 사항만 적용할 수 있나요?</p>
<p><strong>Milvus Backup은 Milvus 2.6 binlog 백업 이후의 변경 사항만 적용할 수 없습니다.</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109">Milvus 3.0 스냅샷</a>도 특정 시점을 캡처합니다.</p>
<p>복원 중에 발생한 쓰기를 포함하여 백업이 놓친 쓰기에 대한 신뢰할 수 있는 기록이 있다면 복원된 컬렉션을 유지할 수 있습니다.</p>
<ul>
<li><strong>추가된 행을 알고 있다면</strong> 애플리케이션에서 해당 insert를 재생하세요. 원래 기본 키를 보존하고 재시도 시 <a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/insert-and-delete/insert-update-delete.md#L15">중복 insert</a>를 방지하세요. 대상이 AutoID를 사용하는 경우 먼저 <a href="https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/collections/modify-collection.md#L423-L425">소스 ID를 수용하는지</a> 확인하세요. 기존 행도 변경된 경우 insert, upsert 및 delete를 원래 순서대로 재생하세요.</li>
<li><strong>백업에 포함된 쓰기를 알 수 없는 경우</strong> 새 백업을 수행하세요. 시작 전에 쓰기를 일시 중지하고 후속 변경 사항을 캡처할 수 없는 경우 전환(cutover)까지 일시 중지 상태를 유지하세요. 공간이 허용된다면 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L64-L80">새 이름으로 복원</a>하고 아무것도 삭제하기 전에 대체 항목을 검증하세요.</li>
<li><strong>지속적인 복제의 경우</strong> 백업을 수행하기 전에 <a href="https://milvus.io/docs/milvus_cdc_overview.md">Milvus CDC</a>를 계획하세요. <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L5-L17">필요한 복제 메타데이터</a>가 포함된 백업을 사용하고 새 대기(standby)를 구성하세요. <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L19-L27">보조 복원(secondary restore)</a>이 성공할 때까지 CDC를 중지 상태로 유지한 다음 결과 체크포인트에서 복제를 시작하세요. 일반 복원 후 CDC를 활성화해도 이전 간격이 자동으로 채워지지 않습니다.</li>
</ul>
<h3 id="11-Can-we-move-from-MinIO-to-Azure-Blob-Storage-without-another-full-restore" class="common-anchor-header">11. 전체 복원 없이 MinIO에서 Azure Blob Storage로 이동할 수 있나요?</h3><p>데이터 복원에 오랜 시간이 걸립니다. MinIO에서 Azure로 객체를 복사하고 Milvus 스토리지 설정을 변경할 수 있나요?</p>
<p><strong>라이브 MinIO 버킷을 복사하고 엔드포인트를 전환하는 것은 피하는 것이 좋습니다.</strong> 파일과 클러스터 메타데이터는 다른 시점을 반영할 수 있습니다. Milvus 2.6에서는 유효한 백업을 재사용할 수 있지만 대상은 여전히 데이터를 가져와야 합니다.</p>
<ul>
<li><strong>Binlog 백업 (Milvus 2.6).</strong> <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/transfer.md#L7-L19">Milvus Backup 전송 가이드</a>는 스트리밍 전송에 Azure를 지원하지 않는 것으로 나열합니다. <strong>Azure에서 백업을 스테이징하는 것은 검증되지 않은 해결 방법입니다.</strong> 이를 평가하려면 메타데이터를 포함한 전체 백업을 대상 Azure 계정의 별도 컨테이너에 복사하세요. 정확한 버전과 스토리지 설정으로 격리 환경에서 대표적인 복원을 테스트하세요. 전환을 계획하기 전에 행 수, 알려진 레코드 및 검색 결과를 확인하세요.</li>
<li><strong>스냅샷 백업 (Milvus 3.0).</strong> 백업과 대상이 동일한 스토리지 서비스를 사용하는 경우 기본 복원은 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L64-L72">파일을 복사하고 기존 인덱스를 재사용</a>합니다. 대상이 다른 서비스에서 스냅샷을 읽을 수 있는 경우 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109"><code translate="no">--strategy=import_snap</code></a>은 행을 다시 가져옵니다. 인덱스 파일은 재사용하지 않습니다. 백업 메타데이터에서 인덱스를 다시 생성하려면 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_ddl_task.go#L415-L451"><code translate="no">--rebuild_index</code></a>를 추가하세요. <code translate="no">import_snap</code>의 경우 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L519-L543">Milvus Backup v0.6.2</a> 이상을 사용하고 스냅샷의 데이터 세그먼트를 확인하세요. <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/datacoord/bulkimport/snapshot.go#L349-L363">Milvus 3.0.4–3.0.6</a>을 실행하는 대상에는 Storage V3 데이터 세그먼트가 필요합니다. Storage V2 또는 V2/V3 혼합 스냅샷의 경우 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md#L149">Milvus 3.0.7 이상</a>을 사용하세요.</li>
</ul>
<p>느린 binlog 복원의 경우 파일 전송, 가져오기 및 인덱스 구축 시간을 각각 측정하세요. 이 경우 DataNode를 추가하면 복원 속도가 빨라졌습니다. 가져오기가 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L937-L938">DataNode 작업 슬롯</a>을 기다리고 있고 스토리지에 여유 대역폭이 있다면 시도해 보세요.</p><h2 id="Building-Milvus" class="common-anchor-header">Milvus 빌드하기<button data-href="#Building-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="12-Why-is-my-local-Milvus-build-taking-days-and-using-so-much-disk-space" class="common-anchor-header">12. 로컬 Milvus 빌드가 며칠이 걸리고 디스크 공간을 너무 많이 사용하는 이유는 무엇인가요?</h3><p>소스에서 Milvus를 빌드해야 합니다. 빌드가 이미 수십 기가바이트의 디스크 공간을 사용했는데도 <code translate="no">make</code>가 여전히 의존성을 처리하고 있습니다. 이 모든 패키지가 필요한가요, 아니면 이 단계를 건너뛸 수 있나요?</p>
<p><strong>클린 빌드에서는 의존성 단계를 유지하세요.</strong> Conan이 빌드에 필요한 패키지를 선택합니다. <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/3rdparty_build.sh#L147-L162">Milvus 빌드 스크립트</a>는 사전 빌드된 바이너리를 사용할 수 없으면 패키지를 로컬에서 컴파일할 수 있습니다. 그래서 빌드가 진행되는 동안에도 패키지 수가 그대로 유지될 수 있습니다.</p>
<ul>
<li><strong>무엇이 커지고 있는지 확인하세요.</strong> Conan 캐시, C++ 빌드 출력, Go 모듈 캐시, 빌더 이미지에서 다운로드된 바이트를 별도로 측정하세요. 동일한 다운로드가 계속 재시도되는지, 아니면 컴파일러가 큰 패키지를 처리하고 있는지 빌드 로그를 확인하세요.</li>
<li><strong>빌드 환경 내부의 리소스를 확인하세요.</strong> VM이나 컨테이너에서 빌드하는 경우 사용할 수 있는 CPU와 메모리 양을 확인하세요. <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/core_build.sh#L19-L32">코어 빌드 스크립트</a>는 기본적으로 감지된 CPU 수를 사용합니다. 유휴 코어와 여유 메모리로 단일 작업이 실행 중이라면 병렬 처리를 점진적으로 늘리세요.</li>
<li><strong>반복 빌드의 경우</strong> 캐시를 보존하세요. 필수 의존성이 설치되었고 여전히 빌드와 일치하는지 확인한 후에만 <a href="https://github.com/milvus-io/milvus/blob/v2.6.28/DEVELOPMENT.md#L211-L227"><code translate="no">make SKIP_3RDPARTY=1</code></a>을 사용하세요.</li>
</ul>
<h2 id="See-you-in-2027" class="common-anchor-header">2027년에 만나요<button data-href="#See-you-in-2027" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 커뮤니티의 모든 분께 2026년 한 해 동안 질문하고 아이디어를 나누고 코드를 작성하며 서로 도와주는 등 다양한 방식으로 기여해 주셔서 감사드립니다.</p>
<p>여러분과 함께 Milvus를 만들 수 있어 감사합니다. 새해 복 많이 받으세요!</p>
