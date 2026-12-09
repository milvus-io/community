---
id: what-hyperbolic-geometry-does-to-ranking.md
title: ما الذي تفعله الهندسة الزائدية بالترتيب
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
  متى تجرب نموذج التضمين القطعي الزائدي، ومتى يكون CLIP كافياً: Hyper3-CLIP V1
  يتفوق في البحث عن الصور حسب التسمية التوضيحية، بينما CLIP يتفوق في المصطلحات
  الواسعة والتصنيف.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>هذا هو الجزء الرابع من سلسلة مكونة من أربعة أجزاء حول التضمينات الزائدية في البحث المتجهي: كيفية البحث عنها في Milvus و Zilliz Cloud باستخدام الضرب الداخلي العادي، ومتى تكون جديرة بالاستخدام. تقارن هذه المقالة نموذجًا زائديًا مع CLIP لمعرفة أين يربح وأين يخسر. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">الجزء الأول</a> يشرح لماذا يعمل الضرب الداخلي العادي، و<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء الثاني</a> و<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">الجزء الثالث</a> يشغّلانه على Milvus و Zilliz Cloud.</em></p>
<p>تُظهر الأجزاء من 1 إلى 3 أن قاعدة البيانات المتجهية يمكنها إعادة إنتاج ترتيب النموذج الزائدي باستخدام فهرس الضرب الداخلي العادي. تسأل هذه المقالة ما إذا كان هذا الترتيب جديرًا بالاستخدام، باستخدام Hyper3-CLIP V1 من hyper³labs (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>)، وهو نقطة التحقق التي يوصون بها؛ وتذكر ورقتهم البحثية حول Hyper3-CLIP<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> نموذجًا شقيقًا، Hyper3-CLIP.</p>
<p>باختصار: بالمقارنة مع CLIP من OpenAI، وهو نموذج مسطح بحجم مماثل، فإن Hyper3-CLIP V1 أفضل في التسميات التوضيحية التركيبية وفي العثور على الصورة الصحيحة لتسمية توضيحية. وهو أسوأ في العثور على التسمية التوضيحية الصحيحة لصورة، وفي تصنيف ImageNet وفي بحثنا بالمصطلحات الواسعة، حيث تأتي معظم خسائره من كلمات نادرة مثل "elasmobranch" التي لا يتعرف عليها. ضمن V1، فإن التقييم بالهندسة الزائدية الكاملة بدلاً من الاتجاه فقط يجعل التصنيف أكثر دقة بنقطة واحدة تقريبًا ويحقق نتائج أفضل قليلاً في مقاييس التسلسل الهرمي في الورقة البحثية، لكنه يخفض ترتيب عمليات البحث بالمصطلحات الواسعة. النموذج الزائدي جدير بالاختبار إذا كانت استعلاماتك تسميات توضيحية وصفية تُبحث بها مقابل الصور. الأدلة على عمليات البحث الواسعة مثل "طائر" مختلطة، والهندسة لا تجعل الإجابات الخاطئة أقرب إلى الإجابة الصحيحة: تتحسن مقاييس التسلسل الهرمي مع تحسن الدقة، وفي أخطائه وحدها يكون أداء Lorentz أسوأ قليلاً من cosine.</p>
<p>كتذكير، يضع Hyper3-CLIP V1 النصوص والصور على سطح على شكل وعاء، وهو <em>الشكل الزائدي Lorentz</em>، مع وجود المفاهيم العامة قرب المركز والمفاهيم المحددة في الخارج. تستخدم معظم الاختبارات هنا ImageNet،<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> حوالي 1.28 مليون صورة في 1,000 فئة مرتبة في تسلسل WordNet الهرمي "هو نوع من".<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">مقارنةً بنموذج مسطح<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يمكن لـ Hyper3-CLIP V1 تقييم التطابق بثلاث طرق من المتجهات نفسها: <em>Lorentz</em> (الهندسة الزائدية الكاملة)، و<em>cosine</em> (الاتجاه فقط، متجاهلاً المسافة من المركز)، و<em>cone</em> (ما إذا كانت النتيجة تقع أبعد من الاستعلام في نفس الاتجاه تقريبًا، حيث تقع الأشياء الأكثر تحديدًا تحت المفهوم الواسع؛ ويُستخدم لإعادة ترتيب قائمة مختصرة). قارناه مع CLIP ViT-B/16 من OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> يعيد إطار الاختبار الخاص بنا إنتاج درجات SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> على بطاقة طراز V1 بالضبط (0.7954 لـ V1، و0.7306 لـ CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>كل شريط هو اختبار واحد. الأشرطة إلى اليمين هي انتصارات Hyper3-CLIP V1، والأشرطة إلى اليسار هي انتصارات CLIP، والطول هو هامش الفارق في مقياس ذلك الاختبار نفسه، لذا قارن الاتجاهات بدلاً من الأطوال عبر الصفوف.</span>
  </span>
</p>
<table>
<thead>
<tr><th>الاختبار</th><th>ما الذي يقيسه</th><th>مُقيِّم V1 المُقارن</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>التركيبية: تمييز التسمية التوضيحية الصحيحة من تسمية تغيّر فيها كائن أو سمة أو علاقة (“كلب على أريكة” مقابل “أريكة على كلب”)</td><td>cone</td></tr>
<tr><td>COCO،<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> نص إلى صورة</td><td>هل تأتي الصورة الصحيحة أولاً لتسمية توضيحية؟</td><td>Lorentz</td></tr>
<tr><td>COCO، صورة إلى نص</td><td>هل تأتي التسمية التوضيحية الصحيحة أولاً لصورة؟</td><td>Lorentz</td></tr>
<tr><td>ImageNet تصفيري اللقطة</td><td>تصنيف الصور إلى 1,000 فئة دون تدريب خاص بالمهمة (68.64% لـ CLIP مقابل 51.06%)</td><td>Lorentz</td></tr>
<tr><td>الاسترجاع من الواسع إلى المحدد</td><td>العثور على كل صورة تحت مصطلح واسع، مثل “طائر”</td><td>cone</td></tr>
</tbody>
</table>
<p>يفوز V1 حيث تقول بطاقة طرازه ذلك. فجوة ImageNet تحتاج إلى سياق: ورقة Hyper3-CLIP البحثية تدرب جميع خطوطها الأساسية، بما في ذلك CLIP، من الصفر على نفس مجموعة البيانات (GRIT)، بينما استخدمنا CLIP من OpenAI نفسه، المُدرَّب على ما يقارب 400 مليون زوج من صورة وتسمية توضيحية. نتائجنا للسياق، وليست حكمًا على أداء النموذج. كما يسجل CLIP نتائج أفضل في مقياس التسلسل الهرمي للورقة البحثية، TIE (معرَّف أدناه)، حيث بلغ 1.73 مقابل 2.75 عندما يكون الأقل أفضل، جزئيًا لأن TIE يكافئ الدقة الصريحة.</p>
<p>الاسترجاع من الواسع إلى المحدد هو اختبارنا الخاص. نطلب كل صورة تحت مصطلح واسع ونقيّم الترتيب بـ <em>متوسط الدقة</em> (AP، مدى ارتفاع النتائج ذات الصلة في القائمة). المصطلحات هي كل فئة من فئات ImageNet التي تضم من 5 إلى 300 فئة تحتها، 132 في المجمل، محددة مسبقًا قبل التقييم.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> يتقدم CLIP بفارق 6.4 نقطة AP (فاصل الثقة 95% من 2.1 إلى 10.8).</p>
<p>يأتي هذا التقدم من عدد قليل من المصطلحات وليس من قصور عام. بالنسبة لمصطلح الوسيط، يكون النموذجان ضمن 0.3 نقطة، ولكن في المصطلحات التصنيفية النادرة مثل "elasmobranch" و"bovid"، لا يجد كل مُقيِّم من V1 شيئًا تقريبًا، بينما يسجل CLIP أعلى من 85. أعدنا صياغة 12 من هذه المصطلحات بالإنجليزية البسيطة، مثل "سمك قرش أو شفنين" لـ "elasmobranch".<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup> في 8 منها، انتقل V1 من AP يبلغ 33 كحد أقصى إلى ما بين 47 و97، متعادلاً مع CLIP في العديد منها. بالنسبة لتلك، المشكلة هي المفردات، وليست الهندسة. الثدييات ذات الحوافر هي الاستثناء: "ثديي ذو حوافر" ما زال لا يجد شيئًا لـ V1، بينما يسجل CLIP 93. تعتمد نتائج V1 أيضًا على الصياغة أكثر من نتائج CLIP: طلب "أسلحة حربية" بدلاً من "سلاح" خفض V1 من 79 إلى 0، بينما ارتفع CLIP من 29 إلى 70.</p>
<p>أجرت hyper³labs اختبارًا ذا صلة على مجموعة بيانات مختلفة: 2,953 صورة اختبار من COCO، ثلاثة استعلامات واسعة ("حيوان"، "مركبة"، "طعام") وفئاتها الفرعية الـ 28 ("كلب"، "حافلة"، "بيتزا" …)، مُقيَّمة بـ AP على المجموعة الكاملة. هذا تقييمهم، أُجري في 12 سبتمبر 2026؛ أعدنا تشغيل فحصه على التضمينات المحفوظة، وليس على النموذج. كُتبت الاستعلامات إما مجردة ("كلب") أو بصيغة "صورة لـ …":</p>
<table>
<thead>
<tr><th>متوسط AP (%)</th><th>مجردة، واسعة</th><th>مجردة، محددة</th><th>"صورة لـ"، واسعة</th><th>"صورة لـ"، محددة</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73.64</td><td>68.21</td><td>76.81</td><td>71.25</td></tr>
<tr><td>V1 cosine</td><td>81.65</td><td>75.63</td><td>79.50</td><td>72.49</td></tr>
<tr><td>V1 Lorentz</td><td>79.94</td><td>74.79</td><td>77.70</td><td>72.26</td></tr>
<tr><td>V1 cone</td><td>81.74</td><td>75.42</td><td>79.73</td><td>72.25</td></tr>
</tbody>
</table>
<p>هنا يتفوق كل مُقيِّم من V1 على CLIP في المتوسط. يعتمد الهامش على الصياغة: يتقدم Lorentz بفارق 6.3 إلى 6.6 نقاط مع الاستعلامات المجردة وبفارق 0.9 إلى 1.0 مع "صورة لـ". لا يزال CLIP يفوز في بعض الاستعلامات الفردية ("طعام" و"كلب" المجردتان، و"حيوان" مع "صورة لـ")، وتغطي نتائجه العشرون الأولى لاستعلام واسع فئات فرعية أكثر. الاختبار صغير، بثلاثة مفاهيم واسعة وبدون فترات ثقة، ويقيس AP الكامل على مجموعة متعددة التصنيفات وليس AP على أفضل 500 من أصل 1.28 مليون صورة. إنه يجاور نتيجة ImageNet بدلاً من قلبها. في كلتا مجموعتي البيانات، يتفوق مُقيِّم V1 cosine على مُقيِّمه Lorentz الخاص في الاستعلامات الواسعة.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">ما الذي تغيّره الهندسة نفسها<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>مقارنة مُقيِّم Lorentz الخاص بـ V1 مع مُقيِّم cosine الخاص به يعزل الهندسة: نفس الأوزان، نفس الصور، والفرق الوحيد هو ما إذا كانت المسافة من المركز تُحتسب. يحقق Lorentz دقة أفضل ومقاييس تسلسل هرمي أفضل، وأداءً أسوأ في البحث بالمصطلحات الواسعة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>يقارن كل صف Lorentz مع cosine في مقياس واحد؛ اليمين يعني دائمًا أن Lorentz أفضل، ولكل صف مقياسه الخاص. الفاصل الذي يتجاوز الصفر هو فرق حقيقي.</span>
  </span>
</p>
<p>تجمع درجة Lorentz بين مدى تطابق الاتجاهات، مرجحًا بمدى بُعد كلتا النقطتين عن المركز، مع حد يعتمد فقط على تلك المسافات. يحتفظ cosine فقط بتطابق الاتجاه. الفجوات أدناه مُقاسة على مهام ImageNet هذه؛ وهي لا تفسر لماذا يرتب Lorentz بالطريقة التي يرتب بها.</p><blockquote>
<p><strong>الرياضيات، للفضوليين</strong></p>
<p>كتابة الدرجة بنصف القطر والزاوية:</p>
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
<p>الحد الأول يعتمد فقط على نصفي القطر، وليس على الزاوية <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>، ويصبح أكثر سالبيةً كلما كبر نصف قطر المستند. أما الثاني فهو تطابق الاتجاه، مرجَّحًا بنصفي القطر معًا. مُقيِّم جيب التمام يحتفظ بـ <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span> فقط.</p>
</blockquote>
<p><strong>البحث بالمصطلحات الواسعة.</strong> على المصطلحات الواسعة الـ132، تراجعت درجات لورنتز بمقدار 2.2 نقطة من AP مقارنةً بجيب التمام (بفاصل ثقة 95% من 1.7 إلى 2.8)، وكانت أقل في 97 منها. يبني المُقيِّمان استعلاماتهما من قوالب المطالبات بشكل مختلف قليلاً، لكن إعطاءَ مُقيِّم جيب التمام استعلامَ لورنتز غيّر قيمة AP لديه بمقدار 0.01 نقطة فقط.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>مقاييس التدرج الهرمي.</strong> يقيس بحث Hyper3-CLIP مدى بُعد التصنيف الخاطئ عن الإجابة الصحيحة في شجرة WordNet؛ فوصف كلب الهاسكي بأنه مالاموت خطأ أفضل من وصفه بأنه إبريق شاي.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Not all wrong answers are equally wrong. A guess that lands close in the tree (malamute) is a better mistake than one far away (teapot)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>ليست كل الإجابات الخاطئة خاطئةً بالقدر نفسه. تخمينٌ يقع قريبًا في الشجرة (مالاموت) خطأ أفضل من تخمين بعيد عنها (إبريق شاي).</span>
  </span>
</p>
<p>استخدمنا مقاييس الورقة الخمسة، بتعاريف المؤلفين، على صور تحقق ImageNet البالغ عددها 50,000.</p>
<blockquote>
<p><strong>المقاييس الهرمية الخمسة</strong></p>
<p>يقارن كلٌّ منها التخمين بالحقيقة في شجرة «نوعٌ من» في WordNet.</p>
<ul>
<li><strong>TIE</strong> (خطأ محفَّز بالشجرة): عدد الخطوات عبر الشجرة من التخمين إلى الحقيقة. الأقل أفضل.</li>
<li><strong>LCA</strong> (أدنى سلف مشترك): عدد أسلاف التخمين (الفئات الأوسع فوقه) التي لا تشاركها الحقيقة، زائد واحد. الأقل أفضل.</li>
<li><strong>J</strong> (جاكار): التداخل بين مجموعتي الأسلاف، كنسبة من مجموع أسلاف أيٍّ منهما. الأكثر أفضل.</li>
<li><strong>H-P</strong> (الدقة الهرمية): حصة أسلاف التخمين التي تشاركها الحقيقة. الأكثر أفضل.</li>
<li><strong>H-R</strong> (الاستدعاء الهرمي): حصة أسلاف الحقيقة التي يشاركها التخمين. الأكثر أفضل.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>مُقيِّم Hyper3-CLIP V1</th><th>دقة top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 cosine</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>يرفع لورنتز دقة top-1 من 50.14% إلى 51.06% (فاصل ثقة 95% للكسب يتراوح بين 0.72 و1.11 نقطة) ويحسّن جميع المقاييس الخمسة. الإجابة الصحيحة تُحرز نتيجة مثالية في كلٍّ منها، لذا تخلط هذه المقاييس بين الدقة ومكان وقوع الأخطاء. وإذا نظرنا فقط إلى أخطاء كل مُقيِّم على حدة، نجد أن أخطاء جيب التمام تقع أقرب قليلًا: 5.598 خطوة شجرية مقابل 5.629، أي فرق قدره 0.031 (فاصل ثقة 95% بين 0.012 و0.049). لكنّ هاتين مجموعتان مختلفتان من الصور، لذلك لا يلغي هذا الكسبَ الإجمالي. كلا التأثيرين صغير: نحو 1.3% على TIE إجمالًا، ونحو 0.55% على الأخطاء.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">متى تفكر في نموذج زائدي<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>على نموذج واحد ومجموعة صور رئيسية واحدة، تشير الأدلة إلى الآتي:</p>
<ul>
<li><strong>يستحق التجربة</strong> إذا كانت استعلاماتك عناوينَ وصفية تُبحث في الصور، أو تعتمد على كيفية دمج الكائنات والصفات والعلاقات (مثل «كلب على أريكة»). هذه هي الاختبارات التي فاز بها V1.</li>
<li><strong>غير مُثبَت</strong> للبحث بالمصطلحات الواسعة (مثل «أرني كل الطيور»). فاز CLIP على مصطلحات ImageNet الـ132 لدينا، وفاز V1 على مفاهيم COCO الثلاثة لدى hyper³labs؛ وداخل V1 كان تجاهل المسافة من المركز أفضل من استخدامها. جاء معظم تفوّق CLIP من كلمات تقنية نادرة، لذا إذا كان مستخدموك يبحثون بمفردات متخصصة، فاختبر V1 على تلك الكلمات أولًا.</li>
<li><strong>ليس بناءً على هذا الدليل</strong> للتصنيف الصفري ضد نموذج مُدرَّب على بيانات أكثر بكثير: فقد تفوّق CLIP من OpenAI على ImageNet بمقدار 17.6 نقطة.</li>
</ul>
<p>إذا اعتمدت أحدها، فاحتفظ بالدرجة الزائدية لمكسبها في الدقة، لكن لا تعتمد عليها لجعل الأخطاء المتبقية تقع أقرب إلى الإجابة الصحيحة.</p>
<p>قاعدة البيانات ليست العائق: الأجزاء من 1 إلى 3 تشغّل هذه المتجهات على فهرس ضرب داخلي بسيط في Milvus وZilliz Cloud. تجربة نموذج زائدي تعني إعادة ترميز مجموعتك، لكن بمجرد إتمام ذلك تأتي درجتا لورنتز وجيب التمام من التضمينات نفسها، لذا يمكنك مقارنة الهندستين على استعلاماتك الخاصة.</p>
<h2 id="Limits" class="common-anchor-header">القيود<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تغطي هذه النتائج نموذجًا واحدًا، Hyper3-CLIP V1، وليس نموذج Hyper3-CLIP المذكور في الورقة البحثية. اختبار الانتقال من العام إلى الخاص هو تصميمنا، وليس تصميم الورقة، والمقارنة الهرمية تجري بين مُقيِّمَين على V1، وليس ضد خطوط الأساس في الورقة، لذا لا شيء من هذا يختبر ادعاء الورقة حول التسلسل الهرمي. من أجل السرعة، شفّر اختبار استرجاع ImageNet الصور بتنسيق fp16 وحسب الهندسة بتنسيق fp32، وهو ما يتوافق مع تشفير كامل fp32 مع تداخل بنسبة 0.999 في أفضل 10 نتائج. أما COCO وSugarCrepe فهما بتنسيق fp32 بالكامل وهما الرقمان اللذان يُقارنان بالأعمال المنشورة؛ وتستخدم مقاييس التسلسل الهرمي أيضًا تشفير fp32.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>محمود، متين؛ رويدا-تويسين، أنطونيو؛ البسات، محمد؛ وآخرون. (2026). <a href="https://arxiv.org/abs/2608.29313">«Hyper3-CLIP: تدريب الرؤية واللغة الزائدي المشروط بالتسلسل الهرمي»</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>دينغ، جيا؛ دونغ، وي؛ سوشر، ريتشارد؛ وآخرون. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">«ImageNet: قاعدة بيانات صور هرمية واسعة النطاق»</a>. <em>مؤتمر IEEE 2009 حول الرؤية الحاسوبية والتعرف على الأنماط</em>. ص. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>ميلر، جورج أ. (1995). <a href="https://doi.org/10.1145/219717.219748">«WordNet: قاعدة بيانات معجمية للغة الإنجليزية»</a>. <em>اتصالات ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>رادفورد، أليك؛ كيم، جونغ ووك؛ هالاسي، كريس؛ وآخرون. (2021). <a href="https://arxiv.org/abs/2103.00020">«تعلم نماذج بصرية قابلة للنقل من الإشراف باللغة الطبيعية»</a>. <em>وقائع المؤتمر الدولي الثامن والثلاثين للتعلم الآلي</em>. PMLR. المجلد 139. ص. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>هسي، تشنغ-يو؛ تشانغ، جييو؛ ما، زيكسيان؛ وآخرون. (2023). <a href="https://arxiv.org/abs/2306.14610">«SugarCrepe: إصلاح معايير قابلة للاختراق للتكوينية في الرؤية واللغة»</a>. <em>تقدمات في أنظمة معالجة المعلومات العصبية 36</em>، مسار مجموعات البيانات والمعايير. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>لين، تسونغ-يي؛ ماير، مايكل؛ بيلونجي، سيرج؛ وآخرون. (2014). <a href="https://arxiv.org/abs/1405.0312">«Microsoft COCO: كائنات شائعة في السياق»</a>. <em>الرؤية الحاسوبية – ECCV 2014</em>. ملاحظات المحاضرات في علوم الحاسوب. المجلد 8693. ص. 740–755. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>استخدمت نسخة سابقة 14 مصطلحًا واسعًا اخترناها يدويًا. عند إعادة تقييمها بنفس الطريقة، تعطي هذه المصطلحات الـ14 حكمًا معاكسًا: مُقيِّم المخروط في V1 يتقدم بـ5.9 نقاط (فاصل ثقة 95% من 0.5 إلى 12.0). يمكن لقائمة قصيرة منتقاة يدويًا أن تنقلب على تفاصيل الاختبار، لذا ثبّتنا القائمة بقاعدة. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>أعدنا تشغيل نفس البحث مع إعادة صياغة واحدة بالإنجليزية البسيطة بدلاً من كل مصطلح، مع التقييم على نفس الصور. اخترنا المصطلحات الـ12 لأن V1 فشل فيها، لذا يفسر هذا تلك الإخفاقات لكنه لا يعيد تقييم مقارنة المصطلحات الـ132. اثنتان من إعادة الصياغة، "جهاز لتثبيت الأشياء معًا" و"طائر يُصطاد للرياضة"، فشلتا أيضًا في CLIP، لذا لا تخبراننا بشيء عن V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>يأخذ كل استعلام متوسط عدة قوالب مطالبات ("صورة طائر"، "صورة لطائر"...). يحسب استعلام لورينتز متوسط مخرجات النموذج الخام المكونة من 512 رقمًا لكل قالب ويضع المتوسط على السطح الزائدي، كما يحدد مؤلفو النموذج. يتبع استعلام جيب التمام اصطلاح CLIP المعتاد: قياس متجه كل قالب إلى الطول 1، ثم حساب المتوسط، ثم إعادة القياس. تشير النسختان إلى فرق قدره 0.4 درجة في المتوسط، وإعادة تشغيل جيب التمام على نسخة لورينتز غيّرت AP بمقدار 0.01 نقطة، مع استمرار كل اختلاف في هذا القسم. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
