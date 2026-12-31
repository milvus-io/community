---
id: milvus-docker-images-security-advisory.md
title: 六个标记为 latest 的 Milvus Docker 镜像的安全公告
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: 我们正在调查一份关于六个标记为 latest 的 Docker Hub 镜像的报告。在运行这些镜像之前，请根据报告中列出的摘要核对您的拉取记录和缓存镜像。
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>2026 年 12 月 31 日 · 调查进行中</em></p>
<p>我们正在调查一份关于 2026 年 12 月 22 日至 23 日期间 Docker Hub 上六个 <code translate="no">milvusdb</code> 仓库可能遭到未授权推送的报告。该报告涉及标记为 <code translate="no">latest</code> 的 Linux AMD64（<code translate="no">linux/amd64</code>）镜像。我们尚未独立确认所报告的镜像具体包含什么内容，也不确定它们是否暴露了任何数据。</p>
<p><strong>如果您自 12 月 22 日起拉取过、镜像过、基于其构建过或运行过以下任何镜像，请先检查您的记录，然后再重新使用这些镜像。</strong> 这包括既未指定标签也未指定摘要、默认使用 <code translate="no">latest</code> 的部署。同时也要检查 CI 运行器、注册表镜像以及重新打标签的副本。</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">我应该检查哪些镜像？<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>上述日期指的是报告中的推送时间。我们尚未确定确切的暴露时间窗口。下方的摘要是报告中的标识符。若出现匹配，则需要进行调查。</p>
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
<li><code translate="no">milvusdb/milvus-dev:latest</code>（清单）<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul><p>12月31日，我们验证了 Docker Hub 上所有六个 <code translate="no">latest</code> 标签指向的摘要与上述报告中的摘要不同。重新拉取无法告诉你之前使用的是哪个镜像。缓存的副本以及基于它们构建的镜像在标签更改后仍会保留。</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">如何在不启动容器的情况下检查<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<ol>
<li><p><strong>首先保留你的记录。</strong> 保留拉取日志、镜像引用、CI 构建记录、注册表审计日志和部署历史。避免拉取或运行可疑镜像来检查它。</p></li>
<li><p><strong>检查本地副本。</strong> 如果你使用 Docker，请列出主机上已有的镜像。此命令不会拉取或启动镜像。空结果不能排除之前的使用。</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>比较相同类型的摘要。</strong> 多平台索引指向独立的平台清单。Kubernetes 镜像 ID 或本地 Docker 镜像 ID 可能与索引摘要不同。如果你只有平台摘要，请使用注册表或构建记录来识别父索引。缺少摘要或摘要类型不同会导致结果无法确定。参见 <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">Docker 镜像摘要的工作方式</a>。</p></li>
</ol><h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">如果找到匹配项或无法排除暴露风险该怎么办<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>暂停使用任何无法验证的副本。对于新的部署，请使用经可信发布记录验证的摘要。</p><ul>
<li><strong>仅拉取或缓存。</strong> 隔离匹配的副本并保留其元数据以供调查。仅凭拉取操作并不能证明容器运行过。</li>
<li><strong>用于构建。</strong> 识别派生的镜像及其部署位置。在干净的环境中重新构建它们。如果构建步骤执行了镜像中的代码，请将下一步操作也应用于构建环境。</li>
<li><strong>已运行该镜像，或无法排除运行的可能。</strong> 让您的安全团队介入，隔离受影响的工作负载并保留证据。检查访问日志，撤销或轮换这些工作负载可用的凭据，并从经过验证的镜像重新部署。</li>
</ul>
<p>此项调查独立于 <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus Python SDK 安全公告</a>。我们尚未确定这两份报告之间存在关联。</p>
<h2 id="Contact" class="common-anchor-header">联系<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>请将镜像名称、摘要、平台以及大致的拉取或运行时间（含时区）发送至 <a href="mailto:security@zilliz.com">security@zilliz.com</a>。请勿包含凭据、原始日志和其他敏感信息。我们将在核实更多细节后更新此页面。</p>
