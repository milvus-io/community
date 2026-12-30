---
id: milvus-function-chain.md
title: >-
  Chaîne de fonctions Milvus : recherchez et réordonnez avec votre logique
  métier en une seule requête
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  La chaîne de fonctions Milvus 3.0 exécute la logique de reclassement, du
  déclin de fraîcheur à un modèle XGBoost, au sein d'une seule requête de
  recherche.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Supposons que quelqu'un recherche « un bureau en bois foncé pour un petit bureau. » La recherche vectorielle renvoie plusieurs bureaux dont les photos et les descriptions correspondent à la requête. Cependant, la correspondance la plus proche peut être bien au-delà du budget de l'acheteur, ou avoir suffisamment de mauvais avis pour le faire hésiter.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Figure 2 : Résultats de la recherche sémantique pour « Bureau en bois foncé pour un petit bureau. » La correspondance sémantique la plus forte coûte 7 999 $ et a vendu 10 unités en 30 jours.</span>
  </span>
</p>
<p>La correspondance sémantique la plus proche n'est pas toujours le meilleur résultat pour l'entreprise. Le prix, les ventes et les évaluations des clients influencent tous le bureau qui devrait apparaître en premier. Le même problème se retrouve dans une base de connaissances d'entreprise, où la version d'un document, sa dernière mise à jour et sa source peuvent compter autant que la pertinence sémantique.</p>
<p>Certaines de ces exigences relèvent d'un filtre. Si l'acheteur définit un prix maximum ou une note minimale, vous pouvez exclure les produits hors de ces limites. Le classement est différent : plusieurs articles peuvent être admissibles, et des signaux tels que la préférence de prix, les notes et les ventes décident de leur ordre.</p>
<p>Les développeurs ont souvent géré ce classement dans l'application. Ils récupèrent les candidats depuis la base de données vectorielle, calculent des caractéristiques pour chacun, appellent un modèle de classement, puis réordonnent les résultats. Si vous avez déjà extrait un top-K beaucoup plus grand de Milvus pour le re-trier par note ou par date de mise en ligne dans votre propre code, vous connaissez le coût : transfert de données supplémentaire, service supplémentaire à maintenir, et des candidats qui n'entrent jamais dans le top-K. <strong>Milvus 3.0 introduit Function Chain, qui intègre le calcul de caractéristiques, la combinaison de scores et le reclassement par modèle dans la requête de recherche elle-même.</strong> Vous pouvez appliquer un classement métier pendant la recherche sans maintenir un flux de classement séparé dans votre application. Il fonctionne en parallèle des filtres dans la même requête : le filtre réduit les candidats, et Function Chain décide de leur ordre.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Figure 3 : Avec Function Chain, Milvus récupère les candidats, calcule des caractéristiques métier, les note avec XGBoost, puis renvoie des résultats reclassés en une seule requête.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Déplacer le reclassement dans la base de données<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lorsque vous demandez les trois premiers résultats, les trois premiers peuvent être A, B et C en fonction de la seule similarité sémantique. Une fois que vous tenez compte des attributs du produit, les trois premiers peuvent être E, C et A. Si l'application ne reçoit que A, B et C, elle n'a jamais l'occasion de noter E.</p>
<p>Exécuter la logique de classement dans la base de données vous permet d'appliquer ces signaux à un ensemble plus large avant qu'il ne soit réduit aux résultats que reçoit l'application. Un article mieux adapté comme E peut alors être retenu. L'application a également moins de candidats à transférer et moins d'étapes à coordonner.</p>
<p>Commençons par un exemple simple : <strong>reclasser les candidats en combinant la pertinence sémantique avec la fraîcheur de l'article</strong>. Un horodatage brut de mise en ligne indique seulement quand un article a été mis en ligne. Il ne se situe pas sur la même échelle qu'un score de similarité et ne peut pas exprimer la rapidité avec laquelle les articles plus anciens devraient perdre de l'importance. L'exemple utilise donc <code translate="no">decay</code> pour convertir l'horodatage de mise en ligne en un score de <code translate="no">freshness</code> compris entre 0 et 1, puis utilise <code translate="no">num_combine</code> pour pondérer la pertinence sémantique à 0,8 et la <code translate="no">freshness</code> à 0,2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>Les deux appels <code translate="no">.map()</code> font des travaux différents. Le premier applique une décroissance exponentielle à <code translate="no">release_epoch</code> et stocke le résultat dans <code translate="no">freshness</code>. Avec une échelle fixée à 180 jours, un article mis en ligne il y a 180 jours obtient un score de fraîcheur de 0,5.</p>
<p>Le second <code translate="no">.map()</code> lit le <code translate="no">$score</code> d'origine et le <code translate="no">freshness</code> nouvellement calculé, prend leur somme pondérée, puis la réécrit dans <code translate="no">$score</code>. Comme la chaîne s'exécute à l'étape L0, Milvus re-trie ensuite les candidats selon le nouveau <code translate="no">$score</code> de lui-même.</p>
<p><code translate="no">freshness</code> n'existe qu'au sein de la chaîne, vous n'avez donc pas besoin de le stocker dans la collection à l'avance. Pour ajouter un autre signal de classement, ajoutez une autre étape <code translate="no">.map()</code> et réutilisez les caractéristiques calculées plus tôt dans la chaîne.</p>
<p>Avant de définir les poids, vérifiez la plage de scores et le sens de classement de vos résultats de recherche vectorielle, en particulier lorsque vous utilisez différentes <a href="https://milvus.io/docs/metric.md">métriques de distance</a>.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Ce que Function Chain peut calculer<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Au-delà de <code translate="no">decay</code> et <code translate="no">num_combine</code>, Function Chain prend également en charge l'arrondi et la notation basée sur des modèles :</p>
<table>
<thead>
<tr><th>Capacité</th><th>Comment l'utiliser</th><th>Étapes</th></tr>
</thead>
<tbody>
<tr><td>Combiner des signaux numériques (<code translate="no">num_combine</code>)</td><td>Combinez les clics et les ventes en un score de popularité, ou attribuez différentes pondérations aux scores de pertinence et de qualité.</td><td>L0, L1, L2</td></tr>
<tr><td>Appliquer une décroissance (<code translate="no">decay</code>)</td><td>Convertissez les préférences de temps, de distance ou de prix en scores continus. Plus un résultat est éloigné de la valeur préférée, plus son score est bas.</td><td>L0, L1, L2</td></tr>
<tr><td>Arrondir les valeurs numériques (<code translate="no">round_decimal</code>)</td><td>Arrondissez les valeurs au nombre de décimales requis par le calcul suivant.</td><td>L0, L1, L2</td></tr>
<tr><td>Noter avec XGBoost (<code translate="no">xgboost</code>)</td><td>Notez les candidats avec un modèle XGBoost entraîné sur plusieurs caractéristiques structurées, capturant des relations que des poids fixes ne peuvent pas facilement exprimer.</td><td>L0</td></tr>
<tr><td>Reclasser du texte (<code translate="no">rerank_model</code>)</td><td>Utilisez un service de reclassement pris en charge pour évaluer dans quelle mesure le texte de chaque candidat répond à la requête.</td><td>L2</td></tr>
</tbody>
</table>
<p>La décroissance est utile lorsqu'une préférence change progressivement. Dans la recherche d'actualités, par exemple, les articles plus anciens peuvent perdre de l'importance étape par étape plutôt que de subir une coupure nette.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Figure 4 : La décroissance exponentielle transforme l'âge du produit en score de fraîcheur : 1,00 lorsqu'il est nouvellement mis en ligne, 0,50 à 180 jours, et 0,25 à 360 jours.</span>
  </span>
</p>
<p>Le même schéma s'applique à d'autres champs numériques comme la distance et le prix. Ajuster le point de référence, l'échelle de décroissance et le poids façonne différentes politiques de classement. Une recherche dans des documents historiques peut se centrer sur une date qui intéresse l'utilisateur, tandis qu'une recherche d'actualités récentes peut accorder plus de poids à la fraîcheur.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">Des règles écrites à la main au reclassement basé sur des modèles<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les règles écrites à la main sont souvent suffisantes lorsque vous avez quelques signaux aux relations claires. Dès que le classement implique de nombreuses caractéristiques qui interagissent de manière non linéaire, les poids fixes peinent à capturer l'objectif métier réel.</p>
<p>Function Chain peut exécuter un modèle XGBoost entraîné, reliant le calcul de caractéristiques à la notation par modèle. Dans la recherche e-commerce, vous pouvez utiliser <code translate="no">num_combine</code> pour dériver la popularité à partir des clics et des ventes, utiliser <code translate="no">decay</code> pour noter la préférence de prix et la fraîcheur, et transmettre ces caractéristiques avec le score sémantique et la note à XGBoost pour produire un nouveau score de classement.</p>
<p>Vous pouvez entraîner le modèle XGBoost hors ligne, l'exporter au format UBJ, l'enregistrer dans Milvus comme ressource fichier, et exécuter l'inférence à l'étape L0. Le modèle consomme directement les caractéristiques calculées dans la chaîne, de sorte que l'application n'a pas besoin de réassembler les données candidates. <a href="https://milvus.io/docs/rerank-with-xgboost.md">Reclasser avec XGBoost</a> décrit les étapes.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Figure 5 : Function Chain transforme les champs produit en caractéristiques (affinité de prix, fraîcheur et popularité) et les transmet, avec le score sémantique et la note, à un modèle XGBoost.</span>
  </span>
</p>
<p>Au-delà de XGBoost, vous pouvez utiliser <code translate="no">rerank_model</code> pour appeler un modèle ou service de reclassement de texte pris en charge, comme un cross-encoder, Voyage AI ou Cohere. Ces modèles lisent ensemble la requête et le texte de chaque candidat, ce qui leur permet de déterminer plus précisément quel passage répond réellement à la question.</p>
<p>Les deux types de modèles répondent à des besoins différents. XGBoost est mieux adapté pour combiner des caractéristiques métier structurées, tandis que les modèles de reclassement de texte se concentrent sur la qualité de correspondance entre le contenu et la requête. Choisissez les fonctions et les modèles qui correspondent à votre objectif de classement.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Choisir quand le reclassement s'exécute : L0, L1 ou L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>En plus de choisir comment noter un candidat, Function Chain vous permet de choisir quand le noter. Une recherche Milvus s'exécute par étapes : chaque QueryNode recherche dans ses segments et combine leurs résultats, puis le Proxy combine les résultats de tous les QueryNodes. Function Chain peut se rattacher à trois points de ce flux :</p>
<table>
<thead>
<tr><th>Étape</th><th>Où elle s'exécute</th><th>Utilisation</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>Sur chaque segment, avant que le QueryNode ne combine les résultats des segments</td><td>Reclassez les candidats tôt pour que les signaux métier décident lesquels survivent, ou notez avec XGBoost.</td></tr>
<tr><td>L1</td><td>Sur chaque QueryNode, après qu'il a combiné les résultats de ses segments</td><td>Réordonnez ou réduisez les candidats localement avant de les envoyer en amont. Nécessite Milvus 3.0.1 ou ultérieur.</td></tr>
<tr><td>L2</td><td>Dans le Proxy, après que les résultats de tous les QueryNodes sont combinés</td><td>Appliquez le classement final multi-signaux ou appelez un modèle de reclassement externe.</td></tr>
</tbody>
</table><p>L0 et L1 s'exécutent avant que Milvus ne combine les résultats globalement, et Milvus re-trie les candidats par <code translate="no">$score</code> après chacune d'elles. Introduire un score métier à un stade plus précoce peut donc modifier les candidats qui atteignent le Top-K final. Repensez au bureau E : si son prix et sa note doivent le placer dans le top trois, ces signaux doivent s'appliquer pendant que E est encore dans le pool.</p>
<p>L2 s'exécute après que Milvus a combiné les résultats. Il affine le classement sur le pool de candidats combiné, qui peut être plus grand que le Top-K final, mais il ne peut pas récupérer les candidats éliminés à un stade antérieur. Pour la plupart des politiques de classement, une simple chaîne L2 suffit. Utilisez L0 ou L1 lorsqu'un signal doit changer quels candidats survivent.</p>
<p><strong>Pour la règle de fraîcheur et le scoring XGBoost natif ci-dessus, Milvus effectue le calcul sur le serveur.</strong> L'application envoie une seule requête de recherche avec une Function Chain et reçoit des résultats reclassés. <strong>Si vous utilisez une API de re-ranking externe, Milvus effectue cet appel pour le compte de l'application.</strong> L'application envoie toujours une requête, mais l'appel externe ajoute sa propre latence réseau et son coût d'inférence.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Figure 6 : L'orchestration côté application nécessite un service de re-ranking distinct et un aller-retour supplémentaire. Avec Function Chain, l'application envoie une seule requête de recherche et Milvus renvoie des résultats reclassés.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain ou un ranker intégré ?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Si vous utilisez déjà une fonction de re-ranking Milvus, comme le Weighted, RRF, Decay, Boost ou Model Ranker, elle continue de fonctionner. Un ranker intégré est le choix le plus simple lorsqu'une stratégie standard couvre vos besoins. Function Chain est conçu pour les cas où le classement dépasse une seule étape :</p>
<ul>
<li><p>Vous souhaitez combiner plusieurs signaux en séquence, comme la fraîcheur, la popularité et le score sémantique.</p></li>
<li><p>Vous souhaitez un scoring métier ou un modèle de re-ranking externe après la fusion de la <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">recherche hybride</a> (Milvus 3.0.3 ou version ultérieure).</p></li>
<li><p>Vous souhaitez réévaluer ou réduire les candidats tôt, à L0 ou L1, ou les scorer avec XGBoost.</p></li>
</ul>
<p>Quelques règles s'appliquent. Function Chain nécessite Milvus 3.0 ou version ultérieure. Dans une requête de recherche ordinaire, elle ne peut pas être combinée avec un ranker intégré, un itérateur de recherche ou <code translate="no">order_by</code>. Et contrairement au Decay Ranker, <code translate="no">fn.decay</code> renvoie uniquement le facteur de décroissance, vous devez donc le combiner vous-même avec <code translate="no">$score</code> via <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Choisir entre Function Chain et les fonctions de re-ranking</a> montre comment convertir un ranker existant.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Au-delà de la recherche e-commerce<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain s'applique dès lors que des signaux au-delà de la similarité sémantique doivent aider à ordonner les résultats. Dans la recherche d'actualités et de communauté, l'heure de publication, la qualité du contenu et la popularité aident à classer les publications.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Figure 7 : Recherche d'actualités qui classe les articles par récence, popularité et correspondance avec les intérêts du lecteur.</span>
  </span>
</p>
<p>Dans une base de connaissances d'entreprise, la version du document, la date de mise à jour et la crédibilité de la source peuvent compter autant que la pertinence sémantique.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Figure 8 : Recherche dans une base de connaissances où deux guides sont également pertinents, et la version la plus récente doit être classée en premier.</span>
  </span>
</p>
<p>Pour la récupération d'outils d'agent, le classement peut pondérer le moment où chaque outil s'applique, son taux de succès historique et son coût d'appel. Pour la récupération en mémoire, la récence d'un enregistrement et son degré de relation avec la tâche en cours comptent davantage. Dans tous ces scénarios, la récupération fournit les candidats, tandis que les caractéristiques métier et les modèles décident de l'ordre final.</p>
<p>Vous pouvez comparer le classement sémantique seul au re-ranking basé sur des signaux directement dans la démo de recherche e-commerce : <a href="https://demos.milvus.io/function-chain-rerank/">essayez la démo Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Conclusion<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La recherche sémantique trouve ce qui est pertinent. Function Chain vous permet de décider ce qui vient en premier, en utilisant les signaux que votre entreprise suit déjà, dans la même requête de recherche. Commencez par une règle simple comme la fraîcheur, passez à XGBoost lorsque les signaux se multiplient, et choisissez l'étape selon qu'un signal doit décider quels candidats survivent ou seulement comment les résultats finaux sont ordonnés.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Essayez Function Chain sur votre propre recherche<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Essayez la démo Function Chain</a> pour voir comment les signaux métier modifient le classement.</p></li>
<li><p>Suivez <a href="https://milvus.io/docs/get-started-with-function-chain.md">Commencer avec Function Chain</a> pour construire votre première chaîne, et consultez la <a href="https://milvus.io/docs/function-chain-reference.md">Référence Function Chain</a> pour chaque opérateur et règle d'étape.</p></li>
<li><p>Rejoignez la <a href="https://milvus.io/slack">communauté Milvus Slack</a> pour partager votre configuration de classement et poser des questions.</p></li>
<li><p><a href="https://milvus.io/office-hours">Réservez une session gratuite Milvus Office Hours</a> pour discuter de vos besoins en classement avec nos ingénieurs.</p></li>
</ul>
