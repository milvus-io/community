---
id: agent-memory-dreaming-retrieval.md
title: >-
  Memoria degli agenti dopo il saggio "Dreaming" di Anthropic: cosa cambia per
  il retrieval
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  Il saggio di Anthropic sulla memoria degli agenti suddivide la memoria in
  quattro livelli e dimostra che le wiki curate combinate con la ricerca
  superano la sola ricerca. Cosa significa per gli stack di recupero delle
  informazioni.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>La memoria dell'agente</strong> è ciò che un agente apprende dal proprio lavoro e conserva tra le sessioni. Il saggio di Anthropic del 6 novembre 2026 la suddivide in quattro livelli (trascrizioni, note, rappresentazioni, contesto iniettato) più un passaggio offline di "dreaming" (sogno) che li cura. Il risultato principale per chi costruisce sistemi di retrieval: la memoria curata combinata con la ricerca ha ottenuto punteggi più alti della sola ricerca.</p>
<p><em>Ultimo aggiornamento: novembre 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Punti chiave<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Il saggio di Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">I componenti della memoria dell'agente</a>" (6 novembre 2026) definisce una gerarchia di memoria a quattro livelli ed esclude gli aggiornamenti dei pesi, l'apprendimento in-context e la compattazione dalla "memoria dell'agente".</li>
<li>Su un corpus documentale di circa 350.000 file, una wiki "sognata" più la ricerca ha soddisfatto il 61% dei criteri valutati, contro il 53% della sola ricerca, utilizzando circa 20.000 token in meno per domanda (Anthropic, 6 novembre 2026).</li>
<li>La ricerca non è stata eliminata. La configurazione migliore nel saggio ha mantenuto un livello di ricerca sotto i livelli curati.</li>
<li>Il dreaming è una vera API: un job asincrono su un memory store e da 1 a 100 sessioni passate, in anteprima di ricerca sull'API Claude (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentazione Anthropic</a>, consultata il 19 novembre 2026).</li>
<li>Se costruisci la tua soluzione, Milvus può essere l'unico store: una raccolta di eventi append-only da cui estrarre i dettagli, una raccolta wiki da cercare per orientarsi, e un job Spark che ricostruisce la wiki offline. Il design è descritto di seguito.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Cosa ha pubblicato realmente Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic ha pubblicato un saggio di ingegneria, non un nuovo modello. Scritto da Lance Martin e datato 6 novembre 2026, spiega come funzionano insieme le funzionalità di memoria di Claude e riporta esperimenti su diversi benchmark. La funzionalità di dreaming è stata annunciata in precedenza, al Code with Claude del maggio 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 maggio 2026</a>); è il saggio di novembre che ha reso pubblici il design e i numeri.</p>
<p>La sua definizione è volutamente restrittiva: non fine-tuning, non apprendimento in-context e non compattazione (riassunti che sostituiscono i turni più vecchi in una finestra di contesto nuova).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="Una piramide a quattro livelli: trascrizioni alla base, poi note di memoria, rappresentazioni di memoria come una wiki, e contesto iniettato in cima, con un processo di dreaming che legge le trascrizioni e riscrive i livelli superiori" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Una piramide a quattro livelli: trascrizioni alla base, poi note di memoria, rappresentazioni di memoria come una wiki, e contesto iniettato in cima, con un processo di dreaming che legge le trascrizioni e riscrive i livelli superiori</span>
  </span>

<em>Figura 1. La gerarchia di memoria descritta nel saggio di Anthropic. Le larghezze dei livelli sono illustrative.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Quali sono i quattro livelli della memoria dell'agente?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>I quattro livelli vanno dal grezzo e voluminoso al curato e compatto. Partendo dal basso:</p>
<ol>
<li><strong>Trascrizioni.</strong> Un log di eventi ricercabile di ciò che l'agente ha fatto.</li>
<li><strong>Note di memoria.</strong> Osservazioni salienti che l'agente scrive durante una sessione, di solito file in una cartella o in uno store di memoria.</li>
<li><strong>Rappresentazioni di memoria.</strong> Forme strutturate costruite dalle note, come una wiki di pagine collegate.</li>
<li><strong>Contesto iniettato.</strong> Un piccolo livello caricato in ogni nuova sessione, così l'agente non deve mai cercarlo. Il saggio osserva che la memoria automatica di Claude Code carica solo le prime 200 righe o 25 KB di <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Il dreaming</strong> è il processo che collega i livelli. Tra una sessione e l'altra, Claude rilegge le trascrizioni e le note esistenti, corregge le note che si sono rivelate sbagliate, costruisce rappresentazioni e promuove ciò che conta nel contesto iniettato. Il saggio attribuisce l'idea alla ricerca sul calcolo durante il sonno di Letta e UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">La memoria curata supera la ricerca?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nei compiti del saggio, la memoria curata più la ricerca ha superato la sola ricerca, e a volte anche la sola memoria curata ha fatto meglio. I numeri seguenti sono di Anthropic, tratti dal saggio del 6 novembre; il saggio non pubblica intervalli di confidenza, e alcuni confronti provengono da un numero limitato di esecuzioni.</p>
<table>
<thead>
<tr><th>Compito (Anthropic, 6 novembre 2026)</th><th>Sola ricerca</th><th>Memoria curata</th><th>Curata + ricerca</th></tr>
</thead>
<tbody>
<tr><td>Documentazione Stainless, ~350K file (~420M token), 25 domande</td><td>53%</td><td>48% (wiki dopo 128 sessioni di dreaming; 13% all'inizio)</td><td><strong>61%</strong>, ~20K token in meno per domanda</td></tr>
<tr><td>Compito di fusione Harvey LAB, domande multi-documento</td><td>73%</td><td><strong>87%</strong> (wiki)</td><td>non riportato</td></tr>
<tr><td>Compito database CL-Bench, ricompensa media Opus 5.5</td><td>0,655 (senza memoria)</td><td><strong>0,838</strong> (con memoria)</td><td>n/d</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Grafico a barre orizzontali in scala: sui documenti Stainless, wiki prima del dreaming 13%, wiki dopo 128 sogni 48%, sola ricerca 53%, wiki più ricerca 61%; su Harvey LAB, sola ricerca 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Grafico a barre orizzontali in scala: sui documenti Stainless, wiki prima del dreaming 13%, wiki dopo 128 sogni 48%, sola ricerca 53%, wiki più ricerca 61%; su Harvey LAB, sola ricerca 73%, wiki 87%</span>
  </span>

<em>Figura 2. Punteggi riportati nel saggio di Anthropic, disegnati in scala.</em></p>
<p>Due avvertenze dallo stesso saggio: in un altro compito Harvey la wiki è cresciuta fino a 1,77 volte il corpus di origine (203 KB contro 115 KB), e registrare solo i fallimenti ha ridotto il guadagno di Opus 5 su CL-Bench di 0,234. Ciò che l'agente sceglie di scrivere è importante.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">La memoria dell'agente è la stessa cosa della RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>No, ma condividono il passaggio di retrieval. La <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> recupera da un corpus scritto da qualcun altro; la memoria dell'agente recupera da ciò che l'agente ha scritto sul proprio lavoro, e aggiunge un percorso di scrittura e un passaggio di cura.</p>
<p>Il saggio mantiene la ricerca nel quadro (trascrizioni ricercabili, e ricerca nel miglior risultato Stainless) ma <strong>non</strong> dice come funziona quella ricerca. Menziona la ricerca su file, testo e trascrizioni, e non menziona mai embedding o ricerca vettoriale. I memory store gestiti di Anthropic sono montati nella sandbox dell'agente come una directory sotto <code translate="no">/mnt/memory/</code> e letti con i normali strumenti file dell'agente (<a href="https://platform.claude.com/docs/en/managed-agents/memory">documentazione sulla memoria</a>, consultata il 19 novembre 2026). Quindi qualsiasi affermazione secondo cui "Anthropic usa la ricerca vettoriale per la memoria" va considerata non supportata.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Come si costruisce la memoria dell'agente su Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>I memory store gestiti di Anthropic sono file in una sandbox. Una memoria autocostruita non ha affatto bisogno di file: Milvus può essere l'unico store, sia per la cronologia grezza sia per la wiki curata. Il design seguente usa due raccolte e due modi di cercarle: <strong>cerca nella wiki per l'orientamento, fai grep nel log degli eventi per i dettagli.</strong> È un design di riferimento, non un sistema benchmarkato; le soglie chiamate punti di partenza richiedono messa a punto sui tuoi dati.</p>
<h3 id="Architecture" class="common-anchor-header">Architettura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architettura: una sessione agente cerca nella raccolta memory_wiki (un alias che punta alla versione live) per l'orientamento e fa grep nella raccolta memory_events per i dettagli esatti, e aggiunge turni, chiamate di strumenti e note a memory_events; un job di dreaming Spark offline legge un'istantanea di memory_events, importa in blocco una nuova versione della wiki e commuta l'alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architettura: una sessione agente cerca nella raccolta memory_wiki (un alias che punta alla versione live) per l'orientamento e fa grep nella raccolta memory_events per i dettagli esatti, e aggiunge turni, chiamate di strumenti e note a memory_events; un job di dreaming Spark offline legge un'istantanea di memory_events, importa in blocco una nuova versione della wiki e commuta l'alias</span>
  </span>

<em>Figura 3. Due raccolte, due modi di cercare, un job offline. Concettuale.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> è la base grezza: ogni turno, chiamata di strumento e nota, append-only. È la fonte di verità.</li>
<li><strong><code translate="no">memory_wiki</code></strong> è ciò che produce il dreaming: una pagina per argomento più alcuni fatti iniettati. Le sessioni la leggono tramite un <a href="https://milvus.io/docs/manage-aliases.md">alias</a> che punta alla versione corrente.</li>
<li><strong>Online</strong>, una sessione aggiunge a <code translate="no">memory_events</code>, cerca nella wiki per trovare l'argomento giusto e fa grep negli eventi per i dettagli esatti.</li>
<li><strong>Offline</strong>, un job di dreaming legge un'istantanea di <code translate="no">memory_events</code>, costruisce una nuova versione della wiki come nuova raccolta e commuta l'alias. Le sessioni non aspettano mai.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema: due raccolte</h3><p><code translate="no">memory_events</code>, scritta online, mai modificata:</p><table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Scopo</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, chiave primaria</td><td>Univoco per evento</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">chiave di partizione</a></td><td>Un tenant per agente o utente; ogni richiesta filtra su di esso</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sessione a cui appartiene l'evento</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Millisecondi epoch; finestre temporali e ordinamento</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> o <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analizzatore e corrispondenza abilitati</td><td>Il contenuto; input per BM25, corrispondenza per parole chiave (<code translate="no">TEXT_MATCH</code> richiede sia <code translate="no">enable_analyzer</code> che <code translate="no">enable_match</code>) e corrispondenza di sottostringhe</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding di <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Generato dalla <a href="https://milvus.io/docs/full-text-search.md">funzione BM25</a> di Milvus da <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nome dello strumento, codice di uscita, percorsi dei file, codici di errore</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, scritta da un singolo run di dream, in sola lettura in seguito:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Scopo</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, chiave primaria</td><td>Stabile per argomento, quindi una pagina mantiene il suo id nelle diverse versioni</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, chiave di partizione</td><td>Lo stesso confine di tenant degli eventi</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (una pagina di argomento) o <code translate="no">injected</code> (un breve fatto caricato all'avvio della sessione)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>La pagina; <code translate="no">text</code> ha l'analizzatore attivo</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vettori</td><td>Embedding e BM25 della pagina, per la ricerca ibrida</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY di VARCHAR</td><td>Eventi su cui si basa la pagina: il percorso dal riepilogo all'evidenza</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Quanta evidenza, da quante sessioni, quanto recente</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Quale run ha prodotto questa versione</td></tr>
</tbody>
</table>
<p>Indici: un indice vettoriale su <code translate="no">dense</code> e un indice invertito sparso su <code translate="no">sparse</code> in entrambe le raccolte; su <code translate="no">memory_events</code>, un <a href="https://milvus.io/docs/ngram.md">indice NGRAM</a> su <code translate="no">text</code> per le corrispondenze di sottostringhe, e indici scalari su <code translate="no">kind</code> e <code translate="no">created_at</code>.</p>
<p>Perché due raccolte invece di una con un campo layer:</p>
<ul>
<li><strong>Cicli di vita diversi.</strong> Gli eventi arrivano uno alla volta, per tutto il giorno. La wiki viene ricalcolata in blocco. Tenerle separate significa che una riscrittura del dream non compete mai con le scritture live.</li>
<li><strong>Pubblicazione atomica e rollback.</strong> Ogni run scrive una nuova raccolta wiki completa; l'alias si sposta solo dopo che i controlli superano, e la versione precedente resta per il rollback.</li>
<li><strong>Il log grezzo rimane immutabile.</strong> Nulla in <code translate="no">memory_events</code> deve essere marcato o riscritto dopo un dream. Quali eventi una pagina ha assorbito viene registrato una sola volta, in <code translate="no">source_event_ids</code>.</li>
<li><strong>Corrisponde a come i motori batch scrivono in Milvus.</strong> Importare in blocco una nuova raccolta è l'output naturale di un job Spark, e molto più economico rispetto agli aggiornamenti riga per riga.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Percorso di scrittura</h3><p>Solo <code translate="no">memory_events</code> viene scritto online. Ogni turn e ogni chiamata allo strumento diventano una riga (l'output lungo degli strumenti viene diviso in blocchi), e una nota è una riga con <code translate="no">kind = note</code>. La tua applicazione calcola <code translate="no">dense</code> al momento della scrittura; Milvus calcola il vettore BM25 e mantiene l'indice NGRAM, quindi un nuovo codice di errore o percorso di file è ricercabile con grep appena la riga arriva. Le note non vengono deduplicate al momento della scrittura; questo è il compito del job di dream, che mantiene il percorso critico come un semplice inserimento.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Ricerca: la wiki per la direzione, grep per i dettagli</h3><p>Le due raccolte rispondono a domande diverse, e un agente usa entrambe.</p>
<p><strong>Cerca nella wiki per la direzione.</strong> «Cosa sappiamo delle release?» o «cosa è correlato a questo guasto?» è una domanda semantica. Una <a href="https://milvus.io/docs/multi-vector-search.md">ricerca ibrida</a> su <code translate="no">memory_wiki</code> (dense più BM25, fusa con il <a href="https://milvus.io/docs/rrf-ranker.md">ranker RRF</a>) restituisce le pagine di argomento giuste, e le altre pagine più vicine mostrano cosa è correlato. Ogni risultato porta con sé <code translate="no">source_event_ids</code>: dove vive l'evidenza.</p>
<p><strong>Fai grep degli eventi per i dettagli.</strong> «Cosa ha stampato esattamente il signer?» o «quale comando lo ha risolto?» richiede il testo originale, non un riepilogo. Su <code translate="no">memory_events</code> questo è filtraggio, non similarità:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">corrispondenza per parole chiave</a> (<code translate="no">TEXT_MATCH</code>) per token completi come <code translate="no">E1042</code>;</li>
<li>pattern <code translate="no">LIKE</code>, accelerati dall'indice NGRAM, per frammenti come parte di un percorso o di un nome di funzione;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">filtri JSON</a> su <code translate="no">meta</code>, ad esempio solo chiamate agli strumenti fallite;</li>
<li>intervalli di tempo e <code translate="no">session_id</code>, restituiti in ordine temporale.</li>
</ul>
<p><strong>Combinarle.</strong> Un richiamo tipico cerca prima nella wiki, poi fa grep solo all'interno degli eventi che quella pagina cita, o delle sessioni circostanti. La wiki dice all'agente dove guardare; il grep legge ciò che è realmente accaduto. Se la wiki non ha ancora nulla (un argomento più recente dell'ultimo dream), l'agente fa grep e ricerca ibrida direttamente sugli eventi recenti. I fatti iniettati non vengono affatto cercati; vengono caricati all'avvio della sessione con un semplice filtro su <code translate="no">kind == "injected"</code>.</p>
<p>Questo rispecchia la configurazione migliore del saggio: memoria curata sopra, con ricerca sul materiale grezzo sotto. Un riepilogo può essere obsoleto o sbagliato; gli eventi sono ciò che è accaduto. Non abbiamo ancora misurato quanto contribuisce ciascuna parte su trascrizioni reali di agenti, quindi tratta la suddivisione come un punto di partenza da testare sul tuo carico di lavoro.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Esecuzione del dreaming offline con Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Un run di dream come job Spark: leggi un'istantanea degli eventi e la wiki corrente, raggruppa per agente, analizza gli argomenti, scrivi le pagine con un LLM, verifica ogni affermazione rispetto agli eventi citati, poi importa in blocco una nuova raccolta wiki e commuta l'alias</span>
  </span>

<em>Figura 4. Un run di dream come job Spark. Concettuale.</em></p>
<p>Il dreaming è un job batch su una grande tabella, ed è a questo che serve Spark. Il <a href="https://milvus.io/docs/integrate_with_spark.md">connettore Spark per Milvus</a> legge una raccolta in un DataFrame e riscrive i DataFrame tramite import in blocco, anche su Zilliz Cloud, con una configurazione Databricks documentata. Un run:</p>
<ol>
<li><strong>Lettura.</strong> Carica un'istantanea di <code translate="no">memory_events</code> dall'ultimo run, più la versione corrente della wiki, in DataFrame. Il job lavora su una copia fissa, quindi le sessioni live continuano a scrivere.</li>
<li><strong>Raggruppamento.</strong> Per agente, raggruppa i vettori degli eventi con Spark MLlib (ad esempio k-means). Gli eventi vicini a una pagina wiki esistente si uniscono all'argomento di quella pagina invece di crearne uno nuovo, quindi gli id delle pagine restano stabili.</li>
<li><strong>Analisi.</strong> Valuta ogni argomento per dimensione, recentezza e numero di sessioni coinvolte. Trova note quasi duplicate e coppie che sono vicine ma in disaccordo, come due fix diversi per lo stesso errore; l'ordine temporale e l'evidenza decidono quale è corrente.</li>
<li><strong>Scrittura delle pagine.</strong> Per ogni argomento modificato, chiama un LLM dagli executor per scrivere o aggiornare una pagina: cosa è vero ora, come farlo, guasti noti. Ogni affermazione cita gli id degli eventi da cui proviene.</li>
<li><strong>Verifica.</strong> Controlla ogni affermazione rispetto agli eventi che cita, lo stesso grep che eseguirebbe un agente. Le affermazioni senza evidenza vengono eliminate. Questo è il passaggio di «correggere le note rispetto alle trascrizioni» che il saggio descrive.</li>
<li><strong>Pubblicazione.</strong> Genera gli embedding delle pagine, porta avanti le pagine invariate, scrivi il risultato come nuova raccolta <code translate="no">memory_wiki_&lt;run&gt;</code> tramite import in blocco, controlla i conteggi delle righe e alcune query note, poi commuta l'alias. Mantieni la versione precedente per il rollback. I fatti più usati tra le sessioni diventano righe <code translate="no">injected</code>, entro un budget fisso (l'equivalente di Claude Code sono le prime 200 righe o 25 KB di <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Programmalo ogni notte, o dopo un numero prestabilito di nuove sessioni per agente. Ogni run ricalcola solo gli agenti con nuovi eventi; tutto il resto viene copiato in avanti. Qualsiasi motore che possa leggere un'istantanea di una raccolta e importare in blocco una nuova raccolta si adatta allo stesso schema; qui usiamo Spark perché il suo connettore Milvus è pubblico e documentato.</p>
<p>Controlla la dimensione di ciò che generi. In un task Harvey del saggio di Anthropic la wiki è cresciuta fino a 1,77 volte il corpus di origine, quindi limita la lunghezza delle pagine e tieni traccia del rapporto wiki-eventi per agente.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Dovresti usare il dreaming gestito di Anthropic o costruire il tuo?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Usa il dreaming gestito se esegui già Claude Managed Agents e vuoi la curation senza gestire una pipeline. Costruisci il tuo se ti serve un modello diverso, la tua ricerca o il controllo sulla gestione dei dati. I fatti che determinano la scelta, dalla documentazione sui dreams di Anthropic al 19 novembre 2026:</p>
<table>
<thead>
<tr><th>Domanda</th><th>Dreaming gestito (Anthropic)</th><th>Costruzione propria (es. Milvus + un job Spark di dream)</th></tr>
</thead>
<tbody>
<tr><td>Stato</td><td>Anteprima di ricerca; accesso su richiesta</td><td>Ciò che pubblichi</td></tr>
<tr><td>Input</td><td>Un memory store più da 1 a 100 sessioni</td><td>Qualsiasi cosa registri</td></tr>
<tr><td>Output</td><td>Un nuovo memory store; l'input non viene mai modificato</td><td>A tua scelta; mantieni le vecchie versioni per il rollback</td></tr>
<tr><td>Tempo di esecuzione</td><td>Da minuti a poche ore, asincrono</td><td>Dipende dal tuo job</td></tr>
<tr><td>Costo</td><td>Tariffe token standard per il modello scelto</td><td>Token del modello più storage per gli indici e calcolo</td></tr>
<tr><td>Gestione dei dati</td><td>Non idoneo per ZDR tranne che con Managed Agents self-hosted; non idoneo per HIPAA</td><td>La tua infrastruttura, le tue policy</td></tr>
<tr><td>Ricerca sulla memoria</td><td>Strumenti file nella sandbox; nessun indice vettoriale documentato</td><td>Ricerca ibrida sulla wiki, grep (parole chiave, sottostringhe, filtri JSON) sugli eventi</td></tr>
</tbody>
</table>
<p>La documentazione collega anche una ricetta cookbook per eseguire il tuo dream. I due approcci possono essere combinati: un dream gestito o eseguito in proprio cura la memoria, e Milvus mantiene ogni livello ricercabile.</p>
<h2 id="Try-it" class="common-anchor-header">Provalo<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototipa il design completo su <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> in Docker, o su un <a href="https://cloud.zilliz.com/signup">cluster gratuito di Zilliz Cloud</a> (Zilliz Cloud è Milvus gestito). Milvus Lite è troppo limitato qui: il design si basa su un indice NGRAM e sull'import in blocco di Spark, che richiedono un deployment server. Per il database, vedi <a href="https://github.com/milvus-io/milvus">Milvus su GitHub</a>; per il job offline, la <a href="https://milvus.io/docs/integrate_with_spark.md">guida al connettore Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Cos'è la memoria degli agenti?</h3><p>La memoria degli agenti è la conoscenza che un agente AI acquisisce dal proprio lavoro e conserva tra le sessioni. Il saggio di Anthropic del 6 novembre 2026 la organizza in quattro livelli: trascrizioni ricercabili, note di memoria che l'agente scrive, rappresentazioni strutturate come una wiki e un piccolo contesto iniettato caricato all'inizio di ogni sessione. Esclude il fine-tuning, l'apprendimento in-context e la compattazione.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Che cos'è il sogno di Claude?</h3><p>Il sogno è un processo offline in cui Claude esamina le trascrizioni delle sessioni passate e un archivio di memoria esistente, quindi produce un archivio riorganizzato: duplicati unificati, voci obsolete o contraddette sostituite e nuove intuizioni aggiunte. Nell'API di Claude si tratta di un job asincrono su un archivio di memoria e da 1 a 100 sessioni, in anteprima di ricerca a partire da novembre 2026. L'archivio di input non viene mai modificato.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">La memoria dell'agente sostituisce la RAG o la ricerca vettoriale?</h3><p>Non secondo i risultati di Anthropic. Su un corpus di documentazione di circa 350.000 file, una wiki "sognata" più la ricerca ha soddisfatto il 61% dei criteri valutati, contro il 53% della sola ricerca, e la sola wiki ha raggiunto il 48%. La memoria curata riduce la quantità di ricerche che un agente deve fare, ma il miglior risultato ha mantenuto un livello di ricerca sui materiali grezzi.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Come si costruisce la memoria dell'agente su Milvus?</h3><p>Si utilizzano due collection. Una collection <code translate="no">memory_events</code> solo-append contiene ogni turno, chiamata di strumento e nota; gli agenti la interrogano per dettagli esatti con corrispondenza per parole chiave, corrispondenza per sottostringhe e filtri JSON. Una collection <code translate="no">memory_wiki</code> contiene una pagina per argomento; gli agenti la cercano con ricerca ibrida densa e BM25 per trovare direzione e argomenti correlati. Un job Spark offline raggruppa gli eventi, scrive e verifica le pagine wiki, le importa in blocco come nuova versione della collection e commuta un alias, così le sessioni non vengono mai bloccate e ogni versione può essere ripristinata.</p>
