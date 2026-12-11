---
id: what-hyperbolic-geometry-does-to-ranking.md
title: 双曲幾何学がランキングに与える影響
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
  双曲線埋め込みモデルを試すべき時、そしてCLIPで十分な時：Hyper3-CLIP
  V1はキャプションによる画像検索で優れており、CLIPは幅広い用語と分類で優れている
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>これは、ベクトル検索における双曲埋め込みに関する4部構成シリーズの第4部です。MilvusとZilliz Cloudで素の内積を使って双曲埋め込みを検索する方法と、どのような場合に使う価値があるかを解説します。本記事では、双曲モデルをCLIPと比較し、どこで勝ち、どこで負けるかを検証します。<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第1部</a>では素の内積が機能する理由を説明し、<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第2部</a>と<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">第3部</a>ではMilvusとZilliz Cloudでの実行を紹介します。</em></p>
<p>第1部から第3部では、ベクトルデータベースが素の内積インデックスを使用して双曲モデルのランキングを再現できることを示しました。本記事では、hyper³labsが推奨するチェックポイントであるHyper3-CLIP V1（<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>）を使用して、そのランキングに価値があるかどうかを検討します。彼らのHyper3-CLIP論文<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>では、姉妹モデルであるHyper3-CLIPが報告されています。</p>
<p>要するに、同程度の規模の平坦なモデルであるOpenAIのCLIPと比較すると、Hyper3-CLIP V1は、構成的キャプションと、キャプションに適した写真を見つけることに関しては優れています。一方、写真に適したキャプションを見つけること、ImageNet分類、そして私たちの広域検索では劣っています。この検索でV1が劣る点のほとんどは、「elasmobranch」のような、V1が認識できない希少語に起因します。V1内では、方向のみを使うのではなく完全な双曲幾何でスコアリングすると、分類の精度が約1ポイント向上し、論文の階層指標でもわずかに良いスコアとなりますが、広域検索のランキングは低くなります。クエリが画像に対して検索される説明的なキャプションである場合、双曲モデルは試す価値があります。「bird」のような広域検索の証拠は賛否両論であり、幾何が誤った回答を正解に近づけるわけではありません。階層指標は精度とともに改善されますが、誤りだけに注目すると、Lorentzはcosineよりもわずかに劣ります。</p>
<p>念のため説明すると、Hyper3-CLIP V1はテキストと画像を、ボウル型の曲面である<em>ローレンツ双曲面</em>上に配置します。一般的な概念は中心付近に、具体的な概念はより外側に位置します。ここでのテストのほとんどはImageNet<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>を使用します。これはWordNetの「〜の一種である」階層<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup>に配置された1,000カテゴリ、約128万枚の画像で構成されています。</p>
<h2 id="Against-a-flat-model" class="common-anchor-header">平坦なモデルとの比較<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1は、同じベクトルから3つの方法でマッチをスコアリングできます。<em>Lorentz</em>（完全な双曲幾何）、<em>cosine</em>（方向のみで、中心からの距離を無視）、<em>cone</em>（結果が、大まかに同じ方向でクエリよりも外側に位置するかどうか。広い概念の下にあるより具体的なものはそこに位置します。ショートリストの再ランキングに使用されます）です。これをOpenAIのCLIP ViT-B/16<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup>と比較しました。私たちのテストハーネスは、V1のモデルカードに記載されている両方のSugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup>スコアを正確に再現します（V1は0.7954、CLIPは0.7306）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>各バーは1つのテストを表します。右側のバーはHyper3-CLIP V1の勝利、左側のバーはCLIPの勝利を示し、長さはそのテスト固有の指標における差です。行をまたいで比較する際は、長さではなく方向を比較してください。</span>
  </span>
</p>
<table>
<thead>
<tr><th>テスト</th><th>測定内容</th><th>比較したV1スコアラー</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>構成性：オブジェクト、属性、または関係が変更されたキャプションから正しいキャプションを見分ける（"a dog on a sofa" vs "a sofa on a dog"）</td><td>cone</td></tr>
<tr><td>COCO、<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup>テキストから画像へ</td><td>キャプションに対して正しい写真が最初に来るか？</td><td>Lorentz</td></tr>
<tr><td>COCO、画像からテキストへ</td><td>写真に対して正しいキャプションが最初に来るか？</td><td>Lorentz</td></tr>
<tr><td>ImageNetゼロショット</td><td>タスク固有のトレーニングなしで画像を1,000カテゴリに分類（CLIP 68.64% 対 51.06%）</td><td>Lorentz</td></tr>
<tr><td>広域から特定への検索</td><td>「bird」のような広い用語の下にあるすべての画像を見つける</td><td>cone</td></tr>
</tbody>
</table>
<p>V1はモデルカードが示す分野で勝利します。ImageNetの差には文脈が必要です。Hyper3-CLIP論文では、CLIPを含むすべてのベースラインを同じデータセット（GRIT）でゼロからトレーニングしていますが、私たちはOpenAI自身のCLIP（約4億組の画像とキャプションのペアでトレーニング）を使用しました。私たちの結果は文脈を提供するためのものであり、モデル性能の判定ではありません。CLIPは論文の階層指標であるTIE（後述）でも優れており、低い方が良いところ、2.75に対して1.73を記録しています。これは部分的に、TIEが単純な精度を評価するためです。</p>
<p>広域から特定への検索は私たち独自のテストです。広い用語の下にあるすべての画像を要求し、平均適合率（AP、関連する結果がリストのどのくらい上位に現れるか）でランキングを評価します。対象用語は、下に5〜300のクラスを持つすべてのImageNetカテゴリ、合計132個で、スコアリング前に固定されています。CLIPが6.4 APポイント（95%信頼区間2.1〜10.8）リードしています。</p>
<p>このリードは全体的な性能不足によるものではなく、いくつかの用語によるものです。中央値の用語では2つのモデルの差は0.3ポイント以内ですが、「elasmobranch」や「bovid」のような希少な分類学用語では、すべてのV1スコアラーがほとんど何も見つけられないのに対し、CLIPは85以上のスコアを獲得します。これらの用語のうち12個を、「elasmobranch」を「shark or ray」にするなど、平易な英語で言い換えました。そのうち8個では、V1のAPは最大33から47〜97の範囲に改善し、いくつかはCLIPと同等になりました。これらの場合、問題は幾何ではなく語彙にあります。有蹄哺乳類は例外です。「hoofed mammal」ではV1は依然として何も見つけられませんが、CLIPは93を獲得します。V1の結果はCLIPよりも言い回しに依存します。「weapon」ではなく「armament」と尋ねると、V1は79から0に落ちましたが、CLIPは29から70に上昇しました。</p>
<p>hyper³labsは別のデータセットで関連するテストを実施しました。2,953枚のCOCOテスト画像、3つの広域クエリ（"animal"、"vehicle"、"food"）とその28の子カテゴリ（"dog"、"bus"、"pizza" …）を、全セットに対するAPで評価したものです。これは彼らの評価であり、2026年9月12日に実行されました。私たちはそのチェックをモデルではなく保存済み埋め込みに対して再実行しました。クエリは、裸のまま（"dog"）または"a photo of …"として入力されました。</p>
<table>
<thead>
<tr><th>平均AP（%）</th><th>裸のまま、広域</th><th>裸のまま、特定</th><th>"a photo of"付き、広域</th><th>"a photo of"付き、特定</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 cosine</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cone</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>ここでは、すべてのV1スコアラーが平均でCLIPに勝っています。差は言い回しによって異なります。Lorentzは裸のクエリでは6.3〜6.6ポイント、"a photo of"付きでは0.9〜1.0ポイントリードします。CLIPは一部の個別クエリ（裸の"food"と"dog"、"a photo of"付きの"animal"）では依然として勝っており、広域クエリに対するCLIPの上位20件の結果はより多くの子カテゴリをカバーしています。このテストは小規模で、3つの広域概念のみで信頼区間もなく、128万枚の画像の上位500件に対するAPではなく、マルチラベルセット全体に対する完全なAPを測定しています。これはImageNetの結果を覆すものではなく、それと並ぶものです。両方のデータセットで、V1のcosineスコアラーは広域クエリにおいて自身のLorentzスコアラーに勝っています。</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">幾何自体がもたらす変化<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>V1のLorentzスコアラーを同じV1のcosineスコアラーと比較すると、幾何の影響だけを切り分けられます。同じ重み、同じ画像であり、唯一の違いは中心からの距離を考慮するかどうかです。Lorentzは精度と階層指標で優れており、広域検索では劣ります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>各行は1つの指標についてLorentzとcosineを比較しています。右は常にLorentzが優れていることを意味し、各行には独自のスケールがあります。ゼロをまたがない区間は実際の差を表します。</span>
  </span>
</p>
<p>Lorentzスコアは、方向の一致の度合いを、中心から両方の点がどれだけ離れているかに応じて重み付けし、さらにそれらの距離のみに依存する項を組み合わせたものです。cosineは方向の一致のみを使用します。以下の差は、これらのImageNetタスクで測定されたものです。Lorentzがなぜそのようにランキングするのかを説明するものではありません。</p><blockquote>
<p><strong>数学に興味がある方へ</strong></p>
<p>スコアを半径と角度で表すと：</p>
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
M1001 80h400000v40h-400000z"></path></svg></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.2561em;"><span></span></span></span></span></span></span></span></span></p>
<p>最初の項は2つの半径のみに依存し、角度<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>には依存しません。また、ドキュメントの半径が大きくなるほど、より負の方向に大きくなります。2番目の項は、両方の半径で重み付けされた方向の一致です。コサイン・スコアラーは<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>のみを保持します。</p>
</blockquote>
<p><strong>広義語検索。</strong> 132の広義語において、Lorentzはコサインより2.2 APポイント低く（95%信頼区間 1.7〜2.8）、そのうち97件で低いスコアとなりました。2つのスコアラーはプロンプトテンプレートからクエリをわずかに異なる方法で構築しますが、コサインにLorentzのクエリを与えてもAPの変化はわずか0.01ポイントでした。<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>階層メトリクス。</strong> Hyper3-CLIPの論文では、WordNetツリーにおいて誤った分類が正解からどの程度離れているかを測定しています。ハスキーをマラミュートと呼ぶ間違いは、ティーポットと呼ぶ間違いよりも良い間違いです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Not all wrong answers are equally wrong. A guess that lands close in the tree (malamute) is a better mistake than one far away (teapot)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>すべての誤答が同じように間違っているわけではありません。ツリー内で正解に近い推測（マラミュート）は、遠く離れた推測（ティーポット）よりも良い間違いです。</span>
  </span>
</p>
<p>我々は、著者らの定義に従った論文の5つのメトリクスを、50,000枚のImageNet検証画像で使用しました。</p>
<blockquote>
<p><strong>5つの階層メトリクス</strong></p>
<p>各メトリクスは、WordNetの「〜の一種である」ツリーにおいて、推測と正解を比較します。</p>
<ul>
<li><strong>TIE</strong>（ツリー誘導誤差）：推測から正解までのツリーのステップ数。小さいほど良好。</li>
<li><strong>LCA</strong>（最小共通祖先）：推測の祖先（その上位にあるより広いカテゴリ）のうち、正解が共有していない数に1を加えたもの。小さいほど良好。</li>
<li><strong>J</strong>（ジャッカード）：2つの祖先集合の重なりを、どちらかの全祖先に対する割合として表したもの。大きいほど良好。</li>
<li><strong>H-P</strong>（階層的適合率）：推測の祖先のうち正解が共有している割合。大きいほど良好。</li>
<li><strong>H-R</strong>（階層的再現率）：正解の祖先のうち推測が共有している割合。大きいほど良好。</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Hyper3-CLIP V1 スコアラー</th><th>top-1 精度 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentzはtop-1精度を50.14%から51.06%に引き上げ（利得の95%信頼区間は0.72〜1.11ポイント）、5つのメトリクスすべてを改善します。正解は各メトリクスで完全なスコアになるため、これらのメトリクスは精度と間違いの位置を組み合わせたものとなります。各スコアラー自身の間違いだけを見ると、コサインの間違いはわずかに近い位置にあります：5.629ツリーステップに対して5.598、差は0.031（95%信頼区間 0.012〜0.049）です。これらは異なる画像の集合であるため、全体的な利得を打ち消すものではありません。両方の効果は小さいものです：TIE全体で約1.3%、誤差で約0.55%です。</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">双曲幾何モデルを検討すべきタイミング<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>1つのモデルと1つの主要な画像コレクションに関する証拠は、次のことを示しています：</p>
<ul>
<li><strong>テストする価値あり</strong>：クエリが画像に対して検索される説明的なキャプションである場合、またはオブジェクト・属性・関係の組み合わせ方に依存する場合（「ソファの上の犬」）。これらはV1が勝利したテストです。</li>
<li><strong>未証明</strong>：広義語検索（「すべての鳥を見せて」）。CLIPは我々の132のImageNet用語で勝利し、V1はhyper³labsの3つのCOCOコンセプトで勝利しました。またV1内では、中心からの距離を無視する方が、使用するよりも良いスコアとなりました。CLIPのリードの大部分は珍しい専門用語によるものであるため、ユーザーが専門的な語彙で検索する場合は、まずそれらの語彙でV1をテストしてください。</li>
<li><strong>この証拠では裏付けられない</strong>：はるかに多くのデータで学習されたモデルに対するゼロショット分類。OpenAIのCLIPはImageNetで17.6ポイントリードしました。</li>
</ul>
<p>仮に採用する場合でも、精度の利点のために双曲スコアを維持してください。ただし、残りの間違いを正解の近くに位置させることについては期待しないでください。</p>
<p>データベースは障害ではありません：パート1〜3は、MilvusおよびZilliz Cloudの単純な内積インデックス上でこれらのベクトルを実行しています。双曲幾何モデルを試すことはコレクションの再エンコードを意味しますが、それが完了すれば、Lorentzとコサインのスコアは同じ埋め込みから得られるため、独自のクエリで両方の幾何学を比較できます。</p>
<h2 id="Limits" class="common-anchor-header">制限事項<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>これらの結果は、論文のHyper3-CLIPモデルではなく、1つのモデルであるHyper3-CLIP V1に関するものです。広範から特定へのテストは、論文のものではなく我々の設計です。階層比較は、論文のベースラインに対するものではなく、V1上の2つのスコアラー間の比較です。したがって、これらはいずれも論文の階層に関する主張を検証するものではありません。速度を考慮して、ImageNet検索テストでは画像をfp16でエンコードし、幾何計算をfp32で行いました。これは、トップ10のオーバーラップが0.999である完全なfp32エンコードと一致します。COCOとSugarCrepeは全体を通してfp32であり、公表された研究と比較すべき数値です。階層メトリクスもfp32エンコードを使用します。</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Mahmood, Matin; Rueda-Toicen, Antonio; ElBassat, Mohamed; et al. (2026). <a href="https://arxiv.org/abs/2608.29313">「Hyper3-CLIP: 階層条件付き双曲型視覚言語トレーニング」</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">「ImageNet: 大規模階層画像データベース」</a>. <em>2009 IEEEコンピュータビジョン・パターン認識会議</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Miller, George A. (1995). <a href="https://doi.org/10.1145/219717.219748">「WordNet: 英語のための語彙データベース」</a>. <em>Communications of the ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">「自然言語監督による転移可能な視覚モデルの学習」</a>. <em>第38回国際機械学習会議予稿集</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>Hsieh, Cheng-Yu; Zhang, Jieyu; Ma, Zixian; et al. (2023). <a href="https://arxiv.org/abs/2306.14610">「SugarCrepe: 視覚言語の構成性のためのハッキング可能なベンチマークの修正」</a>. <em>Advances in Neural Information Processing Systems 36</em>, データセット・ベンチマークトラック. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>Lin, Tsung-Yi; Maire, Michael; Belongie, Serge; et al. (2014). <a href="https://arxiv.org/abs/1405.0312">「Microsoft COCO: 文脈中の一般的な物体」</a>. <em>コンピュータビジョン – ECCV 2014</em>. Lecture Notes in Computer Science. Vol. 8693. pp. 740–755. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>初期バージョンでは、私たちが手作業で選んだ14の広範な用語を使用しました。同じ方法で再スコアリングすると、その14項目は逆の判定を示します。V1のコーン・スコアラーが5.9ポイント（95%信頼区間0.5～12.0）リードします。短く手作業で選んだリストはテストの詳細によって結果が反転することがあるため、私たちはルールによってリストを固定しました。 <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>私たちは、各用語の代わりに平易な英語の言い換えを1つ用いて同じ検索を再実行し、同じ画像に対してスコアリングしました。V1がそれらに失敗したため、私たちはこの12の用語を選びました。つまり、これはそれらの失敗を説明するものですが、132項目の比較を再スコアリングするものではありません。「物を固定するための装置」と「スポーツのために狩られる鳥」という2つの言い換えはCLIPでも失敗したため、これらはV1について何も教えてくれません。 <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>各クエリは、複数のプロンプトテンプレート（「鳥の写真」、「鳥の絵」など）を平均します。Lorentzクエリは、モデルの作者が指定するように、各テンプレートについてモデルの生の512個の数値出力を平均し、その平均を双曲面上に配置します。コサインクエリは通常のCLIPの慣例に従います。各テンプレートのベクトルを長さ1にスケーリングし、平均し、再スケーリングします。2つのバージョンは平均して0.4°の差を示し、Lorentzバージョンでコサインを再実行するとAPが0.01ポイント移動しましたが、このセクションのすべての差は依然として成り立ちます。 <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
