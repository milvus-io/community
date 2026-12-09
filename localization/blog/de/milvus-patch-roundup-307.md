---
id: milvus-patch-roundup-307.md
title: 'Milvus 3.0 Patch-Übersicht: Was sich bis 3.0.7 geändert hat'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Überblick über die Milvus 3.0.1–3.0.7-Updates zu StructArray, externen
  Kollektionen und hybrider Suche, einschließlich Produktionskorrekturen und
  Upgrade-Überlegungen.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1 bis 3.0.7 erleichterten das Aktualisieren und Weiterentwickeln von StructArrays, das Durchsuchen von Sparse-Vektoren und verschachtelten Datensätzen direkt aus externen Dateien sowie das Optimieren der hybriden Suche mit gewichteter Rangfusion und Re-Ranking. Diese Zusammenfassung behandelt außerdem Korrekturen für fehlende oder veraltete Abfrageergebnisse und ein Szenario mit Pulsar-Datenverlust sowie schnelleres Filtern, schnelleres Failover, Verbesserungen beim Indexaufbau und was Sie vor einem Upgrade prüfen sollten. Die vollständige Liste finden Sie in den <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">Release Notes</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Aktualisieren von Werten in einem nativen StructArray<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 führte <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> für Daten mit Eltern-Kind-Beziehungen ein. Angenommen, jedes Produkt in einem Einkaufskatalog enthält eine Liste von Variantendatensätzen, jeweils mit eigener SKU, Bild-Embedding, Farbe, Größe und Lagerbestand. StructArray speichert die Daten jedes untergeordneten Elements in einer Struktur, die als Liste unter dem übergeordneten Element verschachtelt ist. Ein Filter auf Elementebene kann dann verlangen, dass „rot“ und „groß“ auf demselben Datensatz zutreffen. Dasselbe Modell gilt für Dokumente mit mehreren Passagen oder Produkte mit mehreren Bildern.</p>
<p>Wenn Sie Datensätze auf diese Weise modellieren, stellt sich als Nächstes die Frage, wie Sie sie aktuell halten. Zwei Patches helfen dabei.</p>
<ul>
<li><strong>Ein Element oder einen Wert aktualisieren (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Teilaktualisierungen können ein vorhandenes Array-Element, ein vollständiges StructArray-Element oder einen untergeordneten Wert innerhalb eines StructArray-Elements ersetzen. Wenn beispielsweise eine Jacke im zweiten Datensatz ausverkauft ist, ersetzen Sie <code translate="no">records[1].stock</code> durch <code translate="no">0</code>, ohne die anderen Datensätze zu senden.</li>
<li><strong>Unterfelder hinzufügen oder entfernen (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> Sie können dem vorhandenen <code translate="no">StructArray</code> nullable Unterfelder hinzufügen oder ein nicht mehr benötigtes entfernen. Die vorhandenen Varianten geben für dieses Unterfeld NULL zurück, bis Sie sie aktualisieren. Wenn Sie beispielsweise das Unterfeld <code translate="no">material</code> hinzugefügt haben, setzen Sie es bei den mit diesem Stoff gefertigten Varianten auf <code translate="no">"gore-tex"</code>.</li>
</ul>
<p>Die SDKs haben ihre eigenen Release-Versionen. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> fügte <code translate="no">FieldOp.path_replace()</code> hinzu, und die damalige Dokumentation empfahl, es mit Milvus 3.0.6 zu kombinieren. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> fügte <code translate="no">WithPathReplace()</code> hinzu.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Mehr der bereits in Ihren externen Dateien vorhandenen Daten durchsuchen<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 führte <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">External Collections</a> ein, damit Teams Daten im Objektspeicher indizieren und durchsuchen können, ohne die Quelldatensätze zuvor in eine native Sammlung zu kopieren. Zwei Patches erweiterten die Arten von Feldern, die Milvus aus diesen Dateien verwenden kann.</p>
<ul>
<li><strong>Vorberechnete Sparse-Vektoren (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> Wenn Ihr Embedding-Job bereits Sparse-Vektoren in Parquet, Lance oder Vortex schreibt, kann Milvus kompatible Spalten direkt aus diesen Dateien indizieren. <a href="https://github.com/milvus-io/milvus/pull/53894">Sparse-Vektor-Unterstützung</a></li>
<li><strong>Verschachtelte Datensätze (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> Eine externe Sammlung kann eine kompatible Liste von Datensätzen auf ein Milvus-StructArray-Feld abbilden. Angenommen, jedes Dokument in Ihrer Parquet-Datei enthält eine Liste von Passagen mit Text und Seitenzahlen, und Ihre Anwendung muss den Text der Passage und die entsprechende Seitenangabe zurückgeben. Milvus kann nicht nur das liefern, sondern Ihnen auch ermöglichen, auszuwählen, welche untergeordneten Felder verfügbar gemacht werden, wobei Reihenfolge und Zuordnung erhalten bleiben. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Zuordnung verschachtelter Felder</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Ein Hybrid-Ergebnis vom Kandidaten bis zum endgültigen Rang nachverfolgen<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ein Käufer sucht nach <strong>„TrailPro 7 Regenjacke.“</strong> Eine Stichwortsuche setzt die TrailPro an die erste Stelle, weil ihr Modellname übereinstimmt. Eine Vektorsuche bevorzugt eine Konkurrenzjacke, die als „Allwetter-Shell“ beschrieben wird. Welche sollte der Käufer zuerst sehen?</p>
<p>Milvus 3.0 führte <a href="https://milvus.io/docs/function-chain-reference.md">Function Chains</a> ein, mit denen Sie in einer einzelnen Suchanfrage eine Abfolge von Ranking-Schritten festlegen können. Zwei Patches geben Ihnen Kontrolle darüber, wie die Listen zusammengeführt werden und wo das Re-Ranking stattfindet.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Eine Liste stärker gewichten (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> Milvus hat gewichtete <a href="https://github.com/milvus-io/milvus/pull/52891">Reciprocal Rank Fusion</a> hinzugefügt. Standard-RRF kombiniert Listen anhand des Rangs jedes Produkts innerhalb jeder Liste. Mit der gewichteten Version können Sie einstellen, wie stark jede Liste das endgültige Ranking beeinflusst. Bei einer Abfrage, die einen exakten Modellnamen enthält, können Sie die Stichwortliste höher gewichten, sodass TrailPro an der Spitze bleibt, anstatt von der „Allwetter-Shell“ überstimmt zu werden.</li>
<li><strong>Vor und nach der Zusammenführung neu bewerten (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Milvus erweiterte <a href="https://github.com/milvus-io/milvus/pull/53541">Function Chains auf die hybride Suche</a>. Sie können zuerst die Vektor-Treffer neu bewerten, sie dann mit den Stichwort-Treffern zusammenführen und anschließend einen abschließenden Re-Ranker auf die kombinierte Liste anwenden. Milvus führt alle diese Stufen in einer Anforderung aus, sodass Ihre Anwendung keinen Code mehr benötigt, um Zwischenergebnisse von einer Stufe zur nächsten zu übergeben.</li>
</ul>
<p>Zusammen ermöglichen diese Funktionen, zu entscheiden, was der Käufer zuerst sieht, und diese Logik in der Suchanfrage zu belassen, anstatt in Ihrer Anwendung.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Produktionskorrekturen, die Abfrageergebnisse verändern können<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Primärschlüssel-Lookups und Feldvergleiche:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> behob zwei Fälle, in denen Abfragen übereinstimmende Zeilen übersehen konnten. Einer betraf Primärschlüssel-Lookups auf sortierten Segmenten. Der andere betraf Filter, die zwei Felder auf wachsenden Segmenten vergleichen.</li>
<li><strong>Gelöschte Entitäten während der Wiederherstellung:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> behob ein Wiederherstellungsproblem, bei dem eine nicht in der richtigen Reihenfolge erfolgte Wiedergabe von Löschungen dazu führen konnte, dass gelöschte Entitäten in Such- oder Abfrageergebnissen sichtbar blieben.</li>
<li><strong>Committed-Writes mit Pulsar als WAL:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> behob ein Channel-Handover-Szenario, das zu einem Verlust committeter Daten führen konnte. Die Korrektur ändert den Standard-Zugriffsmodus des Pulsar-Producers auf <code translate="no">exclusive</code> und erfordert <strong>Pulsar 2.8.0 oder höher</strong>.</li>
<li><strong>Rollierende Upgrades von 2.6 auf 3.0:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> behob einen <code translate="no">count(*)</code>-Fehler während rollierender Upgrades und ein separates Problem, bei dem vor dem Upgrade gestartete Importaufträge bei 99 % hängen bleiben konnten.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Schnellere Filter, schnelleres Failover und bessere Indexerstellung<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Filterung:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> reduzierte die CPU-Konkurrenz im Skalarfilter-Pfad. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> optimierte <code translate="no">ARRAY_LENGTH</code>-Filter. In der in den Release Notes genannten Workload stieg der Durchsatz von <strong>102 auf 270 QPS</strong>.</li>
<li><strong>Wiederherstellung nach Ausfällen:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> behob Koordinator-Abstürze, die durch vorübergehende etcd-Fehler verursacht wurden. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> reduzierte das Standard-Timeout für gRPC-Keepalive von <strong>20 Sekunden auf 2 Sekunden</strong>, sodass Milvus einen nicht erreichbaren Knoten schneller erkennt und früher auf eine gesunde Replik wechseln kann, wenn ein Knoten die Stromversorgung oder Netzwerkkonnektivität verliert.</li>
<li><strong>DataNode-Planung und Indexerstellung:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> verwendet geschätzte CPU- und Speicheranforderungen, um DataNode-Aufgaben zu planen. Außerdem werden die Index-Datenvorbereitung, die Indexerstellung und der Index-Upload in einer Pipeline ausgeführt, sodass diese Stufen überlappen können.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Vor dem Upgrade<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>REST- und Importberechtigungen (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Wenn Ihre Clients alte REST-Routen (<code translate="no">/api/v1/*</code>) auf dem Metrik-Port verwenden, migrieren Sie diese Aufrufe zur REST-v2-API oder zu einem gRPC-SDK. Wenn Sie Binlog-Sicherungen (<code translate="no">backup=true</code>) oder L0-Segmente importieren, stellen Sie sicher, dass die Rolle, die diese Aufträge ausführt, über die Cluster-weite Berechtigung <code translate="no">ImportBinlog</code> verfügt.</li>
<li><strong>Begrenzte Konsistenz:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> erhöht das Standardfenster für veraltete Daten von <strong>5 Sekunden auf 60 Sekunden</strong>. Überprüfen Sie diese Einstellung, wenn Ihre Anwendung darauf angewiesen ist, dass kürzlich geschriebene Daten innerhalb des bisherigen Standardfensters sichtbar werden.</li>
<li><strong>Import V3:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> aktiviert Import V3 automatisch. Einmal aktiviert, kann es nicht wieder deaktiviert werden. Wenn Importe Teil Ihres Produktions-Workflows sind, nehmen Sie einen repräsentativen Auftrag in Ihre Upgrade-Validierung auf.</li>
</ul>
<p>Planen Sie ein Upgrade oder möchten Sie eine dieser Funktionen ausprobieren? Buchen Sie eine Session bei den <a href="https://milvus.io/office-hours">Milvus Office Hours</a>, um Ihr Setup zu besprechen, oder stellen Sie eine Frage im Community-<a href="https://milvus.io/slack">Slack</a>.</p>
