---
id: milvus-import-v3.md
title: 'Milvus Import V3: 더 빠른 대량 임포트, 더 적은 I/O 요청'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: Milvus Import V3는 64개 파티션 테스트에서 가져오기 시간을 79% 단축했습니다. 작동 방식과 업그레이드 방법을 확인하세요.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>파티션을 추가하면 Milvus가 동일한 Parquet 파일을 가져오는 데 왜 더 오래 걸릴까요?</p>
<p>파티션 키로 <code translate="no">tenant_id</code>를 사용한다면 이런 현상을 본 적이 있을 것입니다. 작업을 확인하면 가져온 행 수가 총 개수와 일치합니다. 몇 분이 지나도 상태는 여전히 <code translate="no">Importing</code>으로 표시됩니다. 파일과 파티션이 충분히 많으면 작업이 실패할 수도 있습니다.</p>
<p>가져오기 용량이 수 기가바이트에서 수백 기가바이트로 늘어나면서 이러한 문제가 나타나기 시작했습니다. 그 무렵 많은 팀이 단일 <a href="https://milvus.io/docs/multi_tenancy.md">멀티 테넌트 컬렉션</a>에서 수십 개, 심지어 수백 개의 파티션을 사용하고 있었습니다. Import V3에서는 이러한 문제를 해결하기 위해 대량 가져오기 파이프라인을 재설계했습니다. Milvus 3.0.7부터 클러스터가 버전 요구 사항을 충족하면 Import V3가 기본으로 활성화됩니다. 새로운 기능은 다음과 같습니다:</p>
<ul>
<li><p><strong>더 빠른 대량 가져오기.</strong> Import V3는 소스 파일을 읽는 데 걸리는 시간을 줄이고 마지막 행이 기록된 후의 대기 시간을 단축합니다. 샤드 2개와 파티션 64개로 테스트한 결과 가져오기 시간이 약 84분에서 18분으로 79% 단축되었습니다. 단일 파티션에서도 동일한 가져오기 시간이 23% 단축되었습니다.</p></li>
<li><p><strong>더 적은 소형 세그먼트와 스토리지 요청.</strong> 데이터를 더 큰 배치로 작성하여 소형 세그먼트 생성을 줄이고 객체 스토리지에 보내는 요청 수를 줄입니다. 스토리지 제공업체가 요청별로 요금을 부과하는 경우 비용도 절감할 수 있습니다.</p></li>
<li><p><strong>대규모 다중 파티션 가져오기 지원 개선.</strong> 테스트에서 Import V3는 동일한 입력 파일과 클러스터 리소스를 사용하면서 이전에 더 높은 파티션 수에서 실패했던 작업을 완료했습니다.</p></li>
</ul>
<p>동일한 파일과 API 호출을 계속 사용할 수 있습니다. Import V3는 오픈소스 Milvus의 일부이며 GitHub의 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">디자인 문서</a>에서 모든 단계를 자세히 다룹니다.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Import V2에서 Import V3로 무엇이 바뀌었나<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 2.x의 대량 가져오기 파이프라인을 <em>Import V2</em>라고 부릅니다. 가져오기 용량이 작고 컬렉션의 파티션이 적을 때는 잘 작동했습니다. 둘 다 커지면서 데이터를 구성하고 쓰는 방식을 다시 생각해야 했습니다.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>영역</th><th>Import V2</th><th>Import V3</th><th>사용자에게 의미하는 바</th></tr>
</thead>
<tbody>
<tr><td>세그먼트 계획</td><td>각 태스크가 자체 세그먼트를 작성</td><td>태스크 간에 세그먼트를 계획</td><td>소형 세그먼트 감소</td></tr>
<tr><td>객체 스토리지</td><td>잦은 소규모 쓰기</td><td>더 크고 배치된 쓰기</td><td>스토리지 요청 감소</td></tr>
<tr><td>정렬</td><td>가져오기 후 세그먼트 정렬 및 재작성</td><td>미리 정렬된 조각 병합</td><td>마지막 행이 기록된 후 대기 시간 단축</td></tr>
<tr><td>Parquet 파일 읽기</td><td>전체 읽기 2회</td><td>푸터 확인 및 전체 읽기 1회</td><td>소스 데이터를 읽는 횟수 1회 감소</td></tr>
<tr><td>메타데이터</td><td>모든 파일과 버킷의 통계</td><td>파일별 행 수, ID 범위, 조각 할당</td><td>대규모 가져오기가 메타데이터 크기 제한을 회피</td></tr>
<tr><td>DataNode 리소스</td><td>메모리 사용량 낮음</td><td>메모리 사용량 증가 및 디스크의 임시 파일</td><td>추가 메모리와 로컬 디스크 공간 확보 필요</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2는 각 Parquet 파일을 두 번 읽고 모든 세그먼트를 다시 작성합니다. Import V3는 각 파일을 한 번 읽고, Reshard 중에 행을 그룹화하고 정렬하며, 정렬된 조각을 세그먼트로 병합합니다.</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">이제 여러 태스크가 하나의 세그먼트에 기여할 수 있습니다</h3><p>V3에서는 소스 파일을 읽는 작업과 각 세그먼트에 들어갈 행을 결정하는 작업을 분리합니다. 이로 인해 가져오기 시간이 파티션 수에 덜 민감해집니다.</p>
<p><strong>그렇다면 V2에서 더 많은 파티션이 있는 컬렉션으로 동일한 파일을 가져오는 데 더 오래 걸린 이유는 무엇일까요?</strong> V2에서 DataCoord는 소스 파일을 크기별로 그룹화하고 각 그룹을 별도의 가져오기 태스크에 할당했습니다. 각 태스크는 자신의 파일을 읽고 자체 세그먼트를 작성했습니다.</p>
<p>까다로운 점은 세그먼트에 동일한 샤드와 파티션에 속하는 행만 포함될 수 있다는 것입니다. 이러한 조합을 <em>버킷</em>이라고 합니다. 동일한 버킷의 행이 수백 개의 소스 파일에 분산되어 있을 수 있습니다.</p>
<p>세 개의 가져오기 태스크가 각각 동일한 네 개의 버킷에 대한 데이터를 가지고 있다고 가정해 보겠습니다. 버킷당 하나의 세그먼트면 충분하더라도 V2는 최소 12개의 세그먼트를 작성합니다.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>세 개의 태스크는 각각 네 개의 버킷에 대해 별도의 세그먼트를 작성합니다</span>
  </span>
</p>
<p>파티션이 많을수록 각 태스크가 작성해야 할 버킷도 늘어납니다. 쓰기 버퍼가 여러 버킷에 나뉘어 각각에 할당되는 공간이 줄어듭니다. 결과적으로 태스크는 더 작은 배치를 더 자주 플러시하게 됩니다. 동일한 양의 데이터가 훨씬 더 많은 세그먼트에 분산될 수 있고, 쓰기 요청도 훨씬 더 많이 발생할 수 있습니다.</p>
<p>버퍼를 늘리거나 태스크 수를 줄여도 해결되지 않습니다. 문제는 타이밍이었습니다. V2는 소스 파일이 서로의 행을 볼 수 없는 태스크들에 이미 분할된 후, 각 태스크가 쓰는 동안에만 행을 버킷에 할당했습니다.</p>
<p>V3에서도 태스크는 파일을 병렬로 읽습니다. 하지만 세그먼트에 직접 쓰는 대신 <em>프래그먼트</em>라고 하는 중간 파일을 생성합니다.</p>
<p><strong>Reshard</strong> 중에 각 DataNode는 소스 파일을 읽으면서 행을 버킷별로 그룹화합니다. 버킷 버퍼가 가득 차면 DataNode는 행을 기본 키로 정렬하고 인코딩한 다음, 읽기를 계속하는 동안 백그라운드에서 프래그먼트를 업로드합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>세 파일의 행이 버킷별로 그룹화되고 기본 키로 정렬됩니다</span>
  </span>
</p>
<p>MapReduce를 사용해 본 적이 있다면 여기서 버킷을 그룹화 키로 사용하는 셔플과 정렬 과정을 알아볼 수 있을 것입니다.</p>
<p>마지막 업로드 후 각 태스크는 모든 프래그먼트의 버킷, 행 수, 크기를 나열하는 <em>매니페스트</em>를 작성합니다. 그런 다음에야 DataCoord는 태스크를 완료로 표시합니다.</p>
<p><strong>Planning</strong> 단계에서 DataCoord는 모든 태스크의 매니페스트를 수집하고 프래그먼트를 버킷별로 그룹화한 다음, 크기를 합산하여 세그먼트 경계를 결정합니다.</p>
<p>예를 들어, <strong>동일한 버킷의 128MB 프래그먼트 8개는 서로 다른 세 개의 태스크가 만들었더라도 1GB 세그먼트 하나를 채울 수 있습니다</strong>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>세 개의 태스크가 버킷 B에 대해 11개의 프래그먼트를 생성합니다. 8개는 첫 번째 세그먼트로, 3개는 다음 세그먼트로 들어갑니다</span>
  </span>
</p>
<p>DataCoord는 계획된 각 세그먼트에 고유 ID를 할당합니다. 프래그먼트를 분할하거나 여러 세그먼트에 걸쳐 공유하지 않습니다. 대상 크기보다 큰 프래그먼트는 자체 세그먼트를 갖게 됩니다.</p>
<p>이렇게 하면 소스 파일을 읽는 태스크 수와 관계없이 각 버킷의 데이터 양에 따라 세그먼트 크기가 결정됩니다.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">별도의 정렬 및 재작성 없음</h3><p>이 프래그먼트에는 또 다른 장점이 있습니다. 프래그먼트는 이미 기본 키로 정렬되어 있으며, 이는 Milvus가 인덱싱과 검색에 필요로 하는 순서입니다.</p>
<p>여기서 앞서 제기했던 또 다른 질문으로 돌아가게 됩니다. <strong>가져온 행 수가 전체와 일치하는데도 가져오기 작업이 여전히 <code translate="no">Importing</code>으로 표시되는 이유는 무엇일까요?</strong></p>
<p>V2에서는 정렬되지 않은 세그먼트를 작성했습니다. 마지막 행이 작성된 후에도 각 세그먼트를 다시 읽어 기본 키로 정렬하고 다시 객체 스토리지에 작성해야 했습니다. 이 단계를 <em>SortCompaction</em>이라고 합니다.</p>
<p>테스트에서 정렬 자체는 몇 초밖에 걸리지 않았습니다. 대부분의 시간은 데이터를 이동하는 데 사용되었습니다. 그리고 생성된 작은 세그먼트가 많을수록 이 과정을 더 많이 반복해야 했습니다.</p>
<p>V3에서 각 <strong>Import</strong> 태스크는 정렬된 프래그먼트 목록을 받아 <em>k-way 병합</em>을 사용하여 단일 세그먼트로 병합합니다.</p>
<p>각 프래그먼트의 다음 행을 비교하고 기본 키가 가장 작은 행을 작성합니다. 이렇게 하면 전체 세그먼트를 메모리에 로드하지 않고도 정렬된 세그먼트를 생성할 수 있습니다.</p>
<p>기본적으로 한 번에 최대 128개의 프래그먼트를 병합합니다. 더 큰 그룹의 경우 여러 단계로 나누어 병합하고 중간 결과는 로컬 디스크에 유지합니다. 각 프래그먼트는 객체 스토리지에서 한 번만 읽고 작업이 끝나면 임시 파일을 삭제합니다.</p>
<p>또한 표준 세그먼트 작성기를 재사용하여 타임스탬프를 할당하고, 기본 키 통계를 수집하고, Bloom 필터를 구축하고, 큰 <code translate="no">TEXT</code> 값을 별도 객체로 분할하고, BM25용 용어 빈도를 기록합니다.</p>
<p><strong>별도의 정렬 및 재작성 단계는 사라졌습니다.</strong> 작업이 인덱스 구축 완료를 기다리는 동안에는 여전히 <code translate="no">Importing</code>으로 표시될 수 있습니다.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Parquet 파일당 전체 읽기 한 번</h3><p>Reshard 후에 세그먼트를 계획하면 가져오기 시작 시 수행해야 할 작업도 줄어듭니다.</p>
<p>V2에서는 각 소스 파일을 두 번 읽었습니다. 첫 번째 패스에서는 각 버킷의 행 수와 바이트 수를 계산하여 DataCoord가 세그먼트를 계획할 수 있게 했습니다. 그 통계를 유지하고 행을 버린 다음 가져오기 중에 파일을 다시 읽었습니다.</p>
<p>V3에서는 프래그먼트 매니페스트에서 실제 데이터 분포를 얻습니다. <strong>PreImport</strong> 중에 필요한 것은 각 파일의 총 행 수뿐입니다.</p>
<p>Parquet 및 NumPy 파일의 경우 각각 파일 푸터와 헤더에서 해당 정보를 얻을 수 있습니다. JSON 및 CSV 파일은 행 수를 세기 위해 여전히 전체 스캔이 필요합니다.</p>
<p><strong>그렇다면 왜 여전히 PreImport가 필요할까요?</strong></p><p>Milvus는 모든 행에 내부 ID를 할당합니다. AutoID가 활성화되면 기본 키도 생성합니다. 작업이 실패하고 다른 DataNode가 이를 재시도하는 경우, 두 노드 모두 동일한 행에 동일한 ID를 할당해야 합니다.</p>
<p>행 수를 알면 Reshard가 시작되기 전에 각 파일에 대해 고정된 ID 범위를 예약할 수 있습니다. 우리는 해당 범위를 write-ahead log(WAL)와 작업 메타데이터에 기록하므로 모든 재시도가 동일한 ID를 사용합니다.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">대용량 가져오기의 실패 감소</h3><p>버킷별 통계를 제거한 것은 대용량 가져오기에서 발생한 또 다른 문제를 해결하기 위해서이기도 합니다.</p>
<p>V2에서 DataCoord는 해당 통계를 Milvus의 메타데이터 저장소인 etcd에 저장했습니다. 통계 테이블의 크기는 소스 파일 수에 버킷 수를 곱한 만큼 증가했습니다. 128개 파티션으로 테스트했을 때, 테이블이 단일 etcd 요청의 2MB 제한을 초과하여 가져오기가 실패했습니다.</p>
<p>즉, 데이터 세트가 동일하게 유지되더라도 파티션을 추가하는 것만으로 가져오기가 실패할 수 있었습니다.</p>
<p>V3는 해당 테이블을 제거합니다. DataCoord는 각 파일의 행 수와 ID 범위, 그리고 세그먼트와 프래그먼트 간의 매핑만 추적하면 됩니다. 이를 통해 수백 개의 파티션에 데이터를 가져올 때 발생하는 실패 원인 중 하나가 제거되었습니다.</p>
<p><strong>하지만 병합 중에 노드가 실패하면 어떻게 될까요?</strong></p>
<p>다른 노드가 동일한 세그먼트 계획을 사용하여 병합을 재시도할 수 있습니다. DataCoord는 이전 시도의 늦은 결과를 무시하여 중복 제출을 방지합니다. 컬렉션 스키마와 일치하지 않는 파일과 같은 입력 오류는 여전히 전체 작업을 실패시킵니다. Milvus는 부분 가져오기를 커밋하지 않습니다.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">파티션 수 증가에 따른 고정 버퍼 예산</h3><p>파티션이 많아진다는 것은 Reshard 중에 버퍼링할 버킷도 많아진다는 뜻입니다. 그렇다면 메모리는 얼마나 필요할까요?</p>
<p>프래그먼트의 기본 목표 크기는 128MB입니다. 샤드 2개와 파티션 1,024개가 있으면 버킷은 2,048개입니다. 모든 버킷에 대해 한 번에 128MB를 버퍼링한다면, <strong>단일 작업에 256GB의 메모리가 필요합니다.</strong></p>
<p>대신, 각 Reshard 작업에는 행 버퍼링을 위한 고정 메모리 예산이 주어집니다. 데이터가 맞고 노드에 사용 가능한 메모리가 충분하다면 모든 것이 메모리에 유지됩니다.</p>
<p>작업이 예산에 도달하면 가장 큰 버킷 버퍼를 로컬 디스크로 스필(spill)합니다. 가장 큰 버퍼를 선택하면 더 작은 버퍼를 메모리에 유지하면서 가장 많은 공간을 확보할 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>이 예시에서는 24개의 버킷이 2GB 메모리 예산을 공유합니다. 가장 큰 버퍼가 먼저 로컬 디스크로 스필됩니다.</span>
  </span>
</p>
<p>작업이 소스 파일 읽기를 마치면 스필된 행을 다시 읽고, 나머지 행과 함께 정렬한 다음 프래그먼트를 작성합니다. 임시 파일은 사용 후 삭제되며 재시작 시 정리됩니다.</p>
<p>DataNode는 또한 각 배치 후 사용 가능한 메모리를 확인하여 메모리가 부족하면 더 일찍 스필할 수 있습니다.</p>
<p>동시에 실행되는 작업 수를 제어하기 위해 DataCoord와 DataNode는 각 작업에 대해 동일한 메모리 추정치를 사용합니다. 리소스가 부족하면 새 작업은 대기합니다.</p>
<p><strong>Import V3는 메모리를 사용하여 I/O 요청 수를 줄입니다.</strong> 32GB 메모리의 DataNode에서 실행한 벤치마크에서 V3는 노드당 최대 26~30GB를 사용한 반면, V2는 11~26GB를 사용했습니다. 각 작업의 버퍼 예산이 고정되어 있기 때문에 파티션 수를 1개에서 1,024개로 늘려도 이 최대 사용량은 증가하지 않았습니다. 스필된 행을 위해 로컬 디스크 공간도 일부 필요합니다.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">10가지 구성에 걸친 벌크 임포트 벤치마크<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>동일한 데이터 세트와 클러스터에서 Import V2와 V3를 테스트했습니다. 10가지 구성에서 샤드 수와 파티션 수만 변경했습니다.</p>
<table>
<thead>
<tr><th>테스트 설정</th><th>값</th></tr>
</thead>
<tbody>
<tr><td>데이터 세트 크기</td><td>약 111GB</td></tr>
<tr><td>행 수</td><td>약 3,800만 개</td></tr>
<tr><td>소스 파일</td><td>Parquet 파일 1,100개, 11개의 가져오기 작업으로 제출</td></tr>
<tr><td>스키마</td><td>13개 필드, <code translate="no">FLAT</code> 인덱스가 있는 512차원 <code translate="no">FLOAT16_VECTOR</code> 필드 포함</td></tr>
<tr><td>DataNode</td><td>10개, 각각 8코어 CPU와 32GB 메모리</td></tr>
<tr><td>샤드</td><td>1 또는 2</td></tr>
<tr><td>파티션</td><td>1~1,024개, 파티션 키 사용</td></tr>
<tr><td>대상 세그먼트 크기</td><td>1GB</td></tr>
<tr><td>가져오기 시간</td><td>제출부터 <code translate="no">Completed</code>까지의 종단 간 시간(인덱스 빌드 포함)</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">64개 파티션에서 가져오기 시간 79% 단축</h3><p>샤드 2개와 파티션 64개 구성에서 Import V3는 가져오기 시간을 약 84분에서 약 18분으로 79% 단축했습니다.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>샤드 × 파티션</th><th>Import V2</th><th>Import V3</th><th>시간 절약</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5,058 s</td><td>1,069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>실패</td><td>1,075 s</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>실패</td><td>1,036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>10가지 구성 모두에서의 가져오기 시간입니다. 줄무늬 막대는 실패한 두 V2 가져오기에 대한 추정치입니다.</span>
  </span>
</p>
<p>10가지 구성 모두에서 Import V3는 파티션 수가 1에서 1,024로 증가했음에도 각 가져오기를 약 10~18분 만에 완료했습니다. V2가 완료한 8가지 구성에서 V3는 가져오기 시간을 14%에서 79%까지 단축했습니다. 파티션이 128개와 1,024개일 때 V2는 가져오기를 완료하지 못했습니다. V3는 두 가져오기를 모두 18분 미만으로 마쳤습니다.</p>
<p>64-파티션 테스트는 데이터가 얼마나 조각화될 수 있는지도 보여주었습니다. V2에서는 1,100개의 파일이 12개 이상의 가져오기 작업으로 분할되었고, 각 작업은 128개 버킷 모두에 데이터를 기록했습니다. 데이터 분포와 1GB 목표 세그먼트 크기를 고려할 때 각 버킷에는 세그먼트가 1~2개만 필요했고, 총 약 200개였습니다. V3는 버킷당 2개씩 256개를 기록했습니다. V2는 평균 64MB에 불과한 약 2,000개를 생성했습니다.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">객체 스토리지 요청 98% 감소<button data-href="#98-Fewer-Object-Storage-Requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>가져오기 시간의 차이에도 불구하고 두 버전 모두 거의 같은 양의 데이터를 전송했습니다. 각각 약 130GB를 읽고 약 215GB를 기록했습니다.</p>
<p>차이는 필요한 요청 수였습니다. 샤드 2개와 파티션 64개에서 총 요청 수는 <strong>약 217만 건에서 43,000건으로</strong> 약 98% 감소했습니다. V2는 2,000개 세그먼트에 걸쳐 데이터를 작은 배치로 기록한 다음 SortCompaction 중에 모든 세그먼트를 다시 읽고 다시 기록했습니다. V3는 최대 128MB의 조각을 기록하고 병합 중에 각 조각을 한 번만 읽었습니다.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>샤드 × 파티션</th><th>요청 유형</th><th>Import V2</th><th>Import V3</th><th>감소</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>읽기</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>쓰기</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>읽기</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>쓰기</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>S3 읽기 요청(왼쪽) 및 쓰기 요청(오른쪽). 줄무늬 막대는 실패한 두 V2 가져오기에 대한 추정치입니다.</span>
  </span>
</p>
<p>두 샤드 테스트에서 파티션 수를 4에서 64로 늘리자 V3의 읽기 요청은 17,000건에서 21,000건으로 증가한 반면 쓰기 요청은 약 22,000건으로 유지되었습니다.</p>
<p>파티션이 1,024개일 때 V3는 64개일 때보다 더 많은 읽기/쓰기 요청을 수행했습니다: 약 104,000건의 읽기와 59,000건의 쓰기입니다. 세그먼트는 버킷을 걸쳐 있을 수 없으므로 2,048개 버킷이면 최소 2,048개 세그먼트가 필요하며, 대부분이 1GB에 한참 미치지 못합니다. 그럼에도 두 가져오기는 거의 같은 시간에 완료되었습니다.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Import V3 활성화 및 확인<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>부터는 클러스터가 버전 요구 사항을 충족하면 Import V3가 자동으로 활성화됩니다. 기존 파일과 API 호출은 그대로 사용할 수 있습니다.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Import V3로 업그레이드<button data-href="#Upgrading-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><strong>업그레이드 전에 각 DataNode의 사용 가능한 메모리와 로컬 디스크 공간을 확인하세요.</strong> 기본 설정은 대부분의 배포 환경에서 문제없이 작동합니다.</p>
<ul>
<li><p><strong>메모리.</strong> <code translate="no">reshardResidentBucketCap</code>을 16으로, <code translate="no">fragmentSizeInMB</code>를 128로 설정하면 각 Reshard 작업의 버퍼 예산은 2GB(16 × 128MB)입니다. 쓰기 버퍼와 여유 메모리를 포함하여 <strong>작업당 5~6GB의 메모리</strong>가 필요할 것으로 추정합니다.</p></li>
<li><p><strong>로컬 디스크.</strong> 별도의 테스트에서 8GB 및 16GB 메모리를 가진 노드의 128개 버킷에 40GB의 데이터를 가져왔습니다. 작업은 약 40~55GB의 임시 데이터를 디스크에 기록하면서 성공적으로 완료되었습니다. 볼륨 크기를 정하기 전에 자체 워크로드로 디스크 사용량을 확인하세요.</p></li>
</ul><p><strong>표준 업그레이드의 경우 <code translate="no">dataCoord.import.enableImportV3</code>를 <code translate="no">auto</code>로 설정해 두세요.</strong> 모든 온라인 DataNode, StreamingNode, DataCoord가 1분 이상 Milvus 3.0.7 이상을 실행하면 새 파일 가져오기에서 V3를 사용합니다. 이미 진행 중인 작업은 원래 버전을 계속 사용합니다.</p>
<blockquote>
<p><strong>중요.</strong> 활성화는 단방향입니다. Import V3가 활성화되면 V2로 되돌리거나 호환되지 않는 버전으로 다운그레이드할 수 없습니다. 지금 V2를 유지해야 한다면 V3가 활성화되기 전에 <code translate="no">dataCoord.import.enableImportV3</code>를 <code translate="no">false</code>로 설정하세요.</p>
</blockquote>
<p>대량 가져오기가 프로덕션 워크플로우의 일부라면 업그레이드 전에 버전 호환성을 확인하고 테스트 클러스터에서 대표적인 가져오기를 실행하세요.</p>
<p>다음 설정은 V3를 강제로 켜고 버전 확인을 건너뜁니다. 모든 DataNode, StreamingNode, DataCoord가 V3를 지원하는지 확인한 후에만 사용하세요.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">가져오기 실행 및 검증</h3><p><strong>이미 대량 가져오기를 사용 중이라면</strong> 기존 스크립트를 테스트 컬렉션에 대해 실행하세요. 파일, 샤드 수, 파티션 수, 인덱스 설정을 동일하게 유지하여 업그레이드 전후의 가져오기 시간을 비교할 수 있습니다.</p>
<p><strong>대량 가져오기가 처음이라면</strong> 컬렉션을 만들고, <a href="https://milvus.io/docs/prepare-source-data.md">스키마에 맞게 데이터를 준비</a>한 다음, 파일을 객체 스토리지에 업로드하세요. 그런 다음 <a href="https://milvus.io/docs/import-data.md">가져오기 작업을 제출</a>하세요.</p>
<p>어느 쪽이든 작업 ID를 저장하고 다음 두 가지를 확인하는 데 사용하세요.</p>
<ol>
<li><p><strong>어떤 버전이 실행되었나요?</strong> DataCoord 로그에서 작업 ID와 함께 <code translate="no">import v3 planning packed segment plans</code>를 찾아보세요. Milvus 3.0.7 및 3.0.8에서 이 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">INFO 메시지</a>는 작업이 V3 계획에 도달했음을 확인합니다. 진행 상태 API 자체는 가져오기 버전을 보고하지 않습니다.</p></li>
<li><p><strong>가져오기가 성공했나요?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">가져오기 진행 상태를 확인</a>하고 <code translate="no">Completed</code>를 기다리세요. 행 수를 확인하고 이전 실행과 경과 시간을 비교하세요. 작업이 <code translate="no">Failed</code>를 반환하면 <code translate="no">reason</code> 필드를 확인하세요.</p></li>
</ol>
<p>파티션을 추가하면서 가져오기 속도가 느려지거나 실패하기 시작했다면 테스트 클러스터를 Milvus 3.0.7 이상으로 업그레이드하고 그중 하나를 다시 실행하세요. 결과가 어떠셨는지 듣고 싶습니다. 업그레이드 전후 수치를 <a href="https://milvus.io/community">Milvus 커뮤니티</a>와 공유해 주세요.</p>
