---
id: context-engineering-guide.md
title: 'Rekayasa Konteks untuk Agen AI: Panduan Praktis'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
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
  mengapa konteks agen gagal, anggaran token, dan cara membangun langkah pilih
  di Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Rekayasa konteks adalah pekerjaan menentukan token mana yang dilihat LLM pada setiap panggilan: instruksi, definisi alat, pengetahuan yang diambil, memori, status percakapan, dan catatan. Rekayasa prompt menyetel kata-kata dari satu instruksi; rekayasa konteks membangun sistem yang merakit, memangkas, dan menyegarkan semua yang ada di sekitarnya, langkah demi langkah, dalam anggaran token yang tetap.</strong></p>
<p><em>Terakhir diperbarui: November 2026</em></p>
<p>Sebuah agen yang berjalan selama 50 langkah membuat 50 panggilan model, masing-masing dengan konteks yang berbeda. Banyak kegagalan agen bukan karena “modelnya tidak cukup pintar” melainkan “modelnya diperlihatkan hal yang salah”: 40 skema alat yang tidak dibutuhkannya, error basi dari langkah 3, ringkasan yang menghilangkan satu batasan yang paling penting. Panduan ini membahas apa saja yang masuk ke dalam konteks agen, bagaimana konteks tersebut gagal, perbaikannya, contoh anggaran token, dan cara membangun langkah seleksi di <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: skema, jalur tulis, dan jalur baca per langkah.</p>
<p><strong>Poin-poin utama</strong></p>
<ul>
<li>Rekayasa konteks menentukan <em>apa yang dilihat model</em>; rekayasa prompt menentukan <em>bagaimana satu instruksi dirangkai</em>. Yang pertama mencakup yang kedua.</li>
<li>Konteks yang lebih panjang tidak gratis. Chroma mengukur penurunan akurasi seiring bertambahnya input pada 18 model, bahkan pada tugas-tugas sederhana (<a href="https://www.trychroma.com/research/context-rot">Chroma, Juli 2025</a>).</li>
<li>Konteks yang buruk gagal dalam pola-pola yang bernama: pembusukan (rot), peracunan (poisoning), pengalihan perhatian (distraction), kebingungan (confusion), dan benturan (clash). Masing-masing memiliki perbaikan yang berbeda.</li>
<li>Sebagian besar teknik terbagi dalam empat gerakan: menulis konteks ke luar, memilihnya kembali, mengompresnya, atau mengisolasinya di jendela terpisah.</li>
<li>Beri setiap komponen anggaran token dan sisakan ruang cadangan. Retrieval (alat, dokumen, memori, kode) adalah cara Anda menjaga bagian-bagian dinamis tetap kecil.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Apa itu rekayasa konteks?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Rekayasa konteks adalah praktik mengkurasi seluruh rangkaian token yang diterima LLM pada saat inferensi agar langkah berikutnya kemungkinan besar berhasil. Anthropic menggambarkannya sebagai strategi untuk “mengkurasi dan memelihara rangkaian token yang optimal” selama inferensi (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 September 2025</a>).</p>
<p>Istilah ini menyebar pada Juni 2025. CEO Shopify, Tobi Lütke, <a href="https://x.com/tobi/status/1935533422589399127">menulis</a> bahwa ia lebih menyukai “context engineering” daripada prompt engineering karena istilah tersebut menamai keterampilan inti dengan lebih baik: memberikan model segala yang dibutuhkannya agar tugasnya dapat diselesaikan secara masuk akal. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">setuju seminggu kemudian</a>, menggambarkan aplikasi LLM industri sebagai pengisi jendela konteks dengan informasi yang tepat untuk langkah berikutnya.</p>
<p>Hal ini lebih penting bagi agen daripada chatbot karena adanya perulangan: agen merakit konteks pada setiap panggilan alat, dan setiap hasil alat menjadi masukan untuk panggilan berikutnya. Apa pun yang Anda biarkan masuk akan berlipat ganda.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Perbandingan: rekayasa prompt menyetel satu panggilan (instruksi, model, jawaban); rekayasa konteks membangun ulang konteks pada setiap langkah perulangan agen, di mana instruksi tetap, alat, pengetahuan, dan memori dipilih ulang setiap langkah, dan setiap hasil alat ditambahkan ke status langkah berikutnya</span>
  </span>

<em>Gambar 1. Satu prompt versus konteks yang dibangun ulang pada setiap langkah. Konseptual.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Rekayasa konteks vs rekayasa prompt: apa perbedaannya?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Rekayasa prompt mengoptimalkan teks instruksi. Rekayasa konteks mengoptimalkan keseluruhan masukan dan sistem yang menghasilkannya. Anda tetap menulis prompt yang baik di dalam sistem yang direkayasa konteksnya; Anda hanya berhenti mengharapkan prompt membawa informasi yang tidak dapat ditampungnya.</p><table>
<thead>
<tr><th></th><th>Rekayasa prompt</th><th>Rekayasa konteks</th></tr>
</thead>
<tbody>
<tr><td>Pertanyaan inti</td><td>Bagaimana saya harus merumuskan ini?</td><td>Apa yang harus model lihat pada langkah ini?</td></tr>
<tr><td>Unit kerja</td><td>Satu prompt atau templat</td><td>Setiap panggilan model dalam run multi-langkah</td></tr>
<tr><td>Input utama</td><td>Instruksi, contoh, format keluaran</td><td>Instruksi + alat + data yang diambil + memori + riwayat + catatan</td></tr>
<tr><td>Kegagalan umum</td><td>Instruksi yang ambigu atau kurang spesifik</td><td>Fakta yang hilang, token yang tidak relevan, status yang usang atau kontradiktif</td></tr>
<tr><td>Alat yang Anda gunakan</td><td>Templat prompt, contoh few-shot, evaluasi</td><td>Retrieval, pencarian vektor, perangkum, penyimpanan memori, sub-agen, penghitung token, jejak</td></tr>
<tr><td>Cara Anda men-debug</td><td>Tulis ulang dan jalankan ulang prompt</td><td>Periksa konteks yang telah disusun dalam sebuah jejak, lalu perbaiki pipeline yang menyusunnya</td></tr>
</tbody>
</table>
<p>Aturan praktis: jika tugas dapat diselesaikan dengan informasi yang dapat Anda tempelkan ke dalam satu prompt, rekayasa prompt sudah cukup. Begitu agen membutuhkan pengetahuan eksternal, kesinambungan antar giliran, atau lebih banyak alat daripada yang dapat ditampung dengan nyaman, bottleneck bergeser ke konteks.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Apa yang masuk ke dalam jendela konteks agen?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Jendela konteks agen memiliki enam bagian, ditambah ruang yang dicadangkan untuk jawaban. Sebagian bersifat statis dan jarang berubah; sisanya disusun per langkah oleh kode Anda.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagram jendela konteks agen: file prompt, registri alat, indeks pengetahuan, penyimpanan memori, log sesi, dan penyimpanan catatan memberi masukan kepada enam blok bertumpuk di dalam jendela (instruksi, definisi alat, pengetahuan yang diambil, memori, status percakapan, papan coretan) dengan ruang keluaran yang dicadangkan di bagian bawah.</span>
  </span>

<em>Gambar 2. Enam bagian konteks agen dan dari mana masing-masing berasal. Bagian berwarna toska biasanya dilayani oleh indeks vektor.</em></p>
<ol>
<li><strong>Instruksi.</strong> Prompt sistem, peran, aturan, format keluaran, dan file proyek seperti <code translate="no">AGENTS.md</code> atau <code translate="no">CLAUDE.md</code>. Stabil sepanjang sesi, jadi letakkan di awal: penyedia yang mendukung cache prompt akan menggunakan kembali prefiks yang tidak berubah.</li>
<li><strong>Definisi alat.</strong> Nama, deskripsi, dan skema JSON untuk setiap alat yang dapat dipanggil. Ini mudah diremehkan: hubungkan beberapa server MCP dan Anda dapat mengirim puluhan skema pada setiap panggilan.</li>
<li><strong>Pengetahuan yang diambil.</strong> Dokumentasi, tiket, potongan kode, baris basis data yang diambil untuk langkah ini.</li>
<li><strong>Memori.</strong> Fakta dan preferensi yang bertahan melampaui sesi: apa yang diputuskan pengguna minggu lalu, pendekatan mana yang sudah gagal. Kami membahas sisi penyimpanan dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memori Agen Setelah Esai “Dreaming” dari Anthropic</a>.</li>
<li><strong>Status percakapan.</strong> Giliran pengguna, pesan agen sendiri, panggilan alat, dan hasil alat. Ini adalah bagian yang bertambah setiap giliran.</li>
<li><strong>Papan coretan.</strong> Rencana agen, daftar tugas, dan catatan kerja, idealnya disimpan sebagai satu catatan yang dapat ditulis ulang alih-alih tersebar di seluruh riwayat.</li>
</ol>
<p>Ruang yang tersisa adalah untuk keluaran model, termasuk token penalaran. Jangan pernah berencana mengisi jendela hingga 100%.</p><h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Mengapa konteks panjang gagal?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Konteks panjang gagal karena model tidak menggunakan setiap token secara setara, dan karena token buruk, begitu berada dalam jendela, terus memengaruhi langkah-langkah berikutnya. Lima mode kegagalan yang disebutkan mencakup sebagian besar hal yang salah.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Lima kartu yang menjelaskan mode kegagalan konteks: context rot (akurasi menurun saat input bertambah), poisoning, distraction, confusion, dan clash, masing-masing dengan contoh dan solusinya.</span>
  </span>

<em>Gambar 3. Context rot adalah efek umum dari panjangnya konteks; keempat lainnya menggambarkan jenis token buruk apa yang masuk.</em></p>
<p><strong>Context rot.</strong> Istilah ini berasal dari laporan teknis Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 Juli 2025). Di 18 model, performa menjadi kurang andal seiring bertambahnya panjang input, bahkan pada tugas pengambilan sederhana. Distraktor memperburuknya, dan pada LongMemEval setiap model mendapat skor lebih tinggi pada prompt terfokus sekitar 300 token dibandingkan prompt lengkap sekitar 113 ribu token. Hasil yang lebih lama menunjuk ke arah yang sama: model mengambil informasi di awal dan akhir input panjang lebih baik daripada di tengah (<a href="https://arxiv.org/abs/2307.03172">Liu dkk., "Lost in the Middle", 2023</a>). Untuk pembahasan lebih dalam tentang mengapa rot terjadi dan strategi pengambilan untuk melawannya, lihat <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded: Context Engineering Strategies that Prevent Context Rot</a>.</p>
<p>Empat nama lainnya berasal dari tulisan Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22 Juni 2025), yang mengkredit laporan DeepMind Gemini 2.5 untuk menyoroti poisoning:</p>
<ul>
<li><strong>Context poisoning.</strong> Halusinasi atau fakta salah masuk ke dalam konteks dan terus dirujuk berulang kali. Agen Pokemon Gemini 2.5 mengejar tujuan yang mustahil setelah informasi keliru tentang status permainan masuk ke catatannya.</li>
<li><strong>Context distraction.</strong> Riwayat tumbuh begitu panjang sehingga model lebih mengandalkannya daripada pelatihannya, mengulangi tindakan masa lalu. Breunig mengutip agen Gemini setelah sekitar 100k token (anekdotal) dan studi Databricks di mana kebenaran Llama 3.1 405b mulai menurun sekitar 32k token.</li>
<li><strong>Context confusion.</strong> Konten berlebihan, sering kali terlalu banyak alat, menurunkan kualitas jawaban. Dalam salah satu studi yang ia kutip, Llama 3.1 8b terkuantisasi gagal pada tugas dengan 46 alat tersedia dan berhasil dengan 19 alat.</li>
<li><strong>Context clash.</strong> Bagian-bagian dari konteks saling bertentangan, biasanya upaya awal yang salah berdampingan dengan informasi benar yang muncul belakangan. Ketika peneliti Microsoft dan Salesforce membagi prompt benchmark ke beberapa giliran, performa turun rata-rata 39% (<a href="https://arxiv.org/abs/2505.06120">Laban dkk., 2025</a>).</li>
</ul>
<p>Perlakukan ini sebagai kosakata debugging: buka trace, baca konteks persis dari langkah yang gagal, dan sebutkan yang mana dari kelima jenis ini yang sedang Anda hadapi.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Teknik context engineering yang efektif<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hampir setiap teknik melakukan salah satu dari empat hal: menulis konteks keluar dari jendela, memilihnya kembali masuk, mengompresinya, atau mengisolasinya di jendela terpisah. Pengelompokan ini berasal dari <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> milik LangChain (2 Juli 2025); panduan Anthropic menggambarkan set yang sama sebagai compaction, note-taking, sub-agents, dan just-in-time retrieval.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Peta empat kolom teknik: menulis (catatan terstruktur, penulisan memori, output alat yang dipindahkan, berkas aturan), memilih (pemuatan just-in-time, pengambilan pengetahuan, alat, memori, dan kode), mengompres (pemadatan, pembersihan hasil alat, pemangkasan, filter keluaran), mengisolasi (sub-agen, kotak pasir, kolom status, lingkup per-tenant), dengan mode kegagalan yang masing-masing ditangani.</span>
  </span>

<em>Gambar 4. Teknik yang dikelompokkan berdasarkan apa yang mereka lakukan pada jendela konteks. Item berwarna teal adalah beban kerja basis data vektor.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Pengambilan dan pemuatan just-in-time (memilih)</h3><p>Simpan referensi ringan dalam konteks, seperti jalur berkas, ID, atau kueri penelusuran, dan muat kontennya hanya saat agen membutuhkannya. Agen pengodean melakukannya dengan <code translate="no">grep</code> dan pembacaan berkas. Untuk apa pun yang tidak dapat dialamatkan berdasarkan nama persis (dokumen desain yang membahas “rate limiting” tanpa menggunakan istilah pencarian Anda, memori dari tiga minggu lalu, alat yang tepat di antara 200 alat), Anda memerlukan pengambilan semantik: sematkan kueri, cari indeks, dan masukkan beberapa hasil teratas ke dalam konteks. Pengambilan hibrida yang menggabungkan vektor padat dengan <a href="https://milvus.io/docs/full-text-search.md">pencarian teks lengkap BM25</a> menangkap baik parafrase maupun pengidentifikasi persis.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Pemadatan dan peringkasan (mengompres)</h3><p>Ketika riwayat mendekati ambang batas, ringkaslah dan lanjutkan dari ringkasan tersebut. Anthropic merekomendasikan memulai dengan bentuk paling ringan: membersihkan hasil alat lama yang sudah ditindaklanjuti oleh agen. Pemadatan bersifat lossy, dan ringkasan yang buruk dapat meracuni setiap langkah berikutnya, jadi pertahankan putaran terbaru secara verbatim, simpan keputusan dan pertanyaan terbuka secara eksplisit, dan uji prompt peringkas Anda terhadap jejak dengan cara yang sama seperti Anda menguji hal lain.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Sebelum dan sesudah pemadatan: pada pemicu 75% jendela berisi instruksi, pengetahuan, putaran lama yang panjang secara verbatim, dan hasil alat yang sudah digunakan; setelah membersihkan hasil alat yang sudah dikonsumsi dan merangkum putaran lama, jendela berisi ringkasan singkat keputusan dan pertanyaan terbuka, referensi ke hasil yang dibersihkan, putaran terbaru secara verbatim, dan ruang kosong</span>
  </span>

<em>Gambar 5. Pemadatan, langkah paling ringan terlebih dahulu. Tinggi ilustratif.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Sub-agen dan isolasi (mengisolasi)</h3><p>Berikan tugas yang terfokus kepada sub-agen dengan jendela bersihnya sendiri dan mintalah sub-agen tersebut mengembalikan hanya hasil yang diringkas. Anthropic melaporkan bahwa sub-agen yang menjelajah dengan puluhan ribu token biasanya mengembalikan 1.000 hingga 2.000 token kepada agen utama. Isolasi adalah perbaikan terkuat untuk benturan: upaya yang gagal tetap berada di jendela sub-agen dan tidak pernah mencapai jendela utama. Biayanya adalah lebih banyak total token dan risiko kehilangan detail saat serah terima.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Agen utama mengirimkan tugas terfokus kepada tiga sub-agen (mencari basis kode, membaca dokumen desain, mereproduksi kegagalan); masing-masing menjelajah di jendelanya sendiri dengan puluhan ribu token dan mengembalikan hasil 1.000 hingga 2.000 token, sehingga jalan buntu tidak pernah mencapai jendela utama</span>
  </span>

<em>Gambar 6. Isolasi dengan sub-agen.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Pemilihan alat melalui pengambilan (memilih)</h3><p>Alih-alih mengirim setiap skema alat pada setiap panggilan, indeks deskripsi alat dan ambil beberapa yang cocok dengan permintaan saat ini. Makalah RAG-MCP melaporkan akurasi pemilihan alat sebesar 43,13% dibandingkan baseline 13,62% ketika daftar alat lengkap terdapat dalam prompt, sambil memangkas token prompt hingga lebih dari setengahnya (<a href="https://arxiv.org/abs/2505.03275">Gan dan Sun, Mei 2025</a>). Gabungkan pencocokan semantik dengan filter ketat: izin, tenant, tingkat risiko. Desain di bawah ini menunjukkan caranya.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Catatan terstruktur (tulis)</h3><p>Biarkan agen menyimpan rencana dan catatan kerjanya di luar jendela konteks dan membacanya kembali saat diperlukan. Catatan bertahan melalui pemadatan, dan papan catatan menjadi rekaman kecil yang ditulis ulang oleh agen, alih-alih transkrip yang terus bertambah. Untuk memori yang harus bertahan lintas sesi, tulis fakta yang tahan lama ke penyimpanan dengan provenans (siapa, kapan, dari sumber mana) sehingga catatan yang salah dapat ditemukan dan dihapus. <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Artikel memori agen</a> kami menunjukkan desain Milvus untuk ini: log peristiwa yang hanya dapat ditambahkan (append-only) dan wiki terkurasi yang dibangun ulang secara offline.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Menyesuaikan teknik dengan kegagalan</h3><table>
<thead>
<tr><th>Gejala pada jejak</th><th>Kemungkinan mode kegagalan</th><th>Hal pertama yang dicoba</th></tr>
</thead>
<tbody>
<tr><td>Alat yang salah dipilih, atau alat yang dihalusinasi dari nama yang serupa</td><td>Kebingungan</td><td>Ambil top-k alat; perketat deskripsi alat</td></tr>
<tr><td>Agen mengulangi tindakan yang sudah dicobanya</td><td>Distraksi</td><td>Bersihkan hasil alat yang telah digunakan; padatkan lebih awal</td></tr>
<tr><td>Agen mengutip “fakta” yang berasal dari kesalahannya sendiri sebelumnya</td><td>Peracunan</td><td>Validasi sebelum menulis catatan atau memori; mulai ulang dari ringkasan yang bersih</td></tr>
<tr><td>Jawaban akhir mencampur tebakan salah awal dengan bukti yang datang kemudian</td><td>Bentrokan</td><td>Pangkas upaya yang gagal; dorong eksplorasi ke sub-agen</td></tr>
<tr><td>Kualitas menurun seiring sesi semakin panjang, tanpa ada satu item buruk pun</td><td>Pembusukan</td><td>Turunkan ambang pemadatan; ambil lebih sedikit potongan yang lebih baik</td></tr>
</tbody>
</table><h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Cara menganggarkan token di seluruh jendela konteks<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Berikan setiap komponen anggaran token yang eksplisit, ukur terhadap anggaran tersebut pada setiap panggilan, dan sisihkan ruang cadangan untuk output dan lonjakan. Tanpa anggaran, bagian-bagian yang bertambah (hasil alat dan riwayat) secara diam-diam akan mendesak bagian-bagian yang penting (instruksi dan bukti yang diperoleh).</p>
<p>Berikut adalah contoh penerapan untuk jendela 128K token. Alokasi tersebut merupakan titik awal untuk disesuaikan dengan jejak penggunaan Anda sendiri, bukan optimum terukur.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Batang bertumpuk berskala dari jendela token 128K: instruksi 2K, definisi alat 4K, pengetahuan yang diambil 24K, memori 3K, status percakapan 16K, blok catatan 3K, hasil alat saat ini 20K, cadangan keluaran 16K dan ruang kosong 40K, dengan pemicu pemadatan pada 96K.</span>
  </span>

<em>Gambar 7. Contoh anggaran token, digambar sesuai skala. Pemadatan dipicu pada 75% dari jendela.</em></p><table>
<thead>
<tr><th>Komponen</th><th style="text-align:right">Anggaran (token)</th><th style="text-align:right">Porsi</th><th>Cara tetap sesuai anggaran</th></tr>
</thead>
<tbody>
<tr><td>Instruksi</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>Prompt sistem singkat; detail dalam file yang dimuat sesuai permintaan</td></tr>
<tr><td>Definisi alat</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>Top-k alat yang diambil, bukan semua alat yang terhubung</td></tr>
<tr><td>Pengetahuan yang diambil</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>Pencarian hibrida, 8-12 potongan yang diperingkat ulang</td></tr>
<tr><td>Memori</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Difilter berdasarkan pengguna dan kebaruan, dideduplikasi</td></tr>
<tr><td>Status percakapan</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>Ringkasan berjalan ditambah beberapa giliran terakhir secara verbatim</td></tr>
<tr><td>Catatan sementara / rencana</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Satu catatan yang ditulis ulang oleh agen</td></tr>
<tr><td>Hasil alat saat ini</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>Potong output besar; bersihkan setelah digunakan</td></tr>
<tr><td>Cadangan output</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, termasuk penalaran</td></tr>
<tr><td>Ruang cadangan</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>Menyerap lonjakan; kompaksi berjalan sebelum batas</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Hitung dengan penghitung token penyedia Anda dan catat angka per komponen pada setiap trace, daripada memperkirakan. Tulis ambang batas sebagai aturan yang dapat ditegakkan ("padatkan pada 75%", "maksimal 12 potongan yang diambil"), bukan sebagai "jaga konteks tetap kecil". Ruang cadangan memang disengaja: mengingat pembusukan konteks, 30% terakhir yang kosong lebih murah daripada men-debug apa yang terjadi saat terisi. Kami belum memublikasikan angka terukur per komponen; catat angka Anda sendiri dan sesuaikan alokasi dari angka tersebut.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Di mana pencarian vektor berperan dalam rekayasa konteks?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pencarian vektor adalah langkah "pilih" untuk apa pun yang tidak dapat Anda temukan dengan kunci pasti. Dalam sistem agen, pencarian ini muncul di empat tempat, yang semuanya melayani bagian dinamis per langkah dari anggaran di atas.</p>
<table>
<thead>
<tr><th>Penggunaan</th><th>Yang diindeks</th><th>Filter yang biasanya Anda perlukan</th><th>Catatan</th></tr>
</thead>
<tbody>
<tr><td>Pengambilan alat</td><td>Nama + deskripsi alat</td><td>Izin, tingkat risiko, penyewa</td><td>Keuntungan terbesar setelah Anda memiliki lebih dari beberapa lusin alat</td></tr>
<tr><td>Pengambilan pengetahuan</td><td>Potongan dokumen, tiket, dan wiki</td><td>Produk, versi, tingkat akses</td><td>Hibrida dense + BM25 membantu dengan pengidentifikasi yang tepat</td></tr>
<tr><td>Pengambilan memori</td><td>Fakta, keputusan, ringkasan episode</td><td>ID pengguna, rentang waktu</td><td>Lihat <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artikel memori agen</a></td></tr>
<tr><td>Pencarian kode</td><td>Fungsi dan potongan file</td><td>Repo, cabang, jalur</td><td>Melengkapi <code translate="no">grep</code>, tidak menggantikannya</td></tr>
</tbody>
</table>
<p>Dua properti lebih penting daripada kecepatan mentah di sini. Pertama, <strong>pencarian terfilter</strong>: pengambilan untuk agen hampir selalu membawa cakupan (pengguna ini, penyewa ini, alat hanya-baca), dan <a href="https://milvus.io/docs/filtered-search.md">pencarian terfilter di Milvus</a> menerapkan filter skalar sebagai bagian dari kueri vektor. Untuk memori per pengguna dalam skala besar, <a href="https://milvus.io/docs/use-partition-key.md">kunci partisi</a> dan <a href="https://milvus.io/docs/multi_tenancy.md">strategi multi-penyewa</a> menjaga data setiap penyewa tetap terpisah. Kedua, <strong>pengambilan hibrida</strong>: Milvus dapat menjalankan pencarian dense dan sparse (BM25) dalam satu permintaan dan menggabungkannya dengan perangking ulang seperti RRF, seperti yang dijelaskan dalam <a href="https://milvus.io/docs/multi-vector-search.md">pencarian hibrida multi-vektor</a>.</p>
<h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Cara membangun langkah pilih di Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Langkah pemilihan adalah layanan kecil yang berjalan sebelum setiap panggilan model: layanan ini memutuskan alat, dokumen, dan memori mana yang masuk ke dalam jendela, serta menegakkan anggaran token di atas. Di bawah ini adalah salah satu cara untuk membangunnya dengan Milvus sebagai satu-satunya penyimpanan. Ini adalah desain referensi, bukan sistem yang telah diuji tolok ukurnya.</p>
<h3 id="Architecture" class="common-anchor-header">Arsitektur</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Arsitektur perakit konteks: untuk setiap langkah agen, kueri dibangun dari pesan pengguna dan langkah rencana saat ini; perakit mengambil alat dari koleksi tool_registry dengan filter kebijakan, pengetahuan dari koleksi knowledge_chunks dengan pencarian hibrida dan pencocokan kata kunci, serta memori dari koleksi memory_wiki dan memory_events; langkah anggaran menjaga setiap komponen di bawah batas tokennya, mengurutkan bagian yang stabil terlebih dahulu, dan mengirim konteks yang telah dirakit ke model sambil mencatat jumlah token per komponen</span>
  </span>

<em>Gambar 8. Perakit konteks di Milvus. Konseptual.</em></p>
<p>Untuk setiap langkah, perakit:</p>
<ol>
<li><strong>Membangun kueri</strong> dari pesan terbaru pengguna dan langkah rencana agen saat ini, bukan dari seluruh riwayat.</li>
<li><strong>Memilih alat</strong> dari <code translate="no">tool_registry</code>, difilter berdasarkan kebijakan.</li>
<li><strong>Memilih pengetahuan</strong> dari <code translate="no">knowledge_chunks</code>, berdasarkan makna dan pengidentifikasi yang tepat.</li>
<li><strong>Memilih memori</strong> dari dua koleksi memori yang dijelaskan dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memori Agen Setelah Esai “Dreaming” dari Anthropic</a>: cari wiki untuk arahan, grep log peristiwa untuk detail.</li>
<li><strong>Menerapkan anggaran</strong>: setiap komponen dipangkas hingga batasnya, bagian yang stabil didahulukan agar caching prefiks berfungsi, dan jumlah token per komponen dicatat bersama trace.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Skema</h3><p><code translate="no">tool_registry</code>, satu baris per alat yang dapat dipanggil:</p>
<table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, kunci utama</td><td>Server ditambah nama alat, sehingga pendaftaran ulang server melakukan upsert, bukan duplikasi</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Server MCP atau grup fungsi tempat alat tersebut berada</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, analyzer dan pencocokan diaktifkan</td><td>Nama plus deskripsi; masukan untuk BM25 dan pencocokan kata kunci</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding dari <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Dihasilkan oleh <a href="https://milvus.io/docs/full-text-search.md">fungsi BM25</a> Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> atau <code translate="no">write</code>; filter kebijakan utama</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY dari VARCHAR</td><td>Peran atau penyewa agen mana yang boleh melihat alat ini</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Menonaktifkan alat tanpa menghapusnya</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Token yang dibutuhkan definisi lengkap dalam prompt, dihitung sekali saat pendaftaran</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>Definisi alat lengkap yang diberikan kepada model</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, satu baris per potongan dokumentasi, tiket, atau kode:</p><table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, kunci utama</td><td>ID dokumen ditambah posisi potongan</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Dari mana potongan berasal, untuk kutipan dan pengingestian ulang</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filter cakupan; versi lama tetap dapat dicari tetapi berada di luar hasil default</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Siapa yang boleh melihatnya; difilter pada setiap kueri</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, dengan analyzer dan pencocokan diaktifkan</td><td>Potongan; masukan untuk BM25 dan pencocokan kata kunci</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vektor</td><td>Embedding dan BM25 untuk pencarian hibrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>Kode kesalahan, nomor tiket, dan nama simbol yang diekstrak saat pengingestian, untuk pencarian persis</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Token yang dihabiskan potongan, dihitung saat pengingestian</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Kesegaran, untuk pemecah seri dan pemeriksaan konten usang</td></tr>
</tbody>
</table>
<p>Dua kolom melakukan sebagian besar pekerjaan. <strong><code translate="no">token_count</code> dan <code translate="no">token_cost</code></strong> memungkinkan perakit mengisi anggaran dengan menjumlahkan angka yang tersimpan alih-alih melakukan tokenisasi kandidat pada setiap pemanggilan. <strong>Kolom kebijakan</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) mengubah izin menjadi <a href="https://milvus.io/docs/filtered-search.md">pencarian terfilter</a>: langkah diagnostik yang memfilter pada <code translate="no">risk == "read"</code> tidak akan pernah melihat tool tulis, betapa pun mirip deskripsinya. Untuk banyak penyewa, sebuah <a href="https://milvus.io/docs/use-partition-key.md">kunci partisi</a> pada kolom penyewa dan <a href="https://milvus.io/docs/multi_tenancy.md">strategi multi-penyewa</a> menjaga data setiap penyewa tetap terpisah.</p>
<h3 id="Write-path" class="common-anchor-header">Alur penulisan</h3><ul>
<li><strong>Alat</strong> ditulis saat server MCP terhubung atau berubah. Assembler menyematkan nama plus deskripsi, menghitung token dari definisi lengkap, dan melakukan upsert berdasarkan <code translate="no">tool_id</code>. Registrasi jarang terjadi, jadi ini murah.</li>
<li><strong>Pengetahuan</strong> diingesti melalui pipeline: chunk, embed, hitung token, insert. Pemuatan awal yang besar akan lebih cepat sebagai impor massal (<a href="https://milvus.io/docs/integrate_with_spark.md">konektor Spark</a> menulis Parquet dan mengimpornya); pembaruan berikutnya adalah insert atau upsert berdasarkan <code translate="no">chunk_id</code>.</li>
<li><strong>Memori</strong> ditulis oleh agen saat ia bekerja, ke dalam log peristiwa append-only, dan dikurasi secara offline. Desain tersebut dibahas dalam <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artikel memori</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Jalur baca: apa yang terjadi pada setiap langkah</h3><ol>
<li><strong>Alat.</strong> Jalankan <a href="https://milvus.io/docs/multi-vector-search.md">pencarian hibrida</a> (dense plus BM25, digabungkan dengan RRF) pada <code translate="no">tool_registry</code>, difilter berdasarkan <code translate="no">enabled</code>, <code translate="no">risk</code>, dan peran. Telusuri hasil secara berurutan dan tambahkan alat selama jumlah <code translate="no">token_cost</code> tetap di bawah anggaran alat (4.000 token pada contoh di atas). Selalu sertakan satu meta-alat kecil <code translate="no">search_tools</code>, sehingga agen dapat meminta lebih banyak alat ketika hasil teratas tidak cocok.</li>
<li><strong>Pengetahuan.</strong> Jalankan pencarian hibrida pada <code translate="no">knowledge_chunks</code>, difilter berdasarkan produk, versi, dan tingkat akses. Ketika permintaan berisi pengenal yang tepat (kode error, nama fungsi, nomor tiket), jalankan juga pencarian literal, sehingga chunk yang mengandungnya tidak pernah hilang karena parafrase yang mendapat skor lebih tinggi. <a href="https://milvus.io/docs/keyword-match.md">Pencocokan kata kunci</a> biasa saja tidak cukup: penganalisis dapat memecah <code translate="no">PAY-1042</code> menjadi <code translate="no">pay</code> dan <code translate="no">1042</code> dan mencocokkan salah satu token. Ekstrak pengenal ke dalam <a href="https://milvus.io/docs/array_data_type.md">bidang array</a> <code translate="no">identifiers</code> saat ingesti dan filter pada bidang tersebut, atau gunakan <a href="https://milvus.io/docs/phrase-match.md">pencocokan frasa</a> atau pola <code translate="no">LIKE</code> pada teks yang diindeks NGRAM. Peringkat ulang, lalu tambahkan chunk selama jumlah <code translate="no">token_count</code> tetap di bawah anggaran pengetahuan.</li>
<li><strong>Memori.</strong> Cari topik yang relevan di wiki memori, lalu grep log peristiwa di dalam peristiwa yang disitasi halaman tersebut, dalam anggaran memori.</li>
<li><strong>Rakit.</strong> Tempatkan instruksi dan definisi alat terlebih dahulu, karena paling jarang berubah, lalu pengetahuan, memori, status percakapan, dan papan coretan. Catat jumlah token setiap komponen bersama dengan trace.</li>
<li><strong>Padatkan jika perlu.</strong> Jika total melewati pemicu pemadatan (75% dari jendela pada contoh), bersihkan hasil alat yang sudah digunakan terlebih dahulu, lalu rangkum giliran yang lebih lama.</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Contoh pengerjaan pengisian anggaran alat 4.000 token: pencarian hibrida memberi peringkat pada alat hanya-baca, alat tulis dihapus oleh filter, perakit menambahkan biaya token tersimpan sesuai urutan peringkat dan berhenti sebelum alat yang akan melewati 4.000, mengirim enam alat dengan total 3.850 token ditambah meta-alat search_tools" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Contoh pengerjaan pengisian anggaran alat 4.000 token: pencarian hibrida memberi peringkat pada alat hanya-baca, alat tulis dihapus oleh filter, perakit menambahkan biaya token tersimpan sesuai urutan peringkat dan berhenti sebelum alat yang akan melewati 4.000, mengirim enam alat dengan total 3.850 token ditambah meta-alat search_tools</span>
  </span>

<em>Gambar 9. Mengisi anggaran alat dari biaya token tersimpan. Angka ilustratif.</em></p>
<p>Pola yang sama mencakup pencarian kode: indeks fungsi dan potongan file dengan repo, cabang, dan jalur sebagai filter, serta gunakan pencocokan kata kunci untuk nama simbol. Untuk kode terstruktur, indeks simbol dan <code translate="no">grep</code> biasa masih menjadi langkah pertama termurah; pencarian semantik layak digunakan di repositori besar atau yang tidak dikenal. Rangkuman kami tentang <a href="https://milvus.io/blog/claude-code-context-management-tools.md">alat sumber terbuka untuk manajemen konteks Claude Code</a> membandingkan kedua pendekatan tersebut.</p>
<p><strong>Mengapa mengambil alat sama sekali?</strong> Dengan selusin alat, Anda bisa mengirim semuanya. Pola ini menguntungkan begitu server MCP yang terhubung mendorong Anda ke puluhan atau ratusan alat, dan dari situlah hasil kebingungan di atas berasal. Kami belum menjalankan tolok ukur pemilihan alat sendiri, jadi angka RAG-MCP di atas adalah referensi publik terbaik untuk besarnya efek tersebut.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Daftar periksa untuk rekayasa konteks dalam produksi<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Catat konteks yang dirakit untuk setiap panggilan model, dengan jumlah token per komponen.</li>
<li>Beri anggaran pada setiap komponen; padatkan jauh di bawah ukuran jendela.</li>
<li>Letakkan konten yang stabil terlebih dahulu agar cache prefiks berfungsi.</li>
<li>Ambil alat, dokumen, dan memori per langkah, dengan filter ruang lingkup.</li>
<li>Bersihkan hasil alat yang sudah digunakan; pindahkan keluaran besar keluar dari jendela dan simpan referensi.</li>
<li>Validasi sebelum menulis ke catatan atau memori, dan simpan asal-usulnya.</li>
<li>Dorong eksplorasi yang berisik ke sub-agen.</li>
<li>Klasifikasikan kegagalan (pembusukan, peracunan, gangguan, kebingungan, bentrokan) sebelum mengubah perintah.</li>
</ol>
<p>Agen yang berjalan lintas sesi juga membutuhkan memori yang tahan lama, yang merupakan masalah penyimpanan sekaligus masalah konteks. <strong><a href="https://cloud.zilliz.com/signup">Bangun langkah pemilihan dan memori agen di Zilliz Cloud — tingkat gratis</a></strong>, atau jalankan <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> secara lokal di Docker.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Apa itu rekayasa konteks secara sederhana?</h3><p>Rekayasa konteks adalah memilih apa yang dilihat model AI setiap kali dipanggil. Untuk agen, itu berarti memilih instruksi, definisi alat, dokumen yang diambil, memori, riwayat percakapan, dan catatan yang masuk ke jendela konteks, serta mengeluarkan segala hal lainnya. Tujuannya adalah memberikan informasi yang cukup kepada model agar langkah berikutnya berhasil tanpa menguburnya dalam token yang tidak relevan atau kontradiktif.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">Apakah rekayasa konteks menggantikan rekayasa perintah?</h3><p>Tidak. Rekayasa perintah adalah bagian dari rekayasa konteks. Anda masih membutuhkan instruksi yang jelas dan terstruktur baik, tetapi dalam sistem agen, instruksi biasanya hanya sebagian kecil dari token. Sebagian besar konteks adalah definisi alat, data yang diambil, dan riwayat, sehingga sebagian besar masalah kualitas berasal dari apa yang dipilih dan disimpan, yang merupakan bagian rekayasa konteks dari pekerjaan tersebut.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Apa itu pembusukan konteks?</h3><p>Context rot adalah penurunan akurasi LLM seiring bertambahnya panjang input, bahkan ketika tugasnya tetap sederhana. Chroma menciptakan istilah ini dalam laporan teknis Juli 2025 yang menguji 18 model dan menemukan bahwa kinerja menjadi kurang andal dengan input yang lebih panjang dan dengan konten yang mengganggu. Pelajaran praktisnya adalah mengirim token yang lebih sedikit dan lebih relevan daripada mengandalkan jendela konteks yang besar. Kami membahasnya lebih dalam di <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Menjaga Agen AI Tetap Membumi</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Seberapa besar konteks agen saya seharusnya?</h3><p>Ukurlah berdasarkan anggaran, bukan berdasarkan maksimum model. Titik awal yang layak adalah mengalokasikan batas token eksplisit per komponen (instruksi, alat, pengetahuan yang diambil, memori, riwayat, catatan, keluaran) dan memicu kompaksi sekitar 70-80% jendela, menyisakan sisanya sebagai ruang aman. Lalu ukur jumlah token nyata per komponen di trace Anda dan sesuaikan dari sana.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Bagaimana basis data vektor membantu dengan rekayasa konteks?</h3><p>Basis data vektor menangani langkah "pilih" untuk konten yang tidak dapat dicari dengan kunci persis. Ia mengambil beberapa alat, potongan dokumen, cuplikan kode, atau memori yang relevan untuk langkah saat ini, disaring berdasarkan pengguna, tenant, atau izin, sehingga hanya itu yang mencapai model. Ini menjaga bagian dinamis dari konteks tetap kecil, yang mengatasi kebingungan konteks dan pembusukan.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Haruskah saya menggunakan sub-agen atau kompaksi untuk tugas yang panjang?</h3><p>Gunakan kompaksi ketika riwayat satu agen bertambah tetapi pekerjaannya berupa satu alur kerja; ini menjaga kesinambungan dengan mengorbankan beberapa detail. Gunakan sub-agen ketika tugas memiliki bagian yang dapat dipisahkan, seperti mencari basis kode atau membaca banyak dokumen, karena setiap sub-agen menjelajah di jendela yang bersih dan hanya mengembalikan hasil yang singkat. Banyak agen produksi menggunakan keduanya.</p>
