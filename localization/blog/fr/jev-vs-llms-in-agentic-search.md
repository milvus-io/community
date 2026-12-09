---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLMs dans la recherche agentique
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
  Nous avons testé Jev dans DeepSearcher, MemSearch et Vector Graph RAG pour
  voir où il améliore la latence de décision et le coût—et où les
  réordonnanceurs dédiés et les LLM gagnent encore.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> attire beaucoup d’attention ces derniers temps, et je comprends pourquoi.</p>
<p>La plupart des LLM sont conçus pour générer du texte. <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, le premier modèle System One de TypeSafe AI, adopte une approche différente. Donnez-lui un contexte et une question, et il renvoie directement une décision : un choix, un score ou un jugement vrai/faux. Aucune réponse longue à générer, ce qui signifie que ces décisions peuvent être beaucoup plus rapides et moins coûteuses.</p>
<p>Le premier cas d’usage qui m’est venu à l’esprit a été la <strong>recherche agentique</strong>.</p>
<p>Les agents de recherche prennent constamment des décisions. Doivent-ils continuer à chercher ou s’arrêter ? Quels souvenirs récupérés méritent d’être conservés ? Quelles relations doivent-ils suivre pour trouver une réponse ? Aujourd’hui, beaucoup de ces décisions sont confiées à des LLM généralistes, même si le résultat attendu est souvent un simple score ou un oui/non.</p>
<p>Si Jev peut prendre ces décisions aussi bien, mais plus rapidement et à moindre coût, cela pourrait changer la façon dont nous construisons les pipelines de recherche agentique.</p>
<p>J’ai donc décidé de le mettre à l’épreuve.</p>
<p>J’ai intégré Jev dans trois de nos projets open source—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a> et <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—et je l’ai comparé aux modèles déjà utilisés dans leurs flux de récupération.</p>
<p>Les trois expériences couvraient des tâches de difficulté croissante, depuis la décision d’arrêter la recherche jusqu’au reclassement des souvenirs et au filtrage des relations dans la récupération multi-sauts. Les résultats m’ont donné une image beaucoup plus claire de là où Jev fonctionne bien, et de là où un modèle plus spécialisé ou plus puissant reste pertinent.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs LLM dans la recherche agentique : un rappel identique, des décisions 4 fois plus rapides avec Jev<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En 2025, Deep Research d’OpenAI a beaucoup attiré l’attention sur la recherche agentique : au lieu de récupérer l’information une seule fois et de produire immédiatement une réponse, un agent cherche de manière itérative, en utilisant ce qu’il a appris pour décider de la suite.</p>
<p>Nous avons conçu et publié en open source <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> autour de cette idée, permettant aux agents de fouiller itérativement des données privées pour répondre à des questions complexes. Une décision de ce processus est particulièrement intéressante : <strong>l’agent a-t-il suffisamment d’éléments pour arrêter la recherche ?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Nous utilisons normalement un LLM pour porter ce jugement. Mais le modèle ne doit pas répondre à la question de l’utilisateur. Il doit seulement examiner l’historique de recherche actuel et décider si une nouvelle phase de récupération est nécessaire.</p>
<p>Cela semblait être un travail idéal pour Jev.</p>
<p>J’ai utilisé 100 questions multi-sauts issues des données d’évaluation de DeepSearcher et comparé Jev 1.13.0 avec le service DeepSeek Flash utilisé dans notre flux existant. Les deux modèles ont reçu le même historique de recherche enregistré et ont pris des décisions d’arrêt sur les mêmes trajectoires de recherche, avec un maximum de sept phases.</p>
<p>Voici ce que nous avons constaté.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Les résultats de récupération étaient presque identiques. Les deux modèles ont atteint 93,25 % de Recall@5, et Jev a eu besoin d’à peu près le même nombre de phases de recherche.</p>
<p>Mais Jev a été beaucoup plus rapide. La latence médiane des réponses API est passée de 2,23 secondes à 0,55 seconde—soit une amélioration d’environ <strong>4x</strong>. Le coût estimé des décisions d’arrêt était également environ <strong>7,5x inférieur</strong>.</p>
<p>C’est un très bon compromis.</p>
<p>Pour être précis, ces mesures concernent l’étape de décision d’arrêt, et non l’ensemble du pipeline de recherche agentique. Les estimations de coût excluent la récupération, la génération de réponses intermédiaires et les autres appels de modèles. Le Recall@5 mesure également la récupération des éléments probants plutôt que l’exactitude de la réponse finale.</p>
<p>Et bien que les deux modèles aient atteint le même rappel global, ils n’ont pas toujours pris des décisions d’arrêt identiques. Néanmoins, pour cette charge de travail, Jev a fourni la même qualité de récupération globale pour une fraction de la latence et du coût de décision.</p>
<p>Je pense que la raison est simple. Le modèle n’a pas besoin de générer une explication ni de raisonner sur une question ouverte. La tâche est toujours la même : étant donné les éléments rassemblés jusqu’à présent, y a-t-il assez d’informations pour répondre ?</p>
<p>Une fois la question formulée ainsi, le système n’a besoin que d’une décision structurée.</p>
<p><strong>Pour ce type de décision étroitement définie dans une boucle de recherche, je serais prêt à remplacer le LLM généraliste par Jev.</strong></p>
<p>Bien sûr, décider quand arrêter la recherche est relativement simple. Je voulais voir si Jev pouvait faire aussi bien lorsque le jugement lui-même devenait plus exigeant.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs LLM dans le reclassement de la mémoire d’agent : Jev aide, mais un reranker dédié gagne encore<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avions auparavant testé Jev sur des benchmarks publics de récupération et constaté qu’il pouvait étonnamment bien se comporter face à des rerankers dédiés, parfois même les surpasser. Mais les benchmarks publics ne reflètent pas toujours ce qui se passe avec des données spécialisées et propres à une application.</p>
<p>Pour la deuxième expérience, j’ai choisi une charge de travail très différente de la récupération documentaire classique : la recherche dans la mémoire d’un agent de codage.</p>
<p>Notre projet open source <a href="https://github.com/zilliztech/memsearch">MemSearch</a> donne aux agents de codage tels que Claude Code et Codex une mémoire persistante. Il stocke les conversations de développement et l’expérience accumulée dans des fichiers Markdown, permettant aux agents de retrouver le contexte pertinent même après la fin d’une session.</p>
<p>Pour ce test, nous avons utilisé les 2 172 questions existantes de MemSearch, couvrant à la fois les requêtes en chinois et leurs traductions anglaises. Nous avons conservé la récupération initiale des candidats fixe avec les plongements denses BGE-M3 et comparé trois approches : le classement par plongements original sans reclassement, Jev, et Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev a nettement amélioré les résultats.</p>
<p>Il a fait passer le Recall@5 de 74,71 % à 79,41 %, soit un gain de 4,70 points de pourcentage. Il a donc fait plus que simplement reproduire l’ordre des plongements d’origine. Il a pu reconnaître des souvenirs utiles que la récupération initiale n’avait pas classés assez haut. Mais Voyage rerank-3 a tout de même obtenu de meilleurs résultats, atteignant 81,87 % de Recall@5.</p>
<p>L’écart était encore plus visible sur le MRR@10, où Voyage était nettement meilleur pour placer le premier résultat pertinent en tête. Nous avons observé la même tendance générale en chinois et en anglais.</p>
<p>Ce qui m’a surpris, c’est la comparaison des coûts. Pour cette charge de travail, le coût estimé du reclassement avec Jev était d’environ <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0,120 pour Voyage. Jev n’était pas moins cher non plus.</p>
<p>Mon hypothèse est que le reclassement de la mémoire peut exiger plus de raisonnement qu’il n’y paraît. La mémoire d’un agent de codage n’est pas seulement un ensemble de faits indépendants. Elle contient souvent une séquence d’événements : une erreur, plusieurs correctifs tentés, une approche qui échoue, puis une solution fonctionnelle. Pour classer correctement ces souvenirs, le modèle peut avoir besoin de comprendre comment ces événements sont liés entre eux. Cela va au-delà de la reconnaissance de la similarité sémantique entre deux textes.</p>
<p>Cette expérience ne prouve pas que c’est la raison pour laquelle Jev est resté en retrait, mais c’est une explication plausible. Jev est conçu pour prendre des décisions rapides plutôt que pour générer un processus de raisonnement étendu, et certaines tâches de classement peuvent bénéficier de ce raisonnement supplémentaire.</p>
<p>Pour l’instant, <strong>je choisirais encore un reranker dédié tel que Voyage pour cette charge de travail particulière de recherche en mémoire.</strong> Il nous a offert une meilleure qualité de récupération et un coût estimé inférieur.</p>
<p>Le résultat m’a aussi rappelé pourquoi il est important de tester sur des données réelles d’application. Un modèle qui paraît excellent sur un benchmark public peut se comporter très différemment une fois qu’il classe les informations complexes et fortement contextuelles que votre application utilise réellement.</p>
<p>L’expérience suivante a poussé Jev plus loin, dans une tâche de récupération où la compréhension des relations entre les éléments est essentielle pour obtenir la bonne réponse.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs LLM dans la récupération graphique multi-sauts : Jev est meilleur que GPT-4o-mini, mais pas que GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Notre troisième projet, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, combine la recherche vectorielle avec les relations entre entités. Au lieu de s’appuyer uniquement sur des documents récupérés individuellement, il peut suivre les connexions entre entités pour répondre à des questions nécessitant plusieurs informations.</p>
<p>Dans Vector Graph RAG, un LLM généraliste gérait initialement cette étape de classement et de filtrage des relations. C’est aussi l’une des parties les plus lentes du pipeline. De nombreuses relations candidates peuvent être renvoyées ; l’entrée peut devenir longue, et le modèle doit les traiter avant de renvoyer sa sélection.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>J’ai donc remplacé cette étape par Jev et je l’ai testé contre GPT-4o-mini et GPT-5-mini.</p>
<p>Nous avons évalué 500 questions chacun de MuSiQue et HotpotQA, en utilisant les mêmes relations candidates et le même dispositif de récupération de passages pour les modèles comparés.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev a surpassé GPT-4o-mini sur les deux ensembles de données.</p>
<p>Sur HotpotQA, il a atteint 93,50 % de Recall@5, à seulement un point de pourcentage de GPT-5-mini. C’est un résultat respectable pour un modèle conçu autour de décisions rapides et structurées.</p>
<p>Mais l’écart s’est creusé sur MuSiQue.</p>
<p>Jev a obtenu 68,87 %, contre 73,00 % pour GPT-5-mini, soit une différence de 4,13 points de pourcentage. Les résultats publiés de HippoRAG 2 étaient également supérieurs, bien que ces chiffres historiques proviennent de configurations d’évaluation différentes et ne constituent pas une comparaison directe.</p>
<p>Le résultat de MuSiQue est particulièrement intéressant.</p>
<p>Dans ce type de récupération, on ne peut pas toujours juger de la pertinence en examinant une relation isolément. Un candidat ne devient utile que lorsqu’on comprend comment il se connecte à plusieurs autres faits.</p>
<p>Un LLM génératif a plus de flexibilité pour traiter ces dépendances avant de choisir ce qu’il faut conserver. Jev ne génère pas ce type de raisonnement intermédiaire.</p>
<p>Cela ne signifie pas nécessairement que Jev ne peut pas gérer des jugements complexes. Mais cela suggère que <strong>plus les relations deviennent complexes, plus la capacité à raisonner sur plusieurs éléments peut compter davantage que la simple vitesse de décision.</strong></p>
<p>Pour les questions multi-sauts difficiles, je privilégierais encore un modèle génératif plus puissant.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jev compense-t-il l’écart de qualité en termes de coût et de latence ?</h3><p>Pas de manière aussi spectaculaire que lors de la première expérience.</p><p>Nous avons estimé le coût API de l'étape de filtrage des relations à environ <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30 pour GPT-4o-mini et de 6 à 9 dollars pour GPT-5-mini.</p>
<p>Donc Jev était nettement moins cher que GPT-5-mini selon ces hypothèses, mais seulement légèrement moins cher que GPT-4o-mini. Certaines configurations HippoRAG 2 pourraient encore être moins chères, principalement parce que leurs invites de filtrage sont beaucoup plus courtes.</p>
<p><strong>Le principal avantage potentiel de Jev ici était la latence.</strong></p>
<p>Nos scénarios de latence estimaient 1,2 à 4 secondes pour Jev, contre 4 à 10 secondes pour GPT-4o-mini et 10 à 30 secondes pour GPT-5-mini. Ce sont des estimations illustratives de réponse API plutôt qu'un benchmark de latence contrôlé et mesuré, mais elles montrent pourquoi Jev mérite d'être envisagé lorsque le temps de réponse compte.</p>
<p><strong>Utiliserais-je Jev pour cette charge de travail ? Cela dépend.</strong></p>
<p>Si j'avais besoin de la meilleure qualité de récupération sur des questions difficiles à sauts multiples, je garderais le modèle plus fort. Si je pouvais accepter quelques points de pourcentage de rappel de preuves inférieur en échange d'une sélection de relations plus rapide, Jev vaudrait la peine d'être testé.</p>
<p>J'envisagerais aussi une approche complètement différente : au lieu de construire un pipeline de filtrage des relations plus complexe, utiliser une recherche agentique itérative et laisser Jev gérer les décisions d'arrêt. Notre première expérience suggère que cela pourrait être une direction prometteuse, même s'il nous faudrait une évaluation distincte pour comparer les systèmes complets.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">Ce que ces expériences m'apprennent sur Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Après avoir testé Jev sur ces trois projets, j'ai une meilleure idée de ses points forts. Je ne l'utiliserais pas comme un remplaçant universel des LLM. Sa performance dépend fortement du type de décision qu'on lui demande de prendre.</p>
<p>Pour moi, le cas d'usage le plus solide est celui des <strong>décisions sémantiques à haute fréquence avec des sorties courtes et structurées</strong>. Cela inclut les décisions d'arrêt de recherche que nous avons testées, mais je vois aussi un potentiel dans le routage de requêtes, le filtrage de données, l'évaluation de qualité, la mise en cache sémantique et le reclassement selon des critères métier spécifiques. La sélection d'outils, l'invocation de compétences et les actions du navigateur sont d'autres possibilités intéressantes.</p>
<p>Ces applications nécessitent bien sûr leurs propres évaluations.</p>
<p>Ce qui est attrayant, c'est que nombre de ces décisions nécessitaient auparavant des modèles distincts et spécifiques à chaque tâche si l'on voulait les rendre rapides et peu coûteuses. Avec Jev, nous pouvons potentiellement réutiliser un même modèle pour différentes décisions en changeant le contexte et les critères que nous fournissons. Cela pourrait considérablement simplifier les architectures d'agents.</p>
<p>En même temps, notre expérience MemSearch nous rappelle qu'un modèle de décision général n'est pas toujours préférable à un modèle spécialisé. Si un réordonnanceur dédié est à la fois meilleur et moins cher, il n'y a guère de raison de le remplacer.</p>
<p><strong>Je pense que la plus grande opportunité de Jev réside dans les parties d'un flux de travail d'agent où nous utilisons un LLM simplement parce que nous avons besoin d'un jugement sémantique, et non parce que nous avons besoin de génération de texte ou de raisonnement approfondi.</strong></p>
<p>Ces décisions surviennent constamment dans les systèmes d'agents modernes. Les rendre plus rapides et moins coûteuses pourrait laisser plus de place au raisonnement coûteux qui nécessite véritablement un modèle génératif puissant.</p>
<p>C'est là que je m'intéresserai ensuite.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Code, benchmarks et lectures complémentaires<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Nous avons mis à disposition le travail d'évaluation pour quiconque souhaite reproduire les résultats ou essayer Jev sur ses propres charges de travail de recherche.</p>
<p>Vous pouvez trouver l'<a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">expérience de décision d'arrêt de DeepSearcher</a>, l'<a href="https://github.com/zilliztech/memsearch/pull/758">implémentation et l'évaluation du reclassement MemSearch</a> et l'<a href="https://github.com/zilliztech/vector-graph-rag/pull/48">expérience de reclassement des relations de Vector Graph RAG</a> sur GitHub.</p>
<p>Pour plus de contexte sur Jev, consultez l'<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">introduction de TypeSafe AI</a> et la <a href="https://docs.typesafe.ai/introduction">documentation API</a>. Il existe aussi un intéressant projet communautaire, <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, qui expérimente Jev pour les agents navigateurs.</p>
<p>Si vous construisez un système de recherche agentique, je commencerais par l'une des décisions fréquentes et bien définies actuellement prises en charge par un LLM génératif. Mesurez ce qui change lorsque vous le remplacez par Jev—non seulement la latence de l'API, mais aussi la qualité des résultats en aval.</p>
<p>Vous découvrirez peut-être, comme nous, que certains de ces appels LLM n'ont pas besoin d'être des appels LLM du tout.</p>
