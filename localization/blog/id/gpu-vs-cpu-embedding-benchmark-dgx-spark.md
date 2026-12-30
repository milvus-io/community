---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  Seberapa Jauh Lebih Cepat GPU Dibandingkan CPU untuk Embedding? Sebuah
  Benchmark DGX Spark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  Pada DGX Spark, data tertanam GPU BF16 18–24× lebih cepat daripada CPU dan
  mempertahankan QPS 24–51× dengan anggaran P95 50 ms.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Ini adalah postingan kedua dalam seri kami tentang memilih perangkat keras untuk pipeline pencarian vektor. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Bagian 1</a> membandingkan indeks CPU dan GPU untuk pencarian vektor di Milvus. Postingan ini membahas langkah yang mendahului pencarian: mengubah dokumen, gambar, dan kueri pengguna menjadi embedding.</em></p>
<p>Jika Anda meng-host sendiri model embedding sumber terbuka, pertanyaan tentang perangkat keras muncul dua kali. Selama ingestion, Anda membuat embedding untuk ribuan atau jutaan item, dan total waktu proses itulah yang diperhitungkan. Selama serving online, setiap kueri pengguna harus di-embed dalam batas latensi, dan pertanyaannya menjadi berapa banyak permintaan yang dapat ditangani oleh satu mesin. Apakah GPU sepadan untuk kedua tugas tersebut? Dan jika Anda beralih ke BF16 agar lebih cepat, apakah kualitas pencarian akan menurun?</p>
<p>Untuk mengetahuinya, kami menjalankan model teks, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, dan model gambar, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, pada <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> dalam tiga pengaturan: CPU FP32, GPU FP32, dan GPU BF16. Berikut yang akan kami lakukan berdasarkan hasilnya:</p>
<ul>
<li><p><strong>Ingestion massal: jalankan embedding di GPU, dan sesuaikan ukuran batch.</strong> Pembuatan embedding untuk seluruh dataset berjalan sekitar 7× lebih cepat pada GPU FP32 dan 19–24× lebih cepat pada GPU BF16 dibandingkan CPU FP32. Ukuran batch tercepat berubah tergantung model dan presisi, jadi ukuran yang lebih besar tidak otomatis lebih baik.</p></li>
<li><p><strong>Serving online dengan lalu lintas stabil: gunakan GPU dengan dynamic batching.</strong> Pada batas latensi P95 50 ms, GPU BF16 melayani 51× permintaan per detik dibandingkan CPU untuk teks dan 24× untuk gambar. Untuk teks, dynamic batching saja meningkatkan throughput GPU BF16 7,8× dibandingkan menangani permintaan satu per satu.</p></li>
<li><p><strong>Lalu lintas ringan: ukur CPU Anda terlebih dahulu.</strong> Dalam batas P95 50 ms, CPU mampu menangani sekitar 48 permintaan teks per detik dan 26 permintaan gambar per detik. Jika lalu lintas Anda tetap dalam rentang itu, CPU mungkin sudah cukup.</p></li>
<li><p><strong>BF16: validasi pada data Anda sendiri, tetapi perkirakan sedikit perubahan.</strong> Vektor BF16 berbeda secara numerik dari FP32, namun Recall@10 SciFact identik di ketiga pengaturan, dan akurasi Imagenette berbeda satu gambar dari 3.925 gambar.</p></li>
</ul>
<p>Sudah menjalankan embedding di GPU tetapi tidak melihat peningkatan yang signifikan? Langsung ke <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">Yang Perlu Diperiksa Jika Embedding GPU Tidak Jauh Lebih Cepat</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Cara Kami Menjalankan Benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menguji dua beban kerja embedding yang umum pada DGX Spark yang sama:</p>
<ul>
<li><p><strong>Embedding teks dengan <code translate="no">BGE-base-en-v1.5</code>.</strong> Model ini menghasilkan vektor 768 dimensi, dengan input dipotong pada 512 token. Proses offline membuat embedding untuk judul dan abstrak 5.183 makalah dari dataset <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>. Proses online menggunakan kueri pendek yang diambil dari 300 kueri pengujian SciFact.</p></li>
<li><p><strong>Embedding gambar dengan <code translate="no">CLIP ViT-B/32</code>.</strong> Model ini menghasilkan vektor 512 dimensi. Proses offline membuat embedding untuk 3.925 gambar JPEG dalam split validasi <a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). Proses online mengirim satu JPEG terkompresi per permintaan, yang didekode dan diubah ukurannya ke input 224×224 model selama pengujian.</p></li>
</ul>
<p>Kami membandingkan tiga pengaturan:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Pengaturan</th><th>Berjalan di</th><th>Presisi</th><th>Peran dalam perbandingan</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>titik mengambang 32-bit</td><td>Garis dasar CPU</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>titik mengambang 32-bit (TF32 dinonaktifkan)</td><td>CPU vs. GPU pada presisi yang sama</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Percepatan dari presisi lebih rendah, dan efeknya pada kualitas</td></tr>
</tbody>
</table>
</div>
<p>Ketiga pengaturan menjalankan satu salinan model yang menetap dan menggunakan 10 inti CPU yang sama di sisi inferensi. Kami melakukan pemanasan pada setiap model sebelum pengukuran waktu, menonaktifkan TF32 untuk GPU FP32, dan setiap pengaturan mengembalikan vektor FP32 yang dinormalisasi.</p>
<p>Kami menguji BF16 secara terpisah karena komputasi 16-bit berjalan lebih cepat di GPU yang mendukungnya, tetapi presisi yang lebih rendah sedikit mengubah nilai vektor. Hal ini membuat hasil pencarian perlu diperiksa apakah ikut berubah.</p>
<p>Benchmark ini mencakup dua skenario:</p>
<ul>
<li><p><strong>Ingestion offline.</strong> Pemanggil mengelompokkan item ke dalam batch. Kami mengukur latensi satu item dan waktu untuk membuat embedding seluruh dataset.</p></li>
<li><p><strong>Serving online.</strong> Setiap permintaan membawa satu item. Kami menguji server yang menangani permintaan satu per satu dan dengan dynamic batching di sisi server.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Gambar 1: Ingestion offline mengirim batch yang disiapkan pemanggil. Serving online menerima permintaan satu item, yang dapat dikelompokkan oleh server menjadi batch.</span>
  </span>
</p>
<p>Catatan tentang cakupan: semua pengujian berjalan pada satu DGX Spark (GB10), yang CPU dan GPU-nya berbagi memori 128 GB. Garis dasar CPU menggunakan 10 dari 20 inti Arm-nya, dan kedua model berukuran dasar. CPU yang berbeda, GPU yang berbeda, atau model yang lebih besar akan mengubah rasio, jadi perlakukan angka-angka ini sebagai titik referensi, bukan konstanta.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Ingestion Offline: Seberapa Banyak Waktu yang Dihemat GPU<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">Latensi satu item saja sudah lebih memihak GPU</h3><p>Kami mengambil 300 sampel teks dan 300 sampel gambar, lalu menjalankan lima putaran per pengaturan, satu item pada satu waktu: setiap item baru dimulai hanya setelah item sebelumnya selesai. Kami melaporkan median (P50) dan persentil ke-95 (P95), yang menunjukkan latensi ekor.</p>
<p><strong>Latensi satu item, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Model</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (teks)</td><td>66,95 / 103,32</td><td>10,45 / 13,28</td><td>3,47 / 4,75</td></tr>
<tr><td>CLIP ViT-B/32 (gambar)</td><td>16,28 / 17,14</td><td>6,65 / 7,76</td><td>3,07 / 3,64</td></tr>
</tbody>
</table>
</div>
<p>Untuk teks, latensi median turun dari sekitar 67 ms pada CPU FP32 menjadi hanya di atas 10 ms pada GPU FP32 dan sekitar 3,5 ms pada GPU BF16. Untuk gambar, latensi turun dari 16,28 ms menjadi 6,65 ms dan 3,07 ms. Bahkan satu item pada satu waktu, GPU jelas lebih cepat.</p>
<p>Namun, pekerjaan ingestion nyata tidak berjalan satu item pada satu waktu. Pekerjaan tersebut mengelompokkan item ke dalam batch, dan di sinilah paralelisme GPU memiliki lebih banyak ruang untuk memberikan hasil.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Waktu proses seluruh dataset</h3><p>Ukuran batch adalah jumlah item yang diproses model dalam satu panggilan inferensi. Batch yang terlalu kecil membuat komputasi menganggur. Batch yang terlalu besar menghadapi batasan seperti memori GPU, panjang input, dan seberapa cepat pra-pemrosesan dapat memberi makan model. Jadi kami menguji ukuran batch 1, 8, 32, dan 64. Setiap pengaturan memproses seluruh dataset dalam urutan yang sama, tiga putaran per ukuran batch. Kami memilih ukuran batch dengan waktu proses median tercepat, lalu menjalankan tiga putaran lagi dengan ukuran tersebut untuk konfirmasi. Waktu yang dicatat mencakup batch parsial terakhir.</p>
<p>Proses offline menggunakan empat pekerja pra-pemrosesan yang persisten dan satu instance model. Pengukuran waktu gambar dimulai dari JPEG terkompresi di memori dan mencakup dekode, pra-pemrosesan, inferensi, transfer data, dan normalisasi, berakhir saat semua vektor dapat dibaca di memori CPU. I/O disk, pemuatan model, penyisipan vektor, dan pembuatan indeks tidak termasuk.</p>
<p><strong>Waktu untuk membuat embedding seluruh dataset</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Model (ukuran dataset)</th><th>Pengaturan</th><th>Ukuran batch tercepat yang diuji</th><th>Waktu seluruh dataset</th><th>Percepatan vs. CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5.183 item)</td><td>CPU FP32</td><td>1</td><td>370,76 dtk</td><td>1,00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 item)</td><td>GPU FP32</td><td>8</td><td>51,33 dtk</td><td>7,22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 item)</td><td>GPU BF16</td><td>8</td><td>15,68 dtk</td><td>23,64×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 gambar)</td><td>CPU FP32</td><td>64</td><td>36,62 dtk</td><td>1,00×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 gambar)</td><td>GPU FP32</td><td>64</td><td>5,35 dtk</td><td>6,85×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 gambar)</td><td>GPU BF16</td><td>32</td><td>1,96 dtk</td><td>18,65×</td></tr>
</tbody>
</table>
</div>
<p>Untuk 5.183 item teks, GPU FP32 memangkas total waktu dari 370,76 dtk menjadi 51,33 dtk (7,22×), dan GPU BF16 memangkasnya menjadi 15,68 dtk (23,64×). Untuk 3.925 gambar, GPU FP32 memangkasnya dari 36,62 dtk menjadi 5,35 dtk (6,85×), dan GPU BF16 menjadi 1,96 dtk (18,65×), atau sekitar 2.000 gambar per detik.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Mengapa batch yang lebih besar tidak selalu lebih cepat</h3><p>Ukuran batch terbaik berbeda-beda tergantung model dan pengaturan:</p>
<ul>
<li><p>Pada <code translate="no">CLIP ViT-B/32</code> dengan GPU BF16, beralih dari ukuran batch 8 ke 32 memangkas total waktu dari 2,57 dtk menjadi 1,99 dtk, tetapi beralih ke 64 menaikkannya sedikit, menjadi 2,02 dtk.</p></li>
<li><p>Pada <code translate="no">BGE-base-en-v1.5</code> dengan GPU BF16, ukuran batch 8 dan 64 selesai hampir dalam waktu yang sama: 15,81 dtk dan 15,82 dtk.</p></li>
<li><p>Pada <code translate="no">BGE-base-en-v1.5</code> dengan CPU FP32, ukuran batch 1 adalah pengaturan tercepat yang kami uji.</p></li>
</ul>
<p>Tidak ada satu ukuran batch terbaik pun yang berlaku di semua model, panjang input, perangkat keras, dan pipeline. Uji beberapa ukuran pada input Anda sendiri sebelum memutuskan konfigurasi ingestion.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Serving Online: Berapa Banyak Permintaan yang Muat dalam Batas Latensi<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lalu lintas online bekerja berbeda dari ingestion. Pemanggil tidak dapat menyiapkan batch; pengguna mengirim permintaan secara independen, masing-masing satu item, dan permintaan baru sering tiba saat permintaan sebelumnya masih berjalan atau menunggu dalam antrean.</p>
<p>QPS tinggi hanya berguna jika permintaan selesai tepat waktu. Sebuah server dapat menampilkan angka QPS yang besar sementara permintaan menunggu dalam antrean panjang, yang tidak membantu aplikasi real-time. Yang penting adalah throughput tertinggi yang dapat dipertahankan server dalam batas latensi, jadi kami melacak dua metrik secara bersamaan:</p>
<ul>
<li><p><strong>Latensi P95:</strong> 95% permintaan selesai dalam waktu ini.</p></li>
<li><p><strong>QPS:</strong> permintaan yang berhasil diselesaikan per detik.</p></li>
</ul>
<p>Kami menetapkan dua batas P95 untuk layanan embedding: 50 ms dan 100 ms. Pengukuran waktu berjalan dari saat klien mengirim permintaan hingga menerima vektor lengkap, termasuk antrean, pra-pemrosesan, inferensi, dan respons. Klien dan server berjalan di mesin yang sama, berkomunikasi melalui loopback TCP, dan masing-masing memiliki 10 inti CPU sendiri.</p>
<p>Batas-batas ini hanya mencakup layanan embedding. Permintaan RAG lengkap juga membutuhkan waktu untuk jaringan, pencarian vektor, dan generasi LLM.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Menemukan rentang beban dengan konkurensi tetap</h3><p>Sebelum mengukur throughput, kami menemukan rentang kerja setiap pengaturan dengan pengujian konkurensi tetap. Konkurensi tetap menjaga sejumlah permintaan tetap berjalan: segera setelah satu selesai, klien mengirim yang lain. Kami menaikkan angka tersebut selangkah demi selangkah, menjalankan setiap tingkat selama 60 detik, dan mengulanginya tiga kali. Pada CPU FP32, misalnya, batas P95 50 ms bertahan hingga 3 permintaan konkuren untuk teks dan 2 untuk gambar. Pada 100 ms, tingkat tertinggi yang kami uji yang masih memenuhi batas adalah 8 dan 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Throughput berkelanjutan dalam batas latensi</h3><p>Selanjutnya, kami mensimulasikan kedatangan independen. Klien mengirim permintaan pada interval acak, terlepas dari apakah permintaan sebelumnya telah kembali. Setiap tingkat pengiriman berjalan selama lima menit, diulang tiga kali dengan seed acak yang berbeda. Suatu tingkat dihitung berkelanjutan hanya jika memenuhi keempat kondisi:</p>
<ol>
<li><p>Ketiga putaran tetap berada dalam batas P95.</p></li>
<li><p>Kegagalan dan waktu habis tetap pada atau di bawah 0,1% di setiap putaran.</p></li>
<li><p>Server mampu mengimbangi tingkat pengiriman klien.</p></li>
<li><p>Antrean tidak terus bertambah.</p></li>
</ol>
<p>Untuk setiap pengaturan, kami menguji penanganan satu-per-satu dan dynamic batching, lalu melaporkan QPS berkelanjutan yang lebih tinggi, menggunakan median dari tiga putaran. Setiap permintaan membawa satu input, jadi QPS di sini sama dengan vektor yang dihasilkan per detik.</p>
<p><strong>QPS berkelanjutan tertinggi dalam batas P95</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Model</th><th>Batas P95</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (teks)</td><td>50 ms</td><td>48,08</td><td>813,62</td><td>2.467,15</td></tr>
<tr><td>BGE-base-en-v1.5 (teks)</td><td>100 ms</td><td>75,90</td><td>842,60</td><td>2.488,39</td></tr>
<tr><td>CLIP ViT-B/32 (gambar)</td><td>50 ms</td><td>26,29</td><td>347,34</td><td>626,45</td></tr>
<tr><td>CLIP ViT-B/32 (gambar)</td><td>100 ms</td><td>50,21</td><td>399,41</td><td>647,14</td></tr>
</tbody>
</table>
</div><p>Pada anggaran 50 ms, GPU FP32 melayani 16,92× QPS CPU untuk teks dan 13,21× untuk gambar. GPU BF16 melayani 51,31× untuk teks dan 23,83× untuk gambar. Menggandakan anggaran menjadi 100 ms menaikkan throughput teks CPU dari 48 menjadi 76 QPS, tetapi hampir tidak menggerakkan GPU BF16, dari 2.467 menjadi 2.488.</p>
<p>Komputasi GPU hanyalah sebagian dari cerita. Cara server menjadwalkan permintaan masuk juga membuat perbedaan besar.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Dynamic batching: bagaimana GPU mampu mengimbangi permintaan satu per satu</h3><p>GPU bekerja paling baik dengan batch, tetapi klien online mengirim satu item per permintaan. Jika server menjalankan setiap permintaan begitu tiba, sebagian besar kapasitas paralel GPU akan menganggur. Dynamic batching adalah solusi yang umum. Server menahan permintaan masuk dalam antrean untuk waktu yang sangat singkat, mengelompokkan apa pun yang tiba menjadi satu batch, menjalankan inferensi sekali, dan mengirimkan setiap hasil kembali ke pemanggilnya.</p>
<p>Untuk <code translate="no">BGE-base-en-v1.5</code> pada GPU BF16 dengan anggaran 50 ms, menangani permintaan satu per satu mencapai puncak 316,62 QPS. Dengan dynamic batching (waktu tunggu maksimum 3 ms dan ukuran batch maksimum 16), throughput berkelanjutan naik menjadi 2.467,15 QPS, 7,8× lebih tinggi. Latensi P95 terburuk di tiga putaran adalah 36,94 ms, masih di dalam anggaran 50 ms. Dynamic batching adalah salah satu alasan utama GPU melaju begitu jauh di depan secara online.</p>
<p>Ini tidak membantu dalam setiap kasus. Menunggu untuk mengisi batch menggunakan sebagian dari anggaran latensi. Jika permintaan datang terlalu jarang, waktu tunggu bisa memakan biaya lebih banyak daripada penghematan yang diberikan batching.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">Apakah BF16 Menurunkan Kualitas Retrieval?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Embedding yang lebih cepat hanya berguna jika kualitas retrieval tetap terjaga. Jadi kami memeriksa apakah vektor dari setiap pengaturan menghasilkan performa yang berbeda pada tugas retrieval teks dan tugas klasifikasi gambar.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Retrieval teks pada SciFact</h3><p>Kami menggunakan 300 query pengujian SciFact. Setiap pengaturan melakukan embedding pada query dan dokumen dengan presisinya masing-masing. Ketiganya kemudian menjalankan pencarian inner-product yang sama persis di CPU dalam FP32, sehingga pengaturan indeks aproksimasi tidak dapat memengaruhi perbandingan; hanya embedding yang berbeda.</p>
<ul>
<li><p><strong>Recall@10:</strong> proporsi dokumen relevan dari setiap query yang muncul di 10 hasil teratas.</p></li>
<li><p><strong>nDCG@10:</strong> memperhitungkan baik apakah dokumen relevan muncul maupun seberapa tinggi peringkatnya.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrik</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0,8742</td><td>0,8742</td><td>0,8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0,7404</td><td>0,7404</td><td>0,7424</td></tr>
</tbody>
</table>
</div>
<p>Recall@10 identik di ketiga pengaturan. nDCG@10 tidak turun dengan BF16; hasilnya justru sedikit lebih tinggi (0,7424 vs. 0,7404), perbedaan yang cukup kecil untuk dianggap tidak ada perubahan.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Klasifikasi gambar pada Imagenette</h3><p>Kami menggunakan 3.925 gambar validasi Imagenette. Embedding teks untuk 10 nama kelas berasal dari CPU FP32 dalam setiap kasus. Setiap pengaturan melakukan embedding pada gambar, dan setiap gambar diberi kelas dengan kemiripan tertinggi. Kami menghitung akurasi top-1.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrik</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Akurasi top-1 Imagenette</td><td>98,47%</td><td>98,47%</td><td>98,50%</td></tr>
<tr><td>Prediksi benar (total 3.925)</td><td>3.865</td><td>3.865</td><td>3.866</td></tr>
</tbody>
</table>
</div>
<p>Akurasi pada dasarnya sama di ketiga pengaturan. BF16 mengklasifikasikan satu gambar lebih banyak dengan benar.</p>
<p>Vektor BF16 memang berbeda secara numerik dari vektor FP32, tetapi pada model, kumpulan data, dan tugas ini, kami tidak melihat penurunan metrik hilir. Itu tidak berarti BF16 tidak pernah mengorbankan kualitas pada model atau data lain. Jika akurasi penting untuk aplikasi Anda, bandingkan BF16 dengan FP32 pada data Anda sendiri dan tugas retrieval yang sesungguhnya.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">Cara Memilih CPU atau GPU untuk Embedding<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Beban kerja</th><th>Yang perlu dicoba terlebih dahulu</th></tr>
</thead>
<tbody>
<tr><td>Ingesti massal atau backfill</td><td>GPU. Uji beberapa ukuran batch, dan coba BF16 setelah pemeriksaan kualitas.</td></tr>
<tr><td>Serving online dengan lalu lintas stabil atau tinggi</td><td>GPU dengan dynamic batching. Sesuaikan waktu tunggu maksimum dan ukuran batch maksimum dengan tingkat kedatangan dan anggaran latensi Anda.</td></tr>
<tr><td>Serving online dengan lalu lintas ringan</td><td>Ukur kapasitas CPU di bawah lalu lintas yang realistis terlebih dahulu. Mungkin sudah memenuhi target latensi dan QPS Anda.</td></tr>
<tr><td>Aplikasi yang sensitif terhadap akurasi</td><td>Tetapkan baseline FP32, lalu bandingkan BF16 pada Recall@K, kualitas peringkat, dan query nyata, bukan hanya perbedaan vektor mentah.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">Yang Perlu Diperiksa Jika Embedding GPU Tidak Jauh Lebih Cepat<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Keluhan yang umum berbunyi seperti ini: seseorang memindahkan model embedding ke GPU, melayaninya satu permintaan pada satu waktu, dan melihat utilisasi GPU tetap rendah sementara throughput hampir tidak membaik. Berdasarkan hasil ini, periksa lima hal:</p>
<ol>
<li><p><strong>Apakah item di-embedding satu per satu?</strong> Untuk ingesti, kirim batch. Untuk serving online, aktifkan dynamic batching. Dalam pengujian ini, dynamic batching menaikkan throughput teks GPU BF16 dari 316,62 menjadi 2.467,15 QPS.</p></li>
<li><p><strong>Apakah ukuran batch sudah disetel?</strong> Terlalu kecil membuat GPU menganggur. Terlalu besar akan mencapai batas memori, panjang input, atau preprocessing. Uji beberapa ukuran, seperti yang kami lakukan dengan 1, 8, 32, dan 64.</p></li>
<li><p><strong>Apakah preprocessing dapat mengimbangi?</strong> Tokenisasi teks dan decoding gambar terjadi sebelum model dijalankan, dan kecepatannya membatasi seberapa banyak batch yang lebih besar membantu. Proses offline kami menggunakan empat pekerja preprocessing yang persisten.</p></li>
<li><p><strong>Apakah Anda masih menggunakan FP32?</strong> GPU BF16 menyelesaikan seluruh kumpulan data sekitar 3× lebih cepat daripada GPU FP32 (15,68 dtk vs. 51,33 dtk untuk teks, 1,96 dtk vs. 5,35 dtk untuk gambar). Periksa kualitas sebelum beralih.</p></li>
<li><p><strong>Apakah lalu lintas terlalu jarang untuk di-batch?</strong> Dengan sedikit permintaan, dynamic batching hanya memiliki sedikit item untuk dikelompokkan, dan waktu tunggu menggerogoti anggaran latensi Anda. Pada tingkat itu, CPU mungkin dapat melayani lalu lintas Anda dengan sama baiknya.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Kesimpulan<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pada DGX Spark ini, GPU memangkas waktu embedding untuk ingesti massal dan melayani jauh lebih banyak permintaan online dalam anggaran latensi yang sama, selama pekerjaan mencapai GPU dalam bentuk batch. BF16 menambahkan percepatan besar lainnya tanpa penurunan kualitas yang terukur pada dua tugas kami. CPU masih memiliki tempatnya: untuk lalu lintas online yang ringan, CPU mungkin memenuhi target Anda tanpa perangkat keras tambahan.</p>
<p>Embedding adalah paruh pertama dari pipeline. Untuk paruh pencarian, lihat <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Bagian 1: Apakah GPU Selalu Lebih Cepat daripada CPU untuk Pencarian Vektor?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Benchmark Embedding pada Data Anda Sendiri<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>Pustaka model <a href="https://milvus.io/docs/embeddings.md">PyMilvus</a> membungkus model sumber terbuka seperti Sentence Transformers dan BGE-M3, sehingga Anda dapat menghasilkan embedding dan memasukkannya ke Milvus dari satu skrip.</p></li>
<li><p>Bergabunglah dengan <a href="https://milvus.io/slack">komunitas Slack Milvus</a> untuk membandingkan pengaturan embedding dan catatan benchmark dengan pengembang lain.</p></li>
<li><p><a href="https://milvus.io/office-hours">Pesan sesi Milvus Office Hours gratis</a> untuk membahas pipeline Anda bersama para insinyur kami.</p></li>
</ul>
