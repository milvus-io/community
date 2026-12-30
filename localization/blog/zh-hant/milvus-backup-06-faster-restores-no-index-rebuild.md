---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: 更快的恢復，無需重建索引'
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
desc: Milvus Backup 0.6 會將索引與資料一併還原，讓集合可以立即載入。查看新功能、使用方式與升級方法。
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>當您還原 Milvus collection 時，取回資料只是等待過程的一部分。在任何人可以搜尋之前，索引必須先重建，而在大型 collection 上，這可能需要很長的時間。</p>
<p><strong>Milvus Backup 0.6 會將您的索引與資料一起儲存。</strong>在 Milvus 3.0.1 及更新版本中，還原會同時帶回兩者，collection 即可立即載入。在我們的測試中，還原速度也快了 1.6 倍。</p>
<p>Milvus Backup 0.6 的設定也更簡單，提供更清晰的設定檔與常用備份工作的預設選項。</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Milvus Backup 0.6 的新功能<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">您的索引會隨資料一起還原</h3><p>目前為止，Milvus Backup 會儲存您的資料與每個索引定義。若要還原 collection，Milvus 必須逐列匯入資料並重建索引。Milvus Backup 0.6 新增了包含索引檔案的快照格式，因此還原時只需將檔案複製回來即可。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="還原 binlog 備份與快照備份的比較" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>還原 binlog 備份與快照備份的比較</span>
  </span>
</p>
<p>我們以兩種格式還原了相同的三個 collections。每個 collection 都包含 1 千萬個 768 維度的向量。</p>
<table>
<thead>
<tr><th></th><th>Binlog 格式</th><th>新的快照格式</th></tr>
</thead>
<tbody>
<tr><td>還原時間</td><td>505 秒</td><td>324 秒</td></tr>
<tr><td>還原的資料</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>還原的索引</td><td>無，索引仍需重建。</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>測試環境：Milvus Backup 0.6.0 與 Milvus 3.0.1。</em></p>
<p>在 Milvus 3.0 上，Milvus Backup 預設使用快照格式。這類備份會佔用更多空間，因為它們包含索引，且必須還原到相同的儲存服務。如果您要遷移到不同的雲端供應商，請在建立備份時加上 <code translate="no">--format binlog</code>。</p>
<p>在 Milvus 2.5 和 2.6 上，備份仍使用 binlog 格式，但還原速度依然可以更快。Milvus Backup 0.6.1 及更新版本會將許多小型匯入工作合併為更少但更大的工作。</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">設定更簡單</h3><p><strong>更清晰的設定檔。</strong>設定現在會依其控制的項目分組：與 Milvus 的連線、Milvus 使用的儲存，以及備份的存放位置。數字代碼已改為文字，因此 <code translate="no">tlsMode: 1</code> 現在是 <code translate="no">tlsMode: server</code>。如果某個設定的行為不如預期，<code translate="no">config show</code> 會告訴您其值與來源。</p>
<p><strong>常用工作的預設選項。</strong>告訴 <code translate="no">create</code> 命令備份的用途，它就會選擇正確的選項：</p>
<ul>
<li><p><code translate="no">--for clone</code> 會將資料複製到另一個叢集。</p></li>
<li><p><code translate="no">--for archive</code> 會以 binlog 格式長期保留備份，以達到最廣泛的相容性。</p></li>
<li><p><code translate="no">--for secondary</code> 會設定用於複寫的次要叢集。</p></li>
</ul>
<p><strong>進度列。</strong>從 Milvus Backup 0.6.1 開始，<code translate="no">create</code>、<code translate="no">restore</code>、<code translate="no">delete</code> 和 <code translate="no">migrate</code> 會在終端機中顯示進度。</p>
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
    </button></h2><p>以下步驟會備份名為 <code translate="no">demo_vectors</code> 的 collection，並將其還原為副本，因此原始 collection 不會被變更。若要連同索引一起還原，我們建議使用 Milvus 3.0.8 或更新版本。</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">步驟 1：安裝 Milvus Backup</h3><p>從 <a href="https://github.com/zilliztech/milvus-backup/releases">releases 頁面</a>下載最新版本，或在 macOS 上使用 Homebrew：</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">步驟 2：設定設定檔</h3><p>將 <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">範例設定</a>儲存為 <code translate="no">backup-v2.yaml</code>。然後填入您的 Milvus 位址、Milvus 使用的儲存，以及備份的儲存位置。</p>
<p>如果您已經在使用 Milvus Backup，請改為轉換現有的設定檔，如下方的升級章節所述。</p>
<p>接著確認 Milvus Backup 可以連線到 Milvus 與儲存：</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">步驟 3：備份 collection</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">步驟 4：還原副本並進行檢查</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>這會建立名為 <code translate="no">demo_vectors_recover</code> 的 collection。在 Milvus 2.x 上，請加上 <code translate="no">--rebuild_index</code> 以在還原過程中重建索引。</p>
<p>載入新的 collection，將其列數與原始 collection 比較，並在兩者上執行幾次搜尋。記錄從開始還原到取得第一個搜尋結果的時間，因為這就是實際復原所需的時間。</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">如何升級到 Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>升級 Milvus Backup 不會變更您的 Milvus 資料庫，而且您仍然可以還原先前的備份。請將 Milvus Backup 0.6 安裝在獨立目錄中，並保留舊版本直到您測試過新版本。</p>
<p>以下步驟是為 Milvus Backup 0.5 編寫的。如果您使用更早的版本，請遵循相同的步驟，並確保在切換前可以還原現有的備份。</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">步驟 1：轉換您的設定檔</h3><p>Milvus Backup 0.6 仍可讀取您現有的設定檔，但舊格式的支援將在後續版本中移除。您不需要手動重寫每個設定，請改為執行遷移命令：</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>此命令會產生新的設定檔與遷移報告。報告會列出需要手動調整的任何變更，例如環境變數的變更。新格式僅接受來自環境變數的憑證，例如 <code translate="no">MILVUS_USER</code> 和 <code translate="no">MILVUS_PASSWORD</code>，因此請將其他設定移到檔案中。</p>
<p>遷移後，執行以下命令以查看生效的設定與每個值的來源：</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>如果某個值與您預期的不同，請先檢查是否有較高優先順序的設定覆蓋了它。設定的優先順序如下，從最高到最低：</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">步驟 2：更新您的指令碼</h3><p>Milvus Backup 0.6 不再接受這些舊的旗標：</p>
<table>
<thead>
<tr><th>命令</th><th>已移除的旗標</th><th>改用的選項</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>有三項變更不會產生錯誤，因此請自行檢查：</p>
<ul>
<li><p>在 <code translate="no">restore</code> 時，<code translate="no">--filter</code> 接受新的 collection 名稱，例如 <code translate="no">demo_vectors_recover</code>，而不是原始名稱。</p></li>
<li><p>在 Milvus 3.0 上，新的備份使用快照格式。若要保留 binlog 格式，請加上 <code translate="no">--format binlog</code>。</p></li>
<li><p>外部 collections 在備份期間會被略過。</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">步驟 3：在切換前測試一個 collection</h3><p>依照前一節的步驟，使用新版本備份與還原單一 collection。一旦還原的副本看起來正確，請將您的排程工作移到 Milvus Backup 0.6。您先前的備份不會被轉換為快照格式，因此請建立新的備份以獲得更快的還原速度。</p>
<p><a href="https://milvus.io/docs/milvus_backup_upgrade.md">升級指南</a>涵蓋更多細節，<a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">發行說明</a>則列出了所有變更。我們已經在努力讓快照還原變得更快。如果您有任何想要看到的內容，歡迎在 <a href="https://github.com/zilliztech/milvus-backup/issues">GitHub 上告訴我們</a>。</p>
