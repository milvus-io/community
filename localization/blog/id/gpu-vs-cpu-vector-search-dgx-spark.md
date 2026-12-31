---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Apakah GPU Selalu Lebih Cepat daripada CPU untuk Pencarian Vektor? Benchmark
  Milvus pada DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Kami melakukan benchmarking terhadap 4 indeks Milvus pada DGX Spark. HNSW CPU
  unggul dalam latensi kueri tunggal; brute force GPU memimpin dalam pencarian
  eksak dan batch. Inilah yang perlu diuji terlebih dahulu.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Jika <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">pipeline RAG</a> Anda sudah menjalankan embedding dan inferensi LLM di GPU, haruskah pencarian vektor juga berjalan di sana?</p>
<p>Mengatakan ya terasa wajar, dan banyak pengguna Milvus mencobanya. Sebagian kemudian terkejut: mereka berpindah ke indeks GPU, tetap mengirim satu kueri dalam satu waktu, dan pencarian tidak menjadi lebih cepat, bahkan kadang lebih lambat. Kami sering mendengar pertanyaan serupa di <a href="https://milvus.io/community">komunitas Milvus</a>: "Kami sudah membayar untuk GPU. Apakah indeks GPU juga akan mencari lebih cepat daripada indeks CPU?"</p>
<p>Untuk menjawabnya, kami melakukan benchmark terhadap empat indeks Milvus pada <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> dengan 1 juta vektor 768 dimensi, mengirim satu vektor kueri per permintaan atau 256 vektor sekaligus. Jawabannya bergantung pada bagaimana kueri Anda tiba dan indeks mana yang Anda gunakan.</p>
<p>Inilah yang sebaiknya Anda uji terlebih dahulu untuk setiap jenis beban kerja (NQ adalah jumlah vektor kueri dalam satu permintaan):</p>
<ul>
<li><p><strong>Satu kueri per permintaan, hasil perkiraan dapat diterima: mulai dengan <a href="https://milvus.io/docs/hnsw.md">HNSW CPU</a>.</strong> Indeks ini dan <a href="https://milvus.io/docs/gpu-cagra.md">CAGRA GPU</a> sama-sama mencapai recall sekitar 99,3%, dan HNSW CPU rata-rata 6,6 md per permintaan dibandingkan 7,9 md untuk CAGRA GPU.</p></li>
<li><p><strong>Satu kueri per permintaan, hasil presisi diperlukan: mulai dengan <a href="https://milvus.io/docs/gpu-brute-force.md">brute force GPU</a> jika Anda memiliki GPU.</strong> Keduanya, termasuk <a href="https://milvus.io/docs/flat.md">FLAT CPU</a>, mengembalikan top K yang presisi. Brute force GPU rata-rata 57,5 md per permintaan dibandingkan 102,5 md untuk FLAT CPU.</p></li>
<li><p><strong>Batch besar siap dikirim bersamaan (NQ = 256): mulai dengan brute force GPU.</strong> Indeks ini mengembalikan hasil presisi sekitar 4.495 vektor kueri per detik, throughput tertinggi di antara empat indeks. Jika hasil perkiraan dapat diterima, bandingkan dengan CAGRA GPU yang mencapai sekitar 1.748 vektor per detik.</p></li>
</ul>
<p>Hal itu memunculkan pertanyaan. Dengan satu kueri per permintaan, mengapa CPU lebih cepat dengan indeks graf, sementara GPU lebih cepat dengan pemindaian penuh? Untuk menjelaskannya, kita perlu melihat vektor mana yang dibandingkan oleh setiap indeks, dan perbandingan mana yang dapat berjalan bersamaan. Kami akan mulai dengan prinsip-prinsipnya, lalu membahas benchmark di balik ketiga kesimpulan ini.</p>
<p>Sudah pindah ke indeks GPU dan tidak melihat percepatan? Langsung ke <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>Yang Perlu Diperiksa Jika Indeks GPU Tidak Lebih Cepat dari CPU</strong></a>.</p><h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Mengapa CPU Kadang Lebih Cepat daripada GPU untuk Pencarian Vektor<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Bagaimana indeks FLAT, IVF, dan grafik menentukan pekerjaan</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">Pencarian vektor</a> menemukan K vektor yang paling mirip dengan vektor kueri, yang dikenal sebagai hasil top-K. Indeks menentukan vektor mana yang dibandingkan dan bagaimana caranya; CPU atau GPU yang melakukan perbandingan tersebut.</p>
<p>FLAT adalah pencarian brute-force. Ia membandingkan vektor kueri dengan setiap vektor dalam koleksi, lalu menyimpan K yang terdekat.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figure 1: FLAT compares the query vector with every vector, then keeps the K closest" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Gambar 1: FLAT membandingkan vektor kueri dengan setiap vektor, lalu menyimpan K yang terdekat</span>
  </span>
</p>
<p>Perbesar satu perbandingan, antara q dan A. Jarak dihitung dimensi demi dimensi lalu dijumlahkan, sehingga satu perbandingan pun terpecah menjadi pekerjaan yang dapat dijalankan secara paralel.</p>
<p>Membandingkan dengan seluruh koleksi bisa berarti banyak komputasi. <a href="https://milvus.io/docs/ivf-flat.md">Indeks IVF</a> menguranginya dengan mengelompokkan vektor-vektor yang mirip ke dalam klaster terlebih dahulu. Sebuah kueri biasanya hanya mencari beberapa klaster terdekat, dan perbandingan di dalam klaster-klaster tersebut tetap dapat berjalan secara paralel.</p>
<p>Indeks grafik, termasuk HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov and Yashunin, 2018</a>) dan CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), mencari dengan mengikuti koneksi selangkah demi selangkah. Setiap putaran membandingkan serangkaian vektor kandidat yang kemungkinan dekat dengan kueri, lalu memutuskan ke mana harus melangkah berikutnya. Perbandingan dalam satu putaran dapat berjalan secara bersamaan, tetapi vektor mana yang dikunjungi pada putaran berikutnya bergantung pada hasil putaran ini.</p>
<p>Jadi, indeks menentukan baik vektor mana yang diperiksa maupun seberapa banyak pekerjaan tersebut yang dapat dijalankan sekaligus.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">Keunggulan masing-masing CPU dan GPU</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figure 2: How a CPU and a GPU handle the same set of vector comparisons" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Gambar 2: Bagaimana CPU dan GPU menangani kumpulan perbandingan vektor yang sama</span>
  </span>
</p><p>Inti serbaguna (general-purpose cores) CPU menangani pekerjaan yang melibatkan pengambilan keputusan, seperti memilih vektor mana yang akan dikunjungi selanjutnya dalam pencarian graf berdasarkan hasil putaran sebelumnya. GPU menjalankan jenis operasi yang sama di banyak unit komputasi sekaligus, seperti menghitung jarak untuk sekumpulan vektor.</p>
<p>Itulah sebabnya perangkat keras saja tidak menjawab pertanyaan ini. HNSW di CPU hanya mengunjungi sebagian dari koleksi, sehingga mampu mengalahkan GPU yang memindai setiap vektor. <strong>Indeks menentukan seberapa banyak pekerjaan yang harus dilakukan; prosesor menentukan bagaimana pekerjaan itu diselesaikan.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Bagaimana batching memberi GPU lebih banyak pekerjaan paralel</h3><p>Sejauh ini kita melihat satu vektor kueri pada satu waktu. Itulah pola dalam tanya jawab basis pengetahuan: pengguna mengajukan pertanyaan, dan sistem menjalankan satu pencarian. Beban kerja lain sudah memiliki sekumpulan vektor, seperti menghasilkan rekomendasi untuk sekelompok pengguna semalaman. Vektor-vektor tersebut dapat dikirim ke Milvus sekaligus dalam <a href="https://milvus.io/docs/single-vector-search.md">satu permintaan pencarian</a>. NQ hanyalah jumlah vektor yang Anda teruskan dalam <code translate="no">data</code>:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Gambar 3: Dengan NQ = 4, perbandingan juga dapat berjalan paralel antar kueri. NQ adalah jumlah vektor kueri dalam satu permintaan.</span>
  </span>
</p>
<p>Dalam permintaan berkelompok (batched request), setiap kueri tetap mencari top K-nya sendiri, tetapi kueri kedua tidak perlu menunggu kueri pertama selesai. Permintaan tersebut kini berisi lebih banyak perhitungan jarak yang dapat dijalankan secara bersamaan.</p>
<p>CPU dan GPU sama-sama dapat memanfaatkan paralelisme tambahan itu, tetapi GPU memiliki lebih banyak unit komputasi. Ketika satu kueri tidak dapat membuat unit-unit itu sibuk, kueri lain dalam batch bisa melakukannya. Hal ini mengarah pada hipotesis: berpindah dari kueri tunggal ke batch seharusnya meningkatkan throughput GPU lebih banyak daripada throughput CPU.</p>
<p>Batching juga menyebarkan overhead startup dan penjadwalan setiap permintaan ke banyak kueri. Masalahnya: jika kueri datang satu per satu, menunggu kueri berikutnya untuk mengisi batch membuat pengguna paling awal menunggu lebih lama.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Cara Kami Menjalankan Benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Pasangan indeks dan target recall</h3><table>
<thead>
<tr><th>Jenis pencarian</th><th>Indeks CPU</th><th>Indeks GPU</th><th>Target recall</th></tr>
</thead>
<tbody>
<tr><td>Eksak (pemindaian penuh)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>Perkiraan (graf)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Di atas 99%</td></tr>
</tbody>
</table>
<p>Kedua indeks eksak membandingkan setiap vektor dalam koleksi. Kedua indeks perkiraan mencari dalam graf, meskipun HNSW dan CAGRA menggunakan algoritma yang berbeda, sehingga kami mensyaratkan keduanya melebihi recall 99% sebelum membandingkan kecepatan. Setiap indeks dijalankan pada dua ukuran batch, NQ = 1 dan NQ = 256, dengan parameter indeks yang sama pada kedua ukuran dan konkurensi 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Lingkungan pengujian</h3><table>
<thead>
<tr><th>Item</th><th>Konfigurasi</th></tr>
</thead>
<tbody>
<tr><td>Perangkat keras</td><td>NVIDIA DGX Spark (GB10): CPU Arm 20-core, memori terpadu 128 GB</td></tr>
<tr><td>Perangkat lunak</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Data</td><td>1M vektor terindeks, 1.000 vektor kueri; embedding Cohere, Float32 768-dimensi</td></tr>
<tr><td>Jarak</td><td><a href="https://milvus.io/docs/metric.md">jarak L2</a>, dengan semua vektor dinormalisasi</td></tr>
<tr><td>Pencarian</td><td>Top K = 100, tanpa filter, hanya ID</td></tr>
<tr><td>Permintaan</td><td>NQ = 1 atau 256, konkurensi = 4</td></tr>
<tr><td>Batas sumber daya</td><td>Kuota 12-CPU, memori kontainer 32 GiB, kumpulan memori GPU Milvus 16 GiB</td></tr>
</tbody>
</table>
<p>Kuota CPU membatasi waktu CPU setara dengan 12 inti yang bekerja penuh; sistem operasi menentukan inti mana yang melakukan pekerjaan tersebut. CPU dan GPU DGX Spark berbagi memori fisik, dan batas kumpulan memori GPU diatur dalam <a href="https://milvus.io/docs/configure_gpu.md">konfigurasi GPU Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">Cara kami mengukur</h3><ul>
<li><p><strong>Eksekusi.</strong> Setiap konfigurasi dipanaskan terlebih dahulu, kemudian menjalankan tiga putaran berwaktu. Setiap putaran berlangsung setidaknya 60 detik dan menyelesaikan setidaknya 30 permintaan yang berhasil, dengan mengulang rangkaian vektor kueri yang sama.</p></li>
<li><p><strong>Recall@100.</strong> Diukur terpisah dari eksekusi berwaktu: untuk masing-masing dari 1.000 vektor kueri, kami menghitung berapa banyak dari 100 hasil teratas yang tepat kembali, lalu dirata-rata.</p></li>
<li><p><strong>Throughput (QPS).</strong> Vektor kueri yang diproses per detik. Satu batch lengkap berisi 256 dihitung sebagai 256.</p></li>
<li><p><strong>Latensi.</strong> Waktu sejak klien memanggil API pencarian hingga menerima dan memproses hasil lengkap, dengan klien berada di mesin yang sama. Pada NQ = 256, ini adalah waktu untuk keseluruhan batch.</p></li>
</ul>
<p>Keempat indeks menggunakan data, batas sumber daya, dan program klien yang sama.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Hasil Benchmark: Throughput dan Latensi CPU vs. GPU<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Gambar 4 dan 5 menunjukkan rata-rata throughput dari tiga putaran. Batang galat menandai putaran terendah dan tertinggi.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Pencarian eksak: GPU brute force lebih cepat pada kedua ukuran batch</h3><p>CPU FLAT dan GPU brute force sama-sama mengembalikan 100 hasil teratas yang eksak untuk seluruh 1.000 vektor kueri, sehingga recall-nya 100%.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Gambar 4: Vektor kueri per detik, CPU FLAT vs. GPU brute force, pada NQ = 1 dan NQ = 256</span>
  </span>
</p>
<p>GPU brute force sudah lebih cepat dengan kueri tunggal (69,4 vs. 39,0 QPS), dan kesenjangannya melebar tajam dengan batch (4.495,1 vs. 66,0 QPS). Pada NQ = 256, log eksekusi menunjukkan CPU FLAT menggunakan hampir seluruh kuota CPU container, dan pembatasan CPU (CPU throttling) mulai aktif selama pengujian.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Pencarian graf: CPU HNSW unggul untuk kueri tunggal, GPU CAGRA unggul untuk batch</h3><p>CPU HNSW mencapai recall 99,255% pada kedua ukuran batch, dan GPU CAGRA sekitar 99,28%. Dengan recall yang sedekat itu, membandingkan throughput keduanya adalah hal yang adil.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Gambar 5: Vektor kueri per detik, CPU HNSW vs. GPU CAGRA, pada NQ = 1 dan NQ = 256</span>
  </span>
</p>
<p>CPU HNSW lebih cepat dengan kueri tunggal (598,4 vs. 499,1 QPS), dan GPU CAGRA lebih cepat dengan batch berisi 256 (1.748,2 vs. 905,8 QPS). Meski demikian, pada NQ = 256, GPU brute force memproses sekitar 4.495 vektor kueri per detik, jauh di atas 1.748 milik GPU CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Latensi permintaan: berapa lama waktu yang dibutuhkan setiap permintaan</h3><p>Pengelompokan (batching) meningkatkan throughput. Namun bagi pengguna yang menunggu hasil, berapa lama satu permintaan berlangsung?</p>
<p><strong>Rata-rata latensi permintaan (ms), dirata-rata dari tiga putaran</strong></p>
<table>
<thead>
<tr><th>Indeks</th><th>NQ = 1</th><th>NQ = 256 (seluruh batch)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102,5</td><td>15.256,6</td></tr>
<tr><td>GPU brute force</td><td>57,5</td><td>227,3</td></tr>
<tr><td>CPU HNSW</td><td>6,6</td><td>1.130,3</td></tr>
<tr><td>GPU CAGRA</td><td>7,9</td><td>584,6</td></tr>
</tbody>
</table>
<p>Jika layanan online harus mengumpulkan permintaan ke dalam satu batch terlebih dahulu, pengguna juga menunggu batch terisi, selain waktu-waktu tersebut.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">Apa Arti Hasil-Hasil Ini<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dari NQ = 1 ke NQ = 256, throughput GPU naik lebih tinggi daripada throughput CPU pada kedua pasangan, sesuai dengan prediksi hipotesis.</p>
<p>Kueri tunggal bergantung pada indeks. Bahkan dengan satu vektor kueri, pemindaian penuh melakukan satu juta perbandingan vektor, cukup banyak kerja paralel agar GPU memberikan hasil yang sepadan. Dengan indeks graf, setiap putaran hanya memberikan GPU sejumlah kecil perbandingan sebelum langkah berikutnya, dan CPU HNSW lebih cepat untuk kueri tunggal.</p>
<p>Pada DGX Spark ini, container Milvus dapat menggunakan waktu CPU yang setara dengan 12 inti dengan beban penuh. Dengan anggaran tersebut, GPU brute force memberikan sekitar 68,1× throughput CPU FLAT pada NQ = 256.</p><p>Mengapa brute force mengalahkan CAGRA pada GPU yang sama setelah kueri diproses secara batch? Brute force mengulangi komputasi jarak yang sama berulang-ulang. Begitu satu blok vektor dataset dimuat, setiap kueri dalam batch dapat menggunakannya. CAGRA menghitung lebih sedikit jarak, tetapi setiap langkah membaca vektor-vektor tetangga dari graf lalu menyaring kandidat berikutnya. Dalam pengujian 1 juta vektor ini, overhead tersebut lebih besar daripada penghematan dari menghitung lebih sedikit jarak. Beban kerja brute force bertambah seiring ukuran koleksi, jadi jangan berasumsi hasilnya sama pada skala yang jauh lebih besar.</p>
<p>Catatan tentang cakupan: ini adalah waktu permintaan end-to-end Milvus pada konkurensi 4 di GB10 kelas desktop. Pada GPU cloud (NVIDIA T4 dan A10G), <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">pengujian Milvus sebelumnya</a> menemukan CAGRA lebih unggul bahkan pada ukuran batch 1, jadi ujilah pada perangkat keras dan lalu lintas Anda sendiri.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Cara Memilih Antara Indeks CPU dan GPU di Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Sesuaikan indeks dengan pola kueri Anda</h3><p>Untuk kueri tunggal, mulailah dengan satu pertanyaan: jika salah satu dari 10 vektor terdekat hilang dari hasil, dapatkah aplikasi Anda menerimanya? Jika tidak, Anda memerlukan pencarian eksak.</p>
<ol>
<li><p><strong>Kueri tunggal, hasil perkiraan dapat diterima.</strong> Contoh: tanya jawab basis pengetahuan, yang setiap pertanyaan pengguna memicu satu pencarian. Mulailah dengan HNSW CPU, dan periksa apakah indeks tersebut mengembalikan cukup dokumen relevan tepat waktu pada lalu lintas puncak. Ini juga membiarkan GPU tetap bebas untuk embedding dan inferensi LLM.</p></li>
<li><p><strong>Kueri tunggal, hasil eksak diperlukan.</strong> Contoh: menemukan 10 gambar yang paling dekat dengan sebuah kueri berdasarkan jarak vektor, tanpa ada yang hilang. Jika Anda memiliki GPU, mulailah dengan brute force GPU dan gunakan FLAT CPU sebagai baseline.</p></li>
<li><p><strong>Batch kueri besar.</strong> Contoh: menghasilkan kandidat rekomendasi semalaman, dengan semua vektor kueri sudah siap. Mulailah dengan brute force GPU. Dalam pengujian 1 juta vektor ini, metode ini mengembalikan hasil eksak dengan throughput tertinggi di antara keempat indeks. Jika hasil perkiraan dapat diterima, bandingkan dengan CAGRA GPU.</p></li>
</ol>
<table>
<thead>
<tr><th>Pola kueri</th><th>Indeks yang diuji pertama</th></tr>
</thead>
<tbody>
<tr><td>Kueri tunggal, perkiraan OK</td><td>HNSW CPU</td></tr>
<tr><td>Kueri tunggal, eksak diperlukan</td><td>Brute force GPU (baseline: FLAT CPU)</td></tr>
<tr><td>Batch besar</td><td>Brute force GPU (jika perkiraan OK, uji juga CAGRA GPU)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Perhitungkan kebutuhan memori dan memori GPU</h3><p>Mulailah dari vektor mentah. Satu juta vektor Float32 768 dimensi dengan 4 byte per dimensi membutuhkan sekitar 3,07 GB. Lalu sisakan ruang untuk struktur indeks, memori sementara untuk kueri, dan Milvus itu sendiri; jangan menentukan spesifikasi mesin hanya berdasarkan vektor mentah. Untuk indeks GPU, <a href="https://milvus.io/docs/gpu_index.md">dokumentasi Milvus</a> menyebutkan GPU_CAGRA sekitar 1,8× data mentah dan GPU_BRUTE_FORCE sekitar seukuran data mentah.</p>
<p>Pada DGX Spark, CPU dan GPU menggunakan memori fisik yang sama. Dengan GPU diskret, perhitungkan memorinya secara terpisah.</p>
<p>Jika GPU yang sama juga menjalankan <a href="https://zilliz.com/glossary/vector-embeddings">model embedding</a> atau LLM Anda, ujilah model dan pencarian secara bersamaan, karena keduanya berbagi komputasi dan memori. Jika Anda sudah memiliki GPU tersebut, tidak ada salahnya untuk mencoba, tetapi nilailah dari apakah keseluruhan aplikasi merespons lebih cepat. Tolok ukur ini tidak mencakup model dan pencarian yang berjalan bersamaan.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Validasi pada beban kerja Anda sendiri</h3><p>Setelah Anda memasukkan indeks ke dalam daftar pendek dan memastikan memiliki memori yang cukup, ujilah dengan data dan permintaan Anda sendiri:</p>
<ul>
<li><p><strong>Recall.</strong> Gunakan vektor kueri asli Anda, top K, dan <a href="https://milvus.io/docs/filtered-search.md">kondisi filter</a>, lalu periksa apakah hasilnya memenuhi kebutuhan Anda.</p></li>
<li><p><strong>Latensi dan throughput.</strong> Untuk kueri tunggal, perhatikan waktu tunggu dan tingkat keberhasilan permintaan pada kondisi puncak. Untuk pekerjaan batch, perhatikan juga waktu keseluruhan batch dan vektor kueri per detik. Jika layanan Anda mengelompokkan permintaan ke dalam batch, hitung waktu yang dihabiskan untuk mengisi satu batch.</p></li>
<li><p><strong>Biaya.</strong> Jika CPU dan GPU sama-sama memenuhi kebutuhan Anda, bandingkan total biaya pada perkiraan lalu lintas Anda.</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">Apa yang Perlu Diperiksa Jika Indeks GPU Tidak Lebih Cepat dari CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jika Anda berpindah dari HNSW ke indeks GPU dan pencarian satu kueri tidak berjalan lebih cepat, Anda melihat pola yang sama seperti tolok ukur ini. Dengan satu vektor kueri per permintaan dan hanya beberapa permintaan yang berjalan bersamaan, pencarian graf tidak dapat memberikan GPU cukup pekerjaan paralel. <a href="https://milvus.io/docs/gpu_index.md">Dokumentasi indeks GPU Milvus</a> juga mengatakan hal yang sama: indeks GPU tidak serta-merta memangkas latensi dibandingkan dengan indeks CPU, dan throughput GPU puncak membutuhkan tekanan permintaan yang berat atau banyak vektor kueri.</p>
<p>Sebelum menyetel parameter indeks, periksa empat hal berikut:</p>
<ol>
<li><p><strong>Dapatkah Anda mengirim vektor kueri dalam batch?</strong> Jika kueri Anda siap bersamaan, seperti pada tugas offline atau proses evaluasi, kirimkan dalam satu panggilan <code translate="no">search</code>. Dalam pengujian ini, perubahan dari NQ = 1 ke NQ = 256 meningkatkan throughput GPU CAGRA sekitar 3,5× dan throughput GPU brute-force sekitar 65×.</p></li>
<li><p><strong>Berapa banyak permintaan yang sedang berjalan bersamaan?</strong> Permintaan yang bersamaan juga memberi GPU lebih banyak pekerjaan. Kami menjaga konkurensi tetap di angka 4. Jika lalu lintas produksi Anda jauh lebih tinggi, lakukan tolok ukur pada beban tersebut sebelum Anda memutuskan.</p></li>
<li><p><strong>Apakah Anda memerlukan hasil yang tepat?</strong> Jika demikian, GPU dapat membantu bahkan satu kueri sekaligus. GPU brute force menjawab kueri tunggal yang tepat dalam 57,5 ms, dibandingkan dengan 102,5 ms untuk CPU FLAT.</p></li>
<li><p><strong>Jika tidak ada yang berlaku, layani dengan CPU HNSW dan gunakan GPU untuk hal lain.</strong> GPU tersebut dapat menjalankan model embedding atau LLM Anda, atau membangun indeks: Milvus dapat <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">membangun indeks GPU_CAGRA di GPU dan melayani pencarian di CPU</a> melalui opsi <code translate="no">adapt_for_cpu</code>. Kami tidak menguji mode tersebut di sini.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Kesimpulan<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menjalankan pengujian dasar terhadap dua indeks GPU Milvus, GPU_BRUTE_FORCE dan GPU_CAGRA, dibandingkan dengan pasangan CPU-nya pada satu DGX Spark. Apakah GPU menang bergantung pada berapa banyak vektor kueri yang dibawa setiap permintaan dan pada indeksnya: CPU HNSW melayani kueri perkiraan tunggal paling cepat, sementara GPU brute force menjadi yang terdepan dalam pencarian tepat dan throughput batch pada 1 juta vektor.</p>
<p>Milvus juga menawarkan <a href="https://milvus.io/docs/gpu-ivf-flat.md">indeks GPU_IVF_FLAT</a> dan <a href="https://milvus.io/docs/gpu-ivf-pq.md">indeks GPU_IVF_PQ</a>, masing-masing dengan trade-off-nya sendiri. Ukuran data, NQ, konkurensi, dan target recall terlalu bervariasi untuk mencakup setiap kasus dalam satu tulisan. Selama tujuh tahun terakhir, kami telah membantu banyak tim menjalankan Milvus di produksi. Jika Anda memiliki beban kerja atau pertanyaan tertentu, kami akan senang mendengar dari Anda.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">Bandingkan Indeks CPU dan GPU pada Data Anda Sendiri<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Jalankan build GPU Milvus</a>. Seperti dalam tolok ukur ini, ia menjalankan indeks CPU dan GPU, sehingga Anda dapat menguji HNSW, FLAT, GPU_CAGRA, dan GPU_BRUTE_FORCE pada pengaturan yang sama dengan kueri Anda sendiri.</p></li>
<li><p>Bergabunglah dengan <a href="https://milvus.io/slack">komunitas Slack Milvus</a> untuk bertanya dan membandingkan catatan tolok ukur dengan pengembang lain.</p></li>
<li><p><a href="https://milvus.io/office-hours">Pesan sesi Office Hours Milvus gratis</a> untuk membahas beban kerja Anda bersama para insinyur kami.</p></li>
</ul>
