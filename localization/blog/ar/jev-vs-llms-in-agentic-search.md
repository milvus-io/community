---
id: jev-vs-llms-in-agentic-search.md
title: Jev مقابل LLMs في البحث الوكيلي
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  اختبرنا Jev في DeepSearcher وMemSearch وVector Graph RAG لمعرفة أين يحسّن زمن
  اتخاذ القرار والتكلفة—وأين لا تزال أدوات إعادة الترتيب المخصصة ونماذج اللغات
  الكبيرة تتفوق.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> يشهد اهتمامًا كبيرًا مؤخرًا، وأستطيع أن أرى السبب.</p>
<p>معظم نماذج اللغة الكبيرة مصممة لتوليد النصوص. أما <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>، وهو أول نموذج من نوع System One لدى TypeSafe AI، فيتّبع نهجًا مختلفًا. أعطِه بعض السياق وسؤالًا، وسيعيد قرارًا مباشرةً: اختيارًا، أو درجة، أو حكمًا صواب/خطأ. ولا حاجة لتوليد استجابة مطولة، ما يعني أن هذه القرارات يمكن أن تكون أسرع وأقل تكلفة بكثير.</p>
<p>أول حالة استخدام خطرت ببالي كانت <strong>البحث الوكيل</strong>.</p>
<p>وكلاء البحث يتخذون قرارات باستمرار. هل يواصلون البحث أم يتوقفون؟ أي الذكريات المسترجعة تستحق الاحتفاظ بها؟ أي العلاقات ينبغي تتبعها للوصول إلى إجابة؟ اليوم، تُدار الكثير من هذه القرارات بواسطة نماذج لغوية كبيرة عامة الغرض، حتى وإن كان الناتج المتوقع غالبًا مجرد درجة أو نعم/لا.</p>
<p>إذا استطاع Jev اتخاذ تلك القرارات بالجودة نفسها، لكن بسرعة أكبر وتكلفة أقل، فقد يغيّر الطريقة التي نبني بها خطوط أنابيب البحث الوكيل.</p>
<p>لذلك قررت أن أضعه على المحك.</p>
<p>لقد أدمجت Jev في ثلاثة من مشاريعنا مفتوحة المصدر —<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> و<a href="https://github.com/zilliztech/memsearch">MemSearch</a> و<a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>— وقارنته بالنماذج المستخدمة بالفعل في سير عمل الاسترجاع لهذه المشاريع.</p>
<p>غطّت التجارب الثلاث مهامًا صعبة بشكل متزايد، بدءًا من تحديد موعد إيقاف البحث وصولًا إلى إعادة ترتيب الذكريات وتصفية العلاقات في الاسترجاع متعدد القفزات. أتاحت لي النتائج صورة أوضح بكثير حول أين يتألق Jev، وأين لا يزال استخدام نموذج أكثر تخصصًا أو قوة أكثر منطقية.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev مقابل نماذج اللغة الكبيرة في البحث الوكيل: نفس معدل الاسترجاع، وقرارات أسرع 4 مرات<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في 2025، جلب Deep Research من OpenAI قدرًا كبيرًا من الاهتمام إلى البحث الوكيل: فبدلًا من استرجاع المعلومات مرة واحدة وإنتاج إجابة فورًا، يبحث الوكيل بشكل تكراري، مستخدمًا ما تعلّمه ليقرر الخطوة التالية.</p>
<p>بنينا مشروع <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> مفتوح المصدر حول هذه الفكرة، مما يتيح للوكلاء البحث بشكل تكراري في البيانات الخاصة للإجابة عن أسئلة معقدة. أحد القرارات في هذه العملية مثير للاهتمام بشكل خاص: <strong>هل يملك الوكيل أدلة كافية لوقف البحث؟</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>عادةً ما نستخدم نموذجًا لغويًا كبيرًا لإصدار هذا الحكم. لكن النموذج ليس مطلوبًا منه الإجابة عن سؤال المستخدم؛ فهو يحتاج فقط إلى النظر في سجل البحث الحالي وتحديد ما إذا كانت جولة استرجاع إضافية ضرورية أم لا.</p>
<p>بدا ذلك مهمة مثالية لـ Jev.</p>
<p>استخدمت 100 سؤال متعدد القفزات من بيانات تقييم DeepSearcher، وقارنت Jev 1.13.0 مع خدمة DeepSeek Flash المستخدمة في سير العمل الحالي. تلقى كلا النموذجين نفس سجل البحث المسجَّل، واتخذا قرارات الإيقاف مقابل نفس مسارات البحث، وبحد أقصى سبع جولات.</p>
<p>وهذا ما وجدناه.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>كانت نتائج الاسترجاع متطابقة تقريبًا. حقق كلا النموذجين نسبة Recall@5 بلغت 93.25%، واحتاج Jev إلى نفس عدد جولات البحث تقريبًا.</p>
<p>لكن Jev كان أسرع بكثير. انخفض زمن الاستجابة الوسيط لواجهة API من 2.23 ثانية إلى 0.55 ثانية — أي تحسين بمقدار <strong>4 أضعاف</strong> تقريبًا. كما انخفضت التكلفة التقديرية لقرارات الإيقاف بنحو <strong>7.5 مرة</strong>.</p>
<p>إنها صفقة جيدة جدًا.</p>
<p>وللتوضيح، تقيس هذه الأرقام خطوة قرار الإيقاف فقط، وليس خط أنابيب البحث الوكيل بأكمله. تستبعد تقديرات التكلفة الاسترجاع وتوليد الإجابات الوسيطة واستدعاءات النماذج الأخرى. كما يقيس Recall@5 استرجاع الأدلة وليس دقة الإجابة النهائية.</p>
<p>وعلى الرغم من أن النموذجين حققا نفس معدل الاسترجاع الإجمالي، إلا أنهما لم يتخذا دائمًا قرارات إيقاف متطابقة. ومع ذلك، قدّم Jev لهذه المهمة نفس جودة الاسترجاع الإجمالية بجزء صغير من زمن استجابة القرار وتكلفته.</p>
<p>أعتقد أن السبب واضح ومباشر. النموذج لا يحتاج إلى توليد تفسير أو التفكير في سؤال مفتوح. المهمة دائمًا واحدة: بالنظر إلى الأدلة المجمعة حتى الآن، هل توجد معلومات كافية للإجابة؟</p>
<p>بمجرد تأطير السؤال بهذه الطريقة، يحتاج النظام فقط إلى قرار منظم.</p>
<p><strong>بالنسبة لهذا النوع من القرارات المحددة بدقة داخل حلقة البحث، سأكون مرتاحًا لاستبدال نموذج اللغة الكبير العام بـ Jev.</strong></p>
<p>بالطبع، تحديد موعد إيقاف البحث بسيط نسبيًا. أردت أن أرى ما إذا كان Jev قادرًا على الأداء بنفس المستوى عندما يصبح الحكم نفسه أكثر تطلبًا.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev مقابل نماذج اللغة الكبيرة في إعادة ترتيب ذاكرة الوكيل: Jev يساعد، لكن أداة إعادة الترتيب المخصصة ما زالت تتفوق<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>لقد اختبرنا سابقًا Jev على معايير استرجاع عامة، ووجدنا أنه يمكن أن يؤدي بشكل مدهش مقارنةً بأدوات إعادة الترتيب المخصصة، بل ويتفوق عليها أحيانًا. لكن المعايير العامة لا تعكس دائمًا ما يحدث مع البيانات المتخصصة الخاصة بتطبيق معين.</p>
<p>أما بالنسبة للتجربة الثانية، فقد اخترت مهمة مختلفة تمامًا عن استرجاع المستندات العادي: البحث في ذاكرة وكيل برمجة.</p>
<p>مشروعنا مفتوح المصدر <a href="https://github.com/zilliztech/memsearch">MemSearch</a> يمنح وكلاء البرمجة مثل Claude Code وCodex ذاكرة دائمة. يخزن محادثات التطوير والخبرات المتراكمة في ملفات Markdown، مما يتيح للوكلاء استرجاع السياق ذي الصلة حتى بعد انتهاء الجلسة.</p>
<p>في هذا الاختبار، استخدمنا أسئلة MemSearch الحالية البالغ عددها 2,172، والتي تغطي الاستعلامات الصينية وترجماتها الإنجليزية. أبقينا استرجاع المرشحين الأولي ثابتًا باستخدام التضمينات الكثيفة BGE-M3، وقارننا ثلاثة أساليب: ترتيب التضمين الأصلي دون إعادة ترتيب، وJev، وVoyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>حسّن Jev النتائج بوضوح.</p>
<p>رفع Recall@5 من 74.71% إلى 79.41%، أي بزيادة قدرها 4.70 نقطة مئوية. إذاً، لم يكتفِ بإعادة إنتاج ترتيب التضمين الأصلي؛ بل استطاع تمييز الذكريات المفيدة التي لم يمنحها الاسترجاع الأولي ترتيبًا مرتفعًا بما يكفي. ومع ذلك، لا يزال Voyage rerank-3 يؤدي بشكل أفضل، محققًا Recall@5 بنسبة 81.87%.</p>
<p>كان الفارق أكثر وضوحًا في MRR@10، حيث كان Voyage أفضل بشكل كبير في وضع أول نتيجة ذات صلة بالقرب من الأعلى. لاحظنا النمط العام نفسه في كل من الصينية والإنجليزية.</p>
<p>ما أدهشني هو مقارنة التكلفة. بالنسبة لهذه المهمة، كانت التكلفة التقديرية لإعادة الترتيب باستخدام Jev حوالي <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>لكل</mi><mi></mi><mi></mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>استعلامات</mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mo separator="true">،</mo><mi>مقارنةً بـ</mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi><mi></mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">لكل</span><span class="mord mathnormal" style="margin-right:0.02778em;"></span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">استعلامات</span><span class="mord mathnormal"></span><span class="mord mathnormal" style="margin-right:0.02778em;"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mpunct">،</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">مقارنةً بـ</span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal" style="margin-right:0.02691em;"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span><span class="mord mathnormal"></span></span></span></span>0.120 مقابل Voyage. لم يكن Jev أرخص أيضًا.</p>
<p>تخميني هو أن إعادة ترتيب الذاكرة قد تتطلب تفكيرًا أكثر مما يبدو للوهلة الأولى. ذاكرة وكيل البرمجة ليست مجرد مجموعة من الحقائق المستقلة؛ بل تحتوي غالبًا على سلسلة من الأحداث: خطأ، وعدة محاولات إصلاح، ونهج فاشل، وفي النهاية حل عملي. لترتيب تلك الذكريات بشكل صحيح، قد يحتاج النموذج إلى فهم كيفية ارتباط تلك الأحداث ببعضها. وهذا يتجاوز مجرد إدراك ما إذا كانت قطعتا نص متشابهتين دلاليًا.</p>
<p>لا تثبت هذه التجربة أن هذا هو سبب تخلف Jev، لكنه تفسير معقول. صُمم Jev لاتخاذ قرارات سريعة بدلًا من توليد عملية تفكير مطولة، وبعض مهام الترتيب قد تستفيد من هذا التفكير الإضافي.</p>
<p>في الوقت الحالي، <strong>ما زلت أختار أداة إعادة ترتيب مخصصة مثل Voyage لهذه المهمة المحددة للبحث في الذاكرة.</strong> فقد منحتنا جودة استرجاع أفضل وتكلفة تقديرية أقل.</p>
<p>ذكّرتني النتيجة أيضًا لماذا يهم الاختبار على بيانات تطبيق حقيقية. فالنموذج الذي يبدو ممتازًا على معيار عام قد يتصرف بشكل مختلف تمامًا عندما يقيّم المعلومات الفوضوية شديدة السياق التي يستخدمها تطبيقك فعليًا.</p>
<p>دفعت التجربة التالية Jev إلى أبعد من ذلك، في مهمة استرجاع يكون فيها فهم العلاقات بين أجزاء الأدلة أمرًا جوهريًا للوصول إلى الإجابة الصحيحة.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev مقابل نماذج اللغة الكبيرة في الاسترجاع الرسومي متعدد القفزات: Jev أفضل من GPT-4o-mini، لكنه ليس أفضل من GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>مشروعنا الثالث، <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>، يجمع بين البحث المتجه وعلاقات الكيانات. فبدلًا من الاعتماد فقط على المستندات المسترجعة بشكل فردي، يمكنه تتبع الاتصالات بين الكيانات للإجابة عن أسئلة تتطلب عدة أجزاء من المعلومات.</p>
<p>في Vector Graph RAG، كان نموذج لغوي كبير عام يتولى في الأصل خطوة ترتيب العلاقات وتصفيتها. وهي أيضًا من الأجزاء الأبطأ في خط الأنابيب. يمكن إرجاع العديد من العلاقات المرشحة؛ وقد يطول الإدخال، ويجب على النموذج معالجتها قبل إرجاع اختياره.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>لذا استبدلت تلك الخطوة بـ Jev واختبرته ضد GPT-4o-mini وGPT-5-mini.</p>
<p>قيّمنا 500 سؤال لكل مجموعة من MuSiQue وHotpotQA، باستخدام نفس العلاقات المرشحة وإعداد استرجاع المقاطع عبر النماذج التي قارناها.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>تفوق Jev على GPT-4o-mini في مجموعتي البيانات.</p>
<p>في HotpotQA، حقق نسبة Recall@5 بلغت 93.50%، متخلفًا بنقطة مئوية واحدة فقط عن GPT-5-mini. إنها نتيجة محترمة لنموذج صُمم حول قرارات سريعة ومنظمة.</p>
<p>لكن الفجوة اتسعت في MuSiQue.</p>
<p>حقق Jev نسبة 68.87%، مقارنةً بـ 73.00% لـ GPT-5-mini، أي بفارق 4.13 نقطة مئوية. كما كانت نتائج HippoRAG 2 المنشورة أعلى، رغم أن تلك الأرقام التاريخية تأتي من إعدادات تقييم مختلفة وليست مقارنة مباشرة بين نظامين.</p>
<p>نتيجة MuSiQue مثيرة للاهتمام بشكل خاص.</p>
<p>في هذا النوع من الاسترجاع، لا يمكنك دائمًا الحكم على الصلة بالنظر إلى علاقة واحدة بمعزل عن غيرها. فقد يصبح المرشح مفيدًا فقط عند فهم كيفية ارتباطه بعدة حقائق أخرى.</p>
<p>يمتلك نموذج اللغة الكبير التوليدي مرونة أكبر في معالجة هذه الاعتماديات قبل اختيار ما يحتفظ به. ولا يولّد Jev هذا النوع من التفكير الوسيط.</p>
<p>لا يعني ذلك بالضرورة أن Jev لا يمكنه التعامل مع الأحكام المعقدة. لكنه يشير إلى أنه كلما زاد تعقيد العلاقات، أصبحت القدرة على التفكير عبر عدة أجزاء من الأدلة أكثر أهمية من سرعة القرار الخام.</p>
<p>بالنسبة للأسئلة متعددة القفزات الصعبة، ما زلت أميل إلى استخدام نموذج توليدي أقوى.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">هل يعوض Jev فجوة الجودة من حيث التكلفة وزمن الاستجابة؟<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>ليس بشكل كبير كما حدث في التجربة الأولى.</p><p>قدّرنا تكلفة واجهة برمجة التطبيقات لمرحلة تصفية العلاقات بنحو <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30 لـ GPT-4o-mini و6–9 دولارات لـ GPT-5-mini.</p>
<p>إذن، كان Jev أرخص بكثير من GPT-5-mini في ظل هذه الافتراضات، لكنه كان أرخص قليلاً فقط من GPT-4o-mini. وبعض إعدادات HippoRAG 2 قد تظل أرخص، ويرجع ذلك أساسًا إلى أن مطالبات التصفية الخاصة بها أقصر بكثير.</p>
<p><strong>كانت الميزة الرئيسية المحتملة لـ Jev هنا هي زمن الاستجابة.</strong></p>
<p>قدّرت سيناريوهات زمن الاستجابة لدينا 1.2–4 ثانية لـ Jev، مقارنةً بـ 4–10 ثوانٍ لـ GPT-4o-mini و10–30 ثانية لـ GPT-5-mini. وهذه تقديرات توضيحية لاستجابة واجهة برمجة التطبيقات وليست معيارًا خاضعًا للتحكم ومقاسًا لزمن الاستجابة، لكنها تبيّن لماذا يستحق Jev النظر فيه عندما يكون وقت الاستجابة مهمًا.</p>
<p><strong>هل سأستخدم Jev لهذه المهمة؟ الأمر يعتمد.</strong></p>
<p>إذا كنت بحاجة إلى أفضل جودة استرجاع في الأسئلة الصعبة متعددة القفزات، لاحتفظت بالنموذج الأقوى. أما إذا كان بإمكاني قبول انخفاض بنسبة نقاط مئوية قليلة في استرجاع الأدلة مقابل اختيار أسرع للعلاقات، لكان Jev جديرًا بالتجربة.</p>
<p>كما سأفكر في نهج مختلف تمامًا: بدلًا من بناء خط أنابيب أكثر تعقيدًا لتصفية العلاقات، استخدم البحث الوكيل التكراري واترك قرارات الإيقاف لـ Jev. تشير تجربتنا الأولى إلى أن هذا قد يكون اتجاهًا واعدًا، على الرغم من أننا سنحتاج إلى تقييم منفصل لمقارنة الأنظمة الكاملة.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">ما الذي تخبرني به هذه التجارب عن Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بعد اختبار Jev عبر هذه المشاريع الثلاثة، أصبح لديّ فهم أفضل لما يجيده. لن أستخدمه كبديل عالمي لنماذج LLM. أداؤه يعتمد بشكل كبير على نوع القرار الذي تطلب منه اتخاذه.</p>
<p>بالنسبة لي، أقوى حالة استخدام هي <strong>القرارات الدلالية عالية التردد ذات المخرجات القصيرة المنظمة</strong>. ويشمل ذلك قرارات إيقاف البحث التي اختبرناها، لكنني أرى أيضًا إمكانية في توجيه الاستعلامات، وتصفية البيانات، وتقييم الجودة، والتخزين المؤقت الدلالي، وإعادة الترتيب وفق معايير أعمال محددة. واختيار الأدوات، واستدعاء المهارات، وإجراءات المتصفح هي احتمالات أخرى مثيرة للاهتمام.</p>
<p>بالطبع، ما تزال تلك التطبيقات بحاجة إلى تقييمات خاصة بها.</p>
<p>الجذاب في الأمر هو أن العديد من هذه القرارات كانت تتطلب نماذج منفصلة ومخصصة لمهمة محددة إذا أردنا جعلها سريعة ورخيصة. مع Jev، يمكننا إعادة استخدام نموذج واحد عبر قرارات مختلفة بتغيير السياق والمعايير التي نقدمها. وقد يبسّط ذلك بنى الوكلاء بشكل كبير.</p>
<p>في الوقت نفسه، تذكّرنا تجربة MemSearch أن نموذج القرار العام ليس دائمًا أفضل من النموذج المتخصص. إذا كان معيد الترتيب المخصص أفضل وأرخص في الوقت نفسه، فلا يوجد سبب كبير لاستبداله.</p>
<p><strong>أعتقد أن أكبر فرصة لـ Jev تكمن في أجزاء سير عمل الوكيل حيث نستخدم نموذج LLM ببساطة لأننا نحتاج إلى حكم دلالي، وليس لأننا نحتاج إلى توليد نص أو استدلال موسّع.</strong></p>
<p>تحدث هذه القرارات باستمرار في أنظمة الوكلاء الحديثة. ويمكن أن يؤدي جعلها أسرع وأرخص إلى إتاحة مساحة أكبر للاستدلال المكلف الذي يحتاج حقًا إلى نموذج توليدي قوي.</p>
<p>هذا ما سأنظر إليه في الخطوة التالية.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">الكود، والمعايير، ومزيد من القراءة<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>لقد أتاحنا أعمال التقييم لأي شخص يريد إعادة إنتاج النتائج أو تجربة Jev على أعباء العمل البحثية الخاصة به.</p>
<p>يمكنك العثور على <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">تجربة قرار إيقاف البحث في DeepSearcher</a>، و<a href="https://github.com/zilliztech/memsearch/pull/758">تنفيذ وتقييم إعادة الترتيب في MemSearch</a>، و<a href="https://github.com/zilliztech/vector-graph-rag/pull/48">تجربة إعادة ترتيب العلاقات في Vector Graph RAG</a> على GitHub.</p>
<p>لمزيد من الخلفية عن Jev، راجع <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">مقدمة TypeSafe AI</a> و<a href="https://docs.typesafe.ai/introduction">توثيق واجهة برمجة التطبيقات</a>. وهناك أيضًا مشروع مجتمعي مثير للاهتمام، <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>، يختبر Jev لوكلاء المتصفح.</p>
<p>إذا كنت تبني نظام بحث وكيلًا، فسأبدأ بأحد القرارات المتكررة والواضحة المعالم التي يتولى معالجتها حاليًا نموذج LLM توليدي. وقِس ما يتغير عند استبداله بـ Jev—ليس فقط زمن استجابة واجهة برمجة التطبيقات، بل جودة النتائج في المراحل اللاحقة.</p>
<p>قد تكتشف، كما اكتشفنا نحن، أن بعض استدعاءات LLM هذه لا تحتاج إلى أن تكون استدعاءات LLM على الإطلاق.</p>
