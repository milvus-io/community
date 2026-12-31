---
id: milvus-docker-images-security-advisory.md
title: Avis de sécurité pour six images Docker Milvus étiquetées latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Nous enquêtons sur un rapport concernant six images Docker Hub étiquetées
  latest. Vérifiez vos enregistrements de pull et vos images en cache par
  rapport aux digests signalés avant de les exécuter.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 décembre 2026 · Enquête en cours</em></p>
<p>Nous enquêtons sur un rapport faisant état de pushs potentiellement non autorisés vers six dépôts <code translate="no">milvusdb</code> sur Docker Hub les 22 et 23 décembre 2026. Le rapport concerne des images Linux AMD64 (<code translate="no">linux/amd64</code>) taguées <code translate="no">latest</code>. Nous n'avons pas confirmé de manière indépendante ce que contenaient les images signalées ni si elles ont exposé des données.</p>
<p><strong>Si vous avez téléchargé, mis en miroir, exécuté, ou construit à partir de l'une des images ci-dessous depuis le 22 décembre, vérifiez vos enregistrements avant de réutiliser ces images.</strong> Incluez les déploiements qui n'ont spécifié ni tag ni digest et ont utilisé par défaut <code translate="no">latest</code>. Vérifiez également les runners CI, les miroirs de registre et les copies re-taguées.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Quelles images dois-je vérifier ?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les dates ci-dessus concernent les pushs signalés. Nous n'avons pas établi de fenêtre d'exposition exacte. Les digest ci-dessous sont des identifiants issus du rapport. Une correspondance justifie une enquête.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (index)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (index)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (index)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (index)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (index)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (manifeste)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Le 31 décembre, nous avons vérifié que les six tags <code translate="no">latest</code> sur Docker Hub pointaient vers des digest différents de ceux signalés ci-dessus. Une nouvelle extraction (pull) ne peut pas vous dire quelle image vous avez utilisée auparavant. Les copies en cache et les images construites à partir de celles-ci peuvent persister après un changement de tag.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Comment vérifier sans démarrer de conteneur<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Conservez d'abord vos enregistrements.</strong> Gardez les journaux de pull, les références d'images, les journaux de construction CI, les journaux d'audit du registre et l'historique des déploiements. Évitez de télécharger ou d'exécuter une image suspecte pour la vérifier.</p></li>
<li><p><strong>Vérifiez les copies locales.</strong> Si vous utilisez Docker, listez les images déjà présentes sur l'hôte. Cette commande ne télécharge pas et ne démarre pas les images. Un résultat vide ne peut pas exclure une utilisation antérieure.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Comparez le même type de digest.</strong> Un index multi-plateforme pointe vers des manifestes de plateforme distincts. Un ID d'image Kubernetes ou un ID d'image Docker local peut différer du digest de l'index. Si vous ne disposez que d'un digest de plateforme, utilisez votre registre ou vos journaux de construction pour identifier l'index parent. Un digest manquant ou d'un type différent laisse le résultat indéterminé. Voir <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">comment fonctionnent les digest d'images Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Que faire si vous trouvez une correspondance ou ne pouvez pas exclure une exposition<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Mettez en pause l'utilisation de toute copie que vous ne pouvez pas vérifier. Pour les nouveaux déploiements, utilisez un digest vérifié par rapport à un enregistrement de version fiable.</p><ul>
<li><strong>Téléchargée ou mise en cache uniquement.</strong> Mettez en quarantaine la copie correspondante et conservez ses métadonnées pour enquête. Un simple téléchargement ne prouve pas qu'un conteneur a été exécuté.</li>
<li><strong>Utilisée lors d'une construction.</strong> Identifiez les images dérivées et les endroits où elles ont été déployées. Reconstruisez-les dans un environnement propre. Si une étape de construction a exécuté du code provenant de l'image, appliquez également l'étape suivante à l'environnement de construction.</li>
<li><strong>Image exécutée, ou impossibilité d'exclure son exécution.</strong> Impliquez votre équipe de sécurité, isolez les charges de travail concernées et préservez les preuves. Examinez les journaux d'accès, révoquez ou faites pivoter les identifiants disponibles pour ces charges de travail, puis redéployez à partir d'une image vérifiée.</li>
</ul>
<p>Cette enquête est distincte de l'avis de sécurité du SDK Python PyMilvus. Nous n'avons pas établi de lien entre les deux signalements.</p>
<h2 id="Contact" class="common-anchor-header">Contact<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Envoyez un e-mail à <a href="mailto:security@zilliz.com">security@zilliz.com</a> avec le nom de l'image, son digest, sa plateforme et l'heure approximative de téléchargement ou d'exécution, en précisant le fuseau horaire. Veuillez omettre les identifiants, les journaux bruts et toute autre information sensible. Nous mettrons à jour cette page au fur et à mesure que nous vérifierons d'autres détails.</p>
