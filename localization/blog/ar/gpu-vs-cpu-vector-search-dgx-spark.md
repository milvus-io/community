---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >-
  هل تكون وحدة معالجة الرسومات أسرع دائمًا من وحدة المعالجة المركزية في البحث
  المتجهي؟ معيار Milvus على DGX Spark
author: Jack Li
date: 2026-12-16T00:00:00.000Z
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index,
  DGX Spark
meta_title: |
  GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >-
  قمنا بقياس أداء 4 فهارس Milvus على DGX Spark. تفوّق HNSW بوحدة المعالجة
  المركزية في زمن استجابة الاستعلام الفردي؛ بينما تصدّر البحث القسري بوحدة
  معالجة الرسومات في البحث الدقيق والدفعات. إليك ما يجب اختباره أولاً.
origin: 'https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md'
---
<p>إذا كان <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">خط أنابيب RAG</a> الخاص بك يشغّل بالفعل التضمينات (embeddings) واستدلال نماذج اللغة الكبيرة (LLM) على وحدة معالجة رسومية (GPU)، فهل يجب أن يعمل البحث المتجهي هناك أيضًا؟</p>
<p>قد يبدو قول "نعم" أمرًا طبيعيًا، وكثير من مستخدمي Milvus يجربون ذلك. ثم يفاجأ البعض: يتحولون إلى فهرس GPU، ويستمرون في إرسال استعلام واحد في كل مرة، فلا يصبح البحث أسرع، بل أبطأ في بعض الأحيان. نسمع نسخة من هذا السؤال كثيرًا في <a href="https://milvus.io/community">مجتمع Milvus</a>: "لقد دفعنا بالفعل ثمن وحدة GPU. هل سيكون فهرس GPU أسرع في البحث من فهرس CPU أيضًا؟"</p>
<p>للإجابة على هذا السؤال، أجرينا اختبارات أداء لأربعة فهارس Milvus على <a href="https://www.nvidia.com/en-us/products/workstations/dgx-spark/">NVIDIA DGX Spark</a> باستخدام مليون متجه بأبعاد 768، مع إرسال متجه استعلام واحد لكل طلب أو 256 متجهًا دفعة واحدة. تعتمد الإجابة على كيفية وصول استعلاماتك وأي فهرس تستخدمه.</p>
<p>إليك ما ننصح باختباره أولاً لكل نوع من أعباء العمل (NQ هو عدد متجهات الاستعلام في الطلب الواحد):</p>
<ul>
<li><p><strong>استعلام واحد لكل طلب، والنتائج التقريبية مقبولة: ابدأ بـ <a href="https://milvus.io/docs/hnsw.md">CPU HNSW</a>.</strong> لقد وصل كل من هذا الفهرس و<a href="https://milvus.io/docs/gpu-cagra.md">GPU CAGRA</a> إلى نسبة استرجاع تبلغ حوالي 99.3%، وكان متوسط زمن استجابة CPU HNSW 6.6 مللي ثانية لكل طلب مقابل 7.9 مللي ثانية لـ GPU CAGRA.</p></li>
<li><p><strong>استعلام واحد لكل طلب، والنتائج الدقيقة مطلوبة: ابدأ بـ <a href="https://milvus.io/docs/gpu-brute-force.md">GPU brute force</a> إذا كان لديك وحدة GPU.</strong> كلاهما و<a href="https://milvus.io/docs/flat.md">CPU FLAT</a> يُرجعان أفضل K نتيجة دقيقة. بلغ متوسط زمن استجابة GPU brute force 57.5 مللي ثانية لكل طلب مقابل 102.5 مللي ثانية لـ CPU FLAT.</p></li>
<li><p><strong>دفعات كبيرة جاهزة للإرسال معًا (NQ = 256): ابدأ بـ GPU brute force.</strong> لقد أعاد نتائج دقيقة بمعدل حوالي 4,495 متجه استعلام في الثانية، وهو أعلى إنتاجية بين الفهارس الأربعة. إذا كانت النتائج التقريبية مقبولة، قارن مع GPU CAGRA، الذي وصل إلى حوالي 1,748 متجهًا في الثانية.</p></li>
</ul>
<p>هذا يثير سؤالًا. مع استعلام واحد لكل طلب، لماذا كان CPU أسرع مع فهرس الرسم البياني، بينما كان GPU أسرع مع المسح الكامل؟ لتفسير ذلك، نحتاج إلى النظر في المتجهات التي يقارنها كل فهرس، وأي من هذه المقارنات يمكن أن تعمل في نفس الوقت. سنبدأ بالمبادئ، ثم نستعرض الاختبار الذي تقوم عليه هذه الاستنتاجات الثلاثة.</p>
<p>هل انتقلت بالفعل إلى فهرس GPU ولم تلاحظ أي تسارع؟ انتقل إلى <a href="https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU"><strong>ما يجب التحقق منه إذا لم يكن فهرس GPU أسرع من CPU</strong></a>.</p>
<h2 id="Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="common-anchor-header">لماذا يكون CPU أسرع من GPU أحيانًا في البحث المتجهي<button data-href="#Why-CPU-Is-Sometimes-Faster-Than-GPU-for-Vector-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="How-FLAT-IVF-and-graph-indexes-decide-the-work" class="common-anchor-header">كيف تحدد فهارس FLAT وIVF والرسم البياني نطاق العمل</h3><p><a href="https://zilliz.com/learn/vector-similarity-search">البحث المتجهي</a> يجد المتجهات K الأكثر تشابهًا مع متجه الاستعلام، والمعروفة بنتائج أفضل K. يحدد الفهرس المتجهات التي يجب مقارنتها وكيفية ذلك؛ بينما ينفذ CPU أو GPU المقارنات.</p>
<p>FLAT هو بحث القوة الغاشمة (brute-force). يقارن متجه الاستعلام مع كل متجه في المجموعة، ثم يحتفظ بأقرب K من المتجهات.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_163eed2f84.png" alt="الشكل 1: يقارن FLAT متجه الاستعلام مع كل متجه، ثم يحتفظ بأقرب K من المتجهات" class="doc-image" id="figure-1:-flat-compares-the-query-vector-with-every-vector,-then-keeps-the-k-closest">
    <span>الشكل 1: يقارن FLAT متجه الاستعلام مع كل متجه، ثم يحتفظ بأقرب K من المتجهات</span>
  </span>
</p>
<p>لنقترب أكثر من مقارنة واحدة، بين q و A. يتم حساب المسافة بُعدًا ببعد ثم تُجمع، لذا حتى المقارنة الواحدة تنقسم إلى عمل يمكن تنفيذه بالتوازي.</p>
<p>المقارنة مع المجموعة بأكملها قد تعني قدرًا كبيرًا من العمليات الحسابية. يعمل <a href="https://milvus.io/docs/ivf-flat.md">فهرس IVF</a> على تقليل هذا العبء من خلال تجميع المتجهات المتشابهة في عناقيد (clusters) مسبقًا. عادةً ما يبحث الاستعلام في أقرب عدد قليل من العناقيد فقط، ويمكن للمقارنات داخل هذه العناقيد أن تعمل بالتوازي أيضًا.</p>
<p>فهارس الرسم البياني، بما في ذلك HNSW (<a href="https://arxiv.org/abs/1603.09320">Malkov and Yashunin, 2018</a>) وCAGRA (<a href="https://arxiv.org/abs/2308.15136">Ootomo et al., 2024</a>)، تبحث باتباع الاتصالات خطوة بخطوة. تقارن كل جولة مجموعة من المتجهات المرشحة التي يُحتمل أن تكون قريبة من الاستعلام، ثم تقرر إلى أين تذهب بعد ذلك. يمكن أن تعمل المقارنات داخل الجولة الواحدة في نفس الوقت، لكن المتجهات التي ستزورها الجولة التالية تعتمد على نتائج الجولة الحالية.</p>
<p>لذا يحدد الفهرس كلاً من المتجهات التي سيتم فحصها ومقدار العمل الذي يمكن تنفيذه في وقت واحد.</p>
<h3 id="What-CPUs-and-GPUs-are-each-good-at" class="common-anchor-header">فيما يتميز كل من CPU وGPU</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_102011a14e.png" alt="الشكل 2: كيف يتعامل كل من CPU وGPU مع نفس مجموعة مقارنات المتجهات" class="doc-image" id="figure-2:-how-a-cpu-and-a-gpu-handle-the-same-set-of-vector-comparisons">
    <span>الشكل 2: كيف يتعامل كل من CPU وGPU مع نفس مجموعة مقارنات المتجهات</span>
  </span>
</p><p>تتولى النوى العامة لوحدة المعالجة المركزية (CPU) المهام التي تتطلب قرارات، مثل اختيار المتجهات التي سيتم زيارتها بعد ذلك في بحث الرسم البياني بناءً على نتائج الجولة الأخيرة. وتُنفّذ وحدة معالجة الرسومات (GPU) النوع نفسه من العمليات عبر العديد من وحدات الحوسبة في وقت واحد، مثل حساب المسافات لمجموعة من المتجهات.</p>
<p>لهذا السبب، لا يحسم العتاد وحده المسألة. فخوارزمية HNSW على CPU تزور جزءًا فقط من المجموعة، لذا يمكنها أن تتفوق على GPU التي تمسح كل متجه. <strong>الفهرس يحدد مقدار العمل المطلوب؛ والمعالج يحدد كيفية إنجاز هذا العمل.</strong></p>
<h3 id="How-batching-gives-the-GPU-more-parallel-work" class="common-anchor-header">كيف يمنح التجميع وحدة معالجة الرسومات مزيدًا من العمل المتوازي</h3><p>لقد نظرنا حتى الآن في متجه استعلام واحد في كل مرة. هذا هو النمط في الأسئلة والأجوبة في قاعدة المعرفة: يطرح المستخدم سؤالًا، ويقوم النظام بتشغيل بحث واحد. بينما تتوفر لدى بعض الأحمال الأخرى بالفعل دفعة من المتجهات، مثل توليد توصيات لمجموعة من المستخدمين أثناء الليل. يمكن إرسال هذه المتجهات معًا إلى Milvus في <a href="https://milvus.io/docs/single-vector-search.md">طلب بحث واحد</a>. NQ هو ببساطة عدد المتجهات التي تمررها في <code translate="no">data</code>:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)

<span class="hljs-comment"># NQ = 1: one query vector per request</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=[query_vector], limit=<span class="hljs-number">100</span>)

<span class="hljs-comment"># NQ = 256: 256 query vectors in one request, each with its own top 100</span>
client.search(collection_name=<span class="hljs-string">"docs"</span>, data=query_vectors[:<span class="hljs-number">256</span>], limit=<span class="hljs-number">100</span>)
<button class="copy-code-btn"></button></code></pre>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/3_f4e4116ac2.png" alt="Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request." class="doc-image" id="figure-3:-with-nq-=-4,-comparisons-can-also-run-in-parallel-across-queries.-nq-is-the-number-of-query-vectors-in-one-request.">
    <span>الشكل 3: مع NQ = 4، يمكن أن تعمل المقارنات أيضًا بالتوازي عبر الاستعلامات. NQ هو عدد متجهات الاستعلام في الطلب الواحد.</span>
  </span>
</p>
<p>في الطلب المجمّع، لا يزال كل استعلام يبحث عن أفضل K خاص به، لكن الاستعلام الثاني لا يحتاج إلى انتظار انتهاء الأول. يحتوي الطلب الآن على عدد أكبر بكثير من عمليات حساب المسافات التي يمكن تشغيلها في الوقت نفسه.</p>
<p>يمكن لكل من CPU وGPU استخدام هذا التوازي الإضافي، لكن GPU تمتلك عددًا أكبر بكثير من وحدات الحوسبة. فعندما لا يتمكن استعلام واحد من إبقائها مشغولة، يمكن لاستعلامات أخرى في الدفعة فعل ذلك. يشير ذلك إلى فرضية: الانتقال من الاستعلامات المفردة إلى الدفعات يجب أن يرفع إنتاجية GPU أكثر من إنتاجية CPU.</p>
<p>يعمل التجميع أيضًا على توزيع تكلفة بدء التشغيل والجدولة لكل طلب عبر العديد من الاستعلامات. لكن المشكلة: إذا وصلت الاستعلامات واحدًا تلو الآخر، فإن انتظار الاستعلامات اللاحقة لملء دفعة يجعل المستخدمين الأوائل ينتظرون لفترة أطول.</p>
<h2 id="How-We-Ran-the-Benchmark" class="common-anchor-header">كيف أجرينا الاختبار المرجعي<button data-href="#How-We-Ran-the-Benchmark" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Index-pairs-and-recall-targets" class="common-anchor-header">أزواج الفهرس وأهداف الاستدعاء</h3><table>
<thead>
<tr><th>نوع البحث</th><th>فهرس CPU</th><th>فهرس GPU</th><th>هدف الاستدعاء</th></tr>
</thead>
<tbody>
<tr><td>دقيق (مسح كامل)</td><td>FLAT</td><td>GPU_BRUTE_FORCE</td><td>100%</td></tr>
<tr><td>تقريبي (رسم بياني)</td><td>HNSW</td><td>GPU_CAGRA</td><td>أعلى من 99%</td></tr>
</tbody>
</table>
<p>كلا الفهرسين الدقيقين يقارن كل متجه في المجموعة. بينما يبحث كلا الفهرسين التقريبيين في رسم بياني، ورغم أن HNSW وCAGRA يستخدمان خوارزميات مختلفة، فقد اشترطنا أن يتجاوز معدل الاستدعاء فيهما 99% قبل مقارنة السرعة. تم تشغيل كل فهرس بحجمي دفعات: NQ = 1 و NQ = 256، مع نفس معاملات الفهرس في الحجمين وبمستوى تزامن قدره 4.</p>
<h3 id="Test-environment" class="common-anchor-header">بيئة الاختبار</h3><table>
<thead>
<tr><th>العنصر</th><th>الإعدادات</th></tr>
</thead>
<tbody>
<tr><td>العتاد</td><td>NVIDIA DGX Spark (GB10): معالج Arm CPU بـ 20 نواة، وذاكرة موحّدة سعتها 128 جيجابايت</td></tr>
<tr><td>البرمجيات</td><td>Milvus 3.0.5-gpu, PyMilvus 2.6.17</td></tr>
<tr><td>البيانات</td><td>1M متجه مفهرس، و1,000 متجه استعلام؛ تضمينات Cohere، بأبعاد 768 من نوع Float32</td></tr>
<tr><td>المسافة</td><td><a href="https://milvus.io/docs/metric.md">مسافة L2</a>، مع تطبيع جميع المتجهات</td></tr>
<tr><td>البحث</td><td>أعلى K = 100، بدون فلتر، المعرفات فقط</td></tr>
<tr><td>الطلبات</td><td>NQ = 1 أو 256، والتزامن = 4</td></tr>
<tr><td>حدود الموارد</td><td>حصة 12 وحدة معالجة مركزية، ذاكرة حاوية 32 جيجابايت، تجمع ذاكرة GPU الخاص بـ Milvus بسعة 16 جيجابايت</td></tr>
</tbody>
</table>
<p>تحدّ حصة CPU من وقت المعالجة بما يعادل 12 نواة محمّلة بالكامل؛ ويقرر نظام التشغيل أي النوى ستنفذ العمل. تتشارك CPU وGPU في جهاز DGX Spark بالذاكرة الفعلية، ويتم تعيين حد تجمع ذاكرة GPU في <a href="https://milvus.io/docs/configure_gpu.md">إعدادات GPU في Milvus</a>.</p>
<h3 id="How-we-measured" class="common-anchor-header">كيف قمنا بالقياس</h3><ul>
<li><p><strong>عمليات التشغيل.</strong> تم تسخين كل تكوين أولاً، ثم تم تنفيذ ثلاث جولات موقوتة. استمرت كل جولة 60 ثانية على الأقل وأكملت 30 طلبًا ناجحًا على الأقل، مع التنقل عبر نفس مجموعة متجهات الاستعلام.</p></li>
<li><p><strong>الاستدعاء@100.</strong> تم قياسه بشكل منفصل عن عمليات التشغيل الموقوتة: لكل متجه استعلام من متجهات الاستعلام البالغ عددها 1,000، قمنا بإحصاء عدد النتائج من أفضل 100 نتيجة دقيقة له التي عادت، ثم قمنا بحساب المتوسط.</p></li>
<li><p><strong>الإنتاجية (QPS).</strong> عدد متجهات الاستعلام المعالجة في الثانية الواحدة. الدفعة المكتملة المكونة من 256 متجهًا تُحتسب على أنها 256.</p></li>
<li><p><strong>زمن الاستجابة.</strong> الوقت من قيام العميل باستدعاء واجهة برمجة التطبيقات للبحث إلى استلام النتيجة الكاملة ومعالجتها، مع وجود العميل على نفس الجهاز. عند NQ = 256، يمثل هذا الوقت للدفعة بأكملها.</p></li>
</ul>
<p>استخدمت جميع الفهارس الأربعة نفس البيانات، ونفس حدود الموارد، ونفس برنامج العميل.</p>
<h2 id="Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="common-anchor-header">نتائج القياس: إنتاجية وزمن استجابة وحدة المعالجة المركزية مقابل وحدة معالجة الرسوميات<button data-href="#Benchmark-Results-CPU-vs-GPU-Throughput-and-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يوضح الشكلان 4 و5 متوسط الإنتاجية للجولات الثلاث. تشير أشرطة الخطأ إلى أدنى وأعلى جولة.</p>
<h3 id="Exact-search-GPU-brute-force-is-faster-at-both-batch-sizes" class="common-anchor-header">البحث الدقيق: القوة الغاشمة على وحدة معالجة الرسوميات أسرع في كلا حجمي الدفعات</h3><p>أعاد كل من CPU FLAT والقوة الغاشمة على وحدة معالجة الرسوميات أفضل 100 نتيجة دقيقة لجميع متجهات الاستعلام البالغ عددها 1,000، بنسبة استدعاء 100%.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/4_7e7a9466f5.png" alt="Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256" class="doc-image" id="figure-4:-query-vectors-per-second,-cpu-flat-vs.-gpu-brute-force,-at-nq-=-1-and-nq-=-256">
    <span>الشكل 4: متجهات الاستعلام في الثانية، CPU FLAT مقابل القوة الغاشمة على وحدة معالجة الرسوميات، عند NQ = 1 وNQ = 256</span>
  </span>
</p>
<p>كانت القوة الغاشمة على وحدة معالجة الرسوميات أسرع بالفعل مع الاستعلامات الفردية (69.4 مقابل 39.0 QPS)، وتوسعت الفجوة بشكل حاد مع الدفعات (4,495.1 مقابل 66.0 QPS). عند NQ = 256، تُظهر سجلات التشغيل أن CPU FLAT استخدم تقريبًا كل حصة وحدة المعالجة المركزية للحاوية، وبدأ خنق وحدة المعالجة المركزية أثناء الاختبار.</p>
<h3 id="Graph-search-CPU-HNSW-wins-single-queries-GPU-CAGRA-wins-batches" class="common-anchor-header">البحث بالرسم البياني: CPU HNSW يتفوق في الاستعلامات الفردية، وGPU CAGRA يتفوق في الدفعات</h3><p>حقق CPU HNSW استدعاءً بنسبة 99.255% في كلا حجمي الدفعات، بينما حقق GPU CAGRA حوالي 99.28%. مع هذا التقارب في الاستدعاء، فإن مقارنة إنتاجيتهما تعتبر مقارنة عادلة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/5_8fad28653b.png" alt="Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256" class="doc-image" id="figure-5:-query-vectors-per-second,-cpu-hnsw-vs.-gpu-cagra,-at-nq-=-1-and-nq-=-256">
    <span>الشكل 5: متجهات الاستعلام في الثانية، CPU HNSW مقابل GPU CAGRA، عند NQ = 1 وNQ = 256</span>
  </span>
</p>
<p>كان CPU HNSW أسرع مع الاستعلامات الفردية (598.4 مقابل 499.1 QPS)، وكان GPU CAGRA أسرع مع الدفعات المكونة من 256 (1,748.2 مقابل 905.8 QPS). ومع ذلك، عند NQ = 256، عالجت القوة الغاشمة على وحدة معالجة الرسوميات حوالي 4,495 متجه استعلام في الثانية، وهو أعلى بكثير من 1,748 التي حققها GPU CAGRA.</p>
<h3 id="Request-latency-how-long-each-request-takes" class="common-anchor-header">زمن استجابة الطلب: كم يستغرق كل طلب؟</h3><p>تؤدي الدفعات إلى رفع الإنتاجية. ولكن بالنسبة للمستخدم الذي ينتظر النتائج، كم يستغرق الطلب الواحد؟</p>
<p><strong>متوسط زمن استجابة الطلب (بالمللي ثانية)، محسوبًا على ثلاث جولات</strong></p>
<table>
<thead>
<tr><th>الفهرس</th><th>NQ = 1</th><th>NQ = 256 (الدفعة بأكملها)</th></tr>
</thead>
<tbody>
<tr><td>CPU FLAT</td><td>102.5</td><td>15,256.6</td></tr>
<tr><td>القوة الغاشمة على وحدة معالجة الرسوميات</td><td>57.5</td><td>227.3</td></tr>
<tr><td>CPU HNSW</td><td>6.6</td><td>1,130.3</td></tr>
<tr><td>GPU CAGRA</td><td>7.9</td><td>584.6</td></tr>
</tbody>
</table>
<p>إذا كان على خدمة عبر الإنترنت تجميع الطلبات في دفعة أولاً، فسينتظر المستخدمون أيضًا حتى تمتلئ الدفعة، بالإضافة إلى هذه الأوقات.</p>
<h2 id="What-the-Results-Mean" class="common-anchor-header">ماذا تعني النتائج<button data-href="#What-the-Results-Mean" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>من NQ = 1 إلى NQ = 256، ارتفعت إنتاجية وحدة معالجة الرسوميات أكثر من إنتاجية وحدة المعالجة المركزية في كلا الزوجين، كما توقعت الفرضية.</p>
<p>تعتمد الاستعلامات الفردية على الفهرس. حتى مع وجود متجه استعلام واحد، فإن الفحص الكامل يُجري مليون مقارنة بين المتجهات، وهو ما يمثل قدرًا كافيًا من العمل المتوازي ليجعل استخدام وحدة معالجة الرسوميات مجديًا. أما مع الفهرس الرسومي، فإن كل جولة تسلّم لوحدة معالجة الرسوميات مجموعة صغيرة فقط من المقارنات قبل الخطوة التالية، وكان CPU HNSW أسرع في الاستعلامات الفردية.</p>
<p>على نظام DGX Spark هذا، يمكن لحاوية Milvus استخدام وقت معالجة مركزي يعادل 12 نواة محمّلة بالكامل. وضمن هذه الميزانية، حققت القوة الغاشمة على وحدة معالجة الرسوميات إنتاجية تبلغ حوالي 68.1 ضعف إنتاجية CPU FLAT عند NQ = 256.</p><p>لماذا تغلبت القوة الغاشمة على CAGRA على نفس GPU عند تجميع الاستعلامات في دفعات؟ تكرر القوة الغاشمة نفس حساب المسافة مرارًا وتكرارًا. بمجرد تحميل كتلة من متجهات مجموعة البيانات، يمكن لكل استعلام في الدفعة استخدامها. تحسب CAGRA مسافات أقل، لكن كل خطوة تقرأ المتجهات المجاورة من الرسم البياني ثم تصفّي المرشحين التاليين. في هذا الاختبار الذي يضم مليون متجه، فاقت هذه التكلفة الإضافية التوفير الناتج عن حساب مسافات أقل. ينمو عمل القوة الغاشمة مع حجم المجموعة، لذا لا تفترض النتيجة نفسها على نطاقات أكبر بكثير.</p>
<p>ملاحظة حول النطاق: هذه أوقات طلبات Milvus من البداية إلى النهاية عند توافق 4 على جهاز من فئة سطح المكتب GB10. على وحدات معالجة الرسومات السحابية (NVIDIA T4 وA10G)، وجدت اختبارات Milvus السابقة أن CAGRA متقدم حتى عند حجم دفعة 1، لذا اختبر على أجهزتك وحركة المرور الخاصة بك.</p>
<h2 id="How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="common-anchor-header">كيفية الاختيار بين فهارس CPU وGPU في Milvus<button data-href="#How-to-Choose-Between-CPU-and-GPU-Indexes-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Match-the-index-to-your-query-pattern" class="common-anchor-header">طابِق الفهرس مع نمط استعلامك</h3><p>بالنسبة للاستعلامات المفردة، ابدأ بسؤال واحد: إذا كان أحد أقرب 10 متجهات مفقودًا من النتائج، فهل يمكن لتطبيقك قبول ذلك؟ إذا لم يكن كذلك، فأنت بحاجة إلى بحث دقيق.</p>
<ol>
<li><p><strong>الاستعلامات المفردة، النتائج التقريبية مقبولة.</strong> مثال: قاعدة المعرفة Q&amp;A، حيث يطلق كل سؤال مستخدم بحثًا واحدًا. ابدأ بـ HNSW على CPU، وتحقق مما إذا كان يعيد عددًا كافيًا من المستندات ذات الصلة في الوقت المناسب عند ذروة حركة المرور. كما أنه يترك GPU متاحًا للتضمينات واستدلال LLM.</p></li>
<li><p><strong>الاستعلامات المفردة، النتائج الدقيقة مطلوبة.</strong> مثال: العثور على الصور العشر الأقرب إلى استعلام وفق مسافة المتجهات، دون فقدان أي منها. إذا كان لديك GPU، فابدأ بالقوة الغاشمة على GPU واستخدم CPU FLAT كخط أساس.</p></li>
<li><p><strong>دفعات استعلام كبيرة.</strong> مثال: توليد مرشحات توصيات بين عشية وضحاها، مع تجهيز جميع متجهات الاستعلام. ابدأ بالقوة الغاشمة على GPU. في هذا الاختبار الذي يضم مليون متجه، أعادت نتائج دقيقة بأعلى إنتاجية بين الفهارس الأربعة. إذا كانت النتائج التقريبية مقبولة، فقارن مع CAGRA على GPU.</p></li>
</ol><table>
<thead>
<tr><th>نمط الاستعلام</th><th>الفهرس الذي يجب اختباره أولاً</th></tr>
</thead>
<tbody>
<tr><td>استعلامات مفردة، التقريب مقبول</td><td>CPU HNSW</td></tr>
<tr><td>استعلامات مفردة، الدقة مطلوبة</td><td>GPU brute force (خط الأساس: CPU FLAT)</td></tr>
<tr><td>دفعات كبيرة</td><td>GPU brute force (إذا كان التقريب مقبولًا، فاختبر أيضًا GPU CAGRA)</td></tr>
</tbody>
</table>
<h3 id="Size-memory-and-GPU-memory" class="common-anchor-header">تحديد حجم الذاكرة وذاكرة وحدة معالجة الرسومات</h3><p>ابدأ بالمتجهات الأولية. مليون متجه من النوع Float32 بأبعاد 768 وبمعدل 4 بايت لكل بُعد تستهلك حوالي 3.07 غيغابايت. ثم اترك مساحة لهياكل الفهرس وذاكرة الاستعلام المؤقتة وMilvus نفسه؛ لا تحدد حجم الجهاز اعتمادًا على المتجهات الأولية وحدها. بالنسبة لفهارس وحدة معالجة الرسومات، تشير <a href="https://milvus.io/docs/gpu_index.md">وثائق Milvus</a> إلى أن GPU_CAGRA يستهلك حوالي 1.8 ضعف حجم البيانات الأولية، بينما GPU_BRUTE_FORCE يستهلك حجمًا يعادل حجم البيانات الأولية تقريبًا.</p>
<p>في DGX Spark، تستهلك وحدة المعالجة المركزية ووحدة معالجة الرسومات من نفس الذاكرة الفعلية. مع وحدة معالجة رسومات منفصلة، خصص ميزانية لذاكرتها بشكل منفصل.</p><p>إذا كانت نفس وحدة معالجة الرسومات (GPU) تشغّل أيضًا <a href="https://zilliz.com/glossary/vector-embeddings">نموذج التضمين</a> أو نموذج اللغة الكبير (LLM) لديك، فاختبر النموذج والبحث معًا، لأنهما يتشاركان في موارد الحوسبة والذاكرة. إذا كنت تمتلك وحدة معالجة الرسومات بالفعل، فمن الجدير المحاولة، لكن احكم على ذلك من خلال ما إذا كان التطبيق بأكمله يستجيب بشكل أسرع. لم يغطِ هذا المعيار النماذج والبحث أثناء التشغيل معًا.</p>
<h3 id="Validate-on-your-own-workload" class="common-anchor-header">تحقق من ذلك باستخدام عبء العمل الخاص بك</h3><p>بمجرد أن تضع قائمة مختصرة بالفهارس وتتأكد من أن لديك ذاكرة كافية، اختبر باستخدام بياناتك وطلباتك الخاصة:</p><ul>
<li><p><strong>الاستدعاء.</strong> استخدم متجهات الاستعلام الحقيقية لديك، وأعلى K، و<a href="https://milvus.io/docs/filtered-search.md">شروط التصفية</a>، وتحقق من أن النتائج تلبي متطلباتك.</p></li>
<li><p><strong>زمن الاستجابة والإنتاجية.</strong> بالنسبة للاستعلامات المفردة، راقب أوقات الانتظار ومعدلات نجاح الطلبات في أوقات الذروة. بالنسبة للمهام الدفعية، راقب أيضًا وقت الدفعة الكاملة ومتجهات الاستعلام في الثانية. إذا كانت خدمتك تدمج الطلبات في دفعات، فاحسب الوقت المستغرق في ملء الدفعة.</p></li>
<li><p><strong>التكلفة.</strong> إذا كان كل من CPU وGPU يلبيان متطلباتك، قارن التكلفة الإجمالية عند حركة المرور المتوقعة.</p></li>
</ul><h2 id="What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="common-anchor-header">ما الذي يجب التحقق منه إذا لم يكن فهرس GPU أسرع من CPU<button data-href="#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>إذا انتقلت من HNSW إلى فهرس GPU ولم تزد سرعة البحث بطلب واحد، فأنت ترى النمط نفسه الذي يظهر في هذا الاختبار. مع متجه استعلام واحد لكل طلب وعدد قليل فقط من الطلبات قيد التنفيذ، لا يمكن للبحث القائم على الرسم البياني أن يوفر لـ GPU ما يكفي من العمل المتوازي. وتقول <a href="https://milvus.io/docs/gpu_index.md">وثائق فهرس GPU في ميلفوس</a> نفس الشيء: لن يقلل فهرس GPU بالضرورة زمن الاستجابة مقارنة بفهرس CPU، وتتطلب ذروة إنتاجية GPU ضغط طلبات مرتفعًا أو العديد من متجهات الاستعلام.</p>
<p>قبل ضبط معلمات الفهرس، تحقق من أربعة أمور:</p>
<ol>
<li><p><strong>هل يمكنك إرسال متجهات الاستعلام على دفعات؟</strong> إذا كانت استعلاماتك جاهزة معًا، كما في مهمة دون اتصال أو تشغيل تقييم، مررها في استدعاء <code translate="no">search</code> واحد. في هذا الاختبار، رفع الانتقال من NQ = 1 إلى NQ = 256 إنتاجية GPU CAGRA بنحو 3.5× وإنتاجية GPU brute-force بنحو 65×.</p></li>
<li><p><strong>كم عدد الطلبات قيد التنفيذ في وقت واحد؟</strong> الطلبات المتزامنة تمنح GPU أيضًا مزيدًا من العمل. لقد ضبطنا التزامن عند 4. إذا كان حركة مرور الإنتاج لديك أعلى بكثير، فقم بقياس الأداء عند هذا الحمل قبل أن تقرر.</p></li>
<li><p><strong>هل تحتاج إلى نتائج دقيقة؟</strong> إذن يمكن لـ GPU المساعدة حتى مع استعلام واحد في كل مرة. أجاب GPU brute force على استعلامات دقيقة مفردة في 57.5 مللي ثانية، مقابل 102.5 مللي ثانية لـ CPU FLAT.</p></li>
<li><p><strong>إذا لم ينطبق أي من هذه الحالات، فاخدم باستخدام CPU HNSW واستخدم GPU في مكان آخر.</strong> يمكنه تشغيل نموذج التضمين أو LLM، أو بناء الفهرس: يمكن لميلفوس <a href="https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md">بناء فهرس GPU_CAGRA على GPU وخدمة عمليات البحث على CPU</a> من خلال خيار <code translate="no">adapt_for_cpu</code>. لم نختبر هذا الوضع هنا.</p></li>
</ol>
<h2 id="Conclusion" class="common-anchor-header">الاستنتاج<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أجرينا اختبارات أساسية لفهرسي GPU في ميلفوس، GPU_BRUTE_FORCE وGPU_CAGRA، مقارنة بنظيريهما على CPU على جهاز DGX Spark واحد. يعتمد تفوق GPU على عدد متجهات الاستعلام التي يحملها كل طلب وعلى الفهرس: خدم CPU HNSW الاستعلامات التقريبية المفردة بشكل أسرع، بينما كان GPU brute force الأفضل في البحث الدقيق وإنتاجية الدفعات عند مليون متجه.</p>
<p>تقدم ميلفوس أيضًا <a href="https://milvus.io/docs/gpu-ivf-flat.md">فهرس GPU_IVF_FLAT</a> و<a href="https://milvus.io/docs/gpu-ivf-pq.md">فهرس GPU_IVF_PQ</a>، ولكل منهما مقايضاته الخاصة. يختلف حجم البيانات وNQ والتزامن وأهداف الاستدعاء بشكل كبير جدًا بحيث لا يمكن تغطية كل حالة في منشور واحد. على مدى السنوات السبع الماضية، ساعدنا العديد من الفرق في تشغيل ميلفوس في الإنتاج. إذا كان لديك عبء عمل محدد أو سؤال، يسعدنا أن نسمع منك.</p>
<h2 id="Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="common-anchor-header">قارن فهارس CPU وGPU على بياناتك الخاصة<button data-href="#Compare-CPU-and-GPU-Indexes-on-Your-Own-Data" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs/install_standalone-docker-compose-gpu.md">شغّل إصدار GPU من ميلفوس</a>. كما في هذا الاختبار، يشغل كلًا من فهارس CPU وGPU، لذا يمكنك اختبار HNSW وFLAT وGPU_CAGRA وGPU_BRUTE_FORCE على نفس الإعداد مع استعلاماتك الخاصة.</p></li>
<li><p>انضم إلى <a href="https://milvus.io/slack">مجتمع ميلفوس على Slack</a> لطرح الأسئلة ومقارنة ملاحظات قياس الأداء مع المطورين الآخرين.</p></li>
<li><p><a href="https://milvus.io/office-hours">احجز جلسة Office Hours مجانية من ميلفوس</a> لمراجعة عبء العمل الخاص بك مع مهندسينا.</p></li>
</ul>
