---
id: hyperbolic-search-on-zilliz-cloud.md
title: Pencarian Hiperbolik di Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  Dengan satu pembalikan tanda pada waktu kueri dan pemusatan saat ingesti,
  Zilliz Cloud mencari embedding hiperbolik dengan recall@10 sekitar 0.98 dalam
  sekitar 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Ini adalah bagian 3 dari seri empat bagian tentang embeddings hiperbolik dalam pencarian vektor: cara mencarinya di Milvus dan Zilliz Cloud dengan inner product biasa, dan kapan layak digunakan. Postingan ini mengukur recall, kapasitas, dan latensi di Zilliz Cloud. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Bagian 1</a> menjelaskan mengapa inner product biasa berfungsi, <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a> menjalankannya di Milvus, dan <a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">bagian 4</a> membandingkan model hiperbolik dengan CLIP.</em></p>
<p>Rekap singkat dari <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">bagian 1</a>. Setiap embedding hiperbolik adalah 513 angka pada permukaan berbentuk mangkuk, <em>hiperboloid Lorentz</em>. Angka pertama adalah <strong>tinggi</strong> titik pada mangkuk,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> yang meningkat seiring dengan <em>radius</em>-nya, jarak dari pusat:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="Kurva ini adalah mangkuk yang terlihat dari samping: bergerak menjauh dari pusat ke segala arah (sumbu horizontal) dan tinggi, angka pertama, meningkat (sumbu vertikal). Sumbu vertikal dimulai dari 3,1, yang melebih-lebihkan kurva; setiap titik tingginya setidaknya 3,16, itulah sebabnya ketinggian mentah semuanya berada di sekitar 3,2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>Kurva ini adalah mangkuk yang terlihat dari samping: bergerak menjauh dari pusat ke segala arah (sumbu horizontal) dan tinggi, angka pertama, meningkat (sumbu vertikal). Sumbu vertikal dimulai dari 3,1, yang melebih-lebihkan kurva; setiap titik tingginya setidaknya 3,16, itulah sebabnya ketinggian mentah semuanya berada di sekitar 3,2.</span>
  </span>
</p>
<p>Pencarian hiperbolik kemudian berjalan di basis data mana pun yang menawarkan pencarian inner-product biasa tanpa normalisasi. Balik tanda tinggi kueri, dan hasil teratas basis data persis sama dengan hasil teratas hiperbolik. Kurangi tinggi rata-rata korpus dari setiap dokumen yang disimpan (<em>centering</em>), dan vektor-vektor tersebut terindeks dengan baik, tanpa rerank. Di Milvus yang di-host sendiri, hal ini memungkinkan HNSW mencapai recall@10 sebesar 0,996 (<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a>).</p>
<p>Postingan ini menanyakan apa yang dilakukan vektor-vektor yang sama pada layanan terkelola: sekitar 1,28 juta gambar ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> yang di-embed sebagai vektor 513 dimensi oleh Hyper3-CLIP V1 (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). Berapa banyak recall, berapa banyak kapasitas, dan seberapa cepat?</p>
<p>Singkatnya: dengan centering, satu pencarian mencapai recall@10 sekitar 0,98 dalam sekitar 4 ms; shortlist dan rerank mencapai 0,999 dengan latensi yang sedikit lebih tinggi; dan klaster 1 CU menampung setidaknya 2,8 juta vektor ini.</p>
<h2 id="A-managed-index" class="common-anchor-header">Indeks terkelola<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Di Zilliz Cloud, Anda tidak memilih tipe indeks atau menyetel <code translate="no">ef</code> milik HNSW atau <code translate="no">nprobe</code> milik IVF. Layanan ini memilih dan mengelola indeks untuk Anda (<em>AUTOINDEX</em>), serta mengekspos satu <code translate="no">level</code> pencarian dari 1 hingga 10: level yang lebih tinggi mencari lebih keras, untuk recall yang lebih baik dengan mengorbankan latensi. Anda juga memilih <em>build level</em> saat indeks dibangun, yang menukar kapasitas penyimpanan dengan presisi (<a href="https://docs.zilliz.com/docs/tune-index-build-level">Sesuaikan Level Build Indeks</a>).</p>
<p>Kami menggunakan build <a href="https://docs.zilliz.com/docs/tune-index-build-level">presisi-pertama</a> (<code translate="no">build_level=2</code>) pada klaster Dedicated <a href="https://docs.zilliz.com/docs/cu-types-explained">Dioptimalkan untuk Performa</a> di <code translate="no">aws-eu-west-1</code>. Menggunakan Strategi A dari <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a> (satu vektor 513 angka per gambar, dicari dengan inner product), kami memuat vektor mentah dan ter-centering secara berdampingan dan meminta masing-masing untuk mencari 10 teratasnya pada <code translate="no">level=10</code>. Kami juga meminta <em>shortlist</em> yang lebih lebar, dan memeriksa berapa banyak dari 10 teratas sebenarnya yang terkandung dalam setiap shortlist, karena shortlist adalah bahan yang digunakan langkah reranking. Setiap ± adalah interval kepercayaan 95%.</p>
<table>
<thead>
<tr><th></th><th>mentah</th><th>ter-centering</th><th>peningkatan</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>10 teratas sebenarnya ditemukan dalam shortlist 50 hasil</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… dalam shortlist 200 hasil</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… dalam shortlist 1.000 hasil</td><td>0.980 ± 0.004</td><td>lebih dari 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Semakin ke kanan, shortlist semakin besar (skala log); semakin tinggi berarti semakin banyak dari 10 teratas sebenarnya di dalamnya. Ter-centering (biru) mulai mendekati puncak dengan pencarian 10 hasil biasa; mentah (oranye) membutuhkan shortlist 1.000 hasil, dan rerank, untuk mendekati." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Semakin ke kanan, shortlist semakin besar (skala log); semakin tinggi berarti semakin banyak dari 10 teratas sebenarnya di dalamnya. Ter-centering (biru) mulai mendekati puncak dengan pencarian 10 hasil biasa; mentah (oranye) membutuhkan shortlist 1.000 hasil, dan rerank, untuk mendekati.</span>
  </span>
</p>
<p>Centering sama pentingnya di indeks terkelola seperti di Milvus yang di-host sendiri. Pada vektor mentah, layanan tidak menemukan 0,147 dari 10 teratas sebenarnya; pada vektor ter-centering, tidak menemukan 0,018. Itu berarti <strong>88% lebih sedikit meleset</strong>, dan vektor ter-centering mencapai recall@10 sebesar 0,982 dalam satu permintaan. Dengan ter-centering, pencarian 10 hasil sudah sebanding dengan yang dicapai vektor mentah dengan shortlist 1.000 hasil.</p>
<p>Skor yang dikembalikan layanan juga akurat. Setelah offset konstan dari centering dihilangkan, skor tersebut biasanya berada dalam 0,000011 dari skor Lorentz yang tepat, <strong>sekitar sepuluh kali lebih kecil</strong> daripada selisih umum antara hasil ke-10 dan ke-11, sehingga urutannya tetap bertahan.</p>
<h2 id="Capacity" class="common-anchor-header">Kapasitas<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami memilih build presisi-pertama pada tipe klaster yang dioptimalkan untuk performa, yang menukar kepadatan data dengan recall dan latensi optimal. Klaster Zilliz Cloud diukur dalam <em>CU</em> (unit komputasi, satuan kapasitas klaster layanan). Pada klaster baru 1 CU yang Dioptimalkan untuk Performa yang hanya berisi koleksi ter-centering, 1,28 juta embedding mengonsumsi 34,2% dari kapasitas klaster.</p>
<p>Dengan menjaga <em>watermark</em> 80% (margin aman yang menyisakan ruang untuk pertumbuhan dan pekerjaan latar belakang), itu memberikan setidaknya 2,8 juta embedding per CU. <a href="https://zilliz.com/pricing">Kalkulator harga</a> mengubahnya menjadi biaya bulanan untuk wilayah dan ukuran korpus Anda.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="Satu CU digambarkan sebagai bilah dari 0 hingga 100%. Abu-abu adalah overhead klaster kosong, biru tua adalah 1,28 juta vektor kami, dan biru muda adalah ruang yang tersisa sebelum watermark 80% (garis oranye)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Satu CU digambarkan sebagai bilah dari 0 hingga 100%. Abu-abu adalah overhead klaster kosong, biru tua adalah 1,28 juta vektor kami, dan biru muda adalah ruang yang tersisa sebelum watermark 80% (garis oranye).</span>
  </span>
</p>
<p>Set data yang lebih besar akan mendapatkan manfaat dari pengoptimalan dalam skala besar, jadi anggap ini sebagai kapasitas minimum yang konservatif. Bidang dan indeks tambahan juga akan mengonsumsi sedikit kapasitas, jadi kami selalu menyarankan untuk menggunakan klaster proof-of-concept untuk mengukur kapasitas sebenarnya sesuai kebutuhan Anda.</p>
<h2 id="Latency" class="common-anchor-header">Latensi<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menjalankan benchmark dari instance EC2 c7i.large (sebuah mesin virtual AWS kecil) di <code translate="no">eu-west-1a</code>, wilayah AWS yang sama dengan klaster. Ini lebih penting daripada penyetelan apa pun. Hanya membuka koneksi membutuhkan 1,48 ms di dalam wilayah (median), dibandingkan 15,04 ms dari laptop di Inggris: <strong>sepuluh kali lebih lama sebelum pencarian apa pun dijalankan</strong>. Dari laptop, setiap konfigurasi terukur 16 hingga 17 ms dan tampak sama.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Lebih pendek lebih baik. Dari laptop, membuka koneksi saja membutuhkan waktu lebih lama daripada pencarian mana pun yang kami ukur, cukup untuk menyembunyikan perbedaan antar konfigurasi, jadi kami melakukan benchmark di dalam wilayah." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Lebih pendek lebih baik. Dari laptop, membuka koneksi saja membutuhkan waktu lebih lama daripada pencarian mana pun yang kami ukur, cukup untuk menyembunyikan perbedaan antar konfigurasi, jadi kami melakukan benchmark di dalam wilayah.</span>
  </span>
</p>
<p>Kami membandingkan Strategi A yang ter-centering dengan Strategi B dari <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a>, yang menyimpan arah 512 angka ditambah tinggi dan radius sebagai kolom skalar, mengambil kandidat dengan pencarian kosinus, dan melakukan rerank secara tepat. Kosinus saja hanya menemukan 0,745 dari 10 teratas sebenarnya, karena mengabaikan seberapa jauh setiap item dari pusat, tetapi 200 kandidat mengandung lebih dari 0,999 di antaranya, sehingga rerank memulihkan hampir seluruh 10 teratas sebenarnya.</p>
<p>Angka-angka di bawah ini adalah hasil di dalam wilayah: 500 prompt, 10 teratas, 3 pengulangan, dengan 50 kueri pertama dibuang sebagai pemanasan. Setiap koleksi menggunakan build presisi-pertama, dan setiap konfigurasi berjalan dalam sesi yang sama. <em>p50</em> adalah latensi median; <em>QPS</em> adalah kueri per detik, dan <em>peak QPS</em> adalah throughput tertinggi yang kami ukur. Median berpindah dari satu pengulangan ke pengulangan berikutnya, jadi kami menjalankan setiap konfigurasi empat kali dengan satu kueri pada satu waktu: p50 adalah median dari empat pengulangan tersebut, sedangkan recall dan peak QPS berasal dari pengulangan pertama.</p>
<table>
<thead>
<tr><th>konfigurasi</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>A ter-centering, level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A ter-centering, level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B, 200 kandidat, level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B, 1.000 kandidat, level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>Kedua desain tersebut mempertukarkan recall dengan kecepatan. A ter-centering pada <code translate="no">level=10</code> mencapai recall@10 sebesar 0,977 pada 3,75 ms, dengan throughput tertinggi di antara semua konfigurasi dengan recall di atas 0,9, dan yang paling stabil: mediannya hanya bergerak antara 3,67 dan 3,80 ms selama empat pengulangan. B dengan 200 kandidat menemukan lebih banyak, 0,995, pada 4,37 ms, tetapi kurang stabil: mediannya berkisar dari 3,80 hingga 5,19 ms, dan throughput puncaknya 23% lebih rendah. Menaikkan level B ke 10 meningkatkan recall menjadi 0,999 dengan sekitar 0,9 ms lebih banyak di median; 1.000 kandidat juga memberikan 0,999, dengan sekitar 2,2 ms lebih banyak. Rerank itu sendiri murah: di dalam wilayah, membutuhkan 0,15 ms untuk 200 kandidat dan 0,51 ms untuk 1.000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Rerank di dalam Zilliz Cloud</h3><p>Rerank pada Strategi B juga dapat berjalan di dalam basis data, sebagai rantai fungsi (<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a> berisi kodenya). Aplikasi Anda kemudian mengirim satu permintaan dan menerima 10 teratas hiperbolik, tanpa kode rerank sendiri. Kami menguji rantai fungsi pada Milvus 3.0.1, jadi pastikan deployment Zilliz Anda menjalankan 3.0.1 atau lebih baru.</p>
<p>Kami mengukurnya dalam sesi yang sama, pada koleksi yang sama, dibandingkan dengan B dengan rerank di aplikasi, keduanya pada <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>konfigurasi</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>B, rerank di aplikasi, 200 kandidat</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B, rerank di basis data, 200 kandidat</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B, rerank di aplikasi, 1.000 kandidat</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B, rerank di basis data, 1.000 kandidat</td><td>lebih dari 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Kedua cara mengembalikan hasil yang sama: 10 teratas yang sama untuk 499 dari 500 kueri pada 200 kandidat, dan 497 dari 500 pada 1.000. Dengan 200 kandidat, keduanya hampir sama. Rerank di basis data memiliki median lebih rendah, 4,70 ms dibanding 5,27 ms, tetapi mediannya tumpang tindih dari satu pengulangan ke pengulangan lain (4,63 hingga 5,64 ms di basis data, 4,67 hingga 6,10 ms di aplikasi), dan throughput puncaknya 7% lebih rendah. Dengan 1.000 kandidat, di mana aplikasi seharusnya menerima dan me-rerank 1.000 hasil per kueri, rerank di basis data lebih cepat di setiap pengulangan (6,41 hingga 7,39 ms dibanding 7,67 hingga 8,89 ms), dengan throughput puncak 1,8 kali lipat.</p><p>Hal ini bergantung pada level, dengan cara yang belum kami jelaskan. Pada <code translate="no">level=1</code>, rerank di dalam database selalu lebih lambat, sekitar 1,1 ms pada median dengan 200 kandidat dan 1,6 ms dengan 1.000. Di dalam database, latensi terendah terjadi pada <code translate="no">level=5</code> dengan 200 kandidat (4,11 ms) dan tertinggi di sana dengan 1.000 (10,14 ms), di setiap proses. Coba beberapa level pada klaster Anda sendiri.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">Dibandingkan dengan indeks kosinus biasa<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Berapa biaya pencarian hiperbolik dibandingkan dengan pengaturan konvensional? Kami memuat 1,28 juta vektor gambar CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (berdimensi 512, dicari dengan kosinus, build yang mengutamakan presisi yang sama) ke klaster yang sama. Kami mengukur waktunya dalam proses yang sama dengan Strategi A yang terpusat, menggunakan kueri teks CLIP nyata. Recall setiap model diukur terhadap top 10 eksak miliknya sendiri.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Setiap garis mengikuti satu model seiring naiknya level pencarian (kiri ke kanan); tinggi adalah recall, dan label di setiap titik adalah latensi mediannya. Latensinya sama di setiap level, sehingga pencarian memakan biaya yang sama untuk keduanya. Garis hiperbolik mulai lebih rendah dan membutuhkan level 10 untuk mendekati CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>level</th><th>hiperbolik, A terpusat</th><th>p50</th><th>CLIP, kosinus</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>Pada <code translate="no">level</code> yang sama, pencarian memakan biaya yang sama: produk dalam berdimensi 513 tidak lebih lambat daripada kosinus berdimensi 512. Perbedaannya adalah seberapa sulit vektor-vektor tersebut dinavigasi. CLIP mencapai recall@10 sebesar 0.972 pada <code translate="no">level=1</code>; vektor hiperbolik terpusat membutuhkan <code translate="no">level=10</code> untuk recall yang sama.</p>
<p>Vektor hiperbolik tidak selalu yang lebih sulit dinavigasi. Para penulis HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> mengindeks model teks mereka, HyTE-FH, dan baseline datar, EucBERT, dengan HNSW milik Faiss, dan melaporkan bahwa vektor hiperbolik yang tandanya dibalik ditemukan <em>lebih</em> andal (recall@10 0,906 berbanding 0,891) dan lebih cepat. Mereka tidak memusatkan vektor, dan kami belum mengukur pemusatan pada vektor mereka. Model, data, dan indeks mereka berbeda dari milik kami, sehingga kedua hasil tidak bertentangan: seberapa mudah vektor dinavigasi bergantung pada model yang menghasilkannya. Ukurlah punya Anda.</p>
<h2 id="Takeaway" class="common-anchor-header">Kesimpulan<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Pemusatan juga penting pada indeks terkelola.</strong> Tanpa pemusatan, Zilliz Cloud kehilangan lebih dari satu dari tujuh tetangga sejati; dengan pemusatan, layanan mencapai recall@10 sebesar 0,982 dalam satu permintaan, tanpa rerank, dalam sekitar 4 ms per pencarian.</li>
<li><strong>Kapasitas dapat diprediksi.</strong> Klaster 1 CU menampung setidaknya 2,8 juta vektor berdimensi 513 ini pada watermark 80%.</li>
<li><strong>Berapa biaya hiperbolik.</strong> Dibandingkan dengan indeks kosinus CLIP biasa pada klaster yang sama, setiap pencarian pada level tertentu memakan biaya yang sama. Menyamai recall CLIP membutuhkan biaya 0,61 ms lebih banyak pada median dan throughput puncak 23% lebih rendah (masih di atas 2.000 QPS pada klaster uji kecil).</li>
</ul>
<p>Desain mana yang digunakan bergantung pada apa yang paling Anda butuhkan. Gunakan build yang mengutamakan presisi untuk keduanya, dan pusatkan dokumen untuk Strategi A.</p>
<table>
<thead>
<tr><th>Tujuan</th><th>Desain</th><th>Pengaturan</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>paling sederhana; latensi terendah dan paling stabil; throughput tertinggi</td><td>A, terpusat</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>recall tertinggi</td><td>B, 200 kandidat, rerank di aplikasi</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>recall tertinggi, tanpa kode rerank di aplikasi</td><td>B, 200 kandidat, rerank di database</td><td><code translate="no">level=10</code>, Milvus 3.0.1 atau lebih baru</td><td>0.999</td></tr>
</tbody>
</table>
<p>Shortlist-dan-rerank memberi tambahan recall sekitar 0,02 dengan mengorbankan sebagian latensi dan throughput, dan dua tempat untuk rerank mengembalikan top 10 yang sama untuk 499 dari 500 kueri. Perhatikan bahwa pengaturan <code translate="no">level</code> pencarian adalah parameter waktu permintaan, sehingga Anda dapat bereksperimen dengan level yang berbeda tanpa membangun ulang indeks.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Bagian 4</a> membahas apakah peringkat hiperbolik layak digunakan.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Makalah dan kode menyebut angka ini sebagai <em>koordinat waktu</em>. Model Lorentz meminjam matematikanya dari relativitas khusus, di mana satu koordinat adalah waktu dan sisanya adalah ruang; tidak ada yang melibatkan waktu di sini. Dalam seri ini, nama tersebut hanya bertahan pada nama field <code translate="no">h_time</code>, di Strategi B bagian 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; dkk. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">"ImageNet: A Large-Scale Hierarchical Image Database"</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. hlm. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; dkk. (2021). <a href="https://arxiv.org/abs/2103.00020">"Learning Transferable Visual Models From Natural Language Supervision"</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. hlm. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; dkk. (2026). <a href="https://arxiv.org/abs/2602.07739">"HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation"</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
