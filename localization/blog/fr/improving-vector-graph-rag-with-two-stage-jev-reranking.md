---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Amélioration du RAG Vector Graph avec le Reranking Jev à Deux Étapes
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
  Vector Graph RAG combine la récupération multi-hop dans Milvus avec un
  reclassement Jev en deux étapes pour améliorer le rappel des preuves et le
  compromis observé entre qualité et latence.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>Dans <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLM dans la recherche agentique</a>, nous avons testé Jev, un modèle qui renvoie des décisions structurées, sur des tâches telles que décider quand un agent de recherche doit s'arrêter et réordonner ses mémoires. Ces jugements interviennent fréquemment dans un flux de recherche, où l'application n'a souvent besoin que d'un score ou d'une réponse oui/non.</p>
<p>Cette fois-ci, nous avons poursuivi ce travail dans <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, notre projet open-source de récupération multi-sauts avec Milvus. Il stocke les entités, les relations et les passages sources dans Milvus, reliés par des identifiants. La recherche vectorielle trouve les points de départ, et les recherches par identifiant étendent le graphe connecté sans nécessiter de base de données graphe distincte.</p>
<p>La conception originale offrait déjà un excellent rappel multi-sauts avec une seule passe de sélection de relations par LLM. Nous voulions préserver cette qualité de récupération tout en réduisant le temps de réordonnancement. Notre première intégration Jev a conservé intactes les recherches Milvus et l'expansion du graphe ; la dernière version évalue également les passages sources renvoyés par ces relations.</p>
<p>Nous avons désormais intégré un pipeline Jev en deux étapes dans le projet. Jev sélectionne d'abord les relations, puis classe leurs passages sources en parallèle des candidats issus de la recherche vectorielle directe. Sur MuSiQue et 2Wiki, le pipeline mis à jour a amélioré le Recall@5 moyen de Jev 1.13 de 6,03 points de pourcentage. Jev 1.14 en deux étapes a atteint 86,61 %, le plus élevé parmi les configurations comparées.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">Ce qui change avec le réordonnancement Jev en deux étapes<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le pipeline mis à jour conserve la même recherche d'entités, la même recherche de relations et la même expansion du graphe. Jev effectue ensuite deux séries de jugements.</p>
<p><strong>L'étape 1 sélectionne les relations.</strong> Jev évalue les relations étendues par rapport à la question. Il doit préserver les connexions qui mènent aux preuves, y compris les relations intermédiaires qui ne peuvent pas répondre à la question à elles seules. Nous récupérons les sources de ces relations et les fusionnons avec les passages trouvés par recherche vectorielle directe. Après déduplication, les deux chemins de récupération contribuent au pool de passages candidats.</p>
<p><strong>L'étape 2 classe les passages.</strong> Jev évalue les passages candidats complets et score leur pertinence pour répondre à la question. Nous utilisons ces scores pour ordonner les résultats finaux de la récupération.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Comment les deux étapes Jev s'intègrent dans Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La récupération multi-sauts doit relier des faits qui peuvent être répartis entre plusieurs passages et exprimés avec des noms différents. Un passage pertinent peut être difficile à trouver si la question omet l'entité qui le relie à la réponse. Vector Graph RAG combine la recherche sémantique avec les relations entre entités afin que la récupération puisse suivre ces connexions.</p>
<p>Lors de l'indexation, nous extrayons les entités et les relations du texte source. Les entités, les relations et les passages sont stockés séparément dans Milvus et reliés par des identifiants. Les plongements vectoriels des entités et des relations prennent en charge les recherches de similarité initiales ; les recherches par identifiant suivent ensuite les connexions du graphe et récupèrent leur texte source.</p>
<p>Cela confère au projet un avantage architectural pratique : la base de données vectorielle contient également le graphe logique. La récupération de preuves multi-sauts utilise Milvus à la fois pour la recherche de similarité et pour les recherches de données connectées, sans ajouter de base de données graphe distincte.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG stocke son graphe logique dans Milvus et combine la recherche vectorielle avec l'expansion par identifiants pour récupérer les preuves connectées.</p>
<p>Prenons une question telle que :</p>
<p><em>Quels effets secondaires faut-il prendre en compte pour le traitement de première intention du diabète de type 2 ?</em></p>
<p>Supposons que le corpus identifie la metformine comme traitement de première intention dans un passage et décrive ses effets indésirables dans un autre. La question ne nomme jamais la metformine. La récupération doit identifier le médicament, puis suivre ses connexions pour trouver les preuves relatives aux effets secondaires.</p>
<p>Les quatre premières étapes ci-dessous décrivent le chemin de récupération original. Les modifications Jev sont signalées là où elles s'appliquent, suivies de l'étape ajoutée de classement des passages.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Récupérer les entités et les relations de départ</h3><p>Le système extrait les entités de la question et recherche les entités correspondantes. En parallèle, il utilise la question complète pour rechercher les relations pertinentes. Les deux recherches utilisent la similarité vectorielle. Dans cet exemple, les entités « diabète de type 2 » et « effets indésirables », ainsi qu'une relation telle que « le diabète affecte la glycémie », deviennent les points de départ de l'expansion.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Les recherches d'entités et de relations établissent des points de départ complémentaires pour l'expansion du graphe.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Étendre le sous-graphe</h3><p>Les recherches par identifiant suivent les connexions enregistrées sur les entités et les relations récupérées. Depuis les entités diabète et effets indésirables, l'expansion peut atteindre la metformine et les relations reliant le médicament à la pathologie et à ses effets secondaires. Un autre saut peut faire apparaître l'historique de développement. Le médicament non nommé est désormais dans le périmètre de récupération, avec des branches qui peuvent nécessiter un filtrage.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>L'expansion du graphe découvre le médicament non nommé et des relations connectées supplémentaires grâce aux recherches par identifiant.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Sélectionner les relations qui aident à répondre à la question</h3><p>Le pipeline original envoie la question et les relations candidates étendues à un LLM en une seule passe de sélection. Il conserve la relation de traitement R1 et la relation d'effets indésirables R2, tout en filtrant des branches telles que l'historique de développement du médicament et les effets sur la glycémie. Les connexions intermédiaires utiles restent disponibles pour guider la récupération vers les preuves. Le lien identifiant la metformine est l'une de ces connexions.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Une passe de sélection des relations conserve les connexions de traitement et d'effets indésirables nécessaires à la question.</p>
<p>Dans la configuration en deux étapes, la première étape Jev reprend cette même tâche de sélection des relations.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Récupérer les passages sources</h3><p>Le système suit les relations sélectionnées jusqu'à leurs passages sources. Dans cet exemple, R1 pointe vers P01 et P03, tandis que R2 pointe vers P02. Ces identifiants mènent au texte original, qui devient une preuve pour la génération de la réponse. Les relations du graphe guident la récupération jusqu'aux passages qui les étayent.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Les relations sélectionnées ramènent au texte source original via les identifiants de passages stockés dans Milvus.</p>
<p>L'intégralité du chemin de récupération utilise Milvus pour les entités, les relations et les passages. Il connecte les preuves sur plusieurs sauts avant d'effectuer une seule passe de sélection des relations, ce qui permet de récupérer des faits liés sans boucle itérative d'agent de recherche.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Fusionner et réordonner les passages sources avec Jev</h3><p>Nous avons également identifié une opportunité après la sélection des relations. R1 pourrait récupérer à la fois P01, un aperçu du traitement, et P03, un passage axé sur l'historique de développement. Les deux étayent la relation sélectionnée, mais leur valeur pour répondre à la question sur les effets secondaires diffère.</p>
<p>Filtrer la relation d'historique de développement ne supprime pas nécessairement P03 : il peut toujours être une source pour la relation de traitement R1 conservée. Évaluer les passages eux-mêmes donne au pipeline un autre moyen d'améliorer le classement final des preuves.</p>
<p>Dans la recette de référence figée, nous conservons jusqu'à 64 relations et étendons leurs sources en ordre circulaire. Nous entrelaçons ces passages avec les 10 premiers résultats de récupération directe, dédupliquons par texte intégral et plafonnons le pool à 16 passages. Jev évalue les passages complets ; les égalités préservent l'ordre existant.</p>
<p>Dans l'exemple, la récupération par graphe renvoie P01, P02 et P03. La recherche vectorielle directe retrouve P02 et ajoute P04. La déduplication laisse ces quatre passages :</p>
<table>
<thead>
<tr><th><strong>Passage</strong></th><th><strong>Récupéré via</strong></th><th><strong>Preuve dans le passage</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Relation sélectionnée</td><td>Identifie le traitement de première intention</td></tr>
<tr><td>P02</td><td>Relation et recherche directe</td><td>Décrit les effets indésirables</td></tr>
<tr><td>P03</td><td>Relation sélectionnée</td><td>Aborde l'historique de développement</td></tr>
<tr><td>P04</td><td>Recherche vectorielle directe</td><td>Fournit les précautions de prise du médicament</td></tr>
</tbody>
</table>
<p>Jev évalue désormais les quatre passages par rapport à la question. P02 devrait être bien classé car il répond directement à la question. P01 établit à quel médicament la question fait référence, et P04 ajoute des précautions pertinentes. P03 peut descendre dans le classement même s'il reste une source légitime pour la relation de traitement.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>La deuxième étape classe les passages fusionnés en fonction de leur contenu. Les scores affichés ici sont illustratifs.</p>
<p>Le rôle de Jev ici est le réordonnancement. Nous utilisons toujours des LLM pour l'extraction de triplets lors de l'ingestion, l'extraction des entités de la requête et la génération de la réponse finale.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Évaluation du pipeline original à Jev en deux étapes<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">Le pipeline original offrait déjà un excellent rappel</h3><p>Dans l'évaluation originale sur trois ensembles de données du projet, Vector Graph RAG a atteint <strong>87,8 % de Recall@5 moyen</strong>, la moyenne la plus élevée parmi les méthodes comparées. La comparaison historique incluait NV-Embed-v2 à 80,2 % et HippoRAG 2 à 87,1 %.</p>
<table>
<thead>
<tr><th><strong>Configuration historique</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Moyenne</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69,7 %</td><td>94,5 %</td><td>76,5 %</td><td>80,2 %</td></tr>
<tr><td>HippoRAG 2</td><td>74,7 %</td><td>96,3 %</td><td>90,4 %</td><td>87,1 %</td></tr>
<tr><td>Vector Graph RAG</td><td>73,0 %</td><td>96,3 %</td><td>94,1 %</td><td>87,8 %</td></tr>
</tbody>
</table>
<p>Ces <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">résultats historiques</a> établissent la qualité de récupération de la conception originale. Les résultats Jev en deux étapes présentés plus loin dans cet article couvrent MuSiQue et 2Wiki et ont leur propre moyenne sur deux ensembles de données.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">La première intégration Jev a conservé l'architecture de récupération intacte</h3><p>Une fois le chemin de récupération multi-sauts en place, nous nous sommes intéressés au temps consacré à la sélection des relations. Les recherches vectorielles et les recherches par identifiant étaient relativement rapides. Le LLM devait encore lire et évaluer l'ensemble des relations étendues, qui pouvait contenir des centaines, voire des milliers de candidats, avant de renvoyer sa sélection.</p>
<p>Notre première expérience Jev a préservé les recherches, l'expansion du graphe et les recherches de passages. Nous avons uniquement modifié le réordonnanceur de relations, en envoyant à Jev la question et les relations candidates et en utilisant ses jugements structurés pour les classer et les filtrer. Cela nous a permis de tester un modèle de décision au sein de la même architecture de récupération basée sur Milvus.</p>
<p>Dans cette évaluation antérieure sur MuSiQue et HotpotQA, Jev a surpassé GPT-4o-mini mais a été devancé par GPT-5-mini, avec un écart plus important sur les questions multi-sauts plus difficiles de MuSiQue. La configuration LLM plus robuste restait une option de récupération efficace ; la tâche suivante consistait à améliorer la configuration Jev tout en conservant la découverte de preuves par graphe.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>La comparaison antérieure sur MuSiQue et HotpotQA montre les configurations Vector Graph RAG utilisées dans la première expérience Jev.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Rappel en deux étapes et temps d'appel API supplémentaire</h3><p>La comparaison actuelle couvre 1 000 questions de MuSiQue et 1 000 questions de 2Wiki, avec une pondération égale entre les deux ensembles de données. Le Recall@5 mesure la part des preuves de vérité terrain trouvées dans les cinq premiers résultats récupérés. Il mesure la récupération des preuves, indépendamment de la génération de réponses.</p>
<p>Il s'agit d'une évaluation distincte de l'expérience MuSiQue et HotpotQA de l'article précédent. Le tableau inclut les exécutions des configurations Vector Graph RAG du projet et les moyennes de référence publiées pour NV-Embed-v2 et HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Configuration de récupération</strong></th><th><strong>Recall@5 moyen</strong></th><th><strong>Temps d'API modèle supplémentaire</strong></th><th><strong>Base de chronométrage</strong></th></tr>
</thead>
<tbody>
<tr><td>Récupération vectorielle simple avec NV-Embed-v2</td><td>73,10&nbsp;%</td><td>0 s</td><td>Aucun appel supplémentaire</td></tr>
<tr><td>HippoRAG 2</td><td>82,55&nbsp;%</td><td>≈8,25 s</td><td>Référence</td></tr>
<tr><td>Vector Graph RAG avec GPT-6 Luna</td><td>82,70&nbsp;%</td><td>5,35 s</td><td>Mesuré</td></tr>
<tr><td>Vector Graph RAG avec DeepSeek V4.1 Flash</td><td>83,34&nbsp;%</td><td>10,97 s</td><td>Mesuré</td></tr>
<tr><td>Vector Graph RAG avec Jev 1.13 en une seule étape</td><td>80,04&nbsp;%</td><td>2,28 s</td><td>Mesuré</td></tr>
<tr><td>Vector Graph RAG avec Jev 1.13 en deux étapes</td><td>86,07&nbsp;%</td><td>3,13 s</td><td>Mesuré</td></tr>
<tr><td>Vector Graph RAG avec Jev 1.14 en deux étapes</td><td>86,61&nbsp;%</td><td>≈4,9 s</td><td>Estimation API directe</td></tr>
</tbody>
</table>
<p>Les configurations LLM utilisent GPT-6 Luna avec un raisonnement moyen et DeepSeek V4.1 Flash avec un raisonnement faible. Le réglage xhigh de Luna était plus lent avec un recall similaire&nbsp;; le réglage high de Flash a épuisé la limite de sortie sur certaines questions.</p>
<p>En conservant le modèle Jev 1.13, le passage d'une notation reposant uniquement sur les relations à la pipeline en deux étapes mise à jour a augmenté le Recall@5 moyen de <strong>6,03 points de pourcentage</strong>, tandis que le temps de modèle supplémentaire enregistré est passé de 2,28 à 3,13 secondes. Cette comparaison inclut à la fois le reclassement des passages et le bassin de candidats passages modifié&nbsp;; elle n'isole pas la contribution de chaque modification.</p>
<p>La configuration Jev 1.13 en deux étapes a également dépassé les deux reclasseurs LLM en termes de Recall@5 tout en enregistrant moins de temps de modèle supplémentaire dans ces exécutions. C'est un résultat utile pour cette conception de récupération, sous réserve des différences de chronométrage décrites ci-dessous.</p>
<p>Jev 1.14 a porté le Recall@5 moyen à <strong>86,61&nbsp;%</strong>. Il offre l'option au recall le plus élevé dans cette comparaison, tandis que Jev 1.13 conserve le temps de modèle enregistré le plus faible. En utilisant les temps affichés, les deux configurations en deux étapes se situent sur la frontière de Pareto qualité-latence.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Les configurations Jev en deux étapes étendent la frontière observée recall/temps d'API. Jev 1.14 et HippoRAG 2 incluent des temps estimés.</p>
<p>Ces temps excluent l'embedding, la récupération et la génération de réponses. Zéro signifie aucun appel de modèle supplémentaire. Les ~4,9 secondes de Jev 1.14 sont une estimation calibrée en API directe, et le temps de HippoRAG 2 est une estimation de référence. Les conditions du fournisseur, la concurrence et les dates de test diffèrent entre les exécutions. Le graphique décrit le compromis observé&nbsp;; ce n'est pas un benchmark de latence de bout en bout contrôlé. Le <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">rapport d'évaluation</a> consigne les détails des mesures.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Étendre Vector Graph RAG avec une notation de décision en deux étapes<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG offrait déjà une récupération de preuves multi-sauts dans Milvus avec un bon recall et sans base de données graphe distincte. La pipeline Jev en deux étapes s'appuie sur ces fondations&nbsp;: les relations du graphe trouvent les connexions, et la notation des passages améliore le classement des preuves sources. Le gain avec Jev 1.13 montre la valeur de l'optimisation de ces décisions au sein de l'architecture de récupération existante.</p>
<p>Je considérerais désormais la configuration Jev en deux étapes en parallèle du reclassement des relations par LLM lors du choix d'une configuration Vector Graph RAG. La comparaison actuelle offre deux options utiles&nbsp;: Jev 1.13 avec un temps de modèle supplémentaire enregistré plus faible, et Jev 1.14 avec le recall le plus élevé parmi les configurations testées.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Essayez Vector Graph RAG avec le reclassement Jev en deux étapes<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le <a href="https://github.com/zilliztech/vector-graph-rag">dépôt Vector Graph RAG</a> et le <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">guide de reclassement</a> couvrent la configuration. Le <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">rapport d'évaluation</a> inclut la recette figée, la méthodologie de chronométrage et les instructions pour rejouer les scores enregistrés ou évaluer votre propre index. Vous pouvez partager vos questions et résultats dans les <a href="https://github.com/zilliztech/vector-graph-rag/issues">issues GitHub du projet</a>.</p>
<p>Pour plus de contexte, consultez la <a href="https://docs.typesafe.ai/introduction">documentation Jev</a> et l'<a href="https://arxiv.org/abs/2502.14802">article HippoRAG 2</a>.</p>
