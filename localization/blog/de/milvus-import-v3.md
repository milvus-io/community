---
id: milvus-import-v3.md
title: 'Milvus Import V3: Schnellere Massenimporte, weniger I/O-Anfragen'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 hat die Importzeit in unserem 64-Partition-Test um 79%
  verkürzt. Erfahren Sie, wie es funktioniert und wie Sie upgraden.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>Warum dauert es bei Milvus länger, dieselben Parquet-Dateien zu importieren, wenn Sie Partitionen hinzufügen?</p>
<p>Wenn Sie <code translate="no">tenant_id</code> als <a href="https://milvus.io/docs/use-partition-key.md">Partitionsschlüssel</a> verwenden, haben Sie dies möglicherweise schon beobachtet. Sie prüfen den Auftrag und die Anzahl der importierten Zeilen entspricht der Gesamtzahl. Minuten später zeigt der Status immer noch <code translate="no">Importing</code>. Bei ausreichend vielen Dateien und Partitionen kann der Auftrag sogar fehlschlagen.</p>
<p>Wir begannen, diese Probleme zu beobachten, als die Importe von einigen Gigabyte auf Hunderte von Gigabyte anwuchsen. Zu diesem Zeitpunkt nutzten viele Teams Dutzende oder sogar Hunderte von Partitionen in einer einzigen <a href="https://milvus.io/docs/multi_tenancy.md">Multi-Tenant-Collection</a>. In Import V3 haben wir die Bulk-Import-Pipeline neu gestaltet, um diese Probleme zu beheben. Ab Milvus 3.0.7 wird Import V3 standardmäßig aktiviert, sobald Ihr Cluster die Versionsanforderungen erfüllt. Das ist neu:</p>
<ul>
<li><p><strong>Schnellere Bulk-Importe.</strong> Import V3 verbringt weniger Zeit mit dem Lesen von Quelldateien und verkürzt die Wartezeit nach dem Schreiben der letzten Zeile. In unserem Test mit zwei Shards und 64 Partitionen wurde die Importzeit um 79 % reduziert, von etwa 84 Minuten auf 18 Minuten. Selbst mit einer einzigen Partition dauerte derselbe Import 23 % weniger Zeit.</p></li>
<li><p><strong>Weniger kleine Segmente und Storage-Anfragen.</strong> Wir schreiben Daten in größeren Stapeln, erzeugen weniger kleine Segmente und senden weniger Anfragen an den Objektspeicher. Wenn Ihr Storage-Anbieter pro Anfrage abrechnet, kann dies auch Ihre Rechnung senken.</p></li>
<li><p><strong>Bessere Unterstützung für große Importe mit vielen Partitionen.</strong> In unseren Tests hat Import V3 Aufträge abgeschlossen, die bei höheren Partitionszahlen zuvor fehlgeschlagen waren – mit denselben Eingabedateien und Cluster-Ressourcen.</p></li>
</ul>
<p>Sie können weiterhin dieselben Dateien und API-Aufrufe verwenden. Import V3 ist Teil von Open-Source-Milvus, und sein <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">Design-Dokument</a> auf GitHub behandelt jede Stufe im Detail.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Was sich von Import V2 zu Import V3 geändert hat<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir nennen die Bulk-Import-Pipeline in Milvus 2.x <em>Import V2</em>. Sie funktionierte gut, solange die Importe klein waren und die Collections nur wenige Partitionen hatten. Als beides wuchs, mussten wir überdenken, wie wir die Daten organisierten und schrieben.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Bereich</th><th>Import V2</th><th>Import V3</th><th>Was das für Sie bedeutet</th></tr>
</thead>
<tbody>
<tr><td>Segmentplanung</td><td>Jede Aufgabe schreibt ihre eigenen Segmente</td><td>Segmente werden über Aufgaben hinweg geplant</td><td>Weniger kleine Segmente</td></tr>
<tr><td>Objektspeicher</td><td>Häufige kleine Schreibvorgänge</td><td>Größere, gebündelte Schreibvorgänge</td><td>Weniger Storage-Anfragen</td></tr>
<tr><td>Sortierung</td><td>Segmente nach dem Import sortieren und neu schreiben</td><td>Vorsortierte Fragmente zusammenführen</td><td>Weniger Wartezeit nach dem Schreiben der letzten Zeile</td></tr>
<tr><td>Parquet-Dateilesungen</td><td>Zwei vollständige Lesevorgänge</td><td>Eine Footer-Prüfung und ein vollständiger Lesevorgang</td><td>Ein Durchgang weniger über die Quelldaten</td></tr>
<tr><td>Metadaten</td><td>Statistiken für jede Datei und jeden Bucket</td><td>Zeilenanzahl pro Datei, ID-Bereiche und Fragmentzuordnungen</td><td>Große Importe vermeiden ein Metadaten-Größenlimit</td></tr>
<tr><td>DataNode-Ressourcen</td><td>Geringere Speichernutzung</td><td>Höhere Speichernutzung und temporäre Dateien auf der Festplatte</td><td>Planen Sie zusätzlichen Speicher und lokalen Festplattenspeicher ein</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 liest jede Parquet-Datei zweimal und schreibt jedes Segment neu. Import V3 liest jede Datei einmal, gruppiert und sortiert Zeilen während Reshard und führt die sortierten Fragmente zu Segmenten zusammen" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 liest jede Parquet-Datei zweimal und schreibt jedes Segment neu. Import V3 liest jede Datei einmal, gruppiert und sortiert Zeilen während Reshard und führt die sortierten Fragmente zu Segmenten zusammen</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Mehrere Aufgaben können jetzt zu einem Segment beitragen</h3><p>In V3 trennen wir die Arbeit des Lesens von Quelldateien von der Entscheidung, welche Zeilen in welches Segment gehen. Dadurch ist die Importzeit weniger empfindlich gegenüber der Anzahl der Partitionen.</p>
<p><strong>Warum dauerte es in V2 also länger, dieselben Dateien in eine Collection mit mehr Partitionen zu importieren?</strong> In V2 gruppierte DataCoord die Quelldateien nach Größe und wies jede Gruppe einer separaten Import-Aufgabe zu. Jede Aufgabe las ihre Dateien und schrieb ihre eigenen Segmente.</p>
<p>Der knifflige Punkt ist, dass ein Segment nur Zeilen enthalten kann, die zum selben Shard und derselben Partition gehören. Diese Kombination nennen wir <em>Bucket</em>. Zeilen für denselben Bucket können über Hunderte von Quelldateien verteilt sein.</p>
<p>Angenommen, drei Import-Aufgaben haben jeweils Daten für dieselben vier Buckets. Selbst wenn ein Segment pro Bucket ausreichen würde, schreibt V2 mindestens 12 Segmente.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Drei Aufgaben schreiben jeweils ein separates Segment für jeden von vier Buckets</span>
  </span>
</p>
<p>Mit mehr Partitionen hat jede Aufgabe mehr Buckets, in die sie schreiben muss. Ihr Schreibpuffer wird auf diese Buckets aufgeteilt, sodass für jeden einzelnen weniger Platz bleibt. Infolgedessen leert die Aufgabe häufiger kleinere Batches. Dieselbe Datenmenge kann in weit mehr Segmenten landen und weit mehr Schreibanfragen erfordern.</p>
<p>Größere Puffer oder weniger Aufgaben würden das nicht beheben. Das Problem war das Timing: V2 ordnete Zeilen nur dann Buckets zu, während jede Aufgabe schrieb – nachdem die Quelldateien bereits auf Aufgaben aufgeteilt worden waren, die niemals die Zeilen der anderen sahen.</p>
<p>In V3 lesen Aufgaben ihre Dateien weiterhin parallel. Aber statt direkt in Segmente zu schreiben, erzeugen sie Zwischendateien, die <em>Fragmente</em> genannt werden.</p>
<p>Während <strong>Reshard</strong> gruppiert jeder DataNode Zeilen nach Bucket, während er die Quelldateien liest. Wenn sich ein Bucket-Puffer füllt, sortiert der DataNode die Zeilen nach Primärschlüssel, codiert sie und lädt das Fragment im Hintergrund hoch, während er weiterliest.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Zeilen aus drei Dateien werden nach Bucket gruppiert und nach Primärschlüssel sortiert</span>
  </span>
</p>
<p>Wenn Sie MapReduce verwendet haben, erkennen Sie hier Shuffle und Sort wieder, mit dem Bucket als Gruppierungsschlüssel.</p>
<p>Nach dem letzten Upload schreibt jede Aufgabe ein <em>Manifest</em>, das Bucket, Zeilenanzahl und Größe jedes Fragments auflistet. Erst dann markiert DataCoord die Aufgabe als abgeschlossen.</p>
<p>Während <strong>Planning</strong> sammelt DataCoord die Manifeste aller Aufgaben, gruppiert die Fragmente nach Bucket und summiert ihre Größen, um Segmentgrenzen zu bestimmen.</p>
<p>Zum Beispiel können <strong>acht 128-MB-Fragmente aus demselben Bucket ein 1-GB-Segment füllen</strong>, selbst wenn drei verschiedene Aufgaben sie erzeugt haben.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Drei Aufgaben erzeugen 11 Fragmente für Bucket B. Acht gehen in das erste Segment und drei in das nächste</span>
  </span>
</p><p>DataCoord weist jedem geplanten Segment eine eindeutige ID zu. Es teilt niemals ein Fragment auf oder nutzt es gemeinsam für mehrere Segmente. Ein Fragment, das größer als das Ziel ist, erhält ein eigenes Segment.</p>
<p>Auf diese Weise bestimmt die Datenmenge in jedem Bucket, wie wir die Segmente dimensionieren, unabhängig davon, wie viele Aufgaben die Quelldateien lesen.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Kein separates Sortieren und Neuschreiben</h3>
<p>Diese Fragmente haben einen weiteren Vorteil. Sie sind bereits nach dem Primärschlüssel sortiert, der Reihenfolge, die Milvus für Indizierung und Suche benötigt.</p>
<p>Das bringt uns zurück zu einer anderen Frage vom Anfang. <strong>Warum zeigt ein Importauftrag immer noch <code translate="no">Importing</code> an, obwohl die importierte Zeilenanzahl der Gesamtzahl entspricht?</strong></p>
<p>In V2 haben wir unsortierte Segmente geschrieben. Sobald die letzte Zeile geschrieben war, mussten wir jedes Segment erneut lesen, nach dem Primärschlüssel sortieren und wieder in den Objektspeicher schreiben. Diesen Schritt nennen wir <em>SortCompaction</em>.</p>
<p>Das Sortieren selbst dauerte in unseren Tests nur wenige Sekunden. Die meiste Zeit entfiel auf das Verschieben der Daten. Und je mehr kleine Segmente wir erzeugten, desto öfter mussten wir diesen Prozess wiederholen.</p>
<p>In V3 erhält jede <strong>Import</strong>-Aufgabe eine Liste sortierter Fragmente und führt sie mithilfe eines <em>k-Wege-Merges</em> zu einem einzigen Segment zusammen.</p><p>Wir vergleichen die nächste Zeile in jedem Fragment und schreiben diejenige mit dem kleinsten Primärschlüssel. So können wir ein sortiertes Segment erzeugen, ohne das gesamte Segment in den Speicher zu laden.</p>
<p>Standardmäßig führen wir jeweils bis zu 128 Fragmente zusammen. Bei größeren Gruppen führen wir die Zusammenführung in Stufen durch und behalten die Zwischenergebnisse auf der lokalen Festplatte. Wir lesen jedes Fragment nur einmal aus dem Objektspeicher und löschen die temporären Dateien, wenn wir fertig sind.</p>
<p>Wir verwenden außerdem den Standard-Segment-Writer, um Zeitstempel zuzuweisen, Primärschlüssel-Statistiken zu sammeln, Bloom-Filter zu erstellen, große <code translate="no">TEXT</code>-Werte in separate Objekte aufzuteilen und Termfrequenzen für BM25 zu erfassen.</p>
<p><strong>Der separate Sortier- und Neuschreibvorgang ist weggefallen.</strong> Ein Job kann weiterhin <code translate="no">Importing</code> anzeigen, während er auf den Abschluss des Indexaufbaus wartet.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Ein vollständiger Lesevorgang pro Parquet-Datei</h3><p>Die Segmentplanung nach Reshard erspart uns außerdem Arbeit zu Beginn eines Imports.</p>
<p>In V2 haben wir jede Quelldatei zweimal gelesen. Beim ersten Durchlauf zählten wir die Zeilen und Bytes in jedem Bucket, damit DataCoord die Segmente planen konnte. Wir behielten diese Statistiken, verwarfen die Zeilen und lasen die Datei während des Imports erneut.</p>
<p>In V3 erhalten wir die tatsächliche Datenverteilung aus den Fragment-Manifesten. Alles, was wir während des <strong>PreImport</strong> benötigen, ist die Gesamtzahl der Zeilen für jede Datei.</p><p>Bei Parquet- und NumPy-Dateien können wir das aus der Datei-Fußzeile bzw. dem Datei-Kopf ermitteln. JSON- und CSV-Dateien erfordern weiterhin einen vollständigen Scan, um die Zeilen zu zählen.</p>
<p><strong>Warum brauchen wir PreImport überhaupt noch?</strong></p><p>Milvus weist jeder Zeile eine interne ID zu. Mit aktiviertem AutoID generiert es auch den Primärschlüssel. Wenn eine Aufgabe fehlschlägt und ein anderer DataNode sie erneut versucht, müssen beide denselben Zeilen dieselben IDs zuweisen.</p>
<p>Die Kenntnis der Zeilenanzahl ermöglicht es uns, vor Beginn des Resharding einen festen ID-Bereich für jede Datei zu reservieren. Wir zeichnen diese Bereiche im Write-Ahead-Log (WAL) und in den Job-Metadaten auf, sodass jeder Wiederholungsversuch dieselben IDs verwendet.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Weniger Fehlschläge bei großen Importen</h3><p>Das Entfernen der Pro-Bucket-Statistiken löste auch ein weiteres Problem, auf das wir bei großen Importen stießen.</p>
<p>In V2 speicherte DataCoord diese Statistiken in etcd, dem Metadatenspeicher von Milvus. Die Größe der Statistiktabelle wuchs mit der Anzahl der Quelldateien multipliziert mit der Anzahl der Buckets. In unserem Test mit 128 Partitionen überschritt die Tabelle das 2-MB-Limit für eine einzelne etcd-Anfrage, und der Import schlug fehl.</p>
<p>Das bedeutete, dass allein das Hinzufügen von Partitionen einen Import zum Scheitern bringen konnte, selbst wenn der Datensatz exakt derselbe blieb.</p>
<p>V3 eliminiert diese Tabelle. DataCoord muss nur noch die Zeilenanzahl und den ID-Bereich jeder Datei sowie die Zuordnung zwischen Segmenten und Fragmenten verfolgen. Dadurch wird eine Fehlerursache beim Importieren von Daten über Hunderte von Partitionen hinweg beseitigt.</p>
<p><strong>Aber was passiert, wenn ein Knoten während einer Zusammenführung ausfällt?</strong></p>
<p>Ein anderer Knoten kann die Zusammenführung mit demselben Segmentplan erneut versuchen. DataCoord ignoriert verspätete Ergebnisse früherer Versuche und verhindert so doppelte Übermittlungen. Eingabefehler, wie z. B. eine Datei, die nicht zum Collection-Schema passt, lassen weiterhin den gesamten Job fehlschlagen. Milvus übernimmt keinen partiellen Import.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Ein festes Pufferbudget bei wachsender Partitionsanzahl</h3><p>Mehr Partitionen bedeuten auch mehr Buckets, die während des Resharding gepuffert werden müssen. Wie viel Speicher wird dafür benötigt?</p>
<p>Unser Standardziel für ein Fragment ist 128 MB. Mit zwei Shards und 1.024 Partitionen haben wir 2.048 Buckets. Wenn wir 128 MB für jeden Bucket gleichzeitig puffern würden, <strong>benötigte eine einzige Aufgabe 256 GB Speicher.</strong></p>
<p>Stattdessen geben wir jeder Reshard-Aufgabe ein festes Speicherbudget für das Puffern von Zeilen. Solange die Daten hineinpassen und der Knoten genügend freien Speicher hat, bleibt alles im Arbeitsspeicher.</p>
<p>Wenn die Aufgabe ihr Budget erreicht, lagert sie den größten Bucket-Puffer auf die lokale Festplatte aus. Die Wahl des größten Puffers gibt den meisten Speicher frei, während kleinere Puffer im Arbeitsspeicher bleiben.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In diesem Beispiel teilen sich 24 Buckets ein Speicherbudget von 2 GB. Der größte Puffer wird zuerst auf die lokale Festplatte ausgelagert" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>In diesem Beispiel teilen sich 24 Buckets ein Speicherbudget von 2 GB. Der größte Puffer wird zuerst auf die lokale Festplatte ausgelagert</span>
  </span>
</p>
<p>Sobald die Aufgabe ihre Quelldateien vollständig gelesen hat, liest sie die ausgelagerten Zeilen zurück, sortiert sie zusammen mit den verbleibenden Zeilen und schreibt die Fragmente. Temporäre Dateien werden nach der Verwendung gelöscht und beim Neustart bereinigt.</p>
<p>Der DataNode prüft außerdem nach jedem Batch den verfügbaren Speicher und kann früher auslagern, wenn der Speicher knapp wird.</p>
<p>Um zu steuern, wie viele Aufgaben gleichzeitig laufen, verwenden DataCoord und DataNode dieselbe Speicherschätzung für jede Aufgabe. Wenn Ressourcen knapp sind, warten neue Aufgaben.</p>
<p><strong>Import V3 tauscht Speicher gegen weniger E/A-Anfragen.</strong> In unserem Benchmark auf DataNodes mit 32 GB Speicher erreichte V3 einen Spitzenwert von 26–30 GB pro Knoten, verglichen mit 11–26 GB bei V2. Da das Pufferbudget jeder Aufgabe fest ist, wuchs dieser Spitzenwert nicht, als wir von 1 auf 1.024 Partitionen gingen. Sie benötigen außerdem etwas lokalen Festplattenspeicher für ausgelagerte Zeilen.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Bulk-Import-Benchmarks über 10 Konfigurationen<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben Import V2 und V3 auf demselben Datensatz und Cluster getestet. Über 10 Konfigurationen hinweg variierten wir nur die Anzahl der Shards und Partitionen.</p>
<table>
<thead>
<tr><th>Testaufbau</th><th>Wert</th></tr>
</thead>
<tbody>
<tr><td>Datensatzgröße</td><td>Etwa 111 GB</td></tr>
<tr><td>Zeilenanzahl</td><td>Etwa 38 Millionen</td></tr>
<tr><td>Quelldateien</td><td>1.100 Parquet-Dateien, übermittelt als 11 Import-Jobs</td></tr>
<tr><td>Schema</td><td>13 Felder, einschließlich eines 512-dimensionalen <code translate="no">FLOAT16_VECTOR</code>-Felds mit einem <code translate="no">FLAT</code>-Index</td></tr>
<tr><td>DataNodes</td><td>10, jeweils mit 8 CPU-Kernen und 32 GB Speicher</td></tr>
<tr><td>Shards</td><td>1 oder 2</td></tr>
<tr><td>Partitionen</td><td>1 bis 1.024, unter Verwendung eines Partitionsschlüssels</td></tr>
<tr><td>Zielsegmentgröße</td><td>1 GB</td></tr>
<tr><td>Importzeit</td><td>Ende zu Ende, von der Übermittlung bis <code translate="no">Completed</code>, einschließlich Indexerstellung</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">79 % weniger Importzeit bei 64 Partitionen</h3><p>Mit zwei Shards und 64 Partitionen reduzierte Import V3 die Importzeit um 79 %, von etwa 84 Minuten auf etwa 18 Minuten.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × Partitionen</th><th>Import V2</th><th>Import V3</th><th>Zeitersparnis</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23 %</td></tr>
<tr><td>2 × 64</td><td>5.058 s</td><td>1.069 s</td><td>79 %</td></tr>
<tr><td>2 × 128</td><td>Fehlgeschlagen</td><td>1.075 s</td><td>—</td></tr>
<tr><td>2 × 1.024</td><td>Fehlgeschlagen</td><td>1.036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Importzeit über alle 10 Konfigurationen. Die gestreiften Balken sind Schätzwerte für die beiden fehlgeschlagenen V2-Importe</span>
  </span>
</p>
<p>Über alle 10 Konfigurationen hinweg schloss Import V3 jeden Import in ungefähr 10–18 Minuten ab, selbst als die Anzahl der Partitionen von 1 auf 1.024 anstieg. In den acht Konfigurationen, die V2 abschloss, reduzierte V3 die Importzeit um 14 % bis 79 %. Bei 128 und 1.024 Partitionen schaffte V2 den Import nicht. V3 beendete beide Importe in unter 18 Minuten.</p>
<p>Der Test mit 64 Partitionen zeigte auch, wie fragmentiert die Daten werden konnten. Bei V2 wurden die 1.100 Dateien in mehr als ein Dutzend Import-Tasks aufgeteilt, und jeder Task schrieb in alle 128 Buckets. Angesichts der Datenverteilung und unserer Ziel-Segmentgröße von 1 GB benötigte jedes Bucket nur ein oder zwei Segmente, insgesamt etwa 200. V3 schrieb 256, zwei pro Bucket. V2 produzierte etwa 2.000 mit durchschnittlich nur 64 MB pro Segment.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">98 % weniger Objektspeicher-Anfragen<button data-href="#98-Fewer-Object-Storage-Requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Trotz der Unterschiede bei den Importzeiten übertrugen beide Versionen ungefähr die gleiche Datenmenge. Beide lasen etwa 130 GB und schrieben etwa 215 GB.</p>
<p>Der Unterschied lag in der Anzahl der benötigten Anfragen. Bei zwei Shards und 64 Partitionen sank die Gesamtzahl von <strong>etwa 2,17 Millionen Anfragen auf 43.000</strong>, eine Reduzierung um etwa 98 %. V2 schrieb seine Daten in kleinen Stapeln über 2.000 Segmente und las dann jedes Segment während der SortCompaction erneut und schrieb es neu. V3 schrieb Fragmente von bis zu 128 MB und las jedes nur einmal, während des Merges.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × Partitionen</th><th>Anfragetyp</th><th>Import V2</th><th>Import V3</th><th>Reduzierung</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Lesen</td><td>115.000</td><td>18.000</td><td>84 %</td></tr>
<tr><td>1 × 1</td><td>Schreiben</td><td>77.000</td><td>23.000</td><td>70 %</td></tr>
<tr><td>2 × 64</td><td>Lesen</td><td>1.300.000</td><td>21.000</td><td>98 %</td></tr>
<tr><td>2 × 64</td><td>Schreiben</td><td>870.000</td><td>22.000</td><td>97 %</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>S3-Leseanfragen (links) und Schreibanfragen (rechts). Die gestreiften Balken zeigen Schätzwerte für die beiden fehlgeschlagenen V2-Importe</span>
  </span>
</p>
<p>In unseren Tests mit zwei Shards stiegen die Leseanfragen von V3 von 17.000 auf 21.000, als wir die Anzahl der Partitionen von 4 auf 64 erhöhten, während die Schreibanfragen mit etwa 22.000 stabil blieben.</p>
<p>Bei 1.024 Partitionen machte V3 mehr Lese- und Schreibanfragen als bei 64: etwa 104.000 Lese- und 59.000 Schreibanfragen. Ein Segment kann sich nicht über mehrere Buckets erstrecken, daher bedeuteten 2.048 Buckets mindestens 2.048 Segmente, die meisten davon deutlich unter 1 GB. Trotzdem wurden die beiden Importe in ungefähr der gleichen Zeit abgeschlossen.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Import V3 aktivieren und überprüfen<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ab <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a> wird Import V3 automatisch aktiviert, sobald Ihr Cluster die Versionsanforderungen erfüllt. Sie können weiterhin dieselben Dateien und API-Aufrufe verwenden.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Upgrade auf Import V3</h3><p><strong>Überprüfen Sie vor dem Upgrade den verfügbaren Arbeitsspeicher und den lokalen Festplattenspeicher auf jedem DataNode.</strong> Die Standardeinstellungen sollten für die meisten Bereitstellungen funktionieren.</p>
<ul>
<li><p><strong>Arbeitsspeicher.</strong> Bei einem <code translate="no">reshardResidentBucketCap</code> von 16 und einem <code translate="no">fragmentSizeInMB</code> von 128 hat jeder Reshard-Task ein Pufferbudget von 2 GB (16 × 128 MB). Einschließlich Schreibpuffern und Reserve schätzen wir <strong>5–6 GB Arbeitsspeicher pro Task</strong>.</p></li>
<li><p><strong>Lokaler Festplattenspeicher.</strong> In einem separaten Test haben wir 40 GB Daten über 128 Buckets auf Knoten mit 8 GB und 16 GB Arbeitsspeicher importiert. Die Jobs wurden erfolgreich abgeschlossen und schrieben etwa 40–55 GB temporäre Daten auf die Festplatte. Prüfen Sie die Festplattennutzung mit Ihrer eigenen Arbeitslast, bevor Sie das Volume dimensionieren.</p></li>
</ul><p><strong>Belassen Sie für ein Standard-Upgrade <code translate="no">dataCoord.import.enableImportV3</code> auf <code translate="no">auto</code>.</strong> Sobald alle Online-DataNodes, StreamingNodes und DataCoords eine Minute lang Milvus 3.0.7 oder höher ausgeführt haben, verwenden neue Dateiimporte V3. Bereits laufende Aufträge werden mit ihrer ursprünglichen Version fortgesetzt.</p>
<blockquote>
<p><strong>Wichtig.</strong> Die Aktivierung ist unumkehrbar. Sobald Import V3 aktiv ist, können Sie nicht mehr zu V2 zurückwechseln oder auf eine inkompatible Version herabstufen. Wenn Sie vorerst bei V2 bleiben müssen, setzen Sie <code translate="no">dataCoord.import.enableImportV3</code> auf <code translate="no">false</code>, bevor V3 aktiviert wird.</p>
</blockquote>
<p>Wenn Bulk-Importe Teil Ihres Produktionsworkflows sind, prüfen Sie die Versionskompatibilität und führen Sie vor dem Upgrade einen repräsentativen Import auf einem Testcluster durch.</p>
<p>Die folgende Einstellung erzwingt V3 und überspringt die Versionsprüfung. Verwenden Sie diese Einstellung erst, nachdem Sie bestätigt haben, dass jeder DataNode, jede StreamingNode und jeder DataCoord V3 unterstützt.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Import ausführen und verifizieren</h3><p><strong>Wenn Sie bereits Bulk-Import verwenden</strong>, führen Sie Ihr vorhandenes Skript gegen eine Test-Collection aus. Behalten Sie die Dateien, die Shard-Anzahl, die Partitionsanzahl und die Indexeinstellungen bei, damit Sie die Importzeiten vor und nach dem Upgrade vergleichen können.</p>
<p><strong>Wenn Sie neu beim Bulk-Import sind</strong>, erstellen Sie eine Collection, <a href="https://milvus.io/docs/prepare-source-data.md">bereiten Sie Ihre Daten</a> passend zu ihrem Schema vor und laden Sie die Dateien in den Objektspeicher hoch. Anschließend <a href="https://milvus.io/docs/import-data.md">reichen Sie einen Import-Job ein</a>.</p>
<p>Speichern Sie in jedem Fall die Job-ID und verwenden Sie sie, um zwei Dinge zu prüfen.</p>
<ol>
<li><p><strong>Welche Version wurde ausgeführt?</strong> Suchen Sie in den DataCoord-Logs nach Ihrer Job-ID zusammen mit <code translate="no">import v3 planning packed segment plans</code>. In Milvus 3.0.7 und 3.0.8 bestätigt diese <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">INFO-Meldung</a>, dass der Job die V3-Planung erreicht hat. Die Fortschritts-API selbst meldet die Importversion nicht.</p></li>
<li><p><strong>War der Import erfolgreich?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Überprüfen Sie den Importfortschritt</a> und warten Sie auf <code translate="no">Completed</code>. Verifizieren Sie die Zeilenanzahl und vergleichen Sie die verstrichene Zeit mit Ihrem vorherigen Lauf. Wenn der Job <code translate="no">Failed</code> zurückgibt, prüfen Sie das Feld <code translate="no">reason</code>.</p></li>
</ol>Wenn Ihre Importe langsamer geworden sind oder fehlschlagen, während Sie weitere Partitionen hinzugefügt haben, führen Sie ein Upgrade eines Test-Clusters auf Milvus 3.0.7 oder höher durch und führen Sie einen davon erneut aus. Wir würden gerne erfahren, wie es bei Ihnen funktioniert hat. Teilen Sie Ihre Vorher-Nachher-Zahlen mit der <a href="https://milvus.io/community">Milvus-Community</a>.
