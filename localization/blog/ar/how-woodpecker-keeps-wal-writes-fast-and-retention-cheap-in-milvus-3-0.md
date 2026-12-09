---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  كيف يحافظ Woodpecker على سرعة كتابة WAL وانخفاض تكلفة الاحتفاظ بها في Milvus
  3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  استكشف كيف يفصل وضع Woodpecker Service في Milvus 3.0 عمليات كتابة WAL السريعة
  عن الاحتفاظ بالسجلات من خلال النسخ المباشر، والقراءات المحلية، والتخزين
  الكائني.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>كان التسجيل المسبق للكتابة (WAL) دائمًا عملية موازنة بين ثلاثة أهداف: المتانة، وزمن الاستجابة، والتكلفة.</p>
<p>أصبحت أنظمة السجلات الموزعة التقليدية مثل Kafka وPulsar وBookKeeper مكونات أساسية لقواعد البيانات ومنصات البث. توفر تكرارًا موثوقًا واستمرارية قابلة للتوسع، لكن الكثير من هذه الأنظمة صُممت بناءً على افتراضات من عصر مراكز البيانات. وعلى الرغم من تطورها لدعم النشر السحابي، تظل حركة مرور التكرار، والاستبقاء المحلي، والاسترداد عوامل تكلفة كبيرة.</p>
<p>تُدخل البيئات السحابية مجموعة مختلفة من القيود. تحتاج قاعدة البيانات التي تعمل عبر مناطق التوفر إلى النظر إلى أكثر من مجرد صحة التكرار. تؤثر حركة مرور الشبكة عبر مناطق التوفر (Cross-AZ) مباشرةً في تكاليف التشغيل. سعة التخزين المحلية SSD باهظة الثمن مقارنةً بالتخزين الكائني. يجب أن يعمل الاسترداد والتوسع بكفاءة في البيئات التي يمكن فيها استبدال العقد ديناميكيًا.</p>
<p>دفعتنا هذه المشكلة إلى بناء <strong>Woodpecker</strong>، خدمة WAL الأصلية في Milvus المصممة للنشر السحابي. من RocksMQ في عمليات النشر المستقلة إلى Kafka وPulsar في المجموعات الموزعة، واصلت Milvus تطوير بنية WAL الخاصة بها. يستلهم Woodpecker الدروس من أنظمة السجلات الموزعة مثل BookKeeper، لكنه يعيد تصميم مسار البيانات حول التخزين السحابي والشبكات.</p>
<p>يدعم Milvus وضعين لـ Woodpecker:</p>
<ul>
<li><strong>الوضع المضمّن (متاح في Milvus 2.6+):</strong> مُحسَّن لتقليل العبء على البنية التحتية.</li>
<li><strong>وضع الخدمة (متاح في Milvus 3.0+):</strong> مصمم لتقديم زمن استجابة منخفض مع إبقاء تكاليف البنية التحتية منخفضة.</li>
</ul>
<p>يبدأ هذا المقال بمسار الكتابة المضمّن، ثم يدرس كيف يقلل وضع الخدمة من زمن استجابة الكتابة ويضبط تكاليف التخزين وحركة مرور الشبكة عبر مناطق التوفر.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">الوضع المضمّن يكتب مباشرةً إلى التخزين الكائني<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>مسار الكتابة المضمّن صغير عمدًا. يجمع عميل Woodpecker داخل Milvus الكتابات في الذاكرة ويرسل دفعة إلى التخزين الكائني. يحتفظ Etcd ببيانات تعريف السجل. لا توجد خوادم سجلات مخصصة بين العميل والتخزين.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>الشكل 1. يخزّن الوضع المضمّن الكتابات مؤقتًا داخل Milvus ويرسل الدفعات مباشرةً إلى التخزين الكائني.</em></p>
<p>بالنسبة إلى أعباء العمل التي تقدّر الإنتاجية أكثر من زمن استجابة الكتابة الفردية، يعد هذا الترتيب اقتصاديًا. يزيل التكلفة الحاسوبية والتشغيلية لمجموعة رسائل منفصلة. ما زال WAL يستهلك الذاكرة ويتكبد رسوم التخزين والطلبات، لكن هناك بنية تحتية إضافية قليلة جدًا لتشغيلها.</p>
<p>تضع نافذة التجميع الحد الأقصى. لا يمكن إكمال الكتابة حتى تصل دفعتُها إلى التخزين الكائني. ويتطلب تقليل هذا الانتظار مكانًا مختلفًا لتأكيد الكتابة، وهو ما يوفره <strong>وضع خدمة Woodpecker</strong>.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">وضع الخدمة يُكمل الكتابات على النسخ المكررة من LogStore<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>يضع وضع الخدمة نسخ LogStore بين عميل Woodpecker والتخزين الكائني. يكتب العميل إلى النسخ، وينتظر اكتمال النصاب، ويمكنه إكمال الإلحاق قبل رفع السجل إلى التخزين الكائني. وهذا يُبقي رفع التخزين الكائني خارج مسار تأكيد الكتابة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>الشكل 2. تؤكد نسخ LogStore الكتابات الجديدة؛ ويتم رفع المقاطع المكتملة إلى التخزين الكائني المشترك.</em></p>
<p>إضافة النسخ ينشئ تكاليف خاصة به. يحد Woodpecker من هذه التكاليف بالسماح للعميل بتنسيق التكرار مباشرةً، واختيار نسخ قريبة للقراءة، ونقل المقاطع المكتملة من الأقراص المحلية على الفور.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">العميل ينسق التكرار في جولة شبكة واحدة</h3>
<p>في مسار الكتابة بوساطة وسيط، يرسل العميل أولاً الحمولة إلى وسيط أو قائد. يقوم ذلك العقد بإعادة توجيهها إلى النسخ وينتظر التأكيدات المطلوبة. تأتي القفزة الأولية قبل عمل التكرار ويمكنها عبور حد منطقة توفر من تلقاء نفسها.</p>
<p>يستخدم Woodpecker تكرارًا بقيادة العميل. يرسل عميله الحمولة مباشرةً إلى النسخ بالتوازي ويجمع تأكيداتها. يستغرق تكرار النصاب جولة شبكة واحدة (RTT)، متجنبًا خطوة إعادة التوجيه الإضافية عبر وسيط أو قائد.</p>
<p>مع وجود ثلاث نسخ في ثلاث مناطق توفر (AZs)، ووجود العميل في إحدى هذه المناطق، تعبر نسختان من الحمولة حدود مناطق التوفر. قد يتكبد مسار الوسيط نفس عمليات نقل التكرار بالإضافة إلى النقل الأولي من العميل إلى الوسيط. يزيل التكرار المباشر تلك القفزة الإضافية دون تقليل عدد النسخ.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">يختار القراء نسخة قريبة ويصلون إليها مباشرةً</h3>
<p>بمجرد أن يكون للسجل نسخ عبر مناطق التوفر، غالبًا ما تتوفر البيانات التي يحتاجها القارئ في مكان قريب. يضيف إرسال الطلب عبر وسيط بعيد قفزة شبكة وربما رسومًا عبر مناطق التوفر، حتى عندما يمكن لنسخة محلية تلبية الطلب.</p>
<p>يستخدم عميل Woodpecker معلومات الطوبولوجيا لاختيار أقرب نسخة متاحة ويقرأ منها مباشرةً. عندما تتوفر نسخة مؤهلة في منطقة توفر القارئ، تظل القراءة محلية. ويمكن للعميل العودة إلى نسخة بعيدة عندما لا تستطيع النسخة المحلية تلبية الطلب.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">تدوير المقاطع يُبقي البيانات التاريخية المحتفظ بها خارج الأقراص المحلية</h3>
<p>توفر نسخ LogStore مكانًا سريعًا لقبول الكتابات. من شأن الاحتفاظ ببيانات السجل لساعات أو أيام هناك أن يعيد خلق تكلفة التخزين التي يهدف التخزين الكائني إلى تجنبها.</p>
<p>يقسم Woodpecker دفق السجل إلى مقاطع ويتتبع دورة حياة كل مقطع، بما في ذلك ما إذا كانت بياناته محفوظة محليًا أم في التخزين الكائني. عندما يُغلَق مقطع ما، يمكنك رفع المقطع المكتمل ككل. وتحدد حالته مكان وجود البيانات، لذا فإن نقله إلى التخزين الكائني يمثل جزءًا من دورة الحياة الطبيعية للسجل.</p><p>هذا يختلف عن إضافة طبقة تخزين بعيدة أسفل سجل يُدار بشكل أساسي على الأقراص المحلية. يجب أن يحافظ هذا التصميم على التعيينات والبيانات الوصفية بين المخزنين. يدير Woodpecker التنسيب على مستوى المقطع ويرفع المقاطع المكتملة فورًا، تاركًا الأقراص المحلية لتحتفظ بالكتابات الحديثة والمقاطع التي لم تكتمل عمليات رفعها بعد.</p>
<p>تظل نافذة الاحتفاظ مهمة حتى عند معدلات الإنتاجية العالية. عند 1 GB/s، فإن تأخير عمليات الرفع لمدة ساعة واحدة فقط يترك 3.6 TB من البيانات المنطقية على الأقراص المحلية قبل النسخ المتماثل، باستخدام الوحدات العشرية. إن تدوير المقاطع باستمرار يتيح لعمليات الرفع مواكبة الإدخال. تظل إنتاجية الرفع مهمة: إذا تأخرت عمليات الرفع، تستمر المقاطع المعلقة في شغل مساحة محلية.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">لا تتطلب العقدة الفاشلة نسخ سجلّها بالكامل<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>عندما تمتلك عقدة سجلًا محتفظًا به كبيرًا، فإن استبدالها قد يتطلب نسخ ذلك التاريخ من العقد الناجية. يتنافس هذا العمل على النطاق الترددي للأقراص والشبكة لديهم وقد يسبب رسومًا عبر مناطق التوفر (cross-AZ). إن استبدال العديد من العقد في وقت واحد يُنشئ عملية نسخ أكبر بكثير، وهو أمر محفوف بالمخاطر خاصةً عندما يمكن استعادة مثيلات Spot.</p>
<p>يحتفظ Woodpecker بالمقاطع المحتفظ بها في تخزين كائنات مشترك. عند تجاوز الفشل، يمكن للنسخ المتماثلة الناجية رفع بيانات السجل المعلقة بحيث يمكن أن يستمر تعافي النسخ المتماثلة دون انتظار نسخ تاريخ سجل عقدة كامل إلى عقدة بديلة.</p>
<p>وبالتالي يتوسع التخزين المحتفظ به عبر تخزين الكائنات، ويتجنب التعافي اختناق النطاق الترددي الناتج عن إعادة بناء التواريخ الكاملة من خلال النسخ من عقدة إلى عقدة. كما تتجنب عمليات استبدال العقد الكبيرة الارتفاعات المفاجئة في القرص والشبكة التي تسببها إعادة نسخ تلك التواريخ. تظل النسخ المتماثلة المحلية مسؤولة عن الكتابات الحديثة؛ ولا يتعين على أقراصها حمل فترة الاحتفاظ بأكملها.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">كتابات بالمللي ثانية مع تكاليف أقل للشبكة والاحتفاظ<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في نشر تمثيلي بثلاث نسخ متماثلة عبر مناطق التوفر، يحافظ Service mode على زمن استجابة الكتابة في نطاق المللي ثانية على أجهزة مكافئة، وهو مماثل من حيث رتبة الحجم لسجل الكتابة التقليدي (WAL) مع ثلاث نسخ متماثلة على أقراص محلية. يأتي التوفير من البايتات التي لم تعد تحتاج إلى قفزة شبكة إضافية أو تخزين طويل الأجل على أقراص متماثلة.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">حركة المرور عبر مناطق التوفر</h3><p>لنأخذ نشرًا عبر ثلاث مناطق توفر مع نسخة متماثلة واحدة لكل منطقة وعميل في واحدة من تلك المناطق. إذا كان من المحتمل بالتساوي أن يكون الوسيط أو القائد في أي منطقة توفر، فإن القفزة الأولية للكتابة تعبر حدود منطقة توفر باحتمال 2/3. يضيف النسخ المتماثل بعد ذلك نسختين من الحمولة عبر مناطق التوفر. بالنسبة للقراءات، يفترض هذا المقارنة اختيار النسخة المتماثلة دون تفضيل لمنطقة توفر القارئ.</p>
<table>
<thead>
<tr><th><strong>المسار</strong></th><th><strong>خط الأساس بوساطة الوسيط</strong></th><th><strong>Woodpecker Service mode</strong></th></tr>
</thead>
<tbody>
<tr><td>كتابة</td><td>في المتوسط، 2 + 2/3 نسخة حمولة عبر مناطق التوفر</td><td>نسختان من الحمولة عبر مناطق التوفر</td></tr>
<tr><td>قراءة</td><td>في المتوسط، 2/3 من القراءات تعبر مناطق التوفر</td><td>قراءات محلية عند توفر نسخة متماثلة مؤهلة في نفس منطقة التوفر</td></tr>
</tbody>
</table>
<p>يوفر مسار الكتابة ما يُتوقع أن يكون 2/3 من نقل حمولة واحدة، أو 25% من حركة حمولة خط الأساس عبر مناطق التوفر. في مسار القراءة، تتجنب القراءة المحلية التحويلات التي كانت ستتكبدها القراءات البعيدة في خط الأساس.</p>
<p>عند معدل ثابت يبلغ 20 MB/s، يحتوي شهر من 30 يومًا على 51,840 GB من الكتابات (بالوحدات العشرية). بافتراض رسوم نقل قدرها $0.01/GB عند كل طرف من أطراف النقل عبر مناطق التوفر، فإن التوفير في مسار الكتابة هو:</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691.20 شهريًا</p>
<p>إذا كانت القراءات أيضًا بمعدل ثابت 20 MB/s ويمكنها جميعًا استخدام النسخ المتماثلة المحلية، فإن نفس الحساب ينتج عنه $691.20 إضافية شهريًا من حركة القراءة التي تم تجنبها. تصف هذه الأرقام البنية المحددة وافتراضات التوجيه؛ أما التوزيعات الأخرى للنسخ المتماثلة وسياسات التوجيه فتغير المقارنة.</p>
<h3 id="Retained-storage" class="common-anchor-header">التخزين المحتفظ به</h3><p>معدل ثابت يبلغ 20 MB/s ينتج 5,184 GB من بيانات السجل المنطقية على مدى 72 ساعة. يتطلب الاحتفاظ بهذا الحجم على ثلاث نسخ متماثلة gp3 سعة مجهزة تبلغ 15,552 GB. يتم إصدار فاتورة الاحتفاظ بنفس السجل في S3 Standard كنسخة منطقية واحدة. باستخدام معدلات توضيحية تبلغ <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0.023/GB-month لـ S3 Standard يعطي:</p>
<table>
<thead>
<tr><th><strong>نهج التخزين</strong></th><th><strong>حجم التخزين المحتفظ به</strong></th><th><strong>تكلفة السعة الشهرية</strong></th></tr>
</thead>
<tbody>
<tr><td>ثلاث نسخ متماثلة gp3</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>نسخة منطقية واحدة في S3 Standard</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table><p>عند تلك المعدلات، يبلغ الفرق في تكلفة السعة حوالي 1,747 دولارًا شهريًا، حيث تكلّف ثلاث نسخ متماثلة gp3 حوالي 15.7 ضعفًا لكل جيجابايت منطقي. هذه المعدلات توضيحية وليست عرض أسعار حاليًا من AWS؛ تعتمد الأسعار الفعلية على المنطقة والتاريخ.</p><p>يعتمد الحجم المحتفظ به على إدخال البيانات وإعدادات الاحتفاظ وتقدم المستهلك. يحتاج وضع الخدمة أيضًا إلى موارد حوسبة LogStore وسعة محلية للبيانات الحديثة وعمليات الرفع المعلقة وطلبات تخزين الكائنات. يوضح الجدول تكلفة الاحتفاظ بنفس البيانات التاريخية على وسيطي التخزين.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">نشر وضع الخدمة باستخدام مخطط Milvus Helm<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يعمل وضع الخدمة كحاويات مخصصة (pods) في توزيع Milvus الموزع، ويمكن أن يتوسع بشكل مستقل عن مكونات Milvus الأخرى. بعد تكوين مستودع Milvus Helm، يتيح الأمر التالي هذا الوضع:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p>يؤدي <code translate="no">streaming.woodpecker.embedded=false</code> إلى تحويل Milvus بعيدًا عن المسار المضمّن، بينما يخبر <code translate="no">woodpecker.enabled=true</code> المخطط بنشر الخدمة المخصصة. يتبع زوج الصور أعلاه التوصية الواردة في <a href="https://milvus.io/docs/woodpecker.md">دليل نشر Woodpecker</a>.</p>
<p>ينشر المخطط خدمة WAL بجانب Milvus، مما يلغي الحاجة إلى تثبيت وصيانة مجموعة Kafka أو Pulsar منفصلة. يمكن بعد ذلك ضبط سعة LogStore وفقًا لعبء عمليات الكتابة بشكل مستقل عن مكونات Milvus الأخرى.</p>
<custom-h1>جرّب Woodpecker مع عبء عمليات الكتابة لديك</custom-h1><p>يضع الوضعان الخاصان بـ Woodpecker تأكيد الكتابة في أماكن مختلفة. ينتظر الوضع المضمّن وصول دفعة إلى تخزين الكائنات ويُبقي البنية التحتية المخصصة لـ WAL عند الحد الأدنى. يؤكد وضع الخدمة عمليات الكتابة عبر النسخ المتماثلة، ثم يستخدم تخزين الكائنات للاحتفاظ والاسترداد. تعمل النسخ المتماثلة المباشرة والقراءات المحلية على منع الخدمة الإضافية من إدخال قفزات شبكة غير ضرورية.</p>
<p>إذا كان عبء العمل لديك يتطلب زمن وصول منخفض للكتابة عبر مناطق التوفر (AZs)، فجرّب وضع خدمة Woodpecker في Milvus 3.0. يغطي <a href="https://milvus.io/docs/woodpecker.md">توثيق Woodpecker</a> النشر والضبط، وتغطي <a href="https://milvus.io/docs/release_notes.md">ملاحظات إصدار Milvus 3.0</a> الإصدار الأوسع. لمناقشة معدل إدخال البيانات لديك، أو متطلبات زمن الاستجابة، أو طوبولوجيا النشر مع الفريق، انضم إلى <a href="https://discord.com/invite/8uyFbECzPX">مجتمع Milvus على Discord</a>.</p>
<custom-h1></custom-h1>
