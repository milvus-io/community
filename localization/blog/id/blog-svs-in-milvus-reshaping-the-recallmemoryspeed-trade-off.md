---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS di Milvus: Membentuk Ulang Trade-off Recall–Memori–Kecepatan'
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana dengan kompresi LeanVec mengungguli HNSW SQ8 pada QPS dan latensi
  pada recall 95%, terus meningkat hingga recall 98% dan 99% di mana HNSW SQ8
  gagal, dan mencapai titik tersebut lebih cepat daripada HNSW FP16 — dengan
  jejak memori yang menjaga biaya Anda tetap terkendali pada skala besar.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>Pembaruan (Desember 2026):</strong> SVS kini diaktifkan secara default di image Milvus v3.0.7+ untuk x86-64. Lihat “Mengaktifkan SVS” di bawah.</p>
</blockquote>
<p>Setiap indeks vektor produksi memaksa trade-off yang sama pada saat pencarian: <strong>recall tinggi, jejak memori kecil, dan kueri cepat</strong> — Anda jarang mendapatkan ketiganya sekaligus. Menaikkan recall, biasanya Anda membayarnya, dalam hal memori (Anda menghilangkan kompresi) atau latensi (Anda melebarkan jendela pencarian sampai throughput runtuh). Dan itu baru pada saat pencarian — membangun indeks adalah biaya tersendiri, terutama untuk indeks graf. <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Panduan optimasi biaya</a> Milvus memaparkan trade-off ini secara jelas: untuk beban kerja yang sensitif terhadap biaya, panduan ini merekomendasikan <code translate="no">IVF_SQ8</code> karena penghematan memori ~4×, dan menandai HNSW sebagai pilihan boros memori yang Anda ambil “hanya ketika latensi lebih penting daripada biaya.”</p>
<p>Tetapi banyak beban kerja produksi <em>memang</em> membutuhkan kecepatan dan recall kelas HNSW — pipeline RAG, agentic retrieval, dan sistem rekomendasi semuanya sensitif terhadap apa yang hilang dari top-k, dan semakin ingin mendorong recall melewati ~95% yang dengan nyaman diberikan oleh HNSW terkuantisasi. Cara yang umum untuk mengurangi biaya memori HNSW adalah kuantisasi skalar: <code translate="no">HNSW_SQ</code> (didukung oleh <a href="https://github.com/facebookresearch/faiss">Faiss</a>) dengan <code translate="no">SQ8</code> mengkuantisasi setiap dimensi menjadi 8 bit, yang memberi Anda pencarian recall ~95% yang cepat dengan sebagian kecil dari memori presisi penuh. Itulah baseline performa tinggi pragmatis yang dipilih sebagian besar tim — dan itulah yang mulai retak begitu Anda membutuhkan recall lebih dari 95%.</p>
<p><strong>SVS Vamana</strong>, indeks baru di Milvus yang dibangun di atas pustaka <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> milik Intel, mengubah perhitungannya. Dengan kompresi <strong>LeanVec</strong> yang diaktifkan — kami menyebutnya <strong>SVS LeanVec</strong> — kurva recall-vs-QPS-nya berada di atas HNSW SQ8 dan HNSW FP16 di seluruh rentang operasi — lebih banyak throughput dan latensi lebih rendah pada recall tertentu, dengan keunggulan yang melebar saat Anda mendorong recall lebih tinggi, sambil tetap jauh dari biaya memori FP16. Ini <strong>secara signifikan menggeser</strong> trade-off recall / memori / performa yang dianggap tetap oleh sebagian besar tim.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec unggul dalam throughput (kiri, semakin tinggi semakin baik) dan latensi (kanan, semakin rendah semakin baik) di seluruh rentang recall.</em></p><p>Postingan ini membahas apa yang sebenarnya dilakukan SVS Vamana dan LeanVec, mengapa memori adalah poros yang menentukan tagihan Anda, lalu menunjukkan angka-angka di empat dataset pada metrik yang penting dalam produksi: <strong>kueri per detik, latensi P99, waktu muat, jejak memori, dan yang menyatukan semuanya, throughput per gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Mengapa Trade-off Ini Sebenarnya Masalah Biaya<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Recall, memori, dan kecepatan</strong> saling terkait karena semuanya bermuara pada biaya. Untuk indeks vektor dalam memori, memori adalah tempat tagihan mengalir — <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">panduan optimasi biaya</a> yang sama menyebutkan <strong>85–90%</strong> pengeluaran Anda ada di sana, karena menjaga vektor dan grafiknya tetap berada di RAM itulah yang membuat pencarian cepat. Jadi tuasnya sederhana:</p>
<ul>
<li><strong>Kompresi lebih agresif</strong> → lebih murah, tetapi recall menurun kecuali Anda memperluas pencarian.</li>
<li><strong>Perluas pencarian</strong> → recall pulih, tetapi latensi dan biaya per kueri naik.</li>
<li><strong>Simpan dalam presisi penuh</strong> → recall mudah, tetapi memori — dan tagihannya — membengkak.</li>
</ul>
<p>Pada recall 95%, Anda dapat keluar dari jebakan itu dengan HNSW SQ8. Di atas 95%, HNSW terkuantisasi memaksa Anda kembali ke penyimpanan presisi penuh atau pencarian yang sangat lebar. SVS LeanVec mengompresi <em>hal yang Anda telusuri</em> dengan sangat agresif sambil menjaga <em>hal yang Anda gunakan untuk peringkat ulang</em> cukup akurat untuk memulihkan akurasi — dan itu dilakukan dengan vektor terkuantisasi di seluruh proses, tidak pernah salinan presisi penuh. Begini caranya.</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Apa itu SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana dibangun di atas <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>graf Vamana</strong></a> — graf proksimitas dalam memori yang sama di balik <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, dipangkas sehingga penelusuran “melompat” menuju kueri dalam beberapa lompatan jarak jauh alih-alih merayap dari tetangga ke tetangga. Itu saja sudah menjadikannya indeks graf yang solid. Yang membuatnya menarik untuk produksi dengan keterbatasan memori adalah kompresi yang dilapisi di atasnya: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: reduksi dimensionalitas <em>dan</em> kuantisasi, secara bersamaan</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> mengompresi vektor dengan dua cara sekaligus:</p>
<ul>
<li><strong>Reduksi dimensionalitas.</strong> Setiap vektor mendapatkan proyeksi linier hingga sebagian kecil dari dimensionalitas aslinya — setengah, seperempat, seperenam, apa pun yang Anda konfigurasikan. Graf Vamana dibangun dan ditelusuri di atas representasi <strong>primer</strong> yang tereduksi ini, sehingga sebagian besar komputasi jarak selama traversal terjadi dalam ruang yang jauh lebih kecil.</li>
<li><strong>Kuantisasi.</strong> Baik vektor primer yang tereduksi maupun salinan <strong>sekunder</strong> berdimensi penuh dikompresi dengan <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Kuantisasi Vektor Adaptif Lokal) — biasanya <strong>4 bit</strong> per dimensi untuk struktur primer yang melakukan pekerjaan berat selama traversal, dan <strong>8 bit</strong> per dimensi untuk struktur sekunder yang digunakan untuk memberi peringkat ulang kandidat akhir dan memulihkan akurasi yang hilang akibat reduksi dimensionalitas. Perhatikan bahwa salinan sekunder ini <em>berdimensi penuh tetapi tetap terkuantisasi</em> — LeanVec tidak pernah menyimpan salinan presisi penuh float32. Sekunder 8-bit-per-dimensi itu sudah ~4× lebih kecil daripada embedding float32 asli; ia “fidelitas tinggi” hanya relatif terhadap primer yang dikompresi secara agresif, bukan presisi penuh.</li>
</ul>
<p>Berikut intuisi kuncinya, dan mekanisme di balik setiap angka di bawah ini. SQ8 mengecilkan setiap dimensi menjadi 8 bit tetapi tetap mencari vektor <em>berdimensi penuh</em> pada <em>setiap lompatan</em>. LeanVec mencari vektor yang <em>jauh lebih kecil dan berdimensi lebih rendah</em> pada setiap lompatan, lalu memberi peringkat ulang kumpulan kandidat kecil yang bertahan terhadap salinan sekunder berdimensi penuh (tetapi tetap 8-bit). Lebih sedikit data yang melewati memori di jalur panas, dan bahkan proses peringkat ulang tidak pernah menyentuh vektor presisi penuh — itulah mengapa ia sekaligus lebih cepat, lebih kecil, <em>dan</em> tinggi pada kurva recall.</p>
<p>Secara default, LeanVec menggunakan mode <strong>out-of-distribution (OOD)</strong> yang mempelajari <em>dua</em> proyeksi — satu untuk vektor basis, satu untuk kueri — alih-alih proyeksi bersama tunggal dari build in-distribution (ID) yang lebih sederhana. Fleksibilitas tambahan itu bersinar ketika kueri dan vektor yang diindeks mengikuti distribusi yang berbeda (teks-ke-gambar lintas-modal menjadi kasus kanonik), dan juga membantu pada kasus in-distribution. OOD membutuhkan waktu build ekstra, jadi Anda dapat beralih ke build ID ketika kecepatan build lebih penting; kami membandingkan keduanya.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Mencobanya di Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Itulah mekanismenya — begini cara menggunakannya. Membuat indeks terlihat seperti indeks Milvus lainnya:</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>Saat pencarian, <code translate="no">search_window_size</code> mengontrol trade-off antara recall dan latensi, persis seperti <code translate="no">ef</code> pada HNSW. Selain itu, <code translate="no">search_buffer_capacity</code> harus minimal sebesar <code translate="no">search_window_size</code>.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>Lihat <a href="https://milvus.io/docs/search_with_svs_vamana.md">dokumentasi indeks SVS Vamana</a> untuk referensi parameter lengkap — penyesuaian konstruksi graf, OOD, dan jenis penyimpanan lainnya (FP32, FP16, SQ8 untuk SVS Vamana tanpa kompresi; LVQ4x0/LVQ4x4/LVQ4x8 untuk kuantisasi LVQ tanpa reduksi dimensi).</p>
<p><strong>Mengaktifkan SVS.</strong> Mulai dari Milvus v3.0.7, SVS diaktifkan secara default di image Milvus resmi untuk Linux x86-64 (mis. <code translate="no">milvusdb/milvus:v3.0.7</code>). Cukup tarik image dan buat indeks seperti yang ditunjukkan di atas. SVS tidak termasuk dalam image ARM64. Pada versi sebelumnya, bangun Milvus dari sumber dengan <code translate="no">make milvus USE_SVS=ON</code>.</p>
<p><strong>Memilih jenis penyimpanan.</strong> <code translate="no">LeanVec4x8</code> adalah default yang baik — reduksi dimensi plus LVQ 4-bit/8-bit — dan ini yang kami benchmark di sini. Dari sini:</p>
<ul>
<li>Ingin <strong>recall lebih tinggi / fidelitas lebih baik</strong> (dengan sedikit pengorbanan memori)? Gunakan LVQ <em>tanpa</em> reduksi dimensi (<code translate="no">LVQ4x8</code>), atau naikkan dim LeanVec (akhiran <code translate="no">_N</code> pada string factory).</li>
<li>Ingin <strong>ukuran lebih kecil</strong> (dengan sedikit pengorbanan recall)? Berani lebih agresif — dim LeanVec lebih rendah, secondary 4-bit (<code translate="no">LeanVec4x4</code>), atau LVQ 4-bit tanpa secondary (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Tidak menggunakan Intel?</strong> Gunakan <code translate="no">FP16</code> atau <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Pengaturan<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Kami membandingkan SVS LeanVec (penyimpanan <code translate="no">LeanVec4x8</code> — primary 4-bit, secondary 8-bit — dengan dan tanpa OOD, pada beberapa ukuran jendela pencarian) dengan indeks <code translate="no">HNSW_SQ</code> berbasis Faiss milik Milvus dalam mode penyimpanan kuantisasi skalar <code translate="no">FP16</code> dan <code translate="no">SQ8</code>, pada empat kombinasi dataset/skala:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>Dimensi</strong></th><th><strong>Vektor</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Untuk setiap dataset, kami menguji parameter pencarian setiap indeks pada berbagai nilai recall — melacak kurva recall vs QPS secara lengkap — pada <strong>k=10 dan k=100</strong>. Kami mengukur <strong>waktu pemuatan indeks</strong>, <strong>kueri per detik (QPS)</strong>, dan <strong>latensi P99</strong>, pada konkurensi tetap 100 thread klien.</p><p>Kami menggunakan mode <strong>FP16 16-bit</strong> HNSW sebagai baseline kelas berat, bukan FP32 32-bit yang tidak dikompresi. FP32 menyimpan dua kali lipat byte per vektor (≈2× memori FP16) tanpa manfaat throughput pencarian dan recall yang pada dasarnya identik, sehingga FP16 adalah HNSW yang lebih kuat dan lebih kompetitif dari segi biaya untuk dibandingkan — keunggulan memori SVS dibandingkan HNSW FP32 biasa hanya akan lebih besar.</p>
<p><strong>Detail pengaturan.</strong> Build SVS menggunakan graf Vamana dengan derajat maksimum 64 (jendela konstruksi 200) dan dimensi LeanVec 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW menggunakan M=32 (hingga <code translate="no">2M = 64</code> tetangga per node di lapisan basisnya) dan efConstruction=200 — sehingga graf Vamana satu lapis SVS dengan derajat maksimum 64 sesuai dengan konektivitas lapisan basis HNSW. Semua indeks menggunakan metrik <strong>COSINE</strong>. Kami menjalankan semuanya dengan <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus di server AWS <code translate="no">r8id.4xlarge</code> (16 vCPU, Intel Xeon 6, RAM 128 GiB, NVMe SSD 950 GB), dikendalikan oleh klien <code translate="no">c8i.4xlarge</code> (16 vCPU, Intel Xeon 6). Milvus 3.0 (pra-rilis, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Gambaran Lengkap Recall–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Gambar di pembuka adalah Cohere; pola yang sama berlaku di keempat kumpulan data dan seluruh rentang recall. Tabel dan gambar berikut berada pada k=10; kami juga mengevaluasi k=100, yang menunjukkan hasil yang sama — SVS LeanVec unggul di seluruh rentang recall. Angka SVS menggunakan LeanVec dengan OOD aktif. OOD meningkatkan throughput kueri dibandingkan varian dalam-distribusi (ID) yang lebih cepat dibangun — keunggulan kecil pada recall ~95% yang melebar pada target lebih tinggi (dan lebih besar lagi pada data lintas-modal) — sebagai ganti waktu build ekstra (lihat Waktu Muat). Perbandingan keseluruhan tetap berlaku apa pun pilihannya; margin di sini menggunakan OOD aktif. Mulailah dari titik operasi umum — sekitar recall 95% — di mana SVS LeanVec sudah mengungguli HNSW SQ8, konfigurasi HNSW termurah, pada <strong>setiap kumpulan data</strong>, pada <strong>keduanya</strong> QPS dan latensi P99:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Peningkatan QPS</strong></th><th><strong>Pengurangan Latensi</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Semua nilai recall dikalibrasi ke 95% pada k=10; konkurensi = 100.</em></p>
<p><strong>Temuan utama:</strong></p>
<ul>
<li>Hingga <strong>×1.84 lebih banyak QPS</strong> dan <strong>hingga −38% latensi P99</strong> dibandingkan HNSW SQ8, pada recall 95% yang sama.</li>
<li>Peningkatannya paling besar pada kumpulan data berdimensi lebih tinggi dan berskala lebih besar (Bioasq 1024D, OpenAI 5M) — tepat di mana biaya memindahkan vektor berdimensi penuh melalui memori paling terasa, dan tepat di mana reduksi dimensi LeanVec memberikan hasil paling besar.</li>
<li>SVS LeanVec juga <strong>mengungguli HNSW FP16</strong> pada setiap kumpulan data di sini — meskipun FP16 menyimpan setiap dimensi dengan 16 bit tanpa reduksi dimensi sama sekali.</li>
</ul>
<p>Tetapi 95% hanyalah satu titik pada kurva — dan <strong>keunggulan SVS semakin besar saat Anda menuntut recall yang lebih tinggi.</strong> Seperti yang ditunjukkan gambar pembuka, throughput SVS LeanVec menurun perlahan seiring naiknya recall, sementara HNSW SQ8 yang terkuantisasi jatuh drastis. Angka Cohere-1M memperjelas perbedaan tersebut:</p>
<table>
<thead>
<tr><th><strong>Target Recall</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>Keunggulan SVS <strong>tumbuh dari ×1.4 pada recall 95% menjadi ×1.9 pada 98% dan ×4.6 pada 99%.</strong> Pada 99%, throughput HNSW SQ8 telah jatuh hingga kira-kira <strong>seperlima</strong> dari angkanya pada 95% dan latensi P99-nya meningkat lebih dari <strong>empat kali lipat</strong> — jendela pencarian yang dibutuhkannya pada vektor terkuantisasi memang selebar itu — sementara SVS LeanVec menyerah jauh lebih sedikit.</p><p>Pola yang sama berlaku di semua kumpulan data, dan pada kumpulan data yang lebih besar serta berdimensi lebih tinggi, polanya bahkan lebih mencolok: <strong>pada pengaturan pencarian yang digunakan di sini, throughput HNSW SQ8 ambruk saat mendekati puncak rentang recall</strong>, terhenti di bawah target tertinggi pada OpenAI-500K, OpenAI-5M, dan Bioasq. OpenAI-5M menunjukkannya dengan jelas:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec memimpin dalam throughput (kiri) dan latensi (kanan) di seluruh rentang recall; HNSW SQ8 tertinggal di semua titik, dan HNSW FP16 menutup jarak hanya pada recall tertinggi (akan dibahas lebih lanjut di bawah).</em></p>
<p>Hal itu menjadikan <strong>HNSW FP16</strong> sebagai alternatif dengan fidelitas lebih tinggi — tetapi ia membawa biaya memori penuh 16-bit-per-dimensi dari HNSW, dan SVS mampu menyamai atau bahkan mengunggulinya di sana:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec mempertahankan 7.252 QPS dibanding 4.873 milik FP16 — <strong>unggul 49% dalam QPS dan 28% lebih rendah dalam latensi P99</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4.523 QPS / 35,95 ms P99 vs. FP16 3.868 QPS / 42,14 ms — lebih unggul pada keduanya.</li>
<li><strong>OpenAI 5M, 99%:</strong> satu kasus di mana FP16 menang (1.186 QPS / 114,28 ms vs. 1.011 QPS / 131,44 ms). Reduksi dimensionalitas 6× yang agresif ini membutuhkan jendela pencarian yang lebar pada skala ini. SVS LeanVec mengekspos dimensi LeanVec untuk tujuan ini — reduksi yang lebih moderat (÷3 atau ÷4, bukan ÷6) menukar sebagian memori kembali dengan kecepatan, dan menjadi pengaturan pertama yang akan kami ubah di sini.</li>
</ul>
<p>Kami sengaja menandai satu pengecualian itu: pada OpenAI-5M di puncak rentang, FP16 unggul tipis — ini adalah pengaturan dimensi LeanVec yang dapat disetel, bukan batas fundamental. Di tempat lain, di seluruh rentang recall, <strong>kurva SVS LeanVec tetap berada di posisi teratas.</strong></p>
<p><strong>Bioasq memang kumpulan data yang sulit:</strong> pada derajat maksimum graf yang digunakan di sini, tidak ada indeks yang mencapai recall 0,99 — bahkan HNSW FP16 sekalipun — tetapi di seluruh rentang yang didukungnya, SVS LeanVec tetap memimpin dalam throughput dan menjangkau recall lebih tinggi daripada HNSW SQ8.</p>
<p>Angka-angka ini adalah hasil end-to-end dari seluruh tumpukan SVS LeanVec — graf Vamana, reduksi dimensionalitas LeanVec, dan penyempurnaan bawaan dengan kuantisasi LVQ, dalam implementasi yang disetel untuk x86 — bukan upaya untuk mengisolasi seberapa besar kontribusi masing-masing komponen. Yang penting dalam praktik adalah efek gabungannya, dan angka-angka ini mencerminkan hal tersebut.</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Gambaran TCO: Memori dan Throughput per GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kecepatan hanyalah setengah dari cerita; separuh lainnya adalah biaya untuk menjaga kecepatan itu tetap berjalan — dan seperti yang kami sebutkan di awal, memori adalah bagian terbesar dari tagihan tersebut. Perkiraan jejak per vektor mudah dipahami (pada dimensi <em>d</em>): HNSW FP16 menyimpan sekitar 2·<em>d</em> byte, HNSW SQ8 sekitar <em>d</em>, dan <code translate="no">LeanVec4x8</code> sekitar <em>d</em>/4 + <em>d</em> — sehingga SVS seharusnya berada jauh di bawah FP16 dan mendekati SQ8. Di atas itu, setiap indeks graf menyimpan daftar tetangga per node (≈ derajat keluar × 4 byte/node — derajat Vamana, atau 2·M untuk HNSW): biaya yang tidak bergantung dimensi, lebih signifikan pada <em>d</em> rendah dan memudar pada dimensi tinggi dengan M yang moderat.</p>
<p>Inilah yang sebenarnya kami ukur: <strong>memori residen dari indeks yang dimuat saat melayani kueri</strong> — angka yang menentukan biaya berkelanjutan Anda di Milvus, karena itulah yang dipegang setiap QueryNode di RAM, menentukan berapa banyak vektor yang muat per node dan berlipat ganda dengan setiap replika yang Anda muat.</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>Memori residen dari indeks vektor yang dimuat dan melayani di QueryNode (metrik</em> <code translate="no">_vector_index_</code> <em>yang dilaporkan Milvus), diukur pada host benchmark. Konfigurasi SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, dimensi LeanVec = 256 (Cohere / OpenAI) dan 512 (Bioasq).</em></p><p>Satu catatan tentang hal yang transien: memuat indeks ke dalam QueryNode secara singkat membutuhkan lebih banyak daripada jejak residennya saat segmen dimuat ke dalam memori — tetapi overhead tersebut secara proporsional serupa di ketiga indeks, sehingga peringkatnya tidak berubah: puncak SVS LeanVec saat memuat tetap jauh di bawah puncak HNSW FP16, sejalan dengan keunggulan jejak kondisi tunaknya.</p><p>Di setiap kumpulan data, <strong>jejak penyajian SVS LeanVec hanya 57–68% dari HNSW FP16</strong> — sambil menyamai atau melampaui FP16 pada throughput di setiap tingkat recall — dan berada dalam rezim memori rendah yang sama dengan HNSW SQ8 (dalam kisaran ~10–20% darinya), opsi termurah. Itulah intinya: kecepatan setara-atau-lebih-baik dari FP16 dengan memori yang mendekati SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Throughput per GiB: tempat kecepatan dan biaya bertemu</h3><p>Apa yang sebenarnya Anda dapatkan dari jejak tersebut paling jelas terlihat saat Anda membagi throughput dengan jejak itu: <strong>kueri per detik per GiB indeks</strong> — seberapa banyak throughput yang Anda dapatkan dari setiap GiB RAM. Semakin tinggi, semakin murah. Berikut datanya pada recall 99%, di mana cerita memori dan kecepatan saling menguatkan:</p>
<table>
<thead>
<tr><th><strong>Kumpulan Data</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2.866</td><td>1.639</td><td><strong>6.593</strong></td><td>×2,3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2.418</td><td><em>macet di bawah 99%</em></td><td><strong>4.970</strong></td><td>×2,1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>macet di bawah 99%</em></td><td><strong>112</strong></td><td>×1,5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS pada recall 99%, konkurensi 100) ÷ (memori indeks residen dalam GiB). Bioasq tidak disertakan di sini — tidak ada indeks yang mencapai recall 99% pada kumpulan data tersebut (lihat catatan di atas). SQ8 macet di bawah 99% pada kedua kumpulan data OpenAI.</em></p>
<p><strong>SVS LeanVec memberikan 1,5–2,3× lebih banyak kueri per detik per GiB daripada HNSW FP16 pada recall 99%.</strong> Metrik ini menguntungkan SVS bukan karena aritmetika, tetapi karena SVS adalah satu-satunya indeks di sini yang secara bersamaan <em>cepat</em> (pembilang) dan <em>kecil</em> (penyebut) pada recall tinggi — FP16 cepat tetapi boros memori; SQ8 kecil tetapi tidak dapat mencapai 99% pada sebagian besar kumpulan data. Ilustrasi paling jelas adalah OpenAI-5M: meskipun FP16 mencatat QPS mentah yang sedikit <em>lebih tinggi</em> di sana (1.186 vs 1.011), SVS tetap memberikan ~1,5× lebih banyak throughput per GiB, karena ia melakukannya dalam 9,0 GiB, bukan 15,6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Waktu Muat<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Satu dimensi praktis lagi: <strong>waktu pembangunan dan pemuatan.</strong> Karena LeanVec membangun struktur yang lebih kecil dan lebih terkompresi, SVS LeanVec juga dimuat lebih cepat daripada HNSW — dan mode OOD opsionalnya memungkinkan Anda menukar sebagian kecepatan pembangunan tersebut dengan performa kueri yang lebih baik, jadi kami mengukur kedua pengaturan tersebut. Lihat <a href="https://milvus.io/docs/search_with_svs_vamana.md">dokumentasi SVS Vamana</a> untuk detail tentang menonaktifkan mode OOD guna mempercepat performa pembangunan saat throughput kueri kurang kritis.</p>
<table>
<thead>
<tr><th><strong>Kumpulan Data</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (tanpa OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 dtk</td><td>740 dtk</td><td><strong>521 dtk</strong> (×0,70)</td><td>716 dtk (×0,97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 dtk</td><td>831 dtk</td><td><strong>620 dtk</strong> (×0,78)</td><td>1.532 dtk (×1,94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 dtk</td><td>621 dtk</td><td><strong>390 dtk</strong> (×0,63)</td><td>658 dtk (×1,06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6.270 dtk</td><td>7.650 dtk</td><td><strong>3.811 dtk</strong> (×0,61)</td><td>6.326 dtk (×1,01)</td></tr>
</tbody>
</table>
<p><em>Total waktu pembangunan/pemuatan; nilai × relatif terhadap HNSW FP16. Hasil kueri di bagian lain tulisan ini menggunakan pembangunan OOD.</em></p>
<p>Dua pola yang jelas:</p>
<ul>
<li><strong>Dengan OOD nonaktif, SVS LeanVec dimuat 22–39% lebih cepat daripada HNSW pada setiap kumpulan data yang kami uji</strong> — manfaat langsung dari membangun struktur yang lebih kecil, berdimensi lebih rendah, dan terkuantisasi lebih agresif.</li>
<li><strong>Dengan OOD aktif, hasilnya beragam</strong> — mulai dari kira-kira setara dengan HNSW (OpenAI-5M) hingga jauh di atasnya pada Bioasq (~1,9× waktu pembangunan HNSW FP16). OOD menambah beban kerja pembangunan untuk meningkatkan representasi demi kueri yang lebih cepat — sebuah trade-off yang nyata.</li>
</ul>
<p>Kesimpulannya adalah pilihan antara dua varian pembangunan LeanVec: <strong>LeanVec ID membangun jauh lebih cepat daripada HNSW dan memberikan throughput kueri yang mendekati OOD pada recall arus utama (~95%)</strong>, sementara <strong>OOD menghabiskan lebih banyak waktu pembangunan untuk melaju lebih jauh pada kueri — semakin terlihat pada target recall tertinggi.</strong> Gunakan ID saat waktu pembangunan penting atau target recall moderat; gunakan OOD saat Anda menginginkan throughput kueri maksimum pada recall tinggi.</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Indeks Mana yang Seharusnya Anda Gunakan?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Situasi Anda</strong></th><th><strong>Gunakan ini</strong></th><th><strong>Mengapa</strong></th></tr>
</thead>
<tbody>
<tr><td>Recall ~95% sudah cukup, anggaran memori paling ketat</td><td>SVS LeanVec <em>atau</em> HNSW SQ8</td><td>Keduanya murah; SVS memberi Anda QPS lebih tinggi dan latensi lebih rendah pada recall yang sama, serta memberi ruang untuk menaikkan recall nanti tanpa perubahan arsitektur.</td></tr>
<tr><td>Anda membutuhkan recall 98–99%</td><td>SVS LeanVec</td><td>HNSW SQ8 bisa ambruk dalam throughput atau tidak bisa dikalibrasi ke target sama sekali; SVS tetap cepat dan mencapainya.</td></tr>
<tr><td>Saat ini Anda menggunakan HNSW FP16 untuk recall tinggi</td><td>SVS LeanVec</td><td>Menyamai atau melampaui QPS/latensi FP16 dengan sebagian kecil dari memori — kemenangan TCO paling jelas dalam data kami.</td></tr>
<tr><td>Kueri lintas-modal / dengan pergeseran distribusi</td><td>SVS LeanVec (OOD, default)</td><td>Proyeksi basis/kueri terpisah dari OOD paling membantu saat kueri dan vektor terindeks mengikuti distribusi yang berbeda.</td></tr>
<tr><td>Pembuatan tercepat, atau recall sekitar ~95%</td><td>SVS LeanVec dengan OOD nonaktif (ID)</td><td>Pembuatan lebih cepat daripada default, dengan performa kueri mendekati OOD pada recall arus utama.</td></tr>
<tr><td>Recall sangat tinggi pada skala sangat besar (multi-M, D tinggi)</td><td>SVS LeanVec, sesuaikan dimensi LeanVec</td><td>Reduksi dimensionalitas yang lebih lembut menukar sedikit memori untuk throughput; satu-satunya tempat FP16 mentah masih bisa unggul tipis.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Kesimpulan<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kisah yang biasa terdengar tentang kompresi indeks vektor adalah “tukar recall atau latensi dengan memori yang lebih kecil — pilih dua.” SVS LeanVec secara signifikan mengubah hal itu di hampir semua beban kerja yang kami uji: ia mengungguli HNSW SQ8 pada recall 95% dan semakin unggul saat Anda menuju recall yang lebih tinggi, di mana throughput HNSW terkuantisasi jatuh drastis — dan ia tetap lebih cepat daripada HNSW FP16, dengan jejak memori yang mendekati ujung paling murah dari skala, yang menjadi penentu seberapa jauh dan seberapa terjangkau Anda dapat berkembang.</p>
<p>Jika Anda menjalankan HNSW saat ini — terkuantisasi atau tidak — dan recall penting bagi Anda, SVS LeanVec layak diuji berdampingan pada data Anda sendiri. Ambil <a href="https://milvus.io/docs/search_with_svs_vamana.md">dokumentasi SVS Vamana</a> untuk memulai, dan ceritakan hasilnya kepada kami di <a href="https://milvus.io/community">komunitas Milvus</a> — kami membaca setiap tolok ukur yang Anda berikan kepada kami.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Ucapan Terima Kasih<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami ingin mengucapkan terima kasih kepada semua orang di Intel dan Zilliz yang bekerja sama untuk menghadirkan pustaka Intel SVS ke dalam Milvus. Dari Intel, ini mencakup Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev, dan Yue Jiao; dari Zilliz, Li Liu, Alexandr Guzhva, serta seluruh tim Knowhere dan Milvus, yang mengintegrasikan dan memvalidasi SVS di Knowhere dan Milvus.</p>
