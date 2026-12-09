---
id: context-engineering-guide.md
title: 'Rekayasa Konteks untuk Agen AI: Panduan Praktis'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  Rekayasa konteks dijelaskan: bagaimana perbedaannya dengan rekayasa prompt,
  mengapa konteks agen gagal, anggaran token, dan cara membangun langkah seleksi
  di Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Context engineering adalah pekerjaan menentukan token mana yang dilihat LLM pada setiap pemanggilan: instruksi, definisi alat, pengetahuan yang diambil, memori, status percakapan, dan catatan. Prompt engineering menyetel kata-kata dari satu instruksi; context engineering membangun sistem yang menyusun, memangkas, dan menyegarkan semua yang ada di sekitarnya, langkah demi langkah, dalam anggaran token yang tetap.</strong></p>
<p><em>Terakhir diperbarui: November 2026</em></p>
<p>Agen yang berjalan selama 50 langkah melakukan 50 pemanggilan model, masing-masing dengan konteks yang berbeda. Banyak kegagalan agen bukan karena "modelnya tidak cukup pintar" melainkan "modelnya diperlihatkan hal yang salah": 40 skema alat yang tidak dibutuhkannya, error basi dari langkah 3, ringkasan yang menghilangkan satu batasan yang paling penting. Panduan ini membahas apa saja yang masuk ke dalam konteks agen, bagaimana ia gagal, perbaikannya, contoh anggaran token, dan cara membangun langkah seleksi di atas <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: skema, jalur tulis, dan jalur baca per langkah.</p>
<p><strong>Poin-poin penting</strong></p>
<ul>
<li>Context engineering menentukan <em>apa yang model lihat</em>; prompt engineering menentukan <em>bagaimana satu instruksi dirumuskan</em>. Yang pertama mencakup yang kedua.</li>
<li>Konteks yang lebih panjang tidak gratis. Chroma mengukur akurasi yang menurun seiring bertambahnya input pada 18 model, bahkan pada tugas sederhana (<a href="https://www.trychroma.com/research/context-rot">Chroma, Juli 2025</a>).</li>
<li>Konteks yang buruk gagal dengan cara yang telah diberi nama: rot, poisoning, distraction, confusion, dan clash. Masing-masing memiliki perbaikan yang berbeda.</li>
<li>Sebagian besar teknik masuk ke dalam empat gerakan: tulis konteks keluar, seleksi kembali ke dalam, kompres, atau isolasi di jendela terpisah.</li>
<li>Beri setiap komponen anggaran token dan sisakan ruang. Retrieval (alat, dokumen, memori, kode) adalah cara menjaga bagian dinamis tetap kecil.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Apa itu context engineering?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Context engineering adalah praktik mengkurasi seluruh rangkaian token yang diterima LLM pada saat inferensi agar langkah berikutnya kemungkinan besar berhasil. Anthropic menggambarkannya sebagai strategi untuk "mengkurasi dan memelihara rangkaian token yang optimal" selama inferensi (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 Sept 2025</a>).</p>
<p>Istilah ini menyebar pada Juni 2025. CEO Shopify, Tobi Lütke, <a href="https://x.com/tobi/status/1935533422589399127">menulis</a> bahwa ia lebih menyukai "context engineering" daripada prompt engineering karena istilah tersebut lebih tepat menyebut keterampilan inti: memberi model semua yang dibutuhkannya agar tugas dapat diselesaikan dengan masuk akal. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">setuju seminggu kemudian</a>, menggambarkan aplikasi LLM industri sebagai pengisian jendela konteks dengan informasi yang tepat untuk langkah berikutnya.</p>
<p>Hal ini lebih penting bagi agen daripada chatbot karena adanya perulangan: agen menyusun konteks pada setiap pemanggilan alat, dan setiap hasil alat menjadi input untuk pemanggilan berikutnya. Apa pun yang Anda biarkan masuk akan terakumulasi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Perbandingan: prompt engineering menyetel satu pemanggilan (instruksi, model, jawaban); context engineering membangun ulang konteks pada setiap langkah dari perulangan agen, di mana instruksi tetap, sementara alat, pengetahuan, dan memori dipilih ulang setiap langkah, dan setiap hasil alat ditambahkan ke status langkah berikutnya</span>
  </span>

<em>Gambar 1. Satu prompt versus konteks yang dibangun ulang pada setiap langkah. Konseptual.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Context engineering vs prompt engineering: apa bedanya?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prompt engineering mengoptimalkan teks instruksi. Context engineering mengoptimalkan keseluruhan input dan sistem yang menghasilkannya. Anda tetap menulis prompt yang baik di dalam sistem yang dikelola context engineering; Anda hanya berhenti berharap prompt membawa informasi yang tidak dapat ditampungnya.</p>
<table>
<thead>
<tr><th></th><th>Prompt engineering</th><th>Context engineering</th></tr>
</thead>
<tbody>
<tr><td>Pertanyaan inti</td><td>Bagaimana saya harus merumuskan ini?</td><td>Apa yang harus model lihat pada langkah ini?</td></tr>
<tr><td>Unit kerja</td><td>Satu prompt atau templat</td><td>Setiap pemanggilan model dalam proses multi-langkah</td></tr>
<tr><td>Input utama</td><td>Instruksi, contoh, format output</td><td>Instruksi + alat + data yang diambil + memori + riwayat + catatan</td></tr>
<tr><td>Kegagalan umum</td><td>Instruksi yang ambigu atau kurang spesifik</td><td>Fakta yang hilang, token yang tidak relevan, status basi atau kontradiktif</td></tr>
<tr><td>Alat yang Anda gunakan</td><td>Templat prompt, contoh few-shot, eval</td><td>Retrieval, pencarian vektor, perangkum, penyimpanan memori, sub-agen, penghitung token, jejak</td></tr>
<tr><td>Cara Anda men-debug</td><td>Tulis ulang dan jalankan ulang prompt</td><td>Periksa konteks yang telah disusun dalam jejak, lalu perbaiki pipeline yang membangunnya</td></tr>
</tbody>
</table>
<p>Aturan praktis: jika tugas dapat diselesaikan dengan informasi yang bisa Anda tempel ke dalam satu prompt, prompt engineering sudah cukup. Begitu agen membutuhkan pengetahuan eksternal, kesinambungan antar giliran, atau lebih banyak alat daripada yang muat dengan nyaman, hambatan berpindah ke konteks.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Apa saja yang masuk ke dalam jendela konteks agen?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jendela konteks agen memiliki enam bagian, ditambah ruang yang dicadangkan untuk jawaban. Beberapa bersifat statis dan jarang berubah; sisanya disusun per langkah oleh kode Anda.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagram jendela konteks agen: file prompt, registri alat, indeks pengetahuan, penyimpanan memori, log sesi, dan penyimpanan catatan memberi makan enam blok bertumpuk di dalam jendela (instruksi, definisi alat, pengetahuan yang diambil, memori, status percakapan, scratchpad) dengan ruang output yang dicadangkan di bagian bawah.</span>
  </span>

<em>Gambar 2. Enam bagian konteks agen dan dari mana masing-masing berasal. Bagian berwarna toska biasanya dilayani oleh indeks vektor.</em></p>
<ol>
<li><strong>Instruksi.</strong> Prompt sistem, peran, aturan, format output, dan file proyek seperti <code translate="no">AGENTS.md</code> atau <code translate="no">CLAUDE.md</code>. Stabil sepanjang sesi, jadi letakkan di awal: penyedia yang mendukung prompt caching menggunakan ulang prefiks yang tidak berubah.</li>
<li><strong>Definisi alat.</strong> Nama, deskripsi, dan skema JSON untuk setiap alat yang dapat dipanggil. Ini mudah diremehkan: hubungkan beberapa server MCP dan Anda bisa mengirim puluhan skema pada setiap pemanggilan.</li>
<li><strong>Pengetahuan yang diambil.</strong> Dokumentasi, tiket, potongan kode, baris database yang diambil untuk langkah ini.</li>
<li><strong>Memori.</strong> Fakta dan preferensi yang bertahan lebih lama dari sesi: apa yang pengguna putuskan minggu lalu, pendekatan mana yang sudah gagal. Kami membahas sisi penyimpanan dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic’s “Dreaming” Essay</a>.</li>
<li><strong>Status percakapan.</strong> Giliran pengguna, pesan agen itu sendiri, pemanggilan alat, dan hasil alat. Ini adalah bagian yang bertambah setiap giliran.</li>
<li><strong>Scratchpad.</strong> Rencana agen, daftar tugas, dan catatan kerja, idealnya disimpan sebagai satu catatan yang dapat ditulis ulang daripada tersebar di sepanjang riwayat.</li>
</ol>
<p>Ruang yang tersisa adalah untuk output model, termasuk token penalaran. Jangan pernah merencanakan untuk mengisi jendela hingga 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Mengapa konteks panjang gagal?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Konteks panjang gagal karena model tidak menggunakan setiap token secara setara, dan karena token buruk, begitu masuk ke dalam jendela, terus memengaruhi langkah-langkah berikutnya. Lima mode kegagalan yang telah diberi nama mencakup sebagian besar hal yang salah.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Lima kartu yang menjelaskan mode kegagalan konteks: context rot (akurasi menurun seiring input bertambah), poisoning, distraction, confusion, dan clash, masing-masing dengan contoh dan perbaikannya.</span>
  </span>

<em>Gambar 3. Context rot adalah efek umum dari panjangnya input; empat lainnya menggambarkan jenis token buruk apa yang masuk.</em></p>
<p><strong>Context rot.</strong> Istilah ini berasal dari laporan teknis Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 Juli 2025). Di 18 model, performa menjadi kurang andal seiring bertambahnya panjang input, bahkan pada tugas retrieval sederhana. Pengganggu membuatnya lebih buruk, dan pada LongMemEval setiap model mencetak skor lebih tinggi pada prompt terfokus sekitar 300 token daripada prompt lengkap sekitar 113 ribu token. Hasil yang lebih lama menunjukkan hal yang sama: model mengambil informasi di awal dan akhir input panjang lebih baik daripada di tengah (<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>). Untuk pembahasan lebih dalam tentang mengapa rot terjadi dan strategi retrieval untuk mengatasinya, lihat <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded: Context Engineering Strategies that Prevent Context Rot</a>.</p>
<p>Empat nama lainnya berasal dari tulisan Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22 Juni 2025), yang mengkredit laporan DeepMind Gemini 2.5 karena menyebut poisoning:</p>
<ul>
<li><strong>Context poisoning.</strong> Halusinasi atau fakta yang salah masuk ke dalam konteks dan terus dirujuk berulang kali. Agen Pokemon Gemini 2.5 mengejar tujuan yang mustahil setelah misinformasi tentang status permainan masuk ke dalam catatannya.</li>
<li><strong>Context distraction.</strong> Riwayat tumbuh begitu panjang sehingga model lebih bersandar padanya daripada pada pelatihannya, mengulangi tindakan masa lalu. Breunig mengutip agen Gemini di atas sekitar 100 ribu token (anekdotal) dan sebuah studi Databricks di mana akurasi Llama 3.1 405b mulai menurun di sekitar 32 ribu token.</li>
<li><strong>Context confusion.</strong> Konten yang berlebihan, sering kali terlalu banyak alat, menurunkan kualitas jawaban. Dalam satu studi yang ia kutip, Llama 3.1 8b terkuantisasi gagal dalam sebuah tugas dengan 46 alat yang tersedia dan berhasil dengan 19 alat.</li>
<li><strong>Context clash.</strong> Bagian-bagian konteks saling bertentangan, biasanya upaya yang salah di awal berdampingan dengan informasi yang benar di kemudian hari. Ketika peneliti Microsoft dan Salesforce membagi prompt tolok ukur ke beberapa giliran, performa turun rata-rata 39% (<a href="https://arxiv.org/abs/2505.06120">Laban dkk., 2025</a>).</li>
</ul>
<p>Perlakukan ini sebagai kosakata debugging: buka jejak, baca konteks persis dari langkah yang gagal, dan sebutkan yang mana dari lima ini yang sedang Anda lihat.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Teknik context engineering yang berhasil<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hampir setiap teknik melakukan salah satu dari empat hal: menulis konteks keluar dari jendela, memilihnya kembali masuk, mengompresnya, atau mengisolasinya di jendela terpisah. Pengelompokan ini berasal dari <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Rekayasa Konteks untuk Agen</em></a> milik LangChain (2 Juli 2025); panduan Anthropic menggambarkan rangkaian yang sama sebagai kompaksi, pencatatan, sub-agen, dan pengambilan tepat waktu.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Peta empat kolom tentang teknik: menulis (catatan terstruktur, penulisan memori, keluaran alat yang dipindahkan, file aturan), memilih (pemuatan tepat waktu, pengetahuan, alat, memori, dan pengambilan kode), mengompres (kompaksi, pembersihan hasil alat, pemangkasan, filter keluaran), mengisolasi (sub-agen, sandbox, field status, pembatasan per-tenant), dengan mode kegagalan yang ditangani masing-masing.</span>
  </span>

<em>Gambar 4. Teknik yang dikelompokkan berdasarkan apa yang mereka lakukan terhadap jendela konteks. Item berwarna teal adalah beban kerja basis data vektor.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Pengambilan dan pemuatan tepat waktu (memilih)</h3><p>Simpan referensi ringan dalam konteks, seperti jalur file, ID, atau kueri pencarian, dan muat kontennya hanya saat agen membutuhkannya. Agen pengkode melakukan ini dengan <code translate="no">grep</code> dan pembacaan file. Untuk apa pun yang tidak dapat dialamatkan dengan nama persis (dokumen desain yang membahas “rate limiting” tanpa menggunakan istilah pencarian Anda, memori dari tiga minggu lalu, alat yang tepat di antara 200 alat), Anda memerlukan pengambilan semantik: sematkan kueri, cari indeks, dan masukkan beberapa hasil teratas ke dalam konteks. Pengambilan hibrida yang menggabungkan vektor padat dengan pencarian teks lengkap BM25 menangkap baik parafrase maupun pengidentifikasi eksak.</p>
<p>Pengambilan juga merupakan perbaikan utama untuk kebingungan. Potongan yang lebih sedikit dan lebih relevan mengalahkan potongan yang lebih banyak.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Kompaksi dan perangkuman (mengompres)</h3><p>Ketika riwayat mendekati ambang batas, rangkumlah dan lanjutkan dari ringkasan tersebut. Anthropic merekomendasikan untuk memulai dengan bentuk yang paling ringan: membersihkan hasil alat lama yang sudah ditindaklanjuti oleh agen. Kompaksi bersifat lossy (mengurangi informasi), dan ringkasan yang buruk dapat meracuni setiap langkah berikutnya, jadi simpan giliran terbaru secara verbatim, pertahankan keputusan dan pertanyaan terbuka secara eksplisit, dan uji prompt perangkum Anda terhadap jejak (trace) dengan cara yang sama seperti Anda menguji hal lainnya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Sebelum dan sesudah kompaksi: pada pemicu 75%, jendela berisi instruksi, pengetahuan, giliran lama yang panjang secara verbatim, dan hasil alat yang sudah digunakan; setelah membersihkan hasil alat yang telah dikonsumsi dan merangkum giliran yang lebih lama, jendela berisi ringkasan singkat keputusan dan pertanyaan terbuka, referensi ke hasil yang dibersihkan, giliran terbaru secara verbatim, dan ruang kosong</span>
  </span>

<em>Gambar 5. Kompaksi, langkah paling ringan terlebih dahulu. Tinggi bersifat ilustratif.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Sub-agen dan isolasi (mengisolasi)</h3><p>Berikan tugas yang terfokus kepada sub-agen dengan jendela bersihnya sendiri dan biarkan ia mengembalikan hanya hasil yang diringkas. Anthropic melaporkan bahwa sub-agen yang menjelajah dengan puluhan ribu token biasanya mengembalikan 1.000 hingga 2.000 token kepada agen utama. Isolasi adalah perbaikan terkuat untuk benturan: upaya yang gagal tetap berada di jendela sub-agen dan tidak pernah mencapai jendela utama. Biayanya adalah lebih banyak total token dan risiko kehilangan detail saat serah terima.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Seorang agen utama mengirimkan tugas terfokus ke tiga sub-agen (cari basis kode, baca dokumen desain, reproduksi kegagalan); masing-masing menjelajah di jendelanya sendiri dengan puluhan ribu token dan mengembalikan hasil 1.000 hingga 2.000 token, sehingga jalan buntu tidak pernah mencapai jendela utama</span>
  </span>

<em>Gambar 6. Isolasi dengan sub-agen.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Pemilihan alat melalui pengambilan (memilih)</h3><p>Alih-alih mengirim setiap skema alat pada setiap panggilan, indeks deskripsi alat dan ambil beberapa yang cocok dengan permintaan saat ini. Makalah RAG-MCP melaporkan akurasi pemilihan alat sebesar 43,13% dibandingkan baseline 13,62% ketika daftar alat lengkap ada di prompt, sambil mengurangi token prompt lebih dari setengahnya (<a href="https://arxiv.org/abs/2505.03275">Gan dan Sun, Mei 2025</a>). Gabungkan kecocokan semantik dengan filter keras: izin, tenant, tingkat risiko. Desain di bawah ini menunjukkan caranya.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Catatan terstruktur (menulis)</h3><p>Biarkan agen menyimpan rencana dan catatan kerjanya di luar jendela dan membacanya kembali saat diperlukan. Catatan bertahan melalui kompaksi, dan scratchpad menjadi catatan kecil yang ditulis ulang oleh agen, bukan transkrip yang terus bertambah. Untuk memori yang harus bertahan lintas sesi, tulis fakta yang tahan lama ke penyimpanan dengan provensi (siapa, kapan, dari sumber mana) sehingga catatan yang salah dapat ditemukan dan dihapus. <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Artikel memori agen</a> kami menunjukkan desain Milvus untuk ini: log peristiwa append-only dan wiki terkurasi yang dibangun ulang secara offline.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Mencocokkan teknik dengan kegagalan</h3><table>
<thead>
<tr><th>Gejala pada jejak</th><th>Kemungkinan mode kegagalan</th><th>Hal pertama yang harus dicoba</th></tr>
</thead>
<tbody>
<tr><td>Alat yang salah dipilih, atau alat yang dihalusinasi dari nama yang mirip</td><td>Kebingungan</td><td>Ambil top-k alat; perketat deskripsi alat</td></tr>
<tr><td>Agen mengulangi tindakan yang sudah dicoba</td><td>Distraksi</td><td>Bersihkan hasil alat yang sudah digunakan; kompaksi lebih awal</td></tr>
<tr><td>Agen mengutip “fakta” yang berasal dari kesalahannya sendiri sebelumnya</td><td>Peracunan</td><td>Validasi sebelum menulis catatan atau memori; mulai ulang dari ringkasan yang bersih</td></tr>
<tr><td>Jawaban akhir mencampur tebakan salah awal dengan bukti kemudian</td><td>Benturan</td><td>Pangkas upaya yang gagal; dorong eksplorasi ke sub-agen</td></tr>
<tr><td>Kualitas menurun seiring sesi semakin panjang, tanpa satu item buruk tertentu</td><td>Pembusukan</td><td>Turunkan ambang kompaksi; ambil lebih sedikit potongan yang lebih baik</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Cara menganggarkan token di seluruh jendela konteks<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Berikan setiap komponen anggaran token yang eksplisit, ukur terhadap anggaran tersebut pada setiap panggilan, dan sisihkan ruang cadangan untuk keluaran dan lonjakan. Tanpa anggaran, bagian yang bertambah (hasil alat dan riwayat) secara diam-diam mendesak bagian yang penting (instruksi dan bukti yang diambil).</p>
<p>Berikut adalah contoh perhitungan untuk jendela 128K-token. Alokasi ini adalah titik awal untuk menyesuaikan dari jejak Anda sendiri, bukan optimal terukur.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Batang bertumpuk berskala dari jendela 128K-token: instruksi 2K, definisi alat 4K, pengetahuan yang diambil 24K, memori 3K, status percakapan 16K, scratchpad 3K, hasil alat saat ini 20K, cadangan keluaran 16K, dan ruang cadangan 40K, dengan pemicu kompaksi pada 96K.</span>
  </span>

<em>Gambar 7. Contoh anggaran token, digambar dengan skala proporsional. Kompaksi dipicu pada 75% jendela.</em></p>
<table>
<thead>
<tr><th>Komponen</th><th style="text-align:right">Anggaran (token)</th><th style="text-align:right">Porsi</th><th>Cara tetap sesuai anggaran</th></tr>
</thead>
<tbody>
<tr><td>Instruksi</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>Prompt sistem singkat; detail dalam file yang dimuat sesuai permintaan</td></tr>
<tr><td>Definisi alat</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>Top-k alat yang diambil, bukan semua alat yang terhubung</td></tr>
<tr><td>Pengetahuan yang diambil</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>Pencarian hibrida, 8-12 potongan yang diperingkat ulang</td></tr>
<tr><td>Memori</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Difilter berdasarkan pengguna dan kebaruan, dideduplikasi</td></tr>
<tr><td>Status percakapan</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>Ringkasan berjalan plus beberapa giliran terakhir secara verbatim</td></tr>
<tr><td>Scratchpad / rencana</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Satu catatan yang ditulis ulang oleh agen</td></tr>
<tr><td>Hasil alat saat ini</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>Pangkas keluaran besar; bersihkan setelah digunakan</td></tr>
<tr><td>Cadangan keluaran</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, termasuk penalaran</td></tr>
<tr><td>Ruang cadangan</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>Menyerap lonjakan; kompaksi dipicu sebelum batas</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Hitung dengan penghitung token penyedia Anda dan catat angka per komponen pada setiap jejak, alih-alih memperkirakan. Tulis ambang batas sebagai aturan yang dapat ditegakkan (“kompaksi pada 75%”, “paling banyak 12 potongan yang diambil”), bukan sebagai “jaga konteks tetap kecil”. Ruang cadangan memang disengaja: mengingat pembusukan konteks, 30% terakhir yang kosong lebih murah daripada men-debug apa yang terjadi saat penuh. Kami belum memublikasikan angka terukur per komponen; catat angka Anda sendiri dan sesuaikan alokasi dari angka tersebut.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Di mana pencarian vektor berperan dalam rekayasa konteks?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pencarian vektor adalah langkah “memilih” untuk apa pun yang tidak dapat Anda cari berdasarkan kunci eksak. Dalam sistem agen, pencarian ini muncul di empat tempat, yang semuanya melayani bagian dinamis per langkah dari anggaran di atas.</p>
<table>
<thead>
<tr><th>Penggunaan</th><th>Yang diindeks</th><th>Filter yang biasanya Anda perlukan</th><th>Catatan</th></tr>
</thead>
<tbody>
<tr><td>Pengambilan alat</td><td>Nama alat + deskripsi</td><td>Izin, tingkat risiko, tenant</td><td>Keuntungan terbesar setelah Anda melewati beberapa lusin alat</td></tr>
<tr><td>Pengambilan pengetahuan</td><td>Potongan dokumen, tiket, dan wiki</td><td>Produk, versi, tingkat akses</td><td>Hibrida padat + BM25 membantu dengan pengidentifikasi eksak</td></tr>
<tr><td>Pengambilan memori</td><td>Fakta, keputusan, ringkasan episode</td><td>ID pengguna, rentang waktu</td><td>Lihat <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artikel memori agen</a></td></tr>
<tr><td>Pencarian kode</td><td>Fungsi dan potongan file</td><td>Repo, cabang, jalur</td><td>Melengkapi <code translate="no">grep</code>, tidak menggantikannya</td></tr>
</tbody>
</table>
<p>Dua properti lebih penting daripada kecepatan mentah di sini. Pertama, <strong>pencarian terfilter</strong>: pengambilan untuk agen hampir selalu membawa lingkup (pengguna ini, tenant ini, alat hanya-baca), dan <a href="https://milvus.io/docs/filtered-search.md">pencarian terfilter di Milvus</a> menerapkan filter skalar sebagai bagian dari kueri vektor. Untuk memori per pengguna dalam skala besar, <a href="https://milvus.io/docs/use-partition-key.md">partition key</a> dan <a href="https://milvus.io/docs/multi_tenancy.md">strategi multi-tenancy</a> menjaga data setiap tenant tetap terpisah. Kedua, <strong>pengambilan hibrida</strong>: Milvus dapat menjalankan pencarian padat dan sparse (BM25) dalam satu permintaan dan menggabungkannya dengan reranker seperti RRF, seperti yang dijelaskan dalam <a href="https://milvus.io/docs/multi-vector-search.md">pencarian hibrida multi-vektor</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Cara membangun langkah seleksi di Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Langkah seleksi adalah sebuah layanan kecil yang berjalan sebelum setiap pemanggilan model: layanan ini menentukan alat, dokumen, dan memori mana yang masuk ke dalam jendela, serta menegakkan anggaran token yang disebutkan di atas. Berikut adalah salah satu cara untuk membangunnya dengan Milvus sebagai satu-satunya penyimpanan. Ini adalah desain referensi, bukan sistem yang sudah di-benchmark.</p>
<h3 id="Architecture" class="common-anchor-header">Arsitektur</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Arsitektur perakit konteks: untuk setiap langkah agen, sebuah kueri dibangun dari pesan pengguna dan langkah rencana saat ini; perakit mengambil alat dari koleksi tool_registry dengan filter kebijakan, pengetahuan dari koleksi knowledge_chunks dengan pencarian hibrida dan pencocokan kata kunci, serta memori dari koleksi memory_wiki dan memory_events; langkah anggaran menjaga setiap komponen di bawah batas token-nya, mengurutkan bagian yang stabil lebih dulu, dan mengirim konteks yang telah disusun ke model sambil mencatat jumlah token per komponen</span>
  </span>

<em>Gambar 8. Perakit konteks di Milvus. Konseptual.</em></p>
<p>Untuk setiap langkah, perakit:</p>
<ol>
<li><strong>Membangun sebuah kueri</strong> dari pesan terbaru pengguna dan langkah rencana agen saat ini, bukan dari seluruh riwayat.</li>
<li><strong>Memilih alat</strong> dari <code translate="no">tool_registry</code>, disaring berdasarkan kebijakan.</li>
<li><strong>Memilih pengetahuan</strong> dari <code translate="no">knowledge_chunks</code>, berdasarkan makna dan identifikator pasti.</li>
<li><strong>Memilih memori</strong> dari dua koleksi memori yang dijelaskan dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memori Agen Setelah Esai “Dreaming” dari Anthropic</a>: cari wiki untuk arahan, grep event log untuk detail.</li>
<li><strong>Menerapkan anggaran</strong>: setiap komponen dipotong hingga batasnya, bagian yang stabil diletakkan lebih dulu agar prefix caching berfungsi, dan jumlah token per komponen dicatat dalam trace.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Skema</h3><p><code translate="no">tool_registry</code>, satu baris per alat yang dapat dipanggil:</p>
<table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, kunci utama</td><td>Server ditambah nama alat, sehingga pendaftaran ulang server melakukan upsert, bukan duplikasi</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Server MCP atau grup fungsi tempat alat tersebut berada</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, analyzer dan match aktif</td><td>Nama dan deskripsi; masukan untuk BM25 dan pencocokan kata kunci</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding dari <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Dihasilkan oleh <a href="https://milvus.io/docs/full-text-search.md">fungsi BM25</a> Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> atau <code translate="no">write</code>; filter kebijakan utama</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY of VARCHAR</td><td>Peran atau tenant agen mana yang boleh melihat alat ini</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Menonaktifkan alat tanpa menghapusnya</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Token yang dihabiskan oleh definisi lengkap dalam prompt, dihitung sekali saat pendaftaran</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>Definisi alat lengkap yang diberikan kepada model</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, satu baris per chunk dokumentasi, tiket, atau kode:</p>
<table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, kunci utama</td><td>ID dokumen ditambah posisi chunk</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Dari mana chunk berasal, untuk kutipan dan injeksi ulang</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filter lingkup; versi lama tetap dapat dicari tetapi tidak masuk hasil default</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Siapa yang boleh melihatnya; disaring pada setiap kueri</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyzer dan match aktif</td><td>Chunk; masukan untuk BM25 dan pencocokan kata kunci</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vektor</td><td>Embedding dan BM25 untuk pencarian hibrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>Kode error, nomor tiket, dan nama simbol yang diekstrak saat injeksi, untuk pencarian pasti</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Token yang dihabiskan chunk, dihitung saat injeksi</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Kesegaran, untuk tie-break dan pemeriksaan konten basi</td></tr>
</tbody>
</table>
<p>Dua kolom melakukan sebagian besar pekerjaan. <strong><code translate="no">token_count</code> dan <code translate="no">token_cost</code></strong> memungkinkan perakit mengisi anggaran dengan menjumlahkan angka tersimpan alih-alih melakukan tokenisasi kandidat pada setiap pemanggilan. <strong>Kolom-kolom kebijakan</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) mengubah izin menjadi <a href="https://milvus.io/docs/filtered-search.md">pencarian tersaring</a>: langkah diagnostik yang menyaring <code translate="no">risk == "read"</code> tidak akan pernah melihat alat write, sekalipun deskripsinya mirip. Untuk banyak tenant, <a href="https://milvus.io/docs/use-partition-key.md">partition key</a> pada field tenant dan <a href="https://milvus.io/docs/multi_tenancy.md">strategi multi-tenancy</a> menjaga data setiap tenant tetap terpisah.</p>
<h3 id="Write-path" class="common-anchor-header">Jalur tulis</h3><ul>
<li><strong>Alat</strong> ditulis saat server MCP terhubung atau berubah. Perakit melakukan embedding pada nama dan deskripsi, menghitung token dari definisi lengkap, dan melakukan upsert berdasarkan <code translate="no">tool_id</code>. Pendaftaran jarang terjadi, jadi proses ini murah.</li>
<li><strong>Pengetahuan</strong> diinjeksi melalui pipeline: chunk, embed, hitung token, insert. Muatan awal yang besar akan lebih cepat jika dilakukan sebagai impor massal (<a href="https://milvus.io/docs/integrate_with_spark.md">Konektor Spark</a> menulis Parquet dan mengimpornya); pembaruan berikutnya berupa insert atau upsert berdasarkan <code translate="no">chunk_id</code>.</li>
<li><strong>Memori</strong> ditulis oleh agen saat bekerja, ke dalam event log yang bersifat append-only, dan dikurasi secara offline. Desain itu dibahas dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artikel memori</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Jalur baca: apa yang terjadi pada setiap langkah</h3><ol>
<li><strong>Alat.</strong> Jalankan <a href="https://milvus.io/docs/multi-vector-search.md">pencarian hibrida</a> (dense plus BM25, digabung dengan RRF) pada <code translate="no">tool_registry</code>, disaring berdasarkan <code translate="no">enabled</code>, <code translate="no">risk</code>, dan peran. Telusuri hasil secara berurutan dan tambahkan alat selama jumlah <code translate="no">token_cost</code> tetap berada di bawah anggaran alat (4.000 token dalam contoh di atas). Selalu sertakan satu meta-alat kecil <code translate="no">search_tools</code>, sehingga agen dapat meminta lebih banyak alat ketika hasil teratas meleset.</li>
<li><strong>Pengetahuan.</strong> Jalankan pencarian hibrida pada <code translate="no">knowledge_chunks</code>, disaring berdasarkan produk, versi, dan tingkat akses. Jika permintaan mengandung identifikator pasti (kode error, nama fungsi, nomor tiket), jalankan juga pencarian literal, sehingga chunk yang memuatnya tidak pernah hilang karena parafrasa yang mendapat skor lebih tinggi. <a href="https://milvus.io/docs/keyword-match.md">Pencocokan kata kunci</a> biasa saja tidak cukup: analyzer dapat memecah <code translate="no">PAY-1042</code> menjadi <code translate="no">pay</code> dan <code translate="no">1042</code> serta mencocokkan salah satu token. Ekstrak identifikator ke dalam <a href="https://milvus.io/docs/array_data_type.md">array field</a> <code translate="no">identifiers</code> saat injeksi dan saring berdasarkan field tersebut, atau gunakan <a href="https://milvus.io/docs/phrase-match.md">phrase match</a> atau pola <code translate="no">LIKE</code> pada teks berindeks NGRAM. Lakukan rerank, lalu tambahkan chunk selama jumlah <code translate="no">token_count</code> tetap berada di bawah anggaran pengetahuan.</li>
<li><strong>Memori.</strong> Cari topik yang relevan di wiki memori, lalu grep event log di dalam event yang disitir oleh halaman tersebut, sesuai anggaran memori.</li>
<li><strong>Susun.</strong> Letakkan instruksi dan definisi alat lebih dulu, karena paling jarang berubah, lalu pengetahuan, memori, status percakapan, dan scratchpad. Catat jumlah token setiap komponen bersama trace.</li>
<li><strong>Padatkan jika perlu.</strong> Jika total melewati pemicu pemadatan (75% dari jendela pada contoh), bersihkan dulu hasil alat yang sudah terpakai, lalu rangkum giliran yang lebih lama.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Contoh kerja pengisian anggaran alat 4.000 token: pencarian hibrida memberi peringkat pada alat read-only, alat write dihapus oleh filter, perakit menambahkan biaya token tersimpan sesuai urutan peringkat dan berhenti sebelum alat yang akan melampaui 4.000, sehingga mengirim enam alat dengan total 3.850 token ditambah satu meta-alat search_tools</span>
  </span>

<em>Gambar 9. Mengisi anggaran alat dari biaya token tersimpan. Angka ilustratif.</em></p>
<p>Pola yang sama juga mencakup pencarian kode: indeks fungsi dan potongan file dengan repo, branch, dan path sebagai filter, serta gunakan pencocokan kata kunci untuk nama simbol. Untuk kode terstruktur, indeks simbol dan <code translate="no">grep</code> polos masih menjadi langkah pertama yang paling murah; pencarian semantik layak digunakan di repositori besar atau yang belum dikenal. Rangkuman kami tentang <a href="https://milvus.io/blog/claude-code-context-management-tools.md">perkakas sumber terbuka untuk manajemen konteks Claude Code</a> membandingkan kedua pendekatan tersebut.</p>
<p><strong>Mengapa perlu melakukan retrieval alat sama sekali?</strong> Dengan belasan alat, Anda bisa mengirim semuanya. Pola ini mulai membuahkan hasil setelah server MCP yang terhubung membawa Anda ke puluhan atau ratusan alat, dan dari situlah hasil kebingungan di atas berasal. Kami belum menjalankan benchmark pemilihan alat sendiri, jadi angka RAG-MCP di atas adalah referensi publik terbaik untuk seberapa besar efeknya.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Daftar periksa untuk rekayasa konteks dalam produksi<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Catat log konteks yang telah disusun untuk setiap pemanggilan model, dengan jumlah token per komponen.</li>
<li>Beri anggaran pada setiap komponen; padatkan jauh di bawah ukuran jendela.</li>
<li>Letakkan konten yang stabil lebih dulu agar prefix caching berfungsi.</li>
<li>Lakukan retrieval alat, dokumen, dan memori per langkah, dengan filter lingkup.</li>
<li>Bersihkan hasil alat yang sudah terpakai; pindahkan output besar keluar dari jendela dan simpan referensinya.</li>
<li>Validasi sebelum menulis ke catatan atau memori, dan simpan jejak asal-usul (provenance).</li>
<li>Serahkan eksplorasi yang berisik ke sub-agen.</li>
<li>Klasifikasikan kegagalan (pembusukan, peracunan, gangguan, kebingungan, bentrokan) sebelum mengubah prompt.</li>
</ol>
<p>Agen yang berjalan lintas sesi juga memerlukan memori yang tahan lama, yang merupakan masalah penyimpanan sekaligus masalah konteks. <strong><a href="https://cloud.zilliz.com/signup">Bangun langkah seleksi dan memori agen di Zilliz Cloud — tier gratis</a></strong>, atau jalankan <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> secara lokal di Docker.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Apa itu rekayasa konteks secara sederhana?</h3><p>Rekayasa konteks adalah memilih apa yang dilihat model AI setiap kali dipanggil. Bagi sebuah agen, itu berarti memilih instruksi, definisi alat, dokumen yang diambil, memori, riwayat percakapan, dan catatan yang masuk ke jendela konteks, serta mengeluarkan semua hal lainnya. Tujuannya adalah memberi model informasi yang cukup agar langkah berikutnya berhasil tanpa menguburnya dalam token yang tidak relevan atau kontradiktif.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">Apakah rekayasa konteks menggantikan rekayasa prompt?</h3><p>Tidak. Rekayasa prompt adalah bagian dari rekayasa konteks. Anda tetap memerlukan instruksi yang jelas dan terstruktur dengan baik, tetapi dalam sistem agen, instruksi biasanya hanya sebagian kecil dari token. Sebagian besar konteks adalah definisi alat, data yang diambil, dan riwayat, sehingga sebagian besar masalah kualitas berasal dari apa yang dipilih dan dipertahankan, yang merupakan bagian rekayasa konteks dari pekerjaan tersebut.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Apa itu pembusukan konteks?</h3><p>Pembusukan konteks adalah penurunan akurasi LLM seiring bertambahnya panjang masukan, bahkan ketika tugasnya tetap sederhana. Chroma menciptakan istilah ini dalam laporan teknis Juli 2025 yang menguji 18 model dan menemukan bahwa kinerja menjadi kurang andal dengan masukan yang lebih panjang dan konten yang mengganggu. Pelajaran praktisnya adalah mengirim lebih sedikit token yang lebih relevan daripada mengandalkan jendela konteks yang besar. Kita bahas lebih dalam di <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Menjaga Agen AI Tetap Berpijak</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Seberapa besar seharusnya konteks agen saya?</h3><p>Ukurlah berdasarkan anggaran, bukan berdasarkan batas maksimum model. Titik awal yang dapat digunakan adalah dengan mengalokasikan batas token eksplisit per komponen (instruksi, alat, pengetahuan yang diambil, memori, riwayat, catatan, keluaran) dan memicu pemadatan sekitar 70-80% dari jendela, menyisakan sisanya sebagai ruang cadangan. Lalu ukur jumlah token aktual per komponen dalam jejak Anda dan sesuaikan dari sana.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Bagaimana basis data vektor membantu rekayasa konteks?</h3><p>Basis data vektor menangani langkah “memilih” untuk konten yang tidak dapat dicari berdasarkan kunci yang tepat. Basis data ini mengambil beberapa alat, potongan dokumen, cuplikan kode, atau memori yang relevan untuk langkah saat ini, yang difilter berdasarkan pengguna, penyewa, atau izin, sehingga hanya konten tersebut yang mencapai model. Ini menjaga bagian dinamis dari konteks tetap kecil, yang mengatasi kebingungan konteks dan pembusukan konteks.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Haruskah saya menggunakan sub-agen atau pemadatan untuk tugas yang panjang?</h3><p>Gunakan pemadatan ketika riwayat satu agen bertambah tetapi pekerjaannya merupakan satu alur tunggal; ini menjaga kontinuitas dengan mengorbankan sebagian detail. Gunakan sub-agen ketika tugas memiliki bagian-bagian yang dapat dipisahkan, seperti mencari basis kode atau membaca banyak dokumen, karena setiap sub-agen menjelajah dalam jendela yang bersih dan hanya mengembalikan hasil singkat. Banyak agen produksi menggunakan keduanya.</p>
