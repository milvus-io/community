---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: >-
  SVS in Milvus: Den Trade-off zwischen Recall, Speicher und Geschwindigkeit neu
  gestalten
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
  SVS Vamana mit LeanVec-Kompression übertrifft HNSW SQ8 bei QPS und Latenz bei
  95% Recall, steigt weiter auf 98% und 99% Recall, wo HNSW SQ8 einbricht, und
  erreicht dies schneller als HNSW FP16 – mit einem Speicherbedarf, der Ihre
  Kosten bei Skalierung unter Kontrolle hält.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Jeder Produktions-Vektorindex erzwingt zur Suchzeit denselben Kompromiss: <strong>hoher Recall, ein kleiner Speicherbedarf und schnelle Abfragen</strong> — selten bekommt man alle drei gleichzeitig. Erhöht man den Recall, zahlt man in der Regel dafür — beim Speicher (indem man die Kompression weglässt) oder bei der Latenz (indem man das Suchfenster vergrößert, bis der Durchsatz einbricht). Und das gilt nur für die Suchzeit — die Indexerstellung selbst ist ein eigener Kostenfaktor, besonders bei Graph-Indizes. Der <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Kostenoptimierungs-Leitfaden</a> von Milvus legt den Kompromiss unmissverständlich dar: Für kostensensible Workloads empfiehlt er <code translate="no">IVF_SQ8</code> wegen der etwa 4× Speicherersparnis und bezeichnet HNSW als die speicherhungrige Wahl, die man nur dann heranzieht, „wenn Latenz wichtiger ist als Kosten“.</p>
<p>Aber viele Produktions-Workloads <em>benötigen</em> tatsächlich Geschwindigkeit und Recall auf HNSW-Niveau — RAG-Pipelines, agentische Abrufsysteme und Empfehlungssysteme reagieren alle empfindlich darauf, was im Top-k fehlt, und wollen den Recall zunehmend über die ~95% hinaus treiben, die quantisiertes HNSW mühelos liefert. Der übliche Weg, die Speicherkosten von HNSW abzumildern, ist die skalare Quantisierung: <code translate="no">HNSW_SQ</code> (basiert auf <a href="https://github.com/facebookresearch/faiss">Faiss</a>) mit <code translate="no">SQ8</code> quantisiert jede Dimension auf 8 Bit, was eine schnelle Suche mit ~95% Recall bei einem Bruchteil des Speicherbedarfs von voller Präzision ermöglicht. Das ist die pragmatische Hochleistungs-Basislinie, auf die sich die meisten Teams einigen — und genau sie beginnt zu bröckeln, sobald man mehr als 95% Recall braucht.</p>
<p><strong>SVS Vamana</strong>, ein neuer Index in Milvus, der auf Intels <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a>-Bibliothek basiert, ändert die Rechnung. Mit aktivierter <strong>LeanVec</strong>-Kompression — wir nennen das <strong>SVS LeanVec</strong> — liegt seine Recall-QPS-Kurve über dem gesamten Betriebsbereich oberhalb von HNSW SQ8 und HNSW FP16: mehr Durchsatz und geringere Latenz bei jedem gegebenen Recall, wobei der Vorsprung wächst, je höher man den Recall treibt, und das alles bei deutlich geringerem Speicherbedarf als FP16. Es <strong>verschiebt signifikant</strong> den Kompromiss aus Recall, Speicher und Leistung, den die meisten Teams als feststehend betrachten.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec ist über den gesamten Recall-Bereich führend beim Durchsatz (links, höher ist besser) und bei der Latenz (rechts, niedriger ist besser).</em></p>
<p>Dieser Beitrag erläutert, was SVS Vamana und LeanVec tatsächlich tun, warum der Speicher die Achse ist, die über Ihre Rechnung entscheidet, und zeigt dann die Zahlen über vier Datensätze hinweg bei den Metriken, die in der Produktion zählen: <strong>Queries pro Sekunde, P99-Latenz, Ladezeit, Speicherbedarf und die Metrik, die alles miteinander verbindet, Durchsatz pro Gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Warum dieser Kompromiss eigentlich ein Kostenproblem ist<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Recall, Speicher und Geschwindigkeit</strong> sind miteinander verflochten, weil letztlich alles auf die Kosten hinausläuft. Bei einem In-Memory-Vektorindex ist der Speicher der Ort, an dem die Rechnung anfällt — derselbe <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Kostenoptimierungs-Leitfaden</a> setzt <strong>85–90%</strong> Ihrer Ausgaben dort an, denn die Vektoren und ihren Graphen im RAM zu halten, macht die Suche schnell. Die Stellhebel sind also einfach:</p>
<ul>
<li><strong>Stärker komprimieren</strong> → billiger, aber der Recall sinkt, sofern man die Suche nicht erweitert.</li>
<li><strong>Die Suche erweitern</strong> → Der Recall erholt sich, aber Latenz und Kosten pro Abfrage steigen.</li>
<li><strong>In voller Präzision speichern</strong> → Recall ist einfach, aber der Speicher — und die Rechnung — explodieren.</li>
</ul>
<p>Bei 95% Recall können Sie dieser Falle mit HNSW SQ8 entkommen. Oberhalb von 95% zwingt quantisiertes HNSW Sie zurück zur Speicherung in voller Präzision oder zu unpraktikabel breiten Suchen. SVS LeanVec komprimiert <em>das, was Sie durchlaufen</em>, sehr aggressiv, während <em>das, womit Sie neu bewerten</em>, ausreichend treu bleibt, um die Genauigkeit wiederherzustellen — und das durchgehend mit quantisierten Vektoren, niemals mit einer Kopie in voller Präzision. So funktioniert das.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Was ist SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana baut auf einem <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>Vamana-Graphen</strong></a> auf — demselben In-Memory-Nähegraphen, der hinter <a href="https://milvus.io/docs/diskann.md">DiskANN</a> steckt, und ist so beschnitten, dass die Suche in wenigen weitreichenden Sprüngen zum Query „springt“, statt sich von Nachbar zu Nachbar zu hangeln. Das allein macht ihn zu einem soliden Graph-Index. Was ihn für speicherbeschränkte Produktionsumgebungen attraktiv macht, ist die darübergelegte Kompression: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: Dimensionsreduktion <em>und</em> Quantisierung in einem</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> komprimiert Vektoren auf zwei Arten gleichzeitig:</p>
<ul>
<li><strong>Dimensionsreduktion.</strong> Jeder Vektor wird mittels einer linearen Projektion auf einen Bruchteil seiner ursprünglichen Dimensionalität reduziert — die Hälfte, ein Viertel, ein Sechstel, je nach Konfiguration. Der Vamana-Graph wird über diese reduzierte <strong>primäre</strong> Darstellung aufgebaut und durchsucht, sodass die meisten Distanzberechnungen während des Durchlaufs in einem viel kleineren Raum stattfinden.</li>
<li><strong>Quantisierung.</strong> Sowohl die reduzierten primären Vektoren als auch eine volldimensionale <strong>sekundäre</strong> Kopie werden mit <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Locally-adaptive Vector Quantization) komprimiert — typischerweise <strong>4 Bit</strong> pro Dimension für die primäre Struktur, die während des Durchlaufs die Hauptlast trägt, und <strong>8 Bit</strong> pro Dimension für die sekundäre Struktur, mit der die endgültigen Kandidaten neu bewertet werden und die durch die Dimensionsreduktion verlorene Genauigkeit zurückgewonnen wird. Beachten Sie, dass die sekundäre Kopie <em>volldimensional, aber weiterhin quantisiert</em> ist — LeanVec hält niemals eine float32-Kopie in voller Präzision vor. Diese sekundäre Kopie mit 8 Bit pro Dimension ist bereits etwa 4× kleiner als das ursprüngliche float32-Embedding; sie ist nur relativ zur aggressiv komprimierten primären Kopie „High-Fidelity“, nicht voll präzise.</li>
</ul>
<p>Hier ist die zentrale Idee, der Mechanismus hinter allen Zahlen weiter unten. SQ8 verkleinert jede Dimension auf 8 Bit, durchsucht aber bei <em>jedem Schritt</em> weiterhin den <em>volldimensionalen</em> Vektor. LeanVec durchsucht bei jedem Schritt einen <em>viel kleineren, niedrigdimensionaleren</em> Vektor und bewertet die kleine verbleibende Kandidatenmenge anhand der volldimensionalen (aber weiterhin 8-Bit-)Sekundärkopie neu. Auf dem heißen Pfad fließen weniger Daten durch den Speicher, und selbst der Re-Ranking-Durchlauf berührt niemals einen Vektor in voller Präzision — genau dadurch ist es gleichzeitig schneller, kleiner <em>und</em> hoch auf der Recall-Kurve.</p>
<p>Standardmäßig verwendet LeanVec einen <strong>Out-of-Distribution-Modus (OOD)</strong>, der <em>zwei</em> Projektionen lernt — eine für die Basisvektoren, eine für die Queries — statt der einzelnen gemeinsamen Projektion des einfacheren In-Distribution-Aufbaus (ID). Diese zusätzliche Flexibilität glänzt, wenn Queries und indizierte Vektoren unterschiedlichen Verteilungen folgen (cross-modales Text-zu-Bild ist der kanonische Fall), und sie hilft auch im In-Distribution-Fall. OOD kostet etwas zusätzliche Erstellungszeit, daher kann man zum ID-Aufbau wechseln, wenn die Erstellungsgeschwindigkeit wichtiger ist; wir benchmarken beide.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">SVS Vamana in Milvus ausprobieren<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Das ist der Mechanismus — hier erfahren Sie, wie Sie ihn nutzen. Das Erstellen des Index sieht aus wie bei jedem anderen Milvus-Index:</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>Zur Suchzeit steuert <code translate="no">search_window_size</code> den Kompromiss zwischen Recall und Latenz, genau wie <code translate="no">ef</code> es bei HNSW tut. Zusätzlich muss <code translate="no">search_buffer_capacity</code> mindestens so groß sein wie <code translate="no">search_window_size</code>.</p>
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
<p>Die vollständige Parameterreferenz finden Sie in der <a href="https://milvus.io/docs/search_with_svs_vamana.md">Dokumentation zum SVS-Vamana-Index</a> — Tuning der Graphkonstruktion, OOD und die anderen Speicherarten (FP32, FP16, SQ8 für unkomprimiertes SVS Vamana; LVQ4x0/LVQ4x4/LVQ4x8 für LVQ-Quantisierung ohne Dimensionsreduktion).</p>
<p><strong>SVS aktivieren.</strong> SVS-Unterstützung ist in den standardmäßigen Milvus-Images nicht aktiviert. Sie müssen Milvus daher aus dem Quellcode erstellen, mit <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code>, um es auszuprobieren.</p>
<p><strong>Speicherart wählen.</strong> <code translate="no">LeanVec4x8</code> ist eine gute Standardwahl — Dimensionsreduktion plus 4-Bit-/8-Bit-LVQ — und genau das haben wir hier getestet. Von dort aus gilt:</p>
<ul>
<li>Wünschen Sie <strong>mehr Recall / höhere Wiedergabetreue</strong> (um etwas Speicher)? Verwenden Sie LVQ <em>ohne</em> Dimensionsreduktion (<code translate="no">LVQ4x8</code>) oder erhöhen Sie die LeanVec-Dimension (das Suffix <code translate="no">_N</code> im Factory-String).</li>
<li>Wünschen Sie einen <strong>geringeren Speicherbedarf</strong> (um etwas Recall)? Gehen Sie aggressiver vor — eine niedrigere LeanVec-Dimension, ein 4-Bit-Sekundärvektor (<code translate="no">LeanVec4x4</code>) oder 4-Bit-LVQ ohne Sekundärstruktur (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Nicht auf Intel?</strong> Verwenden Sie <code translate="no">FP16</code> oder <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Das Setup<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben SVS LeanVec (<code translate="no">LeanVec4x8</code>-Speicher — 4-Bit-Primär, 8-Bit-Sekundär — sowohl mit als auch ohne OOD, bei verschiedenen Suchfenstergrößen) gegen den auf Faiss basierenden <code translate="no">HNSW_SQ</code>-Index von Milvus in beiden Skalarquantisierungs-Speichermodi <code translate="no">FP16</code> und <code translate="no">SQ8</code> über vier Datensatz-/Skalenkombinationen hinweg verglichen:</p><table>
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
<p>Für jeden Datensatz haben wir die Suchparameter jedes Index über eine Reihe von Recall-Werten variiert – und dabei die vollständigen Recall-QPS-Kurven aufgezeichnet – sowohl bei k=10 als auch bei k=100. Wir haben die Index-Ladezeit, die Abfragen pro Sekunde (QPS) und die P99-Latenz bei einer festen Parallelität von 100 Client-Threads gemessen.</p>
<p>Wir verwenden den 16-Bit-FP16-Modus von HNSW als schwergewichtige Basislinie statt des unkomprimierten 32-Bit-FP32. FP32 speichert doppelt so viele Bytes pro Vektor (≈2× Speicher von FP16) ohne Vorteil beim Suchdurchsatz und mit praktisch identischem Recall. Daher ist FP16 das stärkere und kosteneffizientere HNSW für den Vergleich – der Speichervorsprung von SVS gegenüber einfachem FP32-HNSW wäre nur noch größer.</p>
<p><strong>Details zum Testaufbau.</strong> SVS-Builds verwendeten einen Vamana-Graphen mit maximalem Grad 64 (Konstruktionsfenster 200) und eine LeanVec-Dimension von 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW verwendete M=32 (bis zu <code translate="no">2M = 64</code> Nachbarn pro Knoten in seiner Basisebene) und efConstruction=200 – der einlagige Vamana-Graph von SVS mit maximalem Grad 64 entspricht also der Konnektivität der HNSW-Basisebene. Alle Indizes verwendeten die COSINE-Metrik. Wir haben alles mit <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> ausgeführt: Milvus auf einem AWS <code translate="no">r8id.4xlarge</code>-Server (16 vCPUs, Intel Xeon 6, 128 GiB RAM, 950 GB NVMe-SSD), gesteuert von einem <code translate="no">c8i.4xlarge</code>-Client (16 vCPUs, Intel Xeon 6). Milvus 3.0 (Vorabversion, Commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Das vollständige Recall-QPS-Bild<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Abbildung in der Einleitung zeigt Cohere; dasselbe Muster gilt für alle vier Datensätze und den gesamten Recall-Bereich. Die folgenden Tabellen und Abbildungen beziehen sich auf k=10; wir haben auch k=100 ausgewertet, das dieselbe Geschichte erzählt – SVS LeanVec liegt im gesamten Recall-Bereich vorn. Die SVS-Werte verwenden LeanVec mit aktiviertem OOD. OOD verbessert den Abfragedurchsatz gegenüber der schneller zu erstellenden In-Distribution-Variante (ID) – ein kleiner Vorteil bei etwa 95 % Recall, der bei höheren Zielen größer wird (und bei multimodalen Daten noch größer ist) – auf Kosten einer zusätzlichen Build-Zeit (siehe Ladezeit). Der Gesamtvergleich gilt in beiden Fällen; die hier genannten Abstände gelten bei aktiviertem OOD. Beginnen wir mit einem gängigen Betriebspunkt – etwa 95 % Recall –, an dem SVS LeanVec HNSW SQ8, die kostengünstigste HNSW-Konfiguration, bereits bei jedem Datensatz in Bezug auf QPS und P99-Latenz übertrifft:</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>QPS-Gewinn</strong></th><th><strong>Latenzreduktion</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8.723</td><td>21,15 ms</td><td><strong>12.233</strong></td><td><strong>16,08 ms</strong></td><td>×1,40</td><td>−24 %</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3.637</td><td>42,93 ms</td><td><strong>6.691</strong></td><td><strong>26,54 ms</strong></td><td>×1,84</td><td>−38 %</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7.367</td><td>23,95 ms</td><td><strong>10.828</strong></td><td><strong>17,83 ms</strong></td><td>×1,47</td><td>−26 %</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3.610</td><td>42,50 ms</td><td><strong>6.595</strong></td><td><strong>26,65 ms</strong></td><td>×1,83</td><td>−37 %</td></tr>
</tbody>
</table>
<p><em>Alle Recall-Werte sind bei k=10 auf 95 % kalibriert; Parallelität = 100.</em></p>
<p><strong>Wichtigste Ergebnisse:</strong></p>
<ul>
<li>Bis zu <strong>×1,84 mehr QPS</strong> und <strong>bis zu −38 % P99-Latenz</strong> gegenüber HNSW SQ8 bei gleichem 95%-Recall.</li>
<li>Die Gewinne sind bei den höherdimensionalen und größeren Datensätzen (Bioasq 1024D, OpenAI 5M) am größten – genau dort, wo die Kosten für den Transport von Vektoren in voller Dimensionalität durch den Speicher am stärksten zu Buche schlagen, und genau dort, wo sich die Dimensionsreduktion von LeanVec am meisten auszahlt.</li>
<li>SVS LeanVec übertraf HNSW FP16 hier außerdem bei jedem Datensatz – obwohl FP16 jede Dimension mit 16 Bits speichert, ganz ohne Dimensionsreduktion.</li>
</ul>
<p>Aber 95 % ist nur ein Punkt auf der Kurve – und der SVS-Vorteil wächst, je höher der geforderte Recall ist. Wie die Einleitungsabbildung zeigt, sinkt der Durchsatz von SVS LeanVec mit steigendem Recall nur sanft, während der von quantisiertem HNSW SQ8 regelrecht abfällt. Die Zahlen für Cohere-1M machen die Divergenz konkret:</p>
<table>
<thead>
<tr><th><strong>Recall-Ziel</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95 %</td><td>8.723</td><td>21,15 ms</td><td><strong>12.233</strong></td><td><strong>16,08 ms</strong></td></tr>
<tr><td>98 %</td><td>5.266</td><td>32,44 ms</td><td><strong>10.167</strong></td><td><strong>18,45 ms</strong></td></tr>
<tr><td>99 %</td><td>1.590</td><td>86,23 ms</td><td><strong>7.252</strong></td><td><strong>24,59 ms</strong></td></tr>
</tbody>
</table>
<p>Der SVS-Vorteil wächst von ×1,4 bei 95 % Recall auf ×1,9 bei 98 % und ×4,6 bei 99 %. Bei 99 % ist der Durchsatz von HNSW SQ8 auf etwa ein Fünftel seines 95-%-Werts eingebrochen, und seine P99-Latenz hat sich mehr als vervierfacht – so breit ist das Suchfenster, das es bei quantisierten Vektoren benötigt –, während SVS LeanVec weit weniger eingebüßt hat.</p>
<p>Dasselbe Muster gilt über alle Datensätze hinweg, und bei den größeren und höherdimensionalen ist es noch ausgeprägter: Bei den hier verwendeten Sucheinstellungen bricht der Durchsatz von HNSW SQ8 zusammen, wenn es sich dem oberen Ende des Recall-Bereichs nähert, und bleibt unter den höchsten Zielen bei OpenAI-500K, OpenAI-5M und Bioasq stehen. OpenAI-5M zeigt das deutlich:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec führt im gesamten Recall-Bereich beim Durchsatz (links) und bei der Latenz (rechts); HNSW SQ8 hinkt durchgehend hinterher, und HNSW FP16 schließt die Lücke nur beim allerhöchsten Recall (dazu unten mehr).</em></p>
<p>Damit bleibt HNSW FP16 als Alternative mit höherer Genauigkeit – aber es trägt die vollen 16-Bit-pro-Dimension-Speicherkosten von HNSW, und SVS hält hier mit oder übertrifft es sogar:</p>
<ul>
<li><strong>Cohere 1M, 99 %:</strong> SVS LeanVec erreicht 7.252 QPS gegenüber 4.873 bei FP16 – ein QPS-Vorsprung von 49 % und eine um 28 % niedrigere P99-Latenz.</li>
<li><strong>OpenAI 500K, 99 %:</strong> SVS LeanVec 4.523 QPS / 35,95 ms P99 gegenüber FP16 3.868 QPS / 42,14 ms – in beiden Punkten vorn.</li>
<li><strong>OpenAI 5M, 99 %:</strong> der eine Fall, in dem FP16 gewinnt (1.186 QPS / 114,28 ms gegenüber 1.011 QPS / 131,44 ms). Die aggressive sechsfache Dimensionsreduktion, die wir verwendet haben, benötigt auf dieser Skala ein breites Suchfenster. SVS LeanVec bietet die LeanVec-Dimension genau dafür an – eine sanftere Reduktion (÷3 oder ÷4 statt ÷6) tauscht etwas Speicher gegen Geschwindigkeit zurück und wäre der erste Stellhebel, den wir hier betätigen würden.</li>
</ul>
<p>Diese eine Ausnahme weisen wir bewusst aus: Bei OpenAI-5M am oberen Ende des Bereichs liegt FP16 knapp vorn – ein justierbarer LeanVec-Dim-Regler, keine grundsätzliche Grenze. Überall sonst bleibt die Kurve von SVS LeanVec im gesamten Recall-Bereich oben.</p>
<p><strong>Bioasq ist einfach ein schwieriger Datensatz:</strong> Bei dem hier verwendeten maximalen Graph-Grad erreicht kein Index einen Recall von 0,99 – nicht einmal HNSW FP16 – aber über den Bereich, den er unterstützt, führt SVS LeanVec weiterhin beim Durchsatz und erreicht höhere Recall-Werte als HNSW SQ8.</p>
<p>Diese Zahlen sind das Ende-zu-Ende-Ergebnis des gesamten SVS-LeanVec-Stacks – des Vamana-Graphen, der LeanVec-Dimensionsreduktion und der integrierten Verfeinerung mit LVQ-Quantisierung in einer x86-optimierten Implementierung – nicht der Versuch, den Anteil der einzelnen Komponenten zu isolieren. Was in der Praxis zählt, ist der kombinierte Effekt, und diese Zahlen bilden das ab.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Das TCO-Gesamtbild: Speicher und Durchsatz pro GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Geschwindigkeit ist nur die halbe Geschichte; die andere Hälfte ist, was es kostet, diese Geschwindigkeit online zu halten – und wie eingangs erwähnt, entfällt der größte Teil der Rechnung auf den Speicher. Der ungefähre Speicherbedarf pro Vektor lässt sich leicht abschätzen (bei Dimensionalität <em>d</em>): HNSW FP16 speichert ~2·<em>d</em> Bytes, HNSW SQ8 ~<em>d</em> und <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> – SVS sollte also deutlich unter FP16 und nahe an SQ8 liegen. Hinzu kommt, dass jeder Graph-Index pro Knoten Nachbarlisten speichert (≈ Ausgangsgrad × 4 Bytes/Knoten – der Vamana-Grad, bzw. 2·M bei HNSW): eine dimensionsunabhängige Kostenkomponente, die bei niedrigem <em>d</em> stärker ins Gewicht fällt und bei hoher Dimensionalität mit moderatem M an Bedeutung verliert.</p>
<p>Hier ist, was wir tatsächlich gemessen haben: der <strong>residente Speicher des geladenen Index während der Verarbeitung von Abfragen</strong> – die Zahl, die Ihre laufenden Kosten in Milvus bestimmt, denn genau das hält jeder QueryNode im RAM, entscheidet, wie viele Vektoren pro Knoten Platz finden, und multipliziert sich mit jeder geladenen Replik.</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1,7 GiB</td><td>0,97 GiB</td><td><strong>1,1 GiB</strong></td><td>×0,65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2,2 GiB</td><td>1,2 GiB</td><td><strong>1,5 GiB</strong></td><td>×0,68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1,6 GiB</td><td>0,84 GiB</td><td><strong>0,91 GiB</strong></td><td>×0,57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15,6 GiB</td><td>8,4 GiB</td><td><strong>9,0 GiB</strong></td><td>×0,58</td></tr>
</tbody>
</table>
<p><em>Residenter Speicher des auf dem QueryNode geladenen und ausgeführten Vektorindex (die von Milvus gemeldete Metrik</em> <code translate="no">_vector_index_</code> <em>), gemessen auf dem Benchmark-Host. SVS-Konfiguration:</em> <code translate="no">_LeanVec4x8_</code><em>, LeanVec-Dim = 256 (Cohere / OpenAI) und 512 (Bioasq).</em></p>
<p>Eine Anmerkung zum transienten Verhalten: Das Laden eines Index in einen QueryNode benötigt kurzzeitig mehr als seinen residenten Speicherplatz, während das Segment in den Speicher gebracht wird – aber dieser Overhead ist über alle drei Indizes proportional ähnlich, sodass die Reihenfolge unverändert bleibt: Die Spitze von SVS LeanVec beim Laden bleibt deutlich unter der von HNSW FP16 und entspricht damit seinem Vorteil beim stationären Speicherbedarf.</p>
<p>Über alle Datensätze hinweg liegt der Serving-Fußabdruck von SVS LeanVec bei <strong>57–68 % von HNSW FP16</strong> – während es FP16 auf jeder Recall-Stufe beim Durchsatz einholt oder übertrifft – und bewegt sich im gleichen Speicherbereich wie HNSW SQ8 (innerhalb von etwa 10–20 % davon), der günstigsten Option. Genau darum geht es: FP16-ähnliche oder bessere Geschwindigkeit bei nahezu SQ8-Speicher.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Durchsatz pro GiB: wo Geschwindigkeit und Kosten aufeinandertreffen</h3><p>Was dieser Fußabdruck tatsächlich einbringt, wird am deutlichsten, wenn man den Durchsatz durch ihn teilt: <strong>Abfragen pro Sekunde pro GiB Index</strong> – also, wie viel Durchsatz jedes GiB RAM einbringt. Höher ist günstiger. Hier sehen Sie es bei 99 % Recall, wo sich Speicher- und Geschwindigkeitseffekte überlagern:</p>
<table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2.866</td><td>1.639</td><td><strong>6.593</strong></td><td>×2,3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2.418</td><td><em>bleibt unter 99 % stecken</em></td><td><strong>4.970</strong></td><td>×2,1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>bleibt unter 99 % stecken</em></td><td><strong>112</strong></td><td>×1,5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS bei 99 % Recall, Parallelität 100) ÷ (residenter Indexspeicher in GiB). Bioasq ist hier weggelassen – kein Index erreicht darauf 99 % Recall (siehe Anmerkung oben). SQ8 bleibt bei beiden OpenAI-Datensätzen unter 99 % stecken.</em></p>
<p><strong>SVS LeanVec liefert bei 99 % Recall 1,5–2,3× mehr Abfragen pro Sekunde pro GiB als HNSW FP16.</strong> Die Kennzahl schmeichelt SVS nicht durch Arithmetik, sondern weil SVS hier der einzige Index ist, der bei hohem Recall gleichzeitig <em>schnell</em> (Zähler) und <em>klein</em> (Nenner) ist – FP16 ist schnell, aber speicherhungrig; SQ8 ist klein, erreicht aber auf den meisten Datensätzen keine 99 %. Das deutlichste Beispiel ist OpenAI-5M: Obwohl FP16 dort einen geringfügig <em>höheren</em> rohen QPS-Wert erzielt (1.186 gegenüber 1.011), liefert SVS trotzdem etwa 1,5× mehr Durchsatz pro GiB, weil es dies in 9,0 GiB statt 15,6 GiB erreicht.</p>
<h2 id="Load-Time" class="common-anchor-header">Ladezeit<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Noch eine praktische Dimension: <strong>Build- und Ladezeit.</strong> Da LeanVec eine kleinere, kompaktere Struktur aufbaut, lädt SVS LeanVec auch schneller als HNSW – und der optionale OOD-Modus ermöglicht es, einen Teil dieser Build-Geschwindigkeit gegen bessere Abfrageleistung einzutauschen. Daher haben wir beide Einstellungen gemessen. Weitere Informationen zum Deaktivieren des OOD-Modus, um die Build-Leistung zu beschleunigen, wenn der Abfragedurchsatz weniger kritisch ist, finden Sie in der <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS-Vamana-Dokumentation</a>.</p><table>
<thead>
<tr><th><strong>Datensatz</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (ohne OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0,70)</td><td>716 s (×0,97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0,78)</td><td>1.532 s (×1,94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0,63)</td><td>658 s (×1,06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6.270 s</td><td>7.650 s</td><td><strong>3.811 s</strong> (×0,61)</td><td>6.326 s (×1,01)</td></tr>
</tbody>
</table>
<p><em>Gesamte Build-/Ladezeit; ×-Werte sind relativ zu HNSW FP16. Die Abfrageergebnisse an anderer Stelle in diesem Beitrag verwenden den OOD-Build.</em></p>
<p>Zwei deutliche Muster:</p>
<ul>
<li><strong>Bei deaktiviertem OOD lädt SVS LeanVec auf jedem von uns getesteten Datensatz 22–39 % schneller als HNSW</strong> — der direkte Vorteil einer kleineren, niedrigdimensionaleren und stärker quantisierten Struktur.</li>
<li><strong>Bei aktiviertem OOD ist das Bild gemischt</strong> — von etwa auf Augenhöhe mit HNSW (OpenAI-5M) bis deutlich darüber bei Bioasq (~1,9× der Build-Zeit von HNSW FP16). OOD erhöht den Build-Aufwand, um die Darstellung für schnellere Abfragen zu verbessern — ein echter Kompromiss.</li>
</ul>
<p>Das Fazit ist eine Wahl zwischen den beiden LeanVec-Builds: <strong>LeanVec ID wird deutlich schneller erstellt als HNSW und erreicht nahezu den Abfragedurchsatz von OOD bei üblichem (~95 %) Recall</strong>, während <strong>OOD mehr Build-Zeit investiert, um bei Abfragen weiter vorne zu liegen — zunehmend bei den höchsten Recall-Zielen.</strong> Greifen Sie zu ID, wenn die Build-Zeit wichtig ist oder die Recall-Ziele moderat sind; greifen Sie zu OOD, wenn Sie maximalen Abfragedurchsatz bei hohem Recall wünschen.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Welchen Index sollten Sie tatsächlich verwenden?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Ihre Situation</strong></th><th><strong>Verwenden Sie</strong></th><th><strong>Warum</strong></th></tr>
</thead>
<tbody>
<tr><td>~95 % Recall sind genug, engstes Speicherbudget</td><td>SVS LeanVec <em>oder</em> HNSW SQ8</td><td>Beide sind günstig; SVS liefert bei gleichem Recall mehr QPS und geringere Latenz und lässt Raum, den Recall später zu erhöhen, ohne die Architektur zu ändern.</td></tr>
<tr><td>Sie benötigen 98–99 % Recall</td><td>SVS LeanVec</td><td>HNSW SQ8 bricht entweder im Durchsatz ein oder lässt sich nicht auf das Ziel kalibrieren; SVS bleibt schnell und erreicht es.</td></tr>
<tr><td>Sie nutzen heute HNSW FP16 für hohen Recall</td><td>SVS LeanVec</td><td>Erreichen oder übertreffen Sie die QPS/Latenz von FP16 bei einem Bruchteil des Speichers — der klarste TCO-Gewinn in unseren Daten.</td></tr>
<tr><td>Cross-modale / verteilungsverschobene Abfragen</td><td>SVS LeanVec (OOD, die Standardeinstellung)</td><td>Die getrennten Basis-/Abfrage-Projektionen von OOD helfen am meisten, wenn Abfragen und indizierte Vektoren unterschiedlichen Verteilungen folgen.</td></tr>
<tr><td>Schnellste Builds oder Recall um ~95 %</td><td>SVS LeanVec mit deaktiviertem OOD (ID)</td><td>Wird schneller erstellt als die Standardeinstellung, mit nahezu OOD-Abfrageleistung bei üblichem Recall.</td></tr>
<tr><td>Sehr hoher Recall bei sehr großer Skalierung (Multi-M, hochdimensional)</td><td>SVS LeanVec, LeanVec-Dimension optimieren</td><td>Eine sanftere Dimensionsreduktion kostet ein wenig Speicher, bringt dafür aber mehr Durchsatz; der eine Bereich, in dem rohes FP16 noch die Nase vorn haben kann.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Zusammenfassung<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bei der Kompression von Vektorindizes lautet die übliche Formel: „Tauschen Sie Recall oder Latenz gegen weniger Speicher — wählen Sie zwei.“ SVS LeanVec verschiebt diese Dynamik in den meisten von uns getesteten Workloads deutlich: Es schlägt HNSW SQ8 bei 95 % Recall und gewinnt weiter an Vorsprung, je höher der Recall wird, wo der Durchsatz von quantisiertem HNSW steil abfällt — und es bleibt schneller als HNSW FP16, bei einem Speicherbedarf nahe dem günstigen Ende der Skala, was darüber bestimmt, wie weit und wie kostengünstig Sie wachsen können.</p>
<p>Wenn Sie heute HNSW verwenden — quantisiert oder nicht — und Ihnen Recall wichtig ist, ist SVS LeanVec einen direkten Vergleich mit Ihren eigenen Daten wert. Holen Sie sich die <a href="https://milvus.io/docs/search_with_svs_vamana.md">SVS-Vamana-Dokumentation</a>, um loszulegen, und erzählen Sie uns in der <a href="https://milvus.io/community">Milvus-Community</a>, wie es gelaufen ist — wir lesen jeden Benchmark, den Sie uns vorlegen.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Danksagungen<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir möchten allen bei Intel und Zilliz danken, die zusammengearbeitet haben, um die Intel-SVS-Bibliothek in Milvus zu integrieren. Von Intel gehören dazu Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev und Yue Jiao; von Zilliz Li Liu, Alexandr Guzhva sowie die gesamten Knowhere- und Milvus-Teams, die SVS in Knowhere und Milvus integriert und validiert haben.</p>
