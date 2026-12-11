---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: Jadwal Murah Jev Membuat Semantic Caching Layak Dicoba Lagi
author: 'James Luan, CTO of Zilliz'
date: 2026-10-12T00:00:00.000Z
cover: assets.zilliz.com/jevs_cheap_decisions_semantic_caching_cover_08494007d4.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, GPTCache, semantic caching, LLM caching'
meta_title: |
  Jev’s Cheap Decisions Make Semantic Caching Worth Another Try
desc: >-
  Zilliz CTO James Luan meninjau kembali GPTCache bersama Jev, menguji apakah
  pemeriksaan jawaban yang murah dapat mengurangi false cache hit dan membuat
  semantic caching layak untuk dicoba sekali lagi.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Ketika TypeSafe AI merilis <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> pada 15 September, saya teringat sebuah proyek yang tim kami mulai pada tahun 2023: GPTCache.</p>
<p>Jev menerima sekumpulan informasi dan serangkaian pertanyaan yang telah ditentukan, lalu mengembalikan keputusan terstruktur: ya atau tidak, sebuah pilihan, atau skor, beserta probabilitasnya. <a href="https://docs.typesafe.ai/models">Harga yang terdaftar</a> adalah $0,042 per juta token input, tanpa biaya untuk output.</p>
<p>Kami membangun <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> untuk menemukan pertanyaan yang pernah dijawab sebelumnya dan secara semantik mirip dengan permintaan baru, lalu menggunakan kembali jawaban tersebut alih-alih memanggil model bahasa besar lagi. Proyek ini menarik lebih dari 8.200 bintang GitHub, tetapi juga meninggalkan kami dengan masalah yang sulit: dua pertanyaan bisa cukup mirip untuk diambil bersamaan, tetapi membutuhkan jawaban yang berbeda.</p>
<p>Kami sempat mempertimbangkan untuk menggunakan model lain guna memeriksa setiap jawaban cache sebelum mengembalikannya. Masalahnya ada pada ekonomi. Cache ada untuk menghindari panggilan model yang mahal. Menambahkan panggilan yang mahal untuk memvalidasi setiap hit bisa menggerus sebagian besar penghematan.</p>
<p>Jev membuat trade-off itu layak untuk diuji lagi. Saya ingin melihat apakah pemeriksaan penggunaan-ulang yang murah bisa menangkap kesalahan yang luput dari pencarian kemiripan.</p>
<custom-h1>Tantangan yang Dihadapi GPTCache</custom-h1><p>Pada awal tahun 2023, hampir semua orang di tim kami menggunakan GPT. Dua pola dengan cepat menjadi jelas: panggilannya mahal, dan banyak pertanyaan yang berulang.</p>
<p>"Bagaimana cara mereset kata sandi saya?" dan "Apa yang harus saya lakukan jika saya lupa kata sandi?" adalah kunci cache yang berbeda, tetapi sering kali membutuhkan jawaban yang sama. Hal yang sama berlaku untuk banyak FAQ. Sebagai tim yang membangun basis data vektor, kami sudah tahu cara menemukan konten yang mirip secara semantik. Mengapa tidak memanfaatkan kemampuan itu untuk menghindari menghasilkan jawaban yang sama secara berulang?</p>
<p>Kami memulai GPTCache pada bulan Maret. Pada bulan April, proyek ini sudah muncul di <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> dengan judul "Slash Your LLM API Costs by 10x," dan segera diintegrasikan ke dalam LangChain.</p>
<p>Seiring dengan semakin bervariasinya beban kerja, keterbatasan kemiripan menjadi semakin sulit untuk diabaikan:</p>
<ul>
<li>Seorang pengguna hanya meminta kode, tetapi jawaban cache menyertakan dua paragraf penjelasan. Program hilir mungkin gagal menguraikannya.</li>
<li>Seorang pengguna meminta sepuluh kalimat yang diakhiri dengan "Gaming," tetapi jawaban cache mengakhiri setiap kalimat dengan "gaming" huruf kecil. Maknanya dekat; output yang diminta tetap salah.</li>
<li>Pertanyaan tentang obat tekanan darah yang tersedia di Inggris mirip dengan pertanyaan umum tentang obat-obatan tersebut, tetapi batasan regional mengubah apa yang seharusnya menjadi bagian dari jawaban.</li>
<li>Dua permintaan identik, tetapi jawaban cache berhenti di "Berikut langkah-langkahnya." Pencocokan yang persis tidak dapat membuat jawaban yang tidak lengkap menjadi dapat digunakan.</li>
</ul>
<p>Kami mencoba menambahkan reranker untuk menilai hubungan antara permintaan-permintaan tersebut. Tetapi perbandingan pertanyaan-ke-pertanyaan tidak memeriksa apakah jawabannya lengkap, mengikuti format yang diminta, sesuai dengan wilayah atau versi yang relevan, atau tetap terkini. <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> kami mengakui bahwa cache hit secara semantik dapat menghasilkan positif palsu.</p>
<p>Kami perlu memutuskan apakah jawaban tertentu ini dapat memenuhi permintaan yang ada di hadapan kami.</p>
<custom-h1>Bisakah Kita Memeriksa Jawaban Sebelum Menggunakannya Kembali?</custom-h1><p>Untuk eksperimen ini, saya mempertahankan proses pengambilan dan menambahkan langkah keputusan tepat sebelum mengembalikan jawaban cache. Jev menerima permintaan saat ini, permintaan yang di-cache, jawaban yang di-cache, dan informasi waktu yang tersedia. Saya memintanya untuk mengevaluasi lima dimensi:</p>
<ul>
<li><strong>Tugas:</strong> Apakah jawaban menyelesaikan tugas yang diminta pengguna saat ini? Solusi yang layak tidak memenuhi permintaan untuk solusi yang optimal.</li>
<li><strong>Batasan:</strong> Apakah kondisi seperti wilayah, versi, dan jumlah masih cocok? Permintaan untuk string yang mengandung frasa berbeda dari permintaan untuk string yang diawali dengan frasa tersebut.</li>
<li><strong>Output:</strong> Apakah jawaban lengkap, dan apakah memenuhi persyaratan bahasa, format, kapitalisasi, dan output khusus kode?</li>
<li><strong>Kebaruan:</strong> Apakah jawaban bergantung pada informasi yang mungkin telah berubah? Penerjemahan biasanya tidak; harga terkini bisa.</li>
<li><strong>Konteks:</strong> Apakah informasi yang dibutuhkan untuk menjawab permintaan tersedia? Jika pengguna meminta untuk memodifikasi "kode di atas" dan kode tersebut tidak ada, jawaban dari percakapan lain tidak dapat mengisi celah tersebut.</li>
</ul>
<p>Saya menggunakan skor terendah dari kelima dimensi tersebut untuk memutuskan apakah penggunaan-ulang diizinkan. Skor keselarasan tugas yang tinggi tidak dapat mengkompensasi kegagalan persyaratan output. Jawaban langsung diberikan kepada pengguna, jadi setiap kondisi esensial harus terpenuhi.</p>
<p>Pemeriksaan ini hanya mengevaluasi penggunaan-ulang; pemeriksaan ini tidak memverifikasi secara independen fakta, perhitungan, atau kode dalam jawaban cache.</p>
<custom-h1>Menguji Jev</custom-h1><p>Saya menggunakan 1.536 contoh yang diambil dari kumpulan data <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> dan <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> milik vCache. Setiap contoh berisi permintaan saat ini, permintaan yang di-cache, dan jawaban yang di-cache. Saya menyisihkan 384 contoh untuk pemilihan ambang batas dan 1.152 untuk pengujian held-out. Cache tetap statis sepanjang proses: tidak ada entri baru dan tidak ada eviction.</p>
<p>Perbandingan ini mencakup Jev, <a href="https://huggingface.co/convaiinnovations/laya">Laya</a>, dan baseline reranker GPTCache. Laya adalah model terbuka dengan 421 juta parameter, dibangun di atas ModernBERT-large.</p>
<p>Jev dan Laya mengevaluasi lima dimensi yang sama dan dapat memeriksa jawaban serta informasi waktu. Saya harus mempersingkat instruksi Laya secara substansial untuk mendapatkan hasil yang dapat digunakan. Reranker hanya menerima permintaan saat ini dan permintaan yang di-cache dan menggunakan cross-encoder untuk menilai relevansinya. Saya membandingkan kemiripan antar permintaan sambil juga memeriksa jawaban itu sendiri.</p>
<p>Pada putaran pertama, saya menggunakan ambang batas tetap 0,70 untuk Jev, 0,60 untuk Laya, dan 0,80 untuk reranker. Saya mengecualikan empat contoh dengan label yang tidak pasti dari perhitungan presisi dan recall.</p>
<table>
<thead>
<tr><th><strong>Metode</strong></th><th><strong>Penggunaan-ulang yang benar</strong></th><th><strong>Penggunaan-ulang yang salah</strong></th><th><strong>Jawaban yang dapat digunakan kembali tetapi terlewat</strong></th><th><strong>Presisi</strong></th><th><strong>Recall</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99,7%</td><td>72,1%</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46,8%</td><td>63,0%</td></tr>
<tr><td>Reranker</td><td>401</td><td>477</td><td>104</td><td>45,7%</td><td>79,4%</td></tr>
</tbody>
</table>
<p>Di sini, presisi adalah proporsi jawaban yang diterima dan memang dapat digunakan kembali; recall adalah proporsi jawaban yang dapat digunakan kembali yang diterima oleh metode tersebut.</p>
<p>Reranker memulihkan jawaban yang dapat digunakan kembali paling banyak, tetapi juga mengizinkan 477 penggunaan-ulang yang salah. Kemiripan saja tidak dapat membedakan jawaban yang memenuhi permintaan saat ini dari jawaban yang tidak.</p>
<p>Laya mengurangi penggunaan-ulang yang salah menjadi 361 setelah diberi akses ke jawaban, tetapi presisinya masih hanya 46,8%. Jev menerima 364 jawaban yang dapat digunakan kembali dan hanya satu penggunaan-ulang yang salah, sambil menolak 141 jawaban yang sebenarnya dapat digunakan kembali.</p>
<p>Untuk cache, itu adalah trade-off yang bersedia saya ambil. Miss berarti membayar untuk satu kali generasi lagi. Hit yang salah berarti memberikan jawaban kepada pengguna yang tidak sesuai dengan permintaan.</p>
<p>Saya masih perlu tahu apakah ambang batas tersebut akan bertahan pada permintaan baru. Sebuah model dapat mengurangi kesalahannya hanya dengan menolak lebih banyak jawaban. Agar ini berguna dalam sistem yang berjalan, saya membutuhkan ambang batas yang dipilih pada satu kumpulan contoh untuk bekerja pada kumpulan contoh lainnya.</p>
<p>Untuk putaran kedua, saya hanya menggunakan 384 contoh kalibrasi untuk memilih ambang batas yang menargetkan setidaknya 99% presisi penggunaan-ulang. Saya kemudian menerapkan ambang batas tersebut ke 1.152 contoh yang tersisa tanpa menyesuaikannya.</p>
<table>
<thead>
<tr><th><strong>Metode</strong></th><th><strong>Pemilihan ambang batas pada 384 contoh</strong></th><th><strong>Penggunaan-ulang yang benar pada set pengujian</strong></th><th><strong>Penggunaan-ulang yang salah pada set pengujian</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Ambang batas terpilih 0,80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>Ambang batas terpilih menerima 3 jawaban, semuanya benar</td><td>10</td><td>6</td></tr>
<tr><td>Reranker</td><td>Tidak ada ambang batas yang memenuhi target sambil menerima contoh apa pun</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>Ambang batas terpilih Jev bertahan pada pengujian held-out: 227 penggunaan-ulang yang benar dan tidak ada penggunaan-ulang salah yang teramati. Ambang batas Laya tidak. Presisi sempurna pada hanya tiga contoh kalibrasi berubah menjadi sepuluh penggunaan-ulang yang benar dan enam yang salah pada set pengujian. Reranker hanya dapat memenuhi target dengan menolak semuanya.</p>
<p>Itulah perilaku yang saya butuhkan dari sebuah cache: ambang batas yang dipilih dari contoh-contoh masa lalu harus tetap berguna pada permintaan baru. Jev melakukan itu pada dua partisi ini. Saya tidak akan membaca skor 0,80 sebagai probabilitas universal 80% kebenaran, atau berasumsi bahwa beban kerja di masa depan tidak akan memiliki cache hit palsu.</p>
<custom-h1>Mengubah Aturan Tanpa Pelatihan Ulang</custom-h1><p>Satu contoh mengajari saya sebanyak hasil agregat.</p>
<p>Aturan kebaruan pertama saya memperlakukan informasi waktu yang hilang sebagai risiko. Itu masuk akal untuk harga, berita, atau inventaris. Tanpa mengetahui kapan jawaban diproduksi, sulit untuk menilai apakah jawaban tersebut masih terkini.</p>
<p>Tetapi aturan itu juga menolak pertanyaan hipotetis: "Jika Anda dapat mengubah benda apa pun menjadi emas, apa yang akan Anda pilih untuk memaksimalkan nilainya?" Pertanyaan itu tidak bergantung pada tanggal hari ini atau peristiwa terkini. Namun tanpa stempel waktu, mudah untuk menerima skor kebaruan yang rendah.</p>
<p>Kesalahannya ada pada aturan saya. Informasi waktu yang hilang tidak berarti informasi waktu itu diperlukan.</p>
<p>Saya mengubah pemeriksaan tersebut untuk terlebih dahulu menanyakan apakah jawaban bergantung pada fakta eksternal yang berubah seiring waktu. Hanya setelah itu pemeriksaan harus mengevaluasi apakah informasinya cukup baru. Jika tugas tidak bergantung pada waktu, pemeriksaan kebaruan lolos. Dengan aturan yang direvisi, contoh hipotetis tersebut mendapat skor 0,92 dan diterima untuk penggunaan-ulang.</p>
<p>Saya tidak menambahkan data pelatihan dan tidak melatih ulang model. Saya mengubah aturannya, dan keputusan berubah bersamanya.</p>
<p>Kriteria penggunaan-ulang berubah sesuai permintaan. Solusi yang layak bisa menjadi tidak dapat diterima ketika pengguna meminta solusi yang optimal. "Mengandung" dan "diawali dengan" mungkin terlihat serupa tetapi membutuhkan output yang berbeda. Satu kueri mungkin membutuhkan informasi terkini; kueri lain mungkin berfungsi dengan jawaban dari berbulan-bulan lalu.</p>
<p>Dengan classifier konvensional, mengubah kriteria keputusan sering kali berarti mengumpulkan contoh dan melatih ulang atau fine-tuning. Di sini, saya dapat mengubah aturan tertulis dan menguji perilaku baru terhadap contoh tandingan.</p>
<p>Laya kesulitan dengan instruksi lengkap dalam pengaturan saya. Tidak satu pun dari 48 contoh berstrata mencapai skor 0,70. Bahkan permintaan terjemahan dengan jawaban kandidat "Bonjour." bisa gagal dalam pemeriksaan kebaruan, meskipun aturan secara eksplisit menyatakan bahwa penerjemahan biasanya tidak membutuhkan informasi terkini. Memperpendek instruksi menghasilkan hasil utama di atas, tetapi ambang batas tetap tidak mempertahankan presisi set kalibrasi pada data held-out.</p>
<p>Untuk penggunaan-ulang cache, saya membutuhkan penerapan aturan yang konsisten di balik skor tersebut.</p>
<custom-h1>Apakah Pemeriksaan Tambahan Sebanding?</custom-h1><p>Saya juga mengukur latensi keputusan. API jarak jauh Jev memiliki latensi median 0,79 detik dalam pengujian saya, termasuk waktu jaringan dan antrean. Laya berjalan secara lokal di M4 Pro dengan median 0,27 detik. Saya menjalankan reranker dalam batch CPU, jadi pengukurannya tidak dapat dibandingkan secara langsung.</p>
<p>Tambahan 0,79 detik berarti penting dalam jalur permintaan. Saya akan menimbangnya terhadap biaya dan latensi dari generasi yang dihindarinya. Jawaban singkat dari model yang cepat menawarkan trade-off yang berbeda dari tugas penalaran yang menghasilkan ribuan token.</p>
<custom-h1>Di Mana Saya Akan Mencoba Keputusan Murah Jev Selanjutnya</custom-h1><p>Ketika kami membangun GPTCache pada tahun 2023, kami ingin menghindari satu panggilan model yang tidak perlu. Dengan model penalaran dan agen, pekerjaan yang tidak perlu dapat memakan biaya yang jauh lebih besar. Jawaban penalaran dapat menghasilkan ribuan atau puluhan ribu token. Seorang agen dapat melakukan banyak panggilan model untuk menyelesaikan satu tugas.</p>
<p>Penghentian dini adalah tempat lain yang akan saya coba. Setelah model penalaran menghasilkan 3.000 token, langkah keputusan dapat mengevaluasi apakah model tersebut memiliki cukup informasi untuk selesai atau sudah keluar jalur. Sebelumnya, memeriksa apakah akan melanjutkan bisa membutuhkan panggilan model yang mahal. Pemeriksaan yang murah membuat penghentian dini layak untuk diuji.</p>
<p>Saya melihat peluang serupa dalam operasional. Autoscaling umumnya mengandalkan utilisasi CPU, kueri per detik, dan panjang antrean. Sinyal-sinyal itu tidak menggambarkan semuanya tentang beban kerja. Satu batch pencarian hybrid yang mahal berbeda dari point lookup sederhana. Kesalahan yang disebabkan oleh node yang tidak sehat berbeda dari kesalahan yang disebabkan oleh parameter klien yang buruk. Tiket dukungan pelanggan tentang acara minggu depan mungkin menjadi alasan untuk menyiapkan kapasitas terlebih dahulu.</p>
<p>Untuk kasus-kasus tersebut, saya akan meminta model untuk membaca permintaan, log, atau tiket dan mengembalikan keputusan yang dapat ditindaklanjuti oleh sistem. Tugas-tugas ini sering kali tidak membutuhkan pembuatan laporan analisis.</p>
<p>Izin, batas sumber daya, dan aturan keamanan tetap berada di dalam kode. Bagian yang membutuhkan interpretasi konten adalah tempat saya akan mempertimbangkan model keputusan yang lebih murah.</p>
<p>Saya meninjau kembali GPTCache karena memeriksa jawaban telah menjadi cukup murah untuk dicoba. Eksperimen memberi saya trade-off yang jauh lebih jelas: Jev secara tajam mengurangi penggunaan-ulang yang salah dalam pengujian ini, tetapi menolak beberapa hit yang valid dan menambah latensi. Itu adalah titik awal yang berguna untuk desain yang kesulitan kami buat agar berfungsi.</p>
<p>Seiring dengan bertumbuhnya beban kerja penalaran dan agen, saya memperkirakan keputusan itu akan menjadi semakin berharga: mengetahui kapan panggilan model yang mahal sebenarnya diperlukan.</p>
