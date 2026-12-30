---
id: pymilvus-3-0-6-security-advisory.md
title: 安全公告：PyMilvus Python SDK 供應鏈事件（3.0.6 和 3.1.0rc122）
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
desc: PyMilvus 3.0.6 和 3.1.0rc122 包含惡意程式碼。如果您安裝了任一版本，請升級至 3.0.7 並重建任何受影響的環境。
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>最後更新：2026年12月24日</em></p>
<p>2026年12月22日，一名未經授權者利用 PyMilvus 的 CI 帳號發佈了兩個包含惡意程式碼的 PyMilvus 版本（Milvus 的 Python SDK）。我們已移除這兩個版本、輪換該帳號的憑證，並加強了發佈管控。</p>
<p><strong>根據我們目前的調查，我們尚未發現任何證據顯示惡意程式碼成功傳輸了資料。</strong></p>
<blockquote>
<p><strong>如果您從 PyPI 安裝了 <code translate="no">pymilvus==3.0.6</code>，或從 TestPyPI 安裝了 <code translate="no">pymilvus==3.1.0rc122</code>，請升級至 PyMilvus 3.0.7 並重建所有受影響的環境。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影響<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>受影響</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code>（PyPI），上架時間不到40分鐘</li>
<li><code translate="no">pymilvus==3.1.0rc122</code>（TestPyPI）</li>
<li>12月22日 07:06 至 07:25 UTC 期間從 <code translate="no">master</code> 分支進行的原始碼安裝</li>
</ul>
<p><strong>不受影響</strong></p>
<ul>
<li>所有其他 PyMilvus 版本，包括 2.6.x</li>
<li>Milvus 伺服器，包括伺服器版本 3.0.6</li>
<li>Java、Go 和 Node.js SDK</li>
</ul>
<p>受影響的版本在匯入時，會嘗試讀取雲端服務、Git 與 AI 工具的環境變數和本機憑證。根據我們的分析，惡意程式碼中的一個錯誤導致它在傳送資料前就失敗了。<a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Upwind 的獨立沙箱測試</a>也得出相同的結論。</p>
<h2 id="Recommended-actions" class="common-anchor-header">建議措施<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果您從未安裝受影響的版本，則無需採取任何行動。否則，請完成以下步驟。</p>
<p><strong>1. 檢查您安裝的版本。</strong>請勿透過匯入 PyMilvus 來檢查，因為匯入受影響的版本會執行惡意程式碼。</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>同時請檢查 lockfile、容器映像和建置管線。像是 <code translate="no">langchain-milvus</code> 這類函式庫可能會將 PyMilvus 安裝為相依套件。</p>
<p><strong>2. 升級至 3.0.7。</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. 移除殘留的副本。</strong>更新 lockfile、重建受影響的映像和虛擬環境，並清除套件快取和內部鏡像。</p>
<p><strong>4. 輪換憑證以防萬一。</strong>如果匯入過受影響的版本，或不確定是否匯入，請輪換該環境中可存取的所有憑證。</p>
<h2 id="Our-response" class="common-anchor-header">我們的回應<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們於12月22日 07:41 UTC 收到通報。到 08:02 UTC 為止，我們已移除這兩個版本並輪換 CI 帳號的憑證。</p>
<p>事件發生時，建立 GitHub release 會觸發發佈至 PyPI，且沒有獨立的核准步驟。現在，每個正式版本都需要指定維護者的核准，且管理員無法繞過此要求。我們也限制了可建立、修改或刪除 release 標籤的人員。</p>
<p>如需詳細時間軸，請參閱<a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">PyMilvus 3.0.7 發佈說明</a>。</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">PyMilvus 3.0.7 的驗證<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我們從未受影響的 <code translate="no">3.0</code> 分支建置了 PyMilvus 3.0.7，比對兩個套件檔案與原始程式碼，並確認惡意程式碼不存在。若要驗證下載的檔案，請執行 <code translate="no">python -m pip hash &lt;file&gt;</code>，然後比對 SHA-256 值。</p>
<table>
<thead>
<tr><th>檔案</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">技術細節<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>項目</th><th>詳細資料</th></tr>
</thead>
<tbody>
<tr><td>網路位址</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>惡意檔案 <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256：<code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>3.0.6 的下載次數</td><td>2,624，根據<a href="https://clickpy.clickhouse.com/dashboard/pymilvus">公開的 PyPI 下載資料</a>。此數字可能包含自動化建置、鏡像和重複下載，並不能代表受影響的使用者人數。</td></tr>
</tbody>
</table>
<p>受影響套件的雜湊值列於 <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a> 中。如果您的日誌顯示曾連線至上述網路位址，請將該環境中的憑證視為已遭到入侵，並與我們聯絡。</p>
<h2 id="Contact" class="common-anchor-header">聯絡方式<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如有疑問或要通報疑似遭入侵的情況，請寄電子郵件至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>。請勿在電子郵件或公開的 GitHub issue 中包含憑證或其他敏感資料。</p>
<p>我們對此次事件及其為使用者造成的額外負擔深表歉意。我們感謝 Lidor Machluf 和 Upwind 資安研究團隊的即時通報與分析。</p>
