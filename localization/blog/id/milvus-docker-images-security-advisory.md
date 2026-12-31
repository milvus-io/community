---
id: milvus-docker-images-security-advisory.md
title: Peringatan keamanan untuk enam image Docker Milvus yang diberi tag latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Kami sedang menyelidiki laporan tentang enam citra Docker Hub yang diberi tag
  latest. Periksa catatan penarikan dan citra yang di-cache Anda terhadap digest
  yang dilaporkan sebelum menjalankannya.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 Desember 2026 · Investigasi sedang berlangsung</em></p>
<p>Kami sedang menyelidiki laporan tentang push yang berpotensi tidak sah ke enam repositori <code translate="no">milvusdb</code> di Docker Hub pada 22–23 Desember 2026. Laporan ini menyangkut citra Linux AMD64 (<code translate="no">linux/amd64</code>) yang diberi tag <code translate="no">latest</code>. Kami belum mengonfirmasi secara independen apa isi citra yang dilaporkan tersebut atau apakah citra itu mengekspos data apa pun.</p>
<p><strong>Jika Anda menarik (pull), membuat cermin (mirror), membangun dari, atau menjalankan salah satu citra di bawah ini mulai 22 Desember, periksa catatan Anda sebelum menggunakan citra tersebut lagi.</strong> Sertakan pula deployment yang tidak menentukan tag maupun digest dan menggunakan bawaan <code translate="no">latest</code>. Periksa juga runner CI, cermin registry, dan salinan yang diberi tag ulang.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Citra mana yang harus saya periksa?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Tanggal di atas mengacu pada push yang dilaporkan. Kami belum menetapkan jendela paparan yang pasti. Digest di bawah ini adalah pengidentifikasi dari laporan. Kecocokan memerlukan penyelidikan.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (indeks)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (indeks)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (indeks)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (indeks)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (indeks)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (manifest)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Pada 31 Desember, kami memverifikasi bahwa keenam tag <code translate="no">latest</code> di Docker Hub menunjuk ke digest yang berbeda dari yang dilaporkan di atas. Pull baru tidak dapat memberi tahu Anda citra mana yang digunakan sebelumnya. Salinan cache dan citra yang dibangun dari salinan tersebut dapat bertahan setelah tag berubah.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Cara memeriksa tanpa menjalankan container<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Amankan catatan Anda terlebih dahulu.</strong> Simpan log pull, referensi citra, catatan build CI, log audit registry, dan riwayat deployment. Hindari menarik atau menjalankan citra yang dicurigai untuk memeriksanya.</p></li>
<li><p><strong>Periksa salinan lokal.</strong> Jika Anda menggunakan Docker, daftarkan citra yang sudah ada di host. Perintah ini tidak menarik atau menjalankan citra. Hasil kosong tidak dapat mengesampingkan penggunaan sebelumnya.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Bandingkan jenis digest yang sama.</strong> Indeks multi-platform menunjuk ke manifest platform yang terpisah. ID citra Kubernetes atau ID citra Docker lokal mungkin berbeda dari digest indeks. Jika Anda hanya memiliki digest platform, gunakan registry atau catatan build Anda untuk mengidentifikasi indeks induk. Digest yang tidak ada atau memiliki jenis yang berbeda membuat hasil tidak dapat diselesaikan. Lihat <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">cara kerja digest citra Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Apa yang harus dilakukan jika Anda menemukan kecocokan atau tidak dapat mengesampingkan paparan<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hentikan penggunaan salinan apa pun yang tidak dapat Anda verifikasi. Untuk deployment baru, gunakan digest yang telah diverifikasi terhadap catatan rilis tepercaya.</p><ul>
<li><strong>Hanya ditarik atau di-cache.</strong> Karantina salinan yang cocok dan simpan metadatanya untuk investigasi. Penarikan saja tidak memastikan bahwa container pernah dijalankan.</li>
<li><strong>Digunakan dalam build.</strong> Identifikasi image turunan dan di mana image tersebut di-deploy. Bangun ulang di lingkungan yang bersih. Jika langkah build mengeksekusi kode dari image, terapkan langkah berikutnya ke lingkungan build juga.</li>
<li><strong>Menjalankan image, atau tidak dapat mengesampingkan kemungkinan eksekusi.</strong> Libatkan tim keamanan Anda, isolasi workload yang terdampak, dan pertahankan bukti. Tinjau log akses, cabut atau rotasi kredensial yang tersedia untuk workload tersebut, dan redeploy dari image yang terverifikasi.</li>
</ul>
<p>Penyelidikan ini terpisah dari <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">advisori PyMilvus Python SDK</a>. Kami belum menemukan keterkaitan antara kedua laporan tersebut.</p>
<h2 id="Contact" class="common-anchor-header">Kontak<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Email <a href="mailto:security@zilliz.com">security@zilliz.com</a> dengan menyertakan nama image, digest, platform, dan perkiraan waktu pull atau run, termasuk zona waktu. Harap jangan sertakan kredensial, log mentah, dan informasi sensitif lainnya. Kami akan memperbarui halaman ini seiring kami memverifikasi detail lebih lanjut.</p>
