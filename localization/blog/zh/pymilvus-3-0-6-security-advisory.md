---
id: pymilvus-3-0-6-security-advisory.md
title: 安全公告：PyMilvus Python SDK 供应链事件（3.0.6 和 3.1.0rc122）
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
desc: PyMilvus 3.0.6 和 3.1.0rc122 包含恶意代码。如果您安装了任一版本，请升级到 3.0.7 并重建任何受影响的环境。
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>最后更新：2026年12月24日</em></p>
<p>2026年12月22日，一个未授权方使用 PyMilvus CI 账户发布了两个包含恶意代码的 PyMilvus 版本。PyMilvus 是 Milvus 的 Python SDK。我们已删除这两个版本，轮换该账户的凭据，并加强了版本发布控制。</p>
<p><strong>根据我们迄今为止的调查，我们没有发现任何证据表明恶意代码成功传输了任何数据。</strong></p>
<blockquote>
<p><strong>如果你从 PyPI 安装了 <code translate="no">pymilvus==3.0.6</code>，或从 TestPyPI 安装了 <code translate="no">pymilvus==3.1.0rc122</code>，请升级到 PyMilvus 3.0.7 并重新构建所有受影响的环境。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影响<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>受影响</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI)，发布不到40分钟</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>12月22日 07:06 至 07:25 UTC 期间从 <code translate="no">master</code> 分支进行的源码安装</li>
</ul>
<p><strong>不受影响</strong></p>
<ul>
<li>所有其他 PyMilvus 版本，包括 2.6.x</li>
<li>Milvus 服务端，包括服务端版本 3.0.6</li>
<li>Java、Go 和 Node.js SDK</li>
</ul>
<p>在导入时，受影响版本会尝试读取云服务、Git 和 AI 工具的环境变量及本地凭据。在我们的分析中，恶意代码中的一个错误导致它在发送数据之前就失败了。<a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Upwind 的独立沙箱测试</a>也得出了相同的结论。</p>
<h2 id="Recommended-actions" class="common-anchor-header">建议操作<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如果你从未安装过受影响版本，则无需采取任何操作。否则，请完成以下步骤。</p>
<p><strong>1. 检查你安装的版本。</strong>不要通过导入 PyMilvus 来检查，因为导入受影响版本会运行恶意代码。</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>同时检查锁文件、容器镜像和构建流水线。诸如 <code translate="no">langchain-milvus</code> 之类的库可能会将 PyMilvus 作为依赖项安装。</p>
<p><strong>2. 升级到 3.0.7。</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. 删除剩余的副本。</strong>更新锁文件，重新构建受影响的镜像和虚拟环境，并清除包缓存和内部镜像。</p>
<p><strong>4. 作为预防措施，轮换凭据。</strong>如果导入过受影响版本，或者你无法确定，请轮换该环境中可访问的所有凭据。</p>
<h2 id="Our-response" class="common-anchor-header">我们的响应<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们在12月22日 07:41 UTC 收到报告。到 08:02 UTC，我们已删除这两个版本并轮换了 CI 账户的凭据。</p>
<p>事件发生时，创建 GitHub release 会触发发布到 PyPI，无需单独的审批步骤。现在，每个生产版本都必须获得指定维护者的批准，管理员也无法绕过这一要求。我们还限制了可以创建、更改或删除 release 标签的人员。</p>
<p>有关详细时间线，请参阅 <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">PyMilvus 3.0.7 版本说明</a>。</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">PyMilvus 3.0.7 的验证<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们从不受影响的 <code translate="no">3.0</code> 分支构建了 PyMilvus 3.0.7，对照源代码验证了两个包文件，并确认恶意代码不存在。要验证下载的文件，请运行 <code translate="no">python -m pip hash &lt;文件&gt;</code> 并比较 SHA-256 值。</p>
<table>
<thead>
<tr><th>文件</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">技术细节<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>项目</th><th>详情</th></tr>
</thead>
<tbody>
<tr><td>网络地址</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>恶意文件 <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256：<code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>3.0.6 的下载量</td><td>2,624，根据<a href="https://clickpy.clickhouse.com/dashboard/pymilvus">公开的 PyPI 下载数据</a>。此数量可能包括自动化构建、镜像和重复下载。它并不代表受影响用户的数量。</td></tr>
</tbody>
</table>
<p>受影响包的哈希值列在 <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a> 中。如果你的日志显示与上述网络地址有连接，请将该环境中的凭据视为已泄露并联系我们。</p>
<h2 id="Contact" class="common-anchor-header">联系我们<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如有疑问或要报告疑似泄露事件，请发送邮件至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>。请勿在邮件或公开的 GitHub issue 中包含凭据或其他敏感数据。</p>
<p>我们对此次事件及其给用户带来的额外工作深表歉意。我们感谢 Lidor Machluf 和 Upwind 安全研究团队的及时报告与分析。</p>
