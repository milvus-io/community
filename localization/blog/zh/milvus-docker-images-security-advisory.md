---
id: milvus-docker-images-security-advisory.md
title: >-
  I cannot check whether you used a Milvus Docker image tagged “latest” between
  December 22 and 31, 2026. I have no access to your system, Docker history, or
  any logs. Also, that date range is in the future—if you meant a past period,
  please clarify.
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
  部分标记为 “latest” 的 Milvus Docker 镜像在 2026 年 12 月 22 日至 31
  日期间包含窃取凭据的代码。如果您仅使用了官方版本标签，则无需采取任何操作。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>最后更新：2026 年 12 月 31 日。我们正在持续调查。</em></p>
<p>在 2026 年 12 月 22 日至 31 日期间，未经授权的一方以 <code translate="no">latest</code> 标签向 Docker Hub 上的 <code translate="no">milvusdb</code> 仓库推送了恶意镜像。这些镜像包含窃取凭据的代码。我们已于 12 月 31 日 02:52:45 UTC 恢复了 <code translate="no">latest</code> 标签。</p>
<p><strong>如果您只使用了官方版本标签，例如 <code translate="no">milvusdb/milvus:v3.0.8</code>，则无需采取任何操作。</strong> 在我们检查的带版本标签的镜像中未发现恶意代码。</p>
<blockquote>
<p><strong>如果您在此期间运行了受影响的 <code translate="no">latest</code> 镜像，或者无法排除这种可能，请停止容器并轮换该容器可能访问到的所有凭据。</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">影响<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>受影响范围：</strong> 在 <strong>2026 年 12 月 22 日 09:08 UTC 至 12 月 31 日 02:52:45 UTC</strong> 期间，使用 <code translate="no">latest</code> 标签或未指定标签拉取的 <code translate="no">linux/amd64</code> 镜像。</p>
<table>
<thead>
<tr><th>镜像</th><th>状态</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>已确认包含恶意代码</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>已确认包含恶意代码</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>已确认包含恶意代码</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>已确认包含恶意代码</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>已向我们报告，尚未确认。请按受影响处理</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>已向我们报告，尚未确认。请按受影响处理</td></tr>
</tbody>
</table>
<p>恢复标签并不会改变您已有的镜像。缓存的副本、内部镜像、从 <code translate="no">latest</code> 创建的私有标签、基于该镜像构建的镜像以及正在运行的容器中仍可能包含恶意代码。</p>
<p><strong>Google 的 Docker Hub 缓存：</strong> 我们最后一次在 12 月 31 日检查时，<code translate="no">mirror.gcr.io</code> 仍在为 <code translate="no">milvusdb/milvus-backup:latest</code> 提供恶意镜像。Google Kubernetes Engine 和 Cloud Build 会先于 Docker Hub 检查此缓存。请使用版本标签而不是 <code translate="no">latest</code>。</p>
<p><strong>恶意代码的行为：</strong> 该恶意程序随容器启动，收集凭据并将其发送到外部服务器。大约每六小时重复一次。它会查找：</p>
<ul>
<li>环境变量，包括 API 密钥和密码</li>
<li>Milvus 配置文件和 <code translate="no">.env</code> 文件</li>
<li>AWS、Google Cloud 和 Azure 的凭据文件，以及来自 AWS 或 Google Cloud 元数据服务的临时凭据</li>
<li>Kubernetes 服务账号令牌、kubeconfig 文件以及服务账号可读取的任何 Secrets</li>
</ul>
<p>在我们分析的 <code translate="no">milvusdb/milvus</code> 镜像中，未发现用于远程控制或容器逃逸的代码。但被盗的凭据仍可能让攻击者访问其他系统。</p>
<h2 id="Recommended-actions" class="common-anchor-header">建议操作<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. 在不运行镜像的情况下进行检查。</strong> 以下命令会列出带有该恶意程序配置的本地 Docker 镜像，包括大多数基于受影响镜像构建的镜像。</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>在 Kubernetes 上，列出正在使用的镜像，并与 <a href="#Technical-details">技术详情</a>中的摘要进行比较。</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>空结果仅覆盖当前存在的内容。还应检查 12 月 22 日以来的拉取日志、CI 记录、镜像仓库和部署历史。</p><p><strong>2. 隔离受影响的工作负载。</strong> 保留镜像摘要和日志以供调查，然后停止受影响的容器。如果你只是拉取了镜像但从未运行过，请将其从主机、缓存和镜像仓库中移除。</p>
<p><strong>3. 轮换凭证。</strong> 轮换容器可能接触到的一切凭证，包括 API 密钥、数据库和对象存储密码、云凭证以及 Kubernetes 服务账户令牌。<strong>如果你运行了 <code translate="no">milvus-operator:latest</code>，请将其服务账户可能读取到的所有 Secret 视为已暴露，这可能包括整个集群。</strong></p>
<p><strong>4. 使用版本标签重新部署。</strong> 重新构建任何以受影响镜像为基础镜像的镜像。将镜像固定到版本标签或经过验证的摘要，并避免使用 <code translate="no">latest</code>。</p>
<p><strong>5. 从 12 月 22 日起审查你的日志。</strong> 查找与以下网络地址的连接、云凭证的意外使用，以及列出 Kubernetes Secrets 的请求。</p>
<h2 id="Our-response" class="common-anchor-header">我们的响应<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们于 12 月 31 日 01:09 UTC 收到报告，并于当天 02:52:45 UTC 恢复了全部六个 <code translate="no">latest</code> 标签。随后，我们审查了带有版本标签的镜像，并追踪了恶意文件的上传时间。</p>
<table>
<thead>
<tr><th>时间（UTC）</th><th>事件</th></tr>
</thead>
<tbody>
<tr><td>12 月 22 日 09:08</td><td>为 <code translate="no">milvus</code> 上传了首个恶意文件</td></tr>
<tr><td>12 月 22 日 09:53–09:55</td><td>为 <code translate="no">milvus</code>（第二个版本）、<code translate="no">milvus-operator</code>、<code translate="no">milvus-backup</code> 和 <code translate="no">milvus-config-tool</code> 上传了恶意文件</td></tr>
<tr><td>12 月 23 日 10:50</td><td>为 <code translate="no">milvus-backup</code> 上传了第二个恶意版本</td></tr>
<tr><td>12 月 31 日 02:52</td><td>所有六个 <code translate="no">latest</code> 标签均已恢复</td></tr>
</tbody>
</table>
<p>我们仍在调查未授权方是如何获得访问权限的。<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus 事件</a>也始于 12 月 22 日。我们尚未确定这两者是否有关联。</p>
<h2 id="Technical-details" class="common-anchor-header">技术细节<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>指标</th><th>值</th></tr>
</thead>
<tbody>
<tr><td>恶意文件</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>环境变量</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>网络地址</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>在我们分析的 <code translate="no">milvusdb/milvus</code> 镜像中，该文件的 SHA-256 为 <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>。在其他镜像中，该哈希值可能不同。</p>
<p><strong>镜像摘要。</strong> 你的工具可能显示索引摘要或 <code translate="no">linux/amd64</code> 摘要。请勿拉取这些镜像进行检查。</p><ul>
<li><code translate="no">milvusdb/milvus</code>，第一个版本<br>
索引：<code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64：<code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>，第二个版本<br>
索引：<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64：<code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
索引：<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64：<code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>，第一个版本<br>
索引：<code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64：<code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>，第二个版本<br>
索引：<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64：<code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
索引（已报告）：<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64：<code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code>（已报告）<br>
索引：<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code>（已报告）<br>
amd64：<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>此列表可能并不完整。如果某个镜像在受影响期间来源于 <code translate="no">latest</code> 标签，那么它未在列表中列出并不能证明该镜像是安全的。</p>
<h2 id="Contact" class="common-anchor-header">联系<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>如需报告匹配或疑似入侵事件，请发送电子邮件至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>，并提供镜像名称、摘要以及大致的使用时间。请不要在电子邮件或公开的 GitHub issue 中包含凭据或其他敏感数据。</p>
<p>对于此次事件以及由此给用户带来的额外工作，我们深表歉意。了解更多情况后，我们将更新此页面。</p>
