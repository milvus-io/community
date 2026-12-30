---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Pemulihan Lebih Cepat, Tanpa Rebuild Indeks'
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
  Milvus Backup 0.6 memulihkan indeks Anda bersama dengan data Anda, sehingga
  koleksi siap dimuat dengan segera. Lihat apa yang baru, cara menggunakannya,
  dan cara meningkatkan versi.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Saat Anda memulihkan koleksi Milvus, mendapatkan kembali data hanyalah sebagian dari penantian. Indeks harus dibangun ulang sebelum siapa pun dapat mencari, dan pada koleksi besar hal itu dapat memakan waktu lama.</p>
<p><strong>Milvus Backup 0.6 menyimpan indeks Anda bersama dengan data Anda.</strong> Pada Milvus 3.0.1 dan yang lebih baru, pemulihan mengembalikan keduanya, dan koleksi siap untuk dimuat. Dalam pengujian kami, pemulihan juga berjalan 1,6× lebih cepat.</p>
<p>Milvus Backup 0.6 juga lebih mudah disiapkan, dengan file konfigurasi yang lebih jelas dan preset untuk pekerjaan pencadangan umum.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Apa yang baru di Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Indeks Anda kembali bersama data Anda</h3><p>Hingga saat ini, Milvus Backup menyimpan data Anda dan setiap definisi indeks. Untuk memulihkan koleksi, Milvus harus mengimpor data baris per baris dan membangun ulang indeks. Milvus Backup 0.6 menambahkan format snapshot yang menyertakan file indeks, sehingga pemulihan hanya memerlukan penyalinan file kembali.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Memulihkan cadangan binlog vs. cadangan snapshot</span>
  </span>
</p>
<p>Kami memulihkan tiga koleksi yang sama dalam kedua format tersebut. Masing-masing memiliki 10 juta vektor dengan 768 dimensi.</p>
<table>
<thead>
<tr><th></th><th>Format binlog</th><th>Format snapshot baru</th></tr>
</thead>
<tbody>
<tr><td>Waktu pemulihan</td><td>505 detik</td><td>324 detik</td></tr>
<tr><td>Data yang dipulihkan</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>Indeks yang dipulihkan</td><td>Tidak ada. Indeks masih harus dibangun ulang.</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Diuji dengan Milvus Backup 0.6.0 dan Milvus 3.0.1.</em></p>
<p>Pada Milvus 3.0, Milvus Backup menggunakan format snapshot secara default. Cadangan ini memakan lebih banyak ruang karena menyertakan indeks dan harus dipulihkan ke layanan penyimpanan yang sama. Jika Anda berpindah ke penyedia cloud yang berbeda, tambahkan <code translate="no">--format binlog</code> saat membuat cadangan.</p>
<p>Pada Milvus 2.5 dan 2.6, cadangan tetap dalam format binlog, tetapi pemulihan masih bisa lebih cepat. Milvus Backup 0.6.1 dan yang lebih baru menggabungkan banyak pekerjaan impor kecil menjadi lebih sedikit namun lebih besar.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">Pengaturan lebih sederhana</h3><p><strong>File konfigurasi yang lebih jelas.</strong> Pengaturan kini dikelompokkan berdasarkan apa yang mereka kontrol: koneksi ke Milvus, penyimpanan yang digunakan Milvus, dan tempat cadangan disimpan. Kode numerik telah menjadi kata-kata, sehingga <code translate="no">tlsMode: 1</code> sekarang menjadi <code translate="no">tlsMode: server</code>. Jika pengaturan tidak berperilaku sesuai harapan, <code translate="no">config show</code> memberi tahu Anda nilainya dan dari mana asalnya.</p>
<p><strong>Preset untuk pekerjaan umum.</strong> Beri tahu perintah <code translate="no">create</code> untuk apa cadangan itu, dan perintah tersebut akan memilih opsi yang tepat:</p>
<ul>
<li><p><code translate="no">--for clone</code> menyalin data ke klaster lain.</p></li>
<li><p><code translate="no">--for archive</code> menyimpan cadangan untuk jangka panjang, dalam format binlog untuk kompatibilitas terluas.</p></li>
<li><p><code translate="no">--for secondary</code> menyiapkan klaster sekunder untuk replikasi.</p></li>
</ul>
<p><strong>Bilah kemajuan.</strong> Sejak Milvus Backup 0.6.1, <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code>, dan <code translate="no">migrate</code> menampilkan kemajuannya di terminal.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Cara menggunakan Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Langkah-langkah ini mencadangkan koleksi bernama <code translate="no">demo_vectors</code> dan memulihkannya sebagai salinan, sehingga koleksi asli tidak diubah. Untuk memulihkan dengan indeks, kami merekomendasikan Milvus 3.0.8 atau yang lebih baru.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Langkah 1: Instal Milvus Backup</h3><p>Unduh versi terbaru dari <a href="https://github.com/zilliztech/milvus-backup/releases">halaman rilis</a>, atau gunakan Homebrew di macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Langkah 2: Siapkan file konfigurasi</h3><p>Simpan <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">contoh konfigurasi</a> sebagai <code translate="no">backup-v2.yaml</code>. Kemudian isi alamat Milvus Anda, penyimpanan yang digunakan Milvus, dan tempat menyimpan cadangan.</p>
<p>Jika Anda sudah menggunakan Milvus Backup, konversikan file yang sudah ada sebagai gantinya, seperti yang dijelaskan di bagian peningkatan di bawah ini.</p>
<p>Kemudian periksa apakah Milvus Backup dapat terhubung ke Milvus dan penyimpanan:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Langkah 3: Cadangkan koleksi</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Langkah 4: Pulihkan salinan dan periksa</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Ini membuat koleksi bernama <code translate="no">demo_vectors_recover</code>. Pada Milvus 2.x, tambahkan <code translate="no">--rebuild_index</code> untuk membangun ulang indeks sebagai bagian dari pemulihan.</p>
<p>Muat koleksi baru, bandingkan jumlah barisnya dengan koleksi asli, dan jalankan beberapa pencarian pada keduanya. Catat waktu dari memulai pemulihan hingga hasil pencarian pertama Anda, karena itulah lama waktu pemulihan yang sebenarnya.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Cara meningkatkan ke Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Meningkatkan Milvus Backup tidak mengubah database Milvus Anda, dan Anda masih dapat memulihkan cadangan sebelumnya. Instal Milvus Backup 0.6 di direktori terpisah, dan simpan versi lama sampai Anda menguji versi baru.</p>
<p>Langkah-langkah ini ditulis untuk Milvus Backup 0.5. Jika Anda menggunakan versi sebelumnya, ikuti langkah yang sama, dan pastikan Anda dapat memulihkan salah satu cadangan yang ada sebelum beralih.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Langkah 1: Konversikan file konfigurasi Anda</h3><p>Milvus Backup 0.6 masih dapat membaca file konfigurasi Anda yang sudah ada, tetapi dukungan untuk format lama akan dihapus di rilis berikutnya. Anda tidak perlu menulis ulang setiap pengaturan secara manual. Jalankan perintah migrasi sebagai gantinya:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Perintah ini menghasilkan file konfigurasi baru dan laporan migrasi. Laporan tersebut mencantumkan perubahan apa pun yang memerlukan penyesuaian manual, seperti perubahan variabel lingkungan. Format baru hanya menerima kredensial dari variabel lingkungan, seperti <code translate="no">MILVUS_USER</code> dan <code translate="no">MILVUS_PASSWORD</code>, jadi pindahkan pengaturan lain ke dalam file.</p>
<p>Setelah migrasi, jalankan perintah berikut untuk melihat konfigurasi efektif dan dari mana setiap nilai berasal:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Jika nilai berbeda dari yang Anda harapkan, periksa terlebih dahulu apakah pengaturan dengan prioritas lebih tinggi menimpanya. Pengaturan memiliki prioritas dalam urutan berikut, dari tertinggi ke terendah:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Langkah 2: Perbarui skrip Anda</h3><p>Milvus Backup 0.6 tidak lagi menerima flag lama berikut:</p>
<table>
<thead>
<tr><th>Perintah</th><th>Flag yang dihapus</th><th>Gunakan sebagai gantinya</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Tiga perubahan tidak menyebabkan kesalahan, jadi periksa sendiri:</p>
<ul>
<li><p>Pada <code translate="no">restore</code>, <code translate="no">--filter</code> mengambil nama koleksi baru, seperti <code translate="no">demo_vectors_recover</code>, bukan nama koleksi aslinya.</p></li>
<li><p>Pada Milvus 3.0, cadangan baru menggunakan format snapshot. Untuk mempertahankan format binlog, tambahkan <code translate="no">--format binlog</code>.</p></li>
<li><p>Koleksi eksternal dilewati selama pencadangan.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Langkah 3: Uji satu koleksi sebelum beralih</h3><p>Cadangkan dan pulihkan satu koleksi dengan versi baru, mengikuti langkah-langkah di bagian sebelumnya. Setelah salinan yang dipulihkan terlihat benar, pindahkan pekerjaan terjadwal Anda ke Milvus Backup 0.6. Cadangan Anda sebelumnya tidak dikonversi ke format snapshot, jadi buat cadangan baru untuk pemulihan yang lebih cepat.</p>
<p><a href="https://milvus.io/docs/milvus_backup_upgrade.md">Panduan peningkatan</a> mencakup lebih banyak detail, dan <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">catatan rilis</a> mencantumkan setiap perubahan. Kami sedang berupaya membuat pemulihan snapshot menjadi lebih cepat. Jika ada sesuatu yang ingin Anda lihat berikutnya, <a href="https://github.com/zilliztech/milvus-backup/issues">beri tahu kami di GitHub</a>.</p>
