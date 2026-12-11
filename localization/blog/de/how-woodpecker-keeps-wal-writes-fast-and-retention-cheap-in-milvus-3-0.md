---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Wie Woodpecker in Milvus 3.0 WAL-Schreibvorgänge schnell und die Aufbewahrung
  kostengünstig hält
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Erkunden Sie, wie der Woodpecker-Service-Modus in Milvus 3.0 schnelle
  WAL-Schreibvorgänge von der Log-Aufbewahrung trennt – mit direkter
  Replikation, lokalen Lesevorgängen und Objektspeicher.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">Eingebetteter Modus schreibt direkt in den Objektspeicher<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der eingebettete Pfad ist bewusst schlank. Ein Woodpecker-Client innerhalb von Milvus sammelt Schreibvorgänge im Speicher und spült einen Batch in den Objektspeicher. Etcd verwaltet die Log-Metadaten. Zwischen Client und Speicher gibt es keine dedizierten Log-Server.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Abbildung 1. Der eingebettete Modus puffert Schreibvorgänge innerhalb von Milvus und sendet Batches direkt an den Objektspeicher.</em></p>
<p>Für Workloads, die den Durchsatz höher bewerten als die Latenz eines einzelnen Schreibvorgangs, ist dies eine wirtschaftliche Lösung. Dadurch entfallen die Rechen- und Betriebskosten eines separaten Messaging-Clusters. Die WAL verbraucht weiterhin Speicher und verursacht Speicher- und Anforderungsgebühren, aber es gibt nur sehr wenig zusätzliche Infrastruktur zu betreiben.</p>
<p>Das Batching-Fenster setzt die Grenze. Ein Schreibvorgang kann erst abgeschlossen werden, wenn sein Batch den Objektspeicher erreicht. Um diese Wartezeit zu verkürzen, muss der Schreibvorgang an einer anderen Stelle bestätigt werden – genau das bietet der <strong>Woodpecker-Servicemodus</strong>.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">Servicemodus schließt Schreibvorgänge auf replizierten LogStores ab<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Im Servicemodus befinden sich LogStore-Repliken zwischen dem Woodpecker-Client und dem Objektspeicher. Der Client schreibt an die Repliken, wartet auf ein Quorum und kann den Anhängevorgang abschließen, bevor das Log in den Objektspeicher hochgeladen wurde. Dadurch bleibt der Objektspeicher-Upload außerhalb des Bestätigungspfads für Schreibvorgänge.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Abbildung 2. LogStore-Repliken bestätigen neue Schreibvorgänge; gerollte Segmente werden in den gemeinsamen Objektspeicher hochgeladen.</em></p>
<p>Das Hinzufügen von Repliken verursacht eigene Kosten. Woodpecker begrenzt sie, indem der Client die Replikation direkt koordiniert, nahe gelegene Repliken für Lesevorgänge auswählt und abgeschlossene Segmente umgehend von lokalen Datenträgern verschiebt.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">Der Client koordiniert die Replikation in einem einzigen Round Trip<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Bei einem brokervermittelten Schreibpfad sendet der Client die Nutzdaten zunächst an einen Broker oder Leader. Dieser Knoten leitet sie an die Repliken weiter und wartet auf die erforderlichen Bestätigungen. Der erste Hop erfolgt vor der Replikationsarbeit und kann selbst eine Verfügbarkeitszonengrenze überschreiten.</p>
<p>Woodpecker verwendet clientgesteuerte Replikation. Sein Client sendet die Nutzdaten direkt und parallel an die Repliken und sammelt deren Bestätigungen. Quorum-Replikation benötigt nur einen Netzwerk-Round-Trip (RTT) und vermeidet den zusätzlichen Weiterleitungsschritt über einen Broker oder Leader.</p>
<p>Bei drei Repliken in drei Verfügbarkeitszonen (AZs) und einem Client in einer dieser Zonen überschreiten zwei Nutzdatenkopien AZ-Grenzen. Ein brokervermittelter Pfad kann dieselben Replikationsübertragungen plus die anfängliche Client-Broker-Übertragung verursachen. Direkte Replikation entfernt diesen zusätzlichen Hop, ohne die Anzahl der Repliken zu reduzieren.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">Reader wählen eine nahe gelegene Replik und greifen direkt darauf zu<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Sobald das Log über Repliken in verschiedenen AZs verfügt, hat ein Reader die benötigten Daten oft in der Nähe. Das Senden der Anfrage über einen entfernten Broker fügt einen Netzwerk-Hop und möglicherweise eine AZ-übergreifende Gebühr hinzu, selbst wenn eine lokale Replik die Anfrage bedienen könnte.</p>
<p>Der Woodpecker-Client nutzt Topologieinformationen, um die am nächsten gelegene verfügbare Replik auszuwählen und direkt von ihr zu lesen. Wenn eine geeignete Replik in der AZ des Readers verfügbar ist, bleibt der Lesevorgang lokal. Der Client kann auf eine entfernte Replik ausweichen, wenn die lokale Replik die Anfrage nicht bedienen kann.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">Segment-Rolling hält aufbewahrte Log-Historie von lokalen Datenträgern fern<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>LogStore-Repliken bieten einen schnellen Ort, um Schreibvorgänge anzunehmen. Stunden oder Tage an Log-Daten dort zu behalten, würde die Speicherkosten wieder einführen, die Objektspeicher vermeiden soll.</p>
<p>Woodpecker unterteilt einen Log-Stream in Segmente und verfolgt den Lebenszyklus jedes Segments, einschließlich der Frage, ob seine Daten lokal oder im Objektspeicher vorgehalten werden. Wenn ein Segment rollt, kann das abgeschlossene Segment als Ganzes hochgeladen werden. Sein Status gibt an, wo sich die Daten befinden. Das Verschieben in den Objektspeicher ist daher Teil des normalen Log-Lebenszyklus.</p>
<p>Dies unterscheidet sich vom Hinzufügen einer entfernten Ebene unter einem Log, das hauptsächlich auf lokalen Datenträgern verwaltet wird. Ein solches Design muss Zuordnungen und Metadaten zwischen den beiden Speichern pflegen. Woodpecker verwaltet die Platzierung auf Segmentebene und lädt gerollte Segmente umgehend hoch. Lokale Datenträger bleiben für aktuelle Schreibvorgänge und Segmente, deren Upload noch nicht abgeschlossen ist, reserviert.</p>
<p>Das Aufbewahrungsfenster ist auch bei hohem Durchsatz wichtig. Bei 1 GB/s bleiben bei einer Verzögerung des Uploads um nur eine Stunde 3,6 TB logischer Daten vor der Replikation auf lokalen Datenträgern (in dezimalen Einheiten). Durch kontinuierliches Rollen von Segmenten können Uploads mit der Erfassung Schritt halten. Der Upload-Durchsatz bleibt dennoch wichtig: Wenn Uploads zurückbleiben, belegen ausstehende Segmente weiterhin lokalen Speicherplatz.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Ein ausgefallener Knoten erfordert nicht das Kopieren seiner gesamten Log-Historie<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Wenn ein Knoten ein großes aufbewahrtes Log besitzt, kann das Ersetzen das Kopieren dieser Historie von verbleibenden Knoten erfordern. Diese Arbeit konkurriert um deren Datenträger- und Netzwerkbandbreite und kann AZ-übergreifende Gebühren verursachen. Das gleichzeitige Ersetzen vieler Knoten erzeugt eine wesentlich größere Kopieroperation, was besonders riskant ist, wenn Spot-Instanzen zurückgefordert werden können.</p>
<p>Woodpecker hält aufbewahrte Segmente im gemeinsamen Objektspeicher. Bei einem Failover können verbleibende Repliken ausstehende Log-Daten hochladen, sodass die Replikwiederherstellung fortgesetzt werden kann, ohne darauf zu warten, dass die vollständige Log-Historie eines Knotens auf einen Ersatz kopiert wird.</p>
<p>Der aufbewahrte Speicher skaliert daher über den Objektspeicher, und die Wiederherstellung vermeidet den Bandbreitenengpass, der durch den Neuaufbau vollständiger Historien per Knoten-zu-Knoten-Kopie entsteht. Auch große Knotenersetzungen vermeiden die Datenträger- und Netzwerkspitzen, die durch das erneute Kopieren dieser Historien verursacht werden. Die lokalen Repliken bleiben für aktuelle Schreibvorgänge zuständig; ihre Datenträger müssen nicht die gesamte Aufbewahrungsfrist tragen.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Millisekunden-Schreibvorgänge mit geringeren Netzwerk- und Aufbewahrungskosten<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In einer repräsentativen Drei-Replik-Bereitstellung über AZs hinweg hält der Servicemodus die Schreiblatenz auf vergleichbarer Hardware im Millisekundenbereich – in derselben Größenordnung wie eine traditionelle WAL mit drei Repliken auf lokalen Datenträgern. Die Einsparungen entstehen durch Bytes, die keinen zusätzlichen Netzwerk-Hop oder langfristige Speicherung auf replizierten Datenträgern mehr benötigen.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">AZ-übergreifender Datenverkehr<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Nehmen wir eine Drei-AZ-Bereitstellung mit einer Replik pro AZ und einem Client in einer dieser Zonen. Wenn der Broker oder Leader mit gleicher Wahrscheinlichkeit in jeder AZ liegt, überschreitet der erste Schreib-Hop mit einer Wahrscheinlichkeit von 2/3 eine AZ-Grenze. Die Replikation fügt dann zwei AZ-übergreifende Nutzdatenkopien hinzu. Bei Lesevorgängen geht der Vergleich von einer Replikauswahl ohne Bevorzugung der AZ des Readers aus.</p>
<table>
<thead>
<tr><th><strong>Pfad</strong></th><th><strong>Broker-vermittelte Baseline</strong></th><th><strong>Woodpecker-Servicemodus</strong></th></tr>
</thead>
<tbody>
<tr><td>Schreiben</td><td>durchschnittlich 2 + 2/3 AZ-übergreifende Nutzdatenkopien</td><td>2 AZ-übergreifende Nutzdatenkopien</td></tr>
<tr><td>Lesen</td><td>durchschnittlich 2/3 der Lesevorgänge über AZs</td><td>Lokale Lesevorgänge, wenn eine geeignete Replik in derselben AZ verfügbar ist</td></tr>
</tbody>
</table>
<p>Der Schreibpfad spart erwartungsgemäß 2/3 einer Nutzdatenübertragung, also 25 % des AZ-übergreifenden Nutzdatenverkehrs der Baseline. Beim Lesepfad vermeidet die Lokalität die Übertragungen, die die entfernten Lesevorgänge der Baseline verursachen würden.</p>
<p>Bei konstanten 20 MB/s enthält ein 30-Tage-Monat 51.840 GB an Schreibvorgängen (Dezimaleinheiten). Bei einer angenommenen Übertragungsgebühr von 0,01 $/GB an jedem Ende einer AZ-übergreifenden Übertragung beträgt die Einsparung im Schreibpfad:</p>
<p>51.840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691,20 $ pro Monat</p>
<p>Wenn Lesevorgänge ebenfalls konstant 20 MB/s aufrechterhalten und alle lokale Repliken nutzen können, ergibt dieselbe Berechnung weitere 691,20 $ pro Monat an vermiedenem Lese-Datenverkehr. Diese Zahlen beschreiben die angegebene Topologie und die Routing-Annahmen; andere Replikplatzierungen und Routing-Richtlinien verändern den Vergleich.</p>
<h3 id="Retained-storage" class="common-anchor-header">Aufbewahrter Speicher<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Ein konstanter Durchsatz von 20 MB/s erzeugt über 72 Stunden 5.184 GB logischer Log-Daten. Die Aufbewahrung dieser Datenmenge auf drei gp3-Repliken erfordert 15.552 GB an bereitgestellter Kapazität. Die Aufbewahrung derselben Historie in S3 Standard wird als eine logische Kopie abgerechnet. Unter Verwendung illustrativer Raten von <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0,023 $/GB-Monat für S3 Standard ergibt sich:</p>
<table>
<thead>
<tr><th><strong>Speicheransatz</strong></th><th><strong>Aufbewahrtes Speichervolumen</strong></th><th><strong>Monatliche Kapazitätskosten</strong></th></tr>
</thead>
<tbody>
<tr><td>Drei gp3-Repliken</td><td>15.552 GB</td><td>1.866,24 $</td></tr>
<tr><td>Eine logische Kopie in S3 Standard</td><td>5.184 GB</td><td>119,23 $</td></tr>
</tbody>
</table>
<p>Bei diesen Raten beträgt der Unterschied bei den Kapazitätskosten etwa 1.747 $ pro Monat, wobei drei gp3-Repliken pro logischem GB etwa 15,7-mal so viel kosten. Die Raten sind illustrativ und kein aktuelles AWS-Angebot; die tatsächlichen Preise hängen von Region und Datum ab.</p><p>Das aufbewahrte Volumen hängt von der Datenaufnahme, den Aufbewahrungseinstellungen und dem Consumer-Fortschritt ab. Der Service-Modus benötigt außerdem Rechenleistung für den LogStore, lokale Kapazität für aktuelle Daten und ausstehende Uploads sowie Objektspeicher-Anfragen. Die Tabelle weist die Kosten für die Aufbewahrung desselben Verlaufs auf den beiden Speichermedien separat aus.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Service-Modus mit dem Milvus-Helm-Chart bereitstellen<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der Service-Modus läuft in dedizierten Pods in einer verteilten Milvus-Bereitstellung und kann unabhängig von anderen Milvus-Komponenten skaliert werden. Bei konfiguriertem Milvus-Helm-Repository aktiviert der folgende Befehl ihn:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> führt Milvus vom eingebetteten Pfad weg, und <code translate="no">woodpecker.enabled=true</code> weist den Chart an, den dedizierten Dienst bereitzustellen. Das obige Image-Paar entspricht der Empfehlung im <a href="https://milvus.io/docs/woodpecker.md">Woodpecker-Bereitstellungsleitfaden</a>.</p>
<p>Der Chart stellt den WAL-Dienst zusammen mit Milvus bereit, sodass kein separater Kafka- oder Pulsar-Cluster installiert und gewartet werden muss. Die LogStore-Kapazität kann anschließend unabhängig von den anderen Milvus-Komponenten an die Schreiblast angepasst werden.</p>
<custom-h1>Probieren Sie Woodpecker für Ihre Schreiblast aus</custom-h1><p>Die beiden Woodpecker-Modi platzieren die Schreibbestätigung an unterschiedlichen Stellen. Der eingebettete Modus wartet darauf, dass ein Batch den Objektspeicher erreicht, und reduziert die dedizierte WAL-Infrastruktur auf ein Minimum. Der Service-Modus bestätigt Schreibvorgänge über Replikate und nutzt anschließend den Objektspeicher für Aufbewahrung und Wiederherstellung. Direkte Replikation und lokale Lesevorgänge verhindern, dass der zusätzliche Dienst unnötige Netzwerk-Hops verursacht.</p>
<p>Wenn Ihre Schreiblast eine geringe Schreiblatenz über AZs hinweg benötigt, probieren Sie den Woodpecker-Service-Modus in Milvus 3.0 aus. Die <a href="https://milvus.io/docs/woodpecker.md">Woodpecker-Dokumentation</a> behandelt Bereitstellung und Feinabstimmung, und die <a href="https://milvus.io/docs/release_notes.md">Versionshinweise zu Milvus 3.0</a> behandeln das gesamte Release. Um Ihre Datenaufnahmerate, Latenzanforderungen oder Bereitstellungstopologie mit dem Team zu besprechen, treten Sie der <a href="https://discord.com/invite/8uyFbECzPX">Milvus-Discord-Community</a> bei.</p>
<custom-h1></custom-h1>
