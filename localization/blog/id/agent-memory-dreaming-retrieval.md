---
id: agent-memory-dreaming-retrieval.md
title: >-
  Memori Agen Setelah Esai "Dreaming" dari Anthropic: Apa yang Berubah untuk
  Pengambilan
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  Esai Anthropic tentang memori agen membagi memori menjadi empat lapisan dan
  menunjukkan bahwa wiki terkurasi plus pencarian mengungguli pencarian saja.
  Apa artinya bagi tumpukan retrieval.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Memori agen</strong> adalah apa yang dipelajari agen dari pekerjaannya sendiri dan disimpan di seluruh sesi. Esai Anthropic tertanggal 6 November 2026 membaginya menjadi empat lapisan (transkrip, catatan, representasi, konteks yang disuntikkan) ditambah proses “dreaming” luring yang mengkurasi lapisan-lapisan tersebut. Hasil utamanya bagi para pengembang retrieval: memori yang dikurasi dikombinasikan dengan pencarian memperoleh skor lebih tinggi daripada pencarian saja.</p>
<p><em>Terakhir diperbarui: November 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Poin-poin utama<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Esai Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>" (6 Nov 2026) mendefinisikan hierarki memori empat lapisan dan mengecualikan pembaruan bobot (weight updates), pembelajaran dalam konteks (in-context learning), dan kompaksi (compaction) dari "agent memory".</li>
<li>Pada korpus dokumentasi ~350.000 file, wiki hasil dreaming ditambah pencarian memenuhi 61% kriteria penilaian, dibandingkan 53% untuk pencarian saja, dan menggunakan sekitar 20.000 token lebih sedikit per pertanyaan (Anthropic, 6 Nov 2026).</li>
<li>Pencarian tetap ada. Konfigurasi terbaik dalam esai tersebut mempertahankan lapisan pencarian di bawah lapisan yang dikurasi.</li>
<li>Dreaming adalah API yang nyata: pekerjaan asinkron atas satu penyimpanan memori dan 1 hingga 100 sesi sebelumnya, dalam pratinjau riset di Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">dokumentasi Anthropic</a>, diakses 19 Nov 2026).</li>
<li>Jika Anda membangun sendiri, Milvus dapat menjadi satu-satunya penyimpanan: koleksi event append-only yang Anda grep untuk mencari detail, koleksi wiki yang Anda telusuri untuk mendapatkan arahan, dan pekerjaan Spark yang membangun ulang wiki secara luring. Desainnya ada di bawah ini.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Apa yang sebenarnya dipublikasikan Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic menerbitkan esai teknik, bukan model baru. Ditulis oleh Lance Martin dan bertanggal 6 November 2026, esai ini menjelaskan bagaimana fitur-fitur memori Claude saling terhubung dan melaporkan eksperimen pada beberapa tolok ukur (benchmark). Fitur dreaming itu sendiri telah diumumkan lebih awal, di Code with Claude pada Mei 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 Mei 2026</a>); esai November itulah yang mempublikasikan desain dan angka-angkanya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Piramida empat lapisan: transkrip di dasar, kemudian catatan memori, representasi memori seperti wiki, dan konteks yang disuntikkan di puncak, dengan proses dreaming yang membaca transkrip dan menulis ulang lapisan-lapisan atas</span>
  </span>

<em>Gambar 1. Hierarki memori yang dijelaskan dalam esai Anthropic. Lebar lapisan bersifat ilustratif.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Apa saja empat lapisan memori agen?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Keempat lapisan berjalan dari yang mentah dan besar hingga yang terkurasi dan kecil. Dari bawah:</p><ol>
<li><strong>Transkrip.</strong> Log peristiwa yang dapat dicari tentang apa yang dilakukan agen.</li>
<li><strong>Catatan memori.</strong> Observasi penting yang ditulis agen selama sesi, biasanya berupa file dalam folder atau penyimpanan memori.</li>
<li><strong>Representasi memori.</strong> Bentuk terstruktur yang dibangun dari catatan, seperti wiki berisi halaman-halaman yang saling terhubung.</li>
<li><strong>Konteks yang disuntikkan.</strong> Lapisan kecil yang dimuat ke setiap sesi baru sehingga agen tidak perlu mencarinya. Esai tersebut mencatat bahwa memori otomatis Claude Code hanya memuat 200 baris pertama atau 25 KB dari <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Bermimpi</strong> adalah proses yang menghubungkan lapisan-lapisan tersebut. Di antara sesi, Claude membaca ulang transkrip dan catatan yang ada, mengoreksi catatan yang ternyata salah, membangun representasi, dan mempromosikan hal-hal penting ke dalam konteks yang disuntikkan. Esai tersebut mengaitkan ide ini dengan penelitian komputasi waktu tidur dari Letta dan UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Apakah memori terkurasi mengalahkan pencarian?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pada tugas-tugas yang diuji dalam esai tersebut, memori terkurasi ditambah pencarian mengalahkan pencarian saja, dan memori terkurasi saja terkadang juga mengalahkannya. Angka-angka di bawah ini berasal dari Anthropic, dari esai tanggal 6 November; esai tersebut tidak memublikasikan interval kepercayaan, dan beberapa perbandingan berasal dari jumlah percobaan yang kecil.</p>
<table>
<thead>
<tr><th>Tugas (Anthropic, 6 Nov 2026)</th><th>Pencarian saja</th><th>Memori terkurasi</th><th>Terkurasi + pencarian</th></tr>
</thead>
<tbody>
<tr><td>Dokumen Stainless, ~350K file (~420M token), 25 pertanyaan</td><td>53%</td><td>48% (wiki setelah 128 sesi bermimpi; 13% di awal)</td><td><strong>61%</strong>, ~20K lebih sedikit token per pertanyaan</td></tr>
<tr><td>Tugas penggabungan Harvey LAB, pertanyaan multi-dokumen</td><td>73%</td><td><strong>87%</strong> (wiki)</td><td>tidak dilaporkan</td></tr>
<tr><td>Tugas basis data CL-Bench, imbalan rata-rata Opus 5.5</td><td>0.655 (tanpa memori)</td><td><strong>0.838</strong> (dengan memori)</td><td>n/a</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Bagan batang horizontal yang digambar sesuai skala: pada dokumen Stainless, wiki sebelum bermimpi 13%, wiki setelah 128 kali bermimpi 48%, pencarian saja 53%, wiki plus pencarian 61%; pada Harvey LAB, pencarian saja 73%, wiki 87%</span>
  </span>

<em>Gambar 2. Skor yang dilaporkan dari esai Anthropic, digambar sesuai skala.</em></p>
<p>Dua catatan penting dari esai yang sama: pada tugas Harvey lainnya, wiki tumbuh hingga 1,77x ukuran korpus sumbernya (203 KB vs 115 KB), dan merekam hanya kegagalan mengurangi perolehan CL-Bench Opus 5 sebesar 0,234. Apa yang dipilih agen untuk ditulis itu penting.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Apakah memori agen sama dengan RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Tidak, tetapi keduanya berbagi langkah pengambilan (retrieval). <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> mengambil dari korpus yang ditulis orang lain; memori agen mengambil dari apa yang ditulis agen tentang pekerjaannya sendiri, dan menambahkan jalur penulisan serta langkah kurasi.</p>
<p>Esai tersebut tetap menyertakan pencarian dalam gambaran (transkrip yang dapat dicari, dan pencarian dalam hasil terbaik Stainless) tetapi <strong>tidak</strong> menjelaskan cara kerja pencarian tersebut. Esai menyebutkan pencarian file, teks, dan transkrip, serta tidak pernah menyebutkan embedding atau pencarian vektor. Penyimpanan memori terkelola Anthropic dipasang ke sandbox agen sebagai direktori di bawah <code translate="no">/mnt/memory/</code> dan dibaca dengan alat file agen standar (<a href="https://platform.claude.com/docs/en/managed-agents/memory">dokumen memori</a>, diakses 19 Nov 2026). Jadi, anggap klaim apa pun bahwa "Anthropic menggunakan pencarian vektor untuk memori" sebagai klaim yang tidak didukung.</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Bagaimana cara membangun memori agen di Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Penyimpanan memori terkelola Anthropic adalah berkas-berkas dalam sandbox. Memori yang dibangun sendiri tidak membutuhkan berkas sama sekali: Milvus dapat menjadi satu-satunya penyimpanan, untuk riwayat mentah dan wiki yang dikurasi. Desain di bawah ini menggunakan dua koleksi dan dua cara untuk mencarinya: <strong>cari wiki untuk arahan, grep log peristiwa untuk detail.</strong> Ini adalah desain referensi, bukan sistem yang dibenchmark; ambang batas yang disebut titik awal perlu disetel pada data Anda sendiri.</p>
<h3 id="Architecture" class="common-anchor-header">Arsitektur</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Arsitektur: sesi agen mencari koleksi memory_wiki (sebuah alias yang menunjuk ke versi live) untuk arahan dan melakukan grep pada koleksi memory_events untuk detail yang akurat, serta menambahkan giliran, panggilan alat, dan catatan ke memory_events; pekerjaan dream Spark offline membaca snapshot dari memory_events, mengimpor massal versi wiki baru, dan mengalihkan alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Arsitektur: sesi agen mencari koleksi memory_wiki (sebuah alias yang menunjuk ke versi live) untuk arahan dan melakukan grep pada koleksi memory_events untuk detail yang akurat, serta menambahkan giliran, panggilan alat, dan catatan ke memory_events; pekerjaan dream Spark offline membaca snapshot dari memory_events, mengimpor massal versi wiki baru, dan mengalihkan alias</span>
  </span>

<em>Gambar 3. Dua koleksi, dua cara mencari, satu pekerjaan offline. Konseptual.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> adalah basis mentah: setiap giliran, panggilan alat, dan catatan, bersifat append-only. Ini adalah sumber kebenaran.</li>
<li><strong><code translate="no">memory_wiki</code></strong> adalah apa yang dihasilkan oleh proses dreaming: satu halaman per topik ditambah beberapa fakta yang disuntikkan. Sesi membacanya melalui <a href="https://milvus.io/docs/manage-aliases.md">alias</a> yang menunjuk ke versi saat ini.</li>
<li><strong>Online</strong>, sebuah sesi menambahkan ke <code translate="no">memory_events</code>, mencari wiki untuk menemukan topik yang tepat, dan melakukan grep pada peristiwa untuk detail yang akurat.</li>
<li><strong>Offline</strong>, sebuah pekerjaan dream membaca snapshot dari <code translate="no">memory_events</code>, membangun versi wiki baru sebagai koleksi baru, dan mengalihkan alias. Sesi tidak pernah menunggunya.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Skema: dua koleksi</h3><p><code translate="no">memory_events</code>, ditulis secara online, tidak pernah diedit:</p>
<table>
<thead>
<tr><th>Bidang</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, kunci utama</td><td>Unik per peristiwa</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">kunci partisi</a></td><td>Satu tenant per agen atau pengguna; setiap permintaan memfilternya</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sesi tempat peristiwa tersebut berada</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Milidetik epoch; jendela waktu dan pengurutan</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code>, atau <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyzer dan match diaktifkan</td><td>Konten; masukan untuk BM25, pencocokan kata kunci (<code translate="no">TEXT_MATCH</code> membutuhkan <code translate="no">enable_analyzer</code> dan <code translate="no">enable_match</code>) dan pencocokan substring</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding dari <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Dihasilkan oleh <a href="https://milvus.io/docs/full-text-search.md">fungsi BM25</a> Milvus dari <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nama alat, kode keluar, jalur berkas, kode kesalahan</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, ditulis oleh satu kali proses dream, hanya-baca setelahnya:</p><table>
<thead>
<tr><th>Bidang</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, kunci utama</td><td>Stabil per topik, sehingga sebuah halaman mempertahankan id-nya lintas versi</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, kunci partisi</td><td>Batas penyewa (tenant) yang sama dengan peristiwa</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (halaman topik) atau <code translate="no">injected</code> (fakta singkat yang dimuat di awal sesi)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Halaman tersebut; <code translate="no">text</code> memiliki analyzer aktif</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vektor</td><td>Embedding dan BM25 dari halaman, untuk pencarian hibrida</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY dari VARCHAR</td><td>Peristiwa yang menjadi dasar halaman: jalur dari ringkasan kembali ke bukti</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Berapa banyak bukti, dari berapa sesi, seberapa baru</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Run mana yang menghasilkan versi ini</td></tr>
</tbody>
</table>
<p>Indeks: indeks vektor pada <code translate="no">dense</code> dan indeks invers jarang (sparse inverted index) pada <code translate="no">sparse</code> di kedua koleksi; pada <code translate="no">memory_events</code>, indeks <a href="https://milvus.io/docs/ngram.md">NGRAM</a> pada <code translate="no">text</code> untuk pencocokan substring, dan indeks skalar pada <code translate="no">kind</code> dan <code translate="no">created_at</code>.</p>
<p>Mengapa dua koleksi, bukan satu dengan kolom layer:</p>
<ul>
<li><strong>Siklus hidup yang berbeda.</strong> Peristiwa tiba satu per satu, sepanjang hari. Wiki dihitung ulang secara massal. Memisahkan keduanya berarti penulisan ulang dream tidak pernah bersaing dengan penulisan langsung (live writes).</li>
<li><strong>Publikasi dan rollback atomik.</strong> Setiap run menulis koleksi wiki baru yang lengkap; alias hanya berpindah setelah pemeriksaan lolos, dan versi sebelumnya tetap tersedia untuk rollback.</li>
<li><strong>Log mentah tetap tidak dapat diubah (immutable).</strong> Tidak ada apa pun di <code translate="no">memory_events</code> yang harus ditandai atau ditulis ulang setelah dream. Peristiwa mana yang diserap sebuah halaman dicatat sekali, di <code translate="no">source_event_ids</code>.</li>
<li><strong>Ini sesuai dengan cara mesin batch menulis ke Milvus.</strong> Mengimpor koleksi baru secara massal adalah keluaran alami dari pekerjaan Spark, dan jauh lebih murah daripada pembaruan baris demi baris.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Jalur penulisan</h3><p>Hanya <code translate="no">memory_events</code> yang ditulis secara online. Setiap giliran (turn) dan panggilan alat menjadi satu baris (output alat yang panjang dipecah menjadi beberapa bagian), dan catatan adalah baris dengan <code translate="no">kind = note</code>. Aplikasi Anda menghitung <code translate="no">dense</code> pada waktu penulisan; Milvus menghitung vektor BM25 dan memelihara indeks NGRAM, sehingga kode kesalahan atau jalur file baru dapat dicari (greppable) segera setelah baris masuk. Catatan tidak dideduplikasi pada waktu penulisan; itu adalah pekerjaan dream, yang menjaga jalur panas (hot path) tetap sebagai insert sederhana.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Pencarian: wiki untuk arah, grep untuk detail</h3><p>Kedua koleksi menjawab pertanyaan yang berbeda, dan agen menggunakan keduanya.</p>
<p><strong>Cari wiki untuk arah.</strong> “Apa yang kita ketahui tentang rilis?” atau “apa yang terkait dengan kegagalan ini?” adalah pertanyaan semantik. <a href="https://milvus.io/docs/multi-vector-search.md">Pencarian hibrida</a> pada <code translate="no">memory_wiki</code> (dense plus BM25, digabung dengan <a href="https://milvus.io/docs/rrf-ranker.md">perangking RRF</a>) mengembalikan halaman topik yang tepat, dan halaman lain terdekat menunjukkan apa yang terkait. Setiap hasil membawa <code translate="no">source_event_ids</code>: tempat bukti berada.</p>
<p><strong>Grep peristiwa untuk detail.</strong> “Apa yang sebenarnya dicetak penanda tangan?” atau “perintah mana yang memperbaikinya?” membutuhkan teks asli, bukan ringkasan. Pada <code translate="no">memory_events</code> ini adalah pemfilteran, bukan kemiripan:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">pencocokan kata kunci</a> (<code translate="no">TEXT_MATCH</code>) untuk token utuh seperti <code translate="no">E1042</code>;</li>
<li>pola <code translate="no">LIKE</code>, dipercepat oleh indeks NGRAM, untuk fragmen seperti bagian dari jalur atau nama fungsi;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">filter JSON</a> pada <code translate="no">meta</code>, misalnya hanya panggilan alat yang gagal;</li>
<li>rentang waktu dan <code translate="no">session_id</code>, dikembalikan dalam urutan waktu.</li>
</ul>
<p><strong>Gabungkan keduanya.</strong> Penarikan (recall) yang khas mencari wiki terlebih dahulu, lalu grep hanya di dalam peristiwa yang dikutip halaman tersebut, atau sesi di sekitarnya. Wiki memberi tahu agen ke mana harus melihat; grep membaca apa yang sebenarnya terjadi. Jika wiki belum memiliki apa pun (topik yang lebih baru dari dream terakhir), agen langsung grep dan melakukan pencarian hibrida pada peristiwa terbaru. Fakta yang disuntikkan tidak dicari sama sekali; fakta tersebut dimuat di awal sesi dengan filter sederhana pada <code translate="no">kind == "injected"</code>.</p>
<p>Ini mencerminkan konfigurasi terbaik dalam esai tersebut: memori terkurasi di atas, dengan pencarian di atas bahan mentah di bawahnya. Ringkasan bisa basi atau salah; peristiwa adalah apa yang terjadi. Kami belum mengukur seberapa besar kontribusi setiap bagian pada transkrip agen nyata, jadi anggaplah pembagian ini sebagai titik awal untuk diuji pada beban kerja Anda sendiri.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Menjalankan dreaming secara offline dengan Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Satu kali proses dream sebagai job Spark: baca snapshot events dan wiki saat ini, klaster per agen, analisis topik, tulis halaman dengan LLM, verifikasi setiap klaim terhadap events yang dirujuk, lalu impor massal koleksi wiki baru dan alihkan alias</span>
  </span>

<em>Gambar 4. Satu kali proses dream sebagai job Spark. Konseptual.</em></p>
<p>Dreaming adalah batch job atas tabel besar, yang memang merupakan tujuan Spark. <a href="https://milvus.io/docs/integrate_with_spark.md">Konektor Spark untuk Milvus</a> membaca koleksi ke dalam DataFrame dan menulis DataFrame kembali melalui bulk import, termasuk ke Zillow Cloud, dengan setup Databricks yang terdokumentasi. Satu kali proses:</p>
<ol>
<li><strong>Baca.</strong> Muat snapshot <code translate="no">memory_events</code> sejak proses terakhir, beserta versi wiki saat ini, ke dalam DataFrame. Job bekerja pada salinan tetap, sehingga sesi langsung dapat terus menulis.</li>
<li><strong>Klaster.</strong> Per agen, klaster vektor events dengan Spark MLlib (misalnya k-means). Events yang dekat dengan halaman wiki yang ada akan bergabung ke topik halaman tersebut alih-alih memulai topik baru, sehingga id halaman tetap stabil.</li>
<li><strong>Analisis.</strong> Beri skor pada setiap topik berdasarkan ukuran, kedekatan waktu, dan jumlah sesi yang terlibat. Temukan catatan yang hampir duplikat, serta pasangan yang dekat tetapi saling bertentangan, seperti dua perbaikan berbeda untuk kesalahan yang sama; urutan waktu dan bukti menentukan mana yang terkini.</li>
<li><strong>Tulis halaman.</strong> Untuk setiap topik yang berubah, panggil LLM dari para eksekutor untuk menulis atau memperbarui satu halaman: apa yang benar saat ini, cara melakukannya, kegagalan yang diketahui. Setiap klaim mengutip id event asal klaim tersebut.</li>
<li><strong>Verifikasi.</strong> Periksa setiap klaim terhadap events yang dikutipnya, dengan grep yang sama yang akan dijalankan agen. Klaim tanpa bukti dibuang. Inilah langkah "mencocokkan catatan dengan transkrip" yang dijelaskan dalam esai.</li>
<li><strong>Terbitkan.</strong> Embed halaman, bawa halaman yang tidak berubah ke depan, tulis hasilnya sebagai koleksi baru <code translate="no">memory_wiki_&lt;run&gt;</code> melalui bulk import, periksa jumlah baris dan beberapa kueri yang diketahui, lalu alihkan alias. Simpan versi sebelumnya untuk rollback. Fakta yang paling sering digunakan lintas sesi menjadi baris <code translate="no">injected</code>, dalam anggaran yang tetap (padanan Claude Code adalah 200 baris pertama atau 25 KB dari <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Jadwalkan setiap malam, atau setelah sejumlah sesi baru tertentu per agen. Setiap proses hanya menghitung ulang agen dengan events baru; sisanya disalin ke depan. Mesin apa pun yang dapat membaca snapshot koleksi dan mengimpor massal koleksi baru cocok dengan pola yang sama; kami menggunakan Spark di sini karena konektor Milvus-nya bersifat publik dan terdokumentasi.</p>
<p>Perhatikan ukuran dari apa yang Anda hasilkan. Pada satu tugas Harvey dalam esai Anthropic, wiki tumbuh hingga 1,77x korpus sumbernya, jadi batasi panjang halaman dan pantau rasio wiki-terhadap-events per agen.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Haruskah Anda menggunakan managed dreaming dari Anthropic atau membangun sendiri?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Gunakan managed dreaming jika Anda sudah menjalankan Claude Managed Agents dan menginginkan kurasi tanpa memiliki pipeline sendiri. Bangun sendiri jika Anda memerlukan model yang berbeda, pencarian sendiri, atau kendali atas penanganan data. Fakta-fakta yang menentukan pilihan, dari <a href="https://platform.claude.com/docs/en/managed-agents/dreams">dokumentasi dreams</a> Anthropic per 19 November 2026:</p>
<table>
<thead>
<tr><th>Pertanyaan</th><th>Managed dreaming (Anthropic)</th><th>Dibangun sendiri (misalnya Milvus + job dream Spark)</th></tr>
</thead>
<tbody>
<tr><td>Status</td><td>Pratinjau riset; akses berdasarkan permintaan</td><td>Terserah apa yang Anda rilis</td></tr>
<tr><td>Input</td><td>Satu memory store plus 1 hingga 100 sesi</td><td>Apa pun yang Anda catat</td></tr>
<tr><td>Output</td><td>Memory store baru; input tidak pernah dimodifikasi</td><td>Pilihan Anda; simpan versi lama untuk rollback</td></tr>
<tr><td>Runtime</td><td>Menit hingga beberapa jam, asinkron</td><td>Tergantung pada job Anda</td></tr>
<tr><td>Biaya</td><td>Tarif token standar untuk model yang dipilih</td><td>Token model ditambah penyimpanan indeks dan komputasi</td></tr>
<tr><td>Penanganan data</td><td>Tidak memenuhi syarat ZDR kecuali Managed Agents yang dihosting sendiri; tidak memenuhi syarat HIPAA</td><td>Infrastruktur Anda, kebijakan Anda</td></tr>
<tr><td>Pencarian atas memori</td><td>Alat file di sandbox; tidak ada indeks vektor yang didokumentasikan</td><td>Pencarian hibrida di wiki, grep (kata kunci, substring, filter JSON) pada events</td></tr>
</tbody>
</table>
<p>Dokumentasi tersebut juga menautkan resep cookbook untuk menjalankan dream sendiri. Keduanya dapat digabungkan: dream terkelola atau yang dijalankan sendiri mengkurasi memori, dan Milvus menjaga setiap lapisan tetap dapat dicari.</p><h2 id="Try-it" class="common-anchor-header">Cobalah<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Buat prototipe desain lengkap di <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> dalam Docker, atau di <a href="https://cloud.zilliz.com/signup">klaster Zilliz Cloud gratis</a> (Zilliz Cloud adalah Milvus terkelola). Milvus Lite terlalu terbatas di sini: desain ini bergantung pada indeks NGRAM dan impor massal Spark, yang memerlukan deployment server. Untuk database, lihat <a href="https://github.com/milvus-io/milvus">Milvus di GitHub</a>; untuk pekerjaan offline, lihat <a href="https://milvus.io/docs/integrate_with_spark.md">panduan konektor Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Apa itu memori agen?</h3><p>Memori agen adalah pengetahuan yang diperoleh agen AI dari pekerjaannya sendiri dan disimpan di seluruh sesi. Esai Anthropic tanggal 6 November 2026 mengorganisasikannya ke dalam empat lapisan: transkrip yang dapat dicari, catatan memori yang ditulis agen, representasi terstruktur seperti wiki, dan konteks kecil yang disuntikkan yang dimuat di awal setiap sesi. Ini tidak mencakup fine-tuning, pembelajaran dalam konteks, dan pemadatan.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Apa itu Claude dreaming?</h3><p>Dreaming adalah proses offline di mana Claude meninjau transkrip sesi sebelumnya dan penyimpanan memori yang ada, kemudian menghasilkan penyimpanan yang diorganisasi ulang: duplikat digabungkan, entri basi atau yang saling bertentangan diganti, dan wawasan baru ditambahkan. Dalam Claude API, ini adalah pekerjaan asinkron atas satu penyimpanan memori dan 1 hingga 100 sesi, dalam pratinjau riset per November 2026. Penyimpanan input tidak pernah dimodifikasi.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Apakah memori agen menggantikan RAG atau pencarian vektor?</h3><p>Tidak menurut hasil Anthropic sendiri. Pada korpus dokumentasi sekitar 350.000 file, wiki hasil dreaming ditambah pencarian memenuhi 61% kriteria penilaian dibandingkan 53% untuk pencarian saja, dan wiki saja mencapai 48%. Memori yang dikurasi mengurangi seberapa banyak agen harus mencari, tetapi hasil terbaik tetap mempertahankan lapisan pencarian di atas materi mentah.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Bagaimana cara membangun memori agen di Milvus?</h3><p>Gunakan dua koleksi. Koleksi <code translate="no">memory_events</code> yang hanya dapat ditambahkan (append-only) menyimpan setiap giliran, panggilan alat, dan catatan; agen menggunakan grep untuk menemukan detail yang tepat dengan pencocokan kata kunci, pencocokan substring, dan filter JSON. Koleksi <code translate="no">memory_wiki</code> menyimpan satu halaman per topik; agen mencarinya dengan pencarian hybrid dense dan BM25 untuk menemukan arah dan topik terkait. Pekerjaan Spark offline mengelompokkan peristiwa, menulis dan memverifikasi halaman wiki, mengimpornya secara massal sebagai versi koleksi baru, dan mengalihkan alias, sehingga sesi tidak pernah terblokir dan setiap versi dapat di-rollback.</p>
