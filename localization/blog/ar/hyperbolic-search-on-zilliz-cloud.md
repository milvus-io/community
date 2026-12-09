---
id: hyperbolic-search-on-zilliz-cloud.md
title: البحث الزائدي على Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  مع قلب إشارة واحدة في وقت الاستعلام والتمركز عند الاستيعاب، تبحث Zilliz Cloud
  في التضمينات الزائدية بمعدل recall@10 يبلغ نحو 0.98 في حوالي 4 ميلي ثانية.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>هذه هي الجزء الثالث من سلسلة من أربعة أجزاء حول التضمينات الزائدية في البحث المتجهي: كيفية البحث عنها في Milvus وZilliz Cloud باستخدام الضرب الداخلي العادي، ومتى تستحق الاستخدام. يقيس هذا المنشور الاستدعاء والسعة والكمون على Zilliz Cloud. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">الجزء 1</a> يشرح سبب عمل الضرب الداخلي العادي، <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء 2</a> ينفذه على Milvus، و <a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">الجزء 4</a> يقارن نموذجًا زائديًا مع CLIP.</em></p>
<p>ملخص سريع من <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">الجزء 1</a>. كل تضمين زائدي هو 513 رقمًا على سطح على شكل وعاء، وهو <em>القطع الزائد لورنتز</em>. الرقم الأول هو <strong>ارتفاع</strong> النقطة على الوعاء،<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> الذي يرتفع مع <em>نصف القطر</em>، المسافة من المركز:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>المنحنى هو الوعاء كما يُرى من الجانب: الابتعاد عن المركز في أي اتجاه (المحور الأفقي) يجعل الارتفاع، وهو الرقم الأول، يرتفع (المحور الرأسي). يبدأ المحور الرأسي من 3.1، وهو ما يبالغ في المنحنى؛ كل نقطة يبلغ ارتفاعها 3.16 على الأقل، ولهذا تتراوح الارتفاعات الخام حول 3.2.</span>
  </span>
</p>
<p>يعمل البحث الزائدي بعد ذلك على أي قاعدة بيانات تقدم بحثًا بسيطًا غير معياري بالضرب الداخلي. اقلب إشارة ارتفاع الاستعلام، وستكون النتائج العليا لقاعدة البيانات مطابقة تمامًا للنتائج العليا الزائدية. اطرح متوسط ارتفاع المجموعة من كل مستند مخزن (<em>التمركز</em>)، وستتم فهرسة المتجهات جيدًا دون إعادة ترتيب. على Milvus المستضاف ذاتيًا، سمح ذلك لـ HNSW ببلوغ Recall@10 قدره 0.996 (<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء 2</a>).</p>
<p>يسأل هذا المنشور ما الذي تفعله المتجهات نفسها على خدمة مُدارة: حوالي 1.28 مليون صورة ImageNet،<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> مضمنة كمتجهات ذات 513 بُعدًا بواسطة Hyper3-CLIP V1 (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). ما مقدار الاستدعاء، وما السعة، وما السرعة؟</p>
<p>باختصار: مع التمركز، يصل بحث واحد إلى Recall@10 يبلغ حوالي 0.98 في حوالي 4 مللي ثانية؛ وتؤدي قائمة مختصرة وإعادة ترتيب إلى 0.999 مع كمون أعلى قليلًا؛ وتستوعب مجموعة بسعة 1 CU ما لا يقل عن 2.8 مليون من هذه المتجهات.</p>
<h2 id="A-managed-index" class="common-anchor-header">فهرس مُدار<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في Zilliz Cloud، لا تختار نوع فهرس أو تضبط <code translate="no">ef</code> الخاص بـ HNSW أو <code translate="no">nprobe</code> الخاص بـ IVF. تختار الخدمة الفهرس وتديره نيابة عنك (<em>AUTOINDEX</em>)، وتكشف عن <code translate="no">level</code> بحث واحد من 1 إلى 10: المستويات الأعلى تبحث بصعوبة أكبر، لاستدعاء أفضل بتكلفة في الكمون. كما تختار <em>مستوى البناء</em> عند بناء الفهرس، وهو ما يقايض سعة التخزين بالدقة (<a href="https://docs.zilliz.com/docs/tune-index-build-level">ضبط مستوى بناء الفهرس</a>).</p>
<p>استخدمنا البناء الموجّه للدقة أولًا (<code translate="no">build_level=2</code>) على مجموعة مخصصة محسّنة للأداء في <code translate="no">aws-eu-west-1</code>. باستخدام الاستراتيجية A من <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء 2</a> (متجه واحد من 513 رقمًا لكل صورة، يُبحث عنه بالضرب الداخلي)، قمنا بتحميل المتجهات الخام والمركّزة جنبًا إلى جنب، وطلبنا من كل منهما أفضل 10 نتائج عند <code translate="no">level=10</code>. طلبنا أيضًا <em>قوائم مختصرة</em> أوسع، وتحققنا من عدد النتائج الحقيقية العشر الأولى التي تحتوي عليها كل قائمة مختصرة، لأن القائمة المختصرة هي ما ستعمل عليه خطوة إعادة الترتيب. كل ± هو فترة ثقة 95%.</p>
<table>
<thead>
<tr><th></th><th>خام</th><th>مركّز</th><th>الكسب</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>أفضل 10 حقيقية موجودة في قائمة مختصرة من 50 نتيجة</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… في قائمة مختصرة من 200 نتيجة</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… في قائمة مختصرة من 1,000 نتيجة</td><td>0.980 ± 0.004</td><td>أكثر من 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>كلما اتجهنا يمينًا، كانت القائمة المختصرة أكبر (مقياس لوغاريتمي)؛ الأعلى يعني وجود عدد أكبر من النتائج الحقيقية العشر الأولى داخلها. يبدأ التمركز (الأزرق) بالقرب من القمة ببحث عادي عن 10 نتائج؛ بينما يحتاج الخام (البرتقالي) إلى قائمة مختصرة من 1,000 نتيجة، وإعادة ترتيب، ليصبح قريبًا.</span>
  </span>
</p>
<p>التمركز مهم بقدر أهميته على Milvus المستضاف ذاتيًا. في الحالة الخام، تفوت الخدمة 0.147 من النتائج الحقيقية العشر الأولى؛ ومع التمركز، تفوت 0.018. وهذا يعني <strong>أخطاء أقل بنسبة 88%</strong>، وتصل المتجهات المركّزة إلى recall@10 يبلغ 0.982 في طلب واحد. ومع التمركز، يكافئ بحث بنتائج 10 بالفعل ما تنجزه المتجهات الخام مع قائمة مختصرة من 1,000 نتيجة.</p>
<p>الدرجات التي تعيدها الخدمة دقيقة أيضًا. بعد إزالة الإزاحة الثابتة الناتجة عن التمركز، تكون عادةً ضمن 0.000011 من درجة لورنتز الدقيقة، <strong>أصغر بنحو عشر مرات</strong> من الفجوة النموذجية بين النتيجتين العاشرة والحادية عشرة، لذا يبقى الترتيب صحيحًا.</p>
<h2 id="Capacity" class="common-anchor-header">السعة<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>اخترنا البناء الموجّه للدقة أولًا على نوع مجموعة محسّن للأداء، وهو ما يقايض كثافة البيانات بالاستدعاء والكمون الأمثلين. تُقاس مجموعات Zilliz Cloud بوحدات الحوسبة (CU) (وحدة سعة المجموعة في الخدمة). على مجموعة جديدة بسعة 1 CU محسّنة للأداء تضم المجموعة المركّزة فقط، استهلكت التضمينات البالغ عددها 1.28 مليون 34.2% من سعة المجموعة.</p>
<p>مع الالتزام بعلامة مائية تبلغ 80% (هامش أمان يترك مجالًا للنمو والأعمال الخلفية)، ينتج عن ذلك ما لا يقل عن 2.8 مليون تضمين لكل CU. تحوّل <a href="https://zilliz.com/pricing">حاسبة الأسعار</a> ذلك إلى تكلفة شهرية لمنطقتك وحجم مجموعتك.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>CU واحدة مرسومة كشريط من 0 إلى 100%. الرمادي هو الحمل الإضافي للمجموعة الفارغة، والأزرق الداكن هو متجهاتنا البالغ عددها 1.28 مليون، والأزرق الفاتح هو المساحة المتبقية قبل علامة 80% المائية (الخط البرتقالي).</span>
  </span>
</p>
<p>ستستفيد مجموعات البيانات الأكبر من التحسين على نطاق واسع، لذا تعامل مع هذا باعتباره حدًا أدنى متحفظًا للسعة. تستهلك الحقول والفهارس الإضافية قدرًا صغيرًا من السعة أيضًا، لذلك نوصي دائمًا بنشر مجموعة لإثبات المفهوم لقياس السعة الفعلية لاحتياجاتك.</p>
<h2 id="Latency" class="common-anchor-header">الكمون<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>شغّلنا المعيار من مثيل c7i.large من EC2 (جهاز افتراضي صغير من AWS) في <code translate="no">eu-west-1a</code>، نفس منطقة AWS الخاصة بالمجموعة. هذا الأمر أهم من أي ضبط. مجرد فتح اتصال يستغرق 1.48 مللي ثانية داخل المنطقة (الوسيط)، مقابل 15.04 مللي ثانية من حاسوب محمول في المملكة المتحدة: <strong>أطول بعشر مرات قبل تشغيل أي بحث</strong>. من الحاسوب المحمول، كانت كل تهيئة تُقاس بين 16 و17 مللي ثانية وبدت متشابهة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>الأقصر أفضل. من الحاسوب المحمول، يستغرق فتح اتصال بمفرده وقتًا أطول من أي بحث قسناه، وهو ما يكفي لإخفاء الفروق بين التهيئات، لذا أجرينا المعيار داخل المنطقة.</span>
  </span>
</p>
<p>قارنّا الاستراتيجية A المركّزة مع الاستراتيجية B من <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء 2</a>، التي تخزّن الاتجاه المكوّن من 512 رقمًا بالإضافة إلى الارتفاع ونصف القطر كحقول قياسية، وتجلب المرشحين ببحث جيب التمام، وتعيد ترتيبهم بدقة. يجد بحث جيب التمام وحده 0.745 فقط من النتائج الحقيقية العشر الأولى، لأنه يتجاهل مدى بُعد كل عنصر عن المركز، لكن 200 مرشح تحتوي على أكثر من 0.999 منها، لذا تستعيد إعادة الترتيب تقريبًا كل النتائج الحقيقية العشر الأولى.</p>
<p>الأرقام أدناه من داخل المنطقة: 500 استعلام، أفضل 10 نتائج، 3 تكرارات، مع تجاهل أول 50 استعلامًا كإحماء. تستخدم كل مجموعة بناء موجهًا للدقة أولًا، وكل تهيئة تعمل في الجلسة نفسها. <em>p50</em> هو الكمون الوسيط؛ <em>QPS</em> هو الاستعلامات في الثانية، و<em>peak QPS</em> هو أعلى إنتاجية قسناه. تحركت الوسيطات من تشغيل إلى آخر، لذا شغّلنا كل تهيئة أربع مرات باستعلام واحد في كل مرة: p50 هو وسيط تلك التشغيلات الأربعة، والاستدعاء وpeak QPS يأتيان من الأول.</p>
<table>
<thead>
<tr><th>التهيئة</th><th>recall@10</th><th>p50</th><th>ذروة QPS</th></tr>
</thead>
<tbody>
<tr><td>A مركّزة، level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A مركّزة، level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B، 200 مرشح، level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B، 1,000 مرشح، level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>المفهومان يقايضان الاستدعاء بالسرعة. تصل A المركّزة عند <code translate="no">level=10</code> إلى recall@10 يبلغ 0.977 خلال 3.75 مللي ثانية، مع أعلى إنتاجية لأي تهيئة تتجاوز استدعاء 0.9، وكانت الأكثر ثباتًا: تحرك وسيطها بين 3.67 و3.80 مللي ثانية فقط عبر التشغيلات الأربعة. تجد B مع 200 مرشح أكثر، أي 0.995، خلال 4.37 مللي ثانية، لكن بثبات أقل: تراوح وسيطها بين 3.80 و5.19 مللي ثانية، وإنتاجيتها القصوى أقل بنسبة 23%. رفع مستوى B إلى 10 يرفعها إلى 0.999 بحوالي 0.9 مللي ثانية إضافية عند الوسيط؛ كما أن 1,000 مرشح تعطي 0.999 أيضًا، بحوالي 2.2 مللي ثانية إضافية. إعادة الترتيب نفسها رخيصة: داخل المنطقة استغرقت 0.15 مللي ثانية عبر 200 مرشح و0.51 مللي ثانية عبر 1,000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">إعادة الترتيب داخل Zilliz Cloud<button data-href="#Rerank-inside-Zilliz-Cloud" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>يمكن أيضًا تشغيل إعادة ترتيب الاستراتيجية B داخل قاعدة البيانات، كسلسلة دوال (<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">الجزء 2</a> يحتوي على الكود). عندها يرسل تطبيقك طلبًا واحدًا ويستعيد أفضل 10 نتائج زائدية، دون الحاجة إلى كود إعادة ترتيب خاص به. اختبرنا سلاسل الدوال على Milvus 3.0.1، لذا تأكد من أن نشر Zilliz لديك يعمل بالإصدار 3.0.1 أو أحدث.</p>
<p>قمنا بقياسه في الجلسة نفسها، وعلى المجموعة نفسها، مقارنةً بـ B مع إعادة الترتيب في التطبيق، وكلاهما عند <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>التهيئة</th><th>recall@10</th><th>p50</th><th>ذروة QPS</th></tr>
</thead>
<tbody>
<tr><td>B، إعادة ترتيب في التطبيق، 200 مرشح</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B، إعادة ترتيب في قاعدة البيانات، 200 مرشح</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B، إعادة ترتيب في التطبيق، 1,000 مرشح</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B، إعادة ترتيب في قاعدة البيانات، 1,000 مرشح</td><td>أكثر من 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>تعيد كلتا الطريقتين النتائج نفسها: أفضل 10 نتائج نفسها لـ 499 من 500 استعلام عند 200 مرشح، و497 من 500 عند 1,000. مع 200 مرشح، تكون النتيجتان متقاربتين. كانت إعادة الترتيب في قاعدة البيانات ذات وسيط أقل، 4.70 مللي ثانية مقابل 5.27 مللي ثانية، لكن الوسيطات تداخلت من تشغيل إلى آخر (4.63 إلى 5.64 مللي ثانية في قاعدة البيانات، و4.67 إلى 6.10 مللي ثانية في التطبيق)، وكانت إنتاجيتها الذروة أقل بنسبة 7%. مع 1,000 مرشح، حيث كان تطبيقك سيستلم ويعيد ترتيب 1,000 نتيجة لكل استعلام، كانت إعادة الترتيب في قاعدة البيانات أسرع في كل تشغيل (6.41 إلى 7.39 مللي ثانية مقابل 7.67 إلى 8.89 مللي ثانية)، مع إنتاجية ذروة أكبر بمقدار 1.8 مرة.</p><p>يعتمد هذا على المستوى، على نحوٍ لم نوضحه بعد. عند <code translate="no">level=1</code>، كانت إعادة الترتيب في قاعدة البيانات أبطأ في كل تشغيل، بحوالي 1.1 مللي ثانية عند الوسيط مع 200 مرشح و1.6 مللي ثانية مع 1,000. داخل قاعدة البيانات، كان زمن الاستجابة أقل ما يكون عند <code translate="no">level=5</code> مع 200 مرشح (4.11 مللي ثانية) وأعلى ما يكون عند المستوى نفسه مع 1,000 (10.14 مللي ثانية)، في كل تشغيل. جرّب بضعة مستويات على مجموعتك العنقودية الخاصة.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">مقارنةً بفهرس جيب التمام العادي<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ما تكلفة البحث الزائدي مقارنةً بالإعداد التقليدي؟ حمّلنا 1.28 مليون متجه صور من CLIP ViT-B/16 (ذات 512 بُعدًا، تُبحث بجيب التمام، بنفس البناء ذي الأولوية للدقة) على نفس المجموعة العنقودية. وقسنا زمنها في نفس التشغيل مع الاستراتيجية A الممركزة، باستخدام استعلامات نصية حقيقية من CLIP. يُقاس استدعاء كل نموذج مقارنةً بأفضل 10 نتائج دقيقة خاصة به.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="كل خط يتتبع نموذجًا واحدًا مع ارتفاع مستوى البحث (من اليسار إلى اليمين)؛ الارتفاع يمثل الاستدعاء، والتسمية بجانب كل نقطة هي زمن الاستجابة الوسيط. تتطابق زمنات الاستجابة عند كل مستوى، لذا تكون تكلفة البحث نفسها لكليهما. يبدأ الخط الزائدي من مستوى أدنى ويحتاج إلى المستوى 10 للاقتراب من CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>كل خط يتتبع نموذجًا واحدًا مع ارتفاع مستوى البحث (من اليسار إلى اليمين)؛ الارتفاع يمثل الاستدعاء، والتسمية بجانب كل نقطة هي زمن الاستجابة الوسيط. تتطابق زمنات الاستجابة عند كل مستوى، لذا تكون تكلفة البحث نفسها لكليهما. يبدأ الخط الزائدي من مستوى أدنى ويحتاج إلى المستوى 10 للاقتراب من CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>المستوى</th><th>زائدي، A ممركزة</th><th>p50</th><th>CLIP، جيب التمام</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0.682</td><td>3.42 ms</td><td>0.972</td><td>3.40 ms</td></tr>
<tr><td>5</td><td>0.888</td><td>3.57 ms</td><td>0.990</td><td>3.56 ms</td></tr>
<tr><td>10</td><td>0.977</td><td>4.01 ms</td><td>0.995</td><td>4.01 ms</td></tr>
</tbody>
</table>
<p>عند نفس <code translate="no">level</code>، تكون تكلفة البحث واحدة: حاصل ضرب داخلي ذو 513 بُعدًا ليس أبطأ من جيب التمام ذي 512 بُعدًا. الفرق هو مدى صعوبة التنقل بين المتجهات. يصل CLIP إلى استدعاء@10 بمقدار 0.972 عند <code translate="no">level=1</code>؛ بينما تحتاج المتجهات الزائدية الممركزة إلى <code translate="no">level=10</code> لتحقيق الاستدعاء نفسه.</p>
<p>ليست المتجهات الزائدية دائمًا هي الأصعب في التنقل. فقد فهرس مؤلفو HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> نموذج النص الخاص بهم، HyTE-FH، وخط الأساس المسطح، EucBERT، باستخدام HNSW من Faiss، وأبلغوا أن المتجهات الزائدية المقلوبة الإشارة عُثر عليها بشكل أكثر موثوقية (استدعاء@10 بمقدار 0.906 مقابل 0.891) وأسرع. وهم لا يمركزون، ولم نقِس التمركز على متجهاتهم. نماذجهم وبياناتهم وفهرسهم تختلف عن نماذجنا وبياناتنا وفهرسنا، لذا لا تتعارض النتيجتان: سهولة التنقل بين المتجهات تعتمد على النموذج الذي أنتجها. قم بقياس متجهاتك الخاصة.</p>
<h2 id="Takeaway" class="common-anchor-header">الخلاصة<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>التمركز ضروري أيضًا على الفهرس المُدار.</strong> بدونه، تُخطئ Zilliz Cloud أكثر من جار حقيقي واحد من كل سبعة؛ ومع التمركز، تصل الخدمة إلى استدعاء@10 بمقدار 0.982 في طلب واحد، دون إعادة ترتيب، في حوالي 4 مللي ثانية لكل بحث.</li>
<li><strong>السعة قابلة للتنبؤ.</strong> تحتوي مجموعة عنقودية بسعة 1 CU على 2.8 مليون على الأقل من هذه المتجهات ذات 513 بُعدًا عند علامة مائية تبلغ 80%.</li>
<li><strong>ما تكلفه المتجهات الزائدية.</strong> بالمقارنة مع فهرس CLIP العادي بجيب التمام على نفس المجموعة العنقودية، فإن تكلفة كل بحث عند مستوى معين هي نفسها. مطابقة استدعاء CLIP تكلف 0.61 مللي ثانية إضافية عند الوسيط وإنتاجية ذروة أقل بنسبة 23% (لا تزال تتجاوز 2,000 QPS على مجموعة الاختبار الصغيرة).</li>
</ul>
<p>يعتمد التصميم الذي تنشره على ما تحتاجه أكثر من غيره. استخدم البناء ذا الأولوية للدقة لأيٍّ من التصميمين، ومركِّز المستندات للاستراتيجية A.</p>
<table>
<thead>
<tr><th>الهدف</th><th>التصميم</th><th>الإعداد</th><th>استدعاء@10</th></tr>
</thead>
<tbody>
<tr><td>الأبسط؛ أقل زمن استجابة وأكثر ثباتًا؛ أعلى إنتاجية</td><td>A، ممركزة</td><td><code translate="no">level=10</code></td><td>0.977</td></tr>
<tr><td>أعلى استدعاء</td><td>B، 200 مرشح، إعادة الترتيب في التطبيق</td><td><code translate="no">level=10</code></td><td>0.999</td></tr>
<tr><td>أعلى استدعاء، بدون كود إعادة ترتيب في التطبيق</td><td>B، 200 مرشح، إعادة الترتيب في قاعدة البيانات</td><td><code translate="no">level=10</code>، Milvus 3.0.1 أو أحدث</td><td>0.999</td></tr>
</tbody>
</table>
<p>تشتري استراتيجية القائمة المختصرة ثم إعادة الترتيب ما يقارب 0.02 من الاستدعاء الإضافي مقابل بعض زمن الاستجابة والإنتاجية، ويعيد كلٌّ من موضعَي إعادة الترتيب نفس أفضل 10 نتائج لـ 499 من أصل 500 استعلام. لاحظ أن إعداد <code translate="no">level</code> الخاص بالبحث هو معلمة تُضبط وقت الطلب، لذا يمكنك تجربة مستويات مختلفة دون إعادة بناء الفهرس.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">الجزء 4</a> يتساءل عما إذا كان الترتيب الزائدي يستحق الاحتفاظ به.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>تسمّي الأوراق البحثية والكود هذا الرقم بالإحداثي الزمني. يستعير نموذج لورنتز رياضياته من النسبية الخاصة، حيث يكون أحد الإحداثيات زمنًا والباقي فضاءً؛ لا شيء هنا له علاقة بالزمن. في هذه السلسلة، لا يبقى هذا الاسم إلا في اسم الحقل <code translate="no">h_time</code>، في الاستراتيجية B من الجزء 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
