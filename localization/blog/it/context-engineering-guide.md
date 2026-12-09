---
id: context-engineering-guide.md
title: 'Ingegneria del contesto per agenti AI: Una guida pratica'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  Context engineering spiegato: come si differenzia dal prompt engineering,
  perché il contesto degli agenti fallisce, un budget di token e come costruire
  la fase di selezione su Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>L'ingegneria del contesto è il lavoro di decidere quali token un LLM vede in ogni chiamata: istruzioni, definizioni degli strumenti, conoscenza recuperata, memoria, stato della conversazione e note. L'ingegneria dei prompt ottimizza la formulazione di una singola istruzione; l'ingegneria del contesto costruisce il sistema che assembla, pota e aggiorna tutto ciò che la circonda, passo dopo passo, all'interno di un budget di token fisso.</strong></p>
<p><em>Ultimo aggiornamento: novembre 2026</em></p>
<p>Un agente che esegue 50 passaggi effettua 50 chiamate al modello, ciascuna con un contesto diverso. Molti malfunzionamenti degli agenti non derivano da "il modello non è abbastanza intelligente" ma da "al modello sono state mostrate le cose sbagliate": 40 schemi di strumenti di cui non aveva bisogno, un errore obsoleto del passaggio 3, un riepilogo che ha tralasciato l'unico vincolo che contava. Questa guida copre cosa entra nel contesto di un agente, come fallisce, le soluzioni, un budget di token pratico e come costruire il passaggio di selezione su <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: schema, percorso di scrittura e percorso di lettura per ogni passaggio.</p>
<p><strong>Punti chiave</strong></p>
<ul>
<li>L'ingegneria del contesto decide <em>cosa vede il modello</em>; l'ingegneria dei prompt decide <em>come viene formulata una singola istruzione</em>. La prima contiene la seconda.</li>
<li>Un contesto più lungo non è gratuito. Chroma ha misurato un calo di precisione all'aumentare dell'input su 18 modelli, anche in attività semplici (<a href="https://www.trychroma.com/research/context-rot">Chroma, luglio 2025</a>).</li>
<li>Un contesto inadeguato fallisce in modi ben definiti: degrado, avvelenamento, distrazione, confusione e conflitto. Ciascuno ha una soluzione diversa.</li>
<li>La maggior parte delle tecniche si riduce a quattro mosse: scrivere il contesto, selezionarlo, comprimerlo o isolarlo in una finestra separata.</li>
<li>Assegna a ogni componente un budget di token e lascia margine. Il recupero (strumenti, documenti, memoria, codice) è il modo per mantenere piccole le parti dinamiche.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Che cos'è l'ingegneria del contesto?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'ingegneria del contesto è la pratica di curare l'insieme completo di token che un LLM riceve al momento dell'inferenza affinché il passaggio successivo abbia buone probabilità di successo. Anthropic la descrive come strategie per "curare e mantenere l'insieme ottimale di token" durante l'inferenza (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 settembre 2025</a>).</p>
<p>Il termine si è diffuso nel giugno 2025. Il CEO di Shopify Tobi Lütke ha <a href="https://x.com/tobi/status/1935533422589399127">scritto</a> di preferire "ingegneria del contesto" all'ingegneria dei prompt perché definisce meglio la competenza fondamentale: dare al modello tutto ciò di cui ha bisogno perché il compito sia plausibilmente risolvibile. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">era d'accordo una settimana dopo</a>, descrivendo le applicazioni LLM industriali come un riempimento della finestra di contesto con le informazioni giuste per il passaggio successivo.</p>
<p>Conta più per gli agenti che per i chatbot a causa del ciclo: un agente assembla il contesto a ogni chiamata di strumento, e ogni risultato dello strumento diventa input per la chiamata successiva. Qualunque cosa lasci entrare si accumula.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Confronto: l'ingegneria dei prompt ottimizza una singola chiamata (istruzione, modello, risposta); l'ingegneria del contesto ricostruisce il contesto a ogni passaggio del ciclo di un agente, dove le istruzioni restano fisse, strumenti, conoscenza e memoria vengono riselezionati a ogni passaggio, e ogni risultato dello strumento viene aggiunto allo stato del passaggio successivo</span>
  </span>

<em>Figura 1. Un singolo prompt rispetto a un contesto ricostruito a ogni passaggio. Concettuale.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Ingegneria del contesto vs ingegneria dei prompt: qual è la differenza?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'ingegneria dei prompt ottimizza il testo delle istruzioni. L'ingegneria del contesto ottimizza l'intero input e il sistema che lo produce. Si scrivono comunque buoni prompt all'interno di un sistema con ingegneria del contesto; si smette solo di aspettarsi che il prompt trasporti informazioni che non può contenere.</p>
<table>
<thead>
<tr><th></th><th>Ingegneria dei prompt</th><th>Ingegneria del contesto</th></tr>
</thead>
<tbody>
<tr><td>Domanda centrale</td><td>Come dovrei formulare questo?</td><td>Cosa dovrebbe vedere il modello in questo passaggio?</td></tr>
<tr><td>Unità di lavoro</td><td>Un singolo prompt o template</td><td>Ogni chiamata al modello in un'esecuzione multi-passaggio</td></tr>
<tr><td>Input principali</td><td>Istruzioni, esempi, formato di output</td><td>Istruzioni + strumenti + dati recuperati + memoria + cronologia + note</td></tr>
<tr><td>Fallimento tipico</td><td>Istruzione ambigua o sottospecificata</td><td>Fatto mancante, token irrilevanti, stato obsoleto o contraddittorio</td></tr>
<tr><td>Strumenti utilizzati</td><td>Template di prompt, esempi few-shot, valutazioni</td><td>Recupero, ricerca vettoriale, riassuntori, archivi di memoria, sotto-agenti, contatori di token, trace</td></tr>
<tr><td>Come si effettua il debug</td><td>Riscrivi e riesegui il prompt</td><td>Ispeziona il contesto assemblato in una traccia, poi correggi la pipeline che lo ha costruito</td></tr>
</tbody>
</table>
<p>Una regola pratica: se il compito può essere risolto con informazioni che puoi incollare in un unico prompt, l'ingegneria dei prompt è sufficiente. Quando l'agente ha bisogno di conoscenza esterna, continuità tra i turni o più strumenti di quanti ne entrino comodamente, il collo di bottiglia si sposta sul contesto.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Cosa entra nella finestra di contesto di un agente?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La finestra di contesto di un agente ha sei parti, più lo spazio riservato alla risposta. Alcune sono statiche e cambiano raramente; le altre vengono assemblate a ogni passaggio dal tuo codice.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagramma della finestra di contesto di un agente: file di prompt, un registro degli strumenti, un indice di conoscenza, un archivio di memoria, un log di sessione e un archivio di note alimentano sei blocchi impilati nella finestra (istruzioni, definizioni degli strumenti, conoscenza recuperata, memoria, stato della conversazione, blocco appunti) con spazio di output riservato in basso.</span>
  </span>

<em>Figura 2. Le sei parti del contesto di un agente e da dove proviene ciascuna. Le parti color teal sono tipicamente servite da un indice vettoriale.</em></p>
<ol>
<li><strong>Istruzioni.</strong> Prompt di sistema, ruolo, regole, formato di output e file di progetto come <code translate="no">AGENTS.md</code> o <code translate="no">CLAUDE.md</code>. Sono stabili durante una sessione, quindi mettile per prime: i provider che supportano la memorizzazione nella cache dei prompt riutilizzano un prefisso invariato.</li>
<li><strong>Definizioni degli strumenti.</strong> Nome, descrizione e schema JSON per ogni strumento richiamabile. Sono facili da sottovalutare: collega qualche server MCP e puoi inviare dozzine di schemi a ogni chiamata.</li>
<li><strong>Conoscenza recuperata.</strong> Documentazione, ticket, frammenti di codice, righe di database recuperate per questo passaggio.</li>
<li><strong>Memoria.</strong> Fatti e preferenze che sopravvivono alla sessione: cosa ha deciso l'utente la settimana scorsa, quale approccio è già fallito. Trattiamo il lato dell'archiviazione in <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic's "Dreaming" Essay</a>.</li>
<li><strong>Stato della conversazione.</strong> Turni dell'utente, messaggi dell'agente, chiamate di strumento e relativi risultati. È la parte che cresce a ogni turno.</li>
<li><strong>Blocco appunti.</strong> Il piano dell'agente, l'elenco delle attività e le note di lavoro, idealmente mantenuti come un unico record che l'agente può riscrivere invece di essere sparsi nella cronologia.</li>
</ol>
<p>Lo spazio rimanente è per l'output del modello, inclusi eventuali token di ragionamento. Non pianificare mai di riempire la finestra al 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Perché i contesti lunghi falliscono?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>I contesti lunghi falliscono perché i modelli non usano ogni token allo stesso modo, e perché i token dannosi, una volta entrati nella finestra, continuano a influenzare i passaggi successivi. Cinque modalità di fallimento denominate coprono la maggior parte di ciò che va storto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Cinque schede che descrivono le modalità di fallimento del contesto: degrado del contesto (la precisione cala all'aumentare dell'input), avvelenamento, distrazione, confusione e conflitto, ciascuna con un esempio e una soluzione.</span>
  </span>

<em>Figura 3. Il degrado del contesto è l'effetto generale della lunghezza; le altre quattro descrivono quale tipo di token dannoso è entrato.</em></p>
<p><strong>Degrado del contesto.</strong> Il termine deriva dal rapporto tecnico di Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 luglio 2025). Su 18 modelli, le prestazioni sono diventate meno affidabili all'aumentare della lunghezza dell'input, anche in semplici attività di recupero. I distrattori peggioravano la situazione, e su LongMemEval ogni modello ha ottenuto punteggi più alti con un prompt mirato di circa 300 token rispetto al prompt completo di circa 113k token. Un risultato più datato indica la stessa direzione: i modelli recuperano le informazioni all'inizio e alla fine di un input lungo meglio che nel mezzo (<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Lost in the Middle", 2023</a>). Per un'analisi più approfondita del perché avviene il degrado e delle strategie di recupero per contrastarlo, vedi <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded: Context Engineering Strategies that Prevent Context Rot</a>.</p>
<p>Gli altri quattro nomi provengono dal post di Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22 giugno 2025), che attribuisce al report di DeepMind su Gemini 2.5 l'aver evidenziato l'avvelenamento:</p>
<ul>
<li><strong>Avvelenamento del contesto.</strong> Un'allucinazione o un fatto errato entra nel contesto e viene citato ripetutamente. L'agente Pokemon di Gemini 2.5 ha inseguito obiettivi impossibili dopo che informazioni errate sullo stato del gioco erano entrate nelle sue note.</li>
<li><strong>Distrazione del contesto.</strong> La cronologia diventa così lunga che il modello fa affidamento su di essa invece che sulla propria conoscenza, ripetendo azioni passate. Breunig cita l'agente Gemini oltre circa 100k token (aneddotico) e uno studio Databricks in cui la correttezza di Llama 3.1 405b ha iniziato a calare intorno ai 32k token.</li>
<li><strong>Confusione del contesto.</strong> Contenuti superflui, spesso troppi strumenti, abbassano la qualità delle risposte. In uno studio da lui citato, un Llama 3.1 8b quantizzato ha fallito un compito con 46 strumenti disponibili e lo ha superato con 19.</li>
<li><strong>Conflitto del contesto.</strong> Parti del contesto si contraddicono a vicenda, tipicamente un primo tentativo errato accanto a informazioni corrette successive. Quando i ricercatori di Microsoft e Salesforce hanno suddiviso i prompt dei benchmark su più turni, le prestazioni sono calate in media del 39% (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Trattali come un vocabolario di debug: apri la traccia, leggi il contesto esatto del passaggio fallito e identifica quale dei cinque stai osservando.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Tecniche di ingegneria del contesto che funzionano<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quasi ogni tecnica fa una di quattro cose: scrive il contesto fuori dalla finestra, lo seleziona di nuovo al suo interno, lo comprime oppure lo isola in una finestra separata. Questa classificazione proviene da <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> di LangChain (2 luglio 2025); la guida di Anthropic descrive lo stesso insieme come compattazione, presa di appunti, sub-agent e recupero just-in-time.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Una mappa a quattro colonne delle tecniche: scrivere (note strutturate, scritture di memoria, output di strumenti esternalizzati, file di regole), selezionare (caricamento just-in-time, recupero di conoscenza, strumenti, memoria e codice), comprimere (compattazione, pulizia dei risultati degli strumenti, potatura, filtri di output), isolare (sub-agent, sandbox, campi di stato, ambiti per tenant), con le modalità di fallimento che ciascuna affronta.</span>
  </span>

<em>Figura 4. Tecniche raggruppate in base a ciò che fanno alla finestra di contesto. Gli elementi in verde acqua sono carichi di lavoro del database vettoriale.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Recupero e caricamento just-in-time (selezionare)</h3><p>Mantieni riferimenti leggeri nel contesto, come percorsi di file, ID o query di ricerca, e carica il contenuto solo quando serve all'agente. Gli agenti di programmazione lo fanno con <code translate="no">grep</code> e letture di file. Per qualsiasi cosa non individuabile tramite un nome esatto (un documento di progettazione che parla di "rate limiting" senza usare il tuo termine di ricerca, un ricordo di tre settimane fa, lo strumento giusto tra 200), serve il recupero semantico: incorpora la query, cerca in un indice e inserisci i primi risultati nel contesto. Il recupero ibrido che combina vettori densi con la ricerca full-text BM25 cattura sia le parafrasi sia gli identificatori esatti.</p>
<p>Il recupero è anche la soluzione principale per la confusione. Meno chunk, ma più pertinenti, battono più chunk.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Compattazione e riepilogo (comprimere)</h3><p>Quando la cronologia si avvicina a una soglia, riassumila e prosegui dal riepilogo. Anthropic consiglia di iniziare dalla forma più leggera: cancellare i vecchi risultati di strumenti su cui l'agente ha già agito. La compattazione è con perdita, e un riepilogo scadente può avvelenare ogni passo successivo, quindi conserva i turni recenti alla lettera, mantieni esplicitamente decisioni e domande aperte, e testa il prompt del riassuntore sulle tracce come faresti con qualsiasi altra cosa.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Prima e dopo la compattazione: quando scatta la soglia del 75%, la finestra contiene istruzioni, conoscenza, lunghi turni precedenti testuali e risultati di strumenti già utilizzati; dopo aver eliminato i risultati di strumenti consumati e riassunto i turni precedenti, contiene un breve riepilogo di decisioni e domande aperte, riferimenti ai risultati eliminati, turni recenti testuali e spazio libero</span>
  </span>

<em>Figura 5. Compattazione, prima il passo più leggero. Altezze illustrative.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Sub-agent e isolamento (isolare)</h3><p>Affida un compito mirato a un sub-agent con una finestra pulita propria e fagli restituire solo un risultato condensato. Anthropic riporta che i sub-agent che esplorano con decine di migliaia di token tipicamente restituiscono da 1.000 a 2.000 token all'agente principale. L'isolamento è la soluzione più efficace per il conflitto: i tentativi falliti restano nella finestra del sub-agent e non raggiungono mai quella principale. Il costo è un maggior numero totale di token e il rischio di perdere dettagli nel passaggio di consegne.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Un agente principale invia compiti mirati a tre sub-agent (cerca nel codebase, leggi i documenti di progettazione, riproduci il fallimento); ciascuno esplora nella propria finestra con decine di migliaia di token e restituisce un risultato da 1.000 a 2.000 token, quindi i vicoli ciechi non raggiungono mai la finestra principale</span>
  </span>

<em>Figura 6. Isolamento con sub-agent.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Selezione degli strumenti tramite recupero (selezionare)</h3><p>Invece di inviare ogni schema di strumento a ogni chiamata, indicizza le descrizioni degli strumenti e recupera i pochi che corrispondono alla richiesta corrente. Il paper RAG-MCP ha riportato un'accuratezza di selezione degli strumenti del 43,13% contro una baseline del 13,62% quando l'elenco completo degli strumenti era nel prompt, riducendo al contempo i token del prompt di oltre la metà (<a href="https://arxiv.org/abs/2505.03275">Gan e Sun, maggio 2025</a>). Combina la corrispondenza semantica con filtri rigidi: permessi, tenant, livello di rischio. Il progetto qui sotto mostra come fare.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Note strutturate (scrivere)</h3><p>Lascia che l'agente mantenga il suo piano e gli appunti di lavoro fuori dalla finestra e li rilegga quando serve. Gli appunti sopravvivono alla compattazione e lo scratchpad diventa un piccolo record che l'agente riscrive, invece di una trascrizione in continua crescita. Per la memoria che deve durare tra sessioni, scrivi fatti persistenti in un archivio con provenienza (chi, quando, da quale fonte), così una nota errata può essere trovata e rimossa. Il nostro <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">articolo sulla memoria degli agenti</a> mostra un design Milvus per questo: un log degli eventi append-only e un wiki curato ricostruito offline.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Abbinamento delle tecniche ai fallimenti</h3><table>
<thead>
<tr><th>Sintomo nella traccia</th><th>Probabile modalità di fallimento</th><th>Prima cosa da provare</th></tr>
</thead>
<tbody>
<tr><td>Strumento sbagliato scelto, o strumento allucinato da un nome simile</td><td>Confusione</td><td>Recupera i top-k strumenti; rendi più precise le descrizioni degli strumenti</td></tr>
<tr><td>L'agente ripete un'azione che ha già provato</td><td>Distrazione</td><td>Pulisci i risultati degli strumenti già utilizzati; compatta prima</td></tr>
<tr><td>L'agente cita un "fatto" derivato da un suo errore precedente</td><td>Avvelenamento</td><td>Valida prima di scrivere note o memoria; riparti da un riepilogo pulito</td></tr>
<tr><td>La risposta finale mescola un'ipotesi iniziale sbagliata con prove successive</td><td>Conflitto</td><td>Elimina i tentativi falliti; sposta l'esplorazione in un sub-agent</td></tr>
<tr><td>La qualità cala con l'allungarsi della sessione, senza un singolo elemento negativo</td><td>Degrado</td><td>Abbassa la soglia di compattazione; recupera meno chunk ma migliori</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Come gestire il budget di token nella finestra di contesto<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Attribuisci a ogni componente un budget di token esplicito, misuralo a ogni chiamata e riserva margine per l'output e i picchi. Senza un budget, le parti che crescono (risultati degli strumenti e cronologia) mettono silenziosamente in secondo piano le parti che contano (istruzioni e prove recuperate).</p>
<p>Ecco un esempio pratico per una finestra da 128K token. Le allocazioni sono un punto di partenza da adattare alle tue tracce, non ottimi misurati.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Un grafico a barre impilato in scala di una finestra da 128K token: istruzioni 2K, definizioni degli strumenti 4K, conoscenza recuperata 24K, memoria 3K, stato della conversazione 16K, scratchpad 3K, risultati correnti degli strumenti 20K, riserva di output 16K e 40K di margine, con un trigger di compattazione a 96K.</span>
  </span>

<em>Figura 7. Budget di token illustrativo, disegnato in scala. La compattazione scatta al 75% della finestra.</em></p>
<table>
<thead>
<tr><th>Componente</th><th style="text-align:right">Budget (token)</th><th style="text-align:right">Quota</th><th>Come rimane nel budget</th></tr>
</thead>
<tbody>
<tr><td>Istruzioni</td><td style="text-align:right">2.000</td><td style="text-align:right">1,6%</td><td>Prompt di sistema breve; dettagli in file caricati su richiesta</td></tr>
<tr><td>Definizioni degli strumenti</td><td style="text-align:right">4.000</td><td style="text-align:right">3,1%</td><td>Strumenti recuperati top-k, non ogni strumento collegato</td></tr>
<tr><td>Conoscenza recuperata</td><td style="text-align:right">24.000</td><td style="text-align:right">18,8%</td><td>Ricerca ibrida, 8-12 chunk riordinati</td></tr>
<tr><td>Memoria</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3%</td><td>Filtrata per utente e recency, deduplicata</td></tr>
<tr><td>Stato della conversazione</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5%</td><td>Riepilogo progressivo più ultimi turni alla lettera</td></tr>
<tr><td>Scratchpad / piano</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3%</td><td>Un record di note che l'agente riscrive</td></tr>
<tr><td>Risultati correnti degli strumenti</td><td style="text-align:right">20.000</td><td style="text-align:right">15,6%</td><td>Tronca output grandi; cancella dopo l'uso</td></tr>
<tr><td>Riserva di output</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5%</td><td><code translate="no">max_tokens</code>, incluso il ragionamento</td></tr>
<tr><td>Margine</td><td style="text-align:right">40.000</td><td style="text-align:right">31,3%</td><td>Assorbe i picchi; la compattazione scatta prima del limite</td></tr>
<tr><td><strong>Totale</strong></td><td style="text-align:right"><strong>128.000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Conta con il contatore di token del tuo provider e registra i numeri per componente in ogni traccia, invece di stimare. Scrivi le soglie come regole applicabili ("compatta al 75%", "al massimo 12 chunk recuperati"), non come "mantieni il contesto piccolo". Il margine è voluto: dato il degrado del contesto, un ultimo 30% vuoto costa meno che fare debug di ciò che accade quando si riempie. Non abbiamo ancora pubblicato numeri misurati per componente; registra i tuoi e adatta le allocazioni a partire da essi.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Dove si colloca la ricerca vettoriale nell'ingegneria del contesto?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La ricerca vettoriale è il passo "selezionare" per qualsiasi cosa non sia possibile cercare con una chiave esatta. Nei sistemi ad agenti compare in quattro punti, tutti al servizio delle parti dinamiche e per-passo del budget qui sopra.</p>
<table>
<thead>
<tr><th>Utilizzo</th><th>Cosa viene indicizzato</th><th>Filtro di solito necessario</th><th>Note</th></tr>
</thead>
<tbody>
<tr><td>Recupero degli strumenti</td><td>Nome dello strumento + descrizione</td><td>Permessi, livello di rischio, tenant</td><td>Il vantaggio maggiore quando superi qualche decina di strumenti</td></tr>
<tr><td>Recupero della conoscenza</td><td>Chunk di documenti, ticket e wiki</td><td>Prodotto, versione, livello di accesso</td><td>L'ibrido denso + BM25 aiuta con gli identificatori esatti</td></tr>
<tr><td>Recupero della memoria</td><td>Fatti, decisioni, riepiloghi di episodi</td><td>ID utente, intervallo di tempo</td><td>Vedi l'<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">articolo sulla memoria degli agenti</a></td></tr>
<tr><td>Ricerca nel codice</td><td>Funzioni e chunk di file</td><td>Repo, branch, percorso</td><td>Complementa <code translate="no">grep</code>, non lo sostituisce</td></tr>
</tbody>
</table>
<p>Qui contano due proprietà più della velocità grezza. Primo, <strong>ricerca filtrata</strong>: il recupero per gli agenti comporta quasi sempre un ambito (questo utente, questo tenant, strumenti di sola lettura), e la <a href="https://milvus.io/docs/filtered-search.md">ricerca filtrata in Milvus</a> applica filtri scalari come parte della query vettoriale. Per la memoria per-utente su larga scala, la <a href="https://milvus.io/docs/use-partition-key.md">partition key</a> e le <a href="https://milvus.io/docs/multi_tenancy.md">strategie di multi-tenancy</a> mantengono separati i dati di ogni tenant. Secondo, <strong>recupero ibrido</strong>: Milvus può eseguire ricerche dense e sparse (BM25) in un'unica richiesta e fonderle con un reranker come RRF, come descritto nella <a href="https://milvus.io/docs/multi-vector-search.md">ricerca ibrida multi-vettore</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Come costruire la fase di selezione su Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La fase di selezione è un piccolo servizio che viene eseguito prima di ogni chiamata al modello: decide quali strumenti, documenti e memorie entrano nella finestra e applica il budget di token sopra descritto. Di seguito è riportato un modo per costruirla con Milvus come unico archivio. È un progetto di riferimento, non un sistema sottoposto a benchmark.</p>
<h3 id="Architecture" class="common-anchor-header">Architettura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Architettura di un assemblatore di contesto: per ogni passaggio dell'agente, viene costruita una query dal messaggio dell'utente e dal passaggio corrente del piano; l'assemblatore recupera gli strumenti da una raccolta tool_registry con un filtro di policy, la conoscenza da una raccolta knowledge_chunks con ricerca ibrida e corrispondenza per parole chiave, e la memoria dalle raccolte memory_wiki e memory_events; un passaggio di budget mantiene ogni componente sotto il suo limite di token, ordina prima le parti stabili e invia il contesto assemblato al modello registrando i conteggi di token per componente</span>
  </span>

<em>Figura 8. Un assemblatore di contesto su Milvus. Concettuale.</em></p>
<p>Per ogni passaggio, l'assemblatore:</p>
<ol>
<li><strong>Costruisce una query</strong> dal messaggio più recente dell'utente e dal passaggio corrente del piano dell'agente, non dall'intera cronologia.</li>
<li><strong>Seleziona gli strumenti</strong> da <code translate="no">tool_registry</code>, filtrati per policy.</li>
<li><strong>Seleziona la conoscenza</strong> da <code translate="no">knowledge_chunks</code>, per significato e per identificatore esatto.</li>
<li><strong>Seleziona la memoria</strong> dalle due raccolte di memoria descritte in <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic’s “Dreaming” Essay</a>: cerca nel wiki la direzione, esegui il grep del registro degli eventi per i dettagli.</li>
<li><strong>Applica il budget</strong>: ogni componente viene tagliato al suo limite, le parti stabili vanno per prime così la cache dei prefissi funziona, e i conteggi di token per componente vengono registrati con la traccia.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Schema</h3><p><code translate="no">tool_registry</code>, una riga per ogni strumento chiamabile:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Scopo</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, primary key</td><td>Server più nome dello strumento, così ri-registrare un server esegue un upsert invece di duplicare</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Server MCP o gruppo di funzioni a cui appartiene lo strumento</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, analyzer e match abilitati</td><td>Nome più descrizione; input per BM25 e corrispondenza per parole chiave</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding di <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Generato dalla <a href="https://milvus.io/docs/full-text-search.md">funzione BM25</a> di Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> o <code translate="no">write</code>; il principale filtro di policy</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY di VARCHAR</td><td>Quali ruoli dell'agente o tenant possono vedere lo strumento</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Disattiva uno strumento senza eliminarlo</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Token che la definizione completa costa nel prompt, contati una volta alla registrazione</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>La definizione completa dello strumento passata al modello</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, una riga per ogni blocco di documentazione, ticket o codice:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Scopo</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, primary key</td><td>ID del documento più posizione del blocco</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Da dove proviene il blocco, per citazioni e re-ingestione</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filtri di ambito; le versioni vecchie restano ricercabili ma fuori dai risultati predefiniti</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Chi può vederlo; filtrato su ogni query</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyzer e match abilitati</td><td>Il blocco; input per BM25 e corrispondenza per parole chiave</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vettori</td><td>Embedding e BM25 per la ricerca ibrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY di VARCHAR</td><td>Codici di errore, numeri di ticket e nomi di simboli estratti all'ingestione, per ricerche esatte</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Token che il blocco costa, contati all'ingestione</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Recenza, per i pareggi e i controlli di contenuto obsoleto</td></tr>
</tbody>
</table>
<p>Due campi fanno la maggior parte del lavoro. <strong><code translate="no">token_count</code> e <code translate="no">token_cost</code></strong> consentono all'assemblatore di riempire un budget sommando i numeri memorizzati invece di tokenizzare i candidati a ogni chiamata. <strong>I campi di policy</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) trasformano le autorizzazioni in <a href="https://milvus.io/docs/filtered-search.md">ricerca filtrata</a>: una fase diagnostica che filtra su <code translate="no">risk == "read"</code> non vede mai uno strumento di scrittura, per quanto simile sia la sua descrizione. Per molti tenant, una <a href="https://milvus.io/docs/use-partition-key.md">partition key</a> sul campo tenant e le <a href="https://milvus.io/docs/multi_tenancy.md">strategie di multi-tenancy</a> tengono separati i dati di ciascun tenant.</p>
<h3 id="Write-path" class="common-anchor-header">Percorso di scrittura</h3><ul>
<li><strong>Strumenti</strong>: vengono scritti quando un server MCP si connette o cambia. L'assemblatore incorpora nome più descrizione, conta i token della definizione completa ed esegue un upsert per <code translate="no">tool_id</code>. La registrazione avviene raramente, quindi è economica.</li>
<li><strong>Conoscenza</strong>: viene ingerita tramite una pipeline: dividi in blocchi, incorpora, conta i token, inserisci. Un primo caricamento di grandi dimensioni è più veloce come importazione bulk (il <a href="https://milvus.io/docs/integrate_with_spark.md">connettore Spark</a> scrive Parquet e lo importa); gli aggiornamenti successivi sono inserimenti o upsert per <code translate="no">chunk_id</code>.</li>
<li><strong>Memoria</strong>: viene scritta dall'agente mentre lavora, in un registro eventi append-only, e curata offline. Questo design è trattato nell'<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">articolo sulla memoria</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Percorso di lettura: cosa succede a ogni passaggio</h3><ol>
<li><strong>Strumenti.</strong> Esegui una <a href="https://milvus.io/docs/multi-vector-search.md">ricerca ibrida</a> (dense più BM25, fusa con RRF) su <code translate="no">tool_registry</code>, filtrata per <code translate="no">enabled</code>, <code translate="no">risk</code> e ruolo. Scorri i risultati in ordine e aggiungi strumenti finché la somma di <code translate="no">token_cost</code> resta sotto il budget degli strumenti (4.000 token nell'esempio precedente). Includi sempre un piccolo meta-strumento <code translate="no">search_tools</code>, così l'agente può chiedere altri strumenti quando i primi risultati non bastano.</li>
<li><strong>Conoscenza.</strong> Esegui una ricerca ibrida su <code translate="no">knowledge_chunks</code>, filtrata per prodotto, versione e livello di accesso. Quando la richiesta contiene un identificatore esatto (un codice di errore, un nome di funzione, un numero di ticket), esegui anche una ricerca letterale, così il blocco che lo contiene non viene mai perso a favore di una parafrasi con punteggio più alto. Una semplice <a href="https://milvus.io/docs/keyword-match.md">corrispondenza per parole chiave</a> non basta da sola: l'analizzatore può dividere <code translate="no">PAY-1042</code> in <code translate="no">pay</code> e <code translate="no">1042</code> e trovare corrispondenza con uno dei due token. Estrai gli identificatori in un <a href="https://milvus.io/docs/array_data_type.md">campo array</a> <code translate="no">identifiers</code> durante l'ingestione e filtrano su quello, oppure usa <a href="https://milvus.io/docs/phrase-match.md">phrase match</a> o un pattern <code translate="no">LIKE</code> sul testo indicizzato con NGRAM. Ricalcola il ranking, poi aggiungi blocchi finché la somma di <code translate="no">token_count</code> resta sotto il budget della conoscenza.</li>
<li><strong>Memoria.</strong> Cerca nel wiki della memoria l'argomento pertinente, poi esegui il grep del registro degli eventi all'interno degli eventi citati da quella pagina, nel budget della memoria.</li>
<li><strong>Assembla.</strong> Metti per prime le istruzioni e le definizioni degli strumenti, dato che cambiano meno, poi conoscenza, memoria, stato della conversazione e blocco appunti. Registra il conteggio dei token di ogni componente con la traccia.</li>
<li><strong>Compatta se necessario.</strong> Se il totale supera la soglia di compattazione (75% della finestra nell'esempio), cancella prima i risultati degli strumenti già consumati, poi riassumi i turni precedenti.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Esempio pratico di riempimento di un budget di 4.000 token per gli strumenti: la ricerca ibrida classifica gli strumenti di sola lettura, uno strumento di scrittura viene rimosso dal filtro, l'assemblatore aggiunge i costi di token memorizzati in ordine di ranking e si ferma prima dello strumento che supererebbe 4.000, inviando sei strumenti per un totale di 3.850 token più un meta-strumento search_tools</span>
  </span>

<em>Figura 9. Riempimento del budget degli strumenti a partire dai costi di token memorizzati. Numeri illustrativi.</em></p>
<p>Lo stesso schema copre la ricerca nel codice: indicizza funzioni e blocchi di file con repo, branch e percorso come filtri, e usa la corrispondenza per parole chiave per i nomi dei simboli. Per il codice strutturato, gli indici dei simboli e il semplice <code translate="no">grep</code> restano la prima mossa più economica; la ricerca semantica si guadagna il suo posto nei repository grandi o poco familiari. La nostra rassegna di <a href="https://milvus.io/blog/claude-code-context-management-tools.md">strumenti open-source per la gestione del contesto in Claude Code</a> confronta entrambi gli approcci.</p>
<p><strong>Perché recuperare gli strumenti?</strong> Con una dozzina di strumenti potresti inviarli tutti. Lo schema ripaga quando i server MCP collegati ti portano a dozzine o centinaia di strumenti, ed è da lì che vengono i risultati di confusione sopra citati. Non abbiamo ancora eseguito un nostro benchmark di selezione degli strumenti, quindi i numeri RAG-MCP sopra sono il miglior riferimento pubblico per l'entità dell'effetto.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Una checklist per l'ingegneria del contesto in produzione<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Registra il contesto assemblato per ogni chiamata al modello, con i conteggi di token per componente.</li>
<li>Assegna un budget a ogni componente; compatta ben al di sotto della dimensione della finestra.</li>
<li>Metti prima il contenuto stabile così la cache dei prefissi funziona.</li>
<li>Recupera strumenti, documenti e memorie a ogni passaggio, con filtri di ambito.</li>
<li>Cancella i risultati degli strumenti già consumati; sposta le grandi uscite fuori dalla finestra e conserva un riferimento.</li>
<li>Valida prima di scrivere negli appunti o nella memoria e conserva la provenienza.</li>
<li>Spingi l'esplorazione rumorosa nei sub-agent.</li>
<li>Classifica un errore (degrado, avvelenamento, distrazione, confusione, conflitto) prima di modificare i prompt.</li>
</ol>
<p>Gli agenti che operano in più sessioni hanno anche bisogno di una memoria durevole, che è un problema di archiviazione oltre che di contesto. <strong><a href="https://cloud.zilliz.com/signup">Costruisci la fase di selezione e la memoria dell'agente su Zilliz Cloud — piano gratuito</a></strong>, oppure esegui <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> localmente in Docker.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Che cos'è l'ingegneria del contesto in termini semplici?</h3><p>La context engineering consiste nello scegliere ciò che un modello di IA vede ogni volta che viene chiamato. Per un agente, significa selezionare le istruzioni, le definizioni degli strumenti, i documenti recuperati, i ricordi, la cronologia della conversazione e le note che entrano nella finestra di contesto, escludendo tutto il resto. L'obiettivo è fornire al modello informazioni sufficienti affinché il passo successivo riesca, senza sommergerlo in token irrilevanti o contraddittori.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">La context engineering sta sostituendo la prompt engineering?</h3><p>No. La prompt engineering fa parte della context engineering. Servono ancora istruzioni chiare e ben strutturate, ma nei sistemi ad agenti le istruzioni di solito rappresentano una piccola parte dei token. La maggior parte del contesto è costituita da definizioni di strumenti, dati recuperati e cronologia, quindi la maggior parte dei problemi di qualità deriva da ciò che viene selezionato e conservato, che è la parte di lavoro legata alla context engineering.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Cos'è il context rot?</h3><p>Il context rot è il calo di accuratezza degli LLM quando la lunghezza dell'input cresce, anche quando il compito rimane semplice. Chroma ha coniato il termine in un report tecnico di luglio 2025 che ha testato 18 modelli e ha scoperto che le prestazioni diventano meno affidabili con input più lunghi e con contenuti di disturbo. La lezione pratica è inviare meno token, ma più pertinenti, piuttosto che fare affidamento su un'ampia finestra di contesto. Approfondiamo l'argomento in <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Mantenere gli agenti IA ancorati</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Quanto dovrebbe essere grande il contesto del mio agente?</h3><p>Dimensiona in base al budget, non al massimo del modello. Un punto di partenza funzionante è allocare limiti di token espliciti per ogni componente (istruzioni, strumenti, conoscenza recuperata, memoria, cronologia, note, output) e attivare la compattazione intorno al 70-80% della finestra, lasciando il resto come margine. Poi misura i conteggi reali di token per componente nelle tue tracce e regola di conseguenza.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">In che modo un database vettoriale aiuta con la context engineering?</h3><p>Un database vettoriale gestisce il passaggio di 'selezione' per i contenuti che non possono essere recuperati tramite una chiave esatta. Recupera i pochi strumenti pertinenti, frammenti di documenti, snippet di codice o ricordi per il passo corrente, filtrati per utente, tenant o permessi, così che solo quelli raggiungano il modello. Questo mantiene piccole le parti dinamiche del contesto, affrontando la confusione del contesto e il context rot.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Dovrei usare sub-agent o compattazione per attività lunghe?</h3><p>Usa la compattazione quando la cronologia di un singolo agente cresce ma il lavoro è un unico filo; mantiene la continuità al costo di qualche dettaglio. Usa sub-agent quando l'attività ha parti separabili, come cercare in una base di codice o leggere molti documenti, perché ogni sub-agent esplora in una finestra pulita e restituisce solo un breve risultato. Molti agenti in produzione usano entrambi.</p>
