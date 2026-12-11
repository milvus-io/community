---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Memilih Indeks HNSW yang Tepat di Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Bandingkan benchmark Milvus HNSW, SQ, PQ, dan PRQ untuk menyeimbangkan recall,
  latensi, throughput, memori, dan biaya penyempurnaan.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus menawarkan HNSW, HNSW_SQ, HNSW_PQ, dan HNSW_PRQ untuk pencarian vektor berbasis graf. Keempatnya menggunakan graf hierarkis untuk menemukan vektor terdekat, tetapi menyimpan dan membandingkan vektor-vektor tersebut dengan cara yang berbeda. Perbedaan tersebut memengaruhi recall, performa kueri, penggunaan memori, dan biaya pembangunan indeks.</p>
<p>Memilih di antara mereka dimulai dari apa yang perlu dihasilkan oleh tahap pengambilan Anda. Indeks yang mengembalikan hasil langsung ke aplikasi memiliki kebutuhan yang berbeda dari indeks yang menghasilkan kumpulan kandidat yang lebih besar untuk reranker di tahap hilir. Batasan memori dan seberapa sering Anda membangun ulang indeks juga memengaruhi pilihan. Penyempurnaan opsional menambah pertimbangan lain: indeks terkompresi dapat menggunakan representasi presisi lebih tinggi untuk melakukan peringkat ulang pada kandidatnya, meningkatkan recall dengan biaya tambahan.</p>
<p>Untuk membandingkan pilihan-pilihan ini, kami melakukan benchmarking terhadap keempat tipe indeks di <strong>Milvus 2.6.17</strong> pada dataset <strong>VectorDBBench Cohere 1M</strong>. Kami mengukur recall, throughput, latensi, memori, dan biaya pembangunan, lalu memvariasikan presisi kuantisasi, keluasan pencarian, dan penyempurnaan. Hasilnya menunjukkan di mana setiap konfigurasi yang diuji bekerja dengan baik dan penyesuaian mana yang layak dilakukan ketika recall kurang memadai.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">Bagaimana keempat tipe indeks HNSW berbeda<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW mengorganisasikan vektor ke dalam graf kedekatan hierarkis. Pencarian dimulai di lapisan atas yang jarang, bergerak menuju wilayah yang menjanjikan, dan memperluas kandidat di lapisan bawah. Varian HNSW Milvus berbagi kerangka pencarian yang sama; perbedaan utamanya adalah representasi vektor yang digunakan untuk pembangunan graf dan penghitungan jarak.</p>
<table>
<thead>
<tr><th><strong>Indeks</strong></th><th><strong>Representasi vektor</strong></th><th><strong>Kapan mengevaluasinya</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>Vektor FP32 presisi penuh</td><td>Menetapkan referensi tanpa kuantisasi vektor.</td></tr>
<tr><td>HNSW_SQ</td><td>Lebih sedikit bit per dimensi</td><td>Mengurangi memori vektor dan membandingkan kehilangan recall pada lebar bit yang berbeda.</td></tr>
<tr><td>HNSW_PQ</td><td>Indeks codebook untuk kelompok dimensi</td><td>Mengevaluasi kompresi yang lebih kuat dengan panjang kode yang dapat dikonfigurasi.</td></tr>
<tr><td>HNSW_PRQ</td><td>Aproksimasi PQ ditambah kode residual</td><td>Mengevaluasi tahap pengodean tambahan ketika aproksimasi PQ kehilangan terlalu banyak informasi.</td></tr>
</tbody>
</table>
<p>Ini adalah titik awal untuk evaluasi. Di dalam setiap tipe indeks terkuantisasi, parameter pengodean dan pengaturan penyempurnaan opsional dapat secara substansial mengubah hasilnya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Gambar 1. Varian indeks HNSW Milvus berbagi kerangka pencarian graf yang sama sambil menggunakan representasi vektor yang berbeda. Penyempurnaan opsional berlaku untuk varian terkuantisasi; koneksi graf mereka tidak perlu cocok dengan HNSW FP32.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW mempertahankan representasi vektor penuh</h3><p>Konfigurasi HNSW standar kami menggunakan vektor FP32, tanpa kuantisasi vektor. Ini menyediakan referensi untuk mengukur apa yang diubah oleh kompresi: perbedaan recall, performa kueri, penggunaan memori, dan waktu pembangunan.</p>
<p>Vektor presisi penuh tidak membuat pencarian HNSW menjadi eksak. Traversal graf tetap menentukan kandidat mana yang ditemukan. Oleh karena itu, menetapkan referensi FP32 mencakup penyetelan pencarian graf, daripada berasumsi bahwa indeks tanpa kuantisasi akan mengembalikan setiap tetangga terdekat sebenarnya.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ mengurangi presisi dimensi per dimensi</h3><p><strong>Kuantisasi skalar (SQ)</strong> merepresentasikan setiap dimensi dengan lebih sedikit bit. SQ8 dan SQ6 menggunakan masing-masing 8 dan 6 bit per dimensi, dengan rentang yang diestimasi secara terpisah untuk setiap dimensi. Keduanya mempertahankan struktur dimensional vektor sambil mengurangi presisi nilai individual.</p>
<p>SQ4U, tersedia di Milvus 2.6.8 dan yang lebih baru, menggunakan nilai unsigned 4-bit dengan rentang global bersama. Rentang bersama tersebut membuatnya lebih cocok untuk vektor yang dinormalisasi atau dataset dengan distribusi nilai yang serupa di seluruh dimensi. Representasi yang lebih kecil dapat menghemat lebih banyak ruang, tetapi efeknya pada recall dan throughput perlu diukur; menurunkan lebar bit tidak menjamin peningkatan performa yang berguna.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ mengompresi kelompok dimensi</h3><p><strong>Kuantisasi produk (PQ)</strong> membagi sebuah vektor menjadi m subvektor dan merepresentasikan masing-masing dengan indeks ke dalam codebook yang dipelajari. Parameter nbits menentukan jumlah bit yang digunakan untuk setiap indeks codebook. Bersama-sama, m dan nbits mengontrol panjang kode dan anggaran aproksimasi.</p>
<p>Untuk vektor 768-dimensi kami, m=96 memberikan delapan dimensi per subvektor. Dengan nbits=8, setiap indeks codebook memakan satu byte, menghasilkan kode 96-byte per vektor. Ini jauh lebih kecil daripada representasi SQ8 768-byte dalam pengujian yang sama, tetapi juga merupakan anggaran kompresi yang berbeda. Membandingkan keduanya mensyaratkan pertimbangan recall yang dihasilkan, bukan hanya ukuran indeks.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ juga mengodekan kesalahan aproksimasi yang tersisa</h3><p><strong>Kuantisasi residual produk (PRQ)</strong> menggunakan tahap tambahan untuk mengodekan kesalahan yang tersisa dari aproksimasi sebelumnya. Setelah aproksimasi PQ pertama, tahap lain mengodekan residualnya. Lebih banyak tahap mempertahankan lebih banyak informasi dan menambah pekerjaan pengodean, pelatihan, dan pencarian.</p>
<p>Konfigurasi PRQ kami menggunakan m=96, nbits=8, dan nrq=2, untuk dua tahap kuantisasi dan kode 192-byte per vektor. Perbandingannya dengan konfigurasi PQ 96-byte dengan demikian mengukur efek dari pengodean residual dan anggaran kode yang lebih besar sekaligus. Ini bukan perbandingan pada rasio kompresi yang sama.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Gambar 2. SQ mengkuantisasi dimensi individual, PQ mengodekan kelompok dimensi, dan PRQ menambahkan tahap untuk mengodekan kesalahan residual. Panjang kode teoretis tidak termasuk graf, codebook, metadata, dan overhead penyempurnaan.</p>
<p>Representasi yang digunakan dalam benchmark ini memiliki ukuran payload teoretis berikut:</p>
<table>
<thead>
<tr><th><strong>Indeks</strong></th><th><strong>Representasi yang diuji</strong></th><th><strong>Byte per vektor</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3.072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Untuk PQ, panjang kode adalah m × nbits / 8 byte; PRQ mengalikan anggaran tersebut dengan nrq. Ukuran payload ini tidak termasuk graf HNSW, codebook, metadata, dan data penyempurnaan opsional. Berkas indeks aktual dan memori runtime lebih besar.</p>
<p>Representasi vektor juga dapat memengaruhi graf itu sendiri. Kesalahan kuantisasi dapat mengubah pemilihan tetangga selama konstruksi dan pengurutan kandidat selama pencarian, sehingga menggunakan parameter graf yang sama tidak menjamin koneksi yang identik di seluruh tipe indeks.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Di mana penyempurnaan berperan dalam pilihan<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kuantisasi memengaruhi jarak yang digunakan untuk menemukan dan memeringkat kandidat. <strong>Penyempurnaan</strong> memberikan indeks terkuantisasi representasi lain untuk langkah peringkat akhir: indeks dasar mengambil kandidat, Milvus menghitung ulang jarak mereka menggunakan refine_type, dan pencarian mengembalikan hasil TopK terbaik setelah peringkat ulang.</p>
<p>Perbedaan ini penting saat memilih indeks. Pengodean dasar mungkin cukup kecil untuk anggaran memori Anda, tetapi representasi yang dipertahankan untuk penyempurnaan dapat membuat konfigurasi lengkap menjadi jauh lebih besar.</p>
<table>
<thead>
<tr><th><strong>Parameter</strong></th><th><strong>Diatur selama</strong></th><th><strong>Tujuan</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Konstruksi indeks</td><td>Mengaktifkan penyempurnaan dan mempertahankan data penyempurnaan.</td></tr>
<tr><td>refine_type</td><td>Konstruksi indeks</td><td>Memilih representasi yang digunakan untuk peringkat ulang.</td></tr>
<tr><td>ef</td><td>Pencarian</td><td>Mengontrol keluasan pencarian graf.</td></tr>
<tr><td>refine_k</td><td>Pencarian</td><td>Meminta jumlah kandidat TopK dikalikan refine_k untuk penyempurnaan.</td></tr>
</tbody>
</table>
<p>Untuk HNSW_SQ, representasi penyempurnaan harus lebih presisi daripada sq_type dasar. Misalnya, SQ6 dapat menggunakan penyempurnaan SQ8 atau FP32; SQ8 dapat menggunakan penyempurnaan BF16, FP16, atau FP32. FP32 menyediakan peringkat ulang presisi penuh, sementara penyempurnaan SQ8 masih memperkenalkan kesalahan representasi.</p>
<p>refine_k menetapkan jumlah kandidat relatif terhadap TopK. Dengan TopK=100 dan refine_k=4, pencarian dasar diminta hingga 400 kandidat, yang kemudian diperingkat ulang untuk mengembalikan 100 hasil. Kumpulan kandidat yang lebih besar memberi penyempurnaan lebih banyak peluang untuk memulihkan tetangga sebenarnya yang berada di bawah 100 teratas awal. Ini juga menambah biaya pengambilan, penghitungan jarak, dan akses memori. Tetangga yang tidak ada dalam kumpulan kandidat tetap tidak tersedia bagi reranker.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Gambar 3. Alur kerja konseptual untuk pengambilan HNSW terkuantisasi dan penyempurnaan presisi lebih tinggi. Pencarian dasar meminta kandidat TopK dikalikan refine_k, memeringkat ulang mereka menggunakan refine_type, dan mengembalikan hasil TopK.</p>
<p>ef dan refine_k menangani bagian yang berbeda dari proses ini. Meningkatkan ef memperluas pencarian graf; meningkatkan refine_k meminta indeks dasar untuk lebih banyak kandidat yang akan diperingkat ulang. Efeknya harus diukur bersama-sama, termasuk biaya untuk menemukan kumpulan kandidat yang diperluas.</p>
<p>Representasi penyempurnaan yang dipertahankan menambah biaya penyimpanan indeks dan memori runtime. Penyempurnaan FP32 memerlukan akses ke vektor presisi penuh, meskipun keberadaan fisiknya di memori bergantung pada pemetaan memori, cache halaman, perilaku pemuatan, dan pola akses.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">Apa yang kami benchmark<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menggunakan dataset dan parameter konstruksi graf yang sama untuk membandingkan konfigurasi terpilih di keempat tipe indeks. Pengujian memeriksa baik indeks dasar maupun biaya pemulihan recall melalui penyempurnaan.</p>
<table>
<thead>
<tr><th><strong>Item</strong></th><th><strong>Konfigurasi</strong></th></tr>
</thead>
<tbody>
<tr><td>Server dan klien</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; klien dan server pada mesin yang sama</td></tr>
<tr><td>Perangkat keras</td><td>Mesin virtual KVM; Intel Xeon Gold 6226R @ 2.90 GHz; 16 vCPU; RAM 64 GB; satu node NUMA; dukungan AVX2 dan AVX-512</td></tr>
<tr><td>Sistem dan penyimpanan</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; perangkat blok virtual QEMU; ext4; Docker 26.1.3; tanpa batasan CPU, memori, atau cpuset tambahan</td></tr>
<tr><td>Dataset</td><td>VectorDBBench Cohere 1M; 1 juta vektor tersimpan; 1.000 vektor kueri; 768 dimensi</td></tr>
<tr><td>Pengambilan</td><td>COSINE; TopK=100; ef=128/256/512; refine_k=1/2/4/8 ketika penyempurnaan diaktifkan</td></tr>
<tr><td>Konfigurasi indeks</td><td>M=16, efConstruction=200; SQ8, SQ6, dan SQ4U; PQ: m=96, nbits=8; PRQ: parameter yang sama ditambah nrq=2</td></tr>
</tbody>
</table>
<p>M mengontrol konektivitas graf, dan efConstruction mengontrol keluasan kandidat selama konstruksi. Kami menetapkannya pada 16 dan 200 daripada mengoptimalkan graf secara independen untuk setiap representasi.</p>
<p>Kami menghitung <strong>Recall@100</strong> untuk setiap kueri sebagai pecahan dari ID vektor yang dikembalikan yang juga ada dalam 100 teratas ground-truth COSINE, lalu merata-ratakan hasilnya di seluruh 1.000 kueri. <strong>Latensi serial</strong> berasal dari eksekusi kueri-kueri tersebut secara berurutan. <strong>QPS puncak</strong> adalah throughput tertinggi yang diamati dalam pengujian beban konkuren; P95 yang terkait berasal dari pengujian konkuren yang sama, terpisah dari P95 serial.</p>
<p>Konfigurasi kunci diuji pada tingkat konkurensi 8, 16, dan 32 serta dijalankan tiga kali, dengan perbandingan utama umumnya melaporkan median QPS dan latensi. Pemindaian parameter menggunakan tingkat konkurensi 8 dan 16 dan merupakan rangkaian pengukuran terpisah. Nilai untuk konfigurasi yang sama karena itu dapat berbeda antara perbandingan utama dan pemindaian.</p>
<p>Pengukuran sumber daya menggunakan definisi berikut:</p>
<ul>
<li><p><strong>Memori</strong> adalah peningkatan memori kontainer sebelum dan sesudah memuat koleksi, diukur dengan docker stats --no-stream. Ini mencakup efek seperti perilaku alokasi, metadata segmen, cache halaman, dan pemetaan memori; ini bukan RSS proses Milvus yang ketat.</p></li>
<li><p><strong>Artefak indeks</strong> adalah estimasi berkas indeks tambahan yang dihasilkan selama konstruksi, tidak termasuk penggunaan disk lainnya dari instans.</p></li>
<li><p><strong>Waktu pembangunan</strong> dihitung dari create_index hingga konstruksi selesai, tidak termasuk ingesti data.</p></li>
</ul>
<p>Klien dan Milvus berbagi satu VM dan bersaing untuk sumber daya CPU. Hasil tidak termasuk latensi jaringan antar-host. Pengukuran ini membandingkan konfigurasi dalam lingkungan ini dan tidak boleh digunakan langsung untuk menentukan ukuran penempatan lain.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">Apa yang ditunjukkan oleh perbandingan indeks<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Perbandingan utama menggunakan ef yang dikonfigurasi = 256. Konfigurasi yang disempurnakan menggunakan FP32 dan refine_k=4. Menyamakan ef yang dikonfigurasi tidak membuat kueri bekerja secara setara: penyempurnaan meminta pencarian dasar untuk kumpulan kandidat yang lebih besar dan kemudian menghitung ulang jarak.</p>
<p>Dalam tabel, <strong>+ FP32</strong> atau <strong>+ SQ8</strong> mengidentifikasi presisi penyempurnaan. Nama indeks terkuantisasi saja berarti penyempurnaan dinonaktifkan.</p>
<table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>Konkurensi</strong></th><th><strong>P95 Serial</strong><br><strong>(ms)</strong></th><th><strong>P95 pada puncak</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1.042,9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1.001,4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>Tabel 1. Recall dan performa kueri pada ef yang dikonfigurasi = 256. Setiap nilai peak QPS memiliki konkurensi dan latensi P95 yang sesuai.</p>
<table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>Memori</strong><br><strong>(MB)</strong></th><th><strong>Artefak indeks</strong><br><strong>(MB)</strong></th><th><strong>Waktu pembuatan</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3.217</td><td>3.071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1.006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3.975</td><td>3.804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3.422</td><td>3.166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5.378,4</td></tr>
<tr><td>PRQ + FP32</td><td>3.508</td><td>3.266</td><td>5.337,1</td></tr>
</tbody>
</table>
<p>Tabel 2. Pengukuran sumber daya untuk konfigurasi yang sama. Memori dan artefak indeks adalah peningkatan yang diukur seperti yang didefinisikan di atas.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 adalah opsi kompresi pertama yang kuat</h3><p>SQ8 tanpa penyempurnaan menjaga recall tetap dekat dengan referensi FP32: 0,9761 dibandingkan 0,9807, perbedaan <strong>0,46 poin persentase</strong>. Throughput puncaknya adalah 793,1 QPS dibandingkan 614,8 QPS, sekitar 1,29 kali lebih tinggi, meskipun puncaknya terjadi pada tingkat konkurensi yang berbeda.</p>
<p>Peningkatan memori setelah pemuatan turun dari 3.217 MB menjadi 1.006 MB, <strong>31,3% dari referensi FP32</strong>, atau pengurangan sekitar 68,7%. Artefak indeks turun dari 3.071 MB menjadi 874 MB, dan waktu pembuatan turun dari 284,7 detik menjadi 161,5 detik. Untuk beban kerja yang dapat menerima perbedaan recall, SQ8 adalah konfigurasi pertama yang berguna untuk dievaluasi.</p>
<p>Lebar bit SQ yang lebih rendah menggeser keseimbangan lebih jauh:</p>
<table>
<thead>
<tr><th><strong>Jenis SQ</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Memori</strong><br><strong>(MB)</strong></th><th><strong>Artefak</strong><br><strong>(MB)</strong></th><th><strong>Pembangunan</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1.006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1.042,9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>Tabel 3. Konfigurasi SQ tanpa penyempurnaan pada ef=256. Latensi bersifat serial; ukuran memori dan artefak dalam MB.</p>
<p>SQ6 menghemat 178 MB memori tambahan dibandingkan SQ8, sementara recall turun sekitar 2,0 poin persentase dan throughput puncak hampir tidak berubah. SQ4U memberikan throughput lebih tinggi dan penggunaan memori lebih rendah, dengan recall 0,8861. Konfigurasi bit lebih rendah menawarkan kompresi tambahan, tetapi mereka membutuhkan persyaratan kualitas yang membenarkan kehilangan tersebut atau cara untuk memulihkannya.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ dan PRQ membuat kompromi yang berbeda untuk kode yang lebih kecil</h3><p>Tanpa penyempurnaan, konfigurasi PQ yang diuji memiliki peningkatan memori terkecil, 446 MB, dengan Recall@100 sebesar 0,6083. Anggaran kode PRQ yang lebih besar meningkatkan recall menjadi 0,7869 dan menggunakan 516 MB. Keduanya secara substansial lebih kecil daripada SQ8 dalam pengaturan ini, dengan recall yang jauh lebih rendah pada TopK yang diuji.</p>
<p>Biaya pembangunan semakin memisahkan keduanya. PQ membutuhkan waktu 363,3 detik untuk dibangun; PRQ membutuhkan 5.378,4 detik, sekitar 89,6 menit. Tahapan tambahan PRQ memulihkan sebagian informasi tetapi mahal untuk dibangun dalam pengujian ini. Biaya itu penting ketika indeks perlu sering dibangun ulang atau harus muat dalam jendela penerapan yang singkat.</p>
<p>Hasilnya menjelaskan anggaran kode khusus ini. Hasil tersebut tidak menetapkan batas recall tetap untuk PQ atau waktu pembangunan yang melekat pada PRQ. Mengubah m, nbits, atau nrq dapat mengubah perbandingan.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">Penyempurnaan FP32 mengubah perbandingan sumber daya</h3><p>Dengan refine_k=4, SQ8 ditambah penyempurnaan FP32 mencapai 0,9881 Recall@100, tetapi peningkatan memorinya naik menjadi 3.975 MB, di atas referensi FP32 HNSW sebesar 3.217 MB. PQ mencapai 0,9667 dengan 3.422 MB, dan PRQ mencapai 0,9869 dengan 3.508 MB.</p>
<p>PRQ juga mempertahankan waktu pembangunan yang lama dan latensi kueri yang lebih tinggi. Dengan penyempurnaan, ia memberikan 420,4 peak QPS dan P95 109,5 ms pada titik operasi tersebut. Penyempurnaan membuat recall yang lebih tinggi menjadi mungkin, tetapi membandingkan hanya kode dasar akan secara substansial mengecilkan biaya konfigurasi yang dihasilkan.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Penyesuaian mana yang memulihkan recall<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Perbandingan dasar mengidentifikasi tradeoff pada satu set parameter pencarian. Pemindaian berikut menguji apa yang harus diubah ketika suatu konfigurasi meleset dari recall yang diperlukan.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">Memperluas pencarian graf membantu SQ8 lebih daripada encoding PQ yang diuji</h3><table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>Tabel 4. Recall@100 saat ef yang dikonfigurasi meningkat. Konfigurasi yang disempurnakan menggunakan FP32 dan refine_k=4.</p>
<p>Konfigurasi yang disempurnakan meminta 400 kandidat untuk pemeringkatan ulang di setiap titik dalam pemindaian ini. Nilai ef yang dikonfigurasi saja tidak menjelaskan biaya pengambilan dan pemeringkatan ulang secara lengkap.</p>
<p>FP32 HNSW dan SQ8 tanpa penyempurnaan terus memperoleh recall seiring meningkatnya ef. <strong>SQ8 mencapai 0,9844 pada ef=512 tanpa penyempurnaan</strong>, menjadikan pencarian yang lebih luas sebagai salah satu opsi untuk melampaui recall 0,98 dalam beban kerja ini.</p>
<p>Konfigurasi PQ yang diuji hanya meningkat dari 0,6068 menjadi 0,6088, sementara PRQ meningkat dari 0,7816 menjadi 0,7896. Untuk konfigurasi tanpa penyempurnaan tersebut, pencarian yang lebih luas pada rentang ini menghasilkan sedikit recall tambahan. Plateau tersebut adalah alasan untuk mengevaluasi anggaran encoding lain atau penyempurnaan. Itu tidak mengisolasi satu penyebab untuk semua kehilangan recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Gambar 4. Peak QPS versus ef yang dikonfigurasi dari pemindaian parameter terpisah. Konfigurasi yang disempurnakan menggunakan FP32 dan refine_k=4.</p>
<p>Pencarian yang lebih luas umumnya mengurangi throughput. Peningkatan ef berguna ketika perolehan recall yang dihasilkan sepadan dengan biaya latensi dan throughput-nya.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Lebih banyak kandidat penyempurnaan meningkatkan recall dan mengurangi throughput</h3><p>Dengan penyempurnaan FP32 diaktifkan dan ef yang dikonfigurasi = 256, peningkatan refine_k menghasilkan hasil recall berikut:</p>
<table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>Tabel 5. Recall@100 pada nilai refine_k yang berbeda dengan penyempurnaan FP32.</p>
<p>PQ menunjukkan perolehan terbesar, naik dari 0,8629 pada refine_k=1 menjadi 0,9848 pada 8. Mengoper lebih banyak kandidat ke penyempurnaan FP32 secara substansial meningkatkan hasil akhir untuk encoding ini.</p>
<p>PRQ meningkat dari 0,9704 menjadi 0,9931, sementara peak QPS turun dari 560,1 menjadi 270,9 dan P95 serial naik dari 12,3 ms menjadi 24,5 ms. SQ8 mencatat 0,9807 pada refine_k=1 dan 2, kemudian mencapai 0,9940 pada 8; peak QPS turun dari 768,6 menjadi 443,0 selama pemindaian.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Gambar 5. Peak QPS versus refine_k pada ef yang dikonfigurasi = 256 dari pemindaian parameter terpisah. Ketiga konfigurasi menggunakan penyempurnaan FP32.</p>
<p>Penyempurnaan FP32 juga mempersempit kesenjangan recall antara lebar bit SQ. Pada refine_k=4 dan 8, masing-masing, Recall@100 adalah:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0,9830 dan 0,9899.</p></li>
<li><p><strong>SQ6:</strong> 0,9875 dan 0,9936.</p></li>
<li><p><strong>SQ8:</strong> 0,9881 dan 0,9940.</p></li>
</ul>
<p>Konfigurasi tersebut mendekati recall yang serupa, tetapi mempertahankan data FP32 tetap mahal. Peningkatan memori SQ4U naik dari 608 MB tanpa penyempurnaan menjadi 3.564 MB dengan penyempurnaan FP32. Presisi yang lebih rendah dalam indeks dasar tidak mempertahankan keunggulan memori yang sama setelah data penyempurnaan presisi penuh disertakan.</p>
<p>Pemindaian parameter SQ juga menunjukkan bahwa encoding dasar bit lebih rendah dapat mempertahankan keunggulan throughput dengan penyempurnaan FP32. Pada ef yang dikonfigurasi = 256 dan refine_k=8, konfigurasi yang diukur adalah:</p>
<table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>Memori (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3.975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3.764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3.564</td></tr>
</tbody>
</table>
<p>Tabel 6. Konfigurasi SQ dengan penyempurnaan FP32 pada ef yang dikonfigurasi = 256 dan refine_k=8. Nilai QPS berasal dari pemindaian parameter SQ; memori adalah peningkatan kontainer setelah pemuatan.</p>
<p>SQ4U mempertahankan keunggulan throughput, tetapi recall 0,9899-nya tidak memenuhi batas minimum ketat 0,99. Ini adalah titik recall yang berdekatan, bukan perbandingan recall yang setara. SQ bit lebih rendah tetap layak dievaluasi ketika throughput penting, bahkan jika penyempurnaan FP32 menyerap sebagian besar penghematan memori.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">Presisi penyempurnaan menawarkan cara lain untuk mengendalikan biaya</h3><p>FP32 adalah salah satu pilihan representasi penyempurnaan. Pada ef=256 dan refine_k=4, kami juga menguji penyempurnaan SQ8 untuk SQ6 dan SQ4U:</p>
<table>
<thead>
<tr><th><strong>Dasar + penyempurnaan</strong></th><th><strong>Recall@100</strong></th><th><strong>Peak QPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Memori</strong><br><strong>(MB)</strong></th><th><strong>Artefak</strong><br><strong>(MB)</strong></th><th><strong>Pembangunan</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3.764</td><td>3.621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1.555</td><td>1.423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3.564</td><td>3.438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1.381</td><td>1.240</td><td>176.3</td></tr>
</tbody>
</table>
<p>Tabel 7. Perbandingan presisi penyempurnaan. P95 adalah latensi serial; ukuran memori dan artefak dalam MB.</p>
<p>Untuk SQ6, mengganti penyempurnaan dari FP32 ke SQ8 mengurangi peningkatan memori dari 3.764 MB menjadi <strong>1.555 MB</strong>, sementara recall turun dari 0,9875 menjadi <strong>0,9818</strong>, perbedaan 0,57 poin persentase. Peak QPS serupa dalam pengukuran ini. Konfigurasi ini memenuhi ambang recall 0,98 sambil mempertahankan lebih banyak penghematan memori secara substansial.</p>
<p>SQ4U dengan penyempurnaan SQ8 menggunakan 1.381 MB dan mencapai recall 0,9779. Ini mungkin berguna ketika recall tersebut memadai, tetapi tidak memenuhi ambang ketat 0,98 pada pengaturan ini. Pilih presisi penyempurnaan dan jumlah kandidat bersama-sama; representasi presisi tertinggi mungkin melebihi apa yang dibutuhkan dan mampu dibayar oleh aplikasi.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">Apa yang tidak ditetapkan oleh eksperimen ini</h3><p>Benchmark ini mencakup vektor 768 dimensi Cohere 1M, COSINE, dan TopK=100. Kami tidak melakukan pemindaian pada M, efConstruction, m, nbits, atau nrq, atau menguji encoding BF16 dan FP16. VM mengekspos perangkat blok virtual QEMU, sehingga jenis penyimpanan fisik dan kontensi I/O tingkat host tidak dapat diamati.</p><p>Eksperimen tersebut juga mengesampingkan filter skalar, pencarian hibrida, penyisipan dan penghapusan yang sedang berlangsung, kompaksi, penerapan klaster, dan persaingan multitenan. Distribusi vektor, dimensi, metrik, nilai TopK, dan perangkat keras yang berbeda dapat mengubah hasil. Pengukuran tersebut mempersempit konfigurasi yang layak diuji; pengukuran tersebut tidak menentukan indeks terbaik yang universal.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Mencocokkan indeks dengan beban kerja Anda<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Keputusan pertama adalah kualitas hasil minimum yang dapat diterima pada TopK yang benar-benar digunakan aplikasi Anda. Setelah itu, bandingkan konfigurasi lengkap terhadap throughput, latensi konkuren, memori, penyimpanan indeks, dan persyaratan jendela pembangunan.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Untuk referensi presisi penuh, mulailah dengan HNSW</h3><p>Gunakan HNSW FP32 untuk menetapkan recall dan latensi sebelum kuantisasi, dengan menyapu nilai ef di bawah M dan efConstruction yang tetap. Ini memberi Anda referensi untuk memutuskan apakah konfigurasi terkuantisasi menghemat cukup sumber daya untuk membenarkan penurunan recall atau pekerjaan penyempurnaan tambahan.</p>
<p>Jika memori memungkinkan dan kebutuhan recall cukup tinggi, pertahankan referensi tersebut dalam perbandingan akhir. Konfigurasi terkuantisasi yang disempurnakan yang mengungguli satu titik recall FP32 mungkin melakukan lebih banyak pekerjaan pengambilan kandidat dan pemeringkatan ulang; bandingkan juga performa layanan yang dihasilkan.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Untuk recall dan penggunaan sumber daya yang seimbang, evaluasi SQ8 terlebih dahulu</h3><p>SQ8 tanpa penyempurnaan adalah kandidat kompresi pertama yang berguna berdasarkan benchmark ini. Jika memenuhi recall yang disyaratkan, penghematan memori dan waktu build-nya dapat membuat konfigurasi ini mudah diadopsi. Jika recall kurang, bandingkan pencarian yang lebih luas dengan penyempurnaan sebelum memilih pengodean yang lebih kompleks.</p>
<p>Konfigurasi terukur berikut berada di dekat Recall@100 0,98 pada ef=256. Konfigurasi-konfigurasi ini mencakup tingkat recall dan seri pengukuran yang berbeda, jadi ini adalah perbandingan di sekitar target, bukan benchmark dengan recall yang sama.</p>
<table>
<thead>
<tr><th><strong>Konfigurasi</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS Puncak</strong></th><th><strong>Memori</strong><br><strong>(MB)</strong></th><th><strong>Artefak</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>Tabel 8. Konfigurasi terukur di sekitar Recall@100 0,98 pada ef=256. Ukuran memori dan artefak dalam MB; nilai QPS berasal dari seri pengukuran yang bersangkutan.</p>
<p>Jika <strong>0.9761 sudah memadai</strong>, SQ8 tanpa penyempurnaan menawarkan penghematan substansial dan throughput puncak yang lebih tinggi daripada referensi FP32. Untuk <strong>minimum 0.98 yang ketat</strong>, baris tersebut dan PRQ pada refine_k=2 tidak memenuhi syarat. SQ6 dengan penyempurnaan SQ8 adalah kandidat lain: mencapai 0.9818 dengan memori yang jauh lebih sedikit daripada konfigurasi yang menyimpan data penyempurnaan FP32.</p>
<p>Sertakan juga <strong>SQ8 tanpa penyempurnaan pada ef=512</strong>, yang mencapai 0.9844 dalam pengujian awal. Penetapan ef=256 pada tabel tidak berarti bahwa penyempurnaan wajib dilakukan untuk melampaui 0.98. Bandingkan pencarian yang lebih luas dan penyempurnaan pada recall dan latensi konkuren yang disyaratkan.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Untuk batas memori yang lebih ketat, uji biaya kompresi yang lebih besar</h3><p>SQ6, SQ4U, PQ, dan PRQ menyediakan opsi lebih lanjut untuk mengurangi representasi dasar. Pilih kandidat sesuai dengan recall yang dapat Anda terima, lalu ukur apakah pencarian yang lebih luas atau penyempurnaan diperlukan. Sertakan data penyempurnaan yang dipertahankan dalam anggaran memori dan penyimpanan.</p>
<p>Untuk tahap pengambilan yang memberi makan model pemeringkat ulang di hilir, uji cakupan kandidat pada ukuran daftar pendek yang sebenarnya diteruskan ke model tersebut dan nilai keseluruhan pipeline. Hasil Recall@100 ini tidak menunjukkan seberapa baik daftar pendek yang jauh lebih besar akan bekerja. Model di hilir dapat mengurutkan ulang kandidat yang diambil, tetapi tidak dapat memulihkan item relevan yang terlewat oleh proses pengambilan.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Untuk pembangunan ulang yang sering, sertakan biaya konstruksi dalam keputusan</h3><p>Jika pembangunan ulang indeks sering terjadi, biaya offline suatu konfigurasi dapat mengeluarkannya dari pertimbangan meskipun performa kuerinya dapat diterima. Build PRQ yang diuji memakan waktu sekitar 89.6 menit tanpa penyempurnaan, dibandingkan dengan hitungan detik hingga beberapa menit untuk konfigurasi SQ dan PQ di lingkungan ini. Sertakan anggaran SQ dan PQ alternatif dalam perbandingan dan verifikasi bahwa setiap konfigurasi PRQ sesuai dengan jendela build yang sebenarnya.</p>
<p>Setelah Anda memiliki daftar pendek, sesuaikan ef, refine_type, dan refine_k terhadap recall yang disyaratkan. Untuk PQ dan PRQ, uji juga parameter pengodean daripada memperlakukan nilai benchmark ini sebagai default. Catat QPS beserta konkurensi serta P95/P99 yang terkait, lalu periksa memori, artefak indeks, dan waktu build di lingkungan target.</p>
<p>Varian HNSW memberi Anda berbagai cara untuk menyeimbangkan presisi vektor dan biaya pencarian. Pilih konfigurasi yang jalur pengambilan lengkapnya memenuhi kebutuhan kualitas dan sumber daya beban kerja, dengan menggunakan hasil ini untuk memilih eksperimen yang paling layak dijalankan terlebih dahulu.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Kode eksperimen dan dokumentasi referensi</h3><ul>
<li><p>Skrip eksperimen dan hasil: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
