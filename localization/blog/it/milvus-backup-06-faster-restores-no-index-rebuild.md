---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Ripristini più veloci, nessuna ricostruzione dell''indice'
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
  Milvus Backup 0.6 ripristina i tuoi indici insieme ai dati, così le collection
  sono pronte per essere caricate immediatamente. Scopri cosa c'è di nuovo, come
  usarlo e come effettuare l'aggiornamento.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Quando ripristini una raccolta Milvus, recuperare i dati è solo una parte dell’attesa. Gli indici devono essere ricostruiti prima che qualcuno possa effettuare ricerche e, su una raccolta di grandi dimensioni, l’operazione può richiedere molto tempo.</p>
<p><strong>Milvus Backup 0.6 salva i tuoi indici insieme ai tuoi dati.</strong> Su Milvus 3.0.1 e versioni successive, un ripristino riporta entrambi e la raccolta è pronta per essere caricata. Nel nostro test, i ripristini sono stati anche 1,6× più rapidi.</p>
<p>Milvus Backup 0.6 è anche più semplice da configurare, con un file di configurazione più chiaro e preimpostazioni per i job di backup più comuni.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Novità di Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">I tuoi indici tornano insieme ai tuoi dati</h3><p>Finora, Milvus Backup salvava i tuoi dati e la definizione di ciascun indice. Per ripristinare una raccolta, Milvus doveva importare i dati riga per riga e ricostruire gli indici. Milvus Backup 0.6 aggiunge un formato snapshot che include i file degli indici, quindi il ripristino richiede solo la copia dei file.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Ripristino da backup binlog rispetto a uno snapshot</span>
  </span>
</p>
<p>Abbiamo ripristinato le stesse tre raccolte in entrambi i formati. Ciascuna aveva 10 milioni di vettori con 768 dimensioni.</p>
<table>
<thead>
<tr><th></th><th>Formato binlog</th><th>Nuovo formato snapshot</th></tr>
</thead>
<tbody>
<tr><td>Tempo di ripristino</td><td>505 secondi</td><td>324 secondi</td></tr>
<tr><td>Dati ripristinati</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>Indici ripristinati</td><td>Nessuno. Dovevano ancora essere ricostruiti.</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Testato con Milvus Backup 0.6.0 e Milvus 3.0.1.</em></p>
<p>Su Milvus 3.0, Milvus Backup utilizza il formato snapshot per impostazione predefinita. Questi backup occupano più spazio perché includono gli indici e devono essere ripristinati sullo stesso servizio di archiviazione. Se ti stai spostando verso un provider cloud diverso, aggiungi <code translate="no">--format binlog</code> quando crei il backup.</p>
<p>Su Milvus 2.5 e 2.6, i backup restano nel formato binlog, ma i ripristini possono comunque essere più rapidi. Milvus Backup 0.6.1 e versioni successive combina molti piccoli job di importazione in un numero inferiore di job più grandi.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">La configurazione è più semplice</h3><p><strong>Un file di configurazione più chiaro.</strong> Le impostazioni sono ora raggruppate in base a ciò che controllano: la connessione a Milvus, lo storage utilizzato da Milvus e la posizione in cui vengono salvati i backup. I codici numerici sono diventati parole, quindi <code translate="no">tlsMode: 1</code> ora è <code translate="no">tlsMode: server</code>. Se un’impostazione non si comporta come previsto, <code translate="no">config show</code> ti comunica il suo valore e la sua provenienza.</p>
<p><strong>Preimpostazioni per i job comuni.</strong> Indica al comando <code translate="no">create</code> a cosa serve il backup e lui sceglie le opzioni giuste:</p>
<ul>
<li><p><code translate="no">--for clone</code> copia i dati in un altro cluster.</p></li>
<li><p><code translate="no">--for archive</code> conserva un backup a lungo termine, nel formato binlog per la massima compatibilità.</p></li>
<li><p><code translate="no">--for secondary</code> prepara un cluster secondario per la replica.</p></li>
</ul>
<p><strong>Barre di avanzamento.</strong> A partire da Milvus Backup 0.6.1, <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> e <code translate="no">migrate</code> mostrano lo stato di avanzamento nel terminale.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Come utilizzare Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Questi passaggi eseguono il backup di una raccolta chiamata <code translate="no">demo_vectors</code> e la ripristinano come copia, così l’originale non viene modificato. Per il ripristino con gli indici, consigliamo Milvus 3.0.8 o versioni successive.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Passaggio 1: installa Milvus Backup</h3><p>Scarica l’ultima versione dalla <a href="https://github.com/zilliztech/milvus-backup/releases">pagina delle release</a>, oppure usa Homebrew su macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Passaggio 2: imposta il file di configurazione</h3><p>Salva la <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">configurazione di esempio</a> come <code translate="no">backup-v2.yaml</code>. Poi inserisci l’indirizzo del tuo Milvus, lo storage utilizzato da Milvus e la posizione in cui salvare i backup.</p>
<p>Se usi già Milvus Backup, converti invece il file esistente, come descritto nella sezione sull’aggiornamento qui sotto.</p>
<p>Poi verifica che Milvus Backup possa connettersi a Milvus e allo storage:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Passaggio 3: esegui il backup della raccolta</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Passaggio 4: ripristina una copia e verificala</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Questo crea una raccolta denominata <code translate="no">demo_vectors_recover</code>. Su Milvus 2.x, aggiungi <code translate="no">--rebuild_index</code> per ricostruire gli indici come parte del ripristino.</p>
<p>Carica la nuova raccolta, confronta il numero di righe con quello dell’originale ed esegui alcune ricerche su entrambe. Prendi nota del tempo che intercorre dall’avvio del ripristino al primo risultato di ricerca, perché è la durata che richiederebbe un vero ripristino.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Come aggiornare a Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L’aggiornamento di Milvus Backup non modifica il tuo database Milvus e puoi comunque ripristinare i backup precedenti. Installa Milvus Backup 0.6 in una directory separata e conserva la versione precedente finché non hai testato quella nuova.</p>
<p>Questi passaggi sono pensati per Milvus Backup 0.5. Se usi una versione precedente, segui gli stessi passaggi e assicurati di poter ripristinare uno dei tuoi backup esistenti prima di passare alla nuova versione.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Passaggio 1: converti il tuo file di configurazione</h3><p>Milvus Backup 0.6 può ancora leggere il tuo file di configurazione esistente, ma il supporto per il vecchio formato verrà rimosso in una versione futura. Non è necessario riscrivere manualmente ogni impostazione. Esegui invece il comando di migrazione:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Questo comando genera un nuovo file di configurazione e un rapporto di migrazione. Il rapporto elenca le modifiche che richiedono interventi manuali, come le variazioni alle variabili d’ambiente. Il nuovo formato accetta solo credenziali da variabili d’ambiente, come <code translate="no">MILVUS_USER</code> e <code translate="no">MILVUS_PASSWORD</code>, quindi sposta le altre impostazioni nel file.</p>
<p>Dopo la migrazione, esegui il comando seguente per visualizzare la configurazione effettiva e l’origine di ciascun valore:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Se un valore differisce da quello atteso, verifica innanzitutto se un’impostazione con priorità più alta lo sovrascrive. Le impostazioni hanno precedenza nel seguente ordine, dalla priorità più alta a quella più bassa:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Passaggio 2: aggiorna i tuoi script</h3><p>Milvus Backup 0.6 non accetta più questi vecchi flag:</p>
<table>
<thead>
<tr><th>Comando</th><th>Flag rimossi</th><th>Usa invece</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Tre modifiche non generano errori, quindi verificale manualmente:</p>
<ul>
<li><p>Nel comando <code translate="no">restore</code>, <code translate="no">--filter</code> accetta il nuovo nome della raccolta, ad esempio <code translate="no">demo_vectors_recover</code>, non quello originale.</p></li>
<li><p>Su Milvus 3.0, i nuovi backup usano il formato snapshot. Per mantenere il formato binlog, aggiungi <code translate="no">--format binlog</code>.</p></li>
<li><p>Le raccolte esterne vengono saltate durante il backup.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Passaggio 3: testa una raccolta prima di passare alla nuova versione</h3><p>Esegui il backup e il ripristino di una singola raccolta con la nuova versione, seguendo i passaggi della sezione precedente. Quando la copia ripristinata risulta corretta, passa i tuoi job pianificati a Milvus Backup 0.6. I backup precedenti non vengono convertiti nel formato snapshot, quindi crea un nuovo backup per ripristini più rapidi.</p>
<p>La <a href="https://milvus.io/docs/milvus_backup_upgrade.md">guida all’aggiornamento</a> copre ulteriori dettagli e le <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">note di rilascio</a> elencano ogni modifica. Stiamo già lavorando per rendere ancora più rapidi i ripristini da snapshot. Se c’è qualcosa che vorresti vedere in futuro, <a href="https://github.com/zilliztech/milvus-backup/issues">diccelo su GitHub</a>.</p>
