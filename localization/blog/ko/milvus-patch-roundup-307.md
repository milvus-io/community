---
id: milvus-patch-roundup-307.md
title: 'Milvus 3.0 패치 요약: 3.0.7까지의 변경 사항'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Milvus 3.0.1–3.0.7 업데이트의 StructArray, 외부 컬렉션, 하이브리드 검색 변경 사항과 프로덕션 수정 사항 및
  업그레이드 고려 사항을 검토하세요.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1부터 3.0.7까지는 StructArray를 업데이트하고 발전시키는 작업, 외부 파일에서 직접 희소 벡터와 중첩 레코드를 검색하는 작업, 가중치가 적용된 순위 융합과 재순위화를 사용한 하이브리드 검색 조정 작업을 더 쉽게 만들었습니다. 이번 요약에는 누락되거나 오래된 쿼리 결과에 대한 수정 사항과 Pulsar 데이터 손실 시나리오, 더 빠른 필터링, 더 신속한 장애 조치, 인덱스 구축 개선, 업그레이드 전 확인해야 할 사항도 포함되어 있습니다. 전체 목록은 <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">릴리스 노트</a>에서 확인할 수 있습니다.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">네이티브 StructArray 내부의 값 업데이트<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0은 부모-자식 관계를 가진 데이터를 위해 <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a>를 도입했습니다. 쇼핑 카탈로그의 각 제품이 각각 고유한 SKU, 이미지 임베딩, 색상, 크기, 재고 수량을 가진 변형 레코드 목록을 보유한다고 가정해 보세요. StructArray는 각 자식 데이터를 부모 아래에 목록으로 중첩된 구조체로 유지합니다. 그러면 요소 수준 필터가 빨간색과 대형이 같은 레코드에서 일치하도록 요구할 수 있습니다. 이와 동일한 모델은 여러 구절이 있는 문서나 여러 이미지가 있는 제품에도 적용됩니다.</p>
<p>이런 방식으로 레코드를 모델링했다면 다음 질문은 어떻게 최신 상태로 유지할 것인가입니다. 두 가지 패치가 도움이 됩니다.</p>
<ul>
<li><strong>요소 또는 값 하나 업데이트 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> 부분 업데이트는 기존 Array 요소 하나, 완전한 StructArray 요소 하나, 또는 StructArray 요소 내의 하위 값 하나를 교체할 수 있습니다. 예를 들어 두 번째 레코드의 재킷이 매진된 경우 다른 레코드를 보내지 않고 <code translate="no">records[1].stock</code>을 <code translate="no">0</code>으로 교체할 수 있습니다.</li>
<li><strong>하위 필드 추가 또는 제거 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> 기존 <code translate="no">StructArray</code>에 nullable 하위 필드를 추가하거나 더 이상 사용하지 않는 하위 필드를 제거할 수 있습니다. 기존 변형은 업데이트할 때까지 이 하위 필드에 대해 NULL을 반환합니다. 예를 들어 하위 필드 <code translate="no">material</code>을 추가한 후 해당 원단으로 만든 변형에서는 <code translate="no">"gore-tex"</code>로 설정하면 됩니다.</li>
</ul>
<p>SDK마다 자체 릴리스 버전이 있습니다. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a>은 <code translate="no">FieldOp.path_replace()</code>를 추가했으며, 당시 문서에서는 이를 Milvus 3.0.6과 함께 사용할 것을 권장했습니다. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a>은 <code translate="no">WithPathReplace()</code>를 추가했습니다.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">외부 파일에 이미 있는 더 많은 데이터 검색<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0은 팀이 소스 레코드를 먼저 네이티브 컬렉션으로 복사하지 않고도 객체 스토리지의 데이터를 인덱싱하고 검색할 수 있도록 <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">External Collections</a>를 도입했습니다. 두 가지 패치는 Milvus가 해당 파일에서 사용할 수 있는 필드 종류를 확장했습니다.</p>
<ul>
<li><strong>사전 계산된 희소 벡터 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> 임베딩 작업이 이미 희소 벡터를 Parquet, Lance, Vortex로 작성하고 있다면 Milvus는 해당 파일에서 호환되는 컬럼을 직접 인덱싱할 수 있습니다. <a href="https://github.com/milvus-io/milvus/pull/53894">희소 벡터 지원</a></li>
<li><strong>중첩 레코드 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> 외부 컬렉션은 호환되는 레코드 목록을 Milvus StructArray 필드에 매핑할 수 있습니다. Parquet 파일의 각 문서에 텍스트와 페이지 번호가 있는 구절 목록이 있고 애플리케이션이 구절 텍스트와 해당 페이지 인용을 반환해야 한다고 가정해 보세요. Milvus는 이를 전달할 수 있을 뿐만 아니라 순서와 쌍을 유지하면서 노출할 하위 필드를 선택할 수 있게 해줍니다. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">중첩 필드 매핑</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">하이브리드 결과를 후보에서 최종 순위까지 추적<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>쇼핑객이 <strong>“TrailPro 7 rain jacket.”</strong>을 검색합니다. 키워드 검색에서는 모델 이름이 일치하기 때문에 TrailPro를 첫 번째로 표시합니다. 벡터 검색은 “all-weather shell”로 설명되는 경쟁 재킷을 선호합니다. 쇼핑객에게 어떤 것을 먼저 보여주어야 할까요?</p>
<p>Milvus 3.0은 단일 검색 요청 내에서 순위 지정 단계의 시퀀스를 지정할 수 있는 <a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a>를 도입했습니다. 두 가지 패치는 목록이 병합되는 방식과 재순위화가 발생하는 위치를 제어할 수 있게 해줍니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>한 목록에 더 높은 가중치 부여 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> Milvus는 가중 <a href="https://github.com/milvus-io/milvus/pull/52891">상호 순위 융합</a>을 추가했습니다. 표준 RRF는 각 목록 내에서 각 제품의 순위를 사용하여 목록을 결합합니다. 가중 버전을 사용하면 각 목록이 최종 순위에 영향을 미치는 정도를 조정할 수 있습니다. 정확한 모델 이름이 포함된 쿼리의 경우 키워드 목록의 가중치를 높여서 “all-weather shell”이 더 많은 비중을 차지해 밀려나지 않고 TrailPro가 상위에 유지되도록 할 수 있습니다.</li>
<li><strong>병합 전후 재순위화 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Milvus는 <a href="https://github.com/milvus-io/milvus/pull/53541">Function Chains를 하이브리드 검색으로 확장</a>했습니다. 먼저 벡터 매칭 결과를 재순위화하고 이를 키워드 매칭 결과와 병합한 다음 결합된 목록에 최종 재순위화기를 적용할 수 있습니다. Milvus는 이러한 모든 단계를 단일 요청으로 실행하므로 애플리케이션에서 중간 결과를 한 단계에서 다음 단계로 전달하는 코드가 더 이상 필요하지 않습니다.</li>
</ul>
<p>이러한 기능을 함께 사용하면 쇼핑객에게 무엇을 먼저 보여줄지 결정하고 그 로직을 애플리케이션이 아닌 검색 요청 내에 유지할 수 있습니다.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">쿼리 결과를 변경할 수 있는 프로덕션 수정 사항<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>기본 키 조회 및 필드 비교:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>은 쿼리가 일치하는 행을 누락할 수 있는 두 가지 사례를 수정했습니다. 하나는 정렬된 세그먼트에 대한 기본 키 조회에 영향을 주었고, 다른 하나는 증가 중인 세그먼트에서 두 필드를 비교하는 필터에 영향을 주었습니다.</li>
<li><strong>복구 중 삭제된 엔티티:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>은 삭제의 순서가 잘못된 재생으로 인해 삭제된 엔티티가 검색 또는 쿼리 결과에 표시될 수 있는 복구 문제를 수정했습니다.</li>
<li><strong>WAL로 Pulsar를 사용하는 커밋된 쓰기:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>은 커밋된 데이터가 손실될 수 있는 채널 핸드오버 시나리오를 수정했습니다. 이 수정은 기본 Pulsar 프로듀서 액세스 모드를 <code translate="no">exclusive</code>로 변경하며 <strong>Pulsar 2.8.0 이상</strong>이 필요합니다.</li>
<li><strong>2.6에서 3.0으로의 롤링 업그레이드:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>은 롤링 업그레이드 중 발생하는 <code translate="no">count(*)</code> 오류와 업그레이드 전에 시작된 가져오기 작업이 99%에서 중단될 수 있는 별도의 문제를 수정했습니다.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">더 빠른 필터링, 더 신속한 장애 조치, 향상된 인덱스 구축<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>필터링:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a>은 스칼라 필터링 경로의 CPU 경합을 줄였습니다. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>은 <code translate="no">ARRAY_LENGTH</code> 필터를 최적화했습니다. 릴리스 노트에 보고된 워크로드에서 처리량은 <strong>102에서 270 QPS</strong>로 증가했습니다.</li>
<li><strong>장애 복구:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a>은 일시적인 etcd 장애로 인한 코디네이터 충돌을 수정했습니다. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>은 기본 gRPC keepalive 시간 제한을 <strong>20초에서 2초</strong>로 줄여, 노드의 전원 또는 네트워크 연결이 끊어졌을 때 Milvus가 연결할 수 없는 노드를 더 빨리 감지하고 정상 복제본으로 전환하도록 돕습니다.</li>
<li><strong>DataNode 스케줄링 및 인덱스 구축:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>은 DataNode 작업을 스케줄링할 때 예상 CPU 및 메모리 요구 사항을 사용합니다. 또한 인덱스 데이터 준비, 구축, 업로드를 파이프라인화하여 이러한 단계가 겹칠 수 있도록 합니다.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">업그레이드 전 확인<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>REST 및 가져오기 권한 (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> 클라이언트가 메트릭 포트에서 레거시 REST(<code translate="no">/api/v1/*</code>) 경로를 사용하는 경우 해당 호출을 REST v2 API 또는 gRPC SDK로 마이그레이션하세요. binlog 백업(<code translate="no">backup=true</code>) 또는 L0 세그먼트를 가져오는 경우 해당 작업을 실행하는 역할에 클러스터 수준의 <code translate="no">ImportBinlog</code> 권한이 있는지 확인하세요.</li>
<li><strong>제한적 일관성:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>은 기본 지연 허용 창을 <strong>5초에서 60초</strong>로 늘립니다. 애플리케이션이 이전 기본 창 내에서 최근에 작성된 데이터가 표시되는 것에 의존한다면 이 설정을 검토하세요.</li>
<li><strong>Import V3:</strong>. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>은 Import V3를 자동으로 활성화합니다. 일단 활성화되면 끌 수 없습니다. 가져오기가 프로덕션 워크플로의 일부라면 업그레이드 검증에 대표 작업을 포함하세요.</li>
</ul>
<p>업그레이드를 계획 중이거나 이러한 기능 중 하나를 사용해 보시겠습니까? 설정에 대해 논의하려면 <a href="https://milvus.io/office-hours">Milvus Office Hours</a> 세션을 예약하거나 커뮤니티 <a href="https://milvus.io/slack">Slack</a>에서 질문하세요.</p>
