---
id: hyperbolic-search-on-zilliz-cloud.md
title: Hyperbolische Suche auf Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  Mit einem Vorzeichenwechsel bei der Abfrage und Zentrierung bei der Aufnahme
  durchsucht Zilliz Cloud hyperbolische Einbettungen mit einem Recall@10 von
  etwa 0,98 in rund 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Dies ist Teil 3 einer vierteiligen Serie über hyperbolische Embeddings in der Vektorsuche: wie
man sie in Milvus und Zilliz Cloud mit einfachem Innenprodukt durchsucht und wann sie sich
lohnen. Dieser Beitrag misst Recall, Kapazität und Latenz auf Zilliz Cloud.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Teil 1</a> erklärt,
warum das einfache Innenprodukt funktioniert,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a> führt es auf Milvus aus, und
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Teil 4</a> vergleicht ein
hyperbolisches Modell mit CLIP.</em></p>
<p>Eine kurze Zusammenfassung aus
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Teil 1</a>. Jedes
hyperbolische Embedding besteht aus 513 Zahlen auf einer schalenförmigen Oberfläche, dem <em>Lorentz-Hyperboloid</em>.
Die erste Zahl ist die <strong>Höhe</strong> des Punkts auf der Schale,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> die mit seinem
<em>Radius</em> ansteigt, also dem Abstand vom Zentrum:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="Die Kurve ist die Schale von der Seite gesehen: Bewege dich in beliebiger Richtung vom Zentrum weg (horizontale Achse) und die Höhe, die erste Zahl, steigt (vertikale Achse). Die vertikale Achse beginnt bei 3,1, was die Kurve übertreibt; jeder Punkt ist mindestens 3,16 hoch, weshalb alle rohen Höhen um 3,2 liegen." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>Die Kurve ist die Schale von der Seite gesehen: Bewege dich in beliebiger Richtung vom Zentrum weg (horizontale Achse) und die Höhe, die erste Zahl, steigt (vertikale Achse). Die vertikale Achse beginnt bei 3,1, was die Kurve übertreibt; jeder Punkt ist mindestens 3,16 hoch, weshalb alle rohen Höhen um 3,2 liegen.</span>
  </span>
</p>
<p>Hyperbolische Suche läuft dann auf jeder Datenbank, die eine einfache, nicht normalisierte
Innenproduktsuche anbietet. Wenn du das Vorzeichen der Höhe der Abfrage umdrehst, sind die Top-Ergebnisse
der Datenbank genau die hyperbolischen Top-Ergebnisse. Wenn du von jedem gespeicherten Dokument die
durchschnittliche Höhe des Korpus subtrahierst (<em>Zentrierung</em>), lassen sich die Vektoren gut
indizieren, ohne Reranking. Auf selbst gehostetem Milvus erreichte HNSW damit einen recall@10 von 0,996
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a>).</p>
<p>Dieser Beitrag fragt, was dieselben Vektoren auf einem verwalteten Dienst bewirken: etwa 1,28 Millionen
ImageNet-Bilder, eingebettet als 513-dimensionale Vektoren von Hyper3-CLIP V1
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). Wie viel
Recall, wie viel Kapazität und wie schnell?</p>
<p>Kurz gesagt: Mit Zentrierung erreicht eine einzelne Suche einen recall@10 von etwa 0,98 in etwa 4 ms; eine
Shortlist mit anschließendem Reranking erreicht 0,999 bei etwas höherer Latenz; und ein 1-CU-Cluster fasst
mindestens 2,8 Millionen dieser Vektoren.</p>
<h2 id="A-managed-index" class="common-anchor-header">Ein verwalteter Index<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In Zilliz Cloud wählst du keinen Indextyp und stimmst weder HNSWs <code translate="no">ef</code> noch IVFs <code translate="no">nprobe</code> ab. Der
Dienst wählt und verwaltet den Index für dich (<em>AUTOINDEX</em>) und stellt eine einzelne Suchstufe
<code translate="no">level</code> von 1 bis 10 bereit: Höhere Stufen suchen gründlicher, für besseren Recall auf Kosten von etwas
Latenz. Du wählst außerdem eine Build-Stufe, wenn der Index erstellt wird, die Speicherkapazität gegen
Präzision abwägt
(<a href="https://docs.zilliz.com/docs/tune-index-build-level">Build-Stufe des Index einstellen</a>).</p>
<p>Wir verwendeten den präzisionsorientierten Build (<code translate="no">build_level=2</code>) auf einem <a href="https://docs.zilliz.com/docs/cu-types-explained">Leistungsoptimierten</a> Dedicated-
Cluster in <code translate="no">aws-eu-west-1</code>. Mit Strategie A aus <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a>
(ein 513-dimensionaler Vektor pro Bild, per Innenprodukt durchsucht) luden wir die rohen und zentrierten
Vektoren nebeneinander und fragten jede nach ihren Top 10 bei <code translate="no">level=10</code>. Wir fragten außerdem nach
größeren <em>Shortlists</em> und prüften, wie viele der wahren Top 10 jede Shortlist enthielt, da eine Shortlist
die Grundlage für einen Reranking-Schritt ist. Jedes ± ist ein 95%-Konfidenzintervall.</p>
<table>
<thead>
<tr><th></th><th>roh</th><th>zentriert</th><th>Zuwachs</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0,853 ± 0,010</td><td>0,982 ± 0,003</td><td><strong>+0,130</strong></td></tr>
<tr><td>wahre Top 10 in einer 50-Ergebnis-Shortlist gefunden</td><td>0,881 ± 0,009</td><td>0,991 ± 0,003</td><td>+0,110</td></tr>
<tr><td>… in einer 200-Ergebnis-Shortlist</td><td>0,923 ± 0,007</td><td>0,996 ± 0,002</td><td>+0,072</td></tr>
<tr><td>… in einer 1.000-Ergebnis-Shortlist</td><td>0,980 ± 0,004</td><td>über 0,999</td><td>+0,020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Weiter rechts ist eine größere Shortlist (logarithmische Skala); höher bedeutet, dass mehr der wahren Top 10 darin enthalten sind. Zentriert (blau) startet fast ganz oben bei einer einfachen Suche mit 10 Ergebnissen; roh (orange) braucht eine 1.000-Ergebnis-Shortlist und ein Reranking, um nahe heranzukommen." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Weiter rechts ist eine größere Shortlist (logarithmische Skala); höher bedeutet, dass mehr der wahren Top 10 darin enthalten sind. Zentriert (blau) startet fast ganz oben bei einer einfachen Suche mit 10 Ergebnissen; roh (orange) braucht eine 1.000-Ergebnis-Shortlist und ein Reranking, um nahe heranzukommen.</span>
  </span>
</p>
<p>Zentrierung ist bei einem verwalteten Index genauso wichtig wie bei selbst gehostetem Milvus. Mit rohen
Vektoren verpasst der Dienst 0,147 der wahren Top 10; mit zentrierten nur 0,018. Das sind
<strong>88 % weniger Fehltreffer</strong>,
und zentrierte Vektoren erreichen in einer einzigen Anfrage einen recall@10 von 0,982. Zentriert
erreicht eine Suche mit 10 Ergebnissen bereits das, was rohe Vektoren erst mit einer 1.000-Ergebnis-Shortlist
schaffen.</p>
<p>Auch die Punktwerte, die der Dienst zurückgibt, sind präzise. Entfernt man den konstanten Offset aus der
Zentrierung, liegen sie typischerweise innerhalb von 0,000011 des exakten Lorentz-Scores, etwa zehnmal
kleiner als die typische Lücke zwischen dem 10. und 11. Ergebnis, sodass die Reihenfolge erhalten bleibt.</p>
<h2 id="Capacity" class="common-anchor-header">Kapazität<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben den präzisionsorientierten Build auf einem leistungsoptimierten Clustertyp gewählt, der
Datendichte gegen optimale Latenz und optimalen Recall eintauscht. Zilliz-Cloud-Cluster werden in <em>CUs</em>
(Compute Units, der Einheit für Clusterkapazität des Dienstes) bemessen. Auf einem frischen 1-CU-Cluster mit
Leistungsoptimierung, das nur die zentrierte Collection enthält, verbrauchten die 1,28 Millionen Embeddings
34,2 % der Clusterkapazität.</p>
<p>Wenn man die 80-%-<em>Schwelle</em> einhält (eine Sicherheitsmarge, die Spielraum für Wachstum und
Hintergrundarbeit lässt), ergibt das mindestens 2,8 Millionen Embeddings pro CU. Der
<a href="https://zilliz.com/pricing">Preisrechner</a> rechnet das in einen monatlichen Preis für deine
Region und Korpusgröße um.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="Eine CU dargestellt als Balken von 0 bis 100 %. Grau ist der Overhead des leeren Clusters, Dunkelblau unsere 1,28 Millionen Vektoren, und Hellblau der verbleibende Spielraum bis zur 80-%-Schwelle (orange Linie)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Eine CU dargestellt als Balken von 0 bis 100 %. Grau ist der Overhead des leeren Clusters, Dunkelblau unsere 1,28 Millionen Vektoren, und Hellblau der verbleibende Spielraum bis zur 80-%-Schwelle (orange Linie).</span>
  </span>
</p>
<p>Größere Datensätze profitieren von Optimierung bei Skalierung; betrachte dies also als konservative
Mindestkapazität. Zusätzliche Felder und Indizes verbrauchen ebenfalls etwas Kapazität. Daher empfehlen wir
immer, einen Proof-of-Concept-Cluster einzusetzen, um die tatsächliche Kapazität für deine Anforderungen zu
messen.</p>
<h2 id="Latency" class="common-anchor-header">Latenz<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir führten den Benchmark von einer c7i.large-EC2-Instanz (einer kleinen AWS-Virtual-Machine) in
<code translate="no">eu-west-1a</code> aus, derselben AWS-Region wie der Cluster. Das ist wichtiger als jede Abstimmung. Allein
das Öffnen einer Verbindung dauert in der Region 1,48 ms (Median), gegenüber 15,04 ms von einem Laptop im
Vereinigten Königreich: <strong>zehnmal länger, bevor überhaupt eine Suche läuft</strong>. Vom Laptop aus maßen alle
Konfigurationen 16 bis 17 ms und sahen gleich aus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Kürzer ist besser. Vom Laptop aus dauert allein das Öffnen einer Verbindung länger als jede von uns gemessene Suche, genug, um die Unterschiede zwischen den Konfigurationen zu verbergen. Deshalb haben wir in der Region gemessen." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Kürzer ist besser. Vom Laptop aus dauert allein das Öffnen einer Verbindung länger als jede von uns gemessene Suche, genug, um die Unterschiede zwischen den Konfigurationen zu verbergen. Deshalb haben wir in der Region gemessen.</span>
  </span>
</p>
<p>Wir verglichen die zentrierte Strategie A mit Strategie B aus
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a>, die die 512-dimensionale Richtung plus
die Höhe und den Radius als skalare Felder speichert, Kandidaten mit einer Kosinussuche abruft und sie
exakt neu bewertet. Kosinus allein findet nur 0,745 der wahren Top 10, weil er ignoriert, wie weit jedes
Element vom Zentrum entfernt ist; 200 Kandidaten enthalten jedoch über 0,999 davon, sodass das Reranking
fast die gesamte wahre Top 10 wiederherstellt.</p>
<p>Die folgenden Zahlen stammen aus der Region: 500 Prompts, Top 10, 3 Wiederholungen, wobei die ersten 50
Abfragen als Aufwärmphase verworfen wurden. Jede Collection verwendet den präzisionsorientierten Build, und
jede Konfiguration lief in derselben Sitzung. <em>p50</em> ist die mediane Latenz; <em>QPS</em> ist die Anzahl der
Abfragen pro Sekunde und <em>Spitzen-QPS</em> der höchste Durchsatz, den wir gemessen haben. Die Mediane bewegten
sich von Lauf zu Lauf. Deshalb führten wir jede Konfiguration viermal mit jeweils einer Abfrage aus: p50 ist
der Median dieser vier Läufe, Recall und Spitzen-QPS stammen aus dem ersten.</p>
<table>
<thead>
<tr><th>Konfiguration</th><th>recall@10</th><th>p50</th><th>Spitzen-QPS</th></tr>
</thead>
<tbody>
<tr><td>A zentriert, level=10</td><td>0,977</td><td>3,75 ms</td><td>1.698</td></tr>
<tr><td>A zentriert, level=5</td><td>0,888</td><td>3,26 ms</td><td>2.345</td></tr>
<tr><td>B, 200 Kandidaten, level=1</td><td>0,995</td><td>4,37 ms</td><td>1.314</td></tr>
<tr><td>B, 1.000 Kandidaten, level=1</td><td>0,999</td><td>6,61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>Die beiden Ansätze tauschen Recall gegen Geschwindigkeit. Zentriert erreicht A bei <code translate="no">level=10</code> einen recall@10
von 0,977 bei 3,75 ms, mit dem höchsten Durchsatz aller Konfigurationen über 0,9 Recall, und war am
stabilsten: Sein Median bewegte sich über die vier Läufe nur zwischen 3,67 und 3,80 ms. B findet mit 200
Kandidaten mehr, 0,995, bei 4,37 ms, aber weniger stabil: Sein Median lag zwischen 3,80 und 5,19 ms, und
sein Spitzendurchsatz liegt 23 % niedriger. Wenn man Bs Stufe auf 10 anhebt, erreicht es 0,999 für etwa
0,9 ms mehr im Median; 1.000 Kandidaten ergeben ebenfalls 0,999, für etwa 2,2 ms mehr. Das Reranking selbst
ist günstig: In der Region dauerte es 0,15 ms über 200 Kandidaten und 0,51 ms über 1.000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Reranking in Zilliz Cloud</h3><p>Das Reranking von Strategie B kann auch als Funktionskette in der Datenbank ausgeführt werden
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a> enthält den Code). Deine Anwendung sendet
dann eine einzige Anfrage und erhält die hyperbolischen Top 10 zurück, ohne eigenen Reranking-Code. Wir
haben Funktionsketten auf Milvus 3.0.1 getestet. Stelle also sicher, dass deine Zilliz-Bereitstellung 3.0.1
oder neuer ist.</p>
<p>Wir haben es in derselben Sitzung, auf derselben Collection, gegen B mit Reranking in der Anwendung
gemessen, beide bei <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>Konfiguration</th><th>recall@10</th><th>p50</th><th>Spitzen-QPS</th></tr>
</thead>
<tbody>
<tr><td>B, Reranking in der Anwendung, 200 Kandidaten</td><td>0,999</td><td>5,27 ms</td><td>1.211</td></tr>
<tr><td>B, Reranking in der Datenbank, 200 Kandidaten</td><td>0,999</td><td>4,70 ms</td><td>1.124</td></tr>
<tr><td>B, Reranking in der Anwendung, 1.000 Kandidaten</td><td>0,999</td><td>8,05 ms</td><td>370</td></tr>
<tr><td>B, Reranking in der Datenbank, 1.000 Kandidaten</td><td>über 0,999</td><td>6,47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Beide Wege liefern dieselben Ergebnisse: dieselben Top 10 bei 499 von 500 Abfragen mit 200 Kandidaten und
bei 497 von 500 mit 1.000. Mit 200 Kandidaten liegen die beiden nahe beieinander. Das Reranking in der
Datenbank hatte den niedrigeren Median, 4,70 ms gegenüber 5,27 ms, aber die Mediane überlappten von Lauf zu
Lauf (4,63 bis 5,64 ms in der Datenbank, 4,67 bis 6,10 ms in der Anwendung), und sein Spitzendurchsatz war
7 % niedriger. Bei 1.000 Kandidaten, wo die Anwendung sonst 1.000 Ergebnisse pro Abfrage empfangen und
neu bewerten müsste, war das Reranking in der Datenbank in jedem Lauf schneller (6,41 bis 7,39 ms
gegenüber 7,67 bis 8,89 ms) und erreichte den 1,8-fachen Spitzendurchsatz.</p><p>Dies hängt vom Level ab, auf eine Weise, die wir noch nicht erklärt haben. Bei <code translate="no">level=1</code> war das Reranking in der Datenbank in jedem Durchlauf langsamer, im Median um etwa 1,1 ms bei 200 Kandidaten und 1,6 ms bei 1.000. Innerhalb der Datenbank war die Latenz bei <code translate="no">level=5</code> mit 200 Kandidaten am niedrigsten (4,11 ms) und mit 1.000 am höchsten (10,14 ms), in jedem Durchlauf. Probieren Sie ein paar Levels auf Ihrem eigenen Cluster aus.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">Gegen einen einfachen Kosinus-Index<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Was kostet die hyperbolische Suche im Vergleich zu einem herkömmlichen Setup? Wir haben 1,28 Millionen Bildvektoren von CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (512-dimensional, mit Kosinus durchsucht, gleicher Precision-First-Build) auf denselben Cluster geladen. Wir haben sie im selben Durchlauf wie die zentrierte Strategie A gemessen, mit echten CLIP-Textabfragen. Der Recall jedes Modells wird gegen seine eigenen exakten Top 10 gemessen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Each line follows one model as the search level rises (left to right); height is recall, and the label by each dot is its median latency. The latencies match at every level, so a search costs the same for both. The hyperbolic line starts lower and needs level 10 to approach CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Jede Linie verfolgt ein Modell, während das Suchlevel ansteigt (von links nach rechts); die Höhe ist der Recall, und das Label an jedem Punkt ist seine Median-Latenz. Die Latenzen stimmen bei jedem Level überein, sodass eine Suche für beide gleich viel kostet. Die hyperbolische Linie startet niedriger und benötigt Level 10, um sich CLIP anzunähern.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Level</th><th>hyperbolisch, A zentriert</th><th>p50</th><th>CLIP, Kosinus</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>Bei gleichem <code translate="no">level</code> kostet eine Suche gleich viel: Ein 513-dimensionales inneres Produkt ist nicht langsamer als ein 512-dimensionaler Kosinus. Der Unterschied liegt darin, wie schwer die Vektoren zu navigieren sind. CLIP erreicht einen recall@10 von 0,972 bei <code translate="no">level=1</code>; die zentrierten hyperbolischen Vektoren benötigen <code translate="no">level=10</code> für denselben Recall.</p>
<p>Hyperbolische Vektoren sind nicht immer die schwieriger zu navigierenden. Die Autoren von HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> haben ihr Textmodell HyTE-FH und eine flache Baseline, EucBERT, mit Faiss’ HNSW indexiert und berichten, dass die vorzeichengeflippten hyperbolischen Vektoren <em>zuverlässiger</em> (recall@10 0,906 gegenüber 0,891) und schneller gefunden wurden. Sie zentrieren nicht, und wir haben die Zentrierung ihrer Vektoren nicht gemessen. Ihre Modelle, Daten und Indizes unterscheiden sich von unseren, daher widersprechen sich die beiden Ergebnisse nicht: Wie leicht Vektoren zu navigieren sind, hängt von dem Modell ab, das sie erzeugt hat. Messen Sie Ihre eigenen.</p>
<h2 id="Takeaway" class="common-anchor-header">Fazit<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<ul>
<li><strong>Zentrierung ist auch beim verwalteten Index unerlässlich.</strong> Ohne sie verfehlt Zilliz Cloud mehr als einen von sieben echten Nachbarn; mit ihr erreicht der Dienst einen recall@10 von 0,982 in einer Anfrage, ohne Reranking, in etwa 4 ms pro Suche.</li>
<li><strong>Die Kapazität ist planbar.</strong> Ein 1-CU-Cluster fasst mindestens 2,8 Millionen dieser 513-dimensionalen Vektoren bei einer Wassermarke von 80 %.</li>
<li><strong>Was die Hyperbolik kostet.</strong> Gegen einen einfachen CLIP-Kosinus-Index auf demselben Cluster kostet jede Suche auf einem bestimmten Level gleich viel. Das Erreichen des Recall von CLIP kostet im Median 0,61 ms mehr und 23 % weniger Spitzendurchsatz (auf dem kleinen Testcluster immer noch über 2.000 QPS).</li>
</ul>
<p>Welches Design Sie einsetzen, hängt davon ab, was Sie am meisten benötigen. Verwenden Sie für beide den Precision-First-Build und zentrieren Sie die Dokumente für Strategie A.</p>
<table>
<thead>
<tr><th>Ziel</th><th>Design</th><th>Einstellung</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>am einfachsten; niedrigste, stabilste Latenz; höchster Durchsatz</td><td>A, zentriert</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>höchster Recall</td><td>B, 200 Kandidaten, Reranking in der Anwendung</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>höchster Recall, kein Reranking-Code in der Anwendung</td><td>B, 200 Kandidaten, Reranking in der Datenbank</td><td><code translate="no">level=10</code>, Milvus 3.0.1 oder neuer</td><td>0.999</td></tr>
</tbody>
</table>
<p>Shortlist-und-Reranking bringt etwa 0,02 mehr Recall, kostet aber etwas Latenz und Durchsatz. Die beiden Orte für das Reranking liefern bei 499 von 500 Abfragen dieselben Top 10. Beachten Sie, dass die <code translate="no">level</code>-Einstellung der Suche ein Parameter zur Anfragezeit ist, sodass Sie mit verschiedenen Levels experimentieren können, ohne den Index neu aufzubauen.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Teil 4</a> fragt, ob sich das hyperbolische Ranking lohnt.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Fachartikel und Code nennen diese Zahl die <em>Zeitkoordinate</em>. Das Lorentz-Modell übernimmt seine Mathematik aus der speziellen Relativitätstheorie, wo eine Koordinate die Zeit ist und die restlichen den Raum; nichts hier hat mit Zeit zu tun. In dieser Serie überlebt der Name nur im Feldnamen <code translate="no">h_time</code>, in Teil 2, Strategie B. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
