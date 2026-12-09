---
id: context-engineering-guide.md
title: 'AI 에이전트를 위한 컨텍스트 엔지니어링: 실용 가이드'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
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
  컨텍스트 엔지니어링 설명: 프롬프트 엔지니어링과 어떻게 다른지, 에이전트 컨텍스트가 실패하는 이유, 토큰 예산, 그리고 Milvus에서
  select 단계를 구축하는 방법.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>컨텍스트 엔지니어링은 각 호출에서 LLM이 보는 토큰을 결정하는 작업입니다: 지침, 도구 정의, 검색된 지식, 메모리, 대화 상태, 그리고 메모 등이 포함됩니다. 프롬프트 엔지니어링은 하나의 지침에 대한 문구를 조정하는 반면, 컨텍스트 엔지니어링은 고정된 토큰 예산 안에서 그 주변의 모든 것을 단계별로 조립하고 다듬고 새로 고치는 시스템을 구축합니다.</strong></p>
<p><em>최종 업데이트: 2026년 11월</em></p>
<p>50단계로 실행되는 에이전트는 각각 다른 컨텍스트로 50번의 모델 호출을 수행합니다. 많은 에이전트 실패는 “모델이 충분히 똑똑하지 않다”가 아니라 “모델에게 잘못된 것이 보여졌다”에서 비롯됩니다. 예를 들어 필요 없는 40개의 도구 스키마, 3단계에서 발생한 오래된 오류, 또는 가장 중요했던 제약 조건 하나를 누락한 요약 같은 것들입니다. 이 가이드는 에이전트 컨텍스트에 무엇이 들어가는지, 어떻게 실패하는지, 그 해결책, 실제 토큰 예산, 그리고 Milvus에서 선택 단계를 구축하는 방법(스키마, 쓰기 경로, 단계별 읽기 경로)을 다룹니다.</p>
<p><strong>핵심 요점</strong></p>
<ul>
<li>컨텍스트 엔지니어링은 <em>모델이 무엇을 보는지</em>를 결정하고, 프롬프트 엔지니어링은 <em>하나의 지침이 어떻게 표현되는지</em>를 결정합니다. 전자가 후자를 포함합니다.</li>
<li>긴 컨텍스트는 공짜가 아닙니다. Chroma는 18개 모델에서 입력이 길어질수록 단순한 작업에서도 정확도가 떨어지는 것을 측정했습니다 (<a href="https://www.trychroma.com/research/context-rot">Chroma, 2025년 7월</a>).</li>
<li>나쁜 컨텍스트는 이름 붙은 방식으로 실패합니다: 부패, 오염, 주의 분산, 혼동, 충돌. 각각 다른 해결책이 있습니다.</li>
<li>대부분의 기법은 네 가지 동작으로 귀결됩니다: 컨텍스트를 기록하거나, 다시 선택해 가져오거나, 압축하거나, 별도의 창에 격리하는 것입니다.</li>
<li>모든 구성 요소에 토큰 예산을 부여하고 여유를 남기세요. 검색(도구, 문서, 메모리, 코드)은 동적 부분을 작게 유지하는 방법입니다.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">컨텍스트 엔지니어링이란 무엇인가?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>컨텍스트 엔지니어링은 추론 시점에 LLM이 받는 전체 토큰 집합을 선별하여 다음 단계가 성공할 가능성을 높이는 관행입니다. Anthropic은 이를 추론 중 “최적의 토큰 집합을 선별하고 유지하는 전략”이라고 설명합니다 (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 2025년 9월 29일</a>).</p>
<p>이 용어는 2025년 6월에 확산되었습니다. Shopify CEO Tobi Lütke는 프롬프트 엔지니어링보다 “컨텍스트 엔지니어링”을 선호한다고 <a href="https://x.com/tobi/status/1935533422589399127">썼는데</a>, 그 이유는 이 용어가 핵심 기술을 더 잘 설명하기 때문입니다: 즉, 모델에게 과제를 합리적으로 해결 가능하게 만드는 데 필요한 모든 것을 제공하는 것입니다. Andrej Karpathy는 <a href="https://x.com/karpathy/status/1937902205765607626">일주일 뒤 동의하면서</a>, 산업용 LLM 앱을 다음 단계에 필요한 정확한 정보로 컨텍스트 창을 채우는 방식이라고 설명했습니다.</p>
<p>이것은 챗봇보다 에이전트에게 더 중요합니다. 루프 때문입니다: 에이전트는 모든 도구 호출에서 컨텍스트를 조립하고, 모든 도구 결과는 다음 호출의 입력이 됩니다. 한 번 들여온 것은 계속 누적됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>비교: 프롬프트 엔지니어링은 단일 호출(지침, 모델, 답변)을 조정하는 반면, 컨텍스트 엔지니어링은 에이전트 루프의 매 단계마다 컨텍스트를 재구축하며, 지침은 고정되고 도구, 지식, 메모리는 각 단계에서 다시 선택되고, 각 도구 결과는 다음 단계의 상태에 추가됩니다.</span>
  </span>

<em>그림 1. 하나의 프롬프트 대 매 단계마다 재구축되는 컨텍스트. 개념도.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">컨텍스트 엔지니어링과 프롬프트 엔지니어링: 차이점은 무엇인가?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>프롬프트 엔지니어링은 지침 텍스트를 최적화합니다. 컨텍스트 엔지니어링은 전체 입력과 이를 생성하는 시스템을 최적화합니다. 컨텍스트 엔지니어링 시스템 내에서도 좋은 프롬프트를 작성할 수 있습니다. 단지 프롬프트가 담을 수 없는 정보를 프롬프트가 전달할 것이라는 기대를 멈추는 것뿐입니다.</p>
<table>
<thead>
<tr><th></th><th>프롬프트 엔지니어링</th><th>컨텍스트 엔지니어링</th></tr>
</thead>
<tbody>
<tr><td>핵심 질문</td><td>어떻게 표현할까?</td><td>이 단계에서 모델이 무엇을 봐야 할까?</td></tr>
<tr><td>작업 단위</td><td>하나의 프롬프트 또는 템플릿</td><td>멀티스텝 실행의 모든 모델 호출</td></tr>
<tr><td>주요 입력</td><td>지침, 예시, 출력 형식</td><td>지침 + 도구 + 검색된 데이터 + 메모리 + 이력 + 메모</td></tr>
<tr><td>일반적인 실패</td><td>모호하거나 불충분하게 지정된 지침</td><td>누락된 사실, 관련 없는 토큰, 오래되었거나 모순된 상태</td></tr>
<tr><td>사용하는 도구</td><td>프롬프트 템플릿, 퓨샷 예시, 평가</td><td>검색, 벡터 검색, 요약기, 메모리 저장소, 하위 에이전트, 토큰 카운터, 트레이스</td></tr>
<tr><td>디버깅 방법</td><td>프롬프트를 다시 작성하고 재실행</td><td>트레이스에서 조립된 컨텍스트를 검사한 후, 이를 구축한 파이프라인을 수정</td></tr>
</tbody>
</table>
<p>경험칙: 하나의 프롬프트에 붙여넣을 수 있는 정보로 과제를 해결할 수 있다면 프롬프트 엔지니어링으로 충분합니다. 에이전트가 외부 지식, 턴 간 연속성, 또는 여유 있게 담기 어려운 많은 도구를 필요로 하게 되면, 병목은 컨텍스트로 옮겨갑니다.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">에이전트의 컨텍스트 창에는 무엇이 들어갈까?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>에이전트의 컨텍스트 창은 여섯 부분으로 구성되며, 답변을 위한 공간이 추가로 확보됩니다. 일부는 정적이며 거의 변하지 않지만, 나머지는 코드가 매 단계마다 조립합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>에이전트 컨텍스트 창의 다이어그램: 프롬프트 파일, 도구 레지스트리, 지식 인덱스, 메모리 저장소, 세션 로그, 메모 저장소가 창 안의 여섯 개의 쌓인 블록(지침, 도구 정의, 검색된 지식, 메모리, 대화 상태, 스크래치패드)을 공급하며, 하단에는 출력 공간이 확보되어 있습니다.</span>
  </span>

<em>그림 2. 에이전트 컨텍스트의 여섯 부분과 각 부분의 출처. 청록색 부분은 일반적으로 벡터 인덱스가 제공합니다.</em></p>
<ol>
<li><strong>지침.</strong> 시스템 프롬프트, 역할, 규칙, 출력 형식, 그리고 <code translate="no">AGENTS.md</code> 또는 <code translate="no">CLAUDE.md</code> 같은 프로젝트 파일. 세션 내내 안정적이므로 맨 앞에 배치하세요: 프롬프트 캐싱을 지원하는 제공자는 변경되지 않은 접두사를 재사용합니다.</li>
<li><strong>도구 정의.</strong> 호출 가능한 각 도구의 이름, 설명, JSON 스키마. 이 부분은 과소평가하기 쉽습니다: MCP 서버 몇 개만 연결해도 모든 호출에서 수십 개의 스키마를 실어 보낼 수 있습니다.</li>
<li><strong>검색된 지식.</strong> 이 단계를 위해 가져온 문서, 티켓, 코드 조각, 데이터베이스 행.</li>
<li><strong>메모리.</strong> 세션보다 오래 지속되는 사실과 선호도: 사용자가 지난주에 결정한 것, 이미 실패한 접근 방식 등. 저장 측면은 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic의 “드리밍” 에세이 이후의 에이전트 메모리</a>에서 다룹니다.</li>
<li><strong>대화 상태.</strong> 사용자 턴, 에이전트 자신의 메시지, 도구 호출, 도구 결과. 매 턴마다 커지는 부분입니다.</li>
<li><strong>스크래치패드.</strong> 에이전트의 계획, 할 일 목록, 작업 메모. 기록에 흩어 놓는 대신, 에이전트가 다시 쓸 수 있는 하나의 레코드로 유지하는 것이 이상적입니다.</li>
</ol>
<p>나머지 공간은 추론 토큰을 포함한 모델의 출력을 위한 것입니다. 컨텍스트 창을 100% 가득 채우도록 계획하지 마세요.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">긴 컨텍스트는 왜 실패할까?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>긴 컨텍스트가 실패하는 이유는 모델이 모든 토큰을 동등하게 사용하지 않고, 나쁜 토큰은 한 번 창에 들어오면 이후 단계에 계속 영향을 미치기 때문입니다. 이름 붙은 다섯 가지 실패 모드가 대부분의 문제를 설명합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>컨텍스트 실패 모드를 설명하는 다섯 개의 카드: 컨텍스트 부패(입력이 커질수록 정확도 하락), 오염, 주의 분산, 혼동, 충돌. 각각 예시와 해결책이 함께 있습니다.</span>
  </span>

<em>그림 3. 컨텍스트 부패는 길이의 전반적인 영향이며, 나머지 네 가지는 어떤 종류의 나쁜 토큰이 들어왔는지 설명합니다.</em></p>
<p><strong>컨텍스트 부패.</strong> 이 용어는 Chroma의 기술 보고서 <a href="https://www.trychroma.com/research/context-rot"><em>컨텍스트 부패: 입력 토큰 증가가 LLM 성능에 미치는 영향</em></a> (Hong, Troynikov, Huber; 2025년 7월 14일)에서 나왔습니다. 18개 모델을 대상으로 한 실험에서 입력 길이가 증가할수록 단순한 검색 작업에서도 성능의 신뢰성이 떨어졌습니다. 방해 요소는 이를 더 악화시켰고, LongMemEval에서 모든 모델은 약 300토큰의 집중된 프롬프트에서 약 113k 토큰의 전체 프롬프트보다 높은 점수를 받았습니다. 더 오래된 연구 결과도 같은 방향을 가리킵니다: 모델은 긴 입력의 시작과 끝에 있는 정보를 중간보다 더 잘 검색합니다 (<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>). 부패가 발생하는 이유와 이에 대응하는 검색 전략을 더 자세히 알아보려면 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AI 에이전트의 근거 유지: 컨텍스트 부패를 방지하는 컨텍스트 엔지니어링 전략</a>을 참조하세요.</p>
<p>나머지 네 가지 이름은 Drew Breunig의 글 <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>긴 컨텍스트가 실패하는 방식</em></a> (2025년 6월 22일)에서 나왔으며, 해당 글은 DeepMind Gemini 2.5 보고서가 중독(poisoning)을 지적한 데 공을 돌립니다.</p>
<ul>
<li><strong>컨텍스트 오염.</strong> 환각 또는 잘못된 사실이 컨텍스트에 들어와 계속해서 참조됩니다. Gemini 2.5 Pokemon 에이전트는 게임 상태에 대한 잘못된 정보가 메모에 들어간 후 불가능한 목표를 추구했습니다.</li>
<li><strong>컨텍스트 주의 분산.</strong> 히스토리가 너무 길어져 모델이 훈련 대신 히스토리에 의존하며 과거 행동을 반복합니다. Breunig는 약 100k 토큰을 넘긴 Gemini 에이전트(일화적)와 Llama 3.1 405b의 정확도가 약 32k 토큰에서 떨어지기 시작한 Databricks 연구를 인용합니다.</li>
<li><strong>컨텍스트 혼동.</strong> 불필요한 콘텐츠, 흔히 너무 많은 도구는 답변 품질을 떨어뜨립니다. 그가 인용한 한 연구에서 양자화된 Llama 3.1 8b는 46개의 도구가 있을 때 작업에 실패했지만, 19개일 때는 성공했습니다.</li>
<li><strong>컨텍스트 충돌.</strong> 컨텍스트의 일부가 서로 모순되는 경우로, 일반적으로 초기의 잘못된 시도와 이후의 올바른 정보가 함께 있는 경우입니다. Microsoft와 Salesforce 연구자들이 벤치마크 프롬프트를 여러 턴으로 나누었을 때 성능은 평균 39% 하락했습니다 (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>이것들을 디버깅 어휘로 취급하세요: 트레이스를 열고, 실패한 단계의 정확한 컨텍스트를 읽고, 다섯 가지 중 어떤 것인지 이름을 붙이세요.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">효과적인 컨텍스트 엔지니어링 기법<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>거의 모든 기법은 네 가지 중 하나를 수행합니다: 컨텍스트를 창 밖으로 기록(write)하거나, 다시 선택(select)하거나, 압축(compress)하거나, 별도의 창에 격리(isolate)하는 것입니다. 이 분류는 LangChain의 <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>에이전트를 위한 컨텍스트 엔지니어링(Context Engineering for Agents)</em></a>(2025년 7월 2일)에서 비롯되었습니다. Anthropic의 가이드에서는 동일한 기법들을 압축(compaction), 메모 작성, 하위 에이전트, 적시 검색(just-in-time retrieval)으로 설명합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>네 개의 열로 구성된 기법 지도: 쓰기(구조화된 메모, 메모리 쓰기, 오프로드된 도구 출력, 규칙 파일), 선택(적시 로딩, 지식, 도구, 메모리 및 코드 검색), 압축(컴팩션, 도구 결과 정리, 트리밍, 출력 필터), 격리(하위 에이전트, 샌드박스, 상태 필드, 테넌트별 범위 지정), 각 기법이 해결하는 실패 모드 포함.</span>
  </span>

<em>그림 4. 컨텍스트 창에 미치는 영향에 따라 분류된 기법. 청록색 항목은 벡터 데이터베이스 워크로드입니다.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">검색 및 적시 로딩(select)</h3><p>파일 경로, ID 또는 검색 쿼리와 같은 가벼운 참조를 컨텍스트에 유지하고 에이전트가 필요할 때만 콘텐츠를 로드합니다. 코딩 에이전트는 <code translate="no">grep</code>과 파일 읽기로 이를 수행합니다. 정확한 이름으로 주소를 지정할 수 없는 모든 것(검색어를 사용하지 않고 '속도 제한(rate limiting)'을 논의하는 설계 문서, 3주 전의 기억, 200개 중 올바른 도구)에는 시맨틱 검색이 필요합니다: 쿼리를 임베딩하고, 인덱스를 검색하고, 상위 몇 개의 결과를 컨텍스트에 넣습니다. 밀집 벡터와 <a href="https://milvus.io/docs/full-text-search.md">BM25 전체 텍스트 검색</a>을 결합한 하이브리드 검색은 의역과 정확한 식별자를 모두 포착합니다.</p>
<p>검색은 혼동(confusion)의 주요 해결책이기도 합니다. 더 많은 청크보다 더 적고 더 관련성 높은 청크가 낫습니다.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">압축 및 요약(compress)</h3><p>히스토리가 임계값에 도달하면 이를 요약하고 요약본부터 계속 진행합니다. Anthropic은 가장 가벼운 형태부터 시작할 것을 권장합니다: 에이전트가 이미 처리한 오래된 도구 결과를 정리하는 것입니다. 압축은 손실이 있으며, 잘못된 요약은 이후의 모든 단계를 오염시킬 수 있으므로 최근 턴은 그대로 유지하고, 결정 사항과 미해결 질문을 명시적으로 보존하며, 다른 것을 테스트하는 것과 같은 방식으로 요약 프롬프트를 트레이스에 대해 테스트해야 합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>압축 전후: 75% 트리거 시점에 창에는 지침, 지식, 길고 그대로 유지된 이전 턴, 이미 사용된 도구 결과가 들어 있습니다. 소비된 도구 결과를 정리하고 이전 턴을 요약한 후에는 결정 사항과 미해결 질문에 대한 간단한 요약, 정리된 결과에 대한 참조, 최근 턴(그대로), 여유 공간이 들어 있습니다.</span>
  </span>

<em>그림 5. 압축, 가장 가벼운 단계부터. 높이는 예시입니다.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">하위 에이전트와 격리(isolate)</h3><p>자체적으로 깨끗한 창을 가진 하위 에이전트에게 집중된 작업을 넘기고 압축된 결과만 반환하도록 합니다. Anthropic에 따르면 수만 개의 토큰으로 탐색하는 하위 에이전트는 일반적으로 리드 에이전트에게 1,000~2,000개의 토큰을 반환합니다. 격리는 충돌(clash)에 대한 가장 강력한 해결책입니다: 실패한 시도는 하위 에이전트의 창에 남아 메인 창에 도달하지 않습니다. 비용은 총 토큰이 더 많아지고 핸드오프 시 세부 정보가 손실될 위험이 있다는 것입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>리드 에이전트가 세 개의 하위 에이전트(코드베이스 검색, 설계 문서 읽기, 실패 재현)에게 집중된 작업을 보냅니다. 각 하위 에이전트는 자체 창에서 수만 개의 토큰으로 탐색하고 1,000~2,000개 토큰의 결과를 반환하므로 막다른 길이 리드 창에 도달하지 않습니다.</span>
  </span>

<em>그림 6. 하위 에이전트를 통한 격리.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">검색을 통한 도구 선택(select)</h3><p>모든 호출에서 모든 도구 스키마를 보내는 대신 도구 설명을 인덱싱하고 현재 요청과 일치하는 몇 개만 검색합니다. RAG-MCP 논문에 따르면 전체 도구 목록이 프롬프트에 있을 때 도구 선택 정확도가 13.62% 기준선 대비 43.13%였으며, 프롬프트 토큰은 절반 이상 줄였습니다(<a href="https://arxiv.org/abs/2505.03275">Gan과 Sun, 2025년 5월</a>). 의미적 일치를 권한, 테넌트, 위험 수준과 같은 하드 필터와 결합하세요. 아래 설계에서 그 방법을 보여줍니다.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">구조화된 메모(write)</h3><p>에이전트가 계획과 작업 메모를 창 밖에 유지하고 필요할 때 다시 읽도록 합니다. 메모는 압축에서도 살아남으며, 스크래치패드는 계속 늘어나는 기록 대신 에이전트가 다시 쓰는 작은 레코드가 됩니다. 세션을 넘어 지속되어야 하는 메모리의 경우, 출처(누가, 언제, 어떤 출처에서)와 함께 내구성 있는 사실을 스토어에 기록하여 잘못된 메모를 찾아 제거할 수 있습니다. 저희 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">에이전트 메모리 기사</a>는 이를 위한 Milvus 설계를 보여줍니다: 추가 전용(append-only) 이벤트 로그와 오프라인에서 재구축되는 큐레이션된 위키입니다.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">실패 모드에 기법 매칭하기</h3><table>
<thead>
<tr><th>트레이스에서 나타나는 증상</th><th>가능한 실패 모드</th><th>먼저 시도할 것</th></tr>
</thead>
<tbody>
<tr><td>잘못된 도구가 선택되거나 유사한 이름에서 도구가 환각됨</td><td>혼동(Confusion)</td><td>상위 k개 도구를 검색하고 도구 설명을 강화하세요</td></tr>
<tr><td>에이전트가 이미 시도한 동작을 반복함</td><td>주의 분산(Distraction)</td><td>소비된 도구 결과를 정리하고 더 일찍 압축하세요</td></tr>
<tr><td>에이전트가 자신의 이전 실수에서 비롯된 '사실'을 인용함</td><td>오염(Poisoning)</td><td>메모나 메모리에 쓰기 전에 검증하고 깨끗한 요약에서 다시 시작하세요</td></tr>
<tr><td>최종 답변이 초기의 잘못된 추측과 이후의 증거를 혼합함</td><td>충돌(Clash)</td><td>실패한 시도를 정리하고 탐색을 하위 에이전트로 넘기세요</td></tr>
<tr><td>특정한 단일 문제 없이 세션이 길어질수록 품질이 저하됨</td><td>부패(Rot)</td><td>압축 임계값을 낮추고 더 적고 더 나은 청크를 검색하세요</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">컨텍스트 창에서 토큰 예산을 책정하는 방법<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>각 구성 요소에 명시적인 토큰 예산을 할당하고, 모든 호출에서 이를 기준으로 측정하며, 출력과 스파이크를 위한 여유 공간을 확보하세요. 예산이 없으면 증가하는 부분(도구 결과와 히스토리)이 중요한 부분(지침과 검색된 증거)을 조용히 밀어냅니다.</p>
<p>다음은 128K 토큰 창에 대한 실제 예시입니다. 할당은 측정된 최적값이 아니라 자체 트레이스에 맞게 조정하기 위한 출발점입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>128K 토큰 창의 축척에 맞는 누적 막대 그래프: 지침 2K, 도구 정의 4K, 검색된 지식 24K, 메모리 3K, 대화 상태 16K, 스크래치패드 3K, 현재 도구 결과 20K, 출력 예비 16K, 여유 공간 40K, 압축 트리거는 96K.</span>
  </span>

<em>그림 7. 축척에 맞게 그린 예시 토큰 예산. 압축은 창의 75%에서 트리거됩니다.</em></p>
<table>
<thead>
<tr><th>구성 요소</th><th style="text-align:right">예산(토큰)</th><th style="text-align:right">비율</th><th>예산을 유지하는 방법</th></tr>
</thead>
<tbody>
<tr><td>지침</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>간결한 시스템 프롬프트; 세부 사항은 요청 시 로드되는 파일에 보관</td></tr>
<tr><td>도구 정의</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>연결된 모든 도구가 아닌 상위 k개 검색 도구</td></tr>
<tr><td>검색된 지식</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>하이브리드 검색, 리랭크된 8-12개 청크</td></tr>
<tr><td>메모리</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>사용자와 최신성 기준으로 필터링, 중복 제거됨</td></tr>
<tr><td>대화 상태</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>롤링 요약과 최근 몇 턴을 그대로 유지</td></tr>
<tr><td>스크래치패드 / 계획</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>에이전트가 다시 쓰는 하나의 메모 레코드</td></tr>
<tr><td>현재 도구 결과</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>대용량 출력은 잘라내고 사용 후 정리</td></tr>
<tr><td>출력 예비</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>추론을 포함한 <code translate="no">max_tokens</code></td></tr>
<tr><td>여유 공간</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>스파이크를 흡수하고 한도 전에 압축 실행</td></tr>
<tr><td><strong>합계</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>추정하지 말고 제공업체의 토큰 카운터로 계산하고 각 트레이스와 함께 구성 요소별 수치를 기록하세요. 임계값은 '컨텍스트를 작게 유지'처럼 모호한 표현이 아니라 시행 가능한 규칙('75%에서 압축', '검색된 청크 최대 12개')으로 작성하세요. 여유 공간은 의도적인 선택입니다. 컨텍스트 부패를 고려할 때, 마지막 30%를 비워 두는 것이 가득 찼을 때의 디버깅 비용보다 저렴합니다. 아직 측정된 구성 요소별 수치를 공개하지 않았으므로 직접 기록하고 그에 따라 할당을 조정하세요.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">벡터 검색은 컨텍스트 엔지니어링에서 어떤 역할을 하는가?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>벡터 검색은 정확한 키로 찾을 수 없는 모든 것에 대한 '선택(select)' 단계입니다. 에이전트 시스템에서는 네 가지 위치에 나타나며, 모두 위 예산의 동적이고 단계별 부분을 담당합니다.</p>
<table>
<thead>
<tr><th>용도</th><th>인덱싱 대상</th><th>일반적으로 필요한 필터</th><th>참고 사항</th></tr>
</thead>
<tbody>
<tr><td>도구 검색</td><td>도구 이름 + 설명</td><td>권한, 위험 수준, 테넌트</td><td>도구가 수십 개를 넘어서면 가장 큰 효과</td></tr>
<tr><td>지식 검색</td><td>문서, 티켓, 위키 청크</td><td>제품, 버전, 접근 수준</td><td>하이브리드 밀집 + BM25가 정확한 식별자에 유용</td></tr>
<tr><td>메모리 검색</td><td>사실, 결정 사항, 에피소드 요약</td><td>사용자 ID, 시간 범위</td><td><a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">에이전트 메모리 기사</a> 참조</td></tr>
<tr><td>코드 검색</td><td>함수 및 파일 청크</td><td>저장소, 브랜치, 경로</td><td><code translate="no">grep</code>을 보완하지만 대체하지는 않음</td></tr>
</tbody>
</table>
<p>여기서 두 가지 속성이 원시 속도보다 더 중요합니다. 첫째, <strong>필터링된 검색(filtered search)</strong>: 에이전트를 위한 검색은 거의 항상 범위(이 사용자, 이 테넌트, 읽기 전용 도구)를 수반하며, <a href="https://milvus.io/docs/filtered-search.md">Milvus의 필터링된 검색</a>은 벡터 쿼리의 일부로 스칼라 필터를 적용합니다. 대규모 사용자별 메모리의 경우 <a href="https://milvus.io/docs/use-partition-key.md">파티션 키</a>와 <a href="https://milvus.io/docs/multi_tenancy.md">멀티 테넌시 전략</a>이 각 테넌트의 데이터를 분리합니다. 둘째, <strong>하이브리드 검색(hybrid retrieval)</strong>: Milvus는 하나의 요청에서 밀집 및 희소(BM25) 검색을 실행하고 <a href="https://milvus.io/docs/multi-vector-search.md">다중 벡터 하이브리드 검색</a>에 설명된 대로 RRF와 같은 리랭커로 융합할 수 있습니다.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Milvus에서 select 단계를 구축하는 방법<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>select 단계는 모든 모델 호출 전에 실행되는 작은 서비스입니다. 어떤 도구와 문서, 메모리가 컨텍스트 창에 들어갈지 결정하고 위에서 설명한 토큰 예산을 적용합니다. 아래는 Milvus를 유일한 저장소로 사용하여 이를 구축하는 한 가지 방법입니다. 이는 벤치마크된 시스템이 아닌 참조 설계입니다.</p>
<h3 id="Architecture" class="common-anchor-header">아키텍처</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="컨텍스트 어셈블러의 아키텍처: 각 에이전트 단계에서 사용자 메시지와 현재 계획 단계로 쿼리를 구성합니다. 어셈블러는 정책 필터를 적용해 tool_registry 컬렉션에서 도구를 검색하고, 하이브리드 검색과 키워드 매칭을 통해 knowledge_chunks 컬렉션에서 지식을 검색하며, memory_wiki와 memory_events 컬렉션에서 메모리를 검색합니다. 예산 단계에서는 각 구성 요소를 토큰 한도 내로 유지하고 변경이 적은 부분을 먼저 배치한 후, 구성된 컨텍스트를 모델로 전송하면서 구성 요소별 토큰 수를 로깅합니다." class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>컨텍스트 어셈블러의 아키텍처: 각 에이전트 단계에서 사용자 메시지와 현재 계획 단계로 쿼리를 구성합니다. 어셈블러는 정책 필터를 적용해 tool_registry 컬렉션에서 도구를 검색하고, 하이브리드 검색과 키워드 매칭을 통해 knowledge_chunks 컬렉션에서 지식을 검색하며, memory_wiki와 memory_events 컬렉션에서 메모리를 검색합니다. 예산 단계에서는 각 구성 요소를 토큰 한도 내로 유지하고 변경이 적은 부분을 먼저 배치한 후, 구성된 컨텍스트를 모델로 전송하면서 구성 요소별 토큰 수를 로깅합니다.</span>
  </span>

<em>그림 8. Milvus의 컨텍스트 어셈블러. 개념도.</em></p>
<p>각 단계에서 어셈블러는 다음을 수행합니다:</p>
<ol>
<li><strong>쿼리를 구성합니다</strong> — 전체 히스토리가 아닌 사용자의 최신 메시지와 에이전트의 현재 계획 단계로 쿼리를 만듭니다.</li>
<li><strong>도구를 선택합니다</strong> — 정책으로 필터링된 <code translate="no">tool_registry</code>에서 도구를 선택합니다.</li>
<li><strong>지식을 선택합니다</strong> — 의미와 정확한 식별자를 기준으로 <code translate="no">knowledge_chunks</code>에서 지식을 선택합니다.</li>
<li><strong>메모리를 선택합니다</strong> — <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic의 "Dreaming" 에세이 이후의 에이전트 메모리</a>에서 설명한 두 메모리 컬렉션에서 메모리를 선택합니다. 방향은 위키에서 검색하고 세부 사항은 이벤트 로그에서 grep합니다.</li>
<li><strong>예산을 적용합니다</strong> — 각 구성 요소는 한도에 맞게 잘리며, 변경이 적은 부분이 먼저 배치되어 프리픽스 캐싱(prefix caching)이 작동하고, 구성 요소별 토큰 수가 트레이스와 함께 로깅됩니다.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">스키마</h3><p><code translate="no">tool_registry</code>, 호출 가능한 도구당 한 행:</p>
<table>
<thead>
<tr><th>필드</th><th>유형</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, 기본 키</td><td>서버와 도구 이름을 합친 값으로, 서버를 다시 등록하면 중복되지 않고 업서트(upsert)됩니다.</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>도구가 속한 MCP 서버 또는 함수 그룹</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, 분석기 및 매칭 활성화</td><td>이름과 설명; BM25 및 키워드 매칭의 입력값</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code>의 임베딩</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvus의 <a href="https://milvus.io/docs/full-text-search.md">BM25 함수</a>로 생성됨</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> 또는 <code translate="no">write</code>; 주요 정책 필터</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>VARCHAR 배열(ARRAY)</td><td>도구를 볼 수 있는 에이전트 역할 또는 테넌트</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>도구를 삭제하지 않고 비활성화</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>등록 시 한 번 계산되는, 프롬프트에서 전체 정의가 차지하는 토큰 수</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>모델에 전달되는 전체 도구 정의</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, 문서, 티켓 또는 코드 청크당 한 행:</p>
<table>
<thead>
<tr><th>필드</th><th>유형</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, 기본 키</td><td>문서 ID와 청크 위치</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>청크의 출처, 인용 및 재수집에 사용</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>범위 필터; 이전 버전은 검색 가능하지만 기본 결과에서는 제외됨</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>볼 수 있는 대상; 모든 쿼리에서 필터링됨</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 분석기 및 매칭 활성화</td><td>청크 내용; BM25 및 키워드 매칭의 입력값</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>벡터</td><td>하이브리드 검색을 위한 임베딩과 BM25</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHAR 배열(ARRAY)</td><td>정확한 조회를 위해 수집 시 추출된 오류 코드, 티켓 번호, 심볼 이름</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>수집 시 계산된 청크의 토큰 비용</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>최신성, 동점 해소 및 오래된 콘텐츠 확인용</td></tr>
</tbody>
</table>
<p>두 필드가 대부분의 작업을 수행합니다. <strong><code translate="no">token_count</code>와 <code translate="no">token_cost</code></strong>를 사용하면 어셈블러가 매 호출마다 후보를 토큰화하는 대신 저장된 숫자를 더해 예산을 채울 수 있습니다. <strong>정책 필드</strong>(<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>)는 권한을 <a href="https://milvus.io/docs/filtered-search.md">필터링 검색</a>으로 전환합니다. <code translate="no">risk == "read"</code>로 필터링하는 진단 단계는 설명이 아무리 유사하더라도 쓰기 도구를 볼 수 없습니다. 여러 테넌트를 운영하는 경우 테넌트 필드의 <a href="https://milvus.io/docs/use-partition-key.md">파티션 키</a>와 <a href="https://milvus.io/docs/multi_tenancy.md">멀티테넌시 전략</a>을 통해 각 테넌트의 데이터를 분리할 수 있습니다.</p>
<h3 id="Write-path" class="common-anchor-header">쓰기 경로</h3><ul>
<li><strong>도구</strong>는 MCP 서버가 연결되거나 변경될 때 기록됩니다. 어셈블러는 이름과 설명을 임베딩하고 전체 정의의 토큰 수를 계산한 후 <code translate="no">tool_id</code>로 업서트합니다. 등록은 드물게 발생하므로 비용이 저렴합니다.</li>
<li><strong>지식</strong>은 파이프라인을 통해 수집됩니다: 청크 분할, 임베딩, 토큰 수 계산, 삽입. 대규모 초기 로드는 벌크 임포트가 더 빠릅니다(<a href="https://milvus.io/docs/integrate_with_spark.md">Spark 커넥터</a>가 Parquet를 작성하고 임포트). 이후 업데이트는 <code translate="no">chunk_id</code> 기준 삽입 또는 업서트입니다.</li>
<li><strong>메모리</strong>는 에이전트가 작업하면서 추가 전용 이벤트 로그에 기록되고 오프라인에서 관리됩니다. 이 설계에 대한 자세한 내용은 <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">메모리 아티클</a>에서 다룹니다.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">읽기 경로: 매 단계에서 일어나는 일</h3><ol>
<li><strong>도구.</strong> <code translate="no">enabled</code>, <code translate="no">risk</code>, 역할로 필터링된 <code translate="no">tool_registry</code>에서 <a href="https://milvus.io/docs/multi-vector-search.md">하이브리드 검색</a>(밀집 벡터 + BM25, RRF로 융합)을 실행합니다. 결과를 순서대로 살펴보며 <code translate="no">token_cost</code> 합계가 도구 예산(위 예시에서 4,000토큰)을 초과하지 않는 한도 내에서 도구를 추가합니다. 항상 작은 <code translate="no">search_tools</code> 메타 도구 하나를 포함하여, 상위 결과가 부족할 때 에이전트가 더 많은 도구를 요청할 수 있게 합니다.</li>
<li><strong>지식.</strong> 제품, 버전, 액세스 수준으로 필터링된 <code translate="no">knowledge_chunks</code>에서 하이브리드 검색을 실행합니다. 요청에 정확한 식별자(오류 코드, 함수 이름, 티켓 번호)가 포함된 경우 리터럴 조회도 함께 실행하여, 점수가 더 높은 의역 때문에 해당 식별자가 포함된 청크가 유실되지 않도록 합니다. 일반 <a href="https://milvus.io/docs/keyword-match.md">키워드 매칭</a>만으로는 충분하지 않습니다. 분석기가 <code translate="no">PAY-1042</code>를 <code translate="no">pay</code>와 <code translate="no">1042</code>로 분할하여 두 토큰 중 하나에 매칭될 수 있기 때문입니다. 수집 시 식별자를 <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">배열 필드</a>로 추출하여 필터링하거나, <a href="https://milvus.io/docs/phrase-match.md">구문 매칭</a> 또는 NGRAM 인덱스 텍스트의 <code translate="no">LIKE</code> 패턴을 사용하세요. 재랭킹 후 <code translate="no">token_count</code> 합계가 지식 예산을 초과하지 않는 한도 내에서 청크를 추가합니다.</li>
<li><strong>메모리.</strong> 관련 주제에 대해 메모리 위키를 검색한 다음, 해당 페이지가 인용한 이벤트 내에서 이벤트 로그를 grep하여 메모리 예산 내에서 처리합니다.</li>
<li><strong>조립.</strong> 변경이 가장 적은 지침과 도구 정의를 먼저 배치한 다음, 지식, 메모리, 대화 상태, 스크래치패드 순으로 배치합니다. 각 구성 요소의 토큰 수를 트레이스와 함께 로깅합니다.</li>
<li><strong>필요 시 압축.</strong> 합계가 압축 트리거(예시에서 창 크기의 75%)를 초과하면 먼저 사용된 도구 결과를 비우고, 그다음 오래된 턴을 요약합니다.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="4,000토큰 도구 예산을 채우는 작업 예시: 하이브리드 검색이 읽기 전용 도구를 순위화하고, 쓰기 도구는 필터에 의해 제거되며, 어셈블러는 저장된 토큰 비용을 순위 순서대로 추가하다가 4,000을 초과하는 도구 앞에서 멈추고, 총 3,850토큰의 도구 6개와 search_tools 메타 도구를 전송합니다." class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>4,000토큰 도구 예산을 채우는 작업 예시: 하이브리드 검색이 읽기 전용 도구를 순위화하고, 쓰기 도구는 필터에 의해 제거되며, 어셈블러는 저장된 토큰 비용을 순위 순서대로 추가하다가 4,000을 초과하는 도구 앞에서 멈추고, 총 3,850토큰의 도구 6개와 search_tools 메타 도구를 전송합니다.</span>
  </span>

<em>그림 9. 저장된 토큰 비용으로 도구 예산 채우기. 예시 수치.</em></p>
<p>동일한 패턴이 코드 검색에도 적용됩니다. 함수와 파일 청크를 repo, branch, path 필터로 인덱싱하고 심볼 이름에는 키워드 매칭을 사용합니다. 구조화된 코드의 경우 심볼 인덱스와 일반 <code translate="no">grep</code>이 여전히 가장 저렴한 첫 단계이며, 의미 검색은 대규모 또는 익숙하지 않은 저장소에서 그 가치를 발휘합니다. <a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code 컨텍스트 관리를 위한 오픈소스 도구</a> 모음에서 두 접근 방식을 비교합니다.</p>
<p><strong>왜 도구를 검색할까요?</strong> 도구가 12개 정도라면 모두 전송할 수 있습니다. 연결된 MCP 서버로 인해 수십 또는 수백 개의 도구를 다루게 되면 이 패턴이 효과를 발휘하며, 위의 혼란 결과는 바로 이 상황에서 비롯된 것입니다. 아직 자체 도구 선택 벤치마크를 실행하지 않았으므로 위의 RAG-MCP 수치가 효과의 크기에 대한 가장 좋은 공개 참고 자료입니다.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">프로덕션에서의 컨텍스트 엔지니어링 체크리스트<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>모든 모델 호출에 대해 구성 요소별 토큰 수와 함께 조립된 컨텍스트를 로깅합니다.</li>
<li>각 구성 요소에 예산을 배정하고 창 크기보다 훨씬 작게 압축합니다.</li>
<li>변경이 적은 콘텐츠를 먼저 배치하여 프리픽스 캐싱이 작동하게 합니다.</li>
<li>범위 필터를 적용하여 단계별로 도구, 문서, 메모리를 검색합니다.</li>
<li>사용된 도구 결과를 비우고, 큰 출력은 창 밖으로 옮기되 참조는 유지합니다.</li>
<li>노트나 메모리에 기록하기 전에 검증하고 출처를 유지합니다.</li>
<li>노이즈가 많은 탐색은 하위 에이전트로 위임합니다.</li>
<li>프롬프트를 변경하기 전에 실패 유형(부패, 오염, 산만, 혼란, 충돌)을 분류합니다.</li>
</ol>
<p>세션에 걸쳐 실행되는 에이전트는 지속적인 메모리도 필요하며, 이는 컨텍스트 문제만큼이나 저장소 문제입니다. <strong><a href="https://cloud.zilliz.com/signup">Zilliz Cloud에서 select 단계와 에이전트 메모리를 구축하세요 — 무료 티어</a></strong>, 또는 Docker에서 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>을 로컬로 실행하세요.</p>
<h2 id="FAQ" class="common-anchor-header">자주 묻는 질문<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">컨텍스트 엔지니어링이란 쉽게 무엇인가요?</h3><p>컨텍스트 엔지니어링은 AI 모델이 호출될 때마다 무엇을 볼 것인지를 선택하는 작업입니다. 에이전트의 경우, 컨텍스트 윈도우에 들어갈 지침, 도구 정의, 검색된 문서, 메모리, 대화 기록, 메모를 고르고 그 외의 모든 것을 제외하는 것을 의미합니다. 목표는 모델이 다음 단계를 성공적으로 수행하는 데 충분한 정보를 제공하면서도, 관련 없거나 모순된 토큰에 묻히지 않게 하는 것입니다.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">컨텍스트 엔지니어링이 프롬프트 엔지니어링을 대체하나요?</h3>
<p>아니요. 프롬프트 엔지니어링은 컨텍스트 엔지니어링의 일부입니다. 명확하고 잘 구조화된 지침은 여전히 필요하지만, 에이전트 시스템에서 지침이 차지하는 토큰 비중은 보통 작습니다. 컨텍스트의 대부분은 도구 정의, 검색된 데이터, 기록으로 구성되므로, 품질 문제의 대부분은 무엇을 선택하고 유지할지, 즉 컨텍스트 엔지니어링 영역에서 발생합니다.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">컨텍스트 로트(Context Rot)란 무엇인가요?</h3>
<p>컨텍스트 로트는 작업이 단순하게 유지되더라도 입력 길이가 길어질수록 LLM 정확도가 떨어지는 현상입니다. Chroma는 2025년 7월 기술 보고서에서 이 용어를 처음 사용했으며, 18개 모델을 테스트한 결과 입력이 길어지고 방해 요소가 포함될수록 성능 신뢰도가 낮아지는 것을 발견했습니다. 실용적인 교훈은 대형 컨텍스트 윈도우에 의존하기보다 더 적은 수의 관련 토큰을 보내라는 것입니다. 자세한 내용은 <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded</a>에서 다룹니다.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">에이전트의 컨텍스트는 어느 정도로 설정해야 하나요?</h3>
<p>모델의 최대 길이가 아니라 예산에 따라 크기를 정하세요. 현실적인 출발점은 구성 요소(지침, 도구, 검색된 지식, 메모리, 기록, 메모, 출력)별로 명시적인 토큰 한도를 할당하고, 윈도우의 70~80% 정도에서 압축을 트리거하며, 나머지는 여유 공간으로 남겨 두는 것입니다. 그런 다음 트레이스에서 구성 요소별 실제 토큰 수를 측정하고 그에 따라 조정하세요.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">벡터 데이터베이스는 컨텍스트 엔지니어링에 어떻게 도움이 되나요?</h3>
<p>벡터 데이터베이스는 정확한 키로 조회할 수 없는 콘텐츠에 대한 '선택' 단계를 처리합니다. 현재 단계에 필요한 소수의 도구, 문서 청크, 코드 스니펫, 메모리를 사용자, 테넌트 또는 권한별로 필터링하여 검색하므로, 해당 콘텐츠만 모델에 전달됩니다. 이렇게 하면 컨텍스트의 동적 부분이 작게 유지되어 컨텍스트 혼란과 로트 문제를 해결할 수 있습니다.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">긴 작업에는 하위 에이전트와 압축 중 무엇을 사용해야 하나요?</h3>
<p>하나의 에이전트 기록이 커지지만 작업이 단일 스레드로 진행되는 경우에는 압축을 사용하세요. 세부 정보 일부를 희생하는 대신 연속성을 유지할 수 있습니다. 작업에 분리 가능한 부분(예: 코드베이스 검색, 여러 문서 읽기)이 있다면 하위 에이전트를 사용하세요. 각 하위 에이전트는 깨끗한 윈도우에서 탐색하고 짧은 결과만 반환하기 때문입니다. 많은 프로덕션 에이전트는 두 가지를 모두 사용합니다.</p>
