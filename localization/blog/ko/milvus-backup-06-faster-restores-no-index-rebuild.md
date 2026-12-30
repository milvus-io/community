---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: 더 빠른 복원, 인덱스 재구축 불필요'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6은 데이터와 함께 인덱스도 복원하므로 컬렉션을 즉시 로드할 수 있습니다. 새로운 기능, 사용 방법, 업그레이드
  방법을 확인해 보세요.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Milvus 컬렉션을 복원할 때 데이터를 되찾는 것은 기다림의 일부에 불과합니다. 누군가 검색을 수행하려면 먼저 인덱스를 다시 구축해야 하며, 대규모 컬렉션의 경우 이 과정이 오래 걸릴 수 있습니다.</p>
<p><strong>Milvus Backup 0.6은 데이터와 함께 인덱스도 저장합니다.</strong> Milvus 3.0.1 이상에서는 복원 시 둘 다 복구되며 컬렉션을 바로 로드할 수 있습니다. 테스트 결과 복원 속도도 1.6배 빨라졌습니다.</p>
<p>Milvus Backup 0.6은 설정도 더 간편해졌습니다. 구성 파일이 더 명확해졌고 일반적인 백업 작업을 위한 사전 설정이 포함되어 있습니다.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6의 새로운 기능<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">데이터와 함께 인덱스도 복원됩니다</h3><p>지금까지 Milvus Backup은 데이터와 각 인덱스 정의를 저장했습니다. 컬렉션을 복원하려면 Milvus가 데이터를 행 단위로 가져오고 인덱스를 다시 구축해야 했습니다. Milvus Backup 0.6은 인덱스 파일을 포함하는 스냅샷 포맷을 추가하여 복원 시 파일을 다시 복사하기만 하면 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>binlog 백업 복원과 스냅샷 백업 복원 비교</span>
  </span>
</p>
<p>두 포맷 모두에서 동일한 세 개의 컬렉션을 복원했습니다. 각 컬렉션은 768차원의 벡터 1,000만 개를 포함했습니다.</p>
<table>
<thead>
<tr><th></th><th>Binlog 포맷</th><th>새 스냅샷 포맷</th></tr>
</thead>
<tbody>
<tr><td>복원 시간</td><td>505초</td><td>324초</td></tr>
<tr><td>복원된 데이터</td><td>92GB</td><td>92GB</td></tr>
<tr><td>복원된 인덱스</td><td>없음. 여전히 다시 구축해야 했습니다.</td><td>32GB</td></tr>
</tbody>
</table>
<p><em>Milvus Backup 0.6.0 및 Milvus 3.0.1로 테스트했습니다.</em></p>
<p>Milvus 3.0에서 Milvus Backup은 기본적으로 스냅샷 포맷을 사용합니다. 이 백업은 인덱스를 포함하고 동일한 스토리지 서비스로 복원해야 하므로 더 많은 공간을 차지합니다. 다른 클라우드 제공업체로 이동하는 경우 백업 생성 시 <code translate="no">--format binlog</code>를 추가하세요.</p>
<p>Milvus 2.5 및 2.6에서는 백업이 binlog 포맷으로 유지되지만 복원은 여전히 더 빨라질 수 있습니다. Milvus Backup 0.6.1 이상은 많은 소규모 가져오기 작업을 더 적은 수의 대규모 작업으로 결합합니다.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">설정이 더 간편해졌습니다</h3><p><strong>더 명확한 구성 파일.</strong> 설정은 이제 제어 대상별로 그룹화됩니다: Milvus 연결, Milvus가 사용하는 스토리지, 백업이 저장되는 위치입니다. 숫자 코드는 단어가 되어 <code translate="no">tlsMode: 1</code>이 이제 <code translate="no">tlsMode: server</code>가 되었습니다. 설정이 예상대로 작동하지 않으면 <code translate="no">config show</code>를 통해 해당 값과 값의 출처를 확인할 수 있습니다.</p>
<p><strong>일반적인 작업을 위한 사전 설정.</strong> <code translate="no">create</code> 명령에 백업 용도를 알려주면 적절한 옵션이 자동으로 선택됩니다:</p>
<ul>
<li><p><code translate="no">--for clone</code>은 데이터를 다른 클러스터에 복사합니다.</p></li>
<li><p><code translate="no">--for archive</code>는 가장 광범위한 호환성을 위해 binlog 포맷으로 백업을 장기 보관합니다.</p></li>
<li><p><code translate="no">--for secondary</code>는 복제를 위한 보조 클러스터를 설정합니다.</p></li>
</ul>
<p><strong>진행률 표시줄.</strong> Milvus Backup 0.6.1부터 <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code>, <code translate="no">migrate</code> 명령이 터미널에서 진행률을 표시합니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6 사용 방법<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>다음 단계는 <code translate="no">demo_vectors</code>라는 컬렉션을 백업하고 복사본으로 복원하여 원본이 변경되지 않도록 합니다. 인덱스와 함께 복원하려면 Milvus 3.0.8 이상을 권장합니다.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">1단계: Milvus Backup 설치</h3><p><a href="https://github.com/zilliztech/milvus-backup/releases">릴리스 페이지</a>에서 최신 버전을 다운로드하거나 macOS에서 Homebrew를 사용하세요:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">2단계: 구성 파일 설정</h3><p><a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">샘플 구성</a>을 <code translate="no">backup-v2.yaml</code>로 저장합니다. 그런 다음 Milvus 주소, Milvus가 사용하는 스토리지, 백업 저장 위치를 입력합니다.</p>
<p>이미 Milvus Backup을 사용 중이라면 아래 업그레이드 섹션에 설명된 대로 기존 파일을 변환하세요.</p>
<p>그런 다음 Milvus Backup이 Milvus 및 스토리지에 연결할 수 있는지 확인합니다:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">3단계: 컬렉션 백업</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">4단계: 복사본 복원 및 확인</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>이렇게 하면 <code translate="no">demo_vectors_recover</code>라는 컬렉션이 생성됩니다. Milvus 2.x에서는 복원의 일부로 인덱스를 다시 구축하도록 <code translate="no">--rebuild_index</code>를 추가하세요.</p>
<p>새 컬렉션을 로드하고 원본과 행 수를 비교한 다음 두 컬렉션에서 몇 가지 검색을 실행합니다. 복원을 시작한 시점부터 첫 번째 검색 결과가 나올 때까지의 시간을 기록해 두세요. 이것이 실제 복구에 걸리는 시간이기 때문입니다.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6으로 업그레이드하는 방법<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus Backup을 업그레이드해도 Milvus 데이터베이스는 변경되지 않으며 이전 백업도 계속 복원할 수 있습니다. Milvus Backup 0.6을 별도의 디렉터리에 설치하고 새 버전을 테스트할 때까지 이전 버전을 유지하세요.</p>
<p>다음 단계는 Milvus Backup 0.5를 기준으로 작성되었습니다. 이전 버전을 사용하는 경우 동일한 단계를 따르고, 전환하기 전에 기존 백업 중 하나를 복원할 수 있는지 확인하세요.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">1단계: 구성 파일 변환</h3><p>Milvus Backup 0.6은 기존 구성 파일을 계속 읽을 수 있지만 이전 형식에 대한 지원은 이후 릴리스에서 제거될 예정입니다. 각 설정을 수동으로 다시 작성할 필요는 없습니다. 대신 마이그레이션 명령을 실행하세요:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>이 명령은 새 구성 파일과 마이그레이션 보고서를 생성합니다. 보고서에는 환경 변수 변경과 같이 수동 조정이 필요한 변경 사항이 나열됩니다. 새 형식은 <code translate="no">MILVUS_USER</code>, <code translate="no">MILVUS_PASSWORD</code>와 같은 환경 변수의 자격 증명만 허용하므로 다른 설정은 파일로 이동하세요.</p>
<p>마이그레이션 후 다음 명령을 실행하여 실제 적용된 구성과 각 값의 출처를 확인합니다:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>값이 예상과 다른 경우 먼저 더 높은 우선순위의 설정이 해당 값을 재정의하는지 확인하세요. 설정 우선순위는 높은 순에서 낮은 순으로 다음과 같습니다:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">2단계: 스크립트 업데이트</h3><p>Milvus Backup 0.6은 더 이상 다음 이전 플래그를 허용하지 않습니다:</p>
<table>
<thead>
<tr><th>명령</th><th>제거된 플래그</th><th>대신 사용할 것</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>세 가지 변경 사항은 오류를 발생시키지 않으므로 직접 확인해야 합니다:</p>
<ul>
<li><p><code translate="no">restore</code>에서 <code translate="no">--filter</code>는 원래 이름이 아닌 <code translate="no">demo_vectors_recover</code>와 같은 새 컬렉션 이름을 받습니다.</p></li>
<li><p>Milvus 3.0에서 새 백업은 스냅샷 포맷을 사용합니다. binlog 포맷을 유지하려면 <code translate="no">--format binlog</code>를 추가하세요.</p></li>
<li><p>외부 컬렉션은 백업 중에 건너뜁니다.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">3단계: 전환 전에 컬렉션 하나를 테스트</h3><p>이전 섹션의 단계에 따라 새 버전으로 단일 컬렉션을 백업하고 복원합니다. 복원된 복사본이 정상으로 확인되면 예약된 작업을 Milvus Backup 0.6으로 이동하세요. 이전 백업은 스냅샷 포맷으로 변환되지 않으므로 더 빠른 복원을 위해 새 백업을 생성하세요.</p>
<p><a href="https://milvus.io/docs/milvus_backup_upgrade.md">업그레이드 가이드</a>에서 더 자세한 내용을 다루며, <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">릴리스 노트</a>에 모든 변경 사항이 나열되어 있습니다. 저희는 이미 스냅샷 복원을 더 빠르게 만들기 위한 작업을 진행 중입니다. 다음에 추가되었으면 하는 기능이 있다면 <a href="https://github.com/zilliztech/milvus-backup/issues">GitHub에서 알려주세요</a>.</p>
