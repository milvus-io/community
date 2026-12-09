---
id: agent-memory-dreaming-retrieval.md
title: 'ذاكرة الوكيل بعد مقالة "الحلم" من أنثروبيك: ما الذي يتغير في الاسترجاع'
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  مقالة أنثروبيك حول ذاكرة الوكلاء تقسم الذاكرة إلى أربع طبقات وتُظهر أن
  الويكيات المنسقة مع البحث تتفوق على البحث وحده. ما يعنيه ذلك لمكدسات
  الاسترجاع.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>ذاكرة الوكيل</strong> هي ما يتعلمه الوكيل من عمله الخاص ويحتفظ به عبر الجلسات. مقالة Anthropic الصادرة في 6 نوفمبر 2026 تقسمها إلى أربع طبقات (نسخ المحادثات، الملاحظات، التمثيلات، السياق المحقون) بالإضافة إلى مسار "حلم" غير متصل بالإنترنت ينظّمها. نتيجتها الرئيسية لمطوّري الاسترجاع: الذاكرة المنظّمة المدمجة مع البحث حققت درجة أعلى من البحث وحده.</p>
<p><em>آخر تحديث: نوفمبر 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">الخلاصات الرئيسية<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>مقالة Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">مكونات ذاكرة الوكيل</a>" (6 نوفمبر 2026) تُعرّف تسلسلًا هرميًا لذاكرة من أربع طبقات وتستبعد تحديثات الأوزان والتعلم داخل السياق والضغط من "ذاكرة الوكيل".</li>
<li>على مجموعة مستندات تضم نحو 350,000 ملف، حققت الويكي المُحلّمة مع البحث 61% من المعايير المقيّمة، مقارنة بـ53% للبحث وحده، واستخدمت حوالي 20,000 رمزًا أقل لكل سؤال (Anthropic، 6 نوفمبر 2026).</li>
<li>البحث لم يختفِ. أفضل إعداد في المقالة أبقى طبقة بحث تحت الطبقات المنظّمة.</li>
<li>الحلم هو واجهة برمجة تطبيقات حقيقية: وظيفة غير متزامنة تعمل على مخزن ذاكرة واحد ومن 1 إلى 100 جلسة سابقة، في معاينة بحثية على Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">وثائق Anthropic</a>، تم الوصول إليها في 19 نوفمبر 2026).</li>
<li>إذا بنيت نظامك الخاص، يمكن أن يكون Milvus المخزن الوحيد: مجموعة أحداث للإلحاق فقط تبحث فيها عن التفاصيل باستخدام grep، ومجموعة ويكيبيديا تبحث فيها عن التوجيه، ووظيفة Spark تعيد بناء الويكي دون اتصال. التصميم بالأسفل.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">ما الذي نشرته Anthropic فعليًا؟<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>نشرت Anthropic مقالة هندسية، لا نموذجًا جديدًا. كتبها Lance Martin بتاريخ 6 نوفمبر 2026، وتشرح كيفية تكامل ميزات ذاكرة Claude معًا وتعرض تجارب على عدة معايير. أُعلنت ميزة الحلم نفسها في وقت سابق، في حدث Code with Claude في مايو 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE، 6 مايو 2026</a>)؛ وكانت مقالة نوفمبر هي التي كشفت التصميم والأرقام للعموم.</p>
<p>تعريفها ضيق عن قصد: لا يشمل الضبط الدقيق، ولا التعلم داخل السياق، ولا الضغط (ملخصات تحل محل الجولات الأقدم في نافذة سياق جديدة).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>هرم من أربع طبقات: نسخ المحادثات في القاعدة، ثم ملاحظات الذاكرة، وتمثيلات الذاكرة مثل الويكي، والسياق المحقون في الأعلى، مع عملية حلم تقرأ نسخ المحادثات وتعيد كتابة الطبقات العليا</span>
  </span>

<em>الشكل 1. التسلسل الهرمي للذاكرة الموصوف في مقالة Anthropic. أعماق الطبقات توضيحية.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">ما هي الطبقات الأربع لذاكرة الوكيل؟<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الطبقات الأربع تبدأ من الخام والكبير إلى المنظّم والصغير. من الأسفل:</p>
<ol>
<li><strong>نسخ المحادثات.</strong> سجل أحداث قابل للبحث يوضح ما قام به الوكيل.</li>
<li><strong>ملاحظات الذاكرة.</strong> ملاحظات بارزة يكتبها الوكيل أثناء الجلسة، عادةً كملفات في مجلد أو مخزن ذاكرة.</li>
<li><strong>تمثيلات الذاكرة.</strong> نماذج منظمة مبنية من الملاحظات، مثل ويكيبيديا من الصفحات المرتبطة.</li>
<li><strong>السياق المحقون.</strong> طبقة صغيرة تُحمَّل في كل جلسة جديدة حتى لا يضطر الوكيل للبحث عنها. تشير المقالة إلى أن الذاكرة التلقائية في Claude Code تحمّل أول 200 سطر أو 25 كيلوبايت فقط من <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>الحلم</strong> هو العملية التي تربط الطبقات. بين الجلسات، يعيد Claude قراءة نسخ المحادثات والملاحظات الموجودة، ويصحح الملاحظات التي اتضح أنها خاطئة، ويبني التمثيلات، ويرفع ما يهم إلى السياق المحقون. تنسب المقالة الفكرة إلى أبحاث الحوسبة أثناء النوم من Letta وجامعة كاليفورنيا في بيركلي (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">هل تتفوق الذاكرة المنظمة على البحث؟<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في مهام المقالة نفسها، تفوّقت الذاكرة المنظمة مع البحث على البحث وحده، وكذلك فعلت الذاكرة المنظمة وحدها في بعض الأحيان. الأرقام أدناه من Anthropic، من مقالة 6 نوفمبر؛ لا تنشر المقالة فترات الثقة، وبعض المقارنات مبنية على عدد صغير من التشغيلات.</p>
<table>
<thead>
<tr><th>المهمة (Anthropic، 6 نوفمبر 2026)</th><th>البحث وحده</th><th>الذاكرة المنظمة</th><th>المنظمة + البحث</th></tr>
</thead>
<tbody>
<tr><td>مستندات Stainless، ~350K ملفًا (~420M رمزًا)، 25 سؤالًا</td><td>53%</td><td>48% (ويكي بعد 128 جلسة حلم؛ 13% في البداية)</td><td><strong>61%</strong>، ~20K رمزًا أقل لكل سؤال</td></tr>
<tr><td>مهمة الاندماج في Harvey LAB، أسئلة متعددة المستندات</td><td>73%</td><td><strong>87%</strong> (ويكي)</td><td>غير مذكور</td></tr>
<tr><td>مهمة قاعدة بيانات CL-Bench، متوسط مكافأة Opus 5.5</td><td>0.655 (بدون ذاكرة)</td><td><strong>0.838</strong> (مع الذاكرة)</td><td>غير متاح</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>مخطط أشرطة أفقي مرسوم بمقياس حقيقي: في مستندات Stainless، الويكي قبل الحلم 13%، الويكي بعد 128 حلمًا 48%، البحث وحده 53%، الويكي مع البحث 61%؛ في Harvey LAB، البحث وحده 73%، الويكي 87%</span>
  </span>

<em>الشكل 2. الدرجات المبلغ عنها من مقالة Anthropic، مرسومة بمقياس حقيقي.</em></p>
<p>تحفظان من المقالة نفسها: في مهمة Harvey أخرى، نمت الويكي إلى 1.77 ضعف حجم مجموعة المصدر (203 كيلوبايت مقابل 115 كيلوبايت)، وأن تسجيل الإخفاقات فقط قلّص مكسب Opus 5 في CL-Bench بمقدار 0.234. ما يختار الوكيل كتابته أمر مهم.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">هل ذاكرة الوكيل هي نفسها RAG؟<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>لا، لكنهما تشتركان في خطوة الاسترجاع. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> تسترجع من مجموعة كتبها شخص آخر؛ بينما تسترجع ذاكرة الوكيل مما كتبه الوكيل عن عمله الخاص، وتضيف مسار كتابة وخطوة تنظيم.</p>
<p>المقالة تُبقي البحث في الصورة (نسخ محادثات قابلة للبحث، والبحث في أفضل نتيجة على Stainless) لكنها <strong>لا</strong> تشرح كيف يعمل هذا البحث. تذكر البحث في الملفات والنصوص ونسخ المحادثات، ولا تذكر أبدًا التضمينات أو البحث المتجهي. مخازن الذاكرة المُدارة من Anthropic تُركّب داخل بيئة الوكيل المعزولة كدليل تحت <code translate="no">/mnt/memory/</code> وتُقرأ بأدوات الملفات القياسية للوكيل (<a href="https://platform.claude.com/docs/en/managed-agents/memory">وثائق الذاكرة</a>، تم الوصول إليها في 19 نوفمبر 2026). لذا تعامل مع أي ادعاء بأن "Anthropic تستخدم البحث المتجهي للذاكرة" على أنه غير مدعوم.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">كيف تبني ذاكرة وكيل على Milvus؟<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>مخازن الذاكرة المُدارة من Anthropic هي ملفات داخل بيئة معزولة. الذاكرة المبنية ذاتيًا لا تحتاج إلى ملفات إطلاقًا: يمكن أن يكون Milvus المخزن الوحيد، للتاريخ الخام وللويكي المنظمة. يستخدم التصميم أدناه مجموعتين وطريقتين للبحث فيهما: <strong>ابحث في الويكي عن التوجيه، وابحث في سجل الأحداث عن التفاصيل.</strong> إنه تصميم مرجعي، وليس نظامًا خاضعًا للمعايير؛ العتبات التي تُسمى نقاط بداية تحتاج إلى ضبط على بياناتك الخاصة.</p>
<h3 id="Architecture" class="common-anchor-header">البنية</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>البنية: جلسة وكيل تبحث في مجموعة memory_wiki (اسم مستعار يشير إلى النسخة الحية) عن التوجيه، وتبحث في مجموعة memory_events عن التفاصيل الدقيقة، وتُلحق الجولات واستدعاءات الأدوات والملاحظات إلى memory_events؛ وظيفة حلم Spark غير المتصلة تقرأ لقطة من memory_events، وتستورد نسخة ويكيبيديا جديدة بكميات كبيرة، وتُبدّل الاسم المستعار.</span>
  </span>

<em>الشكل 3. مجموعتان، طريقتان للبحث، وظيفة واحدة غير متصلة. مفاهيمي.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> هي القاعدة الخام: كل جولة، واستدعاء أداة، وملاحظة، باستخدام الإلحاق فقط. إنها مصدر الحقيقة.</li>
<li><strong><code translate="no">memory_wiki</code></strong> هو ما ينتجه الحلم: صفحة واحدة لكل موضوع بالإضافة إلى بعض الحقائق المحقونة. تقرأه الجلسات عبر <a href="https://milvus.io/docs/manage-aliases.md">اسم مستعار</a> يشير إلى النسخة الحالية.</li>
<li><strong>في وضع الاتصال</strong>، تُلحق الجلسة أحداثًا إلى <code translate="no">memory_events</code>، وتبحث في الويكي للعثور على الموضوع الصحيح، وتبحث في الأحداث عن التفاصيل الدقيقة.</li>
<li><strong>في وضع عدم الاتصال</strong>، تقرأ وظيفة الحلم لقطة من <code translate="no">memory_events</code>، وتبني نسخة ويكيبيديا جديدة كمجموعة جديدة، وتُبدّل الاسم المستعار. لا تنتظرها الجلسات أبدًا.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">المخطط: مجموعتان</h3><p><code translate="no">memory_events</code>، يُكتب عبر الإنترنت، ولا يُعدَّل أبدًا:</p><table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR، المفتاح الأساسي</td><td>فريد لكل حدث</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR، <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a></td><td>مستأجر واحد لكل وكيل أو مستخدم؛ كل طلب يُصفّى عليه</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>الجلسة التي ينتمي إليها الحدث</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>مللي ثانية منذ العصر؛ نوافذ زمنية وترتيب</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code> أو <code translate="no">tool_call</code> أو <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR، المحلل والمطابقة مفعلان</td><td>المحتوى؛ إدخال إلى BM25، مطابقة الكلمات المفتاحية (<code translate="no">TEXT_MATCH</code> يتطلب كلاً من <code translate="no">enable_analyzer</code> و<code translate="no">enable_match</code>) ومطابقة النص الفرعي</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>تمثيل <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>مولّد بواسطة <a href="https://milvus.io/docs/full-text-search.md">دالة BM25</a> في Milvus من <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>اسم الأداة، رمز الخروج، مسارات الملفات، رموز الأخطاء</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>، مكتوب بواسطة تشغيل حلم واحد، للقراءة فقط بعد ذلك:</p>
<table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR، المفتاح الأساسي</td><td>ثابت لكل موضوع، لذا تحتفظ الصفحة بمعرّفها عبر الإصدارات</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR، مفتاح التقسيم</td><td>نفس حدود المستأجر مثل الأحداث</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (صفحة موضوع) أو <code translate="no">injected</code> (حقيقة قصيرة تُحمَّل عند بدء الجلسة)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>الصفحة؛ <code translate="no">text</code> يحتوي على المحلل مفعّلاً</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>متجهات</td><td>تمثيل وBM25 للصفحة، للبحث الهجين</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY من VARCHAR</td><td>الأحداث التي تستند إليها الصفحة: المسار من الملخص رجوعًا إلى الدليل</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>كمية الأدلة، من كم جلسة، ومدى حداثتها</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>أي تشغيل أنتج هذه النسخة</td></tr>
</tbody>
</table>
<p>الفهارس: فهرس متجه على <code translate="no">dense</code> وفهرس مقلوب متناثر على <code translate="no">sparse</code> في كلتا المجموعتين؛ وعلى <code translate="no">memory_events</code>، فهرس <a href="https://milvus.io/docs/ngram.md">NGRAM</a> على <code translate="no">text</code> لمطابقات النص الفرعية، وفهارس قياسية على <code translate="no">kind</code> و<code translate="no">created_at</code>.</p>
<p>لماذا مجموعتان بدلاً من واحدة مع حقل طبقة:</p>
<ul>
<li><strong>دورات حياة مختلفة.</strong> تصل الأحداث واحدًا تلو الآخر طوال اليوم. تُعاد حسابات الويكي بكميات كبيرة. إبقاؤها منفصلة يعني أن إعادة كتابة الحلم لا تتنافس أبدًا مع الكتابات المباشرة.</li>
<li><strong>نشر ذري وتراجع.</strong> كل تشغيل يكتب مجموعة ويكيبيديا جديدة كاملة؛ ينتقل الاسم المستعار فقط بعد نجاح الفحوصات، وتبقى النسخة السابقة للتراجع.</li>
<li><strong>السجل الخام يبقى غير قابل للتغيير.</strong> لا شيء في <code translate="no">memory_events</code> يحتاج إلى وسم أو إعادة كتابة بعد الحلم. الأحداث التي استوعبتها صفحة تُسجَّل مرة واحدة في <code translate="no">source_event_ids</code>.</li>
<li><strong>يتوافق مع كيفية كتابة محركات الدفعات إلى Milvus.</strong> استيراد مجموعة جديدة بكميات كبيرة هو الناتج الطبيعي لوظيفة Spark، وأرخص بكثير من التحديثات صفًا بصف.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">مسار الكتابة</h3><p>فقط <code translate="no">memory_events</code> يُكتب عبر الإنترنت. كل دورة واستدعاء أداة يصبحان صفًا واحدًا (يُقسَّم مخرجات الأداة الطويلة إلى أجزاء)، والملاحظة هي صف مع <code translate="no">kind = note</code>. تطبيقك يحسب <code translate="no">dense</code> في وقت الكتابة؛ يحسب Milvus متجه BM25 ويحافظ على فهرس NGRAM، لذا يصبح رمز خطأ جديد أو مسار ملف قابلًا للبحث باستخدام grep فور وصول الصف. لا تُزال ازدواجية الملاحظات في وقت الكتابة؛ هذا هو عمل وظيفة الحلم، مما يُبقي المسار الساخن إدراجًا بسيطًا.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">البحث: الويكي للتوجيه، وgrep للتفاصيل</h3><p>المجموعتان تجيبان عن أسئلة مختلفة، ويستخدم الوكيل كلتيهما.</p>
<p><strong>ابحث في الويكي للتوجيه.</strong> «ماذا نعرف عن الإصدارات؟» أو «ما علاقة هذا الفشل؟» سؤال دلالي. بحث هجين على <code translate="no">memory_wiki</code> (<code translate="no">dense</code> زائد BM25، مدمج مع <a href="https://milvus.io/docs/rrf-ranker.md">مُرتب RRF</a>) يعيد صفحات الموضوع الصحيحة، وأقرب الصفحات الأخرى تُظهر ما هو ذو صلة. كل نتيجة تحمل <code translate="no">source_event_ids</code>: أين يعيش الدليل.</p>
<p><strong>ابحث في الأحداث باستخدام grep للتفاصيل.</strong> «ماذا طبع الموقّع بالضبط؟» أو «أي أمر أصلحه؟» يتطلب النص الأصلي، وليس ملخصًا. على <code translate="no">memory_events</code> هذه تصفية، وليست تشابهًا:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">مطابقة الكلمات المفتاحية</a> (<code translate="no">TEXT_MATCH</code>) لرموز كاملة مثل <code translate="no">E1042</code>؛</li>
<li>أنماط <code translate="no">LIKE</code>، مع تسريع بواسطة فهرس NGRAM، لأجزاء مثل جزء من مسار أو اسم دالة؛</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">مرشحات JSON</a> على <code translate="no">meta</code>، على سبيل المثال استدعاءات الأدوات الفاشلة فقط؛</li>
<li>نطاقات زمنية و<code translate="no">session_id</code>، تُرجع بترتيب زمني.</li>
</ul>
<p><strong>ادمجها.</strong> الاستدعاء النموذجي يبحث في الويكي أولاً، ثم يبحث بـgrep فقط داخل الأحداث التي تستشهد بها تلك الصفحة، أو الجلسات المحيطة بها. الويكي تخبر الوكيل أين ينظر؛ يقرأ grep ما حدث بالفعل. إذا لم يكن للويكي شيء بعد (موضوع أحدث من آخر حلم)، يبحث الوكيل بـgrep والبحث الهجين مباشرةً في الأحداث الأخيرة. الحقائق المُحقَنة لا تُبحث إطلاقًا؛ تُحمَّل في بداية الجلسة بمرشح بسيط على <code translate="no">kind == "injected"</code>.</p>
<p>هذا يعكس أفضل إعداد في المقال: ذاكرة منسقة في الأعلى، مع بحث فوق المادة الخام تحتها. يمكن أن يكون الملخص قديمًا أو خاطئًا؛ الأحداث هي ما حدث. لم نَقِس بعد مقدار مساهمة كل جزء في سجلات الوكلاء الحقيقية، لذا تعامل مع الانقسام كنقطة بداية لاختباره على حمل عملك الخاص.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">تشغيل الحلم دون اتصال باستخدام Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>تشغيل حلم واحد كوظيفة Spark: قراءة لقطة من الأحداث والويكي الحالية، التجميع العنقودي لكل وكيل، تحليل المواضيع، كتابة الصفحات باستخدام LLM، التحقق من كل ادعاء مقابل الأحداث المستشهد بها، ثم استيراد مجموعة ويكيبيديا جديدة بكميات كبيرة وتبديل الاسم المستعار</span>
  </span>

<em>الشكل 4. تشغيل الحلم الواحد كوظيفة Spark. مفاهيمي.</em></p>
<p>الحلم هو وظيفة دفعات على جدول كبير، وهذا ما صُنع Spark من أجله. يقرأ <a href="https://milvus.io/docs/integrate_with_spark.md">موصل Spark لـ Milvus</a> مجموعةً في DataFrame ويكتب DataFrames مرة أخرى عبر الاستيراد بالكميات، بما في ذلك إلى Zilliz Cloud، مع توثيق إعداد Databricks. تشغيل واحد:</p>
<ol>
<li><strong>قراءة.</strong> حمّل لقطة من <code translate="no">memory_events</code> منذ آخر تشغيل، بالإضافة إلى نسخة الويكي الحالية، إلى DataFrames. تعمل الوظيفة على نسخة ثابتة، لذا تستمر الجلسات الحية في الكتابة.</li>
<li><strong>تجميع عنقودي.</strong> لكل وكيل، اجمع متجهات الأحداث عنقوديًا باستخدام Spark MLlib (على سبيل المثال k-means). الأحداث القريبة من صفحة ويكيبيديا الحالية تنضم إلى موضوع تلك الصفحة بدلاً من بدء موضوع جديد، لذا تبقى معرفات الصفحات ثابتة.</li>
<li><strong>تحليل.</strong> قيّم كل موضوع حسب الحجم والحداثة وعدد الجلسات المعنية. ابحث عن ملاحظات شبه مكررة، وأزواج متقاربة لكنها تتعارض، مثل إصلاحين مختلفين لنفس الخطأ؛ الترتيب الزمني والدليل يحددان أيهما حالي.</li>
<li><strong>كتابة الصفحات.</strong> لكل موضوع تغيّر، استدعِ LLM من المنفذين لكتابة أو تحديث صفحة واحدة: ما هو صحيح الآن، وكيف تفعله، والإخفاقات المعروفة. كل ادعاء يستشهد بمعرفات الأحداث التي جاء منها.</li>
<li><strong>تحقق.</strong> تحقق من كل ادعاء مقابل الأحداث التي يستشهد بها، نفس عملية grep التي قد يشغلها وكيل. تُسقط الادعاءات التي لا دليل عليها. هذه هي خطوة «تصحيح الملاحظات مقابل السجلات» التي يصفها المقال.</li>
<li><strong>نشر.</strong> قم بتضمين الصفحات، وانقل الصفحات غير المتغيرة إلى الأمام، واكتب النتيجة كمجموعة جديدة <code translate="no">memory_wiki_&lt;run&gt;</code> عبر الاستيراد بالكميات، وتحقق من عدد الصفوف وبعض الاستعلامات المعروفة، ثم بدّل الاسم المستعار. احتفظ بالنسخة السابقة للتراجع. الحقائق الأكثر استخدامًا عبر الجلسات تصبح صفوف <code translate="no">injected</code>، ضمن ميزانية ثابتة (المكافئ في Claude Code هو أول 200 سطر أو 25 كيلوبايت من <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>جدولها ليلاً، أو بعد عدد محدد من الجلسات الجديدة لكل وكيل. كل تشغيل يعيد حساب الوكلاء الذين لديهم أحداث جديدة فقط؛ كل شيء آخر يُنسخ إلى الأمام. أي محرك يمكنه قراءة لقطة مجموعة واستيراد مجموعة جديدة بكميات كبيرة يناسب نفس النمط؛ نستخدم Spark هنا لأن موصله إلى Milvus عام وموثق.</p>
<p>راقب حجم ما تولّده. في إحدى مهام Harvey في مقال Anthropic، نما الويكي إلى 1.77 ضعف حجم نصه المصدر، لذا حدد أقصى طول للصفحة وتتبع نسبة الويكي إلى الأحداث لكل وكيل.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">هل ينبغي استخدام الحلم المُدار من Anthropic أم بناء نظامك الخاص؟<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>استخدم الحلم المُدار إذا كنت تدير بالفعل وكلاء Claude المُدارين وتريد تنظيمًا دون امتلاك خط أنابيب. ابنِ نظامك الخاص إذا كنت تحتاج إلى نموذج مختلف، أو بحثك الخاص، أو تحكمًا في معالجة البيانات. الحقائق التي تحسم القرار، من <a href="https://platform.claude.com/docs/en/managed-agents/dreams">وثائق dreams</a> في Anthropic حتى 19 نوفمبر 2026:</p>
<table>
<thead>
<tr><th>السؤال</th><th>الحلم المُدار (Anthropic)</th><th>مبني ذاتيًا (مثل Milvus + وظيفة حلم Spark)</th></tr>
</thead>
<tbody>
<tr><td>الحالة</td><td>معاينة بحثية؛ الوصول بطلب</td><td>أي شيء تشحنه</td></tr>
<tr><td>المدخلات</td><td>متجر ذاكرة واحد بالإضافة إلى 1 إلى 100 جلسة</td><td>أي شيء تسجله</td></tr>
<tr><td>المخرجات</td><td>متجر ذاكرة جديد؛ لا يُعدّل المدخل أبدًا</td><td>خيارك؛ احتفظ بالإصدارات القديمة للتراجع</td></tr>
<tr><td>وقت التشغيل</td><td>من دقائق إلى بضع ساعات، غير متزامن</td><td>يعتمد على وظيفتك</td></tr>
<tr><td>التكلفة</td><td>أسعار الرموز القياسية للنموذج المختار</td><td>رموز النموذج بالإضافة إلى تخزين الفهرس والحوسبة</td></tr>
<tr><td>معالجة البيانات</td><td>غير مؤهل لـ ZDR باستثناء الوكلاء المُدارين ذاتي الاستضافة؛ غير مؤهل لـ HIPAA</td><td>بنيتك التحتية، وسياستك</td></tr>
<tr><td>البحث في الذاكرة</td><td>أدوات ملفات في بيئة الاختبار؛ لا يوجد فهرس متجه موثق</td><td>بحث هجين على الويكي، وgrep (كلمات مفتاحية، نص فرعي، مرشحات JSON) على الأحداث</td></tr>
</tbody>
</table>
<p>توثق الوثائق أيضًا وصفة cookbook لتشغيل حلمك الخاص. يمكن الجمع بين الاثنين: حلم مُدار أو ذاتي التشغيل ينظم الذاكرة، وMilvus يُبقي كل طبقة قابلة للبحث.</p>
<h2 id="Try-it" class="common-anchor-header">جرّبها<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>نمذج التصميم الكامل على <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> في Docker، أو على <a href="https://cloud.zilliz.com/signup">مجموعة Zilliz Cloud مجانية</a> (Zilliz Cloud هي Milvus مُدارة). Milvus Lite محدود جدًا هنا: يعتمد التصميم على فهرس NGRAM وعلى استيراد Spark بالكميات، وهو ما يتطلب نشرًا على خادم. بالنسبة لقاعدة البيانات، انظر <a href="https://github.com/milvus-io/milvus">Milvus على GitHub</a>؛ وبالنسبة للوظيفة دون اتصال، راجع <a href="https://milvus.io/docs/integrate_with_spark.md">دليل موصل Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">الأسئلة الشائعة<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">ما هي ذاكرة الوكيل؟</h3><p>ذاكرة الوكيل هي المعرفة التي يكتسبها وكيل الذكاء الاصطناعي من عمله الخاص ويحتفظ بها عبر الجلسات. ينظم مقال Anthropic بتاريخ 6 نوفمبر 2026 هذه الذاكرة في أربع طبقات: سجلات محادثات قابلة للبحث، وملاحظات ذاكرة يكتبها الوكيل، وتمثيلات منظمة مثل الويكي، وسياق مُحقن صغير يُحمَّل في بداية كل جلسة. يستبعد المقال الضبط الدقيق، والتعلم في السياق، والضغط.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">ما هو حلم Claude؟</h3><p>الحلم هو عملية غير متصلة بالإنترنت يقوم فيها Claude بمراجعة نصوص الجلسات السابقة ومخزن ذاكرة موجود، ثم ينتج مخزنًا مُعاد تنظيمه: يتم دمج التكرارات، واستبدال الإدخالات القديمة أو المتناقضة، وإضافة رؤى جديدة. في Claude API، هي مهمة غير متزامنة عبر مخزن ذاكرة واحد ومن 1 إلى 100 جلسة، وهي في معاينة بحثية اعتبارًا من نوفمبر 2026. لا يتم تعديل مخزن الإدخال أبدًا.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">هل تحل ذاكرة الوكيل محل RAG أو البحث المتجهي؟</h3><p>ليس وفقًا لنتائج Anthropic نفسها. على مجموعة مستندات تضم حوالي 350,000 ملف، حقق wiki الذي خضع للحلم مع البحث 61% من معايير التقييم مقابل 53% للبحث وحده، وبلغ wiki وحده 48%. تقلل الذاكرة المنسقة من مقدار البحث الذي يتعين على الوكيل القيام به، لكن أفضل نتيجة احتفظت بطبقة بحث فوق المادة الخام.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">كيف أبني ذاكرة وكيل على Milvus؟</h3><p>استخدم مجموعتين. مجموعة <code translate="no">memory_events</code> التي تُكتب فقط تحتوي على كل دورة، واستدعاء أداة، وملاحظة؛ يبحث الوكلاء فيها عن التفاصيل الدقيقة عبر مطابقة الكلمات الرئيسية، ومطابقة السلاسل الفرعية، وعوامل تصفية JSON. مجموعة <code translate="no">memory_wiki</code> تحتوي على صفحة واحدة لكل موضوع؛ يبحث فيها الوكلاء باستخدام البحث الهجين بالمتجهات الكثيفة وBM25 للعثور على الاتجاه والموضوعات ذات الصلة. تقوم مهمة Spark دون اتصال بتجميع الأحداث، وتكتب صفحات wiki وتتحقق منها، وتستوردها بكميات كبيرة كإصدار جديد من المجموعة، ثم تُبدّل اسمًا مستعارًا، بحيث لا يتم حظر الجلسات أبدًا ويمكن التراجع عن كل إصدار.</p>
