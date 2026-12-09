---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Choisir le bon index HNSW dans Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Comparer les benchmarks HNSW, SQ, PQ et PRQ de Milvus pour équilibrer le
  rappel, la latence, le débit, la mémoire et les coûts de raffinement.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>Milvus propose HNSW, HNSW_SQ, HNSW_PQ et HNSW_PRQ pour la recherche vectorielle basée sur des graphes. Les quatre utilisent un graphe hiérarchique pour trouver les vecteurs proches, mais elles stockent et comparent ces vecteurs différemment. Ces différences affectent le rappel, les performances de requête, l'utilisation de la mémoire et le coût de construction de l'index.</p>
<p>Choisir entre elles commence par ce que votre étape de récupération doit fournir. Un index qui renvoie des résultats directement à une application a des exigences différentes de celui qui génère un ensemble de candidats plus large pour un réordonnanceur en aval. Les limites de mémoire et la fréquence de reconstruction de l'index influencent également le choix. L'affinement optionnel ajoute une autre considération : un index compressé peut utiliser une représentation de plus haute précision pour réordonner ses candidats, améliorant le rappel à un coût supplémentaire.</p>
<p>Pour comparer ces choix, nous avons évalué les quatre types d'index dans <strong>Milvus 2.6.17</strong> sur le jeu de données <strong>VectorDBBench Cohere 1M</strong>. Nous avons mesuré le rappel, le débit, la latence, la mémoire et le coût de construction, puis fait varier la précision de la quantification, l'ampleur de la recherche et l'affinement. Les résultats montrent où chaque configuration testée fonctionnait bien et quels ajustements valaient la peine lorsque le rappel était insuffisant.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">Comment les quatre types d'index HNSW diffèrent<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>HNSW organise les vecteurs dans un graphe de proximité hiérarchique. La recherche commence dans les couches supérieures éparses, se déplace vers une région prometteuse, puis développe les candidats dans la couche inférieure. Les variantes HNSW de Milvus partagent ce cadre de recherche ; la principale différence réside dans la représentation vectorielle utilisée pour la construction du graphe et le calcul des distances.</p>
<table>
<thead>
<tr><th><strong>Index</strong></th><th><strong>Représentation vectorielle</strong></th><th><strong>Quand l'évaluer</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>Vecteurs FP32 en pleine précision</td><td>Établir une référence sans quantification vectorielle.</td></tr>
<tr><td>HNSW_SQ</td><td>Moins de bits par dimension</td><td>Réduire la mémoire des vecteurs et comparer la perte de rappel à différentes largeurs de bits.</td></tr>
<tr><td>HNSW_PQ</td><td>Indices de dictionnaire pour des groupes de dimensions</td><td>Évaluer une compression plus forte avec une longueur de code configurable.</td></tr>
<tr><td>HNSW_PRQ</td><td>Approximation PQ plus codes résiduels</td><td>Évaluer des étapes d'encodage supplémentaires lorsqu'une approximation PQ perd trop d'informations.</td></tr>
</tbody>
</table>
<p>Ce sont des points de départ pour l'évaluation. Pour chaque type d'index quantifié, les paramètres d'encodage et les réglages d'affinement optionnels peuvent modifier considérablement le résultat.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figure 1. Les variantes d'index HNSW de Milvus partagent le même cadre de recherche par graphe tout en utilisant différentes représentations vectorielles. L'affinement optionnel s'applique aux variantes quantifiées ; leurs connexions de graphe ne doivent pas nécessairement correspondre à celles de HNSW FP32.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">HNSW conserve la représentation vectorielle complète</h3><p>Notre configuration HNSW standard utilise des vecteurs FP32, sans quantification vectorielle. Elle fournit une référence pour mesurer ce que change la compression : la différence de rappel, les performances de requête, l'utilisation de la mémoire et le temps de construction.</p>
<p>Les vecteurs en pleine précision ne rendent pas la recherche HNSW exacte. La traversée du graphe détermine toujours quels candidats sont trouvés. Établir une référence FP32 inclut donc le réglage de la recherche par graphe, plutôt que de supposer qu'un index non quantifié retournera tous les vrais plus proches voisins.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">HNSW_SQ réduit la précision dimension par dimension</h3><p><strong>La quantification scalaire (SQ)</strong> représente chaque dimension avec moins de bits. SQ8 et SQ6 utilisent respectivement 8 et 6 bits par dimension, avec des plages estimées séparément pour chaque dimension. Elles conservent la structure dimensionnelle du vecteur tout en réduisant la précision des valeurs individuelles.</p>
<p>SQ4U, disponible dans Milvus 2.6.8 et versions ultérieures, utilise des valeurs non signées sur 4 bits avec une plage globale partagée. Cette plage partagée la rend mieux adaptée aux vecteurs normalisés ou aux ensembles de données dont les distributions de valeurs sont similaires entre les dimensions. Une représentation plus petite peut économiser de l'espace, mais son effet sur le rappel et le débit doit être mesuré ; réduire la largeur de bits ne garantit pas une amélioration utile des performances.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">HNSW_PQ compresse des groupes de dimensions</h3><p><strong>La quantification produit (PQ)</strong> divise un vecteur en m sous-vecteurs et représente chacun par un index dans un dictionnaire appris. Le paramètre nbits détermine le nombre de bits utilisés pour chaque index de dictionnaire. Ensemble, m et nbits contrôlent la longueur du code et le budget d'approximation.</p>
<p>Pour nos vecteurs à 768 dimensions, m=96 donne huit dimensions par sous-vecteur. Avec nbits=8, chaque index de dictionnaire occupe un octet, ce qui produit un code de 96 octets par vecteur. C'est beaucoup plus petit que la représentation SQ8 de 768 octets dans le même test, mais cela représente aussi un budget de compression différent. Comparer les deux nécessite de considérer le rappel obtenu, et non seulement la taille de l'index.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">HNSW_PRQ encode également l'erreur d'approximation restante</h3><p><strong>La quantification résiduelle produit (PRQ)</strong> utilise des étapes supplémentaires pour encoder l'erreur laissée par les approximations précédentes. Après une première approximation PQ, une autre étape encode son résidu. Plus d'étapes conservent des informations supplémentaires et ajoutent du travail d'encodage, d'apprentissage et de recherche.</p>
<p>Notre configuration PRQ utilisait m=96, nbits=8 et nrq=2, soit deux étapes de quantification et un code de 192 octets par vecteur. Sa comparaison avec la configuration PQ de 96 octets mesure donc l'effet de l'encodage résiduel et d'un budget de code plus important. Il ne s'agit pas d'une comparaison au même taux de compression.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figure 2. SQ quantifie les dimensions individuelles, PQ encode des groupes de dimensions et PRQ ajoute des étapes pour encoder l'erreur résiduelle. Les longueurs de code théoriques excluent le graphe, le dictionnaire, les métadonnées et le surcoût de l'affinement.</p>
<p>Les représentations utilisées dans cette évaluation avaient les tailles de charge utile théoriques suivantes :</p>
<table>
<thead>
<tr><th><strong>Index</strong></th><th><strong>Représentation testée</strong></th><th><strong>Octets par vecteur</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3,072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Pour PQ, la longueur du code est de m × nbits / 8 octets ; PRQ multiplie ce budget par nrq. Ces tailles de charge utile excluent le graphe HNSW, les dictionnaires, les métadonnées et les données d'affinement optionnelles. Les fichiers d'index réels et la mémoire d'exécution sont plus importants.</p>
<p>La représentation vectorielle peut également affecter le graphe lui-même. L'erreur de quantification peut modifier la sélection des voisins pendant la construction et l'ordre des candidats pendant la recherche ; utiliser les mêmes paramètres de graphe ne garantit donc pas des connexions identiques entre les types d'index.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Où l'affinement s'inscrit dans le choix<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La quantification affecte les distances utilisées pour trouver et classer les candidats. <strong>L'affinement</strong> donne à un index quantifié une autre représentation pour l'étape de classement final : l'index de base récupère les candidats, Milvus recalcule leurs distances à l'aide de refine_type, et la recherche renvoie les meilleurs résultats TopK après réordonnancement.</p>
<p>La distinction est importante lors du choix d'un index. Un encodage de base peut être suffisamment petit pour votre budget mémoire, mais la représentation conservée pour l'affinement peut rendre la configuration complète beaucoup plus grande.</p>
<table>
<thead>
<tr><th><strong>Paramètre</strong></th><th><strong>Défini pendant</strong></th><th><strong>Objectif</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Construction de l'index</td><td>Activer l'affinement et conserver les données d'affinement.</td></tr>
<tr><td>refine_type</td><td>Construction de l'index</td><td>Choisir la représentation utilisée pour le réordonnancement.</td></tr>
<tr><td>ef</td><td>Recherche</td><td>Contrôler l'ampleur de la recherche par graphe.</td></tr>
<tr><td>refine_k</td><td>Recherche</td><td>Demander un nombre de candidats égal à TopK multiplié par refine_k pour l'affinement.</td></tr>
</tbody>
</table>
<p>Pour HNSW_SQ, la représentation d'affinement doit être plus précise que le sq_type de base. Par exemple, SQ6 peut utiliser un affinement SQ8 ou FP32 ; SQ8 peut utiliser BF16, FP16 ou FP32. FP32 fournit un réordonnancement en pleine précision, tandis que l'affinement SQ8 introduit encore une erreur de représentation.</p>
<p>refine_k définit le nombre de candidats par rapport à TopK. Avec TopK=100 et refine_k=4, la recherche de base doit fournir jusqu'à 400 candidats, qui sont réordonnancés pour renvoyer 100 résultats. Un ensemble de candidats plus large donne à l'affinement plus d'opportunités de retrouver les vrais voisins classés en dessous du top 100 initial. Cela ajoute également des coûts de récupération, de calcul de distance et d'accès mémoire. Un voisin absent de l'ensemble des candidats reste indisponible pour le réordonnanceur.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figure 3. Flux de travail conceptuel pour la récupération HNSW quantifiée et l'affinement de plus haute précision. La recherche de base demande TopK multiplié par refine_k candidats, les réordonnance à l'aide de refine_type, et renvoie les résultats TopK.</p>
<p>ef et refine_k concernent différentes parties de ce processus. Augmenter ef élargit la recherche par graphe ; augmenter refine_k demande à l'index de base plus de candidats à réordonnancer. Leurs effets doivent être mesurés ensemble, y compris le coût de recherche de l'ensemble de candidats élargi.</p>
<p>La représentation d'affinement conservée ajoute des coûts de stockage d'index et de mémoire d'exécution. L'affinement FP32 nécessite l'accès aux vecteurs en pleine précision, bien que leur résidence en mémoire physique dépende du mappage mémoire, du cache de pages, du comportement de chargement et des schémas d'accès.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">Ce que nous avons évalué<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons utilisé le même jeu de données et les mêmes paramètres de construction de graphe pour comparer des configurations sélectionnées sur les quatre types d'index. Les tests ont examiné à la fois les index de base et le coût de récupération du rappel grâce à l'affinement.</p>
<table>
<thead>
<tr><th><strong>Élément</strong></th><th><strong>Configuration</strong></th></tr>
</thead>
<tbody>
<tr><td>Serveur et client</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone ; PyMilvus 2.6.15 ; client et serveur sur la même machine</td></tr>
<tr><td>Matériel</td><td>Machine virtuelle KVM ; Intel Xeon Gold 6226R @ 2,90 GHz ; 16 vCPU ; 64 Go de RAM ; un nœud NUMA ; prise en charge AVX2 et AVX-512</td></tr>
<tr><td>Système et stockage</td><td>Ubuntu 20.04.6 LTS ; Linux 5.15.0-139-generic ; périphérique de bloc virtuel QEMU ; ext4 ; Docker 26.1.3 ; aucune limite supplémentaire de CPU, mémoire ou cpuset</td></tr>
<tr><td>Jeu de données</td><td>VectorDBBench Cohere 1M ; 1 million de vecteurs stockés ; 1 000 vecteurs de requête ; 768 dimensions</td></tr>
<tr><td>Récupération</td><td>COSINE ; TopK=100 ; ef=128/256/512 ; refine_k=1/2/4/8 lorsque l'affinement était activé</td></tr>
<tr><td>Configurations d'index</td><td>M=16, efConstruction=200 ; SQ8, SQ6 et SQ4U ; PQ : m=96, nbits=8 ; PRQ : les mêmes paramètres plus nrq=2</td></tr>
</tbody>
</table>
<p>M contrôle la connectivité du graphe, et efConstruction contrôle l'ampleur des candidats pendant la construction. Nous les avons fixés à 16 et 200 plutôt que d'optimiser indépendamment le graphe pour chaque représentation.</p>
<p>Nous avons calculé <strong>Recall@100</strong> pour chaque requête comme la fraction des ID de vecteurs renvoyés également présents dans le top 100 de vérité terrain COSINE, puis fait la moyenne des résultats sur 1 000 requêtes. <strong>La latence sérielle</strong> provient de l'exécution séquentielle de ces requêtes. <strong>Le QPS de pointe</strong> est le débit le plus élevé observé lors des tests de charge concurrente ; son P95 correspondant provient de ce même test concurrent, séparément du P95 sériel.</p>
<p>Les configurations clés ont été testées à des niveaux de concurrence de 8, 16 et 32 et exécutées trois fois, la comparaison principale rapportant généralement la médiane du QPS et de la latence. Les balayages de paramètres ont utilisé des niveaux de concurrence de 8 et 16 et constituaient des séries de mesures distinctes. Les valeurs pour une même configuration peuvent donc différer entre la comparaison principale et les balayages.</p>
<p>Les mesures de ressources utilisent les définitions suivantes :</p>
<ul>
<li><p><strong>Mémoire</strong> : augmentation de la mémoire du conteneur avant et après le chargement de la collection, mesurée avec docker stats --no-stream. Elle inclut des effets tels que le comportement d'allocation, les métadonnées de segment, le cache de pages et le mappage mémoire ; il ne s'agit pas strictement du RSS du processus Milvus.</p></li>
<li><p><strong>Artefacts d'index</strong> : estimation des fichiers d'index supplémentaires produits pendant la construction, hors reste de l'utilisation disque de l'instance.</p></li>
<li><p><strong>Temps de construction</strong> : de create_index jusqu'à la fin de la construction, hors ingestion des données.</p></li>
</ul>
<p>Le client et Milvus partageaient une seule VM et étaient en concurrence pour les ressources CPU. Les résultats excluent la latence réseau entre hôtes. Ces mesures comparent des configurations dans cet environnement et ne doivent pas être utilisées directement pour dimensionner un autre déploiement.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">Ce que montre la comparaison des index<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La comparaison principale utilisait un ef configuré de 256. Les configurations raffinées utilisaient FP32 et refine_k=4. Correspondre à l'ef configuré ne rend pas le travail de requête équivalent : le raffinement demande à la recherche de base un ensemble de candidats plus large, puis recalcule les distances.</p>
<p>Dans les tableaux, <strong>+ FP32</strong> ou <strong>+ SQ8</strong> identifie la précision du raffinement. Un nom d'index quantifié seul signifie que le raffinement est désactivé.</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pointe</strong></th><th><strong>Concurrence</strong></th><th><strong>P95 sériel</strong><br><strong>(ms)</strong></th><th><strong>P95 au pic</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9807</td><td>614.8</td><td>32</td><td>8.3</td><td>96.7</td></tr>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>16</td><td>7.4</td><td>76.8</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9881</td><td>653.6</td><td>32</td><td>9.3</td><td>89.7</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>16</td><td>4.9</td><td>26.1</td></tr>
<tr><td>PQ</td><td>0.6083</td><td>1,001.4</td><td>16</td><td>6.1</td><td>26.5</td></tr>
<tr><td>PQ + FP32</td><td>0.9667</td><td>748.2</td><td>32</td><td>8.4</td><td>80.5</td></tr>
<tr><td>PRQ</td><td>0.7869</td><td>570.4</td><td>16</td><td>11.7</td><td>39.7</td></tr>
<tr><td>PRQ + FP32</td><td>0.9869</td><td>420.4</td><td>32</td><td>16.2</td><td>109.5</td></tr>
</tbody>
</table>
<p>Tableau 1. Recall et performance des requêtes avec ef configuré à 256. Chaque valeur de QPS de pointe a sa propre concurrence et la latence P95 correspondante.</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Mémoire</strong><br><strong>(MB)</strong></th><th><strong>Artefacts d'index</strong><br><strong>(MB)</strong></th><th><strong>Temps de construction</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3,217</td><td>3,071</td><td>284.7</td></tr>
<tr><td>SQ8</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ8 + FP32</td><td>3,975</td><td>3,804</td><td>193.7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170.7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363.3</td></tr>
<tr><td>PQ + FP32</td><td>3,422</td><td>3,166</td><td>393.9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5,378.4</td></tr>
<tr><td>PRQ + FP32</td><td>3,508</td><td>3,266</td><td>5,337.1</td></tr>
</tbody>
</table>
<p>Tableau 2. Mesures des ressources pour les mêmes configurations. La mémoire et les artefacts d'index sont des augmentations mesurées comme défini ci-dessus.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 était une excellente première option de compression</h3><p>SQ8 sans raffinement a maintenu un recall proche de la référence FP32 : 0.9761 contre 0.9807, soit une différence de <strong>0.46 point de pourcentage</strong>. Son débit de pointe était de 793.1 QPS contre 614.8 QPS, soit environ 1.29 fois plus élevé, même si les pics se sont produits à des niveaux de concurrence différents.</p>
<p>L'augmentation de mémoire après chargement est passée de 3,217 MB à 1,006 MB, soit <strong>31.3 % de la référence FP32</strong>, ou une réduction d'environ 68.7 %. Les artefacts d'index sont passés de 3,071 MB à 874 MB, et le temps de construction de 284.7 secondes à 161.5 secondes. Pour une charge de travail qui peut accepter la différence de recall, SQ8 est une première configuration utile à évaluer.</p>
<p>Des largeurs de bits SQ plus faibles ont encore déplacé l'équilibre :</p>
<table>
<thead>
<tr><th><strong>Type SQ</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pointe</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Mémoire</strong><br><strong>(MB)</strong></th><th><strong>Artefacts</strong><br><strong>(MB)</strong></th><th><strong>Construction</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0.9761</td><td>793.1</td><td>7.4 / 12.7</td><td>1,006</td><td>874</td><td>161.5</td></tr>
<tr><td>SQ6</td><td>0.9563</td><td>794.9</td><td>7.9 / 15.6</td><td>828</td><td>691</td><td>182.1</td></tr>
<tr><td>SQ4U</td><td>0.8861</td><td>1,042.9</td><td>4.9 / 6.1</td><td>608</td><td>508</td><td>170.7</td></tr>
</tbody>
</table>
<p>Tableau 3. Configurations SQ sans raffinement à ef=256. La latence est sérielle ; la mémoire et la taille des artefacts sont en MB.</p>
<p>SQ6 a économisé encore 178 MB de mémoire par rapport à SQ8, tandis que le recall a baissé d'environ 2.0 points de pourcentage et que le débit de pointe est resté presque inchangé. SQ4U a offert un débit plus élevé et une utilisation mémoire plus faible, avec un recall de 0.8861. Les configurations à bits plus faibles offrent une compression supplémentaire, mais elles nécessitent une exigence de qualité qui justifie cette perte ou un moyen de la récupérer.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ et PRQ ont fait des compromis différents pour des codes plus petits</h3><p>Sans raffinement, la configuration PQ testée présentait la plus faible augmentation de mémoire, 446 MB, avec un Recall@100 de 0.6083. Le budget de code plus important de PRQ a amélioré le recall à 0.7869 et utilisé 516 MB. Les deux étaient nettement plus petits que SQ8 dans cette configuration, avec un recall bien inférieur au TopK testé.</p>
<p>Le coût de construction les a encore davantage séparés. PQ a mis 363.3 secondes à se construire ; PRQ a mis 5,378.4 secondes, soit environ 89.6 minutes. Les étapes supplémentaires de PRQ ont récupéré une partie de l'information, mais ont été coûteuses à construire dans ce test. Ce coût importe lorsqu'un index doit être reconstruit fréquemment ou doit tenir dans une courte fenêtre de déploiement.</p>
<p>Les résultats décrivent ces budgets de code particuliers. Ils n'établissent pas un plafond fixe de recall pour PQ ni un temps de construction intrinsèque pour PRQ. Modifier m, nbits ou nrq peut changer la comparaison.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">Le raffinement FP32 a modifié la comparaison des ressources</h3><p>Avec refine_k=4, SQ8 avec raffinement FP32 a atteint un Recall@100 de 0.9881, mais son augmentation de mémoire est montée à 3,975 MB, au-dessus de la référence FP32 HNSW de 3,217 MB. PQ a atteint 0.9667 avec 3,422 MB, et PRQ a atteint 0.9869 avec 3,508 MB.</p>
<p>PRQ a également conservé son long temps de construction et une latence de requête plus élevée. Avec le raffinement, il a fourni un QPS de pointe de 420.4 et un P95 de 109.5 ms à ce point de fonctionnement. Le raffinement a permis un recall plus élevé, mais comparer uniquement les codes de base sous-estimerait considérablement le coût de la configuration résultante.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Quels ajustements ont rétabli le recall<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La comparaison de base identifie les compromis pour un ensemble de paramètres de recherche. Les balayages suivants testent ce qu'il faut modifier lorsqu'une configuration n'atteint pas le recall requis.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">Élargir la recherche dans le graphe a davantage aidé SQ8 que l'encodage PQ testé</h3><table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0.9599</td><td>0.9812</td><td>0.9903</td></tr>
<tr><td>SQ8</td><td>0.9567</td><td>0.9762</td><td>0.9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0.9874</td><td>0.9874</td><td>0.9903</td></tr>
<tr><td>SQ4U</td><td>0.8755</td><td>0.8861</td><td>0.8911</td></tr>
<tr><td>PQ</td><td>0.6068</td><td>0.6083</td><td>0.6088</td></tr>
<tr><td>PQ + FP32</td><td>0.9668</td><td>0.9668</td><td>0.9697</td></tr>
<tr><td>PRQ</td><td>0.7816</td><td>0.7869</td><td>0.7896</td></tr>
<tr><td>PRQ + FP32</td><td>0.9873</td><td>0.9873</td><td>0.9899</td></tr>
</tbody>
</table>
<p>Tableau 4. Recall@100 à mesure que l'ef configuré augmente. Les configurations raffinées utilisent FP32 et refine_k=4.</p>
<p>Les configurations raffinées ont demandé 400 candidats pour le reclassement à chaque point de ce balayage. La valeur ef configurée seule ne décrit pas le coût complet de récupération et de reclassement.</p>
<p>FP32 HNSW et SQ8 sans raffinement ont continué à gagner du recall lorsque ef augmentait. <strong>SQ8 a atteint 0.9844 à ef=512 sans raffinement</strong>, ce qui fait d'une recherche élargie une option pour dépasser un recall de 0.98 dans cette charge de travail.</p>
<p>La configuration PQ testée ne s'est améliorée que de 0.6068 à 0.6088, tandis que PRQ est passé de 0.7816 à 0.7896. Pour ces configurations non raffinées, une recherche élargie sur cette plage n'a produit qu'un faible gain de recall. Ce palier est une raison d'évaluer un autre budget d'encodage ou un raffinement. Il n'isole pas une cause unique pour toute la perte de recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figure 4. QPS de pointe en fonction de l'ef configuré, issu du balayage de paramètres séparé. Les configurations raffinées utilisent FP32 et refine_k=4.</p>
<p>Une recherche élargie a généralement réduit le débit. Une augmentation de ef est utile lorsque le gain de recall obtenu justifie son coût en latence et en débit.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Davantage de candidats de raffinement ont amélioré le recall et réduit le débit</h3><p>Avec le raffinement FP32 activé et ef configuré à 256, l'augmentation de refine_k a produit ces résultats de recall :</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9807</td><td>0.9807</td><td>0.9881</td><td>0.9940</td></tr>
<tr><td>PQ + FP32</td><td>0.8629</td><td>0.9322</td><td>0.9667</td><td>0.9848</td></tr>
<tr><td>PRQ + FP32</td><td>0.9704</td><td>0.9779</td><td>0.9869</td><td>0.9931</td></tr>
</tbody>
</table>
<p>Tableau 5. Recall@100 pour différentes valeurs de refine_k avec raffinement FP32.</p>
<p>PQ a montré le plus grand gain, passant de 0.8629 à refine_k=1 à 0.9848 à 8. Transmettre davantage de candidats au raffinement FP32 a nettement amélioré le résultat final pour cet encodage.</p>
<p>PRQ s'est amélioré de 0.9704 à 0.9931, tandis que le QPS de pointe est tombé de 560.1 à 270.9 et que le P95 sériel est passé de 12.3 ms à 24.5 ms. SQ8 a enregistré 0.9807 à refine_k=1 et 2, puis a atteint 0.9940 à 8 ; le QPS de pointe est tombé de 768.6 à 443.0 au cours du balayage.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figure 5. QPS de pointe en fonction de refine_k à ef configuré 256, issu du balayage de paramètres séparé. Les trois configurations utilisent le raffinement FP32.</p>
<p>Le raffinement FP32 a également réduit l'écart de recall entre les largeurs de bits SQ. À refine_k=4 et 8, respectivement, le Recall@100 était :</p>
<ul>
<li><p><strong>SQ4U :</strong> 0.9830 et 0.9899.</p></li>
<li><p><strong>SQ6 :</strong> 0.9875 et 0.9936.</p></li>
<li><p><strong>SQ8 :</strong> 0.9881 et 0.9940.</p></li>
</ul>
<p>Ces configurations ont approché un recall similaire, mais conserver les données FP32 restait coûteux. L'augmentation de mémoire de SQ4U est passée de 608 MB sans raffinement à 3,564 MB avec raffinement FP32. Une précision plus faible dans l'index de base n'a pas préservé le même avantage mémoire une fois les données de raffinement en pleine précision incluses.</p>
<p>Le balayage des paramètres SQ a également montré que les encodages de base à bits plus faibles pouvaient conserver un avantage de débit avec le raffinement FP32. À ef configuré à 256 et refine_k=8, les configurations mesurées étaient :</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pointe</strong></th><th><strong>Mémoire (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0.9940</td><td>443.0</td><td>3,975</td></tr>
<tr><td>SQ6 + FP32</td><td>0.9936</td><td>460.9</td><td>3,764</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9899</td><td>613.5</td><td>3,564</td></tr>
</tbody>
</table>
<p>Tableau 6. Configurations SQ avec raffinement FP32 à ef configuré 256 et refine_k=8. Les valeurs QPS proviennent du balayage des paramètres SQ ; la mémoire est l'augmentation du conteneur après chargement.</p>
<p>SQ4U a conservé un avantage de débit, mais son recall de 0.9899 n'atteignait pas un minimum strict de 0.99. Ce sont des points de recall proches, et non une comparaison à recall égal. Les SQ à bits plus faibles restent intéressants à évaluer lorsque le débit compte, même si le raffinement FP32 absorbe une grande partie des économies de mémoire.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">La précision du raffinement offrait une autre façon de contrôler les coûts</h3><p>FP32 est un choix de représentation du raffinement. À ef=256 et refine_k=4, nous avons également testé le raffinement SQ8 pour SQ6 et SQ4U :</p>
<table>
<thead>
<tr><th><strong>Base + raffinement</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pointe</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Mémoire</strong><br><strong>(MB)</strong></th><th><strong>Artefacts</strong><br><strong>(MB)</strong></th><th><strong>Construction</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0.9875</td><td>656.2</td><td>9.1</td><td>3,764</td><td>3,621</td><td>216.2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0.9818</td><td>661.9</td><td>9.6</td><td>1,555</td><td>1,423</td><td>192.5</td></tr>
<tr><td>SQ4U + FP32</td><td>0.9830</td><td>810.3</td><td>7.5</td><td>3,564</td><td>3,438</td><td>204.3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0.9779</td><td>839.2</td><td>7.3</td><td>1,381</td><td>1,240</td><td>176.3</td></tr>
</tbody>
</table>
<p>Tableau 7. Comparaison de la précision du raffinement. Le P95 est la latence sérielle ; la mémoire et la taille des artefacts sont en MB.</p>
<p>Pour SQ6, passer le raffinement de FP32 à SQ8 a réduit l'augmentation de mémoire de 3,764 MB à <strong>1,555 MB</strong>, tandis que le recall est passé de 0.9875 à <strong>0.9818</strong>, soit une différence de 0.57 point de pourcentage. Le QPS de pointe était similaire dans ces mesures. Cette configuration a atteint un seuil de recall de 0.98 tout en conservant une part bien plus importante des économies de mémoire.</p>
<p>SQ4U avec raffinement SQ8 a utilisé 1,381 MB et atteint un recall de 0.9779. Cela peut être utile lorsque ce recall est suffisant, mais cela n'a pas atteint un seuil strict de 0.98 avec ces réglages. Sélectionnez la précision du raffinement et le nombre de candidats ensemble ; la représentation à plus haute précision peut dépasser ce dont l'application a besoin et ce qu'elle peut se permettre.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">Ce que ces expériences n'établissent pas</h3><p>Le benchmark couvre les vecteurs 768 dimensions de Cohere 1M, COSINE et TopK=100. Nous n'avons pas balayé M, efConstruction, m, nbits ou nrq, ni testé les encodages BF16 et FP16. La VM exposait un périphérique de bloc virtuel QEMU, de sorte que le type de stockage physique et la contention d'E/S au niveau de l'hôte n'étaient pas observables.</p><p>Les expériences ont également exclu les filtres scalaires, la recherche hybride, les insertions et suppressions en continu, la compaction, les déploiements en cluster et la contention multi-tenant. Différentes distributions vectorielles, dimensions, métriques, valeurs TopK et types de matériel peuvent modifier les résultats. Les mesures réduisent le champ des configurations à tester ; elles ne déterminent pas un meilleur index universel.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Choisir un index adapté à votre charge de travail<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La première décision concerne la qualité minimale acceptable des résultats pour la valeur TopK réellement utilisée par votre application. Ensuite, comparez les configurations complètes en fonction du débit, de la latence sous concurrence, de la mémoire, du stockage de l’index et des fenêtres de construction requises.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Pour une référence en pleine précision, commencez par HNSW</h3><p>Utilisez HNSW FP32 pour établir le rappel et la latence avant la quantification, en faisant varier ef avec M et efConstruction fixes. Vous disposez ainsi d’une référence pour déterminer si une configuration quantifiée permet d’économiser suffisamment de ressources pour justifier la perte de rappel ou le travail de raffinement supplémentaire.</p>
<p>Si la mémoire le permet et que les exigences de rappel sont strictes, conservez cette référence dans la comparaison finale. Une configuration quantifiée avec raffinement qui dépasse un point de rappel FP32 peut effectuer davantage de travail de récupération et de reclassement des candidats ; comparez également les performances de service qui en résultent.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Pour équilibrer rappel et utilisation des ressources, évaluez d’abord SQ8</h3><p>SQ8 sans raffinement est un premier candidat de compression utile sur la base de ce benchmark. S’il atteint le rappel requis, les économies de mémoire et de temps de construction qu’il apporte rendent la configuration simple à adopter. Si le rappel est insuffisant, comparez une recherche plus large avec raffinement avant de choisir un encodage plus complexe.</p>
<p>Les configurations mesurées suivantes se situent autour de 0.98 pour Recall@100 avec ef=256. Elles couvrent différents niveaux de rappel et différentes séries de mesures ; il s’agit donc d’une comparaison autour d’un objectif, et non d’un benchmark à rappel égal.</p>
<table>
<thead>
<tr><th><strong>Configuration</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pointe</strong></th><th><strong>Mémoire</strong><br><strong>(Mo)</strong></th><th><strong>Artefacts</strong><br><strong>(Mo)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0.9807</td><td>614.8</td><td>3,217</td><td>3,071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0.9761</td><td>793.1</td><td>1,006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0.9807</td><td>768.6</td><td>3,975</td><td>3,804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0.9818</td><td>661.9</td><td>1,555</td><td>1,423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0.9848</td><td>553.3</td><td>3,422</td><td>3,166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0.9779</td><td>533.1</td><td>3,508</td><td>3,266</td></tr>
</tbody>
</table>
<p>Tableau 8. Configurations mesurées autour de 0.98 pour Recall@100 avec ef=256. La mémoire et les tailles des artefacts sont indiquées en Mo ; les valeurs de QPS proviennent des séries de mesures correspondantes.</p>
<p>Si <strong>0.9761 est suffisant</strong>, SQ8 sans raffinement a permis des économies substantielles et un débit de pointe supérieur à celui de la référence FP32. Pour un <strong>minimum strict de 0.98</strong>, cette ligne et PRQ avec refine_k=2 ne répondent pas à cette exigence. SQ6 avec raffinement SQ8 est un autre candidat : il a atteint 0.9818 en utilisant nettement moins de mémoire que les configurations qui conservent des données de raffinement FP32.</p>
<p>Incluez également <strong>SQ8 sans raffinement avec ef=512</strong>, qui a atteint 0.9844 lors du balayage précédent. La valeur ef=256 fixée dans le tableau n’implique pas qu’un raffinement soit nécessaire pour dépasser 0.98. Comparez une recherche plus large et le raffinement en fonction du rappel requis et de la latence sous concurrence.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Pour des limites de mémoire plus strictes, testez le coût d’une compression plus poussée</h3><p>SQ6, SQ4U, PQ et PRQ offrent d’autres options pour réduire la représentation de base. Choisissez les candidats en fonction du rappel que vous pouvez accepter, puis mesurez si une recherche plus large ou un raffinement est nécessaire. Incluez les données de raffinement conservées dans le budget de mémoire et de stockage.</p>
<p>Pour une étape de récupération qui alimente un reranker en aval, testez la couverture des candidats pour la taille de liste courte réellement transmise à ce modèle et évaluez le pipeline complet. Ces résultats Recall@100 ne permettent pas de déterminer l’efficacité d’une liste courte beaucoup plus grande. Un modèle en aval peut réordonner les candidats récupérés, mais il ne peut pas récupérer un élément pertinent omis par la récupération.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Pour des reconstructions fréquentes, incluez le coût de construction dans la décision</h3><p>Si les reconstructions d’index sont fréquentes, le coût hors ligne d’une configuration peut l’exclure, même lorsque les performances de requête sont acceptables. La construction PRQ testée a pris environ 89.6 minutes sans raffinement, contre quelques secondes à quelques minutes pour les configurations SQ et PQ dans cet environnement. Incluez SQ et d’autres budgets PQ dans la comparaison et vérifiez que toute configuration PRQ s’inscrit dans la fenêtre de construction réelle.</p>
<p>Une fois que vous avez une liste courte, ajustez ef, refine_type et refine_k en fonction du rappel requis. Pour PQ et PRQ, testez également les paramètres d’encodage plutôt que de considérer les valeurs de ce benchmark comme des valeurs par défaut. Enregistrez le QPS avec sa concurrence et les P95/P99 correspondants, puis vérifiez la mémoire, les artefacts d’index et le temps de construction dans l’environnement cible.</p>
<p>Les variantes HNSW vous offrent différentes façons d’équilibrer la précision vectorielle et le coût de recherche. Sélectionnez la configuration dont le chemin de récupération complet répond aux exigences de qualité et de ressources de la charge de travail, en utilisant ces résultats pour choisir les expériences à lancer en premier.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Code des expériences et documentation de référence</h3><ul>
<li><p>Scripts des expériences et résultats : <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
