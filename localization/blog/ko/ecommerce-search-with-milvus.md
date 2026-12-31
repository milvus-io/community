---
id: ecommerce-search-with-milvus.md
title: Milvus로 프로덕션급 전자상거래 검색 엔진 구축하는 방법
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: '멀티모달 검색, 필터링, 리랭킹, 집계를 사용하여 Milvus 기반 프로덕션 준비 완료 e-커머스 검색 엔진을 구축하는 방법을 알아보세요.'
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>전자상거래는 검색 엔진에게 가장 까다로운 사용 사례 중 하나로, 광범위한 기능이 요구됩니다. 한편에는 수백만 개의 상품 카탈로그 속에서도 1초도 안 되는 시간 안에 올바른 상품을 찾기를 기대하는 쇼핑객이 있습니다. 다른 한편에는 쇼핑객이 필요한 것을 찾도록 돕고 동시에 홍보하고 싶은 상품도 함께 노출하려는 판매자가 있습니다. 어떤 상품을 어떤 순서로 보여줄지 결정하는 것은 관련성, 가격, 고객 평점, 그리고 그 밖의 다양한 비즈니스 고려 사항을 저울질하는 일입니다.</p>
<p>이러한 요구를 대규모로 충족하는 일은 전자상거래 검색 팀에게 네 가지 핵심 과제를 제기합니다. Milvus는 검색(retrieval), 필터링(filtering), 재순위화(reranking), 집계(aggregation)를 단일 엔진에 결합하여 이러한 문제를 해결합니다.</p>
<table>
<thead>
<tr><th><strong>전자상거래 검색 과제</strong></th><th><strong>Milvus가 돕는 방법</strong></th></tr>
</thead>
<tbody>
<tr><td>쇼핑객은 종종 몇 개의 키워드나 업로드한 사진만으로 원하는 것을 표현합니다.</td><td><strong>멀티모달 검색(Multimodal retrieval)</strong>을 통해 쇼핑객은 텍스트나 이미지로 제품 사진을 검색할 수 있습니다. 텍스트 쿼리의 경우 하이브리드 검색이 제품 제목의 키워드와도 매칭할 수 있습니다.</td></tr>
<tr><td>잘못된 카테고리나 잘못된 속성을 가진 제품을 제외하기 위해 엄격한 필터링 규칙이 필요한 경우가 많습니다.</td><td><strong>속성 및 텍스트 필터(Attribute and text filters)</strong>는 카테고리별로 결과를 제한하고, 폭 제한을 적용하거나, 제품 설명에 특정 문구를 요구할 수 있습니다.</td></tr>
<tr><td>랭킹에는 관련성과 함께 가격, 고객 평점, 등록 날짜를 고려하는 복잡한 비즈니스 규칙이 자주 포함됩니다.</td><td><strong>Function Chain</strong>은 비즈니스 신호를 계산하고 관련성 점수와 함께 랭킹 모델에 전달합니다.</td></tr>
<tr><td>브랜드별 개수와 최저 가격은 쇼핑객의 현재 필터를 반영해야 합니다.</td><td><strong>검색 집계(Search aggregation)</strong>는 필터링된 후보를 브랜드별로 그룹화하고 각 그룹의 개수와 최저 가격을 계산합니다.</td></tr>
</tbody>
</table>
<p>가구 소매업체 웹사이트의 Milvus 기반 검색창에 쇼핑객이 <em>컴팩트한 다크 월넛 책상</em>을 입력하면 어떤 일이 일어나는지 살펴보겠습니다.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. 제품 사진 및 제목 검색<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>매장 카탈로그의 <em>Timbermark Custom Walnut Studio Desk</em>(SKU 101)를 살펴보겠습니다. 이 제품의 제목에는 <em>walnut</em>과 <em>desk</em>가 포함되어 있지만 마감이 얼마나 어두운지에 대해서는 거의 알려주지 않습니다. 바로 여기서 제품 사진이 도움이 됩니다.</p>
<p>CLIP 스타일 모델은 텍스트와 이미지를 공유 벡터 공간에 매핑하므로, 쇼핑객은 설명이나 업로드한 이미지로 동일한 제품 사진 인덱스를 검색할 수 있습니다.</p>
<p>이 예제에서는 카탈로그를 로드할 때 제품 사진을 인코딩하고, 검색 시점에 쇼핑객의 텍스트를 인코딩합니다. Milvus는 쿼리 벡터를 사진 임베딩과 비교하고 BM25를 사용하여 제품 제목을 검색합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>컴팩트한 다크 월넛 책상에 대한 제품 사진 및 제목 검색</span>
  </span>
</p>
<p>BM25와 코사인 유사도는 서로 다른 점수 척도를 사용합니다. RRF(Reciprocal Rank Fusion)는 두 목록에서 각 제품이 어느 순위에 있는지에 따라 결과를 결합합니다.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. 카테고리, 제품 속성 및 텍스트로 필터링<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>전자상거래 검색에서는 제품 카테고리와 크기, 재질과 같은 속성으로 정확하게 필터링해야 하는 경우가 많습니다. Milvus는 카탈로그에 제품 정보가 저장되는 방식에 따라 검색 중에 이러한 필터를 적용하는 여러 가지 방법을 지원합니다.</p>
<table>
<thead>
<tr><th><strong>필터</strong></th><th><strong>사용 사례</strong></th><th><strong>예시</strong></th></tr>
</thead>
<tbody>
<tr><td>스칼라</td><td>카테고리 및 태그</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>제품 사양</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>설명에서 키워드 검색</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>설명에서 구문 검색</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>쇼핑객이 책상을 놓을 공간이 120cm뿐이라고 가정해 보겠습니다. 치수가 JSON 필드에 저장되어 있으면 너비에 대한 간단한 범위 필터로 더 넓은 제품을 제외할 수 있습니다.</p>
<p>재질은 조금 더 까다롭습니다. 일부 판매자는 전용 필드에 재질을 명시하지만, 다른 판매자는 제품 설명에서만 언급합니다.</p>
<p><em>원목 책상(solid wood desk)</em>을 찾는 쇼핑객에게 키워드 필터는 <em>원목 다리가 있는 라미네이트 책상(laminate desk with solid wood legs)</em>을 반환할 수 있습니다. 설명에는 세 단어(solid, wood, desk)가 모두 포함되어 있지만, <em>solid wood</em>는 다리 부분만 나타냅니다. 구문 필터는 단어 순서와 간격도 확인하므로 이 예에서는 해당 상품이 결과에서 제외됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>원목 책상의 키워드 및 구문 일치</span>
  </span>
</p>
<p><code translate="no">slop</code> 매개변수는 정확히 일치하는 구문에서 단어가 원래 위치에서 얼마나 이동할 수 있는지를 제한합니다. 이를 2로 설정하면 <em>solid wood home office desk</em>와 같은 설명도 허용됩니다.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. 비즈니스 신호로 제품 재순위화<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>두 개의 데스크가 쿼리와 동일하게 잘 매칭될 때, 더 저렴한 제품이 더 좋은 리뷰를 가진 제품보다 높은 순위를 차지해야 할까요?</p>
<p>리테일러가 그 절충안을 결정하기 위해 XGBoost 모델을 학습시켰다고 가정해 보겠습니다. Function Chain을 사용하면 Milvus가 입력값을 준비하고 검색 중에 서버에서 모델을 실행합니다.</p>
<p>모델은 의미적 유사도 점수와 고객 평점을 포함한 다섯 가지 입력값을 사용합니다. Function Chain은 나머지 세 가지를 카탈로그 데이터에서 계산합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>XGBoost 재순위화 모델의 다섯 가지 입력값</span>
  </span>
</p>
<ul>
<li><strong>인기도</strong>는 지난 30일간의 클릭수와 판매량을 각각 별도의 가중치로 결합합니다.</li>
<li><strong>가격 친화도</strong>는 더 낮은 가격을 선호합니다. 데모에서 이 특성은 $500에서 0.5까지 선형으로 감소하며 그 가격 이상에서는 일정하게 유지됩니다.</li>
<li><strong>신선도</strong>는 더 최근의 등록 상품에 더 높은 점수를 부여합니다.</li>
</ul>
<p>처음 세 개의 <code translate="no">.map()</code> 호출은 이 특성들을 계산합니다. 마지막 호출은 다섯 가지 입력값을 모두 XGBoost에 전달하고 모델의 예측값을 <code translate="no">$score</code>에 기록합니다.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>의미적 유사도만으로 순위를 매기면 $7,999 데스크(SKU 101)가 1위가 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>의미적 유사도 및 XGBoost 재순위화 후 데스크 순위</span>
  </span>
</p>
<p>XGBoost가 가격, 고객 평점 및 기타 비즈니스 신호를 반영하면 해당 데스크는 6위로 떨어지고 $155.90 데스크(SKU 102)가 2위에서 1위로 올라갑니다.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Function Chain이 순위 로직 유지 관리를 더 쉽게 만드는 방법</h3><p>Elasticsearch의 기본 Learning to Rank 워크플로에서 검색 요청은 배포된 모델을 ID로 참조합니다. 인기도와 같은 특성이 어떻게 계산되는지 확인하려면 개발자는 모델 구성에서 쿼리 템플릿을 찾아봐야 합니다.</p>
<p>Milvus를 사용하면 개발자는 클릭수와 판매량이 인기도 점수로 결합되는 방식과 해당 점수가 XGBoost로 전달되는 방식을 동일한 Function Chain 안에서 모두 확인할 수 있습니다. 이를 통해 순위 로직을 더 쉽게 이해하고 유지 관리할 수 있습니다. Function Chain을 사용한 XGBoost 재순위화는 오픈소스 Milvus에 내장되어 있습니다.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. 검색 집계로 브랜드 필터 구축<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><em>컴팩트 다크 월넛 책상</em>에 대한 결과 페이지에서 사이드바는 쇼핑객이 검색 범위를 좁히기 전에 브랜드를 비교하는 데 도움을 줍니다. 각 브랜드 이름은 일치 개수와 시작 가격과 함께 표시됩니다.</p>
<p>제품 목록은 가장 높은 순위의 책상을 보여주는 반면, 브랜드 필터는 더 넓은 후보 풀을 요약합니다. 사이드바의 경우 동일한 카테고리 및 속성 필터를 사용하여 제품 사진에 대해 별도의 벡터 검색을 실행합니다. <code translate="no">SearchAggregation</code>은(는) 브랜드별로 후보를 그룹화합니다.</p>
<p>이 예에서 <code translate="no">TopHits(size=2)</code>는 브랜드당 최대 2개의 후보를 유지합니다.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Timbermark의 경우 두 가격 중 낮은 가격이 쇼핑객이 사이드바에서 보는 시작 가격이 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>제품 수와 시작 가격이 표시된 브랜드 필터</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Milvus가 엔드 투 엔드 검색 지연 시간을 줄이는 방법<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>기존 전자상거래 검색 아키텍처에서 애플리케이션은 표시하는 것보다 훨씬 더 많은 제품을 가져오는 경우가 많습니다. 패싯 개수를 계산하고 별도의 점수화 서비스에 대한 입력을 준비하려면 각 후보에 대한 데이터가 필요합니다. 후보 풀이 커질수록 서비스 간 데이터 이동이 지연 시간 예산을 더 많이 차지합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>서버 측 재순위화 및 집계 유무에 따른 전자상거래 검색 데이터 흐름</span>
  </span>
</p>
<p>Milvus 내부에서 검색, 필터링, 재순위화 및 집계를 실행하면 중간 결과가 서버에 유지되고 별도의 점수화 서비스로의 왕복이 제거됩니다.</p>
<p>전자상거래 팀의 경우 데이터 전송 시간을 절약하면 검색 품질을 개선할 여지가 더 많아집니다. 그 시간을 활용해 더 넓은 제품 세트를 평가하거나 동일한 지연 시간 목표를 충족하면서 더 정교한 순위 모델을 실행할 수 있습니다.</p>
<h2 id="References" class="common-anchor-header">참고 자료<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">인터랙티브 전자상거래 재순위화 데모</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">데모 소스 저장소</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">함수 체인 참조</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">키워드 일치</a>, <a href="https://milvus.io/docs/phrase-match.md">구문 일치</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSON 필드</a>, <a href="https://milvus.io/docs/json-operators.md">JSON 연산자</a>, <a href="https://milvus.io/docs/json-indexing.md">JSON 인덱싱</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">검색 집계 참조</a></li>
</ul>
