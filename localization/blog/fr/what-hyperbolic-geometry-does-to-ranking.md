---
id: what-hyperbolic-geometry-does-to-ranking.md
title: Ce que la géométrie hyperbolique fait au classement
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: >-
  assets.zilliz.com/cover_what_hyperbolic_geometry_does_to_ranking_63d328ae81.jpg
tag: Insights
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Hyper3-CLIP, CLIP, ranking, ImageNet'
meta_title: |
  What Hyperbolic Geometry Does to Ranking
desc: >-
  Quand essayer un modèle d'embedding hyperbolique, et quand CLIP suffit :
  Hyper3-CLIP V1 gagne pour la recherche d'images par légende, CLIP pour les
  termes généraux et la classification.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Ceci est la quatrième partie d’une série en quatre volets sur les plongements hyperboliques dans la recherche vectorielle : comment les rechercher dans Milvus et Zilliz Cloud à l’aide d’un simple produit scalaire, et quand ils valent la peine d’être utilisés. Cet article compare un modèle hyperbolique avec CLIP pour voir où il gagne et où il perd. La <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">partie 1</a> explique pourquoi le simple produit scalaire fonctionne, et les <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">partie 2</a> et <a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">partie 3</a> l’exécutent sur Milvus et Zilliz Cloud.</em></p>
<p>Les parties 1 à 3 montrent qu’une base de données vectorielle peut reproduire le classement d’un modèle hyperbolique avec un index à produit scalaire simple. Cet article se demande si ce classement vaut la peine d’être utilisé, en utilisant Hyper3-CLIP V1 d’hyper³labs (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>), le checkpoint qu’ils recommandent ; leur article sur Hyper3-CLIP<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> présente un modèle frère, Hyper3-CLIP.</p>
<p>En bref : face au CLIP d’OpenAI, un modèle plat de taille similaire, Hyper3-CLIP V1 est meilleur pour les légendes compositionnelles et pour trouver la bonne photo correspondant à une légende. Il est moins bon pour trouver la bonne légende correspondant à une photo, en classification ImageNet et dans notre recherche par termes larges, où l’essentiel de ses pertes vient de mots rares comme « elasmobranch » qu’il ne reconnaît pas. Au sein de V1, noter avec la géométrie hyperbolique complète plutôt qu’avec la seule direction rend la classification plus précise d’environ un point et donne des résultats légèrement meilleurs sur les métriques de hiérarchie de l’article, mais il classe moins bien les recherches par termes larges. Un modèle hyperbolique vaut la peine d’être testé si vos requêtes sont des légendes descriptives cherchées parmi des images. Les preuves concernant les recherches larges comme « bird » sont mitigées, et la géométrie ne rapproche pas les mauvaises réponses de la bonne : les métriques de hiérarchie s’améliorent en même temps que la précision, et sur ses seules erreurs, Lorentz fait légèrement moins bien que le cosinus.</p>
<p>Pour rappel, Hyper3-CLIP V1 place les textes et les images sur une surface en forme de bol, l’<em>hyperboloïde de Lorentz</em>, avec les concepts généraux près du centre et les concepts spécifiques plus à l’extérieur. La plupart des tests ici utilisent ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> environ 1,28 million d’images dans 1 000 catégories organisées selon la hiérarchie « est une sorte de » de WordNet.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Face à un modèle plat<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 peut noter une correspondance de trois manières à partir des mêmes vecteurs : <em>Lorentz</em> (la géométrie hyperbolique complète), <em>cosinus</em> (la direction uniquement, en ignorant la distance au centre) et <em>cône</em> (le fait qu’un résultat se situe plus à l’extérieur que la requête, dans à peu près la même direction, là où se trouvent les éléments plus spécifiques sous un concept général ; utilisé pour reclasser une liste restreinte). Nous l’avons comparé avec le CLIP ViT-B/16 d’OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Notre banc de test reproduit exactement les deux scores SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> de la fiche du modèle V1 (0,7954 pour V1, 0,7306 pour CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Chaque barre correspond à un test. Les barres à droite sont des victoires de Hyper3-CLIP V1, les barres à gauche des victoires de CLIP, et la longueur représente l’écart dans la métrique propre à ce test : comparez donc les directions plutôt que les longueurs d’une ligne à l’autre.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Test</th><th>Ce qu’il mesure</th><th>Variante de score V1 comparée</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>compositionnalité : distinguer la bonne légende d’une légende dont un objet, un attribut ou une relation a été modifié (« a dog on a sofa » vs « a sofa on a dog »)</td><td>cône</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> texte vers image</td><td>la bonne photo vient-elle en premier pour une légende ?</td><td>Lorentz</td></tr>
<tr><td>COCO, image vers texte</td><td>la bonne légende vient-elle en premier pour une photo ?</td><td>Lorentz</td></tr>
<tr><td>ImageNet zero-shot</td><td>classer des images dans 1 000 catégories sans entraînement spécifique à la tâche (CLIP 68,64 % contre 51,06 %)</td><td>Lorentz</td></tr>
<tr><td>Recherche du général au spécifique</td><td>trouver toutes les images relevant d’un terme large, comme « bird »</td><td>cône</td></tr>
</tbody>
</table>
<p>V1 gagne là où sa fiche modèle l’annonce. L’écart sur ImageNet demande du contexte : l’article Hyper3-CLIP entraîne tous ses modèles de référence, CLIP inclus, à partir de zéro sur le même jeu de données (GRIT), alors que nous avons utilisé le CLIP d’OpenAI, entraîné sur environ 400 millions de paires image-légende. Nos résultats servent de contexte, pas de verdict sur la performance des modèles. CLIP obtient aussi un meilleur score sur la mesure de hiérarchie de l’article, TIE (définie plus bas), avec 1,73 contre 2,75, où un score plus bas est meilleur, en partie parce que TIE récompense la précision brute.</p>
<p>La recherche du général au spécifique est notre propre test. Nous demandons toutes les images relevant d’un terme large et notons le classement avec la <em>précision moyenne</em> (AP, à quel point les résultats pertinents apparaissent en haut de la liste). Les termes sont toutes les catégories ImageNet ayant entre 5 et 300 classes subordonnées, 132 au total, fixées avant le calcul des scores.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP mène par 6,4 points d’AP (intervalle de confiance à 95 % : 2,1 à 10,8).</p>
<p>Cet écart vient de quelques termes plutôt que d’un déficit général. Pour le terme médian, les deux modèles sont à moins de 0,3 point, mais sur des termes taxonomiques rares comme « elasmobranch » et « bovid », chaque variante de score de V1 ne trouve presque rien, tandis que CLIP dépasse 85. Nous avons reformulé 12 de ces termes en anglais simple, comme « shark or ray » pour « elasmobranch ».<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup> Pour 8 d’entre eux, V1 est passé d’une AP d’au plus 33 à une AP entre 47 et 97, rejoignant CLIP sur plusieurs. Dans ces cas, le problème est le vocabulaire, pas la géométrie. Les mammifères à sabots font exception : « hoofed mammal » ne trouve toujours rien pour V1, alors que CLIP marque 93. Les résultats de V1 dépendent aussi plus du choix des mots que ceux de CLIP : demander « armament » plutôt que « weapon » a fait passer V1 de 79 à 0, tandis que CLIP est passé de 29 à 70.</p>
<p>hyper³labs a mené un test connexe sur un autre jeu de données : 2 953 images de test COCO, trois requêtes larges (« animal », « vehicle », « food ») et leurs 28 sous-catégories (« dog », « bus », « pizza »…), notées par AP sur l’ensemble complet. Il s’agit de leur évaluation, exécutée le 12 septembre 2026 ; nous avons relancé sa vérification sur les plongements enregistrés, et non sur le modèle. Les requêtes étaient soit saisies telles quelles (« dog »), soit sous la forme « a photo of … » :</p>
<table>
<thead>
<tr><th>AP moyenne (%)</th><th>sans préfixe, large</th><th>sans préfixe, spécifique</th><th>« a photo of », large</th><th>« a photo of », spécifique</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73,64</td><td>68,21</td><td>76,81</td><td>71,25</td></tr>
<tr><td>V1 cosinus</td><td>81,65</td><td>75,63</td><td>79,50</td><td>72,49</td></tr>
<tr><td>V1 Lorentz</td><td>79,94</td><td>74,79</td><td>77,70</td><td>72,26</td></tr>
<tr><td>V1 cône</td><td>81,74</td><td>75,42</td><td>79,73</td><td>72,25</td></tr>
</tbody>
</table>
<p>Ici, chaque variante de score de V1 bat CLIP en moyenne. L’écart dépend du choix des mots : Lorentz mène de 6,3 à 6,6 points avec les requêtes sans préfixe, et de 0,9 à 1,0 avec « a photo of ». CLIP gagne encore quelques requêtes individuelles (« food » et « dog » sans préfixe, et « animal » avec « a photo of »), et ses 20 premiers résultats pour une requête large couvrent plus de sous-catégories. Ce test est petit, avec trois concepts larges et aucun intervalle de confiance, et il mesure l’AP complète sur un ensemble multi-labels plutôt que l’AP sur les 500 premiers résultats de 1,28 million d’images. Il vient compléter le résultat ImageNet sans le contredire. Sur les deux jeux de données, la variante cosinus de V1 bat sa propre variante Lorentz sur les requêtes larges.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">Ce que la géométrie elle-même change<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Comparer la variante Lorentz de V1 avec sa propre variante cosinus isole la géométrie : mêmes poids, mêmes images, et la seule différence est de savoir si la distance au centre compte. Lorentz fait mieux en précision et sur les métriques de hiérarchie, et moins bien sur la recherche par termes larges.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Chaque ligne compare Lorentz et cosinus sur une mesure ; la droite signifie toujours que Lorentz est meilleur, et chaque ligne a sa propre échelle. Un intervalle qui ne contient pas zéro indique une différence réelle.</span>
  </span>
</p>
<p>Le score Lorentz combine la qualité de correspondance des directions, pondérée par la distance des deux points au centre, avec un terme qui ne dépend que de ces distances. La variante cosinus ne conserve que la correspondance des directions. Les écarts ci-dessous sont mesurés sur ces tâches ImageNet ; ils n’expliquent pas pourquoi Lorentz classe comme il le fait.</p><blockquote>
<p><strong>Les mathématiques, pour les curieux</strong></p>
<p>En écrivant le score avec le rayon et l’angle :</p>
<p><span class="katex-display">… [contenu mathématique inchangé] …</span></p>
<p>Le premier terme ne dépend que des deux rayons, pas de l’angle <span class="katex">…</span>, et devient de plus en plus négatif à mesure que le rayon du document grandit. Le second est la correspondance de direction, pondérée par les deux rayons. Le scoreur cosinus ne conserve que <span class="katex">…</span>.</p>
</blockquote>
<p><strong>Recherche par terme général.</strong> Sur les 132 termes généraux, Lorentz obtient 2,2 points de rappel moyen (AP) de moins que le cosinus (intervalle de confiance à 95 % : de 1,7 à 2,8) et un score inférieur sur 97 d’entre eux. Les deux scoreurs construisent leurs requêtes à partir de gabarits d’invite légèrement différents, mais donner la requête Lorentz au cosinus n’a déplacé son AP que de 0,01 point.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Métriques hiérarchiques.</strong> L’article Hyper3-CLIP mesure à quel point une erreur de classification s’éloigne de la bonne réponse dans l’arbre WordNet : qualifier un husky de malamute est une meilleure erreur que de le qualifier de théière.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Not all wrong answers are equally wrong. A guess that lands close in the tree (malamute) is a better mistake than one far away (teapot)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>Toutes les erreurs ne se valent pas. Une proposition proche dans l’arbre (malamute) est une meilleure erreur qu’une proposition éloignée (théière).</span>
  </span>
</p>
<p>Nous avons utilisé les cinq métriques de l’article, avec les définitions des auteurs, sur les 50 000 images de validation ImageNet.</p>
<blockquote>
<p><strong>Les cinq métriques hiérarchiques</strong></p>
<p>Chacune compare la proposition avec la vérité dans l’arbre « est un type de » de WordNet.</p>
<ul>
<li><strong>TIE</strong> (erreur induite par l’arbre, <em>tree-induced error</em>) : le nombre d’étapes dans l’arbre entre la proposition et la vérité. Plus bas est mieux.</li>
<li><strong>LCA</strong> (ancêtre commun le plus bas, <em>lowest common ancestor</em>) : le nombre d’ancêtres de la proposition (les catégories plus larges au-dessus d’elle) que la vérité ne partage pas, plus un. Plus bas est mieux.</li>
<li><strong>J</strong> (Jaccard) : le chevauchement entre les deux ensembles d’ancêtres, en proportion de l’ensemble des ancêtres de l’un ou de l’autre. Plus haut est mieux.</li>
<li><strong>H-P</strong> (précision hiérarchique) : la part des ancêtres de la proposition que la vérité partage. Plus haut est mieux.</li>
<li><strong>H-R</strong> (rappel hiérarchique) : la part des ancêtres de la vérité que la proposition partage. Plus haut est mieux.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Scoreur Hyper3-CLIP V1</th><th>Précision top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51,06</td><td>2,755</td><td>1,888</td><td>0,841</td><td>0,892</td><td>0,892</td></tr>
<tr><td>V1 cosinus</td><td>50,14</td><td>2,791</td><td>1,903</td><td>0,839</td><td>0,890</td><td>0,891</td></tr>
</tbody>
</table>
<p>Lorentz augmente la précision top-1 de 50,14 % à 51,06 % (intervalle de confiance à 95 % pour le gain : de 0,72 à 1,11 point) et améliore les cinq métriques. Une réponse correcte obtient un score parfait sur chacune d’elles, si bien que ces métriques mélangent la précision et l’endroit où tombent les erreurs. En ne regardant que les erreurs propres à chaque scoreur, celles du cosinus tombent légèrement plus près : 5,598 étapes dans l’arbre contre 5,629, soit une différence de 0,031 (intervalle de confiance à 95 % : de 0,012 à 0,049). Ce sont des ensembles d’images différents, donc cela n’annule pas le gain global. Les deux effets sont faibles : environ 1,3 % sur le TIE global, et environ 0,55 % sur les erreurs.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Quand envisager un modèle hyperbolique<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sur un modèle et une collection d’images principale, les éléments pointent dans cette direction :</p>
<ul>
<li><strong>À tester</strong> si vos requêtes sont des légendes descriptives recherchées dans des images, ou si elles dépendent de la façon dont les objets, attributs et relations se combinent (« un chien sur un canapé »). Ce sont les tests que V1 a remportés.</li>
<li><strong>Non prouvé</strong> pour la recherche par terme général (« montre-moi tous les oiseaux »). CLIP a gagné sur nos 132 termes ImageNet, V1 a gagné sur les trois concepts COCO de hyper³labs, et au sein de V1, ignorer la distance au centre a mieux noté que l’utiliser. La majeure partie de l’avance de CLIP venait de mots techniques rares : si vos utilisateurs recherchent avec un vocabulaire spécialisé, testez d’abord V1 sur ces mots.</li>
<li><strong>Pas selon ces éléments</strong> pour la classification zero-shot contre un modèle entraîné sur beaucoup plus de données : le CLIP d’OpenAI a mené sur ImageNet par 17,6 points.</li>
</ul>
<p>Si vous en adoptez un, gardez le score hyperbolique pour son gain de précision, mais ne comptez pas sur lui pour que les erreurs restantes tombent plus près de la bonne réponse.</p>
<p>La base de données n’est pas l’obstacle : les parties 1 à 3 exécutent ces vecteurs sur un index à produit scalaire ordinaire dans Milvus et Zilliz Cloud. Essayer un modèle hyperbolique implique de ré-encoder votre collection, mais une fois cela fait, les scores de Lorentz et du cosinus proviennent des mêmes plongements (embeddings), vous pouvez donc comparer les deux géométries sur vos propres requêtes.</p>
<h2 id="Limits" class="common-anchor-header">Limites<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ces résultats concernent un seul modèle, Hyper3-CLIP V1, et non le modèle Hyper3-CLIP de
l'article. Le test allant du général au spécifique est de notre conception, et non de
l'article, et la comparaison hiérarchique se fait entre deux fonctions de score sur V1,
et non contre les références de l'article ; rien de tout cela ne teste donc l'affirmation
hiérarchique de l'article. Pour des raisons de rapidité, le test de récupération ImageNet
a encodé les images en fp16 et calculé la géométrie en fp32, ce qui concorde avec un
encodage complet en fp32, avec un chevauchement de 0.999 sur le top 10. COCO et
SugarCrepe, entièrement en fp32, sont les chiffres à comparer avec les travaux publiés ;
les métriques hiérarchiques utilisent également un encodage fp32.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Mahmood, Matin; Rueda-Toicen, Antonio; ElBassat, Mohamed; et al. (2026). <a href="https://arxiv.org/abs/2608.29313">“Hyper3-CLIP: Hierarchy-Conditioned Hyperbolic Vision-Language Training”</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Miller, George A. (1995). <a href="https://doi.org/10.1145/219717.219748">“WordNet: A Lexical Database for English”</a>. <em>Communications of the ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>Hsieh, Cheng-Yu; Zhang, Jieyu; Ma, Zixian; et al. (2023). <a href="https://arxiv.org/abs/2306.14610">“SugarCrepe: Fixing Hackable Benchmarks for Vision-Language Compositionality”</a>. <em>Advances in Neural Information Processing Systems 36</em>, Datasets and Benchmarks Track. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>Lin, Tsung-Yi; Maire, Michael; Belongie, Serge; et al. (2014). <a href="https://arxiv.org/abs/1405.0312">“Microsoft COCO: Common Objects in Context”</a>. <em>Computer Vision – ECCV 2014</em>. Lecture Notes in Computer Science. Vol. 8693. pp. 740–755. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>Une version antérieure utilisait 14 termes généraux choisis à la main.
Réévalués de la même manière, ces 14 termes donnent le verdict opposé : la fonction de
score conique de V1 devance de 5.9 points (intervalle de confiance de 95 %, de 0.5 à 12.0).
Une liste courte, choisie à la main, peut inverser le verdict selon les détails du test ;
nous avons donc figé la liste selon une règle. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Nous avons relancé la même recherche en remplaçant chaque terme par une
paraphrase en anglais simple, évaluée contre les mêmes images. Nous avons choisi les
12 termes parce que V1 échouait sur eux ; cela explique ces échecs, mais ne réévalue pas
la comparaison à 132 termes. Deux paraphrases, « device for fastening things together » et
« bird hunted for sport », échouaient également pour CLIP ; elles ne nous apprennent donc
rien sur V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Chaque requête fait la moyenne de plusieurs gabarits de prompt (« a photo of a
bird », « a picture of a bird », …). La requête de Lorentz fait la moyenne de la sortie
brute de 512 nombres du modèle pour chaque gabarit et place la moyenne sur l'hyperboloïde,
comme le précisent les auteurs du modèle. La requête cosinus suit la convention CLIP
habituelle : normaliser le vecteur de chaque gabarit à la longueur 1, en faire la moyenne,
puis le remettre à l'échelle. Les deux versions présentent en moyenne un écart de 0.4°,
et relancer le cosinus sur la version de Lorentz a fait varier l'AP de 0.01 point, toutes
les différences de cette section restant valables. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
