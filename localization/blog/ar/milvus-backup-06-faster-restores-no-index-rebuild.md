---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: استعادة أسرع، بدون إعادة بناء الفهرس'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  يستعيد Milvus Backup 0.6 فهارسك إلى جانب بياناتك، لذا تكون المجموعات جاهزة
  للتحميل فورًا. تعرّف على ما هو جديد، وكيفية استخدامه، وكيفية الترقية.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>عند استعادة مجموعة Milvus، فإن استرجاع البيانات هو جزء فقط من الانتظار. يجب إعادة بناء الفهارس قبل أن يتمكن أي شخص من البحث، وفي مجموعة كبيرة قد يستغرق ذلك وقتًا طويلاً.</p>
<p><strong>يحفظ Milvus Backup 0.6 فهارسك مع بياناتك.</strong> على Milvus 3.0.1 والإصدارات الأحدث، تعيد الاستعادة كليهما، وتكون المجموعة جاهزة للتحميل. في اختبارنا، كانت عمليات الاستعادة أيضًا أسرع بمقدار 1.6×.</p>
<p>كما أن Milvus Backup 0.6 أصبح أسهل في الإعداد، بفضل ملف إعدادات أوضح وإعدادات مسبقة لمهام النسخ الاحتياطي الشائعة.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">ما الجديد في Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">تعود فهارسك مع بياناتك</h3><p>حتى الآن، كان Milvus Backup يحفظ بياناتك وتعريف كل فهرس. لاستعادة مجموعة، كان على Milvus استيراد البيانات صفًا بصف وإعادة بناء الفهارس. يضيف Milvus Backup 0.6 تنسيق لقطة يتضمن ملفات الفهرس، بحيث لا تتطلب الاستعادة سوى نسخ الملفات مرة أخرى.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>استعادة نسخة binlog مقابل استعادة لقطة</span>
  </span>
</p>
<p>استعدنا نفس المجموعات الثلاث في كلا التنسيقين. كل مجموعة كانت تحتوي على 10 ملايين متجه بأبعاد 768.</p>
<table>
<thead>
<tr><th></th><th>تنسيق Binlog</th><th>تنسيق اللقطة الجديد</th></tr>
</thead>
<tbody>
<tr><td>وقت الاستعادة</td><td>505 ثانية</td><td>324 ثانية</td></tr>
<tr><td>البيانات المستعادة</td><td>92 غيغابايت</td><td>92 غيغابايت</td></tr>
<tr><td>الفهارس المستعادة</td><td>لا شيء. ما زال يتعين إعادة بنائها.</td><td>32 غيغابايت</td></tr>
</tbody>
</table>
<p><em>تم الاختبار باستخدام Milvus Backup 0.6.0 وMilvus 3.0.1.</em></p>
<p>على Milvus 3.0، يستخدم Milvus Backup تنسيق اللقطة افتراضيًا. تستهلك هذه النسخ الاحتياطية مساحة أكبر لأنها تتضمن الفهارس ويجب استعادتها إلى نفس خدمة التخزين. إذا كنت تنتقل إلى مزود سحابي مختلف، أضف <code translate="no">--format binlog</code> عند إنشاء النسخة الاحتياطية.</p>
<p>على Milvus 2.5 و2.6، تبقى النسخ الاحتياطية بتنسيق binlog، لكن عمليات الاستعادة يمكن أن تكون أسرع أيضًا. يجمع Milvus Backup 0.6.1 والإصدارات الأحدث العديد من مهام الاستيراد الصغيرة في مهام أكبر وأقل عددًا.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">الإعداد أصبح أبسط</h3><p><strong>ملف إعدادات أوضح.</strong> أصبحت الإعدادات الآن مجمعة حسب ما تتحكم به: الاتصال بـ Milvus، والتخزين الذي يستخدمه Milvus، والمكان الذي تُحفظ فيه النسخ الاحتياطية. تحولت الرموز الرقمية إلى كلمات، فأصبح <code translate="no">tlsMode: 1</code> الآن <code translate="no">tlsMode: server</code>. إذا لم يتصرف إعداد كما تتوقع، فإن <code translate="no">config show</code> يخبرك بقيمته ومصدرها.</p>
<p><strong>إعدادات مسبقة للمهام الشائعة.</strong> أخبر أمر <code translate="no">create</code> بالغرض من النسخة الاحتياطية، وسيختار الخيارات المناسبة:</p>
<ul>
<li><p><code translate="no">--for clone</code> ينسخ البيانات إلى مجموعة عنقودية أخرى.</p></li>
<li><p><code translate="no">--for archive</code> يحتفظ بنسخة احتياطية طويلة الأمد، بتنسيق binlog لتحقيق أوسع توافق.</p></li>
<li><p><code translate="no">--for secondary</code> يُنشئ مجموعة عنقودية ثانوية للنسخ المتماثل.</p></li>
</ul>
<p><strong>أشرطة التقدم.</strong> بدءًا من Milvus Backup 0.6.1، تعرض الأوامر <code translate="no">create</code> و<code translate="no">restore</code> و<code translate="no">delete</code> و<code translate="no">migrate</code> تقدمها في الطرفية.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">كيفية استخدام Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تعمل هذه الخطوات على عمل نسخة احتياطية لمجموعة باسم <code translate="no">demo_vectors</code> واستعادتها كنسخة مكررة، بحيث لا تتغير النسخة الأصلية. لاستعادة الفهارس، نوصي باستخدام Milvus 3.0.8 أو أحدث.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">الخطوة 1: تثبيت Milvus Backup</h3><p>نزّل أحدث إصدار من <a href="https://github.com/zilliztech/milvus-backup/releases">صفحة الإصدارات</a>، أو استخدم Homebrew على macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">الخطوة 2: إعداد ملف الإعدادات</h3><p>احفظ <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">نموذج الإعدادات</a> باسم <code translate="no">backup-v2.yaml</code>. ثم أدخل عنوان Milvus الخاص بك، والتخزين الذي يستخدمه Milvus، والمكان الذي تريد حفظ النسخ الاحتياطية فيه.</p>
<p>إذا كنت تستخدم Milvus Backup بالفعل، فحوّل ملفك الحالي بدلاً من ذلك، كما هو موضح في قسم الترقية أدناه.</p>
<p>ثم تحقق من أن Milvus Backup يمكنه الاتصال بـ Milvus والتخزين:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">الخطوة 3: عمل نسخة احتياطية للمجموعة</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">الخطوة 4: استعادة نسخة مكررة والتحقق منها</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>يؤدي هذا إلى إنشاء مجموعة باسم <code translate="no">demo_vectors_recover</code>. على Milvus 2.x، أضف <code translate="no">--rebuild_index</code> لإعادة بناء الفهارس كجزء من عملية الاستعادة.</p>
<p>حمّل المجموعة الجديدة، وقارن عدد صفوفها مع النسخة الأصلية، ونفّذ بعض عمليات البحث على كلتيهما. لاحظ الوقت من بدء الاستعادة حتى نتيجة البحث الأولى، لأن هذا هو الوقت الذي ستستغرقه عملية الاسترداد الحقيقية.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">كيفية الترقية إلى Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ترقية Milvus Backup لا تغيّر قاعدة بيانات Milvus الخاصة بك، ويمكنك الاستمرار في استعادة نسخك الاحتياطية السابقة. ثبّت Milvus Backup 0.6 في دليل منفصل، واحتفظ بالإصدار القديم حتى تختبر الإصدار الجديد.</p>
<p>هذه الخطوات مكتوبة لـ Milvus Backup 0.5. إذا كنت تستخدم إصدارًا أقدم، فاتبع نفس الخطوات، وتأكد من قدرتك على استعادة إحدى نسخك الاحتياطية الحالية قبل التبديل.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">الخطوة 1: تحويل ملف الإعدادات الخاص بك</h3><p>يستطيع Milvus Backup 0.6 قراءة ملف الإعدادات الحالي لديك، لكن دعم التنسيق القديم سيُزال في إصدار لاحق. لا تحتاج إلى إعادة كتابة كل إعداد يدويًا. شغّل أمر الترحيل بدلاً من ذلك:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>ينشئ هذا الأمر ملف إعدادات جديدًا وتقرير ترحيل. يسرد التقرير أي تغييرات تتطلب تعديلات يدوية، مثل التغييرات في متغيرات البيئة. لا يقبل التنسيق الجديد بيانات الاعتماد إلا من متغيرات البيئة، مثل <code translate="no">MILVUS_USER</code> و<code translate="no">MILVUS_PASSWORD</code>، لذا انقل الإعدادات الأخرى إلى الملف.</p>
<p>بعد الترحيل، شغّل الأمر التالي لرؤية الإعدادات الفعلية ومن أين يأتي كل قيمة:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>إذا اختلفت قيمة عما تتوقعه، تحقق أولاً مما إذا كان إعداد ذو أولوية أعلى يتجاوزها. تكون الأولوية للإعدادات بالترتيب التالي، من الأعلى إلى الأدنى:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">الخطوة 2: تحديث البرامج النصية الخاصة بك</h3><p>لم يعد Milvus Backup 0.6 يقبل هذه العلامات القديمة:</p>
<table>
<thead>
<tr><th>الأمر</th><th>العلامات المحذوفة</th><th>استخدم بدلاً منها</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>هناك ثلاثة تغييرات لا تسبب خطأ، لذا تحقق منها بنفسك:</p>
<ul>
<li><p>في أمر <code translate="no">restore</code>، يأخذ <code translate="no">--filter</code> اسم المجموعة الجديدة، مثل <code translate="no">demo_vectors_recover</code>، وليس الاسم الأصلي.</p></li>
<li><p>على Milvus 3.0، تستخدم النسخ الاحتياطية الجديدة تنسيق اللقطة. للحفاظ على تنسيق binlog، أضف <code translate="no">--format binlog</code>.</p></li>
<li><p>يتم تخطي المجموعات الخارجية أثناء النسخ الاحتياطي.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">الخطوة 3: اختبر مجموعة واحدة قبل التبديل</h3><p>قم بنسخ واستعادة مجموعة واحدة باستخدام الإصدار الجديد، باتباع الخطوات في القسم السابق. بمجرد أن تبدو النسخة المستعادة صحيحة، انقل مهامك المجدولة إلى Milvus Backup 0.6. لن يتم تحويل نسخك الاحتياطية السابقة إلى تنسيق اللقطة، لذا أنشئ نسخة احتياطية جديدة لعمليات استعادة أسرع.</p>
<p>يغطي <a href="https://milvus.io/docs/milvus_backup_upgrade.md">دليل الترقية</a> المزيد من التفاصيل، ويسرد <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">ملاحظات الإصدار</a> كل تغيير. نحن نعمل بالفعل على جعل استعادة اللقطات أسرع. إذا كان هناك شيء تود رؤيته في المستقبل، <a href="https://github.com/zilliztech/milvus-backup/issues">أخبرنا على GitHub</a>.</p>
