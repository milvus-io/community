---
id: pymilvus-3-0-6-security-advisory.md
title: '보안 권고: PyMilvus 파이썬 SDK 공급망 사고 (3.0.6 및 3.1.0rc122)'
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 및 3.1.0rc122에는 악성 코드가 포함되어 있었습니다. 이 버전 중 하나를 설치한 경우 3.0.7로
  업그레이드하고 영향을 받은 모든 환경을 다시 구축하세요.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>마지막 업데이트: 2026년 12월 24일</em></p>
<p>2026년 12월 22일, 인가되지 않은 제3자가 PyMilvus CI 계정을 이용해 Milvus용 Python SDK인 PyMilvus의 릴리스 2개를 게시했으며, 해당 릴리스에는 악성 코드가 포함되어 있었습니다. 당사는 두 릴리스를 모두 제거하고 계정의 자격 증명을 교체했으며 릴리스 통제 절차를 강화했습니다.</p>
<p><strong>현재까지의 조사 결과, 악성 코드가 데이터를 성공적으로 전송했다는 증거는 발견되지 않았습니다.</strong></p>
<blockquote>
<p><strong>PyPI에서 <code translate="no">pymilvus==3.0.6</code> 또는 TestPyPI에서 <code translate="no">pymilvus==3.1.0rc122</code>을 설치한 경우 PyMilvus 3.0.7로 업그레이드하고 영향을 받은 모든 환경을 다시 빌드하세요.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">영향<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>영향을 받은 버전</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), 약 40분 미만 동안 배포됨</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>12월 22일 07:06~07:25 UTC 사이 <code translate="no">master</code> 브랜치에서 소스 설치한 경우</li>
</ul>
<p><strong>영향을 받지 않은 버전</strong></p>
<ul>
<li>2.6.x를 포함한 기타 모든 PyMilvus 릴리스</li>
<li>서버 버전 3.0.6을 포함한 Milvus 서버</li>
<li>Java, Go 및 Node.js SDK</li>
</ul>
<p>영향을 받은 버전은 import 시 클라우드 서비스, Git 및 AI 도구의 환경 변수와 로컬 자격 증명을 읽으려고 시도합니다. 분석 결과, 악성 코드의 오류로 인해 데이터 전송에 실패했습니다. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Upwind의 독립적인 샌드박스 테스트</a>도 동일한 결론에 도달했습니다.</p>
<h2 id="Recommended-actions" class="common-anchor-header">권장 조치<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>영향을 받은 버전을 설치한 적이 없다면 추가 조치가 필요 없습니다. 그렇지 않다면 다음 단계를 완료하세요.</p>
<p><strong>1. 설치된 버전을 확인하세요.</strong> 영향을 받은 버전은 import 시 악성 코드가 실행되므로 확인을 위해 PyMilvus를 import하지 마세요.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>락파일, 컨테이너 이미지 및 빌드 파이프라인도 확인하세요. <code translate="no">langchain-milvus</code>과 같은 라이브러리는 PyMilvus를 종속성으로 설치할 수 있습니다.</p>
<p><strong>2. 3.0.7로 업그레이드하세요.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. 남아 있는 복사본을 제거하세요.</strong> 락파일을 업데이트하고, 영향을 받은 이미지와 가상 환경을 다시 빌드하고, 패키지 캐시와 내부 미러를 정리하세요.</p>
<p><strong>4. 예방 차원에서 자격 증명을 교체하세요.</strong> 영향을 받은 버전을 import했거나 확실하지 않은 경우, 해당 환경에서 접근 가능했던 모든 자격 증명을 교체하세요.</p>
<h2 id="Our-response" class="common-anchor-header">당사의 대응<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>당사는 12월 22일 07:41 UTC에 신고를 접수했습니다. 08:02 UTC까지 두 릴리스를 모두 제거하고 CI 계정의 자격 증명을 교체했습니다.</p>
<p>사고 발생 당시에는 GitHub 릴리스를 생성하면 별도의 승인 절차 없이 PyPI에 게시가 트리거되었습니다. 이제 모든 프로덕션 릴리스는 지정된 관리자의 승인이 필요하며, 관리자도 이 요구 사항을 우회할 수 없습니다. 또한 릴리스 태그를 생성, 변경 또는 삭제할 수 있는 권한을 제한했습니다.</p>
<p>자세한 타임라인은 <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">PyMilvus 3.0.7 릴리스 노트</a>를 참조하세요.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">PyMilvus 3.0.7 검증<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>당사는 영향을 받지 않은 <code translate="no">3.0</code> 브랜치에서 PyMilvus 3.0.7을 빌드하고, 두 패키지 파일을 소스 코드와 대조 검증했으며 악성 코드가 없음을 확인했습니다. 다운로드한 파일을 검증하려면 <code translate="no">python -m pip hash &lt;file&gt;</code>을 실행하고 SHA-256 값을 비교하세요.</p>
<table>
<thead>
<tr><th>파일</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">기술 세부 사항<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>항목</th><th>세부 내용</th></tr>
</thead>
<tbody>
<tr><td>네트워크 주소</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>악성 파일 <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>3.0.6 다운로드 수</td><td><a href="https://clickpy.clickhouse.com/dashboard/pymilvus">공개 PyPI 다운로드 데이터</a>에 따르면 2,624회입니다. 이 수치에는 자동화된 빌드, 미러 및 반복 다운로드가 포함될 수 있으며, 영향을 받은 사용자 수를 나타내는 것은 아닙니다.</td></tr>
</tbody>
</table>
<p>영향을 받은 패키지의 해시는 <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub 이슈 #4037</a>에 나열되어 있습니다. 로그에 위 네트워크 주소로의 연결이 표시되는 경우 해당 환경의 자격 증명이 유출된 것으로 간주하고 당사에 연락하세요.</p>
<h2 id="Contact" class="common-anchor-header">연락처<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>질문이 있거나 의심스러운 유출을 신고하려면 <a href="mailto:security@zilliz.com">security@zilliz.com</a>으로 이메일을 보내주세요. 이메일이나 공개 GitHub 이슈에 자격 증명이나 기타 민감한 데이터를 포함하지 마세요.</p>
<p>이번 사고와 이로 인해 사용자 여러분께 발생한 추가 작업에 대해 진심으로 사과드립니다. 신속한 신고와 분석을 제공해 주신 Lidor Machluf와 Upwind 보안 연구 팀에 감사드립니다.</p>
