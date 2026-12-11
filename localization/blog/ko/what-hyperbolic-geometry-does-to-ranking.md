---
id: what-hyperbolic-geometry-does-to-ranking.md
title: 쌍곡 기하학이 랭킹에 미치는 영향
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
  When to try a hyperbolic embedding model, and when CLIP is enough: Hyper3-CLIP
  V1 wins on searching images by caption, CLIP on broad terms and
  classification.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>이 글은 벡터 검색에서의 쌍곡 임베딩(hyperbolic embeddings)에 관한 네 편으로 구성된 시리즈 중 네 번째 편입니다. Milvus와 Zilliz Cloud에서 단순 내적(plain inner product)으로 이를 검색하는 방법과 언제 사용할 가치가 있는지 다룹니다. 이번 글에서는 쌍곡 모델과 CLIP을 비교해 어디에서 이기고 어디에서 지는지 살펴봅니다. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">1편</a>에서는 단순 내적이 왜 작동하는지 설명하고, <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">2편</a>과 <a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">3편</a>은 Milvus와 Zilliz Cloud에서 이를 실행합니다.</em></p>
<p>1편부터 3편까지는 벡터 데이터베이스가 단순 내적 인덱스로 쌍곡 모델의 순위를 재현할 수 있음을 보여줍니다. 이번 글에서는 그 순위가 실제로 가질 만한 가치가 있는지 질문합니다. hyper³labs의 Hyper3-CLIP V1(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>)을 사용하며, 이는 이들이 권장하는 체크포인트입니다. 이들의 Hyper3-CLIP 논문<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>은 자매 모델인 Hyper3-CLIP도 보고합니다.</p>
<p>요약하자면, 비슷한 크기의 평면 모델인 OpenAI의 CLIP과 비교할 때, Hyper3-CLIP V1은 구성적 캡션(compositional captions)과 캡션에 맞는 사진 찾기에서 더 낫습니다. 사진에 맞는 캡션 찾기, ImageNet 분류, 그리고 우리의 광범위 용어 검색에서는 더 나쁩니다. 그 손실의 대부분은 모델이 인식하지 못하는 “elasmobranch” 같은 희귀 단어 때문입니다. V1 내부에서도 방향만 사용하는 대신 전체 쌍곡 기하로 점수를 계산하면 분류 정확도가 약 1포인트 높아지고 논문의 계층 지표에서도 약간 더 좋지만, 광범위 용어 검색 순위는 더 낮아집니다. 질의가 이미지를 검색하는 설명적인 캡션이라면 쌍곡 모델을 테스트해 볼 가치가 있습니다. “bird” 같은 광범위 검색에 대한 증거는 엇갈리며, 기하 구조는 오답을 정답에 더 가깝게 만들지 않습니다. 계층 지표는 정확도와 함께 개선되지만, 오답만 놓고 보면 Lorentz는 cosine보다 약간 더 나쁩니다.</p>
<p>참고로, Hyper3-CLIP V1은 텍스트와 이미지를 그릇 모양의 표면인 <em>로렌츠 쌍곡면(Lorentz hyperboloid)</em>에 배치합니다. 일반적인 개념은 중심 근처에, 구체적인 개념은 더 바깥쪽에 놓입니다. 여기서의 대부분의 테스트는 ImageNet<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>을 사용합니다. 이는 WordNet의 “is a kind of”(~의 일종) 계층 구조로 정렬된 1,000개 카테고리의 약 128만 개 이미지로 구성됩니다.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">평면 모델과의 비교<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1은 동일한 벡터에서 세 가지 방식으로 매치를 점수화할 수 있습니다: <em>Lorentz</em>(전체 쌍곡 기하), <em>cosine</em>(방향만, 중심으로부터의 거리는 무시), <em>cone</em>(결과가 질의와 대체로 같은 방향이면서 질의보다 바깥쪽에 위치하는 정도, 즉 넓은 개념 아래의 더 구체적인 항목들이 있는 곳을 측정하며, 후보 목록을 재정렬하는 데 사용됩니다). 우리는 이를 OpenAI의 CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup>과 비교했습니다. 테스트 하니스는 V1의 모델 카드에 있는 SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> 점수를 정확히 재현합니다 (V1은 0.7954, CLIP은 0.7306).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>각 막대는 하나의 테스트입니다. 오른쪽 막대는 Hyper3-CLIP V1의 승리, 왼쪽 막대는 CLIP의 승리이며, 길이는 해당 테스트 자체 지표에서의 격차입니다. 그러니 행 사이에서 길이보다는 방향을 비교하세요.</span>
  </span>
</p>
<table>
<thead>
<tr><th>테스트</th><th>측정 내용</th><th>비교에 사용된 V1 점수 계산</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>구성성: 객체, 속성, 관계가 변경된 캡션과 올바른 캡션을 구별하는 능력 (예: “소파 위의 개” 대 “개 위의 소파”)</td><td>cone</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> 텍스트→이미지</td><td>캡션에 대해 올바른 사진이 첫 번째로 오는가?</td><td>Lorentz</td></tr>
<tr><td>COCO, 이미지→텍스트</td><td>사진에 대해 올바른 캡션이 첫 번째로 오는가?</td><td>Lorentz</td></tr>
<tr><td>ImageNet 제로샷</td><td>작업별 학습 없이 이미지를 1,000개 카테고리로 분류 (CLIP 68.64% 대 51.06%)</td><td>Lorentz</td></tr>
<tr><td>광범위-특정 검색</td><td>예: “bird” 같은 광범위 용어 아래의 모든 이미지 찾기</td><td>cone</td></tr>
</tbody>
</table>
<p>V1은 모델 카드가 말하는 부분에서 승리합니다. ImageNet 격차는 맥락이 필요합니다. Hyper3-CLIP 논문은 CLIP을 포함한 모든 베이스라인을 동일한 데이터셋(GRIT)에서 처음부터 학습시킵니다. 반면 우리는 약 4억 개의 이미지-캡션 쌍으로 학습된 OpenAI의 CLIP을 사용했습니다. 우리의 결과는 맥락을 위한 것이지 모델 성능에 대한 판정이 아닙니다. 또한 CLIP은 논문의 계층 지표인 TIE(아래 정의)에서도 1.73 대 2.75로 더 좋은데, 낮을수록 좋으며, 부분적으로는 TIE가 단순 정확도를 보상하기 때문입니다.</p>
<p>광범위-특정 검색은 우리가 만든 테스트입니다. 넓은 용어 아래의 모든 이미지를 요청하고, <em>평균 정밀도</em>(AP, 관련 결과가 목록에서 얼마나 상위에 나타나는지)로 순위를 채점합니다. 용어는 아래에 5~300개의 클래스를 가진 모든 ImageNet 카테고리로, 총 132개이며 채점 전에 고정됩니다.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP이 AP 6.4포인트 앞섭니다 (95% 신뢰 구간 2.1~10.8).</p>
<p>이 격차는 전반적인 부족이 아니라 특정 몇몇 용어에서 비롯됩니다. 중앙값 용어에서는 두 모델이 0.3포인트 이내로 차이납니다. 하지만 “elasmobranch”나 “bovid” 같은 희귀한 분류학 용어에서는 모든 V1 점수 계산 방식이 거의 아무것도 찾지 못하는 반면, CLIP은 85점 이상을 기록합니다. 우리는 이 중 12개 용어를 평이한 영어로 바꾸었습니다. 예를 들어 “elasmobranch”를 “shark or ray”(상어나 가오리)로 다시 표현했습니다.<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup> 8개에서는 V1의 AP가 최대 33에서 47~97 사이로 올라갔고, 그중 여러 용어에서 CLIP과 대등해졌습니다. 그 용어들의 문제는 기하가 아니라 어휘입니다. 유제류는 예외입니다. “hoofed mammal”에 대해 V1은 여전히 아무것도 찾지 못하지만, CLIP은 93점을 기록합니다. V1의 결과는 CLIP보다 표현 방식에 더 의존합니다. “weapon” 대신 “armament”로 요청하면 V1은 79에서 0으로 떨어진 반면, CLIP은 29에서 70으로 올라갔습니다.</p>
<p>hyper³labs는 다른 데이터셋에서 관련 테스트를 실행했습니다. COCO 테스트 이미지 2,953장, 세 개의 광범위 질의(“animal”, “vehicle”, “food”)와 그 하위 28개 카테고리(“dog”, “bus”, “pizza” 등)를 대상으로, 전체 집합에 대한 AP로 채점했습니다. 이것은 그들의 평가이며 2026년 9월 12일에 실행되었습니다. 우리는 모델이 아니라 저장된 임베딩으로 그 검증을 다시 실행했습니다. 질의는 기본 형태(“dog”) 또는 “a photo of ...” 형태로 입력되었습니다:</p>
<table>
<thead>
<tr><th>평균 AP (%)</th><th>기본, 광범위</th><th>기본, 특정</th><th>“a photo of”, 광범위</th><th>“a photo of”, 특정</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 cosine</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cone</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>여기에서는 모든 V1 점수 계산 방식이 평균적으로 CLIP을 이깁니다. 격차는 표현에 따라 달라집니다. Lorentz는 기본 질의에서 6.3~6.6포인트, “a photo of” 질의에서 0.9~1.0포인트 앞섭니다. CLIP은 일부 개별 질의에서는 여전히 이깁니다 (기본 질의의 “food”와 “dog”, 그리고 “a photo of”가 붙은 “animal”). 또한 CLIP의 광범위 질의 상위 20개 결과는 더 많은 하위 카테고리를 포함합니다. 이 테스트는 작습니다. 광범위 개념이 세 개뿐이고 신뢰 구간도 없으며, 128만 개 이미지 중 상위 500개에 대한 AP가 아니라 다중 레이블 집합 전체에 대한 전체 AP를 측정합니다. 이는 ImageNet 결과를 뒤집는 것이 아니라 나란히 놓이는 결과입니다. 두 데이터셋 모두에서 V1의 cosine 점수 계산은 광범위 질의에서 자체 Lorentz 점수 계산보다 좋습니다.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">기하 구조 자체가 바꾸는 것<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>V1의 Lorentz 점수 계산 방식과 동일한 V1의 cosine 점수 계산 방식을 비교하면 기하 구조만 분리됩니다. 동일한 가중치, 동일한 이미지가 사용되며, 유일한 차이는 중심으로부터의 거리가 점수에 반영되는지 여부입니다. Lorentz는 정확도와 계층 지표에서 더 좋고, 광범위 용어 검색에서는 더 나쁩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>각 행은 하나의 측정 기준에서 Lorentz와 cosine을 비교합니다. 오른쪽은 항상 Lorentz가 더 좋다는 뜻이며, 각 행은 저마다의 척도를 가집니다. 0을 넘어서는 구간은 실제 차이입니다.</span>
  </span>
</p>
<p>Lorentz 점수는 방향이 얼마나 잘 일치하는지를 양쪽 점이 중심에서 떨어진 정도에 따라 가중하고, 오직 그 거리들에만 의존하는 항을 결합합니다. Cosine은 방향 일치만 유지합니다. 아래의 격차들은 이러한 ImageNet 작업에서 측정된 것이며, Lorentz가 그렇게 순위를 매기는 이유를 설명하지는 않습니다.</p><blockquote>
<p><strong>궁금한 분들을 위한 수학</strong></p>
<p>점수를 반지름과 각도로 표현하면:</p>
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
<p>첫 번째 항은 각도 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>가 아니라 두 반지름에만 의존하며, 문서의 반지름이 커질수록 더 큰 음수가 됩니다. 두 번째 항은 두 반지름으로 가중된 방향 일치도입니다. 코사인 스코어러는 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>만 사용합니다.</p>
</blockquote>
<p><strong>광범위 용어 검색.</strong> 132개의 광범위 용어에서 Lorentz는 코사인보다 AP가 2.2포인트 낮았고(95% 신뢰 구간 1.7~2.8), 97개 용어에서 더 낮았습니다. 두 스코어러는 프롬프트 템플릿에서 쿼리를 구성하는 방식이 약간 다르지만, 코사인에 Lorentz 쿼리를 적용해도 AP 변동은 0.01포인트에 불과했습니다.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>계층 구조 지표.</strong> Hyper3-CLIP 논문은 잘못된 분류 결과가 WordNet 트리에서 정답으로부터 얼마나 떨어져 있는지를 측정합니다. 허스키를 말라뮤트라고 부르는 것은 찻주전자라고 부르는 것보다 더 나은 실수입니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="모든 오답이 똑같이 틀린 것은 아닙니다. 트리에서 가까운 위치에 있는 추측(말라뮤트)은 멀리 떨어진 추측(찻주전자)보다 더 나은 실수입니다." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>모든 오답이 똑같이 틀린 것은 아닙니다. 트리에서 가까운 위치에 있는 추측(말라뮤트)은 멀리 떨어진 추측(찻주전자)보다 더 나은 실수입니다.</span>
  </span>
</p>
<p>논문의 다섯 가지 지표를 저자들의 정의에 따라 50,000장의 ImageNet 검증 이미지에 적용했습니다.</p>
<blockquote>
<p><strong>다섯 가지 계층 구조 지표</strong></p>
<p>각 지표는 추측값을 WordNet의 "일종의(is a kind of)" 트리에서 정답과 비교합니다.</p>
<ul>
<li><strong>TIE</strong>(트리 유발 오류): 추측에서 정답까지 트리를 따라 이동하는 단계 수. 낮을수록 좋습니다.</li>
<li><strong>LCA</strong>(최소 공통 조상): 추측의 상위 분류(그 위의 더 넓은 범주) 중 정답이 공유하지 않는 수에 1을 더한 값. 낮을수록 좋습니다.</li>
<li><strong>J</strong>(자카드): 두 상위 분류 집합 간의 겹침을 두 집합 중 하나에 속한 모든 상위 분류 대비 비율로 표현. 높을수록 좋습니다.</li>
<li><strong>H-P</strong>(계층 정밀도): 추측의 상위 분류 중 정답이 공유하는 비율. 높을수록 좋습니다.</li>
<li><strong>H-R</strong>(계층 재현율): 정답의 상위 분류 중 추측이 공유하는 비율. 높을수록 좋습니다.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Hyper3-CLIP V1 스코어러</th><th>top-1 정확도 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz는 top-1 정확도를 50.14%에서 51.06%로 높이고(향상 폭의 95% 신뢰 구간 0.72~1.11포인트) 다섯 가지 지표를 모두 개선합니다. 정답은 각 지표에서 완벽한 점수를 받으므로, 이 지표들은 정확도와 실수가 발생한 위치를 함께 반영합니다. 각 스코어러의 실수만 따로 보면, 코사인의 실수가 약간 더 가깝게 위치합니다: 트리 단계 5.598 대 5.629, 차이 0.031(95% 신뢰 구간 0.012~0.049). 서로 다른 이미지 집합에 대한 것이므로 전체 향상을 상쇄하지는 않습니다. 두 효과 모두 작습니다: 전체적으로 TIE 기준 약 1.3%, 오류 기준 약 0.55%입니다.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">하이퍼볼릭 모델을 고려해야 하는 경우<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>하나의 모델과 하나의 주요 이미지 컬렉션에서 증거는 다음과 같은 방향을 가리킵니다:</p>
<ul>
<li><strong>테스트할 가치가 있음</strong>: 쿼리가 이미지에 대해 검색되는 설명형 캡션이거나 객체, 속성, 관계가 결합되는 방식에 의존하는 경우("소파 위의 개")입니다. V1이 승리한 테스트가 바로 이것입니다.</li>
<li><strong>입증되지 않음</strong>: 광범위 용어 검색("모든 새를 보여줘")에는 입증되지 않았습니다. CLIP은 우리의 132개 ImageNet 용어에서 이겼고, V1은 hyper³labs의 세 가지 COCO 개념에서 이겼습니다. V1 내부에서도 중심으로부터의 거리를 무시하는 방식이 이를 사용하는 방식보다 점수가 더 높았습니다. CLIP의 우위는 대부분 희귀한 기술 용어에서 나왔으므로, 사용자가 전문 용어로 검색한다면 해당 용어로 먼저 V1을 테스트하세요.</li>
<li><strong>이 증거로는 해당 없음</strong>: 훨씬 더 많은 데이터로 학습된 모델을 상대로 한 제로샷 분류에는 해당하지 않습니다. OpenAI의 CLIP이 ImageNet에서 17.6포인트 앞섰습니다.</li>
</ul>
<p>하이퍼볼릭 모델을 채택한다면 정확도 측면에서 하이퍼볼릭 점수를 유지하되, 남은 실수가 정답에 더 가까이 위치하게 해줄 것이라고 기대하지는 마세요.</p>
<p>데이터베이스는 장애물이 아닙니다: 1부~3부에서는 Milvus와 Zilliz Cloud의 일반 내적(inner-product) 인덱스에서 이러한 벡터를 실행합니다. 하이퍼볼릭 모델을 시도한다는 것은 컬렉션을 다시 인코딩해야 한다는 뜻이지만, 일단 완료되면 Lorentz와 코사인 점수가 동일한 임베딩에서 나오므로 자체 쿼리에서 두 기하 구조를 모두 비교할 수 있습니다.</p>
<h2 id="Limits" class="common-anchor-header">한계<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>이 결과는 논문의 Hyper3-CLIP 모델이 아니라 한 모델인 Hyper3-CLIP V1에 대한 것입니다.
광범위-특정 테스트는 논문의 설계가 아니라 우리의 설계이며, 계층 비교는 논문의 베이스라인이 아닌
V1에 대한 두 스코어러 간의 비교이므로, 이 중 어떤 것도 논문의 계층 주장을 검증하지 않습니다.
속도를 위해 ImageNet 검색 테스트는 이미지를 fp16으로 인코딩하고 기하 연산은 fp32로 계산했으며,
이는 top-10 중복도 0.999로 전체 fp32 인코딩과 일치합니다. COCO와 SugarCrepe는 전체적으로
fp32이며 발표된 연구와 비교할 수치입니다. 계층 메트릭도 fp32 인코딩을 사용합니다.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Mahmood, Matin; Rueda-Toicen, Antonio; ElBassat, Mohamed 외 (2026). <a href="https://arxiv.org/abs/2608.29313">“Hyper3-CLIP: 계층 조건부 쌍곡선 비전-언어 학습”</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard 외 (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: 대규모 계층형 이미지 데이터베이스”</a>. <em>2009 IEEE 컴퓨터 비전 및 패턴 인식 학술대회</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Miller, George A. (1995). <a href="https://doi.org/10.1145/219717.219748">“WordNet: 영어 어휘 데이터베이스”</a>. <em>Communications of the ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris 외 (2021). <a href="https://arxiv.org/abs/2103.00020">“자연어 지도로부터 전이 가능한 시각 모델 학습”</a>. <em>제38회 국제 기계 학습 학회 회의록</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>Hsieh, Cheng-Yu; Zhang, Jieyu; Ma, Zixian 외 (2023). <a href="https://arxiv.org/abs/2306.14610">“SugarCrepe: 비전-언어 구성성을 위한 해킹 가능한 벤치마크 수정”</a>. <em>Advances in Neural Information Processing Systems 36, Datasets and Benchmarks Track</em>. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>Lin, Tsung-Yi; Maire, Michael; Belongie, Serge 외 (2014). <a href="https://arxiv.org/abs/1405.0312">“Microsoft COCO: 문맥 속의 일반 객체”</a>. <em>Computer Vision – ECCV 2014</em>. Lecture Notes in Computer Science. Vol. 8693. pp. 740–755. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>이전 버전에서는 우리가 직접 고른 14개의 광범위한 용어를 사용했습니다. 같은 방식으로 다시 점수를 매기면 그 14개는 반대 결론을 내립니다. V1의 콘 스코어러가 5.9포인트 앞서며(95% 신뢰 구간 0.5~12.0). 짧고 수기로 고른 목록은 테스트의 세부 사항에 따라 결과가 뒤집힐 수 있으므로, 우리는 규칙에 따라 목록을 고정했습니다. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>우리는 각 용어 대신 평이한 영어로 바꾼 표현 하나를 넣어 동일한 검색을 다시 실행했고, 동일한 이미지에 대해 점수를 매겼습니다. 12개 용어는 V1이 실패한 용어들로 선택했으므로, 이는 그 실패를 설명하지만 132개 용어 비교를 다시 점수화하지는 않습니다. 두 개의 바꾼 표현, “device for fastening things together”와 "bird hunted for sport"는 CLIP에서도 실패했으므로 V1에 대해 아무것도 알려주지 않습니다. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>각 쿼리는 여러 프롬프트 템플릿("a photo of a bird", “a picture of a bird” …)을 평균합니다. Lorentz 쿼리는 모델 저자가 명시한 대로 각 템플릿에 대한 모델의 원시 512개 숫자 출력을 평균하고 그 평균을 쌍곡면 위에 배치합니다. cosine 쿼리는 일반적인 CLIP 규칙을 따릅니다. 각 템플릿의 벡터를 길이 1로 스케일링하고 평균한 뒤 다시 스케일링합니다. 두 버전은 평균적으로 0.4° 차이가 나며, Lorentz 버전에 cosine을 다시 실행하면 AP가 0.01포인트 이동하며, 이 섹션의 모든 차이는 여전히 유효합니다. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
