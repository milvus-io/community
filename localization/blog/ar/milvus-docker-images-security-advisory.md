---
id: milvus-docker-images-security-advisory.md
title: إعلان أمني لست صور Milvus الخاصة بـ Docker الموسومة بوسم latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  نحن نتحقق من تقرير حول ست صور من Docker Hub موسومة بـ latest. تحقق من سجلات
  السحب والصور المخزنة مؤقتًا لديك مقابل الملخصات المبلغ عنها قبل تشغيلها.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 ديسمبر 2026 · تحقيق جارٍ</em></p>
<p>نحن نحقق في بلاغ عن عمليات دفع غير مصرح بها على الأرجح إلى ستة مستودعات <code translate="no">milvusdb</code> على Docker Hub في الفترة من 22 إلى 23 ديسمبر 2026. يتعلق البلاغ بصور Linux AMD64 (<code translate="no">linux/amd64</code>) الموسومة بعلامة <code translate="no">latest</code>. لم نؤكد بشكل مستقل ما احتوته الصور المبلغ عنها أو ما إذا كانت قد كشفت أي بيانات.</p>
<p><strong>إذا قمت بسحب أو عكس أو بناء أو تشغيل أي من الصور أدناه من 22 ديسمبر فصاعدًا، فتحقق من سجلاتك قبل استخدام تلك الصور مرة أخرى.</strong> ويشمل ذلك عمليات النشر التي لم تحدد علامة أو بصمة رقمية (digest) وافترضت استخدام <code translate="no">latest</code>. تحقق أيضًا من مشغّلات CI ومرايا السجلات والنسخ التي أعيدت تسميتها.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">ما هي الصور التي يجب أن أتحقق منها؟<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تشير التواريخ أعلاه إلى عمليات الدفع المبلغ عنها. لم نحدد نافذة تعرض دقيقة. البصمات الرقمية أدناه هي معرفات من البلاغ. أي تطابق يستدعي التحقيق.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (الفهرس)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (الفهرس)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (الفهرس)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (الفهرس)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (الفهرس)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (المانيفست)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>في 31 ديسمبر، تحققنا من أن جميع علامات <code translate="no">latest</code> الست على Docker Hub تشير إلى بصمات رقمية مختلفة عن تلك المبلغ عنها أعلاه. لا يمكن لعملية سحب جديدة أن تخبرك بالصورة التي استخدمتها سابقًا. يمكن للنسخ المخزنة مؤقتًا والصور المبنية منها أن تبقى بعد تغيير العلامة.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">كيف تتحقق دون تشغيل حاوية<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>احتفظ بسجلاتك أولاً.</strong> احتفظ بسجلات السحب ومراجع الصور وسجلات بناء CI وسجلات تدقيق السجل وسجل النشر. تجنب سحب أو تشغيل صورة مشتبه بها للتحقق منها.</p></li>
<li><p><strong>تحقق من النسخ المحلية.</strong> إذا كنت تستخدم Docker، فاسرد الصور الموجودة بالفعل على المضيف. لا يقوم هذا الأمر بسحب الصور أو تشغيلها. لا يمكن لنتيجة فارغة استبعاد الاستخدام السابق.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>قارن نفس نوع البصمة الرقمية.</strong> يشير فهرس متعدد المنصات إلى بيانات منصات منفصلة. قد يختلف معرف صورة Kubernetes أو معرف صورة Docker المحلية عن بصمة الفهرس. إذا كان لديك فقط بصمة منصة، فاستخدم السجل أو سجلات البناء لتحديد الفهرس الأصلي. البصمة المفقودة أو من نوع مختلف تترك النتيجة غير محسومة. انظر <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">كيف تعمل بصمات صور Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">ماذا تفعل إذا وجدت تطابقًا أو لم تستطع استبعاد التعرض<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أوقف استخدام أي نسخة لا يمكنك التحقق منها. بالنسبة لعمليات النشر الجديدة، استخدم بصمة رقمية تم التحقق منها مقابل سجل إصدار موثوق.</p><ul>
<li><strong>تم سحب الصورة أو تخزينها مؤقتًا فقط.</strong> اعزل النسخة المطابقة واحتفظ ببياناتها الوصفية للتحقيق. سحب الصورة وحده لا يثبت أن الحاوية قد شُغِّلت.</li>
<li><strong>استُخدمت في عملية بناء.</strong> حدد الصور المشتقة وأين تم نشرها. أعد بناءها في بيئة نظيفة. إذا نفّذت إحدى خطوات البناء كودًا من الصورة، فطبّق الخطوة التالية على بيئة البناء أيضًا.</li>
<li><strong>تم تشغيل الصورة، أو لا يمكن استبعاد تنفيذها.</strong> أشرك فريق الأمان لديك، واعزل أحمال العمل المتأثرة واحفظ الأدلة. راجع سجلات الوصول، وألغِ أو بدّل بيانات الاعتماد المتاحة لتلك الأحمال، وأعد النشر من صورة موثوقة.</li>
</ul>
<p>هذا التحقيق منفصل عن <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">إشعار أمان PyMilvus Python SDK</a>. لم نثبت وجود أي صلة بين التقريرين.</p>
<h2 id="Contact" class="common-anchor-header">اتصل بنا<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أرسل بريدًا إلكترونيًا إلى <a href="mailto:security@zilliz.com">security@zilliz.com</a> مع اسم الصورة، وقيمة التجزئة (digest)، والمنصة، ووقت السحب أو التشغيل التقريبي بما في ذلك المنطقة الزمنية. يُرجى حذف بيانات الاعتماد والسجلات الخام والمعلومات الحساسة الأخرى. سنحدّث هذه الصفحة كلما تحققنا من مزيد من التفاصيل.</p>
