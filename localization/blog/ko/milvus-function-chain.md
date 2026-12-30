---
id: milvus-function-chain.md
title: 'Milvus 기능 체인: 단일 요청으로 비즈니스 로직을 이용한 검색 및 리랭크'
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  Milvus 3.0 Function Chain은 단일 검색 요청 내에서 신선도 감쇠(freshness decay)부터 XGBoost 모델까지
  리랭킹 로직을 실행합니다.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>누군가 “작은 사무실을 위한 다크우드 책상”을 검색한다고 가정해 보겠습니다. 벡터 검색은 사진과 설명이 검색어에 맞는 여러 책상을 반환합니다. 하지만 가장 가까운 일치 항목이 쇼핑객의 예산을 크게 초과하거나, 부정적인 리뷰가 많아 망설이게 할 수도 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>그림 2: "작은 사무실을 위한 다크우드 책상"에 대한 의미 검색 결과. 가장 의미적으로 일치하는 결과는 $7,999이며 30일 동안 10개가 판매되었습니다.</span>
  </span>
</p>
<p>의미적으로 가장 가까운 일치 항목이 항상 비즈니스에 가장 좋은 결과는 아닙니다. 가격, 판매량, 고객 평점 모두 어떤 책상이 먼저 표시되어야 하는지에 영향을 줍니다. 동일한 문제는 엔터프라이즈 지식 베이스에서도 나타납니다. 문서의 버전, 최종 업데이트 날짜, 출처가 의미적 관련성만큼 중요할 수 있습니다.</p>
<p>이러한 요구 사항 중 일부는 필터에 속합니다. 쇼핑객이 최대 가격이나 최소 평점을 설정하면 해당 한도를 벗어나는 제품을 제외할 수 있습니다. 랭킹은 다릅니다. 여러 항목이 조건을 충족할 수 있으며, 가격 선호도, 평점, 판매량과 같은 신호가 순서를 결정합니다.</p>
<p>개발자들은 종종 애플리케이션에서 그 랭킹을 처리했습니다. 벡터 데이터베이스에서 후보를 검색하고, 각각에 대한 피처를 계산하고, 랭킹 모델을 호출하고, 결과를 재정렬했습니다. Milvus에서 평점이나 등록 날짜별로 다시 정렬하기 위해 훨씬 더 큰 top-K를 가져와 본 적이 있다면 비용을 알 것입니다. 즉, 추가 데이터 전송, 유지 관리해야 하는 추가 서비스, 그리고 top-K에 전혀 포함되지 못하는 후보들까지 발생합니다. <strong>Milvus 3.0은 피처 계산, 점수 결합, 모델 재랭킹을 검색 요청 자체에 통합하는 Function Chain을 도입했습니다.</strong> 애플리케이션에서 별도의 랭킹 워크플로를 유지 관리하지 않고도 검색 중에 비즈니스 랭킹을 적용할 수 있습니다. 같은 검색 요청에서 필터와 함께 작동합니다. 필터가 후보를 좁히고, Function Chain이 순서를 결정합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>그림 3: Function Chain을 사용하면 Milvus가 후보를 검색하고, 비즈니스 피처를 계산하고, XGBoost로 점수를 매기고, 단일 요청으로 재랭킹된 결과를 반환합니다.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">재랭킹을 데이터베이스로 이동하기<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>상위 3개 결과를 요청하면 의미적 유사성만으로 첫 세 개가 A, B, C일 수 있습니다. 제품 속성을 고려하면 상위 3개는 E, C, A가 될 수 있습니다. 애플리케이션이 A, B, C만 받으면 E를 점수화할 기회가 없습니다.</p>
<p>랭킹 로직을 데이터베이스 내부에서 실행하면 애플리케이션이 받는 결과로 좁혀지기 전에 더 큰 후보 풀에 해당 신호를 적용할 수 있습니다. E와 같이 더 적합한 항목이 포함될 수 있습니다. 또한 애플리케이션은 전송할 후보가 더 적고 조정할 단계도 더 적습니다.</p>
<p>간단한 예로 시작해 보겠습니다. <strong>의미적 관련성과 아이템 최신성을 결합하여 후보를 재랭킹합니다.</strong> 원시 등록 타임스탬프는 아이템이 등록된 시점만 기록합니다. 유사도 점수와 같은 척도에 있지 않으며, 오래된 아이템이 얼마나 빨리 가중치를 잃어야 하는지 표현할 수 없습니다. 따라서 이 예제에서는 <code translate="no">decay</code>를 사용하여 등록 타임스탬프를 0과 1 사이의 <code translate="no">freshness</code> 점수로 변환한 다음, <code translate="no">num_combine</code>을 사용하여 의미적 관련성에 0.8, <code translate="no">freshness</code>에 0.2의 가중치를 적용합니다.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>두 개의 <code translate="no">.map()</code> 호출은 서로 다른 작업을 수행합니다. 첫 번째는 <code translate="no">release_epoch</code>에 지수 감쇠를 적용하고 결과를 <code translate="no">freshness</code>에 저장합니다. scale이 180일로 설정되어 있으므로 180일 전에 등록된 아이템은 최신성 점수가 0.5가 됩니다.</p>
<p>두 번째 <code translate="no">.map()</code>은 원래 <code translate="no">$score</code>와 새로 계산된 <code translate="no">freshness</code>를 읽고, 가중 합계를 구한 다음, 다시 <code translate="no">$score</code>에 기록합니다. 체인이 L0 단계에서 실행되므로 Milvus는 새 <code translate="no">$score</code>를 기준으로 후보를 자체적으로 다시 정렬합니다.</p>
<p><code translate="no">freshness</code>는 체인 내에서만 존재하므로 컬렉션에 미리 저장할 필요가 없습니다. 다른 랭킹 신호를 추가하려면 <code translate="no">.map()</code> 단계를 추가하고 체인에서 이전에 계산된 피처를 재사용하면 됩니다.</p>
<p>가중치를 설정하기 전에 특히 다른 <a href="https://milvus.io/docs/metric.md">거리 메트릭</a>을 사용하는 경우 벡터 검색 결과의 점수 범위와 랭킹 방향을 확인하십시오.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Function Chain이 계산할 수 있는 것<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><code translate="no">decay</code>와 <code translate="no">num_combine</code> 외에도 Function Chain은 반올림 및 모델 기반 점수 계산도 지원합니다.</p>
<table>
<thead>
<tr><th>기능</th><th>사용 방법</th><th>단계</th></tr>
</thead>
<tbody>
<tr><td>숫자 신호 결합 (<code translate="no">num_combine</code>)</td><td>클릭수와 판매량을 결합하여 인기 점수를 만들거나 관련성과 품질 점수에 서로 다른 가중치를 할당합니다.</td><td>L0, L1, L2</td></tr>
<tr><td>감쇠 적용 (<code translate="no">decay</code>)</td><td>시간, 거리 또는 가격 선호도를 연속 점수로 변환합니다. 선호 값에서 멀어질수록 점수가 낮아집니다.</td><td>L0, L1, L2</td></tr>
<tr><td>숫자 값 반올림 (<code translate="no">round_decimal</code>)</td><td>다음 계산에 필요한 소수 자릿수로 값을 반올림합니다.</td><td>L0, L1, L2</td></tr>
<tr><td>XGBoost로 점수 계산 (<code translate="no">xgboost</code>)</td><td>학습된 XGBoost 모델로 여러 구조화된 피처에 대해 후보에 점수를 매겨 고정 가중치로는 표현하기 어려운 관계를 포착합니다.</td><td>L0</td></tr>
<tr><td>텍스트 재랭킹 (<code translate="no">rerank_model</code>)</td><td>지원되는 재랭킹 서비스를 사용하여 각 후보의 텍스트가 쿼리에 얼마나 잘 답하는지 평가합니다.</td><td>L2</td></tr>
</tbody>
</table>
<p>감쇠는 선호도가 점진적으로 변할 때 유용합니다. 예를 들어 뉴스 검색에서 오래된 기사는 갑작스러운 기준선 대신 단계적으로 가중치를 잃을 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>그림 4: 지수 감쇠는 제품 연령을 최신성 점수로 변환합니다. 새로 등록되면 1.00, 180일 후 0.50, 360일 후 0.25입니다.</span>
  </span>
</p>
<p>동일한 패턴이 거리, 가격과 같은 다른 숫자 필드에도 적용됩니다. 기준점, 감쇠 규모, 가중치를 조정하여 다양한 랭킹 정책을 만들 수 있습니다. 과거 기록에 대한 검색은 사용자가 관심을 두는 날짜를 중심으로 할 수 있고, 최근 뉴스 검색은 최신성에 더 많은 가중치를 줄 수 있습니다.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">수작업 규칙에서 모델 기반 재랭킹으로<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>신호가 몇 개뿐이고 관계가 명확할 때는 수작업 규칙으로 충분한 경우가 많습니다. 랭킹에 비선형 방식으로 상호 작용하는 많은 피처가 포함되면 고정 가중치로는 실제 비즈니스 목표를 포착하기 어렵습니다.</p>
<p>Function Chain은 학습된 XGBoost 모델을 실행하여 피처 계산을 모델 점수 계산과 연결할 수 있습니다. 전자상거래 검색에서 <code translate="no">num_combine</code>을 사용하여 클릭수와 판매량에서 인기를 도출하고, <code translate="no">decay</code>를 사용하여 가격 선호도와 최신성에 점수를 매긴 다음, 이러한 피처를 의미 점수 및 평점과 함께 XGBoost에 전달하여 새로운 랭킹 점수를 생성할 수 있습니다.</p>
<p>XGBoost 모델을 오프라인에서 학습하고 UBJ 형식으로 내보낸 다음 파일 리소스로 Milvus에 등록하고 L0 단계에서 추론을 실행할 수 있습니다. 모델은 체인에서 계산된 피처를 직접 사용하므로 애플리케이션이 후보 데이터를 다시 조립할 필요가 없습니다. <a href="https://milvus.io/docs/rerank-with-xgboost.md">XGBoost로 재랭킹하기</a>에서 단계별로 설명합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>그림 5: Function Chain은 제품 필드를 피처(가격 선호도, 최신성, 인기)로 변환하고 의미 점수 및 평점과 함께 XGBoost 모델에 전달합니다.</span>
  </span>
</p>
<p>XGBoost 외에도 <code translate="no">rerank_model</code>을 사용하여 크로스 인코더, Voyage AI 또는 Cohere와 같은 지원되는 텍스트 재랭킹 모델이나 서비스를 호출할 수 있습니다. 이러한 모델은 쿼리와 각 후보의 텍스트를 함께 읽으므로 어떤 구절이 실제로 질문에 답하는지 더 정확하게 판단할 수 있습니다.</p>
<p>두 모델 유형은 서로 다른 요구를 해결합니다. XGBoost는 구조화된 비즈니스 피처를 결합하는 데 더 적합하고, 텍스트 재랭커는 콘텐츠가 쿼리와 얼마나 잘 일치하는지에 중점을 둡니다. 랭킹 목표에 맞는 함수와 모델을 선택하십시오.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">재랭킹이 실행되는 시점 선택: L0, L1 또는 L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>후보에 점수를 매기는 방법을 선택하는 것과 함께 Function Chain은 점수를 매길 시점도 선택할 수 있게 합니다. Milvus 검색은 단계적으로 실행됩니다. 각 QueryNode는 자체 세그먼트를 검색하고 결과를 결합한 다음, Proxy가 모든 QueryNode의 결과를 결합합니다. Function Chain은 이 흐름의 세 지점에 연결될 수 있습니다.</p>
<table>
<thead>
<tr><th>단계</th><th>실행 위치</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>QueryNode가 세그먼트 결과를 결합하기 전 각 세그먼트에서</td><td>비즈니스 신호가 생존 후보를 결정하도록 초기에 후보를 다시 점수화하거나 XGBoost로 점수를 계산합니다.</td></tr>
<tr><td>L1</td><td>각 QueryNode가 자체 세그먼트 결과를 결합한 후</td><td>업스트림으로 보내기 전에 로컬에서 후보를 재정렬하거나 줄입니다. Milvus 3.0.1 이상이 필요합니다.</td></tr>
<tr><td>L2</td><td>모든 QueryNode의 결과가 결합된 후 Proxy에서</td><td>최종 다중 신호 랭킹을 적용하거나 외부 재랭크 모델을 호출합니다.</td></tr>
</tbody>
</table><p>L0과 L1은 Milvus가 결과를 전역적으로 결합하기 전에 실행되며, Milvus는 각 단계 후에 후보를 <code translate="no">$score</code> 기준으로 다시 정렬합니다. 따라서 더 이른 단계에서 비즈니스 점수를 도입하면 어떤 후보가 최종 Top-K에 도달하는지가 달라질 수 있습니다. 데스크 E를 다시 생각해 보면, 가격과 평점이 상위 3개 안에 들어가야 한다면 E가 아직 풀(pool)에 있는 동안 그 신호들이 적용되어야 합니다.</p>
<p>L2는 Milvus가 결과를 결합한 후에 실행됩니다. 결합된 후보 풀을 대상으로 순위를 정제하며, 이 풀은 최종 Top-K보다 클 수 있지만 이전 단계에서 탈락한 후보를 복구할 수는 없습니다. 대부분의 순위 정책에서는 단일 L2 체인으로 충분합니다. 신호가 어떤 후보가 살아남을지 결정해야 할 때는 L0 또는 L1을 사용하세요.</p>
<p><strong>위의 신선도 규칙과 네이티브 XGBoost 점수 산정의 경우, Milvus가 서버에서 계산을 수행합니다.</strong> 애플리케이션은 Function Chain이 포함된 하나의 검색 요청을 제출하고 재정렬된 결과를 받습니다. <strong>외부 리랭킹 API를 사용하는 경우, Milvus가 애플리케이션을 대신해 해당 호출을 수행합니다.</strong> 애플리케이션은 여전히 하나의 요청을 보내지만, 외부 호출은 자체적인 네트워크 지연 시간과 추론 비용을 추가합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>그림 6: 애플리케이션 측 오케스트레이션은 별도의 리랭킹 서비스와 추가 왕복 통신이 필요합니다. Function Chain을 사용하면 앱이 하나의 검색 요청을 보내고 Milvus가 재정렬된 결과를 반환합니다.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain 또는 내장 랭커(Built-in Ranker)?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이미 Weighted, RRF, Decay, Boost, Model Ranker와 같은 Milvus 리랭크 함수를 사용 중이라면 계속 사용할 수 있습니다. 하나의 표준 전략으로 요구 사항을 충족할 수 있다면 내장 랭커가 더 간단한 선택입니다. Function Chain은 순위 산정이 단일 단계를 넘어설 때 사용합니다:</p>
<ul>
<li><p>신선도, 인기도, 의미 점수와 같은 여러 신호를 순차적으로 결합하려는 경우.</p></li>
<li><p><a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">하이브리드 검색</a> 퓨전(Milvus 3.0.3 이상) 이후에 비즈니스 점수 산정이나 외부 리랭크 모델을 적용하려는 경우.</p></li>
<li><p>L0 또는 L1 단계에서 후보를 조기에 재점수화하거나 정리하거나, XGBoost로 점수를 산정하려는 경우.</p></li>
</ul>
<p>몇 가지 규칙이 적용됩니다. Function Chain은 Milvus 3.0 이상이 필요합니다. 일반 검색 요청에서는 내장 랭커, 검색 반복자, 또는 <code translate="no">order_by</code>와 함께 사용할 수 없습니다. 그리고 Decay Ranker와 달리 <code translate="no">fn.decay</code>는 감쇠 계수(decay factor)만 반환하므로, <code translate="no">num_combine</code>을 통해 직접 <code translate="no">$score</code>와 결합해야 합니다. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Function Chain과 리랭크 함수 중 선택하기</a>에서 기존 랭커를 변환하는 방법을 확인할 수 있습니다.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">이커머스 검색을 넘어<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain은 의미적 유사성 외의 신호가 결과 순서를 정하는 데 도움이 되어야 하는 모든 경우에 적용됩니다. 뉴스 및 커뮤니티 검색에서는 게시 시간, 콘텐츠 품질, 인기도가 게시물 순위를 정하는 데 도움이 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>그림 7: 최신성, 인기도, 독자 관심사 일치도에 따라 기사를 순위화하는 뉴스 검색.</span>
  </span>
</p>
<p>엔터프라이즈 지식 베이스에서는 문서 버전, 업데이트 시각, 출처 신뢰도가 의미적 관련성만큼 중요할 수 있습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>그림 8: 두 가이드의 관련성이 동일할 때 최신 버전이 먼저 순위화되어야 하는 지식 베이스 검색.</span>
  </span>
</p>
<p>에이전트 도구 검색의 경우, 각 도구가 적용되는 시점, 과거 성공률, 호출 비용에 따라 순위가 달라질 수 있습니다. 메모리 검색의 경우 기록이 얼마나 최신인지와 현재 작업과 얼마나 밀접하게 관련되어 있는지가 더 중요합니다. 이러한 모든 시나리오에서 검색은 후보를 제공하고, 비즈니스 특징과 모델이 최종 순서를 결정합니다.</p>
<p>의미 기반 순위와 신호 기반 리랭킹을 이커머스 검색 데모에서 직접 비교할 수 있습니다: <a href="https://demos.milvus.io/function-chain-rerank/">Function Chain 데모 사용해 보기</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">결론<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>의미 검색은 관련성 있는 것을 찾아냅니다. Function Chain은 동일한 검색 요청 안에서 비즈니스가 이미 추적하고 있는 신호를 사용해 무엇이 먼저 올지 결정하게 해줍니다. 신선도와 같은 간단한 규칙에서 시작해, 신호가 많아지면 XGBoost로 전환하고, 신호가 어떤 후보가 살아남을지 결정해야 하는지 아니면 최종 결과의 순서만 결정해야 하는지에 따라 단계를 선택하세요.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">자신의 검색에 Function Chain 적용해 보기<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Function Chain 데모 사용해 보기</a> — 비즈니스 신호가 순위를 어떻게 바꾸는지 확인할 수 있습니다.</p></li>
<li><p><a href="https://milvus.io/docs/get-started-with-function-chain.md">Function Chain 시작하기</a>를 따라 첫 번째 체인을 만들고, <a href="https://milvus.io/docs/function-chain-reference.md">Function Chain 레퍼런스</a>에서 모든 연산자와 단계 규칙을 확인하세요.</p></li>
<li><p><a href="https://milvus.io/slack">Milvus Slack 커뮤니티</a>에 참여해 순위 설정을 공유하고 질문하세요.</p></li>
<li><p><a href="https://milvus.io/office-hours">무료 Milvus 오피스 아워 세션을 예약</a>하여 저희 엔지니어들과 순위 요구 사항을 논의하세요.</p></li>
</ul>
