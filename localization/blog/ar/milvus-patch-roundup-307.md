---
id: milvus-patch-roundup-307.md
title: 'Milvus 3.0: ملخص التحديثات التصحيحية — ما الذي تغيّر حتى الإصدار 3.0.7'
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  استعرض التحديثات من Milvus 3.0.1 إلى 3.0.7 المتعلقة بـ StructArray والمجموعات
  الخارجية والبحث الهجين، إلى جانب إصلاحات الإنتاج واعتبارات الترقية.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>سهّلت إصدارات Milvus من 3.0.1 إلى 3.0.7 عملية تحديث وتطوير StructArrays، والبحث في المتجهات المتناثرة والسجلات المتداخلة مباشرةً من الملفات الخارجية، وضبط البحث الهجين بدمج الرتب الموزون وإعادة الترتيب. يغطي هذا الملخص أيضًا إصلاحات للنتائج المفقودة أو القديمة في الاستعلامات وسيناريو فقدان البيانات في Pulsar، بالإضافة إلى تحسينات في سرعة التصفية، والتعافي من الأعطال، وبناء الفهارس، وما يجب التحقق منه قبل الترقية. يمكنك العثور على القائمة الكاملة في <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">ملاحظات الإصدار</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">تحديث القيم داخل StructArray الأصلية<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قدّمت Milvus 3.0 <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> للبيانات ذات العلاقات بين الأب والابن. افترض أن كل منتج في كتالوج تسوق يحتفظ بقائمة من سجلات المتغيرات، ولكل سجل رقم SKU خاص به، وتضمين الصورة، واللون، والحجم، وعدد المخزون. تُبقي StructArray بيانات كل عنصر فرعي في بنية (struct)، متداخلة كقائمة تحت العنصر الأب. يمكن لمرشح على مستوى العنصر أن يتطلب تطابق اللون الأحمر والحجم الكبير في نفس السجل. ينطبق النموذج نفسه على المستندات التي تحتوي على عدة مقاطع أو المنتجات التي تحتوي على عدة صور.</p>
<p>بمجرد أن تصمم السجلات بهذه الطريقة، السؤال التالي هو كيفية إبقائها محدثة. تساعد رقعتان في ذلك.</p>
<ul>
<li><strong>تحديث عنصر أو قيمة واحدة (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> يمكن للتحديثات الجزئية استبدال عنصر Array موجود، أو عنصر StructArray كامل، أو قيمة واحدة لطفل داخل عنصر StructArray. على سبيل المثال، إذا نفدت سترة في السجل الثاني، فاستبدل <code translate="no">records[1].stock</code> بـ <code translate="no">0</code> دون إرسال السجلات الأخرى.</li>
<li><strong>إضافة أو إزالة حقول فرعية (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> يمكنك إضافة حقول فرعية قابلة للقيم الخالية إلى <code translate="no">StructArray</code> الموجود، أو إزالة حقل أُهمل. تعيد المتغيرات الموجودة قيمة NULL لهذا الحقل الفرعي حتى تقوم بتحديثها. على سبيل المثال، بعد إضافة الحقل الفرعي <code translate="no">material</code>، عيّنه إلى <code translate="no">"gore-tex"</code> على المتغيرات المصنوعة من هذا القماش.</li>
</ul>
<p>لواجهات برمجة التطبيقات (SDKs) إصداراتها الخاصة. أضاف <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> الدالة <code translate="no">FieldOp.path_replace()</code>، وأوصت الوثائق آنذاك باستخدامها مع Milvus 3.0.6. أضاف <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> الدالة <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">ابحث في المزيد من البيانات الموجودة بالفعل في ملفاتك الخارجية<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قدّمت Milvus 3.0 <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">المجموعات الخارجية</a> حتى تتمكن الفرق من فهرسة البيانات والبحث فيها داخل مخزن الكائنات دون الحاجة إلى نسخ السجلات المصدر أولاً إلى مجموعة أصلية. وسّعت رقعتان أنواع الحقول التي يمكن لـ Milvus استخدامها من تلك الملفات.</p>
<ul>
<li><strong>متجهات متفرقة محسوبة مسبقًا (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> إذا كانت مهمة التضمين لديك تكتب بالفعل متجهات متفرقة إلى Parquet أو Lance أو Vortex، فيمكن لـ Milvus فهرسة الأعمدة المتوافقة مباشرةً من تلك الملفات. <a href="https://github.com/milvus-io/milvus/pull/53894">دعم المتجهات المتفرقة</a></li>
<li><strong>السجلات المتداخلة (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> يمكن للمجموعة الخارجية تعيين قائمة متوافقة من السجلات إلى حقل StructArray في Milvus. افترض أن كل مستند في ملف Parquet لديه قائمة بمقاطع تحتوي على نص وأرقام صفحات، وتحتاج تطبيقك إلى إرجاع نص المقطع والاستشهاد بالصفحة المقابلة. لا يمكن لـ Milvus تقديم ذلك فحسب، بل يسمح لك أيضًا باختيار الحقول الفرعية التي تريد إظهارها مع الحفاظ على ترتيبها واقترانها. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">تعيين الحقل المتداخل</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">تتبّع نتيجة هجينة من المرشح إلى الترتيب النهائي<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يبحث متسوق عن <strong>«سترة المطر TrailPro 7»</strong>. يضع بحث الكلمات المفتاحية سترة TrailPro في المرتبة الأولى لأن اسم طرازها مطابق. بينما يفضّل البحث المتجهي سترة منافسة موصوفة بأنها «غطاء لجميع الأحوال الجوية». أيّهما يجب أن يراها المتسوق أولًا؟</p>
<p>قدّمت Milvus 3.0 <a href="https://milvus.io/docs/function-chain-reference.md">سلاسل الدوال</a>، التي تتيح لك تحديد تسلسل خطوات الترتيب داخل طلب بحث واحد. تمنحك رقعتان التحكم في كيفية دمج القوائم ومكان إعادة الترتيب.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>ترجيح قائمة واحدة بشكل أكبر (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> أضافت Milvus دمج الرتب المعكوسة الموزون <a href="https://github.com/milvus-io/milvus/pull/52891">(reciprocal rank fusion)</a>. يجمع RRF القياسي القوائم باستخدام ترتيب كل منتج داخل كل قائمة. يسمح لك الإصدار الموزون بضبط مقدار تأثير كل قائمة في الترتيب النهائي. بالنسبة لاستعلام يحتوي على اسم طراز دقيق، يمكنك ترجيح قائمة الكلمات المفتاحية أعلى، بحيث تبقى TrailPro في المقدمة بدلًا من أن يغلبها «الغطاء لجميع الأحوال الجوية».</li>
<li><strong>إعادة الترتيب قبل الدمج وبعده (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> وسّعت Milvus <a href="https://github.com/milvus-io/milvus/pull/53541">سلاسل الدوال لتشمل البحث الهجين</a>. يمكنك إعادة ترتيب نتائج المتجهات أولًا، ثم دمجها مع نتائج الكلمات المفتاحية، ثم تطبيق أداة إعادة ترتيب نهائية على القائمة المدمجة. تشغّل Milvus جميع هذه المراحل في طلب واحد، لذلك لم يعد تطبيقك بحاجة إلى كود لتمرير النتائج الوسيطة من مرحلة إلى التالية.</li>
</ul>
<p>معًا، تتيح لك هذه الميزات تحديد ما يراه المتسوق أولًا، والاحتفاظ بهذا المنطق داخل طلب البحث بدلًا من التطبيق الخاص بك.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">إصلاحات إنتاجية يمكن أن تغيّر نتائج الاستعلامات<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>عمليات البحث بالمفتاح الأساسي ومقارنات الحقول:</strong> أصلح <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> حالتين حيث يمكن أن تفشل الاستعلامات في العثور على صفوف مطابقة. إحداهما تؤثر على عمليات البحث بالمفتاح الأساسي في المقاطع المصنفة. والأخرى تؤثر على عوامل التصفية التي تقارن حقلين في المقاطع المتنامية.</li>
<li><strong>الكيانات المحذوفة أثناء الاسترداد:</strong> أصلح <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> مشكلة استرداد حيث يمكن لإعادة تطبيق عمليات الحذف خارج الترتيب أن تُبقي الكيانات المحذوفة ظاهرة في نتائج البحث أو الاستعلام.</li>
<li><strong>الكتابات المؤكَّدة مع Pulsar كسجل كتابة مسبق (WAL):</strong> أصلح <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> سيناريو تبديل قناة قد يؤدي إلى فقدان البيانات المؤكدة. يغيّر الإصلاح وضع الوصول الافتراضي لمنتج Pulsar إلى <code translate="no">exclusive</code> ويتطلب <strong>Pulsar 2.8.0 أو أحدث</strong>.</li>
<li><strong>الترقيات المتدرجة من 2.6 إلى 3.0:</strong> أصلح <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> خطأ <code translate="no">count(*)</code> أثناء الترقيات المتدرجة، ومشكلة منفصلة حيث يمكن لوظائف الاستيراد التي بدأت قبل الترقية أن تتوقف عند 99%.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">تصفية أسرع، وتعافٍ أسرع من الأعطال، وبناء فهارس أفضل<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>التصفية:</strong> قلّلت <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> من تنازع المعالج (CPU) في مسار التصفية العددية. وحسّنت <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> فلاتر <code translate="no">ARRAY_LENGTH</code>. في حمل العمل الموثق في ملاحظات الإصدار، ارتفع معدل الإنتاجية من <strong>102 إلى 270 QPS</strong>.</li>
<li><strong>استرداد الأعطال:</strong> أصلح <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> حالات تعطل للمنسق (coordinator) سببتها أعطال عابرة في etcd. كما خفّض <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> مهلة الإبقاء على الاتصال الافتراضية لـ gRPC من <strong>20 ثانية إلى ثانيتين</strong>، مما يساعد Milvus على اكتشاف العقدة التي يتعذر الوصول إليها والتحول إلى نسخة متماثلة سليمة بشكل أسرع عند فقدان العقدة للطاقة أو الاتصال بالشبكة.</li>
<li><strong>جدولة DataNode وبناء الفهارس:</strong> يستخدم <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> متطلبات المعالج والذاكرة المقدرة لجدولة مهام DataNode. كما أنه ينشئ خط أنابيب لتجهيز بيانات الفهرس وبنائها ورفعها، بحيث يمكن لهذه المراحل أن تتداخل.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">قبل الترقية<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>أذونات REST والاستيراد (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> إذا كان عملاؤك يستخدمون مسارات REST القديمة (<code translate="no">/api/v1/*</code>) على منفذ المقاييس، فقم بترحيل تلك الاستدعاءات إلى REST v2 API أو إلى واجهة gRPC. وإذا كنت تستورد نسخًا احتياطية سجلية (binlog) (<code translate="no">backup=true</code>) أو مقاطع L0، فتأكد من أن الدور الذي يشغّل تلك المهام يملك صلاحية <code translate="no">ImportBinlog</code> على مستوى المجموعة.</li>
<li><strong>الاتساق المحدود:</strong> يزيد <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> نافذة التقادم الافتراضية من <strong>5 ثوانٍ إلى 60 ثانية</strong>. راجع هذا الإعداد إذا كان تطبيقك يعتمد على ظهور البيانات المكتوبة حديثًا خلال النافذة الافتراضية السابقة.</li>
<li><strong>استيراد V3:</strong>. يفعّل <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> ميزة استيراد V3 تلقائيًا. وبمجرد تفعيلها، لا يمكن إيقاف تشغيلها. إذا كانت عمليات الاستيراد جزءًا من سير عمل الإنتاج لديك، فقم بتضمين مهمة تمثيلية في التحقق من الترقية.</li>
</ul>
<p>هل تخطط لترقية أو تجربة إحدى هذه الميزات؟ احجز جلسة <a href="https://milvus.io/office-hours">Milvus Office Hours</a> للتحدث حول إعدادك، أو اطرح سؤالًا في مجتمع <a href="https://milvus.io/slack">Slack</a>.</p>
