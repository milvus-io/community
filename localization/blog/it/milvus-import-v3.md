---
id: milvus-import-v3.md
title: 'Milvus Import V3: importazioni bulk più veloci, meno richieste I/O'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 ha ridotto i tempi di importazione del 79% nel nostro test
  con 64 partizioni. Scopri come funziona e come eseguire l'aggiornamento.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>Perché Milvus impiega più tempo a importare gli stessi file Parquet quando aggiungi partizioni?</p>
<p>Se usi <code translate="no">tenant_id</code> come <a href="https://milvus.io/docs/use-partition-key.md">chiave di partizione</a>, potresti aver visto accadere questo. Controlli il job e il conteggio delle righe importate corrisponde al totale. Minuti dopo, lo stato dice ancora <code translate="no">Importing</code>. Con abbastanza file e partizioni, il job può persino fallire.</p>
<p>Abbiamo iniziato a vedere questi problemi quando le importazioni sono passate da pochi gigabyte a centinaia di gigabyte. A quel punto, molti team usavano decine o addirittura centinaia di partizioni in una singola <a href="https://milvus.io/docs/multi_tenancy.md">collection multi-tenant</a>. In Import V3, abbiamo riprogettato la pipeline di importazione in blocco per risolvere questi problemi. A partire da Milvus 3.0.7, Import V3 si attiva automaticamente quando il tuo cluster soddisfa i requisiti di versione. Ecco le novità:</p>
<ul>
<li><p><strong>Importazioni in blocco più veloci.</strong> Import V3 dedica meno tempo alla lettura dei file sorgente e riduce l'attesa dopo la scrittura dell'ultima riga. Nel nostro test con due shard e 64 partizioni, ha ridotto il tempo di importazione del 79%, da circa 84 minuti a 18 minuti. Anche con una singola partizione, la stessa importazione ha richiesto il 23% di tempo in meno.</p></li>
<li><p><strong>Meno segmenti piccoli e meno richieste di storage.</strong> Scriviamo i dati in batch più grandi, producendo meno segmenti piccoli e inviando meno richieste all'object storage. Se il tuo provider di storage addebita un costo per richiesta, questo può anche ridurre la fattura.</p></li>
<li><p><strong>Supporto migliore per importazioni grandi e multi-partizione.</strong> Nei nostri test, Import V3 ha completato job che in precedenza fallivano con un numero maggiore di partizioni, usando gli stessi file di input e le stesse risorse del cluster.</p></li>
</ul>
<p>Puoi continuare a usare gli stessi file e le stesse chiamate API. Import V3 fa parte di Milvus open-source, e il suo <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">documento di progettazione</a> su GitHub copre ogni fase in dettaglio.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Cosa è cambiato da Import V2 a Import V3<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Chiamiamo la pipeline di importazione bulk in Milvus 2.x <em>Import V2</em>. Funzionava bene quando le importazioni erano piccole e le collection avevano poche partizioni. Poiché entrambe sono cresciute, abbiamo dovuto ripensare a come organizzavamo e scrivevamo i dati.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Area</th><th>Import V2</th><th>Import V3</th><th>Cosa significa per te</th></tr>
</thead>
<tbody>
<tr><td>Pianificazione dei segmenti</td><td>Ogni task scrive i propri segmenti</td><td>I segmenti sono pianificati tra i task</td><td>Meno segmenti di piccole dimensioni</td></tr>
<tr><td>Archiviazione di oggetti</td><td>Scritture piccole e frequenti</td><td>Scritture più grandi e in batch</td><td>Meno richieste di archiviazione</td></tr>
<tr><td>Ordinamento</td><td>Ordina e riscrive i segmenti dopo l'importazione</td><td>Unisce frammenti preordinati</td><td>Meno attesa dopo la scrittura dell'ultima riga</td></tr>
<tr><td>Letture dei file Parquet</td><td>Due letture complete</td><td>Un controllo del footer e una lettura completa</td><td>Un passaggio in meno sui dati di origine</td></tr>
<tr><td>Metadati</td><td>Statistiche per ogni file e bucket</td><td>Conteggi di righe per file, intervalli di ID e assegnazioni dei frammenti</td><td>Le importazioni di grandi dimensioni evitano un limite sulla dimensione dei metadati</td></tr>
<tr><td>Risorse DataNode</td><td>Utilizzo di memoria inferiore</td><td>Utilizzo di memoria maggiore e file temporanei su disco</td><td>Prevedere memoria aggiuntiva e spazio su disco locale</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 legge ogni file Parquet due volte e riscrive ogni segmento. Import V3 legge ogni file una volta, raggruppa e ordina le righe durante il Reshard e unisce i frammenti ordinati in segmenti" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 legge ogni file Parquet due volte e riscrive ogni segmento. Import V3 legge ogni file una volta, raggruppa e ordina le righe durante il Reshard e unisce i frammenti ordinati in segmenti</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Più task possono ora contribuire a un segmento</h3><p>In V3, separiamo il lavoro di lettura dei file sorgente dalla decisione di quali righe vanno in ogni segmento. Questo rende il tempo di importazione meno sensibile al numero di partizioni.</p>
<p><strong>Allora perché in V2 importare gli stessi file in una collection con più partizioni richiedeva più tempo?</strong> In V2, DataCoord raggruppava i file sorgente per dimensione e assegnava ogni gruppo a un task di importazione separato. Ogni task leggeva i propri file e scriveva i propri segmenti.</p>
<p>La parte delicata è che un segmento può contenere solo righe appartenenti allo stesso shard e alla stessa partizione. Chiamiamo questa combinazione un <em>bucket</em>. Le righe dello stesso bucket possono essere distribuite su centinaia di file sorgente.</p>Supponiamo che tre attività di importazione abbiano ciascuna dati per gli stessi quattro bucket. Anche se un segmento per bucket sarebbe sufficiente, V2 scrive almeno 12 segmenti.<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Three tasks each write a separate segment for each of four buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Tre task scrivono ciascuno un segmento separato per ognuno dei quattro bucket</span>
  </span>
</p>
<p>Con più partizioni, ogni task ha più bucket a cui scrivere. Il suo buffer di scrittura viene diviso tra quei bucket, lasciando meno spazio per ciascuno. Di conseguenza, il task scarica batch più piccoli più frequentemente. La stessa quantità di dati può finire in molti più segmenti e richiedere molte più richieste di scrittura.</p>
<p>Buffer più grandi o meno task non risolverebbero il problema. Il problema era il tempismo: la V2 assegnava le righe ai bucket solo mentre ogni task stava scrivendo, dopo che i file sorgente erano già stati suddivisi tra task che non vedevano mai le righe degli altri.</p>
<p>Nella V3, i task leggono ancora i loro file in parallelo. Ma invece di scrivere direttamente nei segmenti, producono file intermedi chiamati <em>frammenti</em>.</p>
<p>Durante <strong>Reshard</strong>, ogni DataNode raggruppa le righe per bucket mentre legge i file sorgente. Quando il buffer di un bucket si riempie, il DataNode ordina le righe per chiave primaria, le codifica e carica il frammento in background mentre continua a leggere.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Rows from three files are grouped by bucket and sorted by primary key" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Le righe di tre file vengono raggruppate per bucket e ordinate per chiave primaria</span>
  </span>
</p>
<p>Se hai usato MapReduce, riconoscerai lo shuffle e il sort qui, con il bucket come chiave di raggruppamento.</p>
<p>Dopo l'ultimo caricamento, ogni task scrive un <em>manifest</em> che elenca il bucket, il numero di righe e la dimensione di ogni frammento. Solo allora DataCoord segna il task come completato.</p>
<p>Durante <strong>Planning</strong>, DataCoord raccoglie i manifest da tutti i task, raggruppa i frammenti per bucket e somma le loro dimensioni per determinare i confini dei segmenti.</p>
<p>Ad esempio, <strong>otto frammenti da 128 MB dello stesso bucket possono riempire un segmento da 1 GB</strong>, anche se sono stati prodotti da tre task diversi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Tre task producono 11 frammenti per il bucket B. Otto vanno nel primo segmento e tre nel successivo</span>
  </span>
</p>
<p>DataCoord assegna un ID univoco a ogni segmento pianificato. Non divide mai un frammento né lo condivide tra segmenti. Un frammento più grande del target ha il suo segmento.</p>
<p>In questo modo, la quantità di dati in ogni bucket determina come dimensioniamo i segmenti, indipendentemente da quanti task leggono i file sorgente.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Niente sort e riscrittura separati</h3><p>Quei frammenti hanno un altro vantaggio. Sono già ordinati per chiave primaria, l'ordine di cui Milvus ha bisogno per l'indicizzazione e la ricerca.</p>
<p>Questo ci riporta a un'altra domanda iniziale. <strong>Perché un job di importazione mostra ancora <code translate="no">Importing</code> quando il numero di righe importate corrisponde al totale?</strong></p>
<p>Nella V2, scrivevamo segmenti non ordinati. Una volta scritta l'ultima riga, dovevamo comunque rileggere ogni segmento, ordinarlo per chiave primaria e riscriverlo nello storage di oggetti. Chiamiamo questo passaggio <em>SortCompaction</em>.</p>
<p>L'ordinamento in sé richiedeva solo pochi secondi nei nostri test. La maggior parte del tempo serviva a spostare i dati. E più piccoli segmenti producevamo, più volte dovevamo ripetere quel processo.</p>
<p>Nella V3, ogni task di <strong>Import</strong> riceve un elenco di frammenti ordinati e li unisce in un singolo segmento usando un <em>k-way merge</em>.</p>
<p>Confrontiamo la riga successiva in ogni frammento e scriviamo quella con la chiave primaria più piccola. Questo ci consente di produrre un segmento ordinato senza caricare l'intero segmento in memoria.</p>
<p>Di default, uniamo fino a 128 frammenti alla volta. Per gruppi più grandi, uniamo a fasi e conserviamo i risultati intermedi su disco locale. Leggiamo ogni frammento dallo storage di oggetti solo una volta ed eliminiamo i file temporanei quando abbiamo finito.</p>
<p>Riusiamo anche lo scrittore di segmenti standard per assegnare timestamp, raccogliere statistiche sulla chiave primaria, costruire filtri di Bloom, suddividere i grandi valori <code translate="no">TEXT</code> in oggetti separati e registrare le frequenze dei termini per BM25.</p>
<p><strong>Il sort e la riscrittura separati sono spariti.</strong> Un job può ancora mostrare <code translate="no">Importing</code> mentre attende che gli indici finiscano di essere costruiti.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Una lettura completa per file Parquet</h3><p>Pianificare i segmenti dopo il Reshard ci fa risparmiare lavoro anche all'inizio di un'importazione.</p>
<p>Nella V2, leggevamo ogni file sorgente due volte. Il primo passaggio contava le righe e i byte in ogni bucket così DataCoord poteva pianificare i segmenti. Conservavamo queste statistiche, scartavamo le righe e rileggevamo il file durante l'importazione.</p>
<p>Nella V3, otteniamo la distribuzione effettiva dei dati dai manifest dei frammenti. Tutto ciò di cui abbiamo bisogno durante <strong>PreImport</strong> è il numero totale di righe per ogni file.</p>
<p>Per i file Parquet e NumPy, possiamo ottenerlo rispettivamente dal footer e dall'header del file. I file JSON e CSV richiedono ancora una scansione completa per contare le righe.</p>
<p><strong>Perché abbiamo ancora bisogno di PreImport?</strong></p><p>Milvus assegna a ogni riga un ID interno. Con AutoID abilitato, genera anche la chiave primaria. Se un'attività fallisce e un altro DataNode la riprova, entrambi devono assegnare gli stessi ID alle stesse righe.</p>
<p>Conoscere il numero di righe ci consente di riservare un intervallo di ID fisso per ogni file prima che Reshard inizi. Registriamo questi intervalli nel write-ahead log (WAL) e nei metadati del job, così ogni nuovo tentativo utilizza gli stessi ID.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Meno Errori per le Importazioni di Grandi Dimensioni</h3><p>L'eliminazione delle statistiche per bucket ha risolto anche un altro problema che abbiamo incontrato con le importazioni di grandi dimensioni.</p>
<p>In V2, DataCoord memorizzava queste statistiche in etcd, lo store di metadati per Milvus. La dimensione della tabella delle statistiche cresceva con il numero di file sorgente moltiplicato per il numero di bucket. Nel nostro test con 128 partizioni, la tabella superava il limite di 2 MB per una singola richiesta etcd e l'importazione falliva.</p>
<p>Ciò significava che l'aggiunta di partizioni da sola poteva causare il fallimento di un'importazione, anche se il dataset rimaneva esattamente lo stesso.</p>
<p>V3 elimina quella tabella. DataCoord deve solo tracciare il numero di righe e l'intervallo di ID di ogni file, insieme alla mappatura tra segmenti e frammenti. Questo elimina una causa di errore durante l'importazione di dati su centinaia di partizioni.</p>
<p><strong>Ma cosa succede se un nodo fallisce durante un merge?</strong></p>
<p>Un altro nodo può riprovare il merge utilizzando lo stesso piano di segmenti. DataCoord ignora i risultati tardivi dei tentativi precedenti, prevenendo invii duplicati. Gli errori di input, come un file che non corrisponde allo schema della collection, fanno comunque fallire l'intero job. Milvus non esegue il commit di un'importazione parziale.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Un Budget di Buffer Fisso con l'Aumentare del Numero di Partizioni</h3><p>Più partizioni significano anche più bucket da bufferizzare durante Reshard. Quanta memoria serve?</p>
<p>Il nostro obiettivo predefinito per un frammento è 128 MB. Con due shard e 1.024 partizioni, abbiamo 2.048 bucket. Se bufferizzassimo 128 MB per ogni bucket contemporaneamente, <strong>una singola attività richiederebbe 256 GB di memoria.</strong></p>
<p>Invece, assegniamo a ogni attività Reshard un budget di memoria fisso per il buffer delle righe. Finché i dati ci stanno e il nodo ha abbastanza memoria libera, tutto rimane in memoria.</p>
<p>Quando l'attività raggiunge il suo budget, scarica il buffer del bucket più grande su disco locale. Scegliere quello più grande libera la maggiore quantità di spazio mantenendo i buffer più piccoli in memoria.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="In questo esempio, 24 bucket condividono un budget di memoria di 2 GB. Il buffer più grande viene scaricato su disco locale per primo" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>In questo esempio, 24 bucket condividono un budget di memoria di 2 GB. Il buffer più grande viene scaricato su disco locale per primo</span>
  </span>
</p>
<p>Una volta che l'attività ha terminato di leggere i file sorgente, rilegge le righe scaricate, le ordina insieme alle righe rimanenti e scrive i frammenti. I file temporanei vengono eliminati dopo l'uso e cancellati al riavvio.</p>
<p>Il DataNode controlla anche la memoria disponibile dopo ogni batch e può scaricare prima se la memoria scarseggia.</p>
<p>Per controllare quante attività vengono eseguite contemporaneamente, DataCoord e il DataNode utilizzano la stessa stima di memoria per ogni attività. Quando le risorse sono limitate, le nuove attività attendono.</p>
<p><strong>Import V3 scambia memoria per meno richieste I/O.</strong> Nel nostro benchmark su DataNode con 32 GB di memoria, V3 ha raggiunto un picco di 26–30 GB per nodo, rispetto agli 11–26 GB della V2. Poiché il budget del buffer di ogni attività è fisso, quel picco non è cresciuto passando da 1 a 1.024 partizioni. Avrai bisogno anche di un po' di spazio su disco locale per le righe scaricate.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Benchmark dell'Importazione Bulk su 10 Configurazioni<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo testato Import V2 e V3 sullo stesso dataset e cluster. Attraverso 10 configurazioni, abbiamo variato solo il numero di shard e partizioni.</p>
<table>
<thead>
<tr><th>Configurazione del test</th><th>Valore</th></tr>
</thead>
<tbody>
<tr><td>Dimensione del dataset</td><td>Circa 111 GB</td></tr>
<tr><td>Numero di righe</td><td>Circa 38 milioni</td></tr>
<tr><td>File sorgente</td><td>1.100 file Parquet, inviati come 11 job di importazione</td></tr>
<tr><td>Schema</td><td>13 campi, incluso un campo <code translate="no">FLOAT16_VECTOR</code> a 512 dimensioni con un indice <code translate="no">FLAT</code></td></tr>
<tr><td>DataNode</td><td>10, ciascuno con 8 core CPU e 32 GB di memoria</td></tr>
<tr><td>Shard</td><td>1 o 2</td></tr>
<tr><td>Partizioni</td><td>Da 1 a 1.024, utilizzando una chiave di partizione</td></tr>
<tr><td>Dimensione target del segmento</td><td>1 GB</td></tr>
<tr><td>Tempo di importazione</td><td>Dall'inizio alla fine, dall'invio a <code translate="no">Completed</code>, inclusa la creazione dell'indice</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">79% di Tempo di Importazione in Meno con 64 Partizioni</h3><p>Con due shard e 64 partizioni, Import V3 ha ridotto il tempo di importazione del 79%, da circa 84 minuti a circa 18 minuti.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shard × partizioni</th><th>Import V2</th><th>Import V3</th><th>Tempo risparmiato</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5.058 s</td><td>1.069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>Non riuscita</td><td>1.075 s</td><td>—</td></tr>
<tr><td>2 × 1.024</td><td>Non riuscita</td><td>1.036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Tempo di importazione per tutte le 10 configurazioni. Le barre tratteggiate sono stime per le due importazioni V2 non riuscite</span>
  </span>
</p>
<p>In tutte le 10 configurazioni, Import V3 ha completato ogni importazione in circa 10–18 minuti, anche quando il numero di partizioni è aumentato da 1 a 1.024. Nelle otto configurazioni completate da V2, V3 ha ridotto il tempo di importazione dal 14% al 79%. Con 128 e 1.024 partizioni, V2 non è riuscita a completare l'importazione. V3 ha terminato entrambe le importazioni in meno di 18 minuti.</p>
<p>Il test con 64 partizioni ha anche mostrato quanto i dati potessero risultare frammentati. In V2, gli 1.100 file sono stati suddivisi in più di una dozzina di attività di importazione e ogni attività scriveva in tutti e 128 i bucket. Data la distribuzione dei dati e la nostra dimensione target di 1 GB per segmento, ogni bucket richiedeva solo uno o due segmenti, circa 200 in totale. V3 ne ha scritti 256, due per bucket. V2 ne ha prodotti circa 2.000, con una media di soli 64 MB ciascuno.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">98% in meno di richieste di Object Storage</h3><p>Nonostante la differenza nei tempi di importazione, entrambe le versioni hanno trasferito circa la stessa quantità di dati. Ciascuna ha letto circa 130 GB e scritto circa 215 GB.</p>
<p>La differenza stava nel numero di richieste necessarie. Con due shard e 64 partizioni, il totale è sceso da <strong>circa 2,17 milioni di richieste a 43.000</strong>, una riduzione di circa il 98%. V2 scriveva i propri dati in piccoli lotti su 2.000 segmenti, per poi rileggere e riscrivere ogni segmento durante la SortCompaction. V3 scriveva frammenti fino a 128 MB e leggeva ciascuno di essi una sola volta, durante il merge.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shard × partizioni</th><th>Tipo di richiesta</th><th>Import V2</th><th>Import V3</th><th>Riduzione</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Lettura</td><td>115.000</td><td>18.000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>Scrittura</td><td>77.000</td><td>23.000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>Lettura</td><td>1.300.000</td><td>21.000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>Scrittura</td><td>870.000</td><td>22.000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>Richieste di lettura S3 (a sinistra) e richieste di scrittura (a destra). Le barre tratteggiate mostrano le stime per le due importazioni V2 non riuscite</span>
  </span>
</p>
<p>Nei nostri test con due shard, aumentando il numero di partizioni da 4 a 64, le richieste di lettura di V3 sono passate da 17.000 a 21.000, mentre le richieste di scrittura sono rimaste stabili intorno a 22.000.</p>
<p>Con 1.024 partizioni, V3 ha effettuato più richieste di lettura e scrittura che con 64: circa 104.000 letture e 59.000 scritture. Un segmento non può estendersi su più bucket, quindi 2.048 bucket significavano almeno 2.048 segmenti, la maggior parte ben al di sotto di 1 GB. Ciononostante, le due importazioni sono terminate più o meno nello stesso tempo.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Abilitare e verificare Import V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A partire da <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>, Import V3 viene abilitato automaticamente quando il cluster soddisfa i requisiti di versione. Puoi continuare a utilizzare gli stessi file e le stesse chiamate API.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Aggiornamento a Import V3</h3><p><strong>Prima di eseguire l'aggiornamento, verifica la memoria disponibile e lo spazio su disco locale su ogni DataNode.</strong> Le impostazioni predefinite dovrebbero funzionare per la maggior parte delle distribuzioni.</p>
<ul>
<li><p><strong>Memoria.</strong> Con <code translate="no">reshardResidentBucketCap</code> impostato su 16 e <code translate="no">fragmentSizeInMB</code> impostato su 128, ogni attività Reshard ha un budget di buffer di 2 GB (16 × 128 MB). Includendo i buffer di scrittura e il margine, stimiamo <strong>5–6 GB di memoria per attività</strong>.</p></li>
<li><p><strong>Disco locale.</strong> In un test separato, abbiamo importato 40 GB di dati su 128 bucket su nodi con 8 GB e 16 GB di memoria. I job sono stati completati con successo, scrivendo circa 40–55 GB di dati temporanei su disco. Controlla l'utilizzo del disco con il tuo carico di lavoro prima di dimensionare il volume.</p></li>
</ul><p><strong>Per un aggiornamento standard, lascia <code translate="no">dataCoord.import.enableImportV3</code> impostato su <code translate="no">auto</code>.</strong> Una volta che tutti i DataNodes, StreamingNodes e DataCoords online sono stati in esecuzione con Milvus 3.0.7 o versioni successive per un minuto, i nuovi import di file usano V3. I processi già in corso continuano con la loro versione originale.</p>
<blockquote>
<p><strong>Importante.</strong> L'attivazione è unidirezionale. Una volta che Import V3 è attivo, non puoi tornare a V2 o effettuare il downgrade a una versione incompatibile. Se per ora devi rimanere su V2, imposta <code translate="no">dataCoord.import.enableImportV3</code> su <code translate="no">false</code> prima che V3 si attivi.</p>
</blockquote>
<p>Se gli import bulk fanno parte del tuo flusso di lavoro di produzione, controlla la compatibilità delle versioni ed esegui un import rappresentativo su un cluster di test prima dell'aggiornamento.</p>
<p>L'impostazione seguente forza l'attivazione di V3 e salta il controllo della versione. Usala solo dopo aver confermato che ogni DataNode, StreamingNode e DataCoord supporta V3.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Esegui e verifica un import</h3>
<p><strong>Se usi già l'import bulk</strong>, esegui il tuo script esistente su una collezione di test. Mantieni gli stessi file, il numero di shard, il numero di partizioni e le impostazioni degli indici per poter confrontare i tempi di import prima e dopo l'aggiornamento.</p>
<p><strong>Se sei nuovo all'import bulk</strong>, crea una collezione, <a href="https://milvus.io/docs/prepare-source-data.md">prepara i tuoi dati</a> in modo che corrispondano al suo schema, e carica i file nell'object storage. Poi <a href="https://milvus.io/docs/import-data.md">invia un job di import</a>.</p>
<p>In entrambi i casi, salva l'ID del job e usalo per verificare due cose.</p>
<ol>
<li><p><strong>Quale versione è stata eseguita?</strong> Nei log di DataCoord, cerca il tuo ID job accanto a <code translate="no">import v3 planning packed segment plans</code>. In Milvus 3.0.7 e 3.0.8, questo <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">messaggio INFO</a> conferma che il job ha raggiunto la pianificazione V3. L'API di avanzamento di per sé non riporta la versione dell'import.</p></li>
<li><p><strong>L'import è riuscito?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Controlla l'avanzamento dell'import</a> e attendi <code translate="no">Completed</code>. Verifica il numero di righe e confronta il tempo trascorso con la tua esecuzione precedente. Se il job restituisce <code translate="no">Failed</code>, controlla il campo <code translate="no">reason</code>.</p></li>
</ol>
<p>Se i tuoi import sono rallentati o hanno iniziato a fallire man mano che hai aggiunto più partizioni, aggiorna un cluster di test a Milvus 3.0.7 o successivo e riesegui uno di essi. Ci piacerebbe sapere com'è andata. Condividi i tuoi numeri prima e dopo con la <a href="https://milvus.io/community">community di Milvus</a>.</p>
