---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS في Milvus: إعادة تشكيل مقايضة الاسترجاع–الذاكرة–السرعة'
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
  تتفوق SVS Vamana مع ضغط LeanVec على HNSW SQ8 في معدل الاستعلامات في الثانية
  (QPS) وزمن الاستجابة عند استدعاء بنسبة 95%، وتستمر في الارتفاع حتى معدلات
  استدعاء 98% و99% حيث تتعثر HNSW SQ8، وتصل إلى ذلك بشكل أسرع من HNSW FP16 — مع
  بصمة ذاكرة تُبقي فاتورتك تحت السيطرة عند التوسع.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>تحديث (ديسمبر 2026):</strong> أصبح SVS مُفعّلًا افتراضيًا في صور Milvus v3.0.7+ لمعمارية x86-64. انظر «تفعيل SVS» أدناه.</p>
</blockquote>
<p>كل فهرس متجهات في بيئة الإنتاج يفرض نفس المفاضلة في وقت البحث: <strong>استرجاع عالي الدقة، بصمة ذاكرة صغيرة، واستعلامات سريعة</strong> — ونادرًا ما تحصل على الثلاثة معًا. إذا رفعت مستوى الاسترجاع، فعادةً ما تدفع الثمن، إما في الذاكرة (بالتخلي عن الضغط) أو في زمن الاستجابة (بتوسيع نافذة البحث حتى ينهار الإنتاجية). وهذا فقط في وقت البحث — بناء الفهرس تكلفة بحد ذاته، خاصةً لفهارس الرسم البياني. يوضح <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">دليل تحسين التكلفة</a> الخاص بـ Milvus هذه المفاضلة بوضوح: بالنسبة لأحمال العمل الحساسة للتكلفة، يوصي باستخدام <code translate="no">IVF_SQ8</code> لما يوفره من ~4× في الذاكرة، ويصنّف HNSW كخيارٍ شره للذاكرة لا تلجأ إليه «إلا عندما يكون زمن الاستجابة أكثر أهمية من التكلفة».</p>
<p>لكن العديد من أعباء العمل في الإنتاج <em>تحتاج</em> فعلاً إلى سرعة ودقة من فئة HNSW — فخطوط أنابيب RAG، والاسترجاع الوكيل (agentic retrieval)، وأنظمة التوصيات كلها حساسة لما هو مفقود من أعلى k، وتريد بشكل متزايد تجاوز نسبة الاسترجاع البالغة ~95% التي يقدمها HNSW المضغوط بشكل مريح. الطريقة المعتادة لتخفيف تكلفة ذاكرة HNSW هي التكميم العددي: <code translate="no">HNSW_SQ</code> (المدعوم بواسطة <a href="https://github.com/facebookresearch/faiss">Faiss</a>) مع <code translate="no">SQ8</code> يكمم كل بُعد إلى 8 بتات، مما يمنحك بحثًا سريعًا باسترجاع ~95% بجزء بسيط من ذاكرة الدقة الكاملة. هذا هو الخط الأساسي عالي الأداء والعملي الذي يستقر عليه معظم الفرق — وهو الخط الذي يبدأ بالتصدع عندما تحتاج إلى أكثر من 95% استرجاع.</p>
<p><strong>SVS Vamana</strong>، فهرس جديد في Milvus مبني على مكتبة <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> من Intel، يغير المعادلة. مع تفعيل ضغط <strong>LeanVec</strong> — وسنسمي هذا <strong>SVS LeanVec</strong> — فإن منحنى الاسترجاع مقابل QPS لديه يتفوق على كل من HNSW SQ8 و HNSW FP16 عبر نطاق التشغيل بأكمله — إنتاجية أعلى وزمن استجابة أقل عند أي مستوى استرجاع، مع اتساع الفارق كلما رفعت مستوى الاسترجاع، وكل ذلك مع الابتعاد تمامًا عن تكلفة ذاكرة FP16. إنه <strong>يغيّر بشكل جوهري</strong> المفاضلة بين الاسترجاع / الذاكرة / الأداء التي تعتبرها معظم الفرق أمرًا ثابتًا.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M، k=10: يتصدر SVS LeanVec من حيث الإنتاجية (يسارًا، الأعلى أفضل) وزمن الاستجابة (يمينًا، الأقل أفضل) عبر نطاق الاسترجاع بأكمله.</em></p><p>تستعرض هذه المقالة ما تفعله تقنيتا SVS Vamana وLeanVec فعليًا، ولماذا تُعد الذاكرة هي المحور الذي يحدد فاتورتك، ثم تعرض الأرقام عبر أربع مجموعات بيانات حول المقاييس المهمة في الإنتاج: <strong>الاستعلامات في الثانية، وزمن الاستجابة P99، ووقت التحميل، وبصمة الذاكرة، والمقياس الذي يجمعها معًا، وهو الإنتاجية لكل جيجابايت.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">لماذا تُعد هذه المقايضة في الحقيقة مشكلة تكلفة<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تتشابك <strong>الاستدعاء والذاكرة والسرعة</strong> لأن الأمر يعود في النهاية إلى التكلفة. بالنسبة لفهرس المتجهات في الذاكرة، فإن الذاكرة هي موضع الفاتورة — إذ يُقدّر <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">دليل تحسين التكلفة</a> نفسه أن <strong>85–90%</strong> من إنفاقك يذهب إلى هناك، لأن إبقاء المتجهات وبنيتها البيانية مقيمة في الذاكرة العشوائية (RAM) هو ما يجعل البحث سريعًا. لذا فإن أدوات التحكم بسيطة:</p>
<ul>
<li><strong>اضغط بقوة أكبر</strong> ← أرخص، لكن الاستدعاء ينخفض ما لم توسّع نطاق البحث.</li>
<li><strong>وسّع نطاق البحث</strong> ← يعود الاستدعاء إلى مستواه، لكن زمن الاستجابة وتكلفة كل استعلام يرتفعان.</li>
<li><strong>خزّن بدقة كاملة</strong> ← الاستدعاء يصبح سهلًا، لكن الذاكرة — والفاتورة — تتضخم.</li>
</ul>
<p>عند استدعاء بنسبة 95%، يمكنك الهروب من هذا الفخ باستخدام HNSW SQ8. أما فوق 95%، فإن HNSW المُكمّم يدفعك إلى العودة نحو التخزين بدقة كاملة أو بحث واسع النطاق بشكل غير عملي. تقوم SVS LeanVec بضغط <em>ما تتنقّل عبره</em> بشكل قوي جدًا مع الحفاظ على <em>ما تعيد ترتيب النتائج به</em> بدقة كافية لاستعادة الدقة — وهي تفعل ذلك باستخدام متجهات مُكمّمة طوال الوقت، دون أي نسخة كاملة الدقة. إليك كيف.</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">ما هو SVS Vamana؟<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يعتمد SVS Vamana على <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>رسم Vamana البياني</strong></a> — وهو نفس الرسم البياني للتقارب في الذاكرة الذي يقوم عليه <a href="https://milvus.io/docs/diskann.md">DiskANN</a>، حيث يتم تقليمه بحيث “تقفز” عملية البحث نحو الاستعلام في بضع قفزات بعيدة المدى بدلاً من الزحف من جار إلى جار. وهذا وحده يجعله فهرس رسوم بيانية متينًا. أما ما يجعله مقنعًا للإنتاج المُقيَّد بالذاكرة فهو الضغط المُطبَّق فوقه: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: تقليل الأبعاد <em>و</em> التكميم معًا</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> يضغط المتجهات بطريقتين في وقت واحد:</p>
<ul>
<li><strong>تقليل الأبعاد.</strong> يحصل كل متجه على إسقاط خطي يقلّصه إلى جزء من أبعاده الأصلية — النصف، أو الربع، أو السدس، أو أي قيمة تُحددها. يتم بناء رسم Vamana البياني والبحث عليه عبر هذا التمثيل <strong>الأولي</strong> المختزل، لذا تتم معظم حسابات المسافة أثناء التنقل في مساحة أصغر بكثير.</li>
<li><strong>التكميم.</strong> يتم ضغط كل من المتجهات الأولية المختزلة ونسخة <strong>ثانوية</strong> كاملة الأبعاد باستخدام <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (التكميم المتجهي المتكيف محليًا) — عادةً <strong>4 بتات</strong> لكل بُعد للبنية الأولية التي تقوم بالعمل الشاق أثناء التنقل، و<strong>8 بتات</strong> لكل بُعد للبنية الثانوية المستخدمة لإعادة ترتيب المرشحين النهائيين واستعادة الدقة المفقودة بسبب تقليل الأبعاد. لاحظ أن النسخة الثانوية <em>كاملة الأبعاد ولكنها ما تزال مكمَّمة</em> — لا يحتفظ LeanVec أبدًا بنسخة كاملة الدقة من النوع float32. تلك النسخة الثانوية بمعدل 8 بتات لكل بُعد أصغر بالفعل بنحو 4× من التضمين الأصلي float32؛ وهي “عالية الدقة” فقط مقارنةً بالنسخة الأولية المضغوطة بشدة، وليست دقة كاملة.</li>
</ul>
<p>إليك الفكرة الأساسية، والآلية الكامنة خلف كل رقم فيما يلي. يقلّص SQ8 كل بُعد إلى 8 بتات لكنه ما يزال يبحث في المتجه <em>كامل الأبعاد</em> في <em>كل قفزة</em>. أما LeanVec فيبحث في متجه <em>أصغر بكثير وأقل أبعادًا</em> في كل قفزة، ثم يعيد ترتيب مجموعة المرشحين الصغيرة الناجية مقابل النسخة الثانوية كاملة الأبعاد (والتي تبلغ 8 بتات). بيانات أقل تمر عبر الذاكرة في المسار الساخن، وحتى تمريرة إعادة الترتيب لا تلمس متجهًا كامل الدقة — وبهذا يكون أسرع وأصغر <em>و</em> أعلى في منحنى الاستدعاء في الوقت نفسه.</p>
<p>افتراضيًا، يستخدم LeanVec وضع <strong>خارج التوزيع (OOD)</strong> الذي تعلّم فيه <em>إسقاطين</em> — واحدًا للمتجهات الأساسية وآخر للاستعلامات — بدلاً من الإسقاط المشترك الوحيد في بناء التوزيع الداخلي (ID) الأبسط. تتألق هذه المرونة الإضافية عندما تتبع الاستعلامات والمتجهات المفهرسة توزيعات مختلفة (حالة النص إلى الصورة عبر الوسائط هي الحالة النموذجية)، وهي تساعد أيضًا في حالة التوزيع الداخلي. يتطلب OOD وقت بناء إضافيًا، لذا يمكنك التبديل إلى بناء ID عندما تكون سرعة البناء أكثر أهمية؛ نقيس كليهما في المعايير.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">تجربته في Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>تلك هي الآلية — وإليك كيفية وضعها موضع التنفيذ. إنشاء الفهرس يبدو مثل أي فهرس آخر في Milvus:</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>في وقت البحث، تتحكم <code translate="no">search_window_size</code> في المفاضلة بين معدل الاسترجاع وزمن الاستجابة، تمامًا كما يفعل <code translate="no">ef</code> مع HNSW. بالإضافة إلى ذلك، يجب أن تكون <code translate="no">search_buffer_capacity</code> على الأقل بقيمة <code translate="no">search_window_size</code>.</p>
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
<p>راجع <a href="https://milvus.io/docs/search_with_svs_vamana.md">وثائق فهرس SVS Vamana</a> للمرجع الكامل للمعلمات — ضبط بناء الرسم البياني، OOD، وأنواع التخزين الأخرى (FP32، FP16، SQ8 لـ SVS Vamana غير المضغوط؛ LVQ4x0/LVQ4x4/LVQ4x8 لتكميم LVQ بدون تقليل الأبعاد).</p><p><strong>تفعيل SVS.</strong> بدءًا من Milvus v3.0.7، يتم تمكين SVS افتراضيًا في صور Milvus الرسمية لأنظمة Linux x86-64 (مثل <code translate="no">milvusdb/milvus:v3.0.7</code>). فقط اسحب الصورة وأنشئ الفهرس كما هو موضح أعلاه. SVS غير مضمن في صور ARM64. في الإصدارات السابقة، قم ببناء Milvus من المصدر باستخدام <code translate="no">make milvus USE_SVS=ON</code>.</p>
<p><strong>اختيار نوع التخزين.</strong> <code translate="no">LeanVec4x8</code> هو خيار افتراضي جيد — تقليل الأبعاد مع LVQ رباعي/ثماني البتات — وهو ما قمنا بقياس أدائه هنا. من هناك:</p>
<ul>
<li>هل تريد <strong>استدعاءً أعلى / دقة أعلى</strong> (بتكلفة ذاكرة أكبر)؟ استخدم LVQ <em>بدون</em> تقليل الأبعاد (<code translate="no">LVQ4x8</code>)، أو ارفع بُعد LeanVec (اللاحقة <code translate="no">_N</code> في سلسلة المصنع).</li>
<li>هل تريد <strong>بصمة أصغر</strong> (بتكلفة استدعاء معينة)؟ كن أكثر عدوانية — بُعد LeanVec أقل، أو ثانوي رباعي البتات (<code translate="no">LeanVec4x4</code>)، أو LVQ رباعي البتات بدون ثانوي (<code translate="no">LVQ4x0</code>).</li>
<li><strong>لست على معمارية Intel؟</strong> استخدم <code translate="no">FP16</code> أو <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">الإعداد<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قمنا بقياس أداء SVS LeanVec (تخزين <code translate="no">LeanVec4x8</code> — أساسي رباعي البتات وثانوي ثماني البتات — مع وبدون OOD، بعدة أحجام لنافذة البحث) مقارنةً بفهرس <code translate="no">HNSW_SQ</code> المدعوم من Faiss في Milvus في كل من وضعي التخزين بكمية التدرج <code translate="no">FP16</code> و <code translate="no">SQ8</code>، عبر أربع مجموعات من البيانات/المقاسات:</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>الأبعاد</strong></th><th><strong>المتجهات</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table><p>لكل مجموعة بيانات، قمنا بمسح معلمات البحث لكل فهرس عبر نطاق من قيم الاستدعاء — متتبعين منحنيات الاستدعاء مقابل QPS الكاملة — عند كل من <strong>k=10 و k=100</strong>. قمنا بقياس <strong>وقت تحميل الفهرس</strong>، <strong>الاستعلامات في الثانية (QPS)</strong>، و <strong>زمن الاستجابة P99</strong>، عند تزامن ثابت قدره 100 مؤشر ترابط للعميل.</p><p>نستخدم وضع <strong>FP16 ذو 16 بت</strong> الخاص بـ HNSW كخط أساسي قوي بدلاً من FP32 غير المضغوط ذو 32 بت. يخزّن FP32 ضعف عدد البايتات لكل متجه (≈2× ذاكرة FP16) دون أي فائدة في إنتاجية البحث، مع استدعاء متطابق تقريبًا، لذا فإن FP16 هو HNSW الأقوى والأكثر تنافسية من حيث التكلفة للمقارنة — فتفوق SVS في الذاكرة على HNSW العادي FP32 سيكون أكبر فقط.</p>
<p><strong>تفاصيل الإعداد.</strong> استخدمت SVS رسم Vamana البياني بحد أقصى للدرجة 64 (نافذة بناء 200) وبُعد LeanVec قدره 256 (كوهير، OpenAI) / 512 (Bioasq)؛ واستخدم HNSW M=32 (حتى <code translate="no">2M = 64</code> جارًا لكل عقدة في طبقتها الأساسية) وefConstruction=200 — وبهذا يتطابق رسم Vamana أحادي الطبقات في SVS عند الدرجة القصوى 64 مع اتصالية الطبقة الأساسية في HNSW. استخدمت جميع الفهارس مقياس <strong>COSINE</strong>. شغّلنا كل شيء باستخدام <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: ميلفوس على خادم AWS <code translate="no">r8id.4xlarge</code> (16 vCPU، Intel Xeon 6، ذاكرة RAM سعة 128 GiB، قرص NVMe SSD بسعة 950 جيجابايت)، مع عميل <code translate="no">c8i.4xlarge</code> (16 vCPU، Intel Xeon 6). إصدار Milvus 3.0 (نسخة ما قبل الإصدار، الالتزام <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">الصورة الكاملة للاستدعاء وQPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الشكل الموجود في المقدمة هو Cohere؛ وينطبق النمط نفسه على جميع مجموعات البيانات الأربع ومدى الاستدعاء كاملًا. الجداول والأشكال التالية مأخوذة عند k=10؛ كما قيّمنا k=100، ويُظهر النتيجة نفسها — إذ يتصدر SVS LeanVec عبر نطاق الاستدعاء. تستخدم أرقام SVS تقنية LeanVec مع تفعيل OOD. يعمل OOD على تحسين إنتاجية الاستعلامات مقارنةً بالنسخة التي تعمل داخل التوزيع (ID) الأسرع في البناء — وهو تفوق صغير عند استدعاء ~95% يزداد عند الأهداف الأعلى (ويصبح أكبر على البيانات متعددة الوسائط) — مقابل وقت بناء إضافي (انظر Load Time). تظل المقارنة العامة صحيحة في الحالتين؛ الهوامش هنا مع تفعيل OOD. لنبدأ من نقطة تشغيل سائدة — حوالي 95% استدعاء — حيث يتفوق SVS LeanVec بالفعل على HNSW SQ8، أرخص تكوين لـ HNSW، في <strong>كل مجموعة بيانات</strong>، على <strong>كلٍّ من</strong> QPS وزمن الاستجابة P99:</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>الزيادة في QPS</strong></th><th><strong>خفض زمن الاستجابة</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>جميع قيم الاستدعاء معايرة إلى 95% عند k=10؛ التزامن = 100.</em></p>
<p><strong>النتائج الرئيسية:</strong></p>
<ul>
<li>ما يصل إلى <strong>زيادة ×1.84 في QPS</strong> و<strong>خفض يصل إلى −38% في زمن الاستجابة P99</strong> مقارنةً بـ HNSW SQ8، عند نفس استدعاء 95%.</li>
<li>المكاسب تكون أكبر في مجموعات البيانات الأعلى بُعدًا والأكبر حجمًا (Bioasq 1024D، OpenAI 5M) — وتحديدًا في الحالات التي تكون فيها تكلفة نقل متجهات كاملة الأبعاد عبر الذاكرة في أشدها، وحيث يكون لتقليل أبعاد LeanVec أكبر أثر.</li>
<li>يتفوق SVS LeanVec أيضًا على <strong>HNSW FP16</strong> في كل مجموعة بيانات هنا — على الرغم من أن FP16 يخزّن كل بُعد بـ 16 بت دون أي تقليل للأبعاد إطلاقًا.</li>
</ul>
<p>لكن 95% ليست سوى نقطة واحدة على المنحنى — و<strong>ميزة SVS تزداد كلما طلبت استدعاءً أعلى.</strong> كما يوضح شكل المقدمة، ينخفض إنتاجية SVS LeanVec بانحدار لطيف مع ارتفاع الاستدعاء بينما تنهار إنتاجية HNSW SQ8 الكمّي بشكل حاد. الأرقام من Cohere-1M تجعل هذا التباعد ملموسًا:</p>
<table>
<thead>
<tr><th><strong>هدف الاستدعاء</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>ميزة SVS <strong>تنمو من ×1.4 عند استدعاء 95% إلى ×1.9 عند 98% و×4.6 عند 99%.</strong> بحلول 99%، تنهار إنتاجية HNSW SQ8 إلى ما يقارب <strong>خُمس</strong> قيمتها عند 95%، ويتضاعف زمن الاستجابة P99 لديه أكثر من <strong>أربع مرات</strong> — فالنافذة التي يحتاجها للبحث على المتجهات الكمّية بهذا الاتساع — بينما يخسر SVS LeanVec أقل بكثير.</p><p>النمط نفسه ينطبق عبر مجموعات البيانات، وعلى المجموعات الأكبر حجمًا والأعلى بُعدًا يكون أكثر وضوحًا: <strong>مع إعدادات البحث المستخدمة هنا، ينهار إنتاجية HNSW SQ8 كلما اقترب من أعلى نطاق الاستدعاء</strong>، ويتوقف دون أعلى الأهداف على OpenAI-500K وOpenAI-5M وBioasq. ويُظهر OpenAI-5M ذلك بوضوح:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D، 5M)، k=10: يتصدر SVS LeanVec في الإنتاجية (يسار) وزمن الاستجابة (يمين) عبر نطاق الاستدعاء؛ ويتأخر HNSW SQ8 طوال الوقت، ولا يقلص HNSW FP16 الفجوة إلا عند أعلى مستويات الاستدعاء (المزيد حول ذلك أدناه).</em></p>
<p>وهذا يترك <strong>HNSW FP16</strong> كبديل أعلى دقة — لكنه يحمل تكلفة ذاكرة HNSW الكاملة البالغة 16 بت لكل بُعد، وSVS يحقق أداءً مساويًا أو أفضل حتى هناك:</p>
<ul>
<li><strong>Cohere 1M، 99%:</strong> يحقق SVS LeanVec 7,252 QPS مقابل 4,873 لـFP16 — أي <strong>تفوقًا بنسبة 49% في QPS وانخفاضًا بنسبة 28% في زمن الاستجابة P99</strong>.</li>
<li><strong>OpenAI 500K، 99%:</strong> SVS LeanVec 4,523 QPS / 35.95 مللي ثانية P99 مقابل FP16 3,868 QPS / 42.14 مللي ثانية — متقدم في كليهما.</li>
<li><strong>OpenAI 5M، 99%:</strong> الحالة الوحيدة التي يفوز فيها FP16 (1,186 QPS / 114.28 مللي ثانية مقابل 1,011 QPS / 131.44 مللي ثانية). إن التخفيض العدواني للأبعاد بمقدار 6× الذي استخدمناه يحتاج إلى نافذة بحث واسعة على هذا النطاق. يُتيح SVS LeanVec خاصية LeanVec dim لهذا الغرض تحديدًا — فالتخفيض الأكثر اعتدالًا (÷3 أو ÷4 بدلاً من ÷6) يبادل بعض الذاكرة مقابل السرعة، وهو أول مقبض نلجأ إليه هنا.</li>
</ul>
<p>نُشير إلى هذا الاستثناء الوحيد عمدًا: على OpenAI-5M في أعلى النطاق تحديدًا، يتقدم FP16 بهامش بسيط — وهو مقبض LeanVec-dim قابل للضبط، وليس حدًا جوهريًا. في كل مكان آخر، عبر نطاق الاستدعاء بأكمله، <strong>يظل منحنى SVS LeanVec في المقدمة.</strong></p>
<p><strong>Bioasq ببساطة مجموعة بيانات صعبة:</strong> عند أقصى درجة للرسم البياني المستخدم هنا، لا يصل أي فهرس إلى استدعاء 0.99 — ولا حتى HNSW FP16 — لكن عبر النطاق الذي يدعمه، ما زال SVS LeanVec يتصدر في الإنتاجية ويتفوق على HNSW SQ8 في الاستدعاء.</p>
<p>هذه الأرقام هي النتيجة الكاملة لحزمة SVS LeanVec بأكملها — رسم Vamana البياني، وتخفيض أبعاد LeanVec، والتحسين المدمج مع تكميم LVQ، في تنفيذ مُحسَّن لمعمارية x86 — وليست محاولة لعزل مساهمة كل جزء على حدة. المهم عمليًا هو التأثير المشترك، وهذه الأرقام تعكس ذلك.</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">صورة TCO: الذاكرة والإنتاجية لكل جيبي بايت<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>السرعة نصف القصة؛ والنصف الآخر هو ما تكلفه إبقاء تلك السرعة عبر الإنترنت — وكما أشرنا في البداية، الذاكرة هي حيث يذهب معظم الفاتورة. الحجم التقريبي لكل متجه سهل الاستنتاج (عند الأبعاد <em>d</em>): HNSW FP16 يخزّن ~2·<em>d</em> بايت، وHNSW SQ8 ~<em>d</em>، و<code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — لذلك يجب أن يقع SVS بوضوح تحت FP16 وقريبًا من SQ8. فوق ذلك، يخزّن كل فهرس رسومي قوائم الجيران لكل عقدة (≈ درجة الخروج × 4 بايت/عقدة — درجة Vamana، أو 2·M لـ HNSW): تكلفة مستقلة عن الأبعاد تكون أكثر أهمية عند <em>d</em> المنخفض وتتلاشى عند الأبعاد العالية مع M معتدل.</p><p>إليك ما قسناه فعليًا: <strong>الذاكرة المقيمة للفهرس المحمّل أثناء تقديم الاستعلامات</strong> — الرقم الذي يحدد تكلفتك المستمرة في Milvus، لأنه ما يحتفظ به كل QueryNode في ذاكرة الوصول العشوائي (RAM)، ويحدد عدد المتجهات التي تناسب كل عقدة ويتضاعف مع كل نسخة متماثلة تقوم بتحميلها.</p><table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS مقابل FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 GiB</td><td>0.97 GiB</td><td><strong>1.1 GiB</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 GiB</td><td>1.2 GiB</td><td><strong>1.5 GiB</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 GiB</td><td>0.84 GiB</td><td><strong>0.91 GiB</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 GiB</td><td>8.4 GiB</td><td><strong>9.0 GiB</strong></td><td>×0.58</td></tr>
</tbody>
</table><p><em>الذاكرة المقيمة لفهرس المتجهات المحمّل والذي يخدم على QueryNode (المقياس المُبلَّغ عنه في Milvus</em> <code translate="no">_vector_index_</code> <em>)، المُقاس على مضيف المعيار. إعداد SVS:</em> <code translate="no">_LeanVec4x8_</code><em>، بُعد LeanVec = 256 (Cohere / OpenAI) و512 (Bioasq).</em></p><p>ملاحظة واحدة حول الحالة العابرة: تحميل فهرس في QueryNode يتطلب لفترة وجيزة مساحة أكبر من حجمه المقيم أثناء جلب المقطع إلى الذاكرة — لكن هذا الحمل الإضافي متشابه نسبيًا عبر الفهارس الثلاثة جميعها، لذا يبقى الترتيب دون تغيير: ذروة SVS LeanVec أثناء التحميل تبقى أقل بكثير من ذروة HNSW FP16، بما يطابق ميزة حجمه في الحالة المستقرة.</p><p>عبر كل مجموعة بيانات، <strong>تبلغ مساحة خدمة SVS LeanVec 57–68% من مساحة HNSW FP16</strong> — بينما تحقق إنتاجية مماثلة أو أفضل من FP16 عند كل مستويات الاستدعاء — وتقع في نفس نطاق الذاكرة المنخفضة مثل HNSW SQ8 (في حدود 10–20% منه تقريبًا)، الخيار الأرخص. هذا هو الهدف الأساسي: سرعة بمستوى FP16 أو أفضل بذاكرة قريبة من SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">الإنتاجية لكل جيبي بايت: حيث تلتقي السرعة بالتكلفة</h3><p>ما الذي تشتريه لك هذه المساحة فعليًا يظهر بوضوح عند قسمة الإنتاجية عليها: <strong>استعلامات في الثانية لكل جيبي بايت من الفهرس</strong> — أي مقدار الإنتاجية الذي يشتريه كل جيبي بايت من الذاكرة. الأعلى يعني تكلفة أقل. إليك الأرقام عند استدعاء 99%، حيث تتضافر قصة الذاكرة والسرعة:</p>
<table>
<thead>
<tr><th><strong>مجموعة البيانات</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS مقابل FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>يتعثر دون 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>يتعثر دون 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS عند استدعاء 99%، التزامن 100) ÷ (ذاكرة الفهرس المقيمة بالجيبي بايت). تم حذف Bioasq هنا — لا يصل أي فهرس إلى استدعاء 99% عليه (انظر الملاحظة أعلاه). يتعثر SQ8 دون 99% على مجموعتي بيانات OpenAI.</em></p>
<p><strong>تقدم SVS LeanVec عدد استعلامات في الثانية لكل جيبي بايت أكبر بمقدار 1.5–2.3× من HNSW FP16 عند استدعاء 99%.</strong> إن هذا المقياس يخدم SVS ليس من خلال الحساب بل لأن SVS هي الفهرس الوحيد هنا الذي يجمع بين <em>السرعة</em> (البسط) و<em>الصغر</em> (المقام) عند الاستدعاء العالي — FP16 سريع لكنه شره للذاكرة؛ SQ8 صغير لكنه لا يصل إلى 99% في معظم مجموعات البيانات. أوضح مثال هو OpenAI-5M: حتى مع أن FP16 يسجل QPS خام أعلى قليلاً هناك (1,186 مقابل 1,011)، ما تزال SVS تقدم إنتاجية أكبر بنحو 1.5× لكل جيبي بايت، لأنها تفعل ذلك في 9.0 جيبي بايت بدلاً من 15.6 جيبي بايت.</p>
<h2 id="Load-Time" class="common-anchor-header">زمن التحميل<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بُعد عملي إضافي: <strong>زمن البناء والتحميل.</strong> لأن LeanVec يبني بنية أصغر وأكثر ضغطًا، فإن SVS LeanVec يُحمَّل أيضًا أسرع من HNSW — ووضع OOD الاختياري يتيح لك مقايضة جزء من سرعة البناء بأداء استعلام أفضل، لذلك قمنا بقياس كلا الإعدادين. اطّلع على <a href="https://milvus.io/docs/search_with_svs_vamana.md">توثيق SVS Vamana</a> للتفاصيل حول تعطيل وضع OOD لتسريع أداء البناء عندما تكون إنتاجية الاستعلام أقل أهمية.</p>
<table>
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
<p><em>إجمالي زمن البناء/التحميل؛ القيم × نسبية إلى HNSW FP16. نتائج الاستعلام في مواضع أخرى من هذا المنشور تستخدم بناء OOD.</em></p>
<p>نمطان واضحان:</p>
<ul>
<li><strong>مع إيقاف OOD، تُحمَّل SVS LeanVec أسرع بنسبة 22–39% من HNSW على كل مجموعة بيانات اختبرناها</strong> — الفائدة المباشرة من بناء بنية أصغر وأقل أبعادًا وأكثر عدوانية في التكميم.</li>
<li><strong>مع تشغيل OOD، تكون الصورة مختلطة</strong> — من قريب من HNSW (OpenAI-5M) إلى أعلى بكثير منه على Bioasq (~1.9× زمن بناء HNSW FP16). يضيف OOD عملًا إضافيًا أثناء البناء لتحسين التمثيل من أجل استعلامات أسرع — مقايضة حقيقية.</li>
</ul>
<p>الخلاصة هي الاختيار بين بنائي LeanVec: <strong>بناء LeanVec ID أسرع بكثير من HNSW ويقدم إنتاجية استعلام قريبة من OOD عند استدعاء معتاد (~95%)</strong>، بينما <strong>يقضي OOD وقتًا أطول في البناء ليتقدم أكثر على مستوى الاستعلامات — بشكل متزايد عند أهداف الاستدعاء الأعلى.</strong> استخدم ID عندما يكون زمن البناء مهمًا أو أهداف الاستدعاء متوسطة؛ واستخدم OOD عندما تريد أقصى إنتاجية استعلام عند استدعاء مرتفع.</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">ما الفهرس الذي يجب أن تستخدمه فعليًا؟<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>حالتك</strong></th><th><strong>استخدم هذا</strong></th><th><strong>لماذا</strong></th></tr>
</thead>
<tbody>
<tr><td>استرجاع ~95% كافٍ، وأضيق ميزانية ذاكرة</td><td>SVS LeanVec <em>أو</em> HNSW SQ8</td><td>كلاهما منخفض التكلفة؛ يمنحك SVS معدل QPS أعلى وزمن استجابة أقل عند نفس مستوى الاسترجاع، ويترك لك مجالًا لرفع الاسترجاع لاحقًا دون إعادة هيكلة البنية.</td></tr>
<tr><td>تحتاج استرجاعًا بنسبة 98–99%</td><td>SVS LeanVec</td><td>إما أن تنهار إنتاجية HNSW SQ8 أو لا يمكن معايرته إلى الهدف إطلاقًا؛ بينما يظل SVS سريعًا ويصل إلى هناك.</td></tr>
<tr><td>أنت تستخدم HNSW FP16 اليوم لتحقيق استرجاع عالٍ</td><td>SVS LeanVec</td><td>طابق أو تجاوَز QPS/زمن استجابة FP16 بجزء بسيط من الذاكرة — أوضح كسب لتكلفة الملكية الإجمالية (TCO) في بياناتنا.</td></tr>
<tr><td>استعلامات عبر الوسائط / ذات توزيع مُزاح</td><td>SVS LeanVec (OOD، الافتراضي)</td><td>تُعد الإسقاطات المنفصلة للقاعدة/الاستعلام في OOD الأكثر فائدة عندما تتبع الاستعلامات والمتجهات المفهرسة توزيعات مختلفة.</td></tr>
<tr><td>أسرع عمليات البناء، أو استرجاع حوالي ~95%</td><td>SVS LeanVec مع إيقاف OOD (ID)</td><td>يُبنى أسرع من الافتراضي، مع أداء استعلام قريب من OOD عند مستويات الاسترجاع السائدة.</td></tr>
<tr><td>استرجاع عالٍ جدًا على نطاق ضخم جدًا (متعدد الملايين، عالي الأبعاد)</td><td>SVS LeanVec، اضبط بُعد LeanVec</td><td>تقليل أبعاد أكثر لطفًا يسترد القليل من الذاكرة مقابل الإنتاجية؛ وهو المكان الوحيد الذي لا يزال بإمكان FP16 الخام أن يتقدم فيه بهامش بسيط.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">الخلاصة<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الرواية المعتادة حول ضغط فهرس المتجهات هي: «قايض الاسترجاع أو زمن الاستجابة مقابل ذاكرة أقل — اختر اثنين.» يغيّر SVS LeanVec ذلك بشكل ملحوظ عبر معظم أعباء العمل التي اختبرناها: إنه يتفوق على HNSW SQ8 عند استرجاع 95% ويتقدم أكثر كلما اتجهت نحو استرجاع أعلى، حيث تهوي إنتاجية HNSW الكمي من على الهاوية — ويظل أسرع من HNSW FP16، ببصمة ذاكرة قريبة من الطرف الرخيص من المقياس، وهو ما يتحكم في مدى نموك ومدى تيسّر تكلفته.</p>
<p>إذا كنت تشغّل HNSW اليوم — سواء كان كميًا أم لا — وكان الاسترجاع مهمًا بالنسبة لك، فإن SVS LeanVec يستحق اختبارًا جنبًا إلى جنب على بياناتك الخاصة. اطّلع على <a href="https://milvus.io/docs/search_with_svs_vamana.md">وثائق SVS Vamana</a> للبدء، وتعالَ وأخبرنا كيف سارت الأمور في <a href="https://milvus.io/community">مجتمع Milvus</a> — فنحن نقرأ كل معيار ترميه علينا.</p>
<h2 id="Acknowledgements" class="common-anchor-header">شكر وتقدير<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>نود أن نشكر الجميع في Intel وZilliz الذين عملوا معًا لجلب مكتبة Intel SVS إلى Milvus. من Intel، يشمل ذلك Andreas Huber وDmitry Razdoburdin وEthan Glaser وIgor Konopko وRafik Saliev وYue Jiao؛ ومن Zilliz، Li Liu وAlexandr Guzhva وفرق Knowhere وMilvus بأكملها، الذين قاموا بدمج SVS والتحقق منه في Knowhere وMilvus.</p>
