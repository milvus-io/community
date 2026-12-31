---
id: milvus-docker-images-security-advisory.md
title: >-
  <p>安全公告：標記為 <code>latest</code> 的 Milvus Docker 映像（2026 年 12 月 22 日至 31 日）</p>


  <p>我們發布此安全公告，旨在告知您於上述日期發布在 Docker Hub 上、標記為 <code>latest</code> 的 Docker
  映像可能包含嚴重漏洞。如果您正在使用這些映像，請立即採取行動。</p>
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security Advisory: Milvus Docker Images Tagged latest'
desc: >-
  某些標記為「latest」的 Milvus Docker 映像在 2026 年 12 月 22 日至 31
  日期間包含了竊取憑證的程式碼。如果您僅使用了官方版本標籤，則無需採取任何行動。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>最後更新：2026年12月31日。我們的調查仍在進行中。</em></p>
<p>在2026年12月22日至31日期間，未經授權的一方以 <code translate="no">latest</code> 標籤將惡意映像檔推送到 Docker Hub 上的 <code translate="no">milvusdb</code> 儲存庫。這些映像檔包含竊取憑證的程式碼。我們已在12月31日 02:52:45 UTC 恢復了 <code translate="no">latest</code> 標籤。</p>
<p><strong>如果您只使用了官方版本標籤，例如 <code translate="no">milvusdb/milvus:v3.0.8</code>，則無需採取任何行動。</strong>我們在檢查過的版本標籤映像檔中未發現惡意程式碼。</p>
<blockquote>
<p><strong>如果您在此期間執行過受影響的 <code translate="no">latest</code> 映像檔，或不確定是否受影響，請停止容器並輪換它可能存取過的所有憑證。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影響<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>受影響：</strong>在<strong>2026年12月22日 09:08 UTC 至12月31日 02:52:45 UTC</strong>期間，使用 <code translate="no">latest</code> 標籤或未指定標籤所拉取的 <code translate="no">linux/amd64</code> 映像檔。</p>
<table>
<thead>
<tr><th>映像檔</th><th>狀態</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>已確認包含惡意程式碼</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>已確認包含惡意程式碼</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>已確認包含惡意程式碼</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>已確認包含惡意程式碼</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>已向我們回報，尚未確認。請視為受影響</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>已向我們回報，尚未確認。請視為受影響</td></tr>
</tbody>
</table>
<p>恢復標籤不會改變您已擁有的映像檔。快取副本、內部鏡像、由 <code translate="no">latest</code> 建立的私人標籤、基於它建置的映像檔以及正在執行的容器，仍可能包含惡意程式碼。</p>
<p><strong>此惡意程式碼的作用：</strong>惡意程式會隨容器啟動，收集憑證並將它們傳送到外部伺服器。大約每六小時重複一次。它會搜尋：</p>
<ul>
<li>環境變數，包括 API 金鑰和密碼</li>
<li>Milvus 設定檔和 <code translate="no">.env</code> 檔案</li>
<li>AWS、Google Cloud 和 Azure 的憑證檔案，以及來自 AWS 或 Google Cloud 中繼服務的臨時憑證</li>
<li>Kubernetes 服務帳戶令牌、kubeconfig 檔案，以及服務帳戶可以讀取的任何 Secrets</li>
</ul>
<p>在我們分析的 <code translate="no">milvusdb/milvus</code> 映像檔中，我們沒有發現遠端控制或容器逃逸的程式碼。被竊取的憑證仍可能讓攻擊者存取其他系統。</p>
<h2 id="Recommended-actions" class="common-anchor-header">建議行動<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. 在不執行的情況下檢查您的映像檔。</strong>此命令會列出本機 Docker 映像檔中帶有惡意程式設定（包括大部分基於受影響映像檔所建置的映像檔）。</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>在 Kubernetes 上，列出使用中的映像檔，並與<a href="#Technical-details">技術詳細資料</a>下方的摘要（digest）進行比對。</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>空結果僅涵蓋目前內容。請同時檢查自12月22日以來的拉取日誌、CI 紀錄、登錄檔鏡像和部署歷史。</p>
<p><strong>2. 控制受影響的工作負載。</strong>保留映像檔的 digest 和日誌以供調查，然後停止受影響的容器。如果您只是拉取了映像檔但從未執行，請從主機、快取和鏡像中移除它。</p><p><strong>3. 輪替憑證。</strong>輪替容器可存取的所有項目，包括 API 金鑰、資料庫與物件儲存密碼、雲端憑證，以及 Kubernetes 服務帳號權杖。<strong>如果你執行過 <code translate="no">milvus-operator:latest</code>，請將服務帳號可讀取的所有 Secret 視為已暴露，這可能包括整個叢集。</strong></p>
<p><strong>4. 從版本標籤重新部署。</strong>重建任何以受影響映像檔為基礎的映像檔。將映像檔固定到版本標籤或經過驗證的映像摘要，並避免使用 <code translate="no">latest</code>。</p>
<p><strong>5. 從 12 月 22 日起檢視你的日誌。</strong>尋找下列網路位址的連線、雲端憑證的異常使用，以及列出 Kubernetes Secrets 的請求。</p>
<h2 id="Our-response" class="common-anchor-header">我們的回應<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們在 12 月 31 日 01:09 UTC 接獲通報，並於同一天 02:52:45 UTC 前還原了所有六個 <code translate="no">latest</code> 標籤。接著我們審查了帶有版本標籤的映像檔，並追蹤了惡意檔案的上傳時間。</p><table>
<thead>
<tr><th>時間 (UTC)</th><th>事件</th></tr>
</thead>
<tbody>
<tr><td>12月22日 09:08</td><td>第一個針對 <code translate="no">milvus</code> 的惡意檔案已上傳</td></tr>
<tr><td>12月22日 09:53–09:55</td><td>已上傳針對 <code translate="no">milvus</code>（第二版）、<code translate="no">milvus-operator</code>、<code translate="no">milvus-backup</code> 及 <code translate="no">milvus-config-tool</code> 的惡意檔案</td></tr>
<tr><td>12月23日 10:50</td><td><code translate="no">milvus-backup</code> 的第二個惡意版本已上傳</td></tr>
<tr><td>12月31日 02:52</td><td>所有六個 <code translate="no">latest</code> 標籤已還原</td></tr>
</tbody>
</table>
<p>我們仍在調查未經授權的一方是如何取得存取權限的。<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 事件</a>也始於 12月22日。我們尚未確認兩者是否相關。</p>
<h2 id="Technical-details" class="common-anchor-header">技術細節<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>指標</th><th>數值</th></tr>
</thead>
<tbody>
<tr><td>惡意檔案</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>環境變數</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>網路位址</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table><p>我們所分析的 <code translate="no">milvusdb/milvus</code> 映像檔中，該檔案的 SHA-256 為 <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>。其他映像檔中的雜湊值可能有所不同。</p>
<p><strong>映像摘要。</strong>您的工具可能會顯示索引摘要或 <code translate="no">linux/amd64</code> 摘要。請勿拉取這些映像檔來進行檢查。</p><ul>
<li><code translate="no">milvusdb/milvus</code>，第一個版本<br>
索引：<code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64：<code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>，第二個版本<br>
索引：<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64：<code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
索引：<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64：<code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>，第一個版本<br>
索引：<code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64：<code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>，第二個版本<br>
索引：<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64：<code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
索引（據回報）：<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64：<code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code>（據回報）<br>
索引：<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code>（據回報）<br>
amd64：<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>此清單可能並不完整。未列出的摘要並不代表在受影響期間從 <code translate="no">latest</code> 取得的映像就是安全的。</p>
<h2 id="Contact" class="common-anchor-header">聯絡我們<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>若要回報相符的映像或疑似遭到入侵的情況，請寄電子郵件至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>，並附上映像名稱、摘要以及大約的使用時間。請勿在電子郵件或公開的 GitHub issue 中包含憑證或其他敏感資料。</p>
<p>我們對此事件以及為使用者所造成的工作負擔致上最誠摯的歉意。我們會在獲得更多資訊後更新此頁面。</p>
