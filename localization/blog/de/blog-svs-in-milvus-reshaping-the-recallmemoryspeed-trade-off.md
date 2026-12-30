---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: >-
  SVS in Milvus: Neugestaltung des Trade-offs zwischen Recall, Speicher und
  Geschwindigkeit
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
  SVS Vamana mit LeanVec-Kompression schlägt HNSW SQ8 bei QPS und Latenz bei 95
  % Recall, steigt weiter auf 98 % und 99 % Recall, wo HNSW SQ8 zusammenbricht,
  und erreicht das schneller als HNSW FP16 — mit einem Speicherbedarf, der Ihre
  Kosten bei Skalierung unter Kontrolle hält.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>Update (Dezember 2026):</strong> SVS ist in den Milvus-v3.0.7+-Images für x86-64 ab sofort standardmäßig aktiviert. Siehe „Aktivieren von SVS“ weiter unten.</p>
</blockquote>
<p>Jeder Produktions-Vektorindex erzwingt zur Suchzeit denselben Zielkonflikt: <strong>hoher Recall, geringer Speicherbedarf und schnelle Abfragen</strong> – man bekommt selten alle drei gleichzeitig. Erhöht man den Recall, bezahlt man dafür in der Regel – entweder mit Speicher (weil man die Komprimierung aufgibt) oder mit Latenz (weil man das Suchfenster ausweitet, bis der Durchsatz einbricht). Und das gilt nur für die Suchzeit – der Aufbau des Index verursacht eigene Kosten, insbesondere bei Graph-Indizes. Der <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Leitfaden zur Kostenoptimierung</a> von Milvus legt diesen Zielkonflikt offen dar: Für kostenkritische Workloads empfiehlt er <code translate="no">IVF_SQ8</code> wegen seiner etwa 4-fachen Speicherersparnis und kennzeichnet HNSW als die speicherhungrige Wahl, zu der man „nur dann greift, wenn die Latenz wichtiger ist als die Kosten.“</p><p>Aber viele Produktions-Workloads <em>brauchen</em> tatsächlich Geschwindigkeit und Recall der HNSW-Klasse – RAG-Pipelines, agentisches Retrieval und Empfehlungssysteme reagieren alle empfindlich darauf, was in den Top-k fehlt, und wollen den Recall zunehmend über die ~95 % hinaussteigern, die quantisiertes HNSW bequem liefert. Der übliche Weg, die Speicherkosten von HNSW abzumildern, ist die Skalarquantisierung: <code translate="no">HNSW_SQ</code> (unterstützt durch <a href="https://github.com/facebookresearch/faiss">Faiss</a>) mit <code translate="no">SQ8</code> quantisiert jede Dimension auf 8 Bits, was eine schnelle Suche mit ~95 % Recall zu einem Bruchteil des Speichers ermöglicht, den Vollpräzision erfordert. Das ist die pragmatische High-Performance-Basislinie, auf die sich die meisten Teams einigen – und genau diese beginnt zu bröckeln, sobald man mehr als 95 % Recall benötigt.</p><p><strong>SVS Vamana</strong>, ein neuer Index in Milvus, der auf Intels <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a>-Bibliothek basiert, verändert die Gleichung. Mit aktivierter <strong>LeanVec</strong>-Komprimierung – wir nennen das <strong>SVS LeanVec</strong> – liegt seine Recall-vs.-QPS-Kurve über den gesamten Betriebsbereich oberhalb von HNSW SQ8 und HNSW FP16 – mehr Durchsatz und geringere Latenz bei jedem Recall-Wert, wobei sich der Vorsprung vergrößert, je höher man den Recall treibt, und das Ganze bleibt deutlich unterhalb der Speicherkosten von FP16. Es <strong>verschiebt erheblich</strong> den Recall-/Speicher-/Leistungs-Kompromiss, den die meisten Teams als feststehend betrachten.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec liegt beim Durchsatz (links, höher ist besser) und bei der Latenz (rechts, niedriger ist besser) über den gesamten Recall-Bereich vorn.</em></p><p>Dieser Beitrag erläutert, was SVS Vamana und LeanVec tatsächlich tun, warum der Speicher die Achse ist, die über Ihre Rechnung entscheidet, und zeigt dann die Zahlen für vier Datensätze bei den Kennzahlen, die in der Produktion zählen: <strong>Queries pro Sekunde, P99-Latenz, Ladezeit, Speicherbedarf und die Kennzahl, die alles miteinander verbindet, Durchsatz pro Gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Warum dieser Zielkonflikt eigentlich ein Kostenproblem ist<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Recall, Speicher und Geschwindigkeit</strong> sind miteinander verknüpft, weil es auf die Kosten ankommt. Bei einem In-Memory-Vektorindex ist der Speicher der Punkt, an dem die Rechnung anfällt – derselbe <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Kostenoptimierungsleitfaden</a> beziffert <strong>85–90 %</strong> Ihrer Ausgaben auf den Speicher, denn das Vorhalten von Vektoren und ihres Graphen im RAM macht die Suche schnell. Die Stellhebel sind also einfach:</p>
<ul>
<li><strong>Stärker komprimieren</strong> → günstiger, aber der Recall sinkt, es sei denn, Sie verbreitern die Suche.</li>
<li><strong>Die Suche verbreitern</strong> → der Recall erholt sich, aber Latenz und Kosten pro Abfrage steigen.</li>
<li><strong>In voller Präzision speichern</strong> → der Recall ist einfach zu erreichen, aber der Speicher – und die Rechnung – explodieren.</li>
</ul>
<p>Bei 95 % Recall können Sie dieser Falle mit HNSW SQ8 entkommen. Über 95 % hinaus zwingt quantisiertes HNSW Sie zurück zur Speicherung in voller Präzision oder zu unpraktisch breiten Suchen. SVS LeanVec komprimiert <em>das, was Sie durchlaufen</em> sehr aggressiv, während <em>das, womit Sie neu bewerten</em> genau genug bleibt, um die Genauigkeit wiederherzustellen – und das durchgängig mit quantisierten Vektoren, niemals mit einer Vollpräzisionskopie. So funktioniert das.</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Was ist SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana basiert auf einem <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana-Graphen</strong></a> — demselben In-Memory-Näherungsgraphen hinter <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, der so beschnitten ist, dass die Suche in wenigen weitreichenden Sprüngen zum Query „springt“, anstatt sich von Nachbar zu Nachbar zu bewegen. Das allein macht ihn zu einem soliden Graph-Index. Was ihn für speicherbeschränkte Produktionsumgebungen attraktiv macht, ist die darüberliegende Kompression: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: Dimensionsreduzierung <em>und</em> Quantisierung in einem</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> komprimiert Vektoren auf zwei Arten gleichzeitig:</p>
<ul>
<li><strong>Dimensionsreduzierung.</strong> Jeder Vektor wird durch eine lineare Projektion auf einen Bruchteil seiner ursprünglichen Dimensionalität reduziert — die Hälfte, ein Viertel, ein Sechstel, je nach Konfiguration. Der Vamana-Graph wird auf Basis dieser reduzierten <strong>primären</strong> Darstellung aufgebaut und durchsucht, sodass die meisten Distanzberechnungen während der Traversierung in einem viel kleineren Raum stattfinden.</li>
<li><strong>Quantisierung.</strong> Sowohl die reduzierten primären Vektoren als auch eine volldimensionale <strong>sekundäre</strong> Kopie werden mit <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Locally-adaptive Vector Quantization) komprimiert — typischerweise <strong>4 Bit</strong> pro Dimension für die primäre Struktur, die die Hauptarbeit während der Traversierung leistet, und <strong>8 Bit</strong> pro Dimension für die sekundäre Struktur, die zur Neubewertung der endgültigen Kandidaten verwendet wird und die durch die Dimensionsreduzierung verlorene Genauigkeit zurückgewinnt. Beachten Sie, dass die sekundäre Kopie <em>volldimensional, aber weiterhin quantisiert</em> ist — LeanVec behält niemals eine float32-Kopie in voller Präzision. Diese sekundäre Kopie mit 8 Bit pro Dimension ist bereits etwa 4× kleiner als das ursprüngliche float32-Embedding; sie ist nur relativ zur aggressiv komprimierten primären Darstellung „hochauflösend“, nicht voll präzise.</li>
</ul><p>Hier ist die zentrale Intuition und der Mechanismus hinter jeder Zahl unten. SQ8 reduziert jede Dimension auf 8 Bits, sucht aber bei <em>jedem Hop</em> weiterhin den <em>volldimensionalen</em> Vektor. LeanVec sucht bei jedem Hop einen <em>viel kleineren, niedrigdimensionalen</em> Vektor und bewertet die kleine überlebende Kandidatenmenge anhand der volldimensionalen (aber weiterhin 8-Bit-)Sekundärkopie neu. Weniger Daten durch den Speicher auf dem heißen Pfad, und selbst der Re-Ranking-Durchlauf berührt nie einen Vektor in voller Präzision — genau so ist es gleichzeitig schneller, kleiner <em>und</em> hoch in der Recall-Kurve.</p>
<p>Standardmäßig verwendet LeanVec einen <strong>Out-of-Distribution-Modus (OOD)</strong>, der <em>zwei</em> Projektionen lernt — eine für die Basisvektoren, eine für die Abfragen — anstelle der einzelnen gemeinsamen Projektion des einfacheren In-Distribution-Builds (ID). Diese zusätzliche Flexibilität glänzt, wenn Abfragen und indizierte Vektoren unterschiedlichen Verteilungen folgen (cross-modale Text-zu-Bild-Suche als kanonischer Fall) und hilft auch bei In-Distribution. OOD kostet etwas zusätzliche Build-Zeit, sodass Sie zum ID-Build wechseln können, wenn die Build-Geschwindigkeit wichtiger ist; wir benchmarken beide.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre><h2 id="Trying-It-in-Milvus" class="common-anchor-header">Ausprobieren in Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Das ist der Mechanismus – so setzen Sie ihn ein. Das Erstellen des Index erfolgt wie bei jedem anderen Milvus-Index:</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>Zur Suchzeit steuert <code translate="no">search_window_size</code> den Kompromiss zwischen Recall und Latenz, genau wie <code translate="no">ef</code> bei HNSW. Zusätzlich muss <code translate="no">search_buffer_capacity</code> mindestens so groß wie <code translate="no">search_window_size</code> sein.</p>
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
<p>Die vollständige Parameterreferenz finden Sie in der <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS-Vamana-Indexdokumentation</a> – Graph-Konstruktions-Tuning, OOD und die anderen Speicherarten (FP32, FP16, SQ8 für unkomprimiertes SVS Vamana; LVQ4x0/LVQ4x4/LVQ4x8 für LVQ-Quantisierung ohne Dimensionsreduktion).</p>
<p><strong>SVS aktivieren.</strong> Ab Milvus v3.0.7 ist SVS in den offiziellen Milvus-Images für Linux x86-64 standardmäßig aktiviert (z. B. <code translate="no">milvusdb/milvus:v3.0.7</code>). Ziehen Sie einfach das Image und erstellen Sie den Index wie oben gezeigt. SVS ist in den ARM64-Images nicht enthalten. Bei früheren Versionen bauen Sie Milvus aus dem Quellcode mit <code translate="no">make milvus USE_SVS=ON</code>.</p>
<p><strong>Speicherart wählen.</strong> <code translate="no">LeanVec4x8</code> ist eine gute Standardwahl – Dimensionsreduktion plus 4-Bit/8-Bit-LVQ – und genau das, was wir hier benchmarkt haben. Von dort aus:</p>
<ul>
<li>Möchten Sie <strong>mehr Recall / höhere Wiedergabetreue</strong> (auf Kosten von etwas Speicher)? Verwenden Sie LVQ <em>ohne</em> Dimensionsreduktion (<code translate="no">LVQ4x8</code>) oder erhöhen Sie die LeanVec-Dimension (das Suffix <code translate="no">_N</code> im Factory-String).</li>
<li>Möchten Sie einen <strong>geringeren Speicherbedarf</strong> (auf Kosten von etwas Recall)? Gehen Sie aggressiver vor – eine niedrigere LeanVec-Dimension, eine 4-Bit-Sekundärquantisierung (<code translate="no">LeanVec4x4</code>) oder ein 4-Bit-LVQ ohne Sekundärquantisierung (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Nicht auf Intel?</strong> Verwenden Sie <code translate="no">FP16</code> oder <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Das Setup<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben SVS LeanVec (<code translate="no">LeanVec4x8</code>-Speicher – 4-Bit primär, 8-Bit sekundär – sowohl mit als auch ohne OOD, bei verschiedenen Suchfenstergrößen) mit dem Faiss-basierten <code translate="no">HNSW_SQ</code>-Index von Milvus in beiden Skalarquantisierungs-Speichermodi (<code translate="no">FP16</code> und <code translate="no">SQ8</code>) über vier Dataset-/Größenkombinationen hinweg verglichen:</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>Dimensionen</strong></th><th><strong>Vektoren</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Für jedes Dataset haben wir die Suchparameter jedes Index über eine Reihe von Recall-Werten variiert – und dabei die vollständigen Recall-QPS-Kurven aufgezeichnet – sowohl bei <strong>k=10 als auch k=100</strong>. Wir haben <strong>Indexladezeit</strong>, <strong>Queries pro Sekunde (QPS)</strong> und <strong>P99-Latenz</strong> bei einer festen Parallelität von 100 Client-Threads gemessen.</p><p>Wir verwenden den <strong>16-Bit-FP16</strong>-Modus von HNSW als schwergewichtige Basislinie anstelle von unkomprimiertem 32-Bit-FP32. FP32 speichert doppelt so viele Bytes pro Vektor (≈2× Speicher von FP16) ohne Suchdurchsatzvorteil und mit praktisch identischem Recall, daher ist FP16 das stärkere, kostengünstigere HNSW zum Vergleich – der Speichervorsprung von SVS gegenüber einfachem FP32-HNSW wäre nur noch größer.</p>
<p><strong>Details zum Aufbau.</strong> SVS-Builds verwendeten einen Vamana-Graphen mit maximalem Grad 64 (Konstruktionsfenster 200) und einer LeanVec-Dimension von 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW verwendete M=32 (bis zu <code translate="no">2M = 64</code> Nachbarn pro Knoten in seiner Basisebene) und efConstruction=200 – der einlagige Vamana-Graph von SVS mit maximalem Grad 64 entspricht also der Konnektivität der HNSW-Basisebene. Alle Indizes verwendeten die Metrik <strong>COSINE</strong>. Wir haben alles mit <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> ausgeführt: Milvus auf einem AWS-<code translate="no">r8id.4xlarge</code>-Server (16 vCPUs, Intel Xeon 6, 128 GiB RAM, 950 GB NVMe-SSD), gesteuert von einem <code translate="no">c8i.4xlarge</code>-Client (16 vCPUs, Intel Xeon 6). Milvus 3.0 (Vorabversion, Commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Das vollständige Recall-QPS-Bild<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Abbildung in der Einleitung zeigt Cohere; dasselbe Muster gilt für alle vier Datensätze und den gesamten Recall-Bereich. Die folgenden Tabellen und Abbildungen gelten bei k=10; wir haben auch k=100 ausgewertet, was dieselbe Geschichte erzählt – SVS LeanVec liegt über den gesamten Recall-Bereich vorn. Die SVS-Zahlen verwenden LeanVec mit OOD an. OOD verbessert den Suchdurchsatz gegenüber der schneller aufzubauenden In-Distribution-Variante (ID) – ein kleiner Vorteil bei etwa 95% Recall, der bei höheren Zielen größer wird (und bei multimodalen Daten noch größer) – im Austausch für zusätzliche Build-Zeit (siehe Ladezeit). Der Gesamtvergleich gilt in beiden Fällen; die Abstände hier gelten mit OOD. Beginnen wir an einem typischen Betriebspunkt – etwa 95% Recall –, an dem SVS LeanVec bereits HNSW SQ8, die günstigste HNSW-Konfiguration, bei <strong>jedem Datensatz</strong> und <strong>sowohl</strong> bei QPS als auch bei P99-Latenz übertrifft:</p><table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS-Steigerung</strong></th><th><strong>Latenzreduzierung</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Alle Recall-Werte sind bei k=10 auf 95 % kalibriert; Parallelität = 100.</em></p>
<p><strong>Wichtigste Erkenntnisse:</strong></p><ul>
<li>Bis zu <strong>×1,84 mehr QPS</strong> und <strong>bis zu −38 % P99-Latenz</strong> im Vergleich zu HNSW SQ8 bei gleichem Recall von 95 %.</li>
<li>Die Gewinne sind bei den höherdimensionalen und größeren Datensätzen (Bioasq 1024D, OpenAI 5M) am größten — genau dort, wo die Kosten für das Verschieben von Vektoren mit voller Dimensionalität durch den Speicher am schwersten wiegen, und genau dort, wo sich die Dimensionsreduktion von LeanVec am meisten auszahlt.</li>
<li>SVS LeanVec <strong>übertraf HNSW FP16</strong> auch auf jedem hier verwendeten Datensatz — obwohl FP16 jede Dimension mit 16 Bit speichert, ganz ohne Dimensionsreduktion.</li>
</ul>
<p>Aber 95 % ist nur ein Punkt auf der Kurve — und <strong>der SVS-Vorteil wächst, je höher der geforderte Recall ist.</strong> Wie die Abbildung in der Einleitung zeigt, nimmt der Durchsatz von SVS LeanVec mit steigendem Recall nur sanft ab, während der von quantisiertem HNSW SQ8 regelrecht abstürzt. Die Cohere-1M-Zahlen machen die Divergenz konkret:</p><table>
<thead>
<tr><th><strong>Recall-Ziel</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8.723</td><td>21,15 ms</td><td><strong>12.233</strong></td><td><strong>16,08 ms</strong></td></tr>
<tr><td>98%</td><td>5.266</td><td>32,44 ms</td><td><strong>10.167</strong></td><td><strong>18,45 ms</strong></td></tr>
<tr><td>99%</td><td>1.590</td><td>86,23 ms</td><td><strong>7.252</strong></td><td><strong>24,59 ms</strong></td></tr>
</tbody>
</table><p>Der SVS-Vorteil <strong>wächst von ×1,4 bei 95 % Recall auf ×1,9 bei 98 % und ×4,6 bei 99 %.</strong> Bei 99 % ist der Durchsatz von HNSW SQ8 auf etwa ein <strong>Fünftel</strong> seines 95-%-Werts eingebrochen und seine P99-Latenz hat sich mehr als <strong>vervierfacht</strong> — so groß ist das Suchfenster, das es bei quantisierten Vektoren benötigt — während SVS LeanVec weit weniger eingebüßt hat.</p><p>Dasselbe Muster zeigt sich über alle Datensätze hinweg, und bei den größeren, höherdimensionalen ist es noch deutlicher: <strong>Bei den hier verwendeten Sucheinstellungen bricht der Durchsatz von HNSW SQ8 ein, wenn es sich der oberen Spanne des Recall-Bereichs nähert</strong>, und bleibt unter den höchsten Zielwerten bei OpenAI-500K, OpenAI-5M und Bioasq zurück. OpenAI-5M zeigt das deutlich:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec führt beim Durchsatz (links) und bei der Latenz (rechts) über den gesamten Recall-Bereich; HNSW SQ8 bleibt durchgehend zurück, und HNSW FP16 schließt die Lücke nur bei der höchsten Recall-Stufe (dazu unten mehr).</em></p>
<p>Damit bleibt <strong>HNSW FP16</strong> als Alternative mit höherer Genauigkeit — aber es trägt die vollen 16-Bit-pro-Dimension-Speicherkosten von HNSW, und SVS kann selbst dort mithalten oder es übertreffen:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec erreicht 7.252 QPS gegenüber 4.873 bei FP16 — ein <strong>QPS-Vorsprung von 49 % und 28 % niedrigere P99-Latenz</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4.523 QPS / 35,95 ms P99 gegenüber FP16 3.868 QPS / 42,14 ms — bei beidem vorn.</li>
<li><strong>OpenAI 5M, 99%:</strong> der einzige Fall, in dem FP16 gewinnt (1.186 QPS / 114,28 ms gegenüber 1.011 QPS / 131,44 ms). Die aggressive 6-fache Dimensionsreduktion, die wir verwendet haben, benötigt bei dieser Größenordnung ein breites Suchfenster. SVS LeanVec bietet genau dafür die LeanVec-Dimension an — eine sanftere Reduktion (÷3 oder ÷4 statt ÷6) tauscht etwas Speicher gegen Geschwindigkeit und ist der erste Stellhebel, den wir hier drehen würden.</li>
</ul>
<p>Diese eine Ausnahme kennzeichnen wir bewusst: Bei OpenAI-5M ganz am oberen Ende des Bereichs liegt FP16 knapp vorn — ein einstellbarer LeanVec-Dim-Regler, keine grundsätzliche Grenze. Überall sonst, über den gesamten Recall-Bereich hinweg, <strong>bleibt die Kurve von SVS LeanVec vorn.</strong></p>
<p><strong>Bioasq ist schlicht ein schwieriger Datensatz:</strong> Bei dem hier verwendeten maximalen Grad des Graphen erreicht kein Index einen Recall von 0,99 — nicht einmal HNSW FP16 — aber über den Bereich, den er unterstützt, liegt SVS LeanVec weiterhin beim Durchsatz vorn und übertrifft HNSW SQ8.</p>
<p>Diese Zahlen sind das Ende-zu-Ende-Ergebnis des vollständigen SVS-LeanVec-Stacks — des Vamana-Graphen, der LeanVec-Dimensionsreduktion und der integrierten Verfeinerung mit LVQ-Quantisierung in einer für x86 optimierten Implementierung — nicht der Versuch, den Beitrag der einzelnen Komponenten zu isolieren. Worauf es in der Praxis ankommt, ist die kombinierte Wirkung, und diese Zahlen bilden genau das ab.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Das TCO-Bild: Speicher und Durchsatz pro GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Geschwindigkeit ist die eine Hälfte der Geschichte; die andere Hälfte ist, was es kostet, diese Geschwindigkeit im laufenden Betrieb zu halten — und wie eingangs erwähnt, entfällt der größte Teil der Rechnung auf den Speicher. Der ungefähre Speicherbedarf pro Vektor ist leicht zu überschlagen (bei Dimensionalität <em>d</em>): HNSW FP16 speichert ~2·<em>d</em> Bytes, HNSW SQ8 ~<em>d</em> und <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — SVS sollte also deutlich unter FP16 und nahe an SQ8 liegen. Hinzu kommt, dass jeder Graphindex pro Knoten Nachbarlisten speichert (≈ Ausgangsgrad × 4 Bytes/Knoten — der Vamana-Grad bzw. 2·M für HNSW): eine dimensionsunabhängige Kostenkomponente, die bei niedrigem <em>d</em> stärker ins Gewicht fällt und bei hoher Dimensionalität mit moderatem M abflacht.</p>
<p>Das haben wir tatsächlich gemessen: den <strong>residenten Speicher des geladenen Index während der Verarbeitung von Abfragen</strong> — die Zahl, die in Milvus Ihre laufenden Kosten bestimmt, denn das ist es, was jeder QueryNode im RAM hält. Sie entscheidet, wie viele Vektoren pro Knoten Platz finden, und multipliziert sich mit jeder Replik, die Sie laden.</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>Residenter Speicher des auf dem QueryNode geladenen und aktiven Vektorindex (die von Milvus gemeldete</em> <code translate="no">_vector_index_</code> <em>Metrik), gemessen auf dem Benchmark-Host. SVS-Konfiguration:</em> <code translate="no">_LeanVec4x8_</code><em>, LeanVec-Dim = 256 (Cohere / OpenAI) und 512 (Bioasq).</em></p>
<p>Eine Anmerkung zum transienten Verhalten: Das Laden eines Index in einen QueryNode benötigt kurzzeitig mehr als den residenten Fußabdruck, während das Segment in den Speicher geholt wird — aber dieser Overhead ist über alle drei Indizes hinweg proportional ähnlich, sodass die Rangfolge unverändert bleibt: Der Spitzenwert von SVS LeanVec beim Laden bleibt deutlich unter dem von HNSW FP16 und entspricht damit seinem Vorteil beim Speicherfußabdruck im stationären Zustand.</p><p>Bei jedem Datensatz <strong>liegt der Serving-Footprint von SVS LeanVec bei 57–68 % von HNSW FP16</strong> — während es auf jeder Recall-Stufe den Durchsatz von FP16 erreicht oder übertrifft — und befindet sich im selben speicherarmen Bereich wie HNSW SQ8 (innerhalb von ~10–20 % davon), der günstigsten Option. Genau darum geht es: Geschwindigkeit auf FP16-Niveau oder besser bei Speicher nahe SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Durchsatz pro GiB: wo Geschwindigkeit und Kosten aufeinandertreffen</h3><p>Was dieser Footprint tatsächlich bringt, wird am deutlichsten, wenn man den Durchsatz durch ihn dividiert: <strong>Queries pro Sekunde pro GiB Index</strong> — wie viel Durchsatz Ihnen jedes GiB RAM bringt. Höher ist günstiger. Hier ist es bei 99 % Recall, wo sich die Speicher- und Geschwindigkeitsvorteile gegenseitig verstärken:</p><table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS im Vergleich zu FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2.866</td><td>1.639</td><td><strong>6.593</strong></td><td>&times;2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2.418</td><td><em>stagniert unter 99%</em></td><td><strong>4.970</strong></td><td>&times;2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>stagniert unter 99%</em></td><td><strong>112</strong></td><td>&times;1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS bei 99% Recall, Parallelität 100) &divide; (residenter Indexspeicher in GiB). Bioasq wird hier weggelassen — kein Index erreicht darauf 99% Recall (siehe Hinweis oben). SQ8 stagniert unter 99% bei beiden OpenAI-Datensätzen.</em></p><p><strong>SVS LeanVec liefert bei 99 % Recall 1,5- bis 2,3-mal mehr Abfragen pro Sekunde pro GiB als HNSW FP16.</strong> Diese Kennzahl schmeichelt SVS nicht durch Arithmetik, sondern weil SVS der einzige Index hier ist, der bei hohem Recall gleichzeitig <em>schnell</em> (Zähler) und <em>klein</em> (Nenner) ist — FP16 ist schnell, aber speicherhungrig; SQ8 ist klein, kann aber bei den meisten Datensätzen keine 99 % erreichen. Das deutlichste Beispiel ist OpenAI-5M: Obwohl FP16 dort einen geringfügig <em>höheren</em> rohen QPS-Wert aufweist (1.186 gegenüber 1.011), liefert SVS immer noch ~1,5-mal mehr Durchsatz pro GiB, weil es dies in 9,0 GiB statt 15,6 GiB erreicht.</p><h2 id="Load-Time" class="common-anchor-header">Ladezeit<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Noch eine praktische Dimension: <strong>Build- und Ladezeit.</strong> Da LeanVec eine kleinere, stärker komprimierte Struktur aufbaut, lädt SVS LeanVec auch schneller als HNSW – und der optionale OOD-Modus ermöglicht es, einen Teil dieser Build-Geschwindigkeit gegen eine bessere Abfrageleistung einzutauschen. Wir haben daher beide Einstellungen gemessen. Weitere Details zum Deaktivieren des OOD-Modus, um die Build-Leistung zu beschleunigen, wenn der Abfragedurchsatz weniger kritisch ist, finden Sie in der <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS-Vamana-Dokumentation</a>.</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (ohne OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1.532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6.270 s</td><td>7.650 s</td><td><strong>3.811 s</strong> (×0.61)</td><td>6.326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Gesamte Build-/Ladezeit; ×-Werte beziehen sich auf HNSW FP16. Die Abfrageergebnisse an anderer Stelle in diesem Beitrag verwenden den OOD-Build.</em></p>
<p>Zwei klare Muster sind erkennbar:</p>
<ul>
<li><strong>Ohne OOD lädt SVS LeanVec auf jedem von uns getesteten Datensatz 22–39 % schneller als HNSW</strong> – der direkte Vorteil einer kleineren, niedrigerdimensionalen und stärker quantisierten Struktur.</li>
<li><strong>Mit OOD ist das Bild gemischt</strong> – von etwa gleichauf mit HNSW (OpenAI-5M) bis deutlich darüber bei Bioasq (~1,9× der Build-Zeit von HNSW FP16). OOD fügt Build-Arbeit hinzu, um die Darstellung für schnellere Abfragen zu verbessern – ein echter Kompromiss.</li>
</ul><p>Das Ergebnis ist eine Wahl zwischen den beiden LeanVec-Builds: <strong>LeanVec ID erstellt viel schneller als HNSW und liefert bei üblichem (~95 %) Recall einen Abfragedurchsatz nahe dem von OOD</strong>, während <strong>OOD mehr Build-Zeit investiert, um bei Abfragen weiter davonzuziehen – zunehmend mehr bei den höchsten Recall-Zielen.</strong> Greifen Sie zu ID, wenn die Build-Zeit wichtig ist oder die Recall-Ziele moderat sind; greifen Sie zu OOD, wenn Sie bei hohem Recall maximalen Abfragedurchsatz wünschen.</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Welchen Index sollten Sie tatsächlich verwenden?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Ihre Situation</strong></th><th><strong>Verwenden Sie</strong></th><th><strong>Warum</strong></th></tr>
</thead>
<tbody>
<tr><td>~95 % Recall reicht aus, knappstes Speicherbudget</td><td>SVS LeanVec <em>oder</em> HNSW SQ8</td><td>Beide sind günstig; SVS bietet Ihnen bei gleichem Recall mehr QPS und geringere Latenz und lässt Ihnen Raum, den Recall später ohne Neuarchitektur zu erhöhen.</td></tr>
<tr><td>Sie benötigen 98–99 % Recall</td><td>SVS LeanVec</td><td>HNSW SQ8 bricht entweder im Durchsatz ein oder lässt sich überhaupt nicht auf das Ziel kalibrieren; SVS bleibt schnell und erreicht es.</td></tr>
<tr><td>Sie setzen heute für hohen Recall HNSW FP16 ein</td><td>SVS LeanVec</td><td>Erreicht oder übertrifft die FP16-QPS/-Latenz bei einem Bruchteil des Speichers – der deutlichste TCO-Gewinn in unseren Daten.</td></tr>
<tr><td>Crossmodale / verteilungsverschobene Abfragen</td><td>SVS LeanVec (OOD, die Standardeinstellung)</td><td>Die getrennten Basis-/Query-Projektionen von OOD helfen am meisten, wenn Abfragen und indizierte Vektoren unterschiedlichen Verteilungen folgen.</td></tr>
<tr><td>Schnellste Builds oder Recall um ~95 %</td><td>SVS LeanVec mit deaktiviertem OOD (ID)</td><td>Erstellt schneller als die Standardeinstellung, mit nahezu OOD-Query-Leistung bei gängigem Recall.</td></tr>
<tr><td>Sehr hoher Recall bei sehr großem Maßstab (mehrere Millionen, hochdimensional)</td><td>SVS LeanVec, stimmen Sie die LeanVec-Dimension ab</td><td>Eine sanftere Dimensionsreduktion tauscht ein wenig Speicher gegen Durchsatz; die einzige Stelle, an der rohes FP16 noch die Nase vorn haben kann.</td></tr>
</tbody>
</table><h2 id="Wrapping-Up" class="common-anchor-header">Fazit<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die übliche Geschichte bei der Vektorindex-Kompression lautet: „Tausche Recall oder Latenz gegen weniger Speicher – wähle zwei.“ SVS LeanVec verschiebt das bei den meisten von uns getesteten Workloads deutlich: Es schlägt HNSW SQ8 bei 95 % Recall und zieht weiter davon, je weiter man den Recall nach oben treibt, wo der Durchsatz von quantisiertem HNSW steil abfällt – und es bleibt schneller als HNSW FP16, bei einem Speicherbedarf nahe dem günstigen Ende der Skala, was darüber entscheidet, wie weit und wie kostengünstig man skalieren kann.</p>
<p>Wenn Sie HNSW heute betreiben – quantisiert oder nicht – und Ihnen Recall wichtig ist, dann ist SVS LeanVec einen direkten Vergleichstest auf Ihren eigenen Daten wert. Starten Sie mit der <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS-Vamana-Dokumentation</a> und erzählen Sie uns in der <a href="https://milvus.io/community">Milvus-Community</a>, wie es gelaufen ist – wir lesen jede Benchmark, die Sie uns entgegenwerfen.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Danksagungen<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir möchten allen bei Intel und Zilliz danken, die zusammengearbeitet haben, um die Intel SVS-Bibliothek in Milvus zu integrieren. Von Intel sind dies Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev und Yue Jiao; von Zilliz Li Liu, Alexandr Guzhva sowie die gesamten Knowhere- und Milvus-Teams, die SVS in Knowhere und Milvus integriert und validiert haben.</p>
