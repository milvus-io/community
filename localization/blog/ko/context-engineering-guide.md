---
id: context-engineering-guide.md
title: 'AI 에이전트를 위한 컨텍스트 엔지니어링: 실용 가이드'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  <p>컨텍스트 엔지니어링 설명: 프롬프트 엔지니어링과의 차이점, 에이전트 컨텍스트가 실패하는 이유, 토큰 예산, 그리고 Milvus에서
  select 단계를 구축하는 방법.</p>
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>컨텍스트 엔지니어링은 LLM이 각 호출에서 보게 될 토큰을 결정하는 작업입니다. 지시, 도구 정의, 검색된 지식, 메모리, 대화 상태, 메모 등이 포함됩니다. 프롬프트 엔지니어링은 하나의 지시 문구를 다듬는 일이라면, 컨텍스트 엔지니어링은 고정된 토큰 예산 안에서 그 주변의 모든 것을 조합하고, 정리하고, 새로 고치는 시스템을 단계별로 구축하는 일입니다.</strong></p>
<p><em>최종 업데이트: 2026년 11월</em></p>
<p>50단계로 실행되는 에이전트는 50번의 모델 호출을 하며, 각 호출마다 서로 다른 컨텍스트를 사용합니다. 많은 에이전트 실패는 "모델이 충분히 똑똑하지 않다"가 아니라 "모델에게 잘못된 것들이 보여졌다"에서 비롯됩니다. 예를 들어 필요하지 않은 40개의 도구 스키마, 3단계에서 발생한 오래된 오류, 정작 중요했던 제약 조건 하나를 빠뜨린 요약 같은 경우입니다. 이 가이드에서는 에이전트 컨텍스트에 포함되는 내용, 실패 방식, 해결책, 실제 토큰 예산, 그리고 <a href="https://milvus.io/docs/quickstart.md">Milvus</a>에서 select 단계를 구축하는 방법(스키마, 쓰기 경로, 단계별 읽기 경로)을 다룹니다.</p>
<p><strong>핵심 요점</strong></p>
<ul>
<li>컨텍스트 엔지니어링은 <em>모델이 무엇을 보는지</em> 결정하고, 프롬프트 엔지니어링은 <em>하나의 지시가 어떻게 표현되는지</em> 결정합니다. 전자가 후자를 포함합니다.</li>
<li>더 긴 컨텍스트가 공짜는 아닙니다. Chroma는 18개 모델에서 입력이 길어질수록 단순한 작업에서도 정확도가 떨어지는 것을 측정했습니다(<a href="https://www.trychroma.com/research/context-rot">Chroma, 2025년 7월</a>).</li>
<li>잘못된 컨텍스트는 이름 붙은 방식으로 실패합니다: 부패(rot), 오염(poisoning), 산만(distraction), 혼란(confusion), 충돌(clash). 각각 다른 해결책이 있습니다.</li>
<li>대부분의 기법은 네 가지 동작으로 귀결됩니다: 컨텍스트를 기록해 두기, 다시 선택해 들여오기, 압축하기, 또는 별도 창에 격리하기.</li>
<li>모든 구성 요소에 토큰 예산을 할당하고 여유를 남기세요. 검색(도구, 문서, 메모리, 코드)이 동적 부분을 작게 유지하는 방법입니다.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">컨텍스트 엔지니어링이란 무엇인가?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>컨텍스트 엔지니어링은 추론 시점에 LLM이 받는 전체 토큰 집합을 선별하여 다음 단계가 성공할 가능성을 높이는 기법입니다. Anthropic은 이를 추론 중 "최적의 토큰 집합을 선별하고 유지하는 전략"이라고 설명합니다(<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 2025년 9월 29일</a>).</p><p>이 용어는 2025년 6월에 확산되었습니다. Shopify CEO 토비 뤼트케(Tobi Lütke)는 이렇게 <a href="https://x.com/tobi/status/1935533422589399127">썼습니다</a>: 그는 프롬프트 엔지니어링보다 '컨텍스트 엔지니어링'을 선호하는데, 그 이유는 그것이 핵심 기술을 더 잘 설명하기 때문입니다. 즉, 모델이 과제를 그럴듯하게 해결하는 데 필요한 모든 것을 제공하는 것입니다. Andrej Karpathy는 <a href="https://x.com/karpathy/status/1937902205765607626">일주일 후에 동의했습니다</a>, 산업용 LLM 애플리케이션은 컨텍스트 창을 다음 단계에 필요한 정확한 정보로 채우는 것이라고 설명하면서.</p>
<p>이것은 챗봇보다 에이전트에게 더 중요합니다. 루프 때문입니다. 에이전트는 도구를 호출할 때마다 컨텍스트를 조립하고, 각 도구 결과는 다음 호출의 입력이 됩니다. 들여보내는 것은 무엇이든 누적됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>비교: 프롬프트 엔지니어링은 단일 호출(지시, 모델, 답변)을 조정하는 반면, 컨텍스트 엔지니어링은 에이전트 루프의 각 단계에서 컨텍스트를 재구성합니다. 여기서 지시는 고정된 상태로 유지되고, 도구, 지식, 메모리는 각 단계마다 다시 선택되며, 각 도구 결과는 다음 단계의 상태에 추가됩니다.</span>
  </span>

<em>그림 1. 하나의 프롬프트와 모든 단계에서 재구성되는 컨텍스트의 비교. 개념도.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">컨텍스트 엔지니어링 vs 프롬프트 엔지니어링: 차이점은 무엇인가?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>프롬프트 엔지니어링은 지시문 텍스트를 최적화합니다. 컨텍스트 엔지니어링은 전체 입력과 이를 생성하는 시스템을 최적화합니다. 컨텍스트가 엔지니어링된 시스템 안에서도 여전히 좋은 프롬프트를 작성해야 합니다. 다만 프롬프트가 담을 수 없는 정보를 전달하리라 기대하는 것은 그만둘 뿐입니다.</p><table>
<thead>
<tr><th></th><th>프롬프트 엔지니어링</th><th>컨텍스트 엔지니어링</th></tr>
</thead>
<tbody>
<tr><td>핵심 질문</td><td>이걸 어떻게 표현해야 할까?</td><td>이 단계에서 모델은 무엇을 보아야 할까?</td></tr>
<tr><td>작업 단위</td><td>하나의 프롬프트 또는 템플릿</td><td>다단계 실행에서의 모든 모델 호출</td></tr>
<tr><td>주요 입력</td><td>지침, 예시, 출력 형식</td><td>지침 + 도구 + 검색된 데이터 + 메모리 + 히스토리 + 노트</td></tr>
<tr><td>전형적인 실패</td><td>모호하거나 불충분하게 지정된 지시</td><td>누락된 사실, 무관한 토큰, 오래되었거나 모순된 상태</td></tr>
<tr><td>사용하는 도구</td><td>프롬프트 템플릿, few-shot 예시, 평가(evals)</td><td>검색, 벡터 검색, 요약기, 메모리 저장소, 하위 에이전트, 토큰 카운터, 트레이스</td></tr>
<tr><td>디버깅 방법</td><td>프롬프트를 다시 작성하고 다시 실행</td><td>트레이스에서 조합된 컨텍스트를 검사한 다음, 이를 만든 파이프라인을 수정</td></tr>
</tbody>
</table>
<p>경험 법칙: 하나의 프롬프트에 붙여넣을 수 있는 정보로 작업을 해결할 수 있다면 프롬프트 엔지니어링만으로 충분합니다. 에이전트가 외부 지식, 턴 간 연속성, 또는 한 번에 수용하기 어려운 더 많은 도구를 필요로 하게 되면 병목은 컨텍스트로 이동합니다.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">에이전트의 컨텍스트 창에는 무엇이 들어갈까?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>에이전트의 컨텍스트 창은 여섯 부분과 답변을 위해 예약된 공간으로 구성됩니다. 일부는 정적이고 거의 변하지 않으며, 나머지는 각 단계마다 코드가 조합합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>에이전트 컨텍스트 창 다이어그램: 프롬프트 파일, 도구 레지스트리, 지식 인덱스, 메모리 저장소, 세션 로그, 노트 저장소가 창 안의 여섯 개의 쌓인 블록(지침, 도구 정의, 검색된 지식, 메모리, 대화 상태, 스크래치패드)에 공급되며, 하단에는 출력 공간이 예약되어 있습니다.</span>
  </span>

<em>그림 2. 에이전트 컨텍스트의 여섯 부분과 각 부분의 출처. 청록색 부분은 일반적으로 벡터 인덱스가 제공합니다.</em></p>
<ol>
<li><strong>지침.</strong> 시스템 프롬프트, 역할, 규칙, 출력 형식, 그리고 <code translate="no">AGENTS.md</code> 또는 <code translate="no">CLAUDE.md</code> 같은 프로젝트 파일. 세션 동안 안정적이므로 맨 앞에 둡니다: 프롬프트 캐싱을 지원하는 제공자는 변경되지 않은 접두사를 재사용합니다.</li>
<li><strong>도구 정의.</strong> 각 호출 가능한 도구의 이름, 설명, JSON 스키마. 이는 과소평가하기 쉽습니다: MCP 서버 몇 개만 연결해도 매 호출마다 수십 개의 스키마가 전송될 수 있습니다.</li>
<li><strong>검색된 지식.</strong> 이 단계를 위해 가져온 문서, 티켓, 코드 조각, 데이터베이스 행.</li>
<li><strong>메모리.</strong> 세션보다 오래 지속되는 사실과 선호도: 사용자가 지난주에 결정한 내용, 이미 실패한 접근 방식 등. 저장 측면은 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic의 “Dreaming” 에세이 이후의 에이전트 메모리</a>에서 다룹니다.</li>
<li><strong>대화 상태.</strong> 사용자 턴, 에이전트의 자체 메시지, 도구 호출 및 도구 결과. 매 턴마다 증가하는 부분입니다.</li>
<li><strong>스크래치패드.</strong> 에이전트의 계획, 할 일 목록 및 작업 노트. 이상적으로는 히스토리에 흩어져 있지 않고, 에이전트가 다시 작성할 수 있는 하나의 레코드로 유지됩니다.</li>
</ol>
<p>나머지 공간은 모델의 출력(추론 토큰 포함)을 위한 것입니다. 창을 100% 채우도록 계획하지 마세요.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">긴 컨텍스트는 왜 실패할까?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>긴 컨텍스트가 실패하는 이유는 모델이 모든 토큰을 동등하게 사용하지 않기 때문이며, 나쁜 토큰은 일단 창에 들어오면 이후 단계에 계속 영향을 미치기 때문입니다. 다섯 가지 명명된 실패 모드가 대부분의 문제를 설명합니다.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="컨텍스트 실패 모드를 설명하는 다섯 장의 카드: 컨텍스트 부패(입력이 길어질수록 정확도 하락), 오염, 주의 산만, 혼동, 충돌. 각각 사례와 해결책이 포함되어 있습니다." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>컨텍스트 실패 모드를 설명하는 다섯 장의 카드: 컨텍스트 부패(입력이 길어질수록 정확도 하락), 오염, 주의 산만, 혼동, 충돌. 각각 사례와 해결책이 포함되어 있습니다.</span>
  </span>

<em>그림 3. 컨텍스트 부패는 길이의 전반적인 영향이다. 나머지 네 가지는 어떤 종류의 잘못된 토큰이 들어왔는지 설명한다.</em></p>
<p><strong>컨텍스트 부패.</strong> 이 용어는 Chroma의 기술 보고서 <a href="https://www.trychroma.com/research/context-rot"><em>컨텍스트 부패: 입력 토큰 증가가 LLM 성능에 미치는 영향</em></a>(Hong, Troynikov, Huber; 2025년 7월 14일)에서 유래했습니다. 18개 모델에서 입력 길이가 길어질수록 단순한 검색 작업에서도 성능 신뢰도가 떨어졌습니다. 방해 요소가 있으면 더 악화됐고, LongMemEval에서 모든 모델은 약 113k 토큰의 전체 프롬프트보다 약 300토큰의 집중된 프롬프트에서 더 높은 점수를 받았습니다. 더 오래된 결과도 같은 방향을 가리킵니다. 모델은 긴 입력의 처음과 끝에 있는 정보를 중간에 있는 정보보다 더 잘 검색합니다(<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>). 부패가 발생하는 이유와 이를 막는 검색 전략을 더 자세히 알아보려면 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AI 에이전트의 근거 유지: 컨텍스트 부패를 방지하는 컨텍스트 엔지니어링 전략</a>을 참조하세요.</p>
<p>나머지 네 가지 이름은 Drew Breunig의 게시물 <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>긴 컨텍스트가 실패하는 방식</em></a>(2025년 6월 22일)에서 왔습니다. 이 게시물은 오염을 지적한 데 대해 DeepMind Gemini 2.5 보고서에 공을 돌리고 있습니다:</p>
<ul>
<li><strong>컨텍스트 오염.</strong> 환각(hallucination)이나 잘못된 사실이 컨텍스트에 들어와 계속 인용됩니다. Gemini 2.5 Pokemon 에이전트는 게임 상태에 대한 잘못된 정보가 메모에 들어간 후 불가능한 목표를 추구했습니다.</li>
<li><strong>컨텍스트 주의 산만.</strong> 히스토리가 너무 길어져 모델이 훈련(training) 대신 히스토리에 의존하며 과거 행동을 반복합니다. Breunig는 약 100k 토큰 이후의 Gemini 에이전트(일화적)와 Llama 3.1 405b의 정확도가 약 32k 토큰에서 떨어지기 시작한 Databricks 연구를 인용합니다.</li>
<li><strong>컨텍스트 혼동.</strong> 불필요한 콘텐츠(종종 너무 많은 도구)가 답변 품질을 낮춥니다. 그가 인용한 한 연구에서 양자화된 Llama 3.1 8b는 사용 가능한 도구가 46개일 때 작업에 실패했고 19개일 때 성공했습니다.</li>
<li><strong>컨텍스트 충돌.</strong> 컨텍스트의 일부가 서로 모순됩니다. 전형적으로 초기의 잘못된 시도와 나중의 올바른 정보가 함께 있는 경우입니다. Microsoft와 Salesforce 연구자들이 벤치마크 프롬프트를 여러 턴으로 나누었을 때 성능은 평균 39% 하락했습니다 (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>이 다섯 가지를 디버깅 어휘로 활용하세요. 트레이스를 열고 실패한 단계의 정확한 컨텍스트를 읽은 다음, 현재 보고 있는 것이 다섯 가지 중 어떤 것인지 이름을 붙이십시오.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">효과적인 컨텍스트 엔지니어링 기법<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>거의 모든 기법은 다음 네 가지 중 하나를 수행합니다: 컨텍스트를 창 밖으로 기록하거나, 다시 선택해 들여오거나, 압축하거나, 별도의 창에 격리합니다. 이 분류는 LangChain의 <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>에이전트를 위한 컨텍스트 엔지니어링</em></a>(2025년 7월 2일)에서 나왔습니다. Anthropic의 가이드는 동일한 세트를 압축(compaction), 메모 작성(note-taking), 하위 에이전트(sub-agents), 적시 검색(just-in-time retrieval)으로 설명합니다.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>네 개의 열로 구성된 기법 지도: 쓰기(write)(구조화된 메모, 메모리 쓰기, 오프로드된 도구 출력, 규칙 파일), 선택(select)(적시 로딩, 지식, 도구, 메모리 및 코드 검색), 압축(compress)(컴팩션, 도구 결과 정리, 트리밍, 출력 필터), 격리(isolate)(서브 에이전트, 샌드박스, 상태 필드, 테넌트별 범위 지정), 각각이 해결하는 실패 모드와 함께.</span>
  </span>

<em>그림 4. 컨텍스트 창에 미치는 영향에 따라 분류된 기법. 청록색 항목은 벡터 데이터베이스 워크로드입니다.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">검색 및 적시 로딩(선택)</h3><p>파일 경로, ID 또는 검색 쿼리와 같은 가벼운 참조를 컨텍스트에 유지하고 에이전트가 필요할 때만 콘텐츠를 로드하세요. 코딩 에이전트는 <code translate="no">grep</code>과 파일 읽기로 이를 수행합니다. 정확한 이름으로 찾을 수 없는 항목(검색어를 사용하지 않고 '속도 제한'을 논의하는 디자인 문서, 3주 전의 메모리, 200개 중에서 올바른 도구)에는 의미 검색(semantic retrieval)이 필요합니다. 쿼리를 임베딩하고, 인덱스를 검색하고, 상위 몇 개의 결과를 컨텍스트에 넣는 방식입니다. 밀집 벡터를 <a href="https://milvus.io/docs/full-text-search.md">BM25 전문 검색</a>과 결합하는 하이브리드 검색은 의역과 정확한 식별자를 모두 포착합니다.</p>
<p>검색은 혼동을 해결하는 주요 수단이기도 합니다. 더 많고 덜 관련된 청크보다 더 적고 더 관련성 높은 청크가 낫습니다.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">컴팩션 및 요약(압축)</h3><p>히스토리가 임계값에 가까워지면 이를 요약하고 요약부터 계속 진행하세요. Anthropic은 가장 가벼운 형태부터 시작할 것을 권장합니다. 에이전트가 이미 처리한 오래된 도구 결과를 지우는 것입니다. 컴팩션은 손실이 있으며, 잘못된 요약은 이후 모든 단계를 오염시킬 수 있으므로 최근 턴은 그대로 유지하고 결정 사항과 미해결 질문을 명시적으로 보존하며, 다른 모든 것을 테스트하는 것과 같은 방식으로 요약 프롬프트를 트레이스(trace)로 테스트하세요.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>압축 전후 비교: 75% 트리거 시점에서 컨텍스트 창에는 지침, 지식, 오래된 턴의 긴 축어적 내용, 이미 사용된 도구 결과가 들어 있습니다. 소비된 도구 결과를 정리하고 오래된 턴을 요약한 후에는 결정 사항과 미해결 질문에 대한 간단한 요약, 정리된 결과에 대한 참조, 최근 턴의 축어적 내용, 여유 공간이 들어 있습니다.</span>
  </span>

<em>그림 5. 압축, 가장 부담이 적은 단계를 먼저 수행. 높이는 예시를 위한 것입니다.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">하위 에이전트와 격리(isolate)</h3><p>집중된 작업을 자체 깨끗한 컨텍스트 창을 가진 하위 에이전트에 넘기고, 압축된 결과만 반환하게 하세요. Anthropic에 따르면 수만 개의 토큰으로 탐색하는 하위 에이전트는 일반적으로 리드 에이전트에게 1,000~2,000개의 토큰을 반환합니다. 격리는 충돌에 대한 가장 강력한 해결책입니다. 실패한 시도는 하위 에이전트의 창에 남아 메인 창에 도달하지 않습니다. 대가는 총 토큰 수가 늘어나고, 인계 과정에서 세부 정보가 손실될 위험이 있다는 점입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>리드 에이전트는 세 개의 하위 에이전트에게 집중된 작업을 보냅니다(코드베이스 검색, 설계 문서 읽기, 실패 재현). 각 하위 에이전트는 수만 개의 토큰으로 자체 창에서 탐색하고 1,000~2,000개 토큰의 결과를 반환하므로, 막다른 경로는 리드 창에 도달하지 않습니다.</span>
  </span>

<em>그림 6. 하위 에이전트를 사용한 격리.</em></p><h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">검색을 통한 도구 선택 (select)</h3><p>매 호출마다 모든 도구 스키마를 보내는 대신, 도구 설명을 인덱싱하고 현재 요청과 일치하는 몇 가지만 검색하세요. RAG-MCP 논문은 전체 도구 목록이 프롬프트에 있을 때 도구 선택 정확도가 기준치 13.62% 대비 43.13%로 보고되었으며, 프롬프트 토큰을 절반 이상 줄였습니다(<a href="https://arxiv.org/abs/2505.03275">Gan and Sun, May 2025</a>). 의미적 매칭을 권한, 테넌트, 위험 수준과 같은 하드 필터와 결합하세요. 아래 설계가 그 방법을 보여줍니다.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">구조화된 메모 (쓰기)</h3><p>에이전트가 계획과 작업 메모를 컨텍스트 윈도우 밖에 두고 필요할 때 다시 읽도록 하세요. 메모는 컴팩션 후에도 유지되며, 스크래치패드는 끝없이 늘어나는 기록 대신 에이전트가 다시 쓰는 작은 기록이 됩니다. 세션을 넘어 지속되어야 하는 메모리의 경우, 출처(누가, 언제, 어떤 출처에서)를 포함한 저장소에 지속적인 사실을 기록하여 잘못된 메모를 찾아 제거할 수 있게 하세요. 이에 대한 Milvus 설계는 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">에이전트 메모리 기사</a>에서 확인할 수 있습니다. 추가 전용(append-only) 이벤트 로그와 오프라인에서 재구축되는 선별된 위키가 그것입니다.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">실패 유형에 기법 매칭하기</h3><table>
<thead>
<tr><th>트레이스에서 나타나는 증상</th><th>가능성이 높은 실패 유형</th><th>가장 먼저 시도할 것</th></tr>
</thead>
<tbody>
<tr><td>잘못된 도구를 선택했거나 유사한 이름에서 도구를 환각(hallucination)으로 생성한 경우</td><td>혼동</td><td>상위 k개 도구를 검색하고 도구 설명을 더 명확히 작성하세요.</td></tr>
<tr><td>에이전트가 이미 시도한 동작을 반복하는 경우</td><td>주의 분산</td><td>소비된 도구 결과를 비우고 더 일찍 컴팩션하세요.</td></tr>
<tr><td>에이전트가 자신의 이전 실수에서 비롯된 “사실”을 인용하는 경우</td><td>오염</td><td>메모나 메모리에 기록하기 전에 검증하고, 깨끗한 요약에서 다시 시작하세요.</td></tr>
<tr><td>최종 답변이 초기의 잘못된 추측과 이후의 증거를 섞는 경우</td><td>충돌</td><td>실패한 시도를 정리하고 탐색을 하위 에이전트로 넘기세요.</td></tr>
<tr><td>세션이 길어질수록 품질이 떨어지며 특정한 잘못된 항목이 없는 경우</td><td>점진적 저하</td><td>컴팩션 임계값을 낮추고 더 적고 더 좋은 청크를 검색하세요.</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">컨텍스트 윈도우에 걸쳐 토큰 예산을 책정하는 방법<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>각 구성 요소에 명시적 토큰 예산을 부여하고, 모든 호출에서 이를 기준으로 측정하며, 출력과 급증에 대비한 여유를 확보하세요. 예산이 없으면 커지는 부분(도구 결과와 기록)이 중요한 부분(지침과 검색된 증거)을 조용히 밀어내게 됩니다.</p>
<p>다음은 128K 토큰 윈도우에 대한 실제 예시입니다. 할당 수치는 측정된 최적값이 아니라 자체 트레이스를 기반으로 조정할 수 있는 출발점입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>128K 토큰 윈도우의 축척에 맞는 누적 막대 그래프: 지침 2K, 도구 정의 4K, 검색된 지식 24K, 메모리 3K, 대화 상태 16K, 스크래치패드 3K, 현재 도구 결과 20K, 출력 예약 16K 및 여유 40K, 컴팩션 트리거 96K.</span>
  </span>

<em>그림 7. 축척에 맞게 그린 예시 토큰 예산. 컴팩션은 윈도우의 75%에서 트리거됩니다.</em></p><table>
<thead>
<tr><th>구성 요소</th><th style="text-align:right">예산 (토큰)</th><th style="text-align:right">비중</th><th>예산 내 유지 방법</th></tr>
</thead>
<tbody>
<tr><td>지침</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>간결한 시스템 프롬프트; 세부 내용은 필요 시 로드되는 파일에 포함</td></tr>
<tr><td>도구 정의</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>연결된 모든 도구가 아닌 상위 k개 검색된 도구만 사용</td></tr>
<tr><td>검색된 지식</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>하이브리드 검색, 재순위화된 8~12개 청크</td></tr>
<tr><td>메모리</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>사용자와 최신성 기준으로 필터링, 중복 제거</td></tr>
<tr><td>대화 상태</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>롤링 요약과 최근 몇 턴을 그대로 포함</td></tr>
<tr><td>스크래치패드 / 계획</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>에이전트가 재작성하는 단일 메모 기록</td></tr>
<tr><td>현재 도구 결과</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>대용량 출력은 잘라내고, 사용 후 비움</td></tr>
<tr><td>출력 예비분</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, 추론 포함</td></tr>
<tr><td>여유 공간</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>급증을 흡수하고, 한도 도달 전에 압축이 실행됨</td></tr>
<tr><td><strong>합계</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>추정하지 말고 제공업체의 토큰 카운터로 계산하여 각 트레이스에 구성 요소별 수치를 기록하세요. 임계값은 "컨텍스트를 작게 유지"와 같은 모호한 표현이 아니라 "75%에서 압축", "검색된 청크는 최대 12개"와 같이 시행 가능한 규칙으로 작성하세요. 여유 공간은 의도적인 설계입니다. 컨텍스트 부패를 고려할 때, 마지막 30%가 비어 있는 것이 가득 찼을 때 발생하는 문제를 디버깅하는 것보다 비용이 저렴하기 때문입니다. 우리는 아직 측정된 구성 요소별 수치를 공개하지 않았습니다. 직접 기록하고 그 수치를 바탕으로 할당을 조정하세요.</p><h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">벡터 검색은 컨텍스트 엔지니어링에서 어디에 해당하나요?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>벡터 검색은 정확한 키로 조회할 수 없는 모든 항목에 대한 “선택(select)” 단계입니다. 에이전트 시스템에서는 네 가지 위치에 나타나며, 모두 위 예산에서 동적이고 단계별로 결정되는 부분을 담당합니다.</p>
<table>
<thead>
<tr><th>용도</th><th>인덱싱 대상</th><th>일반적으로 필요한 필터</th><th>비고</th></tr>
</thead>
<tbody>
<tr><td>도구 검색</td><td>도구 이름 + 설명</td><td>권한, 위험 수준, 테넌트</td><td>도구가 수십 개를 넘어가면 가장 큰 효과를 볼 수 있습니다</td></tr>
<tr><td>지식 검색</td><td>문서, 티켓, 위키 청크</td><td>제품, 버전, 액세스 수준</td><td>하이브리드 dense + BM25는 정확한 식별자 검색에 유용합니다</td></tr>
<tr><td>메모리 검색</td><td>사실, 결정, 에피소드 요약</td><td>사용자 ID, 시간 범위</td><td><a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">에이전트 메모리 문서</a> 참조</td></tr>
<tr><td>코드 검색</td><td>함수 및 파일 청크</td><td>저장소, 브랜치, 경로</td><td><code translate="no">grep</code>을 보완하며 대체하지는 않습니다</td></tr>
</tbody>
</table>
<p>여기서 원시 속도보다 더 중요한 두 가지 속성이 있습니다. 첫째, <strong>필터링 검색(filtered search)</strong>: 에이전트의 검색은 거의 항상 범위(특정 사용자, 특정 테넌트, 읽기 전용 도구)를 수반하며, <a href="https://milvus.io/docs/filtered-search.md">Milvus의 필터링 검색</a>은 벡터 쿼리의 일부로 스칼라 필터를 적용합니다. 규모가 큰 사용자별 메모리의 경우 <a href="https://milvus.io/docs/use-partition-key.md">파티션 키</a>와 <a href="https://milvus.io/docs/multi_tenancy.md">멀티 테넌시 전략</a>을 통해 각 테넌트의 데이터를 분리할 수 있습니다. 둘째, <strong>하이브리드 검색(hybrid retrieval)</strong>: Milvus는 단일 요청에서 dense 및 sparse(BM25) 검색을 실행하고 <a href="https://milvus.io/docs/multi-vector-search.md">멀티 벡터 하이브리드 검색</a>에 설명된 대로 RRF와 같은 리랭커로 융합할 수 있습니다.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Milvus에서 select 단계를 구축하는 방법<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>선택 단계(select step)는 모든 모델 호출 전에 실행되는 작은 서비스로, 어떤 도구, 문서, 메모리가 컨텍스트 윈도우에 들어갈지 결정하고 위의 토큰 예산을 적용합니다. 아래는 Milvus를 유일한 저장소로 사용하여 이를 구축하는 한 가지 방법입니다. 이는 참조 설계이지, 벤치마크된 시스템이 아닙니다.</p>
<h3 id="Architecture" class="common-anchor-header">아키텍처</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>컨텍스트 어셈블러의 아키텍처: 각 에이전트 단계에서 사용자 메시지와 현재 계획 단계로 쿼리가 구성됩니다. 어셈블러는 정책 필터가 적용된 tool_registry 컬렉션에서 도구를, 하이브리드 검색과 키워드 매칭으로 knowledge_chunks 컬렉션에서 지식을, memory_wiki 및 memory_events 컬렉션에서 메모리를 검색합니다. 예산 단계에서는 각 구성 요소를 토큰 한도 아래로 유지하고, 안정적인 부분을 먼저 정렬하며, 구성 요소별 토큰 수를 기록하면서 조합된 컨텍스트를 모델로 보냅니다.</span>
  </span>

<em>그림 8. Milvus 기반 컨텍스트 어셈블러. 개념도.</em></p>
<p>각 단계에서 어셈블러는 다음을 수행합니다:</p>
<ol>
<li><strong>쿼리를 구축합니다</strong>: 전체 히스토리가 아니라 사용자의 최신 메시지와 에이전트의 현재 계획 단계에서 쿼리를 만듭니다.</li>
<li><strong>도구를 선택합니다</strong>: <code translate="no">tool_registry</code>에서 정책으로 필터링하여 선택합니다.</li>
<li><strong>지식을 선택합니다</strong>: <code translate="no">knowledge_chunks</code>에서 의미와 정확한 식별자로 선택합니다.</li>
<li><strong>메모리를 선택합니다</strong>: <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic의 “Dreaming” 에세이 이후의 에이전트 메모리</a>에서 설명한 두 메모리 컬렉션에서 선택합니다. 방향은 위키에서 검색하고, 세부 사항은 이벤트 로그에서 grep합니다.</li>
<li><strong>예산을 적용합니다</strong>: 각 구성 요소는 한도에 맞게 잘리고, 안정적인 부분이 먼저 배치되어 프리픽스 캐싱이 작동하며, 구성 요소별 토큰 수가 추적과 함께 기록됩니다.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">스키마</h3><p><code translate="no">tool_registry</code>, 호출 가능한 도구당 하나의 행:</p>
<table>
<thead>
<tr><th>필드</th><th>유형</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, 기본 키</td><td>서버와 도구 이름을 합친 값으로, 서버를 다시 등록하면 중복되지 않고 업서트(upsert)됩니다.</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>도구가 속한 MCP 서버 또는 함수 그룹</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, 분석기 및 매칭 활성화</td><td>이름과 설명; BM25 및 키워드 매칭의 입력</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code>의 임베딩</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvus의 <a href="https://milvus.io/docs/full-text-search.md">BM25 함수</a>로 생성됨</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 또는 <code translate="no">write</code>; 주요 정책 필터</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY of VARCHAR</td><td>어떤 에이전트 역할 또는 테넌트가 도구를 볼 수 있는지</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>도구를 삭제하지 않고 비활성화</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>전체 정의가 프롬프트에서 차지하는 토큰 수, 등록 시 한 번 계산</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>모델에 전달되는 전체 도구 정의</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, 문서, 티켓 또는 코드 청크당 하나의 행:</p><table>
<thead>
<tr><th>필드</th><th>타입</th><th>목적</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, 기본 키</td><td>문서 ID와 청크 위치</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>청크의 출처, 인용 및 재수집에 사용</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>범위 필터; 이전 버전은 검색은 가능하지만 기본 결과에서는 제외됩니다.</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>접근 가능한 사용자; 모든 쿼리에서 필터링됩니다.</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 분석기 및 매칭 활성화</td><td>청크; BM25 및 키워드 매칭에 입력</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>벡터</td><td>하이브리드 검색을 위한 임베딩 및 BM25</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHAR 배열</td><td>수집 시 추출된 오류 코드, 티켓 번호 및 심볼 이름, 정확한 조회용</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>수집 시 계산된 청크의 토큰 수</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>최신성, 동점 해소 및 오래된 콘텐츠 확인용</td></tr>
</tbody>
</table>
<p>대부분의 작업은 두 필드가 수행합니다. <strong><code translate="no">token_count</code> 및 <code translate="no">token_cost</code></strong>는 어셈블러가 매 호출마다 후보를 토큰화하는 대신 저장된 숫자를 더해 예산을 채울 수 있게 합니다. <strong>정책 필드</strong>(<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>)는 권한을 <a href="https://milvus.io/docs/filtered-search.md">필터링된 검색</a>으로 변환합니다. <code translate="no">risk == "read"</code>로 필터링하는 진단 단계는 설명이 아무리 유사하더라도 쓰기 도구를 절대 볼 수 없습니다. 많은 테넌트의 경우 테넌트 필드의 <a href="https://milvus.io/docs/use-partition-key.md">파티션 키</a>와 <a href="https://milvus.io/docs/multi_tenancy.md">멀티 테넌시 전략</a>으로 각 테넌트의 데이터를 분리합니다.</p>
<h3 id="Write-path" class="common-anchor-header">쓰기 경로</h3><ul>
<li><strong>도구</strong>는 MCP 서버가 연결되거나 변경될 때 기록됩니다. 어셈블러는 이름과 설명을 포함하고 전체 정의의 토큰 수를 계산한 다음 <code translate="no">tool_id</code> 기준으로 업서트합니다. 등록은 드물게 발생하므로 비용이 저렴합니다.</li>
<li><strong>지식</strong>은 파이프라인을 통해 수집됩니다: 청크, 임베딩, 토큰 수 계산, 삽입. 첫 대량 로드는 벌크 임포트로 더 빠릅니다(<a href="https://milvus.io/docs/integrate_with_spark.md">Spark 커넥터</a>가 Parquet를 작성하고 임포트합니다); 이후 업데이트는 <code translate="no">chunk_id</code> 기준 삽입 또는 업서트입니다.</li>
<li><strong>메모리</strong>는 에이전트가 작업하는 동안 추가 전용 이벤트 로그에 기록되고, 오프라인에서 관리됩니다. 이 설계는 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">메모리 아티클</a>에서 다룹니다.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">읽기 경로: 각 단계에서 발생하는 작업</h3><ol>
<li><strong>도구.</strong> <code translate="no">tool_registry</code>에서 <code translate="no">enabled</code>, <code translate="no">risk</code> 및 역할로 필터링된 <a href="https://milvus.io/docs/multi-vector-search.md">하이브리드 검색</a>(밀집 및 BM25, RRF로 융합)을 실행합니다. 결과를 순서대로 살펴보면서 <code translate="no">token_cost</code>의 합계가 도구 예산(위 예제에서는 4,000 토큰)을 초과하지 않는 한 도구를 추가합니다. 항상 작은 <code translate="no">search_tools</code> 메타 도구를 포함하여, 상위 결과가 빗나갔을 때 에이전트가 더 많은 도구를 요청할 수 있게 합니다.</li>
<li><strong>지식.</strong> 제품, 버전 및 접근 수준으로 필터링된 <code translate="no">knowledge_chunks</code>에서 하이브리드 검색을 실행합니다. 요청에 정확한 식별자(오류 코드, 함수 이름, 티켓 번호)가 포함된 경우 리터럴 조회도 실행하여 해당 식별자가 포함된 청크가 더 높은 점수의 다른 표현 때문에 누락되지 않도록 합니다. 단순 <a href="https://milvus.io/docs/keyword-match.md">키워드 매칭</a>만으로는 충분하지 않습니다: 분석기는 <code translate="no">PAY-1042</code>를 <code translate="no">pay</code>와 <code translate="no">1042</code>로 분할하여 어느 토큰이든 매칭할 수 있습니다. 수집 시 식별자를 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">배열 필드</a>로 추출하여 필터링하거나, NGRAM 인덱스 텍스트에 <a href="https://milvus.io/docs/phrase-match.md">구문 매칭</a> 또는 <code translate="no">LIKE</code> 패턴을 사용합니다. 재순위화한 다음 <code translate="no">token_count</code>의 합계가 지식 예산을 초과하지 않는 한 청크를 추가합니다.</li>
<li><strong>메모리.</strong> 관련 주제에 대해 메모리 위키를 검색한 다음, 해당 페이지가 인용하는 이벤트들 내의 이벤트 로그를 grep하여 메모리 예산 내에서 처리합니다.</li>
<li><strong>조립.</strong> 가장 변경이 적은 지침과 도구 정의를 먼저 배치한 다음, 지식, 메모리, 대화 상태 및 스크래치패드를 배치합니다. 각 구성 요소의 토큰 수를 추적과 함께 로그합니다.</li>
<li><strong>필요시 압축.</strong> 총합이 압축 트리거(예제에서 창의 75%)를 초과하면 먼저 사용된 도구 결과를 지운 다음, 오래된 턴을 요약합니다.</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>4,000-토큰 도구 예산을 채우는 작업 예시: 하이브리드 검색이 읽기 전용 도구의 순위를 매기고, 필터가 쓰기 도구를 제거하며, 어셈블러가 저장된 토큰 비용을 순위 순서대로 더하다가 4,000을 초과하게 만드는 도구 바로 앞에서 멈춰 총 3,850토큰인 6개 도구와 search_tools 메타 도구를 전송합니다.</span>
  </span>

<em>그림 9. 저장된 토큰 비용으로 도구 예산 채우기. 예시 수치.</em></p>
<p>동일한 패턴이 코드 검색에도 적용됩니다. 함수와 파일 청크를 repo, branch, path 필터로 인덱싱하고 심볼 이름에는 키워드 매칭을 사용합니다. 구조화된 코드의 경우 심볼 인덱스와 일반 <code translate="no">grep</code>이 여전히 가장 저렴한 첫 단계이며, 의미 검색은 대규모 또는 익숙하지 않은 저장소에서 가치가 있습니다. <a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code 컨텍스트 관리를 위한 오픈소스 도구</a>에 대한 정리에서는 두 접근 방식을 비교합니다.</p>
<p><strong>도구를 왜 검색해야 할까요?</strong> 도구가 12개 정도라면 모두 보낼 수 있습니다. 이 패턴은 연결된 MCP 서버가 도구 수를 수십 또는 수백 개로 늘릴 때 효과가 있습니다. 위의 혼란스러운 결과는 바로 그러한 상황에서 비롯된 것입니다. 우리는 아직 자체 도구 선택 벤치마크를 실행하지 않았으므로, 위의 RAG-MCP 수치가 효과 크기에 대한 가장 좋은 공개 참고 자료입니다.</p><h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">프로덕션 환경에서의 컨텍스트 엔지니어링 체크리스트<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>모든 모델 호출에 대해 조합된 컨텍스트를 컴포넌트별 토큰 수와 함께 기록하세요.</li>
<li>각 컴포넌트에 예산을 배정하고, 창 크기보다 훨씬 작게 압축하세요.</li>
<li>프리픽스 캐싱이 작동하도록 안정적인 콘텐츠를 먼저 배치하세요.</li>
<li>범위 필터를 적용하여 단계별로 도구, 문서, 메모리를 검색하세요.</li>
<li>소비된 도구 결과를 정리하고, 큰 출력은 창 밖으로 옮긴 뒤 참조를 유지하세요.</li>
<li>노트나 메모리에 쓰기 전에 검증하고 출처를 유지하세요.</li>
<li>노이즈가 많은 탐색은 하위 에이전트로 넘기세요.</li>
<li>프롬프트를 변경하기 전에 실패 유형(부패, 중독, 주의 산만, 혼란, 충돌)을 분류하세요.</li>
</ol>
<p>여러 세션에 걸쳐 실행되는 에이전트는 지속적인 메모리도 필요하며, 이는 컨텍스트 문제인 동시에 스토리지 문제이기도 합니다. <strong><a href="https://cloud.zilliz.com/signup">Zilliz Cloud에서 선택 단계와 에이전트 메모리를 구축하세요 — 무료 티어</a></strong>, 또는 Docker에서 로컬로 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>을 실행하세요.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">컨텍스트 엔지니어링이란 간단히 무엇인가요?</h3><p>컨텍스트 엔지니어링은 AI 모델이 호출될 때마다 무엇을 볼지 선택하는 것입니다. 에이전트의 경우 이는 컨텍스트 창에 들어갈 지침, 도구 정의, 검색된 문서, 메모리, 대화 기록, 메모를 선택하고 그 외의 모든 것은 제외하는 것을 의미합니다. 목표는 다음 단계가 성공할 수 있도록 모델에게 충분한 정보를 제공하면서 관련 없거나 모순되는 토큰으로 모델을 묻어버리지 않는 것입니다.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">컨텍스트 엔지니어링이 프롬프트 엔지니어링을 대체하고 있나요?</h3><p>아니요. 프롬프트 엔지니어링은 컨텍스트 엔지니어링의 일부입니다. 명확하고 잘 구조화된 지침은 여전히 필요하지만, 에이전트 시스템에서 지침은 일반적으로 토큰에서 차지하는 비중이 작습니다. 컨텍스트의 대부분은 도구 정의, 검색된 데이터, 기록이므로 대부분의 품질 문제는 무엇을 선택하고 유지할지에서 발생하며, 이것이 바로 컨텍스트 엔지니어링의 역할입니다.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">컨텍스트 로트(context rot)란 무엇인가요?</h3><p>컨텍스트 부패(Context rot)는 입력 길이가 길어질수록 작업이 단순하더라도 LLM 정확도가 떨어지는 현상입니다. Chroma는 2025년 7월 기술 보고서에서 이 용어를 처음 사용했습니다. 이 보고서는 18개 모델을 테스트했으며 입력이 길어지고 주의를 흩트리는 콘텐츠가 있을수록 성능이 덜 안정적이라는 사실을 발견했습니다. 실용적인 교훈은 큰 컨텍스트 창에 의존하기보다 더 적고 더 관련성 높은 토큰을 보내는 것입니다. 더 깊이 있는 내용은 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AI 에이전트의 근거 유지</a>에서 다룹니다.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">내 에이전트의 컨텍스트는 얼마나 커야 하나요?</h3><p>모델의 최대치가 아니라 예산에 맞춰 크기를 정하세요. 실용적인 출발점은 컴포넌트별(지침, 도구, 검색된 지식, 메모리, 히스토리, 메모, 출력)로 명시적인 토큰 한도를 할당하고, 창의 70~80% 시점에 압축(compaction)을 트리거하여 나머지는 여유 공간으로 남겨 두는 것입니다. 그런 다음 트레이스에서 실제 컴포넌트별 토큰 수를 측정하고 그에 따라 조정하세요.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">벡터 데이터베이스는 컨텍스트 엔지니어링에 어떻게 도움이 되나요?</h3><p>벡터 데이터베이스는 정확한 키로 조회할 수 없는 콘텐츠의 '선택(select)' 단계를 처리합니다. 현재 단계에 필요한 소수의 관련 도구, 문서 청크, 코드 스니펫, 메모리를 사용자, 테넌트 또는 권한별로 필터링하여 검색하므로 해당 항목만 모델에 도달합니다. 이렇게 하면 컨텍스트의 동적 부분이 작게 유지되어 컨텍스트 혼란과 부패를 해결할 수 있습니다.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">긴 작업에는 서브 에이전트를 사용해야 하나요, 아니면 압축을 사용해야 하나요?</h3><p>단일 에이전트의 히스토리가 커지지만 작업이 하나의 단일 스레드로 이어지면 압축을 사용하세요. 일부 세부 정보를 희생하더라도 연속성을 유지합니다. 코드베이스 검색이나 여러 문서 읽기처럼 분리 가능한 부분이 있는 작업에는 서브 에이전트를 사용하세요. 각 서브 에이전트는 깨끗한 창에서 탐색하고 짧은 결과만 반환하기 때문입니다. 많은 프로덕션 에이전트가 두 가지를 모두 사용합니다.</p>
