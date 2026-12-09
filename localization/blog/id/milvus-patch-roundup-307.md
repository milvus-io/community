---
id: milvus-patch-roundup-307.md
title: 'Rangkuman Patch Milvus 3.0: Apa yang Berubah hingga 3.0.7'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Tinjau pembaruan Milvus 3.0.1–3.0.7 pada StructArray, koleksi eksternal, dan
  pencarian hibrida, beserta perbaikan produksi dan pertimbangan peningkatan.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1 hingga 3.0.7 memudahkan pembaruan dan evolusi StructArray, pencarian vektor sparse dan record bersarang langsung dari file eksternal, serta penyetelan pencarian hibrida dengan weighted rank fusion dan reranking. Ringkasan ini juga mencakup perbaikan untuk hasil kueri yang hilang atau basi serta skenario kehilangan data Pulsar, plus pemfilteran yang lebih cepat, failover yang lebih cepat, peningkatan pembangunan indeks, dan hal-hal yang perlu diperiksa sebelum melakukan upgrade. Anda dapat menemukan daftar lengkapnya di <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">catatan rilis</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Perbarui nilai di dalam StructArray asli<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 memperkenalkan <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> untuk data dengan hubungan induk-anak. Misalkan setiap produk dalam katalog belanja menyimpan daftar record varian, masing-masing dengan SKU, embedding gambar, warna, ukuran, dan jumlah stok sendiri. StructArray menyimpan data setiap anak dalam sebuah struct, yang ditumpuk sebagai daftar di bawah induknya. Filter tingkat elemen kemudian dapat mensyaratkan warna merah dan ukuran besar agar cocok pada record yang sama. Model yang sama berlaku untuk dokumen dengan banyak passage atau produk dengan banyak gambar.</p>
<p>Setelah Anda memodelkan record dengan cara ini, pertanyaan berikutnya adalah bagaimana menjaga agar record tersebut tetap terkini. Dua patch membantu.</p>
<ul>
<li><strong>Perbarui satu elemen atau nilai (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Pembaruan parsial dapat mengganti satu elemen Array yang sudah ada, elemen StructArray secara lengkap, atau satu nilai anak di dalam elemen StructArray. Misalnya, jika sebuah jaket terjual habis pada record kedua, ganti <code translate="no">records[1].stock</code> dengan <code translate="no">0</code> tanpa mengirim record lainnya.</li>
<li><strong>Tambahkan atau hapus subfield (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> Anda dapat menambahkan subfield yang dapat bernilai null ke <code translate="no">StructArray</code> yang sudah ada, atau menghapus subfield yang sudah tidak digunakan. Varian yang ada akan mengembalikan NULL untuk subfield ini sampai Anda memperbaruinya. Misalnya, setelah menambahkan subfield <code translate="no">material</code>, atur ke <code translate="no">"gore-tex"</code> pada varian yang dibuat dengan kain tersebut.</li>
</ul>
<p>SDK memiliki versi rilisnya sendiri. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> menambahkan <code translate="no">FieldOp.path_replace()</code>, dan dokumentasi saat itu merekomendasikan untuk memasangkannya dengan Milvus 3.0.6. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> menambahkan <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Cari lebih banyak data yang sudah ada di file eksternal Anda<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 memperkenalkan <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">Koleksi Eksternal</a> sehingga tim dapat mengindeks dan mencari data di object storage tanpa terlebih dahulu menyalin record sumber ke dalam koleksi asli. Dua patch memperluas jenis field yang dapat digunakan Milvus dari file-file tersebut.</p>
<ul>
<li><strong>Vektor sparse yang telah dihitung sebelumnya (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> Jika proses embedding Anda sudah menulis vektor sparse ke Parquet, Lance, atau Vortex, Milvus dapat mengindeks kolom yang kompatibel langsung dari file-file tersebut. <a href="https://github.com/milvus-io/milvus/pull/53894">Dukungan vektor sparse</a></li>
<li><strong>Record bersarang (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> Koleksi eksternal dapat memetakan daftar record yang kompatibel ke field StructArray Milvus. Misalkan setiap dokumen dalam file Parquet Anda memiliki daftar passage dengan teks dan nomor halaman, dan aplikasi Anda perlu mengembalikan teks passage beserta sitasi halaman yang sesuai. Milvus tidak hanya dapat mengirimkan itu, tetapi juga memungkinkan Anda memilih subfield anak mana yang akan diekspos sambil mempertahankan urutan dan pasangannya. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Pemetaan field bersarang</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Telusuri hasil hibrida dari kandidat hingga peringkat akhir<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Seorang pembeli mencari <strong>"jaket hujan TrailPro 7."</strong> Pencarian kata kunci menempatkan TrailPro di urutan pertama karena nama modelnya cocok. Pencarian vektor lebih menyukai jaket pesaing yang dideskripsikan sebagai "cangkang segala cuaca." Mana yang harus dilihat pembeli terlebih dahulu?</p>
<p>Milvus 3.0 memperkenalkan <a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a>, yang memungkinkan Anda menentukan urutan langkah pemeringkatan dalam satu permintaan pencarian. Dua patch memberi Anda kontrol atas bagaimana daftar digabungkan dan di mana reranking terjadi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Beri bobot lebih pada satu daftar (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> Milvus menambahkan <a href="https://github.com/milvus-io/milvus/pull/52891">reciprocal rank fusion</a> berbobot. RRF standar menggabungkan daftar menggunakan peringkat setiap produk di dalam setiap daftar. Versi berbobot memungkinkan Anda menyetel seberapa besar pengaruh setiap daftar terhadap peringkat akhir. Untuk kueri yang mengandung nama model yang tepat, Anda dapat memberi bobot lebih tinggi pada daftar kata kunci, sehingga TrailPro tetap di posisi teratas alih-alih dikalahkan oleh "cangkang segala cuaca."</li>
<li><strong>Rerank sebelum dan sesudah penggabungan (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Milvus memperluas <a href="https://github.com/milvus-io/milvus/pull/53541">Function Chains ke pencarian hibrida</a>. Anda dapat melakukan rerank pada hasil vektor terlebih dahulu, menggabungkannya dengan hasil kata kunci, lalu menerapkan reranker akhir pada daftar gabungan. Milvus menjalankan semua tahapan ini dalam satu permintaan, sehingga aplikasi Anda tidak lagi memerlukan kode untuk meneruskan hasil antara dari satu tahap ke tahap berikutnya.</li>
</ul>
<p>Secara bersama-sama, ini memungkinkan Anda memutuskan apa yang pertama kali dilihat pembeli dan menjaga logika tersebut tetap di dalam permintaan pencarian, bukan di aplikasi Anda.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Perbaikan produksi yang dapat mengubah hasil kueri<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Pencarian primary key dan perbandingan field:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> memperbaiki dua kasus di mana kueri bisa melewatkan baris yang cocok. Satu memengaruhi pencarian primary key pada segmen terurut. Yang lain memengaruhi filter yang membandingkan dua field pada segmen yang sedang bertumbuh.</li>
<li><strong>Entitas yang dihapus selama pemulihan:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> memperbaiki masalah pemulihan di mana pemutaran ulang penghapusan yang tidak berurutan dapat membuat entitas yang dihapus tetap terlihat dalam hasil pencarian atau kueri.</li>
<li><strong>Tulisan yang telah dikomit dengan Pulsar sebagai WAL:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> memperbaiki skenario peralihan kanal yang dapat menyebabkan hilangnya data yang telah dikomit. Perbaikan ini mengubah mode akses default produser Pulsar menjadi <code translate="no">exclusive</code> dan memerlukan <strong>Pulsar 2.8.0 atau lebih baru</strong>.</li>
<li><strong>Upgrade bergulir dari 2.6 ke 3.0:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> memperbaiki kesalahan <code translate="no">count(*)</code> selama upgrade bergulir dan masalah terpisah di mana pekerjaan impor yang dimulai sebelum upgrade dapat macet di 99%.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Filter yang lebih cepat, failover yang lebih cepat, dan pembangunan indeks yang lebih baik<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Pemfilteran:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> mengurangi persaingan CPU di jalur pemfilteran skalar. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> mengoptimalkan filter <code translate="no">ARRAY_LENGTH</code>. Pada beban kerja yang dilaporkan di catatan rilis, throughput naik dari <strong>102 menjadi 270 QPS</strong>.</li>
<li><strong>Pemulihan kegagalan:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> memperbaiki crash koordinator yang disebabkan oleh kegagalan etcd yang bersifat sementara. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> mengurangi waktu tunggu default gRPC keepalive dari <strong>20 detik menjadi 2 detik</strong>, membantu Milvus mendeteksi node yang tidak dapat dijangkau dan beralih ke replika yang sehat lebih cepat ketika sebuah node kehilangan daya atau konektivitas jaringan.</li>
<li><strong>Penjadwalan DataNode dan pembangunan indeks:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> menggunakan perkiraan kebutuhan CPU dan memori untuk menjadwalkan tugas DataNode. Versi ini juga melakukan pipeline pada persiapan data indeks, pembangunan, dan pengunggahan sehingga tahapan-tahapan tersebut dapat berjalan tumpang tindih.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Sebelum melakukan upgrade<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Izin REST dan impor (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Jika klien Anda menggunakan rute REST lama (<code translate="no">/api/v1/*</code>) pada port metrik, migrasikan panggilan tersebut ke REST v2 API atau SDK gRPC. Jika Anda mengimpor cadangan binlog (<code translate="no">backup=true</code>) atau segmen L0, pastikan peran yang menjalankan pekerjaan tersebut memiliki hak istimewa <code translate="no">ImportBinlog</code> tingkat klaster.</li>
<li><strong>Konsistensi terbatas:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> meningkatkan jendela staleness default dari <strong>5 detik menjadi 60 detik</strong>. Tinjau pengaturan ini jika aplikasi Anda mengandalkan data yang baru ditulis agar segera terlihat dalam jendela default sebelumnya.</li>
<li><strong>Import V3:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> mengaktifkan Import V3 secara otomatis. Setelah diaktifkan, fitur ini tidak dapat dimatikan. Jika impor adalah bagian dari alur kerja produksi Anda, sertakan pekerjaan yang representatif dalam validasi upgrade Anda.</li>
</ul>
<p>Sedang merencanakan upgrade atau mencoba salah satu fitur ini? Pesan sesi <a href="https://milvus.io/office-hours">Milvus Office Hours</a> untuk membahas pengaturan Anda, atau ajukan pertanyaan di <a href="https://milvus.io/slack">Slack</a> komunitas.</p>
