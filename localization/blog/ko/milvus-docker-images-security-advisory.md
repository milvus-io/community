---
id: milvus-docker-images-security-advisory.md
title: latest 태그가 지정된 6개 Milvus Docker 이미지에 대한 보안 권고
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  우리는 latest 태그가 지정된 6개의 Docker Hub 이미지에 대한 보고서를 조사하고 있습니다. 실행하기 전에 보고된 다이제스트와
  대조하여 풀(pull) 기록과 캐시된 이미지를 확인하십시오.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>2026년 12월 31일 · 조사 진행 중</em></p>
<p>우리는 2026년 12월 22~23일에 Docker Hub의 <code translate="no">milvusdb</code> 저장소 6곳에 잠재적으로 허가되지 않은 푸시가 있었다는 신고를 조사하고 있습니다. 이 신고는 <code translate="no">latest</code> 태그가 지정된 Linux AMD64(<code translate="no">linux/amd64</code>) 이미지에 관한 것입니다. 신고된 이미지에 무엇이 포함되어 있었는지 또는 데이터가 노출되었는지 여부는 독립적으로 확인하지 못했습니다.</p>
<p><strong>12월 22일 이후 아래 이미지 중 하나라도 풀(pull), 미러링, 빌드 또는 실행한 적이 있다면 해당 이미지를 다시 사용하기 전에 기록을 확인하세요.</strong> 태그나 다이제스트를 지정하지 않고 기본값인 <code translate="no">latest</code>로 배포한 경우도 포함됩니다. CI 러너, 레지스트리 미러, 태그를 다시 지정한 복사본도 확인하세요.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">어떤 이미지를 확인해야 하나요?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>위 날짜는 신고된 푸시를 의미합니다. 정확한 노출 기간은 확인되지 않았습니다. 아래 다이제스트는 신고에서 확인된 식별자입니다. 일치하는 내용이 있다면 조사가 필요합니다.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (인덱스)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (인덱스)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (인덱스)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (인덱스)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (인덱스)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (매니페스트)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>12월 31일, Docker Hub의 <code translate="no">latest</code> 태그 6개 모두 위에 신고된 것과 다른 다이제스트를 가리키고 있음을 확인했습니다. 새로 풀(pull)한다고 해서 이전에 사용한 이미지가 무엇인지 알 수는 없습니다. 태그가 변경된 후에도 캐시된 복사본과 이를 기반으로 빌드된 이미지는 남아 있을 수 있습니다.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">컨테이너를 실행하지 않고 확인하는 방법<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>먼저 기록을 보존하세요.</strong> 풀 로그, 이미지 참조, CI 빌드 기록, 레지스트리 감사 로그, 배포 기록을 보관하세요. 의심되는 이미지를 확인하기 위해 풀하거나 실행하지 마세요.</p></li>
<li><p><strong>로컬 복사본을 확인하세요.</strong> Docker를 사용한다면 호스트에 이미 존재하는 이미지를 나열하세요. 이 명령은 이미지를 풀하거나 실행하지 않습니다. 결과가 비어 있어도 이전 사용을 배제할 수는 없습니다.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>같은 유형의 다이제스트를 비교하세요.</strong> 멀티 플랫폼 인덱스는 별도의 플랫폼 매니페스트를 가리킵니다. Kubernetes 이미지 ID나 로컬 Docker 이미지 ID는 인덱스 다이제스트와 다를 수 있습니다. 플랫폼 다이제스트만 있는 경우 레지스트리 또는 빌드 기록을 사용하여 상위 인덱스를 식별하세요. 다이제스트가 없거나 다른 유형이면 결과는 확인되지 않은 상태로 남습니다. <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">Docker 이미지 다이제스트가 작동하는 방식</a>을 참조하세요.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">일치하는 항목을 찾았거나 노출을 배제할 수 없는 경우<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>검증할 수 없는 복사본의 사용을 중지하세요. 새 배포의 경우 신뢰할 수 있는 릴리스 기록과 일치하는 다이제스트를 사용하세요.</p><ul>
<li><strong>가져오기 또는 캐시만 된 경우.</strong> 일치하는 복사본을 격리하고 조사를 위해 메타데이터를 보존하세요. 가져오기만으로는 컨테이너가 실행되었음을 확인할 수 없습니다.</li>
<li><strong>빌드에 사용된 경우.</strong> 파생된 이미지와 해당 이미지가 배포된 위치를 식별하세요. 클린 환경에서 다시 빌드하세요. 빌드 단계가 이미지의 코드를 실행한 경우, 다음 단계를 빌드 환경에도 적용하세요.</li>
<li><strong>이미지를 실행했거나 실행을 배제할 수 없는 경우.</strong> 보안 팀을 참여시키고, 영향을 받은 워크로드를 격리하며, 증거를 보존하세요. 액세스 로그를 검토하고, 해당 워크로드에 사용 가능한 자격 증명을 폐기하거나 교체한 다음, 검증된 이미지로 재배포하세요.</li>
</ul>
<p>이번 조사는 <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus Python SDK 보안 권고</a>와 별개입니다. 두 보고서 사이의 연관성은 확인하지 못했습니다.</p>
<h2 id="Contact" class="common-anchor-header">연락처<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이미지 이름, 다이제스트, 플랫폼, 그리고 시간대를 포함한 대략적인 가져오기 또는 실행 시간을 <a href="mailto:security@zilliz.com">security@zilliz.com</a>으로 이메일로 보내주세요. 자격 증명, 원시 로그 및 기타 민감한 정보는 포함하지 마십시오. 세부 사항을 더 확인하는 대로 이 페이지를 업데이트하겠습니다.</p>
