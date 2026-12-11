---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: 2단계 Jev 리랭킹으로 벡터 그래프 RAG 개선
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  Vector Graph RAG는 Milvus에서의 다중 홉 검색과 2단계 Jev 리랭킹을 결합하여 증거 재현율과 관찰된 품질-지연 시간
  트레이드오프를 개선합니다.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>에이전틱 검색에서의 <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLM</a> 글에서 우리는 구조화된 결정을 반환하는 모델인 Jev를 검색 에이전트가 중단해야 하는 시점을 결정하고 메모리를 재랭킹하는 등의 작업에서 테스트했습니다. 이러한 판단은 검색 워크플로우에서 자주 발생하며, 애플리케이션은 점수 하나 또는 예/아니요 답변만 필요한 경우가 많습니다.</p>
<p>이번에는 Milvus 기반 다중 홉 검색을 위한 오픈소스 프로젝트인 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>에서 이 작업을 계속했습니다. 이 프로젝트는 엔터티, 관계, 원본 구절을 Milvus에 저장하고 ID로 연결합니다. 벡터 검색이 시작점을 찾고, ID 조회가 연결된 그래프를 확장하며, 별도의 그래프 데이터베이스가 필요하지 않습니다.</p>
<p>원래 설계는 단일 LLM 관계 선택 패스를 통해 강력한 다중 홉 리콜을 이미 달성했습니다. 우리는 재랭킹 시간을 줄이면서 이러한 검색 품질을 유지하고자 했습니다. 첫 번째 Jev 통합은 Milvus 검색과 그래프 확장을 그대로 유지했고, 최신 버전은 관계가 반환하는 원본 구절도 평가합니다.</p>
<p>이제 프로젝트에 2단계 Jev 파이프라인을 통합했습니다. Jev는 먼저 관계를 선택한 다음, 직접 벡터 검색에서 얻은 후보와 함께 해당 관계의 원본 구절을 랭킹합니다. MuSiQue와 2Wiki에서 업데이트된 파이프라인은 Jev 1.13의 평균 Recall@5를 6.03%포인트 향상시켰습니다. 2단계 Jev 1.14는 86.61%에 도달하여 비교 대상 구성 중 가장 높았습니다.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">2단계 Jev 재랭킹으로 무엇이 바뀌는가<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>업데이트된 파이프라인은 동일한 엔터티 검색, 관계 검색, 그래프 확장을 유지합니다. 그런 다음 Jev가 두 가지 판단을 수행합니다.</p>
<p><strong>1단계: 관계 선택.</strong> Jev는 질문에 대해 확장된 관계를 평가합니다. 스스로 질문에 답할 수 없는 중간 관계를 포함해 증거로 이어지는 연결을 보존해야 합니다. 해당 관계의 원본을 검색하여 직접 벡터 검색으로 찾은 구절과 병합합니다. 중복 제거 후 두 검색 경로 모두 구절 후보 풀에 기여합니다.</p>
<p><strong>2단계: 구절 랭킹.</strong> Jev는 전체 후보 구절을 평가하고 질문에 답하는 데 얼마나 도움이 되는지 점수를 매깁니다. 이 점수를 사용하여 최종 검색 결과를 정렬합니다.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Vector Graph RAG에서 두 Jev 단계가 어떻게 맞물리는가<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>다중 홉 검색은 여러 구절에 분산되어 있고 서로 다른 이름으로 표현된 사실을 연결해야 합니다. 질문에서 답변과 연결되는 엔터티가 생략되면 관련 구절을 찾기 어려울 수 있습니다. Vector Graph RAG는 의미 검색과 엔터티 관계를 결합하여 검색이 이러한 연결을 따라갈 수 있게 합니다.</p>
<p>인덱싱 과정에서 원본 텍스트에서 엔터티와 관계를 추출합니다. 엔터티, 관계, 구절은 Milvus에 별도로 저장되며 ID로 연결됩니다. 엔터티 및 관계 임베딩은 초기 유사도 검색을 지원하고, ID 조회는 그래프 연결을 따라 원본 텍스트를 검색합니다.</p>
<p>이것은 프로젝트에 실용적인 아키텍처 이점을 제공합니다. 벡터 데이터베이스가 논리적 그래프도 보유하기 때문입니다. 다중 홉 증거 검색은 유사도 검색과 연결 데이터 조회 모두에 Milvus를 사용하므로 별도의 그래프 데이터베이스를 추가할 필요가 없습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG는 논리적 그래프를 Milvus에 저장하고 벡터 검색과 ID 기반 확장을 결합하여 연결된 증거를 검색합니다.</p>
<p>다음과 같은 질문을 고려해 보세요.</p>
<p><em>2형 당뇨병의 1차 치료제에서 고려해야 할 부작용은 무엇인가?</em></p>
<p>말뭉치가 한 구절에서 메트포르민을 1차 치료제로 식별하고 다른 구절에서 그 부작용을 설명한다고 가정해 봅시다. 질문은 메트포르민을 전혀 언급하지 않습니다. 검색은 약물을 식별한 다음 그 연결을 따라 부작용 증거를 찾아야 합니다.</p>
<p>아래 처음 네 단계는 원래 검색 경로를 설명합니다. Jev 변경 사항이 적용되는 위치에 표시되어 있으며, 그 다음에 추가된 구절 랭킹 단계가 이어집니다.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 시작 엔터티와 관계 검색</h3><p>시스템은 질문에서 엔터티를 추출하고 일치하는 엔터티를 검색합니다. 동시에 전체 질문을 사용하여 관련 관계를 검색합니다. 두 검색 모두 벡터 유사도를 사용합니다. 이 예에서 “2형 당뇨병”과 “부작용”이라는 엔터티는 “당뇨병은 혈당에 영향을 미친다”와 같은 관계와 함께 확장의 시작점이 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>엔터티 및 관계 검색은 그래프 확장을 위한 상호 보완적인 시작점을 설정합니다.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 서브그래프 확장</h3><p>ID 조회는 검색된 엔터티와 관계에 기록된 연결을 따라갑니다. 당뇨병과 부작용 엔터티에서 확장은 메트포르민과 약물을 질환 및 부작용에 연결하는 관계에 도달할 수 있습니다. 한 홉을 더 거치면 개발 이력도 포함될 수 있습니다. 이름이 언급되지 않은 약물은 이제 필터링이 필요할 수 있는 가지들과 함께 검색 범위에 포함됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그래프 확장은 ID 조회를 통해 이름이 언급되지 않은 약물과 추가 연결 관계를 발견합니다.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 질문에 답하는 데 도움이 되는 관계 선택</h3><p>원래 파이프라인은 질문과 확장된 후보 관계를 단일 선택 패스로 LLM에 보냅니다. 이는 치료 관계 R1과 부작용 관계 R2를 유지하고, 약물 개발 이력 및 혈당 영향과 같은 가지를 걸러냅니다. 유용한 중간 연결은 검색을 증거로 안내하기 위해 계속 사용할 수 있습니다. 메트포르민을 식별하는 링크가 그러한 연결 중 하나입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>단일 관계 선택 패스는 질문에 필요한 치료 및 부작용 연결을 유지합니다.</p>
<p>2단계 구성에서는 첫 번째 Jev 단계가 이와 동일한 관계 선택 작업을 수행합니다.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 원본 구절 검색</h3><p>시스템은 선택된 관계를 따라 원본 구절로 돌아갑니다. 이 예에서 R1은 P01과 P03을, R2는 P02를 가리킵니다. 이 ID는 답변 생성을 위한 증거가 되는 원본 텍스트로 연결됩니다. 그래프 관계는 이를 뒷받침하는 구절까지 검색을 안내합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>선택된 관계는 Milvus에 저장된 구절 ID를 통해 원본 소스 텍스트로 돌아갑니다.</p>
<p>전체 검색 경로는 엔터티, 관계, 구절에 대해 Milvus를 사용합니다. 단일 관계 선택 패스를 수행하기 전에 여러 홉에 걸쳐 증거를 연결하므로 반복적인 에이전트 검색 루프 없이 연결된 사실을 검색할 수 있습니다.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Jev로 원본 구절 병합 및 재랭킹</h3><p>관계 선택 후에도 개선 기회를 발견했습니다. R1은 치료 개요인 P01과 개발 이력에 초점을 맞춘 구절인 P03을 모두 검색할 수 있습니다. 둘 다 선택된 관계를 뒷받침하지만 부작용 질문에 답하는 데 있어서의 가치는 다릅니다.</p>
<p>개발 이력 관계를 걸러내도 P03이 반드시 제거되지는 않습니다. P03은 유지된 치료 관계 R1의 원본이 될 수 있기 때문입니다. 구절 자체를 평가하면 파이프라인이 최종 증거 랭킹을 개선할 또 다른 방법을 얻을 수 있습니다.</p>
<p>고정된 벤치마크 레시피에서는 최대 64개의 관계를 유지하고 라운드 로빈 순서로 원본을 확장합니다. 해당 구절을 직접 검색 상위 10개 결과와 교차 배치하고 전체 텍스트 기준으로 중복을 제거한 후 풀을 16개 구절로 제한합니다. Jev는 전체 구절을 평가하며, 동점일 경우 기존 순서를 유지합니다.</p>
<p>이 예에서 그래프 검색은 P01, P02, P03을 반환합니다. 직접 벡터 검색은 P02를 다시 찾고 P04를 추가합니다. 중복 제거 후 다음 네 개의 구절이 남습니다.</p>
<table>
<thead>
<tr><th><strong>구절</strong></th><th><strong>검색 경로</strong></th><th><strong>구절 내 증거</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>선택된 관계</td><td>1차 치료제 식별</td></tr>
<tr><td>P02</td><td>관계 및 직접 검색</td><td>부작용 설명</td></tr>
<tr><td>P03</td><td>선택된 관계</td><td>개발 이력 논의</td></tr>
<tr><td>P04</td><td>직접 벡터 검색</td><td>약물 주의사항 제공</td></tr>
</tbody>
</table>
<p>이제 Jev는 네 구절을 질문에 대해 평가합니다. P02는 질문을 직접적으로 다루므로 높은 순위를 받아야 합니다. P01은 질문이 언급하는 약물이 무엇인지 확인해 주고, P04는 관련 주의사항을 추가합니다. P03은 치료 관계의 정당한 원본으로 남아 있더라도 순위가 내려갈 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>두 번째 단계는 병합된 구절을 내용에 따라 랭킹합니다. 여기 표시된 점수는 예시입니다.</p>
<p>여기서 Jev의 역할은 재랭킹입니다. 우리는 여전히 LLM을 사용하여 수집 중 문서 트리플 추출, 질의 엔터티 추출, 최종 답변 생성을 수행합니다.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">원래 파이프라인부터 2단계 Jev까지의 평가<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">원래 파이프라인은 이미 강력한 리콜을 달성했다</h3><p>프로젝트의 원래 3개 데이터셋 평가에서 Vector Graph RAG는 <strong>평균 Recall@5 87.8%</strong>를 달성하여 비교 대상 방법 중 최고 평균을 기록했습니다. 과거 비교에는 80.2%의 NV-Embed-v2와 87.1%의 HippoRAG 2가 포함되었습니다.</p>
<table>
<thead>
<tr><th><strong>기존 구성</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>평균</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>이러한 <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">과거 결과</a>는 원래 설계의 검색 품질을 보여줍니다. 이 글의 뒷부분에 나오는 2단계 Jev 결과는 MuSiQue와 2Wiki를 다루며 자체적인 2개 데이터셋 평균을 갖습니다.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">첫 번째 Jev 통합은 검색 아키텍처를 그대로 유지했다</h3><p>다중 홉 검색 경로를 마련한 후 관계 선택에 소요되는 시간을 살펴보았습니다. 벡터 검색과 ID 조회는 상대적으로 빨랐습니다. LLM은 여전히 수백 또는 수천 개의 후보를 포함할 수 있는 확장된 관계 집합을 읽고 평가한 후 선택을 반환해야 했습니다.</p>
<p>첫 번째 Jev 실험에서는 검색, 그래프 확장, 구절 조회를 유지했습니다. 관계 재랭커만 변경하여 Jev에 질문과 후보 관계를 보내고 구조화된 판단을 사용해 이를 랭킹하고 필터링했습니다. 이를 통해 동일한 Milvus 기반 검색 아키텍처 내에서 의사 결정 모델을 테스트할 수 있었습니다.</p>
<p>이전 MuSiQue 및 HotpotQA 평가에서 Jev는 GPT-4o-mini보다 우수했지만 GPT-5-mini에는 뒤처졌으며, MuSiQue의 더 어려운 다중 홉 질문에서는 격차가 더 컸습니다. 더 강력한 LLM 구성은 여전히 효과적인 검색 옵션이었습니다. 다음 과제는 그래프 기반 증거 발견을 유지하면서 Jev 구성을 개선하는 것이었습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>이전 MuSiQue 및 HotpotQA 비교는 첫 번째 Jev 실험에서 사용된 Vector Graph RAG 구성을 보여줍니다.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">2단계 리콜과 추가 모델 API 시간</h3><p>현재 비교는 MuSiQue와 2Wiki에서 각각 1,000개의 질문을 다루며 두 데이터셋에 동일한 가중치를 부여합니다. Recall@5는 상위 5개 검색 결과에서 발견된 정답 지원 증거의 비율을 측정합니다. 즉, 답변 생성과 독립적으로 증거 검색을 측정합니다.</p>
<p>이는 이전 게시물의 MuSiQue 및 HotpotQA 실험과 별개의 평가입니다. 표에는 Vector Graph RAG 구성의 프로젝트 실행 결과와 NV-Embed-v2 및 HippoRAG 2의 공개 기준 집계가 포함됩니다.</p><table>
<thead>
<tr><th><strong>검색 설정</strong></th><th><strong>평균 Recall@5</strong></th><th><strong>추가 모델 API 시간</strong></th><th><strong>시간 측정 기준</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2를 사용한 일반 벡터 검색</td><td>73.10%</td><td>0 s</td><td>추가 호출 없음</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 s</td><td>참조</td></tr>
<tr><td>GPT-6 Luna를 사용한 Vector Graph RAG</td><td>82.70%</td><td>5.35 s</td><td>측정됨</td></tr>
<tr><td>DeepSeek V4.1 Flash를 사용한 Vector Graph RAG</td><td>83.34%</td><td>10.97 s</td><td>측정됨</td></tr>
<tr><td>Jev 1.13 단일 단계를 사용한 Vector Graph RAG</td><td>80.04%</td><td>2.28 s</td><td>측정됨</td></tr>
<tr><td>Jev 1.13 2단계를 사용한 Vector Graph RAG</td><td>86.07%</td><td>3.13 s</td><td>측정됨</td></tr>
<tr><td>Jev 1.14 2단계를 사용한 Vector Graph RAG</td><td>86.61%</td><td>≈4.9 s</td><td>직접 API 추정</td></tr>
</tbody>
</table>
<p>LLM 구성은 중간 추론 수준의 GPT-6 Luna와 낮은 추론 수준의 DeepSeek V4.1 Flash를 사용합니다. Luna의 xhigh 설정은 더 느렸지만 재현율은 비슷했고, Flash의 high 설정은 일부 질문에서 출력 한도를 소진했습니다.</p>
<p>모델을 Jev 1.13으로 유지한 상태에서 관계 전용 점수 계산에서 업데이트된 2단계 파이프라인으로 전환했을 때 평균 Recall@5가 <strong>6.03퍼센트포인트</strong> 상승했으며, 기록된 추가 모델 시간은 2.28초에서 3.13초로 증가했습니다. 이 비교에는 구절 재순위화와 변경된 구절 후보 풀이 모두 포함되며, 각 변경의 기여도를 개별적으로 분리하지는 않습니다.</p>
<p>2단계 Jev 1.13 구성은 이번 실행에서 추가 모델 시간을 더 적게 기록하면서 Recall@5에서 두 LLM 재순위화기보다 높은 성과를 보였습니다. 이는 아래에 설명된 타이밍 차이를 감안할 때 이 검색 설계에 유용한 결과입니다.</p>
<p>Jev 1.14는 평균 Recall@5를 <strong>86.61%</strong>로 끌어올렸습니다. 이 비교에서 가장 높은 재현율 옵션을 제공하며, Jev 1.13은 더 낮은 기록 모델 시간을 유지합니다. 표시된 시간 기준으로 볼 때 두 2단계 구성 모두 품질-지연 시간 파레토 최적선상에 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>2단계 Jev 구성은 관찰된 재현율/API 시간 프런티어를 확장합니다. Jev 1.14와 HippoRAG 2에는 추정 시간이 포함됩니다.</p>
<p>이 시간에는 임베딩, 검색, 답변 생성이 제외됩니다. 0은 추가 모델 호출이 없음을 의미합니다. Jev 1.14의 약 4.9초는 보정된 직접 API 추정치이며, HippoRAG 2의 시간은 참조 추정치입니다. 제공자 조건, 동시성, 테스트 날짜는 실행별로 다릅니다. 이 그래프는 관찰된 트레이드오프를 나타내며, 통제된 엔드투엔드 지연 시간 벤치마크가 아닙니다. <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">평가 보고서</a>에 측정 세부 정보가 기록되어 있습니다.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">2단계 결정 점수로 Vector Graph RAG 확장<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG는 이미 별도의 그래프 데이터베이스 없이 강력한 재현율로 Milvus에서 다중 홉 증거 검색을 제공했습니다. 2단계 Jev 파이프라인은 이러한 기반 위에 구축됩니다. 그래프 관계가 연결을 찾고, 구절 점수 계산이 소스 증거의 순위를 개선합니다. Jev 1.13에서의 개선은 기존 검색 아키텍처 내에서 이러한 결정을 최적화하는 것의 가치를 보여줍니다.</p>
<p>이제 Vector Graph RAG 구성을 선택할 때 LLM 관계 재순위화와 함께 2단계 Jev 구성을 평가하겠습니다. 현재 비교는 두 가지 유용한 옵션을 제공합니다. 기록된 추가 모델 시간이 더 낮은 Jev 1.13과 테스트된 구성 중 가장 높은 재현율을 보인 Jev 1.14입니다.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">2단계 Jev 재순위화로 Vector Graph RAG 사용해 보기<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG 저장소</a>와 <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">재순위화 가이드</a>에서 구성을 다룹니다. <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">평가 보고서</a>에는 고정된 레시피, 시간 측정 방법, 저장된 점수 재생 또는 자체 인덱스 평가 방법이 포함되어 있습니다. 질문과 결과는 <a href="https://github.com/zilliztech/vector-graph-rag/issues">프로젝트의 GitHub 이슈</a>에서 공유할 수 있습니다.</p>
<p>추가 배경 정보는 <a href="https://docs.typesafe.ai/introduction">Jev 문서</a>와 <a href="https://arxiv.org/abs/2502.14802">HippoRAG 2 논문</a>을 참조하십시오.</p>
