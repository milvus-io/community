---
id: milvus-patch-roundup-307.md
title: >-
  <blockquote>Riepilogo delle patch di Milvus 3.0: Le novità fino alla
  3.0.7</blockquote>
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
  Esamina gli aggiornamenti Milvus 3.0.1–3.0.7 relativi a StructArray, raccolte
  esterne e ricerca ibrida, insieme alle correzioni di produzione e alle
  considerazioni sull'aggiornamento.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Milvus 3.0.1 attraverso 3.0.7 ha reso più semplice aggiornare ed evolvere gli StructArray, cercare vettori sparsi e record annidati direttamente da file esterni, e ottimizzare la ricerca ibrida con fusione del rango reciproco ponderata e ri-classificazione. Questo riepilogo copre anche le correzioni per risultati di query mancanti o obsoleti e uno scenario di perdita di dati con Pulsar, oltre a filtraggio più veloce, failover più rapido, miglioramenti nella costruzione degli indici e cosa verificare prima dell'aggiornamento. Puoi trovare l'elenco completo nelle <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">note di rilascio</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Aggiorna i valori all'interno di uno StructArray nativo<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 ha introdotto <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> per dati con relazioni genitore-figlio. Supponiamo che ogni prodotto in un catalogo di shopping contenga un elenco di record di varianti, ciascuno con il proprio SKU, embedding dell'immagine, colore, taglia e quantità in magazzino. StructArray mantiene i dati di ciascun figlio in una struct, annidata come elenco sotto il genitore. Un filtro a livello di elemento può quindi richiedere che rosso e grande corrispondano nello stesso record. Lo stesso modello si applica a documenti con più passaggi o prodotti con più immagini.</p>
<p>Una volta modellati i record in questo modo, la domanda successiva è come mantenerli aggiornati. Due patch aiutano.</p>
<ul>
<li><strong>Aggiorna un elemento o un valore (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Gli aggiornamenti parziali possono sostituire un elemento Array esistente, un elemento StructArray completo o un singolo valore figlio all'interno di un elemento StructArray. Ad esempio, se una giacca si esaurisce nel secondo record, sostituisci <code translate="no">records[1].stock</code> con <code translate="no">0</code> senza inviare gli altri record.</li>
<li><strong>Aggiungi o rimuovi sottocampi (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> Puoi aggiungere sottocampi nullable allo <code translate="no">StructArray</code> esistente, oppure rimuovere uno che hai dismesso. Le varianti esistenti restituiscono NULL per questo sottocampo finché non le aggiorni. Ad esempio, dopo aver aggiunto il sottocampo <code translate="no">material</code>, impostalo su <code translate="no">"gore-tex"</code> per le varianti realizzate con quel tessuto.</li>
</ul>
<p>Gli SDK hanno le proprie versioni di rilascio. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> ha aggiunto <code translate="no">FieldOp.path_replace()</code> e la documentazione all'epoca raccomandava di abbinarlo a Milvus 3.0.6. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> ha aggiunto <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Cerca più dati già presenti nei tuoi file esterni<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 ha introdotto le <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">Collezioni Esterne</a> (External Collections) per consentire ai team di indicizzare e cercare dati nell'object storage senza dover prima copiare i record sorgente in una collezione nativa. Due patch hanno ampliato i tipi di campi che Milvus può utilizzare da questi file.</p>
<ul>
<li><strong>Vettori sparsi precalcolati (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> Se il tuo processo di embedding scrive già vettori sparsi in Parquet, Lance o Vortex, Milvus può indicizzare colonne compatibili direttamente da questi file. <a href="https://github.com/milvus-io/milvus/pull/53894">Supporto per vettori sparsi</a></li>
<li><strong>Record annidati (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> Una collezione esterna può mappare un elenco compatibile di record su un campo StructArray di Milvus. Supponiamo che ogni documento nel tuo file Parquet abbia un elenco di passaggi con testo e numeri di pagina e che la tua applicazione debba restituire il testo del passaggio e la corrispondente citazione di pagina. Milvus non solo può fornire tutto questo, ma ti consente di scegliere quali campi figlio esporre, preservando il loro ordine e l'abbinamento. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Mapping dei campi annidati</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Traccia un risultato ibrido dalla candidatura alla classifica finale<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Un acquirente cerca <strong>“TrailPro 7 rain jacket.”</strong> Una ricerca per parole chiave mette la TrailPro al primo posto perché il nome del modello corrisponde. Una ricerca vettoriale favorisce una giacca concorrente descritta come “all-weather shell”. Quale dovrebbe vedere prima l'acquirente?</p>
<p>Milvus 3.0 ha introdotto le <a href="https://milvus.io/docs/function-chain-reference.md">Catene di Funzioni</a> (Function Chains), che consentono di specificare una sequenza di passaggi di classificazione all'interno di una singola richiesta di ricerca. Due patch ti danno il controllo su come le liste si fondono e su dove avviene la ri-classificazione.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Pondera maggiormente una lista (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> Milvus ha aggiunto la <a href="https://github.com/milvus-io/milvus/pull/52891">fusione del rango reciproco</a> ponderata. La RRF standard combina le liste utilizzando il rango di ciascun prodotto all'interno di ciascuna lista. La versione ponderata ti consente di regolare quanto ciascuna lista influenza la classifica finale. Per una query che contiene un nome di modello esatto, puoi pesare più alta la lista delle parole chiave, così TrailPro rimane in cima invece di essere superata da “all-weather shell”.</li>
<li><strong>Ri-classifica prima e dopo la fusione (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Milvus ha esteso le <a href="https://github.com/milvus-io/milvus/pull/53541">Catene di Funzioni alla ricerca ibrida</a>. Puoi ri-classificare prima i risultati vettoriali, unirli con i risultati per parole chiave, quindi applicare un ri-classificatore finale alla lista combinata. Milvus esegue tutte queste fasi in una singola richiesta, quindi la tua applicazione non ha più bisogno di codice per passare i risultati intermedi da una fase all'altra.</li>
</ul>
<p>Insieme, queste funzionalità ti permettono di decidere cosa vede prima l'acquirente e di mantenere questa logica all'interno della richiesta di ricerca anziché nella tua applicazione.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Correzioni di produzione che possono modificare i risultati delle query<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Ricerche per chiave primaria e confronti di campi:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> ha corretto due casi in cui le query potevano non trovare righe corrispondenti. Uno riguardava le ricerche per chiave primaria su segmenti ordinati. L'altro riguardava i filtri che confrontano due campi su segmenti in crescita.</li>
<li><strong>Entità eliminate durante il recupero:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> ha corretto un problema di recupero in cui la riproduzione fuori ordine delle eliminazioni poteva lasciare entità eliminate visibili nei risultati di ricerca o query.</li>
<li><strong>Scritture confermate con Pulsar come WAL:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> ha corretto uno scenario di passaggio di canale che poteva causare la perdita di dati confermati. La correzione modifica la modalità di accesso predefinita del producer Pulsar in <code translate="no">exclusive</code> e richiede <strong>Pulsar 2.8.0 o successivo</strong>.</li>
<li><strong>Aggiornamenti progressivi da 2.6 a 3.0:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> ha corretto un errore <code translate="no">count(*)</code> durante gli aggiornamenti progressivi e un problema separato in cui i processi di importazione avviati prima dell'aggiornamento potevano bloccarsi al 99%.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Filtri più veloci, failover più rapido e migliore costruzione degli indici<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Filtraggio:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> ha ridotto la contesa della CPU nel percorso di filtraggio scalare. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> ha ottimizzato i filtri <code translate="no">ARRAY_LENGTH</code>. Nel carico di lavoro riportato nelle note di rilascio, il throughput è salito da <strong>102 a 270 QPS</strong>.</li>
<li><strong>Recupero dai guasti:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> ha corretto i crash dei coordinator causati da guasti transitori di etcd. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> ha ridotto il timeout predefinito di keepalive gRPC da <strong>20 secondi a 2 secondi</strong>, aiutando Milvus a rilevare un nodo non raggiungibile e a passare a una replica sana più rapidamente quando un nodo perde alimentazione o connettività di rete.</li>
<li><strong>Pianificazione DataNode e costruzione degli indici:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> utilizza i requisiti stimati di CPU e memoria per pianificare le attività DataNode. Inoltre, mette in pipeline la preparazione, la costruzione e il caricamento dei dati degli indici, consentendo a queste fasi di sovrapporsi.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Prima dell'aggiornamento<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Autorizzazioni REST e di importazione (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Se i tuoi client utilizzano le route REST legacy (<code translate="no">/api/v1/*</code>) sulla porta delle metriche, migra queste chiamate all'API REST v2 o a un SDK gRPC. Se importi backup binlog (<code translate="no">backup=true</code>) o segmenti L0, assicurati che il ruolo che esegue questi processi abbia il privilegio <code translate="no">ImportBinlog</code> a livello di cluster.</li>
<li><strong>Consistenza limitata:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> aumenta la finestra di obsolescenza predefinita da <strong>5 secondi a 60 secondi</strong>. Verifica l'impostazione se la tua applicazione dipende dalla visibilità dei dati scritti di recente entro la precedente finestra predefinita.</li>
<li><strong>Import V3:</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> abilita Import V3 automaticamente. Una volta abilitato, non può essere disattivato. Se le importazioni fanno parte del tuo flusso di lavoro di produzione, includi un processo rappresentativo nella validazione dell'aggiornamento.</li>
</ul>
<p>Stai pianificando un aggiornamento o provando una di queste funzionalità? Prenota una sessione di <a href="https://milvus.io/office-hours">Milvus Office Hours</a> per discutere della tua configurazione, oppure fai una domanda nella community <a href="https://milvus.io/slack">Slack</a>.</p>
