---
id: milvus-docker-images-security-advisory.md
title: Sicherheitshinweis für sechs Milvus-Docker-Images mit dem Tag „latest"
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Wir untersuchen einen Bericht über sechs Docker-Hub-Images, die mit „latest“
  getaggt sind. Überprüfen Sie vor dem Ausführen Ihre Pull-Aufzeichnungen und
  zwischengespeicherten Images anhand der gemeldeten Digests.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31. Dezember 2026 · Untersuchung läuft</em></p>
<p>Wir untersuchen einen Bericht über möglicherweise unbefugte Pushes auf sechs <code translate="no">milvusdb</code>-Repositories auf Docker Hub vom 22.–23. Dezember 2026. Der Bericht betrifft Linux-AMD64-Images (<code translate="no">linux/amd64</code>) mit dem Tag <code translate="no">latest</code>. Wir haben nicht unabhängig bestätigt, was die gemeldeten Images enthielten oder ob sie Daten offengelegt haben.</p>
<p><strong>Wenn Sie ab dem 22. Dezember eines der unten aufgeführten Images gezogen, gespiegelt, daraus gebaut oder ausgeführt haben, prüfen Sie Ihre Aufzeichnungen, bevor Sie diese Images erneut verwenden.</strong> Schließen Sie Bereitstellungen ein, die weder ein Tag noch einen Digest angegeben haben und standardmäßig auf <code translate="no">latest</code> zurückgegriffen haben. Prüfen Sie auch CI-Runner, Registry-Mirrors und neu getaggte Kopien.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Welche Images sollte ich prüfen?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die obigen Daten beziehen sich auf gemeldete Pushes. Wir haben kein genaues Expositionsfenster festgelegt. Die folgenden Digests sind Kennungen aus dem Bericht. Eine Übereinstimmung erfordert eine Untersuchung.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (Index)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (Index)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (Index)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (Index)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (Index)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (Manifest)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Am 31. Dezember haben wir bestätigt, dass alle sechs <code translate="no">latest</code>-Tags auf Docker Hub auf andere Digests zeigten als die oben genannten. Ein neuer Pull kann Ihnen nicht sagen, welches Image Sie zuvor verwendet haben. Zwischengespeicherte Kopien und daraus erstellte Images können bestehen bleiben, nachdem sich ein Tag geändert hat.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">So prüfen Sie, ohne einen Container zu starten<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Bewahren Sie zuerst Ihre Aufzeichnungen auf.</strong> Bewahren Sie Pull-Logs, Image-Referenzen, CI-Build-Aufzeichnungen, Registry-Audit-Logs und Bereitstellungsverlauf auf. Vermeiden Sie es, ein verdächtiges Image zu ziehen oder auszuführen, um es zu prüfen.</p></li>
<li><p><strong>Prüfen Sie lokale Kopien.</strong> Wenn Sie Docker verwenden, listen Sie die bereits auf dem Host vorhandenen Images auf. Dieser Befehl zieht oder startet keine Images. Ein leeres Ergebnis kann eine frühere Verwendung nicht ausschließen.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Vergleichen Sie denselben Digest-Typ.</strong> Ein Multi-Plattform-Index verweist auf separate Plattform-Manifeste. Eine Kubernetes-Image-ID oder eine lokale Docker-Image-ID kann sich vom Index-Digest unterscheiden. Wenn Sie nur einen Plattform-Digest haben, verwenden Sie Ihre Registry- oder Build-Aufzeichnungen, um den übergeordneten Index zu identifizieren. Ein fehlender oder anderer Digest-Typ lässt das Ergebnis ungeklärt. Siehe <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">So funktionieren Docker-Image-Digests</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Was zu tun ist, wenn Sie eine Übereinstimmung finden oder eine Offenlegung nicht ausschließen können<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Stellen Sie die Verwendung jeder Kopie ein, die Sie nicht verifizieren können. Verwenden Sie für neue Bereitstellungen einen Digest, der anhand eines vertrauenswürdigen Release-Datensatzes verifiziert wurde.</p><ul>
<li><strong>Nur gepullt oder zwischengespeichert.</strong> Stellen Sie die entsprechende Kopie unter Quarantäne und bewahren Sie ihre Metadaten für die Untersuchung auf. Ein Pull allein belegt nicht, dass ein Container ausgeführt wurde.</li>
<li><strong>In einem Build verwendet.</strong> Ermitteln Sie abgeleitete Images und wo sie bereitgestellt wurden. Bauen Sie sie in einer sauberen Umgebung neu. Wenn ein Build-Schritt Code aus dem Image ausgeführt hat, wenden Sie den nächsten Schritt auch auf die Build-Umgebung an.</li>
<li><strong>Das Image ausgeführt haben oder die Ausführung nicht ausschließen können.</strong> Beziehen Sie Ihr Sicherheitsteam ein, isolieren Sie betroffene Workloads und bewahren Sie Beweismittel auf. Prüfen Sie die Zugriffsprotokolle, widerrufen oder rotieren Sie Zugangsdaten, die für diese Workloads verfügbar waren, und stellen Sie die Workloads von einem verifizierten Image aus erneut bereit.</li>
</ul>
<p>Diese Untersuchung ist unabhängig von dem <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">Sicherheitshinweis zum PyMilvus Python SDK</a>. Wir haben keine Verbindung zwischen den beiden Berichten festgestellt.</p>
<h2 id="Contact" class="common-anchor-header">Kontakt<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Senden Sie eine E-Mail an <a href="mailto:security@zilliz.com">security@zilliz.com</a> mit dem Image-Namen, dem Digest, der Plattform und der ungefähren Pull- oder Ausführungszeit, einschließlich der Zeitzone. Bitte lassen Sie Zugangsdaten, Rohprotokolle und andere vertrauliche Informationen weg. Wir werden diese Seite aktualisieren, sobald wir weitere Details verifiziert haben.</p>
