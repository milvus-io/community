---
id: milvus-import-v3.md
title: >-
  Milvus Import V3 : Des importations en masse plus rapides, moins de requêtes
  d'E/S
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 a réduit le temps d'importation de 79 % lors de notre test à
  64 partitions. Découvrez comment cela fonctionne et comment effectuer la mise
  à niveau.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>Pourquoi Milvus met-il plus de temps à importer les mêmes fichiers Parquet lorsque vous ajoutez des partitions ?</p>
<p>Si vous utilisez <code translate="no">tenant_id</code> comme <a href="https://milvus.io/docs/use-partition-key.md">clé de partition</a>, vous avez peut-être observé ce phénomène. Vous vérifiez la tâche et le nombre de lignes importées correspond au total. Quelques minutes plus tard, le statut indique toujours <code translate="no">Importing</code>. Avec suffisamment de fichiers et de partitions, la tâche peut même échouer.</p>
<p>Nous avons commencé à rencontrer ces problèmes lorsque les imports sont passés de quelques gigaoctets à des centaines de gigaoctets. À ce moment-là, de nombreuses équipes utilisaient des dizaines, voire des centaines de partitions dans une seule <a href="https://milvus.io/docs/multi_tenancy.md">collection multi-locataires</a>. Avec Import V3, nous avons repensé le pipeline d'import en masse pour résoudre ces problèmes. À partir de Milvus 3.0.7, Import V3 s'active par défaut dès que votre cluster répond aux exigences de version. Voici ce qui change :</p>
<ul>
<li><p><strong>Des imports en masse plus rapides.</strong> Import V3 consacre moins de temps à la lecture des fichiers sources et réduit l'attente après l'écriture de la dernière ligne. Dans notre test avec deux shards et 64 partitions, le temps d'import a été réduit de 79 %, passant d'environ 84 minutes à 18 minutes. Même avec une seule partition, le même import a pris 23 % de temps en moins.</p></li>
<li><p><strong>Moins de petits segments et de requêtes de stockage.</strong> Nous écrivons les données par lots plus importants, ce qui produit moins de petits segments et envoie moins de requêtes au stockage d'objets. Si votre fournisseur de stockage facture à la requête, cela peut également réduire votre facture.</p></li>
<li><p><strong>Une meilleure prise en charge des imports volumineux multi-partitions.</strong> Dans nos tests, Import V3 a mené à bien des tâches qui échouaient auparavant avec un nombre de partitions plus élevé, en utilisant les mêmes fichiers d'entrée et ressources du cluster.</p></li>
</ul>
<p>Vous pouvez continuer à utiliser les mêmes fichiers et appels API. Import V3 fait partie de Milvus open source, et son <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">document de conception</a> sur GitHub couvre chaque étape en détail.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">Ce qui a changé entre Import V2 et Import V3<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous appelons le pipeline d'import en masse de Milvus 2.x <em>Import V2</em>. Il fonctionnait bien lorsque les imports étaient petits et que les collections avaient peu de partitions. À mesure que les deux ont augmenté, nous avons dû repenser la façon dont nous organisions et écrivions les données.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Domaine</th><th>Import V2</th><th>Import V3</th><th>Ce que cela signifie pour vous</th></tr>
</thead>
<tbody>
<tr><td>Planification des segments</td><td>Chaque tâche écrit ses propres segments</td><td>Les segments sont planifiés à l'échelle de toutes les tâches</td><td>Moins de petits segments</td></tr>
<tr><td>Stockage d'objets</td><td>Écritures petites et fréquentes</td><td>Écritures groupées plus volumineuses</td><td>Moins de requêtes de stockage</td></tr>
<tr><td>Tri</td><td>Trier et réécrire les segments après l'import</td><td>Fusionner des fragments pré-triés</td><td>Moins d'attente après l'écriture de la dernière ligne</td></tr>
<tr><td>Lectures de fichiers Parquet</td><td>Deux lectures complètes</td><td>Une vérification du footer et une lecture complète</td><td>Un passage de moins sur les données sources</td></tr>
<tr><td>Métadonnées</td><td>Statistiques pour chaque fichier et bucket</td><td>Comptages de lignes par fichier, plages d'ID et affectations de fragments</td><td>Les imports volumineux évitent la limite de taille des métadonnées</td></tr>
<tr><td>Ressources DataNode</td><td>Utilisation mémoire plus faible</td><td>Utilisation mémoire plus élevée et fichiers temporaires sur le disque</td><td>Prévoyez de la mémoire et de l'espace disque local supplémentaires</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 lit chaque fichier Parquet deux fois et réécrit chaque segment. Import V3 lit chaque fichier une fois, regroupe et trie les lignes pendant Reshard, puis fusionne les fragments triés en segments</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Plusieurs tâches peuvent désormais contribuer à un même segment</h3><p>Dans V3, nous séparons la lecture des fichiers sources de la décision des lignes à placer dans chaque segment. Cela rend le temps d'import moins sensible au nombre de partitions.</p>
<p><strong>Alors, pourquoi fallait-il plus de temps dans V2 pour importer les mêmes fichiers dans une collection avec plus de partitions ?</strong> Dans V2, DataCoord regroupait les fichiers sources par taille et assignait chaque groupe à une tâche d'import distincte. Chaque tâche lisait ses fichiers et écrivait ses propres segments.</p>
<p>Ce qui est délicat, c'est qu'un segment ne peut contenir que des lignes appartenant au même shard et à la même partition. Nous appelons cette combinaison un <em>bucket</em>. Les lignes d'un même bucket peuvent être réparties sur des centaines de fichiers sources.</p>
<p>Imaginons que trois tâches d'import contiennent chacune des données pour les mêmes quatre buckets. Même si un segment par bucket suffirait, V2 écrit au moins 12 segments.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Trois tâches écrivent chacune un segment distinct pour chacun des quatre buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Trois tâches écrivent chacune un segment distinct pour chacun des quatre buckets</span>
  </span>
</p>
<p>Avec plus de partitions, chaque tâche a plus de buckets vers lesquels écrire. Son tampon d’écriture se divise entre ces buckets, laissant moins d’espace pour chacun. En conséquence, la tâche vide des lots plus petits plus fréquemment. La même quantité de données peut se retrouver dans bien plus de segments et nécessiter bien plus de requêtes d’écriture.</p>
<p>Des tampons plus grands ou moins de tâches ne résoudraient pas ce problème. Le problème venait du minutage : V2 n’attribuait les lignes aux buckets que pendant que chaque tâche écrivait, après que les fichiers sources avaient déjà été répartis entre des tâches qui ne voyaient jamais les lignes des autres.</p>
<p>Dans V3, les tâches lisent toujours leurs fichiers en parallèle. Mais au lieu d’écrire directement dans des segments, elles produisent des fichiers intermédiaires appelés <em>fragments</em>.</p>
<p>Pendant la phase <strong>Reshard</strong>, chaque DataNode regroupe les lignes par bucket tout en lisant les fichiers sources. Lorsqu’un tampon de bucket est plein, le DataNode trie les lignes par clé primaire, les encode, et téléverse le fragment en arrière-plan tout en continuant la lecture.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Les lignes de trois fichiers sont regroupées par bucket et triées par clé primaire" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Les lignes de trois fichiers sont regroupées par bucket et triées par clé primaire</span>
  </span>
</p>
<p>Si vous avez utilisé MapReduce, vous reconnaîtrez ici le shuffle et le tri, avec le bucket comme clé de regroupement.</p>
<p>Après le dernier téléversement, chaque tâche écrit un <em>manifeste</em> listant le bucket, le nombre de lignes et la taille de chaque fragment. Ce n’est qu’ensuite que DataCoord marque la tâche comme terminée.</p>
<p>Pendant la phase <strong>Planning</strong>, DataCoord collecte les manifestes de toutes les tâches, regroupe les fragments par bucket et additionne leurs tailles pour déterminer les limites des segments.</p>
<p>Par exemple, <strong>huit fragments de 128 Mo provenant du même bucket peuvent remplir un segment de 1 Go</strong>, même s’ils ont été produits par trois tâches différentes.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Trois tâches produisent 11 fragments pour le bucket B. Huit vont dans le premier segment et trois dans le suivant" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Trois tâches produisent 11 fragments pour le bucket B. Huit vont dans le premier segment et trois dans le suivant</span>
  </span>
</p>
<p>DataCoord attribue un identifiant unique à chaque segment planifié. Il ne divise jamais un fragment ni ne le partage entre segments. Un fragment plus grand que la cible reçoit son propre segment.</p>
<p>Ainsi, la quantité de données dans chaque bucket détermine la taille des segments, quel que soit le nombre de tâches qui lisent les fichiers sources.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Pas de tri et de réécriture séparés</h3><p>Ces fragments ont un autre avantage. Ils sont déjà triés par clé primaire, l’ordre dont Milvus a besoin pour l’indexation et la recherche.</p>
<p>Cela nous ramène à une autre question posée au début. <strong>Pourquoi un travail d’importation affiche-t-il toujours <code translate="no">Importing</code> alors que le nombre de lignes importées correspond au total ?</strong></p>
<p>Dans V2, nous écrivions des segments non triés. Une fois la dernière ligne écrite, nous devions encore relire chaque segment, le trier par clé primaire et le réécrire dans le stockage objet. Nous appelons cette étape <em>SortCompaction</em>.</p>
<p>Le tri lui-même ne prenait que quelques secondes dans nos tests. La majeure partie du temps était consacrée au déplacement des données. Et plus nous produisions de petits segments, plus nous devions répéter ce processus.</p>
<p>Dans V3, chaque tâche <strong>Import</strong> reçoit une liste de fragments triés et les fusionne en un seul segment à l’aide d’une <em>fusion à k voies</em>.</p>
<p>Nous comparons la ligne suivante de chaque fragment et écrivons celle qui a la plus petite clé primaire. Cela nous permet de produire un segment trié sans charger tout le segment en mémoire.</p>
<p>Par défaut, nous fusionnons jusqu’à 128 fragments à la fois. Pour les groupes plus volumineux, nous fusionnons par étapes et conservons les résultats intermédiaires sur le disque local. Nous lisons chaque fragment depuis le stockage objet une seule fois et supprimons les fichiers temporaires une fois que nous avons terminé.</p>
<p>Nous réutilisons également le module d’écriture de segments standard pour attribuer des horodatages, collecter des statistiques sur les clés primaires, construire des filtres de Bloom, diviser les grandes valeurs <code translate="no">TEXT</code> en objets séparés et enregistrer les fréquences de termes pour BM25.</p>
<p><strong>Le tri et la réécriture séparés ont disparu.</strong> Un travail peut encore afficher <code translate="no">Importing</code> pendant qu’il attend que les index finissent de se construire.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Une lecture complète par fichier Parquet</h3><p>Planifier les segments après le Reshard nous évite également du travail au début d’une importation.</p>
<p>Dans V2, nous lisions chaque fichier source deux fois. La première passe comptait les lignes et les octets dans chaque bucket afin que DataCoord puisse planifier les segments. Nous conservions ces statistiques, jetions les lignes, puis relisions le fichier pendant l’importation.</p>
<p>Dans V3, nous obtenons la distribution réelle des données à partir des manifestes de fragments. Tout ce dont nous avons besoin pendant la phase <strong>PreImport</strong>, c’est le nombre total de lignes pour chaque fichier.</p>
<p>Pour les fichiers Parquet et NumPy, nous pouvons obtenir ce nombre à partir du pied de fichier et de l’en-tête, respectivement. Les fichiers JSON et CSV nécessitent encore une analyse complète pour compter les lignes.</p>
<p><strong>Pourquoi avons-nous encore besoin de PreImport ?</strong></p><p>Milvus attribue à chaque ligne un identifiant interne. Lorsque AutoID est activé, il génère également la clé primaire. Si une tâche échoue et qu'un autre DataNode la réessaie, les deux doivent attribuer les mêmes identifiants aux mêmes lignes.</p>
<p>Connaître le nombre de lignes nous permet de réserver une plage d'identifiants fixe pour chaque fichier avant le début du Reshard. Nous enregistrons ces plages dans le journal d'écriture anticipée (WAL) et dans les métadonnées de la tâche, afin que chaque nouvel essai utilise les mêmes identifiants.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Moins d'échecs pour les imports volumineux</h3><p>La suppression des statistiques par bucket a également résolu un autre problème que nous avons rencontré avec les imports volumineux.</p>
<p>Dans V2, DataCoord stockait ces statistiques dans etcd, le magasin de métadonnées de Milvus. La taille de la table de statistiques augmentait avec le nombre de fichiers sources multiplié par le nombre de buckets. Lors de notre test avec 128 partitions, la table a dépassé la limite de 2 Mo pour une seule requête etcd, et l'import a échoué.</p>
<p>Cela signifiait que l'ajout de partitions seul pouvait faire échouer un import, même si le jeu de données restait exactement le même.</p>
<p>V3 élimine cette table. DataCoord n'a plus besoin que de suivre le nombre de lignes et la plage d'identifiants de chaque fichier, ainsi que la correspondance entre les segments et les fragments. Cela supprime une cause d'échec lors de l'import de données sur des centaines de partitions.</p>
<p><strong>Mais que se passe-t-il si un nœud échoue pendant une fusion ?</strong></p>
<p>Un autre nœud peut réessayer la fusion en utilisant le même plan de segments. DataCoord ignore les résultats tardifs des tentatives précédentes, évitant ainsi les soumissions en double. Les erreurs d'entrée, comme un fichier qui ne correspond pas au schéma de la collection, font toujours échouer toute la tâche. Milvus ne validera pas un import partiel.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Un budget de tampon fixe à mesure que le nombre de partitions augmente</h3><p>Plus de partitions signifie également plus de buckets à mettre en mémoire tampon pendant le Reshard. Quelle quantité de mémoire cela nécessite-t-il ?</p>
<p>Notre objectif par défaut pour un fragment est de 128 Mo. Avec deux shards et 1 024 partitions, nous avons 2 048 buckets. Si nous mettions 128 Mo en mémoire tampon pour chaque bucket à la fois, <strong>une seule tâche nécessiterait 256 Go de mémoire.</strong></p>
<p>Au lieu de cela, nous accordons à chaque tâche Reshard un budget mémoire fixe pour la mise en mémoire tampon des lignes. Tant que les données tiennent et que le nœud dispose de suffisamment de mémoire libre, tout reste en mémoire.</p>
<p>Lorsque la tâche atteint son budget, elle déverse le tampon du plus grand bucket sur le disque local. Choisir le plus grand libère le plus d'espace tout en gardant les tampons plus petits en mémoire.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="Dans cet exemple, 24 buckets partagent un budget mémoire de 2 Go. Le tampon le plus grand est déversé sur le disque local en premier" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>Dans cet exemple, 24 buckets partagent un budget mémoire de 2 Go. Le tampon le plus grand est déversé sur le disque local en premier</span>
  </span>
</p>
<p>Une fois que la tâche a fini de lire ses fichiers sources, elle relit les lignes déversées, les trie avec les lignes restantes, puis écrit les fragments. Les fichiers temporaires sont supprimés après utilisation et effacés au redémarrage.</p>
<p>Le DataNode vérifie également la mémoire disponible après chaque lot et peut déverser plus tôt si la mémoire vient à manquer.</p>
<p>Pour contrôler le nombre de tâches exécutées simultanément, DataCoord et le DataNode utilisent la même estimation mémoire pour chaque tâche. Lorsque les ressources sont limitées, les nouvelles tâches attendent.</p>
<p><strong>Import V3 échange de la mémoire contre moins de requêtes d'E/S.</strong> Dans notre benchmark sur des DataNodes avec 32 Go de mémoire, V3 a atteint un pic de 26 à 30 Go par nœud, contre 11 à 26 Go pour V2. Comme le budget du tampon de chaque tâche est fixe, ce pic n'a pas augmenté lorsque nous sommes passés de 1 à 1 024 partitions. Vous aurez également besoin d'un peu d'espace disque local pour les lignes déversées.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Benchmarks d'import en masse sur 10 configurations<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons testé Import V2 et V3 sur le même jeu de données et le même cluster. Sur 10 configurations, nous n'avons fait varier que le nombre de shards et de partitions.</p>
<table>
<thead>
<tr><th>Configuration de test</th><th>Valeur</th></tr>
</thead>
<tbody>
<tr><td>Taille du jeu de données</td><td>Environ 111 Go</td></tr>
<tr><td>Nombre de lignes</td><td>Environ 38 millions</td></tr>
<tr><td>Fichiers sources</td><td>1 100 fichiers Parquet, soumis sous forme de 11 tâches d'import</td></tr>
<tr><td>Schéma</td><td>13 champs, dont un champ <code translate="no">FLOAT16_VECTOR</code> à 512 dimensions avec un index <code translate="no">FLAT</code></td></tr>
<tr><td>DataNodes</td><td>10, chacun avec 8 cœurs CPU et 32 Go de mémoire</td></tr>
<tr><td>Shards</td><td>1 ou 2</td></tr>
<tr><td>Partitions</td><td>1 à 1 024, en utilisant une clé de partition</td></tr>
<tr><td>Taille cible des segments</td><td>1 Go</td></tr>
<tr><td>Temps d'import</td><td>De bout en bout, de la soumission à <code translate="no">Completed</code>, y compris la construction de l'index</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">79 % de temps d'import en moins avec 64 partitions</h3><p>Avec deux shards et 64 partitions, Import V3 a réduit le temps d'import de 79 %, passant d'environ 84 minutes à environ 18 minutes.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partitions</th><th>Import V2</th><th>Import V3</th><th>Temps gagné</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23 %</td></tr>
<tr><td>2 × 64</td><td>5,058 s</td><td>1,069 s</td><td>79 %</td></tr>
<tr><td>2 × 128</td><td>Échec</td><td>1,075 s</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>Échec</td><td>1,036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Temps d'importation pour les 10 configurations. Les barres hachurées correspondent aux estimations pour les deux importations V2 qui ont échoué</span>
  </span>
</p>
<p>Sur les 10 configurations, Import V3 a terminé chaque importation en environ 10 à 18 minutes, même lorsque le nombre de partitions est passé de 1 à 1 024. Dans les huit configurations que V2 a terminées, V3 a réduit le temps d'importation de 14 % à 79 %. Avec 128 et 1 024 partitions, V2 n'a pas pu terminer l'importation. V3 a terminé les deux importations en moins de 18 minutes.</p>
<p>Le test avec 64 partitions a également montré à quel point les données pouvaient être fragmentées. Dans V2, les 1 100 fichiers étaient répartis entre plus d'une douzaine de tâches d'importation, et chaque tâche écrivait dans les 128 buckets. Compte tenu de la distribution des données et de notre taille cible de segment de 1 Go, chaque bucket n'avait besoin que d'un ou deux segments, soit environ 200 au total. V3 en a écrit 256, soit deux par bucket. V2 en a produit environ 2 000, chacun d'une taille moyenne de seulement 64 Mo.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">98 % de requêtes en moins vers le stockage d'objets</h3><p>Malgré la différence de temps d'importation, les deux versions ont transféré à peu près la même quantité de données. Chacune a lu environ 130 Go et écrit environ 215 Go.</p>
<p>La différence résidait dans le nombre de requêtes nécessaires. Avec deux shards et 64 partitions, le total est passé d'<strong>environ 2,17 millions de requêtes à 43 000</strong>, soit une réduction d'environ 98 %. V2 écrivait ses données en petits lots répartis sur 2 000 segments, puis relisait et réécrivait chaque segment lors de la SortCompaction. V3 écrivait des fragments pouvant atteindre 128 Mo et ne lisait chacun qu'une seule fois, lors de la fusion.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partitions</th><th>Type de requête</th><th>Import V2</th><th>Import V3</th><th>Réduction</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Lecture</td><td>115,000</td><td>18,000</td><td>84 %</td></tr>
<tr><td>1 × 1</td><td>Écriture</td><td>77,000</td><td>23,000</td><td>70 %</td></tr>
<tr><td>2 × 64</td><td>Lecture</td><td>1,300,000</td><td>21,000</td><td>98 %</td></tr>
<tr><td>2 × 64</td><td>Écriture</td><td>870,000</td><td>22,000</td><td>97 %</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>Requêtes de lecture S3 (à gauche) et requêtes d'écriture (à droite). Les barres hachurées correspondent aux estimations pour les deux importations V2 ayant échoué</span>
  </span>
</p>
<p>Dans nos tests avec deux shards, lorsque nous avons augmenté le nombre de partitions de 4 à 64, les requêtes de lecture de V3 sont passées de 17 000 à 21 000, tandis que les requêtes d'écriture sont restées stables à environ 22 000.</p>
<p>Avec 1 024 partitions, V3 a émis davantage de requêtes de lecture et d'écriture qu'à 64 : environ 104 000 lectures et 59 000 écritures. Un segment ne peut pas s'étendre sur plusieurs buckets, donc 2 048 buckets impliquaient au moins 2 048 segments, dont la plupart bien en dessous de 1 Go. Malgré cela, les deux importations se sont terminées à peu près en même temps.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Activer et vérifier Import V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>À partir de <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>, Import V3 est activé automatiquement dès que votre cluster respecte les exigences de version. Vous pouvez continuer à utiliser les mêmes fichiers et appels d'API.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Mise à niveau vers Import V3</h3><p><strong>Avant de mettre à niveau, vérifiez la mémoire disponible et l'espace disque local sur chaque DataNode.</strong> Les paramètres par défaut devraient convenir à la plupart des déploiements.</p>
<ul>
<li><p><strong>Mémoire.</strong> Avec <code translate="no">reshardResidentBucketCap</code> défini sur 16 et <code translate="no">fragmentSizeInMB</code> défini sur 128, chaque tâche Reshard dispose d'un budget tampon de 2 Go (16 × 128 Mo). En incluant les tampons d'écriture et la marge de manœuvre, nous estimons <strong>5 à 6 Go de mémoire par tâche</strong>.</p></li>
<li><p><strong>Disque local.</strong> Lors d'un test séparé, nous avons importé 40 Go de données réparties sur 128 buckets sur des nœuds avec 8 Go et 16 Go de mémoire. Les tâches se sont terminées avec succès, en écrivant environ 40 à 55 Go de données temporaires sur le disque. Vérifiez l'utilisation du disque avec votre propre charge de travail avant de dimensionner le volume.</p></li>
</ul><p><strong>Pour une mise à niveau standard, laissez <code translate="no">dataCoord.import.enableImportV3</code> défini sur <code translate="no">auto</code>.</strong> Une fois que tous les DataNodes, StreamingNodes et DataCoords en ligne ont exécuté Milvus 3.0.7 ou une version ultérieure pendant une minute, les nouveaux imports de fichiers utilisent V3. Les tâches déjà en cours continuent avec leur version d’origine.</p>
<blockquote>
<p><strong>Important.</strong> L’activation est à sens unique. Une fois Import V3 actif, vous ne pouvez pas revenir à V2 ni rétrograder vers une version incompatible. Si vous devez rester sur V2 pour le moment, définissez <code translate="no">dataCoord.import.enableImportV3</code> sur <code translate="no">false</code> avant que V3 ne s’active.</p>
</blockquote>
<p>Si les imports en masse font partie de votre flux de production, vérifiez la compatibilité des versions et exécutez un import représentatif sur un cluster de test avant la mise à niveau.</p>
<p>Le réglage suivant force l’activation de V3 et ignore la vérification de version. Ne l’utilisez qu’après avoir confirmé que chaque DataNode, StreamingNode et DataCoord prend en charge V3.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Exécuter et vérifier un import</h3><p><strong>Si vous utilisez déjà l’import en masse</strong>, exécutez votre script existant sur une collection de test. Conservez les mêmes fichiers, nombre de shards, nombre de partitions et paramètres d’index afin de pouvoir comparer les temps d’import avant et après la mise à niveau.</p>
<p><strong>Si vous débutez avec l’import en masse</strong>, créez une collection, <a href="https://milvus.io/docs/prepare-source-data.md">préparez vos données</a> pour qu’elles correspondent à son schéma, puis téléversez les fichiers vers le stockage d’objets. Ensuite, <a href="https://milvus.io/docs/import-data.md">soumettez une tâche d’import</a>.</p>
<p>Dans les deux cas, enregistrez l’ID de la tâche et utilisez-le pour vérifier deux points.</p>
<ol>
<li><p><strong>Quelle version a été exécutée ?</strong> Dans les journaux de DataCoord, recherchez votre ID de tâche accompagné de <code translate="no">import v3 planning packed segment plans</code>. Dans Milvus 3.0.7 et 3.0.8, ce <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">message INFO</a> confirme que la tâche a atteint la planification V3. L’API de progression elle-même ne signale pas la version de l’import.</p></li>
<li><p><strong>L’import a-t-il réussi ?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Vérifiez la progression de l’import</a> et attendez l’état <code translate="no">Completed</code>. Vérifiez le nombre de lignes et comparez le temps écoulé avec votre exécution précédente. Si la tâche renvoie <code translate="no">Failed</code>, consultez le champ <code translate="no">reason</code>.</p></li>
</ol>
<p>Si vos imports ont ralenti ou ont commencé à échouer à mesure que vous avez ajouté des partitions, mettez à niveau un cluster de test vers Milvus 3.0.7 ou une version ultérieure et réexécutez l’un d’eux. Nous serions ravis de savoir comment cela a fonctionné pour vous. Partagez vos chiffres avant/après avec la <a href="https://milvus.io/community">communauté Milvus</a>.</p>
