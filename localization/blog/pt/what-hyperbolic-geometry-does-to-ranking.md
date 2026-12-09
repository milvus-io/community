---
id: what-hyperbolic-geometry-does-to-ranking.md
title: >-
  I need the HTML content to translate. Please paste the article content you'd
  like me to translate into Portuguese.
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
  <typically the content would appear here, but since no HTML was provided in
  the user message, I cannot perform the translation. Please provide the HTML
  content you'd like translated.>


  <no HTML content was supplied in the message. Please send the HTML content to
  be translated from English to Portuguese.>
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Esta é a parte 4 de uma série de quatro partes sobre embeddings hiperbólicos em busca vetorial: como
pesquisá-los no Milvus e no Zilliz Cloud com produto interno simples e quando vale a pena
usá-los. Este post compara um modelo hiperbólico com o CLIP para ver onde ele vence e onde
perde. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a>
explica por que o produto interno simples funciona, e
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> e
<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">parte 3</a> o executam no Milvus e no
Zilliz Cloud.</em></p>
<p>As partes 1 a 3 mostram que um banco de dados vetorial pode reproduzir a classificação de um modelo hiperbólico com um
índice de produto interno simples. Este post pergunta se essa classificação vale a pena, usando
o Hyper3-CLIP V1 do hyper³labs
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>), o
checkpoint que eles recomendam; o artigo deles sobre o Hyper3-CLIP<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> relata um modelo irmão,
o Hyper3-CLIP.</p>
<p>Em resumo: contra o CLIP da OpenAI, um modelo plano de tamanho semelhante, o Hyper3-CLIP V1 é melhor em
legendas composicionais e em encontrar a foto certa para uma legenda. Ele é pior em
encontrar a legenda certa para uma foto, em classificação ImageNet e na nossa busca por termos
amplos, onde a maior parte de suas perdas vem de palavras raras como "elasmobrânquio" que ele
não reconhece. Dentro do V1, pontuar com a geometria hiperbólica completa em vez de apenas a
direção torna a classificação cerca de um ponto mais precisa e pontua ligeiramente melhor
nas métricas de hierarquia do artigo, mas classifica buscas por termos amplos mais abaixo. Um
modelo hiperbólico vale a pena ser testado se suas consultas são legendas descritivas pesquisadas
contra imagens. As evidências para buscas amplas como "pássaro" são mistas, e a
geometria não faz respostas erradas caírem mais perto da certa: as métricas de hierarquia
melhoram junto com a precisão, e somente nos erros dele o Lorentz se sai ligeiramente pior que o
cosseno.</p>
<p>Como lembrete, o Hyper3-CLIP V1 coloca textos e imagens em uma superfície em forma de tigela, o
<em>hiperboloide de Lorentz</em>, com conceitos gerais perto do centro e específicos mais
para fora. A maioria dos testes aqui usa ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> cerca de 1,28 milhão de imagens em 1.000
categorias organizadas na hierarquia "é um tipo de" do WordNet.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Contra um modelo plano<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O Hyper3-CLIP V1 pode pontuar uma correspondência de três maneiras a partir dos mesmos vetores: <em>Lorentz</em> (a geometria
hiperbólica completa), <em>cosseno</em> (apenas a direção, ignorando a distância do centro) e
<em>cone</em> (se um resultado está mais para fora do que a consulta em aproximadamente a mesma direção,
onde ficam as coisas mais específicas sob um conceito amplo; usado para reordenar uma lista curta). Nós o
comparamos com o CLIP ViT-B/16 da OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Nossa estrutura de teste reproduz ambas as
pontuações do SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> no cartão do modelo do V1 exatamente (0,7954 para V1, 0,7306 para CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Cada barra é um teste. Barras à direita são vitórias do Hyper3-CLIP V1, barras à esquerda são vitórias do CLIP, e o comprimento é a margem na métrica própria daquele teste, então compare direções em vez de comprimentos entre linhas.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Teste</th><th>O que mede</th><th>Pontuador do V1 comparado</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>composicionalidade: distinguir a legenda correta de uma com um objeto, atributo ou relação alterados ("um cachorro em um sofá" vs "um sofá em um cachorro")</td><td>cone</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> texto para imagem</td><td>a foto certa vem primeiro para uma legenda?</td><td>Lorentz</td></tr>
<tr><td>COCO, imagem para texto</td><td>a legenda certa vem primeiro para uma foto?</td><td>Lorentz</td></tr>
<tr><td>ImageNet zero-shot</td><td>classificar imagens em 1.000 categorias sem treinamento específico da tarefa (CLIP 68,64% contra 51,06%)</td><td>Lorentz</td></tr>
<tr><td>Recuperação ampla-para-específica</td><td>encontrar cada imagem sob um termo amplo, como "pássaro"</td><td>cone</td></tr>
</tbody>
</table>
<p>O V1 vence onde o cartão do modelo diz que ele vence. A diferença no ImageNet precisa de contexto: o
artigo do Hyper3-CLIP treina todas as suas linhas de base, incluindo o CLIP, do zero no
mesmo conjunto de dados (GRIT), enquanto nós usamos o CLIP da própria OpenAI, treinado em aproximadamente 400 milhões
de pares imagem-legenda. Nossos resultados são para contexto, não um veredito sobre o desempenho do modelo. O CLIP
também pontua melhor na medida de hierarquia do artigo, TIE (definida abaixo), em 1,73 contra
2,75 onde menor é melhor, em parte porque a TIE recompensa a precisão pura.</p>
<p>Recuperação ampla-para-específica é nosso próprio teste. Pedimos cada imagem sob um termo amplo e
pontuamos a classificação por <em>precisão média</em> (AP, o quão alto na lista os resultados
relevantes aparecem). Os termos são todas as categorias do ImageNet com 5 a 300 classes abaixo delas, 132 no
total, fixados antes da pontuação.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> O CLIP lidera por 6,4 pontos de AP (intervalo de confiança de 95%
de 2,1 a 10,8).</p>
<p>Essa liderança vem de alguns termos, em vez de uma deficiência geral. Para o termo mediano, os
dois modelos estão dentro de 0,3 pontos, mas em termos taxonômicos raros como "elasmobrânquio" e
"bovídeo", todos os pontuadores do V1 encontram quase nada, enquanto o CLIP pontua acima de 85. Reformulamos 12
desses termos em inglês simples, como "tubarão ou arraia" para "elasmobrânquio".<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup>
Em 8 deles, o V1 foi de uma AP de no máximo 33 para entre 47 e 97, nível do CLIP em
vários. Para esses, o problema é vocabulário, não geometria. Os mamíferos com cascos são a
exceção: "mamífero com cascos" ainda não encontra nada para o V1, enquanto o CLIP pontua 93. Os resultados do V1
também dependem mais da redação do que os do CLIP: pedir "armamento" em vez de "arma" levou
o V1 de 79 para 0, enquanto o CLIP subiu de 29 para 70.</p>
<p>O hyper³labs executou um teste relacionado em um conjunto de dados diferente: 2.953 imagens de teste do COCO, três consultas
amplas ("animal", "veículo", "comida") e suas 28 categorias filhas ("cachorro", "ônibus",
"pizza" …), pontuadas por AP sobre o conjunto completo. Esta é a avaliação deles, executada em 12 de setembro
de 2026; nós reexecutamos sua verificação nos embeddings salvos, não no modelo. As consultas foram
digitadas ou simples ("cachorro") ou como "uma foto de …":</p>
<table>
<thead>
<tr><th>AP média (%)</th><th>simples, ampla</th><th>simples, específica</th><th>"uma foto de", ampla</th><th>"uma foto de", específica</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73,64</td><td>68,21</td><td>76,81</td><td>71,25</td></tr>
<tr><td>V1 cosseno</td><td>81,65</td><td>75,63</td><td>79,50</td><td>72,49</td></tr>
<tr><td>V1 Lorentz</td><td>79,94</td><td>74,79</td><td>77,70</td><td>72,26</td></tr>
<tr><td>V1 cone</td><td>81,74</td><td>75,42</td><td>79,73</td><td>72,25</td></tr>
</tbody>
</table>
<p>Aqui, todos os pontuadores do V1 vencem o CLIP na média. A margem depende da redação: Lorentz lidera
por 6,3 a 6,6 pontos com consultas simples e por 0,9 a 1,0 com "uma foto de". O CLIP ainda
vence algumas consultas individuais ("comida" e "cachorro" simples, e "animal" com "uma foto de"),
e seus 20 principais resultados para uma consulta ampla cobrem mais categorias filhas. O teste é pequeno, com
três conceitos amplos e sem intervalos de confiança, e mede AP completa em um
conjunto multirrótulo em vez de AP sobre os 500 principais de 1,28 milhão de imagens. Ele fica ao lado
do resultado do ImageNet em vez de derrubá-lo. Em ambos os conjuntos de dados, o pontuador cosseno do V1 vence
seu próprio pontuador Lorentz em consultas amplas.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">O que a geometria em si muda<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Comparar o pontuador Lorentz do V1 com seu próprio pontuador cosseno isola a geometria: mesmos
pesos, mesmas imagens, e a única diferença é se a distância do centro
conta. O Lorentz se sai melhor em precisão e nas métricas de hierarquia, e pior em
busca por termos amplos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Cada linha compara Lorentz com cosseno em uma medida; direita sempre significa que Lorentz é melhor, e cada linha tem sua própria escala. Um intervalo que ultrapassa zero é uma diferença real.</span>
  </span>
</p>
<p>A pontuação Lorentz combina quão bem as direções correspondem, ponderada por quão longe ambos os pontos
estão do centro, com um termo que depende apenas dessas distâncias. O cosseno mantém apenas
a correspondência de direção. As diferenças abaixo são medidas nessas tarefas do ImageNet; elas não
explicam por que o Lorentz classifica da maneira que classifica.</p><blockquote>
<p><strong>A matemática, para os curiosos</strong></p>
<p>Escrevendo a pontuação com raio e ângulo:</p>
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
<p>O primeiro termo depende apenas dos dois raios, não do ângulo <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>, e se torna mais
negativo à medida que o raio do documento cresce. O segundo é a
correspondência de direção, ponderada por ambos os raios. O avaliador de cosseno mantém apenas <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>.</p>
</blockquote>
<p><strong>Busca por termos amplos.</strong> Nos 132 termos amplos, Lorentz pontua 2,2 pontos de AP abaixo do cosseno
(intervalo de confiança de 95% de 1,7 a 2,8) e fica abaixo em 97 deles. Os dois avaliadores constroem suas
consultas a partir de templates de prompt de maneira um pouco diferente, mas dar ao cosseno a consulta de Lorentz
mudou seu AP em apenas 0,01 pontos.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Métricas de hierarquia.</strong> O artigo Hyper3-CLIP mede o quão longe uma classificação errada cai
da resposta correta na árvore do WordNet: chamar um husky de malamute é um erro melhor
do que chamá-lo de bule.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Nem todos os erros são igualmente errados. Um palpite que cai perto na árvore (malamute) é um erro melhor do que um que cai longe (bule)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>Nem todos os erros são igualmente errados. Um palpite que cai perto na árvore (malamute) é um erro melhor do que um que cai longe (bule).</span>
  </span>
</p>
<p>Usamos as cinco métricas do artigo, com as definições dos autores, nas 50.000 imagens de validação do ImageNet.</p>
<blockquote>
<p><strong>As cinco métricas de hierarquia</strong></p>
<p>Cada uma compara o palpite com a verdade na árvore “é um tipo de” do WordNet.</p>
<ul>
<li><strong>TIE</strong> (erro induzido pela árvore): o número de passos pela árvore do palpite até a verdade. Quanto menor, melhor.</li>
<li><strong>LCA</strong> (menor ancestral comum): quantos dos ancestrais do palpite (as categorias mais amplas acima dele) a verdade não compartilha, mais um. Quanto menor, melhor.</li>
<li><strong>J</strong> (Jaccard): a sobreposição entre os dois conjuntos de ancestrais, como uma proporção de todos os ancestrais de cada um. Quanto maior, melhor.</li>
<li><strong>H-P</strong> (precisão hierárquica): a proporção dos ancestrais do palpite que a verdade compartilha. Quanto maior, melhor.</li>
<li><strong>H-R</strong> (revocação hierárquica): a proporção dos ancestrais da verdade que o palpite compartilha. Quanto maior, melhor.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Avaliador Hyper3-CLIP V1</th><th>Acurácia top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51,06</td><td>2,755</td><td>1,888</td><td>0,841</td><td>0,892</td><td>0,892</td></tr>
<tr><td>V1 cosine</td><td>50,14</td><td>2,791</td><td>1,903</td><td>0,839</td><td>0,890</td><td>0,891</td></tr>
</tbody>
</table>
<p>Lorentz aumenta a acurácia top-1 de 50,14% para 51,06% (intervalo de confiança de 95% para o ganho,
de 0,72 a 1,11 pontos) e melhora todas as cinco métricas. Uma resposta correta pontua perfeitamente em
cada uma, então essas métricas misturam acurácia com o local onde os erros caem. Olhando apenas para os
próprios erros de cada avaliador, os do cosseno caem um pouco mais perto: 5,598 passos na árvore contra
5,629, uma diferença de 0,031 (intervalo de confiança de 95% de 0,012 a 0,049). São conjuntos diferentes
de imagens, então isso não cancela o ganho geral. Ambos os efeitos são pequenos: cerca de 1,3% no TIE
geral, e cerca de 0,55% nos erros.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Quando considerar um modelo hiperbólico<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Com base em um modelo e uma coleção principal de imagens, as evidências apontam nesta direção:</p>
<ul>
<li><strong>Vale a pena testar</strong> se suas consultas são legendas descritivas pesquisadas em imagens, ou
dependem de como objetos, atributos e relações se combinam (“um cachorro no sofá”). Esses são
os testes que o V1 venceu.</li>
<li><strong>Não comprovado</strong> para busca por termos amplos (“me mostre todos os pássaros”). O CLIP venceu
nos nossos 132 termos do ImageNet, o V1 venceu nos três conceitos COCO da hyper³labs, e dentro do V1,
ignorar a distância do centro pontuou melhor do que usá-la. A maior parte da vantagem do CLIP veio de
palavras técnicas raras, então se seus usuários pesquisam com vocabulário especializado, teste o V1
nessas palavras primeiro.</li>
<li><strong>Não com base nessas evidências</strong> para classificação zero-shot contra um modelo treinado com
muito mais dados: o CLIP da OpenAI liderou no ImageNet por 17,6 pontos.</li>
</ul>
<p>Se você adotar um, mantenha a pontuação hiperbólica pelo seu ganho de acurácia, mas não conte
com ela para fazer os erros restantes caírem mais perto da resposta correta.</p>
<p>O banco de dados não é o obstáculo: as partes 1 a 3 executam esses vetores em um índice de produto
interno simples no Milvus e no Zilliz Cloud. Experimentar um modelo hiperbólico significa reencodificar
sua coleção, mas, uma vez feito isso, as pontuações Lorentz e cosseno vêm das mesmas embeddings,
então você pode comparar as duas geometrias nas suas próprias consultas.</p>
<h2 id="Limits" class="common-anchor-header">Limitações<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Estes resultados cobrem um único modelo, o Hyper3-CLIP V1, e não o modelo Hyper3-CLIP do
artigo. O teste de amplo para específico é de nossa autoria, não do artigo, e a comparação
de hierarquia é entre dois avaliadores no V1, não contra as linhas de base do artigo; portanto, nada
disso testa a alegação de hierarquia do artigo. Por uma questão de velocidade, o teste de recuperação do ImageNet codificou
as imagens em fp16 e calculou a geometria em fp32, o que concorda com uma codificação completa em fp32
com uma sobreposição de top-10 de 0,999. COCO e SugarCrepe usam fp32 do início ao fim e são os números
para comparar com os trabalhos publicados; as métricas de hierarquia também usam uma codificação fp32.</p>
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
<li id="fn7" class="footnote-item"><p>Uma versão anterior usava 14 termos amplos que escolhemos manualmente. Reavaliados da
mesma forma, esses 14 termos dão o veredito oposto: o avaliador de cone do V1 lidera por 5,9 pontos
(intervalo de confiança de 95% de 0,5 a 12,0). Uma lista curta e escolhida manualmente pode inverter o resultado conforme detalhes
do teste, então fixamos a lista por meio de uma regra. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Repetimos a mesma busca com uma paráfrase em inglês simples no lugar de
cada termo, avaliada contra as mesmas imagens. Escolhemos os 12 termos porque o V1 falhou
neles; isso explica essas falhas, mas não reavalia a comparação de 132 termos.
Duas paráfrases, “dispositivo para prender coisas juntas” e "ave caçada
por esporte", também falharam para o CLIP, então não nos dizem nada sobre o V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Cada consulta calcula a média de vários templates de prompt ("uma foto de um pássaro", “uma imagem
de um pássaro” …). A consulta de Lorentz calcula a média da saída bruta de 512 números do modelo para cada
template e coloca a média no hiperboloide, conforme especificado pelos autores do modelo.
A consulta de cosseno segue a convenção usual do CLIP: escalar o vetor de cada template para
comprimento 1, calcular a média e reescalar. As duas versões apontam em direções separadas por 0,4° em média, e
reexecutar o cosseno na versão de Lorentz alterou o AP em 0,01 pontos, com todas as
diferenças desta seção ainda se mantendo. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
