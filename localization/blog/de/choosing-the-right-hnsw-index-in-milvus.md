---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Auswahl des richtigen HNSW-Index in Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Vergleichen Sie Milvus HNSW-, SQ-, PQ- und PRQ-Benchmarks, um Recall, Latenz,
  Durchsatz, Speicher und Verfeinerungskosten auszugleichen.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus bietet HNSW, HNSW_SQ, HNSW_PQ und HNSW_PRQ für die graphbasierte Vektorsuche. Alle vier verwenden einen hierarchischen Graphen, um nahegelegene Vektoren zu finden, speichern und vergleichen diese Vektoren jedoch unterschiedlich. Diese Unterschiede beeinflussen Recall, Abfrageleistung, Speicherverbrauch und Indexerstellungskosten.</p>
<p>Die Wahl zwischen ihnen beginnt damit, was Ihre Abrufstufe liefern muss. Ein Index, der Ergebnisse direkt an eine Anwendung zurückgibt, hat andere Anforderungen als einer, der eine größere Kandidatenmenge für einen nachgelagerten Reranker erzeugt. Speichergrenzen und die Häufigkeit, mit der Sie den Index neu aufbauen, beeinflussen ebenfalls die Wahl. Optionale Verfeinerung (Refinement) kommt als weitere Überlegung hinzu: Ein komprimierter Index kann eine Darstellung mit höherer Präzision verwenden, um seine Kandidaten neu zu ordnen, was den Recall verbessert – allerdings zu zusätzlichen Kosten.</p>
<p>Um diese Optionen zu vergleichen, haben wir alle vier Indextypen in <strong>Milvus 2.6.17</strong> mit dem <strong>VectorDBBench Cohere 1M</strong>-Datensatz benchmarkt. Wir haben Recall, Durchsatz, Latenz, Speicher und Erstellungskosten gemessen und anschließend Quantisierungspräzision, Suchbreite und Verfeinerung variiert. Die Ergebnisse zeigen, wo jede getestete Konfiguration gut funktionierte und welche Anpassungen sich lohnten, wenn der Recall zu wünschen übrig ließ.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">Wie sich die vier HNSW-Indextypen unterscheiden<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW organisiert Vektoren in einem hierarchischen Näherungsgraphen. Die Suche beginnt in den dünn besetzten oberen Ebenen, bewegt sich in Richtung einer vielversprechenden Region und erweitert Kandidaten in der untersten Ebene. Die HNSW-Varianten von Milvus teilen sich dieses Suchgerüst; der Hauptunterschied liegt in der Vektordarstellung, die für die Graphkonstruktion und Distanzberechnungen verwendet wird.</p>
<table>
<thead>
<tr><th><strong>Index</strong></th><th><strong>Vektordarstellung</strong></th><th><strong>Wann man ihn evaluieren sollte</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32-Vektoren mit voller Präzision</td><td>Eine Referenz ohne Vektorquantisierung etablieren.</td></tr>
<tr><td>HNSW_SQ</td><td>Weniger Bits pro Dimension</td><td>Vektorspeicher reduzieren und den Recall-Verlust bei unterschiedlichen Bitbreiten vergleichen.</td></tr>
<tr><td>HNSW_PQ</td><td>Codebuch-Indizes für Gruppen von Dimensionen</td><td>Stärkere Komprimierung mit konfigurierbarer Codelänge evaluieren.</td></tr>
<tr><td>HNSW_PRQ</td><td>PQ-Annäherung plus Residuum-Codes</td><td>Zusätzliche Kodierungsstufen evaluieren, wenn eine PQ-Annäherung zu viel Information verliert.</td></tr>
</tbody>
</table>
<p>Dies sind Ausgangspunkte für die Evaluierung. Bei jedem quantisierten Indextyp können die Kodierungsparameter und optionalen Verfeinerungseinstellungen das Ergebnis erheblich verändern.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Abbildung 1. Die HNSW-Indexvarianten von Milvus teilen sich dasselbe Graphsuchgerüst, verwenden jedoch unterschiedliche Vektordarstellungen. Optionale Verfeinerung gilt für die quantisierten Varianten; ihre Graphverbindungen müssen nicht mit FP32-HNSW übereinstimmen.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW behält die vollständige Vektordarstellung bei</h3><p>Unsere Standard-HNSW-Konfiguration verwendet FP32-Vektoren ohne Vektorquantisierung. Sie bietet eine Referenz zur Messung dessen, was die Komprimierung verändert: die Recall-Differenz, Abfrageleistung, Speichernutzung und Erstellungszeit.</p>
<p>Vektoren mit voller Präzision machen die HNSW-Suche nicht exakt. Die Graphtraversierung bestimmt weiterhin, welche Kandidaten gefunden werden. Die Etablierung einer FP32-Referenz umfasst daher auch die Abstimmung der Graphsuche, statt anzunehmen, dass ein nicht quantisierter Index jeden wahren nächsten Nachbarn zurückgibt.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ reduziert die Präzision Dimension für Dimension</h3><p><strong>Skalare Quantisierung (SQ)</strong> stellt jede Dimension mit weniger Bits dar. SQ8 und SQ6 verwenden 8 bzw. 6 Bits pro Dimension, mit separat geschätzten Bereichen für jede Dimension. Sie behalten die dimensionale Struktur des Vektors bei, während die Präzision einzelner Werte reduziert wird.</p>
<p>SQ4U, verfügbar in Milvus 2.6.8 und später, verwendet 4-Bit-Unsigned-Werte mit einem gemeinsamen globalen Bereich. Dieser gemeinsame Bereich macht es besser geeignet für normalisierte Vektoren oder Datensätze mit ähnlichen Wertverteilungen über Dimensionen hinweg. Eine kleinere Darstellung kann mehr Speicher sparen, aber ihre Wirkung auf Recall und Durchsatz muss gemessen werden; eine geringere Bitbreite garantiert keine nützliche Leistungsverbesserung.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ komprimiert Gruppen von Dimensionen</h3><p><strong>Produktquantisierung (PQ)</strong> teilt einen Vektor in m Subvektoren und repräsentiert jeden mit einem Index in ein gelerntes Codebuch. Der Parameter nbits bestimmt die Anzahl der Bits, die für jeden Codebuch-Index verwendet werden. Zusammen steuern m und nbits die Codelänge und das Annäherungsbudget.</p>
<p>Für unsere 768-dimensionalen Vektoren ergibt m=96 acht Dimensionen pro Subvektor. Mit nbits=8 benötigt jeder Codebuch-Index ein Byte, was einen 96-Byte-Code pro Vektor erzeugt. Das ist viel kleiner als die 768-Byte-SQ8-Darstellung im selben Test, aber auch ein anderes Komprimierungsbudget. Der Vergleich der beiden erfordert die Berücksichtigung des resultierenden Recalls, nicht nur der Indexgröße.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ kodiert auch den verbleibenden Annäherungsfehler</h3><p><strong>Produkt-Residuum-Quantisierung (PRQ)</strong> verwendet zusätzliche Stufen, um den Fehler zu kodieren, der durch frühere Annäherungen übrig bleibt. Nach einer ersten PQ-Annäherung kodiert eine weitere Stufe deren Residuum. Mehr Stufen behalten zusätzliche Informationen und erhöhen den Kodierungs-, Trainings- und Suchaufwand.</p>
<p>Unsere PRQ-Konfiguration verwendete m=96, nbits=8 und nrq=2, also zwei Quantisierungsstufen und einen 192-Byte-Code pro Vektor. Der Vergleich mit der 96-Byte-PQ-Konfiguration misst daher die Wirkung sowohl der Residuum-Kodierung als auch eines größeren Code-Budgets. Es handelt sich nicht um einen Vergleich bei gleichem Komprimierungsverhältnis.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Abbildung 2. SQ quantisiert einzelne Dimensionen, PQ kodiert Gruppen von Dimensionen und PRQ fügt Stufen hinzu, um Residuumfehler zu kodieren. Die theoretischen Codelängen schließen Graph-, Codebuch-, Metadaten- und Verfeinerungsaufwand aus.</p>
<p>Die in diesem Benchmark verwendeten Darstellungen hatten die folgenden theoretischen Nutzlastgrößen:</p>
<table>
<thead>
<tr><th><strong>Index</strong></th><th><strong>Getestete Darstellung</strong></th><th><strong>Bytes pro Vektor</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3.072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Für PQ beträgt die Codelänge m × nbits / 8 Bytes; PRQ multipliziert dieses Budget mit nrq. Diese Nutzlastgrößen schließen den HNSW-Graphen, Codebücher, Metadaten und optionale Verfeinerungsdaten aus. Tatsächliche Indexdateien und Runtime-Speicher sind größer.</p>
<p>Die Vektordarstellung kann auch den Graphen selbst beeinflussen. Quantisierungsfehler können die Nachbarauswahl während der Konstruktion und die Kandidatenreihenfolge während der Suche verändern. Daher garantieren dieselben Graphparameter keine identischen Verbindungen über Indextypen hinweg.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Wo Verfeinerung in die Wahl hineinspielt<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quantisierung beeinflusst die Distanzen, die zum Finden und Rangordnen von Kandidaten verwendet werden. <strong>Verfeinerung (Refinement)</strong> gibt einem quantisierten Index eine weitere Darstellung für den finalen Rangordnungsschritt: Der Basisindex ruft Kandidaten ab, Milvus berechnet deren Distanzen mit refine_type neu, und die Suche gibt nach der Neubewertung die besten TopK-Ergebnisse zurück.</p>
<p>Diese Unterscheidung ist bei der Indexauswahl wichtig. Eine Basiskodierung kann klein genug für Ihr Speicherbudget sein, doch die für die Verfeinerung beibehaltene Darstellung kann die vollständige Konfiguration erheblich vergrößern.</p>
<table>
<thead>
<tr><th><strong>Parameter</strong></th><th><strong>Festgelegt während</strong></th><th><strong>Zweck</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Indexkonstruktion</td><td>Verfeinerung aktivieren und Verfeinerungsdaten beibehalten.</td></tr>
<tr><td>refine_type</td><td>Indexkonstruktion</td><td>Die Darstellung für die Neubewertung auswählen.</td></tr>
<tr><td>ef</td><td>Suche</td><td>Die Breite der Graphsuche steuern.</td></tr>
<tr><td>refine_k</td><td>Suche</td><td>Eine Kandidatenanzahl von TopK multipliziert mit refine_k für die Verfeinerung anfordern.</td></tr>
</tbody>
</table>
<p>Für HNSW_SQ muss die Verfeinerungsdarstellung präziser sein als das Basis-sq_type. Zum Beispiel kann SQ6 SQ8- oder FP32-Verfeinerung verwenden; SQ8 kann BF16, FP16 oder FP32 verwenden. FP32 bietet eine Neubewertung mit voller Präzision, während SQ8-Verfeinerung weiterhin Darstellungsfehler einführt.</p>
<p>refine_k setzt die Kandidatenanzahl relativ zu TopK. Mit TopK=100 und refine_k=4 wird die Basissuche um bis zu 400 Kandidaten gebeten, die neu bewertet werden, um 100 Ergebnisse zurückzugeben. Ein größerer Kandidatensatz gibt der Verfeinerung mehr Gelegenheiten, wahre Nachbarn zurückzugewinnen, die unter den ersten 100 initialen Ergebnissen rangierten. Es erhöht auch die Kosten für Abruf, Distanzberechnung und Speicherzugriff. Ein Nachbar, der nicht im Kandidatensatz enthalten ist, bleibt für den Reranker unverfügbar.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Abbildung 3. Konzeptioneller Ablauf für quantisierten HNSW-Abruf und Verfeinerung mit höherer Präzision. Die Basissuche fordert TopK multipliziert mit refine_k Kandidaten an, bewertet sie mit refine_type neu und gibt TopK-Ergebnisse zurück.</p>
<p>ef und refine_k betreffen verschiedene Teile dieses Prozesses. Eine Erhöhung von ef erweitert die Graphsuche; eine Erhöhung von refine_k fordert mehr Kandidaten vom Basisindex zur Neubewertung an. Ihre Wirkungen sollten gemeinsam gemessen werden, einschließlich der Kosten für das Auffinden des erweiterten Kandidatensatzes.</p>
<p>Die beibehaltene Verfeinerungsdarstellung erhöht die Indexspeicher- und Runtime-Speicherkosten. FP32-Verfeinerung erfordert Zugriff auf Vektoren mit voller Präzision, wobei deren physische Speicherresidenz von Memory Mapping, Page Cache, Ladeverhalten und Zugriffsmustern abhängt.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">Was wir benchmarkt haben<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben denselben Datensatz und dieselben Graphkonstruktionsparameter verwendet, um ausgewählte Konfigurationen über alle vier Indextypen hinweg zu vergleichen. Die Tests untersuchten sowohl die Basisindizes als auch die Kosten der Recall-Wiederherstellung durch Verfeinerung.</p>
<table>
<thead>
<tr><th><strong>Element</strong></th><th><strong>Konfiguration</strong></th></tr>
</thead>
<tbody>
<tr><td>Server und Client</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; Client und Server auf derselben Maschine</td></tr>
<tr><td>Hardware</td><td>KVM-Virtual Machine; Intel Xeon Gold 6226R @ 2,90 GHz; 16 vCPUs; 64 GB RAM; eine NUMA-Domäne; AVX2- und AVX-512-Unterstützung</td></tr>
<tr><td>System und Speicher</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; QEMU-Virtual-Block-Device; ext4; Docker 26.1.3; keine zusätzlichen CPU-, Speicher- oder Cpuset-Begrenzungen</td></tr>
<tr><td>Datensatz</td><td>VectorDBBench Cohere 1M; 1 Million gespeicherte Vektoren; 1.000 Abfragevektoren; 768 Dimensionen</td></tr>
<tr><td>Abruf</td><td>COSINE; TopK=100; ef=128/256/512; refine_k=1/2/4/8, wenn Verfeinerung aktiviert war</td></tr>
<tr><td>Indexkonfigurationen</td><td>M=16, efConstruction=200; SQ8, SQ6 und SQ4U; PQ: m=96, nbits=8; PRQ: dieselben Parameter plus nrq=2</td></tr>
</tbody>
</table>
<p>M steuert die Graphkonnektivität, und efConstruction steuert die Kandidatenbreite während der Konstruktion. Wir haben sie auf 16 und 200 festgelegt, statt den Graphen für jede Darstellung separat zu optimieren.</p>
<p>Wir haben <strong>Recall@100</strong> für jede Abfrage als den Anteil der zurückgegebenen Vektor-IDs berechnet, die auch in den COSINE-Ground-Truth-Top-100 enthalten sind, und die Ergebnisse dann über 1.000 Abfragen gemittelt. <strong>Serielle Latenz</strong> stammt aus der sequenziellen Ausführung dieser Abfragen. <strong>Peak-QPS</strong> ist der höchste Durchsatz, der im parallelen Lasttest beobachtet wurde; das zugehörige P95 stammt aus demselben parallelen Test, getrennt vom seriellen P95.</p>
<p>Wichtige Konfigurationen wurden mit Parallelitätsstufen von 8, 16 und 32 getestet und dreimal ausgeführt, wobei der Hauptvergleich im Allgemeinen den Median von QPS und Latenz angibt. Parametersweeps verwendeten Parallelitätsstufen von 8 und 16 und waren separate Messreihen. Werte für dieselbe Konfiguration können daher zwischen dem Hauptvergleich und den Sweeps variieren.</p>
<p>Die Ressourcenmessungen verwenden diese Definitionen:</p>
<ul>
<li><p><strong>Speicher</strong> ist der Container-Speicherzuwachs vor und nach dem Laden der Collection, gemessen mit docker stats --no-stream. Er umfasst Effekte wie Allokationsverhalten, Segmentmetadaten, Page Cache und Memory Mapping; es handelt sich nicht um den strikten Milvus-Prozess-RSS.</p></li>
<li><p><strong>Index-Artefakte</strong> schätzen die zusätzlichen Indexdateien, die während der Konstruktion erzeugt werden, abzüglich des übrigen Festplattenverbrauchs der Instanz.</p></li>
<li><p><strong>Erstellungszeit</strong> läuft von create_index bis zum Abschluss der Konstruktion, ohne Datenerfassung.</p></li>
</ul>
<p>Der Client und Milvus teilten sich eine VM und konkurrierten um CPU-Ressourcen. Die Ergebnisse schließen Netzlatenz zwischen Hosts aus. Diese Messungen vergleichen Konfigurationen innerhalb dieser Umgebung und sollten nicht direkt zur Dimensionierung einer anderen Bereitstellung verwendet werden.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">Was der Indexvergleich zeigt<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der Hauptvergleich verwendete ein konfiguriertes ef=256. Verfeinerte Konfigurationen verwendeten FP32 und refine_k=4. Die Verwendung desselben konfigurierten ef bedeutet nicht, dass die Abfrage gleich funktioniert: Die Verfeinerung verlangt von der Basissuche einen größeren Kandidatensatz und berechnet dann die Distanzen neu.</p>
<p>In den Tabellen kennzeichnet <strong>+ FP32</strong> oder <strong>+ SQ8</strong> die Verfeinerungspräzision. Ein quantisierter Indexname allein bedeutet, dass die Verfeinerung deaktiviert ist.</p>
<table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>Recall@100</strong></th><th><strong>Spitzen-QPS</strong></th><th><strong>Nebenläufigkeit</strong></th><th><strong>Serielles P95</strong><br><strong>(ms)</strong></th><th><strong>P95 bei Spitze</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0,9807</td><td>614,8</td><td>32</td><td>8,3</td><td>96,7</td></tr>
<tr><td>SQ8</td><td>0,9761</td><td>793,1</td><td>16</td><td>7,4</td><td>76,8</td></tr>
<tr><td>SQ8 + FP32</td><td>0,9881</td><td>653,6</td><td>32</td><td>9,3</td><td>89,7</td></tr>
<tr><td>SQ4U</td><td>0,8861</td><td>1.042,9</td><td>16</td><td>4,9</td><td>26,1</td></tr>
<tr><td>PQ</td><td>0,6083</td><td>1.001,4</td><td>16</td><td>6,1</td><td>26,5</td></tr>
<tr><td>PQ + FP32</td><td>0,9667</td><td>748,2</td><td>32</td><td>8,4</td><td>80,5</td></tr>
<tr><td>PRQ</td><td>0,7869</td><td>570,4</td><td>16</td><td>11,7</td><td>39,7</td></tr>
<tr><td>PRQ + FP32</td><td>0,9869</td><td>420,4</td><td>32</td><td>16,2</td><td>109,5</td></tr>
</tbody>
</table>
<p>Tabelle 1. Recall und Abfrageleistung bei konfiguriertem ef=256. Jeder Spitzen-QPS-Wert hat seine eigene Nebenläufigkeit und die entsprechende P95-Latenz.</p>
<table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>Speicher</strong><br><strong>(MB)</strong></th><th><strong>Index-Artefakte</strong><br><strong>(MB)</strong></th><th><strong>Build-Zeit</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3.217</td><td>3.071</td><td>284,7</td></tr>
<tr><td>SQ8</td><td>1.006</td><td>874</td><td>161,5</td></tr>
<tr><td>SQ8 + FP32</td><td>3.975</td><td>3.804</td><td>193,7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170,7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363,3</td></tr>
<tr><td>PQ + FP32</td><td>3.422</td><td>3.166</td><td>393,9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5.378,4</td></tr>
<tr><td>PRQ + FP32</td><td>3.508</td><td>3.266</td><td>5.337,1</td></tr>
</tbody>
</table>
<p>Tabelle 2. Ressourcenmessungen für dieselben Konfigurationen. Speicher und Index-Artefakte sind Zuwächse, die wie oben definiert gemessen werden.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 war eine starke erste Komprimierungsoption</h3><p>SQ8 ohne Verfeinerung hielt den Recall nahe an der FP32-Referenz: 0,9761 gegenüber 0,9807, ein Unterschied von <strong>0,46 Prozentpunkten</strong>. Der Spitzendurchsatz lag bei 793,1 QPS gegenüber 614,8 QPS, also etwa 1,29-mal so hoch, obwohl die Spitzenwerte bei unterschiedlichen Nebenläufigkeitsgraden auftraten.</p>
<p>Die Speicherzunahme nach dem Laden sank von 3.217 MB auf 1.006 MB, <strong>31,3 % der FP32-Referenz</strong>, also eine Reduzierung um etwa 68,7 %. Die Index-Artefakte sanken von 3.071 MB auf 874 MB, und die Build-Zeit sank von 284,7 Sekunden auf 161,5 Sekunden. Für eine Arbeitslast, die den Recall-Unterschied akzeptieren kann, ist SQ8 eine sinnvolle erste Konfiguration zur Evaluierung.</p>
<p>Niedrigere SQ-Bitbreiten verschoben das Gleichgewicht weiter:</p>
<table>
<thead>
<tr><th><strong>SQ-Typ</strong></th><th><strong>Recall@100</strong></th><th><strong>Spitzen-QPS</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Speicher</strong><br><strong>(MB)</strong></th><th><strong>Artefakte</strong><br><strong>(MB)</strong></th><th><strong>Build</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0,9761</td><td>793,1</td><td>7,4 / 12,7</td><td>1.006</td><td>874</td><td>161,5</td></tr>
<tr><td>SQ6</td><td>0,9563</td><td>794,9</td><td>7,9 / 15,6</td><td>828</td><td>691</td><td>182,1</td></tr>
<tr><td>SQ4U</td><td>0,8861</td><td>1.042,9</td><td>4,9 / 6,1</td><td>608</td><td>508</td><td>170,7</td></tr>
</tbody>
</table>
<p>Tabelle 3. SQ-Konfigurationen ohne Verfeinerung bei ef=256. Die Latenz ist seriell; Speicher- und Artefaktgrößen sind in MB angegeben.</p>
<p>SQ6 sparte gegenüber SQ8 weitere 178 MB Speicher, während der Recall um etwa 2,0 Prozentpunkte sank und der Spitzendurchsatz nahezu unverändert blieb. SQ4U lieferte einen höheren Durchsatz und einen geringeren Speicherverbrauch, mit einem Recall von 0,8861. Die Konfigurationen mit niedrigerer Bitbreite bieten zusätzliche Komprimierung, benötigen jedoch eine Qualitätsanforderung, die diesen Verlust rechtfertigt, oder einen Weg, ihn auszugleichen.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ und PRQ gingen für kleinere Codes unterschiedliche Kompromisse ein</h3><p>Ohne Verfeinerung hatte die getestete PQ-Konfiguration mit 446 MB den geringsten Speicherzuwachs bei einem Recall@100 von 0,6083. PRQs größeres Code-Budget verbesserte den Recall auf 0,7869 und benötigte 516 MB. Beide waren in diesem Aufbau deutlich kleiner als SQ8, mit einem viel niedrigeren Recall bei dem getesteten TopK.</p>
<p>Auch die Build-Kosten trennten sie weiter. PQ benötigte 363,3 Sekunden für den Aufbau; PRQ benötigte 5.378,4 Sekunden, also etwa 89,6 Minuten. Die zusätzlichen Stufen von PRQ gewannen einige Informationen zurück, waren aber in diesem Test teuer zu konstruieren. Diese Kosten sind relevant, wenn ein Index häufig neu aufgebaut werden muss oder in ein kurzes Bereitstellungsfenster passen muss.</p>
<p>Die Ergebnisse beschreiben diese speziellen Code-Budgets. Sie legen weder eine feste Recall-Obergrenze für PQ noch eine inhärente Build-Zeit für PRQ fest. Eine Änderung von m, nbits oder nrq kann den Vergleich verändern.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">FP32-Verfeinerung veränderte den Ressourcenvergleich</h3><p>Mit refine_k=4 erreichte SQ8 mit FP32-Verfeinerung einen Recall@100 von 0,9881, der Speicherzuwachs stieg jedoch auf 3.975 MB und lag damit über der FP32-HNSW-Referenz von 3.217 MB. PQ erreichte 0,9667 bei 3.422 MB, und PRQ erreichte 0,9869 bei 3.508 MB.</p>
<p>PRQ behielt auch seine lange Build-Zeit und höhere Abfragelatenz. Mit Verfeinerung lieferte es an diesem Betriebspunkt 420,4 Spitzen-QPS und eine P95-Latenz von 109,5 ms. Die Verfeinerung ermöglichte einen höheren Recall, aber ein Vergleich nur der Basiscodes würde die Kosten der resultierenden Konfiguration erheblich untertreiben.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Welche Anpassungen den Recall wiederherstellten<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der Basisvergleich zeigt die Kompromisse bei einem Satz von Suchparametern. Die folgenden Durchläufe testen, was geändert werden sollte, wenn eine Konfiguration den erforderlichen Recall verfehlt.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">Die Verbreiterung der Graphsuche half SQ8 mehr als die getestete PQ-Kodierung</h3><table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0,9599</td><td>0,9812</td><td>0,9903</td></tr>
<tr><td>SQ8</td><td>0,9567</td><td>0,9762</td><td>0,9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0,9874</td><td>0,9874</td><td>0,9903</td></tr>
<tr><td>SQ4U</td><td>0,8755</td><td>0,8861</td><td>0,8911</td></tr>
<tr><td>PQ</td><td>0,6068</td><td>0,6083</td><td>0,6088</td></tr>
<tr><td>PQ + FP32</td><td>0,9668</td><td>0,9668</td><td>0,9697</td></tr>
<tr><td>PRQ</td><td>0,7816</td><td>0,7869</td><td>0,7896</td></tr>
<tr><td>PRQ + FP32</td><td>0,9873</td><td>0,9873</td><td>0,9899</td></tr>
</tbody>
</table>
<p>Tabelle 4. Recall@100 bei steigendem konfigurierten ef. Verfeinerte Konfigurationen verwenden FP32 und refine_k=4.</p>
<p>Verfeinerte Konfigurationen forderten an jedem Punkt dieses Durchlaufs 400 Kandidaten zum erneuten Ranking an. Der konfigurierte ef-Wert allein beschreibt nicht die vollständigen Kosten für Abruf und erneutes Ranking.</p>
<p>FP32 HNSW und SQ8 ohne Verfeinerung gewannen mit steigendem ef weiter an Recall. <strong>SQ8 erreichte bei ef=512 ohne Verfeinerung 0,9844</strong>, sodass eine breitere Suche eine Option ist, um in dieser Arbeitslast einen Recall von über 0,98 zu erzielen.</p>
<p>Die getestete PQ-Konfiguration verbesserte sich nur von 0,6068 auf 0,6088, während PRQ von 0,7816 auf 0,7896 stieg. Bei diesen unverfeinerten Konfigurationen brachte eine breitere Suche über diesen Bereich nur wenig zusätzlichen Recall. Dieses Plateau ist ein Grund, ein anderes Kodierungsbudget oder eine Verfeinerung zu evaluieren. Es isoliert nicht eine einzelne Ursache für den gesamten Recall-Verlust.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Abbildung 4. Spitzen-QPS gegenüber dem konfigurierten ef aus dem separaten Parameter-Durchlauf. Verfeinerte Konfigurationen verwenden FP32 und refine_k=4.</p>
<p>Eine breitere Suche reduzierte im Allgemeinen den Durchsatz. Eine Erhöhung von ef ist sinnvoll, wenn der daraus resultierende Recall-Gewinn seine Latenz- und Durchsatzkosten wert ist.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Mehr Verfeinerungskandidaten verbesserten den Recall und reduzierten den Durchsatz</h3><p>Mit aktivierter FP32-Verfeinerung und konfiguriertem ef=256 ergab eine Erhöhung von refine_k die folgenden Recall-Ergebnisse:</p>
<table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0,9807</td><td>0,9807</td><td>0,9881</td><td>0,9940</td></tr>
<tr><td>PQ + FP32</td><td>0,8629</td><td>0,9322</td><td>0,9667</td><td>0,9848</td></tr>
<tr><td>PRQ + FP32</td><td>0,9704</td><td>0,9779</td><td>0,9869</td><td>0,9931</td></tr>
</tbody>
</table>
<p>Tabelle 5. Recall@100 bei verschiedenen refine_k-Werten mit FP32-Verfeinerung.</p>
<p>PQ zeigte den größten Zuwachs und stieg von 0,8629 bei refine_k=1 auf 0,9848 bei 8. Die Übergabe von mehr Kandidaten an die FP32-Verfeinerung verbesserte das Endergebnis für diese Kodierung erheblich.</p>
<p>PRQ verbesserte sich von 0,9704 auf 0,9931, während der Spitzen-QPS von 560,1 auf 270,9 fiel und das serielle P95 von 12,3 ms auf 24,5 ms stieg. SQ8 verzeichnete bei refine_k=1 und 2 jeweils 0,9807 und erreichte bei 8 dann 0,9940; der Spitzen-QPS fiel über den Durchlauf von 768,6 auf 443,0.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Abbildung 5. Spitzen-QPS gegenüber refine_k bei konfiguriertem ef=256 aus dem separaten Parameter-Durchlauf. Alle drei Konfigurationen verwenden FP32-Verfeinerung.</p>
<p>Die FP32-Verfeinerung verringerte auch die Recall-Lücke zwischen den SQ-Bitbreiten. Bei refine_k=4 bzw. 8 betrug der Recall@100:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0,9830 und 0,9899.</p></li>
<li><p><strong>SQ6:</strong> 0,9875 und 0,9936.</p></li>
<li><p><strong>SQ8:</strong> 0,9881 und 0,9940.</p></li>
</ul>
<p>Diese Konfigurationen erreichten einen ähnlichen Recall, aber die Beibehaltung von FP32-Daten blieb teuer. Der Speicherzuwachs von SQ4U stieg von 608 MB ohne Verfeinerung auf 3.564 MB mit FP32-Verfeinerung. Eine geringere Präzision im Basisindex bewahrte den gleichen Speichervorteil nicht, sobald die vollpräzisen Verfeinerungsdaten einbezogen wurden.</p>
<p>Der SQ-Parameter-Durchlauf zeigte auch, dass Basis-Kodierungen mit niedrigerer Bitbreite mit FP32-Verfeinerung einen Durchsatzvorteil behalten konnten. Bei konfiguriertem ef=256 und refine_k=8 wurden folgende Konfigurationen gemessen:</p>
<table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>Recall@100</strong></th><th><strong>Spitzen-QPS</strong></th><th><strong>Speicher (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0,9940</td><td>443,0</td><td>3.975</td></tr>
<tr><td>SQ6 + FP32</td><td>0,9936</td><td>460,9</td><td>3.764</td></tr>
<tr><td>SQ4U + FP32</td><td>0,9899</td><td>613,5</td><td>3.564</td></tr>
</tbody>
</table>
<p>Tabelle 6. SQ-Konfigurationen mit FP32-Verfeinerung bei konfiguriertem ef=256 und refine_k=8. Die QPS-Werte stammen aus dem SQ-Parameter-Durchlauf; der Speicher ist der Container-Zuwachs nach dem Laden.</p>
<p>SQ4U behielt einen Durchsatzvorteil, aber sein Recall von 0,9899 erfüllte nicht das strenge Minimum von 0,99. Dies sind nahe beieinanderliegende Recall-Punkte, kein Vergleich bei gleichem Recall. SQ mit niedrigerer Bitbreite bleibt eine Evaluierung wert, wenn der Durchsatz entscheidend ist, selbst wenn die FP32-Verfeinerung einen Großteil der Speicherersparnis aufzehrt.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">Die Verfeinerungspräzision bot eine weitere Möglichkeit, Kosten zu kontrollieren</h3><p>FP32 ist eine Wahl für die Verfeinerungsdarstellung. Bei ef=256 und refine_k=4 haben wir auch die SQ8-Verfeinerung für SQ6 und SQ4U getestet:</p>
<table>
<thead>
<tr><th><strong>Basis + Verfeinerung</strong></th><th><strong>Recall@100</strong></th><th><strong>Spitzen-QPS</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Speicher</strong><br><strong>(MB)</strong></th><th><strong>Artefakte</strong><br><strong>(MB)</strong></th><th><strong>Build</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0,9875</td><td>656,2</td><td>9,1</td><td>3.764</td><td>3.621</td><td>216,2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0,9818</td><td>661,9</td><td>9,6</td><td>1.555</td><td>1.423</td><td>192,5</td></tr>
<tr><td>SQ4U + FP32</td><td>0,9830</td><td>810,3</td><td>7,5</td><td>3.564</td><td>3.438</td><td>204,3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0,9779</td><td>839,2</td><td>7,3</td><td>1.381</td><td>1.240</td><td>176,3</td></tr>
</tbody>
</table>
<p>Tabelle 7. Vergleich der Verfeinerungspräzision. P95 ist die serielle Latenz; Speicher- und Artefaktgrößen sind in MB angegeben.</p>
<p>Bei SQ6 reduzierte der Wechsel der Verfeinerung von FP32 auf SQ8 den Speicherzuwachs von 3.764 MB auf <strong>1.555 MB</strong>, während der Recall von 0,9875 auf <strong>0,9818</strong> fiel, ein Unterschied von 0,57 Prozentpunkten. Der Spitzen-QPS war bei diesen Messungen ähnlich. Diese Konfiguration erfüllte eine Recall-Schwelle von 0,98 und behielt dabei einen erheblichen Teil der Speicherersparnis.</p>
<p>SQ4U mit SQ8-Verfeinerung benötigte 1.381 MB und erreichte einen Recall von 0,9779. Es kann nützlich sein, wenn dieser Recall ausreicht, erfüllte jedoch bei diesen Einstellungen nicht die strenge Schwelle von 0,98. Wählen Sie die Verfeinerungspräzision und die Anzahl der Kandidaten gemeinsam; die Darstellung mit der höchsten Präzision kann das übertreffen, was die Anwendung benötigt und sich leisten kann.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">Was diese Experimente nicht belegen</h3><p>Der Benchmark umfasst die 768-dimensionalen Vektoren von Cohere 1M, COSINE und TopK=100. Wir haben weder M, efConstruction, m, nbits oder nrq variiert noch BF16- und FP16-Kodierungen getestet. Die VM stellte ein virtuelles QEMU-Blockgerät bereit, sodass der physische Speichertyp und I/O-Konflikte auf Host-Ebene nicht beobachtbar waren.</p><p>Die Experimente schlossen außerdem Skalarfilter, Hybrid-Retrieval, laufende Einfügungen und Löschungen, Kompaktierung, Cluster-Bereitstellungen und Konkurrenz zwischen Mandanten aus. Unterschiedliche Vektorverteilungen, Dimensionen, Metriken, TopK-Werte und Hardware können die Ergebnisse verändern. Die Messungen grenzen die zu testenden Konfigurationen ein; sie bestimmen keinen universell besten Index.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Einen Index an Ihre Arbeitslast anpassen<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die erste Entscheidung ist die mindestens akzeptable Ergebnisqualität bei dem TopK, das Ihre Anwendung tatsächlich verwendet. Danach vergleichen Sie die vollständigen Konfigurationen anhand von Durchsatz, Latenz bei gleichzeitigen Anfragen, Speicher, Index-Speicherplatz und den Anforderungen an das Build-Zeitfenster.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Für eine Vollpräzisions-Referenz beginnen Sie mit HNSW<button data-href="#For-a-full-precision-reference-start-with-HNSW" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Verwenden Sie FP32-HNSW, um Recall und Latenz vor der Quantisierung zu ermitteln, indem Sie ef bei festem M und efConstruction variieren. Dies liefert Ihnen eine Referenz für die Entscheidung, ob eine quantisierte Konfiguration genügend Ressourcen einspart, um ihren Recall-Verlust oder zusätzlichen Verfeinerungsaufwand zu rechtfertigen.</p>
<p>Wenn der Speicher es zulässt und die Recall-Anforderung anspruchsvoll ist, behalten Sie diese Referenz im abschließenden Vergleich. Eine verfeinerte quantisierte Konfiguration, die einen FP32-Recall-Wert übertrifft, leistet möglicherweise mehr Kandidaten-Retrieval- und Reranking-Arbeit; vergleichen Sie auch die daraus resultierende Leistung des Dienstes.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Für ausgewogenen Recall und Ressourcennutzung bewerten Sie zuerst SQ8<button data-href="#For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>SQ8 ohne Verfeinerung ist auf Basis dieses Benchmarks ein nützlicher erster Kompressionskandidat. Wenn es den erforderlichen Recall erreicht, können seine Speicher- und Build-Zeiteinsparungen die Übernahme der Konfiguration unkompliziert machen. Wenn der Recall nicht ausreicht, vergleichen Sie eine breitere Suche mit Verfeinerung, bevor Sie eine komplexere Kodierung wählen.</p>
<p>Die folgenden gemessenen Konfigurationen liegen bei ef=256 nahe 0.98 Recall@100. Sie umfassen unterschiedliche Recall-Niveaus und Messreihen, sodass dies ein Vergleich um ein Ziel herum ist, kein Benchmark mit gleichem Recall.</p>
<table>
<thead>
<tr><th><strong>Konfiguration</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>Spitzen-QPS</strong></th><th><strong>Speicher</strong><br><strong>(MB)</strong></th><th><strong>Artefakte</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>Tabelle 8. Gemessene Konfigurationen um 0.98 Recall@100 bei ef=256. Speicher- und Artefaktgrößen sind in MB angegeben; QPS-Werte stammen aus den entsprechenden Messreihen.</p>
<p>Wenn 0.9761 ausreicht, bot SQ8 ohne Verfeinerung erhebliche Einsparungen und einen höheren Spitzendurchsatz als die FP32-Referenz. Für ein strenges Minimum von 0.98 erfüllen diese Zeile und PRQ bei refine_k=2 die Anforderung nicht. SQ6 mit SQ8-Verfeinerung ist ein weiterer Kandidat: Es erreichte 0.9818 und benötigte dabei deutlich weniger Speicher als die Konfigurationen, die FP32-Verfeinerungsdaten beibehalten.</p>
<p>Beziehen Sie auch SQ8 ohne Verfeinerung bei ef=512 ein, das im früheren Durchlauf 0.9844 erreichte. Das in der Tabelle verwendete feste ef=256 bedeutet nicht, dass eine Verfeinerung notwendig ist, um 0.98 zu überschreiten. Vergleichen Sie breitere Suche und Verfeinerung beim erforderlichen Recall und der Latenz bei gleichzeitigen Anfragen.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Für strengere Speichergrenzen testen Sie die Kosten stärkerer Kompression<button data-href="#For-tighter-memory-limits-test-the-cost-of-more-compression" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>SQ6, SQ4U, PQ und PRQ bieten weitere Optionen zur Reduzierung der Basisrepräsentation. Wählen Sie Kandidaten anhand des Recalls, den Sie akzeptieren können, und messen Sie dann, ob eine breitere Suche oder Verfeinerung erforderlich ist. Beziehen Sie die zurückbehaltenen Verfeinerungsdaten in das Budget für Arbeitsspeicher und Speicherplatz ein.</p>
<p>Testen Sie für eine Retrieval-Phase, die einen nachgelagerten Reranker speist, die Kandidatenabdeckung bei der Shortlist-Größe, die tatsächlich an dieses Modell übergeben wird, und bewerten Sie die gesamte Pipeline. Diese Recall@100-Ergebnisse belegen nicht, wie gut eine viel größere Shortlist funktionieren wird. Ein nachgelagertes Modell kann abgerufene Kandidaten neu ordnen, aber keinen relevanten Eintrag wiederherstellen, der vom Retrieval ausgelassen wurde.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Bei häufigen Neuaufbauten beziehen Sie die Erstellungskosten in die Entscheidung ein<button data-href="#For-frequent-rebuilds-include-construction-cost-in-the-decision" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Wenn Indizes häufig neu aufgebaut werden, kann der Offline-Aufwand einer Konfiguration diese ausschließen, selbst wenn die Abfrageleistung akzeptabel ist. Der Aufbau der getesteten PRQ-Konfiguration dauerte ohne Verfeinerung etwa 89.6 Minuten, verglichen mit Sekunden bis wenigen Minuten für die SQ- und PQ-Konfigurationen in dieser Umgebung. Beziehen Sie SQ- und alternative PQ-Budgets in den Vergleich ein und verifizieren Sie, dass jede PRQ-Konfiguration in das tatsächliche Build-Zeitfenster passt.</p>
<p>Sobald Sie eine Shortlist haben, stimmen Sie ef, refine_type und refine_k auf den erforderlichen Recall ab. Testen Sie für PQ und PRQ auch die Kodierungsparameter, anstatt die Werte dieses Benchmarks als Standardwerte zu behandeln. Erfassen Sie QPS zusammen mit der zugehörigen Nebenläufigkeit und den entsprechenden P95/P99-Werten, und prüfen Sie dann Speicher, Index-Artefakte und Build-Zeit in der Zielumgebung.</p>
<p>Die HNSW-Varianten bieten Ihnen verschiedene Möglichkeiten, Vektorpräzision und Suchkosten auszugleichen. Wählen Sie die Konfiguration, deren vollständiger Retrieval-Pfad die Qualitäts- und Ressourcenanforderungen der Arbeitslast erfüllt, und nutzen Sie diese Ergebnisse, um die Experimente auszuwählen, die sich zuerst lohnen.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Experimentcode und Referenzdokumentation<button data-href="#Experiment-code-and-reference-documentation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><p>Experiment-Skripte und Ergebnisse: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
