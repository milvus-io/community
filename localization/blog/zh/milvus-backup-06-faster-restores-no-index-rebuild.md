---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: Milvus Backup 0.6：更快的恢复，无需索引重建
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
desc: Milvus Backup 0.6 会随数据一起恢复您的索引，因此 Collections 可以立即加载。了解新增功能、使用方法及升级方式。
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>当你恢复一个 Milvus Collection 时，取回数据只是等待的一部分。在任何人能够搜索之前，必须重建索引，而对于大型 Collection，这可能需要很长时间。</p>
<p><strong>Milvus Backup 0.6 会将索引与数据一同保存。</strong>在 Milvus 3.0.1 及更高版本上，恢复操作会同时恢复数据和索引，并且该 Collection 即可加载。在我们的测试中，恢复速度也提升了 1.6 倍。</p>
<p>Milvus Backup 0.6 还更易于设置，提供了更清晰的配置文件和常见备份任务的预设。</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6 的新功能<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">索引与数据一起恢复</h3><p>在此之前，Milvus Backup 保存的是你的数据以及每个索引定义。要恢复一个 Collection，Milvus 必须逐行导入数据并重建索引。Milvus Backup 0.6 新增了一种包含索引文件的快照格式，因此恢复时只需将文件复制回去即可。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="恢复 binlog 备份与快照备份的对比" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>恢复 binlog 备份与快照备份的对比</span>
  </span>
</p>
<p>我们以两种格式分别恢复了相同的三个 Collections。每个都包含 1000 万个 768 维向量。</p>
<table>
<thead>
<tr><th></th><th>Binlog 格式</th><th>新的快照格式</th></tr>
</thead>
<tbody>
<tr><td>恢复时间</td><td>505 秒</td><td>324 秒</td></tr>
<tr><td>已恢复数据</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>已恢复索引</td><td>无。仍需重建。</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>测试使用 Milvus Backup 0.6.0 和 Milvus 3.0.1。</em></p>
<p>在 Milvus 3.0 上，Milvus Backup 默认使用快照格式。这些备份会占用更多空间，因为它们包含索引，并且必须恢复到相同的存储服务。如果你要迁移到不同的云服务商，请在创建备份时添加 <code translate="no">--format binlog</code>。</p>
<p>在 Milvus 2.5 和 2.6 上，备份仍采用 binlog 格式，但恢复速度仍然可以更快。Milvus Backup 0.6.1 及更高版本会将许多小的导入任务合并为更少但更大的任务。</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">设置更简单</h3><p><strong>更清晰的配置文件。</strong>设置现在按照控制对象进行分组：与 Milvus 的连接、Milvus 使用的存储以及备份的保存位置。数字代码变成了文字，因此 <code translate="no">tlsMode: 1</code> 现在变成了 <code translate="no">tlsMode: server</code>。如果某个设置的行为不符合预期，<code translate="no">config show</code> 会告诉你它的值以及它来自何处。</p>
<p><strong>常见任务的预设。</strong>告诉 <code translate="no">create</code> 命令备份的用途，它就会选择合适的选项：</p>
<ul>
<li><p><code translate="no">--for clone</code>：将数据复制到另一个集群。</p></li>
<li><p><code translate="no">--for archive</code>：长期保留备份，使用 binlog 格式以获得最广泛的兼容性。</p></li>
<li><p><code translate="no">--for secondary</code>：设置一个用于复制的辅助集群。</p></li>
</ul>
<p><strong>进度条。</strong>从 Milvus Backup 0.6.1 开始，<code translate="no">create</code>、<code translate="no">restore</code>、<code translate="no">delete</code> 和 <code translate="no">migrate</code> 命令会在终端中显示进度。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">如何使用 Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>以下步骤将备份名为 <code translate="no">demo_vectors</code> 的 Collection，并将其恢复为一个副本，因此原始内容不会改变。要恢复索引，建议使用 Milvus 3.0.8 或更高版本。</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">步骤 1：安装 Milvus Backup</h3><p>从 <a href="https://github.com/zilliztech/milvus-backup/releases">发布页面</a> 下载最新版本，或在 macOS 上使用 Homebrew：</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">步骤 2：设置配置文件</h3><p>将 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">示例配置</a> 保存为 <code translate="no">backup-v2.yaml</code>。然后填写你的 Milvus 地址、Milvus 使用的存储以及备份的保存位置。</p>
<p>如果你已经在使用 Milvus Backup，请按照下方升级部分的说明转换现有文件。</p>
<p>然后检查 Milvus Backup 能否连接到 Milvus 和存储：</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">步骤 3：备份 Collection</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">步骤 4：恢复副本并检查</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>这会创建一个名为 <code translate="no">demo_vectors_recover</code> 的 Collection。在 Milvus 2.x 上，添加 <code translate="no">--rebuild_index</code> 以在恢复过程中重建索引。</p>
<p>加载新的 Collection，将其行数与原始 Collection 进行比较，并在两者上运行几次搜索。记录从开始恢复到出现第一个搜索结果所用的时间，因为这正是实际恢复所需的时间。</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">如何升级到 Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>升级 Milvus Backup 不会更改你的 Milvus 数据库，你仍然可以恢复以前的备份。请将 Milvus Backup 0.6 安装到独立目录中，并在测试新版之前保留旧版本。</p>
<p>以下步骤适用于 Milvus Backup 0.5。如果你使用的是更早的版本，请按照相同步骤操作，并在切换之前确保能够恢复一个现有备份。</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">步骤 1：转换配置文件</h3><p>Milvus Backup 0.6 仍然可以读取你现有的配置文件，但对旧格式的支持将在后续版本中移除。你无需手动重写每个设置。请运行迁移命令：</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>该命令会生成一个新的配置文件和一个迁移报告。报告列出了需要手动调整的所有更改，例如环境变量的更改。新格式仅接受来自环境变量的凭据，例如 <code translate="no">MILVUS_USER</code> 和 <code translate="no">MILVUS_PASSWORD</code>，因此请将其他设置移入文件中。</p>
<p>迁移后，运行以下命令查看生效配置以及每个值的来源：</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>如果某个值与预期不符，请先检查是否有更高优先级的设置覆盖了它。设置的优先级从高到低如下：</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">步骤 2：更新脚本</h3><p>Milvus Backup 0.6 不再接受以下旧标志：</p>
<table>
<thead>
<tr><th>命令</th><th>已移除的标志</th><th>改用</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>三项更改不会导致报错，因此请自行检查：</p>
<ul>
<li><p>在 <code translate="no">restore</code> 命令中，<code translate="no">--filter</code> 接收的是新 Collection 名称，例如 <code translate="no">demo_vectors_recover</code>，而不是原始名称。</p></li>
<li><p>在 Milvus 3.0 上，新备份使用快照格式。要保留 binlog 格式，请添加 <code translate="no">--format binlog</code>。</p></li>
<li><p>备份期间会跳过外部 Collections。</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">步骤 3：在切换前测试一个 Collection</h3><p>按照上一节中的步骤，使用新版本备份并恢复单个 Collection。一旦恢复的副本看起来正确，就可以将你的计划任务迁移到 Milvus Backup 0.6。你之前的备份不会被转换为快照格式，因此请创建新的备份以获得更快的恢复速度。</p>
<p><a href="https://milvus.io/docs/milvus_backup_upgrade.md">升级指南</a> 涵盖了更多细节，<a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">发布说明</a> 列出了所有更改。我们已经在努力让快照恢复速度变得更快。如果你希望接下来看到其他内容，请<a href="https://github.com/zilliztech/milvus-backup/issues">在 GitHub 上告诉我们</a>。</p>
