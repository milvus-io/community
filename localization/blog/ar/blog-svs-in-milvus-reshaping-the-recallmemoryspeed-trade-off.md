---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: '<p>SVS في ميلفوس: إعادة تشكيل المفاضلة بين الاستدعاء والذاكرة والسرعة</p>'
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana مع ضغط LeanVec يتفوق على HNSW SQ8 في QPS وزمن الاستجابة عند معدل
  استرجاع 95%، ويواصل الارتفاع إلى معدل استرجاع 98% و99% حيث ينهار HNSW SQ8،
  ويصل إلى ذلك بشكل أسرع من HNSW FP16 — مع بصمة ذاكرة تُبقي فاتورتك تحت السيطرة
  عند التوسع.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>يفرض كل فهرس متجهات إنتاجي نفس المقايضة في وقت البحث: <strong>استدعاء عالٍ، بصمة ذاكرة صغيرة، واستعلامات سريعة</strong> — ونادرًا ما تحصل على الثلاثة معًا في آنٍ واحد. ارفع مستوى الاستدعاء، وعادةً ما تدفع الثمن، إما في الذاكرة (بالتخلي عن الضغط) أو في زمن الاستجابة (بتوسيع نافذة البحث حتى ينهار الإنتاج). وهذا فقط في وقت البحث — فبناء الفهرس بحد ذاته تكلفة مستقلة، خاصةً بالنسبة لفهارس الرسوم البيانية. يوضح <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">دليل تحسين التكلفة</a> الخاص بـ Milvus هذه المقايضة بوضوح: فهو يوصي بفهرس <code translate="no">IVF_SQ8</code> لأحمال العمل الحساسة للتكلفة لما يحققه من توفير في الذاكرة بنحو 4 أضعاف، ويصنّف HNSW كالخيار الأكثر استهلاكًا للذاكرة والذي تلجأ إليه “فقط عندما يكون زمن الاستجابة أهم من التكلفة”.</p>
<p>لكن الكثير من أحمال العمل الإنتاجية تحتاج <em>فعلًا</em> إلى سرعة واستدعاء بمستوى HNSW — فخطوط أنابيب RAG، والاسترجاع الوكيل (agentic retrieval)، وأنظمة التوصية كلها حساسة تجاه ما ينقص من نتائج top-k، وتريد بشكل متزايد تجاوز الاستدعاء إلى ما بعد نسبة ~95% التي يوفرها HNSW المُكمَّم براحة. الطريقة المعتادة لتخفيف تكلفة ذاكرة HNSW هي التكميم العددي: فهرس <code translate="no">HNSW_SQ</code> (المدعوم من <a href="https://github.com/facebookresearch/faiss">Faiss</a>) مع <code translate="no">SQ8</code> يكمّم كل بُعد إلى 8 بتات، مما يمنحك بحثًا سريعًا باستدعاء نحو ~95% بجزء بسيط من ذاكرة الدقة الكاملة. هذا هو الخط الأساسي العملي عالي الأداء الذي يستقر عليه معظم الفرق — وهو الذي يبدأ في التصدع في اللحظة التي تحتاج فيها إلى أكثر من 95% استدعاء.</p>
<p><strong>SVS Vamana</strong>، وهو فهرس جديد في Milvus مبني على مكتبة <a href="https://github.com/intel/ScalableVectorSearch">البحث المتجهي القابل للتوسع (SVS)</a> من Intel، يغيّر المعادلة. مع تفعيل ضغط <strong>LeanVec</strong> — وسنشير إليه هنا باسم <strong>SVS LeanVec</strong> — يقع منحنى الاستدعاء-مقابل-QPS أعلى من كلٍّ من HNSW SQ8 وHNSW FP16 عبر نطاق التشغيل بأكمله — إنتاجية أعلى وزمن استجابة أقل عند أي مستوى استدعاء، ويتسع الفارق كلما رفعت الاستدعاء، كل ذلك مع الابتعاد بوضوح عن تكلفة ذاكرة FP16. إنه يزيح بشكل ملحوظ مقايضة الاستدعاء / الذاكرة / الأداء التي تعتبرها معظم الفرق أمرًا ثابتًا.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M، k=10: يتصدّر SVS LeanVec في الإنتاجية (يسار، الأعلى أفضل) وزمن الاستجابة (يمين، الأقل أفضل) عبر نطاق الاستدعاء بأكمله.</em></p>
<p>تستعرض هذه المقالة ما يفعله SVS Vamana وLeanVec فعليًا، ولماذا تُعد الذاكرة هي المحور الذي يحدد فاتورتك، ثم تعرض الأرقام عبر أربع مجموعات بيانات على المقاييس المهمة في الإنتاج: <strong>الاستعلامات في الثانية، وزمن الاستجابة عند المئين 99 (P99)، ووقت التحميل، وبصمة الذاكرة، والمقياس الذي يجمعها جميعًا، الإنتاجية لكل غيغابايت.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">لماذا هذه المقايضة هي في الحقيقة مشكلة تكلفة<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>الاستدعاء والذاكرة والسرعة</strong> متشابكة لأن المسألة في النهاية تتعلق بالتكلفة. بالنسبة لفهرس المتجهات في الذاكرة، فإن الذاكرة هي موضع الفاتورة — فدليل تحسين التكلفة نفسه يضع <strong>85–90%</strong> من إنفاقك هناك، لأن إبقاء المتجهات والرسم البياني الخاص بها في الذاكرة العشوائية (RAM) هو ما يجعل البحث سريعًا. لذا فإن أدوات التحكم بسيطة:</p>
<ul>
<li><strong>ضغط أكثر</strong> ← أرخص، لكن الاستدعاء ينخفض ما لم توسّع نطاق البحث.</li>
<li><strong>توسيع نطاق البحث</strong> ← يستعيد الاستدعاء عافيته، لكن زمن الاستجابة وتكلفة الاستعلام الواحد ترتفعان.</li>
<li><strong>تخزين بدقة كاملة</strong> ← الاستدعاء سهل، لكن الذاكرة — والفاتورة — تتضخم.</li>
</ul>
<p>عند استدعاء 95%، يمكنك الهروب من هذا الفخ باستخدام HNSW SQ8. وفوق 95%، يدفعك HNSW المُكمَّم عائدًا نحو التخزين بدقة كاملة أو عمليات بحث واسعة بشكل غير عملي. يضغط SVS LeanVec <em>الشيء الذي تجتازه</em> بشراسة مع إبقاء <em>الشيء الذي تعيد الترتيب به</em> دقيقًا بما يكفي لاستعادة الدقة — وهو يفعل ذلك بمتجهات مكمَّمة طوال الوقت، دون أي نسخة بدقة كاملة. إليك كيف.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">ما هو SVS Vamana؟<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يبني SVS Vamana على <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>رسم Vamana البياني</strong></a> — نفس الرسم البياني للتقارب في الذاكرة الذي يقف خلف <a href="https://milvus.io/docs/diskann.md">DiskANN</a>، ويُشذَب بحيث “يقفز” البحث نحو الاستعلام في بضع قفزات بعيدة المدى بدلًا من الزحف من جار إلى جار. وهذا وحده يجعله فهرس رسوم بيانية متينًا. أما ما يجعله خيارًا مقنعًا للإنتاج المقيّد بالذاكرة فهو الضغط المُطبَّق فوقه: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: تقليل الأبعاد <em>و</em> التكميم معًا<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><strong>تقليل الأبعاد.</strong> يحصل كل متجه على إسقاط خطي يقلّصه إلى جزء بسيط من أبعاده الأصلية — النصف، أو الربع، أو السدس، أو أي قيمة تضبطها. يُبنى الرسم البياني Vamana ويُبحث فوق هذا التمثيل الأساسي المُقلَّص، لذا تحدث معظم عمليات حساب المسافة أثناء الاجتياز في مساحة أصغر بكثير.</li>
<li><strong>التكميم.</strong> يتم ضغط كل من المتجهات الأساسية المُقلَّصة والنسخة الثانوية كاملة الأبعاد باستخدام <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (الكمية المتجهية التكيفية محليًا) — عادةً <strong>4 بتات</strong> لكل بُعد للبنية الأساسية التي تقوم بالعمل الأثقل أثناء الاجتياز، و<strong>8 بتات</strong> لكل بُعد للبنية الثانوية المستخدمة لإعادة ترتيب المرشحين النهائيين واستعادة الدقة المفقودة بسبب تقليل الأبعاد. لاحظ أن النسخة الثانوية <em>كاملة الأبعاد لكنها لا تزال مكمَّمة</em> — لا يحتفظ LeanVec أبدًا بنسخة float32 بدقة كاملة. هذه النسخة الثانوية بمعدل 8 بتات لكل بُعد أصغر بنحو 4 أضعاف من التضمين الأصلي float32؛ وهي “عالية الدقة” فقط نسبيًا إلى الأساسية المضغوطة بقوة، وليست دقة كاملة.</li>
</ul>
<p>إليك الحدس الأساسي، والآلية الكامنة خلف كل رقم في الأسفل. يقلّص SQ8 كل بُعد إلى 8 بتات لكنه لا يزال يبحث في المتجه كامل الأبعاد في كل قفزة. يبحث LeanVec في متجه أصغر بكثير وأقل أبعادًا في كل قفزة، ثم يعيد ترتيب مجموعة المرشحين الناجين الصغيرة مقابل النسخة الثانوية كاملة الأبعاد (وبمعدل 8 بتات أيضًا). بيانات أقل تمر عبر الذاكرة في المسار الساخن، وحتى تمريرة إعادة الترتيب لا تلمس أي متجه بدقة كاملة — هكذا يكون أسرع وأصغر <em>وأعلى</em> في منحنى الاستدعاء في الوقت نفسه.</p>
<p>افتراضيًا، يستخدم LeanVec وضع <strong>خارج التوزيع (OOD)</strong> الذي يتعلم <em>إسقاطين</em> — أحدهما للمتجهات الأساسية والآخر للاستعلامات — بدلًا من الإسقاط المشترك الوحيد في بناء <strong>داخل التوزيع (ID)</strong> الأبسط. تتألق هذه المرونة الإضافية عندما تتبع الاستعلامات والمتجهات المفهرسة توزيعات مختلفة (حالة النص-إلى-صورة عبر الوسائط هي المثال الأساسي)، وهي مفيدة أيضًا داخل التوزيع. يكلف وضع OOD بعض الوقت الإضافي في البناء، لذا يمكنك التبديل إلى بناء ID عندما تكون سرعة البناء أكثر أهمية؛ ونحن نقيّم الاثنين معًا.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">تجربته في Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تلك هي الآلية — وإليك كيفية توظيفها عمليًا. إنشاء الفهرس يبدو مثل أي فهرس آخر في Milvus:</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>في وقت البحث، يتحكم <code translate="no">search_window_size</code> في مقايضة الاستدعاء/زمن الاستجابة، بنفس الطريقة التي يفعلها <code translate="no">ef</code> مع HNSW. بالإضافة إلى ذلك، يجب أن تكون <code translate="no">search_buffer_capacity</code> بقيمة <code translate="no">search_window_size</code> على الأقل.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>راجع <a href="https://milvus.io/docs/search_with_svs_vamana.md">وثائق فهرس SVS Vamana</a> للحصول على مرجع المعاملات الكامل — ضبط بناء الرسم البياني، OOD، وأنواع التخزين الأخرى (FP32، FP16، SQ8 لـ SVS Vamana غير المضغوط؛ LVQ4x0/LVQ4x4/LVQ4x8 لتكميم LVQ دون تقليل الأبعاد).</p>
<p><strong>تفعيل SVS.</strong> دعم SVS غير مفعّل في صور Milvus الافتراضية، لذا ابنِ Milvus من المصدر باستخدام <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> لتجربته.</p>
<p><strong>اختيار نوع التخزين.</strong> يُعد <code translate="no">LeanVec4x8</code> خيارًا افتراضيًا جيدًا — تقليل الأبعاد مع LVQ بمعدل 4 بتات/8 بتات — وهو ما نقيس أداءه هنا. ومن هناك:</p>
<ul>
<li>تريد <strong>استدعاءً أعلى / دقة أعلى</strong> (على حساب بعض الذاكرة)؟ استخدم LVQ <em>دون</em> تقليل الأبعاد (<code translate="no">LVQ4x8</code>)، أو ارفع بُعد LeanVec (اللاحقة <code translate="no">_N</code> في سلسلة المصنع).</li>
<li>تريد <strong>بصمة أصغر</strong> (على حساب بعض الاستدعاء)؟ كن أكثر جرأة — بُعد LeanVec أقل، أو نسخة ثانوية بمعدل 4 بتات (<code translate="no">LeanVec4x4</code>)، أو LVQ بمعدل 4 بتات بدون نسخة ثانوية (<code translate="no">LVQ4x0</code>).</li>
<li><strong>لست على معالج Intel؟</strong> استخدم <code translate="no">FP16</code> أو <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">الإعداد<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قمنا بقياس أداء SVS LeanVec (تخزين <code translate="no">LeanVec4x8</code> — أساسي بمعدل 4 بتات، ثانوي بمعدل 8 بتات — مع OOD وبدونه، وبأحجام نافذة بحث متعددة) مقابل فهرس <code translate="no">HNSW_SQ</code> المدعوم من Faiss في Milvus في كلٍّ من وضعي تخزين التكميم العددي <code translate="no">FP16</code> و<code translate="no">SQ8</code>، عبر أربع توليفات من مجموعات البيانات/المقاسات:</p><table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>الأبعاد</strong></th><th><strong>المتجهات</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>لكل مجموعة بيانات، مسحنا معاملات البحث لكل فهرس عبر نطاق من قيم الاستدعاء — مع تتبع منحنيات الاستدعاء مقابل QPS الكاملة — عند كل من <strong>k=10 و k=100</strong>. قمنا بقياس <strong>زمن تحميل الفهرس</strong> و<strong>الاستعلامات في الثانية (QPS)</strong> و<strong>زمن استجابة P99</strong>، عند تزامن ثابت قدره 100 سلسلة عميل.</p>
<p>نستخدم وضع <strong>FP16 16-بت</strong> الخاص بـ HNSW كخط أساس ثقيل بدلاً من FP32 غير المضغوط 32-بت. يخزّن FP32 ضعف البايتات لكل متجه (≈2× ذاكرة FP16) دون أي فائدة في إنتاجية البحث واستدعاء متماثل تقريبًا، لذا فإن FP16 هو HNSW الأقوى والأكثر تنافسية من حيث التكلفة للمقارنة معه — تفوق ذاكرة SVS على HNSW FP32 العادي سيكون أوسع فقط.</p>
<p><strong>تفاصيل الإعداد.</strong> استخدمت عمليات بناء SVS رسمًا بيانيًا Vamana بحد أقصى للدرجة 64 (نافذة بناء 200) وبُعد LeanVec قدره 256 (Cohere, OpenAI) / 512 (Bioasq)؛ استخدم HNSW M=32 (حتى <code translate="no">2M = 64</code> جارًا لكل عقدة في طبقتها الأساسية) وefConstruction=200 — وبذلك يطابق الرسم البياني Vamana أحادي الطبقة في SVS عند الدرجة القصوى 64 اتصالية الطبقة الأساسية لـ HNSW. استخدمت جميع الفهارس معيار <strong>COSINE</strong>. أجرينا كل شيء باستخدام <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus على خادم AWS <code translate="no">r8id.4xlarge</code> (16 vCPU، Intel Xeon 6، 128 GiB من RAM، 950 GB NVMe SSD)، مدفوعًا بعميل <code translate="no">c8i.4xlarge</code> (16 vCPU، Intel Xeon 6). Milvus 3.0 (إصدار تجريبي، commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">الصورة الكاملة للاستدعاء–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الشكل في المقدمة يعرض بيانات Cohere؛ النمط نفسه ينطبق على جميع مجموعات البيانات الأربع ونطاق الاستدعاء بأكمله. الجداول والأشكال التالية عند k=10؛ قمنا أيضًا بتقييم k=100، وهو يحكي القصة نفسها — SVS LeanVec في المقدمة عبر نطاق الاستدعاء. تستخدم أرقام SVS وضع LeanVec مع تفعيل OOD. يعمل OOD على تحسين إنتاجية الاستعلامات مقارنةً بالنسخة داخل التوزيع (ID) الأسرع في البناء — ميزة صغيرة عند استدعاء ~95% تتسع عند الأهداف الأعلى (وأكبر على البيانات متعددة الوسائط) — مقابل وقت بناء إضافي (انظر زمن التحميل). المقارنة الإجمالية تظل قائمة في كلتا الحالتين؛ الهوامش هنا مع تفعيل OOD. ابدأ من نقطة تشغيل سائدة — حوالي 95% استدعاء — حيث يتفوق SVS LeanVec بالفعل على HNSW SQ8، وهو أرخص تكوين لـ HNSW، على <strong>كل مجموعة بيانات</strong>، وعلى <strong>كليهما</strong> QPS وزمن استجابة P99:</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>QPS لـ HNSW SQ8</strong></th><th><strong>P99 لـ HNSW SQ8</strong></th><th><strong>QPS لـ SVS LeanVec</strong></th><th><strong>P99 لـ SVS LeanVec</strong></th><th><strong>كسب QPS</strong></th><th><strong>خفض زمن الاستجابة</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 مللي ثانية</td><td><strong>12,233</strong></td><td><strong>16.08 مللي ثانية</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 مللي ثانية</td><td><strong>6,691</strong></td><td><strong>26.54 مللي ثانية</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 مللي ثانية</td><td><strong>10,828</strong></td><td><strong>17.83 مللي ثانية</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 مللي ثانية</td><td><strong>6,595</strong></td><td><strong>26.65 مللي ثانية</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>جميع قيم الاستدعاء معايرة عند 95% عند k=10؛ التزامن = 100.</em></p>
<p><strong>النتائج الرئيسية:</strong></p>
<ul>
<li>ما يصل إلى <strong>×1.84 زيادة في QPS</strong> و<strong>انخفاض يصل إلى −38% في زمن استجابة P99</strong> مقارنةً بـ HNSW SQ8، عند نفس استدعاء 95%.</li>
<li>المكاسب أكبر على مجموعات البيانات الأعلى أبعادًا والأكبر حجمًا (Bioasq 1024D، OpenAI 5M) — تحديدًا حيث تكون تكلفة نقل متجهات كاملة الأبعاد عبر الذاكرة أشد، وحيث يكون تقليل أبعاد LeanVec أكثر فائدة.</li>
<li>يتفوق SVS LeanVec أيضًا <strong>على HNSW FP16</strong> في كل مجموعة بيانات هنا — على الرغم من أن FP16 يخزّن كل بُعد عند 16 بت دون أي تقليل للأبعاد.</li>
</ul>
<p>لكن 95% هو مجرد نقطة واحدة على المنحنى — و<strong>ميزة SVS تزداد كلما طلبت استدعاءً أعلى.</strong> كما يُظهر الشكل في المقدمة، تنخفض إنتاجية SVS LeanVec بلطف كلما ارتفع الاستدعاء بينما تنهار إنتاجية HNSW SQ8 الكمّي. أرقام Cohere-1M تجعل هذا التباعد ملموسًا:</p>
<table>
<thead>
<tr><th><strong>هدف الاستدعاء</strong></th><th><strong>QPS لـ HNSW SQ8</strong></th><th><strong>P99 لـ HNSW SQ8</strong></th><th><strong>QPS لـ SVS LeanVec</strong></th><th><strong>P99 لـ SVS LeanVec</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 مللي ثانية</td><td><strong>12,233</strong></td><td><strong>16.08 مللي ثانية</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 مللي ثانية</td><td><strong>10,167</strong></td><td><strong>18.45 مللي ثانية</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 مللي ثانية</td><td><strong>7,252</strong></td><td><strong>24.59 مللي ثانية</strong></td></tr>
</tbody>
</table>
<p>ميزة SVS <strong>تزداد من ×1.4 عند استدعاء 95% إلى ×1.9 عند 98% و×4.6 عند 99%.</strong> بحلول 99%، تنهار إنتاجية HNSW SQ8 إلى ما يقارب <strong>خُمس</strong> قيمتها عند 95% ويتضاعف زمن استجابة P99 أكثر من <strong>أربع مرات</strong> — نافذة البحث التي يحتاجها على المتجهات الكمية واسعة لهذه الدرجة — بينما ضحّى SVS LeanVec بأقل بكثير.</p>
<p>النمط نفسه ينطبق عبر مجموعات البيانات، وعلى المجموعات الأكبر والأعلى أبعادًا يكون أوضح: <strong>مع إعدادات البحث المستخدمة هنا، تنهار إنتاجية HNSW SQ8 كلما اقترب من أعلى نطاق الاستدعاء</strong>، متوقفة دون الأهداف الأعلى على OpenAI-500K وOpenAI-5M وBioasq. ويُظهر OpenAI-5M ذلك بوضوح:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M)، k=10: يتصدر SVS LeanVec في الإنتاجية (يسار) وزمن الاستجابة (يمين) عبر نطاق الاستدعاء؛ يبقى HNSW SQ8 متخلفًا طوال الوقت، ولا يقلص HNSW FP16 الفجوة إلا عند أعلى مستويات الاستدعاء (المزيد حول ذلك أدناه).</em></p>
<p>وهذا يترك <strong>HNSW FP16</strong> كبديل أعلى دقة — لكنه يحمل تكلفة ذاكرة HNSW الكاملة البالغة 16 بت لكل بُعد، وSVS يعادله أو يتفوق عليه حتى هناك:</p>
<ul>
<li><strong>Cohere 1M، 99%:</strong> يحافظ SVS LeanVec على 7,252 QPS مقابل 4,873 لدى FP16 — <strong>تفوق بنسبة 49% في QPS وانخفاض 28% في زمن استجابة P99</strong>.</li>
<li><strong>OpenAI 500K، 99%:</strong> SVS LeanVec 4,523 QPS / 35.95 مللي ثانية P99 مقابل FP16 3,868 QPS / 42.14 مللي ثانية — متقدم على كلٍّ منهما.</li>
<li><strong>OpenAI 5M، 99%:</strong> هذه هي الحالة الوحيدة التي يفوز فيها FP16 (1,186 QPS / 114.28 مللي ثانية مقابل 1,011 QPS / 131.44 مللي ثانية). يتطلب تقليل الأبعاد القوي بمقدار 6× الذي استخدمناه نافذة بحث واسعة على هذا النطاق. يُتيح SVS LeanVec بُعد LeanVec لهذا الغرض تحديدًا — تقليل أكثر اعتدالًا (÷3 أو ÷4 بدلاً من ÷6) يبادل بعض الذاكرة بالسرعة، وهو أول ما نعدّله هنا.</li>
</ul>
<p>ننبه إلى هذا الاستثناء الوحيد عمدًا: على OpenAI-5M عند القمة تمامًا من النطاق، يتقدم FP16 قليلًا — وهو خيار قابل للضبط لبُعد LeanVec، وليس حدًا جوهريًا. في كل مكان آخر، عبر نطاق الاستدعاء بأكمله، <strong>يظل منحنى SVS LeanVec في المقدمة.</strong></p>
<p><strong>Bioasq ببساطة مجموعة بيانات صعبة:</strong> عند الحد الأقصى لدرجة الرسم البياني المستخدم هنا، لا يصل أي فهرس إلى استدعاء 0.99 — ولا حتى HNSW FP16 — لكن عبر النطاق الذي يدعمه، يظل SVS LeanVec متقدمًا في الإنتاجية ويتجاوز HNSW SQ8 في الاستدعاء.</p>
<p>هذه الأرقام هي النتيجة الكاملة لمكدس SVS LeanVec بأكمله — مخطط Vamana، تقليل أبعاد LeanVec، والتحسين المدمج مع التكميم LVQ، في تنفيذ مُحسَّن لهندسة x86 — وليست محاولة لعزل مساهمة كل جزء. المهم عمليًا هو التأثير المجمع، وهذه الأرقام تعكس ذلك.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">صورة التكلفة الإجمالية للملكية (TCO): الذاكرة والإنتاجية لكل GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>السرعة نصف القصة؛ والنصف الآخر هو تكلفة إبقاء تلك السرعة تعمل — وكما أشرنا في البداية، الذاكرة هي حيث تذهب معظم الفاتورة. البصمة التقريبية لكل متجه سهلة التحليل (عند البُعد <em>d</em>): يخزّن HNSW FP16 حوالي 2·<em>d</em> بايت، وHNSW SQ8 حوالي <em>d</em>، بينما يخزّن <code translate="no">LeanVec4x8</code> حوالي <em>d</em>/4 + <em>d</em> — لذلك ينبغي أن يكون SVS أقل بكثير من FP16 وقريبًا من SQ8. فوق ذلك، يخزّن كل فهرس رسم بياني قوائم الجيران لكل عقدة (≈ درجة الخروج × 4 بايت / عقدة — درجة Vamana، أو 2·M لـ HNSW): وهي تكلفة مستقلة عن الأبعاد تزداد أهميتها عند <em>d</em> منخفض وتتلاشى عند الأبعاد العالية مع M متواضع.</p>
<p>إليك ما قسناه فعليًا: <strong>الذاكرة المقيمة للفهرس المحمّل أثناء خدمة الاستعلامات</strong> — الرقم الذي يحدد تكلفتك المستمرة في Milvus، لأنه ما يحتفظ به كل QueryNode في RAM، ويحدد عدد المتجهات التي تسع كل عقدة ويتضاعف مع كل نسخة متماثلة تقوم بتحميلها.</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS مقابل FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>الذاكرة المقيمة لفهرس المتجهات المحمّل والعامل على QueryNode (مقياس Milvus المُبلغ عنه</em> <code translate="no">_vector_index_</code> <em>)، مُقاس على مضيف الاختبار. إعداد SVS:</em> <code translate="no">_LeanVec4x8_</code><em>، بُعد LeanVec = 256 (Cohere / OpenAI) و512 (Bioasq).</em></p>
<p>ملاحظة واحدة حول الذروة العابرة: تحميل فهرس في QueryNode يحتاج لفترة وجيزة أكثر من بصمته المقيمة أثناء جلب الجزء إلى الذاكرة — لكن هذا الحمل الإضافي متشابه نسبيًا عبر الفهارس الثلاثة جميعها، لذا يبقى الترتيب دون تغيير: ذروة SVS LeanVec أثناء التحميل تبقى أقل بكثير من ذروة HNSW FP16، مما يطابق ميزة بصمته في الحالة المستقرة.</p>
<p>عبر كل مجموعة بيانات، <strong>تبلغ بصمة تشغيل SVS LeanVec 57–68% من بصمة HNSW FP16</strong> — بينما تعادل FP16 أو تتفوق عليه في الإنتاجية عند كل مستوى استدعاء — وتقع في نطاق الذاكرة المنخفضة نفسه الذي يحتله HNSW SQ8 (في حدود ~10–20% منه)، وهو الخيار الأرخص. هذا هو المغزى كله: سرعة بمستوى FP16 أو أفضل بذاكرة قريبة من SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">الإنتاجية لكل GiB: حيث تلتقي السرعة والتكلفة</h3><p>ما تشتريه لك تلك البصمة يتضح أكثر عندما تقسم الإنتاجية عليها: <strong>الاستعلامات في الثانية لكل GiB من الفهرس</strong> — مقدار الإنتاجية الذي يشتريه لك كل GiB من RAM. الأكبر هو الأرخص. إليك الأرقام عند استدعاء 99%، حيث تتضافر قصتا الذاكرة والسرعة:</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS مقابل FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>يتوقف دون 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>يتوقف دون 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS عند استدعاء 99%، تزامن 100) ÷ (ذاكرة الفهرس المقيمة في GiB). تم استبعاد Bioasq هنا — لا يصل أي فهرس إلى استدعاء 99% عليها (انظر الملاحظة أعلاه). يتوقف SQ8 دون 99% على مجموعتي بيانات OpenAI.</em></p>
<p><strong>يقدم SVS LeanVec استعلامات أكثر بنسبة 1.5–2.3× في الثانية لكل GiB مقارنةً بـ HNSW FP16 عند استدعاء 99%.</strong> لا يفضّل هذا المقياس SVS من خلال الحساب، بل لأن SVS هو الفهرس الوحيد هنا الذي يكون في الوقت نفسه <em>سريعًا</em> (البسط) <em>وصغيرًا</em> (المقام) عند الاستدعاء المرتفع — FP16 سريع لكنه شره للذاكرة؛ SQ8 صغير لكنه لا يصل إلى 99% على معظم مجموعات البيانات. أوضح مثال هو OpenAI-5M: حتى لو سجّل FP16 QPS خامًا أعلى قليلًا هناك (1,186 مقابل 1,011)، لا يزال SVS يقدم إنتاجية أكبر بنحو 1.5× لكل GiB، لأنه يفعل ذلك في 9.0 GiB بدلاً من 15.6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">زمن التحميل<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بُعد عملي إضافي: <strong>زمن البناء والتحميل.</strong> نظرًا لأن LeanVec يبني بنية أصغر وأكثر ضغطًا، فإن SVS LeanVec يُحمَّل أيضًا أسرع من HNSW — ووضع OOD الاختياري يتيح لك مبادلة جزء من سرعة البناء بأداء استعلامات أفضل، لذا قمنا بقياس كلا الإعدادين. اطلع على <a href="https://milvus.io/docs/search_with_svs_vamana.md">وثائق SVS Vamana</a> للحصول على تفاصيل حول تعطيل وضع OOD لتسريع البناء عندما تكون إنتاجية الاستعلامات أقل أهمية.</p><table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (بدون OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>إجمالي وقت البناء/التحميل؛ القيم المضروبة نسبية مقارنة بـ HNSW FP16. نتائج الاستعلام في مواضع أخرى من هذا المنشور تستخدم بناء OOD.</em></p>
<p>نمطان واضحان:</p>
<ul>
<li><strong>مع تعطيل OOD، يُحمَّل SVS LeanVec أسرع بنسبة 22–39% من HNSW على كل مجموعة بيانات اختبرناها</strong> — الفائدة المباشرة من بناء بنية أصغر وأقل أبعادًا وأكثر تكميمًا بجرأة.</li>
<li><strong>مع تفعيل OOD، تتباين الصورة</strong> — من مستوى مشابه تقريبًا لـ HNSW (OpenAI-5M) إلى مستوى أعلى بوضوح على Bioasq (حوالي 1.9× من زمن بناء HNSW FP16). يضيف OOD عملًا إضافيًا في وقت البناء لتحسين التمثيل من أجل استعلامات أسرع — مقايضة حقيقية.</li>
</ul>
<p>الخلاصة هي الاختيار بين بنائي LeanVec: <strong>يبني LeanVec ID أسرع بكثير من HNSW ويقدّم إنتاجية استعلام قريبة من OOD عند استدعاء سائد (~95%)</strong>، بينما <strong>ينفق OOD وقت بناء أكبر ليتقدم أكثر على الاستعلامات — بشكل متزايد عند أعلى أهداف الاستدعاء.</strong> اختر ID عندما يكون وقت البناء مهمًا أو تكون أهداف الاستدعاء معتدلة؛ واختر OOD عندما تريد أقصى إنتاجية استعلام عند استدعاء عالٍ.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">أي فهرس يجب أن تستخدمه فعلًا؟<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>وضعك</strong></th><th><strong>استخدم هذا</strong></th><th><strong>لماذا</strong></th></tr>
</thead>
<tbody>
<tr><td>استدعاء ~95% كافٍ، مع أضيق ميزانية للذاكرة</td><td>SVS LeanVec <em>أو</em> HNSW SQ8</td><td>كلاهما منخفض التكلفة؛ يمنحك SVS المزيد من QPS وزمن استجابة أقل عند نفس مستوى الاستدعاء ويتيح لك مجالًا لرفع الاستدعاء لاحقًا دون إعادة تصميم البنية.</td></tr>
<tr><td>تحتاج إلى استدعاء بنسبة 98–99%</td><td>SVS LeanVec</td><td>إما أن تنهار إنتاجية HNSW SQ8 أو لا يمكنها المعايرة إلى الهدف إطلاقًا؛ بينما يبقى SVS سريعًا ويصل إلى هناك.</td></tr>
<tr><td>أنت تستخدم HNSW FP16 حاليًا لتحقيق استدعاء عالٍ</td><td>SVS LeanVec</td><td>طابق أو تجاوز QPS/زمن استجابة FP16 بجزء صغير من الذاكرة — أوضح مكسب في التكلفة الإجمالية للملكية (TCO) في بياناتنا.</td></tr>
<tr><td>استعلامات عبر الوسائط / ذات توزيع منزاح</td><td>SVS LeanVec (OOD، الإعداد الافتراضي)</td><td>تساعد الإسقاطات المنفصلة للقاعدة/الاستعلام في OOD أكثر عندما تتبع الاستعلامات والمتجهات المفهرسة توزيعات مختلفة.</td></tr>
<tr><td>أسرع عمليات بناء، أو استدعاء حول ~95%</td><td>SVS LeanVec مع تعطيل OOD (ID)</td><td>يبني أسرع من الإعداد الافتراضي، مع أداء استعلام قريب من OOD عند استدعاء سائد.</td></tr>
<tr><td>استدعاء عالٍ جدًا على نطاق واسع جدًا (عدة ملايين، أبعاد عالية)</td><td>SVS LeanVec، وضبط بُعد LeanVec</td><td>تخفيض أبعاد أكثر اعتدالًا يستبدل القليل من الذاكرة بإنتاجية أعلى؛ وهو المجال الوحيد الذي لا يزال FP16 الخام قادرًا على التفوق فيه.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">الخلاصة<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>القصة المعتادة مع ضغط فهارس المتجهات هي «قايض الاستدعاء أو زمن الاستجابة بذاكرة أقل — اختر اثنين». يغيّر SVS LeanVec ذلك بشكل كبير عبر معظم أعباء العمل التي اختبرناها: فهو يتفوق على HNSW SQ8 عند استدعاء 95% ويتقدم أكثر كلما رفعت مستوى الاستدعاء، حيث تنهار إنتاجية HNSW المكمَّم — ويبقى أسرع من HNSW FP16، ببصمة ذاكرة قريبة من الطرف منخفض التكلفة من المقياس، وهو ما يحدد إلى أي مدى وبتكلفة معقولة يمكنك التوسع.</p>
<p>إذا كنت تستخدم HNSW اليوم — سواء كان مكمَّمًا أم لا — وكان الاستدعاء مهمًا بالنسبة لك، فإن SVS LeanVec يستحق اختبارًا جنبًا إلى جنب على بياناتك الخاصة. اطلّع على <a href="https://milvus.io/docs/search_with_svs_vamana.md">وثائق SVS Vamana</a> للبدء، وتعالَ أخبرنا كيف تسير الأمور في <a href="https://milvus.io/community">مجتمع Milvus</a> — فنحن نقرأ كل معيار أداء ترسله لنا.</p>
<h2 id="Acknowledgements" class="common-anchor-header">شكر وتقدير<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>نود أن نشكر كل من عمل معًا من Intel وZilliz لإدخال مكتبة Intel SVS إلى Milvus. من Intel، يشمل ذلك Andreas Huber وDmitry Razdoburdin وEthan Glaser وIgor Konopko وRafik Saliev وYue Jiao؛ ومن Zilliz، Li Liu وAlexandr Guzhva وكل فرق Knowhere وMilvus، الذين قاموا بدمج SVS والتحقق من صحته في Knowhere وMilvus.</p>
