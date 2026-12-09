---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Meningkatkan Vector Graph RAG dengan Reranking Jev Dua Tahap
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  Vector Graph RAG menggabungkan pengambilan multi-hop di Milvus dengan
  pemeringkatan ulang Jev dua tahap untuk meningkatkan recall bukti dan tradeoff
  kualitas–latensi yang teramati.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>Dalam <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLM dalam Pencarian Agentic</a>, kami menguji Jev, sebuah model yang mengembalikan keputusan terstruktur, pada tugas-tugas seperti menentukan kapan agen pencarian harus berhenti dan memeringkat ulang memorinya. Penilaian semacam ini sering terjadi dalam alur kerja pencarian, di mana aplikasi sering kali hanya membutuhkan skor atau jawaban ya/tidak.</p>
<p>Kali ini, kami melanjutkan pekerjaan tersebut dalam <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, proyek sumber terbuka kami untuk pengambilan multi-hop dengan Milvus. Proyek ini menyimpan entitas, relasi, dan teks sumber dalam Milvus, yang dihubungkan melalui ID. Pencarian vektor menemukan titik awal, dan pencarian ID memperluas graf yang terhubung tanpa memerlukan basis data graf terpisah.</p>
<p>Desain awal sudah menghasilkan recall multi-hop yang kuat dengan satu kali proses seleksi relasi oleh LLM. Kami ingin mempertahankan kualitas pengambilan tersebut sambil mengurangi waktu pemeringkatan ulang. Integrasi Jev pertama kami mempertahankan pencarian Milvus dan ekspansi graf secara utuh; versi terbaru juga mengevaluasi teks sumber yang dikembalikan oleh relasi-relasi tersebut.</p>
<p>Kami kini telah mengintegrasikan alur Jev dua tahap ke dalam proyek ini. Jev pertama-tama memilih relasi, lalu memeringkat teks sumbernya bersama dengan kandidat dari pencarian vektor langsung. Pada MuSiQue dan 2Wiki, alur yang diperbarui meningkatkan rata-rata Recall@5 Jev 1.13 sebesar 6,03 poin persentase. Jev 1.14 dua tahap mencapai 86,61%, tertinggi di antara konfigurasi yang kami bandingkan.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">Apa yang berubah dengan pemeringkatan ulang Jev dua tahap<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Alur yang diperbarui mempertahankan pencarian entitas, pencarian relasi, dan ekspansi graf yang sama. Jev kemudian membuat dua rangkaian penilaian.</p>
<p><strong>Tahap 1 memilih relasi.</strong> Jev memberi skor pada relasi yang telah diekspansi terhadap pertanyaan. Relasi tersebut harus mempertahankan koneksi yang mengarah ke bukti, termasuk relasi perantara yang tidak dapat menjawab pertanyaan secara langsung. Kami mengambil sumber dari relasi-relasi tersebut dan menggabungkannya dengan teks yang ditemukan melalui pencarian vektor langsung. Setelah deduplikasi, kedua jalur pengambilan berkontribusi ke kumpulan kandidat teks.</p>
<p><strong>Tahap 2 memeringkat teks.</strong> Jev mengevaluasi seluruh kandidat teks dan memberi skor seberapa baik teks tersebut membantu menjawab pertanyaan. Kami menggunakan skor tersebut untuk mengurutkan hasil pengambilan akhir.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Bagaimana dua tahap Jev terintegrasi ke dalam Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pengambilan multi-hop perlu menghubungkan fakta yang mungkin tersebar di berbagai teks dan diekspresikan dengan nama yang berbeda. Sebuah teks yang relevan bisa sulit ditemukan jika pertanyaan tidak menyebutkan entitas yang menghubungkannya dengan jawaban. Vector Graph RAG menggabungkan pencarian semantik dengan relasi entitas sehingga pengambilan dapat mengikuti koneksi-koneksi tersebut.</p>
<p>Selama pengindeksan, kami mengekstrak entitas dan relasi dari teks sumber. Entitas, relasi, dan teks disimpan secara terpisah di Milvus dan dihubungkan melalui ID. Embedding entitas dan relasi mendukung pencarian kemiripan awal; pencarian ID kemudian mengikuti koneksi graf dan mengambil teks sumbernya.</p>
<p>Hal ini memberikan keuntungan arsitektural yang praktis bagi proyek: basis data vektor juga menyimpan graf logis. Pengambilan bukti multi-hop menggunakan Milvus untuk pencarian kemiripan dan pencarian data yang terhubung, tanpa menambahkan basis data graf terpisah.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG menyimpan graf logisnya di Milvus dan menggabungkan pencarian vektor dengan ekspansi berbasis ID untuk mengambil bukti yang terhubung.</p>
<p>Pertimbangkan sebuah pertanyaan seperti:</p>
<p><em>Efek samping apa yang perlu dipertimbangkan untuk pengobatan lini pertama diabetes tipe 2?</em></p>
<p>Misalkan korpus mengidentifikasi metformin sebagai pengobatan lini pertama dalam satu teks dan menjelaskan efek sampingnya di teks lain. Pertanyaan tersebut tidak pernah menyebutkan metformin. Pengambilan perlu mengidentifikasi obat tersebut, lalu mengikuti koneksinya untuk menemukan bukti efek samping.</p>
<p>Empat langkah pertama berikut menjelaskan jalur pengambilan asli. Perubahan Jev ditandai di tempat yang sesuai, diikuti oleh langkah pemeringkatan teks yang ditambahkan.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Mengambil entitas dan relasi awal</h3><p>Sistem mengekstrak entitas dari pertanyaan dan mencari entitas yang cocok. Secara paralel, sistem menggunakan seluruh pertanyaan untuk mencari relasi yang relevan. Kedua pencarian menggunakan kemiripan vektor. Dalam contoh ini, entitas "diabetes tipe 2" dan "efek samping", bersama dengan relasi seperti "diabetes memengaruhi gula darah", menjadi titik awal ekspansi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Pencarian entitas dan relasi menetapkan titik awal yang saling melengkapi untuk ekspansi graf.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Memperluas subgraf</h3><p>Pencarian ID mengikuti koneksi yang tercatat pada entitas dan relasi yang diambil. Dari entitas diabetes dan efek samping, ekspansi dapat menjangkau metformin serta relasi yang menghubungkan obat tersebut dengan kondisi dan efek sampingnya. Lompatan lain dapat membawa riwayat pengembangan. Obat yang tidak disebutkan namanya kini berada dalam cakupan pengambilan, bersama dengan cabang-cabang yang mungkin perlu disaring.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Ekspansi graf menemukan obat yang tidak disebutkan namanya dan relasi terhubung lainnya melalui pencarian ID.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Memilih relasi yang membantu menjawab pertanyaan</h3><p>Alur asli mengirimkan pertanyaan dan kandidat relasi yang telah diekspansi ke LLM dalam satu proses seleksi. Alur ini mempertahankan relasi pengobatan R1 dan relasi efek samping R2, sambil menyaring cabang-cabang seperti riwayat pengembangan obat dan efek gula darah. Koneksi perantara yang berguna tetap tersedia untuk mengarahkan pengambilan ke bukti. Tautan yang mengidentifikasi metformin adalah salah satu koneksi tersebut.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Satu proses seleksi relasi mempertahankan koneksi pengobatan dan efek samping yang dibutuhkan oleh pertanyaan.</p>
<p>Dalam konfigurasi dua tahap, tahap Jev pertama mengambil alih tugas seleksi relasi yang sama.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Mengambil teks sumber</h3><p>Sistem mengikuti relasi yang dipilih kembali ke teks sumbernya. Dalam contoh ini, R1 mengarah ke P01 dan P03, sementara R2 mengarah ke P02. ID-ID tersebut mengarah ke teks asli, yang menjadi bukti untuk pembuatan jawaban. Relasi graf memandu pengambilan sepanjang jalan kembali ke teks yang mendukungnya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Relasi yang dipilih mengarah kembali ke teks sumber asli melalui ID teks yang disimpan di Milvus.</p>
<p>Seluruh jalur pengambilan menggunakan Milvus untuk entitas, relasi, dan teks. Jalur ini menghubungkan bukti di berbagai lompatan sebelum melakukan satu proses seleksi relasi, sehingga dapat mengambil fakta yang terhubung tanpa loop pencarian agen yang iteratif.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Menggabungkan dan memeringkat ulang teks sumber dengan Jev</h3><p>Kami juga menemukan peluang setelah seleksi relasi. R1 dapat mengambil P01, ringkasan pengobatan, dan P03, teks yang berfokus pada riwayat pengembangan. Keduanya mendukung relasi yang dipilih, tetapi nilainya untuk menjawab pertanyaan efek samping berbeda.</p>
<p>Menyaring relasi riwayat pengembangan tidak serta-merta menghilangkan P03: teks tersebut masih dapat menjadi sumber bagi relasi pengobatan R1 yang dipertahankan. Mengevaluasi teks itu sendiri memberikan cara lain bagi alur untuk meningkatkan peringkat bukti akhir.</p>
<p>Dalam resep benchmark yang dibekukan, kami mempertahankan hingga 64 relasi dan memperluas sumbernya dalam urutan round-robin. Kami menyisipkan teks-teks tersebut dengan 10 hasil pengambilan langsung teratas, melakukan deduplikasi berdasarkan teks lengkap, dan membatasi kumpulan hingga 16 teks. Jev memberi skor pada seluruh teks; hasil yang seri mempertahankan urutan yang ada.</p>
<p>Dalam contoh ini, pengambilan graf mengembalikan P01, P02, dan P03. Pencarian vektor langsung menemukan P02 lagi dan menambahkan P04. Deduplikasi menyisakan empat teks berikut:</p>
<table>
<thead>
<tr><th><strong>Teks</strong></th><th><strong>Diambil melalui</strong></th><th><strong>Bukti dalam teks</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Relasi yang dipilih</td><td>Mengidentifikasi pengobatan lini pertama</td></tr>
<tr><td>P02</td><td>Relasi dan pencarian langsung</td><td>Menjelaskan efek samping</td></tr>
<tr><td>P03</td><td>Relasi yang dipilih</td><td>Membahas riwayat pengembangan</td></tr>
<tr><td>P04</td><td>Pencarian vektor langsung</td><td>Memberikan tindakan pencegahan pengobatan</td></tr>
</tbody>
</table>
<p>Jev kini memberi skor pada keempat teks terhadap pertanyaan. P02 seharusnya mendapat peringkat tinggi karena secara langsung menjawab pertanyaan. P01 menetapkan obat mana yang dimaksud oleh pertanyaan, dan P04 menambahkan tindakan pencegahan yang relevan. P03 dapat turun dalam peringkat meskipun tetap menjadi sumber yang sah untuk relasi pengobatan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Tahap kedua memeringkat teks yang digabungkan berdasarkan kontennya. Skor yang ditampilkan di sini bersifat ilustratif.</p>
<p>Peran Jev di sini adalah pemeringkatan ulang. Kami masih menggunakan LLM untuk ekstraksi triple dokumen selama penyerapan, ekstraksi entitas pertanyaan, dan pembuatan jawaban akhir.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Evaluasi dari alur asli hingga Jev dua tahap<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">Alur asli sudah menghasilkan recall yang kuat</h3><p>Dalam evaluasi tiga kumpulan data asli proyek, Vector Graph RAG mencapai <strong>rata-rata Recall@5 sebesar 87,8%</strong>, rata-rata tertinggi di antara metode yang dibandingkan. Perbandingan historis mencakup NV-Embed-v2 sebesar 80,2% dan HippoRAG 2 sebesar 87,1%.</p>
<table>
<thead>
<tr><th><strong>Konfigurasi historis</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Rata-rata</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69,7%</td><td>94,5%</td><td>76,5%</td><td>80,2%</td></tr>
<tr><td>HippoRAG 2</td><td>74,7%</td><td>96,3%</td><td>90,4%</td><td>87,1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73,0%</td><td>96,3%</td><td>94,1%</td><td>87,8%</td></tr>
</tbody>
</table>
<p><a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">Hasil historis ini</a> menetapkan kualitas pengambilan desain asli. Hasil Jev dua tahap nanti dalam artikel ini mencakup MuSiQue dan 2Wiki serta memiliki rata-rata dua kumpulan datanya sendiri.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">Integrasi Jev pertama mempertahankan arsitektur pengambilan secara utuh</h3><p>Dengan jalur pengambilan multi-hop yang ada, kami melihat waktu yang dihabiskan untuk seleksi relasi. Pencarian vektor dan pencarian ID relatif cepat. LLM masih harus membaca dan mengevaluasi kumpulan relasi yang telah diekspansi, yang dapat berisi ratusan atau ribuan kandidat, sebelum mengembalikan seleksinya.</p>
<p>Eksperimen Jev pertama kami mempertahankan pencarian, ekspansi graf, dan pencarian teks. Kami hanya mengubah pemeringkat relasi, mengirimkan pertanyaan dan kandidat relasi ke Jev, lalu menggunakan penilaian terstrukturnya untuk memeringkat dan menyaringnya. Ini memungkinkan kami menguji model keputusan dalam arsitektur pengambilan berbasis Milvus yang sama.</p>
<p>Dalam evaluasi MuSiQue dan HotpotQA sebelumnya, Jev mengungguli GPT-4o-mini tetapi tertinggal dari GPT-5-mini, dengan kesenjangan yang lebih besar pada pertanyaan multi-hop MuSiQue yang lebih sulit. Konfigurasi LLM yang lebih kuat tetap menjadi opsi pengambilan yang efektif; tugas berikutnya adalah meningkatkan konfigurasi Jev sambil mempertahankan penemuan bukti berbasis graf.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Perbandingan MuSiQue dan HotpotQA sebelumnya menunjukkan konfigurasi Vector Graph RAG yang digunakan dalam eksperimen Jev pertama.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Recall dua tahap dan waktu API model tambahan</h3><p>Perbandingan saat ini mencakup 1.000 pertanyaan masing-masing dari MuSiQue dan 2Wiki, dengan bobot yang sama untuk kedua kumpulan data. Recall@5 mengukur proporsi bukti pendukung yang benar yang ditemukan dalam lima hasil pengambilan teratas. Ini mengukur pengambilan bukti, secara independen dari pembuatan jawaban.</p>
<p>Ini adalah evaluasi terpisah dari eksperimen MuSiQue dan HotpotQA pada artikel sebelumnya. Tabel ini mencakup hasil eksekusi konfigurasi Vector Graph RAG oleh proyek dan agregat baseline yang dipublikasikan untuk NV-Embed-v2 dan HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Konfigurasi pengambilan</strong></th><th><strong>Rata-rata Recall@5</strong></th><th><strong>Waktu API model tambahan</strong></th><th><strong>Dasar pengukuran waktu</strong></th></tr>
</thead>
<tbody>
<tr><td>Pengambilan vektor biasa dengan NV-Embed-v2</td><td>73,10%</td><td>0 dtk</td><td>Tanpa panggilan tambahan</td></tr>
<tr><td>HippoRAG 2</td><td>82,55%</td><td>≈8,25 dtk</td><td>Referensi</td></tr>
<tr><td>Vector Graph RAG dengan GPT-6 Luna</td><td>82,70%</td><td>5,35 dtk</td><td>Terukur</td></tr>
<tr><td>Vector Graph RAG dengan DeepSeek V4.1 Flash</td><td>83,34%</td><td>10,97 dtk</td><td>Terukur</td></tr>
<tr><td>Vector Graph RAG dengan Jev 1.13 satu tahap</td><td>80,04%</td><td>2,28 dtk</td><td>Terukur</td></tr>
<tr><td>Vector Graph RAG dengan Jev 1.13 dua tahap</td><td>86,07%</td><td>3,13 dtk</td><td>Terukur</td></tr>
<tr><td>Vector Graph RAG dengan Jev 1.14 dua tahap</td><td>86,61%</td><td>≈4,9 dtk</td><td>Perkiraan API langsung</td></tr>
</tbody>
</table>
<p>Konfigurasi LLM menggunakan GPT-6 Luna dengan penalaran sedang dan DeepSeek V4.1 Flash dengan penalaran rendah. Pengaturan xhigh pada Luna lebih lambat dengan recall yang serupa; pengaturan high pada Flash menghabiskan batas keluaran pada beberapa pertanyaan.</p>
<p>Dengan tetap menggunakan model Jev 1.13, perpindahan dari penilaian berbasis hubungan saja ke pipeline dua tahap yang diperbarui meningkatkan rata-rata Recall@5 sebesar <strong>6,03 poin persentase</strong>, sementara waktu model tambahan yang tercatat meningkat dari 2,28 menjadi 3,13 detik. Perbandingan tersebut mencakup pemeringkatan ulang passage dan perubahan kumpulan kandidat passage; perbandingan ini tidak mengisolasi kontribusi masing-masing perubahan.</p>
<p>Konfigurasi Jev 1.13 dua tahap juga melampaui kedua pemeringkat ulang LLM dalam Recall@5 sambil mencatat waktu model tambahan yang lebih rendah pada pengujian ini. Itu adalah hasil yang berguna untuk desain pengambilan ini, dengan memperhatikan perbedaan waktu yang dijelaskan di bawah.</p>
<p>Jev 1.14 meningkatkan rata-rata Recall@5 menjadi <strong>86,61%</strong>. Jev 1.14 menyediakan opsi recall tertinggi dalam perbandingan ini, sementara Jev 1.13 mempertahankan waktu model tercatat yang lebih rendah. Dengan menggunakan waktu yang ditampilkan, kedua konfigurasi dua tahap berada pada frontier Pareto kualitas–latensi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Konfigurasi Jev dua tahap memperluas frontier recall/waktu-API yang teramati. Jev 1.14 dan HippoRAG 2 menyertakan perkiraan waktu.</p>
<p>Pengukuran waktu ini tidak mencakup embedding, pengambilan, dan pembuatan jawaban. Nol berarti tidak ada panggilan model tambahan. Perkiraan sekitar 4,9 detik milik Jev 1.14 adalah estimasi API langsung yang dikalibrasi, dan waktu HippoRAG 2 adalah estimasi referensi. Kondisi penyedia, konkurensi, dan tanggal pengujian berbeda-beda antar pengujian. Plot ini menggambarkan tradeoff yang teramati; ini bukan tolok ukur latensi end-to-end yang terkontrol. <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">Laporan evaluasi</a> mencatat detail pengukuran.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Memperluas Vector Graph RAG dengan penilaian keputusan dua tahap<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG sudah menyediakan pengambilan bukti multi-lompatan di Milvus dengan recall yang kuat dan tanpa basis data graf terpisah. Pipeline Jev dua tahap dibangun di atas fondasi tersebut: hubungan graf menemukan koneksi, dan penilaian passage meningkatkan cara bukti sumber diperingkatkan. Keuntungan dengan Jev 1.13 menunjukkan nilai dari mengoptimalkan keputusan-keputusan tersebut dalam arsitektur pengambilan yang sudah ada.</p>
<p>Sekarang saya akan mengevaluasi konfigurasi Jev dua tahap bersama pemeringkatan ulang hubungan berbasis LLM ketika memilih pengaturan Vector Graph RAG. Perbandingan saat ini menawarkan dua opsi yang berguna: Jev 1.13 dengan waktu model tambahan tercatat yang lebih rendah, dan Jev 1.14 dengan recall tertinggi di antara konfigurasi yang diuji.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Coba Vector Graph RAG dengan pemeringkatan ulang Jev dua tahap<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/zilliztech/vector-graph-rag">Repositori Vector Graph RAG</a> dan <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">panduan pemeringkatan ulang</a> mencakup konfigurasi. <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">Laporan evaluasi</a> menyertakan resep tetap, metodologi pengukuran waktu, dan instruksi untuk memutar ulang skor yang tersimpan atau mengevaluasi indeks Anda sendiri. Anda dapat membagikan pertanyaan dan hasil di <a href="https://github.com/zilliztech/vector-graph-rag/issues">GitHub issues proyek</a>.</p>
<p>Untuk latar belakang tambahan, lihat <a href="https://docs.typesafe.ai/introduction">dokumentasi Jev</a> dan <a href="https://arxiv.org/abs/2502.14802">makalah HippoRAG 2</a>.</p>
