---
id: milvus-function-chain.md
title: >-
  Milvus Function Chain: Pencarian dan Peringkat Ulang dengan Logika Bisnis Anda
  dalam Satu Permintaan
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  Milvus 3.0 Function Chain menjalankan logika peringkat ulang, dari peluruhan
  kesegaran hingga model XGBoost, dalam satu permintaan pencarian.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Misalkan seseorang mencari “meja kayu gelap untuk kantor kecil.” Pencarian vektor mengembalikan beberapa meja yang foto dan deskripsinya sesuai dengan kueri. Namun, kecocokan terdekat mungkin berada jauh di luar anggaran pembeli, atau memiliki ulasan buruk yang cukup banyak sehingga membuat mereka ragu.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Gambar 2: Hasil pencarian semantik untuk "Meja kayu gelap untuk kantor kecil." Kecocokan semantik terkuat berharga $7.999 dan terjual 10 unit dalam 30 hari.</span>
  </span>
</p>
<p>Kecocokan semantik terdekat tidak selalu merupakan hasil terbaik bagi bisnis. Harga, penjualan, dan rating pelanggan semuanya memengaruhi meja mana yang seharusnya muncul pertama kali. Masalah yang sama muncul di basis pengetahuan perusahaan, di mana versi dokumen, pembaruan terakhir, dan sumber bisa sama pentingnya dengan relevansi semantik.</p>
<p>Beberapa persyaratan ini termasuk dalam filter. Jika pembeli menetapkan harga maksimum atau rating minimum, Anda dapat mengecualikan produk di luar batas tersebut. Peringkat berbeda: beberapa item mungkin memenuhi syarat, dan sinyal seperti preferensi harga, rating, dan penjualan menentukan urutannya.</p>
<p>Para pengembang sering kali menangani peringkat tersebut di dalam aplikasi. Mereka mengambil kandidat dari basis data vektor, menghitung fitur untuk masing-masing kandidat, memanggil model peringkat, dan mengurutkan ulang hasilnya. Jika Anda pernah menarik top-K yang jauh lebih besar dari Milvus hanya untuk mengurutkan ulang berdasarkan rating atau tanggal pencatatan di kode Anda sendiri, Anda tahu biayanya: transfer data ekstra, layanan tambahan yang harus dipelihara, dan kandidat yang tidak pernah masuk ke dalam top-K sama sekali. <strong>Milvus 3.0 memperkenalkan Function Chain, yang membawa komputasi fitur, penggabungan skor, dan peringkat ulang model ke dalam permintaan pencarian itu sendiri.</strong> Anda dapat menerapkan peringkat bisnis selama pencarian tanpa memelihara alur kerja peringkat terpisah di aplikasi Anda. Fitur ini bekerja bersama filter dalam permintaan pencarian yang sama: filter mempersempit kandidat, dan Function Chain menentukan urutannya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Gambar 3: Dengan Function Chain, Milvus mengambil kandidat, menghitung fitur bisnis, memberi skor dengan XGBoost, dan mengembalikan hasil yang diurutkan ulang, semuanya dalam satu permintaan.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Memindahkan Peringkat Ulang ke dalam Basis Data<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ketika Anda meminta tiga hasil teratas, tiga hasil pertama mungkin adalah A, B, dan C berdasarkan kemiripan semantik saja. Setelah Anda memperhitungkan atribut produk, tiga hasil teratas mungkin menjadi E, C, dan A. Jika aplikasi hanya menerima A, B, dan C, aplikasi tidak akan pernah mendapat kesempatan untuk memberi skor pada E.</p>
<p>Menjalankan logika peringkat di dalam basis data memungkinkan Anda menerapkan sinyal-sinyal tersebut ke kumpulan yang lebih besar sebelum dipersempit menjadi hasil yang diterima aplikasi. Item yang lebih cocok seperti E kemudian bisa masuk dalam seleksi. Aplikasi juga memiliki lebih sedikit kandidat untuk ditransfer dan lebih sedikit langkah yang harus dikoordinasikan.</p>
<p>Mulailah dengan contoh sederhana: <strong>mengurutkan ulang kandidat dengan menggabungkan relevansi semantik dengan kebaruan item</strong>. Stempel waktu pencatatan mentah hanya mencatat kapan sebuah item dicantumkan. Stempel waktu tersebut tidak berada pada skala yang sama dengan skor kemiripan, dan tidak dapat mengekspresikan seberapa cepat item yang lebih lama harus kehilangan bobot. Jadi contoh ini menggunakan <code translate="no">decay</code> untuk mengubah stempel waktu pencatatan menjadi skor <code translate="no">freshness</code> antara 0 dan 1, kemudian menggunakan <code translate="no">num_combine</code> untuk memberi bobot relevansi semantik sebesar 0,8 dan <code translate="no">freshness</code> sebesar 0,2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>Kedua pemanggilan <code translate="no">.map()</code> melakukan tugas yang berbeda. Yang pertama menerapkan peluruhan eksponensial pada <code translate="no">release_epoch</code> dan menyimpan hasilnya di <code translate="no">freshness</code>. Dengan skala yang ditetapkan ke 180 hari, item yang dicantumkan 180 hari yang lalu mendapatkan skor kebaruan sebesar 0,5.</p>
<p>Pemanggilan <code translate="no">.map()</code> yang kedua membaca <code translate="no">$score</code> asli dan <code translate="no">freshness</code> yang baru dihitung, mengambil jumlah berbobotnya, dan menuliskannya kembali ke <code translate="no">$score</code>. Karena rantai berjalan pada tahap L0, Milvus kemudian mengurutkan ulang kandidat berdasarkan <code translate="no">$score</code> baru dengan sendirinya.</p>
<p><code translate="no">freshness</code> hanya ada di dalam rantai, jadi Anda tidak perlu menyimpannya di koleksi terlebih dahulu. Untuk menambahkan sinyal peringkat lain, tambahkan langkah <code translate="no">.map()</code> lain dan gunakan kembali fitur yang dihitung sebelumnya di dalam rantai.</p>
<p>Sebelum menetapkan bobot, periksa rentang skor dan arah peringkat dari hasil pencarian vektor Anda, terutama saat menggunakan <a href="https://milvus.io/docs/metric.md">metrik jarak</a> yang berbeda.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Apa yang Dapat Dihitung oleh Function Chain<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Selain <code translate="no">decay</code> dan <code translate="no">num_combine</code>, Function Chain juga mendukung pembulatan dan pemberian skor berbasis model:</p>
<table>
<thead>
<tr><th>Kemampuan</th><th>Cara menggunakannya</th><th>Tahap</th></tr>
</thead>
<tbody>
<tr><td>Menggabungkan sinyal numerik (<code translate="no">num_combine</code>)</td><td>Menggabungkan klik dan penjualan menjadi skor popularitas, atau memberikan bobot yang berbeda pada skor relevansi dan kualitas.</td><td>L0, L1, L2</td></tr>
<tr><td>Menerapkan peluruhan (<code translate="no">decay</code>)</td><td>Mengubah preferensi waktu, jarak, atau harga menjadi skor berkelanjutan. Semakin jauh suatu hasil dari nilai yang disukai, semakin rendah skornya.</td><td>L0, L1, L2</td></tr>
<tr><td>Membulatkan nilai numerik (<code translate="no">round_decimal</code>)</td><td>Membulatkan nilai ke jumlah tempat desimal yang dibutuhkan perhitungan berikutnya.</td><td>L0, L1, L2</td></tr>
<tr><td>Memberi skor dengan XGBoost (<code translate="no">xgboost</code>)</td><td>Memberi skor kandidat dengan model XGBoost terlatih di atas beberapa fitur terstruktur, menangkap hubungan yang tidak mudah diekspresikan oleh bobot tetap.</td><td>L0</td></tr>
<tr><td>Mengurutkan ulang teks (<code translate="no">rerank_model</code>)</td><td>Menggunakan layanan peringkat ulang yang didukung untuk menilai seberapa baik teks setiap kandidat menjawab kueri.</td><td>L2</td></tr>
</tbody>
</table>
<p>Peluruhan berguna ketika preferensi berubah secara bertahap. Dalam pencarian berita, misalnya, artikel yang lebih lama dapat kehilangan bobot selangkah demi selangkah daripada dipotong secara tajam.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Gambar 4: Peluruhan eksponensial mengubah usia produk menjadi skor kebaruan: 1,00 saat baru dicantumkan, 0,50 pada 180 hari, dan 0,25 pada 360 hari.</span>
  </span>
</p>
<p>Pola yang sama berlaku untuk bidang numerik lainnya seperti jarak dan harga. Menyesuaikan titik referensi, skala peluruhan, dan bobot membentuk kebijakan peringkat yang berbeda. Pencarian atas catatan historis dapat berpusat pada tanggal yang diinginkan pengguna, sementara pencarian berita terbaru dapat memberikan bobot lebih pada kebaruan.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">Dari Aturan Tulisan Tangan ke Peringkat Ulang Berbasis Model<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Aturan tulisan tangan sering kali cukup ketika Anda memiliki beberapa sinyal dengan hubungan yang jelas. Begitu peringkat melibatkan banyak fitur yang berinteraksi dengan cara non-linear, bobot tetap kesulitan menangkap tujuan bisnis yang sebenarnya.</p>
<p>Function Chain dapat menjalankan model XGBoost terlatih, menghubungkan komputasi fitur dengan pemberian skor model. Dalam pencarian e-commerce, Anda dapat menggunakan <code translate="no">num_combine</code> untuk menurunkan popularitas dari klik dan penjualan, menggunakan <code translate="no">decay</code> untuk memberi skor preferensi harga dan kebaruan, dan meneruskan fitur-fitur tersebut bersama dengan skor semantik dan rating ke XGBoost untuk menghasilkan skor peringkat baru.</p>
<p>Anda dapat melatih model XGBoost secara offline, mengekspornya dalam format UBJ, mendaftarkannya di Milvus sebagai sumber daya file, dan menjalankan inferensi pada tahap L0. Model tersebut secara langsung mengonsumsi fitur yang dihitung dalam rantai, sehingga aplikasi tidak perlu menyusun ulang data kandidat. <a href="https://milvus.io/docs/rerank-with-xgboost.md">Rerank dengan XGBoost</a> memandu langkah-langkahnya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Gambar 5: Function Chain mengubah bidang produk menjadi fitur (afinitas harga, kebaruan, dan popularitas) dan meneruskannya, bersama dengan skor semantik dan rating, ke model XGBoost.</span>
  </span>
</p>
<p>Selain XGBoost, Anda dapat menggunakan <code translate="no">rerank_model</code> untuk memanggil model atau layanan peringkat ulang teks yang didukung, seperti cross-encoder, Voyage AI, atau Cohere. Model-model ini membaca kueri dan teks setiap kandidat secara bersamaan, sehingga dapat menentukan dengan lebih tepat bagian mana yang benar-benar menjawab pertanyaan.</p>
<p>Kedua jenis model tersebut menjawab kebutuhan yang berbeda. XGBoost lebih cocok untuk menggabungkan fitur bisnis terstruktur, sementara perangkat peringkat ulang teks berfokus pada seberapa baik konten cocok dengan kueri. Pilih fungsi dan model yang sesuai dengan tujuan peringkat Anda.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Memilih Kapan Peringkat Ulang Berjalan: L0, L1, atau L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Selain memilih cara memberi skor pada kandidat, Function Chain memungkinkan Anda memilih kapan memberi skor. Pencarian Milvus berjalan dalam tahap-tahap: setiap QueryNode mencari segmennya dan menggabungkan hasilnya, kemudian Proxy menggabungkan hasil dari semua QueryNode. Function Chain dapat dilampirkan ke tiga titik dalam alur tersebut:</p>
<table>
<thead>
<tr><th>Tahap</th><th>Di mana tahap itu berjalan</th><th>Gunakan untuk</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>Pada setiap segmen, sebelum QueryNode menggabungkan hasil segmen</td><td>Memberi skor ulang kandidat lebih awal sehingga sinyal bisnis menentukan mana yang bertahan, atau memberi skor dengan XGBoost.</td></tr>
<tr><td>L1</td><td>Pada setiap QueryNode, setelah menggabungkan hasil segmennya</td><td>Mengurutkan ulang atau memangkas kandidat secara lokal sebelum dikirim ke hulu. Memerlukan Milvus 3.0.1 atau lebih baru.</td></tr>
<tr><td>L2</td><td>Di Proxy, setelah hasil dari semua QueryNode digabungkan</td><td>Menerapkan peringkat multi-sinyal final atau memanggil model peringkat ulang eksternal.</td></tr>
</tbody>
</table><p>L0 dan L1 berjalan sebelum Milvus menggabungkan hasil secara global, dan Milvus mengurutkan ulang kandidat berdasarkan <code translate="no">$score</code> setelah masing-masing tahap tersebut. Oleh karena itu, memperkenalkan skor bisnis pada tahap yang lebih awal dapat mengubah kandidat mana yang mencapai Top-K akhir. Ingat kembali meja E: jika harga dan peringkatnya seharusnya menempatkannya di tiga besar, sinyal-sinyal tersebut perlu diterapkan selagi E masih berada dalam kumpulan kandidat.</p>
<p>L2 berjalan setelah Milvus menggabungkan hasil. L2 menyempurnakan peringkat pada kumpulan kandidat gabungan, yang bisa lebih besar dari Top-K akhir, tetapi tidak dapat memulihkan kandidat yang terbuang pada tahap sebelumnya. Untuk sebagian besar kebijakan peringkat, satu rantai L2 saja sudah cukup. Gunakan L0 atau L1 ketika sebuah sinyal perlu mengubah kandidat mana yang bertahan.</p>
<p><strong>Untuk aturan kebaruan dan penilaian XGBoost asli di atas, Milvus melakukan komputasi di server.</strong> Aplikasi mengirimkan satu permintaan pencarian dengan Function Chain dan menerima hasil yang diperingkat ulang. <strong>Jika Anda menggunakan API peringkat ulang eksternal, Milvus melakukan panggilan tersebut atas nama aplikasi.</strong> Aplikasi tetap mengirim satu permintaan, tetapi panggilan eksternal menambah latensi jaringan dan biaya inferensi tersendiri.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Gambar 6: Orkestrasi sisi aplikasi memerlukan layanan peringkat ulang terpisah dan perjalanan bolak-balik tambahan. Dengan Function Chain, aplikasi mengirim satu permintaan pencarian dan Milvus mengembalikan hasil yang diperingkat ulang.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain atau Ranker Bawaan?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jika Anda sudah menggunakan fungsi peringkat ulang Milvus, seperti Weighted, RRF, Decay, Boost, atau Model Ranker, fungsi tersebut tetap berfungsi. Ranker bawaan adalah pilihan yang lebih sederhana ketika satu strategi standar sudah memenuhi kebutuhan Anda. Function Chain digunakan ketika peringkat sudah melampaui satu langkah tunggal:</p>
<ul>
<li><p>Anda ingin menggabungkan beberapa sinyal secara berurutan, seperti kebaruan, popularitas, dan skor semantik.</p></li>
<li><p>Anda ingin penilaian bisnis atau model peringkat ulang eksternal setelah fusi <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">pencarian hibrid</a> (Milvus 3.0.3 atau lebih baru).</p></li>
<li><p>Anda ingin menilai ulang atau memangkas kandidat lebih awal, di L0 atau L1, atau menilainya dengan XGBoost.</p></li>
</ul>
<p>Beberapa aturan berlaku. Function Chain memerlukan Milvus 3.0 atau lebih baru. Dalam permintaan pencarian biasa, ia tidak dapat digabungkan dengan ranker bawaan, iterator pencarian, atau <code translate="no">order_by</code>. Dan tidak seperti Decay Ranker, <code translate="no">fn.decay</code> hanya mengembalikan faktor peluruhan, jadi Anda menggabungkannya sendiri dengan <code translate="no">$score</code> melalui <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Memilih Antara Function Chain dan Fungsi Peringkat Ulang</a> menunjukkan cara mengonversi ranker yang ada.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Melampaui Pencarian E-Commerce<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain berlaku setiap kali sinyal di luar kemiripan semantik seharusnya membantu mengurutkan hasil. Dalam pencarian berita dan komunitas, waktu publikasi, kualitas konten, dan popularitas membantu memberi peringkat pada postingan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Gambar 7: Pencarian berita yang memberi peringkat artikel berdasarkan kebaruan, popularitas, dan kecocokan dengan minat pembaca.</span>
  </span>
</p>
<p>Dalam basis pengetahuan perusahaan, versi dokumen, waktu pembaruan, dan kredibilitas sumber bisa sama pentingnya dengan relevansi semantik.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Gambar 8: Pencarian basis pengetahuan di mana dua panduan memiliki relevansi yang sama, dan versi terbaru harus menempati peringkat pertama.</span>
  </span>
</p>
<p>Untuk pengambilan alat agen, peringkat dapat mempertimbangkan kapan setiap alat berlaku, tingkat keberhasilan historisnya, dan biaya panggilannya. Untuk pengambilan memori, seberapa baru sebuah catatan dan seberapa erat kaitannya dengan tugas saat ini lebih penting. Di semua skenario ini, pengambilan menyediakan kandidat, sementara fitur dan model bisnis menentukan urutan akhir.</p>
<p>Anda dapat membandingkan peringkat hanya-semantik dengan peringkat ulang berbasis sinyal secara langsung di demo pencarian e-commerce: <a href="https://demos.milvus.io/function-chain-rerank/">coba demo Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Kesimpulan<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pencarian semantik menemukan apa yang relevan. Function Chain memungkinkan Anda memutuskan mana yang lebih dulu, menggunakan sinyal yang sudah dilacak bisnis Anda, dalam permintaan pencarian yang sama. Mulailah dengan aturan sederhana seperti kebaruan, beralihlah ke XGBoost saat sinyal semakin banyak, dan pilih tahap berdasarkan apakah sebuah sinyal harus menentukan kandidat mana yang bertahan atau hanya bagaimana hasil akhir diurutkan.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Coba Function Chain pada Pencarian Anda Sendiri<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Coba demo Function Chain</a> untuk melihat bagaimana sinyal bisnis mengubah peringkat.</p></li>
<li><p>Ikuti <a href="https://milvus.io/docs/get-started-with-function-chain.md">Mulai dengan Function Chain</a> untuk membangun rantai pertama Anda, dan lihat <a href="https://milvus.io/docs/function-chain-reference.md">Referensi Function Chain</a> untuk setiap operator dan aturan tahap.</p></li>
<li><p>Bergabunglah dengan <a href="https://milvus.io/slack">komunitas Slack Milvus</a> untuk berbagi pengaturan peringkat Anda dan mengajukan pertanyaan.</p></li>
<li><p><a href="https://milvus.io/office-hours">Pesan sesi Milvus Office Hours gratis</a> untuk membahas kebutuhan peringkat Anda bersama para insinyur kami.</p></li>
</ul>
