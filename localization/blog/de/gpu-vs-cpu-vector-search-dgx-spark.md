---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Ist eine GPU bei der Vektorsuche immer schneller als eine CPU? Ein
  Milvus-Benchmark auf DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Wir haben 4 Milvus-Indizes auf DGX Spark einem Benchmark unterzogen. CPU HNSW
  hatte die beste Einzelabfrage-Latenz; GPU-Brute-Force führte bei exakter Suche
  und Batches. Hier ist, was Sie zuerst testen sollten.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Wenn Ihre <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG-Pipeline</a> bereits Embeddings und LLM-Inferenz auf einer GPU ausführt, sollte die Vektorsuche dann ebenfalls dort laufen?</p>
<p>Ja zu sagen, fühlt sich natürlich an, und viele Milvus-Benutzer probieren es aus. Einige sind dann überrascht: Sie wechseln zu einem GPU-Index, senden weiterhin jeweils eine Abfrage, und die Suche wird nicht schneller, manchmal sogar langsamer. Wir hören eine Variante dieser Frage häufig in der <a href="https://milvus.io/community">Milvus-Community</a>: „Wir haben bereits für die GPU bezahlt. Wird ein GPU-Index auch schneller suchen als ein CPU-Index?“</p>
<p>Um diese Frage zu beantworten, haben wir vier Milvus-Indizes auf einem <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> mit 1 Million 768-dimensionalen Vektoren benchmarkt und dabei entweder einen Abfragevektor pro Anfrage oder 256 gleichzeitig gesendet. Die Antwort hängt davon ab, wie Ihre Abfragen eintreffen und welchen Index Sie verwenden.</p>
<p>Hier ist, was wir für jede Arbeitslast zuerst testen würden (NQ ist die Anzahl der Abfragevektoren in einer Anfrage):</p><ul>
<li><p><strong>Eine Abfrage pro Anfrage, ungefähre Ergebnisse akzeptabel: Beginnen Sie mit <a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a>.</strong> Es und <a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> erreichten beide etwa 99,3 % Recall, und CPU HNSW benötigte durchschnittlich 6,6 ms pro Anfrage gegenüber 7,9 ms bei GPU CAGRA.</p></li>
<li><p><strong>Eine Abfrage pro Anfrage, exakte Ergebnisse erforderlich: Beginnen Sie mit <a href="https://milvus.io/docs/gpu-brute-force.md">GPU brute force</a>, wenn Sie eine GPU haben.</strong> Sowohl dieses als auch <a href="https://milvus.io/docs/flat.md">CPU FLAT</a> liefern die exakten Top-K-Ergebnisse. GPU brute force benötigte durchschnittlich 57,5 ms pro Anfrage gegenüber 102,5 ms bei CPU FLAT.</p></li>
<li><p><strong>Große Stapel, die gemeinsam übermittelt werden können (NQ = 256): Beginnen Sie mit GPU brute force.</strong> Es lieferte exakte Ergebnisse mit etwa 4.495 Abfragevektoren pro Sekunde – der höchste Durchsatz der vier Indizes. Wenn ungefähre Ergebnisse ausreichen, vergleichen Sie GPU CAGRA, das etwa 1.748 pro Sekunde erreichte.</p></li>
</ul><p>Das wirft eine Frage auf. Bei einer Abfrage pro Request, warum war die CPU mit einem Graph-Index schneller, während die GPU mit einem vollständigen Scan schneller war? Um das zu erklären, müssen wir uns ansehen, welche Vektoren jeder Index vergleicht und welche dieser Vergleiche gleichzeitig ausgeführt werden können. Wir beginnen mit den Grundprinzipien und gehen dann den Benchmark durch, der hinter diesen drei Schlussfolgerungen steht.</p>
<p>Bereits zu einem GPU-Index gewechselt und keine Beschleunigung gesehen? Springen Sie zu <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>Was zu prüfen ist, wenn ein GPU-Index nicht schneller ist als die CPU</strong></a>.</p><h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Warum CPU bei der Vektorsuche manchmal schneller ist als GPU<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Wie FLAT-, IVF- und Graph-Indizes die Arbeit aufteilen</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">Vektorsuche</a> findet die K Vektoren, die einem Abfragevektor am ähnlichsten sind, bekannt als Top-K-Ergebnisse. Der Index bestimmt, welche Vektoren wie verglichen werden; die CPU oder GPU führt die Vergleiche durch.</p>
<p>FLAT ist eine Brute-Force-Suche. Sie vergleicht den Abfragevektor mit jedem Vektor in der Sammlung und behält dann die K nächsten.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figure 1: FLAT compares the query vector with every vector, then keeps the K closest" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Abbildung 1: FLAT vergleicht den Abfragevektor mit jedem Vektor und behält dann die K nächsten</span>
  </span>
</p>
<p>Betrachten wir einen einzelnen Vergleich zwischen q und A genauer. Ein Abstand wird Dimension für Dimension berechnet und dann summiert, sodass selbst ein einzelner Vergleich in Arbeit zerlegt wird, die parallel ausgeführt werden kann.</p>
<p>Ein Vergleich mit der gesamten Sammlung kann eine Menge Rechenaufwand bedeuten. Ein <a href="https://milvus.io/docs/ivf-flat.md">IVF-Index</a> reduziert diesen, indem er ähnliche Vektoren im Voraus in Cluster gruppiert. Eine Abfrage durchsucht normalerweise nur die wenigen nächsten Cluster, und die Vergleiche innerhalb dieser können weiterhin parallel ausgeführt werden.</p>
<p>Graph-Indizes, darunter HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov und Yashunin, 2018</a>) und CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), suchen, indem sie Schritt für Schritt Verbindungen folgen. In jeder Runde wird eine Reihe von Kandidatenvektoren verglichen, die dem Abfragevektor wahrscheinlich nahe sind, und dann wird entschieden, wohin als Nächstes gegangen wird. Vergleiche innerhalb einer Runde können gleichzeitig ausgeführt werden, aber welche Vektoren die nächste Runde besucht, hängt von den Ergebnissen dieser Runde ab.</p>
<p>Der Index bestimmt also sowohl, welche Vektoren überprüft werden, als auch, wie viel dieser Arbeit gleichzeitig ausgeführt werden kann.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">Worin CPUs und GPUs jeweils gut sind</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figure 2: How a CPU and a GPU handle the same set of vector comparisons" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Abbildung 2: Wie eine CPU und eine GPU dieselbe Menge von Vektorvergleichen verarbeiten</span>
  </span>
</p><p>Die Allzweckkerne einer CPU erledigen Arbeiten, die Entscheidungen beinhalten, etwa die Auswahl, welche Vektoren bei einer Graphsuche basierend auf den Ergebnissen der letzten Runde als Nächstes besucht werden sollen. Eine GPU führt dieselbe Art von Operation gleichzeitig auf vielen Recheneinheiten aus, etwa das Berechnen von Distanzen für einen Stapel von Vektoren.</p>
<p>Deshalb beantwortet die Hardware allein die Frage nicht. HNSW auf einer CPU besucht nur einen Teil der Sammlung und kann daher eine GPU schlagen, die jeden Vektor scannt. <strong>Der Index bestimmt, wie viel Arbeit anfällt; der Prozessor bestimmt, wie diese Arbeit erledigt wird.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Wie Batching der GPU mehr parallele Arbeit verschafft</h3><p>Bisher haben wir uns jeweils einen Query-Vektor angesehen. Das ist das Muster bei Wissensdatenbank-Fragen und -Antworten: Ein Benutzer stellt eine Frage, und das System führt eine Suche aus. Andere Workloads haben bereits einen Stapel von Vektoren zur Hand, etwa um über Nacht Empfehlungen für eine Gruppe von Benutzern zu generieren. Diese Vektoren können zusammen in <a href="https://milvus.io/docs/single-vector-search.md">einer Suchanfrage</a> an Milvus übergeben werden. NQ ist einfach die Anzahl der Vektoren, die Sie in <code translate="no">data</code> übergeben:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Abbildung 3: Bei NQ = 4 können Vergleiche auch parallel über mehrere Abfragen hinweg ausgeführt werden. NQ ist die Anzahl der Query-Vektoren in einer Anfrage.</span>
  </span>
</p>
<p>In einer Batch-Anfrage findet jede Abfrage weiterhin ihre eigenen Top K, aber die zweite Abfrage muss nicht warten, bis die erste abgeschlossen ist. Die Anfrage enthält jetzt viel mehr Distanzberechnungen, die gleichzeitig ausgeführt werden können.</p>
<p>Sowohl CPUs als auch GPUs können diese zusätzliche Parallelität nutzen, aber eine GPU hat weitaus mehr Recheneinheiten. Wenn eine einzelne Abfrage sie nicht auslasten kann, können es andere Abfragen im Batch. Das legt eine Hypothese nahe: Der Wechsel von einzelnen Abfragen zu Batches sollte den GPU-Durchsatz stärker erhöhen als den CPU-Durchsatz.</p>
<p>Batching verteilt außerdem den Start- und Planungsaufwand jeder Anfrage auf viele Abfragen. Der Haken: Wenn Abfragen einzeln eintreffen, lässt das Warten auf spätere Abfragen, um einen Batch zu füllen, die frühesten Benutzer länger warten.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Wie wir den Benchmark durchgeführt haben<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Indexpaare und Recall-Ziele</h3><table>
<thead>
<tr><th>Suchtyp</th><th>CPU-Index</th><th>GPU-Index</th><th>Recall-Ziel</th></tr>
</thead>
<tbody>
<tr><td>Exakt (vollständiger Scan)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>Näherungsweise (Graph)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Über 99 %</td></tr>
</tbody>
</table>
<p>Beide exakten Indizes vergleichen jeden Vektor in der Sammlung. Beide approximativen Indizes durchsuchen einen Graphen, obwohl HNSW und CAGRA unterschiedliche Algorithmen verwenden. Daher haben wir verlangt, dass beide vor dem Geschwindigkeitsvergleich eine Recall-Rate von über 99 % erreichen. Jeder Index wurde mit zwei Batch-Größen ausgeführt, NQ = 1 und NQ = 256, mit denselben Indexparametern bei beiden Größen und einer Parallelität von 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Testumgebung</h3><table>
<thead>
<tr><th>Element</th><th>Konfiguration</th></tr>
</thead>
<tbody>
<tr><td>Hardware</td><td>NVIDIA DGX Spark (GB10): 20-Kern-Arm-CPU, 128 GB Unified Memory</td></tr>
<tr><td>Software</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Daten</td><td>1 Million indizierte Vektoren, 1.000 Query-Vektoren; Cohere-Embeddings, 768-dimensionales Float32</td></tr>
<tr><td>Distanz</td><td><a href="https://milvus.io/docs/metric.md">L2-Distanz</a>, wobei alle Vektoren normalisiert sind</td></tr>
<tr><td>Suche</td><td>Top K = 100, kein Filter, nur IDs</td></tr>
<tr><td>Anfragen</td><td>NQ = 1 oder 256, Parallelität = 4</td></tr>
<tr><td>Ressourcengrenzen</td><td>12-CPU-Kontingent, 32 GiB Container-Speicher, 16 GiB Milvus-GPU-Speicherpool</td></tr>
</tbody>
</table>
<p>Das CPU-Kontingent begrenzt die CPU-Zeit auf das Äquivalent von 12 voll ausgelasteten Kernen; das Betriebssystem entscheidet, welche Kerne die Arbeit erledigen. Die CPU und GPU des DGX Spark teilen sich den physischen Speicher, und das Limit des GPU-Speicherpools wird in der <a href="https://milvus.io/docs/configure_gpu.md">Milvus-GPU-Konfiguration</a> festgelegt.</p>
<h3 id="How-we-measured" class="common-anchor-header">Wie wir gemessen haben</h3><ul>
<li><p><strong>Durchläufe.</strong> Jede Konfiguration wurde zuerst aufgewärmt und führte dann drei zeitgesteuerte Durchläufe aus. Jeder Durchlauf dauerte mindestens 60 Sekunden und schloss mindestens 30 erfolgreiche Anfragen ab, wobei derselbe Satz von Query-Vektoren durchlaufen wurde.</p></li>
<li><p><strong>Recall@100.</strong> Getrennt von den zeitgesteuerten Durchläufen gemessen: Für jeden der 1.000 Query-Vektoren zählten wir, wie viele seiner exakten Top-100-Ergebnisse zurückkamen, und bildeten dann den Durchschnitt.</p></li>
<li><p><strong>Durchsatz (QPS).</strong> Pro Sekunde verarbeitete Query-Vektoren. Ein abgeschlossenes Batch von 256 zählt als 256.</p></li>
<li><p><strong>Latenz.</strong> Zeit vom Aufruf der Such-API durch den Client bis zum Empfang und zur Verarbeitung des vollständigen Ergebnisses, wobei sich der Client auf derselben Maschine befindet. Bei NQ = 256 ist dies die Zeit für das gesamte Batch.</p></li>
</ul>
<p>Alle vier Indizes verwendeten dieselben Daten, Ressourcengrenzen und dasselbe Client-Programm.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Benchmark-Ergebnisse: CPU- vs. GPU-Durchsatz und -Latenz<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Abbildungen 4 und 5 zeigen den mittleren Durchsatz der drei Durchläufe. Die Fehlerbalken markieren den niedrigsten und den höchsten Durchlauf.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Exakte Suche: GPU-Brute-Force ist bei beiden Batch-Größen schneller</h3><p>CPU FLAT und GPU-Brute-Force lieferten für alle 1.000 Query-Vektoren die exakten Top 100 zurück, was 100 % Recall entspricht.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Abbildung 4: Query-Vektoren pro Sekunde, CPU FLAT vs. GPU-Brute-Force, bei NQ = 1 und NQ = 256</span>
  </span>
</p>
<p>GPU-Brute-Force war bereits bei einzelnen Abfragen schneller (69,4 vs. 39,0 QPS), und der Abstand vergrößerte sich bei Batches deutlich (4.495,1 vs. 66,0 QPS). Bei NQ = 256 zeigen die Durchlauflogs, dass CPU FLAT fast das gesamte CPU-Kontingent des Containers ausnutzte und während des Tests CPU-Throttling einsetzte.</p><h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Graphsuche: CPU-HNSW gewinnt bei Einzelabfragen, GPU-CAGRA gewinnt bei Stapeln</h3><p>CPU-HNSW erreichte bei beiden Stapelgrößen einen Recall von 99,255 % und GPU-CAGRA etwa 99,28 %. Bei so nahe beieinanderliegendem Recall ist ein Vergleich des Durchsatzes fair.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Abbildung 5: Abfragevektoren pro Sekunde, CPU HNSW vs. GPU CAGRA, bei NQ = 1 und NQ = 256</span>
  </span>
</p>
<p>CPU-HNSW war bei Einzelabfragen schneller (598,4 vs. 499,1 QPS), und GPU-CAGRA war bei Stapeln von 256 schneller (1.748,2 vs. 905,8 QPS). Dennoch verarbeitete GPU-Brute-Force bei NQ = 256 etwa 4.495 Abfragevektoren pro Sekunde und lag damit deutlich über den 1.748 von GPU-CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Anfragelatenz: Wie lange dauert jede Anfrage?</h3><p>Stapelverarbeitung erhöht den Durchsatz. Aber für einen Nutzer, der auf Ergebnisse wartet: Wie lange dauert eine einzelne Anfrage?</p>
<p><strong>Mittlere Anfragelatenz (ms), gemittelt über drei Durchläufe</strong></p>
<table>
<thead>
<tr><th>Index</th><th>NQ = 1</th><th>NQ = 256 (ganzer Stapel)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102,5</td><td>15.256,6</td></tr>
<tr><td>GPU-Brute-Force</td><td>57,5</td><td>227,3</td></tr>
<tr><td>CPU HNSW</td><td>6,6</td><td>1.130,3</td></tr>
<tr><td>GPU CAGRA</td><td>7,9</td><td>584,6</td></tr>
</tbody>
</table>
<p>Wenn ein Online-Dienst Anfragen zuerst zu einem Stapel sammeln muss, warten die Nutzer zusätzlich zu diesen Zeiten darauf, dass der Stapel voll wird.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">Was die Ergebnisse bedeuten<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Von NQ = 1 auf NQ = 256 stieg der GPU-Durchsatz in beiden Paaren stärker als der CPU-Durchsatz, wie die Hypothese vorhersagte.</p>
<p>Einzelabfragen hängen vom Index ab. Selbst mit einem einzigen Abfragevektor erzeugt ein vollständiger Scan eine Million Vektorvergleiche – genug parallele Arbeit, damit sich die GPU auszahlt. Bei einem Graph-Index übergibt jede Runde der GPU nur eine kleine Menge von Vergleichen, bevor der nächste Schritt erfolgt; und CPU-HNSW war bei Einzelabfragen schneller.</p><p>Auf diesem DGX Spark konnte der Milvus-Container CPU-Zeit in Anspruch nehmen, die 12 voll ausgelasteten Kernen entspricht. Gemessen an diesem Budget erzielte die GPU-Brute-Force etwa die 68,1-fache Durchsatzrate von CPU FLAT bei NQ = 256.</p><article>
<p>Warum schlug Brute Force CAGRA auf derselben GPU, sobald Abfragen gebündelt wurden? Brute Force wiederholt dieselbe Distanzberechnung immer wieder. Sobald ein Block mit Datenvektoren geladen ist, kann ihn jede Abfrage im Batch nutzen. CAGRA berechnet weniger Distanzen, aber jeder Schritt liest Nachbarvektoren aus dem Graphen und filtert dann die nächsten Kandidaten. In diesem Test mit 1 Million Vektoren überwog dieser Overhead die Einsparungen durch weniger Distanzberechnungen. Der Aufwand von Brute Force wächst mit der Größe der Sammlung, gehen Sie also nicht davon aus, dass dasselbe Ergebnis bei viel größeren Maßstäben gilt.</p>
<p>Ein Hinweis zum Umfang: Dies sind End-to-End-Milvus-Anfragezeiten bei einer Nebenläufigkeit von 4 auf einem GB10 der Desktop-Klasse. Auf Cloud-GPUs (NVIDIA T4 und A10G) zeigten <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">frühere Milvus-Tests</a>, dass CAGRA sogar bei einer Batchgröße von 1 vorn lag. Testen Sie also auf Ihrer eigenen Hardware und mit Ihrem eigenen Traffic.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">So wählen Sie zwischen CPU- und GPU-Indizes in Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Passen Sie den Index an Ihr Abfragemuster an</h3><p>Beginnen Sie bei einzelnen Abfragen mit einer Frage: Wenn einer der 10 nächsten Vektoren in den Ergebnissen fehlt, kann Ihre Anwendung das akzeptieren? Wenn nicht, benötigen Sie eine exakte Suche.</p>
<ol>
<li><p><strong>Einzelne Abfragen, ungefähre Ergebnisse akzeptabel.</strong> Beispiel: Wissensdatenbank-Q&amp;A, bei der jede Benutzerfrage eine Suche auslöst. Beginnen Sie mit CPU HNSW und prüfen Sie, ob es bei Spitzenlast genügend relevante Dokumente rechtzeitig zurückgibt. Außerdem bleibt die GPU frei für Embeddings und LLM-Inferenz.</p></li>
<li><p><strong>Einzelne Abfragen, exakte Ergebnisse erforderlich.</strong> Beispiel: die 10 Bilder finden, die einem Query-Vektor am nächsten sind, ohne dass eines fehlt. Wenn Sie eine GPU haben, beginnen Sie mit GPU-Brute-Force und verwenden Sie CPU FLAT als Basislinie.</p></li>
<li><p><strong>Große Abfrage-Batches.</strong> Beispiel: über Nacht Empfehlungskandidaten generieren, wobei alle Query-Vektoren bereit sind. Beginnen Sie mit GPU-Brute-Force. In diesem Test mit 1 Million Vektoren lieferte es exakte Ergebnisse mit dem höchsten Durchsatz der vier Indizes. Wenn ungefähre Ergebnisse akzeptabel sind, vergleichen Sie GPU CAGRA.</p></li>
</ol>
<table>
<thead>
<tr><th>Abfragemuster</th><th>Zuerst zu testender Index</th></tr>
</thead>
<tbody>
<tr><td>Einzelne Abfragen, ungefähr OK</td><td>CPU HNSW</td></tr>
<tr><td>Einzelne Abfragen, exakt erforderlich</td><td>GPU-Brute-Force (Basislinie: CPU FLAT)</td></tr>
<tr><td>Große Batches</td><td>GPU-Brute-Force (wenn ungefähr OK, auch GPU CAGRA testen)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Speicher und GPU-Speicher dimensionieren</h3><p>Beginnen Sie mit den Rohvektoren. Eine Million 768-dimensionale Float32-Vektoren mit 4 Bytes pro Dimension benötigen etwa 3,07 GB. Planen Sie dann Platz für Indexstrukturen, temporären Abfragespeicher und Milvus selbst ein; dimensionieren Sie eine Maschine nicht allein anhand der Rohvektoren. Für GPU-Indizes gibt die <a href="https://milvus.io/docs/gpu_index.md">Milvus-Dokumentation</a> GPU_CAGRA mit etwa dem 1,8-fachen der Rohdaten und GPU_BRUTE_FORCE mit etwa der Größe der Rohdaten an.</p>
<p>Auf DGX Spark beziehen CPU und GPU ihren Speicher aus demselben physischen Speicher. Bei einer diskreten GPU budgetieren Sie deren Speicher separat.</p>
<p>Wenn dieselbe GPU auch Ihr <a href="https://zilliz.com/glossary/vector-embeddings">Embedding-Modell</a> oder LLM ausführt, testen Sie Modell und Suche zusammen, da sie sich Rechenleistung und Speicher teilen. Wenn Sie die GPU bereits besitzen, ist ein Versuch lohnenswert, aber beurteilen Sie es danach, ob die gesamte Anwendung schneller reagiert. Dieser Benchmark hat Modelle und Suche nicht gemeinsam ausgeführt.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Validieren Sie mit Ihrer eigenen Arbeitslast</h3><p>Sobald Sie Indizes in die engere Wahl genommen und ausreichend Speicher bestätigt haben, testen Sie mit Ihren eigenen Daten und Anfragen:</p>
<ul>
<li><p><strong>Recall.</strong> Verwenden Sie Ihre echten Query-Vektoren, Top K und <a href="https://milvus.io/docs/filtered-search.md">Filterbedingungen</a> und prüfen Sie, ob die Ergebnisse Ihre Anforderungen erfüllen.</p></li>
<li><p><strong>Latenz und Durchsatz.</strong> Bei einzelnen Abfragen beobachten Sie Wartezeiten und Erfolgsraten bei Spitzenlast. Bei Batch-Jobs beobachten Sie auch die Gesamtzeit des Batches und die Query-Vektoren pro Sekunde. Wenn Ihr Dienst Anfragen bündelt, zählen Sie die Zeit, die zum Füllen eines Batches benötigt wird.</p></li>
<li><p><strong>Kosten.</strong> Wenn sowohl CPU als auch GPU Ihre Anforderungen erfüllen, vergleichen Sie die Gesamtkosten bei Ihrem erwarteten Traffic.</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">Was zu prüfen ist, wenn ein GPU-Index nicht schneller ist als die CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2></article><p>Wenn Sie von HNSW zu einem GPU-Index gewechselt sind und die Suche bei einzelnen Abfragen nicht schneller geworden ist, sehen Sie dasselbe Muster wie in diesem Benchmark. Mit einem Abfragevektor pro Anfrage und nur wenigen gleichzeitig laufenden Anfragen kann eine Graphsuche der GPU nicht genügend parallele Arbeit bieten. Die <a href="https://milvus.io/docs/gpu_index.md">Dokumentation zu GPU-Indizes von Milvus</a> sagt dasselbe: Ein GPU-Index reduziert die Latenz im Vergleich zu einem CPU-Index nicht unbedingt, und der Spitzendurchsatz der GPU erfordert starken Anfragedruck oder viele Abfragevektoren.</p>
<p>Bevor Sie Indexparameter optimieren, prüfen Sie vier Dinge:</p>
<ol>
<li><p><strong>Können Sie Abfragevektoren in Stapeln senden?</strong> Wenn Ihre Abfragen gemeinsam bereitstehen, wie bei einem Offline-Job oder einem Evaluierungslauf, übergeben Sie sie in einem einzigen <code translate="no">search</code>-Aufruf. In diesem Test erhöhte der Wechsel von NQ = 1 auf NQ = 256 den GPU-CAGRA-Durchsatz um etwa das 3,5-fache und den GPU-Brute-Force-Durchsatz um etwa das 65-fache.</p></li>
<li><p><strong>Wie viele Anfragen laufen gleichzeitig?</strong> Parallele Anfragen geben der GPU ebenfalls mehr Arbeit. Wir haben die Parallelität bei 4 gehalten. Wenn Ihr Produktionsverkehr deutlich höher liegt, messen Sie unter dieser Last, bevor Sie eine Entscheidung treffen.</p></li>
<li><p><strong>Benötigen Sie exakte Ergebnisse?</strong> Dann kann die GPU selbst bei einzelnen Abfragen helfen. GPU-Brute-Force beantwortete einzelne exakte Abfragen in 57,5 ms, gegenüber 102,5 ms bei CPU-FLAT.</p></li>
<li><p><strong>Wenn keiner dieser Punkte zutrifft, bedienen Sie Suchanfragen mit CPU-HNSW und nutzen Sie die GPU anderweitig.</strong> Sie kann Ihr Embedding-Modell oder LLM ausführen oder den Index erstellen: Milvus kann einen GPU_CAGRA-Index auf der GPU erstellen und Suchanfragen über die Option <code translate="no">adapt_for_cpu</code> auf der CPU bedienen. Diesen Modus haben wir hier nicht getestet.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Fazit<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben grundlegende Tests zweier Milvus-GPU-Indizes, GPU_BRUTE_FORCE und GPU_CAGRA, gegen ihre CPU-Pendants auf einem einzelnen DGX Spark durchgeführt. Ob die GPU gewinnt, hängt davon ab, wie viele Abfragevektoren jede Anfrage mit sich führt, sowie vom Index: CPU-HNSW bediente einzelne approximative Abfragen am schnellsten, während GPU-Brute-Force bei der exakten Suche und beim Stapeldurchsatz mit 1 Million Vektoren führend war.</p>
<p>Milvus bietet außerdem den <a href="https://milvus.io/docs/gpu-ivf-flat.md">GPU_IVF_FLAT-Index</a> und den <a href="https://milvus.io/docs/gpu-ivf-pq.md">GPU_IVF_PQ-Index</a>, jeweils mit eigenen Kompromissen. Datengröße, NQ, Parallelität und Recall-Ziele variieren zu stark, um jeden Fall in einem einzigen Beitrag abzudecken. In den letzten sieben Jahren haben wir vielen Teams geholfen, Milvus in der Produktion einzusetzen. Wenn Sie eine spezifische Workload oder Frage haben, freuen wir uns, von Ihnen zu hören.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">Vergleichen Sie CPU- und GPU-Indizes mit Ihren eigenen Daten<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Führen Sie die GPU-Version von Milvus aus</a>. Wie in diesem Benchmark unterstützt sie sowohl CPU- als auch GPU-Indizes, sodass Sie HNSW, FLAT, GPU_CAGRA und GPU_BRUTE_FORCE in derselben Umgebung mit Ihren eigenen Abfragen testen können.</p></li>
<li><p>Treten Sie der <a href="https://milvus.io/slack">Milvus-Slack-Community</a> bei, um Fragen zu stellen und Benchmark-Ergebnisse mit anderen Entwicklern auszutauschen.</p></li>
<li><p><a href="https://milvus.io/office-hours">Buchen Sie eine kostenlose Milvus-Office-Hours-Sitzung</a>, um Ihre Workload mit unseren Ingenieuren durchzugehen.</p></li>
</ul>
