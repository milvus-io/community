---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: >-
  Les décisions économiques de Jev rendent le cache sémantique digne d’un nouvel
  essai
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
  Zilliz CTO James Luan revient sur GPTCache avec Jev, testant si des
  vérifications de réponse peu coûteuses peuvent réduire les faux hits de cache
  et rendre la mise en cache sémantique digne d'une nouvelle tentative.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Lorsque TypeSafe AI a publié <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> le 15 septembre, j'ai pensé à un projet que notre équipe avait lancé en 2023 : GPTCache.</p>
<p>Jev prend un ensemble d'informations et une série de questions définies, puis renvoie des décisions structurées : un oui ou un non, un choix ou un score, avec des probabilités. Son <a href="https://docs.typesafe.ai/models">prix affiché</a> est de 0,042 $ par million de tokens d'entrée, sans frais pour la sortie.</p>
<p>Nous avons créé <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> pour retrouver une question déjà posée qui était sémantiquement similaire à une nouvelle requête, puis réutiliser la réponse au lieu d'appeler à nouveau un grand modèle de langage. Le projet a attiré plus de 8 200 étoiles sur GitHub, mais il nous a aussi laissé un problème difficile : deux questions peuvent être suffisamment similaires pour être récupérées ensemble tout en exigeant des réponses différentes.</p>
<p>Nous avions envisagé d'utiliser un autre modèle pour vérifier chaque réponse en cache avant de la renvoyer. Le problème, c'était l'aspect économique. Un cache existe pour éviter des appels de modèles coûteux. Ajouter un appel coûteux pour valider chaque correspondance pourrait absorber une grande partie des économies.</p>
<p>Jev a rendu ce compromis intéressant à tester à nouveau. Je voulais voir si une vérification de réutilisation peu coûteuse pouvait détecter les erreurs que la recherche de similarité manquait.</p>
<custom-h1>Les défis auxquels GPTCache est confronté</custom-h1><p>Au début de 2023, presque tout le monde dans notre équipe utilisait GPT. Deux schémas sont rapidement devenus évidents : les appels étaient coûteux, et de nombreuses questions se répétaient.</p>
<p>« Comment réinitialiser mon mot de passe ? » et « Que dois-je faire si j'ai oublié mon mot de passe ? » sont des clés de cache différentes, mais elles nécessitent souvent la même réponse. Il en va de même pour de nombreuses FAQ. En tant qu'équipe développant des bases de données vectorielles, nous savions déjà comment trouver du contenu sémantiquement similaire. Pourquoi ne pas utiliser cette capacité pour éviter de générer la même réponse à plusieurs reprises ?</p>
<p>Nous avons commencé GPTCache en mars. En avril, il était sur <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> sous le titre « Slash Your LLM API Costs by 10x », et il a rapidement été intégré à LangChain.</p>
<p>À mesure que les charges de travail devenaient plus variées, les limites de la similarité sont devenues plus difficiles à ignorer :</p>
<ul>
<li>Un utilisateur demande uniquement du code, mais la réponse en cache comprend deux paragraphes d'explication. Un programme en aval peut ne pas parvenir à l'analyser.</li>
<li>Un utilisateur demande dix phrases se terminant par « Gaming », mais la réponse en cache termine chaque phrase par « gaming » en minuscules. Le sens est proche ; le résultat demandé est néanmoins incorrect.</li>
<li>Une question sur les médicaments contre la tension artérielle disponibles au Royaume-Uni ressemble à une question générale sur ces médicaments, mais la restriction régionale change ce qui doit figurer dans la réponse.</li>
<li>Deux requêtes sont identiques, mais la réponse en cache s'arrête à « Voici les étapes. » Une correspondance exacte ne peut pas rendre une réponse incomplète utilisable.</li>
</ul>
<p>Nous avons essayé d'ajouter un re-rank pour évaluer la relation entre les requêtes. Mais une comparaison de question à question ne vérifie pas si la réponse est complète, respecte le format demandé, correspond à la région ou à la version concernée, ni si elle reste à jour. Notre <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> reconnaît que les correspondances de cache sémantique peuvent produire des faux positifs.</p>
<p>Nous devions décider si cette réponse particulière pouvait satisfaire la requête qui se présentait à nous.</p>
<custom-h1>Peut-on vérifier la réponse avant de la réutiliser ?</custom-h1><p>Pour cette expérience, j'ai conservé le processus de récupération et ajouté une étape de décision immédiatement avant de renvoyer une réponse en cache. Jev recevait la requête actuelle, la requête en cache, la réponse en cache et les informations temporelles disponibles. Je lui ai demandé d'évaluer cinq dimensions :</p>
<ul>
<li><strong>Tâche :</strong> La réponse résout-elle la tâche que l'utilisateur demande maintenant ? Une solution réalisable ne satisfait pas une demande de solution optimale.</li>
<li><strong>Contraintes :</strong> Des conditions telles que la région, la version et la quantité correspondent-elles encore ? Une demande de chaînes contenant une phrase est différente d'une demande de chaînes commençant par cette phrase.</li>
<li><strong>Sortie :</strong> La réponse est-elle complète et respecte-t-elle les exigences de langue, de format, de casse et de sortie de code uniquement ?</li>
<li><strong>Fraîcheur :</strong> La réponse dépend-elle d'informations susceptibles d'avoir changé ? La traduction généralement non ; un prix actuel oui.</li>
<li><strong>Contexte :</strong> Les informations nécessaires pour répondre à la requête sont-elles disponibles ? Si un utilisateur demande de modifier « le code ci-dessus » et que ce code est absent, une réponse provenant d'une autre conversation ne peut pas combler cette lacune.</li>
</ul>
<p>J'ai utilisé le plus bas des cinq scores pour décider s'il fallait autoriser la réutilisation. Un score élevé d'alignement sur la tâche ne peut pas compenser un échec sur une exigence de sortie. La réponse va directement à l'utilisateur, donc chaque condition essentielle doit être remplie.</p>
<p>La vérification n'évalue que la réutilisation ; elle ne vérifie pas indépendamment les faits, les calculs ou le code contenus dans la réponse en cache.</p>
<custom-h1>Mettre Jev à l'épreuve</custom-h1><p>J'ai utilisé 1 536 exemples tirés des ensembles de données <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> et <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> de vCache. Chaque exemple contenait une requête actuelle, une requête en cache et une réponse en cache. J'ai réservé 384 exemples pour la sélection du seuil et 1 152 pour le test de validation. Le cache est resté fixe tout au long : aucune nouvelle entrée et aucune éviction.</p>
<p>La comparaison incluait Jev, <a href="https://huggingface.co/convaiinnovations/laya">Laya</a> et la référence de re-rank de GPTCache. Laya est un modèle ouvert de 421 millions de paramètres, construit sur ModernBERT-large.</p>
<p>Jev et Laya ont évalué les cinq mêmes dimensions et pouvaient inspecter la réponse et les informations temporelles. J'ai dû raccourcir considérablement les instructions de Laya pour obtenir des résultats exploitables. Le re-rank ne recevait que les requêtes actuelle et mise en cache et utilisait un cross-encoder pour évaluer leur pertinence. J'ai comparé la similarité entre les requêtes tout en vérifiant également la réponse elle-même.</p>
<p>Dans la première série, j'ai utilisé des seuils fixes de 0,70 pour Jev, 0,60 pour Laya et 0,80 pour le re-rank. J'ai exclu quatre exemples dont les étiquettes étaient incertaines des calculs de précision et de rappel.</p>
<table>
<thead>
<tr><th><strong>Méthode</strong></th><th><strong>Réutilisation correcte</strong></th><th><strong>Réutilisation incorrecte</strong></th><th><strong>Réponses réutilisables manquées</strong></th><th><strong>Précision</strong></th><th><strong>Rappel</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99,7 %</td><td>72,1 %</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46,8 %</td><td>63,0 %</td></tr>
<tr><td>Re-rank</td><td>401</td><td>477</td><td>104</td><td>45,7 %</td><td>79,4 %</td></tr>
</tbody>
</table>
<p>Ici, la précision est la part des réponses acceptées qui étaient réutilisables ; le rappel est la part des réponses réutilisables que la méthode a acceptées.</p>
<p>Le re-rank a récupéré le plus de réponses réutilisables, mais il a aussi autorisé 477 réutilisations incorrectes. La similarité seule ne suffisait pas à distinguer les réponses satisfaisant la requête actuelle de celles qui ne la satisfaisaient pas.</p>
<p>Laya a réduit les réutilisations incorrectes à 361 après avoir eu accès à la réponse, mais sa précision n'était encore que de 46,8 %. Jev a accepté 364 réponses réutilisables et une seule réutilisation incorrecte, tout en rejetant 141 réponses qui auraient pu être réutilisées.</p>
<p>Pour un cache, c'est un compromis que je suis prêt à accepter. Un échec signifie payer pour une nouvelle génération. Une correspondance incorrecte signifie donner à l'utilisateur une réponse qui ne correspond pas à la requête.</p>
<p>Je devais encore savoir si le seuil résisterait à de nouvelles requêtes. Un modèle peut réduire ses erreurs simplement en rejetant davantage de réponses. Pour que cela soit utile dans un système en fonctionnement, je devais qu'un seuil choisi sur un ensemble d'exemples fonctionne sur un autre.</p>
<p>Pour la deuxième série, j'ai utilisé uniquement les 384 exemples de calibration pour sélectionner des seuils visant une précision de réutilisation d'au moins 99 %. J'ai ensuite appliqué ces seuils aux 1 152 exemples restants sans les ajuster.</p>
<table>
<thead>
<tr><th><strong>Méthode</strong></th><th><strong>Sélection du seuil sur 384 exemples</strong></th><th><strong>Réutilisation correcte sur l'ensemble de test</strong></th><th><strong>Réutilisation incorrecte sur l'ensemble de test</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Seuil sélectionné de 0,80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>Le seuil sélectionné a accepté 3 réponses, toutes correctes</td><td>10</td><td>6</td></tr>
<tr><td>Re-rank</td><td>Aucun seuil n'a atteint la cible tout en acceptant des exemples</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>Le seuil sélectionné de Jev s'est maintenu sur le test de validation : 227 réutilisations correctes et aucune réutilisation incorrecte observée. Celui de Laya, non. Sa précision parfaite sur trois exemples de calibration seulement est devenue dix réutilisations correctes et six incorrectes sur l'ensemble de test. Le re-rank ne pouvait atteindre la cible qu'en rejetant tout.</p>
<p>C'est le comportement dont j'ai besoin pour un cache : un seuil choisi sur des exemples passés doit rester utile sur de nouvelles requêtes. Jev a fait cela sur ces deux partitions. Je ne lirais pas un score de 0,80 comme une probabilité universelle de 80 % de correction, ni ne supposerais que les charges de travail futures n'auront aucun faux positif de cache.</p>
<custom-h1>Changer la règle sans réentraînement</custom-h1><p>Un exemple m'a appris autant que les résultats agrégés.</p>
<p>Ma première règle de fraîcheur traitait l'absence d'information temporelle comme un risque. Cela a du sens pour les prix, l'actualité ou les stocks. Sans savoir quand une réponse a été produite, il peut être difficile de juger si elle est encore actuelle.</p>
<p>Mais la règle a aussi rejeté une question hypothétique : « Si vous pouviez transformer n'importe quel objet en or, que choisiriez-vous pour maximiser sa valeur ? » La question ne dépendait ni de la date du jour ni d'événements récents. Pourtant, sans horodatage, il était facile d'obtenir un score de fraîcheur faible.</p>
<p>L'erreur était dans ma règle. L'absence d'information temporelle ne signifie pas que l'information temporelle est nécessaire.</p>
<p>J'ai modifié la vérification pour demander d'abord si la réponse dépend de faits externes qui évoluent dans le temps. Ce n'est qu'ensuite qu'elle devrait évaluer si l'information est suffisamment fraîche. Si la tâche est indépendante du temps, la vérification de fraîcheur réussit. Avec la règle révisée, l'exemple hypothétique a obtenu un score de 0,92 et a été accepté pour réutilisation.</p>
<p>Je n'ai ajouté aucune donnée d'entraînement et je n'ai pas réentraîné le modèle. J'ai changé la règle, et la décision a changé avec elle.</p>
<p>Les critères de réutilisation changent avec la requête. Une solution réalisable peut devenir inacceptable lorsque l'utilisateur demande une solution optimale. « Contient » et « commence par » peuvent sembler similaires mais exigent des sorties différentes. Une requête peut nécessiter des informations actuelles ; une autre peut fonctionner avec une réponse datant de plusieurs mois.</p>
<p>Avec un classificateur classique, changer les critères de décision implique souvent de collecter des exemples et de réentraîner ou d'ajuster le modèle. Ici, j'ai pu modifier la règle écrite et tester le nouveau comportement sur des contre-exemples.</p>
<p>Laya a eu du mal avec les instructions complètes dans mon environnement. Aucun des 48 exemples stratifiés n'a atteint un score de 0,70. Même une demande de traduction avec la réponse candidate « Bonjour. » pouvait échouer à la vérification de fraîcheur, alors que les règles disaient explicitement que la traduction ne nécessite généralement pas d'informations actuelles. Le raccourcissement des instructions a produit les principaux résultats ci-dessus, mais le seuil n'a toujours pas préservé sa précision de calibration sur les données de validation.</p>
<p>Pour la réutilisation de cache, j'ai besoin d'une application cohérente des règles derrière le score.</p>
<custom-h1>La vérification supplémentaire en vaut-elle la peine ?</custom-h1><p>J'ai aussi mesuré la latence de décision. L'API distante de Jev présentait une latence médiane de 0,79 seconde dans mes tests, réseau et temps d'attente compris. Laya fonctionnait localement sur un M4 Pro avec une médiane de 0,27 seconde. J'ai exécuté le re-rank par lots sur CPU, donc son temps n'était pas directement comparable.</p>
<p>0,79 seconde supplémentaire compte dans le cheminement de la requête. Je le mettrais en balance avec le coût et la latence de la génération qu'il évite. Une réponse courte d'un modèle rapide offre un compromis différent d'une tâche de raisonnement qui produit des milliers de tokens.</p>
<custom-h1>Où j'essaierais ensuite les décisions économiques de Jev</custom-h1><p>Lorsque nous avons créé GPTCache en 2023, nous voulions éviter un appel de modèle inutile. Avec les modèles de raisonnement et les agents, le travail inutile peut coûter beaucoup plus cher. Une réponse de raisonnement peut générer des milliers ou des dizaines de milliers de tokens. Un agent peut effectuer de nombreux appels de modèle pour terminer une seule tâche.</p>
<p>L'arrêt anticipé est un autre endroit où je l'essaierais. Après qu'un modèle de raisonnement a généré 3 000 tokens, une étape de décision pourrait évaluer s'il dispose de suffisamment d'informations pour terminer ou s'il a dévié. Auparavant, vérifier s'il fallait continuer pouvait lui-même nécessiter un appel de modèle coûteux. Une vérification peu coûteuse rend l'arrêt anticipé intéressant à tester.</p>
<p>Je vois une opportunité similaire dans les opérations. La mise à l'échelle automatique repose couramment sur l'utilisation du processeur, les requêtes par seconde et la longueur de la file d'attente. Ces signaux ne décrivent pas tout ce qui concerne la charge de travail. Un lot de recherches hybrides coûteuses diffère de simples recherches ponctuelles. Les erreurs causées par un nœud défaillant diffèrent des erreurs causées par de mauvais paramètres côté client. Un ticket d'assistance client concernant un événement la semaine prochaine peut être une raison de préparer la capacité à l'avance.</p>
<p>Pour ces cas, je demanderais au modèle de lire les requêtes, les journaux ou les tickets et de renvoyer une décision sur laquelle le système pourrait agir. Ces tâches ne nécessitent souvent pas de générer un rapport d'analyse.</p>
<p>Les autorisations, les limites de ressources et les règles de sécurité appartiennent toujours au code. C'est dans la partie qui exige d'interpréter le contenu que j'envisagerais un modèle de décision moins coûteux.</p>
<p>J'ai revisité GPTCache parce que vérifier une réponse était devenu suffisamment peu coûteux pour être tenté. Les expériences m'ont donné un compromis beaucoup plus clair : Jev a nettement réduit les réutilisations incorrectes dans ces tests, mais a rejeté certaines correspondances valides et ajouté de la latence. C'est un point de départ utile pour une conception que nous avions eu du mal à faire fonctionner.</p>
<p>À mesure que les charges de travail de raisonnement et d'agents augmentent, je m'attends à ce que cette décision devienne plus précieuse : savoir quand un appel de modèle coûteux est réellement nécessaire.</p>
