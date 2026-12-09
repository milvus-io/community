---
id: what-hyperbolic-geometry-does-to-ranking.md
title: Cosa fa la geometria iperbolica al ranking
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
  Quando provare un modello di embedding iperbolico e quando CLIP è sufficiente:
  Hyper3-CLIP V1 vince nella ricerca di immagini per didascalia, CLIP su termini
  ampi e classificazione.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Questa è la parte 4 di una serie di quattro articoli sugli embedding iperbolici nella ricerca vettoriale: come
cercarli in Milvus e Zilliz Cloud con il semplice prodotto interno, e quando valga la pena
usarli. Questo post confronta un modello iperbolico con CLIP per vedere dove vince e dove
perde. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a>
spiega perché il semplice prodotto interno funziona, e
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> e
<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">parte 3</a> lo eseguono su Milvus e
Zilliz Cloud.</em></p>
<p>Le parti da 1 a 3 mostrano che un database vettoriale può riprodurre il ranking di un modello iperbolico con un
indice a prodotto interno semplice. Questo post chiede se quel ranking valga la pena, usando
Hyper3-CLIP V1 di hyper³labs
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>), il
checkpoint che raccomandano; il loro articolo su Hyper3-CLIP<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> riporta un modello gemello,
Hyper3-CLIP.</p>
<p>In breve: rispetto a CLIP di OpenAI, un modello piatto di dimensioni simili, Hyper3-CLIP V1 è migliore nelle
didascalie compositive e nel trovare la foto giusta per una didascalia. È peggiore nel
trovare la didascalia giusta per una foto, nella classificazione ImageNet e nella nostra ricerca a termini
ampi, dove la maggior parte delle perdite deriva da parole rare come “elasmobranch” che non
riconosce. All'interno di V1, valutare con l'intera geometria iperbolica piuttosto che con la
sola direzione rende la classificazione più accurata di circa un punto e ottiene punteggi leggermente
migliori sulle metriche di gerarchia dell'articolo, ma abbassa il ranking delle ricerche a termini ampi. Un
modello iperbolico vale la pena di essere testato se le tue query sono didascalie descrittive cercate
tra le immagini. L'evidenza per ricerche ampie come “uccello” è mista, e la
geometria non fa sì che le risposte sbagliate finiscano più vicine a quella giusta: le metriche di gerarchia
migliorano insieme all'accuratezza, e sui soli errori Lorentz fa leggermente peggio del
coseno.</p>
<p>Per ricordare, Hyper3-CLIP V1 colloca testo e immagini su una superficie a forma di ciotola, l'<em>iperboloide di Lorentz</em>, con i concetti generali vicino al centro e quelli specifici più verso
l'esterno. La maggior parte dei test qui usa ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> circa 1,28 milioni di immagini in 1.000
categorie organizzate nella gerarchia "è un tipo di" di WordNet.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Contro un modello piatto<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Hyper3-CLIP V1 può valutare una corrispondenza in tre modi dagli stessi vettori: <em>Lorentz</em> (l'intera
geometria iperbolica), <em>coseno</em> (solo la direzione, ignorando la distanza dal centro) e
<em>cono</em> (se un risultato si trova più verso l'esterno rispetto alla query più o meno nella stessa direzione,
dove stanno le cose più specifiche sotto un concetto ampio; usato per riordinare una shortlist). Lo
abbiamo confrontato con CLIP ViT-B/16 di OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Il nostro banco di prova riproduce esattamente entrambi i
punteggi SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> sulla scheda del modello V1 (0,7954 per V1, 0,7306 per CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Ogni barra è un test. Le barre a destra sono vittorie di Hyper3-CLIP V1, le barre a sinistra vittorie di CLIP, e la lunghezza è il margine nella metrica di quel test, quindi confronta le direzioni piuttosto che le lunghezze tra le righe.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Test</th><th>Cosa misura</th><th>Scorer V1 confrontato</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>composizionalità: distinguere la didascalia giusta da una con un oggetto, attributo o relazione modificati (“un cane su un divano” vs “un divano su un cane”)</td><td>cono</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> testo verso immagine</td><td>la foto giusta arriva prima per una didascalia?</td><td>Lorentz</td></tr>
<tr><td>COCO, immagine verso testo</td><td>la didascalia giusta arriva prima per una foto?</td><td>Lorentz</td></tr>
<tr><td>ImageNet zero-shot</td><td>classificare immagini in 1.000 categorie senza addestramento specifico per il compito (CLIP 68,64% contro 51,06%)</td><td>Lorentz</td></tr>
<tr><td>Recupero da ampio a specifico</td><td>trovare ogni immagine sotto un termine ampio, come “uccello”</td><td>cono</td></tr>
</tbody>
</table>
<p>V1 vince dove la sua scheda del modello dice che vince. Il divario su ImageNet richiede contesto: l'articolo
Hyper3-CLIP addestra tutti i suoi baseline, incluso CLIP, da zero sullo
stesso dataset (GRIT), mentre noi abbiamo usato il CLIP di OpenAI, addestrato su circa 400 milioni
di coppie immagine-didascalia. I nostri risultati servono come contesto, non come verdetto sulle prestazioni del modello. CLIP
ottiene anche punteggi migliori sulla misura di gerarchia dell'articolo, TIE (definita sotto), a 1,73 contro
2,75, dove più basso è meglio, in parte perché TIE premia l'accuratezza pura.</p>
<p>Il recupero da ampio a specifico è un nostro test. Chiediamo ogni immagine sotto un termine ampio e
valutiamo il ranking con <em>precisione media</em> (AP, quanto in alto nella lista compaiono i risultati
rilevanti). I termini sono ogni categoria ImageNet con da 5 a 300 classi sottostanti, 132 in
tutto, fissati prima della valutazione.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP è in vantaggio di 6,4 punti AP (intervallo di confidenza al 95%
da 2,1 a 10,8).</p>
<p>Quel vantaggio viene da pochi termini piuttosto che da una carenza generale. Per il termine mediano i
due modelli sono entro 0,3 punti, ma su rari termini tassonomici come “elasmobranch” e
“bovid” ogni scorer di V1 non trova quasi nulla, mentre CLIP ottiene punteggi sopra 85. Abbiamo riformulato 12
di questi termini in inglese semplice, come "shark or ray" per "elasmobranch".<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup>
Su 8 di essi V1 è passato da una AP di al massimo 33 a tra 47 e 97, alla pari con CLIP su
diversi. Per quelli, il problema è il vocabolario, non la geometria. I mammiferi con gli zoccoli sono
l'eccezione: "mammifero ungulato" non trova ancora nulla per V1, mentre CLIP ottiene 93. I risultati di V1
dipendono anche più dalla formulazione rispetto a quelli di CLIP: chiedere "armamento" piuttosto che "arma" ha portato
V1 da 79 a 0, mentre CLIP è salito da 29 a 70.</p>
<p>hyper³labs ha eseguito un test correlato su un dataset diverso: 2.953 immagini di test COCO, tre query
ampie ("animal", "vehicle", "food") e le loro 28 categorie figlie ("dog", "bus",
"pizza" …), valutate con AP sull'intero insieme. Questa è la loro valutazione, eseguita il 12 settembre
2026; noi abbiamo rieffettuato la sua verifica sugli embedding salvati, non sul modello. Le query sono state scritte
o nude ("dog") o come "a photo of …":</p>
<table>
<thead>
<tr><th>AP media (%)</th><th>nuda, ampia</th><th>nuda, specifica</th><th>"a photo of", ampia</th><th>"a photo of", specifica</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73,64</td><td>68,21</td><td>76,81</td><td>71,25</td></tr>
<tr><td>V1 coseno</td><td>81,65</td><td>75,63</td><td>79,50</td><td>72,49</td></tr>
<tr><td>V1 Lorentz</td><td>79,94</td><td>74,79</td><td>77,70</td><td>72,26</td></tr>
<tr><td>V1 cono</td><td>81,74</td><td>75,42</td><td>79,73</td><td>72,25</td></tr>
</tbody>
</table>
<p>Qui ogni scorer di V1 supera CLIP in media. Il margine dipende dalla formulazione: Lorentz è in vantaggio
da 6,3 a 6,6 punti con query nude e da 0,9 a 1,0 con "a photo of". CLIP vince ancora
su alcune query singole (“food” e "dog" nude, e “animal” con "a photo of"), e
i suoi primi 20 risultati per una query ampia coprono più categorie figlie. Il test è piccolo, con
tre concetti ampi e nessun intervallo di confidenza, e misura la AP completa su un
set multi-etichetta piuttosto che la AP sui primi 500 di 1,28 milioni di immagini. Sta accanto
al risultato ImageNet senza ribaltarlo. Su entrambi i dataset, lo scorer coseno di V1 supera
il suo stesso scorer Lorentz sulle query ampie.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">Cosa cambia la geometria stessa<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Confrontare lo scorer Lorentz di V1 con il suo stesso scorer coseno isola la geometria: stessi
pesi, stesse immagini, e l'unica differenza è se la distanza dal centro
conta. Lorentz fa meglio in accuratezza e nelle metriche di gerarchia, e peggio nella
ricerca a termini ampi.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Ogni riga confronta Lorentz con il coseno su una misura; a destra significa sempre che Lorentz è migliore, e ogni riga ha la propria scala. Un intervallo che non include zero è una differenza reale.</span>
  </span>
</p>
<p>Il punteggio Lorentz combina quanto bene le direzioni corrispondono, ponderato per quanto lontano entrambi i punti
si trovano dal centro, con un termine che dipende solo da quelle distanze. Il coseno tiene solo
la corrispondenza delle direzioni. I divari qui sotto sono misurati su questi compiti ImageNet; non
spiegano perché Lorentz classifica come fa.</p><blockquote>
<p><strong>La matematica, per i curiosi</strong></p>
<p>Scrivendo il punteggio con raggio e angolo:</p>
<p><span class="katex-display"><span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mo stretchy="false">⟨</mo><mi>x</mi><mo separator="true">,</mo><mi>y</mi><msub><mo stretchy="false">⟩</mo><mi>L</mi></msub><mo>=</mo><mo>−</mo><msub><mi>x</mi><mn>0</mn></msub><msub><mi>y</mi><mn>0</mn></msub><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mtext> </mtext><mo stretchy="false">∥</mo><mover accent="true"><mi>y</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mi>cos</mi><mo>⁡</mo><mi>θ</mi><mo separator="true">,</mo><mspace width="2em"></mspace><msub><mi>x</mi><mn>0</mn></msub><mo>=</mo><msqrt><mrow><mn>1</mn><mi mathvariant="normal">/</mi><mi>c</mi><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><msup><mo stretchy="false">∥</mo><mn>2</mn></msup></mrow></msqrt></mrow><annotation encoding="application/x-tex">\langle x,y \rangle_L = -x_0 y_0 + \lVert \bar{x} \rVert \thinspace \lVert \bar{y} \rVert \cos\theta, \qquad x_0 = \sqrt{1/c + \lVert \bar{x} \rVert^2}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">⟨</span><span class="mord mathnormal">x</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="mclose"><span class="mclose">⟩</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3283em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mathnormal mtight">L</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:0.7778em;vertical-align:-0.1944em;"></span><span class="mord">−</span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mord"><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:-0.0359em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.1944em;"><span class="mord">ˉ</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.1944em;"><span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span><span class="mpunct">,</span><span class="mspace" style="margin-right:2em;"></span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:1.24em;vertical-align:-0.2561em;"></span><span class="mord sqrt"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.9839em;"><span class="svg-align" style="top:-3.2em;"><span class="pstrut" style="height:3.2em;"></span><span class="mord" style="padding-left:1em;"><span class="mord">1/</span><span class="mord mathnormal">c</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose"><span class="mclose">∥</span><span class="msupsub"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.7401em;"><span style="top:-2.989em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">2</span></span></span></span></span></span></span></span></span></span><span style="top:-2.9439em;"><span class="pstrut" style="height:3.2em;"></span><span class="hide-tail" style="min-width:1.02em;height:1.28em;"><svg translate="no" xmlns="http://www.w3.org/2000/svg" width="400em" height="1.28em" viewBox="0 0 400000 1296" preserveAspectRatio="xMinYMin slice"><path d="M263,681c0.7,0,18,39.7,52,119
c34,79.3,68.167,158.7,102.5,238c34.3,79.3,51.8,119.3,52.5,120
c340,-704.7,510.7,-1060.3,512,-1067
l0 -0
c4.7,-7.3,11,-11,19,-11
H40000v40H1012.3
s-271.3,567,-271.3,567c-38.7,80.7,-84,175,-136,283c-52,108,-89.167,185.3,-111.5,232
c-22.3,46.7,-33.8,70.3,-34.5,71c-4.7,4.7,-12.3,7,-23,7s-12,-1,-12,-1
s-109,-253,-109,-253c-72.7,-168,-109.3,-252,-110,-252c-10.7,8,-22,16.7,-34,26
c-22,17.3,-33.3,26,-34,26s-26,-26,-26,-26s76,-59,76,-59s76,-60,76,-60z
M1001 80h400000v40h-400000z"></path></svg></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.2561em;"><span></span></span></span></span></span></span></span></span></span></p>
<p>Il primo termine dipende solo dai due raggi, non dall'angolo <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>, e diventa sempre più negativo man mano che il raggio del documento cresce. Il secondo è la corrispondenza di direzione, ponderata da entrambi i raggi. Lo scorer coseno mantiene solo <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>.</p>
</blockquote>
<p><strong>Ricerca per termini generali.</strong> Sui 132 termini generali, Lorentz ottiene 2.2 punti AP in meno rispetto al coseno (intervallo di confidenza al 95% da 1.7 a 2.8) e risulta inferiore su 97 di essi. I due scorer costruiscono le loro query a partire da template di prompt in modo leggermente diverso, ma dando al coseno la query di Lorentz il suo AP varia solo di 0.01 punti.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Metriche di gerarchia.</strong> L'articolo su Hyper3-CLIP misura quanto lontano una classificazione errata finisce dalla risposta corretta nell'albero di WordNet: chiamare un husky “malamute” è un errore migliore che chiamarlo “teiera”.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Non tutte le risposte sbagliate sono ugualmente sbagliate. Una previsione che cade vicino nell'albero (malamute) è un errore migliore di una che cade lontano (teiera)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>Non tutte le risposte sbagliate sono ugualmente sbagliate. Una previsione che cade vicino nell'albero (malamute) è un errore migliore di una che cade lontano (teiera).</span>
  </span>
</p>
<p>Abbiamo usato le cinque metriche dell'articolo, con le definizioni degli autori, sulle 50.000 immagini di validazione di ImageNet.</p>
<blockquote>
<p><strong>Le cinque metriche di gerarchia</strong></p>
<p>Ciascuna confronta la previsione con la verità nell'albero “è un tipo di” di WordNet.</p>
<ul>
<li><strong>TIE</strong> (errore indotto dall'albero): il numero di passi attraverso l'albero dalla previsione alla verità. Più basso è meglio.</li>
<li><strong>LCA</strong> (antenato comune più basso): quanti degli antenati della previsione (le categorie più ampie sopra di essa) la verità non condivide, più uno. Più basso è meglio.</li>
<li><strong>J</strong> (Jaccard): la sovrapposizione tra i due insiemi di antenati, come quota di tutti gli antenati dell'uno o dell'altro. Più alto è meglio.</li>
<li><strong>H-P</strong> (precisione gerarchica): la quota degli antenati della previsione che la verità condivide. Più alto è meglio.</li>
<li><strong>H-R</strong> (richiamo gerarchico): la quota degli antenati della verità che la previsione condivide. Più alto è meglio.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Scorer Hyper3-CLIP V1</th><th>accuratezza top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz aumenta l'accuratezza top-1 dal 50.14% al 51.06% (intervallo di confidenza al 95% per il guadagno, da 0.72 a 1.11 punti) e migliora tutte e cinque le metriche. Una risposta corretta ottiene un punteggio perfetto su ciascuna, quindi queste metriche mescolano l'accuratezza con il punto in cui cadono gli errori. Considerando solo gli errori di ciascuno scorer, quelli del coseno cadono leggermente più vicino: 5.598 passi nell'albero contro 5.629, una differenza di 0.031 (intervallo di confidenza al 95% da 0.012 a 0.049). Si tratta di insiemi di immagini diversi, quindi questo non annulla il guadagno complessivo. Entrambi gli effetti sono piccoli: circa l'1.3% sul TIE complessivo e circa lo 0.55% sugli errori.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Quando prendere in considerazione un modello iperbolico<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sulla base di un modello e di una raccolta di immagini principale, le evidenze puntano in questa direzione:</p>
<ul>
<li><strong>Vale la pena testarlo</strong> se le tue query sono didascalie descrittive cercate tra le immagini, o dipendono da come si combinano oggetti, attributi e relazioni (“un cane su un divano”). Sono questi i test che V1 ha vinto.</li>
<li><strong>Non dimostrato</strong> per la ricerca per termini generali (“mostrami tutti gli uccelli”). CLIP ha vinto sui nostri 132 termini di ImageNet, V1 ha vinto sui tre concetti COCO di hyper³labs e, all'interno di V1, ignorare la distanza dal centro ha ottenuto un punteggio migliore rispetto all'usarla. Gran parte del vantaggio di CLIP derivava da parole tecniche rare, quindi se i tuoi utenti cercano con un vocabolario specialistico, testa V1 su quelle parole per prima cosa.</li>
<li><strong>Non sulla base di queste evidenze</strong> per la classificazione zero-shot contro un modello addestrato su molti più dati: il CLIP di OpenAI era in testa su ImageNet con 17.6 punti.</li>
</ul>
<p>Se decidi di adottarne uno, tieni il punteggio iperbolico per il suo vantaggio in accuratezza, ma non contare su di esso per far sì che gli errori rimanenti cadano più vicino alla risposta corretta.</p>
<p>Il database non è l'ostacolo: le parti da 1 a 3 eseguono questi vettori su un semplice indice a prodotto interno in Milvus e Zilliz Cloud. Provare un modello iperbolico comporta ricodificare la tua raccolta, ma una volta fatto, i punteggi Lorentz e coseno provengono dagli stessi embedding, quindi puoi confrontare entrambe le geometrie sulle tue query.</p>
<h2 id="Limits" class="common-anchor-header">Limiti<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Questi risultati riguardano un solo modello, Hyper3-CLIP V1, e non il modello Hyper3-CLIP descritto nell'articolo. Il test dal generale allo specifico è un nostro progetto, non dell'articolo, e il confronto gerarchico è tra due scorer su V1, non contro i baseline dell'articolo, quindi nulla di tutto ciò verifica l'affermazione gerarchica dell'articolo. Per ragioni di velocità, il test di retrieval su ImageNet ha codificato le immagini in fp16 e calcolato la geometria in fp32, il che concorda con una codifica interamente in fp32 con una sovrapposizione top-10 di 0.999. COCO e SugarCrepe usano fp32 per tutto e sono i numeri da confrontare con i lavori pubblicati; anche le metriche gerarchiche usano una codifica fp32.</p>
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
<li id="fn7" class="footnote-item"><p>Una versione precedente usava 14 termini generali scelti a mano. Ricalcolati allo stesso modo, quei 14 danno il verdetto opposto: lo scorer a cono di V1 è in testa con 5.9 punti (intervallo di confidenza al 95% da 0.5 a 12.0). Una lista breve e scelta a mano può capovolgersi a seconda dei dettagli del test, quindi abbiamo fissato la lista tramite una regola. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Abbiamo rieseguito la stessa ricerca con una parafrasi in inglese semplice al posto di ciascun termine, valutata sulle stesse immagini. Abbiamo scelto i 12 termini perché V1 li ha sbagliati, quindi questo spiega quei fallimenti ma non ricalcola il confronto a 132 termini. Due parafrasi, “device for fastening things together” e "bird hunted for sport", hanno fallito anche con CLIP, quindi non ci dicono nulla su V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Ogni query calcola la media di diversi template di prompt ("a photo of a bird", “a picture of a bird” …). La query Lorentz calcola la media dell'output grezzo a 512 numeri del modello per ogni template e colloca la media sull'iperboloide, come specificato dagli autori del modello. La query coseno segue la consueta convenzione CLIP: scalare il vettore di ogni template a lunghezza 1, farne la media e riscalarlo. Le due versioni sono distanti in media 0.4°; rieseguire la query coseno sulla versione Lorentz ha spostato l'AP di 0.01 punti, e ogni differenza in questa sezione rimane valida. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
