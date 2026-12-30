---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  Wie viel schneller ist eine GPU als eine CPU für Embedding? Ein
  DGX-Spark-Benchmark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  Auf DGX Spark bettete GPU BF16 Daten 18–24× schneller ein als die CPU und
  erreichte unter einem P95-Budget von 50 ms eine 24–51× höhere QPS.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Dies ist der zweite Beitrag unserer Serie zur Auswahl von Hardware für eine Vektor-Such-Pipeline. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Teil 1</a> verglich CPU- und GPU-Indizes für die Vektorsuche in Milvus. Dieser Beitrag behandelt den Schritt vor der Suche: die Umwandlung von Dokumenten, Bildern und Benutzeranfragen in Embeddings.</em></p>
<p>Wenn Sie ein Open-Source-Embedding-Modell selbst hosten, stellt sich die Hardwarefrage zweimal. Bei der Datenerfassung (Ingestion) embedden Sie Tausende oder Millionen von Elementen, und die Gesamtlaufzeit ist entscheidend. Beim Online-Betrieb muss jede Benutzeranfrage innerhalb eines Latenzbudgets eingebettet werden, und die Frage lautet, wie viele Anfragen eine Maschine bewältigen kann. Lohnt sich eine GPU für beide Aufgaben? Und wenn Sie für mehr Geschwindigkeit auf BF16 umsteigen, leidet dann die Abfragequalität?</p>
<p>Um das herauszufinden, haben wir ein Textmodell, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, und ein Bildmodell, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, auf einer <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> in drei Konfigurationen ausgeführt: CPU FP32, GPU FP32 und GPU BF16. Basierend auf den Ergebnissen würden wir Folgendes empfehlen:</p>
<ul>
<li><p><strong>Massenhaftes Einbetten (Bulk Ingestion): Auf einer GPU embedden und die Batch-Größe optimieren.</strong> Das Einbetten der vollständigen Datensätze war auf GPU FP32 etwa 7× schneller und auf GPU BF16 19–24× schneller als auf CPU FP32. Die schnellste Batch-Größe variierte je nach Modell und Präzision; größer ist also nicht automatisch besser.</p></li>
<li><p><strong>Online-Betrieb mit gleichmäßigem Datenverkehr: Eine GPU mit dynamischem Batching verwenden.</strong> Bei einem P95-Latenzbudget von 50 ms bewältigte GPU BF16 für Text 51× so viele Anfragen pro Sekunde wie die CPU und für Bilder 24× so viele. Bei Text erhöhte allein das dynamische Batching den GPU-BF16-Durchsatz um das 7,8-Fache gegenüber der Verarbeitung einzelner Anfragen.</p></li>
<li><p><strong>Geringer Datenverkehr: Zuerst die CPU messen.</strong> Innerhalb eines P95-Budgets von 50 ms bewältigte die CPU etwa 48 Textanfragen pro Sekunde und 26 Bildanfragen pro Sekunde. Wenn Ihr Datenverkehr in diesem Bereich bleibt, ist eine CPU möglicherweise bereits ausreichend.</p></li>
<li><p><strong>BF16: Auf eigenen Daten validieren, aber mit geringen Änderungen rechnen.</strong> BF16-Vektoren unterscheiden sich numerisch von FP32, doch der SciFact Recall@10 war in allen drei Konfigurationen identisch, und die Imagenette-Genauigkeit wich um ein Bild von 3.925 ab.</p></li>
</ul>
<p>Sie betreiben bereits Embeddings auf einer GPU und sehen keinen großen Gewinn? Springen Sie zu <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">Was zu prüfen ist, wenn GPU-Embedding nicht viel schneller ist</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Wie wir den Benchmark durchgeführt haben<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben zwei gängige Embedding-Workloads auf derselben DGX Spark getestet:</p>
<ul>
<li><p><strong>Texteinbettung mit <code translate="no">BGE-base-en-v1.5</code>.</strong> Es erzeugt 768-dimensionale Vektoren, wobei Eingaben auf 512 Token gekürzt werden. Offline-Läufe embeddeten die Titel und Zusammenfassungen von 5.183 Papieren aus dem <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>-Datensatz. Online-Läufe verwendeten kurze Abfragen aus den 300 Testabfragen von SciFact.</p></li>
<li><p><strong>Bildeinbettung mit <code translate="no">CLIP ViT-B/32</code>.</strong> Es erzeugt 512-dimensionale Vektoren. Offline-Läufe embeddeten die 3.925 JPEG-Bilder im Validierungssplit von <a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). Online-Läufe sendeten ein komprimiertes JPEG pro Anfrage, das während des Tests dekodiert und auf die 224×224-Eingabe des Modells skaliert wurde.</p></li>
</ul>
<p>Wir haben drei Konfigurationen verglichen:</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Konfiguration</th><th>Läuft auf</th><th>Präzision</th><th>Rolle im Vergleich</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>32-Bit-Gleitkommazahl</td><td>CPU-Basislinie</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>32-Bit-Gleitkommazahl (TF32 deaktiviert)</td><td>CPU vs. GPU bei gleicher Präzision</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Geschwindigkeitsgewinn durch geringere Präzision und deren Auswirkung auf die Qualität</td></tr>
</tbody>
</table>
</div>
<p>Alle drei Konfigurationen verwendeten eine residente Kopie des Modells und nutzten auf der Inferenzseite dieselben 10 CPU-Kerne. Wir wärmten jedes Modell vor der Zeitmessung auf, deaktivierten TF32 für GPU FP32 und ließen jede Konfiguration normalisierte FP32-Vektoren zurückgeben.</p>
<p>Wir haben BF16 separat getestet, da 16-Bit-Berechnungen auf GPUs, die sie unterstützen, schneller laufen, die geringere Präzision die Vektorwerte jedoch leicht verändert. Daher lohnt es sich zu prüfen, ob sich auch die Abfrageergebnisse ändern.</p>
<p>Der Benchmark deckt zwei Szenarien ab:</p>
<ul>
<li><p><strong>Offline-Datenerfassung (Ingestion).</strong> Der Aufrufer gruppiert Elemente in Batches. Wir haben die Latenz einzelner Elemente und die Zeit zum Einbetten eines vollständigen Datensatzes gemessen.</p></li>
<li><p><strong>Online-Betrieb.</strong> Jede Anfrage enthält ein Element. Wir haben den Server sowohl bei der Einzelverarbeitung von Anfragen als auch mit serverseitigem dynamischem Batching getestet.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Abbildung 1: Die Offline-Datenerfassung sendet Batches, die der Aufrufer vorbereitet. Der Online-Betrieb empfängt Einzelelement-Anfragen, die der Server zu Batches gruppieren kann.</span>
  </span>
</p>
<p>Eine Anmerkung zum Umfang: Alle Tests liefen auf einer DGX Spark (GB10), deren CPU und GPU sich 128 GB Speicher teilen. Die CPU-Basislinie nutzte 10 der 20 Arm-Kerne, und beide Modelle haben Basisgröße. Eine andere CPU, eine andere GPU oder ein größeres Modell verändern die Verhältnisse; behandeln Sie sie daher als Referenzpunkt und nicht als Konstante.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Offline-Datenerfassung: Wie viel Zeit eine GPU spart<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">Die Latenz einzelner Elemente spricht bereits für die GPU</h3><p>Wir nahmen 300 Textproben und 300 Bildproben und führten fünf Durchläufe pro Konfiguration durch, jeweils ein Element nach dem anderen: Jedes Element startete erst, nachdem das vorherige zurückgekehrt war. Wir berichten den Median (P50) und das 95. Perzentil (P95), das die Tail-Latenz zeigt.</p>
<p><strong>Latenz einzelner Elemente, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modell</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (Text)</td><td>66,95 / 103,32</td><td>10,45 / 13,28</td><td>3,47 / 4,75</td></tr>
<tr><td>CLIP ViT-B/32 (Bild)</td><td>16,28 / 17,14</td><td>6,65 / 7,76</td><td>3,07 / 3,64</td></tr>
</tbody>
</table>
</div>
<p>Bei Text sank die mediane Latenz von etwa 67 ms auf CPU FP32 auf knapp über 10 ms auf GPU FP32 und etwa 3,5 ms auf GPU BF16. Bei Bildern sank sie von 16,28 ms auf 6,65 ms und 3,07 ms. Selbst bei einem Element nach dem anderen ist die GPU deutlich schneller.</p>
<p>Reale Datenerfassungsaufträge verarbeiten jedoch keine einzelnen Elemente nacheinander. Sie gruppieren Elemente in Batches – genau hier kann die Parallelität einer GPU besser zur Geltung kommen.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Laufzeit für den vollständigen Datensatz</h3><p>Die Batch-Größe ist die Anzahl der Elemente, die das Modell in einem einzelnen Inferenzaufruf verarbeitet. Ein zu kleiner Batch lässt Rechenleistung ungenutzt. Ein zu großer Batch stößt an Grenzen wie GPU-Speicher, Eingabelänge und die Geschwindigkeit, mit der die Vorverarbeitung das Modell speisen kann. Daher testeten wir Batch-Größen von 1, 8, 32 und 64. Jede Konfiguration verarbeitete den vollständigen Datensatz in derselben Reihenfolge, drei Durchläufe pro Batch-Größe. Wir wählten die Batch-Größe mit der schnellsten medianen Laufzeit aus und führten dann drei weitere Durchläufe damit durch, um das Ergebnis zu bestätigen. Die Zeitmessung umfasst den letzten unvollständigen Batch.</p>
<p>Offline-Läufe verwendeten vier dauerhafte Vorverarbeitungs-Worker und eine Modellinstanz. Die Bild-Zeitmessung begann mit komprimierten JPEGs im Speicher und umfasste Dekodierung, Vorverarbeitung, Inferenz, Datentransfer und Normalisierung; sie endete, wenn alle Vektoren im CPU-Speicher lesbar waren. Festplatten-I/O, Modellladen, Vektor-Einfügung und Indexaufbau waren nicht enthalten.</p>
<p><strong>Zeit zum Einbetten des vollständigen Datensatzes</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modell (Datensatzgröße)</th><th>Konfiguration</th><th>Schnellste getestete Batch-Größe</th><th>Zeit für vollständigen Datensatz</th><th>Beschleunigung vs. CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5.183 Elemente)</td><td>CPU FP32</td><td>1</td><td>370,76 s</td><td>1,00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 Elemente)</td><td>GPU FP32</td><td>8</td><td>51,33 s</td><td>7,22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5.183 Elemente)</td><td>GPU BF16</td><td>8</td><td>15,68 s</td><td>23,64×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 Bilder)</td><td>CPU FP32</td><td>64</td><td>36,62 s</td><td>1,00×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 Bilder)</td><td>GPU FP32</td><td>64</td><td>5,35 s</td><td>6,85×</td></tr>
<tr><td>CLIP ViT-B/32 (3.925 Bilder)</td><td>GPU BF16</td><td>32</td><td>1,96 s</td><td>18,65×</td></tr>
</tbody>
</table>
</div>
<p>Bei 5.183 Textelementen verkürzte GPU FP32 die Gesamtzeit von 370,76 s auf 51,33 s (7,22×), und GPU BF16 verkürzte sie auf 15,68 s (23,64×). Bei 3.925 Bildern verkürzte GPU FP32 die Zeit von 36,62 s auf 5,35 s (6,85×) und GPU BF16 auf 1,96 s (18,65×), also etwa 2.000 Bilder pro Sekunde.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Warum ein größerer Batch nicht immer schneller ist</h3><p>Die beste Batch-Größe variierte je nach Modell und Konfiguration:</p>
<ul>
<li><p>Bei <code translate="no">CLIP ViT-B/32</code> mit GPU BF16 verkürzte der Wechsel von Batch-Größe 8 auf 32 die Gesamtzeit von 2,57 s auf 1,99 s, aber der Wechsel auf 64 erhöhte sie leicht auf 2,02 s.</p></li>
<li><p>Bei <code translate="no">BGE-base-en-v1.5</code> mit GPU BF16 waren die Batch-Größen 8 und 64 fast gleich schnell: 15,81 s und 15,82 s.</p></li>
<li><p>Bei <code translate="no">BGE-base-en-v1.5</code> mit CPU FP32 war Batch-Größe 1 die schnellste getestete Einstellung.</p></li>
</ul>
<p>Es gibt keine einzelne beste Batch-Größe, die über Modelle, Eingabelängen, Hardware und Pipelines hinweg gilt. Testen Sie einige Größen mit Ihren eigenen Eingaben, bevor Sie sich auf eine Datenerfassungskonfiguration festlegen.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Online-Betrieb: Wie viele Anfragen passen in ein Latenzbudget<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Online-Datenverkehr funktioniert anders als die Datenerfassung. Der Aufrufer kann keine Batches vorbereiten; Benutzer senden Anfragen unabhängig voneinander, jeweils ein Element, und neue Anfragen treffen oft ein, während frühere noch laufen oder in einer Warteschlange stehen.</p>
<p>Ein hoher QPS-Wert ist nur nützlich, wenn Anfragen rechtzeitig abgeschlossen werden. Ein Server kann einen hohen QPS-Wert angeben, während Anfragen in einer langen Warteschlange warten – das hilft einer Echtzeitanwendung nicht. Entscheidend ist der höchste Durchsatz, den der Server innerhalb eines Latenzbudgets aufrechterhalten kann. Daher haben wir zwei Kennzahlen gemeinsam verfolgt:</p>
<ul>
<li><p><strong>P95-Latenz:</strong> 95 % der Anfragen werden innerhalb dieser Zeit abgeschlossen.</p></li>
<li><p><strong>QPS:</strong> erfolgreich abgeschlossene Anfragen pro Sekunde.</p></li>
</ul>
<p>Wir haben zwei P95-Budgets für den Embedding-Dienst festgelegt: 50 ms und 100 ms. Die Zeitmessung lief vom Moment, in dem der Client eine Anfrage sendete, bis er den vollständigen Vektor erhielt, einschließlich Warteschlange, Vorverarbeitung, Inferenz und Antwort. Client und Server liefen auf derselben Maschine, kommunizierten über TCP-Loopback und hatten jeweils ihre eigenen 10 CPU-Kerne.</p>
<p>Diese Budgets decken nur den Embedding-Dienst ab. Eine vollständige RAG-Anfrage benötigt zusätzlich Zeit für das Netzwerk, die Vektorsuche und die LLM-Generierung.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Den Lastbereich mit fester Parallelität ermitteln</h3><p>Vor der Durchsatzmessung haben wir den Arbeitsbereich jeder Konfiguration mit Tests fester Parallelität ermittelt. Feste Parallelität hält eine feste Anzahl von Anfragen in Bearbeitung: Sobald eine abgeschlossen ist, sendet der Client die nächste. Wir erhöhten diese Zahl schrittweise, ließen jede Stufe 60 Sekunden laufen und wiederholten sie dreimal. Bei CPU FP32 beispielsweise hielt das P95-Budget von 50 ms bis zu 3 parallelen Anfragen für Text und 2 für Bilder stand. Bei 100 ms waren die höchsten getesteten Stufen, die das Budget noch einhielten, 8 und 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Nachhaltiger Durchsatz unter einem Latenzbudget</h3><p>Als Nächstes simulierten wir unabhängige Ankünfte. Der Client sendete Anfragen in zufälligen Intervallen, unabhängig davon, ob frühere Anfragen bereits zurückgekehrt waren. Jede Senderate lief fünf Minuten und wurde dreimal mit verschiedenen Zufalls-Seeds wiederholt. Eine Rate galt nur dann als nachhaltig, wenn sie alle vier Bedingungen erfüllte:</p>
<ol>
<li><p>Alle drei Durchläufe blieben innerhalb des P95-Budgets.</p></li>
<li><p>Fehler und Timeouts blieben in jedem Durchlauf bei höchstens 0,1 %.</p></li>
<li><p>Der Server hielt mit der Senderate des Clients Schritt.</p></li>
<li><p>Die Warteschlange wuchs nicht weiter.</p></li>
</ol>
<p>Für jede Konfiguration testeten wir sowohl die Einzelverarbeitung als auch das dynamische Batching und berichten dann den höheren nachhaltigen QPS-Wert, basierend auf dem Median der drei Durchläufe. Jede Anfrage enthält eine Eingabe, daher entspricht QPS hier den erzeugten Vektoren pro Sekunde.</p>
<p><strong>Höchster nachhaltiger QPS innerhalb des P95-Budgets</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modell</th><th>P95-Budget</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (Text)</td><td>50 ms</td><td>48,08</td><td>813,62</td><td>2.467,15</td></tr>
<tr><td>BGE-base-en-v1.5 (Text)</td><td>100 ms</td><td>75,90</td><td>842,60</td><td>2.488,39</td></tr>
<tr><td>CLIP ViT-B/32 (Bild)</td><td>50 ms</td><td>26,29</td><td>347,34</td><td>626,45</td></tr>
<tr><td>CLIP ViT-B/32 (Bild)</td><td>100 ms</td><td>50,21</td><td>399,41</td><td>647,14</td></tr>
</tbody>
</table>
</div><p>Beim 50-ms-Budget erreichte GPU FP32 für Text den 16,92-fachen QPS-Wert der CPU und für Bilder den 13,21-fachen. GPU BF16 erreichte den 51,31-fachen Wert für Text und den 23,83-fachen für Bilder. Die Verdoppelung des Budgets auf 100 ms erhöhte den Textdurchsatz der CPU von 48 auf 76 QPS, ließ GPU BF16 jedoch kaum ansteigen – von 2.467 auf 2.488.</p>
<p>Die Rechenleistung der GPU ist nur ein Teil der Geschichte. Auch die Art, wie der Server eingehende Anfragen einplant, machte einen großen Unterschied.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Dynamisches Batching: Wie eine GPU mit Einzelanfragen Schritt hält</h3><p>GPUs arbeiten am besten mit Batches, aber Online-Clients senden jeweils ein Element pro Anfrage. Wenn der Server jede Anfrage sofort ausführt, sobald sie eintrifft, bleibt der Großteil der parallelen Kapazität der GPU ungenutzt. Dynamisches Batching ist der übliche Lösungsansatz. Der Server hält eingehende Anfragen für ein sehr kurzes Zeitfenster in einer Warteschlange, fasst alles, was eingetroffen ist, zu einem Batch zusammen, führt die Inferenz einmal aus und sendet jedes Ergebnis an den jeweiligen Aufrufer zurück.</p>
<p>Für <code translate="no">BGE-base-en-v1.5</code> auf GPU BF16 mit einem Budget von 50 ms lag der Durchsatz bei der Verarbeitung von Anfragen einzeln bei maximal 316,62 QPS. Mit dynamischem Batching (maximale Wartezeit 3 ms und maximale Batchgröße 16) stieg der anhaltende Durchsatz auf 2.467,15 QPS – 7,8-mal höher. Die schlechteste P95-Latenz über die drei Läufe betrug 36,94 ms und lag damit innerhalb des 50-ms-Budgets. Dynamisches Batching ist einer der Hauptgründe, warum die GPU online so weit vorne lag.</p>
<p>Es hilft nicht in jedem Fall. Das Warten auf einen vollen Batch verbraucht einen Teil des Latenzbudgets. Wenn Anfragen zu vereinzelt eintreffen, kann das Warten mehr kosten, als das Batching einspart.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">Senkt BF16 die Retrieval-Qualität?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Schnellere Embeddings helfen nur, wenn die Retrieval-Qualität mithält. Deshalb haben wir geprüft, ob sich die Vektoren der einzelnen Konfigurationen bei einer Text-Retrieval-Aufgabe und einer Bildklassifizierungsaufgabe unterschiedlich verhielten.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Text-Retrieval auf SciFact</h3><p>Wir verwendeten die 300 Testabfragen von SciFact. Jede Konfiguration bettete sowohl die Abfragen als auch die Dokumente mit ihrer eigenen Präzision ein. Alle drei führten anschließend dieselbe exakte Inner-Product-Suche auf der CPU in FP32 aus, sodass Einstellungen für approximative Indizes den Vergleich nicht beeinflussen konnten; nur die Embeddings unterschieden sich.</p>
<ul>
<li><p><strong>Recall@10:</strong> der Anteil der relevanten Dokumente jeder Abfrage, die unter den Top-10-Ergebnissen erscheinen.</p></li>
<li><p><strong>nDCG@10:</strong> berücksichtigt sowohl, ob relevante Dokumente erscheinen, als auch, wie hoch sie eingestuft werden.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrik</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0,8742</td><td>0,8742</td><td>0,8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0,7404</td><td>0,7404</td><td>0,7424</td></tr>
</tbody>
</table>
</div>
<p>Recall@10 war in allen drei Konfigurationen identisch. nDCG@10 sank mit BF16 nicht ab; es fiel sogar geringfügig höher aus (0,7424 gegenüber 0,7404) – ein Unterschied, der klein genug ist, um als keine Veränderung zu gelten.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Bildklassifizierung auf Imagenette</h3><p>Wir verwendeten die 3.925 Validierungsbilder von Imagenette. Die Text-Embeddings für die 10 Klassennamen stammten in jedem Fall von CPU FP32. Jede Konfiguration bettete die Bilder ein, und jedem Bild wurde die Klasse mit der höchsten Ähnlichkeit zugewiesen. Wir bewerteten die Top-1-Genauigkeit.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Metrik</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Imagenette Top-1-Genauigkeit</td><td>98,47%</td><td>98,47%</td><td>98,50%</td></tr>
<tr><td>Korrekte Vorhersagen (3.925 insgesamt)</td><td>3.865</td><td>3.865</td><td>3.866</td></tr>
</tbody>
</table>
</div>
<p>Die Genauigkeit war über die drei Konfigurationen hinweg im Wesentlichen gleich. BF16 klassifizierte ein Bild mehr korrekt.</p>
<p>BF16-Vektoren unterscheiden sich zwar numerisch von FP32-Vektoren, aber bei diesen Modellen, Datensätzen und Aufgaben haben wir keinen Rückgang bei den nachgelagerten Metriken festgestellt. Das bedeutet nicht, dass BF16 bei anderen Modellen oder Daten niemals Qualität kostet. Wenn Genauigkeit für Ihre Anwendung wichtig ist, vergleichen Sie BF16 mit FP32 auf Ihren eigenen Daten und mit realen Retrieval-Aufgaben.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">So wählen Sie CPU oder GPU für Embeddings<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Arbeitslast</th><th>Womit Sie beginnen sollten</th></tr>
</thead>
<tbody>
<tr><td>Massen-Ingestion oder Backfill</td><td>GPU. Testen Sie einige Batchgrößen und probieren Sie BF16 nach einer Qualitätsprüfung aus.</td></tr>
<tr><td>Online-Serving mit gleichmäßigem oder hohem Traffic</td><td>GPU mit dynamischem Batching. Passen Sie die maximale Wartezeit und die maximale Batchgröße an Ihre Ankunftsrate und Ihr Latenzbudget an.</td></tr>
<tr><td>Online-Serving mit geringem Traffic</td><td>Messen Sie zuerst die CPU-Kapazität unter realistischem Traffic. Möglicherweise erfüllt sie bereits Ihre Latenz- und QPS-Ziele.</td></tr>
<tr><td>Genauigkeitskritische Anwendungen</td><td>Legen Sie eine FP32-Baseline fest und vergleichen Sie dann BF16 anhand von Recall@K, Ranking-Qualität und realen Abfragen – nicht nur anhand roher Vektorunterschiede.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">Was Sie prüfen sollten, wenn GPU-Embedding nicht viel schneller ist<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Eine häufige Beschwerde sieht so aus: Jemand verlagert ein Embedding-Modell auf eine GPU, bedient es mit einer Anfrage nach der anderen und stellt fest, dass die GPU-Auslastung niedrig bleibt, während sich der Durchsatz kaum verbessert. Basierend auf diesen Ergebnissen sollten Sie fünf Dinge prüfen:</p>
<ol>
<li><p><strong>Werden Elemente einzeln eingebettet?</strong> Senden Sie für die Ingestion Batches. Aktivieren Sie für Online-Serving dynamisches Batching. In diesem Test erhöhte dynamisches Batching den GPU-BF16-Textdurchsatz von 316,62 auf 2.467,15 QPS.</p></li>
<li><p><strong>Ist die Batchgröße optimiert?</strong> Zu klein lässt die GPU im Leerlauf. Zu groß stößt an Grenzen bei Speicher, Eingabelänge oder Vorverarbeitung. Testen Sie einige Größen, wie wir es mit 1, 8, 32 und 64 getan haben.</p></li>
<li><p><strong>Kann die Vorverarbeitung Schritt halten?</strong> Das Tokenisieren von Text und das Dekodieren von Bildern erfolgen, bevor das Modell läuft, und ihre Geschwindigkeit begrenzt, wie sehr ein größerer Batch hilft. Unsere Offline-Läufe verwendeten vier persistente Vorverarbeitungs-Worker.</p></li>
<li><p><strong>Nutzen Sie noch FP32?</strong> GPU BF16 verarbeitete die vollständigen Datensätze etwa 3-mal schneller als GPU FP32 (15,68 s gegenüber 51,33 s für Text, 1,96 s gegenüber 5,35 s für Bilder). Prüfen Sie die Qualität, bevor Sie umstellen.</p></li>
<li><p><strong>Ist der Traffic zu verstreut für Batching?</strong> Bei wenigen Anfragen hat dynamisches Batching kaum etwas zu bündeln, und das Warten zehrt an Ihrem Latenzbudget. Auf diesem Niveau kann eine CPU Ihren Traffic genauso gut bedienen.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Fazit<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Auf dieser DGX Spark verkürzte eine GPU die Embedding-Zeit für Massen-Ingestion und bediente weitaus mehr Online-Anfragen innerhalb desselben Latenzbudgets, solange die Arbeit in Batches bei ihr ankam. BF16 brachte einen weiteren großen Geschwindigkeitsschub, ohne bei unseren beiden Aufgaben einen messbaren Qualitätsverlust zu verursachen. Eine CPU hat weiterhin ihre Berechtigung: Bei leichtem Online-Traffic erfüllt sie Ihre Ziele möglicherweise ohne zusätzliche Hardware.</p>
<p>Embedding ist die erste Hälfte der Pipeline. Für die Suchhälfte siehe <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Teil 1: Ist eine GPU bei der Vektorsuche immer schneller als eine CPU?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Benchmarken Sie Embeddings mit Ihren eigenen Daten<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>Die <a href="https://milvus.io/docs/embeddings.md">PyMilvus-Modellbibliothek</a> kapselt Open-Source-Modelle wie Sentence Transformers und BGE-M3, sodass Sie Embeddings erzeugen und sie aus einem einzigen Skript in Milvus einfügen können.</p></li>
<li><p>Treten Sie der <a href="https://milvus.io/slack">Milvus-Slack-Community</a> bei, um Embedding-Setups und Benchmark-Notizen mit anderen Entwicklern zu vergleichen.</p></li>
<li><p>Buchen Sie eine <a href="https://milvus.io/office-hours">kostenlose Milvus-Office-Hours-Sitzung</a>, um Ihre Pipeline gemeinsam mit unseren Ingenieuren durchzugehen.</p></li>
</ul>
