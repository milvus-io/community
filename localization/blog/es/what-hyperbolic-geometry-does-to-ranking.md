---
id: what-hyperbolic-geometry-does-to-ranking.md
title: Lo que la geometría hiperbólica hace al ranking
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
  Cuándo probar un modelo de incrustación hiperbólico, y cuándo CLIP es
  suficiente: Hyper3-CLIP V1 gana en la búsqueda de imágenes por descripción,
  CLIP en términos amplios y clasificación.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Esta es la cuarta parte de una serie de cuatro sobre incrustaciones hiperbólicas en la búsqueda vectorial: cómo buscarlas en Milvus y Zilliz Cloud con el producto interno simple y cuándo vale la pena usarlas. Esta publicación compara un modelo hiperbólico con CLIP para ver dónde gana y dónde pierde. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a> explica por qué el producto interno simple funciona, y <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> y <a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">parte 3</a> lo ejecutan en Milvus y Zilliz Cloud.</em></p>
<p>Las partes 1 a 3 muestran que una base de datos vectorial puede reproducir el ranking de un modelo hiperbólico con un índice de producto interno simple. Esta publicación pregunta si ese ranking vale la pena, usando Hyper3-CLIP V1 de hyper³labs (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>), el checkpoint que recomiendan; su artículo sobre Hyper3-CLIP<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> presenta un modelo hermano, Hyper3-CLIP.</p>
<p>En resumen: frente al CLIP de OpenAI, un modelo plano de tamaño similar, Hyper3-CLIP V1 es mejor en pies de foto compositivos y en encontrar la foto correcta para un pie de foto. Es peor en encontrar el pie de foto correcto para una foto, en la clasificación de ImageNet y en nuestra búsqueda por términos amplios, donde la mayoría de sus pérdidas provienen de palabras raras como “elasmobranch” que no reconoce. Dentro de V1, puntuar con la geometría hiperbólica completa en lugar de solo con la dirección hace que la clasificación sea aproximadamente un punto más precisa y puntúa ligeramente mejor en las métricas de jerarquía del artículo, pero coloca las búsquedas por términos amplios más abajo. Un modelo hiperbólico vale la pena probarlo si tus consultas son pies de foto descriptivos que se buscan contra imágenes. La evidencia para búsquedas amplias como “bird” es mixta, y la geometría no hace que las respuestas incorrectas caigan más cerca de la correcta: las métricas de jerarquía mejoran junto con la precisión, y solo en sus errores, Lorentz lo hace ligeramente peor que el coseno.</p>
<p>Como recordatorio, Hyper3-CLIP V1 coloca textos e imágenes en una superficie con forma de cuenco, el hiperboloide de Lorentz, con los conceptos generales cerca del centro y los específicos más hacia afuera. La mayoría de las pruebas aquí usan ImageNet, unas 1,28 millones de imágenes en 1000 categorías organizadas según la jerarquía de WordNet de “es un tipo de”.</p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Frente a un modelo plano<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 puede puntuar una coincidencia de tres maneras a partir de los mismos vectores: <em>Lorentz</em> (la geometría hiperbólica completa), <em>coseno</em> (solo la dirección, ignorando la distancia al centro) y <em>cono</em> (si un resultado está más lejos del centro que la consulta y aproximadamente en la misma dirección, donde se encuentran los elementos más específicos bajo un concepto amplio; se usa para reordenar una lista corta). Lo comparamos con CLIP ViT-B/16 de OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Nuestro banco de pruebas reproduce exactamente las dos puntuaciones de SugarCrepe de la tarjeta del modelo de V1 (0,7954 para V1, 0,7306 para CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Cada barra es una prueba. Las barras a la derecha son victorias de Hyper3-CLIP V1, las de la izquierda victorias de CLIP, y la longitud es el margen en la métrica propia de esa prueba, así que compara direcciones, no longitudes, entre filas.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Prueba</th><th>Qué mide</th><th>Puntuador de V1 comparado</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>composicionalidad: distinguir la descripción correcta de una en la que se ha cambiado un objeto, atributo o relación (“un perro en un sofá” vs “un sofá sobre un perro”)</td><td>cono</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> texto a imagen</td><td>¿la foto correcta aparece primero para una descripción?</td><td>Lorentz</td></tr>
<tr><td>COCO, imagen a texto</td><td>¿la descripción correcta aparece primero para una foto?</td><td>Lorentz</td></tr>
<tr><td>ImageNet zero-shot</td><td>clasificar imágenes en 1000 categorías sin entrenamiento específico de la tarea (CLIP 68,64 % frente a 51,06 %)</td><td>Lorentz</td></tr>
<tr><td>Recuperación de lo amplio a lo específico</td><td>encontrar todas las imágenes bajo un término amplio, como “bird”</td><td>cono</td></tr>
</tbody>
</table>
<p>V1 gana donde su tarjeta de modelo dice que gana. La brecha de ImageNet necesita contexto: el artículo de Hyper3-CLIP entrena todas sus líneas base, incluido CLIP, desde cero en el mismo conjunto de datos (GRIT), mientras que nosotros usamos el CLIP de OpenAI, entrenado con aproximadamente 400 millones de pares de imagen y descripción. Nuestros resultados son para contexto, no un veredicto sobre el rendimiento del modelo. CLIP también puntúa mejor en la medida de jerarquía del artículo, TIE (definida más abajo), con 1,73 frente a 2,75, donde un valor menor es mejor, en parte porque TIE recompensa la precisión pura.</p>
<p>La recuperación de lo amplio a lo específico es nuestra propia prueba. Pedimos todas las imágenes bajo un término amplio y puntuamos el ranking mediante <em>average precision</em> (AP, qué tan arriba en la lista aparecen los resultados relevantes). Los términos son todas las categorías de ImageNet con entre 5 y 300 clases por debajo, 132 en total, fijadas antes de puntuar.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP lidera por 6,4 puntos de AP (intervalo de confianza del 95 %: 2,1 a 10,8).</p>
<p>Esa ventaja proviene de unos pocos términos, no de una carencia general. Para el término mediano, los dos modelos están dentro de 0,3 puntos, pero en términos taxonómicos raros como “elasmobranch” y “bovid”, todos los puntuadores de V1 no encuentran casi nada, mientras que CLIP puntúa por encima de 85. Reformulamos 12 de estos términos en inglés sencillo, como “shark or ray” para “elasmobranch”.<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup> En 8 de ellos, V1 pasó de una AP de como máximo 33 a entre 47 y 97, igualando a CLIP en varios. Para esos, el problema es de vocabulario, no de geometría. Los mamíferos con pezuñas son la excepción: “hoofed mammal” todavía no encuentra nada para V1, mientras que CLIP puntúa 93. Los resultados de V1 también dependen más del redactado que los de CLIP: pedir “armament” en lugar de “weapon” hizo caer a V1 de 79 a 0, mientras que CLIP subió de 29 a 70.</p>
<p>hyper³labs ejecutó una prueba relacionada en un conjunto de datos diferente: 2953 imágenes de prueba de COCO, tres consultas amplias (“animal”, “vehicle”, “food”) y sus 28 categorías hijas (“dog”, “bus”, “pizza” …), puntuadas por AP sobre el conjunto completo. Esta es su evaluación, ejecutada el 12 de septiembre de 2026; nosotros reejecutamos su comprobación sobre las incrustaciones guardadas, no sobre el modelo. Las consultas se escribieron como palabra sola (“dog”) o como “a photo of …”<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup>:</p>
<table>
<thead>
<tr><th>AP media (%)</th><th>sola, amplia</th><th>sola, específica</th><th>“a photo of”, amplia</th><th>“a photo of”, específica</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 coseno</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cono</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>Aquí todos los puntuadores de V1 superan a CLIP en promedio. El margen depende del redactado: Lorentz lidera por 6,3 a 6,6 puntos con consultas de palabra sola y por 0,9 a 1,0 con “a photo of”. CLIP aún gana algunas consultas individuales (“food” y “dog” solas, y “animal” con “a photo of”), y sus 20 mejores resultados para una consulta amplia cubren más categorías hijas. La prueba es pequeña, con tres conceptos amplios y sin intervalos de confianza, y mide la AP completa en un conjunto multietiqueta en lugar de la AP sobre los primeros 500 de 1,28 millones de imágenes. Se sitúa junto al resultado de ImageNet, no lo invalida. En ambos conjuntos de datos, el puntuador de coseno de V1 supera a su propio puntuador de Lorentz en consultas amplias.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">Qué cambia la geometría en sí<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Comparar el puntuador de Lorentz de V1 con su propio puntuador de coseno aísla la geometría: los mismos pesos, las mismas imágenes, y la única diferencia es si la distancia al centro cuenta. Lorentz lo hace mejor en precisión y en las métricas de jerarquía, y peor en la búsqueda por términos amplios.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Cada fila compara Lorentz con coseno en una medida; la derecha siempre significa que Lorentz es mejor, y cada fila tiene su propia escala. Un intervalo que no cruza el cero es una diferencia real.</span>
  </span>
</p>
<p>La puntuación de Lorentz combina lo bien que coinciden las direcciones, ponderada por lo lejos que ambos puntos están del centro, con un término que depende solo de esas distancias. El coseno conserva únicamente la coincidencia de dirección. Las diferencias siguientes se miden en estas tareas de ImageNet; no explican por qué Lorentz ordena como lo hace.</p><blockquote>
<p><strong>Las matemáticas, para los curiosos</strong></p>
<p>Escribiendo la puntuación con radio y ángulo:</p>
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
<p>El primer término depende solo de los dos radios, no del ángulo <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>, y se vuelve más
negativo a medida que crece el radio del documento. El segundo es la
coincidencia de dirección, ponderada por ambos radios. El puntuador de coseno conserva solo <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>.</p>
</blockquote>
<p><strong>Búsqueda de términos amplios.</strong> En los 132 términos amplios, Lorentz obtiene 2.2 puntos de AP por debajo del coseno
(intervalo de confianza del 95%: 1.7 a 2.8) y queda por debajo en 97 de ellos. Los dos puntuadores construyen sus
consultas a partir de plantillas de prompt de forma ligeramente diferente, pero dar al coseno la consulta de Lorentz
movió su AP solo 0.01 puntos.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Métricas de jerarquía.</strong> El artículo de Hyper3-CLIP mide cuán lejos cae una clasificación incorrecta
de la respuesta correcta en el árbol de WordNet: llamar a un husky malamute es un error mejor
que llamarlo tetera.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Not all wrong answers are equally wrong. A guess that lands close in the tree (malamute) is a better mistake than one far away (teapot)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>No todas las respuestas incorrectas son igual de incorrectas. Una suposición que cae cerca en el árbol (malamute) es un error mejor que una que cae lejos (tetera).</span>
  </span>
</p>
<p>Usamos las cinco métricas del artículo, con las definiciones de los autores, sobre las 50,000 imágenes
de validación de ImageNet.</p>
<blockquote>
<p><strong>Las cinco métricas de jerarquía</strong></p>
<p>Cada una compara la suposición con la verdad en el árbol de “es un tipo de” de WordNet.</p>
<ul>
<li><strong>TIE</strong> (error inducido por el árbol): el número de pasos a través del árbol desde la suposición hasta
la verdad. Cuanto más bajo, mejor.</li>
<li><strong>LCA</strong> (ancestro común más bajo): cuántos de los ancestros de la suposición (las categorías
más amplias por encima de ella) no son compartidos por la verdad, más uno. Cuanto más bajo, mejor.</li>
<li><strong>J</strong> (Jaccard): la superposición entre los dos conjuntos de ancestros, como proporción de todos los
ancestros de cualquiera de ellos. Cuanto más alto, mejor.</li>
<li><strong>H-P</strong> (precisión jerárquica): la proporción de los ancestros de la suposición que comparte la
verdad. Cuanto más alto, mejor.</li>
<li><strong>H-R</strong> (exhaustividad jerárquica): la proporción de los ancestros de la verdad que comparte la
suposición. Cuanto más alto, mejor.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Puntuador de Hyper3-CLIP V1</th><th>Exactitud top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz eleva la exactitud top-1 del 50.14% al 51.06% (intervalo de confianza del 95% para la ganancia:
0.72 a 1.11 puntos) y mejora las cinco métricas. Una respuesta correcta puntúa perfectamente en
cada una, por lo que estas métricas combinan la exactitud con el lugar donde caen los errores. Si observamos solo los
errores de cada puntuador, los del coseno caen ligeramente más cerca: 5.598 pasos de árbol frente a 5.629, una
diferencia de 0.031 (intervalo de confianza del 95%: 0.012 a 0.049). Son conjuntos de imágenes
diferentes, así que esto no anula la ganancia general. Ambos efectos son pequeños: alrededor del 1.3% en
TIE en general, y alrededor del 0.55% en los errores.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Cuándo considerar un modelo hiperbólico<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Con un modelo y una colección principal de imágenes, la evidencia apunta en esta dirección:</p>
<ul>
<li><strong>Vale la pena probarlo</strong> si tus consultas son descripciones textuales buscadas contra imágenes, o
dependen de cómo se combinan objetos, atributos y relaciones (“un perro en un sofá”). Esas son
las pruebas que ganó V1.</li>
<li><strong>No probado</strong> para la búsqueda de términos amplios (“muéstrame todas las aves”). CLIP ganó en nuestros 132 términos de ImageNet,
V1 ganó en los tres conceptos de COCO de hyper³labs, y dentro de V1, ignorar la distancia
desde el centro puntuó mejor que usarla. La mayor parte de la ventaja de CLIP provino de palabras
técnicas poco comunes, así que si tus usuarios buscan con vocabulario especializado, prueba V1 con esas
palabras primero.</li>
<li><strong>No según esta evidencia</strong> para la clasificación zero-shot contra un modelo entrenado con muchos
más datos: el CLIP de OpenAI lideró en ImageNet por 17.6 puntos.</li>
</ul>
<p>Si adoptas uno, conserva la puntuación hiperbólica por su punto de exactitud, pero no cuentes con
que haga que los errores restantes caigan más cerca de la respuesta correcta.</p>
<p>La base de datos no es el obstáculo: las partes 1 a 3 ejecutan estos vectores en un
índice de producto interno sencillo en Milvus y Zilliz Cloud. Probar un modelo hiperbólico sí implica
volver a codificar tu colección, pero una vez hecho eso, las puntuaciones de Lorentz y coseno provienen
de los mismos embeddings, así que puedes comparar ambas geometrías con tus propias consultas.</p>
<h2 id="Limits" class="common-anchor-header">Limitaciones<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Estos resultados cubren un solo modelo, Hyper3-CLIP V1, y no el modelo Hyper3-CLIP del
artículo. La prueba de lo general a lo específico es nuestro diseño, no el del artículo, y la
comparación de jerarquías se hace entre dos puntuadores sobre V1, no contra las líneas base
del artículo, por lo que nada de esto pone a prueba la afirmación jerárquica del artículo. Por
velocidad, la prueba de recuperación de ImageNet codificó las imágenes en fp16 y calculó la
geometría en fp32, lo que concuerda con una codificación completa en fp32 con una superposición
top-10 de 0.999. COCO y SugarCrepe usan fp32 en todo el proceso y son las cifras con las que
comparar con los trabajos publicados; las métricas de jerarquía también usan una codificación fp32.</p>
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
<li id="fn7" class="footnote-item"><p>Una versión anterior utilizó 14 términos amplios que elegimos a mano. Re-puntuados de la
misma manera, esos 14 dan el veredicto contrario: el puntuador de cono de V1 lidera por 5.9 puntos
(intervalo de confianza del 95% de 0.5 a 12.0). Una lista corta y elegida a mano puede cambiar según
los detalles de la prueba, así que fijamos la lista mediante reglas. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Repetimos la misma búsqueda con una paráfrasis en inglés sencillo en lugar de
cada término, puntuando contra las mismas imágenes. Elegimos los 12 términos porque V1 falló
en ellos, así que esto explica esos fallos pero no re-puntúa la comparación de 132 términos.
Dos paráfrasis, “dispositivo para sujetar cosas” y "ave cazada por deporte",
también fallaron para CLIP, así que no nos dicen nada sobre V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Cada consulta promedia varias plantillas de prompt ("una foto de un pájaro", “una imagen
de un pájaro” …). La consulta de Lorentz promedia la salida cruda de 512 números del modelo para cada
plantilla y coloca el promedio en el hiperboloide, como especifican los autores del modelo.
La consulta de coseno sigue la convención habitual de CLIP: escalar el vector de cada plantilla a
longitud 1, promediar y re-escalar. Las dos versiones apuntan a 0.4° de diferencia en promedio, y
volver a ejecutar la consulta de coseno sobre la versión de Lorentz movió el AP en 0.01 puntos,
manteniéndose todas las diferencias de esta sección. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
