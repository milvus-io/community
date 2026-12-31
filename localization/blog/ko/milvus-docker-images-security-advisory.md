---
id: milvus-docker-images-security-advisory.md
title: 2026년 12월 22일부터 31일 사이에 'latest' 태그가 지정된 Milvus Docker 이미지를 사용했는지 확인하세요.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Milvus Docker 이미지 중 "latest" 태그가 붙은 일부 이미지에 2026년 12월 22일부터 31일 사이에 자격 증명을
  탈취하는 코드가 포함되어 있었습니다. 공식 버전 태그만 사용하셨다면 조치가 필요하지 않습니다.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>마지막 업데이트: 2026년 12월 31일. 당사의 조사가 진행 중입니다.</em></p>
<p>2026년 12월 22일부터 31일 사이에 인가되지 않은 제3자가 Docker Hub의 <code translate="no">milvusdb</code> 리포지토리에 <code translate="no">latest</code> 태그로 악성 이미지를 푸시했습니다. 해당 이미지에는 자격 증명을 탈취하는 코드가 포함되어 있습니다. 당사는 12월 31일 02:52:45 UTC까지 <code translate="no">latest</code> 태그를 복원했습니다.</p>
<p><strong><code translate="no">milvusdb/milvus:v3.0.8</code>과 같은 공식 버전 태그만 사용하셨다면 추가 조치가 필요 없습니다.</strong> 당사가 확인한 버전 태그 이미지에서는 악성 코드가 발견되지 않았습니다.</p>
<blockquote>
<p><strong>이 기간 동안 영향을 받은 <code translate="no">latest</code> 이미지를 실행했거나, 그 여부를 배제할 수 없다면 컨테이너를 중지하고 해당 컨테이너가 접근할 수 있었던 모든 자격 증명을 교체하십시오.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">영향<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>영향 범위:</strong> 2026년 12월 22일 09:08 UTC부터 12월 31일 02:52:45 UTC까지 <code translate="no">latest</code> 태그 또는 태그 없이 가져온 <code translate="no">linux/amd64</code> 이미지.</p>
<table>
<thead>
<tr><th>이미지</th><th>상태</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>악성 코드 확인됨</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>악성 코드 확인됨</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>악성 코드 확인됨</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>악성 코드 확인됨</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>당사에 신고됨, 아직 확인되지 않음. 영향을 받은 것으로 간주</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>당사에 신고됨, 아직 확인되지 않음. 영향을 받은 것으로 간주</td></tr>
</tbody>
</table>
<p>태그를 복원한다고 해서 이미 보유한 이미지가 변경되지는 않습니다. 캐시된 복사본, 내부 미러, <code translate="no">latest</code>에서 생성된 프라이빗 태그, 이를 기반으로 빌드된 이미지 및 실행 중인 컨테이너에는 여전히 악성 코드가 포함될 수 있습니다.</p>
<p><strong>Google의 Docker Hub 캐시:</strong> 12월 31일 마지막 확인 당시 <code translate="no">mirror.gcr.io</code>는 여전히 <code translate="no">milvusdb/milvus-backup:latest</code>에 대해 악성 이미지를 제공하고 있었습니다. Google Kubernetes Engine 및 Cloud Build는 Docker Hub보다 이 캐시를 먼저 확인합니다. <code translate="no">latest</code> 대신 버전 태그를 사용하십시오.</p>
<p><strong>코드 동작 방식:</strong> 악성 프로그램은 컨테이너와 함께 시작되어 자격 증명을 수집하고 이를 외부 서버로 전송합니다. 이 작업은 약 6시간마다 반복됩니다. 다음 항목을 검색합니다:</p>
<ul>
<li>API 키 및 비밀번호를 포함한 환경 변수</li>
<li>Milvus 구성 파일 및 <code translate="no">.env</code> 파일</li>
<li>AWS, Google Cloud 및 Azure 자격 증명 파일, AWS 또는 Google Cloud 메타데이터 서비스의 임시 자격 증명</li>
<li>Kubernetes 서비스 계정 토큰, kubeconfig 파일 및 서비스 계정이 읽을 수 있는 모든 Secrets</li>
</ul>
<p>당사가 분석한 <code translate="no">milvusdb/milvus</code> 이미지에서는 원격 제어 또는 컨테이너 탈출 코드를 발견하지 못했습니다. 그럼에도 도난당한 자격 증명을 통해 공격자가 다른 시스템에 접근할 수 있습니다.</p>
<h2 id="Recommended-actions" class="common-anchor-header">권장 조치<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. 이미지를 실행하지 않고 확인하십시오.</strong> 다음 명령은 영향을 받은 이미지를 기반으로 빌드된 대부분의 이미지를 포함하여 악성 프로그램의 설정이 포함된 로컬 Docker 이미지를 나열합니다.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Kubernetes에서는 사용 중인 이미지를 나열하고 <a href="#Technical-details">기술 세부 사항</a>의 다이제스트와 비교하십시오.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>빈 결과는 현재 존재하는 항목만을 기준으로 합니다. 12월 22일까지의 풀 로그, CI 기록, 레지스트리 미러 및 배포 기록도 확인하십시오.</p><p><strong>2. 영향을 받은 워크로드를 격리하세요.</strong> 조사를 위해 이미지 다이제스트와 로그를 보관한 후 영향을 받은 컨테이너를 중지하세요. 이미지를 내려받기만 하고 실행하지 않았다면 호스트, 캐시, 미러에서 제거하세요.</p>
<p><strong>3. 자격 증명을 교체하세요.</strong> API 키, 데이터베이스 및 객체 스토리지 비밀번호, 클라우드 자격 증명, Kubernetes 서비스 계정 토큰 등 컨테이너가 접근할 수 있었던 모든 자격 증명을 교체하세요. <strong><code translate="no">milvus-operator:latest</code>를 실행했다면 해당 서비스 계정이 읽을 수 있었던 모든 Secret이 노출된 것으로 간주하세요. 여기에는 전체 클러스터가 포함될 수 있습니다.</strong></p>
<p><strong>4. 버전 태그로 재배포하세요.</strong> 영향을 받은 이미지를 베이스로 사용한 모든 이미지를 다시 빌드하세요. 이미지를 버전 태그 또는 검증된 다이제스트에 고정하고 <code translate="no">latest</code>를 사용하지 마세요.</p>
<p><strong>5. 12월 22일 이후의 로그를 검토하세요.</strong> 아래 네트워크 주소로의 연결, 예상치 못한 클라우드 자격 증명 사용, Kubernetes Secrets를 나열하는 요청을 찾아보세요.</p>
<h2 id="Our-response" class="common-anchor-header">당사의 대응<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>당사는 12월 31일 01:09 UTC에 신고를 접수했으며, 같은 날 02:52:45 UTC까지 6개 <code translate="no">latest</code> 태그를 모두 복원했습니다. 그 후 버전 태그가 지정된 이미지를 검토하고 악성 파일이 업로드된 시점을 추적했습니다.</p>
<table>
<thead>
<tr><th>시간 (UTC)</th><th>이벤트</th></tr>
</thead>
<tbody>
<tr><td>12월 22일, 09:08</td><td><code translate="no">milvus</code>용 첫 번째 악성 파일 업로드됨</td></tr>
<tr><td>12월 22일, 09:53–09:55</td><td><code translate="no">milvus</code>(두 번째 버전), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code>, <code translate="no">milvus-config-tool</code>용 악성 파일 업로드됨</td></tr>
<tr><td>12월 23일, 10:50</td><td><code translate="no">milvus-backup</code>용 두 번째 악성 버전 업로드됨</td></tr>
<tr><td>12월 31일, 02:52</td><td>6개 <code translate="no">latest</code> 태그 모두 복원됨</td></tr>
</tbody>
</table>
<p>당사는 여전히 무단 침입자가 어떻게 접근 권한을 획득했는지 조사 중입니다. <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 사고</a>도 12월 22일에 시작되었습니다. 당사는 두 사건의 연관성을 아직 확인하지 못했습니다.</p>
<h2 id="Technical-details" class="common-anchor-header">기술 세부 사항<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>지표</th><th>값</th></tr>
</thead>
<tbody>
<tr><td>악성 파일</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>환경 변수</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>네트워크 주소</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>당사가 분석한 <code translate="no">milvusdb/milvus</code> 이미지의 파일 SHA-256은 <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>입니다. 해시는 다른 이미지에서 다를 수 있습니다.</p>
<p><strong>이미지 다이제스트.</strong> 도구에 따라 인덱스 다이제스트 또는 <code translate="no">linux/amd64</code> 다이제스트가 표시될 수 있습니다. 확인을 위해 이러한 이미지를 내려받지 마세요.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, 첫 번째 버전<br>
인덱스: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, 두 번째 버전<br>
인덱스: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
인덱스: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, 첫 번째 버전<br>
인덱스: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, 두 번째 버전<br>
인덱스: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
인덱스 (보고됨): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (보고됨)<br>
인덱스: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (보고됨)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>이 목록은 완전하지 않을 수 있습니다. 나열되지 않은 다이제스트는 영향을 받은 기간 동안 <code translate="no">latest</code>에서 가져온 이미지가 안전하다는 것을 입증하지 않습니다.</p>
<h2 id="Contact" class="common-anchor-header">문의<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>일치 항목 또는 의심되는 침해 사고를 신고하려면 이미지 이름, 다이제스트 및 대략적인 사용 시간을 포함하여 <a href="mailto:security@zilliz.com">security@zilliz.com</a>으로 이메일을 보내주세요. 이메일이나 공개 GitHub 이슈에 자격 증명이나 기타 민감한 데이터를 포함하지 마십시오.</p>
<p>이번 사건과 사용자 여러분께 발생시킨 불편에 대해 진심으로 사과드립니다. 더 자세한 정보가 확인되는 대로 이 페이지를 업데이트하겠습니다.</p>
