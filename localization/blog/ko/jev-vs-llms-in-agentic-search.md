---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLMs in Agentic Search
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  우리는 DeepSearcher, MemSearch, Vector Graph RAG에서 Jev를 테스트하여 의사 결정 지연 시간과 비용을
  개선하는 부분과 전용 리랭커와 LLM이 여전히 우위를 점하는 부분을 확인했습니다.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>가 최근 많은 주목을 받고 있는데, 그 이유를 알 것 같습니다.</p>
<p>대부분의 LLM은 텍스트를 생성하도록 설계되었습니다. TypeSafe AI의 첫 번째 System One 모델인 <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>는 다른 접근 방식을 취합니다. 컨텍스트와 질문을 입력하면 선택, 점수, 참/거짓 판단과 같은 결정을 직접 반환합니다. 생성할 긴 응답이 없으므로 이러한 결정은 훨씬 더 빠르고 저렴할 수 있습니다.</p>
<p>가장 먼저 떠오른 사용 사례는 <strong>에이전틱 검색(agentic search)</strong>이었습니다.</p>
<p>검색 에이전트는 끊임없이 결정을 내립니다. 계속 검색해야 할까요, 아니면 멈춰야 할까요? 어떤 검색된 메모리를 유지할 가치가 있을까요? 답을 찾기 위해 어떤 관계를 따라가야 할까요? 오늘날 이러한 결정 중 상당수는 예상 출력이 단지 점수나 예/아니요인 경우가 많음에도 불구하고 범용 LLM이 처리하고 있습니다.</p>
<p>Jev가 그러한 결정을 비슷한 수준으로, 그러나 더 빠르고 더 낮은 비용으로 내릴 수 있다면 에이전틱 검색 파이프라인을 구축하는 방식을 바꿀 수 있을 것입니다.</p>
<p>그래서 저는 이를 직접 테스트해 보기로 했습니다.</p>
<p>저는 Jev를 <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a>, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>라는 세 가지 오픈소스 프로젝트에 통합하고, 각 프로젝트의 검색 워크플로우에서 이미 사용 중인 모델들과 비교했습니다.</p>
<p>세 가지 실험은 검색을 중단할 시점을 결정하는 것부터 메모리 리랭킹, 멀티홉 검색에서 관계 필터링에 이르기까지 점점 더 어려운 작업을 다루었습니다. 그 결과를 통해 Jev가 어떤 분야에서 잘 작동하는지, 어떤 분야에서 더 전문화되거나 강력한 모델이 여전히 적합한지에 대해 훨씬 더 명확한 그림을 얻을 수 있었습니다.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">에이전틱 검색에서 Jev vs. LLM: 동일한 재현율, Jev는 4배 더 빠른 결정<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>2025년, OpenAI의 Deep Research는 에이전틱 검색에 많은 관심을 불러일으켰습니다. 에이전트는 정보를 한 번 검색하고 즉시 답변을 생성하는 대신, 학습한 내용을 바탕으로 다음에 무엇을 할지 결정하면서 반복적으로 검색합니다.</p>
<p>우리는 이 아이디어를 중심으로 <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>를 구축하고 오픈소스로 공개하여, 에이전트가 복잡한 질문에 답하기 위해 비공개 데이터를 반복적으로 검색할 수 있게 했습니다. 이 과정에서 특히 흥미로운 결정이 하나 있습니다: <strong>에이전트가 검색을 중단할 충분한 증거를 가지고 있는가?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>일반적으로 이 판단을 위해 LLM을 사용합니다. 하지만 이 모델은 사용자의 질문에 답하도록 요청받는 것이 아닙니다. 현재 검색 기록을 살펴보고 추가 검색 라운드가 필요한지 여부만 결정하면 됩니다.</p>
<p>이는 Jev에게 이상적인 작업처럼 보였습니다.</p>
<p>저는 DeepSearcher의 평가 데이터에서 100개의 멀티홉 질문을 사용하여 Jev 1.13.0을 기존 워크플로우에서 사용되는 DeepSeek Flash 서비스와 비교했습니다. 두 모델 모두 동일하게 기록된 검색 기록을 입력받았으며, 최대 7라운드로 동일한 검색 궤적에 대해 중단 결정을 내렸습니다.</p>
<p>결과는 다음과 같습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>검색 결과는 거의 동일했습니다. 두 모델 모두 93.25%의 Recall@5를 달성했으며, Jev는 거의 동일한 수의 검색 라운드가 필요했습니다.</p>
<p>하지만 Jev는 훨씬 빨랐습니다. 중앙값 API 응답 지연 시간이 2.23초에서 0.55초로 감소하여 약 <strong>4배의 개선 효과</strong>가 있었습니다. 중단 결정의 예상 비용도 약 <strong>7.5배 낮았습니다</strong>.</p>
<p>상당히 좋은 트레이드오프입니다.</p>
<p>정확히 말하면, 이 수치는 전체 에이전틱 검색 파이프라인이 아닌 중단 결정 단계를 측정한 것입니다. 비용 추정에는 검색, 중간 답변 생성, 기타 모델 호출이 제외됩니다. Recall@5 또한 최종 답변 정확도가 아닌 증거 검색을 측정합니다.</p>
<p>두 모델이 동일한 전체 재현율을 달성했지만, 항상 동일한 중단 결정을 내린 것은 아닙니다. 그럼에도 이 워크로드에서 Jev는 결정 지연 시간과 비용의 극히 일부로 동일한 전체 검색 품질을 제공했습니다.</p>
<p>이유는 명확하다고 생각합니다. 이 모델은 설명을 생성하거나 개방형 질문을 추론할 필요가 없습니다. 작업은 항상 동일합니다: 지금까지 수집된 증거가 주어졌을 때, 답변할 수 있는 충분한 정보가 있는가?</p>
<p>질문이 그렇게 구성되면 시스템은 구조화된 결정만 필요로 합니다.</p>
<p><strong>검색 루프 안에서 이렇게 좁게 정의된 결정의 경우, 저는 범용 LLM을 Jev로 대체해도 좋다고 생각합니다.</strong></p>
<p>물론, 검색을 중단할 시점을 결정하는 것은 비교적 단순합니다. 저는 판단 자체가 더 까다로워질 때 Jev가 동일한 성능을 발휘할 수 있는지 확인하고 싶었습니다.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">에이전트 메모리 리랭킹에서 Jev vs. LLM: Jev가 도움이 되지만, 전용 리랭커가 여전히 우세<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>우리는 이전에 공개 검색 벤치마크에서 Jev를 테스트했으며, 전용 리랭커를 상대로 놀라울 정도로 좋은 성능을 보였고, 때로는 이를 능가하기도 했습니다. 하지만 공개 벤치마크가 전문화된 애플리케이션별 데이터에서 일어나는 일을 항상 반영하지는 않습니다.</p>
<p>두 번째 실험에서는 일반적인 문서 검색과는 상당히 다른 워크로드를 선택했습니다: 바로 코딩 에이전트의 메모리를 검색하는 것입니다.</p>
<p>저희 오픈소스 프로젝트인 <a href="https://github.com/zilliztech/memsearch">MemSearch</a>는 Claude Code 및 Codex와 같은 코딩 에이전트에게 영구 메모리를 제공합니다. 개발 대화와 축적된 경험을 Markdown 파일에 저장하여 에이전트가 세션이 종료된 후에도 관련 컨텍스트를 검색할 수 있게 합니다.</p>
<p>이 테스트에서는 MemSearch의 기존 2,172개 질문(중국어 쿼리와 영어 번역 모두 포함)을 사용했습니다. BGE-M3 밀집 임베딩을 사용한 초기 후보 검색은 고정한 상태에서 세 가지 접근 방식을 비교했습니다: 리랭킹 없는 원래 임베딩 순위, Jev, 그리고 Voyage rerank-3입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev는 결과를 분명히 개선했습니다.</p>
<p>Recall@5를 74.71%에서 79.41%로 4.70% 포인트 끌어올렸습니다. 즉, 단순히 원래 임베딩 순서를 재현한 것 이상의 역할을 했습니다. 초기 검색에서 충분히 높게 순위를 매기지 못했던 유용한 메모리를 인식할 수 있었습니다. 하지만 Voyage rerank-3가 여전히 더 나은 성능을 보여 81.87%의 Recall@5에 도달했습니다.</p>
<p>격차는 MRR@10에서 더욱 두드러졌는데, Voyage가 첫 번째 관련 결과를 상위에 배치하는 능력이 훨씬 뛰어났습니다. 중국어와 영어 모두에서 동일한 일반적인 패턴을 확인했습니다.</p>
<p>놀라웠던 점은 비용 비교였습니다. 이 워크로드에서 Jev의 예상 리랭킹 비용은 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120(Voyage)이었습니다. Jev가 더 저렴하지도 않았습니다.</p>
<p>제 추측으로는 메모리 리랭킹이 처음 보이는 것보다 더 많은 추론을 요구할 수 있다는 것입니다. 코딩 에이전트의 메모리는 단순히 독립적인 사실의 모음이 아닙니다. 여기에는 종종 일련의 사건이 포함됩니다: 오류, 여러 번의 수정 시도, 실패한 접근 방식, 그리고 결국 작동하는 해결책. 이러한 메모리를 올바르게 순위화하려면 모델이 사건들 사이의 관계를 이해해야 할 수도 있습니다. 이는 두 텍스트 조각이 의미상 유사한지 인식하는 것 이상을 요구합니다.</p>
<p>이 실험이 Jev가 뒤처진 이유를 증명하지는 않지만, 그럴듯한 설명입니다. Jev는 확장된 추론 과정을 생성하기보다 빠른 결정을 내리도록 설계되었으며, 일부 순위화 작업은 그러한 추가 추론의 이점을 얻을 수 있습니다.</p>
<p><strong>현재로서는 이 특정 메모리 검색 워크로드에 대해 Voyage와 같은 전용 리랭커를 여전히 선택하겠습니다.</strong> 더 나은 검색 품질과 낮은 예상 비용을 제공했습니다.</p>
<p>이 결과는 또한 실제 애플리케이션 데이터로 테스트하는 것이 왜 중요한지 상기시켜 주었습니다. 공개 벤치마크에서 훌륭해 보이는 모델도 애플리케이션이 실제로 사용하는 복잡하고 컨텍스트 의존도가 높은 정보를 순위화할 때는 상당히 다르게 작동할 수 있습니다.</p>
<p>다음 실험에서는 Jev를 한 단계 더 밀어붙였습니다. 정답을 얻는 데 증거 조각들 간의 관계를 이해하는 것이 핵심인 검색 작업이었습니다.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">멀티홉 그래프 검색에서 Jev vs. LLM: Jev는 GPT-4o-mini보다 우수하지만 GPT-5-mini보다는 못함<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>세 번째 프로젝트인 <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>는 벡터 검색과 엔티티 관계를 결합합니다. 개별적으로 검색된 문서에만 의존하는 대신, 여러 정보 조각을 요구하는 질문에 답하기 위해 엔티티 간의 연결을 따라갈 수 있습니다.</p>
<p>Vector Graph RAG에서 원래 범용 LLM이 이 관계 순위화 및 필터링 단계를 처리했습니다. 이는 또한 파이프라인에서 가장 느린 부분 중 하나입니다. 많은 후보 관계가 반환될 수 있고, 입력이 길어질 수 있으며, 모델은 선택 결과를 반환하기 전에 이를 모두 검토해야 합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>그래서 이 단계를 Jev로 대체하고 GPT-4o-mini 및 GPT-5-mini와 비교 테스트했습니다.</p>
<p>MuSiQue와 HotpotQA에서 각각 500개 질문을 평가했으며, 비교 대상 모델들에 걸쳐 동일한 후보 관계와 패시지 검색 설정을 사용했습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev는 두 데이터셋 모두에서 GPT-4o-mini를 능가했습니다.</p>
<p>HotpotQA에서 93.50%의 Recall@5에 도달하여 GPT-5-mini보다 단 1% 포인트 뒤졌습니다. 빠르고 구조화된 결정을 중심으로 설계된 모델에게는 훌륭한 결과입니다.</p>
<p>하지만 MuSiQue에서는 격차가 더 벌어졌습니다.</p>
<p>Jev는 68.87%를 달성한 반면 GPT-5-mini는 73.00%로 4.13% 포인트 차이가 났습니다. 공개된 HippoRAG 2의 결과도 더 높았지만, 이 기존 수치들은 서로 다른 평가 구성에서 나온 것이므로 직접적인 맞대결 비교는 아닙니다.</p>
<p>MuSiQue 결과는 특히 흥미롭습니다.</p>
<p>이 유형의 검색에서는 하나의 관계만 단독으로 보고 관련성을 판단할 수 없는 경우가 많습니다. 후보가 여러 다른 사실과 어떻게 연결되는지 이해해야 유용해질 수 있습니다.</p>
<p>생성형 LLM은 무엇을 유지할지 선택하기 전에 이러한 의존 관계를 검토할 수 있는 더 큰 유연성을 가집니다. Jev는 그런 종류의 중간 추론을 생성하지 않습니다.</p>
<p>이것이 반드시 Jev가 복잡한 판단을 처리할 수 없다는 것을 의미하지는 않습니다. 다만 <strong>관계가 더 복잡해질수록 여러 증거 조각에 걸쳐 추론하는 능력이 단순한 결정 속도보다 더 중요해질 수 있음을</strong> 시사합니다.</p>
<p>어려운 멀티홉 질문의 경우, 저는 여전히 더 강력한 생성형 모델을 선택할 것 같습니다.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jev가 품질 격차를 비용과 지연 시간으로 만회할까?<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>첫 번째 실험에서처럼 극적으로는 아닙니다.</p><p>관계 필터링 단계의 API 비용을 추정한 결과, <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span> GPT-4o-mini는 3.30달러, GPT-5-mini는 6~9달러였습니다.</p>
<p>따라서 Jev는 이러한 가정 하에서 GPT-5-mini보다 상당히 저렴했지만 GPT-4o-mini보다는 약간 저렴할 뿐이었습니다. 일부 HippoRAG 2 구성은 필터링 프롬프트가 훨씬 짧기 때문에 여전히 더 저렴할 수 있습니다.</p>
<p><strong>여기서 Jev의 주요 잠재적 강점은 지연 시간이었습니다.</strong></p>
<p>지연 시간 시나리오에서는 Jev가 1.2~4초, GPT-4o-mini가 4~10초, GPT-5-mini가 10~30초로 추정했습니다. 이는 통제된 측정 기반의 지연 시간 벤치마크라기보다는 예시적인 API 응답 추정치이지만, 응답 시간이 중요할 때 Jev를 고려할 만한 이유를 보여줍니다.</p>
<p><strong>이 워크로드에 Jev를 사용할까요? 상황에 따라 다릅니다.</strong></p>
<p>어려운 다중 홉 질문에서 최고의 검색 품질이 필요하다면 더 강력한 모델을 유지하겠습니다. 더 빠른 관계 선택을 위해 몇 퍼센트 포인트 정도 낮은 증거 재현율을 감수할 수 있다면 Jev를 테스트해 볼 만합니다.</p>
<p>또한 완전히 다른 접근 방식도 고려할 것입니다. 더 복잡한 관계 필터링 파이프라인을 구축하는 대신 반복적 에이전트 검색을 사용하고 중단 결정을 Jev가 처리하도록 하는 것입니다. 첫 번째 실험은 이것이 유망한 방향이 될 수 있음을 시사하지만, 전체 시스템을 비교하려면 별도의 평가가 필요할 것입니다.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">이 실험들이 Jev에 대해 알려주는 것<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>세 프로젝트에서 Jev를 테스트한 후, Jev가 어떤 부분을 잘하는지 더 잘 알게 되었습니다. Jev를 LLM의 보편적인 대체재로 사용하지는 않을 것입니다. 성능은 어떤 종류의 결정을 요청하느냐에 따라 크게 좌우됩니다.</p>
<p>제가 보기에 가장 강력한 사용 사례는 <strong>짧고 구조화된 출력이 필요한 고빈도 의미론적 결정</strong>입니다. 여기에는 우리가 테스트한 검색 중단 결정이 포함되지만, 쿼리 라우팅, 데이터 필터링, 품질 평가, 의미론적 캐싱, 특정 비즈니스 기준에 따른 재순위화에도 잠재력이 있다고 봅니다. 도구 선택, 스킬 호출, 브라우저 작업도 흥미로운 가능성입니다.</p>
<p>물론 이러한 응용에도 자체 평가가 필요합니다.</p>
<p>매력적인 점은 이러한 결정 중 상당수가 빠르고 저렴하게 처리하려면 이전에는 별도의 작업별 모델이 필요했다는 것입니다. Jev를 사용하면 제공하는 컨텍스트와 기준을 바꾸는 것만으로 다양한 결정에 하나의 모델을 재사용할 수 있습니다. 이는 에이전트 아키텍처를 상당히 단순화할 수 있습니다.</p>
<p>동시에 MemSearch 실험은 일반적인 결정 모델이 항상 전문화된 모델보다 낫지는 않다는 점을 상기시켜 줍니다. 전용 재순위화 모델이 더 우수하고 저렴하다면 이를 대체할 이유가 거의 없습니다.</p>
<p><strong>Jev의 가장 큰 기회는 텍스트 생성이나 장기 추론이 필요해서가 아니라 단순히 의미론적 판단이 필요하기 때문에 LLM을 사용하는 에이전트 워크플로우 부분에 있다고 생각합니다.</strong></p>
<p>이러한 결정은 현대 에이전트 시스템에서 끊임없이 발생합니다. 이를 더 빠르고 저렴하게 만들면 강력한 생성 모델이 진정으로 필요한 값비싼 추론에 더 많은 여유를 확보할 수 있습니다.</p>
<p>다음에는 바로 그 부분을 살펴볼 것입니다.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">코드, 벤치마크 및 추가 자료<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>결과를 재현하거나 자체 검색 워크로드에서 Jev를 시도하려는 모든 사람이 평가 작업을 이용할 수 있도록 공개했습니다.</p>
<p><a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">DeepSearcher 중단 결정 실험</a>, <a href="https://github.com/zilliztech/memsearch/pull/758">MemSearch 재순위화 구현 및 평가</a>, <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">Vector Graph RAG 관계 재순위화 실험</a>을 GitHub에서 확인할 수 있습니다.</p>
<p>Jev에 대한 자세한 배경은 <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">TypeSafe AI의 소개</a>와 <a href="https://docs.typesafe.ai/introduction">API 문서</a>를 참조하세요. 또한 브라우저 에이전트에서 Jev를 실험하는 흥미로운 커뮤니티 프로젝트인 <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>도 있습니다.</p>
<p>에이전트 검색 시스템을 구축 중이라면 현재 생성 LLM이 처리하는 빈번하고 잘 정의된 결정 중 하나부터 시작하는 것이 좋습니다. Jev로 대체했을 때 무엇이 바뀌는지 측정하세요. API 지연 시간뿐만 아니라 후속 결과의 품질도 살펴봐야 합니다.</p>
<p>우리가 발견했듯이, 그러한 LLM 호출 중 일부는 애초에 LLM 호출일 필요가 없다는 사실을 발견하게 될지도 모릅니다.</p>
