---
id: hyperbolic-search-on-zilliz-cloud.md
title: Recherche hyperbolique sur Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  Avec une inversion de signe au moment de la requête et un centrage à
  l’ingestion, Zilliz Cloud recherche des plongements hyperboliques avec un
  recall@10 d’environ 0,98 en environ 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Ceci est la partie 3 d'une série de quatre articles sur les plongements hyperboliques dans la recherche vectorielle : comment les rechercher dans Milvus et Zilliz Cloud avec un simple produit scalaire, et quand ils valent la peine d'être utilisés. Cet article mesure le rappel, la capacité et la latence sur Zilliz Cloud.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Partie 1</a> explique pourquoi le simple produit scalaire fonctionne,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a> l'applique sur Milvus, et
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">partie 4</a> compare un modèle hyperbolique avec CLIP.</em></p>
<p>Un bref rappel de la <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">partie 1</a>. Chaque plongement hyperbolique est composé de 513 nombres sur une surface en forme de bol, l'<em>hyperboloïde de Lorentz</em>. Le premier nombre est la <strong>hauteur</strong> du point sur le bol,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> qui augmente avec son <em>rayon</em>, la distance au centre :</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>La courbe est le bol vu de côté : en s'éloignant du centre dans n'importe quelle direction (axe horizontal), la hauteur, le premier nombre, augmente (axe vertical). L'axe vertical commence à 3,1, ce qui exagère la courbe ; chaque point est au moins à une hauteur de 3,16, c'est pourquoi les hauteurs brutes se situent toutes autour de 3,2.</span>
  </span>
</p>
<p>La recherche hyperbolique fonctionne ensuite sur n'importe quelle base de données offrant une recherche par produit scalaire simple et non normalisé. En inversant le signe de la hauteur de la requête, les meilleurs résultats de la base de données sont exactement les meilleurs résultats hyperboliques. En soustrayant la hauteur moyenne du corpus à chaque document stocké (<em>centrage</em>), les vecteurs s'indexent bien, sans reclassement. Sur Milvus auto-hébergé, cela a permis à HNSW d'atteindre un rappel@10 de 0,996
(<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a>).</p>
<p>Cet article examine ce que donnent les mêmes vecteurs sur un service géré : environ 1,28 million d'images ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> plongées dans des vecteurs à 513 dimensions par Hyper3-CLIP V1
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). Quel rappel, quelle capacité, et quelle vitesse ?</p>
<p>En bref : centrés, une seule recherche atteint un rappel@10 d'environ 0,98 en environ 4 ms ; une liste restreinte avec reclassement atteint 0,999 pour un peu plus de latence ; et un cluster de 1 CU contient au moins 2,8 millions de ces vecteurs.</p>
<h2 id="A-managed-index" class="common-anchor-header">Un index géré<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sur Zilliz Cloud, vous ne choisissez pas un type d'index ni ne réglez le <code translate="no">ef</code> de HNSW ou le <code translate="no">nprobe</code> d'IVF. Le service choisit et gère l'index pour vous (<em>AUTOINDEX</em>), et expose un niveau de recherche unique <code translate="no">level</code> de 1 à 10 : plus le niveau est élevé, plus la recherche est approfondie, pour un meilleur rappel au prix d'une certaine latence. Vous choisissez également un <em>niveau de construction</em> lors de la création de l'index, qui échange la capacité de stockage contre la précision
(<a href="https://docs.zilliz.com/docs/tune-index-build-level">Régler le niveau de construction de l'index</a>).</p>
<p>Nous avons utilisé la construction <a href="https://docs.zilliz.com/docs/tune-index-build-level">précision d'abord</a> (<code translate="no">build_level=2</code>) sur un cluster dédié <a href="https://docs.zilliz.com/docs/cu-types-explained">optimisé pour les performances</a> dans <code translate="no">aws-eu-west-1</code>. En utilisant la stratégie A de la <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a>
(un vecteur de 513 nombres par image, recherché par produit scalaire), nous avons chargé les vecteurs bruts et centrés côte à côte et demandé à chacun son top 10 au <code translate="no">level=10</code>. Nous avons également demandé des <em>listes restreintes</em> plus larges et vérifié combien des vrais top 10 chaque liste restreinte contenait, car une liste restreinte est ce sur quoi une étape de reclassement travaillerait. Chaque ± est un intervalle de confiance à 95 %.</p>
<table>
<thead>
<tr><th></th><th>brut</th><th>centré</th><th>gain</th></tr>
</thead>
<tbody>
<tr><td>rappel@10</td><td>0,853 ± 0,010</td><td>0,982 ± 0,003</td><td><strong>+0,130</strong></td></tr>
<tr><td>vrai top 10 trouvé dans une liste restreinte de 50 résultats</td><td>0,881 ± 0,009</td><td>0,991 ± 0,003</td><td>+0,110</td></tr>
<tr><td>… dans une liste restreinte de 200 résultats</td><td>0,923 ± 0,007</td><td>0,996 ± 0,002</td><td>+0,072</td></tr>
<tr><td>… dans une liste restreinte de 1 000 résultats</td><td>0,980 ± 0,004</td><td>plus de 0,999</td><td>+0,020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Plus à droite, la liste restreinte est plus grande (échelle logarithmique) ; plus haut signifie que la liste contient davantage du véritable top 10. Centré (bleu) commence près du sommet avec une simple recherche à 10 résultats ; brut (orange) nécessite une liste restreinte de 1 000 résultats et un reclassement pour s'en approcher.</span>
  </span>
</p>
<p>Le centrage a autant d'importance sur un index géré que sur Milvus auto-hébergé. Brut, le service manque 0,147 du véritable top 10 ; centré, il manque 0,018. Cela représente <strong>88 % d'erreurs en moins</strong>, et les vecteurs centrés atteignent un rappel@10 de 0,982 en une seule requête. Centrés, une recherche à 10 résultats égale déjà ce que les vecteurs bruts obtiennent avec une liste restreinte de 1 000 résultats.</p>
<p>Les scores renvoyés par le service sont également précis. Une fois le décalage constant dû au centrage supprimé, ils sont généralement à moins de 0,000011 du score de Lorentz exact, <strong>environ dix fois plus petit</strong> que l'écart typique entre les 10e et 11e
résultats, de sorte que l'ordre est préservé.</p>
<h2 id="Capacity" class="common-anchor-header">Capacité<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons choisi la construction « précision d'abord » sur un type de cluster optimisé pour les performances, qui échange la densité de données contre un rappel et une latence optimaux. Les clusters Zilliz Cloud sont dimensionnés en <em>CU</em> (unités de calcul, l'unité de capacité de cluster du service). Sur un nouveau cluster de 1 CU optimisé pour les performances contenant uniquement la collection centrée, les 1,28 million de plongements ont consommé 34,2 % de la capacité du cluster.</p>
<p>En respectant une <em>ligne de flottaison</em> (marge de sécurité) de 80 %, ce qui laisse de la marge pour la croissance et les tâches de fond, cela donne au moins 2,8 millions de plongements par CU. La
<a href="https://zilliz.com/pricing">calculatrice de prix</a> convertit cela en coût mensuel pour votre
région et la taille de votre corpus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Une CU représentée par une barre de 0 à 100 %. Le gris correspond aux frais généraux du cluster vide, le bleu foncé à nos 1,28 million de vecteurs, et le bleu pâle à la marge restante avant la ligne de flottaison de 80 % (ligne orange).</span>
  </span>
</p>
<p>De plus grands ensembles de données bénéficieront d'une optimisation à grande échelle, considérez donc cela comme une capacité minimale prudente. Des champs et index supplémentaires consommeront également une petite quantité de capacité, c'est pourquoi nous recommandons toujours de déployer un cluster de preuve de concept pour mesurer la capacité réelle en fonction de vos besoins.</p>
<h2 id="Latency" class="common-anchor-header">Latence<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons exécuté le benchmark depuis une instance EC2 c7i.large (une petite machine virtuelle AWS) dans
<code translate="no">eu-west-1a</code>, la même région AWS que le cluster. Cela importe plus que tout réglage. Rien qu'ouvrir une connexion prend 1,48 ms dans la région (médiane), contre 15,04 ms depuis un ordinateur portable au
Royaume-Uni : <strong>dix fois plus longtemps avant qu'une recherche ne s'exécute</strong>. Depuis l'ordinateur portable, chaque configuration
mesurait 16 à 17 ms et semblait identique.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Plus court est meilleur. Depuis l'ordinateur portable, l'ouverture d'une connexion à elle seule prend plus de temps que n'importe quelle recherche mesurée, assez pour masquer les différences entre configurations ; c'est pourquoi nous avons effectué le benchmark dans la région.</span>
  </span>
</p>
<p>Nous avons comparé la stratégie A centrée avec la stratégie B de la
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a>, qui stocke la direction à 512 nombres ainsi que
la hauteur et le rayon sous forme de champs scalaires, récupère les candidats avec une recherche cosinus, puis
les reclasse exactement. Le cosinus seul ne trouve que 0,745 du véritable top 10, car il ignore
la distance de chaque élément au centre, mais 200 candidats contiennent plus de 0,999 d'entre eux, de sorte que le
reclassement récupère presque tout le véritable top 10.</p>
<p>Les chiffres ci-dessous sont dans la région : 500 requêtes, top 10, 3 répétitions, les 50 premières
requêtes étant écartées comme échauffement. Chaque collection utilise la construction « précision d'abord », et chaque
configuration a été exécutée dans la même session. <em>p50</em> est la latence médiane ; <em>QPS</em> correspond aux requêtes par
seconde, et <em>pic QPS</em> au débit le plus élevé que nous ayons mesuré. Les médianes variaient d'une exécution à
l'autre, nous avons donc exécuté chaque configuration quatre fois, une requête à la fois : p50 est la
médiane de ces quatre exécutions, et le rappel et le pic QPS proviennent de la première.</p>
<table>
<thead>
<tr><th>configuration</th><th>rappel@10</th><th>p50</th><th>pic QPS</th></tr>
</thead>
<tbody>
<tr><td>A centré, level=10</td><td>0,977</td><td>3,75 ms</td><td>1 698</td></tr>
<tr><td>A centré, level=5</td><td>0,888</td><td>3,26 ms</td><td>2 345</td></tr>
<tr><td>B, 200 candidats, level=1</td><td>0,995</td><td>4,37 ms</td><td>1 314</td></tr>
<tr><td>B, 1 000 candidats, level=1</td><td>0,999</td><td>6,61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>Les deux conceptions échangent le rappel contre la vitesse. La stratégie A centrée au <code translate="no">level=10</code> atteint un rappel@10 de
0,977 en 3,75 ms, avec le débit le plus élevé de toutes les configurations au-dessus d'un rappel de 0,9, et
c'était la plus stable : sa médiane n'a varié qu'entre 3,67 et 3,80 ms sur les quatre exécutions.
B avec 200 candidats trouve plus, 0,995, en 4,37 ms, mais de manière moins stable : sa médiane allait
de 3,80 à 5,19 ms, et son débit de pointe est 23 % plus faible. En élevant le level de B à 10, on atteint 0,999 pour environ 0,9 ms de plus à la
médiane ; 1 000 candidats donnent également 0,999, pour environ 2,2 ms de plus. Le reclassement lui-même est
peu coûteux : dans la région, il a pris 0,15 ms sur 200 candidats et 0,51 ms sur 1 000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Reclassement dans Zilliz Cloud</h3><p>Le reclassement de la stratégie B peut également s'exécuter dans la base de données, sous forme de chaîne de fonctions
(la <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a> contient le code). Votre application envoie alors
une seule requête et reçoit le top 10 hyperbolique, sans code de reclassement à elle.
Nous avons testé les chaînes de fonctions sur Milvus 3.0.1, assurez-vous donc que votre déploiement Zilliz exécute
3.0.1 ou une version ultérieure.</p>
<p>Nous l'avons mesuré dans la même session, sur la même collection, par rapport à B avec le reclassement dans
l'application, tous deux au <code translate="no">level=10</code> :</p>
<table>
<thead>
<tr><th>configuration</th><th>rappel@10</th><th>p50</th><th>pic QPS</th></tr>
</thead>
<tbody>
<tr><td>B, reclassement dans l'application, 200 candidats</td><td>0,999</td><td>5,27 ms</td><td>1 211</td></tr>
<tr><td>B, reclassement dans la base de données, 200 candidats</td><td>0,999</td><td>4,70 ms</td><td>1 124</td></tr>
<tr><td>B, reclassement dans l'application, 1 000 candidats</td><td>0,999</td><td>8,05 ms</td><td>370</td></tr>
<tr><td>B, reclassement dans la base de données, 1 000 candidats</td><td>plus de 0,999</td><td>6,47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Les deux méthodes renvoient les mêmes résultats : le même top 10 pour 499 des 500 requêtes avec 200
candidats, et 497 sur 500 avec 1 000. Avec 200 candidats, les deux sont proches. Le reclassement dans
la base de données avait la médiane la plus basse, 4,70 ms contre 5,27 ms, mais les médianes se chevauchaient
d'une exécution à l'autre (4,63 à 5,64 ms dans la base de données, 4,67 à 6,10 ms dans l'application), et
son débit de pointe était 7 % plus faible. Avec 1 000 candidats, où l'application recevrait
et reclasserait autrement 1 000 résultats par requête, le reclassement dans la base de données était
plus rapide à chaque exécution (6,41 à 7,39 ms contre 7,67 à 8,89 ms), avec 1,8 fois le débit de
pointe.</p><p>Cela dépend du niveau, d'une manière que nous n'avons pas expliquée. Avec <code translate="no">level=1</code>, le reclassement dans la base de données était plus lent à chaque exécution, d'environ 1,1 ms à la médiane avec 200 candidats et 1,6 ms avec 1 000. Au sein de la base de données, la latence était la plus faible avec <code translate="no">level=5</code> et 200 candidats (4,11 ms) et la plus élevée à ce même niveau avec 1 000 candidats (10,14 ms), à chaque exécution. Essayez quelques niveaux sur votre propre cluster.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">Comparaison avec un index cosinus simple<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Combien coûte la recherche hyperbolique par rapport à une configuration conventionnelle ? Nous avons chargé 1,28 million de vecteurs d'images CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (512 dimensions, recherchés avec cosinus, même construction « précision d'abord ») sur le même cluster. Nous les avons chronométrés lors de la même exécution que la stratégie A centrée, en utilisant de vraies requêtes textuelles CLIP. Le rappel de chaque modèle est mesuré par rapport à son propre top 10 exact.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Chaque ligne correspond à un modèle à mesure que le niveau de recherche augmente (de gauche à droite) ; la hauteur représente le rappel, et l'étiquette de chaque point indique sa latence médiane. Les latences correspondent à chaque niveau, donc une recherche coûte le même prix pour les deux. La ligne hyperbolique démarre plus bas et nécessite le niveau 10 pour approcher CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Chaque ligne correspond à un modèle à mesure que le niveau de recherche augmente (de gauche à droite) ; la hauteur représente le rappel, et l'étiquette de chaque point indique sa latence médiane. Les latences correspondent à chaque niveau, donc une recherche coûte le même prix pour les deux. La ligne hyperbolique démarre plus bas et nécessite le niveau 10 pour approcher CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>niveau</th><th>hyperbolique, A centrée</th><th>p50</th><th>CLIP, cosinus</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0,682</td><td>3,42 ms</td><td>0,972</td><td>3,40 ms</td></tr>
<tr><td>5</td><td>0,888</td><td>3,57 ms</td><td>0,990</td><td>3,56 ms</td></tr>
<tr><td>10</td><td>0,977</td><td>4,01 ms</td><td>0,995</td><td>4,01 ms</td></tr>
</tbody>
</table>
<p>Au même <code translate="no">level</code>, une recherche coûte le même prix : un produit scalaire en 513 dimensions n'est pas plus lent qu'un cosinus en 512 dimensions. La différence réside dans la difficulté de navigation des vecteurs. CLIP atteint un rappel@10 de 0,972 au <code translate="no">level=1</code> ; les vecteurs hyperboliques centrés nécessitent le <code translate="no">level=10</code> pour obtenir le même rappel.</p>
<p>Les vecteurs hyperboliques ne sont pas toujours les plus difficiles à naviguer. Les auteurs de HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> ont indexé leur modèle de texte, HyTE-FH, et une référence plate, EucBERT, avec le HNSW de Faiss, et rapportent que les vecteurs hyperboliques à signe inversé étaient trouvés <em>plus</em> facilement (rappel@10 de 0,906 contre 0,891) et plus rapidement. Ils ne centrent pas, et nous n'avons pas mesuré le centrage sur leurs vecteurs. Leurs modèles, leurs données et leur index diffèrent des nôtres, donc les deux résultats ne se contredisent pas : la facilité de navigation des vecteurs dépend du modèle qui les a créés. Mesurez les vôtres.</p>
<h2 id="Takeaway" class="common-anchor-header">À retenir<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Le centrage est également essentiel sur l'index géré.</strong> Sans lui, Zilliz Cloud manque plus d'un vrai voisin sur sept ; avec lui, le service atteint un rappel@10 de 0,982 en une seule requête, sans reclassement, en environ 4 ms par recherche.</li>
<li><strong>La capacité est prévisible.</strong> Un cluster de 1 CU contient au moins 2,8 millions de ces vecteurs à 513 dimensions à un seuil de remplissage de 80 %.</li>
<li><strong>Ce que coûte l'hyperbolique.</strong> Par rapport à un index cosinus CLIP simple sur le même cluster, chaque recherche à un niveau donné coûte le même prix. Égaler le rappel de CLIP coûte 0,61 ms de plus à la médiane et 23 % de débit maximal en moins (toujours plus de 2 000 QPS sur le petit cluster de test).</li>
</ul>
<p>Le choix de la conception à déployer dépend de ce dont vous avez le plus besoin. Utilisez la construction « précision d'abord » pour les deux, et centrez les documents pour la stratégie A.</p>
<table>
<thead>
<tr><th>Objectif</th><th>Conception</th><th>Réglage</th><th>rappel@10</th></tr>
</thead>
<tbody>
<tr><td>le plus simple ; latence la plus faible et la plus stable ; débit le plus élevé</td><td>A, centrée</td><td><code translate="no">level=10</code></td><td>0,977</td></tr>
<tr><td>rappel le plus élevé</td><td>B, 200 candidats, reclassement dans l'application</td><td><code translate="no">level=10</code></td><td>0,999</td></tr>
<tr><td>rappel le plus élevé, aucun code de reclassement dans l'application</td><td>B, 200 candidats, reclassement dans la base de données</td><td><code translate="no">level=10</code>, Milvus 3.0.1 ou ultérieur</td><td>0,999</td></tr>
</tbody>
</table>
<p>La présélection suivie d'un reclassement apporte environ 0,02 de rappel supplémentaire au prix d'un peu de latence et de débit, et les deux endroits où effectuer le reclassement retournent le même top 10 pour 499 requêtes sur 500. Notez que le paramètre de recherche <code translate="no">level</code> est un paramètre défini au moment de la requête ; vous pouvez donc expérimenter différents niveaux sans reconstruire l'index.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Partie 4</a> se demande si le classement hyperbolique en vaut la peine.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Les articles et le code appellent ce nombre la <em>coordonnée temporelle</em>. Le modèle de Lorentz emprunte ses mathématiques à la relativité restreinte, où une coordonnée est le temps et les autres l'espace ; rien ici n'implique le temps. Dans cette série, le nom ne subsiste que dans le nom de champ <code translate="no">h_time</code>, dans la stratégie B de la partie 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
