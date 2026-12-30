---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  Un GPU est-il toujours plus rapide qu'un CPU pour la recherche vectorielle ?
  Un benchmark Milvus sur DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  Nous avons évalué 4 index Milvus sur DGX Spark. Le HNSW sur CPU a remporté la
  latence pour les requêtes uniques ; la force brute sur GPU a dominé la
  recherche exacte et les lots. Voici ce qu'il faut tester en premier.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>Si votre <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">pipeline RAG</a> exécute déjà les embeddings et l'inférence LLM sur un GPU, la recherche vectorielle devrait-elle aussi y être exécutée ?</p>
<p>Répondre oui semble naturel, et de nombreux utilisateurs de Milvus l'essaient. Certains sont alors surpris : ils passent à un index GPU, continuent d'envoyer une requête à la fois, et la recherche ne devient pas plus rapide, parfois même plus lente. Nous entendons souvent une version de cette question dans la <a href="https://milvus.io/community">communauté Milvus</a> : « Nous avons déjà payé pour le GPU. Un index GPU recherchera-t-il aussi plus vite qu'un index CPU ? »</p>
<p>Pour y répondre, nous avons comparé quatre index Milvus sur un <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> avec 1 million de vecteurs à 768 dimensions, en envoyant soit un vecteur de requête par demande, soit 256 à la fois. La réponse dépend de la manière dont vos requêtes arrivent et de l'index que vous utilisez.</p>
<p>Voici ce que nous testerions en premier pour chaque charge de travail (NQ est le nombre de vecteurs de requête dans une demande) :</p>
<ul>
<li><p><strong>Une requête par demande, des résultats approximatifs acceptables : commencez par <a href="https://milvus.io/docs/hnsw.md">HNSW CPU</a>.</strong> HNSW CPU et GPU CAGRA ont tous deux atteint environ 99,3 % de rappel, et HNSW CPU a pris en moyenne 6,6 ms par demande contre 7,9 ms pour GPU CAGRA.</p></li>
<li><p><strong>Une requête par demande, des résultats exacts requis : commencez par la <a href="https://milvus.io/docs/gpu-brute-force.md">force brute GPU</a> si vous avez un GPU.</strong> Elle et CPU FLAT renvoient toutes deux le top K exact. La force brute GPU a pris en moyenne 57,5 ms par demande contre 102,5 ms pour CPU FLAT.</p></li>
<li><p><strong>De grands lots prêts à être soumis ensemble (NQ = 256) : commencez par la force brute GPU.</strong> Elle a renvoyé des résultats exacts à environ 4 495 vecteurs de requête par seconde, le débit le plus élevé des quatre index. Si des résultats approximatifs conviennent, comparez GPU CAGRA, qui a atteint environ 1 748 par seconde.</p></li>
</ul>
<p>Cela soulève une question. Avec une requête par demande, pourquoi le CPU était-il plus rapide avec un index de graphe, alors que le GPU était plus rapide avec une analyse complète ? Pour l'expliquer, nous devons examiner quels vecteurs chaque index compare, et lesquelles de ces comparaisons peuvent s'exécuter en même temps. Nous commencerons par les principes, puis nous parcourrons le benchmark à l'origine de ces trois conclusions.</p>
<p>Déjà passé à un index GPU sans constater d'accélération ? Passez à « <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>Que vérifier si un index GPU n'est pas plus rapide que le CPU</strong></a> ».</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">Pourquoi le CPU est parfois plus rapide que le GPU pour la recherche vectorielle<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">Comment les index FLAT, IVF et de graphe décident du travail</h3><p>La <a href="https://zilliz.com/learn/vector-similarity-search">recherche vectorielle</a> trouve les K vecteurs les plus similaires à un vecteur de requête, appelés résultats top-K. L'index décide quels vecteurs comparer et comment ; le CPU ou le GPU effectue les comparaisons.</p>
<p>FLAT est la recherche par force brute. Il compare le vecteur de requête avec chaque vecteur de la collection, puis conserve les K plus proches.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="Figure 1: FLAT compares the query vector with every vector, then keeps the K closest" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>Figure 1 : FLAT compare le vecteur de requête avec chaque vecteur, puis conserve les K plus proches</span>
  </span>
</p>
<p>Zoomons sur une seule comparaison, entre q et A. Une distance est calculée dimension par dimension puis sommée, de sorte qu'une seule comparaison se décompose en un travail qui peut s'exécuter en parallèle.</p>
<p>Comparer avec l'ensemble de la collection peut représenter beaucoup de calculs. Un <a href="https://milvus.io/docs/ivf-flat.md">index IVF</a> le réduit en groupant à l'avance les vecteurs similaires dans des clusters. Une requête ne recherche généralement que les quelques clusters les plus proches, et les comparaisons à l'intérieur de ceux-ci peuvent toujours s'exécuter en parallèle.</p>
<p>Les index de graphe, notamment HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov et Yashunin, 2018</a>) et CAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>), recherchent en suivant des connexions étape par étape. Chaque tour compare un ensemble de vecteurs candidats probablement proches de la requête, puis décide où aller ensuite. Les comparaisons au sein d'un tour peuvent s'exécuter en même temps, mais les vecteurs que le tour suivant visite dépendent des résultats de ce tour.</p>
<p>Ainsi, l'index détermine à la fois quels vecteurs sont vérifiés et quelle part de ce travail peut s'exécuter en même temps.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">Ce à quoi les CPU et les GPU sont chacun bons</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="Figure 2: How a CPU and a GPU handle the same set of vector comparisons" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>Figure 2 : Comment un CPU et un GPU gèrent le même ensemble de comparaisons de vecteurs</span>
  </span>
</p><p>Un CPU possède des cœurs généralistes qui traitent les travaux impliquant des décisions, comme choisir quels vecteurs visiter ensuite dans une recherche par graphe en fonction des résultats du dernier tour. Un GPU exécute le même type d'opération sur de nombreuses unités de calcul à la fois, comme calculer les distances pour un lot de vecteurs.</p>
<p>C'est pourquoi le matériel seul ne tranche pas la question. HNSW sur CPU ne visite qu'une partie de la collection, il peut donc battre un GPU qui scanne tous les vecteurs. <strong>L'index détermine la quantité de travail ; le processeur décide de la manière dont ce travail est effectué.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">Comment le traitement par lots donne plus de travail parallèle au GPU</h3><p>Jusqu'ici, nous avons examiné un seul vecteur de requête à la fois. C'est le schéma des questions-réponses d'une base de connaissances : un utilisateur pose une question et le système exécute une recherche. D'autres charges de travail disposent déjà d'un lot de vecteurs, comme la génération de recommandations pour un groupe d'utilisateurs pendant la nuit. Ces vecteurs peuvent être envoyés ensemble à Milvus dans <a href="https://milvus.io/docs/single-vector-search.md">une seule demande de recherche</a>. NQ est simplement le nombre de vecteurs que vous transmettez dans <code translate="no">data</code> :</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>Figure 3 : Avec NQ = 4, les comparaisons peuvent également s'exécuter en parallèle entre les requêtes. NQ est le nombre de vecteurs de requête dans une seule demande.</span>
  </span>
</p>
<p>Dans une demande par lots, chaque requête trouve toujours son propre top K, mais la deuxième requête n'a pas besoin d'attendre la fin de la première. La demande contient désormais beaucoup plus de calculs de distance qui peuvent s'exécuter en même temps.</p>
<p>Les CPU et les GPU peuvent tous deux utiliser ce parallélisme supplémentaire, mais un GPU possède bien plus d'unités de calcul. Lorsqu'une requête ne peut pas les occuper, d'autres requêtes du lot peuvent le faire. Cela suggère une hypothèse : passer de requêtes uniques à des lots devrait augmenter le débit du GPU plus que celui du CPU.</p>
<p>Le traitement par lots répartit également les frais de démarrage et d'ordonnancement de chaque demande sur de nombreuses requêtes. L'inconvénient : si les requêtes arrivent une par une, attendre que les suivantes remplissent un lot oblige les premiers utilisateurs à attendre plus longtemps.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">Comment nous avons exécuté le benchmark<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">Paires d'index et cibles de rappel</h3><table>
<thead>
<tr><th>Type de recherche</th><th>Index CPU</th><th>Index GPU</th><th>Cible de rappel</th></tr>
</thead>
<tbody>
<tr><td>Exact (scan complet)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100 %</td></tr>
<tr><td>Approximative (graphe)</td><td>HNSW</td><td>GPU_CAGRA</td><td>Supérieur à 99 %</td></tr>
</tbody>
</table>
<p>Les deux index exacts comparent chaque vecteur de la collection. Les deux index approximatifs parcourent un graphe, bien que HNSW et CAGRA utilisent des algorithmes différents, nous avons donc exigé des deux qu'ils dépassent 99 % de rappel avant de comparer les vitesses. Chaque index a été exécuté avec deux tailles de lot, NQ = 1 et NQ = 256, avec les mêmes paramètres d'index pour les deux tailles et une concurrence de 4.</p>
<h3 id="Test-environment" class="common-anchor-header">Environnement de test</h3><table>
<thead>
<tr><th>Élément</th><th>Configuration</th></tr>
</thead>
<tbody>
<tr><td>Matériel</td><td>NVIDIA DGX Spark (GB10) : CPU Arm 20 cœurs, 128 Go de mémoire unifiée</td></tr>
<tr><td>Logiciel</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>Données</td><td>1 million de vecteurs indexés, 1 000 vecteurs de requête ; plongements Cohere, Float32 768 dimensions</td></tr>
<tr><td>Distance</td><td><a href="https://milvus.io/docs/metric.md">distance L2</a>, tous les vecteurs normalisés</td></tr>
<tr><td>Recherche</td><td>Top K = 100, sans filtre, IDs uniquement</td></tr>
<tr><td>Requêtes</td><td>NQ = 1 ou 256, concurrence = 4</td></tr>
<tr><td>Limites de ressources</td><td>quota de 12 CPU, 32 Gio de mémoire conteneur, 16 Gio de pool mémoire GPU Milvus</td></tr>
</tbody>
</table>
<p>Le quota CPU limite le temps processeur à l'équivalent de 12 cœurs pleinement chargés ; le système d'exploitation décide quels cœurs effectuent le travail. Le CPU et le GPU du DGX Spark partagent la mémoire physique, et la limite du pool de mémoire GPU est définie dans la <a href="https://milvus.io/docs/configure_gpu.md">configuration GPU de Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">Comment nous avons mesuré</h3><ul>
<li><p><strong>Exécutions.</strong> Chaque configuration a d'abord été préchauffée, puis trois séries chronométrées ont été exécutées. Chaque série a duré au moins 60 secondes et a traité au moins 30 requêtes réussies, en parcourant le même ensemble de vecteurs de requête.</p></li>
<li><p><strong>Rappel@100.</strong> Mesuré séparément des séries chronométrées : pour chacun des 1 000 vecteurs de requête, nous avons compté combien de ses 100 premiers résultats exacts revenaient, puis fait la moyenne.</p></li>
<li><p><strong>Débit (QPS).</strong> Vecteurs de requête traités par seconde. Un lot de 256 complété compte pour 256.</p></li>
<li><p><strong>Latence.</strong> Temps écoulé entre l'appel de l'API de recherche par le client et la réception et le traitement du résultat complet, le client étant sur la même machine. Avec NQ = 256, il s'agit du temps pour l'ensemble du lot.</p></li>
</ul>
<p>Les quatre index ont utilisé les mêmes données, les mêmes limites de ressources et le même programme client.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">Résultats du benchmark : débit et latence CPU vs GPU<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les figures 4 et 5 montrent le débit moyen des trois séries. Les barres d'erreur indiquent la série la plus basse et la plus haute.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">Recherche exacte : la force brute GPU est plus rapide pour les deux tailles de lot</h3><p>CPU FLAT et la force brute GPU ont tous deux renvoyé le top 100 exact pour les 1 000 vecteurs de requête, soit un rappel de 100 %.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>Figure 4 : Vecteurs de requête par seconde, CPU FLAT vs force brute GPU, avec NQ = 1 et NQ = 256</span>
  </span>
</p>
<p>La force brute GPU était déjà plus rapide avec des requêtes uniques (69,4 contre 39,0 QPS), et l'écart s'est nettement creusé avec les lots (4 495,1 contre 66,0 QPS). Avec NQ = 256, les journaux d'exécution montrent que CPU FLAT utilisait presque la totalité du quota CPU du conteneur, et une limitation du CPU a été déclenchée pendant le test.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">Recherche par graphe : CPU HNSW gagne pour les requêtes uniques, GPU CAGRA gagne pour les lots</h3><p>CPU HNSW a atteint un rappel de 99,255 % pour les deux tailles de lot, et GPU CAGRA environ 99,28 %. Avec un rappel aussi proche, comparer leurs débits est légitime.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>Figure 5 : Vecteurs de requête par seconde, CPU HNSW vs GPU CAGRA, avec NQ = 1 et NQ = 256</span>
  </span>
</p>
<p>CPU HNSW était plus rapide avec des requêtes uniques (598,4 contre 499,1 QPS), et GPU CAGRA était plus rapide avec des lots de 256 (1 748,2 contre 905,8 QPS). Néanmoins, avec NQ = 256, la force brute GPU a traité environ 4 495 vecteurs de requête par seconde, bien au-dessus des 1 748 de GPU CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">Latence des requêtes : combien de temps prend chaque requête</h3><p>Le regroupement en lots augmente le débit. Mais pour un utilisateur qui attend les résultats, combien de temps prend une requête ?</p>
<p><strong>Latence moyenne des requêtes (ms), moyennée sur trois séries</strong></p>
<table>
<thead>
<tr><th>Index</th><th>NQ = 1</th><th>NQ = 256 (lot complet)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102,5</td><td>15 256,6</td></tr>
<tr><td>Force brute GPU</td><td>57,5</td><td>227,3</td></tr>
<tr><td>CPU HNSW</td><td>6,6</td><td>1 130,3</td></tr>
<tr><td>GPU CAGRA</td><td>7,9</td><td>584,6</td></tr>
</tbody>
</table>
<p>Si un service en ligne doit d'abord collecter les requêtes en un lot, les utilisateurs attendent également que le lot se remplisse, en plus de ces durées.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">Ce que signifient les résultats<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>De NQ = 1 à NQ = 256, le débit GPU a augmenté plus que le débit CPU dans les deux paires, comme le prévoyait l'hypothèse.</p>
<p>Les requêtes uniques dépendent de l'index. Même avec un seul vecteur de requête, un balayage complet effectue un million de comparaisons de vecteurs, soit un travail parallèle suffisant pour que le GPU soit rentable. Avec un index de graphe, chaque itération ne confie au GPU qu'un petit ensemble de comparaisons avant l'étape suivante, et CPU HNSW a été plus rapide pour les requêtes uniques.</p>
<p>Sur ce DGX Spark, le conteneur Milvus pouvait utiliser un temps CPU équivalent à 12 cœurs pleinement chargés. Avec ce budget, la force brute GPU a offert environ 68,1 fois le débit de CPU FLAT à NQ = 256.</p><p>Pourquoi la force brute a-t-elle battu CAGRA sur le même GPU une fois les requêtes traitées par lots ? La force brute répète le même calcul de distance encore et encore. Une fois qu'un bloc de vecteurs du jeu de données est chargé, chaque requête du lot peut l'utiliser. CAGRA calcule moins de distances, mais à chaque étape, il lit les vecteurs voisins depuis le graphe, puis filtre les candidats suivants. Dans ce test avec 1 million de vecteurs, ce surcoût a dépassé les économies réalisées en calculant moins de distances. Le travail de la force brute augmente avec la taille de la collection, alors ne supposez pas le même résultat à des échelles beaucoup plus grandes.</p>
<p>Note sur le périmètre : il s'agit de temps de requête Milvus de bout en bout avec une concurrence de 4 sur un GB10 de classe desktop. Sur les GPU cloud (NVIDIA T4 et A10G), <a href="https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA">des tests Milvus antérieurs</a> ont montré que CAGRA était en tête même avec une taille de lot de 1, alors testez sur votre propre matériel et avec votre propre trafic.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">Comment choisir entre les index CPU et GPU dans Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">Adaptez l'index à votre type de requête<button data-href="#Match-the-index-to-your-query-pattern" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Pour les requêtes uniques, commencez par une question : si l'un des 10 vecteurs les plus proches manque dans les résultats, votre application peut-elle l'accepter ? Si non, vous avez besoin d'une recherche exacte.</p>
<ol>
<li><p><strong>Requêtes uniques, résultats approximatifs acceptables.</strong> Exemple : Q&amp;A de base de connaissances, où chaque question d'utilisateur déclenche une recherche. Commencez avec HNSW sur CPU et vérifiez s'il renvoie suffisamment de documents pertinents à temps lors du trafic de pointe. Cela laisse également le GPU libre pour les embeddings et l'inférence LLM.</p></li>
<li><p><strong>Requêtes uniques, résultats exacts requis.</strong> Exemple : trouver les 10 images les plus proches d'une requête par distance vectorielle, sans qu'aucune ne manque. Si vous disposez d'un GPU, commencez par la force brute sur GPU et utilisez FLAT sur CPU comme référence.</p></li>
<li><p><strong>Grands lots de requêtes.</strong> Exemple : générer des candidats de recommandation pendant la nuit, avec tous les vecteurs de requête prêts. Commencez par la force brute sur GPU. Dans ce test de 1 million de vecteurs, elle a renvoyé des résultats exacts avec le débit le plus élevé des quatre index. Si des résultats approximatifs sont acceptables, comparez avec CAGRA sur GPU.</p></li>
</ol>
<table>
<thead>
<tr><th>Type de requête</th><th>Index à tester en premier</th></tr>
</thead>
<tbody>
<tr><td>Requêtes uniques, approximatif OK</td><td>HNSW sur CPU</td></tr>
<tr><td>Requêtes uniques, exact requis</td><td>Force brute GPU (référence : FLAT CPU)</td></tr>
<tr><td>Grands lots</td><td>Force brute GPU (si l'approximatif est acceptable, testez aussi CAGRA GPU)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">Dimensionnez la mémoire et la mémoire GPU<button data-href="#Size-memory-and-GPU-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Commencez par les vecteurs bruts. Un million de vecteurs Float32 à 768 dimensions, à 4 octets par dimension, occupent environ 3,07 Go. Prévoyez ensuite de l'espace pour les structures d'index, la mémoire temporaire des requêtes et Milvus lui-même ; ne dimensionnez pas une machine sur les seuls vecteurs bruts. Pour les index GPU, les <a href="https://milvus.io/docs/gpu_index.md">documents Milvus</a> évaluent GPU_CAGRA à environ 1,8× les données brutes et GPU_BRUTE_FORCE à environ la taille des données brutes.</p>
<p>Sur DGX Spark, le CPU et le GPU puisent dans la même mémoire physique. Avec un GPU discret, prévoyez un budget mémoire distinct.</p>
<p>Si le même GPU exécute également votre <a href="https://zilliz.com/glossary/vector-embeddings">modèle d'embedding</a> ou LLM, testez le modèle et la recherche ensemble, car ils partagent le calcul et la mémoire. Si vous possédez déjà le GPU, cela vaut la peine d'essayer, mais jugez le résultat selon que l'application entière répond plus vite. Ce benchmark n'a pas couvert l'exécution simultanée de modèles et de la recherche.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">Validez sur votre propre charge de travail<button data-href="#Validate-on-your-own-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Une fois que vous avez présélectionné des index et confirmé que vous disposez de suffisamment de mémoire, testez avec vos propres données et requêtes :</p>
<ul>
<li><p><strong>Rappel.</strong> Utilisez vos vrais vecteurs de requête, le top K et les <a href="https://milvus.io/docs/filtered-search.md">conditions de filtrage</a>, et vérifiez que les résultats répondent à vos exigences.</p></li>
<li><p><strong>Latence et débit.</strong> Pour les requêtes uniques, surveillez les temps d'attente et les taux de succès des requêtes en période de pointe. Pour les traitements par lots, surveillez également le temps total du lot et les vecteurs de requête par seconde. Si votre service regroupe les requêtes en lots, comptez le temps passé à remplir un lot.</p></li>
<li><p><strong>Coût.</strong> Si le CPU et le GPU répondent tous deux à vos exigences, comparez le coût total pour le trafic attendu.</p></li>
</ul>
<h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">Que vérifier si un index GPU n'est pas plus rapide que le CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si vous êtes passé de HNSW à un index GPU et que la recherche à requête unique ne s’est pas accélérée, vous observez le même schéma que dans ce benchmark. Avec un seul vecteur de requête par demande et seulement quelques demandes en vol, une recherche par graphe ne peut pas fournir suffisamment de travail parallèle au GPU. La <a href="https://milvus.io/docs/gpu_index.md">documentation sur les index GPU de Milvus</a> dit la même chose : un index GPU ne réduit pas nécessairement la latence par rapport à un index CPU, et le débit maximal du GPU nécessite une forte pression de requêtes ou de nombreux vecteurs de requête.</p>
<p>Avant de régler les paramètres de l’index, vérifiez quatre choses :</p>
<ol>
<li><p><strong>Pouvez-vous envoyer les vecteurs de requête par lots ?</strong> Si vos requêtes sont prêtes ensemble, comme dans un traitement hors ligne ou une exécution d’évaluation, transmettez-les en un seul appel <code translate="no">search</code>. Dans ce test, le passage de NQ = 1 à NQ = 256 a augmenté le débit du GPU CAGRA d’environ 3,5× et celui de la recherche par force brute sur GPU d’environ 65×.</p></li>
<li><p><strong>Combien de requêtes sont en vol simultanément ?</strong> Les requêtes simultanées donnent également plus de travail au GPU. Nous avons maintenu la concurrence à 4. Si votre trafic de production est beaucoup plus élevé, effectuez un benchmark à cette charge avant de décider.</p></li>
<li><p><strong>Avez-vous besoin de résultats exacts ?</strong> Dans ce cas, le GPU peut aider même avec une seule requête à la fois. La recherche par force brute sur GPU a répondu à des requêtes uniques exactes en 57,5 ms, contre 102,5 ms pour CPU FLAT.</p></li>
<li><p><strong>Si aucun de ces cas ne s’applique, utilisez CPU HNSW pour le service de recherche et réservez le GPU à d’autres tâches.</strong> Il peut exécuter votre modèle d’embedding ou votre LLM, ou construire l’index : Milvus peut <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">construire un index GPU_CAGRA sur le GPU et servir les recherches sur le CPU</a> via son option <code translate="no">adapt_for_cpu</code>. Nous n’avons pas testé ce mode ici.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">Conclusion<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons effectué des tests de base de deux index GPU de Milvus, GPU_BRUTE_FORCE et GPU_CAGRA, comparés à leurs équivalents CPU sur un seul DGX Spark. La victoire du GPU dépend du nombre de vecteurs de requête transportés par chaque demande et de l’index : CPU HNSW a servi les requêtes approximatives uniques le plus rapidement, tandis que la recherche par force brute sur GPU a dominé la recherche exacte et le débit par lots à 1 million de vecteurs.</p>
<p>Milvus propose également l’<a href="https://milvus.io/docs/gpu-ivf-flat.md">index GPU_IVF_FLAT</a> et l’<a href="https://milvus.io/docs/gpu-ivf-pq.md">index GPU_IVF_PQ</a>, chacun avec ses propres compromis. La taille des données, le NQ, la concurrence et les objectifs de rappel varient trop pour couvrir tous les cas dans un seul article. Au cours des sept dernières années, nous avons aidé de nombreuses équipes à exécuter Milvus en production. Si vous avez une charge de travail ou une question spécifique, nous serions ravis de vous entendre.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-own-Data" class="common-anchor-header">Comparez les index CPU et GPU sur vos propres données<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">Exécutez la version GPU de Milvus</a>. Comme dans ce benchmark, elle exécute à la fois les index CPU et GPU, vous pouvez donc tester HNSW, FLAT, GPU_CAGRA et GPU_BRUTE_FORCE sur la même configuration avec vos propres requêtes.</p></li>
<li><p>Rejoignez la <a href="https://milvus.io/slack">communauté Slack Milvus</a> pour poser des questions et comparer vos notes de benchmark avec d’autres développeurs.</p></li>
<li><p><a href="https://milvus.io/office-hours">Réservez une session gratuite de Milvus Office Hours</a> pour parcourir votre charge de travail avec nos ingénieurs.</p></li>
</ul>
