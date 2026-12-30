---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Schnellere Wiederherstellungen, kein Index-Neuaufbau'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6 stellt Ihre Indizes zusammen mit Ihren Daten wieder her,
  sodass Sammlungen sofort zum Laden bereit sind. Erfahren Sie, was neu ist, wie
  Sie es verwenden und wie Sie ein Upgrade durchführen.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Wenn Sie eine Milvus-Collection wiederherstellen, ist das Zurückholen der Daten nur ein Teil des Wartens. Indizes müssen neu aufgebaut werden, bevor jemand suchen kann, und bei einer großen Collection kann das lange dauern.</p>
<p><strong>Milvus Backup 0.6 sichert Ihre Indizes zusammen mit Ihren Daten.</strong> Unter Milvus 3.0.1 und höher bringt eine Wiederherstellung beides zurück, und die Collection ist bereit zum Laden. In unserem Test liefen Wiederherstellungen außerdem 1,6-mal schneller.</p>
<p>Milvus Backup 0.6 ist auch einfacher einzurichten, mit einer übersichtlicheren Konfigurationsdatei und Voreinstellungen für häufige Sicherungsaufgaben.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Was gibt es Neues in Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Ihre Indizes kommen mit Ihren Daten zurück</h3><p>Bisher hat Milvus Backup Ihre Daten und jede Indexdefinition gesichert. Um eine Collection wiederherzustellen, musste Milvus die Daten Zeile für Zeile importieren und die Indizes neu aufbauen. Milvus Backup 0.6 fügt ein Snapshot-Format hinzu, das die Indexdateien enthält, sodass für die Wiederherstellung nur das Zurückkopieren von Dateien erforderlich ist.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Wiederherstellen eines Binlog-Backups im Vergleich zu einem Snapshot-Backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Wiederherstellen eines Binlog-Backups im Vergleich zu einem Snapshot-Backup</span>
  </span>
</p>
<p>Wir haben dieselben drei Collections in beiden Formaten wiederhergestellt. Jede enthielt 10 Millionen Vektoren mit 768 Dimensionen.</p>
<table>
<thead>
<tr><th></th><th>Binlog-Format</th><th>Neues Snapshot-Format</th></tr>
</thead>
<tbody>
<tr><td>Wiederherstellungszeit</td><td>505 Sekunden</td><td>324 Sekunden</td></tr>
<tr><td>Wiederhergestellte Daten</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>Wiederhergestellte Indizes</td><td>Keine. Sie mussten noch neu aufgebaut werden.</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Getestet mit Milvus Backup 0.6.0 und Milvus 3.0.1.</em></p>
<p>Unter Milvus 3.0 verwendet Milvus Backup standardmäßig das Snapshot-Format. Diese Sicherungen benötigen mehr Speicherplatz, da sie die Indizes enthalten und auf denselben Speicherdienst wiederhergestellt werden müssen. Wenn Sie zu einem anderen Cloud-Anbieter wechseln, fügen Sie beim Erstellen der Sicherung <code translate="no">--format binlog</code> hinzu.</p>
<p>Unter Milvus 2.5 und 2.6 bleiben Sicherungen im Binlog-Format, aber Wiederherstellungen können trotzdem schneller sein. Milvus Backup 0.6.1 und höher fasst viele kleine Importaufträge zu weniger, größeren zusammen.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">Die Einrichtung ist einfacher</h3><p><strong>Eine übersichtlichere Konfigurationsdatei.</strong> Die Einstellungen sind jetzt nach ihrem Zweck gruppiert: die Verbindung zu Milvus, der von Milvus verwendete Speicher und der Ort, an dem Sicherungen abgelegt werden. Numerische Codes wurden durch Wörter ersetzt, sodass aus <code translate="no">tlsMode: 1</code> jetzt <code translate="no">tlsMode: server</code> wird. Wenn eine Einstellung nicht Ihren Erwartungen entspricht, zeigt Ihnen <code translate="no">config show</code> ihren Wert und woher er stammt.</p>
<p><strong>Voreinstellungen für häufige Aufgaben.</strong> Teilen Sie dem Befehl <code translate="no">create</code> mit, wofür die Sicherung gedacht ist, und er wählt die passenden Optionen aus:</p>
<ul>
<li><p><code translate="no">--for clone</code> kopiert Daten in einen anderen Cluster.</p></li>
<li><p><code translate="no">--for archive</code> bewahrt eine Sicherung langfristig auf, im Binlog-Format für die breiteste Kompatibilität.</p></li>
<li><p><code translate="no">--for secondary</code> richtet einen sekundären Cluster für die Replikation ein.</p></li>
</ul>
<p><strong>Fortschrittsbalken.</strong> Seit Milvus Backup 0.6.1 zeigen <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> und <code translate="no">migrate</code> ihren Fortschritt im Terminal an.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">So verwenden Sie Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Mit diesen Schritten sichern Sie eine Collection namens <code translate="no">demo_vectors</code> und stellen sie als Kopie wieder her, sodass das Original nicht verändert wird. Für die Wiederherstellung mit Indizes empfehlen wir Milvus 3.0.8 oder höher.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Schritt 1: Milvus Backup installieren</h3><p>Laden Sie die neueste Version von der <a href="https://github.com/zilliztech/milvus-backup/releases">Release-Seite</a> herunter, oder verwenden Sie Homebrew unter macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Schritt 2: Konfigurationsdatei einrichten</h3><p>Speichern Sie die <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">Beispielkonfiguration</a> als <code translate="no">backup-v2.yaml</code>. Tragen Sie dann Ihre Milvus-Adresse, den von Milvus verwendeten Speicher und den Ort ein, an dem Sicherungen gespeichert werden sollen.</p>
<p>Wenn Sie Milvus Backup bereits verwenden, konvertieren Sie stattdessen Ihre vorhandene Datei, wie im Abschnitt zur Aktualisierung unten beschrieben.</p>
<p>Prüfen Sie dann, ob Milvus Backup eine Verbindung zu Milvus und dem Speicher herstellen kann:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Schritt 3: Collection sichern</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Schritt 4: Eine Kopie wiederherstellen und prüfen</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Dadurch wird eine Collection namens <code translate="no">demo_vectors_recover</code> erstellt. Unter Milvus 2.x fügen Sie <code translate="no">--rebuild_index</code> hinzu, um die Indizes als Teil der Wiederherstellung neu aufzubauen.</p>
<p>Laden Sie die neue Collection, vergleichen Sie ihre Zeilenanzahl mit dem Original, und führen Sie einige Suchanfragen auf beiden aus. Notieren Sie die Zeit vom Start der Wiederherstellung bis zum ersten Suchergebnis, denn so lange würde eine tatsächliche Wiederherstellung dauern.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">So aktualisieren Sie auf Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die Aktualisierung von Milvus Backup ändert nichts an Ihrer Milvus-Datenbank, und Sie können weiterhin Ihre früheren Sicherungen wiederherstellen. Installieren Sie Milvus Backup 0.6 in einem separaten Verzeichnis und behalten Sie die alte Version, bis Sie die neue getestet haben.</p>
<p>Diese Schritte sind für Milvus Backup 0.5 geschrieben. Wenn Sie eine frühere Version verwenden, befolgen Sie dieselben Schritte und stellen Sie sicher, dass Sie eine Ihrer vorhandenen Sicherungen wiederherstellen können, bevor Sie umstellen.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Schritt 1: Konfigurationsdatei konvertieren</h3><p>Milvus Backup 0.6 kann Ihre vorhandene Konfigurationsdatei weiterhin lesen, aber die Unterstützung für das alte Format wird in einer späteren Version entfernt. Sie müssen nicht jede Einstellung manuell neu schreiben. Führen Sie stattdessen den Migrationsbefehl aus:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Dieser Befehl erzeugt eine neue Konfigurationsdatei und einen Migrationsbericht. Der Bericht listet alle Änderungen auf, die manuelle Anpassungen erfordern, beispielsweise Änderungen an Umgebungsvariablen. Das neue Format akzeptiert nur Anmeldedaten aus Umgebungsvariablen wie <code translate="no">MILVUS_USER</code> und <code translate="no">MILVUS_PASSWORD</code>. Verschieben Sie daher andere Einstellungen in die Datei.</p>
<p>Führen Sie nach der Migration den folgenden Befehl aus, um die effektive Konfiguration und die Herkunft jedes Werts zu sehen:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Wenn ein Wert von Ihren Erwartungen abweicht, prüfen Sie zunächst, ob eine Einstellung mit höherer Priorität ihn überschreibt. Die Einstellungen haben in der folgenden Reihenfolge Vorrang, von der höchsten zur niedrigsten:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Schritt 2: Skripte aktualisieren</h3><p>Milvus Backup 0.6 akzeptiert diese älteren Flags nicht mehr:</p>
<table>
<thead>
<tr><th>Befehl</th><th>Entfernte Flags</th><th>Stattdessen verwenden</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Drei Änderungen verursachen keinen Fehler. Prüfen Sie sie daher selbst:</p>
<ul>
<li><p>Bei <code translate="no">restore</code> verwendet <code translate="no">--filter</code> den Namen der neuen Collection, z. B. <code translate="no">demo_vectors_recover</code>, nicht den Namen des Originals.</p></li>
<li><p>Unter Milvus 3.0 verwenden neue Sicherungen das Snapshot-Format. Um das Binlog-Format beizubehalten, fügen Sie <code translate="no">--format binlog</code> hinzu.</p></li>
<li><p>Externe Collections werden bei der Sicherung übersprungen.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Schritt 3: Eine Collection testen, bevor Sie umstellen</h3><p>Sichern und stellen Sie mit der neuen Version eine einzelne Collection wieder her, indem Sie die Schritte im vorherigen Abschnitt befolgen. Sobald die wiederhergestellte Kopie korrekt aussieht, verschieben Sie Ihre geplanten Aufgaben auf Milvus Backup 0.6. Ihre früheren Sicherungen werden nicht in das Snapshot-Format konvertiert. Erstellen Sie daher für schnellere Wiederherstellungen eine neue Sicherung.</p>
<p>Der <a href="https://milvus.io/docs/milvus_backup_upgrade.md">Aktualisierungsleitfaden</a> enthält weitere Details, und die <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">Versionshinweise</a> listen jede Änderung auf. Wir arbeiten bereits daran, Snapshot-Wiederherstellungen noch schneller zu machen. Wenn Sie sich etwas Bestimmtes wünschen, <a href="https://github.com/zilliztech/milvus-backup/issues">sagen Sie es uns auf GitHub</a>.</p>
