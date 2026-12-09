---
id: what-hyperbolic-geometry-does-to-ranking.md
title: 雙曲幾何如何影響排序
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
desc: 何時該嘗試雙曲嵌入模型，以及何時CLIP就已足夠：Hyper3-CLIP V1 在依圖片說明文字搜尋圖片方面勝出，CLIP 則在廣泛術語與分類上表現較佳。
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>這是關於在向量搜尋中使用雙曲嵌入的四篇系列文章中的第四篇：如何在 Milvus 和 Zilliz Cloud 中以純量積（plain inner product）搜尋它們，以及它們在何時值得使用。這篇文章將雙曲模型與 CLIP 進行比較，檢視它在哪些方面表現優異、在哪些方面表現遜色。<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">第一部</a>說明了為什麼純量積有效，而<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">第二部</a>和<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">第三部</a>分別在 Milvus 和 Zilliz Cloud 上執行。</em></p>
<p>第一至三部顯示，向量資料庫可以用純量積索引重現雙曲模型的排名結果。這篇文章要探討的是，這樣的排名是否值得採用，使用的是 hyper³labs 的 Hyper3-CLIP V1（<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>），這是他們推薦的檢查點；他們的 Hyper3-CLIP 論文<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>中報告了一個同系列模型 Hyper3-CLIP。</p>
<p>簡而言之：相較於 OpenAI 的 CLIP（一個規模相近的平面模型），Hyper3-CLIP V1 在組合式描述（compositional captions）以及為描述找到正確照片方面表現更好。但在為照片找到正確描述、ImageNet 分類以及我們的廣義詞搜尋方面則較差，其中大部分的損失來自於諸如「elasmobranch」等它無法辨識的罕見詞彙。在 V1 內部，使用完整的雙曲幾何而非僅用方向進行評分，會使分類準確度提升約一個百分點，並在論文的層級指標上略為改善，但會使廣義詞搜尋的排名下降。如果你的查詢是描述性的文字，且搜尋對象是圖片，那麼雙曲模型值得一試。對於「bird」這類廣義搜尋的證據則好壞參半，而且幾何特性並不會讓錯誤答案更接近正確答案：層級指標會隨著準確度一起改善，而在錯誤答案的評估上，Lorentz 的表現略遜於 cosine。</p>
<p>提醒一下，Hyper3-CLIP V1 將文字和圖像放置在一個碗狀曲面（即 <em>Lorentz 雙曲面</em>）上，一般概念靠近中心，特定概念則位於較外圍。這裡的大多數測試使用 ImageNet，<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup>約 128 萬張圖片，分屬 1,000 個類別，並依 WordNet 的「is a kind of」（是一種）階層排列。<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">與平面模型比較<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 可以用三種方式從相同的向量來評估配對分數：<em>Lorentz</em>（完整的雙曲幾何）、<em>cosine</em>（僅方向，忽略與中心的距離）以及 <em>cone</em>（判斷結果是否位於查詢外圍且大致同方向的位置，也就是廣義概念下較特定事物所在之處；用於對候選清單重新排序）。我們將其與 OpenAI 的 CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> 進行比較。我們的測試框架可以精確重現 V1 模型卡上的 SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> 分數（V1 為 0.7954，CLIP 為 0.7306）。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>每個長條代表一個測試。右側的長條代表 Hyper3-CLIP V1 勝出，左側的長條代表 CLIP 勝出，長度代表該測試自身指標的差距幅度，因此在跨列比較時應看方向而非長度。</span>
  </span>
</p>
<table>
<thead>
<tr><th>測試</th><th>衡量內容</th><th>比較所用的 V1 評分器</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>組合性：從物件、屬性或關係被變更的描述中辨別正確描述（例如「a dog on a sofa」vs「a sofa on a dog」）</td><td>cone</td></tr>
<tr><td>COCO，<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> 文字到圖像</td><td>給定一段描述時，正確照片是否排在第一位？</td><td>Lorentz</td></tr>
<tr><td>COCO，圖像到文字</td><td>給定一張照片時，正確描述是否排在第一位？</td><td>Lorentz</td></tr>
<tr><td>ImageNet 零樣本</td><td>在沒有任務特定訓練的情況下，將圖像分類到 1,000 個類別中（CLIP 68.64% 對 51.06%）</td><td>Lorentz</td></tr>
<tr><td>廣義到特定檢索</td><td>找出廣義詞（例如「bird」）之下的所有圖像</td><td>cone</td></tr>
</tbody>
</table>
<p>V1 在其模型卡宣稱表現良好的項目上確實勝出。ImageNet 的差距需要脈絡說明：Hyper3-CLIP 論文是在相同資料集（GRIT）上從頭訓練所有基線模型（包括 CLIP），而我們使用的是 OpenAI 自家的 CLIP，其訓練資料約為 4 億組圖像-描述配對。我們的結果是提供參考脈絡，而非對模型表現的定論。CLIP 在論文的層級衡量指標 TIE（定義見下文）上也表現較好，分數為 1.73 對 2.75（數值越低越好），部分原因是 TIE 會獎勵單純的準確度。</p>
<p>廣義到特定檢索是我們自己的測試。我們要求找出廣義詞之下的所有圖像，並以<em>平均精確度</em>（AP，即相關結果在清單中的排名有多前面）來評分。測試詞彙是每個底下有 5 至 300 個子類別的 ImageNet 類別，共 132 個，且在評分前就先固定。<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup>CLIP 領先 6.4 個 AP 百分點（95% 信賴區間為 2.1 至 10.8）。</p>
<p>這個領先來自少數幾個詞彙，而非整體性的落後。對於中位數的詞彙，兩個模型差距在 0.3 個百分點以內，但在諸如「elasmobranch」和「bovid」等罕見分類學詞彙上，每個 V1 評分器幾乎都找不到任何結果，而 CLIP 的得分超過 85。我們將其中 12 個詞彙改寫成簡單英文，例如將「elasmobranch」改為「shark or ray」。<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup>其中 8 個詞彙的 V1 AP 從最多 33 提升到 47 至 97 之間，其中數個與 CLIP 持平。就這些詞彙而言，問題在於詞彙量，而非幾何特性。有蹄哺乳動物是例外：「hoofed mammal」對 V1 仍然找不到任何結果，而 CLIP 得分為 93。V1 的結果也比 CLIP 更依賴措辭：將查詢從「weapon」改為「armament」，使 V1 從 79 降到 0，而 CLIP 則從 29 上升到 70。</p>
<p>hyper³labs 在不同資料集上執行了一項相關測試：2,953 張 COCO 測試圖像、三個廣義查詢（「animal」、「vehicle」、「food」）及其 28 個子類別（「dog」、「bus」、「pizza」等），以完整資料集上的 AP 評分。這是他們的評測，執行於 2026 年 9 月 12 日；我們是在已儲存的嵌入上重新執行其檢查，而非在模型上。查詢以裸詞形式（例如「dog」）或「a photo of …」形式輸入：</p>
<table>
<thead>
<tr><th>平均 AP (%)</th><th>裸詞，廣義</th><th>裸詞，特定</th><th>「a photo of」，廣義</th><th>「a photo of」，特定</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 cosine</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cone</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>這裡每個 V1 評分器在平均表現上都勝過 CLIP。差距取決於措辭：Lorentz 在裸詞查詢上領先 6.3 至 6.6 個百分點，在「a photo of」查詢上則領先 0.9 至 1.0 個百分點。CLIP 仍在某些個別查詢上勝出（裸詞的「food」和「dog」，以及「a photo of」形式的「animal」），而且其在廣義查詢的前 20 名結果涵蓋了更多子類別。這個測試規模較小，只有三個廣義概念且沒有信賴區間，而且衡量的是多標籤資料集上的完整 AP，而非 128 萬張圖像中前 500 名的 AP。它與 ImageNet 的結果並列參考，而非推翻該結果。在兩個資料集上，V1 的 cosine 評分器在廣義查詢上的表現都優於其自身的 Lorentz 評分器。</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">幾何特性本身改變了什麼<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>將 V1 的 Lorentz 評分器與其自身的 cosine 評分器進行比較，可以隔離出幾何特性的影響：相同的權重、相同的圖像，唯一差異在於是否計算與中心的距離。Lorentz 在準確度和層級指標上表現較好，但在廣義詞搜尋上表現較差。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>每一列在一項衡量指標上比較 Lorentz 與 cosine；右側永遠代表 Lorentz 較佳，而且每一列都有自己的尺度。信賴區間未涵蓋零代表存在真實差異。</span>
  </span>
</p>
<p>Lorentz 分數結合了方向匹配的程度（以兩個點與中心的距離作為加權），再加上一個僅取決於這些距離的項。Cosine 僅保留方向匹配的部分。以下列出的差距是在這些 ImageNet 任務上衡量得出的；它們並不能解釋為什麼 Lorentz 會以那樣的方式排序。</p><blockquote>
<p><strong>數學細節，供好奇的讀者參考</strong></p>
<p>用半徑與角度表示分數：</p>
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
<p>第一項只取決於兩個半徑，與角度 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span> 無關，而且會隨著文件的半徑增大而變得更負。第二項是方向匹配，由兩個半徑加權。cosine 計分器只保留 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>。</p>
</blockquote>
<p><strong>廣義詞彙搜尋。</strong>在 132 個廣義詞彙上，Lorentz 的 AP 比 cosine 低 2.2 個百分點（95% 信賴區間 1.7 至 2.8），並在其中 97 個詞彙上表現較低。這兩個計分器從提示模板建構查詢的方式略有不同；然而，將 Lorentz 的查詢交給 cosine 使用，其 AP 只變動了 0.01 分。<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>階層式指標。</strong>Hyper3-CLIP 論文衡量錯誤分類在 WordNet 樹狀結構中距離正確答案多遠：把哈士奇誤認為阿拉斯加雪橇犬，會比把它誤認為茶壺是更好的錯誤。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="並非所有錯誤答案都錯得一樣。落在樹中較近位置的猜測（阿拉斯加雪橇犬）會比距離很遠的猜測（茶壺）是更好的錯誤。" class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>並非所有錯誤答案都錯得一樣。落在樹中較近位置的猜測（阿拉斯加雪橇犬）會比距離很遠的猜測（茶壺）是更好的錯誤。</span>
  </span>
</p>
<p>我們在 50,000 張 ImageNet 驗證影像上，使用論文中的五個指標，並採用作者給出的定義。</p>
<blockquote>
<p><strong>五個階層式指標</strong></p>
<p>每一項都將猜測與 WordNet 的「is a kind of」樹狀結構中的正確答案進行比較。</p>
<ul>
<li><strong>TIE</strong>（樹狀誘發誤差）：從猜測到正確答案在樹中所需經過的步數。越低越好。</li>
<li><strong>LCA</strong>（最低共同祖先）：正確答案沒有共享的猜測祖先（即其上方的較廣義類別）數量，再加一。越低越好。</li>
<li><strong>J</strong>（傑卡德）：兩個祖先集合之間的重疊，佔兩者任一方的所有祖先的比例。越高越好。</li>
<li><strong>H-P</strong>（階層式精確度）：正確答案也有共享的猜測祖先所佔比例。越高越好。</li>
<li><strong>H-R</strong>（階層式召回率）：猜測也有共享的正確答案祖先所佔比例。越高越好。</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Hyper3-CLIP V1 計分器</th><th>top-1 準確率 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz 將 top-1 準確率從 50.14% 提升到 51.06%（增益的 95% 信賴區間為 0.72 至 1.11 個百分點），並改善了全部五個指標。正確答案在每一項都得滿分，因此這些指標混合了準確率與錯誤落點的位置。若只看各計分器自己的錯誤，cosine 的錯誤落點略近一些：5.598 個樹狀步驟對比 5.629 個，差異為 0.031（95% 信賴區間 0.012 至 0.049）。由於它們是不同影像集合，因此這不會抵消整體增益。兩種效應都很小：整體 TIE 約 1.3%，錯誤部分約 0.55%。</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">何時該考慮雙曲模型<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>在一個模型和一個主要影像集合上，證據指向以下方向：</p>
<ul>
<li><strong>值得測試</strong>：如果您的查詢是針對影像搜尋的描述性說明文字，或取決於物件、屬性與關係如何組合（例如「一隻狗在沙發上」）。這些正是 V1 勝出的測試。</li>
<li><strong>尚未證實</strong>：對於廣義詞彙搜尋（例如「給我看每一隻鳥」）。CLIP 在我們 132 個 ImageNet 詞彙上勝出，V1 在 hyper³labs 的三個 COCO 概念上勝出；而在 V1 內部，忽略與中心的距離比使用它得分更高。CLIP 的領先優勢大多來自罕見的專業詞彙，因此如果您的使用者使用專業詞彙搜尋，請先用這些詞彙測試 V1。</li>
<li><strong>以此證據而言並不支持</strong>：對抗一個在遠更多資料上訓練的模型進行 zero-shot 分類。OpenAI 的 CLIP 在 ImageNet 上領先了 17.6 個百分點。</li>
</ul>
<p>如果您確實採用其中一個，請保留雙曲計分器以獲得其準確率優勢，但不要指望它能讓其餘的錯誤落點更接近正確答案。</p>
<p>資料庫並非障礙：第 1 至第 3 部分在 Milvus 和 Zilliz Cloud 的純內積索引上執行這些向量。嘗試雙曲模型的確意味著要重新編碼您的集合，但一旦完成，Lorentz 和 cosine 分數就會來自相同的嵌入向量，因此您可以在自己的查詢上比較兩種幾何。</p>
<h2 id="Limits" class="common-anchor-header">限制<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>這些結果涵蓋單一模型 Hyper3-CLIP V1，而非論文中的 Hyper3-CLIP 模型。
由廣到特定的測試是我們自行設計，而非論文原有的；階層比較也是兩個評分器在 V1 上的比較，
而非對照論文的基準，因此這些測試皆未檢驗論文的階層主張。為求速度，ImageNet 檢索測試
以 fp16 編碼影像，並以 fp32 計算幾何結構；其結果與完整 fp32 編碼一致，前 10 名重疊率為 0.999。
COCO 與 SugarCrepe 全程使用 fp32，是與已發表成果比較時應參考的數據；階層指標同樣使用 fp32 編碼。</p>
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
<li id="fn7" class="footnote-item"><p>較早的版本使用我們手工挑選的 14 個較為寬泛的詞彙。以相同方式重新評分後，這 14 個詞彙卻得出相反的結論：V1 的錐體評分器領先 5.9 分（95% 信賴區間為 0.5 至 12.0）。簡短且手工挑選的清單可能因測試細節而翻盤，因此我們改用規則來固定清單。 <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>我們以每個詞彙的平實英文同義改寫取代原詞，重新執行相同的搜尋，並以相同影像進行評分。我們選擇這 12 個詞彙是因為 V1 在這些詞彙上失敗，因此這能解釋那些失敗，但不會為 132 個詞彙的比較重新評分。其中兩個改寫「device for fastening things together」與「bird hunted for sport」對 CLIP 也失敗，因此它們無法告訴我們關於 V1 的資訊。 <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>每個查詢都會平均多個提示模板（「a photo of a bird」、「a picture of a bird」……）。Lorentz 查詢會先平均每個模板的模型原始 512 維輸出，再將平均值放到雙曲面上，如模型作者所指定。餘弦查詢則遵循一般的 CLIP 慣例：將每個模板的向量縮放到長度 1、取平均、再重新縮放。這兩個版本平均指向相差 0.4°，而以 Lorentz 版本重新執行餘弦計算時，AP 變動了 0.01 分，本節中的所有差異仍然成立。 <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
