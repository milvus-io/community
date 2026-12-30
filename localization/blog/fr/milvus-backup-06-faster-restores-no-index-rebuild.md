---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6 : Restauration plus rapide, sans reconstruction d''index'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6 restaure vos index avec vos données, de sorte que les
  collections sont prêtes à être chargées immédiatement. Découvrez les
  nouveautés, comment l'utiliser et comment mettre à niveau.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Lorsque vous restaurez une collection Milvus, récupérer les données n'est qu'une partie de l'attente. Les index doivent être reconstruits avant que quiconque puisse effectuer une recherche, et sur une collection volumineuse, cela peut prendre beaucoup de temps.</p>
<p><strong>Milvus Backup 0.6 enregistre vos index avec vos données.</strong> Sur Milvus 3.0.1 et versions ultérieures, une restauration récupère les deux, et la collection est prête à être chargée. Dans notre test, les restaurations ont également été 1,6 fois plus rapides.</p>
<p>Milvus Backup 0.6 est également plus simple à configurer, avec un fichier de configuration plus clair et des préréglages pour les tâches de sauvegarde courantes.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Nouveautés de Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Vos index reviennent avec vos données</h3><p>Jusqu'à présent, Milvus Backup enregistrait vos données et chaque définition d'index. Pour restaurer une collection, Milvus devait importer les données ligne par ligne et reconstruire les index. Milvus Backup 0.6 ajoute un format d'instantané qui inclut les fichiers d'index, de sorte que la restauration ne nécessite que la copie des fichiers.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Restaurer une sauvegarde binlog par rapport à une sauvegarde par instantané</span>
  </span>
</p>
<p>Nous avons restauré les trois mêmes collections dans les deux formats. Chacune contenait 10 millions de vecteurs avec 768 dimensions.</p>
<table>
<thead>
<tr><th></th><th>Format binlog</th><th>Nouveau format d'instantané</th></tr>
</thead>
<tbody>
<tr><td>Temps de restauration</td><td>505 secondes</td><td>324 secondes</td></tr>
<tr><td>Données restaurées</td><td>92 Go</td><td>92 Go</td></tr>
<tr><td>Index restaurés</td><td>Aucun. Ils devaient encore être reconstruits.</td><td>32 Go</td></tr>
</tbody>
</table>
<p><em>Testé avec Milvus Backup 0.6.0 et Milvus 3.0.1.</em></p>
<p>Sur Milvus 3.0, Milvus Backup utilise le format d'instantané par défaut. Ces sauvegardes prennent plus d'espace car elles incluent les index et doivent être restaurées vers le même service de stockage. Si vous migrez vers un autre fournisseur de cloud, ajoutez <code translate="no">--format binlog</code> lors de la création de la sauvegarde.</p>
<p>Sur Milvus 2.5 et 2.6, les sauvegardes restent au format binlog, mais les restaurations peuvent encore être plus rapides. Milvus Backup 0.6.1 et versions ultérieures regroupe de nombreuses petites tâches d'importation en un petit nombre de tâches plus grandes.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">Configuration simplifiée</h3><p><strong>Un fichier de configuration plus clair.</strong> Les paramètres sont désormais regroupés selon ce qu'ils contrôlent : la connexion à Milvus, le stockage utilisé par Milvus et l'endroit où les sauvegardes sont envoyées. Les codes numériques sont devenus des mots, donc <code translate="no">tlsMode: 1</code> devient <code translate="no">tlsMode: server</code>. Si un paramètre ne se comporte pas comme prévu, <code translate="no">config show</code> vous indique sa valeur et sa provenance.</p>
<p><strong>Préréglages pour les tâches courantes.</strong> Indiquez à la commande <code translate="no">create</code> à quoi sert la sauvegarde, et elle choisit les bonnes options :</p>
<ul>
<li><p><code translate="no">--for clone</code> copie les données vers un autre cluster.</p></li>
<li><p><code translate="no">--for archive</code> conserve une sauvegarde à long terme, au format binlog pour la plus large compatibilité.</p></li>
<li><p><code translate="no">--for secondary</code> met en place un cluster secondaire pour la réplication.</p></li>
</ul>
<p><strong>Barres de progression.</strong> À partir de Milvus Backup 0.6.1, <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> et <code translate="no">migrate</code> affichent leur progression dans le terminal.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Comment utiliser Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les étapes suivantes sauvegardent une collection nommée <code translate="no">demo_vectors</code> et la restaurent sous forme de copie, afin que l'originale ne soit pas modifiée. Pour restaurer avec les index, nous recommandons Milvus 3.0.8 ou version ultérieure.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Étape 1 : Installer Milvus Backup</h3><p>Téléchargez la dernière version depuis la <a href="https://github.com/zilliztech/milvus-backup/releases">page des versions</a>, ou utilisez Homebrew sur macOS :</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Étape 2 : Configurer le fichier de configuration</h3><p>Enregistrez la <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">configuration d'exemple</a> sous le nom <code translate="no">backup-v2.yaml</code>. Ensuite, renseignez l'adresse de votre Milvus, le stockage utilisé par Milvus et l'endroit où enregistrer les sauvegardes.</p>
<p>Si vous utilisez déjà Milvus Backup, convertissez plutôt votre fichier existant, comme décrit dans la section de mise à niveau ci-dessous.</p>
<p>Ensuite, vérifiez que Milvus Backup peut se connecter à Milvus et au stockage :</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Étape 3 : Sauvegarder la collection</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Étape 4 : Restaurer une copie et la vérifier</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Ceci crée une collection nommée <code translate="no">demo_vectors_recover</code>. Sur Milvus 2.x, ajoutez <code translate="no">--rebuild_index</code> pour reconstruire les index dans le cadre de la restauration.</p>
<p>Chargez la nouvelle collection, comparez son nombre de lignes avec celui de l'originale, et effectuez quelques recherches sur les deux. Notez le temps écoulé entre le début de la restauration et votre premier résultat de recherche, car c'est le temps que prendrait une véritable récupération.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Comment mettre à niveau vers Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La mise à niveau de Milvus Backup ne modifie pas votre base de données Milvus, et vous pouvez toujours restaurer vos sauvegardes antérieures. Installez Milvus Backup 0.6 dans un répertoire séparé et conservez l'ancienne version jusqu'à ce que vous ayez testé la nouvelle.</p>
<p>Les étapes suivantes sont écrites pour Milvus Backup 0.5. Si vous utilisez une version antérieure, suivez les mêmes étapes et assurez-vous de pouvoir restaurer l'une de vos sauvegardes existantes avant de basculer.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Étape 1 : Convertir votre fichier de configuration</h3><p>Milvus Backup 0.6 peut toujours lire votre fichier de configuration existant, mais la prise en charge de l'ancien format sera supprimée dans une version ultérieure. Vous n'avez pas besoin de réécrire chaque paramètre manuellement. Exécutez plutôt la commande de migration :</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Cette commande génère un nouveau fichier de configuration et un rapport de migration. Le rapport liste les changements qui nécessitent des ajustements manuels, comme les modifications des variables d'environnement. Le nouveau format n'accepte que les identifiants provenant de variables d'environnement, comme <code translate="no">MILVUS_USER</code> et <code translate="no">MILVUS_PASSWORD</code>, alors déplacez les autres paramètres dans le fichier.</p>
<p>Après la migration, exécutez la commande suivante pour voir la configuration effective et l'origine de chaque valeur :</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Si une valeur diffère de celle attendue, vérifiez d'abord si un paramètre de priorité supérieure ne l'écrase pas. Les paramètres sont priorisés dans l'ordre suivant, du plus élevé au plus bas :</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Étape 2 : Mettre à jour vos scripts</h3><p>Milvus Backup 0.6 n'accepte plus ces anciennes options :</p>
<table>
<thead>
<tr><th>Commande</th><th>Options supprimées</th><th>Utiliser à la place</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Trois changements ne provoquent pas d'erreur, alors vérifiez-les vous-même :</p>
<ul>
<li><p>Sur <code translate="no">restore</code>, <code translate="no">--filter</code> prend le nouveau nom de la collection, comme <code translate="no">demo_vectors_recover</code>, et non celui d'origine.</p></li>
<li><p>Sur Milvus 3.0, les nouvelles sauvegardes utilisent le format d'instantané. Pour conserver le format binlog, ajoutez <code translate="no">--format binlog</code>.</p></li>
<li><p>Les collections externes sont ignorées lors de la sauvegarde.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Étape 3 : Tester une collection avant de basculer</h3><p>Effectuez la sauvegarde et la restauration d'une seule collection avec la nouvelle version, en suivant les étapes de la section précédente. Une fois que la copie restaurée semble correcte, transférez vos tâches planifiées vers Milvus Backup 0.6. Vos sauvegardes antérieures ne sont pas converties au format d'instantané, alors créez une nouvelle sauvegarde pour des restaurations plus rapides.</p>
<p>Le <a href="https://milvus.io/docs/milvus_backup_upgrade.md">guide de mise à niveau</a> couvre plus de détails, et les <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">notes de version</a> listent chaque changement. Nous travaillons déjà à rendre les restaurations d'instantanés encore plus rapides. Si vous souhaitez voir quelque chose en particulier, <a href="https://github.com/zilliztech/milvus-backup/issues">dites-le-nous sur GitHub</a>.</p>
