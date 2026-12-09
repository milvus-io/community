---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Bagaimana Woodpecker Menjaga Penulisan WAL Tetap Cepat dan Retensi Hemat Biaya
  di Milvus 3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Jelajahi bagaimana mode Layanan Woodpecker di Milvus 3.0 memisahkan penulisan
  WAL yang cepat dari retensi log dengan replikasi langsung, pembacaan lokal,
  dan penyimpanan objek.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>Write-ahead logging (WAL) selalu menjadi tindakan penyeimbang antara tiga tujuan: ketahanan, latensi, dan biaya.</p>
<p>Sistem log terdistribusi tradisional seperti Kafka, Pulsar, dan BookKeeper telah menjadi komponen fundamental untuk basis data dan platform streaming. Mereka menyediakan replikasi yang andal dan persistensi yang dapat diskalakan, tetapi banyak dari sistem ini dirancang berdasarkan asumsi dari era pusat data. Meskipun mereka telah berevolusi untuk mendukung penerapan cloud, lalu lintas replikasi, retensi lokal, dan pemulihan tetap menjadi faktor biaya yang signifikan.</p>
<p>Lingkungan cloud memperkenalkan serangkaian kendala yang berbeda. Basis data yang berjalan di berbagai zona ketersediaan perlu mempertimbangkan lebih dari sekadar kebenaran replikasi. Lalu lintas jaringan lintas-AZ secara langsung memengaruhi biaya operasional. Kapasitas SSD lokal mahal dibandingkan dengan penyimpanan objek. Pemulihan dan penskalaan perlu bekerja secara efisien di lingkungan tempat node dapat diganti secara dinamis.</p>
<p>Masalah ini mendorong kami untuk membangun <strong>Woodpecker</strong>, layanan WAL asli Milvus yang dirancang untuk penerapan cloud. Dari RocksMQ dalam penerapan mandiri hingga Kafka dan Pulsar dalam kluster terdistribusi, Milvus terus mengembangkan arsitektur WAL-nya. Woodpecker mengambil pelajaran dari sistem log terdistribusi seperti BookKeeper, tetapi mendesain ulang jalur data di sekitar penyimpanan cloud dan jaringan.</p>
<p>Milvus mendukung dua mode Woodpecker:</p>
<ul>
<li><strong>Mode tertanam (tersedia di Milvus 2.6+):</strong> dioptimalkan untuk overhead infrastruktur minimal.</li>
<li><strong>Mode layanan (tersedia di Milvus 3.0+):</strong> dirancang untuk memberikan latensi rendah sambil menjaga biaya infrastruktur tetap rendah.</li>
</ul>
<p>Artikel ini dimulai dengan jalur penulisan tertanam, kemudian mengkaji bagaimana Mode Layanan mengurangi latensi penulisan serta mengendalikan biaya penyimpanan dan jaringan lintas-AZ.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">Mode tertanam menulis langsung ke penyimpanan objek<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jalur tertanam sengaja dibuat kecil. Klien Woodpecker di dalam Milvus mengumpulkan penulisan di memori dan membuang kumpulan data (batch) ke penyimpanan objek. Etcd menyimpan metadata log. Tidak ada server log khusus yang berada di antara klien dan penyimpanan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Gambar 1. Mode tertanam menyangga penulisan di dalam Milvus dan mengirim kumpulan data (batch) langsung ke penyimpanan objek.</em></p>
<p>Untuk beban kerja yang lebih mengutamakan throughput daripada latensi penulisan individual, ini adalah pengaturan yang ekonomis. Ini menghilangkan biaya komputasi dan operasional dari kluster perpesanan terpisah. WAL tetap mengonsumsi memori serta menimbulkan biaya penyimpanan dan permintaan, tetapi infrastruktur tambahan yang perlu dijalankan sangat sedikit.</p>
<p>Jendela batching menentukan batasnya. Suatu penulisan tidak dapat selesai sampai kumpulan datanya mencapai penyimpanan objek. Mengurangi waktu tunggu tersebut memerlukan tempat yang berbeda untuk mengakui penulisan, dan itulah yang disediakan oleh Mode Layanan Woodpecker.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">Mode layanan menyelesaikan penulisan pada LogStore yang direplikasi<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Mode layanan menempatkan replika LogStore di antara klien Woodpecker dan penyimpanan objek. Klien menulis ke replika, menunggu kuorum, dan dapat menyelesaikan penambahan (append) sebelum log diunggah ke penyimpanan objek. Ini menjaga unggahan penyimpanan objek keluar dari jalur pengakuan penulisan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Gambar 2. Replika LogStore mengakui penulisan baru; segmen yang digulirkan diunggah ke penyimpanan objek bersama.</em></p>
<p>Menambahkan replika menciptakan biayanya sendiri. Woodpecker membatasi biaya ini dengan membiarkan klien mengoordinasikan replikasi secara langsung, memilih replika terdekat untuk pembacaan, dan memindahkan segmen yang selesai dari disk lokal dengan segera.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">Klien mengoordinasikan replikasi dalam satu perjalanan pulang-pergi<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Dalam jalur penulisan yang diperantarai broker, klien pertama-tama mengirim payload ke broker atau pemimpin (leader). Node tersebut meneruskan payload ke replika dan menunggu pengakuan yang diperlukan. Hop awal terjadi sebelum pekerjaan replikasi dan dapat melintasi batas zona ketersediaan tersendiri.</p>
<p>Woodpecker menggunakan replikasi yang digerakkan klien. Kliennya mengirim payload langsung ke replika secara paralel dan mengumpulkan pengakuan mereka. Replikasi kuorum membutuhkan satu perjalanan pulang-pergi jaringan (RTT), menghindari langkah penerusan ekstra melalui broker atau pemimpin.</p>
<p>Dengan tiga replika di tiga zona ketersediaan (AZ), dan klien di salah satu zona tersebut, dua salinan payload melintasi batas AZ. Jalur yang diperantarai broker dapat menimbulkan transfer replikasi yang sama ditambah transfer awal klien-ke-broker. Replikasi langsung menghilangkan hop tambahan tersebut tanpa mengurangi jumlah replika.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">Pembaca memilih replika terdekat dan mengaksesnya secara langsung<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Setelah log memiliki replika di seluruh AZ, pembaca sering kali memiliki data yang dibutuhkannya di dekatnya. Mengirim permintaan melalui broker jarak jauh menambah hop jaringan dan berpotensi menimbulkan biaya lintas-AZ, bahkan ketika replika lokal dapat melayaninya.</p>
<p>Klien Woodpecker menggunakan informasi topologi untuk memilih replika terdekat yang tersedia dan membacanya secara langsung. Ketika replika yang memenuhi syarat tersedia di AZ pembaca, pembacaan tetap berada di lokal. Klien dapat beralih ke replika jarak jauh ketika replika lokal tidak dapat melayani permintaan.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">Pengguliran segmen menjaga riwayat yang dipertahankan tetap di luar disk lokal<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Replika LogStore menyediakan tempat yang cepat untuk menerima penulisan. Menyimpan data log selama berjam-jam atau berhari-hari di sana akan menghidupkan kembali biaya penyimpanan yang seharusnya dihindari oleh penyimpanan objek.</p>
<p>Woodpecker membagi aliran log menjadi segmen-segmen dan melacak siklus hidup setiap segmen, termasuk apakah datanya disimpan secara lokal atau di penyimpanan objek. Ketika sebuah segmen digulirkan, Anda dapat mengunggah segmen yang telah selesai secara utuh. Statusnya mengidentifikasi di mana data berada, sehingga memindahkannya ke penyimpanan objek adalah bagian dari siklus hidup normal log.</p>
<p>Ini berbeda dengan menambahkan tier jarak jauh di bawah log yang terutama dikelola di disk lokal. Desain ini harus memelihara pemetaan dan metadata antara dua penyimpanan tersebut. Woodpecker mengelola penempatan pada tingkat segmen dan mengunggah segmen yang digulirkan dengan segera, sehingga disk lokal hanya menyimpan penulisan terkini dan segmen yang unggahannya belum selesai.</p>
<p>Jendela retensi tetap penting bahkan pada throughput tinggi. Pada 1 GB/s, menunda unggahan hanya satu jam menyisakan 3,6 TB data logis di disk lokal sebelum replikasi, menggunakan satuan desimal. Menggulirkan segmen secara berkelanjutan memungkinkan unggahan mengimbangi ingest. Throughput unggahan tetap penting: jika unggahan tertinggal, segmen yang tertunda akan terus menempati ruang lokal.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Node yang gagal tidak memerlukan penyalinan seluruh riwayat lognya<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Ketika sebuah node memiliki log retensi yang besar, menggantinya dapat memerlukan penyalinan riwayat tersebut dari node yang masih hidup. Pekerjaan ini bersaing untuk bandwidth disk dan jaringan mereka serta dapat menimbulkan biaya lintas-AZ. Mengganti banyak node sekaligus menciptakan operasi penyalinan yang jauh lebih besar, yang sangat berisiko ketika instans spot dapat ditarik kembali.</p>
<p>Woodpecker menyimpan segmen yang dipertahankan di penyimpanan objek bersama. Saat failover, replika yang masih hidup dapat mengunggah data log yang belum selesai sehingga pemulihan replika dapat berlanjut tanpa menunggu menyalin seluruh riwayat log sebuah node ke penggantinya.</p>
<p>Oleh karena itu, penyimpanan yang dipertahankan dapat diskalakan melalui penyimpanan objek, dan pemulihan menghindari kemacetan bandwidth akibat membangun ulang riwayat lengkap melalui penyalinan node-ke-node. Penggantian node dalam jumlah besar juga menghindari lonjakan disk dan jaringan yang disebabkan oleh penyalinan ulang riwayat tersebut. Replika lokal tetap bertanggung jawab atas penulisan terkini; disk mereka tidak harus menampung seluruh periode retensi.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Penulisan milidetik dengan biaya jaringan dan retensi yang lebih rendah<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dalam penerapan tiga replika yang representatif di seluruh AZ, Mode Layanan menjaga latensi penulisan dalam kisaran milidetik pada perangkat keras yang setara, sebanding dalam urutan besarnya dengan WAL tradisional dengan tiga replika disk lokal. Penghematan berasal dari byte yang tidak lagi memerlukan hop jaringan tambahan atau penyimpanan jangka panjang di disk yang direplikasi.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">Lalu lintas lintas-AZ<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Ambil contoh penerapan tiga-AZ dengan satu replika per AZ dan klien di salah satu zona tersebut. Jika broker atau pemimpin memiliki peluang yang sama untuk berada di AZ mana pun, hop penulisan awal melintasi batas AZ dengan probabilitas 2/3. Replikasi kemudian menambahkan dua salinan payload lintas-AZ. Untuk pembacaan, perbandingan mengasumsikan pemilihan replika tanpa preferensi terhadap AZ pembaca.</p>
<table>
<thead>
<tr><th><strong>Jalur</strong></th><th><strong>Baseline yang diperantarai broker</strong></th><th><strong>Mode Layanan Woodpecker</strong></th></tr>
</thead>
<tbody>
<tr><td>Penulisan</td><td>Rata-rata 2 + 2/3 salinan payload lintas-AZ</td><td>2 salinan payload lintas-AZ</td></tr>
<tr><td>Pembacaan</td><td>Rata-rata 2/3 pembacaan melintasi AZ</td><td>Pembacaan lokal ketika replika yang memenuhi syarat di AZ yang sama tersedia</td></tr>
</tbody>
</table>
<p>Jalur penulisan menghemat ekspektasi 2/3 dari satu transfer payload, atau 25% dari lalu lintas payload lintas-AZ baseline. Pada jalur pembacaan, lokalitas menghindari transfer yang akan ditimbulkan oleh pembacaan jarak jauh baseline.</p>
<p>Pada 20 MB/s yang stabil, bulan 30 hari mengandung 51.840 GB penulisan (satuan desimal). Dengan asumsi biaya transfer $0,01/GB di setiap ujung transfer lintas-AZ, penghematan jalur penulisan adalah:</p>
<p>51.840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>$691,20 per bulan</p>
<p>Jika pembacaan juga mempertahankan 20 MB/s dan semuanya dapat menggunakan replika lokal, perhitungan yang sama menghasilkan tambahan $691,20 per bulan dalam lalu lintas pembacaan yang dihindari. Angka-angka ini menggambarkan topologi dan asumsi perutean yang ditentukan; penempatan replika dan kebijakan perutean lainnya akan mengubah perbandingan ini.</p>
<h3 id="Retained-storage" class="common-anchor-header">Penyimpanan yang dipertahankan<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>20 MB/s yang stabil menghasilkan 5.184 GB data log logis selama 72 jam. Menyimpan volume tersebut di tiga replika gp3 memerlukan 15.552 GB kapasitas yang disediakan. Menyimpan riwayat yang sama di S3 Standard ditagih sebagai satu salinan logis. Menggunakan tarif ilustratif <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0,023/GB-bulan untuk S3 Standard menghasilkan:</p>
<table>
<thead>
<tr><th><strong>Pendekatan penyimpanan</strong></th><th><strong>Volume penyimpanan yang dipertahankan</strong></th><th><strong>Biaya kapasitas bulanan</strong></th></tr>
</thead>
<tbody>
<tr><td>Tiga replika gp3</td><td>15.552 GB</td><td>$1.866,24</td></tr>
<tr><td>Satu salinan logis di S3 Standard</td><td>5.184 GB</td><td>$119,23</td></tr>
</tbody>
</table>
<p>Dengan tarif tersebut, selisih biaya kapasitas sekitar $1.747 per bulan, dengan tiga replika gp3 yang biayanya sekitar 15,7 kali lebih mahal per GB logis. Tarif tersebut bersifat ilustratif, bukan kutipan AWS terkini; harga aktual bergantung pada wilayah dan tanggal.</p><p>Volume yang disimpan bergantung pada ingest, pengaturan retensi, dan progres konsumen. Mode Layanan juga membutuhkan komputasi LogStore, kapasitas lokal untuk data terbaru dan unggahan yang tertunda, serta permintaan penyimpanan objek. Tabel tersebut mengisolasi biaya menyimpan riwayat yang sama pada dua media penyimpanan.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Terapkan Mode Layanan dengan bagan Helm Milvus<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Mode Layanan berjalan sebagai pod-pod khusus dalam penerapan Milvus terdistribusi dan dapat diskalakan secara independen dari komponen Milvus lainnya. Dengan repositori Helm Milvus yang dikonfigurasi, perintah berikut mengaktifkannya:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> mengalihkan Milvus dari jalur tertanam, dan <code translate="no">woodpecker.enabled=true</code> memberi tahu bagan untuk menerapkan layanan khusus. Pasangan image di atas mengikuti rekomendasi dalam <a href="https://milvus.io/docs/woodpecker.md">panduan penerapan Woodpecker</a>.</p>
<p>Bagan ini menerapkan layanan WAL di samping Milvus, menghilangkan kebutuhan untuk menginstal dan memelihara klaster Kafka atau Pulsar terpisah. Kapasitas LogStore kemudian dapat disesuaikan dengan beban kerja penulisan secara independen dari komponen Milvus lainnya.</p>
<custom-h1>Coba Woodpecker pada beban kerja penulisan Anda</custom-h1><p>Dua mode Woodpecker menempatkan pengakuan penulisan di tempat yang berbeda. Mode Tertanam menunggu hingga satu batch mencapai penyimpanan objek dan menjaga infrastruktur WAL khusus seminimal mungkin. Mode Layanan mengonfirmasi penulisan melalui replika, lalu menggunakan penyimpanan objek untuk retensi dan pemulihan. Replikasi langsung dan pembacaan lokal menjaga layanan tambahan agar tidak menimbulkan lompatan jaringan yang tidak perlu.</p>
<p>Jika beban kerja Anda membutuhkan latensi penulisan rendah di berbagai AZ, coba Mode Layanan Woodpecker di Milvus 3.0. <a href="https://milvus.io/docs/woodpecker.md">Dokumentasi Woodpecker</a> mencakup penerapan dan penyetelan, dan <a href="https://milvus.io/docs/release_notes.md">catatan rilis Milvus 3.0</a> mencakup rilis yang lebih luas. Untuk mendiskusikan tingkat ingest, kebutuhan latensi, atau topologi penerapan Anda dengan tim, bergabunglah dengan <a href="https://discord.com/invite/8uyFbECzPX">komunitas Discord Milvus</a>.</p>
<custom-h1></custom-h1>
