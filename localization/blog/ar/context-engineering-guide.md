---
id: context-engineering-guide.md
title: 'هندسة السياق لوكلاء الذكاء الاصطناعي: دليل عملي'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  شرح هندسة السياق: كيف تختلف عن هندسة الاستدلال، ولماذا يفشل سياق الوكيل،
  وميزانية الرموز، وكيفية بناء خطوة التحديد على ميلفوس.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>هندسة السياق هي العمل الذي يحدد أي الرموز (tokens) يراها نموذج اللغة الكبير (LLM) في كل استدعاء: التعليمات، وتعريفات الأدوات، والمعرفة المسترجعة، والذاكرة، وحالة المحادثة، والملاحظات. هندسة المطالبات تضبط صياغة تعليمة واحدة؛ بينما تبني هندسة السياق النظام الذي يجمع ويقلم ويحدّث كل ما يحيط بها، خطوة بخطوة، ضمن ميزانية رموز ثابتة.</strong></p>
<p><em>آخر تحديث: نوفمبر 2026</em></p>
<p>الوكيل الذي يعمل لـ 50 خطوة يُصدر 50 استدعاءً للنموذج، كل منها بسياق مختلف. العديد من إخفاقات الوكلاء لا تكون بسبب “عدم ذكاء النموذج” بل لأن “النموذج عُرضت عليه أشياء خاطئة”: 40 مخططًا لأدوات لم يكن بحاجتها، خطأ قديم من الخطوة 3، ملخص حذف القيد الوحيد الذي كان مهمًا. يغطي هذا الدليل ما يدخل في سياق الوكيل، وكيف يفشل، والحلول، وميزانية رموز عملية، وكيفية بناء خطوة التحديد (select) على <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: المخطط (schema)، ومسار الكتابة، ومسار القراءة لكل خطوة.</p>
<p><strong>الخلاصات الرئيسية</strong></p>
<ul>
<li>هندسة السياق تحدد <em>ما يراه النموذج</em>؛ هندسة المطالبات تحدد <em>كيف تُصاغ التعليمة الواحدة</em>. الأولى تتضمن الثانية.</li>
<li>السياق الأطول ليس مجانيًا. قاست Chroma انخفاض الدقة مع زيادة المدخلات عبر 18 نموذجًا، حتى في المهام البسيطة (<a href="https://www.trychroma.com/research/context-rot">Chroma، يوليو 2025</a>).</li>
<li>السياق السيئ يفشل بطرق محددة: التدهور، والتسميم، والتشتيت، والالتباس، والتصادم. لكل منها حل مختلف.</li>
<li>معظم التقنيات تقع ضمن أربع حركات: كتابة السياق خارجًا، أو استدعاؤه مجددًا، أو ضغطه، أو عزله في نافذة منفصلة.</li>
<li>امنح كل مكوّن ميزانية رموز واترك هامشًا. الاسترجاع (الأدوات، المستندات، الذاكرة، الكود) هو كيف تحافظ على الأجزاء الديناميكية صغيرة.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">ما هي هندسة السياق؟<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>هندسة السياق هي ممارسة تنظيم مجموعة الرموز الكاملة التي يتلقاها نموذج اللغة الكبير (LLM) في وقت الاستدلال، بحيث يكون من المرجح أن تنجح الخطوة التالية. تصفها Anthropic بأنها استراتيجيات لـ “تنظيم والحفاظ على المجموعة المثلى من الرموز” أثناء الاستدلال (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic، 29 سبتمبر 2025</a>).</p><p>انتشر المصطلح في يونيو 2025. <a href="https://x.com/tobi/status/1935533422589399127">كتب</a> توبي لوتكي، الرئيس التنفيذي لشركة Shopify، أنه يفضّل «هندسة السياق» على هندسة التلقين لأنها تسمّي المهارة الأساسية بشكل أفضل: إعطاء النموذج كل ما يحتاجه حتى تكون المهمة قابلة للحل بشكل معقول. أندريج كارباثي <a href="https://x.com/karpathy/status/1937902205765607626">وافق بعد أسبوع</a>، واصفًا التطبيقات الصناعية لنماذج اللغة الكبيرة (LLM) بأنها تملأ نافذة السياق بالمعلومات المناسبة تمامًا للخطوة التالية.</p>
<p>إنها أكثر أهمية للوكلاء منها لروبوتات الدردشة بسبب الحلقة: يجمع الوكيل السياق في كل استدعاء أداة، وتصبح كل نتيجة أداة مدخلًا للاستدعاء التالي. فكل ما تسمح بدخوله يتراكم.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>المقارنة: هندسة التلقين تضبط استدعاءً واحدًا (التعليمات، النموذج، الإجابة)؛ أما هندسة السياق فتعيد بناء السياق في كل خطوة من حلقة الوكيل، حيث تبقى التعليمات ثابتة، ويُعاد اختيار الأدوات والمعرفة والذاكرة في كل خطوة، وتُضاف كل نتيجة أداة إلى حالة الخطوة التالية.</span>
  </span>

<em>الشكل 1. استدعاء واحد مقابل سياق يُعاد بناؤه في كل خطوة. مخطط توضيحي.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">هندسة السياق مقابل هندسة التلقين: ما الفرق؟<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تُحسِّن هندسة المطالبات نصّ التعليمات. أمّا هندسة السياق فتُحسِّن المُدخلات بأكملها والنظام الذي يُنتجها. ما زلت تكتب مطالبات جيدة داخل نظام مُهندَس السياق؛ لكنك تتوقف عن توقّع أن تحمل المطالبة معلوماتٍ لا تستطيع احتواؤها.</p><table>
<thead>
<tr><th></th><th>هندسة المطالبات</th><th>هندسة السياق</th></tr>
</thead>
<tbody>
<tr><td>السؤال الأساسي</td><td>كيف ينبغي أن أصيغ هذا؟</td><td>ما الذي يجب أن يراه النموذج في هذه الخطوة؟</td></tr>
<tr><td>وحدة العمل</td><td>موجه واحد أو قالب</td><td>كل استدعاء للنموذج في تشغيل متعدد الخطوات</td></tr>
<tr><td>المدخلات الرئيسية</td><td>التعليمات، الأمثلة، تنسيق الإخراج</td><td>التعليمات + الأدوات + البيانات المسترجعة + الذاكرة + السجل + الملاحظات</td></tr>
<tr><td>الفشل النموذجي</td><td>تعليمة غامضة أو غير محددة بما يكفي</td><td>حقيقة مفقودة، رموز غير ذات صلة، حالة قديمة أو متناقضة</td></tr>
<tr><td>الأدوات التي تستخدمها</td><td>قوالب المطالبات، أمثلة قليلة، التقييمات</td><td>الاسترجاع، البحث المتجهي، أدوات التلخيص، مخازن الذاكرة، الوكلاء الفرعيون، عدادات الرموز، التتبعات</td></tr>
<tr><td>كيف تقوم بالتصحيح</td><td>أعد كتابة المطالبة وأعد تشغيلها</td><td>افحص السياق المُجمَّع في تتبّع، ثم أصلح خط الأنابيب الذي بناه</td></tr>
</tbody>
</table>
<p>القاعدة العامة: إذا أمكن حل المهمة بمعلومات يمكنك لصقها في موجه واحد، فإن هندسة المطالبات كافية. وبمجرد أن يحتاج الوكيل إلى معرفة خارجية، أو استمرارية بين الجولات، أو أدوات أكثر مما يتسع له بسهولة، ينتقل عنق الزجاجة إلى السياق.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">مما تتكون نافذة سياق الوكيل؟<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تتكون نافذة سياق الوكيل من ستة أجزاء، بالإضافة إلى مساحة مخصصة للإجابة. بعضها ثابت ونادراً ما يتغير؛ أما البقية فيتم تجميعها خطوة بخطوة بواسطة الكود الخاص بك.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>مخطط لنافذة سياق الوكيل: ملفات المطالبات، وسجل الأدوات، وفهرس المعرفة، ومخزن الذاكرة، وسجل الجلسة، ومخزن الملاحظات تغذي ست كتل متراصة داخل النافذة (التعليمات، تعريفات الأدوات، المعرفة المسترجعة، الذاكرة، حالة المحادثة، المفكرة) مع مساحة إخراج محجوزة في الأسفل.</span>
  </span>

<em>الشكل 2. الأجزاء الستة لسياق الوكيل ومن أين يأتي كل جزء. الأجزاء ذات اللون التركوازي تُقدَّم عادةً بواسطة فهرس متجه.</em></p>
<ol>
<li><strong>التعليمات.</strong> موجز النظام، والدور، والقواعد، وتنسيق الإخراج، وملفات المشروع مثل <code translate="no">AGENTS.md</code> أو <code translate="no">CLAUDE.md</code>. ثابتة طوال الجلسة، لذا ضعها أولاً: مقدمو الخدمة الذين يدعمون التخزين المؤقت للمطالبات يعيدون استخدام بادئة غير متغيرة.</li>
<li><strong>تعريفات الأدوات.</strong> الاسم والوصف ومخطط JSON لكل أداة قابلة للاستدعاء. من السهل التقليل من شأنها: وصّل عدداً قليلاً من خوادم MCP وستتمكن من إرسال العشرات من المخططات في كل استدعاء.</li>
<li><strong>المعرفة المسترجعة.</strong> الوثائق، والتذاكر، ومقاطع التعليمات البرمجية، وصفوف قاعدة البيانات التي تم جلبها لهذه الخطوة.</li>
<li><strong>الذاكرة.</strong> الحقائق والتفضيلات التي تتجاوز الجلسة: ما قرره المستخدم الأسبوع الماضي، وأي نهج فشل بالفعل. نغطي جانب التخزين في <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">ذاكرة الوكيل بعد مقال «الحلم» لشركة Anthropic</a>.</li>
<li><strong>حالة المحادثة.</strong> أدوار المستخدم، ورسائل الوكيل نفسه، واستدعاءات الأدوات، ونتائج الأدوات. هذا هو الجزء الذي ينمو كل جولة.</li>
<li><strong>المفكرة.</strong> خطة الوكيل، وقائمة المهام، والملاحظات العملية، ويُفضَّل الاحتفاظ بها كسجل واحد يمكنه إعادة كتابته بدلاً من توزيعها على التاريخ.</li>
</ol>
<p>المساحة المتبقية مخصصة لإخراج النموذج، بما في ذلك أي رموز استدلال. لا تخطط أبداً لملء النافذة بنسبة 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">لماذا تفشل السياقات الطويلة؟<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تفشل السياقات الطويلة لأن النماذج لا تستخدم كل رمز بالتساوي، ولأن الرموز السيئة، بمجرد دخولها النافذة، تستمر في التأثير على الخطوات اللاحقة. خمسة أنماط فشل مسماة تغطي معظم ما يحدث من أخطاء.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>خمس بطاقات تصف أنماط فشل السياق: تعفن السياق (تنخفض الدقة مع نمو المدخلات)، والتسمّم، والتشتيت، والالتباس، والتصادم، كلٌّ منها مع مثال وحل.</span>
  </span>

<em>الشكل 3. تعفن السياق هو التأثير العام للطول؛ أما الأنماط الأربعة الأخرى فتصف نوع الرمز السيئ الذي تسلل إلى السياق.</em></p>
<p><strong>تعفن السياق.</strong> المصطلح مأخوذ من التقرير الفني لشركة Chroma <a href="https://www.trychroma.com/research/context-rot"><em>تعفن السياق: كيف تؤثر زيادة رموز الإدخال على أداء النماذج اللغوية الكبيرة</em></a> (هونغ، تروينيكوف، هوبر؛ 14 يوليو 2025). عبر 18 نموذجًا، أصبح الأداء أقل موثوقية مع زيادة طول الإدخال، حتى في مهام الاسترجاع البسيطة. جعلت المشتتات الوضع أسوأ، وفي LongMemEval سجل كل نموذج درجة أعلى مع مطالبة مركّزة من حوالي 300 رمز مقارنة بالمطالبة الكاملة التي تتكون من حوالي 113 ألف رمز. نتيجة أقدم تشير إلى الاتجاه نفسه: النماذج تسترجع المعلومات في بداية ونهاية الإدخال الطويل بشكل أفضل من منتصفه (<a href="https://arxiv.org/abs/2307.03172">ليو وآخرون، «ضائع في المنتصف»، 2023</a>). للاطلاع بشكل أعمق على سبب حدوث التعفن واستراتيجيات الاسترجاع لمكافحته، انظر <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot.md">الحفاظ على ثبات وكلاء الذكاء الاصطناعي: استراتيجيات هندسة السياق التي تمنع تعفن السياق</a>.</p>
<p>الأسماء الأربعة الأخرى مأخوذة من مقال درو بروينغ <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>كيف تفشل السياقات الطويلة</em></a> (22 يونيو 2025)، الذي ينسب الفضل إلى تقرير DeepMind الخاص بـ Gemini 2.5 في تسليط الضوء على التسمّم:</p>
<ul>
<li><strong>تسمّم السياق.</strong> هلوسة أو معلومة خاطئة تدخل إلى السياق ويتم تكرار الرجوع إليها مرارًا وتكرارًا. سعى وكيل بوكيمون القائم على Gemini 2.5 إلى أهداف مستحيلة بعد أن تسربت معلومات مضللة حول حالة اللعبة إلى ملاحظاته.</li>
<li><strong>تشتيت السياق.</strong> يطول سجل المحادثة فيعتمد عليه النموذج بدلًا من تدريبه، مكررًا الإجراءات السابقة. يستشهد بروينغ بوكيل Gemini بعد حوالي 100 ألف رمز (بشكل غير موثق) ودراسة من Databricks حيث بدأت صحة نتائج Llama 3.1 405b في الانخفاض عند حوالي 32 ألف رمز.</li>
<li><strong>التباس السياق.</strong> المحتوى الزائد، وغالبًا الأدوات الكثيرة جدًا، يخفض من جودة الإجابات. في إحدى الدراسات التي يستشهد بها، فشل نموذج Llama 3.1 8b المكمّم في مهمة مع 46 أداة متاحة، ونجح مع 19 أداة.</li>
<li><strong>تصادم السياق.</strong> تتعارض أجزاء من السياق مع بعضها، عادةً محاولة خاطئة مبكرة بجانب معلومة صحيحة لاحقة. عندما قام باحثون من Microsoft وSalesforce بتقسيم مطالبات الاختبار عبر عدة أدوار، انخفض الأداء بنسبة 39% في المتوسط (<a href="https://arxiv.org/abs/2505.06120">لابان وآخرون، 2025</a>).</li>
</ul>
<p>تعامل مع هذه المصطلحات كمفردات لتصحيح الأخطاء: افتح التتبع، واقرأ السياق الدقيق للخطوة الفاشلة، وحدد أيًا من الأنماط الخمسة الذي تنظر إليه.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">تقنيات هندسة السياق الفعّالة<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تقريبًا كل تقنية تفعل واحدًا من أربعة أشياء: إخراج السياق من النافذة، أو استرجاعه إليها، أو ضغطه، أو عزله في نافذة منفصلة. هذا التصنيف مأخوذ من <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>هندسة السياق للوكلاء</em></a> (2 يوليو 2025)؛ يصف دليل Anthropic المجموعة نفسها بأنها: الضغط، وتدوين الملاحظات، والوكلاء الفرعيون، والاسترجاع في الوقت المناسب.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>خريطة من أربعة أعمدة للتقنيات: الكتابة (ملاحظات منظّمة، كتابة الذاكرة، مخرجات الأدوات المُفرَّغة، ملفات القواعد)، الاختيار (التحميل في الوقت المناسب، استرجاع المعرفة والأدوات والذاكرة والكود)، الضغط (الدمج، مسح نتائج الأدوات، الاقتطاع، مرشحات الإخراج)، العزل (وكلاء فرعيون، صناديق رمل، حقول حالة، نطاقات لكل مستأجر)، مع أنماط الفشل التي يعالجها كل منها.</span>
  </span>

<em>الشكل 4: تقنيات مجمَّعة حسب ما تفعله بنافذة السياق. العناصر الفيروزية هي أعباء عمل قاعدة بيانات المتجهات.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">الاسترجاع والتحميل في الوقت المناسب (اختيار)</h3><p>احتفظ بمراجع خفيفة الوزن في السياق، مثل مسارات الملفات أو المعرّفات أو استعلامات البحث، وقم بتحميل المحتوى فقط عندما يحتاج الوكيل إليه. الوكلاء البرمجيون يفعلون ذلك باستخدام <code translate="no">grep</code> وقراءات الملفات. بالنسبة إلى أي شيء لا يمكن الوصول إليه بالاسم الدقيق (مستند تصميم يناقش «تحديد المعدل» دون استخدام مصطلح البحث الخاص بك، أو ذاكرة من ثلاثة أسابيع مضت، أو الأداة الصحيحة من بين 200 أداة)، فأنت بحاجة إلى استرجاع دلالي: قم بتضمين الاستعلام، وابحث في فهرس، وضع أفضل النتائج القليلة في السياق. الاسترجاع الهجين الذي يجمع بين المتجهات الكثيفة و<a href="https://milvus.io/docs/full-text-search.md">بحث النص الكامل BM25</a> يلتقط كلاً من إعادة الصياغة والمعرّفات الدقيقة.</p>
<p>الاسترجاع هو أيضًا الحل الرئيسي للارتباك. عدد أقل من القطع الأكثر صلة يتفوق على عدد أكبر من القطع.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">الدمج والتلخيص (ضغط)</h3><p>عندما يقترب السجل من حد معين، لخّصه واكمل من الملخص. توصي أنثروبيك بالبدء بأخف شكل: مسح نتائج الأدوات القديمة التي قام الوكيل بالفعل بالتعامل معها. الدمج فاقد للبيانات، والملخص السيئ يمكن أن يسمم كل خطوة لاحقة، لذا حافظ على الجولات الأخيرة حرفيًا، واحفظ القرارات والأسئلة المفتوحة بشكل صريح، واختبر مطالبة الملخص الخاصة بك مقابل التتبعات بنفس الطريقة التي تختبر بها أي شيء آخر.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>قبل وبعد الدمج: عند حد 75%، تحتوي النافذة على التعليمات والمعرفة والجولات الأقدم الطويلة بنصها الحرفي ونتائج الأدوات المستخدمة بالفعل؛ بعد مسح نتائج الأدوات المستهلكة وتلخيص الجولات الأقدم، تحتوي على ملخص قصير للقرارات والأسئلة المفتوحة، ومراجع للنتائج التي تم مسحها، والجولات الأخيرة بنصها الحرفي، ومساحة فارغة.</span>
  </span>

<em>الشكل 5: الدمج، أخف خطوة أولاً. الارتفاعات توضيحية.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">الوكلاء الفرعيون والعزل (عزل)</h3><p>أسند مهمة مركّزة إلى وكيل فرعي له نافذة نظيفة خاصة به، واجعله يعيد فقط نتيجة مكثّفة. تشير أنثروبيك إلى أن الوكلاء الفرعيين الذين يستكشفون بعشرات الآلاف من الرموز يعيدون عادةً من 1000 إلى 2000 رمز إلى الوكيل الرئيسي. العزل هو أقوى حل للتعارض: تبقى المحاولات الفاشلة في نافذة الوكيل الفرعي ولا تصل أبدًا إلى النافذة الرئيسية. الثمن هو زيادة إجمالي الرموز وخطر فقدان التفاصيل عند التسليم.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>يرسل وكيل رئيسي مهام مركّزة إلى ثلاثة وكلاء فرعيين (ابحث في قاعدة الكود، واقرأ مستندات التصميم، وأعد إنتاج الفشل)؛ يستكشف كلٌّ منهم في نافذته الخاصة بعشرات الآلاف من الرموز ويعيد نتيجة من 1000 إلى 2000 رمز، بحيث لا تصل الطرق المسدودة أبدًا إلى النافذة الرئيسية.</span>
  </span>

<em>الشكل 6: العزل عبر الوكلاء الفرعيين.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">اختيار الأداة عبر الاسترجاع (اختيار)</h3><p>بدلاً من إرسال مخطط كل أداة في كل استدعاء، قم بفهرسة أوصاف الأدوات واسترجاع القليل منها الذي يطابق الطلب الحالي. أشارت ورقة RAG-MCP إلى دقة اختيار الأدوات بنسبة 43.13% مقابل خط أساسي قدره 13.62% عندما كانت قائمة الأدوات الكاملة في المطالبة، مع خفض رموز المطالبة بأكثر من النصف (<a href="https://arxiv.org/abs/2505.03275">Gan and Sun، مايو 2025</a>). اجمع المطابقة الدلالية مع مرشحات صارمة: الصلاحيات، المستأجر، مستوى المخاطر. يوضح التصميم أدناه كيفية ذلك.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">ملاحظات منظّمة (كتابة)</h3><p>دع الوكيل يحتفظ بخطته وملاحظات العمل خارج النافذة ويعيد قراءتها عند الحاجة. تنجو الملاحظات من الضغط، وتصبح المسودة سجلاً صغيراً يعيد الوكيل كتابته بدلاً من أن تكون نصاً متنامياً باستمرار. بالنسبة للذاكرة التي يجب أن تستمر عبر الجلسات، اكتب الحقائق الثابتة في مخزن مع مصدر (من، ومتى، ومن أي مصدر) بحيث يمكن العثور على الملاحظة الخاطئة وإزالتها. يعرض <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقالنا عن ذاكرة الوكيل</a> تصميم Milvus لهذا: سجل أحداث للإلحاق فقط وويكي منسّق يُعاد بناؤه دون اتصال.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">مطابقة التقنيات مع حالات الفشل</h3><table>
<thead>
<tr><th>العرض في التتبع</th><th>نمط الفشل المحتمل</th><th>أول ما يجب تجربته</th></tr>
</thead>
<tbody>
<tr><td>تم اختيار أداة خاطئة، أو أداة مختلقة من اسم مشابه</td><td>تشوش</td><td>استرجع أفضل k من الأدوات؛ وشدّد أوصاف الأدوات</td></tr>
<tr><td>يكرر الوكيل إجراءً جربه بالفعل</td><td>تشتت</td><td>امسح نتائج الأدوات المستهلكة؛ وضغط في وقت أبكر</td></tr>
<tr><td>يستشهد الوكيل بـ«حقيقة» نشأت من خطئه السابق</td><td>تسميم</td><td>تحقق قبل كتابة الملاحظات أو الذاكرة؛ وأعد التشغيل من ملخص نظيف</td></tr>
<tr><td>يمزج الإجابة النهائية تخميناً خاطئاً مبكراً مع أدلة لاحقة</td><td>تعارض</td><td>استبعد المحاولات الفاشلة؛ وادفع الاستكشاف إلى وكيل فرعي</td></tr>
<tr><td>تنخفض الجودة مع طول الجلسة، دون عنصر سيئ واحد</td><td>تدهور</td><td>اخفض عتبة الضغط؛ واسترجع أجزاء أقل وأفضل</td></tr>
</tbody>
</table><h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">كيفية توزيع ميزانية الرموز عبر نافذة السياق<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>امنح كل مكوّن ميزانية رموز صريحة، وقِس الأداء مقابلها في كل استدعاء، واحتفظ بهامش أمان للإخراج والطفرات. بدون ميزانية، ستزاحم المكوّنات التي تنمو (نتائج الأدوات والسجل) بصمت المكوّنات المهمة (التعليمات والأدلة المسترجعة).</p>
<p>فيما يلي مثال عملي لنافذة سياق بسعة 128 ألف رمز. التوزيعات هي نقطة بداية لتعديلها بناءً على سجلاتك الخاصة، وليست قيماً مثالية مُقاسة.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>شريط مكدس بمقياس حقيقي لنافذة بسعة 128 ألف رمز: التعليمات 2K، تعريفات الأدوات 4K، المعرفة المسترجعة 24K، الذاكرة 3K، حالة المحادثة 16K، مسودة العمل 3K، نتائج الأداة الحالية 20K، احتياطي الإخراج 16K و40K مساحة إضافية، مع مشغل ضغط عند 96K.</span>
  </span>

<em>الشكل 7. ميزانية الرموز التوضيحية، مرسومة بمقياس حقيقي. يبدأ الضغط عند 75% من النافذة.</em></p><table>
<thead>
<tr><th>المكوّن</th><th style="text-align:right">الميزانية (رموز)</th><th style="text-align:right">النسبة</th><th>كيف يبقى ضمن الميزانية</th></tr>
</thead>
<tbody>
<tr><td>التعليمات</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>موجه نظام قصير؛ التفاصيل في ملفات تُحمَّل عند الحاجة</td></tr>
<tr><td>تعريفات الأدوات</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>أفضل k من الأدوات المسترجعة، وليس كل أداة متصلة</td></tr>
<tr><td>المعرفة المسترجعة</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>بحث هجين، من 8 إلى 12 مقطعًا معاد ترتيبها</td></tr>
<tr><td>الذاكرة</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>مفلترة حسب المستخدم والأحدثية، مع إزالة التكرار</td></tr>
<tr><td>حالة المحادثة</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>ملخص متجدد بالإضافة إلى آخر عدة أدوار حرفيًا</td></tr>
<tr><td>المفكرة / الخطة</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>سجل ملاحظات واحد يعيد الوكيل كتابته</td></tr>
<tr><td>نتائج الأدوات الحالية</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>اقتطاع المخرجات الكبيرة؛ مسحها بعد الاستخدام</td></tr>
<tr><td>احتياطي المخرجات</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>، بما في ذلك الاستدلال</td></tr>
<tr><td>مساحة الأمان</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>يمتص الارتفاعات المفاجئة؛ يبدأ الضغط قبل بلوغ الحد</td></tr>
<tr><td><strong>الإجمالي</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>احسب باستخدام عدّاد الرموز لدى مزوّدك وسجّل الأرقام لكل مكوّن مع كل تتبّع، بدلاً من التقدير. اكتب الحدود كقواعد قابلة للتنفيذ («اضغط عند 75%»، «على الأكثر 12 مقطعًا مسترجعًا»)، وليس كـ«أبقِ السياق صغيرًا». مساحة الأمان مقصودة: بالنظر إلى تلف السياق، فإن ترك آخر 30% فارغًا أرخص من تصحيح أخطاء ما يحدث عندما يمتلئ. لم ننشر بعد أرقامًا مقيسة لكل مكوّن؛ سجّل أرقامك الخاصة واضبط التخصيصات بناءً عليها.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">أين يتناسب البحث المتجهي في هندسة السياق؟<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>البحث المتجهي هو خطوة «الاختيار» لأي شيء لا يمكنك البحث عنه بمفتاح دقيق. في أنظمة الوكلاء، يظهر في أربعة مواضع، تخدم جميعها الأجزاء الديناميكية الخاصة بكل خطوة من الميزانية أعلاه.</p>
<table>
<thead>
<tr><th>الاستخدام</th><th>ما الذي تتم فهرسته</th><th>الفلتر الذي تحتاجه عادةً</th><th>ملاحظات</th></tr>
</thead>
<tbody>
<tr><td>استرجاع الأدوات</td><td>اسم الأداة + وصفها</td><td>الصلاحيات، مستوى المخاطرة، المستأجر</td><td>أكبر مكسب بعد تجاوز بضع عشرات من الأدوات</td></tr>
<tr><td>استرجاع المعرفة</td><td>مقاطع المستندات والتذاكر والويكي</td><td>المنتج، الإصدار، مستوى الوصول</td><td>البحث الهجين (الكثيف + BM25) يساعد في المعرّفات الدقيقة</td></tr>
<tr><td>استرجاع الذاكرة</td><td>الحقائق والقرارات وملخصات الحلقات</td><td>معرّف المستخدم، النطاق الزمني</td><td>انظر <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقالة ذاكرة الوكيل</a></td></tr>
<tr><td>البحث في الكود</td><td>الدوال ومقاطع الملفات</td><td>المستودع، الفرع، المسار</td><td>يكمل <code translate="no">grep</code> ولا يستبدله</td></tr>
</tbody>
</table>
<p>خاصيتان أهم من السرعة الخام هنا. أولاً، البحث المفلتر: استرجاع الوكلاء يحمل دائمًا نطاقًا (هذا المستخدم، هذا المستأجر، أدوات للقراءة فقط)، ويطبّق <a href="https://milvus.io/docs/filtered-search.md">البحث المفلتر في Milvus</a> فلاتر عددية كجزء من استعلام المتجهات. بالنسبة لذاكرة كل مستخدم على نطاق واسع، يحافظ <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a> و<a href="https://milvus.io/docs/multi_tenancy.md">استراتيجيات تعدد المستأجرين</a> على فصل بيانات كل مستأجر. ثانيًا، الاسترجاع الهجين: يمكن لـ Milvus تشغيل بحث كثيف وبحث متفرق (BM25) في طلب واحد ودمجهما مع معيد ترتيب مثل RRF، كما هو موضح في <a href="https://milvus.io/docs/multi-vector-search.md">البحث الهجين متعدد المتجهات</a>.</p>
<h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">كيف تبني خطوة الاختيار على Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>خطوة الاختيار هي خدمة صغيرة تعمل قبل كل استدعاء للنموذج: إنها تحدد أي الأدوات والمستندات والذكريات تدخل إلى النافذة، وتفرض ميزانية الرموز المذكورة أعلاه. فيما يلي طريقة واحدة لبنائها باستخدام Milvus كمخزن وحيد. إنه تصميم مرجعي، وليس نظامًا خاضعًا لاختبارات قياس الأداء.</p>
<h3 id="Architecture" class="common-anchor-header">البنية</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>بنية مجمّع السياق: في كل خطوة من خطوات الوكيل، يُبنى استعلام من رسالة المستخدم وخطوة الخطة الحالية؛ يسترجع المجمّع الأدوات من مجموعة tool_registry مع مرشح سياسات، والمعرفة من مجموعة knowledge_chunks مع بحث هجين ومطابقة كلمات مفتاحية، والذاكرة من مجموعتي memory_wiki وmemory_events؛ تحافظ خطوة الميزانية على كل مكوّن تحت حد الرموز الخاص به، وترتب الأجزاء الثابتة أولاً، وترسل السياق المجمّع إلى النموذج مع تسجيل عدد الرموز لكل مكوّن</span>
  </span>

<em>الشكل 8. مجمّع سياق على Milvus. مفاهيمي.</em></p>
<p>في كل خطوة، يقوم المجمّع بما يلي:</p><ol>
<li><strong>ينشئ استعلامًا</strong> من أحدث رسالة للمستخدم وخطوة الخطة الحالية للوكيل، وليس من السجل الكامل.</li>
<li><strong>يختار الأدوات</strong> من <code translate="no">tool_registry</code>، وفقًا للسياسة المحددة.</li>
<li><strong>يختار المعرفة</strong> من <code translate="no">knowledge_chunks</code>، حسب المعنى وحسب المعرّف الدقيق.</li>
<li><strong>يختار الذاكرة</strong> من مجموعتي الذاكرة الموصوفتين في <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">ذاكرة الوكيل بعد مقال «الحلم» لأنثروبيك</a>: ابحث في الويكي عن التوجيه، واستخدم grep في سجل الأحداث للوصول إلى التفاصيل.</li>
<li><strong>يطبّق الميزانية</strong>: يُقتطع كل مكوّن إلى الحدّ المخصص له، وتُرتَّب الأجزاء الثابتة أولًا حتى يعمل التخزين المؤقت للبادئة، وتُسجَّل أعداد الرموز لكل مكوّن ضمن التتبّع.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">المخطط</h3><p><code translate="no">tool_registry</code>، صف واحد لكل أداة قابلة للاستدعاء:</p><table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>اسم الخادم مع اسم الأداة، بحيث تؤدي إعادة تسجيل الخادم إلى تحديث أو إدراج (upsert) بدلاً من التكرار</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>خادم MCP أو مجموعة الدوال التي تنتمي إليها الأداة</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR، مع تمكين المحلل والمطابقة</td><td>الاسم بالإضافة إلى الوصف؛ مدخلات لمطابقة BM25 والكلمات المفتاحية</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>تضمين (Embedding) للوصف</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>يتم توليده بواسطة <a href="https://milvus.io/docs/full-text-search.md">دالة BM25</a> في ميلفوس</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> أو <code translate="no">write</code>؛ مرشح السياسة الرئيسي</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>مصفوفة من VARCHAR</td><td>أدوار الوكلاء أو المستأجرين الذين يُسمح لهم برؤية الأداة</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>إيقاف تشغيل الأداة دون حذفها</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>الرموز (Tokens) التي يكلفها التعريف الكامل في المطالبة (Prompt)، ويُحتسب مرة واحدة عند التسجيل</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>تعريف الأداة الكامل المُمرَّر إلى النموذج</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>، صف واحد لكل جزء من التوثيق أو التذاكر أو الكود:</p><table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>معرف المستند بالإضافة إلى موضع المقطع</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>أين جاء المقطع، للاستشهادات وإعادة الاستيعاب</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>عوامل تصفية النطاق؛ تبقى الإصدارات القديمة قابلة للبحث ولكن خارج النتائج الافتراضية</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>من يمكنه رؤيته؛ يتم تصفيته في كل استعلام</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR، مع تمكين المحلل والمطابقة</td><td>المقطع؛ مدخل إلى BM25 ومطابقة الكلمات المفتاحية</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>متجهات</td><td>التضمين وBM25 للبحث الهجين</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>مصفوفة من VARCHAR</td><td>أكواد الأخطاء وأرقام التذاكر وأسماء الرموز المستخرجة عند الاستيعاب، للبحث الدقيق</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>الرموز التي يكلفها المقطع، محسوبة عند الاستيعاب</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>الحداثة، لكسر التعادل وفحوصات المحتوى القديم</td></tr>
</tbody>
</table>
<p>حقلان يقومان بمعظم العمل. <strong><code translate="no">token_count</code> و<code translate="no">token_cost</code></strong> يسمحان للمُجمِّع بملء الميزانية عن طريق جمع الأرقام المخزنة بدلاً من تحليل المرشحين إلى رموز في كل استدعاء. <strong>حقول السياسة</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) تحوّل الأذونات إلى <a href="https://milvus.io/docs/filtered-search.md">بحث مُصفّى</a>: خطوة تشخيصية تعتمد على التصفية حسب <code translate="no">risk == "read"</code> لا ترى أداة الكتابة أبدًا، مهما كان وصفها مشابهًا. بالنسبة للعديد من المستأجرين، فإن <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a> على حقل المستأجر و<a href="https://milvus.io/docs/multi_tenancy.md">استراتيجيات تعدد المستأجرين</a> يبقيان بيانات كل مستأجر منفصلة.</p>
<h3 id="Write-path" class="common-anchor-header">مسار الكتابة</h3><ul>
<li><strong>الأدوات</strong> تُكتب عندما يتصل خادم MCP أو يتغير. يُضمّن المُجمِّع الاسم والوصف، ويحسب رموز التعريف الكامل، ويقوم بالتحديث أو الإدراج حسب <code translate="no">tool_id</code>. التسجيل نادر الحدوث، لذا فإن هذا غير مكلف.</li>
<li><strong>المعرفة</strong> يتم استيعابها عبر خط أنابيب: تقسيم إلى مقاطع، تضمين، عد الرموز، إدراج. أول تحميل كبير يكون أسرع كاستيراد مجمّع (<a href="https://milvus.io/docs/integrate_with_spark.md">موصل Spark</a> يكتب Parquet ويستورده)؛ التحديثات اللاحقة هي إدراجات أو تحديثات حسب <code translate="no">chunk_id</code>.</li>
<li><strong>الذاكرة</strong> يكتبها الوكيل أثناء عمله، في سجل أحداث للإلحاق فقط، ويتم تنظيمه دون اتصال. هذا التصميم مغطى في <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقال الذاكرة</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">مسار القراءة: ما يحدث في كل خطوة</h3><ol>
<li><strong>الأدوات.</strong> قم بتشغيل <a href="https://milvus.io/docs/multi-vector-search.md">بحث هجين</a> (تضمين كثيف بالإضافة إلى BM25، مدمج مع RRF) على <code translate="no">tool_registry</code>، مع التصفية حسب <code translate="no">enabled</code> و<code translate="no">risk</code> والدور. مرّر عبر النتائج بالترتيب وأضف الأدوات بينما يظل مجموع <code translate="no">token_cost</code> أقل من ميزانية الأدوات (4000 رمز في المثال أعلاه). قم دائمًا بتضمين أداة ميتا صغيرة واحدة <code translate="no">search_tools</code>، حتى يتمكن الوكيل من طلب المزيد من الأدوات عندما تخفق النتائج الأعلى.</li>
<li><strong>المعرفة.</strong> قم بتشغيل بحث هجين على <code translate="no">knowledge_chunks</code>، مع التصفية حسب المنتج والإصدار ومستوى الوصول. عندما يحتوي الطلب على معرّف دقيق (رمز خطأ، اسم دالة، رقم تذكرة)، قم أيضًا بتشغيل بحث حرفي، حتى لا يضيع المقطع الذي يحتوي عليه أبدًا بسبب إعادة صياغة تحصل على درجة أعلى. المطابقة البسيطة للكلمات المفتاحية <a href="https://milvus.io/docs/keyword-match.md">ليست كافية وحدها</a>: يمكن للمحلل تقسيم <code translate="no">PAY-1042</code> إلى <code translate="no">pay</code> و<code translate="no">1042</code> ومطابقة أي من الرمزين. استخرج المعرّفات في <a href="https://milvus.io/docs/array_data_type.md">حقل مصفوفة</a> <code translate="no">identifiers</code> عند الاستيعاب وصفِّ عليه، أو استخدم <a href="https://milvus.io/docs/phrase-match.md">مطابقة العبارات</a> أو نمط <code translate="no">LIKE</code> على النص المفهرس بـ NGRAM. أعد الترتيب، ثم أضف المقاطع بينما يظل مجموع <code translate="no">token_count</code> أقل من ميزانية المعرفة.</li>
<li><strong>الذاكرة.</strong> ابحث في Wiki الذاكرة عن الموضوع ذي الصلة، ثم افحص سجل الأحداث داخل الأحداث التي تستشهد بها تلك الصفحة، ضمن ميزانية الذاكرة.</li>
<li><strong>التجميع.</strong> ضع التعليمات وتعريفات الأدوات أولاً، لأنها الأقل تغييرًا، ثم المعرفة والذاكرة وحالة المحادثة والمسودة. سجّل عدد الرموز لكل مكوّن مع التتبع.</li>
<li><strong>اضغط إذا لزم الأمر.</strong> إذا تجاوز الإجمالي حد الضغط (75% من النافذة في المثال)، فامسح نتائج الأدوات المستهلكة أولاً، ثم لخّص الجولات الأقدم.</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>مثال عملي لملء ميزانية أدوات تبلغ 4000 رمز: البحث الهجين يرتّب الأدوات للقراءة فقط، أداة الكتابة تُزال بواسطة عامل التصفية، المُجمِّع يضيف تكاليف الرموز المخزنة حسب الترتيب ويتوقف قبل الأداة التي قد تتجاوز 4000، فيرسل ست أدوات مجموعها 3850 رمزًا بالإضافة إلى أداة search_tools meta-tool</span>
  </span>

<em>الشكل 9. ملء ميزانية الأدوات من تكاليف الرموز المخزنة. أرقام توضيحية.</em></p>
<p>النمط نفسه يغطي البحث في الكود: فهرسة الدوال وقطع الملفات مع المستودع والفرع والمسار كعوامل تصفية، واستخدام مطابقة الكلمات المفتاحية لأسماء الرموز. بالنسبة للكود المنظم، ما زالت فهارس الرموز وgrep العادي هي الخطوة الأولى الأقل تكلفة؛ البحث الدلالي يستحق مكانه في المستودعات الكبيرة أو غير المألوفة. ملخصنا لأدوات مفتوحة المصدر لإدارة سياق Claude Code يقارن بين النهجين.</p>
<p><strong>لماذا استرجاع الأدوات أصلًا؟</strong> مع اثنتي عشرة أداة يمكنك إرسالها جميعًا. يستحق هذا النمط العناء بمجرد أن تدفعك خوادم MCP المتصلة إلى عشرات أو مئات الأدوات، وهو مصدر نتائج الارتباك أعلاه. لم نُجرِ بعد معيار اختيار الأدوات الخاص بنا، لذا فإن أرقام RAG-MCP أعلاه هي أفضل مرجع عام لحجم التأثير.</p><h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">قائمة تحقق لهندسة السياق في الإنتاج<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>سجّل السياق المُجمَّع لكل استدعاء نموذج، مع عدد الرموز لكل مكوّن.</li>
<li>خصّص ميزانية لكل مكوّن؛ وركّز المحتوى جيدًا تحت حجم النافذة.</li>
<li>ضَع المحتوى المستقر أولًا لكي يعمل التخزين المؤقت للبادئة.</li>
<li>استرجع الأدوات والمستندات والذكريات في كل خطوة، مع فلاتر نطاق.</li>
<li>امسح نتائج الأدوات المستهلكة؛ وانقل المخرجات الكبيرة خارج النافذة مع الاحتفاظ بمرجع.</li>
<li>تحقق قبل الكتابة إلى الملاحظات أو الذاكرة، واحتفظ بالمصدر.</li>
<li>ادفع الاستكشاف المزعج إلى الوكلاء الفرعيين.</li>
<li>صنّف الفشل (تعفن، تسمم، تشتيت، ارتباك، تصادم) قبل تغيير التعليمات.</li>
</ol>
<p>الوكلاء الذين يعملون عبر جلسات متعددة يحتاجون أيضًا إلى ذاكرة دائمة، وهي مشكلة تخزين بقدر ما هي مشكلة سياق. <strong><a href="https://cloud.zilliz.com/signup">ابنِ خطوة الاختيار وذاكرة الوكيل على Zilliz Cloud — الطبقة المجانية</a></strong>، أو شغّل <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> محليًا عبر Docker.</p>
<h2 id="FAQ" class="common-anchor-header">الأسئلة الشائعة<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">ما هي هندسة السياق بعبارات بسيطة؟</h3><p>هندسة السياق هي اختيار ما يراه نموذج الذكاء الاصطناعي في كل مرة يتم استدعاؤه. بالنسبة للوكيل، يعني ذلك اختيار التعليمات، وتعريفات الأدوات، والمستندات المسترجعة، والذكريات، وسجل المحادثة، والملاحظات التي تدخل في نافذة السياق، واستبعاد كل شيء آخر. الهدف هو منح النموذج معلومات كافية لنجاح الخطوة التالية دون إغراقه برموز غير ذات صلة أو متناقضة.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">هل تحل هندسة السياق محل هندسة التلقين؟</h3><p>لا. هندسة التلقين جزء من هندسة السياق. ما زلت بحاجة إلى تعليمات واضحة ومنظمة جيدًا، لكن في أنظمة الوكلاء عادةً ما تشكل التعليمات حصة صغيرة من الرموز. معظم السياق يتكون من تعريفات الأدوات والبيانات المسترجعة والسجل، لذا فإن معظم مشكلات الجودة تنبع مما يتم اختياره والاحتفاظ به، وهو الجزء الخاص بهندسة السياق من المهمة.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">ما هو تعفن السياق؟</h3><p>تآكل السياق هو انخفاض دقة نموذج اللغة الكبير (LLM) مع زيادة طول المدخلات، حتى عندما تبقى المهمة بسيطة. صاغت شركة Chroma هذا المصطلح في تقرير تقني صدر في يوليو 2025، اختبرت فيه 18 نموذجًا ووجدت أن الأداء يصبح أقل موثوقية مع المدخلات الأطول ومع المحتوى المشتِّت. الدرس العملي هنا هو إرسال عدد أقل من الرموز الأكثر صلة، بدلاً من الاعتماد على نافذة سياق كبيرة. نتعمق أكثر في مقال <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">إبقاء وكلاء الذكاء الاصطناعي على أرض صلبة</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">ما حجم سياق الوكيل الذي ينبغي أن يكون؟</h3><p>حدِّد الحجم وفقًا للميزانية، وليس وفقًا للحد الأقصى للنموذج. نقطة البداية العملية هي تخصيص حدود صريحة للرموز لكل مكوّن (التعليمات، الأدوات، المعرفة المسترجعة، الذاكرة، السجل، الملاحظات، المخرجات)، وتفعيل الضغط (compaction) عند حوالي 70-80% من النافذة، مع إبقاء الباقي كمساحة احتياطية. ثم قِس العدد الفعلي للرموز لكل مكوّن في التتبعات واضبط الأمور بناءً على ذلك.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">كيف تساعد قاعدة البيانات المتجهية في هندسة السياق؟</h3><p>تتولى قاعدة البيانات المتجهية خطوة "الاختيار" للمحتوى الذي لا يمكن البحث عنه باستخدام مفتاح دقيق. فهي تسترجع الأدوات القليلة ذات الصلة، أو أجزاء المستندات، أو مقاطع التعليمات البرمجية، أو الذكريات الخاصة بالخطوة الحالية، بعد تصفيتها حسب المستخدم أو المستأجر (tenant) أو الصلاحية، بحيث لا يصل إلى النموذج سوى هذه العناصر فقط. وهذا يُبقي الأجزاء الديناميكية من السياق صغيرة، مما يعالج مشكلتي تشوش السياق وتآكله.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">هل ينبغي أن أستخدم الوكلاء الفرعيين أم الضغط للمهام الطويلة؟</h3><p>استخدم الضغط (compaction) عندما يكبر سجل وكيل واحد لكن العمل يظل في مسار واحد؛ فهو يحافظ على الاستمرارية على حساب بعض التفاصيل. واستخدم الوكلاء الفرعيين عندما تكون للمهمة أجزاء قابلة للفصل، مثل البحث في قاعدة برمجية أو قراءة العديد من المستندات، لأن كل وكيل فرعي يستكشف في نافذة نظيفة ويعيد فقط نتيجة مختصرة. العديد من الوكلاء في بيئات الإنتاج يستخدمون الطريقتين معًا.</p>
