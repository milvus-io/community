---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Advisory Keamanan: Insiden Rantai Pasokan SDK Python PyMilvus (3.0.6 dan
  3.1.0rc122)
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
desc: >-
  PyMilvus 3.0.6 dan 3.1.0rc122 mengandung kode berbahaya. Jika Anda menginstal
  salah satu versi tersebut, tingkatkan ke 3.0.7 dan bangun ulang lingkungan apa
  pun yang terpengaruh.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Terakhir diperbarui: 24 Desember 2026</em></p>
<p>Pada 22 Desember 2026, pihak yang tidak berwenang menggunakan akun CI PyMilvus untuk menerbitkan dua rilis PyMilvus, SDK Python untuk Milvus, yang berisi kode berbahaya. Kami telah menghapus kedua rilis tersebut, memutar kredensial akun, dan memperkuat kontrol rilis kami.</p>
<p><strong>Berdasarkan penyelidikan kami hingga saat ini, kami tidak menemukan bukti bahwa kode berbahaya tersebut berhasil mengirimkan data apa pun.</strong></p>
<blockquote>
<p><strong>Jika Anda menginstal <code translate="no">pymilvus==3.0.6</code> dari PyPI atau <code translate="no">pymilvus==3.1.0rc122</code> dari TestPyPI, tingkatkan ke PyMilvus 3.0.7 dan bangun ulang semua lingkungan yang terpengaruh.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Dampak<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Terpengaruh</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), tersedia kurang dari 40 menit</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Instalasi dari sumber pada cabang <code translate="no">master</code> antara 07:06 dan 07:25 UTC pada tanggal 22 Desember</li>
</ul>
<p><strong>Tidak terpengaruh</strong></p>
<ul>
<li>Semua rilis PyMilvus lainnya, termasuk 2.6.x</li>
<li>Server Milvus, termasuk versi server 3.0.6</li>
<li>SDK Java, Go, dan Node.js</li>
</ul>
<p>Saat diimpor, versi yang terpengaruh mencoba membaca variabel lingkungan dan kredensial lokal untuk layanan cloud, Git, dan alat AI. Dalam analisis kami, sebuah kesalahan pada kode berbahaya menyebabkannya gagal sebelum mengirim data. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Pengujian sandbox independen oleh Upwind</a> mencapai kesimpulan yang sama.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Tindakan yang disarankan<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jika Anda tidak pernah menginstal versi yang terpengaruh, tidak ada tindakan yang diperlukan. Jika tidak, selesaikan langkah-langkah berikut.</p>
<p><strong>1. Periksa versi yang terinstal.</strong> Jangan impor PyMilvus untuk memeriksa, karena mengimpor versi yang terpengaruh akan menjalankan kode berbahaya.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Periksa juga lockfile, image kontainer, dan pipeline build. Pustaka seperti <code translate="no">langchain-milvus</code> dapat menginstal PyMilvus sebagai dependensi.</p>
<p><strong>2. Tingkatkan ke 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Hapus salinan yang tersisa.</strong> Perbarui lockfile, bangun ulang image dan lingkungan virtual yang terpengaruh, serta bersihkan cache paket dan mirror internal.</p>
<p><strong>4. Putar kredensial sebagai tindakan pencegahan.</strong> Jika versi yang terpengaruh diimpor, atau Anda tidak yakin, putar semua kredensial yang dapat diakses dari lingkungan tersebut.</p>
<h2 id="Our-response" class="common-anchor-header">Respons kami<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menerima laporan pada pukul 07:41 UTC tanggal 22 Desember. Pada pukul 08:02 UTC, kami telah menghapus kedua rilis dan memutar kredensial akun CI.</p>
<p>Saat insiden terjadi, pembuatan rilis GitHub memicu publikasi ke PyPI tanpa langkah persetujuan terpisah. Setiap rilis produksi sekarang memerlukan persetujuan dari maintainer yang ditunjuk, dan administrator tidak dapat melewati persyaratan ini. Kami juga telah membatasi siapa yang dapat membuat, mengubah, atau menghapus tag rilis.</p>
<p>Untuk linimasa yang terperinci, lihat <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">catatan rilis PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Verifikasi PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami membangun PyMilvus 3.0.7 dari cabang <code translate="no">3.0</code> yang tidak terpengaruh, memverifikasi kedua file paket terhadap kode sumber, dan mengonfirmasi bahwa kode berbahaya tidak ada. Untuk memverifikasi file yang diunduh, jalankan <code translate="no">python -m pip hash &lt;file&gt;</code> dan bandingkan nilai SHA-256-nya.</p>
<table>
<thead>
<tr><th>Berkas</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Detail teknis<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Item</th><th>Detail</th></tr>
</thead>
<tbody>
<tr><td>Alamat jaringan</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>File berbahaya <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Unduhan 3.0.6</td><td>2,624, menurut <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">data unduhan publik PyPI</a>. Jumlah ini dapat mencakup build otomatis, mirror, dan unduhan berulang. Ini tidak mewakili jumlah pengguna yang terpengaruh.</td></tr>
</tbody>
</table>
<p>Hash dari paket yang terpengaruh tercantum dalam <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a>. Jika log Anda menunjukkan koneksi ke alamat jaringan di atas, anggap kredensial di lingkungan tersebut telah disusupi dan hubungi kami.</p>
<h2 id="Contact" class="common-anchor-header">Kontak<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Untuk pertanyaan atau melaporkan dugaan kompromi, kirim email ke <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Mohon jangan sertakan kredensial atau data sensitif lainnya dalam email atau masalah GitHub publik.</p>
<p>Kami dengan tulus meminta maaf atas insiden ini dan atas pekerjaan tambahan yang ditimbulkannya bagi para pengguna kami. Kami berterima kasih kepada Lidor Machluf dan tim riset keamanan Upwind atas laporan dan analisis mereka yang cepat.</p>
