---
id: milvus-docker-images-security-advisory.md
title: >-
  Periksa apakah Anda menggunakan image Docker Milvus dengan tag “latest” antara
  tanggal 22 dan 31 Desember 2026.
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
  Beberapa image Docker Milvus yang diberi tag "latest" mengandung kode pencuri
  kredensial antara 22 dan 31 Desember 2026. Jika Anda hanya menggunakan tag
  versi resmi, tidak diperlukan tindakan apa pun.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Terakhir diperbarui: 31 Desember 2026. Penyelidikan kami sedang berlangsung.</em></p>
<p>Antara 22 dan 31 Desember 2026, pihak yang tidak berwenang mengunggah image berbahaya ke repositori <code translate="no">milvusdb</code> di Docker Hub dengan tag <code translate="no">latest</code>. Image tersebut berisi kode yang mencuri kredensial. Kami memulihkan tag <code translate="no">latest</code> pada 02:52:45 UTC tanggal 31 Desember.</p>
<p><strong>Jika Anda hanya menggunakan tag versi resmi, seperti <code translate="no">milvusdb/milvus:v3.0.8</code>, tidak diperlukan tindakan apa pun.</strong> Kami tidak menemukan kode berbahaya dalam image yang diberi tag versi yang kami periksa.</p>
<blockquote>
<p><strong>Jika Anda menjalankan image <code translate="no">latest</code> yang terkena dampak selama periode ini, atau tidak dapat mengesampingkan kemungkinan tersebut, hentikan kontainer dan lakukan rotasi semua kredensial yang dapat diaksesnya.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Dampak<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Terkena dampak:</strong> image <code translate="no">linux/amd64</code> yang ditarik dengan tag <code translate="no">latest</code>, atau tanpa tag, dari <strong>09:08 UTC pada 22 Desember hingga 02:52:45 UTC pada 31 Desember 2026</strong>.</p>
<table>
<thead>
<tr><th>Image</th><th>Status</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Kode berbahaya terkonfirmasi</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Kode berbahaya terkonfirmasi</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Kode berbahaya terkonfirmasi</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Kode berbahaya terkonfirmasi</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Dilaporkan kepada kami, belum dikonfirmasi. Anggap sebagai terkena dampak</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Dilaporkan kepada kami, belum dikonfirmasi. Anggap sebagai terkena dampak</td></tr>
</tbody>
</table>
<p>Memulihkan tag tidak mengubah image yang sudah Anda miliki. Salinan cache, mirror internal, tag privat yang dibuat dari <code translate="no">latest</code>, image yang dibangun di atasnya, dan kontainer yang berjalan masih dapat mengandung kode berbahaya.</p>
<p><strong>Cache Docker Hub Google:</strong> saat kami terakhir memeriksa pada 31 Desember, <code translate="no">mirror.gcr.io</code> masih menyajikan image berbahaya untuk <code translate="no">milvusdb/milvus-backup:latest</code>. Google Kubernetes Engine dan Cloud Build memeriksa cache ini sebelum Docker Hub. Gunakan tag versi, bukan <code translate="no">latest</code>.</p>
<p><strong>Apa yang dilakukan kode tersebut:</strong> program berbahaya ini berjalan bersama kontainer, mengumpulkan kredensial, dan mengirimkannya ke server eksternal. Program ini mengulanginya sekitar setiap enam jam. Program ini mencari:</p>
<ul>
<li>Variable lingkungan, termasuk kunci API dan kata sandi</li>
<li>File konfigurasi Milvus dan file <code translate="no">.env</code></li>
<li>File kredensial AWS, Google Cloud, dan Azure, serta kredensial sementara dari layanan metadata AWS atau Google Cloud</li>
<li>Token akun layanan Kubernetes, file kubeconfig, dan semua Secrets yang dapat dibaca oleh akun layanan</li>
</ul>
<p>Pada image <code translate="no">milvusdb/milvus</code> yang kami analisis, kami tidak menemukan kode untuk kendali jarak jauh atau pelarian kontainer. Kredensial yang dicuri tetap dapat memberikan akses penyerang ke sistem lain.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Tindakan yang disarankan<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. Periksa image Anda tanpa menjalankannya.</strong> Perintah ini menampilkan daftar image Docker lokal yang membawa pengaturan program berbahaya, termasuk sebagian besar image yang dibangun di atas image yang terkena dampak.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Pada Kubernetes, buat daftar image yang sedang digunakan dan bandingkan dengan digest di <a href="#Technical-details">Detail teknis</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Hasil kosong hanya mencakup apa yang ada saat ini. Periksa juga log pull, catatan CI, mirror registry, dan riwayat deployment kembali ke 22 Desember.</p><p><strong>2. Isolasi workload yang terdampak.</strong> Simpan digest gambar dan log untuk penyelidikan Anda, lalu hentikan container yang terdampak. Jika Anda hanya menarik image dan tidak pernah menjalankannya, hapus dari host, cache, dan mirror.</p>
<p><strong>3. Rotasi kredensial.</strong> Rotasi semua yang dapat dijangkau container, termasuk kunci API, kata sandi basis data dan penyimpanan objek, kredensial cloud, dan token akun layanan Kubernetes. <strong>Jika Anda menjalankan <code translate="no">milvus-operator:latest</code>, anggap setiap Secret yang dapat dibaca oleh akun layanan tersebut sebagai terekspos, yang dapat mencakup seluruh cluster.</strong></p>
<p><strong>4. Gunakan kembali tag versi untuk redeploy.</strong> Bangun ulang image apa pun yang menggunakan image terdampak sebagai basisnya. Kunci image ke tag versi atau digest terverifikasi dan hindari <code translate="no">latest</code>.</p>
<p><strong>5. Tinjau log Anda mulai 22 Desember.</strong> Cari koneksi ke alamat jaringan di bawah, penggunaan kredensial cloud yang tidak terduga, dan permintaan yang mencantumkan Kubernetes Secrets.</p>
<h2 id="Our-response" class="common-anchor-header">Respon kami<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menerima laporan pada 01:09 UTC tanggal 31 Desember dan memulihkan keenam tag <code translate="no">latest</code> pada 02:52:45 UTC di hari yang sama. Kami kemudian meninjau image bertanda versi dan menelusuri kapan file berbahaya diunggah.</p>
<table>
<thead>
<tr><th>Waktu (UTC)</th><th>Kejadian</th></tr>
</thead>
<tbody>
<tr><td>22 Desember, 09:08</td><td>File berbahaya pertama diunggah untuk <code translate="no">milvus</code></td></tr>
<tr><td>22 Desember, 09:53–09:55</td><td>File berbahaya diunggah untuk <code translate="no">milvus</code> (versi kedua), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code>, dan <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 Desember, 10:50</td><td>Versi berbahaya kedua diunggah untuk <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 Desember, 02:52</td><td>Semua enam tag <code translate="no">latest</code> dipulihkan</td></tr>
</tbody>
</table>
<p>Kami masih menyelidiki bagaimana pihak yang tidak berwenang mendapatkan akses. <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">Insiden PyMilvus</a> juga dimulai pada 22 Desember. Kami belum memastikan apakah keduanya saling terkait.</p>
<h2 id="Technical-details" class="common-anchor-header">Detail teknis<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indikator</th><th>Nilai</th></tr>
</thead>
<tbody>
<tr><td>File berbahaya</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Variabel lingkungan</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Alamat jaringan</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>SHA-256 file pada image <code translate="no">milvusdb/milvus</code> yang kami analisis adalah <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. Hash tersebut dapat berbeda pada image lain.</p>
<p><strong>Digest gambar.</strong> Alat Anda mungkin menampilkan digest indeks atau digest <code translate="no">linux/amd64</code>. Jangan menarik image ini untuk memeriksanya.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, versi pertama<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, versi kedua<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, versi pertama<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, versi kedua<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code> (dilaporkan)<br>
Index (dilaporkan): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (dilaporkan)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (dilaporkan)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Daftar ini mungkin belum lengkap. Digest yang tidak tercantum tidak membuktikan bahwa sebuah citra (image) aman jika citra tersebut berasal dari <code translate="no">latest</code> selama periode yang terdampak.</p>
<h2 id="Contact" class="common-anchor-header">Kontak<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Untuk melaporkan kecocokan atau dugaan kompromi, kirim email ke <a href="mailto:security@zilliz.com">security@zilliz.com</a> dengan nama citra (image), digest, dan perkiraan waktu penggunaan. Harap jangan sertakan kredensial atau data sensitif lainnya dalam email atau isu GitHub publik.</p>
<p>Kami dengan tulus meminta maaf atas insiden ini dan atas pekerjaan yang ditimbulkannya bagi para pengguna kami. Kami akan memperbarui halaman ini seiring kami mengetahui informasi lebih lanjut.</p>
