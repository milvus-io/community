---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Sicherheitshinweis: PyMilvus Python SDK Lieferketten-Vorfall (3.0.6 und
  3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 und 3.1.0rc122 enthielten schädlichen Code. Wenn Sie eine
  dieser Versionen installiert haben, aktualisieren Sie auf 3.0.7 und bauen Sie
  alle betroffenen Umgebungen neu auf.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Zuletzt aktualisiert: 24. Dezember 2026</em></p>
<p>Am 22. Dezember 2026 hat eine unbefugte Partei über ein PyMilvus-CI-Konto zwei Versionen von PyMilvus, dem Python-SDK für Milvus, veröffentlicht, die bösartigen Code enthielten. Wir haben beide Versionen entfernt, die Anmeldedaten des Kontos rotiert und unsere Release-Kontrollen verstärkt.</p>
<p><strong>Nach unseren bisherigen Untersuchungen gibt es keine Hinweise darauf, dass der bösartige Code erfolgreich Daten übertragen hat.</strong></p>
<blockquote>
<p><strong>Wenn Sie <code translate="no">pymilvus==3.0.6</code> von PyPI oder <code translate="no">pymilvus==3.1.0rc122</code> von TestPyPI installiert haben, führen Sie ein Upgrade auf PyMilvus 3.0.7 durch und erstellen Sie betroffene Umgebungen neu.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Auswirkungen<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Betroffen</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), weniger als 40 Minuten lang verfügbar</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Quellinstallationen vom <code translate="no">master</code>-Branch zwischen 07:06 und 07:25 UTC am 22. Dezember</li>
</ul>
<p><strong>Nicht betroffen</strong></p>
<ul>
<li>Alle anderen PyMilvus-Versionen, einschließlich 2.6.x</li>
<li>Milvus-Server, einschließlich Server-Version 3.0.6</li>
<li>Java-, Go- und Node.js-SDKs</li>
</ul>
<p>Beim Importieren versuchen die betroffenen Versionen, Umgebungsvariablen und lokale Anmeldedaten für Cloud-Dienste, Git und KI-Tools zu lesen. Nach unserer Analyse führte ein Fehler im bösartigen Code dazu, dass er fehlschlug, bevor Daten gesendet wurden. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Unabhängige Sandbox-Tests von Upwind</a> kamen zu demselben Ergebnis.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Empfohlene Maßnahmen<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn Sie nie eine betroffene Version installiert haben, ist keine Aktion erforderlich. Andernfalls führen Sie die folgenden Schritte aus.</p>
<p><strong>1. Überprüfen Sie Ihre installierte Version.</strong> Importieren Sie PyMilvus nicht zur Überprüfung, da das Importieren einer betroffenen Version den bösartigen Code ausführt.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Überprüfen Sie auch Lockfiles, Container-Images und Build-Pipelines. Bibliotheken wie <code translate="no">langchain-milvus</code> können PyMilvus als Abhängigkeit installieren.</p>
<p><strong>2. Aktualisieren Sie auf 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Entfernen Sie verbleibende Kopien.</strong> Aktualisieren Sie Lockfiles, erstellen Sie betroffene Images und virtuelle Umgebungen neu und leeren Sie Paket-Caches und interne Mirror.</p>
<p><strong>4. Rotieren Sie Anmeldedaten als Vorsichtsmaßnahme.</strong> Wenn eine betroffene Version importiert wurde oder Sie sich nicht sicher sind, rotieren Sie alle Anmeldedaten, die aus dieser Umgebung zugänglich waren.</p>
<h2 id="Our-response" class="common-anchor-header">Unsere Reaktion<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben den Bericht am 22. Dezember um 07:41 UTC erhalten. Bis 08:02 UTC hatten wir beide Versionen entfernt und die Anmeldedaten des CI-Kontos rotiert.</p>
<p>Zum Zeitpunkt des Vorfalls löste das Erstellen eines GitHub-Releases die Veröffentlichung auf PyPI aus, ohne einen separaten Genehmigungsschritt. Jede Produktionsversion erfordert jetzt die Genehmigung durch einen benannten Maintainer, und Administratoren können diese Anforderung nicht umgehen. Wir haben außerdem eingeschränkt, wer Release-Tags erstellen, ändern oder löschen kann.</p>
<p>Eine detaillierte Zeitleiste finden Sie in den <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">PyMilvus-3.0.7-Versionshinweisen</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Überprüfung von PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben PyMilvus 3.0.7 aus dem nicht betroffenen <code translate="no">3.0</code>-Branch erstellt, beide Paketdateien gegen den Quellcode verifiziert und bestätigt, dass der bösartige Code nicht vorhanden ist. Verwenden Sie zur Überprüfung einer heruntergeladenen Datei den Befehl <code translate="no">python -m pip hash &lt;Datei&gt;</code> und vergleichen Sie den SHA-256-Wert.</p>
<table>
<thead>
<tr><th>Datei</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Technische Details<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Element</th><th>Details</th></tr>
</thead>
<tbody>
<tr><td>Netzwerkadresse</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>Bösartige Datei <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>OSV-ID</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Downloads von 3.0.6</td><td>2.624 laut <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">öffentlichen PyPI-Download-Daten</a>. Diese Zahl kann automatisierte Builds, Mirror und wiederholte Downloads enthalten. Sie entspricht nicht der Anzahl betroffener Benutzer.</td></tr>
</tbody>
</table>
<p>Hashes der betroffenen Pakete sind in <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub Issue #4037</a> aufgeführt. Wenn Ihre Logs eine Verbindung zur obigen Netzwerkadresse zeigen, behandeln Sie die Anmeldedaten in dieser Umgebung als kompromittiert und kontaktieren Sie uns.</p>
<h2 id="Contact" class="common-anchor-header">Kontakt<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bei Fragen oder zur Meldung eines vermuteten Kompromittierungsfalls senden Sie eine E-Mail an <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Bitte geben Sie keine Anmeldedaten oder andere sensible Daten in E-Mails oder öffentlichen GitHub Issues an.</p>
<p>Wir entschuldigen uns aufrichtig für diesen Vorfall und für die zusätzliche Arbeit, die er für unsere Benutzer verursacht hat. Wir danken Lidor Machluf und dem Sicherheitsforschungsteam von Upwind für ihren schnellen Bericht und ihre Analyse.</p>
