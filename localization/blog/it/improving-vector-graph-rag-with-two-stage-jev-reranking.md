---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Migliorare il Vector Graph RAG con il reranking Jev a due stadi
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  Vector Graph RAG combina il recupero multi-hop in Milvus con il re-ranking Jev
  a due stadi per migliorare il richiamo delle evidenze e il tradeoff osservato
  tra qualità e latenza.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>In <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLM nella ricerca agentica</a>, abbiamo testato Jev, un modello che restituisce decisioni strutturate, su compiti come decidere quando un agente di ricerca dovrebbe fermarsi e riordinare le proprie memorie. Queste valutazioni avvengono di frequente in un flusso di lavoro di ricerca, dove l'applicazione spesso necessita solo di un punteggio o di una risposta sì/no.</p>
<p>Questa volta, abbiamo continuato quel lavoro in <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, il nostro progetto open-source per il recupero multi-hop con Milvus. Esso memorizza entità, relazioni e passaggi di origine in Milvus, collegati tramite ID. La ricerca vettoriale trova i punti di partenza, e le ricerche per ID espandono il grafo collegato senza richiedere un database a grafo separato.</p>
<p>Il progetto originale offriva già un forte recupero multi-hop con un singolo passaggio di selezione delle relazioni tramite LLM. Volevamo preservare quella qualità di recupero riducendo al contempo il tempo di riordinamento. La nostra prima integrazione di Jev manteneva intatte le ricerche Milvus e l'espansione del grafo; l'ultima versione valuta anche i passaggi di origine restituiti da quelle relazioni.</p>
<p>Ora abbiamo integrato una pipeline Jev a due stadi nel progetto. Jev prima seleziona le relazioni, poi classifica i loro passaggi di origine insieme ai candidati provenienti dalla ricerca vettoriale diretta. Su MuSiQue e 2Wiki, la pipeline aggiornata ha migliorato il Recall@5 medio di Jev 1.13 di 6,03 punti percentuali. Jev 1.14 a due stadi ha raggiunto l'86,61%, il valore più alto tra le configurazioni che abbiamo confrontato.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">Cosa cambia con il riordinamento Jev a due stadi<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La pipeline aggiornata mantiene la stessa ricerca di entità, ricerca di relazioni ed espansione del grafo. Jev effettua poi due serie di valutazioni.</p>
<p><strong>Lo stadio 1 seleziona le relazioni.</strong> Jev assegna un punteggio alle relazioni espanse rispetto alla domanda. Deve preservare le connessioni che conducono alle prove, incluse le relazioni intermedie che da sole non possono rispondere alla domanda. Recuperiamo le fonti di quelle relazioni e le uniamo ai passaggi trovati tramite la ricerca vettoriale diretta. Dopo la deduplicazione, entrambi i percorsi di recupero contribuiscono al pool di passaggi candidati.</p>
<p><strong>Lo stadio 2 classifica i passaggi.</strong> Jev valuta i passaggi candidati completi e assegna un punteggio a quanto essi aiutano a rispondere alla domanda. Usiamo quei punteggi per ordinare i risultati finali del recupero.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Come i due stadi di Jev si inseriscono in Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il recupero multi-hop deve collegare fatti che possono essere distribuiti tra passaggi diversi ed espressi con nomi differenti. Un passaggio pertinente può essere difficile da trovare se la domanda omette l'entità che lo collega alla risposta. Vector Graph RAG combina la ricerca semantica con le relazioni tra entità, così il recupero può seguire queste connessioni.</p>
<p>Durante l'indicizzazione, estraiamo entità e relazioni dal testo di origine. Entità, relazioni e passaggi sono memorizzati separatamente in Milvus e collegati tramite ID. Gli embedding di entità e relazioni supportano le ricerche di similarità iniziali; le ricerche per ID seguono poi le connessioni del grafo e recuperano il loro testo di origine.</p>
<p>Questo offre al progetto un vantaggio architetturale pratico: il database vettoriale contiene anche il grafo logico. Il recupero di prove multi-hop usa Milvus sia per la ricerca di similarità sia per le ricerche di dati collegati, senza aggiungere un database a grafo separato.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG memorizza il suo grafo logico in Milvus e combina la ricerca vettoriale con l'espansione basata su ID per recuperare prove collegate.</p>
<p>Consideriamo una domanda come:</p>
<p><em>Quali effetti collaterali dovrebbero essere considerati per il trattamento di prima linea del diabete di tipo 2?</em></p>
<p>Supponiamo che il corpus identifichi la metformina come trattamento di prima linea in un passaggio e descriva i suoi effetti avversi in un altro. La domanda non nomina mai la metformina. Il recupero deve identificare il farmaco, poi seguire le sue connessioni per trovare le prove sugli effetti collaterali.</p>
<p>I primi quattro passaggi sotto descrivono il percorso di recupero originale. Le modifiche di Jev sono indicate dove si applicano, seguite dal passaggio aggiunto di classificazione dei passaggi.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Recuperare entità e relazioni di partenza</h3><p>Il sistema estrae le entità dalla domanda e cerca entità corrispondenti. In parallelo, usa l'intera domanda per cercare relazioni pertinenti. Entrambe le ricerche usano la similarità vettoriale. In questo esempio, le entità "diabete di tipo 2" e "effetti avversi", insieme a una relazione come "il diabete influisce sulla glicemia", diventano i punti di partenza per l'espansione.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Le ricerche di entità e relazioni stabiliscono punti di partenza complementari per l'espansione del grafo.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Espandere il sottografo</h3><p>Le ricerche per ID seguono le connessioni registrate sulle entità e relazioni recuperate. Dalle entità del diabete e degli effetti avversi, l'espansione può raggiungere la metformina e le relazioni che collegano il farmaco alla condizione e ai suoi effetti collaterali. Un altro salto può includere la storia dello sviluppo. Il farmaco non nominato ora è nell'ambito del recupero, insieme a rami che potrebbero richiedere un filtraggio.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>L'espansione del grafo scopre il farmaco non nominato e ulteriori relazioni collegate tramite le ricerche per ID.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Selezionare le relazioni che aiutano a rispondere alla domanda</h3><p>La pipeline originale invia la domanda e le relazioni candidate espanse a un LLM in un unico passaggio di selezione. Mantiene la relazione di trattamento R1 e la relazione di effetti avversi R2, filtrando rami come la storia dello sviluppo del farmaco e gli effetti sulla glicemia. Le connessioni intermedie utili rimangono disponibili per condurre il recupero alle prove. Il collegamento che identifica la metformina è una di queste connessioni.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Un singolo passaggio di selezione delle relazioni mantiene le connessioni di trattamento ed effetti avversi richieste dalla domanda.</p>
<p>Nella configurazione a due stadi, il primo stadio di Jev assume questo stesso compito di selezione delle relazioni.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Recuperare i passaggi di origine</h3><p>Il sistema segue le relazioni selezionate fino ai loro passaggi di origine. In questo esempio, R1 punta a P01 e P03, mentre R2 punta a P02. Quegli ID conducono al testo originale, che diventa prova per la generazione della risposta. Le relazioni del grafo guidano il recupero fino ai passaggi che le supportano.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Le relazioni selezionate conducono al testo di origine attraverso gli ID dei passaggi memorizzati in Milvus.</p>
<p>L'intero percorso di recupero usa Milvus per entità, relazioni e passaggi. Collega le prove attraverso più salti prima di effettuare un singolo passaggio di selezione delle relazioni, così può recuperare fatti collegati senza un ciclo iterativo di ricerca agentica.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Unire e riordinare i passaggi di origine con Jev</h3><p>Abbiamo anche individuato un'opportunità dopo la selezione delle relazioni. R1 potrebbe recuperare sia P01, una panoramica del trattamento, sia P03, un passaggio incentrato sulla storia dello sviluppo. Entrambi supportano la relazione selezionata, ma il loro valore per rispondere alla domanda sugli effetti collaterali è diverso.</p>
<p>Filtrare la relazione relativa alla storia dello sviluppo non rimuove necessariamente P03: esso può comunque essere una fonte per la relazione di trattamento mantenuta R1. Valutare i passaggi stessi offre alla pipeline un altro modo per migliorare la classificazione finale delle prove.</p>
<p>Nella ricetta di benchmark congelata, manteniamo fino a 64 relazioni ed espandiamo le loro fonti in ordine round-robin. Intervalliamo quei passaggi con i primi 10 risultati del recupero diretto, deduplichiamo per testo completo e limitiamo il pool a 16 passaggi. Jev assegna un punteggio ai passaggi completi; i pareggi conservano l'ordine esistente.</p>
<p>Nell'esempio, il recupero dal grafo restituisce P01, P02 e P03. La ricerca vettoriale diretta trova di nuovo P02 e aggiunge P04. La deduplicazione lascia questi quattro passaggi:</p>
<table>
<thead>
<tr><th><strong>Passaggio</strong></th><th><strong>Recuperato tramite</strong></th><th><strong>Prove nel passaggio</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Relazione selezionata</td><td>Identifica il trattamento di prima linea</td></tr>
<tr><td>P02</td><td>Relazione e ricerca diretta</td><td>Descrive gli effetti avversi</td></tr>
<tr><td>P03</td><td>Relazione selezionata</td><td>Discute la storia dello sviluppo</td></tr>
<tr><td>P04</td><td>Ricerca vettoriale diretta</td><td>Fornisce precauzioni sul farmaco</td></tr>
</tbody>
</table>
<p>Jev ora assegna un punteggio ai quattro passaggi rispetto alla domanda. P02 dovrebbe classificarsi in alto perché affronta direttamente la domanda. P01 stabilisce a quale farmaco si riferisce la domanda, e P04 aggiunge precauzioni pertinenti. P03 può scendere nella classifica anche se rimane una fonte legittima per la relazione di trattamento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Il secondo stadio classifica i passaggi uniti in base al loro contenuto. I punteggi mostrati qui sono illustrativi.</p>
<p>Il ruolo di Jev qui è il riordinamento. Continuiamo a usare gli LLM per l'estrazione di triplette dai documenti durante l'ingestione, l'estrazione delle entità della domanda e la generazione della risposta finale.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Valutazione dalla pipeline originale al Jev a due stadi<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">La pipeline originale offriva già un recall elevato</h3><p>Nella valutazione originale su tre dataset del progetto, Vector Graph RAG ha raggiunto un <strong>Recall@5 medio dell'87,8%</strong>, la media più alta tra i metodi confrontati. Il confronto storico includeva NV-Embed-v2 all'80,2% e HippoRAG 2 all'87,1%.</p>
<table>
<thead>
<tr><th><strong>Configurazione storica</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Media</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69,7%</td><td>94,5%</td><td>76,5%</td><td>80,2%</td></tr>
<tr><td>HippoRAG 2</td><td>74,7%</td><td>96,3%</td><td>90,4%</td><td>87,1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73,0%</td><td>96,3%</td><td>94,1%</td><td>87,8%</td></tr>
</tbody>
</table>
<p>Questi <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">risultati storici</a> stabiliscono la qualità di recupero del progetto originale. I risultati del Jev a due stadi presentati più avanti in questo articolo coprono MuSiQue e 2Wiki e hanno una propria media su due dataset.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">La prima integrazione di Jev ha mantenuto intatta l'architettura di recupero</h3><p>Con il percorso di recupero multi-hop in atto, abbiamo esaminato il tempo dedicato alla selezione delle relazioni. Le ricerche vettoriali e le ricerche per ID erano relativamente veloci. L'LLM doveva comunque leggere e valutare l'insieme di relazioni espanse, che poteva contenere centinaia o migliaia di candidati, prima di restituire la sua selezione.</p>
<p>Il nostro primo esperimento con Jev ha preservato le ricerche, l'espansione del grafo e le ricerche dei passaggi. Abbiamo cambiato solo il riordinatore delle relazioni, inviando a Jev la domanda e le relazioni candidate e usando i suoi giudizi strutturati per classificarle e filtrarle. Questo ci ha permesso di testare un modello decisionale all'interno della stessa architettura di recupero basata su Milvus.</p>
<p>In quella precedente valutazione su MuSiQue e HotpotQA, Jev ha superato GPT-4o-mini ma è rimasto indietro rispetto a GPT-5-mini, con un divario maggiore sulle domande multi-hop più difficili di MuSiQue. La configurazione LLM più forte rimaneva un'opzione di recupero efficace; il compito successivo era migliorare la configurazione Jev mantenendo la scoperta di prove basata sul grafo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Il confronto precedente su MuSiQue e HotpotQA mostra le configurazioni di Vector Graph RAG usate nel primo esperimento con Jev.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Recall a due stadi e tempo API aggiuntivo del modello</h3><p>Il confronto attuale copre 1.000 domande ciascuno da MuSiQue e 2Wiki, con uguale peso dato ai due dataset. Il Recall@5 misura la quota di prove di supporto reali trovate nei primi cinque risultati recuperati. Misura il recupero delle prove, indipendentemente dalla generazione della risposta.</p>
<p>Questa è una valutazione separata dall'esperimento precedente su MuSiQue e HotpotQA descritto nel post precedente. La tabella include le esecuzioni del progetto delle configurazioni di Vector Graph RAG e gli aggregati di base pubblicati per NV-Embed-v2 e HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Configurazione di recupero</strong></th><th><strong>Recall@5 medio</strong></th><th><strong>Tempo aggiuntivo del modello API</strong></th><th><strong>Base di misurazione</strong></th></tr>
</thead>
<tbody>
<tr><td>Recupero vettoriale semplice con NV-Embed-v2</td><td>73,10%</td><td>0 s</td><td>Nessuna chiamata aggiuntiva</td></tr>
<tr><td>HippoRAG 2</td><td>82,55%</td><td>≈8,25 s</td><td>Riferimento</td></tr>
<tr><td>Vector Graph RAG con GPT-6 Luna</td><td>82,70%</td><td>5,35 s</td><td>Misurato</td></tr>
<tr><td>Vector Graph RAG con DeepSeek V4.1 Flash</td><td>83,34%</td><td>10,97 s</td><td>Misurato</td></tr>
<tr><td>Vector Graph RAG con Jev 1.13 a stadio singolo</td><td>80,04%</td><td>2,28 s</td><td>Misurato</td></tr>
<tr><td>Vector Graph RAG con Jev 1.13 a due stadi</td><td>86,07%</td><td>3,13 s</td><td>Misurato</td></tr>
<tr><td>Vector Graph RAG con Jev 1.14 a due stadi</td><td>86,61%</td><td>≈4,9 s</td><td>Stima con API diretta</td></tr>
</tbody>
</table>
<p>Le configurazioni LLM utilizzano GPT-6 Luna con ragionamento medio e DeepSeek V4.1 Flash con ragionamento basso. L'impostazione xhigh di Luna è risultata più lenta con recall simile; l'impostazione high di Flash ha esaurito il limite di output su alcune domande.</p>
<p>Mantenendo il modello su Jev 1.13, il passaggio dal solo punteggio sulle relazioni alla pipeline aggiornata a due stadi ha aumentato il Recall@5 medio di <strong>6,03 punti percentuali</strong>, mentre il tempo aggiuntivo del modello registrato è passato da 2,28 a 3,13 secondi. Questo confronto include sia il re-ranking dei passaggi che la modifica del pool di passaggi candidati; non isola il contributo di ciascuna modifica.</p>
<p>La configurazione Jev 1.13 a due stadi ha inoltre superato entrambi i re-ranker LLM in termini di Recall@5, registrando in queste esecuzioni un tempo aggiuntivo del modello inferiore. È un risultato utile per questo design di recupero, fatte salve le differenze di misurazione descritte di seguito.</p>
<p>Jev 1.14 ha portato il Recall@5 medio a <strong>86,61%</strong>. Offre l'opzione con recall più alto in questo confronto, mentre Jev 1.13 mantiene il tempo del modello registrato più basso. Utilizzando i tempi mostrati, entrambe le configurazioni a due stadi si trovano sulla frontiera di Pareto qualità-latenza.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Le configurazioni Jev a due stadi estendono la frontiera osservata recall/tempo di API. Jev 1.14 e HippoRAG 2 includono tempi stimati.</p>
<p>Questi tempi escludono embedding, recupero e generazione della risposta. Zero indica nessuna chiamata aggiuntiva al modello. I circa 4,9 secondi di Jev 1.14 sono una stima calibrata tramite API diretta, mentre il tempo di HippoRAG 2 è una stima di riferimento. Le condizioni del provider, la concorrenza e le date dei test differiscono tra le esecuzioni. Il grafico descrive il compromesso osservato; non è un benchmark di latenza end-to-end controllato. Il <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">report di valutazione</a> registra i dettagli delle misurazioni.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Estendere Vector Graph RAG con il punteggio decisionale a due stadi<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG forniva già il recupero di prove multi-hop in Milvus con un recall elevato e senza un database grafico separato. La pipeline Jev a due stadi si basa su questa base: le relazioni del grafo trovano le connessioni e il punteggio dei passaggi migliora il modo in cui le prove sorgente vengono classificate. Il guadagno con Jev 1.13 mostra il valore dell'ottimizzazione di queste decisioni all'interno dell'architettura di recupero esistente.</p>
<p>Ora valuterei la configurazione Jev a due stadi insieme al re-ranking delle relazioni basato su LLM quando si sceglie un'installazione di Vector Graph RAG. Il confronto attuale offre due opzioni utili: Jev 1.13 con tempo aggiuntivo del modello registrato più basso e Jev 1.14 con il recall più alto tra le configurazioni testate.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Prova Vector Graph RAG con il re-ranking Jev a due stadi<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il <a href="https://github.com/zilliztech/vector-graph-rag">repository Vector Graph RAG</a> e la <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">guida al re-ranking</a> coprono la configurazione. Il <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">report di valutazione</a> include la ricetta congelata, la metodologia di misurazione e le istruzioni per riprodurre i punteggi salvati o valutare il proprio indice. Puoi condividere domande e risultati nelle <a href="https://github.com/zilliztech/vector-graph-rag/issues">issue GitHub del progetto</a>.</p>
<p>Per ulteriori informazioni di base, consulta la <a href="https://docs.typesafe.ai/introduction">documentazione di Jev</a> e il <a href="https://arxiv.org/abs/2502.14802">paper di HippoRAG 2</a>.</p>
