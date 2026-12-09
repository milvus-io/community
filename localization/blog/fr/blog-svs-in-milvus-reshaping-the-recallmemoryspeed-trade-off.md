---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS dans Milvus : Redéfinir le compromis rappel–mémoire–vitesse'
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana avec la compression LeanVec surpasse HNSW SQ8 en QPS et en latence
  à 95 % de rappel, poursuit sa progression jusqu'à 98 % et 99 % de rappel là où
  HNSW SQ8 s'effondre, et y parvient plus rapidement que HNSW FP16 — avec une
  empreinte mémoire qui maîtrise votre facture à grande échelle.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Chaque index vectoriel de production impose le même compromis au moment de la recherche : <strong>un recall élevé, une faible empreinte mémoire et des requêtes rapides</strong> — il est rare d'avoir les trois à la fois. Augmentez le recall, et vous le payez généralement, en mémoire (en abandonnant la compression) ou en latence (vous élargissez la fenêtre de recherche jusqu'à ce que le débit s'effondre). Et c'est déjà rien que pour la recherche — la construction de l'index est un coût en soi, surtout pour les index de graphes. Le <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guide d'optimisation des coûts</a> de Milvus expose ce compromis clairement : pour les charges de travail sensibles au coût, il recommande <code translate="no">IVF_SQ8</code> pour son économie de mémoire d'environ 4×, et désigne HNSW comme le choix gourmand en mémoire auquel recourir « seulement lorsque la latence importe plus que le coût ».</p>
<p>Mais de nombreuses charges de travail de production <em>ont</em> besoin de la vitesse et du recall de la classe HNSW — les pipelines RAG, la recherche agentique et les systèmes de recommandation sont tous sensibles à ce qui manque dans le top-k, et veulent de plus en plus pousser le recall au-delà des ~95 % que le HNSW quantisé atteint confortablement. La méthode habituelle pour atténuer le coût mémoire de HNSW est la quantification scalaire : <code translate="no">HNSW_SQ</code> (propulsé par <a href="https://github.com/facebookresearch/faiss">Faiss</a>) avec <code translate="no">SQ8</code> quantifie chaque dimension sur 8 bits, ce qui offre une recherche rapide avec un recall d'environ 95 % pour une fraction de la mémoire pleine précision. C'est la référence haute performance pragmatique que la plupart des équipes adoptent — et c'est celle qui commence à se fissurer dès que vous avez besoin de plus de 95 % de recall.</p>
<p><strong>SVS Vamana</strong>, un nouvel index de Milvus construit sur la bibliothèque <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> d'Intel, change la donne. Avec la compression <strong>LeanVec</strong> activée — nous appellerons cela <strong>SVS LeanVec</strong> — sa courbe recall-vs-QPS se situe au-dessus de HNSW SQ8 et de HNSW FP16 sur toute la plage de fonctionnement — un débit plus élevé et une latence plus faible pour un recall donné, l'avance se creusant à mesure que l'on pousse le recall plus haut, tout en restant très loin du coût mémoire de FP16. Il <strong>déplace significativement</strong> le compromis recall / mémoire / performance que la plupart des équipes considèrent comme figé.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10 : SVS LeanVec mène sur le débit (à gauche, plus haut est mieux) et la latence (à droite, plus bas est mieux) sur toute la plage de recall.</em></p>
<p>Cet article parcourt ce que font réellement SVS Vamana et LeanVec, pourquoi la mémoire est l'axe qui décide de votre facture, puis montre les chiffres sur quatre jeux de données selon les métriques qui comptent en production : <strong>requêtes par seconde, latence P99, temps de chargement, empreinte mémoire, et celle qui les relie toutes, le débit par gigaoctet.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Pourquoi ce compromis est en réalité un problème de coût<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le <strong>recall, la mémoire et la vitesse</strong> sont liés parce que tout revient au coût. Pour un index vectoriel en mémoire, c'est la mémoire qui fait grimper la facture — ce même <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guide d'optimisation des coûts</a> y place <strong>85 à 90 %</strong> de vos dépenses, puisque c'est le maintien des vecteurs et de leur graphe en RAM qui rend la recherche rapide. Les leviers sont donc simples :</p>
<ul>
<li><strong>Compresser davantage</strong> → moins cher, mais le recall diminue à moins d'élargir la recherche.</li>
<li><strong>Élargir la recherche</strong> → le recall se rétablit, mais la latence et le coût par requête augmentent.</li>
<li><strong>Stocker en pleine précision</strong> → le recall est facile, mais la mémoire — et la facture — gonflent.</li>
</ul>
<p>À 95 % de recall, vous pouvez échapper à ce piège avec HNSW SQ8. Au-delà de 95 %, le HNSW quantisé vous force à revenir vers un stockage pleine précision ou vers des recherches trop larges pour être pratiques. SVS LeanVec compresse <em>ce que vous traversez</em> de manière très agressive tout en gardant <em>ce avec quoi vous réordonnez</em> suffisamment fidèle pour retrouver la précision — et il le fait avec des vecteurs quantisés partout, jamais de copie pleine précision. Voici comment.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Qu'est-ce que SVS Vamana ?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana s'appuie sur un <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>graphe Vamana</strong></a> — le même graphe de proximité en mémoire qui est derrière <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, élagué pour que la recherche « saute » vers la requête en quelques bonds à longue portée au lieu de ramper de voisin en voisin. Cela suffit déjà à en faire un index de graphe solide. Ce qui le rend convaincant pour une production à mémoire contrainte, c'est la compression qui vient se superposer : <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec : réduction de dimensionnalité <em>et</em> quantification, ensemble<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> compresse les vecteurs de deux manières à la fois :</p>
<ul>
<li><strong>Réduction de dimensionnalité.</strong> Chaque vecteur reçoit une projection linéaire vers une fraction de sa dimensionnalité d'origine — la moitié, un quart, un sixième, selon ce que vous configurez. Le graphe Vamana est construit et recherché sur cette représentation <strong>primaire</strong> réduite, de sorte que la plupart des calculs de distance pendant la traversée se font dans un espace beaucoup plus petit.</li>
<li><strong>Quantification.</strong> Les vecteurs primaires réduits et une copie <strong>secondaire</strong> de pleine dimension sont tous deux compressés avec <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (quantification vectorielle localement adaptative) — généralement <strong>4 bits</strong> par dimension pour la structure primaire qui fait le gros du travail pendant la traversée, et <strong>8 bits</strong> par dimension pour la structure secondaire utilisée pour réordonner les candidats finaux et retrouver la précision perdue lors de la réduction de dimensionnalité. Notez que la copie secondaire est <em>de pleine dimension mais toujours quantifiée</em> — LeanVec ne conserve jamais de copie float32 en pleine précision. Cette copie secondaire à 8 bits par dimension est déjà environ 4× plus petite que l'embedding float32 d'origine ; elle n'est « haute fidélité » que par rapport à la primaire agressivement compressée, pas en pleine précision.</li>
</ul>
<p>Voici l'intuition clé, et le mécanisme derrière chaque chiffre ci-dessous. SQ8 réduit chaque dimension à 8 bits, mais continue de chercher sur le vecteur <em>de pleine dimension</em> à <em>chaque saut</em>. LeanVec recherche un vecteur <em>beaucoup plus petit, de dimension inférieure</em> à chaque saut, puis réordonne le petit ensemble de candidats survivants par rapport à la copie secondaire de pleine dimension (mais toujours en 8 bits). Moins de données traversent la mémoire sur le chemin critique, et même la passe de réordonnancement ne touche jamais un vecteur pleine précision — c'est ainsi qu'il est simultanément plus rapide, plus compact, <em>et</em> en haut de la courbe de recall.</p>
<p>Par défaut, LeanVec utilise un mode <strong>hors distribution (OOD)</strong> qui apprend <em>deux</em> projections — une pour les vecteurs de base, une pour les requêtes — plutôt que la projection partagée unique de la construction plus simple en distribution (ID). Cette flexibilité supplémentaire brille lorsque les requêtes et les vecteurs indexés suivent des distributions différentes (le texte-à-image intermodal étant le cas canonique), et elle aide aussi en distribution. OOD coûte un peu plus de temps de construction, donc vous pouvez passer à la construction ID lorsque la vitesse de construction importe davantage ; nous mesurons les deux.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Essayer dans Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Voilà pour le mécanisme — voici comment le mettre en pratique. La création de l'index ressemble à n'importe quel autre index Milvus :</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>Au moment de la recherche, <code translate="no">search_window_size</code> contrôle le compromis recall/latence, exactement comme <code translate="no">ef</code> le fait pour HNSW. De plus, <code translate="no">search_buffer_capacity</code> doit être au moins égal à <code translate="no">search_window_size</code>.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>Consultez la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentation de l'index SVS Vamana</a> pour la référence complète des paramètres — réglage de la construction du graphe, OOD, et les autres types de stockage (FP32, FP16, SQ8 pour SVS Vamana non compressé ; LVQ4x0/LVQ4x4/LVQ4x8 pour la quantification LVQ sans réduction de dimensionnalité).</p>
<p><strong>Activer SVS.</strong> Le support de SVS n'est pas activé dans les images Milvus par défaut ; pour l'essayer, compilez donc Milvus depuis les sources avec <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code>.</p>
<p><strong>Choisir un type de stockage.</strong> <code translate="no">LeanVec4x8</code> est un bon choix par défaut — réduction de dimensionnalité plus LVQ 4 bits/8 bits — et c'est ce que nous comparons ici. À partir de là :</p>
<ul>
<li>Vous voulez <strong>plus de recall / une fidélité plus élevée</strong> (au prix d'un peu de mémoire) ? Utilisez LVQ <em>sans</em> réduction de dimensionnalité (<code translate="no">LVQ4x8</code>), ou augmentez la dimension LeanVec (le suffixe <code translate="no">_N</code> dans la chaîne de fabrique).</li>
<li>Vous voulez une <strong>empreinte plus petite</strong> (au prix d'un peu de recall) ? Allez plus agressif — une dimension LeanVec plus faible, une secondaire en 4 bits (<code translate="no">LeanVec4x4</code>), ou une LVQ 4 bits sans secondaire (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Pas sur Intel ?</strong> Utilisez <code translate="no">FP16</code> ou <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Le dispositif<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous avons comparé SVS LeanVec (stockage <code translate="no">LeanVec4x8</code> — primaire en 4 bits, secondaire en 8 bits — avec et sans OOD, pour plusieurs tailles de fenêtre de recherche) à l'index <code translate="no">HNSW_SQ</code> de Milvus basé sur Faiss, dans ses deux modes de stockage par quantification scalaire <code translate="no">FP16</code> et <code translate="no">SQ8</code>, sur quatre combinaisons jeu de données/échelle :</p><table>
<thead>
<tr><th><strong>Jeu de données</strong></th><th><strong>Dimensions</strong></th><th><strong>Vecteurs</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Pour chaque jeu de données, nous avons balayé les paramètres de recherche de chaque index sur une plage de valeurs de rappel — en traçant les courbes complètes rappel vs QPS — à la fois à <strong>k=10 et k=100</strong>. Nous avons mesuré <strong>le temps de chargement de l’index</strong>, <strong>le nombre de requêtes par seconde (QPS)</strong> et <strong>la latence P99</strong>, avec une concurrence fixe de 100 threads clients.</p>
<p>Nous utilisons le mode <strong>FP16 16 bits</strong> de HNSW comme référence lourde plutôt que le FP32 non compressé sur 32 bits. Le FP32 stocke deux fois plus d’octets par vecteur (≈2× la mémoire du FP16) sans gain de débit de recherche et avec un rappel essentiellement identique ; le FP16 est donc le HNSW plus solide et plus compétitif en coût à comparer — l’avance mémoire de SVS sur le HNSW FP32 simple ne serait que plus grande.</p>
<p><strong>Détails de configuration.</strong> Les builds SVS utilisaient un graphe Vamana avec un degré maximal de 64 (fenêtre de construction 200) et une dimension LeanVec de 256 (Cohere, OpenAI) / 512 (Bioasq) ; HNSW utilisait M=32 (jusqu’à <code translate="no">2M = 64</code> voisins par nœud dans sa couche de base) et efConstruction=200 — le graphe Vamana monocouche de SVS avec un degré maximal de 64 correspond donc à la connectivité de la couche de base de HNSW. Tous les index utilisaient la métrique <strong>COSINE</strong>. Nous avons tout exécuté avec <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a> : Milvus sur un serveur AWS <code translate="no">r8id.4xlarge</code> (16 vCPU, Intel Xeon 6, 128 GiB de RAM, 950 GB de SSD NVMe), piloté par un client <code translate="no">c8i.4xlarge</code> (16 vCPU, Intel Xeon 6). Milvus 3.0 (pré-version, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">La vue d’ensemble complète Rappel–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La figure de l’introduction correspond à Cohere ; la même tendance se confirme sur les quatre jeux de données et sur toute la plage de rappel. Les tableaux et figures qui suivent sont à k=10 ; nous avons également évalué k=100, ce qui raconte la même histoire — SVS LeanVec en tête sur toute la plage de rappel. Les chiffres SVS utilisent LeanVec avec OOD activé. OOD améliore le débit de requêtes par rapport à la variante in-distribution (ID), plus rapide à construire — un léger avantage à ~95% de rappel, qui s’élargit à des cibles plus élevées (et encore plus sur des données cross-modales) — en échange d’un temps de construction supplémentaire (voir Temps de chargement). La comparaison globale tient dans les deux cas ; les marges présentées ici sont avec OOD activé. Commençons par un point de fonctionnement courant — autour de 95% de rappel — où SVS LeanVec dépasse déjà HNSW SQ8, la configuration HNSW la plus économique, sur <strong>chaque jeu de données</strong>, à la fois en <strong>QPS</strong> et en latence P99 :</p>
<table>
<thead>
<tr><th><strong>Jeu de données</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Gain QPS</strong></th><th><strong>Réduction de latence</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8 723</td><td>21,15 ms</td><td><strong>12 233</strong></td><td><strong>16,08 ms</strong></td><td>×1,40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3 637</td><td>42,93 ms</td><td><strong>6 691</strong></td><td><strong>26,54 ms</strong></td><td>×1,84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7 367</td><td>23,95 ms</td><td><strong>10 828</strong></td><td><strong>17,83 ms</strong></td><td>×1,47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3 610</td><td>42,50 ms</td><td><strong>6 595</strong></td><td><strong>26,65 ms</strong></td><td>×1,83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Toutes les valeurs de rappel sont calibrées à 95% à k=10 ; concurrence = 100.</em></p>
<p><strong>Principaux résultats :</strong></p>
<ul>
<li>Jusqu’à <strong>×1,84 de QPS en plus</strong> et <strong>jusqu’à −38% de latence P99</strong> par rapport à HNSW SQ8, au même rappel de 95%.</li>
<li>Les gains sont les plus importants sur les jeux de données de dimension supérieure et à plus grande échelle (Bioasq 1024D, OpenAI 5M) — précisément là où le coût de déplacement des vecteurs en pleine dimensionnalité à travers la mémoire se fait le plus sentir, et précisément là où la réduction de dimensionnalité de LeanVec est la plus rentable.</li>
<li>SVS LeanVec <strong>surpasse également HNSW FP16</strong> sur chaque jeu de données ici — même si FP16 stocke chaque dimension sur 16 bits sans aucune réduction de dimensionnalité.</li>
</ul>
<p>Mais 95% n’est qu’un point sur la courbe — et <strong>l’avantage de SVS augmente à mesure que l’on exige un rappel plus élevé.</strong> Comme le montre la figure d’introduction, le débit de SVS LeanVec diminue doucement lorsque le rappel augmente, tandis que celui de HNSW SQ8 quantifié chute brutalement. Les chiffres de Cohere-1M rendent cette divergence concrète :</p>
<table>
<thead>
<tr><th><strong>Cible de rappel</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8 723</td><td>21,15 ms</td><td><strong>12 233</strong></td><td><strong>16,08 ms</strong></td></tr>
<tr><td>98%</td><td>5 266</td><td>32,44 ms</td><td><strong>10 167</strong></td><td><strong>18,45 ms</strong></td></tr>
<tr><td>99%</td><td>1 590</td><td>86,23 ms</td><td><strong>7 252</strong></td><td><strong>24,59 ms</strong></td></tr>
</tbody>
</table>
<p>L’avantage de SVS <strong>passe de ×1,4 à 95% de rappel, à ×1,9 à 98%, et à ×4,6 à 99%.</strong> À 99%, le débit de HNSW SQ8 s’est effondré pour tomber à environ un <strong>cinquième</strong> de sa valeur à 95%, et sa latence P99 a plus que <strong>quadruplé</strong> — la fenêtre de recherche dont il a besoin sur des vecteurs quantifiés est aussi large — tandis que SVS LeanVec a beaucoup moins cédé.</p>
<p>La même tendance se confirme sur tous les jeux de données, et sur les plus grands, de dimension supérieure, elle est encore plus marquée : <strong>avec les réglages de recherche utilisés ici, le débit de HNSW SQ8 s’effondre à l’approche du sommet de la plage de rappel</strong>, plafonnant sous les cibles les plus élevées sur OpenAI-500K, OpenAI-5M et Bioasq. OpenAI-5M le montre clairement :</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10 : SVS LeanVec mène en débit (à gauche) et en latence (à droite) sur toute la plage de rappel ; HNSW SQ8 reste derrière tout du long, et HNSW FP16 ne comble l’écart qu’aux très hauts niveaux de rappel (plus de détails ci-dessous).</em></p>
<p>Il reste donc <strong>HNSW FP16</strong> comme alternative de plus haute fidélité — mais elle porte le coût mémoire complet de 16 bits par dimension de HNSW, et SVS l’égale ou la dépasse même dans ce cas :</p>
<ul>
<li><strong>Cohere 1M, 99% :</strong> SVS LeanVec tient 7 252 QPS contre 4 873 pour FP16 — soit une <strong>avance de 49% en QPS et une latence P99 inférieure de 28%</strong>.</li>
<li><strong>OpenAI 500K, 99% :</strong> SVS LeanVec : 4 523 QPS / 35,95 ms de P99 contre 3 868 QPS / 42,14 ms pour FP16 — en tête sur les deux.</li>
<li><strong>OpenAI 5M, 99% :</strong> l’unique cas où FP16 l’emporte (1 186 QPS / 114,28 ms contre 1 011 QPS / 131,44 ms). L’agressive réduction de dimensionnalité ×6 que nous avons utilisée nécessite une large fenêtre de recherche à cette échelle. SVS LeanVec expose précisément la dimension LeanVec pour cela — une réduction plus douce (÷3 ou ÷4 au lieu de ÷6) échange une partie de la mémoire contre de la vitesse, et c’est le premier réglage que nous tournerions ici.</li>
</ul>
<p>Nous signalons volontairement cette exception unique : sur OpenAI-5M, tout en haut de la plage, FP16 prend légèrement l’avantage — c’est un paramètre de dimension LeanVec réglable, pas une limite fondamentale. Partout ailleurs, sur toute la plage de rappel, <strong>la courbe de SVS LeanVec reste en tête.</strong></p>
<p><strong>Bioasq est tout simplement un jeu de données difficile :</strong> avec le degré maximal de graphe utilisé ici, aucun index n’atteint un rappel de 0,99 — pas même HNSW FP16 — mais sur la plage qu’il peut couvrir, SVS LeanVec reste en tête en débit et va plus loin en rappel que HNSW SQ8.</p>
<p>Ces chiffres sont le résultat de bout en bout de la pile complète SVS LeanVec — le graphe Vamana, la réduction de dimensionnalité LeanVec et le raffinement intégré avec la quantification LVQ, dans une implémentation optimisée pour x86 — et non une tentative d’isoler la contribution de chaque composant. Ce qui compte en pratique, c’est l’effet combiné, et ces chiffres le reflètent.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">La vue d’ensemble TCO : mémoire et débit par GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La vitesse ne fait que la moitié de l’histoire ; l’autre moitié, c’est ce qu’il en coûte pour maintenir cette vitesse en ligne — et comme nous l’avons noté au début, c’est la mémoire qui représente l’essentiel de la facture. L’empreinte approximative par vecteur est facile à estimer (à la dimension <em>d</em>) : HNSW FP16 stocke environ 2·<em>d</em> octets, HNSW SQ8 environ <em>d</em>, et <code translate="no">LeanVec4x8</code> environ <em>d</em>/4 + <em>d</em> — SVS devrait donc se situer nettement sous FP16 et près de SQ8. En plus de cela, chaque index de graphe stocke des listes de voisins par nœud (≈ degré sortant × 4 octets/nœud — le degré Vamana, ou 2·M pour HNSW) : un coût indépendant de la dimension, qui compte davantage à faible <em>d</em> et s’estompe en haute dimension avec un M modeste.</p>
<p>Voici ce que nous avons réellement mesuré : la <strong>mémoire résidente de l’index chargé pendant qu’il répond aux requêtes</strong> — le chiffre qui détermine votre coût récurrent dans Milvus, car c’est ce que chaque QueryNode conserve en RAM, ce qui décide du nombre de vecteurs pouvant tenir par nœud et se multiplie avec chaque réplica que vous chargez.</p>
<table>
<thead>
<tr><th><strong>Jeu de données</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1,7 GiB</td><td>0,97 GiB</td><td><strong>1,1 GiB</strong></td><td>×0,65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2,2 GiB</td><td>1,2 GiB</td><td><strong>1,5 GiB</strong></td><td>×0,68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1,6 GiB</td><td>0,84 GiB</td><td><strong>0,91 GiB</strong></td><td>×0,57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15,6 GiB</td><td>8,4 GiB</td><td><strong>9,0 GiB</strong></td><td>×0,58</td></tr>
</tbody>
</table>
<p><em>Mémoire résidente de l’index vectoriel chargé et actif sur le QueryNode (métrique</em> <code translate="no">_vector_index_</code> <em>rapportée par Milvus), mesurée sur l’hôte de benchmark. Configuration SVS :</em> <code translate="no">_LeanVec4x8_</code><em>, dimension LeanVec = 256 (Cohere / OpenAI) et 512 (Bioasq).</em></p>
<p>Une remarque sur le transitoire : le chargement d’un index dans un QueryNode nécessite brièvement plus que son empreinte résidente, pendant que le segment est amené en mémoire — mais cette surcharge est proportionnellement similaire pour les trois index, donc le classement est inchangé : le pic de SVS LeanVec pendant le chargement reste nettement en dessous de celui de HNSW FP16, ce qui correspond à son avantage d’empreinte en régime permanent.</p>
<p>Sur chaque jeu de données, <strong>l’empreinte en service de SVS LeanVec représente 57 à 68% de celle de HNSW FP16</strong> — tout en égalant ou dépassant FP16 en débit à chaque niveau de rappel — et se situe dans le même régime de faible mémoire que HNSW SQ8 (environ 10 à 20% de celui-ci), l’option la plus économique. C’est exactement l’intérêt : une vitesse de la classe de FP16, voire supérieure, avec une mémoire proche de celle de SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Débit par GiB : là où vitesse et coût se rejoignent</h3><p>Ce que cette empreinte vous apporte concrètement est plus clair lorsqu’on divise le débit par elle : <strong>le nombre de requêtes par seconde par GiB d’index</strong> — combien de débit chaque GiB de RAM vous achète. Plus c’est élevé, moins c’est cher. Voici les résultats à 99% de rappel, là où les histoires de mémoire et de vitesse se cumulent :</p>
<table>
<thead>
<tr><th><strong>Jeu de données</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2 866</td><td>1 639</td><td><strong>6 593</strong></td><td>×2,3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2 418</td><td><em>plafonne sous 99%</em></td><td><strong>4 970</strong></td><td>×2,1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>plafonne sous 99%</em></td><td><strong>112</strong></td><td>×1,5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS à 99% de rappel, concurrence 100) ÷ (mémoire résidente de l’index en GiB). Bioasq est omis ici — aucun index n’atteint 99% de rappel sur ce jeu de données (voir la note ci-dessus). SQ8 plafonne sous 99% sur les deux jeux de données OpenAI.</em></p>
<p><strong>SVS LeanVec fournit 1,5 à 2,3× plus de requêtes par seconde par GiB que HNSW FP16 à 99% de rappel.</strong> La métrique flatte SVS non par une astuce arithmétique, mais parce que SVS est le seul index ici qui soit à la fois <em>rapide</em> (numérateur) et <em>compact</em> (dénominateur) à haut rappel — FP16 est rapide mais gourmand en mémoire ; SQ8 est compact mais ne peut pas atteindre 99% sur la plupart des jeux de données. L’illustration la plus claire est OpenAI-5M : même si FP16 affiche un QPS brut légèrement <em>supérieur</em> (1 186 contre 1 011), SVS offre tout de même ~1,5× plus de débit par GiB, car il le fait dans 9,0 GiB au lieu de 15,6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Temps de chargement<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Encore une dimension pratique : <strong>le temps de construction et de chargement.</strong> Parce que LeanVec construit une structure plus petite et plus compressée, SVS LeanVec se charge aussi plus rapidement que HNSW — et son mode OOD optionnel permet d’échanger une partie de cette vitesse de construction contre de meilleures performances de requête, c’est pourquoi nous avons mesuré les deux réglages. Consultez la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentation SVS Vamana</a> pour plus de détails sur la désactivation du mode OOD afin d’accélérer la construction lorsque le débit de requêtes est moins critique.</p><table>
<thead>
<tr><th><strong>Jeu de données</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (sans OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0,70)</td><td>716 s (×0,97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0,78)</td><td>1 532 s (×1,94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0,63)</td><td>658 s (×1,06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6 270 s</td><td>7 650 s</td><td><strong>3 811 s</strong> (×0,61)</td><td>6 326 s (×1,01)</td></tr>
</tbody>
</table>
<p><em>Temps total de construction/chargement ; les valeurs × sont relatives à HNSW FP16. Les résultats de requête présentés ailleurs dans cet article utilisent la version OOD.</em></p>
<p>Deux tendances claires :</p>
<ul>
<li><strong>Avec OOD désactivé, SVS LeanVec se charge 22–39 % plus vite que HNSW sur chaque jeu de données testé</strong> — l’avantage direct de construire une structure plus petite, de dimension inférieure et quantifiée plus agressivement.</li>
<li><strong>Avec OOD activé, le tableau est contrasté</strong> — de à peu près à égalité avec HNSW (OpenAI-5M) à bien au-dessus sur Bioasq (~1,9× le temps de construction de HNSW FP16). OOD ajoute du travail au moment de la construction pour améliorer la représentation afin d’accélérer les requêtes — un véritable compromis.</li>
</ul>
<p>La conclusion est un choix entre les deux versions de LeanVec : <strong>LeanVec ID se construit beaucoup plus vite que HNSW et offre un débit de requêtes proche de celui de OOD à un rappel standard (~95 %)</strong>, tandis que <strong>OOD consacre plus de temps de construction pour creuser l’écart sur les requêtes — de plus en plus net aux cibles de rappel les plus élevées.</strong> Choisissez ID lorsque le temps de construction compte ou que les cibles de rappel sont modérées ; choisissez OOD lorsque vous voulez un débit maximal à rappel élevé.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Quel index devriez-vous réellement utiliser ?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Votre situation</strong></th><th><strong>À utiliser</strong></th><th><strong>Pourquoi</strong></th></tr>
</thead>
<tbody>
<tr><td>~95 % de rappel suffit, budget mémoire très serré</td><td>SVS LeanVec <em>ou</em> HNSW SQ8</td><td>Les deux sont économiques ; SVS offre plus de QPS et une latence plus faible au même rappel, et vous laisse de la marge pour augmenter le rappel plus tard sans repenser l’architecture.</td></tr>
<tr><td>Vous avez besoin de 98–99 % de rappel</td><td>SVS LeanVec</td><td>HNSW SQ8 soit s’effondre en débit, soit ne peut pas du tout se calibrer sur la cible ; SVS reste rapide et y parvient.</td></tr>
<tr><td>Vous utilisez actuellement HNSW FP16 pour un rappel élevé</td><td>SVS LeanVec</td><td>Égaler ou dépasser le QPS/la latence de FP16 avec une fraction de la mémoire — le gain de TCO le plus net de nos données.</td></tr>
<tr><td>Requêtes cross-modales / avec distribution décalée</td><td>SVS LeanVec (OOD, par défaut)</td><td>Les projections distinctes base/requête de OOD sont surtout utiles lorsque les requêtes et les vecteurs indexés suivent des distributions différentes.</td></tr>
<tr><td>Constructions les plus rapides, ou rappel autour de ~95 %</td><td>SVS LeanVec avec OOD désactivé (ID)</td><td>Se construit plus vite que la version par défaut, avec des performances de requête proches de OOD à un rappel standard.</td></tr>
<tr><td>Rappel très élevé à très grande échelle (multi-M, haute dimension)</td><td>SVS LeanVec, ajustez la dimension LeanVec</td><td>Une réduction de dimensionnalité plus douce échange un peu de mémoire contre du débit ; le seul endroit où le FP16 brut peut encore prendre l’avantage.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Conclusion<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le discours habituel sur la compression des index vectoriels est « échangez du rappel ou de la latence pour moins de mémoire — choisissez deux options. » SVS LeanVec change nettement la donne sur la plupart des charges de travail testées : il bat HNSW SQ8 à 95 % de rappel et creuse l’écart à mesure que l’on vise un rappel plus élevé, où le débit de HNSW quantifié s’effondre — et il reste plus rapide que HNSW FP16, avec une empreinte mémoire proche de l’extrémité économique de l’échelle, ce qui détermine jusqu’où et à quel coût vous pouvez grandir.</p>
<p>Si vous utilisez HNSW aujourd’hui — quantifié ou non — et que le rappel compte pour vous, SVS LeanVec mérite un test côte à côte sur vos propres données. Consultez la <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentation SVS Vamana</a> pour commencer, et venez nous raconter comment ça se passe dans la <a href="https://milvus.io/community">communauté Milvus</a> — nous lisons chaque benchmark que vous nous soumettez.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Remerciements<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nous tenons à remercier toutes les personnes d’Intel et de Zilliz qui ont travaillé ensemble pour intégrer la bibliothèque Intel SVS dans Milvus. Côté Intel, cela inclut Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev et Yue Jiao ; côté Zilliz, Li Liu, Alexandr Guzhva, ainsi que toute l’équipe Knowhere et Milvus, qui ont intégré et validé SVS dans Knowhere et Milvus.</p>
