---
id: agent-memory-dreaming-retrieval.md
title: 'ذاكرة الوكيل بعد مقال "الحلم" لشركة أنثروبيك: ما الذي يتغير للاسترجاع'
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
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
  مقال أنثروبيك عن ذاكرة الوكلاء يقسّم الذاكرة إلى أربع طبقات ويُظهر أن الويكيات
  المنسّقة مع البحث تتفوق على البحث وحده. وما يعنيه ذلك لحُزَم الاسترجاع.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>ذاكرة الوكيل</strong> هي ما يتعلمه الوكيل من عمله الخاص ويحتفظ به عبر الجلسات. مقال Anthropic الصادر في 6 نوفمبر 2026 يقسمها إلى أربع طبقات (النسخ الحرفية، والملاحظات، والتمثيلات، والسياق المحقون) بالإضافة إلى مرور "حلم" دون اتصال يعمل على تنقيحها. نتيجته الأبرز لبناة أنظمة الاسترجاع: الذاكرة المنقّحة المدمجة مع البحث سجّلت درجة أعلى من البحث وحده.</p>
<p><em>آخر تحديث: نوفمبر 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">الاستنتاجات الرئيسية<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>مقال Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">مكونات ذاكرة الوكيل</a>" (6 نوفمبر 2026) يعرّف تسلسلًا هرميًا للذاكرة من أربع طبقات ويستبعد تحديثات الأوزان والتعلّم داخل السياق والضغط من "ذاكرة الوكيل".</li>
<li>على مجموعة وثائق تضم نحو 350,000 ملف، حققت الويكي المُحلَّمة مع البحث 61% من المعايير المُقيَّمة، مقابل 53% للبحث وحده، واستخدمت حوالي 20,000 توكن أقل لكل سؤال (Anthropic، 6 نوفمبر 2026).</li>
<li>البحث لم يختفِ. أفضل تكوين في المقال أبقى طبقة البحث تحت الطبقات المنقّحة.</li>
<li>الحلم واجهة برمجة تطبيقات حقيقية: مهمة غير متزامنة تعمل على مخزن ذاكرة واحد ومن 1 إلى 100 جلسة سابقة، وهي في معاينة بحثية على Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">وثائق Anthropic</a>، تم الوصول إليها في 19 نوفمبر 2026).</li>
<li>إذا كنت تبني نظامك الخاص، يمكن أن يكون Milvus هو المخزن الوحيد: مجموعة أحداث للإلحاق فقط تبحث فيها عن التفاصيل باستخدام grep، ومجموعة ويكي تبحث فيها عن التوجيه، ووظيفة Spark تعيد بناء الويكي دون اتصال. التصميم أدناه.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">ما الذي نشرته Anthropic في الواقع؟<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>نشرت Anthropic مقالًا هندسيًا، وليس نموذجًا جديدًا. كتبه Lance Martin بتاريخ 6 نوفمبر 2026، وهو يشرح كيف تتكامل ميزات ذاكرة Claude معًا ويعرض نتائج تجارب على عدة معايير قياس. ميزة الحلم نفسها أُعلنت في وقت سابق، في حدث Code with Claude في مايو 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE، 6 مايو 2026</a>)؛ مقال نوفمبر هو ما جعل التصميم والأرقام متاحة للعموم.</p>
<p>تعريفه ضيّق عن قصد: ليس ضبطًا دقيقًا (fine-tuning)، وليس تعلّمًا داخل السياق، وليس ضغطًا (ملخصات تحل محل الأدوار الأقدم في نافذة سياق جديدة).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>هرم من أربع طبقات: النسخ الحرفية في القاعدة، ثم ملاحظات الذاكرة، وتمثيلات الذاكرة مثل الويكي، والسياق المحقون في الأعلى، مع عملية حلم تقرأ النسخ الحرفية وتعيد كتابة الطبقات العليا</span>
  </span>

<em>الشكل 1. التسلسل الهرمي للذاكرة الموضح في مقال Anthropic. عروض الطبقات توضيحية.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">ما هي الطبقات الأربع لذاكرة الوكيل؟<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الطبقات الأربع تمتد من الخام والكبير إلى المنقّح والصغير. من الأسفل:</p><ol>
<li><strong>النصوص المكتوبة (Transcripts).</strong> سجل أحداث قابل للبحث يوضح ما قام به الوكيل.</li>
<li><strong>ملاحظات الذاكرة (Memory notes).</strong> ملاحظات بارزة يكتبها الوكيل أثناء الجلسة، وعادةً ما تكون ملفات في مجلد أو مخزن ذاكرة.</li>
<li><strong>تمثيلات الذاكرة (Memory representations).</strong> أشكال منظمة تُبنى من الملاحظات، مثل موسوعة من الصفحات المترابطة.</li>
<li><strong>السياق المُحقن (Injected context).</strong> طبقة صغيرة تُحمَّل في كل جلسة جديدة بحيث لا يضطر الوكيل أبدًا إلى البحث عنها. تشير المقالة إلى أن الذاكرة التلقائية في Claude Code تحمّل أول 200 سطر أو 25 كيلوبايت فقط من ملف <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>الحلم (Dreaming)</strong> هو العملية التي تربط الطبقات ببعضها. بين الجلسات، يعيد Claude قراءة النصوص المكتوبة والملاحظات الموجودة، ويصحح الملاحظات التي تبيّن أنها خاطئة، ويبني التمثيلات، ويرقّي ما هو مهم إلى السياق المُحقن. تنسب المقالة هذه الفكرة إلى أبحاث الحوسبة أثناء النوم من Letta وجامعة كاليفورنيا في بيركلي (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">هل تتفوّق الذاكرة المُنسَّقة على البحث؟<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في مهام المقالة الخاصة، تفوّقت الذاكرة المُنسَّقة مع البحث على البحث وحده، كما تفوّقت الذاكرة المُنسَّقة وحدها في بعض الأحيان. الأرقام أدناه من Anthropic، من مقال 6 نوفمبر؛ لا ينشر المقال فترات الثقة، وبعض المقارنات مستمدة من عدد صغير من مرات التشغيل.</p>
<table>
<thead>
<tr><th>المهمة (Anthropic، 6 نوفمبر 2026)</th><th>البحث وحده</th><th>الذاكرة المُنسَّقة</th><th>المُنسَّقة + البحث</th></tr>
</thead>
<tbody>
<tr><td>وثائق Stainless، ~350 ألف ملف (~420 مليون رمز)، 25 سؤالًا</td><td>53%</td><td>48% (الموسوعة بعد 128 جلسة حلم؛ 13% في البداية)</td><td><strong>61%</strong>، أقل بنحو 20 ألف رمز لكل سؤال</td></tr>
<tr><td>مهمة دمج مكتبات Harvey LAB، أسئلة متعددة المستندات</td><td>73%</td><td><strong>87%</strong> (الموسوعة)</td><td>غير مذكور</td></tr>
<tr><td>مهمة قاعدة بيانات CL-Bench، متوسط المكافأة لـ Opus 5.5</td><td>0.655 (بدون ذاكرة)</td><td><strong>0.838</strong> (مع الذاكرة)</td><td>غير متاح</td></tr>
</tbody>
</table><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>مخطط أعمدة أفقي مرسوم بمقياس حقيقي: على مستندات Stainless، الويكي قبل الأحلام 13%، الويكي بعد 128 حلمًا 48%، البحث وحده 53%، الويكي مع البحث 61%؛ على Harvey LAB، البحث وحده 73%، الويكي 87%</span>
  </span>

<em>الشكل 2. النتائج المذكورة من مقال Anthropic، مرسومة بمقياس حقيقي.</em></p>
<p>تحذيران من نفس المقال: في مهمة Harvey أخرى، نما الويكي إلى 1.77 ضعف حجم مصدره (203 كيلوبايت مقابل 115 كيلوبايت)، وتسجيل حالات الفشل فقط خفّض مكاسب Opus 5 في CL-Bench بمقدار 0.234. ما يختار الوكيل كتابته أمر مهم.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">هل ذاكرة الوكيل هي نفسها RAG؟<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>لا، لكنهما تشتركان في خطوة الاسترجاع. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> يسترجع من مجموعة نصوص كتبها شخص آخر؛ بينما تسترجع ذاكرة الوكيل من ما كتبه الوكيل عن عمله الخاص، وتضيف مسار كتابة وخطوة تنظيم.</p>المقال يُبقي البحث حاضرًا في الصورة (نصوص قابلة للبحث، والبحث في أفضل نتيجة من Stainless) لكنه <strong>لا</strong> يشرح كيفية عمل هذا البحث. يذكر البحث في الملفات والنصوص والنسخ النصية، ولا يذكر أبدًا التضمينات أو البحث المتجه. تُركَّب مخازن الذاكرة المُدارة من Anthropic في بيئة الاختبار المعزولة للوكيل كدليل تحت <code translate="no">/mnt/memory/</code> وتُقرأ باستخدام أدوات الملفات القياسية للوكيل (<a href="https://platform.claude.com/docs/en/managed-agents/memory">وثائق الذاكرة</a>، تم الوصول إليها في 19 نوفمبر 2026). لذا تعامل مع أي ادعاء بأن "Anthropic تستخدم البحث المتجه للذاكرة" على أنه غير مدعوم.<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">كيف تبني ذاكرة وكيل على Milvus؟<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>مستودعات الذاكرة المُدارة في Anthropic عبارة عن ملفات داخل صندوق حماية. أما الذاكرة ذاتية البناء فلا تحتاج إلى ملفات إطلاقًا: يمكن أن تكون Milvus هي المستودع الوحيد، للتاريخ الخام وللويكي المُنسَّق. يستخدم التصميم أدناه مجموعتين وطريقتين للبحث فيهما: <strong>ابحث في الويكي عن الاتجاه، واستخدم grep في سجل الأحداث للتفاصيل.</strong> إنه تصميم مرجعي، وليس نظامًا مُقيَّمًا بمعايير؛ الحدود التي تُسمى نقاط بداية تحتاج إلى ضبط على بياناتك الخاصة.</p>
<h3 id="Architecture" class="common-anchor-header">البنية المعمارية</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>البنية المعمارية: تبحث جلسة وكيل في مجموعة memory_wiki (اسم مستعار يشير إلى النسخة الحية) عن الاتجاه، وتبحث باستخدام grep في مجموعة memory_events عن التفاصيل الدقيقة، وتضيف الجولات واستدعاءات الأدوات والملاحظات إلى memory_events؛ وتقرأ وظيفة حلم غير متصلة بتقنية Spark لقطةً من memory_events، وتستورد نسخة جديدة من الويكي بشكل مجمّع، وتُبدل الاسم المستعار.</span>
  </span>

<em>الشكل 3. مجموعتان، طريقتان للبحث، وظيفة واحدة غير متصلة. رسم مفاهيمي.</em></p><ul>
<li><strong><code translate="no">memory_events</code></strong> هو الأساس الخام: كل دورة واستدعاء أداة وملاحظة، تُضاف فقط ولا تُعدَّل. وهو مصدر الحقيقة.</li>
<li><strong><code translate="no">memory_wiki</code></strong> هو ما يُنتجه الحلم: صفحة واحدة لكل موضوع بالإضافة إلى بعض الحقائق المُدرَجة. تقرأه الجلسات عبر <a href="https://milvus.io/docs/manage-aliases.md">اسم مستعار</a> يشير إلى النسخة الحالية.</li>
<li><strong>عبر الإنترنت</strong>، تُلحق الجلسة بياناتها بـ <code translate="no">memory_events</code>، وتبحث في wiki للعثور على الموضوع الصحيح، وتستخدم grep في الأحداث للعثور على التفاصيل الدقيقة.</li>
<li><strong>دون اتصال</strong>، تقرأ مهمة الحلم لقطة من <code translate="no">memory_events</code>، وتبني نسخة wiki جديدة كمجموعة جديدة، وتُبدّل الاسم المستعار. الجلسات لا تنتظرها أبدًا.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">المخطط: مجموعتان</h3><p><code translate="no">memory_events</code>، يُكتب عبر الإنترنت ولا يُحرَّر أبدًا:</p><table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>فريد لكل حدث</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR، <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a></td><td>مستأجر واحد لكل وكيل أو مستخدم؛ كل طلب يتم تصفيته بناءً عليه</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>الجلسة التي ينتمي إليها الحدث</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>مللي ثانية منذ العصر (Epoch)؛ النوافذ الزمنية والترتيب</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code> أو <code translate="no">tool_call</code> أو <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR، محلل ومطابقة مفعلان</td><td>المحتوى؛ إدخال لـ BM25، مطابقة الكلمات المفتاحية (يتطلب <code translate="no">TEXT_MATCH</code> كلاً من <code translate="no">enable_analyzer</code> و <code translate="no">enable_match</code>) ومطابقة السلاسل الفرعية</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>تضمين <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>مولّد بواسطة <a href="https://milvus.io/docs/full-text-search.md">دالة BM25</a> في Milvus من <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>اسم الأداة، رمز الخروج، مسارات الملفات، رموز الأخطاء</td></tr>
</tbody>
</table><p><code translate="no">memory_wiki_&lt;run&gt;</code>، مكتوب بواسطة تشغيل حلم واحد، للقراءة فقط بعد ذلك:</p><table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>مستقر لكل موضوع، بحيث تحتفظ الصفحة بمعرّفها عبر الإصدارات</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR، مفتاح تقسيم</td><td>نفس حدود المستأجر (tenant) كالأحداث</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (صفحة موضوع) أو <code translate="no">injected</code> (حقيقة قصيرة تُحمَّل عند بدء الجلسة)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>الصفحة؛ <code translate="no">text</code> مفعَّل عليه المحلِّل (analyzer)</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>متجهات</td><td>تضمين (Embedding) وBM25 للصفحة، للبحث الهجين</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>مصفوفة (ARRAY) من VARCHAR</td><td>الأحداث التي تستند إليها الصفحة: المسار من الملخص عودةً إلى الدليل</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>كمية الدليل، ومن كم جلسة، ومدى حداثته</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>أي تشغيل أنتج هذا الإصدار</td></tr>
</tbody>
</table>
<p>الفهارس: فهرس متجهات على <code translate="no">dense</code> وفهرس مقلوب متناثر (sparse inverted index) على <code translate="no">sparse</code> في كلتا المجموعتين؛ وعلى <code translate="no">memory_events</code>، فهرس <a href="https://milvus.io/docs/ngram.md">NGRAM index</a> على <code translate="no">text</code> لمطابقات السلاسل الفرعية، وفهارس عددية (scalar) على <code translate="no">kind</code> و<code translate="no">created_at</code>.</p>
<p>لماذا مجموعتان بدلاً من مجموعة واحدة تحتوي حقل طبقة (layer):</p>
<ul>
<li><strong>دورات حياة مختلفة.</strong> تصل الأحداث واحداً تلو الآخر طوال اليوم. وتُعاد عملية حساب الويكي بكميات كبيرة. إبقاؤهما منفصلتين يعني أن إعادة كتابة الحلم (dream rewrite) لا تتنافس أبداً مع الكتابات المباشرة.</li>
<li><strong>نشر وتراجع ذريان (Atomic).</strong> كل تشغيل يكتب مجموعة wiki جديدة بالكامل؛ ولا ينتقل الاسم المستعار (alias) إلا بعد اجتياز الفحوصات، وتبقى النسخة السابقة للتراجع.</li>
<li><strong>يبقى السجل الخام غير قابل للتغيير.</strong> لا شيء في <code translate="no">memory_events</code> يحتاج إلى وضع علامة أو إعادة كتابة بعد الحلم. الأحداث التي استوعبتها الصفحة تُسجَّل مرة واحدة في <code translate="no">source_event_ids</code>.</li>
<li><strong>يتوافق ذلك مع طريقة كتابة محركات المعالجة بالدفعات (batch engines) إلى Milvus.</strong> الاستيراد الجماعي لمجموعة جديدة هو المخرَج الطبيعي لوظيفة Spark، وأرخص بكثير من التحديثات صفاً بصف.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">مسار الكتابة</h3><p>يتم كتابة <code translate="no">memory_events</code> فقط عبر الإنترنت. يصبح كل دور واستدعاء أداة صفًا واحدًا (يُقسَّم إخراج الأداة الطويل إلى أجزاء)، وتكون الملاحظة صفًا بقيمة <code translate="no">kind = note</code>. يحسب تطبيقك المتجه <code translate="no">dense</code> وقت الكتابة؛ بينما يحسب ميلفوس متجه BM25 ويحافظ على فهرس NGRAM، لذا يصبح رمز الخطأ الجديد أو مسار الملف قابلاً للبحث بـ grep فور وصول الصف. لا تتم إزالة تكرارات الملاحظات وقت الكتابة؛ فهذا عمل وظيفة الحلم، مما يُبقي المسار الساخن إدراجًا بسيطًا.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">البحث: الويكي للتوجيه، وgrep للتفاصيل</h3><p>تجيب المجموعتان عن أسئلة مختلفة، ويستخدم الوكيل كلتيهما.</p>
<p><strong>ابحث في الويكي للتوجيه.</strong> «ماذا نعرف عن الإصدارات؟» أو «ما المرتبط بهذا الفشل؟» سؤال دلالي. يعيد <a href="https://milvus.io/docs/multi-vector-search.md">البحث الهجين</a> في <code translate="no">memory_wiki</code> (dense مع BM25، مدمجًا مع <a href="https://milvus.io/docs/rrf-ranker.md">مُرتب RRF</a>) صفحات الموضوع الصحيحة، وتُظهر أقرب الصفحات الأخرى ما هو مرتبط بها. يحمل كل نتيجة <code translate="no">source_event_ids</code>: أي مكان وجود الدليل.</p>
<p><strong>استخدم grep على الأحداث للتفاصيل.</strong> «ما الذي طبعه المُوقِّع بالضبط؟» أو «أي أمر أصلحه؟» يتطلب النص الأصلي، لا الملخص. على <code translate="no">memory_events</code>، هذا تصفية وليس تشابهًا:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">مطابقة الكلمات المفتاحية</a> (<code translate="no">TEXT_MATCH</code>) للرموز الكاملة مثل <code translate="no">E1042</code>؛</li>
<li>أنماط <code translate="no">LIKE</code>، التي يسرّعها فهرس NGRAM، للأجزاء مثل جزء من مسار أو اسم دالة؛</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">فلاتر JSON</a> على <code translate="no">meta</code>، مثل استدعاءات الأدوات الفاشلة فقط؛</li>
<li>نطاقات زمنية و <code translate="no">session_id</code>، تُعاد بالترتيب الزمني.</li>
</ul>
<p><strong>اجمع بينهما.</strong> تبحث عملية الاسترجاع النموذجية في الويكي أولاً، ثم تستخدم grep فقط داخل الأحداث التي تستشهد بها تلك الصفحة، أو الجلسات المحيطة بها. يخبر الويكي الوكيل أين يبحث؛ ويقرأ grep ما حدث بالفعل. إذا لم يكن في الويكي شيء بعد (موضوع أحدث من آخر حلم)، يستخدم الوكيل grep والبحث الهجين على الأحداث الأخيرة مباشرة. لا يتم البحث في الحقائق المُحقَنة إطلاقًا؛ بل تُحمَّل عند بدء الجلسة بفلتر بسيط على <code translate="no">kind == "injected"</code>.</p><p>هذا يعكس أفضل تكوين للمقالة: ذاكرة منسقة في الأعلى، مع بحث على المادة الخام في الأسفل. قد يكون الملخص قديمًا أو خاطئًا؛ الأحداث هي ما حدث بالفعل. لم نقم بعد بقياس مدى مساهمة كل جزء في سجلات الوكلاء الحقيقية، لذا تعامل مع التقسيم كنقطة انطلاق للاختبار على عبء العمل الخاص بك.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">تشغيل الحلم دون اتصال باستخدام Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>تشغيل حلم واحد كمهمة Spark: قراءة لقطة للأحداث والويكي الحالية، تجميع حسب الوكيل، تحليل المواضيع، كتابة الصفحات باستخدام LLM، التحقق من كل ادعاء مقابل الأحداث المُستشهد بها، ثم استيراد مجموعة wiki جديدة بكميات كبيرة وتبديل الاسم المستعار</span>
  </span>

<em>الشكل 4. تشغيل حلم واحد كمهمة Spark. تصور مفاهيمي.</em></p>
<p>الحلم هو مهمة معالجة دفعية على جدول كبير، وهذا هو الغرض من Spark. يقرأ موصّل Spark الخاص بـ Milvus مجموعة في DataFrame ويكتب DataFrames مرة أخرى عبر الاستيراد بكميات كبيرة، بما في ذلك إلى Zilliz Cloud، مع توثيق إعداد Databricks. تشغيل واحد:</p>
<ol>
<li><strong>قراءة.</strong> تحميل لقطة من <code translate="no">memory_events</code> منذ آخر تشغيل، بالإضافة إلى نسخة الويكي الحالية، إلى DataFrames. تعمل المهمة على نسخة ثابتة، لذا تستمر الجلسات الحية في الكتابة.</li>
<li><strong>تجميع.</strong> لكل وكيل، تجميع متجهات الأحداث باستخدام Spark MLlib (مثل k-means). الأحداث القريبة من إحدى صفحات الويكي الموجودة تنضم إلى موضوع تلك الصفحة بدلاً من بدء موضوع جديد، لذا تبقى معرفات الصفحات مستقرة.</li>
<li><strong>تحليل.</strong> تقييم كل موضوع حسب الحجم والحداثة وعدد الجلسات المعنية. العثور على ملاحظات شبه مكررة، وأزواج متقاربة لكنها متعارضة، مثل إصلاحين مختلفين لنفس الخطأ؛ الترتيب الزمني والأدلة يحددان أيهما هو الحالي.</li>
<li><strong>كتابة الصفحات.</strong> لكل موضوع تغيّر، استدعاء LLM من المنفّذين لكتابة أو تحديث صفحة واحدة: ما هو صحيح الآن، وكيفية القيام به، والإخفاقات المعروفة. كل ادعاء يستشهد بمعرفات الأحداث التي جاء منها.</li>
<li><strong>تحقق.</strong> فحص كل ادعاء مقابل الأحداث التي يستشهد بها، بنفس grep الذي كان سيشغّله الوكيل. تُحذف الادعاءات التي لا دليل عليها. هذه هي خطوة «تصحيح الملاحظات مقابل النصوص» التي يصفها المقال.</li>
<li><strong>نشر.</strong> تضمين الصفحات، ونقل الصفحات غير المتغيرة إلى الأمام، وكتابة النتيجة كمجموعة جديدة <code translate="no">memory_wiki_&lt;run&gt;</code> عبر الاستيراد بكميات كبيرة، والتحقق من عدد الصفوف وبعض الاستعلامات المعروفة، ثم تبديل الاسم المستعار. الاحتفاظ بالنسخة السابقة للتراجع. الحقائق الأكثر استخدامًا عبر الجلسات تصبح صفوفًا <code translate="no">injected</code>، ضمن ميزانية ثابتة (المكافئ في Claude Code هو أول 200 سطر أو 25 كيلوبايت من <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>جدولها ليلاً، أو بعد عدد محدد من الجلسات الجديدة لكل وكيل. كل تشغيل يعيد الحساب فقط للوكلاء الذين لديهم أحداث جديدة؛ كل شيء آخر يُنسخ إلى الأمام. أي محرك يمكنه قراءة لقطة مجموعة واستيراد مجموعة جديدة بكميات كبيرة يناسب نفس النمط؛ نستخدم Spark هنا لأن موصّله لـ Milvus عام وموثق.</p>
<p>راقب حجم ما تولّده. في إحدى مهام Harvey في مقال Anthropic، نما الويكي إلى 1.77 ضعف حجم مصدره النصي، لذا حدد أقصى طول للصفحة وتتبّع نسبة الويكي إلى الأحداث لكل وكيل.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">هل يجب استخدام الحلم المُدار من Anthropic أم بناء نظامك الخاص؟<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>استخدم الحلم المُدار إذا كنت تشغّل بالفعل Claude Managed Agents وتريد تنظيم الذاكرة دون امتلاك خط معالجة. ابنِ نظامك الخاص إذا كنت بحاجة إلى نموذج مختلف، أو بحثك الخاص، أو التحكم في معالجة البيانات. الحقائق التي تحسم القرار، من <a href="https://platform.claude.com/docs/en/managed-agents/dreams">وثائق الأحلام</a> الخاصة بـ Anthropic اعتبارًا من 19 نوفمبر 2026:</p>
<table>
<thead>
<tr><th>السؤال</th><th>الحلم المُدار (Anthropic)</th><th>مبني ذاتيًا (مثل Milvus + مهمة حلم Spark)</th></tr>
</thead>
<tbody>
<tr><td>الحالة</td><td>معاينة بحثية؛ الوصول عبر طلب</td><td>ما تشحنه أنت</td></tr>
<tr><td>المدخلات</td><td>مخزن ذاكرة واحد بالإضافة إلى 1 إلى 100 جلسة</td><td>أي شيء تسجّله</td></tr>
<tr><td>المخرجات</td><td>مخزن ذاكرة جديد؛ لا يتم تعديل الإدخال أبدًا</td><td>اختيارك؛ الاحتفاظ بالنسخ القديمة للتراجع</td></tr>
<tr><td>وقت التشغيل</td><td>من دقائق إلى بضع ساعات، غير متزامن</td><td>يعتمد على مهمتك</td></tr>
<tr><td>التكلفة</td><td>أسعار الرموز القياسية للنموذج المختار</td><td>رموز النموذج بالإضافة إلى تخزين الفهرس والحوسبة</td></tr>
<tr><td>معالجة البيانات</td><td>غير مؤهلة لـ ZDR باستثناء الوكلاء المُدارين المستضافين ذاتيًا؛ غير مؤهلة لـ HIPAA</td><td>بنيتك التحتية، سياستك</td></tr>
<tr><td>البحث في الذاكرة</td><td>أدوات ملفات في بيئة الاختبار (sandbox)؛ لا يوجد فهرس متجهات موثق</td><td>بحث هجين على الويكي، grep (كلمة مفتاحية، جزء نصي، فلاتر JSON) على الأحداث</td></tr>
</tbody>
</table>
<p>توفر الوثائق أيضًا رابطًا لوصفة من دليل (cookbook) لتشغيل حلمك الخاص. يمكن الجمع بين الاثنين: الحلم المُدار أو ذاتي التشغيل ينظّم الذاكرة، وMilvus يبقي كل طبقة قابلة للبحث.</p><h2 id="Try-it" class="common-anchor-header">جرّبها<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قم ببناء نموذج أولي للتصميم الكامل على <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> في Docker، أو على <a href="https://cloud.zilliz.com/signup">مجموعة Zilliz Cloud مجانية</a> (Zilliz Cloud هي Milvus مُدارة). إن Milvus Lite محدودة جدًا هنا: يعتمد التصميم على فهرس NGRAM وعلى الاستيراد الجماعي عبر Spark، وكلاهما يتطلب نشرًا على خادم. لقاعدة البيانات، راجع <a href="https://github.com/milvus-io/milvus">Milvus على GitHub</a>؛ وللمهمة دون اتصال، راجع <a href="https://milvus.io/docs/integrate_with_spark.md">دليل موصل Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">الأسئلة الشائعة<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">ما هي ذاكرة الوكيل؟</h3><p>ذاكرة الوكيل هي المعرفة التي يكتسبها وكيل الذكاء الاصطناعي من عمله الخاص ويحتفظ بها عبر الجلسات. ينظّمها مقال أنثروبيك الصادر في 6 نوفمبر 2026 في أربع طبقات: نصوص قابلة للبحث، وملاحظات ذاكرة يكتبها الوكيل، وتمثيلات منظمة مثل الويكي، وسياق صغير محقون يُحمَّل في بداية كل جلسة. وهي تستبعد الضبط الدقيق والتعلم داخل السياق والضغط.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">ما هو حلم Claude؟</h3><p>الحلم هو عملية دون اتصال يراجع فيها Claude نصوص الجلسات السابقة ومخزن ذاكرة موجود، ثم ينتج مخزنًا مُعاد تنظيمه: دمج التكرارات، واستبدال الإدخالات القديمة أو المتناقضة، وإضافة رؤى جديدة. في Claude API، هو مهمة غير متزامنة عبر مخزن ذاكرة واحد ومن 1 إلى 100 جلسة، في معاينة بحثية اعتبارًا من نوفمبر 2026. لا يتم تعديل مخزن الإدخال أبدًا.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">هل تحل ذاكرة الوكيل محل RAG أو البحث المتجهي؟</h3><p>ليس وفقًا لنتائج أنثروبيك الخاصة. على مجموعة وثائق تضم حوالي 350,000 ملف، حقق ويكيبيديا الناتج عن الحلم مع البحث 61% من المعايير المُقيَّمة مقابل 53% للبحث وحده، بينما وصل الويكي وحده إلى 48%. الذاكرة المنسقة تقلل مقدار ما يحتاج الوكيل إلى البحث عنه، لكن أفضل نتيجة أبقَت طبقة بحث فوق المادة الخام.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">كيف أبني ذاكرة وكيل على Milvus؟</h3><p>استخدم مجموعتين. مجموعة <code translate="no">memory_events</code> للإلحاق فقط تحتفظ بكل دورة واستدعاء أداة وملاحظة؛ يبحث فيها الوكلاء عن التفاصيل الدقيقة باستخدام مطابقة الكلمات الرئيسية ومطابقة السلاسل الفرعية ومرشحات JSON. مجموعة <code translate="no">memory_wiki</code> تحتفظ بصفحة واحدة لكل موضوع؛ يبحث فيها الوكلاء باستخدام البحث الهجين بين البحث الكثيف وبحث BM25 للعثور على الاتجاه والمواضيع ذات الصلة. مهمة Spark دون اتصال تجمّع الأحداث، وتكتب صفحات الويكي وتتحقق منها، وتستوردها بكميات كبيرة كإصدار مجموعة جديدة، وتُبدّل اسمًا مستعارًا، بحيث لا يتم حظر الجلسات أبدًا ويمكن التراجع عن كل إصدار.</p>
