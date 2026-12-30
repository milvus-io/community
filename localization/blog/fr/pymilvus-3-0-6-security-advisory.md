---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Avis de sécurité : Incident de chaîne d'approvisionnement du SDK Python
  PyMilvus (3.0.6 et 3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 et 3.1.0rc122 contenaient du code malveillant. Si vous avez
  installé l'une de ces versions, mettez à niveau vers la 3.0.7 et reconstruisez
  tous les environnements concernés.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Dernière mise à jour : 24 décembre 2026</em></p>
<p>Le 22 décembre 2026, une partie non autorisée a utilisé un compte CI PyMilvus pour publier deux versions de PyMilvus, le SDK Python pour Milvus, contenant du code malveillant. Nous avons supprimé les deux versions, fait pivoter les identifiants du compte et renforcé nos contrôles de publication.</p>
<p><strong>Sur la base de notre enquête à ce jour, nous n'avons trouvé aucune preuve que le code malveillant ait transmis des données.</strong></p>
<blockquote>
<p><strong>Si vous avez installé <code translate="no">pymilvus==3.0.6</code> depuis PyPI ou <code translate="no">pymilvus==3.1.0rc122</code> depuis TestPyPI, mettez à jour vers PyMilvus 3.0.7 et reconstruisez les environnements concernés.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impact<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Versions concernées</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), disponible pendant moins de 40 minutes</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Installations à partir des sources de la branche <code translate="no">master</code> entre 07:06 et 07:25 UTC le 22 décembre</li>
</ul>
<p><strong>Versions non concernées</strong></p>
<ul>
<li>Toutes les autres versions de PyMilvus, y compris la 2.6.x</li>
<li>Le serveur Milvus, y compris la version serveur 3.0.6</li>
<li>Les SDK Java, Go et Node.js</li>
</ul>
<p>Lorsqu'elles sont importées, les versions concernées tentent de lire les variables d'environnement et les identifiants locaux des services cloud, de Git et des outils d'IA. Selon notre analyse, une erreur dans le code malveillant a provoqué son échec avant l'envoi de données. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Des tests indépendants en environnement sandbox menés par Upwind</a> sont arrivés à la même conclusion.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Actions recommandées<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si vous n'avez jamais installé de version concernée, aucune action n'est nécessaire. Sinon, effectuez les étapes suivantes.</p>
<p><strong>1. Vérifiez votre version installée.</strong> N'importez pas PyMilvus pour vérifier, car importer une version concernée exécute le code malveillant.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Vérifiez également les fichiers de verrouillage (lockfiles), les images de conteneurs et les pipelines de construction. Des bibliothèques telles que <code translate="no">langchain-milvus</code> peuvent installer PyMilvus comme dépendance.</p>
<p><strong>2. Mettez à jour vers 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Supprimez les copies restantes.</strong> Mettez à jour les fichiers de verrouillage, reconstruisez les images et les environnements virtuels concernés, et videz les caches de paquets et les miroirs internes.</p>
<p><strong>4. Faites pivoter les identifiants par précaution.</strong> Si une version concernée a été importée, ou si vous n'êtes pas sûr, faites pivoter tous les identifiants accessibles depuis cet environnement.</p>
<h2 id="Our-response" class="common-anchor-header">Notre réponse<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons reçu le signalement à 07:41 UTC le 22 décembre. À 08:02 UTC, nous avions supprimé les deux versions et fait pivoter les identifiants du compte CI.</p>
<p>Au moment de l'incident, la création d'une release GitHub déclenchait la publication sur PyPI sans étape d'approbation distincte. Chaque version de production nécessite désormais l'approbation d'un mainteneur désigné, et les administrateurs ne peuvent pas contourner cette exigence. Nous avons également restreint les personnes autorisées à créer, modifier ou supprimer les tags de release.</p>
<p>Pour une chronologie détaillée, consultez les <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">notes de version de PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Vérification de PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons construit PyMilvus 3.0.7 à partir de la branche <code translate="no">3.0</code> non concernée, vérifié les deux fichiers du paquet par rapport au code source et confirmé l'absence du code malveillant. Pour vérifier un fichier téléchargé, exécutez <code translate="no">python -m pip hash &lt;file&gt;</code> et comparez la valeur SHA-256.</p>
<table>
<thead>
<tr><th>Fichier</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Détails techniques<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Élément</th><th>Détails</th></tr>
</thead>
<tbody>
<tr><td>Adresse réseau</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>Fichier malveillant <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256 : <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>ID OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Téléchargements de 3.0.6</td><td>2 624, selon les <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">données publiques de téléchargement de PyPI</a>. Ce nombre peut inclure des builds automatisés, des miroirs et des téléchargements répétés. Il ne représente pas le nombre d'utilisateurs concernés.</td></tr>
</tbody>
</table>
<p>Les empreintes des paquets concernés sont listées dans le <a href="https://github.com/milvus-io/pymilvus/issues/4037">ticket GitHub #4037</a>. Si vos journaux montrent une connexion à l'adresse réseau ci-dessus, considérez les identifiants de cet environnement comme compromis et contactez-nous.</p>
<h2 id="Contact" class="common-anchor-header">Contact<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pour toute question ou pour signaler une compromission suspectée, écrivez à <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Veuillez ne pas inclure d'identifiants ou d'autres données sensibles dans les e-mails ou les tickets GitHub publics.</p>
<p>Nous présentons nos sincères excuses pour cet incident et pour le travail supplémentaire qu'il a occasionné à nos utilisateurs. Nous remercions Lidor Machluf et l'équipe de recherche en sécurité d'Upwind pour leur signalement et leur analyse rapides.</p>
