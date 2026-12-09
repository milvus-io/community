---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLM nella Ricerca Agentica
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  Abbiamo testato Jev in DeepSearcher, MemSearch e Vector Graph RAG per vedere
  dove migliora la latenza decisionale e i costi—e dove i reranker dedicati e i
  LLM vincono ancora.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> ha ricevuto molta attenzione ultimamente, e capisco perché.</p>
<p>La maggior parte degli LLM sono progettati per generare testo. <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, il primo modello System One di TypeSafe AI, adotta un approccio diverso. Fornisci un contesto e una domanda, e restituisce direttamente una decisione: una scelta, un punteggio o un giudizio vero/falso. Non deve generare una risposta lunga, il che significa che queste decisioni possono essere molto più veloci ed economiche.</p>
<p>Il primo caso d'uso che mi è venuto in mente è stata la <strong>ricerca agentica</strong>.</p>
<p>Gli agenti di ricerca prendono decisioni continuamente. Devono continuare a cercare o fermarsi? Quali memorie recuperate vale la pena conservare? Quali relazioni devono seguire per trovare una risposta? Oggi molte di queste decisioni sono gestite da LLM generici, anche se l'output atteso è spesso solo un punteggio o un sì/no.</p>
<p>Se Jev riesce a prendere queste decisioni altrettanto bene, ma più velocemente e a costo inferiore, potrebbe cambiare il modo in cui costruiamo pipeline di ricerca agentica.</p>
<p>Così ho deciso di metterlo alla prova.</p>
<p>Ho integrato Jev in tre dei nostri progetti open source—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a>, e <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—e l'ho confrontato con i modelli già utilizzati nei rispettivi flussi di recupero.</p>
<p>I tre esperimenti hanno coperto compiti via via più difficili, dalla decisione su quando smettere di cercare al riordinamento delle memorie e al filtraggio delle relazioni nel recupero multi-hop. I risultati mi hanno dato un quadro molto più chiaro di dove Jev funziona bene e dove un modello più specializzato o potente ha ancora senso.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLM nella ricerca agentica: stesso Recall, Jev prende decisioni 4 volte più veloci<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nel 2025, Deep Research di OpenAI ha attirato molta attenzione sulla ricerca agentica: invece di recuperare le informazioni una sola volta e produrre subito una risposta, un agente cerca in modo iterativo, usando ciò che ha imparato per decidere cosa fare dopo.</p>
<p>Abbiamo costruito e reso open source <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> intorno a questa idea, permettendo agli agenti di cercare in modo iterativo nei dati privati per rispondere a domande complesse. Una decisione in questo processo è particolarmente interessante: <strong>L'agente ha abbastanza prove per smettere di cercare?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Normalmente usiamo un LLM per esprimere questo giudizio. Ma al modello non viene chiesto di rispondere alla domanda dell'utente. Deve solo guardare la cronologia delle ricerche attuale e decidere se è necessario un altro ciclo di recupero.</p>
<p>Quello sembrava un compito ideale per Jev.</p>
<p>Ho usato 100 domande multi-hop dai dati di valutazione di DeepSearcher e ho confrontato Jev 1.13.0 con il servizio DeepSeek Flash usato nel nostro flusso di lavoro esistente. Entrambi i modelli hanno ricevuto la stessa cronologia di ricerca registrata e hanno preso decisioni di arresto sulle stesse traiettorie di ricerca, con un massimo di sette round.</p>
<p>Ecco cosa abbiamo scoperto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>I risultati del recupero erano quasi identici. Entrambi i modelli hanno raggiunto il 93.25% di Recall@5 e Jev ha impiegato circa lo stesso numero di round di ricerca.</p>
<p>Ma Jev è stato molto più veloce. La latenza mediana della risposta API è passata da 2.23 secondi a 0.55 secondi—circa un <strong>miglioramento di 4 volte</strong>. Anche il costo stimato delle decisioni di arresto è stato circa <strong>7.5 volte inferiore</strong>.</p>
<p>È un compromesso abbastanza buono.</p>
<p>Per essere precisi, queste misure riguardano il passo della decisione di arresto, non l'intera pipeline di ricerca agentica. Le stime dei costi escludono il recupero, la generazione di risposte intermedie e altre chiamate al modello. Inoltre, Recall@5 misura il recupero delle prove, non l'accuratezza della risposta finale.</p>
<p>E mentre i due modelli hanno ottenuto lo stesso recall complessivo, non sempre hanno preso decisioni di arresto identiche. Tuttavia, per questo carico di lavoro, Jev ha offerto la stessa qualità complessiva di recupero a una frazione della latenza e del costo delle decisioni.</p>
<p>Penso che il motivo sia semplice. Il modello non deve generare una spiegazione o ragionare su una domanda aperta. Il compito è sempre lo stesso: data la prova raccolta finora, ci sono abbastanza informazioni per rispondere?</p>
<p>Una volta impostata la domanda in questo modo, il sistema ha bisogno solo di una decisione strutturata.</p>
<p><strong>Per questo tipo di decisione ben definita all'interno di un ciclo di ricerca, mi sentirei a mio agio nel sostituire l'LLM generico con Jev.</strong></p>
<p>Ovviamente, decidere quando smettere di cercare è relativamente semplice. Volevo vedere se Jev poteva fare altrettanto bene quando il giudizio stesso diventava più impegnativo.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLM nel riordinamento della memoria degli agenti: Jev aiuta, ma un reranker dedicato vince ancora<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Avevamo precedentemente testato Jev su benchmark di recupero pubblici e scoperto che poteva comportarsi sorprendentemente bene contro i reranker dedicati, a volte anche superandoli. Ma i benchmark pubblici non riflettono sempre ciò che accade con dati specializzati e specifici per l'applicazione.</p>
<p>Per il secondo esperimento, ho scelto un carico di lavoro molto diverso dal recupero documentale ordinario: la ricerca nella memoria di un agente di codifica.</p>
<p>Il nostro progetto open source <a href="https://github.com/zilliztech/memsearch">MemSearch</a> dà agli agenti di codifica come Claude Code e Codex una memoria persistente. Memorizza conversazioni di sviluppo ed esperienza accumulata in file Markdown, consentendo agli agenti di recuperare il contesto rilevante anche dopo la fine di una sessione.</p>
<p>Per questo test, abbiamo usato le 2,172 domande esistenti di MemSearch, che coprono sia query in cinese sia le loro traduzioni in inglese. Abbiamo mantenuto fisso il recupero iniziale dei candidati utilizzando i dense embedding BGE-M3 e confrontato tre approcci: il ranking originario degli embedding senza rerank, Jev e Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev ha chiaramente migliorato i risultati.</p>
<p>Ha portato Recall@5 dal 74.71% al 79.41%, un guadagno di 4.70 punti percentuali. Quindi ha fatto più che riprodurre semplicemente l'ordine originario degli embedding. È riuscito a riconoscere memorie utili che il recupero iniziale non aveva classificato abbastanza in alto. Ma Voyage rerank-3 ha ancora ottenuto risultati migliori, raggiungendo l'81.87% di Recall@5.</p>
<p>Il divario era ancora più evidente in MRR@10, dove Voyage è stato nettamente migliore nel posizionare il primo risultato rilevante vicino alla cima. Abbiamo osservato lo stesso schema generale sia in cinese sia in inglese.</p>
<p>Ciò che mi ha sorpreso è stato il confronto dei costi. Per questo carico di lavoro, il costo stimato del reranking di Jev era di circa <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120 per Voyage. Jev non era più economico, neanche in questo caso.</p>
<p>La mia ipotesi è che il reranking della memoria possa richiedere più ragionamento di quanto sembri. La memoria di un agente di codifica non è solo una raccolta di fatti indipendenti. Spesso contiene una sequenza di eventi: un errore, diversi tentativi di correzione, un approccio fallito e infine una soluzione funzionante. Per classificare correttamente queste memorie, il modello potrebbe dover capire come questi eventi sono correlati tra loro. Questo va oltre il riconoscere se due testi sono semanticamente simili.</p>
<p>Questo esperimento non dimostra che sia questo il motivo per cui Jev è rimasto indietro, ma è una spiegazione plausibile. Jev è progettato per prendere decisioni rapide, non per generare un processo di ragionamento esteso, e alcuni compiti di classificazione potrebbero trarre beneficio da quel ragionamento aggiuntivo.</p>
<p>Per ora, <strong>continuerei a scegliere un reranker dedicato come Voyage per questo particolare carico di lavoro di ricerca nella memoria.</strong> Ci ha dato una migliore qualità di recupero e un costo stimato inferiore.</p>
<p>Il risultato mi ha anche ricordato perché testare su dati applicativi reali è importante. Un modello che sembra eccellente su un benchmark pubblico può comportarsi in modo molto diverso quando deve classificare le informazioni caotiche e altamente contestuali che la tua applicazione usa davvero.</p>
<p>Il prossimo esperimento ha spinto Jev ancora oltre, in un compito di recupero in cui comprendere le relazioni tra elementi di prova è fondamentale per ottenere la risposta giusta.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLM nel recupero su grafi multi-hop: Jev è migliore di GPT-4o-mini, ma non di GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Il nostro terzo progetto, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, combina la ricerca vettoriale con le relazioni tra entità. Invece di affidarsi solo a documenti recuperati singolarmente, può seguire le connessioni tra entità per rispondere a domande che richiedono più informazioni.</p>
<p>In Vector Graph RAG, un LLM generico gestiva originariamente questo passaggio di classificazione e filtraggio delle relazioni. È anche una delle parti più lente della pipeline. Possono essere restituite molte relazioni candidate; l'input può diventare lungo e il modello deve esaminarle prima di restituire la sua selezione.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Quindi ho sostituito quel passaggio con Jev e l'ho testato contro GPT-4o-mini e GPT-5-mini.</p>
<p>Abbiamo valutato 500 domande per ciascuno dei dataset MuSiQue e HotpotQA, usando le stesse relazioni candidate e la stessa configurazione di recupero dei passaggi per tutti i modelli confrontati.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev ha superato GPT-4o-mini su entrambi i dataset.</p>
<p>Su HotpotQA ha raggiunto il 93.50% di Recall@5, a un solo punto percentuale da GPT-5-mini. È un risultato rispettabile per un modello progettato attorno a decisioni rapide e strutturate.</p>
<p>Ma su MuSiQue il divario si è ampliato.</p>
<p>Jev ha ottenuto il 68.87%, rispetto al 73.00% di GPT-5-mini, una differenza di 4.13 punti percentuali. Anche i risultati pubblicati di HippoRAG 2 erano più alti, sebbene quei numeri storici provengano da configurazioni di valutazione diverse e non siano un confronto diretto uno contro uno.</p>
<p>Il risultato su MuSiQue è particolarmente interessante.</p>
<p>In questo tipo di recupero, non si può sempre giudicare la rilevanza guardando una singola relazione in isolamento. Una candidata può diventare utile solo quando si capisce come si collega a diversi altri fatti.</p>
<p>Un LLM generativo ha più flessibilità per elaborare quelle dipendenze prima di scegliere cosa conservare. Jev non genera quel tipo di ragionamento intermedio.</p>
<p>Questo non significa necessariamente che Jev non possa gestire giudizi complicati. Ma suggerisce che <strong>man mano che le relazioni diventano più complesse, la capacità di ragionare su più elementi di prova può contare più della pura velocità decisionale.</strong></p>
<p>Per domande multi-hop difficili, propenderei ancora per un modello generativo più potente.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jev compensa il divario di qualità in termini di costo e latenza?<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Non in modo così drammatico come nel primo esperimento.</p><p>Abbiamo stimato il costo API della fase di filtraggio delle relazioni a circa <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3,30 per GPT-4o-mini e $6–9 per GPT-5-mini.</p>
<p>Quindi, con queste ipotesi, Jev era notevolmente più economico di GPT-5-mini, ma solo leggermente più economico di GPT-4o-mini. Alcune configurazioni di HippoRAG 2 potrebbero essere ancora più economiche, principalmente perché i loro prompt di filtraggio sono molto più brevi.</p>
<p><strong>Il principale potenziale vantaggio di Jev qui era la latenza.</strong></p>
<p>I nostri scenari di latenza stimavano 1,2–4 secondi per Jev, rispetto a 4–10 secondi per GPT-4o-mini e 10–30 secondi per GPT-5-mini. Si tratta di stime illustrative delle risposte API piuttosto che di un benchmark di latenza controllato e misurato, ma mostrano perché Jev merita considerazione quando il tempo di risposta è importante.</p>
<p><strong>Userei Jev per questo carico di lavoro? Dipende.</strong></p>
<p>Se avessi bisogno della migliore qualità di recupero su domande multi-hop difficili, terrei il modello più potente. Se potessi accettare qualche punto percentuale in meno di recall delle prove in cambio di una selezione delle relazioni più rapida, Jev meriterebbe di essere testato.</p>
<p>Considererei anche un approccio completamente diverso: invece di costruire una pipeline di filtraggio delle relazioni più complicata, userei la ricerca agentica iterativa e lascerei a Jev le decisioni di arresto. Il nostro primo esperimento suggerisce che potrebbe essere una direzione promettente, anche se avremmo bisogno di una valutazione separata per confrontare i sistemi completi.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">Cosa mi dicono questi esperimenti su Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dopo aver testato Jev in questi tre progetti, ho un’idea più chiara dei suoi punti di forza. Non lo userei come sostituto universale dei LLM. Le sue prestazioni dipendono fortemente dal tipo di decisione che gli chiedi di prendere.</p>
<p>Per me, il caso d’uso più forte sono le <strong>decisioni semantiche ad alta frequenza con output brevi e strutturati</strong>. Questo include le decisioni di arresto della ricerca che abbiamo testato, ma vedo potenziale anche nel routing delle query, nel filtraggio dei dati, nella valutazione della qualità, nella cache semantica e nel ri-ranking con criteri aziendali specifici. La selezione degli strumenti, l’invocazione delle Skill e le azioni del browser sono altre possibilità interessanti.</p>
<p>Queste applicazioni richiedono ovviamente le proprie valutazioni.</p>
<p>La parte interessante è che molte di queste decisioni richiedevano in passato modelli separati e specifici per attività, se volevamo renderle veloci ed economiche. Con Jev, possiamo potenzialmente riutilizzare un unico modello per decisioni diverse cambiando il contesto e i criteri che forniamo. Questo potrebbe semplificare notevolmente le architetture degli agenti.</p>
<p>Allo stesso tempo, il nostro esperimento MemSearch ci ricorda che un modello decisionale generale non è sempre preferibile a uno specializzato. Se un reranker dedicato è sia migliore che più economico, c’è poca ragione per sostituirlo.</p>
<p><strong>Penso che l’opportunità più grande per Jev sia nelle parti di un flusso di lavoro per agenti in cui usiamo un LLM semplicemente perché serve un giudizio semantico, non perché serva generazione di testo o ragionamento esteso.</strong></p>
<p>Queste decisioni avvengono costantemente nei moderni sistemi di agenti. Renderle più veloci ed economiche potrebbe lasciare più spazio al ragionamento costoso che richiede davvero un potente modello generativo.</p>
<p>È lì che guarderò in seguito.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Codice, Benchmark e Ulteriori Letture<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Abbiamo reso disponibile il lavoro di valutazione per chiunque voglia riprodurre i risultati o provare Jev sui propri carichi di lavoro di ricerca.</p>
<p>Puoi trovare su GitHub l’<a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">esperimento di decisione di arresto di DeepSearcher</a>, l’<a href="https://github.com/zilliztech/memsearch/pull/758">implementazione e valutazione del ri-ranking di MemSearch</a> e l’<a href="https://github.com/zilliztech/vector-graph-rag/pull/48">esperimento di ri-ranking delle relazioni di Vector Graph RAG</a>.</p>
<p>Per ulteriori informazioni su Jev, consulta l’<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">introduzione di TypeSafe AI</a> e la <a href="https://docs.typesafe.ai/introduction">documentazione API</a>. C’è anche un interessante progetto della community, <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, che sperimenta Jev per agenti browser.</p>
<p>Se stai costruendo un sistema di ricerca agentico, inizierei da una delle decisioni frequenti e ben definite attualmente gestite da un LLM generativo. Misura cosa cambia quando lo sostituisci con Jev — non solo la latenza API, ma anche la qualità dei risultati a valle.</p>
<p>Potresti scoprire, come abbiamo fatto noi, che alcune di quelle chiamate LLM non devono affatto essere chiamate LLM.</p>
