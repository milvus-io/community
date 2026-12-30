---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Avviso di sicurezza: incidente della catena di fornitura del PyMilvus Python
  SDK (3.0.6 e 3.1.0rc122)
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
  PyMilvus 3.0.6 e 3.1.0rc122 contenevano codice dannoso. Se hai installato una
  di queste versioni, esegui l'aggiornamento alla 3.0.7 e ricostruisci tutti gli
  ambienti interessati.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Ultimo aggiornamento: 24 dicembre 2026</em></p>
<p>Il 22 dicembre 2026, una parte non autorizzata ha utilizzato un account CI di PyMilvus per pubblicare due release di PyMilvus, l'SDK Python per Milvus, che contenevano codice dannoso. Abbiamo rimosso entrambe le release, ruotato le credenziali dell'account e rafforzato i nostri controlli sulle release.</p>
<p><strong>In base alle nostre indagini finora condotte, non abbiamo trovato prove che il codice dannoso abbia trasmesso con successo alcun dato.</strong></p>
<blockquote>
<p><strong>Se hai installato <code translate="no">pymilvus==3.0.6</code> da PyPI o <code translate="no">pymilvus==3.1.0rc122</code> da TestPyPI, aggiorna a PyMilvus 3.0.7 e ricostruisci tutti gli ambienti coinvolti.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impatto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Versioni interessate</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), disponibile per meno di 40 minuti</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Installazioni sorgente dal ramo <code translate="no">master</code> tra le 07:06 e le 07:25 UTC del 22 dicembre</li>
</ul>
<p><strong>Non interessate</strong></p>
<ul>
<li>Tutte le altre release di PyMilvus, incluse le 2.6.x</li>
<li>Il server Milvus, inclusa la versione server 3.0.6</li>
<li>Gli SDK Java, Go e Node.js</li>
</ul>
<p>Una volta importate, le versioni interessate tentano di leggere le variabili d'ambiente e le credenziali locali per servizi cloud, Git e strumenti di intelligenza artificiale. Nella nostra analisi, un errore nel codice dannoso ha fatto sì che fallisse prima di inviare dati. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">I test indipendenti in sandbox di Upwind</a> sono giunti alla stessa conclusione.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Azioni consigliate<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se non hai mai installato una versione interessata, non è necessaria alcuna azione. In caso contrario, completa i seguenti passaggi.</p>
<p><strong>1. Controlla la versione installata.</strong> Non importare PyMilvus per verificarla, perché importare una versione interessata esegue il codice dannoso.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Controlla anche i lockfile, le immagini dei container e le pipeline di build. Librerie come <code translate="no">langchain-milvus</code> potrebbero installare PyMilvus come dipendenza.</p>
<p><strong>2. Aggiorna alla versione 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Rimuovi le copie rimanenti.</strong> Aggiorna i lockfile, ricostruisci le immagini e gli ambienti virtuali interessati, e pulisci le cache dei pacchetti e i mirror interni.</p>
<p><strong>4. Ruota le credenziali come precauzione.</strong> Se è stata importata una versione interessata, o se non sei sicuro, ruota tutte le credenziali accessibili da quell'ambiente.</p>
<h2 id="Our-response" class="common-anchor-header">La nostra risposta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo ricevuto la segnalazione alle 07:41 UTC del 22 dicembre. Entro le 08:02 UTC, abbiamo rimosso entrambe le release e ruotato le credenziali dell'account CI.</p>
<p>Al momento dell'incidente, la creazione di una release GitHub attivava la pubblicazione su PyPI senza un passaggio di approvazione separato. Ora ogni release di produzione richiede l'approvazione di un maintainer designato e gli amministratori non possono aggirare questo requisito. Abbiamo anche limitato chi può creare, modificare o eliminare i tag delle release.</p>
<p>Per una cronologia dettagliata, consulta le <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">note di rilascio di PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Verifica di PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo costruito PyMilvus 3.0.7 dal ramo <code translate="no">3.0</code> non interessato, verificato entrambi i file del pacchetto rispetto al codice sorgente e confermato l'assenza del codice dannoso. Per verificare un file scaricato, esegui <code translate="no">python -m pip hash &lt;file&gt;</code> e confronta il valore SHA-256.</p>
<table>
<thead>
<tr><th>File</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Dettagli tecnici<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Elemento</th><th>Dettagli</th></tr>
</thead>
<tbody>
<tr><td>Indirizzo di rete</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>File dannoso <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>ID OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Download di 3.0.6</td><td>2.624, secondo i <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">dati di download pubblici di PyPI</a>. Questo conteggio può includere build automatizzate, mirror e download ripetuti. Non rappresenta il numero di utenti interessati.</td></tr>
</tbody>
</table>
<p>Gli hash dei pacchetti interessati sono elencati in <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a>. Se i tuoi log mostrano una connessione all'indirizzo di rete sopra indicato, considera compromesse le credenziali in quell'ambiente e contattaci.</p>
<h2 id="Contact" class="common-anchor-header">Contatti<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Per domande o per segnalare un sospetto compromesso, scrivi a <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Non includere credenziali o altri dati sensibili in email o in issue pubbliche su GitHub.</p>
<p>Ci scusiamo sinceramente per questo incidente e per il lavoro aggiuntivo che ha causato ai nostri utenti. Ringraziamo Lidor Machluf e il team di ricerca sulla sicurezza di Upwind per la loro tempestiva segnalazione e analisi.</p>
