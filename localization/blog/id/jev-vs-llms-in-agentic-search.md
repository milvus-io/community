---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLM dalam Pencarian Agentic
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  Kami menguji Jev di DeepSearcher, MemSearch, dan Vector Graph RAG untuk
  melihat di mana ia meningkatkan latensi keputusan dan biaya—serta di mana
  reranker khusus dan LLM masih unggul.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> belakangan ini banyak menarik perhatian, dan saya bisa memahami alasannya.</p>
<p>Sebagian besar LLM dirancang untuk menghasilkan teks. <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, model System One pertama dari TypeSafe AI, mengambil pendekatan yang berbeda. Berikan konteks dan pertanyaan, dan ia langsung mengembalikan sebuah keputusan: pilihan, skor, atau penilaian benar/salah. Tidak ada respons panjang yang perlu dihasilkan, yang berarti keputusan-keputusan ini bisa jauh lebih cepat dan lebih murah.</p>
<p>Kasus penggunaan pertama yang terlintas adalah <strong>agentic search</strong>.</p>
<p>Agen penelusuran terus-menerus membuat keputusan. Haruskah mereka terus mencari atau berhenti? Memori yang diambil mana yang layak dipertahankan? Relasi mana yang harus mereka ikuti untuk menemukan jawaban? Saat ini, banyak keputusan ini ditangani oleh LLM serba guna, padahal keluaran yang diharapkan sering kali hanya berupa skor atau ya/tidak.</p>
<p>Jika Jev dapat membuat keputusan-keputusan itu sama baiknya, tetapi lebih cepat dan dengan biaya lebih rendah, hal ini bisa mengubah cara kita membangun pipeline agentic search.</p>
<p>Jadi saya memutuskan untuk mengujinya.</p>
<p>Saya mengintegrasikan Jev ke dalam tiga proyek open-source kami—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a>, dan <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—dan membandingkannya dengan model-model yang sudah digunakan dalam alur kerja retrieval mereka.</p>
<p>Ketiga eksperimen tersebut mencakup tugas-tugas dengan tingkat kesulitan yang semakin meningkat, mulai dari memutuskan kapan harus berhenti mencari, hingga melakukan reranking memori dan menyaring relasi dalam retrieval multi-hop. Hasilnya memberi saya gambaran yang jauh lebih jelas tentang di mana Jev bekerja dengan baik, dan di mana model yang lebih khusus atau lebih kuat masih diperlukan.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLM dalam Agentic Search: Recall Sama, Jev Membuat Keputusan 4x Lebih Cepat<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pada tahun 2025, Deep Research dari OpenAI membawa banyak perhatian pada agentic search: alih-alih mengambil informasi sekali dan langsung menghasilkan jawaban, agen mencari secara iteratif, menggunakan apa yang telah dipelajarinya untuk memutuskan langkah selanjutnya.</p>
<p>Kami membangun dan merilis secara open-source <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> berdasarkan ide ini, memungkinkan agen untuk mencari data privat secara iteratif guna menjawab pertanyaan-pertanyaan kompleks. Salah satu keputusan dalam proses ini sangat menarik: <strong>Apakah agen memiliki cukup bukti untuk berhenti mencari?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Kami biasanya menggunakan LLM untuk membuat penilaian itu. Namun modelnya tidak diminta untuk menjawab pertanyaan pengguna. Modelnya hanya perlu melihat riwayat penelusuran saat ini dan memutuskan apakah perlu dilakukan putaran retrieval lagi.</p>
<p>Itu tampak seperti pekerjaan yang ideal untuk Jev.</p>
<p>Saya menggunakan 100 pertanyaan multi-hop dari data evaluasi DeepSearcher dan membandingkan Jev 1.13.0 dengan layanan DeepSeek Flash yang digunakan dalam alur kerja kami yang sudah ada. Kedua model menerima riwayat penelusuran yang sama dan membuat keputusan berhenti terhadap lintasan penelusuran yang sama, dengan maksimal tujuh putaran.</p>
<p>Inilah yang kami temukan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Hasil retrieval hampir identik. Kedua model mencapai Recall@5 93.25%, dan Jev membutuhkan jumlah putaran penelusuran yang kurang lebih sama.</p>
<p>Namun Jev jauh lebih cepat. Latensi respons API median turun dari 2.23 detik menjadi 0.55 detik—sekitar <strong>peningkatan 4x</strong>. Perkiraan biaya untuk keputusan berhenti juga sekitar <strong>7.5x lebih rendah</strong>.</p>
<p>Itu pertukaran yang cukup bagus.</p>
<p>Sebagai catatan, pengukuran ini mencakup langkah keputusan berhenti, bukan seluruh pipeline agentic search. Perkiraan biaya tidak mencakup retrieval, pembuatan jawaban sementara, dan panggilan model lainnya. Recall@5 juga mengukur retrieval bukti, bukan akurasi jawaban akhir.</p>
<p>Dan meskipun kedua model mencapai recall agregat yang sama, mereka tidak selalu membuat keputusan berhenti yang identik. Namun, untuk beban kerja ini, Jev memberikan kualitas retrieval agregat yang sama dengan sebagian kecil dari latensi dan biaya keputusan.</p>
<p>Saya pikir alasannya sederhana. Model tidak perlu menghasilkan penjelasan atau menalar pertanyaan terbuka. Tugasnya selalu sama: dengan bukti yang terkumpul sejauh ini, apakah ada cukup informasi untuk menjawab?</p>
<p>Setelah pertanyaan dirumuskan seperti itu, sistem hanya membutuhkan keputusan terstruktur.</p>
<p><strong>Untuk jenis keputusan yang terdefinisi sempit di dalam loop penelusuran ini, saya merasa nyaman mengganti LLM serba guna dengan Jev.</strong></p>
<p>Tentu saja, memutuskan kapan berhenti mencari relatif sederhana. Saya ingin melihat apakah Jev bisa bekerja sebaik itu ketika penilaiannya sendiri menjadi lebih menuntut.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLM dalam Reranking Memori Agen: Jev Membantu, tetapi Reranker Khusus Masih Menang<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sebelumnya kami pernah menguji Jev pada benchmark retrieval publik dan menemukan bahwa ia bisa tampil sangat baik melawan reranker khusus, bahkan kadang mengungguli mereka. Namun benchmark publik tidak selalu mencerminkan apa yang terjadi pada data khusus aplikasi yang terspesialisasi.</p>
<p>Untuk eksperimen kedua, saya memilih beban kerja yang cukup berbeda dari retrieval dokumen biasa: mencari melalui memori agen coding.</p>
<p>Proyek open-source kami <a href="https://github.com/zilliztech/memsearch">MemSearch</a> memberikan memori persisten kepada agen coding seperti Claude Code dan Codex. Proyek ini menyimpan percakapan pengembangan dan pengalaman yang terakumulasi dalam file Markdown, sehingga agen dapat mengambil konteks yang relevan bahkan setelah sesi berakhir.</p>
<p>Untuk pengujian ini, kami menggunakan 2,172 pertanyaan yang sudah ada dari MemSearch, mencakup kueri bahasa Mandarin dan terjemahan bahasa Inggrisnya. Kami mempertahankan retrieval kandidat awal menggunakan dense embedding BGE-M3 dan membandingkan tiga pendekatan: peringkat embedding asli tanpa reranking, Jev, dan Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev jelas meningkatkan hasil.</p>
<p>Jev menaikkan Recall@5 dari 74.71% menjadi 79.41%, atau kenaikan 4.70 poin persentase. Jadi Jev tidak sekadar mereproduksi urutan embedding asli. Jev mampu mengenali memori berguna yang tidak diberi peringkat cukup tinggi oleh retrieval awal. Namun Voyage rerank-3 masih berkinerja lebih baik, mencapai Recall@5 81.87%.</p>
<p>Perbedaannya bahkan lebih terlihat pada MRR@10, di mana Voyage jauh lebih baik dalam menempatkan hasil relevan pertama di dekat bagian atas. Kami melihat pola umum yang sama baik dalam bahasa Mandarin maupun bahasa Inggris.</p>
<p>Yang mengejutkan saya adalah perbandingan biaya. Untuk beban kerja ini, perkiraan biaya reranking Jev adalah sekitar <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120 untuk Voyage. Jev juga tidak lebih murah.</p>
<p>Dugaan saya, reranking memori bisa memerlukan lebih banyak penalaran daripada yang terlihat pada awalnya. Memori agen coding bukan sekadar kumpulan fakta independen. Sering kali memori itu berisi urutan kejadian: sebuah kesalahan, beberapa upaya perbaikan, pendekatan yang gagal, dan akhirnya solusi yang berhasil. Untuk memberi peringkat memori-memori itu dengan benar, model mungkin perlu memahami bagaimana kejadian-kejadian itu saling berhubungan. Hal itu melampaui sekadar mengenali apakah dua teks memiliki kemiripan semantik.</p>
<p>Eksperimen ini tidak membuktikan bahwa itulah mengapa Jev tertinggal, tetapi itu adalah penjelasan yang masuk akal. Jev dirancang untuk membuat keputusan cepat daripada menghasilkan proses penalaran yang panjang, dan beberapa tugas peringkat mungkin mendapat manfaat dari penalaran tambahan tersebut.</p>
<p>Untuk saat ini, <strong>saya masih akan memilih reranker khusus seperti Voyage untuk beban kerja pencarian memori tertentu ini.</strong> Reranker itu memberi kami kualitas retrieval yang lebih baik dan perkiraan biaya yang lebih rendah.</p>
<p>Hasil itu juga mengingatkan saya mengapa pengujian pada data aplikasi nyata itu penting. Model yang tampak sangat baik pada benchmark publik mungkin berperilaku sangat berbeda ketika ia menangani peringkat informasi yang tidak teratur dan sangat kontekstual yang benar-benar digunakan aplikasi Anda.</p>
<p>Eksperimen berikutnya mendorong Jev lebih jauh, ke dalam tugas retrieval yang pemahaman relasi antar potongan bukti menjadi kunci untuk mendapatkan jawaban yang benar.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLM dalam Retrieval Graf Multi-Hop: Jev Lebih Baik daripada GPT-4o-mini, tetapi Tidak Lebih Baik daripada GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Proyek ketiga kami, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, menggabungkan pencarian vektor dengan relasi antar entitas. Alih-alih hanya mengandalkan dokumen yang diambil secara individual, proyek ini dapat mengikuti koneksi antar entitas untuk menjawab pertanyaan yang membutuhkan beberapa informasi.</p>
<p>Di Vector Graph RAG, LLM serba guna awalnya menangani langkah peringkat dan penyaringan relasi ini. Langkah ini juga salah satu bagian pipeline yang lebih lambat. Banyak relasi kandidat dapat dikembalikan; inputnya bisa menjadi panjang, dan model harus memprosesnya sebelum mengembalikan pilihannya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jadi saya mengganti langkah itu dengan Jev dan mengujinya melawan GPT-4o-mini dan GPT-5-mini.</p>
<p>Kami mengevaluasi 500 pertanyaan dari masing-masing dataset MuSiQue dan HotpotQA, menggunakan relasi kandidat dan pengaturan passage-retrieval yang sama di semua model yang kami bandingkan.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev mengungguli GPT-4o-mini pada kedua dataset.</p>
<p>Pada HotpotQA, Jev mencapai Recall@5 93.50%, hanya satu poin persentase di belakang GPT-5-mini. Itu adalah hasil yang cukup baik untuk model yang dirancang untuk keputusan cepat dan terstruktur.</p>
<p>Namun kesenjangannya melebar pada MuSiQue.</p>
<p>Jev mencapai 68.87%, dibandingkan dengan 73.00% milik GPT-5-mini, selisih 4.13 poin persentase. Hasil HippoRAG 2 yang dipublikasikan juga lebih tinggi, meskipun angka-angka historis tersebut berasal dari konfigurasi evaluasi yang berbeda dan bukan perbandingan langsung head-to-head.</p>
<p>Hasil MuSiQue sangat menarik.</p>
<p>Dalam jenis retrieval ini, Anda tidak selalu bisa menilai relevansi dengan melihat satu relasi secara terpisah. Sebuah kandidat mungkin baru berguna ketika Anda memahami bagaimana relasi itu terhubung dengan beberapa fakta lain.</p>
<p>LLM generatif memiliki fleksibilitas lebih untuk memproses ketergantungan tersebut sebelum memilih apa yang dipertahankan. Jev tidak menghasilkan jenis penalaran antara semacam itu.</p>
<p>Itu tidak serta-merta berarti Jev tidak mampu menangani penilaian yang rumit. Tetapi hal itu menunjukkan bahwa <strong>semakin kompleks relasi-relasi tersebut, kemampuan menalar di berbagai potongan bukti bisa lebih penting daripada kecepatan keputusan mentah.</strong></p>
<p>Untuk pertanyaan multi-hop yang sulit, saya masih akan cenderung memilih model generatif yang lebih kuat.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Apakah Jev menutupi kesenjangan kualitas dalam biaya dan latensi?</h3><p>Tidak sedramatis yang ia lakukan pada eksperimen pertama.</p><p>Kami memperkirakan biaya API pada tahap penyaringan relasi sekitar <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30 untuk GPT-4o-mini dan $6–9 untuk GPT-5-mini.</p>
<p>Jadi, Jev jauh lebih murah daripada GPT-5-mini dalam asumsi ini, tetapi hanya sedikit lebih murah daripada GPT-4o-mini. Beberapa konfigurasi HippoRAG 2 mungkin masih lebih murah, terutama karena prompt penyaringan mereka jauh lebih pendek.</p>
<p><strong>Keunggulan potensial utama Jev di sini adalah latensi.</strong></p>
<p>Skenario latensi kami memperkirakan 1.2–4 detik untuk Jev, dibandingkan dengan 4–10 detik untuk GPT-4o-mini dan 10–30 detik untuk GPT-5-mini. Ini adalah perkiraan respons API yang ilustratif, bukan tolok ukur latensi yang terukur dan terkontrol, tetapi ini menunjukkan mengapa Jev layak dipertimbangkan ketika waktu respons penting.</p>
<p><strong>Apakah saya akan menggunakan Jev untuk beban kerja ini? Tergantung.</strong></p>
<p>Jika saya membutuhkan kualitas pengambilan terbaik untuk pertanyaan multi-hop yang sulit, saya akan mempertahankan model yang lebih kuat. Jika saya bisa menerima beberapa poin persentase perolehan bukti yang lebih rendah sebagai imbalan atas pemilihan relasi yang lebih cepat, Jev layak untuk diuji.</p>
<p>Saya juga akan mempertimbangkan pendekatan yang sama sekali berbeda: alih-alih membangun pipeline penyaringan relasi yang lebih rumit, gunakan pencarian agentik iteratif dan biarkan Jev menangani keputusan penghentian. Eksperimen pertama kami menunjukkan bahwa ini bisa menjadi arah yang menjanjikan, meskipun kami memerlukan evaluasi terpisah untuk membandingkan keseluruhan sistem.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">Apa yang Eksperimen-Eksperimen Ini Ceritakan kepada Saya tentang Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Setelah menguji Jev di tiga proyek ini, saya memiliki pemahaman yang lebih baik tentang keunggulannya. Saya tidak akan menggunakannya sebagai pengganti universal untuk LLM. Kinerjanya sangat bergantung pada jenis keputusan yang Anda minta untuk diambilnya.</p>
<p>Bagi saya, kasus penggunaan yang paling kuat adalah <strong>keputusan semantik berfrekuensi tinggi dengan keluaran pendek dan terstruktur</strong>. Ini mencakup keputusan penghentian pencarian yang kami uji, tetapi saya juga melihat potensi dalam perutean kueri, penyaringan data, evaluasi kualitas, caching semantik, dan pemeringkatan ulang dengan kriteria bisnis tertentu. Pemilihan alat, pemanggilan Skill, dan tindakan peramban adalah kemungkinan menarik lainnya.</p>
<p>Aplikasi-aplikasi itu tentu saja tetap memerlukan evaluasinya masing-masing.</p>
<p>Yang menarik adalah bahwa banyak dari keputusan ini sebelumnya memerlukan model terpisah yang spesifik untuk tugas tertentu jika kita ingin membuatnya cepat dan murah. Dengan Jev, kita berpotensi menggunakan kembali satu model untuk berbagai keputusan dengan mengubah konteks dan kriteria yang kita berikan. Itu bisa menyederhanakan arsitektur agen secara signifikan.</p>
<p>Pada saat yang sama, eksperimen MemSearch kami mengingatkan kita bahwa model keputusan umum tidak selalu lebih baik daripada model khusus. Jika reranker khusus lebih baik dan lebih murah, tidak banyak alasan untuk menggantinya.</p>
<p><strong>Saya pikir peluang terbesar Jev ada di bagian-bagian alur kerja agen di mana kita menggunakan LLM hanya karena kita membutuhkan penilaian semantik, bukan karena kita membutuhkan pembuatan teks atau penalaran yang diperluas.</strong></p>
<p>Keputusan-keputusan itu terjadi terus-menerus dalam sistem agen modern. Membuatnya lebih cepat dan lebih murah bisa memberi lebih banyak ruang untuk penalaran mahal yang benar-benar membutuhkan model generatif yang kuat.</p>
<p>Di situlah saya akan melihat selanjutnya.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Kode, Benchmark, dan Bacaan Lebih Lanjut<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Kami telah menyediakan pekerjaan evaluasi ini untuk siapa pun yang ingin mereproduksi hasilnya atau mencoba Jev pada beban kerja pencarian mereka sendiri.</p>
<p>Anda dapat menemukan <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">eksperimen keputusan penghentian DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch/pull/758">implementasi dan evaluasi pemeringkatan ulang MemSearch</a>, dan <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">eksperimen pemeringkatan ulang relasi Vector Graph RAG</a> di GitHub.</p>
<p>Untuk informasi latar belakang lebih lanjut tentang Jev, lihat <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">pengenalan TypeSafe AI</a> dan <a href="https://docs.typesafe.ai/introduction">dokumentasi API</a>. Ada juga proyek komunitas yang menarik, <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, yang bereksperimen dengan Jev untuk agen peramban.</p>
<p>Jika Anda membangun sistem pencarian agentik, saya akan mulai dengan salah satu keputusan yang sering terjadi dan terdefinisi dengan baik yang saat ini ditangani oleh LLM generatif. Ukur apa yang berubah ketika Anda menggantinya dengan Jev—bukan hanya latensi API, tetapi juga kualitas hasil di tahap hilir.</p>
<p>Anda mungkin menemukan, seperti yang kami alami, bahwa beberapa panggilan LLM tersebut sebenarnya tidak perlu menjadi panggilan LLM sama sekali.</p>
