---
id: agent-memory-dreaming-retrieval.md
title: >-
  <article>

  <h1>Memori Agen Setelah Esai "Dreaming" dari Anthropic: Apa yang Berubah untuk
  Pengambilan</h1>

  </article>
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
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
  menunjukkan bahwa wiki terkurasi plus pencarian mengalahkan pencarian saja.
  Apa artinya ini bagi tumpukan pengambilan informasi (retrieval stacks).
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Memori agen</strong> adalah apa yang dipelajari agen dari pekerjaannya sendiri dan disimpan lintas sesi. Esai Anthropic tertanggal 6 November 2026 membaginya menjadi empat lapisan (transkrip, catatan, representasi, konteks yang disuntikkan) ditambah proses "bermimpi" (dreaming) luring yang mengkurasi semuanya. Hasil utamanya untuk para pengembang retrieval: memori terkurasi yang dikombinasikan dengan pencarian memperoleh skor lebih tinggi daripada pencarian saja.</p>
<p><em>Terakhir diperbarui: November 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Poin-poin penting<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Esai Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>" (6 Nov 2026) mendefinisikan hierarki memori empat lapisan dan mengecualikan pembaruan bobot, in-context learning, dan kompaksi dari "memori agen".</li>
<li>Pada korpus dokumentasi sekitar 350.000 file, wiki hasil proses dreaming ditambah pencarian memenuhi 61% kriteria penilaian, dibandingkan 53% untuk pencarian saja, dan menggunakan sekitar 20.000 token lebih sedikit per pertanyaan (Anthropic, 6 Nov 2026).</li>
<li>Pencarian tidak dihilangkan. Konfigurasi terbaik dalam esai tersebut tetap mempertahankan lapisan pencarian di bawah lapisan terkurasi.</li>
<li>Dreaming adalah API yang nyata: sebuah pekerjaan asinkron pada satu penyimpanan memori dan 1 hingga 100 sesi lampau, dalam pratinjau riset di Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">dokumentasi Anthropic</a>, diakses 19 Nov 2026).</li>
<li>Jika Anda membangunnya sendiri, Milvus dapat menjadi satu-satunya penyimpanan: koleksi event append-only yang Anda grep untuk detail, koleksi wiki yang Anda cari untuk arah, dan pekerjaan Spark yang membangun ulang wiki secara luring. Desainnya ada di bawah.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Apa yang sebenarnya dipublikasikan Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic menerbitkan esai rekayasa (engineering essay), bukan model baru. Ditulis oleh Lance Martin dan bertanggal 6 November 2026, esai ini menjelaskan bagaimana fitur-fitur memori Claude bekerja bersama dan melaporkan eksperimen pada beberapa tolok ukur. Fitur dreaming sendiri diumumkan lebih awal, di Code with Claude pada Mei 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 Mei 2026</a>); esai November inilah yang memublikasikan desain dan angka-angkanya ke publik.</p>
<p>Definisinya memang sengaja sempit: bukan fine-tuning, bukan in-context learning, dan bukan kompaksi (ringkasan yang menggantikan giliran lama dalam jendela konteks baru).</p>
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
    </button></h2><p>Keempat lapisan berjalan dari yang mentah dan besar hingga yang terkurasi dan kecil. Dari bawah:</p>
<ol>
<li><strong>Transkrip.</strong> Log event yang dapat dicari dari apa yang dilakukan agen.</li>
<li><strong>Catatan memori.</strong> Observasi penting yang ditulis agen selama sesi, biasanya berupa file dalam folder atau penyimpanan memori.</li>
<li><strong>Representasi memori.</strong> Bentuk terstruktur yang dibangun dari catatan, seperti wiki berisi halaman-halaman yang saling terhubung.</li>
<li><strong>Konteks yang disuntikkan.</strong> Lapisan kecil yang dimuat ke setiap sesi baru sehingga agen tidak perlu mencarinya. Esai tersebut mencatat bahwa auto memory Claude Code hanya memuat 200 baris pertama atau 25 KB dari <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Dreaming</strong> adalah proses yang menghubungkan lapisan-lapisan tersebut. Di antara sesi, Claude membaca ulang transkrip dan catatan yang ada, mengoreksi catatan yang ternyata salah, membangun representasi, dan mempromosikan hal-hal penting ke dalam konteks yang disuntikkan. Esai tersebut mengaitkan ide ini dengan riset sleep-time compute dari Letta dan UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Apakah memori terkurasi mengungguli pencarian?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pada tugas-tugas dalam esai tersebut, memori terkurasi plus pencarian mengungguli pencarian saja, dan memori terkurasi saja terkadang juga mengungguli. Angka-angka di bawah ini adalah milik Anthropic, dari esai 6 November; esai tersebut tidak memublikasikan interval kepercayaan, dan sebagian perbandingan berasal dari sejumlah kecil percobaan.</p>
<table>
<thead>
<tr><th>Tugas (Anthropic, 6 Nov 2026)</th><th>Pencarian saja</th><th>Memori terkurasi</th><th>Terkurasi + pencarian</th></tr>
</thead>
<tbody>
<tr><td>Dokumentasi Stainless, ~350K file (~420M token), 25 pertanyaan</td><td>53%</td><td>48% (wiki setelah 128 sesi dreaming; 13% pada awalnya)</td><td><strong>61%</strong>, ~20K token lebih sedikit per pertanyaan</td></tr>
<tr><td>Tugas merger Harvey LAB, pertanyaan multi-dokumen</td><td>73%</td><td><strong>87%</strong> (wiki)</td><td>tidak dilaporkan</td></tr>
<tr><td>Tugas basis data CL-Bench, mean reward Opus 5.5</td><td>0,655 (tanpa memori)</td><td><strong>0,838</strong> (dengan memori)</td><td>n/a</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Bagan batang horizontal yang digambar sesuai skala: pada dokumentasi Stainless, wiki sebelum dreaming 13%, wiki setelah 128 sesi dreaming 48%, pencarian saja 53%, wiki plus pencarian 61%; pada Harvey LAB, pencarian saja 73%, wiki 87%</span>
  </span>

<em>Gambar 2. Skor yang dilaporkan dari esai Anthropic, digambar sesuai skala.</em></p>
<p>Dua catatan penting dari esai yang sama: pada tugas Harvey lainnya, wiki tumbuh hingga 1,77x ukuran korpus sumbernya (203 KB vs 115 KB), dan hanya merekam kegagalan mengurangi perolehan CL-Bench Opus 5 sebesar 0,234. Apa yang dipilih agen untuk ditulis sangatlah penting.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Apakah memori agen sama dengan RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bukan, tetapi keduanya berbagi langkah retrieval. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> mengambil dari korpus yang ditulis orang lain; memori agen mengambil dari apa yang ditulis agen tentang pekerjaannya sendiri, dan menambahkan jalur penulisan serta langkah kurasi.</p>
<p>Esai tersebut tetap mempertahankan pencarian dalam gambaran (transkrip yang dapat dicari, dan pencarian pada hasil Stainless terbaik) tetapi <strong>tidak</strong> menjelaskan cara kerja pencarian tersebut. Esai menyebutkan pencarian file, teks, dan transkrip, dan tidak pernah menyebut embedding atau vector search. Penyimpanan memori terkelola Anthropic dipasang ke dalam sandbox agen sebagai direktori di bawah <code translate="no">/mnt/memory/</code> dan dibaca dengan alat file agen standar (<a href="https://platform.claude.com/docs/en/managed-agents/memory">dokumentasi memori</a>, diakses 19 Nov 2026). Jadi anggap klaim bahwa "Anthropic menggunakan vector search untuk memori" sebagai klaim yang tidak didukung bukti.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Bagaimana cara membangun memori agen di Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Penyimpanan memori terkelola Anthropic berupa file dalam sandbox. Memori yang dibangun sendiri tidak membutuhkan file sama sekali: Milvus dapat menjadi satu-satunya penyimpanan, baik untuk riwayat mentah maupun wiki terkurasi. Desain di bawah ini menggunakan dua koleksi dan dua cara untuk mencarinya: <strong>cari wiki untuk arah, grep log event untuk detail.</strong> Ini adalah desain referensi, bukan sistem yang telah di-benchmark; ambang batas yang disebut titik awal perlu disesuaikan dengan data Anda sendiri.</p>
<h3 id="Architecture" class="common-anchor-header">Arsitektur</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Arsitektur: sesi agen mencari di koleksi memory_wiki (sebuah alias yang menunjuk ke versi aktif) untuk arah dan grep di koleksi memory_events untuk detail yang tepat, serta menambahkan giliran, panggilan alat, dan catatan ke memory_events; pekerjaan dream Spark luring membaca snapshot dari memory_events, mengimpor versi wiki baru secara massal, dan mengganti alias</span>
  </span>

<em>Gambar 3. Dua koleksi, dua cara mencari, satu pekerjaan luring. Konseptual.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> adalah basis mentah: setiap giliran, panggilan alat, dan catatan, append-only. Ini adalah sumber kebenaran.</li>
<li><strong><code translate="no">memory_wiki</code></strong> adalah hasil produksi dreaming: satu halaman per topik plus beberapa fakta yang disuntikkan. Sesi membacanya melalui <a href="https://milvus.io/docs/manage-aliases.md">alias</a> yang menunjuk ke versi saat ini.</li>
<li><strong>Daring</strong>, sesi menambahkan ke <code translate="no">memory_events</code>, mencari wiki untuk menemukan topik yang tepat, dan grep event untuk detail yang tepat.</li>
<li><strong>Luring</strong>, pekerjaan dream membaca snapshot dari <code translate="no">memory_events</code>, membangun versi wiki baru sebagai koleksi baru, dan mengganti alias. Sesi tidak pernah menunggunya.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Skema: dua koleksi</h3><p><code translate="no">memory_events</code>, ditulis secara daring, tidak pernah diedit:</p><table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, kunci utama</td><td>Unik untuk setiap peristiwa</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, kunci partisi</td><td>Satu penyewa per agen atau pengguna; setiap permintaan menyaringnya</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sesi tempat peristiwa tersebut berada</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Milidetik epoch; untuk jendela waktu dan pengurutan</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code>, atau <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, dengan analyzer dan match diaktifkan</td><td>Konten; masukan untuk BM25, pencocokan kata kunci (<code translate="no">TEXT_MATCH</code> membutuhkan <code translate="no">enable_analyzer</code> dan <code translate="no">enable_match</code>) serta pencocokan substring</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding dari <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Dihasilkan oleh fungsi BM25 Milvus dari <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td>JSON</td><td>Nama tool, kode keluar, jalur file, kode error</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, ditulis oleh satu dream run, bersifat read-only setelahnya:</p>
<table>
<thead>
<tr><th>Kolom</th><th>Tipe</th><th>Tujuan</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, kunci utama</td><td>Stabil per topik, sehingga halaman mempertahankan id-nya di semua versi</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, kunci partisi</td><td>Batas penyewa yang sama dengan peristiwa-peristiwa</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (halaman topik) atau <code translate="no">injected</code> (fakta singkat yang dimuat di awal sesi)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Halaman; <code translate="no">text</code> memiliki analyzer aktif</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vektor</td><td>Embedding dan BM25 halaman, untuk pencarian hibrida</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY dari VARCHAR</td><td>Peristiwa yang menjadi dasar halaman: jalur dari ringkasan kembali ke bukti</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Berapa banyak bukti, dari berapa sesi, dan seberapa baru</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Run mana yang menghasilkan versi ini</td></tr>
</tbody>
</table>
<p>Indeks: indeks vektor pada <code translate="no">dense</code> dan indeks terbalik sparse pada <code translate="no">sparse</code> di kedua koleksi; pada <code translate="no">memory_events</code>, indeks NGRAM pada <code translate="no">text</code> untuk pencocokan substring, serta indeks skalar pada <code translate="no">kind</code> dan <code translate="no">created_at</code>.</p>
<p>Mengapa dua koleksi, bukan satu dengan kolom lapisan:</p>
<ul>
<li><strong>Siklus hidup berbeda.</strong> Peristiwa datang satu per satu sepanjang hari. Wiki dihitung ulang secara massal. Memisahkan keduanya berarti penulisan ulang oleh dream tidak pernah bersaing dengan penulisan langsung.</li>
<li><strong>Publikasi atomik dan rollback.</strong> Setiap run menulis koleksi wiki baru yang lengkap; alias hanya dipindahkan setelah pemeriksaan lolos, dan versi sebelumnya tetap tersedia untuk rollback.</li>
<li><strong>Log mentah tetap tidak dapat diubah.</strong> Tidak ada apa pun di <code translate="no">memory_events</code> yang perlu ditandai atau ditulis ulang setelah dream. Peristiwa apa saja yang diserap sebuah halaman dicatat sekali, di <code translate="no">source_event_ids</code>.</li>
<li><strong>Ini sesuai dengan cara mesin batch menulis ke Milvus.</strong> Impor massal koleksi baru adalah keluaran alami dari job Spark, dan jauh lebih murah daripada pembaruan baris per baris.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Jalur penulisan</h3><p>Hanya <code translate="no">memory_events</code> yang ditulis secara online. Setiap turn dan panggilan tool menjadi satu baris (keluaran tool yang panjang dipecah menjadi potongan-potongan), dan note adalah baris dengan <code translate="no">kind = note</code>. Aplikasi Anda menghitung <code translate="no">dense</code> saat penulisan; Milvus menghitung vektor BM25 dan memelihara indeks NGRAM, sehingga kode error atau jalur file baru dapat di-grep begitu baris masuk. Note tidak dideduplikasi saat penulisan; itu adalah pekerjaan dream, yang menjaga jalur panas tetap sebagai insert sederhana.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Pencarian: wiki untuk arah, grep untuk detail</h3><p>Kedua koleksi menjawab pertanyaan yang berbeda, dan seorang agen menggunakan keduanya.</p>
<p><strong>Cari di wiki untuk arah.</strong> “Apa yang kita ketahui tentang rilis?” atau “apa yang berhubungan dengan kegagalan ini?” adalah pertanyaan semantik. Pencarian hibrida di <code translate="no">memory_wiki</code> (dense plus BM25, digabung dengan perangking RRF) mengembalikan halaman topik yang tepat, dan halaman terdekat lainnya menunjukkan hal yang terkait. Setiap hasil membawa <code translate="no">source_event_ids</code>: tempat bukti berada.</p>
<p><strong>Grep peristiwa untuk detail.</strong> “Apa yang sebenarnya dicetak oleh penanda tangan?” atau “perintah mana yang memperbaikinya?” membutuhkan teks asli, bukan ringkasan. Pada <code translate="no">memory_events</code>, ini adalah penyaringan, bukan kemiripan:</p>
<ul>
<li>pencocokan kata kunci (<code translate="no">TEXT_MATCH</code>) untuk token utuh seperti <code translate="no">E1042</code>;</li>
<li>pola <code translate="no">LIKE</code>, dipercepat oleh indeks NGRAM, untuk fragmen seperti bagian dari jalur atau nama fungsi;</li>
<li>filter JSON pada <code translate="no">meta</code>, misalnya hanya panggilan tool yang gagal;</li>
<li>rentang waktu dan <code translate="no">session_id</code>, dikembalikan dalam urutan waktu.</li>
</ul>
<p><strong>Gabungkan keduanya.</strong> Proses recall yang umum mencari wiki terlebih dahulu, lalu melakukan grep hanya di dalam peristiwa yang dikutip halaman tersebut, atau sesi di sekitarnya. Wiki memberi tahu agen ke mana harus mencari; grep membaca apa yang sebenarnya terjadi. Jika wiki belum memiliki apa pun (topik yang lebih baru daripada dream terakhir), agen langsung melakukan grep dan pencarian hibrida pada peristiwa terbaru. Fakta injected tidak dicari sama sekali; fakta tersebut dimuat saat sesi dimulai dengan filter sederhana pada <code translate="no">kind == "injected"</code>.</p>
<p>Ini mencerminkan konfigurasi terbaik dalam esai: memori terkurasi di atas, dengan pencarian atas bahan mentah di bawahnya. Ringkasan bisa basi atau salah; peristiwa adalah apa yang benar-benar terjadi. Kami belum mengukur seberapa besar kontribusi tiap bagian pada transkrip agen nyata, jadi perlakukan pembagian ini sebagai titik awal untuk diuji pada beban kerja Anda sendiri.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Menjalankan dreaming offline dengan Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Satu run dream sebagai job Spark: baca snapshot peristiwa dan wiki saat ini, klaster per agen, analisis topik, tulis halaman dengan LLM, verifikasi setiap klaim terhadap peristiwa yang dikutip, lalu impor massal koleksi wiki baru dan alihkan alias</span>
  </span>

<em>Gambar 4. Satu run dream sebagai job Spark. Konseptual.</em></p>
<p>Dreaming adalah job batch di atas tabel besar, dan itulah fungsi Spark. Konektor Spark untuk Milvus membaca koleksi menjadi DataFrame dan menulis DataFrame kembali melalui impor massal, termasuk ke Zilliz Cloud, dengan pengaturan Databricks yang terdokumentasi. Satu run:</p>
<ol>
<li><strong>Baca.</strong> Muat snapshot <code translate="no">memory_events</code> sejak run terakhir, ditambah versi wiki saat ini, ke dalam DataFrame. Job bekerja pada salinan tetap, sehingga sesi langsung tetap bisa menulis.</li>
<li><strong>Klaster.</strong> Per agen, kelompokkan vektor peristiwa dengan Spark MLlib (misalnya k-means). Peristiwa yang dekat dengan halaman wiki yang sudah ada bergabung dengan topik halaman itu alih-alih memulai topik baru, sehingga id halaman tetap stabil.</li>
<li><strong>Analisis.</strong> Beri skor pada setiap topik berdasarkan ukuran, kebaruan, dan jumlah sesi yang terlibat. Temukan note yang hampir duplikat, dan pasangan yang dekat tetapi bertentangan, misalnya dua perbaikan berbeda untuk error yang sama; urutan waktu dan bukti menentukan mana yang terbaru.</li>
<li><strong>Tulis halaman.</strong> Untuk setiap topik yang berubah, panggil LLM dari para eksekutor untuk menulis atau memperbarui satu halaman: apa yang benar saat ini, cara melakukannya, kegagalan yang diketahui. Setiap klaim mengutip id peristiwa asalnya.</li>
<li><strong>Verifikasi.</strong> Periksa setiap klaim terhadap peristiwa yang dikutipnya, sama seperti grep yang akan dijalankan agen. Klaim tanpa bukti dibuang. Ini adalah langkah “mengoreksi note terhadap transkrip” yang dijelaskan dalam esai.</li>
<li><strong>Publikasikan.</strong> Embed halaman-halaman tersebut, bawa halaman yang tidak berubah, tulis hasilnya sebagai koleksi baru <code translate="no">memory_wiki_&lt;run&gt;</code> melalui impor massal, periksa jumlah baris dan beberapa pertanyaan yang sudah dikenal, lalu alihkan alias. Simpan versi sebelumnya untuk rollback. Fakta yang paling sering digunakan lintas sesi menjadi baris <code translate="no">injected</code>, dalam anggaran tetap (padanan Claude Code adalah 200 baris pertama atau 25 KB dari <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Jadwalkan setiap malam, atau setelah sejumlah sesi baru per agen. Setiap run hanya menghitung ulang agen yang memiliki peristiwa baru; sisanya disalin ke depan. Mesin apa pun yang dapat membaca snapshot koleksi dan mengimpor koleksi baru secara massal cocok dengan pola yang sama; kami menggunakan Spark di sini karena konektor Milvus-nya publik dan terdokumentasi.</p>
<p>Perhatikan ukuran dari apa yang Anda hasilkan. Pada satu tugas Harvey dalam esai Anthropic, wiki tumbuh hingga 1,77x ukuran korpus sumbernya, jadi batasi panjang halaman dan pantau rasio wiki terhadap peristiwa per agen.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Haruskah Anda menggunakan managed dreaming Anthropic atau membuat sendiri?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Gunakan managed dreaming jika Anda sudah menjalankan Claude Managed Agents dan menginginkan kurasi tanpa harus memiliki pipeline. Buat sendiri jika Anda membutuhkan model yang berbeda, pencarian Anda sendiri, atau kendali atas penanganan data. Fakta yang menentukan pilihan ini, dari dokumentasi dreams Anthropic per 19 November 2026:</p>
<table>
<thead>
<tr><th>Pertanyaan</th><th>Managed dreaming (Anthropic)</th><th>Dibuat sendiri (mis. Milvus + job dream Spark)</th></tr>
</thead>
<tbody>
<tr><td>Status</td><td>Pratinjau riset; akses berdasarkan permintaan</td><td>Sesuai yang Anda rilis</td></tr>
<tr><td>Input</td><td>Satu memory store plus 1 hingga 100 sesi</td><td>Apa pun yang Anda catat</td></tr>
<tr><td>Output</td><td>Memory store baru; masukan tidak pernah dimodifikasi</td><td>Pilihan Anda; simpan versi lama untuk rollback</td></tr>
<tr><td>Runtime</td><td>Beberapa menit hingga beberapa jam, asinkron</td><td>Tergantung pada job Anda</td></tr>
<tr><td>Biaya</td><td>Tarif token standar untuk model yang dipilih</td><td>Token model ditambah penyimpanan indeks dan komputasi</td></tr>
<tr><td>Penanganan data</td><td>Tidak memenuhi syarat ZDR kecuali Managed Agents yang dihosting sendiri; tidak memenuhi syarat HIPAA</td><td>Infrastruktur Anda, kebijakan Anda</td></tr>
<tr><td>Pencarian atas memori</td><td>Alat file di sandbox; tidak ada indeks vektor yang didokumentasikan</td><td>Pencarian hibrida di wiki, grep (kata kunci, substring, filter JSON) pada peristiwa</td></tr>
</tbody>
</table>
<p>Dokumentasi juga menautkan resep cookbook untuk menjalankan dream Anda sendiri. Keduanya dapat digabungkan: dream terkelola atau yang dijalankan sendiri mengkurasi memori, dan Milvus menjaga setiap lapisan tetap dapat dicari.</p>
<h2 id="Try-it" class="common-anchor-header">Coba<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Buat prototipe rancangan lengkap di Milvus Standalone dalam Docker, atau di kluster Zilliz Cloud gratis (Zilliz Cloud adalah Milvus terkelola). Milvus Lite terlalu terbatas di sini: rancangan ini bergantung pada indeks NGRAM dan impor massal Spark, yang membutuhkan deployment server. Untuk database, lihat Milvus di GitHub; untuk job offline, lihat panduan konektor Spark.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Apa itu memori agen?</h3><p>Memori agen adalah pengetahuan yang diperoleh agen AI dari pekerjaannya sendiri dan disimpannya lintas sesi. Esai Anthropic 6 November 2026 mengorganisasikannya ke dalam empat lapis: transkrip yang dapat dicari, catatan memori yang ditulis agen, representasi terstruktur seperti wiki, dan konteks injected kecil yang dimuat di awal setiap sesi. Ini tidak mencakup fine-tuning, in-context learning, dan kompaksi.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Apa itu Claude dreaming?</h3><p>Dreaming adalah proses offline di mana Claude meninjau transkrip sesi sebelumnya dan penyimpanan memori yang ada, lalu menghasilkan penyimpanan yang diorganisasi ulang: duplikat digabung, entri basi atau yang saling bertentangan diganti, dan wawasan baru ditambahkan. Dalam Claude API, ini adalah tugas asinkron atas satu penyimpanan memori dan 1 hingga 100 sesi, dalam pratinjau riset per November 2026. Penyimpanan input tidak pernah dimodifikasi.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Apakah memori agen menggantikan RAG atau pencarian vektor?</h3><p>Tidak menurut hasil Anthropic sendiri. Pada korpus dokumentasi sekitar 350.000 file, wiki hasil dreaming ditambah pencarian memenuhi 61% kriteria penilaian dibandingkan 53% untuk pencarian saja, dan wiki saja mencapai 48%. Memori yang dikurasi mengurangi seberapa banyak agen harus mencari, tetapi hasil terbaik tetap mempertahankan lapisan pencarian di atas materi mentah.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Bagaimana cara membangun memori agen di Milvus?</h3><p>Gunakan dua koleksi. Koleksi <code translate="no">memory_events</code> yang bersifat append-only menyimpan setiap giliran, panggilan alat, dan catatan; agen mencari detail pasti di dalamnya dengan pencocokan kata kunci, pencocokan substring, dan filter JSON. Koleksi <code translate="no">memory_wiki</code> menyimpan satu halaman per topik; agen mencarinya dengan pencarian hibrida dense dan BM25 untuk menemukan arah dan topik terkait. Tugas Spark offline mengelompokkan peristiwa, menulis dan memverifikasi halaman wiki, mengimpornya secara massal sebagai versi koleksi baru, dan mengalihkan alias, sehingga sesi tidak pernah terblokir dan setiap versi dapat di-rollback.</p>
