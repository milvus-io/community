---
id: milvus-import-v3.md
title: 'Milvus Import V3: Impor Massal Lebih Cepat, Lebih Sedikit Permintaan I/O'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 memangkas waktu impor hingga 79% dalam pengujian 64 partisi
  kami. Lihat cara kerjanya dan cara memutakhirkannya.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>Mengapa Milvus membutuhkan waktu lebih lama untuk mengimpor file Parquet yang sama saat Anda menambahkan partisi?</p>
<p>Jika Anda menggunakan <code translate="no">tenant_id</code> sebagai <a href="https://milvus.io/docs/use-partition-key.md">kunci partisi</a>, Anda mungkin pernah melihat hal ini terjadi. Anda memeriksa tugas tersebut, dan jumlah baris yang diimpor sesuai dengan totalnya. Beberapa menit kemudian, statusnya masih menunjukkan <code translate="no">Importing</code>. Dengan file dan partisi yang cukup banyak, tugas tersebut bahkan bisa gagal.</p>
<p>Kami mulai melihat masalah-masalah ini ketika impor tumbuh dari beberapa gigabyte menjadi ratusan gigabyte. Pada saat itu, banyak tim menggunakan puluhan bahkan ratusan partisi dalam satu <a href="https://milvus.io/docs/multi_tenancy.md">koleksi multi-tenant</a>. Pada Import V3, kami mendesain ulang pipeline impor massal untuk mengatasi masalah-masalah ini. Mulai dari Milvus 3.0.7, Import V3 aktif secara default setelah klaster Anda memenuhi persyaratan versi. Berikut hal-hal baru:</p>
<ul>
<li><p><strong>Impor massal lebih cepat.</strong> Import V3 menghabiskan lebih sedikit waktu untuk membaca file sumber dan mengurangi waktu tunggu setelah baris terakhir ditulis. Dalam pengujian kami dengan dua shard dan 64 partisi, waktu impor berkurang 79%, dari sekitar 84 menit menjadi 18 menit. Bahkan dengan satu partisi saja, impor yang sama membutuhkan waktu 23% lebih singkat.</p></li>
<li><p><strong>Lebih sedikit segmen kecil dan permintaan penyimpanan.</strong> Kami menulis data dalam batch yang lebih besar, sehingga menghasilkan lebih sedikit segmen kecil dan mengirim lebih sedikit permintaan ke penyimpanan objek. Jika penyedia penyimpanan Anda mengenakan biaya per permintaan, hal ini juga dapat menurunkan tagihan Anda.</p></li>
<li><p><strong>Dukungan lebih baik untuk impor multi-partisi berskala besar.</strong> Dalam pengujian kami, Import V3 berhasil menyelesaikan tugas yang sebelumnya gagal pada jumlah partisi yang lebih tinggi, menggunakan file masukan dan sumber daya klaster yang sama.</p></li>
</ul>
<p>Anda tetap dapat menggunakan file dan panggilan API yang sama. Import V3 adalah bagian dari Milvus sumber terbuka, dan <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">dokumen desainnya</a> di GitHub membahas setiap tahap secara detail.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Apa yang Berubah dari Import V2 ke Import V3<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menyebut pipeline impor massal di Milvus 2.x sebagai <em>Import V2</em>. Pipeline ini bekerja dengan baik ketika impor berukuran kecil dan koleksi memiliki sedikit partisi. Seiring keduanya bertambah, kami harus memikirkan ulang bagaimana kami mengorganisasi dan menulis data.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Area</th><th>Import V2</th><th>Import V3</th><th>Artinya bagi Anda</th></tr>
</thead>
<tbody>
<tr><td>Perencanaan segmen</td><td>Setiap tugas menulis segmennya sendiri</td><td>Segmen direncanakan lintas tugas</td><td>Lebih sedikit segmen kecil</td></tr>
<tr><td>Penyimpanan objek</td><td>Penulisan kecil yang sering</td><td>Penulisan lebih besar secara batch</td><td>Lebih sedikit permintaan penyimpanan</td></tr>
<tr><td>Pengurutan</td><td>Mengurutkan dan menulis ulang segmen setelah impor</td><td>Menggabungkan fragmen yang telah diurutkan</td><td>Lebih sedikit waktu menunggu setelah baris terakhir ditulis</td></tr>
<tr><td>Pembacaan file Parquet</td><td>Dua pembacaan penuh</td><td>Pemeriksaan footer dan satu pembacaan penuh</td><td>Satu kali lintasan lebih sedikit terhadap data sumber</td></tr>
<tr><td>Metadata</td><td>Statistik untuk setiap file dan bucket</td><td>Jumlah baris per file, rentang ID, dan penugasan fragmen</td><td>Impor besar menghindari batas ukuran metadata</td></tr>
<tr><td>Sumber daya DataNode</td><td>Penggunaan memori lebih rendah</td><td>Penggunaan memori lebih tinggi dan file sementara di disk</td><td>Sediakan memori ekstra dan ruang disk lokal</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 membaca setiap file Parquet dua kali dan menulis ulang setiap segmen. Import V3 membaca setiap file sekali, mengelompokkan dan mengurutkan baris selama Reshard, dan menggabungkan fragmen yang telah diurutkan menjadi segmen" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 membaca setiap file Parquet dua kali dan menulis ulang setiap segmen. Import V3 membaca setiap file sekali, mengelompokkan dan mengurutkan baris selama Reshard, dan menggabungkan fragmen yang telah diurutkan menjadi segmen</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Beberapa Tugas Kini Dapat Berkontribusi pada Satu Segmen</h3><p>Di V3, kami memisahkan pekerjaan membaca file sumber dari penentuan baris mana yang masuk ke setiap segmen. Hal ini membuat waktu impor menjadi kurang sensitif terhadap jumlah partisi.</p>
<p><strong>Jadi, mengapa mengimpor file yang sama ke koleksi dengan lebih banyak partisi membutuhkan waktu lebih lama di V2?</strong> Di V2, DataCoord mengelompokkan file sumber berdasarkan ukuran dan menetapkan setiap grup ke tugas impor terpisah. Setiap tugas membaca file-nya dan menulis segmennya sendiri.</p>
<p>Bagian yang rumit adalah bahwa sebuah segmen hanya dapat berisi baris yang termasuk dalam shard dan partisi yang sama. Kami menyebut kombinasi itu sebagai <em>bucket</em>. Baris untuk bucket yang sama dapat tersebar di ratusan file sumber.</p><p>Misalkan tiga tugas impor masing-masing memiliki data untuk empat bucket yang sama. Bahkan jika satu segmen per bucket sudah cukup, V2 menulis setidaknya 12 segmen.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Tiga tugas masing-masing menulis segmen terpisah untuk masing-masing dari empat bucket</span>
  </span>
</p>
<p>Dengan lebih banyak partisi, setiap tugas memiliki lebih banyak bucket untuk ditulis. Buffer tulisannya terbagi di antara bucket-bucket tersebut, sehingga menyisakan lebih sedikit ruang untuk masing-masing. Akibatnya, tugas tersebut melakukan flush batch yang lebih kecil lebih sering. Jumlah data yang sama dapat berakhir pada segmen yang jauh lebih banyak dan memerlukan lebih banyak permintaan untuk ditulis.</p>
<p>Buffer yang lebih besar atau tugas yang lebih sedikit tidak akan memperbaikinya. Masalahnya adalah waktu: V2 menetapkan baris ke bucket hanya saat setiap tugas sedang menulis, setelah file sumber telah dibagi di antara tugas-tugas yang tidak pernah melihat baris satu sama lain.</p>
<p>Di V3, tugas-tugas masih membaca file mereka secara paralel. Namun alih-alih menulis langsung ke segmen, mereka menghasilkan file perantara yang disebut <em>fragmen</em>.</p>
<p>Selama <strong>Reshard</strong>, setiap DataNode mengelompokkan baris berdasarkan bucket saat membaca file sumber. Ketika buffer bucket penuh, DataNode mengurutkan baris berdasarkan primary key, menyandikannya, dan mengunggah fragmen di latar belakang sambil terus membaca.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Baris dari tiga file dikelompokkan berdasarkan bucket dan diurutkan berdasarkan primary key</span>
  </span>
</p>
<p>Jika Anda pernah menggunakan MapReduce, Anda akan mengenali shuffle dan sort di sini, dengan bucket sebagai kunci pengelompokan.</p>
<p>Setelah unggahan terakhir, setiap tugas menulis <em>manifest</em> yang mencantumkan bucket, jumlah baris, dan ukuran setiap fragmen. Baru setelah itu DataCoord menandai tugas sebagai selesai.</p>
<p>Selama <strong>Planning</strong>, DataCoord mengumpulkan manifest dari semua tugas, mengelompokkan fragmen berdasarkan bucket, dan menjumlahkan ukurannya untuk menentukan batas segmen.</p>
<p>Misalnya, <strong>delapan fragmen 128 MB dari bucket yang sama dapat mengisi segmen 1 GB</strong>, bahkan jika tiga tugas berbeda yang menghasilkannya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Tiga tugas menghasilkan 11 fragmen untuk bucket B. Delapan masuk ke segmen pertama dan tiga ke segmen berikutnya</span>
  </span>
</p>
<p>DataCoord menetapkan ID unik untuk setiap segmen yang direncanakan. DataCoord tidak pernah membagi fragmen atau membaginya di antara segmen. Fragmen yang lebih besar dari target mendapatkan segmennya sendiri.</p>
<p>Dengan cara ini, jumlah data di setiap bucket menentukan bagaimana kami mengukur ukuran segmen, berapa pun jumlah tugas yang membaca file sumber.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Tanpa Sort dan Tulis Ulang Terpisah</h3><p>Fragmen-fragmen itu memiliki keuntungan lain. Mereka sudah diurutkan berdasarkan primary key, urutan yang dibutuhkan Milvus untuk pengindeksan dan pencarian.</p>
<p>Ini membawa kita kembali ke pertanyaan lain dari awal. <strong>Mengapa pekerjaan impor masih menampilkan <code translate="no">Importing</code> ketika jumlah baris yang diimpor cocok dengan totalnya?</strong></p>
<p>Di V2, kami menulis segmen yang tidak terurut. Setelah baris terakhir ditulis, kami masih harus membaca kembali setiap segmen, mengurutkannya berdasarkan primary key, dan menulisnya lagi ke object storage. Kami menyebut langkah ini <em>SortCompaction</em>.</p>
<p>Pengurutan itu sendiri hanya memakan waktu beberapa detik dalam pengujian kami. Sebagian besar waktu digunakan untuk memindahkan data. Dan semakin banyak segmen kecil yang kami hasilkan, semakin sering kami harus mengulangi proses itu.</p>
<p>Di V3, setiap tugas <strong>Import</strong> mendapatkan daftar fragmen yang sudah diurutkan dan menggabungkannya menjadi satu segmen menggunakan <em>k-way merge</em>.</p>
<p>Kami membandingkan baris berikutnya di setiap fragmen dan menulis baris dengan primary key terkecil. Ini memungkinkan kami menghasilkan segmen yang terurut tanpa memuat seluruh segmen ke dalam memori.</p>
<p>Secara default, kami menggabungkan hingga 128 fragmen sekaligus. Untuk kelompok yang lebih besar, kami menggabungkan secara bertahap dan menyimpan hasil antara di disk lokal. Kami membaca setiap fragmen dari object storage hanya sekali dan menghapus file sementara setelah selesai.</p>
<p>Kami juga menggunakan kembali penulis segmen standar untuk menetapkan timestamp, mengumpulkan statistik primary key, membangun Bloom filter, membagi nilai <code translate="no">TEXT</code> yang besar menjadi objek terpisah, dan mencatat frekuensi istilah untuk BM25.</p>
<p><strong>Sort dan tulis ulang terpisah sudah tidak ada.</strong> Sebuah pekerjaan masih dapat menampilkan <code translate="no">Importing</code> sambil menunggu indeks selesai dibangun.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Satu Pembacaan Penuh per File Parquet</h3><p>Merencanakan segmen setelah Reshard juga menghemat pekerjaan kami di awal impor.</p>
<p>Di V2, kami membaca setiap file sumber dua kali. Operan pertama menghitung baris dan byte di setiap bucket sehingga DataCoord dapat merencanakan segmen. Kami menyimpan statistik itu, membuang barisnya, dan membaca file lagi selama impor.</p>
<p>Di V3, kami mendapatkan distribusi data aktual dari manifest fragmen. Yang kami butuhkan selama <strong>PreImport</strong> hanyalah jumlah total baris untuk setiap file.</p>
<p>Untuk file Parquet dan NumPy, kami bisa mendapatkannya dari footer dan header file, masing-masing. File JSON dan CSV masih memerlukan pemindaian penuh untuk menghitung baris.</p>
<p><strong>Mengapa kita masih membutuhkan PreImport sama sekali?</strong></p><p>Milvus memberikan ID internal pada setiap baris. Dengan AutoID diaktifkan, Milvus juga menghasilkan kunci utama. Jika sebuah tugas gagal dan DataNode lain mencobanya kembali, keduanya perlu menetapkan ID yang sama pada baris yang sama.</p>
<p>Mengetahui jumlah baris memungkinkan kami memesan rentang ID yang tetap untuk setiap file sebelum Reshard dimulai. Kami mencatat rentang tersebut dalam write-ahead log (WAL) dan metadata tugas, sehingga setiap percobaan ulang menggunakan ID yang sama.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Lebih Sedikit Kegagalan untuk Impor Skala Besar</h3><p>Menghapus statistik per-bucket juga menyelesaikan masalah lain yang kami temui pada impor skala besar.</p>
<p>Di V2, DataCoord menyimpan statistik tersebut di etcd, penyimpan metadata untuk Milvus. Ukuran tabel statistik bertambah seiring dengan jumlah file sumber dikalikan dengan jumlah bucket. Dalam pengujian kami dengan 128 partisi, tabel tersebut melebihi batas 2 MB untuk satu permintaan etcd, dan impor gagal.</p>
<p>Itu berarti menambahkan partisi saja dapat menyebabkan impor gagal, bahkan jika dataset tetap persis sama.</p>
<p>V3 menghilangkan tabel tersebut. DataCoord hanya perlu melacak jumlah baris dan rentang ID setiap file, beserta pemetaan antara segmen dan fragmen. Ini menghilangkan salah satu penyebab kegagalan saat mengimpor data ke ratusan partisi.</p>
<p><strong>Tetapi apa yang terjadi jika sebuah node gagal selama penggabungan?</strong></p>
<p>Node lain dapat mencoba ulang penggabungan menggunakan rencana segmen yang sama. DataCoord mengabaikan hasil yang terlambat dari percobaan sebelumnya, mencegah pengiriman duplikat. Kesalahan input, seperti file yang tidak cocok dengan skema koleksi, tetap membuat seluruh tugas gagal. Milvus tidak akan melakukan commit impor parsial.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Anggaran Buffer Tetap saat Jumlah Partisi Bertambah</h3><p>Lebih banyak partisi juga berarti lebih banyak bucket yang harus di-buffer selama Reshard. Berapa banyak memori yang dibutuhkan?</p>
<p>Target bawaan kami untuk sebuah fragmen adalah 128 MB. Dengan dua shard dan 1.024 partisi, kami memiliki 2.048 bucket. Jika kami mem-buffer 128 MB untuk setiap bucket sekaligus, <strong>satu tugas akan membutuhkan memori 256 GB.</strong></p>
<p>Sebagai gantinya, kami memberikan anggaran memori tetap untuk setiap tugas Reshard guna mem-buffer baris. Selama data muat dan node memiliki cukup memori kosong, semuanya tetap berada di memori.</p>
<p>Saat tugas mencapai anggarannya, tugas tersebut melimpahkan buffer bucket terbesar ke disk lokal. Memilih bucket terbesar membebaskan ruang paling banyak sambil menjaga buffer yang lebih kecil tetap di memori.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>Dalam contoh ini, 24 bucket berbagi anggaran memori 2 GB. Buffer terbesar dilimpahkan ke disk lokal terlebih dahulu</span>
  </span>
</p>
<p>Setelah tugas selesai membaca file sumbernya, tugas tersebut membaca kembali baris yang dilimpahkan, mengurutkannya bersama dengan baris yang tersisa, lalu menulis fragmen. File sementara dihapus setelah digunakan dan dibersihkan saat restart.</p>
<p>DataNode juga memeriksa memori yang tersedia setelah setiap batch dan dapat melimpahkan lebih awal jika memori menipis.</p>
<p>Untuk mengontrol berapa banyak tugas yang berjalan bersamaan, DataCoord dan DataNode menggunakan perkiraan memori yang sama untuk setiap tugas. Saat sumber daya terbatas, tugas baru akan menunggu.</p>
<p><strong>Import V3 menukar memori dengan lebih sedikit permintaan I/O.</strong> Dalam benchmark kami pada DataNode dengan memori 32 GB, V3 mencapai puncak 26–30 GB per node, dibandingkan dengan 11–26 GB untuk V2. Karena anggaran buffer setiap tugas bersifat tetap, puncak tersebut tidak bertambah saat kami beralih dari 1 ke 1.024 partisi. Anda juga perlu menyediakan ruang disk lokal untuk baris yang dilimpahkan.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Benchmark Impor Massal di 10 Konfigurasi<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami menguji Import V2 dan V3 pada dataset dan cluster yang sama. Pada 10 konfigurasi, kami hanya memvariasikan jumlah shard dan partisi.</p>
<table>
<thead>
<tr><th>Pengaturan pengujian</th><th>Nilai</th></tr>
</thead>
<tbody>
<tr><td>Ukuran dataset</td><td>Sekitar 111 GB</td></tr>
<tr><td>Jumlah baris</td><td>Sekitar 38 juta</td></tr>
<tr><td>File sumber</td><td>1.100 file Parquet, dikirimkan sebagai 11 tugas impor</td></tr>
<tr><td>Skema</td><td>13 bidang, termasuk bidang <code translate="no">FLOAT16_VECTOR</code> 512 dimensi dengan indeks <code translate="no">FLAT</code></td></tr>
<tr><td>DataNodes</td><td>10, masing-masing dengan 8 inti CPU dan memori 32 GB</td></tr>
<tr><td>Shards</td><td>1 atau 2</td></tr>
<tr><td>Partisi</td><td>1 hingga 1.024, menggunakan kunci partisi</td></tr>
<tr><td>Ukuran segmen target</td><td>1 GB</td></tr>
<tr><td>Waktu impor</td><td>Ujung ke ujung, dari pengiriman hingga <code translate="no">Completed</code>, termasuk pembuatan indeks</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">Waktu Impor 79% Lebih Singkat pada 64 Partisi</h3><p>Dengan dua shard dan 64 partisi, Import V3 memangkas waktu impor sebesar 79%, dari sekitar 84 menit menjadi sekitar 18 menit.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partisi</th><th>Import V2</th><th>Import V3</th><th>Waktu yang dihemat</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 dtk</td><td>643 dtk</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5.058 dtk</td><td>1.069 dtk</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>Gagal</td><td>1.075 dtk</td><td>—</td></tr>
<tr><td>2 × 1.024</td><td>Gagal</td><td>1.036 dtk</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Waktu impor di semua 10 konfigurasi. Batang bergaris adalah perkiraan untuk dua impor V2 yang gagal</span>
  </span>
</p>
<p>Di semua 10 konfigurasi, Import V3 menyelesaikan setiap impor dalam waktu sekitar 10–18 menit, bahkan ketika jumlah partisi meningkat dari 1 menjadi 1.024. Pada delapan konfigurasi yang diselesaikan V2, V3 memangkas waktu impor sebesar 14% hingga 79%. Pada 128 dan 1.024 partisi, V2 gagal menyelesaikan impor. V3 menyelesaikan kedua impor dalam waktu kurang dari 18 menit.</p>
<p>Pengujian 64 partisi juga menunjukkan betapa terfragmentasinya data tersebut. Di V2, 1.100 file dipecah menjadi lebih dari belasan tugas impor, dan setiap tugas menulis ke semua 128 bucket. Mengingat distribusi data dan ukuran segmen target kami sebesar 1 GB, setiap bucket hanya membutuhkan satu atau dua segmen, total sekitar 200. V3 menulis 256, dua per bucket. V2 menghasilkan sekitar 2.000, dengan rata-rata hanya 64 MB per segmen.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">Permintaan Penyimpanan Objek 98% Lebih Sedikit</h3><p>Meskipun ada perbedaan waktu impor, kedua versi mentransfer jumlah data yang hampir sama. Masing-masing membaca sekitar 130 GB dan menulis sekitar 215 GB.</p>
<p>Perbedaannya adalah jumlah permintaan yang diperlukan. Dengan dua shard dan 64 partisi, totalnya turun dari <strong>sekitar 2,17 juta permintaan menjadi 43.000</strong>, berkurang sekitar 98%. V2 menulis datanya dalam batch kecil di 2.000 segmen, lalu membaca kembali dan menulis ulang setiap segmen selama SortCompaction. V3 menulis fragmen hingga 128 MB dan membaca masing-masing hanya sekali, selama penggabungan.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partisi</th><th>Jenis permintaan</th><th>Import V2</th><th>Import V3</th><th>Pengurangan</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Baca</td><td>115.000</td><td>18.000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>Tulis</td><td>77.000</td><td>23.000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>Baca</td><td>1.300.000</td><td>21.000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>Tulis</td><td>870.000</td><td>22.000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>Permintaan baca S3 (kiri) dan permintaan tulis (kanan). Batang bergaris menunjukkan perkiraan untuk dua impor V2 yang gagal</span>
  </span>
</p>
<p>Dalam pengujian dua shard kami, saat jumlah partisi dinaikkan dari 4 menjadi 64, permintaan baca V3 naik dari 17.000 menjadi 21.000, sementara permintaan tulis tetap stabil di sekitar 22.000.</p>
<p>Pada 1.024 partisi, V3 membuat lebih banyak permintaan baca dan tulis daripada di 64: sekitar 104.000 pembacaan dan 59.000 penulisan. Segmen tidak dapat mencakup beberapa bucket, jadi 2.048 bucket berarti setidaknya 2.048 segmen, sebagian besar jauh di bawah 1 GB. Meski begitu, kedua impor selesai dalam waktu yang hampir sama.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Mengaktifkan dan Memverifikasi Import V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Mulai dari <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>, Import V3 diaktifkan secara otomatis setelah klaster Anda memenuhi persyaratan versi. Anda dapat terus menggunakan file dan panggilan API yang sama.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Meningkatkan ke Import V3</h3><p><strong>Sebelum meningkatkan, periksa memori yang tersedia dan ruang disk lokal di setiap DataNode.</strong> Pengaturan bawaan seharusnya berfungsi untuk sebagian besar deployment.</p>
<ul>
<li><p><strong>Memori.</strong> Dengan <code translate="no">reshardResidentBucketCap</code> diatur ke 16 dan <code translate="no">fragmentSizeInMB</code> diatur ke 128, setiap tugas Reshard memiliki anggaran buffer sebesar 2 GB (16 × 128 MB). Termasuk buffer tulis dan ruang cadangan, kami memperkirakan <strong>5–6 GB memori per tugas</strong>.</p></li>
<li><p><strong>Disk lokal.</strong> Dalam pengujian terpisah, kami mengimpor 40 GB data di 128 bucket pada node dengan memori 8 GB dan 16 GB. Tugas-tugas tersebut selesai dengan sukses, menulis sekitar 40–55 GB data sementara ke disk. Periksa penggunaan disk dengan workload Anda sendiri sebelum menentukan ukuran volume.</p></li>
</ul><p><strong>Untuk peningkatan standar, biarkan <code translate="no">dataCoord.import.enableImportV3</code> disetel ke <code translate="no">auto</code>.</strong> Setelah semua DataNode, StreamingNode, dan DataCoord yang online telah menjalankan Milvus 3.0.7 atau lebih baru selama satu menit, impor file baru menggunakan V3. Pekerjaan yang sudah berlangsung tetap menggunakan versi aslinya.</p>
<blockquote>
<p><strong>Penting.</strong> Aktivasi bersifat satu arah. Setelah Import V3 aktif, Anda tidak dapat kembali ke V2 atau menurunkan versi ke versi yang tidak kompatibel. Jika Anda perlu tetap menggunakan V2 untuk saat ini, setel <code translate="no">dataCoord.import.enableImportV3</code> ke <code translate="no">false</code> sebelum V3 aktif.</p>
</blockquote>
<p>Jika impor massal adalah bagian dari alur kerja produksi Anda, periksa kompatibilitas versi dan jalankan impor representatif pada klaster uji sebelum meningkatkan versi.</p>
<p>Pengaturan berikut memaksa V3 aktif dan melewati pemeriksaan versi. Gunakan hanya setelah memastikan bahwa setiap DataNode, StreamingNode, dan DataCoord mendukung V3.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Menjalankan dan Memverifikasi Impor</h3><p><strong>Jika Anda sudah menggunakan impor massal</strong>, jalankan skrip yang ada terhadap koleksi uji. Pertahankan file, jumlah shard, jumlah partisi, dan pengaturan indeks tetap sama sehingga Anda dapat membandingkan waktu impor sebelum dan sesudah peningkatan.</p>
<p><strong>Jika Anda baru mengenal impor massal</strong>, buat koleksi, <a href="https://milvus.io/docs/prepare-source-data.md">siapkan data Anda</a> agar sesuai dengan skemanya, dan unggah file ke penyimpanan objek. Lalu <a href="https://milvus.io/docs/import-data.md">kirimkan pekerjaan impor</a>.</p>
<p>Bagaimanapun, simpan ID pekerjaan dan gunakan untuk memeriksa dua hal.</p>
<ol>
<li><p><strong>Versi mana yang berjalan?</strong> Dalam log DataCoord, cari ID pekerjaan Anda di samping <code translate="no">import v3 planning packed segment plans</code>. Di Milvus 3.0.7 dan 3.0.8, <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">pesan INFO</a> ini mengonfirmasi bahwa pekerjaan tersebut mencapai perencanaan V3. API progres itu sendiri tidak melaporkan versi impor.</p></li>
<li><p><strong>Apakah impor berhasil?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Periksa progres impor</a> dan tunggu hingga <code translate="no">Completed</code>. Verifikasi jumlah baris dan bandingkan waktu yang berlalu dengan proses sebelumnya. Jika pekerjaan mengembalikan <code translate="no">Failed</code>, periksa kolom <code translate="no">reason</code>.</p></li>
</ol>
<p>Jika impor Anda melambat atau mulai gagal saat Anda menambahkan lebih banyak partisi, tingkatkan klaster uji ke Milvus 3.0.7 atau lebih baru dan jalankan ulang salah satunya. Kami ingin mendengar bagaimana hasilnya untuk Anda. Bagikan angka sebelum-dan-sesudah Anda dengan <a href="https://milvus.io/community">komunitas Milvus</a>.</p>
