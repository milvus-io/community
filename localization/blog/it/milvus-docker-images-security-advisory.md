---
id: milvus-docker-images-security-advisory.md
title: >-
  Controlla se hai utilizzato un'immagine Docker Milvus con tag 'latest' tra il
  22 e il 31 dicembre 2026.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Some Milvus Docker images tagged “latest” contained credential-stealing code
  between December 22 and 31, 2026. If you used only official version tags, no
  action is needed.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Ultimo aggiornamento: 31 dicembre 2026. Le nostre indagini sono in corso.</em></p>
<p>Tra il 22 e il 31 dicembre 2026, un soggetto non autorizzato ha pubblicato immagini dannose nei repository <code translate="no">milvusdb</code> su Docker Hub con il tag <code translate="no">latest</code>. Le immagini contengono codice che ruba le credenziali. Abbiamo ripristinato i tag <code translate="no">latest</code> entro le 02:52:45 UTC del 31 dicembre.</p>
<p><strong>Se hai utilizzato solo tag di versione ufficiali, come <code translate="no">milvusdb/milvus:v3.0.8</code>, non è necessaria alcuna azione.</strong> Non abbiamo trovato codice dannoso nelle immagini con tag di versione che abbiamo controllato.</p>
<blockquote>
<p><strong>Se hai eseguito un'immagine <code translate="no">latest</code> interessata durante questo periodo, o non puoi escluderlo, ferma il container e ruota ogni credenziale a cui potrebbe aver avuto accesso.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impatto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Interessate:</strong> immagini <code translate="no">linux/amd64</code> scaricate con il tag <code translate="no">latest</code>, o senza tag, dalle <strong>09:08 UTC del 22 dicembre alle 02:52:45 UTC del 31 dicembre 2026</strong>.</p>
<table>
<thead>
<tr><th>Immagine</th><th>Stato</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Codice dannoso confermato</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Codice dannoso confermato</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Codice dannoso confermato</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Codice dannoso confermato</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Segnalata, non ancora confermata. Trattala come interessata</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Segnalata, non ancora confermata. Trattala come interessata</td></tr>
</tbody>
</table>
<p>Il ripristino dei tag non modifica le immagini che hai già. Le copie in cache, i mirror interni, i tag privati creati da <code translate="no">latest</code>, le immagini costruite su di esso e i container in esecuzione possono ancora contenere il codice dannoso.</p>
<p><strong>Cache Docker Hub di Google:</strong> all'ultimo controllo del 31 dicembre, <code translate="no">mirror.gcr.io</code> serviva ancora un'immagine dannosa per <code translate="no">milvusdb/milvus-backup:latest</code>. Google Kubernetes Engine e Cloud Build controllano questa cache prima di Docker Hub. Usa un tag di versione invece di <code translate="no">latest</code>.</p>
<p><strong>Cosa fa il codice:</strong> il programma dannoso si avvia con il container, raccoglie le credenziali e le invia a un server esterno. Ripete questa operazione circa ogni sei ore. Cerca:</p>
<ul>
<li>Variabili d'ambiente, incluse chiavi API e password</li>
<li>File di configurazione di Milvus e file <code translate="no">.env</code></li>
<li>File delle credenziali AWS, Google Cloud e Azure, e credenziali temporanee dal servizio di metadati AWS o Google Cloud</li>
<li>Token degli account di servizio Kubernetes, file kubeconfig e qualsiasi Secret che l'account di servizio può leggere</li>
</ul>
<p>Nell'immagine <code translate="no">milvusdb/milvus</code> che abbiamo analizzato, non abbiamo trovato codice per il controllo remoto o l'evasione dal container. Le credenziali rubate potrebbero comunque dare a un attaccante l'accesso ad altri sistemi.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Azioni consigliate<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. Controlla le tue immagini senza eseguirle.</strong> Questo comando elenca le immagini Docker locali che contengono le impostazioni del programma dannoso, incluse la maggior parte delle immagini costruite sopra una interessata.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Su Kubernetes, elenca le immagini in uso e confrontale con i digest riportati in <a href="#Technical-details">Dettagli tecnici</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Un risultato vuoto copre solo ciò che è presente ora. Controlla anche i log di pull, i registri CI, i mirror del registry e la cronologia delle distribuzioni fino al 22 dicembre.</p><p><strong>2. Contenere i workload interessati.</strong> Conserva il digest dell'immagine e i log per le tue indagini, quindi arresta i container interessati. Se hai solo eseguito il pull di un'immagine e non l'hai mai eseguita, rimuovila da host, cache e mirror.</p>
<p><strong>3. Ruota le credenziali.</strong> Ruota tutto ciò a cui il container poteva accedere, incluse le chiavi API, le password di database e object storage, le credenziali cloud e i token degli account di servizio Kubernetes. <strong>Se hai eseguito <code translate="no">milvus-operator:latest</code>, considera esposto ogni Secret che il relativo account di servizio poteva leggere, il che può includere l'intero cluster.</strong></p>
<p><strong>4. Ridistribuisci da un tag di versione.</strong> Ricostruisci qualsiasi immagine che utilizzava un'immagine interessata come base. Fissa le immagini a un tag di versione o a un digest verificato ed evita <code translate="no">latest</code>.</p>
<p><strong>5. Esamina i tuoi log a partire dal 22 dicembre.</strong> Cerca connessioni all'indirizzo di rete riportato di seguito, utilizzi inattesi di credenziali cloud e richieste che elencano i Secret di Kubernetes.</p>
<h2 id="Our-response" class="common-anchor-header">La nostra risposta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo ricevuto la segnalazione alle 01:09 UTC del 31 dicembre e abbiamo ripristinato tutti e sei i tag <code translate="no">latest</code> entro le 02:52:45 UTC dello stesso giorno. Abbiamo poi esaminato le immagini con tag di versione e rintracciato quando i file dannosi sono stati caricati.</p>
<table>
<thead>
<tr><th>Ora (UTC)</th><th>Evento</th></tr>
</thead>
<tbody>
<tr><td>22 dicembre, 09:08</td><td>Primo file dannoso caricato per <code translate="no">milvus</code></td></tr>
<tr><td>22 dicembre, 09:53–09:55</td><td>File dannosi caricati per <code translate="no">milvus</code> (seconda versione), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> e <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 dicembre, 10:50</td><td>Seconda versione dannosa caricata per <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 dicembre, 02:52</td><td>Tutti e sei i tag <code translate="no">latest</code> ripristinati</td></tr>
</tbody>
</table>
<p>Stiamo ancora indagando su come il soggetto non autorizzato abbia ottenuto l'accesso. L'<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">incidente di PyMilvus</a> è iniziato anch'esso il 22 dicembre. Non abbiamo stabilito se i due siano collegati.</p>
<h2 id="Technical-details" class="common-anchor-header">Dettagli tecnici<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indicatore</th><th>Valore</th></tr>
</thead>
<tbody>
<tr><td>File dannoso</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Variabile d'ambiente</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Indirizzo di rete</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>Lo SHA-256 del file nell'immagine <code translate="no">milvusdb/milvus</code> che abbiamo analizzato è <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. L'hash può differire in altre immagini.</p>
<p><strong>Digest delle immagini.</strong> I tuoi strumenti potrebbero mostrare il digest dell'indice o il digest <code translate="no">linux/amd64</code>. Non eseguire il pull di queste immagini per verificarle.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, prima versione<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, seconda versione<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, prima versione<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, seconda versione<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Index (segnalato): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (segnalato)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (segnalato)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Questo elenco potrebbe non essere completo. Un digest non elencato non dimostra che un'immagine sia sicura se proveniva da <code translate="no">latest</code> durante il periodo interessato.</p>
<h2 id="Contact" class="common-anchor-header">Contatti<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Per segnalare una corrispondenza o un sospetto compromesso, scrivi a <a href="mailto:security@zilliz.com">security@zilliz.com</a> con il nome dell'immagine, il digest e l'ora approssimativa di utilizzo. Non includere credenziali o altri dati sensibili nelle email o nei problemi pubblici su GitHub.</p>
<p>Ci scusiamo sinceramente per questo incidente e per il lavoro che ha creato per i nostri utenti. Aggiorneremo questa pagina non appena avremo maggiori informazioni.</p>
