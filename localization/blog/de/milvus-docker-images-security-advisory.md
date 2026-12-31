---
id: milvus-docker-images-security-advisory.md
title: >-
  Sicherheitshinweis: Milvus Docker-Images mit dem Tag „latest“ (22.–31.
  Dezember 2026)
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security Advisory: Milvus Docker Images Tagged latest'
desc: >-
  Einige mit „latest" gekennzeichnete Milvus-Docker-Images enthielten zwischen
  dem 22. und 31. Dezember 2026 Code zum Stehlen von Anmeldeinformationen. Wenn
  Sie ausschließlich offizielle Versionstags verwendet haben, ist kein
  Handlungsbedarf erforderlich.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Zuletzt aktualisiert: 31. Dezember 2026. Unsere Untersuchung läuft noch.</em></p>
<p>Zwischen dem 22. und 31. Dezember 2026 hat eine unbefugte Partei bösartige Images unter dem Tag <code translate="no">latest</code> in die <code translate="no">milvusdb</code>-Repositorys auf Docker Hub gepusht. Die Images enthalten Code, der Anmeldeinformationen stiehlt. Wir haben die <code translate="no">latest</code>-Tags bis 02:52:45 UTC am 31. Dezember wiederhergestellt.</p>
<p><strong>Wenn Sie nur offizielle Versionstags wie <code translate="no">milvusdb/milvus:v3.0.8</code> verwendet haben, ist kein Handeln erforderlich.</strong> Wir haben in den von uns geprüften versionierten Images keinen bösartigen Code gefunden.</p>
<blockquote>
<p><strong>Wenn Sie in diesem Zeitraum ein betroffenes <code translate="no">latest</code>-Image ausgeführt haben oder dies nicht ausschließen können, stoppen Sie den Container und rotieren Sie alle Anmeldeinformationen, auf die er zugreifen konnte.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Auswirkung<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Betroffen:</strong> <code translate="no">linux/amd64</code>-Images, die mit dem Tag <code translate="no">latest</code> oder ohne Tag zwischen <strong>09:08 UTC am 22. Dezember und 02:52:45 UTC am 31. Dezember 2026</strong> gezogen wurden.</p>
<table>
<thead>
<tr><th>Image</th><th>Status</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Bösartiger Code bestätigt</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Bösartiger Code bestätigt</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Bösartiger Code bestätigt</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Bösartiger Code bestätigt</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Uns gemeldet, noch nicht bestätigt. Als betroffen behandeln</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Uns gemeldet, noch nicht bestätigt. Als betroffen behandeln</td></tr>
</tbody>
</table>
<p>Das Wiederherstellen der Tags ändert nichts an Images, die Sie bereits haben. Zwischengespeicherte Kopien, interne Spiegel, private Tags, die aus <code translate="no">latest</code> erstellt wurden, darauf basierende Images und laufende Container können weiterhin den bösartigen Code enthalten.</p>
<p><strong>Was der Code tut:</strong> Das bösartige Programm startet mit dem Container, sammelt Anmeldeinformationen und sendet sie an einen externen Server. Dies wiederholt es etwa alle sechs Stunden. Es sucht nach:</p>
<ul>
<li>Umgebungsvariablen, einschließlich API-Schlüssel und Passwörter</li>
<li>Milvus-Konfigurationsdateien und <code translate="no">.env</code>-Dateien</li>
<li>AWS-, Google Cloud- und Azure-Anmeldedateien sowie temporäre Anmeldeinformationen vom AWS- oder Google Cloud-Metadatendienst</li>
<li>Kubernetes-Service-Account-Tokens, kubeconfig-Dateien und alle Secrets, die der Service-Account lesen kann</li>
</ul>
<p>In dem von uns analysierten <code translate="no">milvusdb/milvus</code>-Image haben wir keinen Code für Fernsteuerung oder Container-Escape gefunden. Die gestohlenen Anmeldeinformationen könnten einem Angreifer dennoch Zugriff auf andere Systeme verschaffen.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Empfohlene Maßnahmen<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. Überprüfen Sie Ihre Images, ohne sie auszuführen.</strong> Mit diesem Befehl werden lokale Docker-Images aufgelistet, die die Einstellungen des bösartigen Programms enthalten, einschließlich der meisten Images, die auf einem betroffenen Image basieren.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Listen Sie bei Kubernetes die verwendeten Images auf und vergleichen Sie sie mit den Digests unter <a href="#Technical-details">Technische Details</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Ein leeres Ergebnis deckt nur den aktuellen Stand ab. Überprüfen Sie außerdem Pull-Logs, CI-Aufzeichnungen, Registry-Spiegel und den Bereitstellungsverlauf bis zum 22. Dezember.</p>
<p><strong>2. Betroffene Workloads eindämmen.</strong> Bewahren Sie den Image-Digest und die Logs für Ihre Untersuchung auf und stoppen Sie dann die betroffenen Container. Wenn Sie ein Image nur gezogen und nie ausgeführt haben, entfernen Sie es von Hosts, Caches und Spiegeln.</p><p><strong>3. Zugangsdaten rotieren.</strong> Rotieren Sie alles, was der Container erreichen konnte, einschließlich API-Schlüssel, Datenbank- und Objektspeicher-Passwörter, Cloud-Anmeldedaten und Kubernetes-Serviceaccount-Tokens. <strong>Wenn Sie <code translate="no">milvus-operator:latest</code> ausgeführt haben, behandeln Sie jedes Secret, das der zugehörige Serviceaccount lesen konnte, als offengelegt – das kann den gesamten Cluster umfassen.</strong></p>
<p><strong>4. Von einem Versionstag aus neu bereitstellen.</strong> Erstellen Sie alle Images neu, die ein betroffenes Image als Basis verwendet haben. Pinnen Sie Images auf einen Versionstag oder einen verifizierten Digest und vermeiden Sie <code translate="no">latest</code>.</p>
<p><strong>5. Überprüfen Sie Ihre Logs ab dem 22. Dezember.</strong> Achten Sie auf Verbindungen zur unten angegebenen Netzwerkadresse, unerwartete Nutzung von Cloud-Anmeldedaten und Anforderungen, die Kubernetes-Secrets auflisten.</p>
<h2 id="Our-response" class="common-anchor-header">Unsere Reaktion<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben den Bericht am 31. Dezember um 01:09 UTC erhalten und alle sechs <code translate="no">latest</code>-Tags bis 02:52:45 UTC am selben Tag wiederhergestellt. Anschließend haben wir die versionierten Images überprüft und zurückverfolgt, wann die schädlichen Dateien hochgeladen wurden.</p><table>
<thead>
<tr><th>Zeit (UTC)</th><th>Ereignis</th></tr>
</thead>
<tbody>
<tr><td>22. Dezember, 09:08</td><td>Erste schädliche Datei hochgeladen für <code translate="no">milvus</code></td></tr>
<tr><td>22. Dezember, 09:53–09:55</td><td>Schädliche Dateien hochgeladen für <code translate="no">milvus</code> (zweite Version), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> und <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23. Dezember, 10:50</td><td>Zweite schädliche Version hochgeladen für <code translate="no">milvus-backup</code></td></tr>
<tr><td>31. Dezember, 02:52</td><td>Alle sechs <code translate="no">latest</code>-Tags wiederhergestellt</td></tr>
</tbody>
</table>
<p>Wir untersuchen weiterhin, wie die unbefugte Partei Zugang erlangt hat. Der <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">PyMilvus-Vorfall</a> begann ebenfalls am 22. Dezember. Wir haben nicht festgestellt, ob die beiden miteinander verbunden sind.</p>
<h2 id="Technical-details" class="common-anchor-header">Technische Details<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indikator</th><th>Wert</th></tr>
</thead>
<tbody>
<tr><td>Schädliche Datei</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Umgebungsvariable</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Netzwerkadresse</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table><p>Die SHA-256-Datei des von uns analysierten <code translate="no">milvusdb/milvus</code>-Images lautet <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. Der Hash kann in anderen Images abweichen.</p>
<p><strong>Image-Digests.</strong> Ihre Tools zeigen möglicherweise entweder den Index-Digest oder den <code translate="no">linux/amd64</code>-Digest an. Ziehen Sie diese Images nicht, um sie zu überprüfen.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, erste Version<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, zweite Version<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, erste Version<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, zweite Version<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Index (gemeldet): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (gemeldet)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (gemeldet)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Diese Liste ist möglicherweise nicht vollständig. Ein Digest, der nicht aufgeführt ist, beweist nicht, dass ein Image sicher ist, wenn es im betroffenen Zeitraum von <code translate="no">latest</code> stammt.</p>
<h2 id="Contact" class="common-anchor-header">Kontakt<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Um einen Treffer oder einen mutmaßlichen Kompromittierungsfall zu melden, senden Sie eine E-Mail an <a href="mailto:security@zilliz.com">security@zilliz.com</a> mit dem Image-Namen, dem Digest und dem ungefähren Zeitpunkt der Verwendung. Bitte geben Sie keine Anmeldedaten oder andere sensible Daten in E-Mails oder öffentlichen GitHub-Issues an.</p>
<p>Wir entschuldigen uns aufrichtig für diesen Vorfall und für die Arbeit, die er unseren Nutzern bereitet hat. Wir danken Shiv von Superloom, dass er uns die bösartigen Docker-Images gemeldet hat. Wir werden diese Seite aktualisieren, sobald wir mehr wissen.</p>
