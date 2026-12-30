---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  استشارة أمنية: حادثة سلسلة التوريد في PyMilvus Python SDK (الإصدارات 3.0.6 و
  3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 و3.1.0rc122 احتوت على تعليمات برمجية خبيثة. إذا قمت بتثبيت أيٍّ
  من هذين الإصدارين، قم بالترقية إلى 3.0.7 وأعد بناء أي بيئات متأثرة.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>آخر تحديث: 24 ديسمبر 2026</em></p>
<p>في 22 ديسمبر 2026، استخدم طرف غير مصرح له حساب CI تابعًا لـ PyMilvus لنشر إصدارين من PyMilvus، حزمة تطوير Python الخاصة بـ Milvus، يحتويان على تعليمات برمجية خبيثة. قمنا بإزالة كلا الإصدارين، وتدوير بيانات اعتماد الحساب، وتعزيز ضوابط الإصدار لدينا.</p>
<p><strong>استنادًا إلى تحقيقنا حتى الآن، لم نعثر على أي دليل على أن التعليمات البرمجية الخبيثة نجحت في نقل أي بيانات.</strong></p>
<blockquote>
<p><strong>إذا قمت بتثبيت <code translate="no">pymilvus==3.0.6</code> من PyPI أو <code translate="no">pymilvus==3.1.0rc122</code> من TestPyPI، فقم بالترقية إلى PyMilvus 3.0.7 وأعد بناء أي بيئات متأثرة.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">التأثير<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>متأثر</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI)، كان متاحًا لأقل من 40 دقيقة</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>عمليات التثبيت من المصدر لفرع <code translate="no">master</code> بين 07:06 و07:25 بتوقيت UTC يوم 22 ديسمبر</li>
</ul>
<p><strong>غير متأثر</strong></p>
<ul>
<li>جميع إصدارات PyMilvus الأخرى، بما في ذلك 2.6.x</li>
<li>خادم Milvus، بما في ذلك إصدار الخادم 3.0.6</li>
<li>حزم تطوير Java وGo وNode.js</li>
</ul>
<p>عند استيراد الإصدارات المتأثرة، فإنها تحاول قراءة متغيرات البيئة وبيانات الاعتماد المحلية لخدمات السحابة وأدوات Git وأدوات الذكاء الاصطناعي. في تحليلنا، تسبب خطأ في التعليمات البرمجية الخبيثة في فشلها قبل إرسال البيانات. توصل اختبار الصندوق الرملي المستقل الذي أجرته Upwind إلى نفس الاستنتاج.</p>
<h2 id="Recommended-actions" class="common-anchor-header">الإجراءات الموصى بها<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>إذا لم تقم مطلقًا بتثبيت إصدار متأثر، فلا يلزم اتخاذ أي إجراء. بخلاف ذلك، أكمل الخطوات التالية.</p>
<p><strong>1. تحقق من إصدارك المثبت.</strong> لا تستورد PyMilvus للتحقق، لأن استيراد إصدار متأثر يشغّل التعليمات البرمجية الخبيثة.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>تحقق أيضًا من ملفات القفل وصور الحاويات وخطوط أنابيب البناء. قد تقوم مكتبات مثل <code translate="no">langchain-milvus</code> بتثبيت PyMilvus كاعتماد.</p>
<p><strong>2. قم بالترقية إلى 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. قم بإزالة النسخ المتبقية.</strong> حدّث ملفات القفل، وأعد بناء الصور والبيئات الافتراضية المتأثرة، وامسح مخابئ الحزم والمرايا الداخلية.</p>
<p><strong>4. قم بتدوير بيانات الاعتماد كإجراء احترازي.</strong> إذا تم استيراد إصدار متأثر، أو لم تكن متأكدًا، فقم بتدوير أي بيانات اعتماد كانت قابلة للوصول من تلك البيئة.</p>
<h2 id="Our-response" class="common-anchor-header">استجابتنا<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>استلمنا التقرير في الساعة 07:41 بتوقيت UTC يوم 22 ديسمبر. وبحلول الساعة 08:02 بتوقيت UTC، قمنا بإزالة كلا الإصدارين وتدوير بيانات اعتماد حساب CI.</p>
<p>في وقت الحادث، كان إنشاء إصدار على GitHub يؤدي إلى النشر على PyPI دون خطوة موافقة منفصلة. يتطلب كل إصدار إنتاجي الآن موافقة من مشرف معين، ولا يمكن للمسؤولين تجاوز هذا المطلب. قمنا أيضًا بتقييد من يمكنه إنشاء علامات الإصدار أو تغييرها أو حذفها.</p>
<p>للحصول على جدول زمني مفصل، راجع <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">ملاحظات إصدار PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">التحقق من PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قمنا ببناء PyMilvus 3.0.7 من فرع <code translate="no">3.0</code> غير المتأثر، وتحققنا من ملفي الحزمة مقابل الكود المصدري وأكدنا خلوّهما من التعليمات البرمجية الخبيثة. للتحقق من ملف تم تنزيله، شغّل <code translate="no">python -m pip hash &lt;file&gt;</code> وقارن قيمة SHA-256.</p>
<table>
<thead>
<tr><th>الملف</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">التفاصيل التقنية<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>العنصر</th><th>التفاصيل</th></tr>
</thead>
<tbody>
<tr><td>عنوان الشبكة</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>الملف الخبيث <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>معرّف OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>تنزيلات الإصدار 3.0.6</td><td>2,624، وفقًا لـ <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">بيانات تنزيل PyPI العامة</a>. قد يتضمن هذا العدد عمليات بناء آلية ومرايا وتنزيلات متكررة. وهو لا يمثل عدد المستخدمين المتأثرين.</td></tr>
</tbody>
</table>
<p>يتم سرد تجزئات الحزم المتأثرة في <a href="https://github.com/milvus-io/pymilvus/issues/4037">مشكلة GitHub #4037</a>. إذا أظهرت سجلاتك اتصالاً بعنوان الشبكة أعلاه، فتعامل مع بيانات الاعتماد في تلك البيئة على أنها مخترقة وتواصل معنا.</p>
<h2 id="Contact" class="common-anchor-header">اتصل بنا<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>للأسئلة أو للإبلاغ عن اختراق مشتبه به، أرسل بريدًا إلكترونيًا إلى <a href="mailto:security@zilliz.com">security@zilliz.com</a>. يرجى عدم تضمين بيانات الاعتماد أو غيرها من البيانات الحساسة في رسائل البريد الإلكتروني أو مشكلات GitHub العامة.</p>
<p>نعتذر بصدق عن هذا الحادث وعن العمل الإضافي الذي سببه لمستخدمينا. نشكر Lidor Machluf وفريق أبحاث الأمن في Upwind على تقريرهم وتحليلهم السريعين.</p>
