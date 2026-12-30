---
id: agent-memory-dreaming-retrieval.md
title: 'Anthropic의 ''드리밍(Dreaming)'' 에세이 이후의 에이전트 메모리: 검색(리트리벌)에 어떤 변화가 오는가'
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  Anthropic의 에이전트 메모리 에세이는 메모리를 네 개의 계층으로 나누고, 큐레이션된 위키와 검색의 조합이 검색 단독보다 우수함을
  보여줍니다. 이것이 리트리벌 스택에 의미하는 바입니다.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>에이전트 메모리(Agent memory)</strong>는 에이전트가 자신의 작업에서 학습하고 세션 간에 유지하는 정보입니다. Anthropic의 2026년 11월 6일 에세이는 이를 네 개의 계층(트랜스크립트, 노트, 표현, 주입된 컨텍스트)과 이를 선별하는 오프라인 "드리밍(dreaming)" 패스로 나눕니다. 검색 시스템 구축자에게 중요한 결과는 다음과 같습니다: 선별된 메모리와 검색을 결합한 방식이 검색 단독보다 더 높은 점수를 기록했습니다.</p>
<p><em>최종 업데이트: 2026년 11월</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">핵심 요점<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic의 에세이 "<a href="https://www.anthropic.com/research/components-of-agent-memory">에이전트 메모리의 구성 요소</a>"(2026년 11월 6일)는 4계층 메모리 구조를 정의하며, 가중치 업데이트, 인컨텍스트 러닝, 컴팩션(compaction)을 "에이전트 메모리"에서 제외합니다.</li>
<li>약 35만 개 파일 규모의 문서 코퍼스에서 드리밍된 위키와 검색의 조합은 등급 기준의 61%를 충족한 반면, 검색 단독은 53%를 충족했으며, 질문당 약 2만 개 더 적은 토큰을 사용했습니다(Anthropic, 2026년 11월 6일).</li>
<li>검색은 사라지지 않았습니다. 에세이에서 가장 우수한 구성은 선별된 계층 아래에 검색 계층을 유지했습니다.</li>
<li>드리밍은 실제 API입니다: 하나의 메모리 저장소와 1~100개의 과거 세션을 대상으로 하는 비동기 작업이며, Claude API에서 연구 프리뷰로 제공됩니다(<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic 문서</a>, 2026년 11월 19일 접속).</li>
<li>직접 구축한다면 Milvus가 유일한 저장소가 될 수 있습니다: 세부 정보를 조회(grep)하기 위한 추가 전용(append-only) 이벤트 컬렉션, 방향을 찾기 위해 검색하는 위키 컬렉션, 그리고 위키를 오프라인에서 재구축하는 Spark 작업으로 구성됩니다. 자세한 설계는 아래에 있습니다.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic이 실제로 공개한 것은 무엇인가?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic은 새로운 모델이 아닌 엔지니어링 에세이를 공개했습니다. Lance Martin이 작성하고 2026년 11월 6일자로 게시된 이 에세이는 Claude의 메모리 기능들이 어떻게 맞물리는지 설명하고 여러 벤치마크에 대한 실험 결과를 보고합니다. 드리밍 기능 자체는 더 일찍, 2026년 5월 Code with Claude에서 발표되었으며(<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 2026년 5월 6일</a>), 11월 에세이는 설계와 수치를 공개적으로 제시한 문서입니다.</p>
<p>이 정의는 의도적으로 좁게 잡혀 있습니다: 파인튜닝, 인커텍스트 러닝, 컴팩션(새로운 컨텍스트 창에서 이전 턴을 대체하는 요약)은 포함하지 않습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>4계층 피라미드: 맨 아래에 트랜스크립트, 그다음 메모리 노트, 위키와 같은 메모리 표현, 맨 위에 주입된 컨텍스트가 있으며, 드리밍 프로세스가 트랜스크립트를 읽고 상위 계층을 다시 작성합니다</span>
  </span>

<em>그림 1. Anthropic의 에세이에서 설명하는 메모리 계층 구조. 계층의 너비는 개념적으로 표현한 것입니다.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">에이전트 메모리의 4계층이란 무엇인가?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>네 계층은 원시적이고 큰 데이터에서 선별되고 작은 데이터 순서로 구성됩니다. 아래에서부터 살펴보겠습니다:</p><ol>
<li><strong>트랜스크립트.</strong> 에이전트가 수행한 작업에 대한 검색 가능한 이벤트 로그.</li>
<li><strong>메모리 노트.</strong> 에이전트가 세션 중에 기록하는 중요한 관찰 내용으로, 일반적으로 메모리 폴더나 저장소의 파일 형태입니다.</li>
<li><strong>메모리 표현.</strong> 연결된 페이지들의 위키와 같이 노트에서 구축된 구조화된 형태.</li>
<li><strong>주입된 컨텍스트.</strong> 에이전트가 검색하지 않아도 되도록 모든 새 세션에 로드되는 작은 계층. 이 에세이는 Claude Code의 자동 메모리가 <code translate="no">MEMORY.md</code>의 처음 200줄 또는 25KB만 로드한다고 언급합니다.</li>
</ol>
<p><strong>드리밍(Dreaming)</strong>은 계층들을 연결하는 프로세스입니다. 세션 사이에 Claude는 트랜스크립트와 기존 노트를 다시 읽고, 잘못된 것으로 판명된 노트를 수정하며, 표현을 구축하고, 중요한 내용을 주입된 컨텍스트로 승격합니다. 에세이는 이 아이디어의 출처를 Letta와 UC Berkeley의 수면 시간 컴퓨팅 연구(<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>)로 돌립니다.</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">큐레이션된 메모리가 검색을 능가할까?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>에세이 자체의 태스크에서 큐레이션된 메모리와 검색의 조합은 검색 단독보다 우수했으며, 큐레이션된 메모리만으로도 때때로 우수했습니다. 아래 수치는 11월 6일 에세이에서 가져온 Anthropic의 수치입니다. 에세이는 신뢰 구간을 공개하지 않으며, 일부 비교는 소수의 실행에서 도출되었습니다.</p>
<table>
<thead>
<tr><th>태스크 (Anthropic, 2026년 11월 6일)</th><th>검색 단독</th><th>큐레이션된 메모리</th><th>큐레이션 + 검색</th></tr>
</thead>
<tbody>
<tr><td>Stainless 문서, 약 35만 개 파일(약 4억 2,000만 토큰), 질문 25개</td><td>53%</td><td>48% (드리밍 128회 후 위키, 시작 시 13%)</td><td><strong>61%</strong>, 질문당 약 2만 개 더 적은 토큰</td></tr>
<tr><td>Harvey LAB 합병 태스크, 다중 문서 질문</td><td>73%</td><td><strong>87%</strong> (위키)</td><td>보고되지 않음</td></tr>
<tr><td>CL-Bench 데이터베이스 태스크, Opus 5.5 평균 보상</td><td>0.655 (메모리 없음)</td><td><strong>0.838</strong> (메모리 있음)</td><td>n/a</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="비율에 맞게 그린 수평 막대 차트: Stainless 문서에서 드리밍 전 위키 13%, 드리밍 128회 후 위키 48%, 검색 단독 53%, 위키와 검색 조합 61%; Harvey LAB에서 검색 단독 73%, 위키 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>비율에 맞게 그린 수평 막대 차트: Stainless 문서에서 드리밍 전 위키 13%, 드리밍 128회 후 위키 48%, 검색 단독 53%, 위키와 검색 조합 61%; Harvey LAB에서 검색 단독 73%, 위키 87%</span>
  </span>

<em>그림 2. Anthropic 에세이에서 보고된 점수(비율에 맞게 표시).</em></p>
<p>같은 에세이의 두 가지 주의사항: 다른 Harvey 태스크에서 위키는 소스 말뭉치의 1.77배로 커졌으며(203KB 대 115KB), 실패만 기록했을 때는 Opus 5의 CL-Bench 개선 효과가 0.234 감소했습니다. 에이전트가 무엇을 기록할지 선택하는 것이 중요합니다.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">에이전트 메모리는 RAG와 같은 것인가?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>아닙니다. 하지만 둘 다 검색 단계를 공유합니다. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a>는 다른 누군가가 작성한 말뭉치에서 검색하고, 에이전트 메모리는 에이전트가 자신의 작업에 대해 기록한 내용에서 검색하며, 쓰기 경로와 큐레이션 단계를 추가합니다.</p>
<p>에세이는 검색을 계속 포함시키고 있지만(검색 가능한 트랜스크립트, 최고의 Stainless 결과에서의 검색), 해당 검색이 어떻게 작동하는지는 <strong>설명하지 않습니다</strong>. 파일 검색, 텍스트 검색, 트랜스크립트 검색을 언급할 뿐, 임베딩이나 벡터 검색은 언급하지 않습니다. Anthropic의 관리형 메모리 저장소는 에이전트 샌드박스에 <code translate="no">/mnt/memory/</code> 디렉터리로 마운트되며 표준 에이전트 파일 도구로 읽습니다(<a href="https://platform.claude.com/docs/en/managed-agents/memory">메모리 문서</a>, 2026년 11월 19일 접근). 따라서 "Anthropic이 메모리에 벡터 검색을 사용한다"는 주장은 근거가 없는 것으로 간주해야 합니다.</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus에서 에이전트 메모리를 어떻게 구축하나요?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic의 관리형 메모리 저장소는 샌드박스 안의 파일입니다. 직접 구축한 메모리는 파일이 전혀 필요하지 않습니다. Milvus가 원시 기록(raw history)과 정리된 위키(curated wiki)를 위한 유일한 저장소가 될 수 있습니다. 아래 설계는 두 개의 컬렉션과 두 가지 검색 방식을 사용합니다: <strong>방향을 찾기 위해 위키를 검색하고, 세부 사항을 위해 이벤트 로그를 grep합니다.</strong> 이는 벤치마크된 시스템이 아닌 참조 설계입니다. 시작점(starting point)이라고 하는 임계값은 사용자 자신의 데이터에 맞게 튜닝해야 합니다.</p>
<h3 id="Architecture" class="common-anchor-header">아키텍처</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>아키텍처: 에이전트 세션은 방향을 찾기 위해 memory_wiki 컬렉션(라이브 버전을 가리키는 별칭)을 검색하고 정확한 세부 사항을 위해 memory_events 컬렉션을 grep하며, 턴, 도구 호출 및 메모를 memory_events에 추가합니다. 오프라인 Spark 드림 작업은 memory_events의 스냅샷을 읽고 새 위키 버전을 대량 가져온 다음 별칭을 전환합니다.</span>
  </span>

<em>그림 3. 두 개의 컬렉션, 두 가지 검색 방식, 하나의 오프라인 작업. 개념도입니다.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong>는 원시 데이터의 기본 저장소입니다: 모든 턴, 도구 호출 및 메모가 추가 전용(append-only)으로 기록됩니다. 이것이 진실의 원천(source of truth)입니다.</li>
<li><strong><code translate="no">memory_wiki</code></strong>는 드리밍(dreaming)이 만들어내는 결과물입니다: 주제당 한 페이지와 몇 가지 주입된 사실(injected fact)이 포함됩니다. 세션은 현재 버전을 가리키는 <a href="https://milvus.io/docs/manage-aliases.md">별칭</a>을 통해 이를 읽습니다.</li>
<li><strong>온라인</strong>에서는 세션이 <code translate="no">memory_events</code>에 추가하고, 올바른 주제를 찾기 위해 위키를 검색하며, 정확한 세부 사항을 위해 이벤트를 grep합니다.</li>
<li><strong>오프라인</strong>에서는 드림 작업이 <code translate="no">memory_events</code>의 스냅샷을 읽고, 새 컬렉션으로 새 위키 버전을 구축한 다음 별칭을 전환합니다. 세션은 이를 기다릴 필요가 없습니다.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">스키마: 두 개의 컬렉션</h3><p><code translate="no">memory_events</code>는 온라인에서 기록되며 이후 수정되지 않습니다:</p>
<table>
<thead>
<tr><th>필드</th><th>유형</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, 기본 키</td><td>이벤트별 고유 ID</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">파티션 키</a></td><td>에이전트 또는 사용자당 하나의 테넌트; 모든 요청이 이를 기준으로 필터링합니다</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>이벤트가 속한 세션</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>에포크 밀리초; 시간 창 및 순서 지정</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> 또는 <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, 분석기 및 매치 활성화됨</td><td>콘텐츠; BM25, 키워드 매치(<code translate="no">TEXT_MATCH</code>에는 <code translate="no">enable_analyzer</code>와 <code translate="no">enable_match</code>가 모두 필요함) 및 부분 문자열 매치에 대한 입력</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code>의 임베딩</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvus의 <a href="https://milvus.io/docs/full-text-search.md">BM25 함수</a>가 <code translate="no">text</code>에서 생성</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>도구 이름, 종료 코드, 파일 경로, 오류 코드</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, 단일 드림 실행으로 작성되며 이후에는 읽기 전용입니다:</p><table>
<thead>
<tr><th>필드</th><th>유형</th><th>용도</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, 기본 키</td><td>주제별로 안정적이므로 페이지는 버전이 바뀌어도 id를 유지한다</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, 파티션 키</td><td>이벤트와 동일한 테넌트 경계</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>(주제 페이지) 또는 <code translate="no">injected</code>(세션 시작 시 로드되는 짧은 사실)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>페이지 본문; <code translate="no">text</code>에는 분석기가 적용된다</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>벡터</td><td>페이지의 임베딩 및 BM25로, 하이브리드 검색에 사용된다</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>VARCHAR 배열</td><td>페이지의 기반이 된 이벤트: 요약에서 증거로 이어지는 경로</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>얼마나 많은 증거가, 몇 개 세션에서, 얼마나 최근에 왔는지</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>이 버전을 생성한 실행(run)의 id</td></tr>
</tbody>
</table>
<p>인덱스: 두 컬렉션 모두 <code translate="no">dense</code>에는 벡터 인덱스, <code translate="no">sparse</code>에는 희소 역인덱스가 있으며, <code translate="no">memory_events</code>에는 부분 문자열 매칭을 위한 <code translate="no">text</code>의 <a href="https://milvus.io/docs/ngram.md">NGRAM 인덱스</a>와 <code translate="no">kind</code>, <code translate="no">created_at</code>의 스칼라 인덱스가 있다.</p>
<p>레이어 필드가 있는 단일 컬렉션 대신 두 개의 컬렉션을 사용하는 이유:</p>
<ul>
<li><strong>수명 주기가 다르다.</strong> 이벤트는 하루 종일 하나씩 도착한다. 위키는 일괄적으로 재계산된다. 이 둘을 분리하면 dream 재작성이 실시간 쓰기와 경쟁하지 않는다.</li>
<li><strong>원자적 게시와 롤백.</strong> 각 실행은 완전히 새로운 위키 컬렉션을 쓰고, 검사가 통과한 후에만 별칭이 이동하며, 이전 버전은 롤백을 위해 유지된다.</li>
<li><strong>원시 로그는 불변으로 유지된다.</strong> dream 이후 <code translate="no">memory_events</code>의 어떤 것도 표시하거나 다시 쓸 필요가 없다. 페이지가 흡수한 이벤트는 <code translate="no">source_event_ids</code>에 한 번 기록된다.</li>
<li><strong>배치 엔진이 Milvus에 쓰는 방식과 일치한다.</strong> 새 컬렉션을 벌크 임포트하는 것은 Spark 작업의 자연스러운 출력이며, 행 단위 업데이트보다 훨씬 저렴하다.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">쓰기 경로</h3><p>온라인으로 쓰이는 것은 <code translate="no">memory_events</code>뿐이다. 각 턴과 도구 호출은 하나의 행이 되고(긴 도구 출력은 청크로 분할됨), 메모는 <code translate="no">kind = note</code>인 행이 된다. 애플리케이션은 쓰기 시점에 <code translate="no">dense</code>를 계산하고, Milvus가 BM25 벡터를 계산하고 NGRAM 인덱스를 유지하므로 새 오류 코드나 파일 경로는 행이 저장되는 즉시 grep으로 검색할 수 있다. 메모는 쓰기 시점에 중복 제거하지 않는다. 그 작업은 dream 작업의 몫이며, 이를 통해 핫 경로는 단순한 insert로 유지된다.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">검색: 방향은 위키에서, 세부 사항은 grep으로</h3><p>두 컬렉션은 서로 다른 질문에 답하며, 에이전트는 둘 다 사용한다.</p>
<p><strong>방향은 위키 검색으로.</strong> "릴리스에 대해 우리가 아는 것은?" 또는 "이 실패와 관련된 것은?"은 의미론적 질문이다. <code translate="no">memory_wiki</code>에 대한 <a href="https://milvus.io/docs/multi-vector-search.md">하이브리드 검색</a>(dense + BM25, <a href="https://milvus.io/docs/rrf-ranker.md">RRF 랭커</a>로 융합)은 올바른 주제 페이지를 반환하고, 가장 가까운 다른 페이지들은 무엇이 관련되어 있는지 보여준다. 각 히트에는 <code translate="no">source_event_ids</code>, 즉 증거가 있는 위치가 함께 포함된다.</p>
<p><strong>세부 사항은 이벤트를 grep으로.</strong> "서명자가 정확히 무엇을 출력했는가?" 또는 "어떤 명령이 문제를 고쳤는가?"는 요약이 아닌 원본 텍스트가 필요하다. <code translate="no">memory_events</code>에서 이는 유사도 검색이 아니라 필터링이다:</p>
<ul>
<li><code translate="no">E1042</code> 같은 전체 토큰을 위한 <a href="https://milvus.io/docs/keyword-match.md">키워드 매칭</a>(<code translate="no">TEXT_MATCH</code>);</li>
<li>경로 일부나 함수 이름 같은 조각을 위한 <code translate="no">LIKE</code> 패턴(NGRAM 인덱스로 가속);</li>
<li>실패한 도구 호출만 찾는 등 <code translate="no">meta</code>에 대한 <a href="https://milvus.io/docs/json-field-overview.md">JSON 필터</a>;</li>
<li>시간 범위와 <code translate="no">session_id</code>(시간순으로 반환).</li>
</ul>
<p><strong>둘을 결합한다.</strong> 일반적인 회상(recall)은 먼저 위키를 검색한 다음, 해당 페이지가 인용하는 이벤트 또는 그 주변 세션 안에서만 grep한다. 위키는 에이전트에게 어디를 봐야 하는지 알려주고, grep은 실제로 일어난 일을 읽는다. 위키에 아직 내용이 없다면(마지막 dream보다 새로운 주제), 에이전트는 최근 이벤트를 직접 grep하고 하이브리드 검색한다. Injected 사실은 전혀 검색되지 않으며, 세션 시작 시 <code translate="no">kind == "injected"</code>에 대한 단순 필터로 로드된다.</p>
<p>이는 에세이의 최적 구성과 일치한다: 상위에는 큐레이션된 메모리, 하위에는 원자재에 대한 검색. 요약은 오래되었거나 틀릴 수 있지만, 이벤트는 실제로 일어난 일이다. 우리는 실제 에이전트 트랜스크립트에서 각 부분이 얼마나 기여하는지 아직 측정하지 않았으므로, 이 분할을 자신의 워크로드에서 테스트할 출발점으로 간주하라.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Spark로 오프라인 dream 실행</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>스파크 작업으로 한 번의 드림 실행: 이벤트 스냅샷과 현재 위키를 읽고, 에이전트별로 클러스터링하고, 주제를 분석하고, LLM으로 페이지를 작성하고, 각 주장을 인용된 이벤트와 대조해 검증한 다음, 새 위키 컬렉션을 벌크 임포트하고 별칭을 전환합니다.</span>
  </span>

<em>그림 4. 스파크 작업으로 한 번의 드림 실행. 개념도.</em></p>
<p>드리밍은 대규모 테이블에 대한 배치 작업이며, 이는 Spark가 사용되는 이유입니다. <a href="https://milvus.io/docs/integrate_with_spark.md">Milvus용 Spark 커넥터</a>는 컬렉션을 DataFrame으로 읽고, 벌크 임포트를 통해 DataFrame을 다시 씁니다. Zilliz Cloud도 지원하며 Databricks 설정이 문서화되어 있습니다. 한 번의 실행:</p>
<ol>
<li><strong>읽기.</strong> 마지막 실행 이후의 <code translate="no">memory_events</code> 스냅샷과 현재 위키 버전을 DataFrame으로 로드합니다. 작업은 고정된 복사본을 대상으로 하므로, 라이브 세션은 계속 쓰기를 유지합니다.</li>
<li><strong>클러스터링.</strong> 에이전트별로 Spark MLlib(예: k-means)를 사용하여 이벤트 벡터를 클러스터링합니다. 기존 위키 페이지와 가까운 이벤트는 새 주제를 시작하는 대신 해당 페이지의 주제에 합류하므로 페이지 ID가 안정적으로 유지됩니다.</li>
<li><strong>분석.</strong> 각 주제를 크기, 최신성, 관련된 세션 수로 점수를 매깁니다. 거의 중복된 노트와 서로 가깝지만 일치하지 않는 쌍(예: 동일한 오류에 대한 두 가지 다른 수정)을 찾아냅니다. 시간 순서와 증거를 통해 어느 것이 현재 유효한지 결정합니다.</li>
<li><strong>페이지 작성.</strong> 변경된 각 주제에 대해 executor에서 LLM을 호출하여 페이지 하나를 작성하거나 업데이트합니다: 현재 사실, 수행 방법, 알려진 실패 사례. 각 주장은 출처가 된 이벤트 ID를 인용합니다.</li>
<li><strong>검증.</strong> 각 주장을 인용된 이벤트와 대조하여 확인합니다. 이는 에이전트가 실행할 것과 동일한 grep입니다. 증거가 없는 주장은 삭제됩니다. 이것은 에세이에서 설명하는 "트랜스크립트와 대조해 노트를 교정하는 단계"입니다.</li>
<li><strong>게시.</strong> 페이지를 임베딩하고, 변경되지 않은 페이지는 그대로 이월하며, 결과를 벌크 임포트를 통해 새 컬렉션 <code translate="no">memory_wiki_&lt;run&gt;</code>으로 작성하고, 행 수와 몇 가지 알려진 쿼리를 확인한 다음 별칭을 전환합니다. 롤백을 위해 이전 버전을 유지합니다. 세션 간에 가장 많이 사용된 사실은 고정된 예산 내에서 <code translate="no">injected</code> 행이 됩니다(Claude Code의 경우 <code translate="no">MEMORY.md</code>의 처음 200줄 또는 25KB에 해당).</li>
</ol>
<p>야간 또는 에이전트별로 새 세션이 정해진 횟수만큼 쌓인 후에 스케줄하세요. 각 실행은 새 이벤트가 있는 에이전트만 다시 계산하고, 그 외의 모든 것은 그대로 복사됩니다. 컬렉션 스냅샷을 읽고 새 컬렉션을 벌크 임포트할 수 있는 모든 엔진이 동일한 패턴에 맞습니다. 여기서는 Milvus 커넥터가 공개적이고 문서화되어 있기 때문에 Spark를 사용합니다.</p>
<p>생성되는 결과물의 크기에 주의하세요. Anthropic의 에세이에 등장한 하나의 Harvey 작업에서 위키는 소스 코퍼스의 1.77배까지 커졌습니다. 따라서 페이지 길이를 제한하고 에이전트별 위키-이벤트 비율을 추적하세요.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Anthropic의 관리형 드리밍을 사용해야 할까요, 아니면 직접 구축해야 할까요?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이미 Claude Managed Agents를 실행 중이고 파이프라인을 직접 구축하지 않고도 큐레이션을 원한다면 관리형 드리밍을 사용하세요. 다른 모델, 자체 검색, 또는 데이터 처리에 대한 통제가 필요하다면 직접 구축하세요. 이 결정을 좌우하는 사실은 2026년 11월 19일 기준 Anthropic의 <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreams 문서</a>에 나와 있습니다:</p>
<table>
<thead>
<tr><th>질문</th><th>관리형 드리밍(Anthropic)</th><th>자체 구축(예: Milvus + Spark 드림 작업)</th></tr>
</thead>
<tbody>
<tr><td>상태</td><td>연구 프리뷰, 요청 시 액세스 가능</td><td>직접 배포하는 모든 것</td></tr>
<tr><td>입력</td><td>메모리 저장소 1개 + 1~100개 세션</td><td>로그하는 모든 것</td></tr>
<tr><td>출력</td><td>새 메모리 저장소, 입력은 절대 수정되지 않음</td><td>원하는 대로, 롤백을 위해 이전 버전 유지</td></tr>
<tr><td>런타임</td><td>비동기식으로 수 분에서 몇 시간</td><td>작업에 따라 다름</td></tr>
<tr><td>비용</td><td>선택한 모델의 표준 토큰 요금</td><td>모델 토큰 + 인덱스 저장소 및 컴퓨팅</td></tr>
<tr><td>데이터 처리</td><td>자체 호스팅 Managed Agents를 제외하면 ZDR 대상이 아님, HIPAA 대상이 아님</td><td>사용자 인프라, 사용자 정책</td></tr>
<tr><td>메모리 검색</td><td>샌드박스의 파일 도구, 문서화된 벡터 인덱스 없음</td><td>위키에 대한 하이브리드 검색, 이벤트에 대한 grep(키워드, 부분 문자열, JSON 필터)</td></tr>
</tbody>
</table>
<p>문서에는 직접 드림을 실행하기 위한 쿡북 레시피도 링크되어 있습니다. 두 가지를 결합할 수 있습니다: 관리형 또는 자체 실행 드림이 메모리를 큐레이션하고, Milvus가 모든 레이어를 검색 가능하게 유지합니다.</p><h2 id="Try-it" class="common-anchor-header">사용해 보기<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>전체 설계를 Docker의 <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> 또는 무료 <a href="https://cloud.zilliz.com/signup">Zilliz Cloud 클러스터</a>에서 프로토타이핑하세요 (Zilliz Cloud는 관리형 Milvus입니다). Milvus Lite는 여기서 너무 제한적입니다. 이 설계는 서버 배포가 필요한 NGRAM 인덱스와 Spark 대량 가져오기에 의존합니다. 데이터베이스는 <a href="https://github.com/milvus-io/milvus">GitHub의 Milvus</a>를 참조하고, 오프라인 작업은 <a href="https://milvus.io/docs/integrate_with_spark.md">Spark 커넥터 가이드</a>를 참조하세요.</p>
<h2 id="FAQ" class="common-anchor-header">자주 묻는 질문<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">에이전트 메모리란 무엇인가요?</h3><p>에이전트 메모리는 AI 에이전트가 자신의 작업에서 얻어 세션 간에 유지하는 지식입니다. Anthropic의 2026년 11월 6일 에세이에서는 이를 네 가지 계층으로 구성합니다: 검색 가능한 대화 기록, 에이전트가 작성하는 메모리 노트, 위키와 같은 구조화된 표현, 그리고 모든 세션 시작 시 로드되는 소량의 주입 컨텍스트입니다. 여기에는 미세 조정, 인컨텍스트 학습, 압축(compaction)이 포함되지 않습니다.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Claude 드리밍이란 무엇인가요?</h3><p>드리밍은 Claude가 과거 세션 대화 기록과 기존 메모리 저장소를 검토한 후 재구성된 저장소를 생성하는 오프라인 프로세스입니다. 중복 항목은 병합되고, 오래되었거나 모순된 항목은 교체되며, 새로운 통찰력이 추가됩니다. Claude API에서 이는 하나의 메모리 저장소와 1~100개의 세션을 대상으로 하는 비동기 작업이며, 2026년 11월 기준 연구 미리보기 상태입니다. 입력 저장소는 절대 수정되지 않습니다.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">에이전트 메모리가 RAG나 벡터 검색을 대체하나요?</h3><p>Anthropic의 자체 결과에 따르면 그렇지 않습니다. 약 35만 개 파일로 구성된 문서 말뭉치에서 드리밍된 위키와 검색을 함께 사용했을 때 평가 기준의 61%를 충족했고, 검색만 사용한 경우는 53%, 위키만 사용한 경우는 48%에 도달했습니다. 큐레이션된 메모리는 에이전트가 검색해야 하는 양을 줄여주지만, 최상의 결과는 원자료에 대한 검색 계층을 유지한 경우였습니다.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus에서 에이전트 메모리를 구축하려면 어떻게 해야 하나요?</h3><p>두 개의 컬렉션을 사용하세요. 추가 전용 <code translate="no">memory_events</code> 컬렉션은 모든 턴, 도구 호출 및 메모를 보관하며, 에이전트는 키워드 매칭, 부분 문자열 매칭, JSON 필터를 통해 정확한 세부 정보를 grep할 수 있습니다. <code translate="no">memory_wiki</code> 컬렉션은 주제별로 한 페이지를 보관하며, 에이전트는 하이브리드 덴스 검색과 BM25 검색을 사용하여 방향과 관련 주제를 찾습니다. 오프라인 Spark 작업은 이벤트를 클러스터링하고, 위키 페이지를 작성·검증한 후 이 페이지들을 새 컬렉션 버전으로 대량 임포트하고 별칭을 전환하므로 세션이 차단되지 않으며 모든 버전을 롤백할 수 있습니다.</p>
