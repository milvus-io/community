---
id: milvus-docker-images-security-advisory.md
title: 六個標記為 latest 的 Milvus Docker 映像檔的安全公告
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: 我們正在調查一份關於六個標記為 latest 的 Docker Hub 映像的報告。在執行它們之前，請對照已回報的摘要檢查您的拉取記錄和快取映像。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>2026 年 12 月 31 日 · 調查進行中</em></p>
<p>我們正在調查一項關於 2026 年 12 月 22 日至 23 日期間，Docker Hub 上六個 <code translate="no">milvusdb</code> 儲存庫可能遭到未授權推送的報告。該報告涉及標示為 <code translate="no">latest</code> 的 Linux AMD64（<code translate="no">linux/amd64</code>）映像檔。我們尚未獨立確認所報告的映像檔內容，也未確認其是否暴露了任何資料。</p>
<p><strong>如果您從 12 月 22 日起曾拉取、鏡像、從中建置或執行以下任何映像檔，請在再次使用這些映像檔之前檢查您的記錄。</strong>請務必納入未指定標籤或摘要、因而預設為 <code translate="no">latest</code> 的部署。也請檢查 CI 執行器、登錄檔鏡像及重新標記的副本。</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">我應該檢查哪些映像檔？<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上述日期指的是所報告的推送時間。我們尚未確定確切的暴露時間範圍。以下摘要是報告中的識別碼。若有相符項目，即需要展開調查。</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code>（索引）<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code>（索引）<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code>（索引）<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code>（索引）<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code>（索引）<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code>（清單）<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>在 12 月 31 日，我們確認 Docker Hub 上所有六個 <code translate="no">latest</code> 標籤皆指向與上述報告不同的摘要。僅憑重新拉取，無法判斷您先前使用的是哪個映像檔。在標籤變更後，快取副本及從中建置的映像檔仍可能留存。</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">如何在不啟動容器的情況下進行檢查<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>請先保存您的記錄。</strong>保留拉取日誌、映像檔參照、CI 建置記錄、登錄檔稽核日誌及部署歷史。避免為檢查而拉取或執行可疑映像檔。</p></li>
<li><p><strong>檢查本機副本。</strong>如果您使用 Docker，請列出主機上已有的映像檔。此指令不會拉取或啟動映像檔。結果為空白時，也無法排除先前使用的可能性。</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>請比較相同類型的摘要。</strong>多平台索引指向各自獨立的平台清單。Kubernetes 映像檔 ID 或本機 Docker 映像檔 ID 可能與索引摘要不同。如果您只有平台摘要，請使用您的登錄檔或建置記錄來識別上層索引。若缺少摘要或摘要類型不同，則無法確認結果。請參閱 <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">Docker 映像檔摘要的運作方式</a>。</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">如果找到相符項目或無法排除暴露風險，該怎麼做<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>請暫停使用任何您無法驗證的副本。對於新的部署，請使用已針對可信發布記錄驗證過的摘要。</p><ul>
<li><strong>僅拉取或快取。</strong> 隔離相符的副本並保留其中繼資料以供調查。僅拉取本身並不能證明容器曾執行。</li>
<li><strong>用於建置。</strong> 識別衍生的映像檔及其部署位置。在乾淨的環境中重建它們。如果建置步驟執行了來自該映像檔的程式碼，也請對建置環境套用下一步。</li>
<li><strong>已執行該映像檔，或無法排除執行可能性。</strong> 請讓您的安全團隊介入，隔離受影響的工作負載並保存證據。檢閱存取日誌，撤銷或輪換這些工作負載可用的憑證，並從已驗證的映像檔重新部署。</li>
</ul>
<p>此調查與 <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus Python SDK 安全公告</a> 分開處理。我們尚未確定這兩份報告之間存在關聯。</p>
<h2 id="Contact" class="common-anchor-header">聯絡我們<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>請寄送電子郵件至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>，並提供映像檔名稱、映像摘要、平台以及大約的拉取或執行時間（含時區）。請勿包含憑證、原始日誌及其他敏感資訊。當我們驗證更多細節後，會更新此頁面。</p>
