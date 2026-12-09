---
id: what-hyperbolic-geometry-does-to-ranking.md
title: 双曲几何对排序的影响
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
  何时尝试使用双曲 embedding 模型，以及何时 CLIP 就足够了：Hyper3-CLIP V1 在按标题搜索图像方面更胜一筹，而 CLIP
  在广泛术语和分类方面表现更佳。
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>这是关于向量搜索中双曲嵌入的四篇系列文章的第 4 部分：如何用纯内积在 Milvus 和 Zilliz Cloud 中搜索它们，以及何时值得使用它们。本文比较了一个双曲模型与 CLIP，看看它在哪些方面胜出、在哪些方面落败。<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第 1 部分</a>解释了为什么纯内积有效，<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第 2 部分</a>和<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">第 3 部分</a>在 Milvus 和 Zilliz Cloud 上运行了它。</em></p>
<p>第 1 到第 3 部分表明，向量数据库可以用纯内积索引重现双曲模型的排序。本文要问的是，这种排序是否值得拥有，使用 hyper³labs 的 Hyper3-CLIP V1（<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>，他们推荐的 checkpoint）；他们的 Hyper3-CLIP 论文<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>报告了一个同系列模型 Hyper3-CLIP。</p>
<p>简而言之：与 OpenAI 的 CLIP（一个大小相近的平面模型）相比，Hyper3-CLIP V1 在组合性文本描述和为文本描述找到正确照片方面表现更好。它在为照片找到正确文本描述、ImageNet 分类以及我们的宽泛词条搜索上表现更差，其大部分损失来自它不认识的稀有词汇，如“elasmobranch”（软骨鱼）。在 V1 内部，使用完整的双曲几何而非仅方向进行评分，分类准确率提高约一个百分点，在论文的层级指标上得分略高，但它在宽泛词条搜索上的排名较低。如果你的查询是针对图像的描述性文本描述，那么双曲模型值得一试。对于“bird”（鸟）等宽泛搜索的证据好坏参半，几何结构并不会让错误答案更接近正确答案：层级指标随准确率一同提升，而单看错误时，Lorentz 比 cosine 稍差。</p>
<p>提醒一下，Hyper3-CLIP V1 将文本和图像放置在碗状表面上，即<em>洛伦兹双曲面</em>，一般概念靠近中心，特定概念更靠外。这里的大多数测试使用 ImageNet，<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>约 128 万张图像分为 1,000 个类别，按 WordNet 的“是一种”层级排列。<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">与平面模型对比<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 可以用三种方式从相同的向量对匹配进行评分：<em>Lorentz</em>（完整的双曲几何）、<em>cosine</em>（仅方向，忽略距中心的距离）和<em>cone</em>（结果是否比查询更靠外且方向大致相同，宽泛概念下的更具体事物位于此处；用于对候选列表重新排序）。我们将其与 OpenAI 的 CLIP ViT-B/16 进行了比较。<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup>我们的测试框架精确复现了 V1 模型卡片上的两个 SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup>分数（V1 为 0.7954，CLIP 为 0.7306）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>每个条形代表一个测试。向右的条形是 Hyper3-CLIP V1 获胜，向左的条形是 CLIP 获胜，长度是该测试自身指标上的差距，因此比较方向而非跨行的长度。</span>
  </span>
</p>
<table>
<thead>
<tr><th>测试</th><th>衡量内容</th><th>对比的 V1 评分器</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>组合性：从对象、属性或关系被改变的文本描述中分辨出正确的文本描述（“一只狗在沙发上”与“一只沙发放在狗身上”）</td><td>cone</td></tr>
<tr><td>COCO，<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup>文本到图像</td><td>对于一段文本描述，正确的照片是否排在第一位？</td><td>Lorentz</td></tr>
<tr><td>COCO，图像到文本</td><td>对于一张照片，正确的文本描述是否排在第一位？</td><td>Lorentz</td></tr>
<tr><td>ImageNet 零样本</td><td>在没有任务特定训练的情况下将图像分类到 1,000 个类别中（CLIP 68.64% 对 51.06%）</td><td>Lorentz</td></tr>
<tr><td>宽泛到具体检索</td><td>查找宽泛词条下的每张图像，如“bird”（鸟）</td><td>cone</td></tr>
</tbody>
</table>
<p>V1 的获胜之处与其模型卡片所述一致。ImageNet 的差距需要背景说明：Hyper3-CLIP 论文在同一个数据集（GRIT）上从头训练了所有基线模型，包括 CLIP，而我们使用的是 OpenAI 自家的 CLIP，在约 4 亿个图像-文本对上训练。我们的结果仅供参考背景，而非对模型性能的定论。CLIP 在论文的层级指标 TIE（定义见下文）上得分也更好，为 1.73 对 2.75，数值越低越好，部分原因是 TIE 奖励纯粹的准确率。</p>
<p>宽泛到具体检索是我们自己的测试。我们查询一个宽泛词条下的每张图像，并按平均精度（AP，相关结果出现在列表中的位置有多靠前）对排序评分。这些词条是每个在它之下有 5 到 300 个子类的 ImageNet 类别，共 132 个，在评分前就已确定。<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup>CLIP 领先 6.4 个 AP 点（95% 置信区间 2.1 到 10.8）。</p>
<p>这一领先来自少数几个词条，而非整体性的不足。对于中位词条，两个模型相差在 0.3 分以内，但在“elasmobranch”（软骨鱼）和“bovid”（牛科动物）等稀有分类学术语上，每个 V1 评分器几乎都找不到任何结果，而 CLIP 得分在 85 以上。我们将其中 12 个词条改写为通俗英语，例如用“shark or ray”（鲨鱼或鳐鱼）代替“elasmobranch”（软骨鱼）。<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup>其中 8 个词条，V1 从最多 33 的 AP 提高到 47 到 97 之间，在几个词条上与 CLIP 持平。对这些词条来说，问题是词汇，而不是几何。有蹄哺乳动物是个例外：“hoofed mammal”（有蹄哺乳动物）对 V1 仍然找不到任何结果，而 CLIP 得分 93。V1 的结果也比 CLIP 更依赖措辞：查询“armament”（军械）而非“weapon”（武器）使 V1 从 79 降到 0，而 CLIP 从 29 升到 70。</p>
<p>hyper³labs 在另一个数据集上运行了一个相关测试：2,953 张 COCO 测试图像、三个宽泛查询（“animal”（动物）、“vehicle”（车辆）、“food”（食物））及其 28 个子类别（“dog”（狗）、“bus”（公交车）、“pizza”（披萨）……），在整个数据集上按 AP 评分。这是他们的评估，于 2026 年 9 月 12 日运行；我们在保存的嵌入上重新运行了它的检查，而不是在模型上。查询要么以裸词形式输入（“dog”），要么以“a photo of …”（一张……的照片）形式输入：</p>
<table>
<thead>
<tr><th>平均 AP (%)</th><th>裸词，宽泛</th><th>裸词，具体</th><th>“a photo of”，宽泛</th><th>“a photo of”，具体</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 cosine</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cone</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>在这里，每个 V1 评分器在平均分上都超过了 CLIP。差距取决于措辞：Lorentz 在裸词查询上领先 6.3 到 6.6 分，在带“a photo of”的查询上领先 0.9 到 1.0 分。CLIP 仍然赢得了一些单独的查询（裸词“food”和“dog”，以及带“a photo of”的“animal”），而且它对宽泛查询的前 20 个结果覆盖了更多子类别。这个测试规模很小，只有三个宽泛概念，没有置信区间，它衡量的是多标签集上的完整 AP，而不是 128 万张图像中前 500 名结果上的 AP。它与 ImageNet 的结果并存，而不是推翻它。在两个数据集上，V1 的 cosine 评分器在宽泛查询上都胜过其自身的 Lorentz 评分器。</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">几何结构本身改变了什么<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>将 V1 的 Lorentz 评分器与其自身的 cosine 评分器进行比较，可以单独分离出几何结构的影响：相同的权重、相同的图像，唯一区别在于距中心的距离是否计入。Lorentz 在准确率和层级指标上表现更好，在宽泛词条搜索上表现更差。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>每一行在同一项指标上比较 Lorentz 与 cosine；向右始终表示 Lorentz 更好，每行有自己的刻度。区间不包含零，即为真实差异。</span>
  </span>
</p>
<p>Lorentz 分数将按两点距中心距离加权的方向匹配程度，与一个仅取决于这些距离的项相结合。Cosine 只保留方向匹配。下面的差距是在这些 ImageNet 任务上衡量的；它们并不能解释 Lorentz 为何如此排序。</p><blockquote>
<p><strong>数学部分，给好奇的读者</strong></p>
<p>用半径和角度表示得分：</p>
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
<p>第一项只取决于两个半径，与角度 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span> 无关，并且随着文档半径增大而变得更负。第二项是方向匹配，由两个半径加权。余弦评分器仅保留 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>。</p>
</blockquote>
<p><strong>宽泛词搜索。</strong>在 132 个宽泛词上，Lorentz 得分比 cosine 低 2.2 个 AP 点（95% 置信区间 1.7 到 2.8），并且在其中 97 个词上更低。两种评分器从提示模板构建查询的方式略有不同，但将 Lorentz 的查询用于 cosine 后，其 AP 仅变动了 0.01 个点。<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>层级指标。</strong>Hyper3-CLIP 论文衡量错误分类在 WordNet 树中距离正确答案有多远：把哈士奇叫做阿拉斯加雪橇犬，比把它叫做茶壶是更好的错误。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="并非所有错误答案都一样错误。落在树中靠近正确答案（malamute，阿拉斯加雪橇犬）的猜测，比离得很远（teapot，茶壶）的错误更好。" class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>并非所有错误答案都一样错误。落在树中靠近正确答案（malamute，阿拉斯加雪橇犬）的猜测，比离得很远（teapot，茶壶）的错误更好。</span>
  </span>
</p>
<p>我们使用了论文的五个指标，采用作者的定义，在 50,000 张 ImageNet 验证图像上进行测试。</p>
<blockquote>
<p><strong>五个层级指标</strong></p>
<p>每个指标都在 WordNet 的“是一种”树中比较预测与真实答案。</p>
<ul>
<li><strong>TIE</strong>（树诱导误差）：从预测到真实答案在树中经过的步数。越低越好。</li>
<li><strong>LCA</strong>（最低公共祖先）：真实答案未共享的预测祖先（即其上方更宽泛的类别）数量，再加上 1。越低越好。</li>
<li><strong>J</strong>（Jaccard）：两个祖先集合的重叠程度，占两者中任意一个全部祖先的比例。越高越好。</li>
<li><strong>H-P</strong>（层级精确率）：预测的祖先中被真实答案共享的比例。越高越好。</li>
<li><strong>H-R</strong>（层级召回率）：真实答案的祖先中被预测共享的比例。越高越好。</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Hyper3-CLIP V1 评分器</th><th>top-1 准确率 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz 将 top-1 准确率从 50.14% 提升到 51.06%（增益的 95% 置信区间为 0.72 到 1.11 个百分点），并改善了全部五个指标。一个正确的答案在每个指标上都得满分，所以这些指标混合了准确率和错误落点的位置。如果只看每个评分器自身的错误，cosine 的错误落点略近一些：5.598 个树步对 5.629 个树步，差异为 0.031（95% 置信区间 0.012 到 0.049）。这些是不同的图像集合，因此这并不能抵消整体增益。两种效应都很小：在整体 TIE 上约为 1.3%，在错误上约为 0.55%。</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">何时考虑使用双曲模型<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在一个模型和一个主要图像集合上，证据指向以下几点：</p>
<ul>
<li><strong>值得测试</strong>：如果您的查询是描述性说明文字，用于在图像中检索，或依赖于物体、属性和关系如何组合（例如“沙发上的狗”）。这些是 V1 胜出的测试。</li>
<li><strong>尚未证实</strong>：对于宽泛词搜索（例如“给我看所有的鸟”）。CLIP 在我们的 132 个 ImageNet 词项上获胜，V1 在 hyper³labs 的三个 COCO 概念上获胜；而在 V1 内部，忽略到中心的距离得分优于使用它。CLIP 的优势大部分来自罕见的技术词汇，因此如果您的用户使用专业词汇搜索，请先用这些词测试 V1。</li>
<li><strong>本证据不支持</strong>：对在远更多数据上训练的模型进行零样本分类。OpenAI 的 CLIP 在 ImageNet 上领先 17.6 个点。</li>
</ul>
<p>如果您确实采用双曲模型，请为了准确率上的增益保留双曲分数，但不要指望它能让剩余的错误落在更接近正确答案的位置。</p>
<p>数据库并不是障碍：第 1 到第 3 部分在 Milvus 和 Zilliz Cloud 的普通内积索引上运行这些向量。尝试双曲模型确实意味着需要重新编码您的 Collection，但一旦完成，Lorentz 和 cosine 分数都来自相同的 Embeddings，因此您可以在自己的查询上比较这两种几何。</p>
<h2 id="Limits" class="common-anchor-header">局限<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>这些结果只涉及一个模型，即 Hyper3-CLIP V1，而不是论文中的 Hyper3-CLIP 模型。从宽泛到具体的测试是我们自行设计的，并非论文中的测试；层级比较是在 V1 的两个评分器之间进行的，而不是与论文的基线对比，因此这些结果都不能检验论文关于层级的论断。为提升速度，ImageNet 检索测试以 fp16 编码图像，并用 fp32 计算几何，这与完全以 fp32 编码的结果在 top-10 重叠率为 0.999 的情况下一致。COCO 和 SugarCrepe 全程使用 fp32，它们是与已发表工作比较的数值；层级指标也同样使用 fp32 编码。</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Mahmood, Matin; Rueda-Toicen, Antonio; ElBassat, Mohamed; 等 (2026). <a href="https://arxiv.org/abs/2608.29313">“Hyper3-CLIP：层级条件下的双曲视觉-语言训练”</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; 等 (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet：大规模层级图像数据库”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. 第 248–255 页. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Miller, George A. (1995). <a href="https://doi.org/10.1145/219717.219748">“WordNet：面向英语的词汇数据库”</a>. <em>Communications of the ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; 等 (2021). <a href="https://arxiv.org/abs/2103.00020">“从自然语言监督中学习可迁移的视觉模型”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. 第 139 卷. 第 8748–8763 页. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>Hsieh, Cheng-Yu; Zhang, Jieyu; Ma, Zixian; 等 (2023). <a href="https://arxiv.org/abs/2306.14610">“SugarCrepe：修复视觉-语言组合性的可破解基准”</a>. <em>Advances in Neural Information Processing Systems 36</em>, 数据集与基准测试赛道. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>Lin, Tsung-Yi; Maire, Michael; Belongie, Serge; 等 (2014). <a href="https://arxiv.org/abs/1405.0312">“Microsoft COCO：上下文中的常见对象”</a>. <em>Computer Vision – ECCV 2014</em>. Lecture Notes in Computer Science. 第 8693 卷. 第 740–755 页. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>早期版本使用了我们手工挑选的 14 个宽泛术语。以相同方式重新评分后，这 14 个术语得出了相反的结论：V1 的圆锥评分器领先 5.9 分（95% 置信区间为 0.5 到 12.0）。一份简短、手工挑选的列表可能会因测试细节而反转，因此我们按规则固定了列表。 <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>我们使用每个术语的简单英语释义代替原术语，重新运行了同样的检索，并针对相同的图像评分。我们之所以选择这 12 个术语，是因为 V1 在这些术语上表现不佳，因此这解释了这些失败，但并未对 132 项术语的比较重新评分。有两个释义——“用于固定物品的装置”和“作为运动猎捕的鸟”——对 CLIP 也失败了，因此它们无法提供有关 V1 的任何信息。 <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>每个查询都会对多个提示模板（<span dir="ltr">"a photo of a bird"</span>、<span dir="ltr">“a picture of a bird”</span>……）取平均。Lorentz 查询按模型作者的说明，对每个模板的模型原始 512 维输出取平均，并将该平均值置于双曲面上。余弦查询遵循通常的 CLIP 约定：将每个模板的向量缩放为单位长度，取平均，再重新缩放。两个版本的方向平均相差 0.4°，在 Lorentz 版本上重新运行余弦查询使 AP 移动了 0.01 个点，本节中的所有差异仍然成立。 <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
