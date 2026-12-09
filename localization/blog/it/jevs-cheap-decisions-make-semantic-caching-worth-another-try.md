---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: >-
  Le decisioni economiche di Jev rendono il caching semantico degno di un altro
  tentativo.
author: 'James Luan, CTO of Zilliz'
date: 2026-10-12T00:00:00.000Z
cover: assets.zilliz.com/jevs_cheap_decisions_semantic_caching_cover_08494007d4.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, GPTCache, semantic caching, LLM caching'
meta_title: |
  Jev’s Cheap Decisions Make Semantic Caching Worth Another Try
desc: >-
  Zilliz CTO James Luan rivisita GPTCache con Jev, testando se controlli
  economici delle risposte possano ridurre i falsi hit della cache e rendere il
  caching semantico degno di un altro tentativo.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Quando TypeSafe AI ha rilasciato <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> il 15 settembre, ho pensato a un progetto che il nostro team aveva avviato nel 2023: GPTCache.</p>
<p>Jev prende un insieme di informazioni e una serie di domande definite, poi restituisce decisioni strutturate: un sì o un no, una scelta o un punteggio, con le relative probabilità. Il suo <a href="https://docs.typesafe.ai/models">prezzo indicato</a> è di $0,042 per milione di token di input, senza alcun addebito per l'output.</p>
<p>Abbiamo costruito <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> per trovare una domanda già affrontata che fosse semanticamente simile a una nuova richiesta, per poi riutilizzare la risposta invece di chiamare di nuovo un large language model. Il progetto ha attirato più di 8.200 stelle su GitHub, ma ci ha anche lasciato un problema difficile: due domande possono essere abbastanza simili da essere recuperate insieme pur richiedendo risposte diverse.</p>
<p>Avevamo preso in considerazione l'uso di un altro modello per verificare ogni risposta in cache prima di restituirla. Il problema era l'economia. Una cache esiste per evitare costose chiamate al modello. Aggiungere una chiamata costosa per validare ogni hit potrebbe erodere gran parte dei risparmi.</p>
<p>Jev ha reso quel compromesso di nuovo degno di essere testato. Volevo vedere se un controllo di riutilizzo economico potesse intercettare gli errori che la ricerca per similarità non aveva rilevato.</p>
<custom-h1>Le sfide che GPTCache deve affrontare</custom-h1><p>All'inizio del 2023, quasi tutti nel nostro team usavano GPT. Due pattern sono diventati rapidamente evidenti: le chiamate erano costose e molte domande si ripetevano.</p>
<p>“Come reimposto la mia password?” e “Cosa devo fare se ho dimenticato la password?” sono chiavi di cache diverse, ma spesso richiedono la stessa risposta. Lo stesso vale per molte FAQ. Come team che sviluppa database vettoriali, sapevamo già come trovare contenuti semanticamente simili. Perché non usare quella capacità per evitare di generare ripetutamente la stessa risposta?</p>
<p>Abbiamo avviato GPTCache a marzo. Entro aprile era su <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> con il titolo “Riduci i costi delle API LLM di 10 volte”, ed è stato presto integrato in LangChain.</p>
<p>Con il crescere della varietà dei carichi di lavoro, i limiti della similarità sono diventati più difficili da ignorare:</p>
<ul>
<li>Un utente chiede solo codice, ma la risposta in cache include due paragrafi di spiegazione. Un programma a valle potrebbe non riuscire a interpretarla.</li>
<li>Un utente chiede dieci frasi che terminano con “Gaming”, ma la risposta in cache termina ogni frase con “gaming” in minuscolo. Il significato è vicino; l'output richiesto è comunque sbagliato.</li>
<li>Una domanda sui farmaci per la pressione sanguigna disponibili nel Regno Unito assomiglia a una domanda generica su quei farmaci, ma la restrizione regionale cambia ciò che deve essere incluso nella risposta.</li>
<li>Due richieste sono identiche, ma la risposta in cache si ferma a “Ecco i passaggi.” Una corrispondenza esatta non può rendere utilizzabile una risposta incompleta.</li>
</ul>
<p>Abbiamo provato ad aggiungere un reranker per valutare la relazione tra le richieste. Ma un confronto da domanda a domanda non verifica se la risposta è completa, se segue il formato richiesto, se corrisponde alla regione o alla versione pertinente, o se è aggiornata. Il nostro <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> riconosce che gli hit della cache semantica possono produrre falsi positivi.</p>
<p>Dovevamo decidere se quella particolare risposta potesse soddisfare la richiesta che avevamo di fronte.</p>
<custom-h1>Possiamo verificare la risposta prima di riutilizzarla?</custom-h1><p>Per questo esperimento, ho mantenuto il processo di retrieval e ho aggiunto un passaggio decisionale immediatamente prima di restituire una risposta in cache. Jev ha ricevuto la richiesta corrente, la richiesta in cache, la risposta in cache e le informazioni temporali disponibili. Gli ho chiesto di valutare cinque dimensioni:</p>
<ul>
<li><strong>Compito:</strong> La risposta risolve il compito che l'utente sta chiedendo ora? Una soluzione fattibile non soddisfa una richiesta di soluzione ottimale.</li>
<li><strong>Vincoli:</strong> Condizioni come regione, versione e quantità corrispondono ancora? Una richiesta di stringhe che contengono una frase è diversa da una richiesta di stringhe che iniziano con essa.</li>
<li><strong>Output:</strong> La risposta è completa e soddisfa i requisiti di lingua, formato, maiuscole/minuscole e output di solo codice?</li>
<li><strong>Attualità:</strong> La risposta dipende da informazioni che potrebbero essere cambiate? Di solito la traduzione no; un prezzo corrente sì.</li>
<li><strong>Contesto:</strong> Le informazioni necessarie per rispondere alla richiesta sono disponibili? Se un utente chiede di modificare “il codice qui sopra” e quel codice manca, una risposta di un'altra conversazione non può colmare la lacuna.</li>
</ul>
<p>Ho usato il punteggio più basso dei cinque per decidere se consentire il riutilizzo. Un punteggio elevato di allineamento al compito non può compensare un requisito di output non soddisfatto. La risposta va direttamente all'utente, quindi ogni condizione essenziale deve essere rispettata.</p>
<p>Il controllo valuta solo il riutilizzo; non verifica in modo indipendente i fatti, i calcoli o il codice contenuti nella risposta in cache.</p>
<custom-h1>Mettere Jev alla prova</custom-h1><p>Ho utilizzato 1.536 esempi tratti dai dataset <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> e <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> di vCache. Ogni esempio conteneva una richiesta corrente, una richiesta in cache e una risposta in cache. Ho riservato 384 esempi per la selezione della soglia e 1.152 per il test di validazione. La cache è rimasta fissa per tutto il tempo: nessuna nuova voce e nessuna rimozione.</p>
<p>Il confronto includeva Jev, <a href="https://huggingface.co/convaiinnovations/laya">Laya</a> e la baseline reranker di GPTCache. Laya è un modello open con 421 milioni di parametri, basato su ModernBERT-large.</p>
<p>Jev e Laya hanno valutato le stesse cinque dimensioni e potevano ispezionare la risposta e le informazioni temporali. Ho dovuto accorciare sostanzialmente le istruzioni di Laya per ottenere risultati utilizzabili. Il reranker riceveva solo le richieste corrente e in cache e usava un cross-encoder per valutare la loro rilevanza. Ho confrontato la similarità tra le richieste verificando anche la risposta stessa.</p>
<p>Nel primo round ho utilizzato soglie fisse di 0,70 per Jev, 0,60 per Laya e 0,80 per il reranker. Ho escluso quattro esempi con etichette incerte dai calcoli di precisione e recall.</p>
<table>
<thead>
<tr><th><strong>Metodo</strong></th><th><strong>Riutilizzi corretti</strong></th><th><strong>Riutilizzi errati</strong></th><th><strong>Risposte riutilizzabili mancate</strong></th><th><strong>Precisione</strong></th><th><strong>Recall</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99,7%</td><td>72,1%</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46,8%</td><td>63,0%</td></tr>
<tr><td>Reranker</td><td>401</td><td>477</td><td>104</td><td>45,7%</td><td>79,4%</td></tr>
</tbody>
</table>
<p>Qui, la precisione è la quota di risposte accettate che erano riutilizzabili; il recall è la quota di risposte riutilizzabili che il metodo ha accettato.</p>
<p>Il reranker ha recuperato il maggior numero di risposte riutilizzabili, ma ha anche consentito 477 riutilizzi errati. La sola similarità non distingueva le risposte che soddisfacevano la richiesta corrente da quelle che non la soddisfacevano.</p>
<p>Laya ha ridotto i riutilizzi errati a 361 dopo aver avuto accesso alla risposta, ma la sua precisione era ancora solo del 46,8%. Jev ha accettato 364 risposte riutilizzabili e solo un riutilizzo errato, rifiutando 141 risposte che avrebbero potuto essere riutilizzate.</p>
<p>Per una cache, è un compromesso che sono disposto ad accettare. Un miss significa pagare per un'altra generazione. Un hit errato significa dare all'utente una risposta che non corrisponde alla richiesta.</p>
<p>Dovevo ancora capire se la soglia sarebbe rimasta valida su nuove richieste. Un modello può ridurre i suoi errori semplicemente rifiutando più risposte. Perché questo sia utile in un sistema in produzione, serviva una soglia selezionata su un insieme di esempi che funzionasse anche su un altro.</p>
<p>Per il secondo round ho utilizzato solo i 384 esempi di calibrazione per selezionare soglie che puntassero ad almeno il 99% di precisione di riutilizzo. Ho poi applicato quelle soglie ai restanti 1.152 esempi senza modificarle.</p>
<table>
<thead>
<tr><th><strong>Metodo</strong></th><th><strong>Selezione della soglia su 384 esempi</strong></th><th><strong>Riutilizzi corretti sul test set</strong></th><th><strong>Riutilizzi errati sul test set</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Soglia selezionata di 0,80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>La soglia selezionata ha accettato 3 risposte, tutte corrette</td><td>10</td><td>6</td></tr>
<tr><td>Reranker</td><td>Nessuna soglia ha raggiunto l'obiettivo accettando esempi</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>La soglia selezionata di Jev si è mantenuta sul test di validazione: 227 riutilizzi corretti e nessun riutilizzo errato osservato. Quella di Laya no. La sua precisione perfetta su soli tre esempi di calibrazione è diventata dieci riutilizzi corretti e sei errati sul test set. Il reranker poteva raggiungere l'obiettivo solo rifiutando tutto.</p>
<p>Questo è il comportamento che mi serve da una cache: una soglia scelta su esempi passati deve rimanere utile su nuove richieste. Jev ha fatto questo nelle due partizioni. Non leggerei un punteggio di 0,80 come una probabilità universale di correttezza dell'80%, né assumerei che i carichi di lavoro futuri non avranno falsi hit nella cache.</p>
<custom-h1>Cambiare la regola senza riaddestrare</custom-h1><p>Un esempio mi ha insegnato tanto quanto i risultati aggregati.</p>
<p>La mia prima regola di attualità trattava le informazioni temporali mancanti come un rischio. Ha senso per prezzi, notizie o inventario. Senza sapere quando è stata prodotta una risposta, può essere difficile giudicare se sia ancora attuale.</p>
<p>Ma la regola rifiutava anche una domanda ipotetica: “Se potessi trasformare qualsiasi oggetto in oro, cosa sceglieresti per massimizzarne il valore?” La domanda non dipendeva dalla data odierna né da eventi recenti. Eppure, senza un timestamp, era facile ottenere un punteggio di attualità basso.</p>
<p>L'errore era nella mia regola. L'assenza di informazioni temporali non significa che le informazioni temporali siano necessarie.</p>
<p>Ho modificato il controllo per chiedere prima se la risposta dipende da fatti esterni che cambiano nel tempo. Solo allora dovrebbe valutare se le informazioni sono abbastanza aggiornate. Se il compito è indipendente dal tempo, il controllo di attualità viene superato. Con la regola rivista, l'esempio ipotetico ha ottenuto un punteggio di 0,92 ed è stato accettato per il riutilizzo.</p>
<p>Non ho aggiunto dati di addestramento e non ho riaddestrato il modello. Ho cambiato la regola e la decisione è cambiata di conseguenza.</p>
<p>I criteri di riutilizzo cambiano con la richiesta. Una soluzione fattibile può diventare inaccettabile quando l'utente chiede una soluzione ottimale. “Contiene” e “inizia con” possono sembrare simili ma richiedono output diversi. Una query può richiedere informazioni aggiornate; un'altra può funzionare con una risposta di mesi fa.</p>
<p>Con un classificatore convenzionale, cambiare i criteri di decisione significa spesso raccogliere esempi e riaddestrare o fare fine-tuning. Qui ho potuto cambiare la regola scritta e testare il nuovo comportamento su contro-esempi.</p>
<p>Laya ha faticato con le istruzioni complete nella mia configurazione. Nessuno dei 48 esempi stratificati ha raggiunto un punteggio di 0,70. Anche una richiesta di traduzione con la risposta candidata “Bonjour.” poteva fallire il controllo di attualità, sebbene le regole dicessero esplicitamente che la traduzione di solito non richiede informazioni aggiornate. L'accorciamento delle istruzioni ha prodotto i risultati principali di cui sopra, ma la soglia non ha comunque preservato la precisione del set di calibrazione sui dati di validazione.</p>
<p>Per il riutilizzo della cache, ho bisogno di un'applicazione coerente delle regole alla base del punteggio.</p>
<custom-h1>Il controllo aggiuntivo vale la pena?</custom-h1><p>Ho anche misurato la latenza decisionale. L'API remota di Jev aveva una latenza mediana di 0,79 secondi nei miei test, inclusi i tempi di rete e di accodamento. Laya girava localmente su un M4 Pro con una mediana di 0,27 secondi. Ho eseguito il reranker in batch su CPU, quindi i suoi tempi non erano direttamente confrontabili.</p>
<p>0,79 secondi aggiuntivi contano nel percorso della richiesta. Li valuterei confrontandoli con il costo e la latenza della generazione che si evita. Una risposta breve di un modello veloce offre un compromesso diverso rispetto a un compito di ragionamento che produce migliaia di token.</p>
<custom-h1>Dove proverei le decisioni economiche di Jev in futuro</custom-h1><p>Quando abbiamo costruito GPTCache nel 2023, volevamo evitare una chiamata al modello non necessaria. Con i modelli di ragionamento e gli agenti, il lavoro non necessario può costare molto di più. Una risposta di ragionamento può generare migliaia o decine di migliaia di token. Un agente può fare molte chiamate al modello per completare un singolo compito.</p>
<p>La terminazione anticipata è un altro ambito in cui lo proverei. Dopo che un modello di ragionamento ha generato 3.000 token, un passaggio decisionale potrebbe valutare se ha informazioni sufficienti per concludere o se è fuori strada. In precedenza, verificare se continuare poteva richiedere a sua volta una costosa chiamata al modello. Un controllo economico rende la terminazione anticipata degna di essere testata.</p>
<p>Vedo un'opportunità simile nelle operations. L'autoscaling si basa comunemente sull'utilizzo della CPU, sulle query al secondo e sulla lunghezza della coda. Questi segnali non descrivono tutto del carico di lavoro. Un batch di costose ricerche ibride è diverso da semplici point lookup. Gli errori causati da un nodo non sano sono diversi dagli errori causati da parametri client errati. Un ticket di assistenza di un cliente relativo a un evento della prossima settimana può essere un motivo per preparare la capacità in anticipo.</p>
<p>Per questi casi, chiederei al modello di leggere le richieste, i log o i ticket e restituire una decisione su cui il sistema possa agire. Questi compiti spesso non richiedono la generazione di un report di analisi.</p>
<p>Permessi, limiti delle risorse e regole di sicurezza appartengono ancora al codice. La parte che richiede l'interpretazione del contenuto è dove prenderei in considerazione un modello decisionale più economico.</p>
<p>Ho ripreso in mano GPTCache perché verificare una risposta era diventato abbastanza economico da provarci. Gli esperimenti mi hanno dato un compromesso molto più chiaro: Jev ha ridotto nettamente i riutilizzi errati in questi test, ma ha rifiutato alcuni hit validi e ha aggiunto latenza. È un punto di partenza utile per un design che abbiamo faticato a far funzionare.</p>
<p>Con la crescita dei carichi di lavoro di ragionamento e degli agenti, mi aspetto che quella decisione diventi più preziosa: sapere quando una chiamata costosa al modello è effettivamente necessaria.</p>
