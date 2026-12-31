---
id: ecommerce-search-with-milvus.md
title: Cara Membangun Mesin Pencari E-Commerce Kelas Produksi dengan Milvus
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: >-
  Pelajari cara membangun mesin pencari e-commerce yang siap produksi dengan
  Milvus menggunakan pencarian multimodal, pemfilteran, pemeringkatan ulang, dan
  agregasi.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>E-commerce adalah salah satu kasus penggunaan yang paling menuntut untuk mesin pencari, membutuhkan berbagai macam kemampuan. Di satu sisi, ada pembeli yang berharap menemukan produk yang tepat dalam sekejap, bahkan di antara katalog yang berisi jutaan barang. Di sisi lain, ada pedagang yang ingin membantu pembeli menemukan apa yang mereka butuhkan sekaligus menampilkan produk yang ingin mereka promosikan. Menentukan produk mana yang ditampilkan dan dalam urutan apa berarti mempertimbangkan relevansi, harga, rating pelanggan, dan berbagai pertimbangan bisnis lainnya.</p>
<p>Memenuhi tuntutan ini dalam skala besar menghadirkan empat tantangan utama bagi tim pencari e-commerce. Milvus mengatasinya dengan menggabungkan pengambilan, pemfilteran, peringkat ulang, dan agregasi dalam satu mesin.</p>
<table>
<thead>
<tr><th><strong>Tantangan Pencarian E-Commerce</strong></th><th><strong>Cara Milvus Membantu</strong></th></tr>
</thead>
<tbody>
<tr><td>Pembeli sering mengungkapkan apa yang mereka inginkan hanya dengan beberapa kata kunci atau foto yang diunggah.</td><td><strong>Pengambilan multimodal</strong> memungkinkan pembeli mencari foto produk menggunakan teks atau gambar. Untuk kueri teks, pencarian hibrida juga dapat mencocokkan kata kunci di judul produk.</td></tr>
<tr><td>Aturan pemfilteran yang ketat sering kali diperlukan untuk mengecualikan produk dengan kategori atau atribut yang salah.</td><td><strong>Filter atribut dan teks</strong> dapat membatasi hasil berdasarkan kategori, memberlakukan batas lebar, atau mewajibkan frasa tertentu dalam deskripsi produk.</td></tr>
<tr><td>Pemeringkatan sering kali melibatkan aturan bisnis kompleks yang mempertimbangkan relevansi bersama harga, rating pelanggan, dan tanggal listing.</td><td><strong>Function Chain</strong> menghitung sinyal bisnis dan meneruskannya ke model peringkat bersama dengan skor relevansi.</td></tr>
<tr><td>Jumlah merek dan harga awal perlu mencerminkan filter pembeli saat ini.</td><td><strong>Agregasi pencarian</strong> mengelompokkan kandidat yang telah difilter berdasarkan merek dan menghitung jumlah serta harga minimum untuk setiap grup.</td></tr>
</tbody>
</table>
<p>Mari kita lihat apa yang terjadi ketika seorang pembeli mengetik <em>meja walnut gelap yang ringkas</em> ke dalam kotak pencarian bertenaga Milvus di situs web pengecer furnitur.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Mencari Foto dan Judul Produk<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Perhatikan <em>Timbermark Custom Walnut Studio Desk</em> (SKU 101) dalam katalog toko. Judulnya mengandung <em>walnut</em> dan <em>desk</em> tetapi tidak menjelaskan seberapa gelap hasil akhirnya. Di situlah foto produk membantu.</p>
<p>Model bergaya CLIP memetakan teks dan gambar ke dalam ruang vektor bersama, sehingga pembeli dapat mencari indeks foto produk yang sama dengan deskripsi atau gambar yang diunggah.</p>
<p>Dalam contoh kami, kami menyandikan foto produk saat memuat katalog dan teks pembeli pada saat pencarian. Milvus membandingkan vektor kueri dengan embedding foto dan menggunakan BM25 untuk mencari judul produk.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Pengambilan foto dan judul produk untuk meja walnut gelap yang ringkas</span>
  </span>
</p>
<p>BM25 dan similaritas kosinus menggunakan skala penilaian yang berbeda. Fusi peringkat timbal balik (RRF) menggabungkan hasil berdasarkan posisi setiap produk dalam kedua daftar tersebut.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Memfilter berdasarkan Kategori, Atribut Produk, dan Teks<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pencarian e-commerce sering kali memerlukan pemfilteran yang presisi berdasarkan kategori produk dan atribut seperti ukuran serta material. Milvus mendukung beberapa cara untuk menerapkan filter ini selama pengambilan data, bergantung pada bagaimana informasi produk disimpan dalam katalog.</p>
<table>
<thead>
<tr><th><strong>Filter</strong></th><th><strong>Kasus penggunaan</strong></th><th><strong>Contoh</strong></th></tr>
</thead>
<tbody>
<tr><td>Skalar</td><td>Kategori dan tag</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Spesifikasi produk</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Kata kunci dalam deskripsi</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Frasa dalam deskripsi</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Misalkan pembeli hanya memiliki ruang 120 cm untuk sebuah meja. Dengan dimensi yang tersimpan dalam kolom JSON, filter rentang sederhana pada lebar akan mengeluarkan semua yang lebih lebar.</p>
<p>Material sedikit lebih rumit. Beberapa penjual mencantumkannya di kolom khusus, sementara yang lain hanya menyebutkannya dalam deskripsi produk.</p>
<p>Bagi pembeli yang mencari <em>meja kayu solid</em>, filter kata kunci mungkin mengembalikan <em>meja laminasi dengan kaki kayu solid</em>. Deskripsi tersebut mengandung ketiga kata, tetapi <em>kayu solid</em> hanya menggambarkan kaki meja. Filter frasa juga memeriksa urutan kata dan spasi, sehingga mengeluarkan daftar tersebut dalam contoh ini.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Pencocokan kata kunci dan frasa untuk meja kayu solid</span>
  </span>
</p>
<p>Parameter <code translate="no">slop</code> membatasi seberapa jauh kata-kata dapat bergeser dari posisinya dalam pencocokan tepat. Mengaturnya ke 2 juga memungkinkan deskripsi seperti <em>meja kantor rumahan kayu solid</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Pemeringkatan Ulang Produk dengan Sinyal Bisnis<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ketika dua meja sama-sama cocok dengan kueri, haruskah meja yang lebih murah menempati peringkat yang lebih tinggi daripada meja dengan ulasan yang lebih baik?</p><p>Misalkan pengecer telah melatih model XGBoost untuk membuat trade-off tersebut. Dengan Function Chain, Milvus menyiapkan input dan menjalankan model di server selama pencarian.</p><p>Model ini menggunakan lima input, termasuk skor kemiripan semantik dan rating pelanggan. Function Chain menghitung tiga input lainnya dari data katalog.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Lima input untuk model pemeringkatan ulang XGBoost</span>
  </span>
</p><ul>
<li><strong>Popularitas</strong> menggabungkan klik dan penjualan selama 30 hari terakhir, dengan bobot terpisah untuk masing-masing.</li>
<li><strong>Afinitas harga</strong> menyukai harga yang lebih rendah. Dalam demo, fitur ini menurun secara linear menjadi 0.5 pada $500 dan tetap datar di atas harga tersebut.</li>
<li><strong>Kebaruan</strong> memberikan skor lebih tinggi untuk listing yang lebih baru.</li>
</ul><p>Tiga pemanggilan <code translate="no">.map()</code> pertama menghitung fitur-fitur ini. Pemanggilan terakhir meneruskan kelima input ke XGBoost dan menulis prediksi model ke <code translate="no">$score</code>.</p><pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre><p>Jika diurutkan hanya berdasarkan kemiripan semantik, meja seharga $7,999 (SKU 101) berada di urutan pertama.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Peringkat meja berdasarkan kemiripan semantik dan setelah pemeringkatan ulang XGBoost</span>
  </span>
</p><p>Setelah XGBoost mempertimbangkan harga, rating pelanggan, dan sinyal bisnis lainnya, meja tersebut turun ke peringkat keenam, dan meja seharga $155.90 (SKU 102) naik dari peringkat kedua ke peringkat pertama.</p><h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Bagaimana Function Chain Memudahkan Pemeliharaan Logika Peringkat</h3><p>Dalam alur kerja Learning to Rank bawaan Elasticsearch, permintaan pencarian merujuk model yang diterapkan berdasarkan ID. Untuk memeriksa cara fitur seperti popularitas dihitung, pengembang perlu mencari templat kuerinya di konfigurasi model.</p><p>Dengan Milvus, pengembang dapat melihat bagaimana klik dan penjualan digabungkan menjadi skor popularitas dan bagaimana skor tersebut diteruskan ke XGBoost, semuanya dalam Function Chain yang sama. Hal ini membuat logika peringkat lebih mudah dipahami dan dipelihara. Pemeringkatan ulang XGBoost dengan Function Chain tertanam dalam Milvus sumber terbuka.</p><h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Membangun Filter Merek dengan Agregasi Pencarian<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Di halaman hasil untuk <em>meja kayu kenari gelap yang ringkas</em>, bilah sisi membantu pembeli membandingkan merek sebelum mempersempit pencarian mereka. Setiap nama merek muncul bersama dengan jumlah kecocokan dan harga awal.</p>
<p>Daftar produk menampilkan meja-meja dengan peringkat tertinggi, sementara filter merek merangkum kumpulan kandidat yang lebih luas. Untuk bilah sisi, kami menjalankan pencarian vektor terpisah pada foto produk menggunakan filter kategori dan atribut yang sama. <code translate="no">SearchAggregation</code> mengelompokkan kandidat berdasarkan merek.</p>
<p>Dalam contoh ini, <code translate="no">TopHits(size=2)</code> menyimpan hingga dua kandidat per merek.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Untuk Timbermark, harga yang lebih rendah dari dua harga tersebut menjadi harga awal yang dilihat pembeli di bilah sisi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Filter merek dengan jumlah produk yang cocok dan harga awal</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Bagaimana Milvus Mengurangi Latensi Pencarian End-to-End<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dalam arsitektur pencarian e-commerce tradisional, aplikasi sering kali mengambil jauh lebih banyak produk daripada yang ditampilkan. Aplikasi memerlukan data pada setiap kandidat untuk menghitung jumlah faset dan menyiapkan masukan untuk layanan penilaian terpisah. Seiring bertambahnya kumpulan kandidat, pemindahan data antar layanan menghabiskan lebih banyak anggaran latensi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Alur data dalam pencarian e-commerce dengan dan tanpa peringkat ulang serta agregasi di sisi server</span>
  </span>
</p>
<p>Menjalankan pengambilan, pemfilteran, peringkat ulang, dan agregasi di dalam Milvus menjaga hasil antara tetap di server dan menghilangkan perjalanan bolak-balik ke layanan penilaian terpisah.</p>
<p>Bagi tim e-commerce, waktu yang dihemat pada transfer data memberikan lebih banyak ruang untuk meningkatkan kualitas pencarian. Mereka dapat menggunakan waktu tersebut untuk mengevaluasi rangkaian produk yang lebih luas atau menjalankan model peringkat yang lebih canggih sambil tetap memenuhi target latensi yang sama.</p>
<h2 id="References" class="common-anchor-header">Referensi<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Demo Interaktif Pemeringkatan Ulang E-Commerce</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Repositori Sumber Demo</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Referensi Function Chain</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Pencocokan Kata Kunci</a>, <a href="https://milvus.io/docs/phrase-match.md">Pencocokan Frasa</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">Kolom JSON</a>, <a href="https://milvus.io/docs/json-operators.md">Operator JSON</a>, <a href="https://milvus.io/docs/json-indexing.md">Indeks JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Referensi Agregasi Pencarian</a></li>
</ul>
