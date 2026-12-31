---
id: milvus-docker-images-security-advisory.md
title: 'تنبيه أمني: صور Milvus Docker الموسومة بـ latest (22–31 ديسمبر 2026)'
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security Advisory: Milvus Docker Images Tagged latest'
desc: >-
  بعض صور Milvus Docker الموسومة بـ "latest" احتوت على كود لسرقة بيانات الاعتماد
  بين 22 و31 ديسمبر 2026. إذا كنت استخدمت فقط وسوم الإصدارات الرسمية، فلا حاجة
  لاتخاذ أي إجراء.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>آخر تحديث: 31 ديسمبر 2026. ما زال تحقيقنا جارياً.</em></p>
<p>بين 22 و31 ديسمبر 2026، قام طرف غير مصرح له بدفع صور ضارة إلى مستودعات <code translate="no">milvusdb</code> على Docker Hub تحت وسم <code translate="no">latest</code>. تحتوي الصور على كود يسرق بيانات الاعتماد. استعدنا وسوم <code translate="no">latest</code> بحلول الساعة 02:52:45 بالتوقيت العالمي المنسق (UTC) في 31 ديسمبر.</p>
<p><strong>إذا كنت قد استخدمت وسوم الإصدارات الرسمية فقط، مثل <code translate="no">milvusdb/milvus:v3.0.8</code>، فلا حاجة لأي إجراء.</strong> لم نعثر على أي كود ضار في الصور ذات وسوم الإصدارات التي فحصناها.</p>
<blockquote>
<p><strong>إذا قمت بتشغيل صورة <code translate="no">latest</code> متأثرة خلال هذه الفترة، أو لم تتمكن من استبعاد ذلك، فأوقف الحاوية وأعد تدوير كل بيانات اعتماد يمكن أن تكون الصورة قد وصلت إليها.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">التأثير<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>المناطق المتأثرة:</strong> صور <code translate="no">linux/amd64</code> التي تم سحبها بوسم <code translate="no">latest</code>، أو بدون وسم، من <strong>الساعة 09:08 UTC يوم 22 ديسمبر إلى الساعة 02:52:45 UTC يوم 31 ديسمبر 2026</strong>.</p>
<table>
<thead>
<tr><th>الصورة</th><th>الحالة</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>تم تأكيد وجود كود ضار</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>تم تأكيد وجود كود ضار</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>تم تأكيد وجود كود ضار</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>تم تأكيد وجود كود ضار</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>أُبلغنا عنها، ولم يتم تأكيدها بعد. تعامل معها كمتأثرة</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>أُبلغنا عنها، ولم يتم تأكيدها بعد. تعامل معها كمتأثرة</td></tr>
</tbody>
</table>
<p>استعادة الوسوم لا تغيّر الصور الموجودة لديك بالفعل. النسخ المخزنة مؤقتاً، والمرايا الداخلية، والوسوم الخاصة المنشأة من <code translate="no">latest</code>، والصور المبنية فوقها، والحاويات قيد التشغيل قد تظل تحتوي على الكود الضار.</p>
<p><strong>ماذا يفعل الكود:</strong> يبدأ البرنامج الضار مع الحاوية، ويجمع بيانات الاعتماد ويرسلها إلى خادم خارجي. يكرر هذا كل ست ساعات تقريباً. يبحث عن:</p>
<ul>
<li>متغيرات البيئة، بما في ذلك مفاتيح API وكلمات المرور</li>
<li>ملفات تكوين Milvus وملفات <code translate="no">.env</code></li>
<li>ملفات بيانات الاعتماد الخاصة بـ AWS وGoogle Cloud وAzure، وبيانات الاعتماد المؤقتة من خدمة بيانات التعريف في AWS أو Google Cloud</li>
<li>رموز حسابات الخدمة في Kubernetes، وملفات kubeconfig، وأي أسرار (Secrets) يمكن لحساب الخدمة قراءتها</li>
</ul>
<p>في صورة <code translate="no">milvusdb/milvus</code> التي حللناها، لم نعثر على أي كود للتحكم عن بُعد أو للهروب من الحاوية. ومع ذلك، قد تمنح بيانات الاعتماد المسروقة المهاجم إمكانية الوصول إلى أنظمة أخرى.</p>
<h2 id="Recommended-actions" class="common-anchor-header">الإجراءات الموصى بها<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. افحص صورك دون تشغيلها.</strong> يعرض هذا الأمر صور Docker المحلية التي تحتوي على إعدادات البرنامج الضار، بما في ذلك معظم الصور المبنية فوق صورة متأثرة.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>في Kubernetes، اعرض قائمة الصور قيد الاستخدام وقارنها بالتوقيعات الرقمية (digests) الواردة في <a href="#Technical-details">التفاصيل التقنية</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>النتيجة الفارغة تعكس ما هو موجود حالياً فقط. تحقق أيضاً من سجلات السحب، وسجلات CI، ومرايا السجل، وسجل النشر منذ 22 ديسمبر.</p>
<p><strong>2. احتواء الأحمال العاملة المتأثرة.</strong> احتفظ بالتوقيع الرقمي للصورة والسجلات لتحقيقاتك، ثم أوقف الحاويات المتأثرة. إذا قمت بسحب صورة فقط دون تشغيلها، فاحذفها من المضيفات والذاكرة المؤقتة والمرايا.</p><p><strong>٣. قم بتدوير بيانات الاعتماد.</strong> قم بتدوير كل شيء يمكن للحاوية الوصول إليه، بما في ذلك مفاتيح API وكلمات مرور قاعدة البيانات وتخزين الكائنات وبيانات اعتماد السحابة ورموز حسابات خدمة Kubernetes. <strong>إذا قمت بتشغيل <code translate="no">milvus-operator:latest</code>، فتعامل مع كل Secret يمكن لحساب الخدمة الخاص به قراءته على أنه مكشوف، وقد يشمل ذلك المجموعة بأكملها.</strong></p>
<p><strong>٤. أعد النشر من وسم إصدار.</strong> أعد بناء أي صورة استخدمت صورة متأثرة كقاعدة لها. اربط الصور بوسم إصدار أو بصمة تحقق مؤكدة وتجنب <code translate="no">latest</code>.</p>
<p><strong>٥. راجع سجلاتك اعتبارًا من 22 ديسمبر فصاعدًا.</strong> ابحث عن اتصالات بعنوان الشبكة أدناه، واستخدام غير متوقع لبيانات اعتماد السحابة، وطلبات تسرد Kubernetes Secrets.</p>
<h2 id="Our-response" class="common-anchor-header">استجابتنا<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>استلمنا التقرير في الساعة 01:09 بالتوقيت العالمي (UTC) يوم 31 ديسمبر واستعدنا جميع وسوم <code translate="no">latest</code> الستة بحلول الساعة 02:52:45 بالتوقيت العالمي في اليوم نفسه. ثم راجعنا الصور ذات وسوم الإصدارات وتتبعنا الوقت الذي تم فيه تحميل الملفات الضارة.</p>
<table>
<thead>
<tr><th>الوقت (UTC)</th><th>الحدث</th></tr>
</thead>
<tbody>
<tr><td>22 ديسمبر، 09:08</td><td>تم تحميل أول ملف ضار لـ <code translate="no">milvus</code></td></tr>
<tr><td>22 ديسمبر، 09:53–09:55</td><td>تم تحميل ملفات ضارة لكل من <code translate="no">milvus</code> (الإصدار الثاني)، <code translate="no">milvus-operator</code>، <code translate="no">milvus-backup</code> و <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 ديسمبر، 10:50</td><td>تم تحميل إصدار ضار ثانٍ لـ <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 ديسمبر، 02:52</td><td>تمت استعادة جميع وسوم <code translate="no">latest</code> الستة</td></tr>
</tbody>
</table>
<p>ما زلنا نحقق في كيفية تمكن الطرف غير المصرح له من الوصول. بدأ <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">حادث PyMilvus</a> أيضًا في 22 ديسمبر. لم نثبت ما إذا كان الحادثان مرتبطين.</p>
<h2 id="Technical-details" class="common-anchor-header">التفاصيل التقنية<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>المؤشر</th><th>القيمة</th></tr>
</thead>
<tbody>
<tr><td>الملف الضار</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>متغير البيئة</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>عنوان الشبكة</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>قيمة SHA-256 للملف في صورة <code translate="no">milvusdb/milvus</code> التي حللناها هي <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. قد تختلف قيمة التجزئة في الصور الأخرى.</p>
<p><strong>بصمات الصور.</strong> قد تعرض أدواتك إما بصمة الفهرس أو بصمة <code translate="no">linux/amd64</code>. لا تسحب هذه الصور للتحقق منها.</p><ul>
<li><code translate="no">milvusdb/milvus</code>، النسخة الأولى<br>
المؤشر: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>، النسخة الثانية<br>
المؤشر: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
المؤشر: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>، النسخة الأولى<br>
المؤشر: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>، النسخة الثانية<br>
المؤشر: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
المؤشر (كما تم الإبلاغ): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (كما تم الإبلاغ)<br>
المؤشر: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (كما تم الإبلاغ)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>قد لا تكون هذه القائمة مكتملة. عدم وجود تجزئة (digest) ضمن القائمة لا يثبت أن الصورة آمنة إذا كانت مأخوذة من <code translate="no">latest</code> خلال الفترة المتأثرة.</p>
<h2 id="Contact" class="common-anchor-header">اتصل بنا<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>للإبلاغ عن تطابق أو اختراق مشتبه به، أرسل بريدًا إلكترونيًا إلى <a href="mailto:security@zilliz.com">security@zilliz.com</a> مع اسم الصورة والتجزئة (digest) والوقت التقريبي للاستخدام. يرجى عدم تضمين بيانات الاعتماد أو أي بيانات حساسة أخرى في رسائل البريد الإلكتروني أو في القضايا العامة على GitHub.</p>
<p>نعتذر بصدق عن هذا الحادث وعن العمل الإضافي الذي تسبّب به لمستخدمينا. سنقوم بتحديث هذه الصفحة كلما توفرت لدينا معلومات إضافية.</p>
