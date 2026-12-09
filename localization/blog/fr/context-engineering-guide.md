---
id: context-engineering-guide.md
title: 'Ingénierie de contexte pour les agents IA : Un guide pratique'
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
  L'ingénierie de contexte expliquée : en quoi elle diffère de l'ingénierie de
  prompt, pourquoi le contexte des agents échoue, un budget de tokens, et
  comment construire l'étape de sélection sur Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>L'ingénierie du contexte consiste à décider quels jetons un LLM voit à chaque appel : instructions, définitions d'outils, connaissances récupérées, mémoire, état de la conversation et notes. L'ingénierie de prompt ajuste le libellé d'une instruction ; l'ingénierie du contexte construit le système qui assemble, taille et rafraîchit tout autour, étape après étape, dans un budget de jetons fixe.</strong></p>
<p><em>Dernière mise à jour : novembre 2026</em></p>
<p>Un agent qui s'exécute sur 50 étapes effectue 50 appels de modèle, chacun avec un contexte différent. De nombreux échecs d'agent ne viennent pas de « le modèle n'est pas assez intelligent » mais de « on a montré de mauvaises choses au modèle » : 40 schémas d'outils dont il n'avait pas besoin, une erreur obsolète provenant de l'étape 3, un résumé qui a omis la seule contrainte qui comptait. Ce guide couvre ce qui entre dans le contexte d'un agent, comment il échoue, les correctifs, un budget de jetons concret, et comment construire l'étape de sélection sur <a href="https://milvus.io/docs/quickstart.md">Milvus</a> : schéma, chemin d'écriture et chemin de lecture par étape.</p>
<p><strong>Points clés à retenir</strong></p>
<ul>
<li>L'ingénierie du contexte décide <em>ce que le modèle voit</em> ; l'ingénierie de prompt décide <em>comment une instruction est formulée</em>. La première contient la seconde.</li>
<li>Un contexte plus long n'est pas gratuit. Chroma a mesuré une baisse de précision à mesure que l'entrée grandit sur 18 modèles, même pour des tâches simples (<a href="https://www.trychroma.com/research/context-rot">Chroma, juillet 2025</a>).</li>
<li>Un mauvais contexte échoue de manières nommées : dégradation, empoisonnement, distraction, confusion et conflit. Chacun a un correctif différent.</li>
<li>La plupart des techniques se réduisent à quatre mouvements : écrire le contexte, le re-sélectionner, le compresser, ou l'isoler dans une fenêtre séparée.</li>
<li>Donnez à chaque composant un budget de jetons et laissez de la marge. La récupération (outils, documents, mémoire, code) est ce qui permet de garder les parties dynamiques petites.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Qu'est-ce que l'ingénierie du contexte ?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'ingénierie du contexte est la pratique qui consiste à sélectionner l'ensemble complet des jetons qu'un LLM reçoit au moment de l'inférence afin que l'étape suivante ait de bonnes chances de réussir. Anthropic la décrit comme des stratégies pour « sélectionner et maintenir l'ensemble optimal de jetons » pendant l'inférence (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 sept. 2025</a>).</p>
<p>Le terme s'est répandu en juin 2025. Le PDG de Shopify, Tobi Lütke, a <a href="https://x.com/tobi/status/1935533422589399127">écrit</a> qu'il préférait « l'ingénierie du contexte » à l'ingénierie de prompt parce qu'elle nomme mieux la compétence fondamentale : donner au modèle tout ce dont il a besoin pour que la tâche soit raisonnablement résoluble. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">a abondé dans le même sens une semaine plus tard</a>, décrivant les applications LLM industrielles comme remplissant la fenêtre de contexte avec exactement les bonnes informations pour l'étape suivante.</p>
<p>Cela compte plus pour les agents que pour les chatbots à cause de la boucle : un agent assemble le contexte à chaque appel d'outil, et chaque résultat d'outil devient l'entrée de l'appel suivant. Tout ce que vous laissez entrer se cumule.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Comparaison : l'ingénierie de prompt ajuste un appel unique (instruction, modèle, réponse) ; l'ingénierie du contexte reconstruit le contexte à chaque étape d'une boucle d'agent, où les instructions restent fixes, les outils, les connaissances et la mémoire sont re-sélectionnés à chaque étape, et chaque résultat d'outil est ajouté à l'état de l'étape suivante</span>
  </span>

<em>Figure 1. Un prompt unique contre un contexte reconstruit à chaque étape. Schéma conceptuel.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Ingénierie du contexte vs ingénierie de prompt : quelle est la différence ?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'ingénierie de prompt optimise le texte de l'instruction. L'ingénierie du contexte optimise l'intégralité de l'entrée et le système qui la produit. Vous écrivez toujours de bons prompts dans un système conçu pour l'ingénierie du contexte ; vous cessez simplement d'attendre du prompt qu'il porte des informations qu'il ne peut pas contenir.</p>
<table>
<thead>
<tr><th></th><th>Ingénierie de prompt</th><th>Ingénierie du contexte</th></tr>
</thead>
<tbody>
<tr><td>Question centrale</td><td>Comment dois-je formuler cela ?</td><td>Que devrait voir le modèle à cette étape ?</td></tr>
<tr><td>Unité de travail</td><td>Un prompt ou un gabarit</td><td>Chaque appel de modèle dans une exécution multi-étapes</td></tr>
<tr><td>Entrées principales</td><td>Instructions, exemples, format de sortie</td><td>Instructions + outils + données récupérées + mémoire + historique + notes</td></tr>
<tr><td>Échec typique</td><td>Instruction ambiguë ou sous-spécifiée</td><td>Fait manquant, jetons non pertinents, état obsolète ou contradictoire</td></tr>
<tr><td>Outils utilisés</td><td>Modèles de prompt, exemples few-shot, évaluations</td><td>Récupération, recherche vectorielle, résumeurs, magasins de mémoire, sous-agents, compteurs de jetons, traces</td></tr>
<tr><td>Comment déboguer</td><td>Réécrire et relancer le prompt</td><td>Inspecter le contexte assemblé dans une trace, puis corriger le pipeline qui l'a construit</td></tr>
</tbody>
</table>
<p>Règle empirique : si la tâche peut être résolue avec des informations que vous pouvez coller dans un seul prompt, l'ingénierie de prompt suffit. Dès que l'agent a besoin de connaissances externes, de continuité entre les tours, ou de plus d'outils qu'il n'en tient confortablement, le goulot d'étranglement se déplace vers le contexte.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Qu'est-ce qui entre dans la fenêtre de contexte d'un agent ?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La fenêtre de contexte d'un agent comporte six parties, plus un espace réservé pour la réponse. Certaines sont statiques et changent rarement ; les autres sont assemblées à chaque étape par votre code.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagramme d'une fenêtre de contexte d'agent : des fichiers de prompt, un registre d'outils, un index de connaissances, un magasin de mémoire, un journal de session et un magasin de notes alimentent six blocs empilés dans la fenêtre (instructions, définitions d'outils, connaissances récupérées, mémoire, état de la conversation, brouillon) avec un espace de sortie réservé en bas.</span>
  </span>

<em>Figure 2. Les six parties du contexte d'un agent et d'où vient chacune. Les parties en couleur sarcelle sont généralement servies par un index vectoriel.</em></p>
<ol>
<li><strong>Instructions.</strong> Prompt système, rôle, règles, format de sortie et fichiers de projet tels que <code translate="no">AGENTS.md</code> ou <code translate="no">CLAUDE.md</code>. Stables pendant une session, donc placez-les en premier : les fournisseurs qui prennent en charge la mise en cache des prompts réutilisent un préfixe inchangé.</li>
<li><strong>Définitions d'outils.</strong> Nom, description et schéma JSON pour chaque outil appelable. On a tendance à les sous-estimer : connectez quelques serveurs MCP et vous pouvez envoyer des dizaines de schémas à chaque appel.</li>
<li><strong>Connaissances récupérées.</strong> Documentation, tickets, extraits de code, lignes de base de données récupérées pour cette étape.</li>
<li><strong>Mémoire.</strong> Faits et préférences qui survivent à la session : ce que l'utilisateur a décidé la semaine dernière, quelle approche a déjà échoué. Nous couvrons le côté stockage dans <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Mémoire d'agent après l'essai « Dreaming » d'Anthropic</a>.</li>
<li><strong>État de la conversation.</strong> Tours de l'utilisateur, messages de l'agent, appels d'outils et résultats d'outils. C'est la partie qui grandit à chaque tour.</li>
<li><strong>Brouillon.</strong> Le plan de l'agent, la liste de tâches et les notes de travail, idéalement conservés comme un enregistrement unique qu'il peut réécrire plutôt que dispersés dans l'historique.</li>
</ol>
<p>L'espace restant est destiné à la sortie du modèle, y compris les jetons de raisonnement éventuels. Ne prévoyez jamais de remplir la fenêtre à 100 %.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Pourquoi les contextes longs échouent-ils ?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les contextes longs échouent parce que les modèles n'utilisent pas tous les jetons de manière égale, et parce que les mauvais jetons, une fois dans la fenêtre, continuent d'influencer les étapes suivantes. Cinq modes de défaillance nommés couvrent la plupart de ce qui peut mal tourner.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Cinq cartes décrivant les modes de défaillance du contexte : la dégradation du contexte (la précision chute à mesure que l'entrée grandit), l'empoisonnement, la distraction, la confusion et le conflit, chacun avec un exemple et un correctif.</span>
  </span>

<em>Figure 3. La dégradation du contexte est l'effet général de la longueur ; les quatre autres décrivent quel type de mauvais jeton s'est introduit.</em></p>
<p><strong>Dégradation du contexte.</strong> Le terme vient du rapport technique de Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Dégradation du contexte : comment l'augmentation des jetons d'entrée affecte les performances des LLM</em></a> (Hong, Troynikov, Huber ; 14 juillet 2025). Sur 18 modèles, les performances sont devenues moins fiables à mesure que la longueur de l'entrée augmentait, même pour des tâches de récupération simples. Les distracteurs ont aggravé la situation, et sur LongMemEval, chaque modèle a obtenu de meilleurs scores avec un prompt ciblé d'environ 300 jetons qu'avec le prompt complet d'environ 113 000 jetons. Un résultat plus ancien va dans le même sens : les modèles récupèrent mieux les informations au début et à la fin d'une entrée longue qu'au milieu (<a href="https://arxiv.org/abs/2307.03172">Liu et al., « Perdus au milieu », 2023</a>). Pour une analyse plus approfondie des raisons de la dégradation et des stratégies de récupération pour y remédier, voir <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Garder les agents IA ancrés : stratégies d'ingénierie du contexte pour prévenir la dégradation du contexte</a>.</p>
<p>Les quatre autres noms viennent du billet de Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>Comment les contextes longs échouent</em></a> (22 juin 2025), qui attribue au rapport DeepMind Gemini 2.5 le fait d'avoir mis en lumière l'empoisonnement :</p>
<ul>
<li><strong>Empoisonnement du contexte.</strong> Une hallucination ou un fait erroné entre dans le contexte et est référencé encore et encore. L'agent Pokemon de Gemini 2.5 a poursuivi des objectifs impossibles après que de fausses informations sur l'état du jeu se soient glissées dans ses notes.</li>
<li><strong>Distraction du contexte.</strong> L'historique devient si long que le modèle s'appuie dessus au lieu de son entraînement, répétant des actions passées. Breunig cite l'agent Gemini au-delà d'environ 100 000 jetons (anecdotique) et une étude de Databricks où l'exactitude de Llama 3.1 405b a commencé à chuter autour de 32 000 jetons.</li>
<li><strong>Confusion du contexte.</strong> Un contenu superflu, souvent trop d'outils, réduit la qualité des réponses. Dans une étude qu'il cite, un Llama 3.1 8b quantifié a échoué à une tâche avec 46 outils disponibles et a réussi avec 19.</li>
<li><strong>Conflit de contexte.</strong> Des parties du contexte se contredisent, généralement une tentative erronée précoce à côté d'une information correcte ultérieure. Lorsque des chercheurs de Microsoft et de Salesforce ont divisé les prompts de référence sur plusieurs tours, les performances ont chuté de 39 % en moyenne (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Traitez-les comme un vocabulaire de débogage : ouvrez la trace, lisez le contexte exact de l'étape en échec et nommez lequel des cinq vous observez.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Les techniques d'ingénierie du contexte qui fonctionnent<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Presque toutes les techniques font une de quatre choses : écrire le contexte hors de la fenêtre, le sélectionner à nouveau, le compresser, ou l'isoler dans une fenêtre séparée. Ce regroupement provient du billet <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> de LangChain (2 juillet 2025) ; le guide d'Anthropic décrit le même ensemble sous les termes de compaction, prise de notes, sous-agents et récupération juste-à-temps.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Une carte à quatre colonnes des techniques : écriture (notes structurées, écritures mémoire, sortie d'outil déchargée, fichiers de règles), sélection (chargement juste-à-temps, récupération de connaissances, d'outils, de mémoire et de code), compression (compaction, nettoyage des résultats d'outils, élagage, filtres de sortie), isolation (sous-agents, bacs à sable, champs d'état, délimitation par locataire), avec les modes de défaillance que chacune traite.</span>
  </span>

<em>Figure 4. Techniques regroupées par ce qu'elles font à la fenêtre de contexte. Les éléments sarcelle correspondent aux charges de travail de base de données vectorielle.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Récupération et chargement juste-à-temps (sélectionner)</h3><p>Gardez des références légères dans le contexte, comme des chemins de fichiers, des identifiants ou des requêtes de recherche, et ne chargez le contenu que lorsque l'agent en a besoin. Les agents de programmation le font avec <code translate="no">grep</code> et des lectures de fichiers. Pour tout ce qui n'est pas adressable par un nom exact (un document de conception qui parle de « limitation de débit » sans utiliser votre terme de recherche, un souvenir de trois semaines, le bon outil parmi 200), vous avez besoin d'une récupération sémantique : intégrer la requête, rechercher dans un index, et placer les premiers résultats dans le contexte. La récupération hybride, qui combine des vecteurs denses avec la <a href="https://milvus.io/docs/full-text-search.md">recherche en texte intégral BM25</a>, capture à la fois les paraphrases et les identifiants exacts.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Compaction et résumé (compresser)</h3><p>Lorsque l'historique approche d'un seuil, résumez-le et continuez à partir du résumé. Anthropic recommande de commencer par la forme la plus légère : effacer les anciens résultats d'outils sur lesquels l'agent a déjà agi. La compaction est avec perte, et un mauvais résumé peut empoisonner toutes les étapes ultérieures. Gardez donc les tours récents verbatim, préservez explicitement les décisions et les questions ouvertes, et testez votre prompt de résumé sur des traces de la même manière que vous testez tout le reste.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Avant et après compaction : au déclenchement à 75 %, la fenêtre contient des instructions, des connaissances, de longs tours plus anciens verbatim et des résultats d'outils déjà utilisés ; après avoir effacé les résultats d'outils consommés et résumé les tours plus anciens, elle contient un court résumé des décisions et questions ouvertes, des références aux résultats effacés, les tours récents verbatim, et de l'espace libre.</span>
  </span>

<em>Figure 5. Compaction, l'étape la plus légère d'abord. Hauteurs indicatives.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Sous-agents et isolation (isoler)</h3><p>Confiez une tâche ciblée à un sous-agent avec sa propre fenêtre propre et demandez-lui de ne renvoyer qu'un résultat condensé. Anthropic rapporte que les sous-agents qui explorent avec des dizaines de milliers de jetons renvoient généralement de 1 000 à 2 000 jetons à l'agent principal. L'isolation est le correctif le plus efficace contre les conflits : les tentatives échouées restent dans la fenêtre du sous-agent et n'atteignent jamais la fenêtre principale. Le coût est un plus grand nombre total de jetons et un risque de perdre des détails lors du transfert.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Un agent principal envoie des tâches ciblées à trois sous-agents (rechercher le codebase, lire les documents de conception, reproduire l'échec) ; chacun explore dans sa propre fenêtre avec des dizaines de milliers de jetons et renvoie un résultat de 1 000 à 2 000 jetons, de sorte que les impasses n'atteignent jamais la fenêtre principale.</span>
  </span>

<em>Figure 6. Isolation avec des sous-agents.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Sélection d'outils par récupération (sélectionner)</h3><p>Au lieu d'envoyer chaque schéma d'outil à chaque appel, indexez les descriptions d'outils et récupérez ceux qui correspondent à la demande actuelle. L'article RAG-MCP a rapporté une précision de sélection d'outils de 43,13 % contre une référence de 13,62 % lorsque la liste complète des outils était dans le prompt, tout en réduisant de plus de moitié les jetons du prompt (<a href="https://arxiv.org/abs/2505.03275">Gan et Sun, mai 2025</a>). Combinez la correspondance sémantique avec des filtres stricts : permissions, locataire, niveau de risque. La conception ci-dessous montre comment.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Notes structurées (écrire)</h3><p>Laissez l'agent conserver son plan et ses notes de travail en dehors de la fenêtre et les relire quand nécessaire. Les notes survivent à la compaction, et le bloc-notes devient un petit enregistrement que l'agent réécrit au lieu d'une transcription qui ne cesse de croître. Pour une mémoire qui doit durer entre les sessions, écrivez des faits durables dans un magasin avec provenance (qui, quand, depuis quelle source) afin qu'une note erronée puisse être trouvée et supprimée. Notre <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">article sur la mémoire des agents</a> montre une conception Milvus pour cela : un journal d'événements en ajout seul et un wiki organisé reconstruit hors ligne.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Correspondance des techniques aux échecs</h3><table>
<thead>
<tr><th>Symptôme dans la trace</th><th>Mode de défaillance probable</th><th>Première chose à essayer</th></tr>
</thead>
<tbody>
<tr><td>Mauvais outil sélectionné, ou outil halluciné à partir d'un nom similaire</td><td>Confusion</td><td>Récupérer les outils top-k ; resserrer les descriptions d'outils</td></tr>
<tr><td>L'agent répète une action qu'il a déjà essayée</td><td>Distraction</td><td>Effacer les résultats d'outils déjà consommés ; compacter plus tôt</td></tr>
<tr><td>L'agent cite un « fait » issu de sa propre erreur antérieure</td><td>Empoisonnement</td><td>Valider avant d'écrire dans les notes ou la mémoire ; repartir d'un résumé propre</td></tr>
<tr><td>La réponse finale mélange une hypothèse erronée précoce avec des preuves ultérieures</td><td>Conflit</td><td>Élaguer les tentatives échouées ; confier l'exploration à un sous-agent</td></tr>
<tr><td>La qualité baisse à mesure que la session s'allonge, sans qu'aucun élément individuel ne soit en cause</td><td>Détérioration</td><td>Réduire le seuil de compaction ; récupérer moins de chunks, mais de meilleure qualité</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Comment budgéter les tokens dans la fenêtre de contexte<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Attribuez à chaque composant un budget de tokens explicite, contrôlez-le à chaque appel et réservez une marge pour la sortie et les pics. Sans budget, les parties qui grossissent (résultats d'outils et historique) évincencent silencieusement les parties qui comptent (instructions et preuves récupérées).</p>
<p>Voici un exemple détaillé pour une fenêtre de 128K tokens. Les allocations sont un point de départ à ajuster à partir de vos propres traces, et non des optima mesurés.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="Barre empilée à l'échelle d'une fenêtre de 128K tokens : instructions 2K, définitions d'outils 4K, connaissances récupérées 24K, mémoire 3K, état de la conversation 16K, brouillon 3K, résultats d'outils actuels 20K, réserve de sortie 16K et 40K de marge, avec un déclencheur de compaction à 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Barre empilée à l'échelle d'une fenêtre de 128K tokens : instructions 2K, définitions d'outils 4K, connaissances récupérées 24K, mémoire 3K, état de la conversation 16K, brouillon 3K, résultats d'outils actuels 20K, réserve de sortie 16K et 40K de marge, avec un déclencheur de compaction à 96K.</span>
  </span>

<em>Figure 7. Budget de tokens illustratif, dessiné à l'échelle. La compaction se déclenche à 75 % de la fenêtre.</em></p>
<table>
<thead>
<tr><th>Composant</th><th style="text-align:right">Budget (tokens)</th><th style="text-align:right">Part</th><th>Comment il respecte le budget</th></tr>
</thead>
<tbody>
<tr><td>Instructions</td><td style="text-align:right">2 000</td><td style="text-align:right">1,6 %</td><td>Prompt système court ; détails dans des fichiers chargés à la demande</td></tr>
<tr><td>Définitions d'outils</td><td style="text-align:right">4 000</td><td style="text-align:right">3,1 %</td><td>Outils récupérés top-k, pas tous les outils connectés</td></tr>
<tr><td>Connaissances récupérées</td><td style="text-align:right">24 000</td><td style="text-align:right">18,8 %</td><td>Recherche hybride, 8 à 12 chunks réordonnés</td></tr>
<tr><td>Mémoire</td><td style="text-align:right">3 000</td><td style="text-align:right">2,3 %</td><td>Filtrée par utilisateur et récence, dédupliquée</td></tr>
<tr><td>État de la conversation</td><td style="text-align:right">16 000</td><td style="text-align:right">12,5 %</td><td>Résumé glissant plus les derniers échanges verbatim</td></tr>
<tr><td>Brouillon / plan</td><td style="text-align:right">3 000</td><td style="text-align:right">2,3 %</td><td>Un enregistrement de notes que l'agent réécrit</td></tr>
<tr><td>Résultats d'outils actuels</td><td style="text-align:right">20 000</td><td style="text-align:right">15,6 %</td><td>Tronquer les sorties volumineuses ; effacer après utilisation</td></tr>
<tr><td>Réserve de sortie</td><td style="text-align:right">16 000</td><td style="text-align:right">12,5 %</td><td><code translate="no">max_tokens</code>, y compris le raisonnement</td></tr>
<tr><td>Marge</td><td style="text-align:right">40 000</td><td style="text-align:right">31,3 %</td><td>Absorbe les pics ; la compaction se déclenche avant la limite</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128 000</strong></td><td style="text-align:right"><strong>100 %</strong></td><td></td></tr>
</tbody>
</table>
<p>Comptez avec le compteur de tokens de votre fournisseur et consignez les chiffres par composant avec chaque trace, plutôt que d'estimer. Écrivez les seuils comme des règles applicables (« compacter à 75 % », « au maximum 12 chunks récupérés »), pas comme « garder le contexte petit ». La marge est délibérée : compte tenu de la détérioration du contexte, un dernier 30 % vide coûte moins cher que de déboguer ce qui se passe quand il se remplit. Nous n'avons pas encore publié de chiffres mesurés par composant ; consignez les vôtres et ajustez les allocations à partir de ceux-ci.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Où se situe la recherche vectorielle dans l'ingénierie du contexte ?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La recherche vectorielle est l'étape « sélection » pour tout ce que vous ne pouvez pas rechercher par clé exacte. Dans les systèmes d'agents, elle apparaît à quatre endroits, qui servent tous les parties dynamiques et par étape du budget ci-dessus.</p>
<table>
<thead>
<tr><th>Utilisation</th><th>Ce qui est indexé</th><th>Filtre généralement nécessaire</th><th>Remarques</th></tr>
</thead>
<tbody>
<tr><td>Récupération d'outils</td><td>Nom + description de l'outil</td><td>Autorisations, niveau de risque, locataire</td><td>Le plus grand gain une fois que vous dépassez quelques dizaines d'outils</td></tr>
<tr><td>Récupération de connaissances</td><td>Chunks de documents, tickets et wiki</td><td>Produit, version, niveau d'accès</td><td>La recherche hybride dense + BM25 aide pour les identifiants exacts</td></tr>
<tr><td>Récupération de mémoire</td><td>Faits, décisions, résumés d'épisodes</td><td>ID utilisateur, plage temporelle</td><td>Voir <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">l'article sur la mémoire des agents</a></td></tr>
<tr><td>Recherche de code</td><td>Fonctions et chunks de fichiers</td><td>Dépôt, branche, chemin</td><td>Complète <code translate="no">grep</code>, ne le remplace pas</td></tr>
</tbody>
</table><p>Deux propriétés comptent plus que la vitesse brute ici. Premièrement, <strong>la recherche filtrée</strong> : la récupération pour les agents comporte presque toujours une portée (cet utilisateur, ce locataire, des outils en lecture seule), et <a href="https://milvus.io/docs/filtered-search.md">la recherche filtrée dans Milvus</a> applique des filtres scalaires dans le cadre de la requête vectorielle. Pour la mémoire par utilisateur à grande échelle, la <a href="https://milvus.io/docs/use-partition-key.md">clé de partition</a> et les <a href="https://milvus.io/docs/multi_tenancy.md">stratégies multi-locataires</a> maintiennent les données de chaque locataire séparées. Deuxièmement, <strong>la récupération hybride</strong> : Milvus peut exécuter des recherches denses et éparses (BM25) dans une seule requête et les fusionner avec un réordonnanceur tel que RRF, comme décrit dans <a href="https://milvus.io/docs/multi-vector-search.md">la recherche hybride multi-vecteurs</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Comment construire l’étape de sélection sur Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L’étape de sélection est un petit service qui s’exécute avant chaque appel de modèle : elle décide quels outils, documents et souvenirs entrent dans la fenêtre, et elle applique le budget de jetons ci-dessus. Voici une façon de la construire avec Milvus comme seul stockage. Il s’agit d’une conception de référence, pas d’un système évalué sur des benchmarks.</p>
<h3 id="Architecture" class="common-anchor-header">Architecture</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Architecture d’un assembleur de contexte : pour chaque étape d’agent, une requête est construite à partir du message de l’utilisateur et de l’étape courante du plan ; l’assembleur récupère les outils depuis une collection tool_registry avec un filtre de politique, les connaissances depuis une collection knowledge_chunks avec recherche hybride et correspondance par mots-clés, et la mémoire depuis les collections memory_wiki et memory_events ; une étape de budget maintient chaque composant sous sa limite de jetons, ordonne les parties stables en premier, et envoie le contexte assemblé au modèle tout en journalisant les comptages de jetons par composant</span>
  </span>

<em>Figure 8. Un assembleur de contexte sur Milvus. Conceptuel.</em></p>
<p>Pour chaque étape, l’assembleur :</p>
<ol>
<li><strong>Construit une requête</strong> à partir du dernier message de l’utilisateur et de l’étape actuelle du plan de l’agent, et non de tout l’historique.</li>
<li><strong>Sélectionne les outils</strong> depuis <code translate="no">tool_registry</code>, filtrés par politique.</li>
<li><strong>Sélectionne les connaissances</strong> depuis <code translate="no">knowledge_chunks</code>, par le sens et par identifiant exact.</li>
<li><strong>Sélectionne la mémoire</strong> à partir des deux collections de mémoire décrites dans <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">l’essai « Dreaming » d’Anthropic sur la mémoire des agents</a> : chercher le wiki pour l’orientation, faire un grep dans le journal des événements pour les détails.</li>
<li><strong>Applique le budget</strong> : chaque composant est réduit à sa limite, les parties stables passent en premier pour que la mise en cache du préfixe fonctionne, et les comptages de jetons par composant sont journalisés avec la trace.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Schéma</h3><p><code translate="no">tool_registry</code>, une ligne par outil appelable :</p>
<table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, clé primaire</td><td>Serveur plus nom de l’outil, afin que le ré-enregistrement d’un serveur effectue un upsert au lieu de dupliquer</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Serveur MCP ou groupe de fonctions auquel l’outil appartient</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, analyseur et correspondance activés</td><td>Nom plus description ; entrée pour BM25 et la correspondance par mots-clés</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Généré par la <a href="https://milvus.io/docs/full-text-search.md">fonction BM25</a> de Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> ou <code translate="no">write</code> ; le principal filtre de politique</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY de VARCHAR</td><td>Quels rôles d’agent ou locataires peuvent voir l’outil</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Désactiver un outil sans le supprimer</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Jetons que coûte la définition complète dans le prompt, comptés une seule fois à l’enregistrement</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>La définition complète de l’outil transmise au modèle</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, une ligne par morceau de documentation, ticket ou code :</p>
<table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, clé primaire</td><td>Identifiant du document plus position du morceau</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>D’où vient le morceau, pour les citations et la ré-ingestion</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filtres de portée ; les anciennes versions restent recherchables mais hors des résultats par défaut</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Qui peut le voir ; filtré à chaque requête</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyseur et correspondance activés</td><td>Le morceau ; entrée pour BM25 et la correspondance par mots-clés</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vecteurs</td><td>Embedding et BM25 pour la recherche hybride</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY de VARCHAR</td><td>Codes d’erreur, numéros de ticket et noms de symboles extraits à l’ingestion, pour les recherches exactes</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Jetons que coûte le morceau, comptés à l’ingestion</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Fraîcheur, pour les départages et les vérifications de contenu obsolète</td></tr>
</tbody>
</table>
<p>Deux champs font l’essentiel du travail. <strong><code translate="no">token_count</code> et <code translate="no">token_cost</code></strong> permettent à l’assembleur de remplir un budget en additionnant des nombres stockés au lieu de tokeniser les candidats à chaque appel. <strong>Les champs de politique</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) transforment les permissions en <a href="https://milvus.io/docs/filtered-search.md">recherche filtrée</a> : une étape de diagnostic qui filtre sur <code translate="no">risk == "read"</code> ne voit jamais un outil d’écriture, quelle que soit la similarité de sa description. Pour de nombreux locataires, une <a href="https://milvus.io/docs/use-partition-key.md">clé de partition</a> sur le champ locataire et les <a href="https://milvus.io/docs/multi_tenancy.md">stratégies de multi-location</a> permettent de séparer les données de chaque locataire.</p>
<h3 id="Write-path" class="common-anchor-header">Chemin d’écriture</h3><ul>
<li><strong>Outils</strong> : écrits lorsqu’un serveur MCP se connecte ou change. L’assembleur incorpore le nom plus la description, compte les jetons de la définition complète, et fait un upsert par <code translate="no">tool_id</code>. L’enregistrement a lieu rarement, c’est donc peu coûteux.</li>
<li><strong>Connaissances</strong> : ingérées par un pipeline : découpage en morceaux, embedding, comptage de jetons, insertion. Un premier chargement important va plus vite en import en masse (le <a href="https://milvus.io/docs/integrate_with_spark.md">connecteur Spark</a> écrit du Parquet puis l’importe) ; les mises à jour ultérieures sont des insertions ou des upserts par <code translate="no">chunk_id</code>.</li>
<li><strong>Mémoire</strong> : écrite par l’agent au fur et à mesure de son travail, dans un journal d’événements en ajout uniquement, et organisée hors ligne. Cette conception est détaillée dans l’<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">article sur la mémoire</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Chemin de lecture : ce qui se passe à chaque étape</h3><ol>
<li><strong>Outils.</strong> Exécuter une <a href="https://milvus.io/docs/multi-vector-search.md">recherche hybride</a> (dense plus BM25, fusionnée avec RRF) sur <code translate="no">tool_registry</code>, filtrée par <code translate="no">enabled</code>, <code translate="no">risk</code> et rôle. Parcourir les résultats dans l’ordre et ajouter les outils tant que la somme de <code translate="no">token_cost</code> reste sous le budget d’outils (4 000 jetons dans l’exemple ci-dessus). Inclure toujours un petit méta-outil <code translate="no">search_tools</code>, afin que l’agent puisse demander plus d’outils lorsque les meilleurs résultats ne suffisent pas.</li>
<li><strong>Connaissances.</strong> Exécuter une recherche hybride sur <code translate="no">knowledge_chunks</code>, filtrée par produit, version et niveau d’accès. Lorsque la requête contient un identifiant exact (un code d’erreur, un nom de fonction, un numéro de ticket), exécuter également une recherche littérale, afin que le morceau qui le contient ne soit jamais perdu au profit d’une paraphrase qui obtiendrait un meilleur score. Une simple <a href="https://milvus.io/docs/keyword-match.md">correspondance par mots-clés</a> ne suffit pas à elle seule : l’analyseur peut découper <code translate="no">PAY-1042</code> en <code translate="no">pay</code> et <code translate="no">1042</code> et correspondre à l’un ou l’autre jeton. Extraire les identifiants dans un <a href="https://milvus.io/docs/array_data_type.md">champ tableau</a> <code translate="no">identifiers</code> à l’ingestion et filtrer dessus, ou utiliser la <a href="https://milvus.io/docs/phrase-match.md">correspondance de phrase</a> ou un motif <code translate="no">LIKE</code> sur le texte indexé par NGRAM. Réordonner, puis ajouter des morceaux tant que la somme de <code translate="no">token_count</code> reste sous le budget de connaissances.</li>
<li><strong>Mémoire.</strong> Rechercher le sujet pertinent dans le wiki de mémoire, puis faire un grep du journal d’événements dans les événements cités par cette page, dans le budget de mémoire.</li>
<li><strong>Assembler.</strong> Mettre les instructions et les définitions d’outils en premier, car ce sont elles qui changent le moins, puis les connaissances, la mémoire, l’état de la conversation et le scratchpad. Journaliser le nombre de jetons de chaque composant avec la trace.</li>
<li><strong>Compacter si nécessaire.</strong> Si le total dépasse le seuil de compaction (75 % de la fenêtre dans l’exemple), effacer d’abord les résultats d’outils consommés, puis résumer les tours plus anciens.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Exemple concret de remplissage d’un budget d’outils de 4 000 jetons : la recherche hybride classe les outils en lecture seule, un outil d’écriture est retiré par le filtre, l’assembleur ajoute les coûts en jetons stockés dans l’ordre du classement et s’arrête avant l’outil qui dépasserait 4 000, envoyant six outils totalisant 3 850 jetons plus un méta-outil search_tools</span>
  </span>

<em>Figure 9. Remplir le budget d’outils à partir des coûts en jetons stockés. Chiffres illustratifs.</em></p>
<p>Le même modèle couvre la recherche de code : indexer les fonctions et les morceaux de fichiers avec le dépôt, la branche et le chemin comme filtres, et utiliser la correspondance par mots-clés pour les noms de symboles. Pour le code structuré, les index de symboles et un simple <code translate="no">grep</code> restent la première étape la moins chère ; la recherche sémantique gagne sa place dans les dépôts volumineux ou peu familiers. Notre tour d’horizon des <a href="https://milvus.io/blog/claude-code-context-management-tools.md">outils open source pour la gestion du contexte de Claude Code</a> compare les deux approches.</p>
<p><strong>Pourquoi récupérer les outils ?</strong> Avec une douzaine d’outils, on pourrait tous les envoyer. Le modèle devient rentable dès que des serveurs MCP connectés vous amènent à des dizaines ou des centaines d’outils, d’où proviennent les résultats de confusion ci-dessus. Nous n’avons pas encore exécuté notre propre benchmark de sélection d’outils, les chiffres RAG-MCP ci-dessus constituent donc la meilleure référence publique pour l’ampleur de l’effet.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Une liste de contrôle pour l’ingénierie de contexte en production<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Journaliser le contexte assemblé pour chaque appel de modèle, avec les comptages de jetons par composant.</li>
<li>Budgéter chaque composant ; compacter bien en dessous de la taille de la fenêtre.</li>
<li>Mettre le contenu stable en premier pour que la mise en cache du préfixe fonctionne.</li>
<li>Récupérer les outils, les documents et les souvenirs à chaque étape, avec des filtres de portée.</li>
<li>Effacer les résultats d’outils consommés ; sortir les grandes sorties de la fenêtre et conserver une référence.</li>
<li>Valider avant d’écrire dans les notes ou la mémoire, et conserver la provenance.</li>
<li>Confier l’exploration bruitée à des sous-agents.</li>
<li>Classifier un échec (pourriture, empoisonnement, distraction, confusion, conflit) avant de modifier les prompts.</li>
</ol>
<p>Les agents qui s’exécutent sur plusieurs sessions ont aussi besoin d’une mémoire durable, ce qui est un problème de stockage autant qu’un problème de contexte. <strong><a href="https://cloud.zilliz.com/signup">Construisez l’étape de sélection et la mémoire des agents sur Zilliz Cloud — offre gratuite</a></strong>, ou exécutez <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> localement dans Docker.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Qu’est-ce que l’ingénierie de contexte en termes simples ?</h3><p>L'ingénierie de contexte consiste à choisir ce qu'un modèle d'IA voit à chaque appel. Pour un agent, cela signifie sélectionner les instructions, les définitions d'outils, les documents récupérés, les mémoires, l'historique de conversation et les notes qui entrent dans la fenêtre de contexte, et exclure tout le reste. L'objectif est de fournir au modèle suffisamment d'informations pour que l'étape suivante réussisse, sans le submerger de jetons non pertinents ou contradictoires.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">L'ingénierie de contexte remplace-t-elle l'ingénierie de prompt ?</h3>
<p>Non. L'ingénierie de prompt fait partie de l'ingénierie de contexte. Vous avez toujours besoin d'instructions claires et bien structurées, mais dans les systèmes d'agents, les instructions ne représentent généralement qu'une petite part des jetons. La majeure partie du contexte est constituée de définitions d'outils, de données récupérées et d'historique. La plupart des problèmes de qualité proviennent donc de ce qui est sélectionné et conservé, ce qui relève de l'ingénierie de contexte.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Qu'est-ce que la pourriture de contexte ?</h3>
<p>La pourriture de contexte désigne la baisse de précision des LLM lorsque la longueur de l'entrée augmente, même quand la tâche reste simple. Chroma a inventé ce terme dans un rapport technique de juillet 2025 qui a testé 18 modèles et constaté que les performances devenaient moins fiables avec des entrées plus longues et du contenu distrayant. La leçon pratique est d'envoyer moins de jetons, mais plus pertinents, plutôt que de s'appuyer sur une grande fenêtre de contexte. Nous approfondissons ce sujet dans <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Quelle doit être la taille du contexte de mon agent ?</h3>
<p>Dimensionnez-le selon un budget, et non selon le maximum du modèle. Un point de départ viable consiste à allouer des limites de jetons explicites par composant (instructions, outils, connaissances récupérées, mémoire, historique, notes, sortie) et à déclencher la compaction autour de 70 à 80 % de la fenêtre, en laissant le reste comme marge de manœuvre. Mesurez ensuite les comptages réels de jetons par composant dans vos traces et ajustez à partir de là.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Comment une base de données vectorielle aide-t-elle à l'ingénierie de contexte ?</h3>
<p>Une base de données vectorielle gère l'étape de « sélection » pour les contenus qui ne peuvent pas être recherchés par clé exacte. Elle récupère les quelques outils, extraits de documents, fragments de code ou mémoires pertinents pour l'étape en cours, filtrés par utilisateur, tenant ou permission, afin que seuls ceux-ci atteignent le modèle. Cela maintient les parties dynamiques du contexte à une taille réduite, ce qui remédie à la confusion de contexte et à la pourriture.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Dois-je utiliser des sous-agents ou la compaction pour les tâches longues ?</h3>
<p>Utilisez la compaction lorsque l'historique d'un agent s'allonge mais que le travail suit un fil unique ; elle préserve la continuité au prix de certains détails. Utilisez des sous-agents lorsque la tâche comporte des parties séparables, comme la recherche dans une base de code ou la lecture de nombreux documents, car chaque sous-agent explore dans une fenêtre propre et ne renvoie qu'un résultat court. De nombreux agents de production utilisent les deux.</p>
