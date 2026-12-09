---
id: milvus-patch-roundup-307.md
title: >-
  I need the HTML content of the article "Milvus 3.0 Patch Roundup: What Changed
  Through 3.0.7" to translate it. Please provide the HTML content you'd like me
  to translate into French.
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Je n'ai pas reçu de contenu HTML à traduire. La phrase que vous avez fournie
  semble être un résumé du sujet, mais pas le contenu complet du billet
  technique.


  Pourriez-vous me transmettre le contenu HTML complet du billet que vous
  souhaitez faire traduire ? Dès que vous me le fournirez, je le traduirai de
  l'anglais vers le français en respectant toutes les règles précisées
  (préservation des balises HTML, du code, des URL, des entités HTML, et du
  contenu des éléments `<code>` et `<pre>`).
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>Les versions 3.0.1 à 3.0.7 de Milvus ont simplifié la mise à jour et l'évolution des StructArray, la recherche de vecteurs sparse et d'enregistrements imbriqués directement à partir de fichiers externes, ainsi que le réglage de la recherche hybride avec la fusion de rangs pondérée et le reclassement. Ce récapitulatif couvre également les corrections pour les résultats de requête manquants ou obsolètes et un scénario de perte de données Pulsar, ainsi qu'un filtrage plus rapide, un basculement plus rapide, des améliorations de la construction d'index et les points à vérifier avant une mise à niveau. Vous trouverez la liste complète dans les <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">notes de version</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Mettre à jour des valeurs dans un StructArray natif<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 a introduit <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> pour les données avec des relations parent-enfant. Supposons que chaque produit d'un catalogue commercial contienne une liste d'enregistrements de variantes, chacun avec son propre SKU, embedding d'image, couleur, taille et stock. StructArray conserve les données de chaque enfant dans une structure, imbriquée sous forme de liste sous le parent. Un filtre au niveau des éléments peut alors exiger que rouge et grand correspondent au même enregistrement. Le même modèle s'applique aux documents avec plusieurs passages ou aux produits avec plusieurs images.</p>
<p>Une fois que vous modélisez les enregistrements de cette manière, la question suivante est de savoir comment les maintenir à jour. Deux correctifs aident.</p>
<ul>
<li><strong>Mettre à jour un élément ou une valeur (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>) :</strong> Les mises à jour partielles peuvent remplacer un élément de tableau existant, un élément StructArray complet ou une valeur enfant dans un élément StructArray. Par exemple, si une veste est épuisée dans le deuxième enregistrement, remplacez <code translate="no">records[1].stock</code> par <code translate="no">0</code> sans envoyer les autres enregistrements.</li>
<li><strong>Ajouter ou supprimer des sous-champs (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>) :</strong> Vous pouvez ajouter des sous-champs nullable au <code translate="no">StructArray</code> existant, ou supprimer un sous-champ que vous avez retiré. Les variantes existantes renvoient NULL pour ce sous-champ jusqu'à ce que vous les mettiez à jour. Par exemple, après avoir ajouté le sous-champ <code translate="no">material</code>, définissez-le sur <code translate="no">"gore-tex"</code> pour les variantes fabriquées avec ce tissu.</li>
</ul>
<p>Les SDK ont leurs propres versions de publication. <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> a ajouté <code translate="no">FieldOp.path_replace()</code>, et la documentation recommandait à l'époque de l'associer à Milvus 3.0.6. <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> a ajouté <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Rechercher davantage de données déjà présentes dans vos fichiers externes<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Milvus 3.0 a introduit les <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">collections externes</a> pour permettre aux équipes d'indexer et de rechercher des données dans le stockage objet sans avoir à copier au préalable les enregistrements sources dans une collection native. Deux correctifs ont étendu les types de champs que Milvus peut utiliser à partir de ces fichiers.</p>
<ul>
<li><strong>Vecteurs sparse précalculés (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>) :</strong> Si votre tâche d'embedding écrit déjà des vecteurs sparse dans Parquet, Lance ou Vortex, Milvus peut indexer les colonnes compatibles directement à partir de ces fichiers. <a href="https://github.com/milvus-io/milvus/pull/53894">Prise en charge des vecteurs sparse</a></li>
<li><strong>Enregistrements imbriqués (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>) :</strong> Une collection externe peut mapper une liste compatible d'enregistrements vers un champ StructArray Milvus. Supposons que chaque document de votre fichier Parquet contienne une liste de passages avec du texte et des numéros de page, et que votre application doit renvoyer le texte du passage et la citation de page correspondante. Milvus peut non seulement fournir cela, mais aussi vous permettre de choisir les champs enfants à exposer tout en préservant leur ordre et leur appariement. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Mappage des champs imbriqués</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Suivre un résultat hybride du candidat au rang final<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Un acheteur recherche <strong>« TrailPro 7 rain jacket »</strong>. Une recherche par mots-clés place la TrailPro en premier car son nom de modèle correspond. Une recherche vectorielle favorise une veste concurrente décrite comme une « all-weather shell ». Laquelle l'acheteur devrait-il voir en premier ?</p>
<p>Milvus 3.0 a introduit les <a href="https://milvus.io/docs/function-chain-reference.md">chaînes de fonctions</a>, qui vous permettent de spécifier une séquence d'étapes de classement dans une seule requête de recherche. Deux correctifs vous donnent le contrôle sur la façon dont les listes fusionnent et où le reclassement a lieu.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Pondérer davantage une liste (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>) :</strong> Milvus a ajouté la <a href="https://github.com/milvus-io/milvus/pull/52891">fusion de rangs réciproques</a> pondérée. La RRF standard combine les listes en utilisant le rang de chaque produit dans chaque liste. La version pondérée vous permet d'ajuster l'influence de chaque liste sur le classement final. Pour une requête contenant un nom de modèle exact, vous pouvez pondérer davantage la liste de mots-clés, afin que la TrailPro reste en tête au lieu d'être supplantée par la « all-weather shell ».</li>
<li><strong>Reclasser avant et après la fusion (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>) :</strong> Milvus a étendu les <a href="https://github.com/milvus-io/milvus/pull/53541">chaînes de fonctions à la recherche hybride</a>. Vous pouvez d'abord reclasser les correspondances vectorielles, les fusionner avec les correspondances par mots-clés, puis appliquer un reclassement final à la liste combinée. Milvus exécute toutes ces étapes dans une seule requête, de sorte que votre application n'a plus besoin de code pour transmettre les résultats intermédiaires d'une étape à l'autre.</li>
</ul>
<p>Ensemble, ces fonctionnalités vous permettent de décider ce que l'acheteur voit en premier et de conserver cette logique dans la requête de recherche plutôt que dans votre application.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Correctifs de production qui peuvent modifier les résultats de requête<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Recherches par clé primaire et comparaisons de champs :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> a corrigé deux cas où les requêtes pouvaient manquer des lignes correspondantes. L'un concernait les recherches par clé primaire sur les segments triés. L'autre concernait les filtres comparant deux champs sur les segments en croissance.</li>
<li><strong>Entités supprimées pendant la récupération :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> a corrigé un problème de récupération où la relecture désordonnée des suppressions pouvait laisser des entités supprimées visibles dans les résultats de recherche ou de requête.</li>
<li><strong>Écritures validées avec Pulsar comme WAL :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> a corrigé un scénario de transfert de canal qui pouvait perdre des données validées. Le correctif change le mode d'accès par défaut du producteur Pulsar en <code translate="no">exclusive</code> et exige <strong>Pulsar 2.8.0 ou une version ultérieure</strong>.</li>
<li><strong>Mises à niveau progressives de 2.6 vers 3.0 :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> a corrigé une erreur <code translate="no">count(*)</code> lors des mises à niveau progressives et un problème distinct où les tâches d'importation démarrées avant la mise à niveau pouvaient rester bloquées à 99 %.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Filtrage plus rapide, basculement plus rapide et meilleure construction d'index<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Filtrage :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> a réduit la contention CPU dans le chemin de filtrage scalaire. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> a optimisé les filtres <code translate="no">ARRAY_LENGTH</code>. Dans la charge de travail rapportée dans les notes de version, le débit est passé de <strong>102 à 270 QPS</strong>.</li>
<li><strong>Récupération après incident :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> a corrigé les plantages des coordinateurs causés par des défaillances transitoires d'etcd. <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> a réduit le délai d'expiration par défaut du keepalive gRPC de <strong>20 secondes à 2 secondes</strong>, ce qui permet à Milvus de détecter un nœud injoignable et de basculer plus rapidement vers une réplique saine lorsqu'un nœud perd l'alimentation ou la connectivité réseau.</li>
<li><strong>Planification des DataNode et construction d'index :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> utilise les besoins estimés en CPU et en mémoire pour planifier les tâches des DataNode. Il pipeline également la préparation, la construction et le téléversement des données d'index afin que ces étapes puissent se chevaucher.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Avant de mettre à niveau<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Autorisations REST et d'importation (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>) :</strong> Si vos clients utilisent les routes REST héritées (<code translate="no">/api/v1/*</code>) sur le port des métriques, migrez ces appels vers l'API REST v2 ou un SDK gRPC. Si vous importez des sauvegardes binlog (<code translate="no">backup=true</code>) ou des segments L0, assurez-vous que le rôle exécutant ces tâches dispose du privilège <code translate="no">ImportBinlog</code> au niveau du cluster.</li>
<li><strong>Cohérence bornée :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> augmente la fenêtre de péremption par défaut de <strong>5 secondes à 60 secondes</strong>. Examinez ce paramètre si votre application dépend de la visibilité des données récemment écrites dans l'ancienne fenêtre par défaut.</li>
<li><strong>Import V3 :</strong> <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> active Import V3 automatiquement. Une fois activé, il ne peut pas être désactivé. Si les importations font partie de votre flux de production, incluez une tâche représentative dans votre validation de mise à niveau.</li>
</ul>
<p>Vous planifiez une mise à niveau ou vous essayez l'une de ces fonctionnalités ? Réservez une session <a href="https://milvus.io/office-hours">Milvus Office Hours</a> pour discuter de votre configuration, ou posez une question dans le <a href="https://milvus.io/slack">Slack</a> de la communauté.</p>
