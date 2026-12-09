---
id: what-hyperbolic-geometry-does-to-ranking.md
title: Was hyperbolische Geometrie für das Ranking tut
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
  Wann man ein hyperbolisches Einbettungsmodell ausprobieren sollte und wann
  CLIP ausreicht: Hyper3-CLIP V1 überzeugt bei der Suche nach Bildern anhand von
  Bildunterschriften, CLIP bei allgemeinen Begriffen und Klassifizierung.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Dies ist Teil 4 einer vierteiligen Serie über hyperbolische Einbettungen in der Vektorsuche: wie man sie in Milvus und Zilliz Cloud mit einfachem Skalarprodukt durchsucht, und wann sie sich lohnen.
Dieser Beitrag vergleicht ein hyperbolisches Modell mit CLIP, um zu sehen, wo es gewinnt und wo es verliert. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Teil 1</a>
erklärt, warum einfaches Skalarprodukt funktioniert, und
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">Teil 2</a> und
<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">Teil 3</a> setzen es auf Milvus und
Zilliz Cloud ein.</em></p>
<p>Die Teile 1 bis 3 zeigen, dass eine Vektordatenbank das Ranking eines hyperbolischen Modells mit einem einfachen Skalarprodukt-Index reproduzieren kann. Dieser Beitrag fragt, ob dieses Ranking es wert ist, mithilfe von hyper³labs’ Hyper3-CLIP V1 (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>), dem von ihnen empfohlenen Checkpoint; ihr Hyper3-CLIP-Papier<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> berichtet über ein Schwestermodell, Hyper3-CLIP.</p>
<p>Kurz gesagt: Gegenüber dem CLIP von OpenAI, einem flachen Modell ähnlicher Größe, ist Hyper3-CLIP V1 besser bei kompositionellen Bildunterschriften und beim Finden des richtigen Fotos zu einer Bildunterschrift. Es ist schlechter beim Finden der richtigen Bildunterschrift zu einem Foto, bei der ImageNet-Klassifikation und bei unserer Suche mit breiten Begriffen, wo die meisten Verluste auf seltene Wörter wie „elasmobranch“ zurückgehen, die es nicht erkennt. Innerhalb von V1 macht die Bewertung mit der vollständigen hyperbolischen Geometrie anstatt nur der Richtung die Klassifikation um etwa einen Punkt genauer und schneidet bei den Hierarchiemetriken des Papiers etwas besser ab, stuft aber breite Begriffssuchen niedriger ein. Ein hyperbolisches Modell ist einen Test wert, wenn Ihre Abfragen beschreibende Bildunterschriften sind, die gegen Bilder durchsucht werden. Die Belege für breite Suchen wie „Vogel“ sind gemischt, und die Geometrie führt nicht dazu, dass falsche Antworten näher an der richtigen landen: Die Hierarchiemetriken verbessern sich zusammen mit der Genauigkeit, und bei seinen Fehlern allein schneidet Lorentz geringfügig schlechter ab als Kosinus.</p>
<p>Zur Erinnerung: Hyper3-CLIP V1 platziert Texte und Bilder auf einer schalenförmigen Oberfläche, dem <em>Lorentz-Hyperboloid</em>, mit allgemeinen Konzepten nahe der Mitte und spezifischen weiter außen. Die meisten Tests hier verwenden ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> etwa 1,28 Millionen Bilder in 1.000 Kategorien, die in WordNets „ist-ein-Typ-von“-Hierarchie angeordnet sind.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Gegen ein flaches Modell<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 kann einen Treffer auf drei Arten aus denselben Vektoren bewerten: <em>Lorentz</em> (die vollständige hyperbolische Geometrie), <em>Kosinus</em> (nur die Richtung, unter Ignorierung der Entfernung vom Zentrum) und <em>Kegel</em> (ob ein Ergebnis ungefähr in derselben Richtung weiter außen liegt als die Abfrage, wo die spezifischeren Dinge unter einem breiten Konzept sitzen; wird verwendet, um eine kurze Liste neu zu ordnen). Wir haben es mit dem CLIP ViT-B/16 von OpenAI verglichen.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Unser Testaufbau reproduziert die beiden SugarCrepe-Werte auf der Modellkarte von V1 exakt (0,7954 für V1, 0,7306 für CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Jeder Balken ist ein Test. Balken rechts sind Siege von Hyper3-CLIP V1, Balken links Siege von CLIP, und die Länge ist der Abstand in der eigenen Metrik des Tests; vergleichen Sie also Richtungen statt Längen über die Zeilen hinweg.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Test</th><th>Was er misst</th><th>Verglichener V1-Scorer</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>Kompositionalität: die richtige Bildunterschrift von einer mit geändertem Objekt, Attribut oder Beziehung unterscheiden („ein Hund auf einem Sofa“ vs. „ein Sofa auf einem Hund“)</td><td>Kegel</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> Text zu Bild</td><td>Kommt das richtige Foto bei einer Bildunterschrift zuerst?</td><td>Lorentz</td></tr>
<tr><td>COCO, Bild zu Text</td><td>Kommt die richtige Bildunterschrift bei einem Foto zuerst?</td><td>Lorentz</td></tr>
<tr><td>ImageNet Zero-Shot</td><td>Klassifizierung von Bildern in 1.000 Kategorien ohne aufgabenspezifisches Training (CLIP 68,64 % gegenüber 51,06 %)</td><td>Lorentz</td></tr>
<tr><td>Abruf von breit zu spezifisch</td><td>Finden jedes Bildes unter einem breiten Begriff, wie „Vogel“</td><td>Kegel</td></tr>
</tbody>
</table>
<p>V1 gewinnt dort, wo seine Modellkarte es angibt. Die ImageNet-Lücke braucht Kontext: Das Hyper3-CLIP-Papier trainiert alle seine Baselines, einschließlich CLIP, von Grund auf auf demselben Datensatz (GRIT), während wir das eigene CLIP von OpenAI verwendet haben, das auf grob 400 Millionen Bild-Text-Paaren trainiert wurde. Unsere Ergebnisse dienen dem Kontext, nicht als Urteil über die Modellleistung. CLIP schneidet auch bei der Hierarchiemessung des Papiers, TIE (unten definiert), besser ab: 1,73 gegenüber 2,75, wobei niedriger besser ist, teilweise weil TIE schlichte Genauigkeit belohnt.</p>
<p>Der Abruf von breit zu spezifisch ist unser eigener Test. Wir fragen nach jedem Bild unter einem breiten Begriff und bewerten das Ranking nach <em>durchschnittlicher Präzision</em> (AP, wie weit oben in der Liste die relevanten Ergebnisse erscheinen). Die Begriffe sind jede ImageNet-Kategorie mit 5 bis 300 darunterliegenden Klassen, insgesamt 132, die vor der Bewertung festgelegt wurden.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP führt um 6,4 AP-Punkte (95-%-Konfidenzintervall 2,1 bis 10,8).</p>
<p>Dieser Vorsprung stammt von einigen Begriffen, nicht von einem allgemeinen Defizit. Beim Medianbegriff liegen die beiden Modelle innerhalb von 0,3 Punkten, aber bei seltenen taxonomischen Begriffen wie „elasmobranch“ und „bovid“ findet jeder V1-Scorer fast nichts, während CLIP über 85 Punkte erzielt. Wir haben 12 dieser Begriffe in einfaches Englisch umformuliert, wie „shark or ray“ für „elasmobranch“.<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup> Bei 8 davon ging V1 von einem AP von höchstens 33 auf Werte zwischen 47 und 97, bei mehreren auf dem Niveau von CLIP. In diesen Fällen ist das Problem Vokabular, nicht Geometrie. Die Hufsäugetiere sind die Ausnahme: „hoofed mammal“ findet für V1 weiterhin nichts, während CLIP 93 erzielt. Die Ergebnisse von V1 hängen auch stärker von der Formulierung ab als die von CLIP: Die Anfrage „armament“ statt „weapon“ ließ V1 von 79 auf 0 fallen, während CLIP von 29 auf 70 stieg.</p>
<p>hyper³labs führte einen verwandten Test mit einem anderen Datensatz durch: 2.953 COCO-Testbilder, drei breite Abfragen („animal“, „vehicle“, „food“) und ihre 28 Unterkategorien („dog“, „bus“, „pizza“ …), bewertet mit AP über die gesamte Menge. Dies ist ihre Auswertung, durchgeführt am 12. September 2026; wir haben deren Prüfung an den gespeicherten Einbettungen wiederholt, nicht am Modell. Die Abfragen wurden entweder nackt („dog“) oder als „a photo of …“ eingegeben:</p>
<table>
<thead>
<tr><th>durchschnittliche AP (%)</th><th>nackt, breit</th><th>nackt, spezifisch</th><th>„a photo of“, breit</th><th>„a photo of“, spezifisch</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73,64</td><td>68,21</td><td>76,81</td><td>71,25</td></tr>
<tr><td>V1 Kosinus</td><td>81,65</td><td>75,63</td><td>79,50</td><td>72,49</td></tr>
<tr><td>V1 Lorentz</td><td>79,94</td><td>74,79</td><td>77,70</td><td>72,26</td></tr>
<tr><td>V1 Kegel</td><td>81,74</td><td>75,42</td><td>79,73</td><td>72,25</td></tr>
</tbody>
</table>
<p>Hier schlägt jeder V1-Scorer CLIP im Durchschnitt. Der Abstand hängt von der Formulierung ab: Lorentz führt mit 6,3 bis 6,6 Punkten bei nackten Abfragen und mit 0,9 bis 1,0 bei „a photo of“. CLIP gewinnt weiterhin einige einzelne Abfragen (nacktes „food“ und „dog“ sowie „animal“ mit „a photo of“), und seine Top-20-Ergebnisse für eine breite Abfrage decken mehr Unterkategorien ab. Der Test ist klein, mit drei breiten Konzepten und ohne Konfidenzintervalle, und er misst die volle AP auf einer Multi-Label-Menge, nicht die AP über die Top 500 von 1,28 Millionen Bildern. Er steht neben dem ImageNet-Ergebnis, statt es umzustoßen. Auf beiden Datensätzen schlägt der Kosinus-Scorer von V1 seinen eigenen Lorentz-Scorer bei breiten Abfragen.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">Was die Geometrie selbst verändert<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der Vergleich des Lorentz-Scorers von V1 mit seinem eigenen Kosinus-Scorer isoliert die Geometrie: gleiche Gewichte, gleiche Bilder, und der einzige Unterschied ist, ob die Entfernung vom Zentrum zählt. Lorentz ist bei der Genauigkeit und den Hierarchiemetriken besser und bei der Suche mit breiten Begriffen schlechter.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Jede Zeile vergleicht Lorentz mit Kosinus bei einem Maß; rechts bedeutet immer, dass Lorentz besser ist, und jede Zeile hat ihre eigene Skala. Ein Intervall, das die Null ausschließt, ist ein echter Unterschied.</span>
  </span>
</p>
<p>Der Lorentz-Score kombiniert, wie gut die Richtungen übereinstimmen, gewichtet mit der Entfernung beider Punkte vom Zentrum, mit einem Term, der nur von diesen Entfernungen abhängt. Kosinus behält nur die Richtungsübereinstimmung. Die Lücken unten werden an diesen ImageNet-Aufgaben gemessen; sie erklären nicht, warum Lorentz so rankt, wie es rankt.</p><blockquote>
<p><strong>Die Mathematik für Neugierige</strong></p>
<p>Der Score mit Radius und Winkel geschrieben:</p>
<p><span class="katex-display"><span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mo stretchy="false">⟨</mo><mi>x</mi><mo separator="true">,</mo><mi>y</mi><msub><mo stretchy="false">⟩</mo><mi>L</mi></msub><mo>=</mo><mo>−</mo><msub><mi>x</mi><mn>0</mn></msub><msub><mi>y</mi><mn>0</mn></msub><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mtext> </mtext><mo stretchy="false">∥</mo><mover accent="true"><mi>y</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mi>cos</mi><mo>⁡</mo><mi>θ</mi><mo separator="true">,</mo><mspace width="2em"></mspace><msub><mi>x</mi><mn>0</mn></msub><mo>=</mo><msqrt><mrow><mn>1</mn><mi mathvariant="normal">/</mi><mi>c</mi><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><msup><mo stretchy="false">∥</mo><mn>2</mn></msup></mrow></msqrt></mrow><annotation encoding="application/x-tex">\langle x,y \rangle_L = -x_0 y_0 + \lVert \bar{x} \rVert \thinspace \lVert \bar{y} \rVert \cos\theta, \qquad x_0 = \sqrt{1/c + \lVert \bar{x} \rVert^2}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">⟨</span><span class="mord mathnormal">x</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="mclose"><span class="mclose">⟩</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3283em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mathnormal mtight">L</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:0.7778em;vertical-align:-0.1944em;"></span><span class="mord">−</span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mord"><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:-0.0359em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.1944em;"><span class="mord">ˉ</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.1944em;"><span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span><span class="mpunct">,</span><span class="mspace" style="margin-right:2em;"></span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:1.24em;vertical-align:-0.2561em;"></span><span class="mord sqrt"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.9839em;"><span class="svg-align" style="top:-3.2em;"><span class="pstrut" style="height:3.2em;"></span><span class="mord" style="padding-left:1em;"><span class="mord">1/</span><span class="mord mathnormal">c</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose"><span class="mclose">∥</span><span class="msupsub"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.7401em;"><span style="top:-2.989em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">2</span></span></span></span></span></span></span></span></span></span></span><span style="top:-2.9439em;"><span class="pstrut" style="height:3.2em;"></span><span class="hide-tail" style="min-width:1.02em;height:1.28em;"><svg translate="no" xmlns="http://www.w3.org/2000/svg" width="400em" height="1.28em" viewBox="0 0 400000 1296" preserveAspectRatio="xMinYMin slice"><path d="M263,681c0.7,0,18,39.7,52,119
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
<p>Der erste Term hängt nur von den beiden Radien ab, nicht vom Winkel <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>, und wird umso negativer, je größer der Radius des Dokuments wird. Der zweite Term ist die
Richtungsübereinstimmung, gewichtet mit beiden Radien. Der Kosinus-Scorer behält nur <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>.</p>
</blockquote>
<p><strong>Suche mit breiten Begriffen.</strong> Bei den 132 breiten Begriffen liegt Lorentz 2,2 AP-Punkte unter dem Kosinus
(95 %-Konfidenzintervall 1,7 bis 2,8) und bei 97 von ihnen niedriger. Die beiden Scorer konstruieren ihre
Queries aus Prompt-Vorlagen geringfügig unterschiedlich, aber wenn man dem Kosinus die Lorentz-Query gibt,
verschiebt sich sein AP nur um 0,01 Punkte.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Hierarchiemetriken.</strong> Das Hyper3-CLIP-Paper misst, wie weit eine falsche Klassifikation im WordNet-Baum
von der richtigen Antwort entfernt liegt: Einen Husky als Malamute zu bezeichnen, ist ein besserer Fehler,
als ihn als Teekanne zu bezeichnen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Not all wrong answers are equally wrong. A guess that lands close in the tree (malamute) is a better mistake than one far away (teapot)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>Nicht alle falschen Antworten sind gleich falsch. Eine Vermutung, die im Baum nahe liegt (Malamute), ist ein besserer Fehler als eine weit entfernte (Teekanne).</span>
  </span>
</p>
<p>Wir haben die fünf Metriken des Papers mit den Definitionen der Autoren auf den 50.000 ImageNet-Validierungsbildern
angewendet.</p>
<blockquote>
<p><strong>Die fünf Hierarchiemetriken</strong></p>
<p>Jede vergleicht die Vermutung mit der Wahrheit im „ist ein Typ von“-Baum von WordNet.</p>
<ul>
<li><strong>TIE</strong> (tree-induced error): die Anzahl der Schritte durch den Baum von der Vermutung zur
Wahrheit. Niedriger ist besser.</li>
<li><strong>LCA</strong> (lowest common ancestor): wie viele Vorfahren der Vermutung (die breiteren
Kategorien darüber) die Wahrheit nicht teilt, plus eins. Niedriger ist besser.</li>
<li><strong>J</strong> (Jaccard): die Überlappung zwischen den beiden Vorfahrenmengen, als Anteil aller
Vorfahren von beiden. Höher ist besser.</li>
<li><strong>H-P</strong> (hierarchische Präzision): der Anteil der Vorfahren der Vermutung, den die Wahrheit
teilt. Höher ist besser.</li>
<li><strong>H-R</strong> (hierarchischer Recall): der Anteil der Vorfahren der Wahrheit, den die Vermutung
teilt. Höher ist besser.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Hyper3-CLIP V1-Scorer</th><th>Top-1-Genauigkeit (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51,06</td><td>2,755</td><td>1,888</td><td>0,841</td><td>0,892</td><td>0,892</td></tr>
<tr><td>V1 Kosinus</td><td>50,14</td><td>2,791</td><td>1,903</td><td>0,839</td><td>0,890</td><td>0,891</td></tr>
</tbody>
</table>
<p>Lorentz erhöht die Top-1-Genauigkeit von 50,14 % auf 51,06 % (95 %-Konfidenzintervall für den Gewinn,
0,72 bis 1,11 Punkte) und verbessert alle fünf Metriken. Eine korrekte Antwort erreicht bei jeder Metrik
die volle Punktzahl, also vermischen diese Metriken Genauigkeit mit der Frage, wo die Fehler landen. Betrachtet man
nur die eigenen Fehler jedes Scorers, landen die des Kosinus geringfügig näher: 5,598 Baum-Schritte gegenüber 5,629, eine
Differenz von 0,031 (95 %-Konfidenzintervall 0,012 bis 0,049). Das sind unterschiedliche Bildmengen,
also hebt das den Gesamtgewinn nicht auf. Beide Effekte sind klein: etwa 1,3 % bei
TIE insgesamt und etwa 0,55 % bei den Fehlern.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Wann man ein hyperbolisches Modell in Betracht ziehen sollte<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bei einem Modell und einer Hauptbildsammlung deuten die Belege in diese Richtung:</p>
<ul>
<li><strong>Ein Test lohnt sich</strong>, wenn Ihre Queries beschreibende Bildunterschriften sind, die gegen Bilder gesucht werden, oder
davon abhängen, wie Objekte, Attribute und Beziehungen kombiniert werden („ein Hund auf einem Sofa“). Das sind
die Tests, die V1 gewonnen hat.</li>
<li><strong>Unbelegt</strong> bei der Suche mit breiten Begriffen („zeig mir alle Vögel“). CLIP gewann bei unseren 132 ImageNet-
Begriffen, V1 gewann bei den drei COCO-Konzepten von hyper³labs, und innerhalb von V1
schnitt das Ignorieren der Entfernung vom Zentrum besser ab als deren Verwendung. Der Vorsprung von CLIP kam größtenteils von seltenen
technischen Wörtern. Wenn Ihre Benutzer also mit Fachvokabular suchen, testen Sie V1 zuerst mit diesen
Wörtern.</li>
<li><strong>Nicht aufgrund dieser Belege</strong> bei der Zero-Shot-Klassifikation gegen ein Modell, das mit weit
mehr Daten trainiert wurde: OpenAIs CLIP führte bei ImageNet um 17,6 Punkte.</li>
</ul>
<p>Wenn Sie eines übernehmen, behalten Sie den hyperbolischen Score wegen seines Genauigkeitsvorteils, aber verlassen Sie sich nicht darauf,
dass die verbleibenden Fehler dadurch näher an der richtigen Antwort landen.</p>
<p>Die Datenbank ist nicht das Hindernis: Die Teile 1 bis 3 führen diese Vektoren auf einem einfachen
Inner-Product-Index in Milvus und Zilliz Cloud aus. Ein hyperbolisches Modell auszuprobieren bedeutet
zwar, Ihre Sammlung neu zu kodieren, aber sobald das erledigt ist, stammen die Lorentz- und Kosinus-Scores
aus denselben Embeddings, sodass Sie beide Geometrien mit Ihren eigenen Queries vergleichen können.</p>
<h2 id="Limits" class="common-anchor-header">Grenzen<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Diese Ergebnisse beziehen sich auf ein einziges Modell, Hyper3-CLIP V1, und nicht auf das Hyper3-CLIP-Modell aus der Arbeit. Der Test von breit zu spezifisch ist unser Design, nicht das der Arbeit, und der Hierarchievergleich findet zwischen zwei Bewertern auf V1 statt, nicht gegen die Baselines der Arbeit; daher testet nichts davon die Hierarchiebehauptung der Arbeit. Aus Gründen der Geschwindigkeit kodierte der ImageNet-Retrieval-Test Bilder in fp16 und berechnete die Geometrie in fp32, was mit einer vollständigen fp32-Kodierung mit einer Top-10-Überschneidung von 0.999 übereinstimmt. COCO und SugarCrepe sind durchgehend fp32 und sind die Zahlen, die mit publizierten Arbeiten zu vergleichen sind; die Hierarchiemetriken verwenden ebenfalls eine fp32-Kodierung.</p>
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
<li id="fn7" class="footnote-item"><p>Eine frühere Version verwendete 14 breite Begriffe, die wir von Hand ausgewählt hatten. Bei gleicher Auswertung liefern diese 14 das gegenteilige Ergebnis: Der Kegel-Bewerter von V1 liegt mit 5.9 Punkten vorn (95%-Konfidenzintervall 0.5 bis 12.0). Eine kurze, von Hand ausgewählte Liste kann je nach den Details des Tests ein anderes Ergebnis ergeben; daher haben wir die Liste durch eine Regel festgelegt. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Wir haben dieselbe Suche mit einer einfachen englischen Paraphrase anstelle jedes Begriffs erneut durchgeführt, ausgewertet gegen dieselben Bilder. Wir haben die 12 Begriffe gewählt, weil V1 bei ihnen versagte; das erklärt diese Fehlschläge, bewertet aber den Vergleich über 132 Begriffe nicht neu. Zwei Paraphrasen, “device for fastening things together” und "bird hunted for sport", scheiterten auch bei CLIP und sagen uns also nichts über V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Jede Abfrage mittelt über mehrere Prompt-Vorlagen ("a photo of a bird", “a picture of a bird” …). Die Lorentz-Abfrage mittelt die rohe 512-Zahlen-Ausgabe des Modells für jede Vorlage und platziert den Durchschnitt auf das Hyperboloid, wie es die Autoren des Modells festlegen. Die Cosinus-Abfrage folgt der üblichen CLIP-Konvention: Sie skaliert den Vektor jeder Vorlage auf Länge 1, mittelt und skaliert erneut. Die beiden Versionen weichen im Durchschnitt um 0.4° voneinander ab, und eine erneute Cosinus-Auswertung der Lorentz-Version verschob den AP um 0.01 Punkte, wobei alle Unterschiede in diesem Abschnitt weiterhin Bestand haben. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
