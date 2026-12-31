---
id: milvus-docker-images-security-advisory.md
title: >-
  Vérifiez si vous avez utilisé une image Docker Milvus avec le tag « latest »
  entre le 22 et le 31 décembre 2026.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Certaines images Docker Milvus portant l’étiquette « latest » contenaient un
  code de vol d’identifiants entre le 22 et le 31 décembre 2026. Si vous n’avez
  utilisé que des étiquettes de version officielles, aucune action n’est
  nécessaire.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Dernière mise à jour : 31 décembre 2026. Notre enquête est en cours.</em></p>
<p>Entre le 22 et le 31 décembre 2026, un tiers non autorisé a publié des images malveillantes dans les dépôts <code translate="no">milvusdb</code> sur Docker Hub sous le tag <code translate="no">latest</code>. Ces images contiennent un code qui vole des identifiants. Nous avons restauré les tags <code translate="no">latest</code> à 02:52:45 UTC le 31 décembre.</p>
<p><strong>Si vous avez utilisé uniquement des tags de version officiels, comme <code translate="no">milvusdb/milvus:v3.0.8</code>, aucune action n’est nécessaire.</strong> Nous n’avons trouvé aucun code malveillant dans les images étiquetées par version que nous avons vérifiées.</p>
<blockquote>
<p><strong>Si vous avez exécuté une image <code translate="no">latest</code> affectée pendant cette période, ou si vous ne pouvez pas l’exclure, arrêtez le conteneur et procédez à la rotation de tous les identifiants auxquels il aurait pu accéder.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impact<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p><strong>Affectées :</strong> les images <code translate="no">linux/amd64</code> téléchargées avec le tag <code translate="no">latest</code>, ou sans tag, entre <strong>09:08 UTC le 22 décembre et 02:52:45 UTC le 31 décembre 2026</strong>.</p>
<table>
<thead>
<tr><th>Image</th><th>Statut</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Code malveillant confirmé</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Code malveillant confirmé</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Code malveillant confirmé</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Code malveillant confirmé</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Signalé, non encore confirmé. À traiter comme affecté</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Signalé, non encore confirmé. À traiter comme affecté</td></tr>
</tbody>
</table>
<p>La restauration des tags ne modifie pas les images que vous possédez déjà. Les copies en cache, les miroirs internes, les tags privés créés à partir de <code translate="no">latest</code>, les images construites par-dessus et les conteneurs en cours d’exécution peuvent encore contenir le code malveillant.</p>
<p><strong>Cache Docker Hub de Google :</strong> lors de notre dernière vérification le 31 décembre, <code translate="no">mirror.gcr.io</code> servait encore une image malveillante pour <code translate="no">milvusdb/milvus-backup:latest</code>. Google Kubernetes Engine et Cloud Build consultent ce cache avant Docker Hub. Utilisez un tag de version plutôt que <code translate="no">latest</code>.</p>
<p><strong>Ce que fait le code :</strong> le programme malveillant démarre avec le conteneur, collecte les identifiants et les envoie à un serveur externe. Il répète cette opération environ toutes les six heures. Il recherche :</p>
<ul>
<li>Variables d’environnement, y compris les clés API et les mots de passe</li>
<li>Fichiers de configuration Milvus et fichiers <code translate="no">.env</code></li>
<li>Fichiers d’identifiants AWS, Google Cloud et Azure, ainsi que les identifiants temporaires du service de métadonnées AWS ou Google Cloud</li>
<li>Jetons de compte de service Kubernetes, fichiers kubeconfig et tous les Secrets que le compte de service peut lire</li>
</ul>
<p>Dans l’image <code translate="no">milvusdb/milvus</code> que nous avons analysée, nous n’avons trouvé aucun code de contrôle à distance ni d’évasion de conteneur. Les identifiants volés pourraient néanmoins donner à un attaquant un accès à d’autres systèmes.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Actions recommandées<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p><strong>1. Vérifiez vos images sans les exécuter.</strong> Cette commande liste les images Docker locales qui contiennent les paramètres du programme malveillant, y compris la plupart des images construites par-dessus une image affectée.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Sur Kubernetes, listez les images utilisées et comparez-les avec les empreintes (digests) dans la section <a href="#Technical-details">Détails techniques</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Un résultat vide ne couvre que ce qui existe actuellement. Vérifiez également les journaux de téléchargement, les enregistrements CI, les miroirs de registre et l’historique des déploiements jusqu’au 22 décembre.</p>
<h2 id="Technical-details">Détails techniques<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>2. Contenir les charges de travail concernées.</strong> Conservez le digest de l'image et les journaux pour votre enquête, puis arrêtez les conteneurs concernés. Si vous avez uniquement extrait une image sans jamais l'exécuter, supprimez-la des hôtes, des caches et des miroirs.</p>
<p><strong>3. Faites pivoter les identifiants.</strong> Faites pivoter tout ce que le conteneur pouvait atteindre, y compris les clés API, les mots de passe de bases de données et de stockage d'objets, les identifiants cloud et les jetons de compte de service Kubernetes. <strong>Si vous avez exécuté <code translate="no">milvus-operator:latest</code>, considérez chaque Secret que son compte de service pouvait lire comme exposé, ce qui peut inclure tout le cluster.</strong></p>
<p><strong>4. Redéployez à partir d'un tag de version.</strong> Reconstruisez toute image qui utilisait une image affectée comme base. Épinglez les images à un tag de version ou à un digest vérifié et évitez <code translate="no">latest</code>.</p>
<p><strong>5. Examinez vos journaux à partir du 22 décembre.</strong> Recherchez des connexions à l'adresse réseau ci-dessous, une utilisation inattendue des identifiants cloud et des requêtes qui listent les Secrets Kubernetes.</p>
<h2 id="Our-response" class="common-anchor-header">Notre réponse<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons reçu le rapport à 01:09 UTC le 31 décembre et restauré les six tags <code translate="no">latest</code> à 02:52:45 UTC le même jour. Nous avons ensuite examiné les images avec un tag de version et retracé quand les fichiers malveillants ont été téléversés.</p>
<table>
<thead>
<tr><th>Heure (UTC)</th><th>Événement</th></tr>
</thead>
<tbody>
<tr><td>22 décembre, 09:08</td><td>Premier fichier malveillant téléversé pour <code translate="no">milvus</code></td></tr>
<tr><td>22 décembre, 09:53–09:55</td><td>Fichiers malveillants téléversés pour <code translate="no">milvus</code> (deuxième version), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> et <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 décembre, 10:50</td><td>Deuxième version malveillante téléversée pour <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 décembre, 02:52</td><td>Les six tags <code translate="no">latest</code> restaurés</td></tr>
</tbody>
</table>
<p>Nous enquêtons toujours sur la façon dont la partie non autorisée a obtenu l'accès. L'<a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">incident PyMilvus</a> a également commencé le 22 décembre. Nous n'avons pas établi si les deux sont liés.</p>
<h2 id="Technical-details" class="common-anchor-header">Détails techniques<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indicateur</th><th>Valeur</th></tr>
</thead>
<tbody>
<tr><td>Fichier malveillant</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Variable d'environnement</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Adresse réseau</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>Le SHA-256 du fichier dans l'image <code translate="no">milvusdb/milvus</code> que nous avons analysée est <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. Le hash peut différer dans d'autres images.</p>
<p><strong>Digests d'image.</strong> Vos outils peuvent afficher soit le digest d'index, soit le digest <code translate="no">linux/amd64</code>. Ne téléchargez pas ces images pour les vérifier.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, première version<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, deuxième version<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, première version<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, deuxième version<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Index (signalé) : <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (signalé)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (signalé)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Cette liste peut ne pas être complète. Un digest qui n'y figure pas ne prouve pas qu'une image est sûre si elle provient de <code translate="no">latest</code> pendant la période concernée.</p>
<h2 id="Contact" class="common-anchor-header">Contact<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pour signaler une correspondance ou une compromission suspectée, envoyez un e-mail à <a href="mailto:security@zilliz.com">security@zilliz.com</a> avec le nom de l'image, le digest et l'heure approximative d'utilisation. Veuillez ne pas inclure d'identifiants ou d'autres données sensibles dans les e-mails ou les problèmes GitHub publics.</p>
<p>Nous nous excusons sincèrement pour cet incident et pour le travail qu'il a engendré pour nos utilisateurs. Nous mettrons à jour cette page à mesure que nous en saurons plus.</p>
