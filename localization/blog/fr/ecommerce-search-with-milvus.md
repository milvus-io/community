---
id: ecommerce-search-with-milvus.md
title: >-
  <h1>Comment construire un moteur de recherche e-commerce de niveau production
  avec Milvus</h1>
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: >-
  Apprenez à créer un moteur de recherche e-commerce prêt pour la production
  avec Milvus en utilisant la recherche multimodale, le filtrage, le
  reclassement et l'agrégation.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>Le commerce électronique est l’un des cas d’utilisation les plus exigeants pour les moteurs de recherche, nécessitant un large éventail de capacités. D’un côté, les acheteurs s’attendent à trouver les bons produits en une fraction de seconde, même parmi un catalogue de millions d’articles. De l’autre, les marchands veulent aider les acheteurs à trouver ce dont ils ont besoin tout en mettant en avant les produits qu’ils souhaitent promouvoir. Décider quels produits afficher et dans quel ordre implique de peser la pertinence, le prix, les évaluations clients et une multitude d’autres considérations commerciales.</p>
<p>Répondre à ces exigences à grande échelle présente quatre défis clés pour les équipes de recherche e-commerce. Milvus y répond en combinant récupération, filtrage, reclassement et agrégation dans un seul moteur.</p>
<table>
<thead>
<tr><th><strong>Défi de la recherche e-commerce</strong></th><th><strong>Comment Milvus aide</strong></th></tr>
</thead>
<tbody>
<tr><td>Les acheteurs expriment souvent ce qu’ils veulent avec quelques mots-clés ou une photo téléchargée.</td><td><strong>La recherche multimodale</strong> permet aux acheteurs de rechercher des photos de produits à l’aide de texte ou d’une image. Pour les requêtes textuelles, la recherche hybride peut également faire correspondre des mots-clés dans les titres de produits.</td></tr>
<tr><td>Des règles de filtrage strictes sont souvent nécessaires pour exclure les produits de la mauvaise catégorie ou présentant les mauvais attributs.</td><td><strong>Les filtres d’attributs et de texte</strong> peuvent restreindre les résultats par catégorie, appliquer une limite de largeur ou exiger une phrase dans la description du produit.</td></tr>
<tr><td>Le classement implique souvent des règles métier complexes qui prennent en compte la pertinence ainsi que le prix, les évaluations clients et la date de mise en ligne.</td><td><strong>Function Chain</strong> calcule les signaux métier et les transmet à un modèle de classement avec le score de pertinence.</td></tr>
<tr><td>Le nombre de marques et les prix de départ doivent refléter les filtres actuels de l’acheteur.</td><td><strong>L’agrégation de recherche</strong> regroupe les candidats filtrés par marque et calcule le nombre et le prix minimum de chaque groupe.</td></tr>
</tbody>
</table>
<p>Voyons ce qui se passe lorsqu’un acheteur saisit <em>bureau compact en noyer foncé</em> dans la barre de recherche propulsée par Milvus sur le site Web d’un détaillant de meubles.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Recherche dans les photos et les titres de produits<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Considérons le <em>Timbermark Custom Walnut Studio Desk</em> (SKU 101) dans le catalogue du magasin. Son titre contient <em>walnut</em> et <em>desk</em>, mais ne dit pas grand-chose sur la teinte sombre de la finition. C’est là que la photo du produit intervient.</p>
<p>Un modèle de type CLIP mappe le texte et les images dans un espace vectoriel partagé, afin que les acheteurs puissent rechercher dans le même index de photos de produits avec une description ou une image téléchargée.</p>
<p>Dans notre exemple, nous encodons les photos des produits lors du chargement du catalogue et le texte de l’acheteur au moment de la recherche. Milvus compare le vecteur de requête avec les plongements des photos et utilise BM25 pour rechercher dans les titres de produits.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Récupération de la photo et du titre du produit pour un bureau compact en noyer foncé" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Récupération de la photo et du titre du produit pour un bureau compact en noyer foncé</span>
  </span>
</p>
<p>BM25 et la similarité cosinus utilisent des échelles de score différentes. La fusion de rangs réciproques (RRF) combine les résultats en fonction de la position de chaque produit dans les deux listes.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Filtrage par catégorie, attributs de produit et texte<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La recherche e-commerce nécessite souvent un filtrage précis par catégorie de produit et par attributs tels que la taille et le matériau. Milvus prend en charge plusieurs façons d'appliquer ces filtres lors de la récupération, selon la manière dont les informations produit sont stockées dans le catalogue.</p>
<table>
<thead>
<tr><th><strong>Filtre</strong></th><th><strong>Cas d'utilisation</strong></th><th><strong>Exemple</strong></th></tr>
</thead>
<tbody>
<tr><td>Scalar</td><td>Catégories et étiquettes</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Spécifications du produit</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Mots-clés dans les descriptions</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Expressions dans les descriptions</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Supposons que l'acheteur ne dispose que de 120 cm d'espace pour un bureau. Avec les dimensions stockées dans un champ JSON, un simple filtre de plage sur la largeur élimine tout ce qui est plus large.</p>
<p>Le matériau est un peu plus délicat. Certains vendeurs le précisent dans un champ dédié, tandis que d'autres ne le mentionnent que dans la description du produit.</p>
<p>Pour un acheteur recherchant un <em>bureau en bois massif</em>, un filtre par mot-clé peut renvoyer un <em>bureau stratifié avec pieds en bois massif</em>. La description contient bien les trois mots, mais <em>bois massif</em> ne décrit que les pieds. Un filtre d'expression vérifie également l'ordre et l'espacement des mots, ce qui exclut cette annonce dans cet exemple.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Correspondance par mot-clé et par expression pour les bureaux en bois massif</span>
  </span>
</p>
<p>Le paramètre <code translate="no">slop</code> limite la distance à laquelle les mots peuvent s'écarter de leurs positions dans une correspondance exacte. Le définir sur 2 permet également des descriptions telles que <em>bureau de télétravail en bois massif</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Reclassement des produits avec des signaux métier<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lorsque deux bureaux correspondent également bien à la requête, le moins cher doit-il être mieux classé que celui qui a de meilleurs avis ?</p>
<p>Supposons que le détaillant ait entraîné un modèle XGBoost pour arbitrer ce compromis. Avec Function Chain, Milvus prépare les entrées et exécute le modèle sur le serveur pendant la recherche.</p>
<p>Le modèle utilise cinq entrées, dont le score de similarité sémantique et la note des clients. Function Chain calcule les trois autres à partir des données du catalogue.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Cinq entrées pour le modèle de reclassement XGBoost</span>
  </span>
</p>
<ul>
<li><strong>Popularité</strong> combine les clics et les ventes des 30 derniers jours, avec un poids distinct pour chacun.</li>
<li><strong>Affinité de prix</strong> favorise les prix plus bas. Dans la démo, cette caractéristique diminue linéairement jusqu'à 0,5 à 500 $ puis reste constante au-dessus de ce prix.</li>
<li><strong>Fraîcheur</strong> attribue un score plus élevé aux annonces plus récentes.</li>
</ul>
<p>Les trois premiers appels <code translate="no">.map()</code> calculent ces caractéristiques. Le dernier appel transmet les cinq entrées à XGBoost et écrit la prédiction du modèle dans <code translate="no">$score</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>Lorsqu'il est classé uniquement par similarité sémantique, le bureau à 7 999 $ (SKU 101) arrive en premier.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Classements des bureaux par similarité sémantique et après reclassement XGBoost</span>
  </span>
</p>
<p>Une fois que XGBoost prend en compte le prix, les notes des clients et d'autres signaux métier, ce bureau passe à la sixième position, et le bureau à 155,90 $ (SKU 102) passe de la deuxième à la première.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Comment Function Chain facilite la maintenance de la logique de classement</h3><p>Dans le flux de travail natif Learning to Rank d'Elasticsearch, la requête de recherche référence le modèle déployé par son ID. Pour vérifier comment une caractéristique comme la popularité est calculée, les développeurs doivent consulter son modèle de requête dans la configuration du modèle.</p>
<p>Avec Milvus, les développeurs peuvent voir comment les clics et les ventes sont combinés en un score de popularité et comment ce score est transmis à XGBoost, le tout au sein de la même Function Chain. Cela rend la logique de classement plus facile à comprendre et à maintenir. Le reclassement XGBoost avec Function Chain est intégré à Milvus open source.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Construction de filtres de marque avec l'agrégation de recherche<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sur la page de résultats pour <em>bureau compact en noyer foncé</em>, la barre latérale aide les acheteurs à comparer les marques avant d'affiner leur recherche. Chaque nom de marque apparaît avec un nombre de correspondances et un prix de départ.</p>
<p>La liste des produits présente les bureaux les mieux classés, tandis que les filtres de marque résument un ensemble plus large de candidats. Pour la barre latérale, nous exécutons une recherche vectorielle distincte sur les photos des produits en utilisant les mêmes filtres de catégorie et d'attributs. <code translate="no">SearchAggregation</code> regroupe les candidats par marque.</p>
<p>Dans cet exemple, <code translate="no">TopHits(size=2)</code> conserve jusqu'à deux candidats par marque.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Pour Timbermark, le prix le plus bas des deux devient le prix de départ que les acheteurs voient dans la barre latérale.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Filtres de marque avec nombre de produits correspondants et prix de départ</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Comment Milvus réduit la latence de recherche de bout en bout<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dans une architecture de recherche e-commerce traditionnelle, l'application récupère souvent bien plus de produits qu'elle n'en affiche. Elle a besoin des données de chaque candidat pour calculer les comptages de facettes et préparer les entrées d'un service de notation distinct. À mesure que le pool de candidats s'élargit, le transfert de ces données entre les services consomme une plus grande part du budget de latence.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Flux de données dans la recherche e-commerce avec et sans réordonnancement et agrégation côté serveur</span>
  </span>
</p>
<p>Exécuter la récupération, le filtrage, le réordonnancement et l'agrégation dans Milvus maintient les résultats intermédiaires sur le serveur et élimine l'aller-retour vers un service de notation distinct.</p>
<p>Pour les équipes e-commerce, le temps gagné sur le transfert de données laisse plus de marge pour améliorer la qualité de la recherche. Elles peuvent utiliser ce temps pour évaluer un ensemble plus large de produits ou exécuter un modèle de classement plus sophistiqué tout en respectant le même objectif de latence.</p>
<h2 id="References" class="common-anchor-header">Références<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Démo interactive de réordonnancement e-commerce</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Dépôt source de la démo</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Référence de la chaîne de fonctions</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Correspondance par mots-clés</a>, <a href="https://milvus.io/docs/phrase-match.md">Correspondance par phrase</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">Champs JSON</a>, <a href="https://milvus.io/docs/json-operators.md">Opérateurs JSON</a>, <a href="https://milvus.io/docs/json-indexing.md">Indexation JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Référence de l'agrégation de recherche</a></li>
</ul>
