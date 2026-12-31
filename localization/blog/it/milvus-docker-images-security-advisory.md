---
id: milvus-docker-images-security-advisory.md
title: Avviso di sicurezza per sei immagini Docker Milvus con tag latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Stiamo indagando su una segnalazione riguardante sei immagini Docker Hub con
  tag `latest`. Controlla i tuoi record di pull e le immagini in cache rispetto
  ai digest riportati prima di eseguirle.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 dicembre 2026 · Indagine in corso</em></p>
<p>Stiamo indagando su una segnalazione di push potenzialmente non autorizzati verso sei repository <code translate="no">milvusdb</code> su Docker Hub il 22–23 dicembre 2026. La segnalazione riguarda immagini Linux AMD64 (<code translate="no">linux/amd64</code>) con tag <code translate="no">latest</code>. Non abbiamo confermato in modo indipendente cosa contenessero le immagini segnalate o se abbiano esposto alcun dato.</p>
<p><strong>Se hai effettuato il pull, creato mirror, costruito a partire da, o eseguito una qualsiasi delle immagini seguenti dal 22 dicembre in poi, controlla i tuoi registri prima di riutilizzare tali immagini.</strong> Includi distribuzioni che non specificavano né un tag né un digest e che utilizzavano l'impostazione predefinita <code translate="no">latest</code>. Controlla anche i runner CI, i mirror del registro e le copie con tag modificati.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Quali immagini devo controllare?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le date sopra indicate si riferiscono a push segnalati. Non abbiamo stabilito una finestra di esposizione esatta. I digest sottostanti sono identificatori provenienti dalla segnalazione. Una corrispondenza richiede un'indagine.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (indice)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (indice)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (indice)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (indice)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (indice)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (manifesto)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul><p>Il 31 dicembre abbiamo verificato che tutti e sei i tag <code translate="no">latest</code> su Docker Hub puntavano a digest diversi da quelli riportati sopra. Un nuovo pull non può dirti quale immagine hai usato in precedenza. Le copie memorizzate nella cache e le immagini create da esse possono persistere dopo che un tag cambia.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Come verificare senza avviare un contenitore<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Conserva prima i tuoi registri.</strong> Tieni traccia dei log di pull, dei riferimenti alle immagini, dei registri di build CI, dei log di audit del registro e della cronologia di distribuzione. Evita di fare pull o di eseguire un'immagine sospetta per controllarla.</p></li>
<li><p><strong>Controlla le copie locali.</strong> Se usi Docker, elenca le immagini già presenti sull'host. Questo comando non esegue il pull né avvia le immagini. Un risultato vuoto non può escludere un uso precedente.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Confronta lo stesso tipo di digest.</strong> Un indice multi-piattaforma punta a manifest separati per ciascuna piattaforma. Un ID immagine Kubernetes o un ID immagine Docker locale possono differire dal digest dell'indice. Se hai solo un digest di piattaforma, usa il tuo registro o i registri di build per identificare l'indice padre. Un digest mancante o di tipo diverso lascia il risultato non risolto. Vedi <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">come funzionano i digest delle immagini Docker</a>.</p></li>
</ol><h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Cosa fare se trovi una corrispondenza o non puoi escludere l'esposizione<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Interrompi l'uso di qualsiasi copia che non puoi verificare. Per le nuove distribuzioni, utilizza un digest verificato rispetto a un record di rilascio attendibile.</p><ul>
<li><strong>Solo scaricato o memorizzato nella cache.</strong> Metti in quarantena la copia corrispondente e conserva i suoi metadati per le indagini. Un semplice pull non dimostra che un container sia stato eseguito.</li>
<li><strong>Utilizzato in una build.</strong> Identifica le immagini derivate e dove sono state distribuite. Ricostruiscile in un ambiente pulito. Se un passaggio della build ha eseguito codice dall'immagine, applica il passaggio successivo anche all'ambiente di build.</li>
<li><strong>Hai eseguito l'immagine, o non puoi escludere l'esecuzione.</strong> Coinvolgi il tuo team di sicurezza, isola i workload interessati e conserva le prove. Esamina i log di accesso, revoca o ruota le credenziali disponibili per quei workload e ridistribuisci da un'immagine verificata.</li>
</ul>
<p>Questa indagine è separata dall'avviso di sicurezza dell'SDK Python PyMilvus. Non abbiamo stabilito un collegamento tra le due segnalazioni.</p>
<h2 id="Contact" class="common-anchor-header">Contatti<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Invia un'email a <a href="mailto:security@zilliz.com">security@zilliz.com</a> con il nome dell'immagine, il digest, la piattaforma e l'orario approssimativo di pull o esecuzione, incluso il fuso orario. Ti preghiamo di omettere credenziali, log grezzi e altre informazioni sensibili. Aggiorneremo questa pagina man mano che verificheremo ulteriori dettagli.</p>
