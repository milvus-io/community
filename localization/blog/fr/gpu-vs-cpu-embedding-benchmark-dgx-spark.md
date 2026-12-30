---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >-
  Dans quelle mesure un GPU est-il plus rapide qu'un CPU pour l'embedding ? Un
  benchmark DGX Spark
author: Jack Li
date: 2026-12-17T00:00:00.000Z
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding,
  DGX Spark
meta_title: |
  GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >-
  Sur DGX Spark, l'embedding des données en GPU BF16 est 18 à 24 fois plus
  rapide qu'avec le CPU et maintient 24 à 51 fois le QPS sous un budget P95 de
  50 ms.
origin: 'https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md'
---
<p><em>Voici le deuxième article de notre série sur le choix du matériel pour un pipeline de recherche vectorielle. <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">La partie 1</a> comparait les index CPU et GPU pour la recherche vectorielle dans Milvus. Cet article couvre l'étape qui précède la recherche : la transformation de documents, d'images et de requêtes utilisateurs en embeddings.</em></p>
<p>Si vous auto-hébergez un modèle d'embedding open source, la question du matériel se pose deux fois. Lors de l'ingestion, vous générez des embeddings pour des milliers ou des millions d'éléments, et c'est le temps d'exécution total qui compte. Lors du service en ligne, chaque requête utilisateur doit être convertie en embedding dans un budget de latence, et la question devient combien de requêtes une seule machine peut traiter. Un GPU en vaut-il la peine pour l'une ou l'autre de ces tâches ? Et si vous passez en BF16 pour aller plus vite, la qualité de la recherche en souffre-t-elle ?</p>
<p>Pour le savoir, nous avons exécuté un modèle de texte, <a href="https://huggingface.co/BAAI/bge-base-en-v1.5">BGE-base-en-v1.5</a>, et un modèle d'image, <a href="https://huggingface.co/openai/clip-vit-base-patch32">CLIP ViT-B/32</a>, sur un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> dans trois configurations : CPU FP32, GPU FP32 et GPU BF16. Voici ce que nous ferions en fonction des résultats :</p>
<ul>
<li><p><strong>Ingestion en masse : générez les embeddings sur un GPU et ajustez la taille du lot.</strong> La génération des embeddings sur les jeux de données complets a été environ 7× plus rapide sur GPU FP32 et 19–24× plus rapide sur GPU BF16 que sur CPU FP32. La taille de lot la plus rapide variait selon le modèle et la précision, donc une taille plus grande n'est pas automatiquement meilleure.</p></li>
<li><p><strong>Service en ligne avec un trafic régulier : utilisez un GPU avec regroupement dynamique en lots.</strong> Pour un budget de latence P95 de 50 ms, le GPU BF16 a servi 51× plus de requêtes par seconde que le CPU pour le texte et 24× pour les images. Pour le texte, le regroupement dynamique en lots seul a multiplié le débit du GPU BF16 par 7,8 par rapport au traitement des requêtes une par une.</p></li>
<li><p><strong>Trafic léger : mesurez d'abord votre CPU.</strong> Dans un budget P95 de 50 ms, le CPU a tenu environ 48 requêtes texte par seconde et 26 requêtes image par seconde. Si votre trafic reste dans cette fourchette, un CPU peut déjà suffire.</p></li>
<li><p><strong>BF16 : validez sur vos propres données, mais attendez-vous à peu de changement.</strong> Les vecteurs BF16 diffèrent numériquement des FP32, pourtant le Recall@10 sur SciFact était identique dans les trois configurations, et la précision sur Imagenette ne différait que d'une image sur 3 925.</p></li>
</ul>
<p>Vous générez déjà des embeddings sur un GPU sans voir beaucoup de gain ? Passez à <a href="https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster">Que vérifier si la génération d'embeddings sur GPU n'est pas beaucoup plus rapide</a>.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Comment nous avons mené le benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons testé deux charges de travail d'embedding courantes sur le même DGX Spark :</p>
<ul>
<li><p><strong>Embedding de texte avec <code translate="no">BGE-base-en-v1.5</code>.</strong> Il produit des vecteurs à 768 dimensions, avec des entrées tronquées à 512 jetons. Les exécutions hors ligne ont généré les embeddings des titres et résumés de 5 183 articles du jeu de données <a href="https://huggingface.co/datasets/BeIR/scifact">SciFact</a>. Les exécutions en ligne ont utilisé des requêtes courtes tirées des 300 requêtes de test de SciFact.</p></li>
<li><p><strong>Embedding d'image avec <code translate="no">CLIP ViT-B/32</code>.</strong> Il produit des vecteurs à 512 dimensions. Les exécutions hors ligne ont généré les embeddings des 3 925 images JPEG de la partition de validation d'<a href="https://github.com/fastai/imagenette">Imagenette</a> (160px v2). Les exécutions en ligne ont envoyé un JPEG compressé par requête, décodé et redimensionné à l'entrée 224×224 du modèle pendant le test.</p></li>
</ul>
<p>Nous avons comparé trois configurations :</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Configuration</th><th>Exécuté sur</th><th>Précision</th><th>Rôle dans la comparaison</th></tr>
</thead>
<tbody>
<tr><td>CPU FP32</td><td>CPU</td><td>Virgule flottante 32 bits</td><td>Référence CPU</td></tr>
<tr><td>GPU FP32</td><td>GPU</td><td>Virgule flottante 32 bits (TF32 désactivé)</td><td>CPU vs GPU à précision égale</td></tr>
<tr><td>GPU BF16</td><td>GPU</td><td>bfloat16</td><td>Gain de vitesse grâce à la précision réduite, et son effet sur la qualité</td></tr>
</tbody>
</table>
</div>
<p>Les trois configurations exécutaient une copie résidente du modèle et utilisaient les mêmes 10 cœurs CPU côté inférence. Nous avons préchauffé chaque modèle avant la mesure, désactivé TF32 pour GPU FP32, et chaque configuration a renvoyé des vecteurs FP32 normalisés.</p>
<p>Nous avons testé BF16 séparément car les calculs en 16 bits sont plus rapides sur les GPU qui le prennent en charge, mais la précision réduite modifie légèrement les valeurs des vecteurs. Il vaut donc la peine de vérifier si les résultats de recherche changent aussi.</p>
<p>Le benchmark couvre deux scénarios :</p>
<ul>
<li><p><strong>Ingestion hors ligne.</strong> L'appelant regroupe les éléments en lots. Nous avons mesuré la latence d'un élément unique et le temps pour générer les embeddings d'un jeu de données complet.</p></li>
<li><p><strong>Service en ligne.</strong> Chaque requête transporte un élément. Nous avons testé le serveur traitant les requêtes une par une et avec un regroupement dynamique en lots côté serveur.</p></li>
</ul>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png" alt="Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches." class="doc-image" id="figure-1:-offline-ingestion-sends-batches-the-caller-prepares.-online-serving-receives-single-item-requests,-which-the-server-can-group-into-batches.">
    <span>Figure 1 : L'ingestion hors ligne envoie des lots préparés par l'appelant. Le service en ligne reçoit des requêtes à élément unique, que le serveur peut regrouper en lots.</span>
  </span>
</p>
<p>Une note sur le périmètre : tous les tests ont été exécutés sur un seul DGX Spark (GB10), dont le CPU et le GPU partagent 128 Go de mémoire. La référence CPU utilisait 10 de ses 20 cœurs Arm, et les deux modèles sont de taille de base. Un CPU différent, un GPU différent ou un modèle plus grand modifieront les ratios, considérez-les donc comme un point de référence plutôt qu'une constante.</p>
<h2 id="Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="common-anchor-header">Ingestion hors ligne : combien de temps un GPU fait gagner<button data-href="#Offline-Ingestion-How-Much-Time-a-GPU-Saves" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Single-item-latency-already-favors-the-GPU" class="common-anchor-header">La latence d'un élément unique favorise déjà le GPU</h3><p>Nous avons pris 300 échantillons de texte et 300 échantillons d'image et effectué cinq rondes par configuration, un élément à la fois : chaque élément ne démarrait qu'après le retour du précédent. Nous rapportons la médiane (P50) et le 95e percentile (P95), qui montre la latence de queue.</p>
<p><strong>Latence d'un élément unique, P50 / P95 (ms)</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modèle</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texte)</td><td>66.95 / 103.32</td><td>10.45 / 13.28</td><td>3.47 / 4.75</td></tr>
<tr><td>CLIP ViT-B/32 (image)</td><td>16.28 / 17.14</td><td>6.65 / 7.76</td><td>3.07 / 3.64</td></tr>
</tbody>
</table>
</div>
<p>Pour le texte, la latence médiane est passée d'environ 67 ms sur CPU FP32 à un peu plus de 10 ms sur GPU FP32 et environ 3,5 ms sur GPU BF16. Pour les images, elle est passée de 16,28 ms à 6,65 ms et 3,07 ms. Même avec un élément à la fois, le GPU est clairement plus rapide.</p>
<p>Les vraies tâches d'ingestion ne traitent cependant pas un élément à la fois. Elles regroupent les éléments en lots, c'est là que le parallélisme d'un GPU a plus de place pour porter ses fruits.</p>
<h3 id="Full-dataset-runtime" class="common-anchor-header">Temps d'exécution sur l'ensemble du jeu de données</h3><p>La taille du lot est le nombre d'éléments que le modèle traite en un seul appel d'inférence. Un lot trop petit laisse la puissance de calcul inutilisée. Un lot trop gros se heurte à des limites telles que la mémoire GPU, la longueur des entrées et la vitesse à laquelle le prétraitement peut alimenter le modèle. Nous avons donc testé des tailles de lot de 1, 8, 32 et 64. Chaque configuration a traité le jeu de données complet dans le même ordre, trois rondes par taille de lot. Nous avons choisi la taille de lot avec le temps d'exécution médian le plus rapide, puis effectué trois rondes supplémentaires pour confirmer. Le temps inclut le dernier lot partiel.</p>
<p>Les exécutions hors ligne utilisaient quatre workers de prétraitement persistants et une instance de modèle. La mesure du temps pour les images partait des JPEG compressés en mémoire et couvrait le décodage, le prétraitement, l'inférence, le transfert de données et la normalisation, se terminant lorsque tous les vecteurs étaient lisibles dans la mémoire CPU. Les E/S disque, le chargement du modèle, l'insertion des vecteurs et la construction de l'index n'étaient pas inclus.</p>
<p><strong>Temps pour générer les embeddings sur l'ensemble du jeu de données</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modèle (taille du jeu de données)</th><th>Configuration</th><th>Taille de lot la plus rapide testée</th><th>Temps sur l'ensemble du jeu de données</th><th>Accélération vs CPU</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (5 183 éléments)</td><td>CPU FP32</td><td>1</td><td>370.76 s</td><td>1.00×</td></tr>
<tr><td>BGE-base-en-v1.5 (5 183 éléments)</td><td>GPU FP32</td><td>8</td><td>51.33 s</td><td>7.22×</td></tr>
<tr><td>BGE-base-en-v1.5 (5 183 éléments)</td><td>GPU BF16</td><td>8</td><td>15.68 s</td><td>23.64×</td></tr>
<tr><td>CLIP ViT-B/32 (3 925 images)</td><td>CPU FP32</td><td>64</td><td>36.62 s</td><td>1.00×</td></tr>
<tr><td>CLIP ViT-B/32 (3 925 images)</td><td>GPU FP32</td><td>64</td><td>5.35 s</td><td>6.85×</td></tr>
<tr><td>CLIP ViT-B/32 (3 925 images)</td><td>GPU BF16</td><td>32</td><td>1.96 s</td><td>18.65×</td></tr>
</tbody>
</table>
</div>
<p>Pour 5 183 éléments de texte, le GPU FP32 a réduit le temps total de 370,76 s à 51,33 s (7,22×), et le GPU BF16 à 15,68 s (23,64×). Pour 3 925 images, le GPU FP32 l'a réduit de 36,62 s à 5,35 s (6,85×), et le GPU BF16 à 1,96 s (18,65×), soit environ 2 000 images par seconde.</p>
<h3 id="Why-a-bigger-batch-isnt-always-faster" class="common-anchor-header">Pourquoi un lot plus grand n'est pas toujours plus rapide</h3><p>La meilleure taille de lot différait selon le modèle et la configuration :</p>
<ul>
<li><p>Avec <code translate="no">CLIP ViT-B/32</code> en GPU BF16, passer d'une taille de lot de 8 à 32 a réduit le temps total de 2,57 s à 1,99 s, mais passer à 64 l'a légèrement augmenté, à 2,02 s.</p></li>
<li><p>Avec <code translate="no">BGE-base-en-v1.5</code> en GPU BF16, les tailles de lot 8 et 64 ont terminé presque en même temps : 15,81 s et 15,82 s.</p></li>
<li><p>Avec <code translate="no">BGE-base-en-v1.5</code> en CPU FP32, la taille de lot 1 était la configuration la plus rapide que nous ayons testée.</p></li>
</ul>
<p>Il n'existe pas de taille de lot unique idéale pour tous les modèles, toutes les longueurs d'entrée, tous les matériels et tous les pipelines. Testez quelques tailles sur vos propres entrées avant d'arrêter une configuration d'ingestion.</p>
<h2 id="Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="common-anchor-header">Service en ligne : combien de requêtes tiennent dans un budget de latence<button data-href="#Online-Serving-How-Many-Requests-Fit-in-a-Latency-Budget" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le trafic en ligne fonctionne différemment de l'ingestion. L'appelant ne peut pas préparer de lots ; les utilisateurs envoient des requêtes indépendamment, un élément chacune, et de nouvelles requêtes arrivent souvent pendant que les précédentes sont encore en cours d'exécution ou en attente dans une file.</p>
<p>Un QPS élevé n'est utile que si les requêtes se terminent à temps. Un serveur peut afficher un QPS élevé pendant que les requêtes attendent dans une longue file, ce qui n'aide pas une application temps réel. Ce qui compte, c'est le débit le plus élevé que le serveur peut maintenir dans un budget de latence, c'est pourquoi nous avons suivi deux métriques ensemble :</p>
<ul>
<li><p><strong>Latence P95 :</strong> 95 % des requêtes se terminent dans ce délai.</p></li>
<li><p><strong>QPS :</strong> requêtes terminées avec succès par seconde.</p></li>
</ul>
<p>Nous avons défini deux budgets P95 pour le service d'embedding : 50 ms et 100 ms. La mesure du temps partait du moment où le client envoyait une requête jusqu'à la réception du vecteur complet, incluant la mise en file, le prétraitement, l'inférence et la réponse. Le client et le serveur s'exécutaient sur la même machine, communiquaient via la boucle locale TCP, et chacun disposait de son propre ensemble de 10 cœurs CPU.</p>
<p>Ces budgets ne couvrent que le service d'embedding. Une requête RAG complète nécessite également du temps pour le réseau, la recherche vectorielle et la génération par LLM.</p>
<h3 id="Finding-the-load-range-with-fixed-concurrency" class="common-anchor-header">Trouver la plage de charge avec concurrence fixe</h3><p>Avant de mesurer le débit, nous avons déterminé la plage de fonctionnement de chaque configuration avec des tests de concurrence fixe. La concurrence fixe maintient un nombre défini de requêtes en vol : dès qu'une se termine, le client en envoie une autre. Nous avons augmenté ce nombre pas à pas, exécuté chaque niveau pendant 60 secondes, et répété trois fois. Sur CPU FP32, par exemple, le budget P95 de 50 ms tenait jusqu'à 3 requêtes concurrentes pour le texte et 2 pour les images. À 100 ms, les niveaux les plus élevés que nous avons testés tout en respectant le budget étaient 8 et 6.</p>
<h3 id="Sustained-throughput-under-a-latency-budget" class="common-anchor-header">Débit soutenu sous un budget de latence</h3><p>Ensuite, nous avons simulé des arrivées indépendantes. Le client envoyait des requêtes à intervalles aléatoires, indépendamment du fait que les requêtes précédentes étaient revenues. Chaque taux d'envoi a été exécuté pendant cinq minutes, répété trois fois avec des graines aléatoires différentes. Un taux n'était considéré comme durable que s'il remplissait les quatre conditions :</p>
<ol>
<li><p>Les trois rondes sont restées dans le budget P95.</p></li>
<li><p>Les échecs et les délais dépassés sont restés à 0,1 % ou moins dans chaque ronde.</p></li>
<li><p>Le serveur a suivi le rythme du taux d'envoi du client.</p></li>
<li><p>La file n'a pas continué à croître.</p></li>
</ol>
<p>Pour chaque configuration, nous avons testé à la fois le traitement un par un et le regroupement dynamique en lots, puis nous rapportons le QPS durable le plus élevé, en utilisant la médiane des trois rondes. Chaque requête transporte une entrée, donc le QPS équivaut ici aux vecteurs produits par seconde.</p>
<p><strong>QPS durable le plus élevé dans le budget P95</strong></p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Modèle</th><th>Budget P95</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>BGE-base-en-v1.5 (texte)</td><td>50 ms</td><td>48.08</td><td>813.62</td><td>2 467.15</td></tr>
<tr><td>BGE-base-en-v1.5 (texte)</td><td>100 ms</td><td>75.90</td><td>842.60</td><td>2 488.39</td></tr>
<tr><td>CLIP ViT-B/32 (image)</td><td>50 ms</td><td>26.29</td><td>347.34</td><td>626.45</td></tr>
<tr><td>CLIP ViT-B/32 (image)</td><td>100 ms</td><td>50.21</td><td>399.41</td><td>647.14</td></tr>
</tbody>
</table>
</div><p>Avec un budget de 50 ms, le GPU FP32 a servi 16,92× le QPS du CPU pour le texte et 13,21× pour les images. Le GPU BF16 a servi 51,31× pour le texte et 23,83× pour les images. Doubler le budget à 100 ms a augmenté le débit texte du CPU de 48 à 76 QPS, mais a à peine fait bouger le GPU BF16, de 2 467 à 2 488.</p>
<p>La puissance de calcul du GPU ne fait qu’une partie de l’histoire. La manière dont le serveur planifie les requêtes entrantes a également fait une grande différence.</p>
<h3 id="Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="common-anchor-header">Regroupement dynamique : comment un GPU suit le rythme des requêtes une à une<button data-href="#Dynamic-batching-how-a-GPU-keeps-up-with-one-at-a-time-requests" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Les GPU fonctionnent mieux par lots, mais les clients en ligne envoient un élément par requête. Si le serveur exécute chaque requête dès qu’elle arrive, la majeure partie de la capacité parallèle du GPU reste inactive. Le regroupement dynamique est la solution courante. Le serveur conserve les requêtes entrantes dans une file d’attente pendant une très courte fenêtre, regroupe tout ce qui est arrivé en un seul lot, exécute l’inférence une fois, puis renvoie chaque résultat à son appelant.</p>
<p>Pour <code translate="no">BGE-base-en-v1.5</code> sur GPU BF16 avec un budget de 50 ms, le traitement des requêtes une par une a plafonné à 316,62 QPS. Avec le regroupement dynamique (une attente maximale de 3 ms et une taille de lot maximale de 16), le débit soutenu est passé à 2 467,15 QPS, soit 7,8 fois plus. La pire latence P95 sur les trois séries était de 36,94 ms, dans le budget de 50 ms. Le regroupement dynamique est l’une des principales raisons pour lesquelles le GPU a pris une telle avance en ligne.</p>
<p>Cela ne fonctionne pas dans tous les cas. Attendre de remplir un lot consomme une partie du budget de latence. Si les requêtes arrivent trop rarement, l’attente peut coûter plus que ce que le regroupement économise.</p>
<h2 id="Does-BF16-Lower-Retrieval-Quality" class="common-anchor-header">Le BF16 réduit-il la qualité de la recherche ?<button data-href="#Does-BF16-Lower-Retrieval-Quality" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Des embeddings plus rapides ne sont utiles que si la qualité de la recherche reste au rendez-vous. Nous avons donc vérifié si les vecteurs de chaque configuration donnaient des résultats différents sur une tâche de recherche textuelle et une tâche de classification d’images.</p>
<h3 id="Text-retrieval-on-SciFact" class="common-anchor-header">Recherche textuelle sur SciFact</h3><p>Nous avons utilisé les 300 requêtes de test de SciFact. Chaque configuration a généré les embeddings des requêtes et des documents à sa propre précision. Les trois ont ensuite exécuté la même recherche de produit scalaire exacte sur le CPU en FP32, afin que les réglages d’index approximatifs ne puissent pas affecter la comparaison ; seuls les embeddings différaient.</p>
<ul>
<li><p><strong>Recall@10 :</strong> la part des documents pertinents de chaque requête qui apparaissent dans les 10 premiers résultats.</p></li>
<li><p><strong>nDCG@10 :</strong> tient compte à la fois de la présence des documents pertinents et de leur position dans le classement.</p></li>
</ul>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrique</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>SciFact Recall@10</td><td>0,8742</td><td>0,8742</td><td>0,8742</td></tr>
<tr><td>SciFact nDCG@10</td><td>0,7404</td><td>0,7404</td><td>0,7424</td></tr>
</tbody>
</table>
</div>
<p>Le Recall@10 était identique dans les trois configurations. Le nDCG@10 n’a pas chuté avec le BF16 ; il est ressorti légèrement supérieur (0,7424 contre 0,7404), une différence suffisamment faible pour être considérée comme sans changement.</p>
<h3 id="Image-classification-on-Imagenette" class="common-anchor-header">Classification d’images sur Imagenette</h3><p>Nous avons utilisé les 3 925 images de validation d’Imagenette. Les embeddings textuels des 10 noms de classes provenaient du CPU FP32 dans tous les cas. Chaque configuration a généré les embeddings des images, et chaque image s’est vu attribuer la classe présentant la plus grande similarité. Nous avons mesuré la précision top-1.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Métrique</th><th>CPU FP32</th><th>GPU FP32</th><th>GPU BF16</th></tr>
</thead>
<tbody>
<tr><td>Précision top-1 sur Imagenette</td><td>98,47%</td><td>98,47%</td><td>98,50%</td></tr>
<tr><td>Prédictions correctes (3 925 au total)</td><td>3 865</td><td>3 865</td><td>3 866</td></tr>
</tbody>
</table>
</div>
<p>La précision était essentiellement la même dans les trois configurations. Le BF16 a correctement classé une image supplémentaire.</p>
<p>Les vecteurs BF16 diffèrent numériquement des vecteurs FP32, mais sur ces modèles, ces jeux de données et ces tâches, nous n’avons observé aucune baisse des métriques en aval. Cela ne signifie pas que le BF16 ne fait jamais perdre en qualité sur d’autres modèles ou données. Si la précision est importante pour votre application, comparez le BF16 avec le FP32 sur vos propres données et avec de vraies tâches de recherche.</p>
<h2 id="How-to-Choose-CPU-or-GPU-for-Embedding" class="common-anchor-header">Comment choisir entre CPU et GPU pour l’embedding<button data-href="#How-to-Choose-CPU-or-GPU-for-Embedding" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Charge de travail</th><th>Par quoi commencer</th></tr>
</thead>
<tbody>
<tr><td>Ingestion en masse ou backfill</td><td>GPU. Testez quelques tailles de lot, et essayez le BF16 après un contrôle de qualité.</td></tr>
<tr><td>Service en ligne avec un trafic régulier ou élevé</td><td>GPU avec regroupement dynamique. Ajustez l’attente maximale et la taille de lot maximale en fonction de votre taux d’arrivée et de votre budget de latence.</td></tr>
<tr><td>Service en ligne avec un trafic léger</td><td>Mesurez d’abord la capacité du CPU sous un trafic réaliste. Il répond peut-être déjà à vos objectifs de latence et de QPS.</td></tr>
<tr><td>Applications sensibles à la précision</td><td>Établissez une référence FP32, puis comparez le BF16 sur Recall@K, la qualité du classement et de vraies requêtes, pas seulement les différences brutes entre vecteurs.</td></tr>
</tbody>
</table>
<h2 id="What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="common-anchor-header">Que vérifier si l’embedding GPU n’est pas beaucoup plus rapide<button data-href="#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Une plainte courante ressemble à ceci : quelqu’un déplace un modèle d’embedding sur un GPU, le sert une requête à la fois, et constate que l’utilisation du GPU reste faible tandis que le débit s’améliore à peine. Sur la base de ces résultats, vérifiez cinq points :</p>
<ol>
<li><p><strong>Les éléments sont-ils convertis en embeddings un par un ?</strong> Pour l’ingestion, envoyez des lots. Pour le service en ligne, activez le regroupement dynamique. Dans ce test, le regroupement dynamique a fait passer le débit texte du GPU BF16 de 316,62 à 2 467,15 QPS.</p></li>
<li><p><strong>La taille du lot est-elle réglée ?</strong> Trop petite, elle laisse le GPU inactif. Trop grande, elle se heurte aux limites de mémoire, de longueur d’entrée ou de prétraitement. Testez quelques tailles, comme nous l’avons fait avec 1, 8, 32 et 64.</p></li>
<li><p><strong>Le prétraitement suit-il le rythme ?</strong> La tokenisation du texte et le décodage des images se font avant l’exécution du modèle, et leur vitesse limite l’avantage d’un lot plus grand. Nos exécutions hors ligne utilisaient quatre travailleurs de prétraitement persistants.</p></li>
<li><p><strong>Êtes-vous toujours en FP32 ?</strong> Le GPU BF16 a terminé les ensembles de données complets environ 3 fois plus vite que le GPU FP32 (15,68 s contre 51,33 s pour le texte, 1,96 s contre 5,35 s pour les images). Vérifiez la qualité avant de basculer.</p></li>
<li><p><strong>Le trafic est-il trop clairsemé pour être regroupé ?</strong> Avec peu de requêtes, le regroupement dynamique a peu de choses à regrouper, et l’attente empiète sur votre budget de latence. À ce niveau, un CPU peut très bien servir votre trafic.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusion<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sur ce DGX Spark, un GPU a réduit le temps d’embedding pour l’ingestion en masse et a servi beaucoup plus de requêtes en ligne dans le même budget de latence, à condition que le travail lui parvienne par lots. Le BF16 a ajouté une autre accélération importante sans baisse mesurable de qualité sur nos deux tâches. Un CPU a toujours sa place : pour un trafic en ligne léger, il peut atteindre vos objectifs sans matériel supplémentaire.</p>
<p>L’embedding est la première moitié du pipeline. Pour la moitié consacrée à la recherche, voir <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md">Partie 1 : Un GPU est-il toujours plus rapide qu’un CPU pour la recherche vectorielle ?</a></p>
<h2 id="Benchmark-Embedding-on-Your-Own-Data" class="common-anchor-header">Benchmark de l’embedding sur vos propres données<button data-href="#Benchmark-Embedding-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p>La <a href="https://milvus.io/docs/embeddings.md">bibliothèque de modèles PyMilvus</a> encapsule des modèles open source tels que Sentence Transformers et BGE-M3, vous pouvez donc générer des embeddings et les insérer dans Milvus à partir d’un seul script.</p></li>
<li><p>Rejoignez la <a href="https://milvus.io/slack">communauté Slack Milvus</a> pour comparer les configurations d’embedding et les notes de benchmark avec d’autres développeurs.</p></li>
<li><p><a href="https://milvus.io/office-hours">Réservez une session gratuite de Milvus Office Hours</a> pour parcourir votre pipeline avec nos ingénieurs.</p></li>
</ul>
