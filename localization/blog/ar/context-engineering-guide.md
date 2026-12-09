---
id: context-engineering-guide.md
title: 'هندسة السياق لوكلاء الذكاء الاصطناعي: دليل عملي'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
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
  <context engineering explained: how it differs from prompt engineering, why
  agent context fails, a token budget, and how to build the select step on
  Milvus.>
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>هندسة السياق هي العمل المتمثل في تحديد الرموز (tokens) التي يراها نموذج اللغة الكبير (LLM) في كل استدعاء: التعليمات، تعريفات الأدوات، المعرفة المسترجعة، الذاكرة، حالة المحادثة، والملاحظات. تعمل هندسة التلقين على ضبط صياغة تعليمة واحدة؛ بينما تبني هندسة السياق النظام الذي يجمع ويقتطع ويحدّث كل ما حولها، خطوة بخطوة، ضمن ميزانية رموز ثابتة.</strong></p>
<p><em>آخر تحديث: نوفمبر 2026</em></p>
<p>الوكيل (Agent) الذي يعمل على 50 خطوة يقوم بـ 50 استدعاءً للنموذج، لكلٍّ منها سياق مختلف. العديد من حالات فشل الوكلاء لا سببها «النموذج ليس ذكيًا بما يكفي» بل «لقد عُرضت على النموذج أشياء خاطئة»: 40 مخططًا لأدوات لم يكن بحاجة إليها، أو خطأً قديمًا من الخطوة 3، أو ملخصًا أسقط القيد الوحيد المهم. يغطي هذا الدليل ما يدخل في سياق الوكيل، وكيف يفشل، والإصلاحات، وميزانية رموز عملية، وكيفية بناء خطوة الاختيار على <a href="https://milvus.io/docs/quickstart.md">ميلفوس</a>: المخطط، ومسار الكتابة، ومسار القراءة لكل خطوة.</p>
<p><strong>الخلاصات الرئيسية</strong></p>
<ul>
<li>تحدد هندسة السياق <em>ما يراه النموذج</em>؛ وتحدد هندسة التلقين <em>كيف تُصاغ تعليمة واحدة</em>. الأولى تتضمن الثانية.</li>
<li>السياق الأطول ليس مجانيًا. قاست Chroma انخفاض الدقة مع نمو المدخلات عبر 18 نموذجًا، حتى في المهام البسيطة (<a href="https://www.trychroma.com/research/context-rot">Chroma، يوليو 2025</a>).</li>
<li>فشل السياق الرديء يظهر بأنماط مسماة: التعفن، التسمم، التشتت، الارتباك، والتصادم. لكلٍّ إصلاح مختلف.</li>
<li>معظم التقنيات تندرج تحت أربع حركات: كتابة السياق خارجًا، إعادة تحديده، ضغطه، أو عزله في نافذة منفصلة.</li>
<li>امنح كل مكوّن ميزانية رموز واترك هامش أمان. الاسترجاع (الأدوات، المستندات، الذاكرة، التعليمات البرمجية) هو الوسيلة التي تُبقي بها الأجزاء الديناميكية صغيرة.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">ما هي هندسة السياق؟<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>هندسة السياق هي ممارسة تنظيم مجموعة الرموز الكاملة التي يتلقاها نموذج اللغة الكبير وقت الاستدلال (inference) بحيث تكون الخطوة التالية مرجحة النجاح. تصفها Anthropic بأنها استراتيجيات «لتنظيم والحفاظ على المجموعة المثلى من الرموز» أثناء الاستدلال (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic، 29 سبتمبر 2025</a>).</p>
<p>انتشر المصطلح في يونيو 2025. الرئيس التنفيذي لشركة Shopify، توبي لوتكي، <a href="https://x.com/tobi/status/1935533422589399127">كتب</a> أنه يفضّل «هندسة السياق» على هندسة التلقين لأنها تسمّي المهارة الأساسية بدقة أفضل: إعطاء النموذج كل ما يحتاجه لكي تكون المهمة قابلة للحل بشكل معقول. أندريه كارباثي <a href="https://x.com/karpathy/status/1937902205765607626">وافق</a> بعد أسبوع، واصفًا تطبيقات نماذج اللغة الكبيرة الصناعية بأنها تملأ نافذة السياق بالمعلومات الصحيحة تمامًا للخطوة التالية.</p>
<p>إنها أكثر أهمية للوكلاء منها لروبوتات الدردشة بسبب الحلقة: الوكيل يجمع السياق في كل استدعاء أداة، وكل نتيجة أداة تصبح مدخلًا للاستدعاء التالي. كل ما تسمح بدخوله يتراكم.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>مقارنة: هندسة التلقين تضبط استدعاءً واحدًا (التعليمة، النموذج، الإجابة)؛ بينما تعيد هندسة السياق بناء السياق في كل خطوة من خطوات حلقة الوكيل، حيث تبقى التعليمات ثابتة، وتُعاد إعادة اختيار الأدوات والمعرفة والذاكرة في كل خطوة، وتُضاف كل نتيجة أداة إلى حالة الخطوة التالية.</span>
  </span>

<em>الشكل 1. استدعاء واحد مقابل سياق يُعاد بناؤه في كل خطوة. مخطط مفاهيمي.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">هندسة السياق مقابل هندسة التلقين: ما الفرق؟<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تعمل هندسة التلقين على تحسين نص التعليمة. تعمل هندسة السياق على تحسين المدخلات بالكامل والنظام الذي ينتجها. ما زلت تكتب تلقينات جيدة داخل نظام مبني على هندسة السياق؛ فقط تتوقف عن توقع أن يحمل التلقين معلومات لا يمكنه استيعابها.</p>
<table>
<thead>
<tr><th></th><th>هندسة التلقين</th><th>هندسة السياق</th></tr>
</thead>
<tbody>
<tr><td>السؤال الأساسي</td><td>كيف ينبغي أن أصيغ هذا؟</td><td>ما الذي ينبغي أن يراه النموذج في هذه الخطوة؟</td></tr>
<tr><td>وحدة العمل</td><td>تلقين أو قالب واحد</td><td>كل استدعاء للنموذج في تشغيل متعدد الخطوات</td></tr>
<tr><td>المدخلات الرئيسية</td><td>التعليمات، الأمثلة، تنسيق المخرجات</td><td>التعليمات + الأدوات + البيانات المسترجعة + الذاكرة + التاريخ + الملاحظات</td></tr>
<tr><td>الفشل النموذجي</td><td>تعليمة غامضة أو غير محددة</td><td>حقيقة مفقودة، رموز غير ذات صلة، حالة قديمة أو متناقضة</td></tr>
<tr><td>الأدوات التي تستخدمها</td><td>قوالب التلقين، أمثلة قليلة (few-shot)، تقييمات</td><td>الاسترجاع، البحث المتجهي، أدوات التلخيص، مخازن الذاكرة، الوكلاء الفرعيون، عدادات الرموز، التتبعات</td></tr>
<tr><td>كيف تصحح الأخطاء</td><td>أعد كتابة التلقين وأعد تشغيله</td><td>افحص السياق المُجمّع في تتبّع، ثم أصلح خط الأنابيب الذي بناه</td></tr>
</tbody>
</table>
<p>قاعدة عامة: إذا كانت المهمة قابلة للحل بمعلومات يمكنك لصقها في تلقين واحد، فإن هندسة التلقين كافية. بمجرد أن يحتاج الوكيل إلى معرفة خارجية، أو استمرارية عبر الأدوار، أو أدوات أكثر مما يتسع له السياق بارتياح، ينتقل عنق الزجاجة إلى السياق.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">ما الذي يدخل في نافذة سياق الوكيل؟<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تحتوي نافذة سياق الوكيل على ستة أجزاء، بالإضافة إلى مساحة محجوزة للإجابة. بعضها ثابت لا يتغير إلا نادرًا؛ والباقي يُجمَّع في كل خطوة عبر الكود الخاص بك.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>مخطط لنافذة سياق الوكيل: ملفات التلقين، سجل الأدوات، فهرس المعرفة، مخزن الذاكرة، سجل الجلسة، ومخزن الملاحظات تغذي ست كتل متراصة في النافذة (التعليمات، تعريفات الأدوات، المعرفة المسترجعة، الذاكرة، حالة المحادثة، المسودة) مع مساحة مخرجات محجوزة في الأسفل.</span>
  </span>

<em>الشكل 2. الأجزاء الستة لسياق الوكيل ومصدر كل جزء. الأجزاء الملونة بالتركواز تُقدَّم عادةً عبر فهرس متجهات.</em></p>
<ol>
<li><strong>التعليمات.</strong> تلقين النظام، الدور، القواعد، تنسيق المخرجات، وملفات المشروع مثل <code translate="no">AGENTS.md</code> أو <code translate="no">CLAUDE.md</code>. ثابتة عبر الجلسة، لذا ضعها أولًا: مقدمو الخدمة الذين يدعمون التخزين المؤقت للتلقين يعيدون استخدام بادئة لم تتغير.</li>
<li><strong>تعريفات الأدوات.</strong> الاسم والوصف ومخطط JSON لكل أداة قابلة للاستدعاء. من السهل التقليل من شأنها: اربط عددًا من خوادم MCP وسترسل عشرات المخططات في كل استدعاء.</li>
<li><strong>المعرفة المسترجعة.</strong> التوثيق، التذاكر، مقاطع التعليمات البرمجية، صفوف قاعدة البيانات التي جُلبت لهذه الخطوة.</li>
<li><strong>الذاكرة.</strong> الحقائق والتفضيلات التي تدوم بعد الجلسة: ما قرره المستخدم الأسبوع الماضي، والأسلوب الذي فشل سابقًا. نغطي جانب التخزين في <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">ذاكرة الوكلاء بعد مقال أنثروبيك «الحلم»</a>.</li>
<li><strong>حالة المحادثة.</strong> أدوار المستخدم، رسائل الوكيل نفسها، استدعاءات الأدوات، ونتائج الأدوات. هذا هو الجزء الذي ينمو في كل دور.</li>
<li><strong>المسودة.</strong> خطة الوكيل، قائمة المهام، وملاحظات العمل، ويُفضَّل الاحتفاظ بها كسجل واحد يمكنه إعادة كتابته بدلًا من أن تكون متناثرة عبر التاريخ.</li>
</ol>
<p>المساحة المتبقية هي لمخرجات النموذج، بما في ذلك أي رموز استدلال. لا تخطط أبدًا لملء النافذة بنسبة 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">لماذا تفشل السياقات الطويلة؟<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تفشل السياقات الطويلة لأن النماذج لا تستخدم كل رمز بالتساوي، ولأن الرموز السيئة، بمجرد دخولها النافذة، تظل تؤثر في الخطوات اللاحقة. خمسة أنماط فشل مسماة تغطي معظم ما يحدث خطأ.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>خمس بطاقات تصف أنماط فشل السياق: تعفن السياق (تنخفض الدقة مع نمو المدخلات)، التسمم، التشتت، الارتباك، والتصادم، ولكل منها مثال وإصلاح.</span>
  </span>

<em>الشكل 3. تعفن السياق هو التأثير العام للطول؛ أما الأنماط الأربعة الأخرى فتصف نوع الرمز الرديء الذي دخل.</em></p>
<p><strong>تعفن السياق.</strong> يأتي المصطلح من التقرير الفني لـ Chroma بعنوان <a href="https://www.trychroma.com/research/context-rot"><em>تعفن السياق: كيف تؤدي زيادة رموز الإدخال إلى التأثير على أداء نماذج اللغة الكبيرة</em></a> (Hong, Troynikov, Huber؛ 14 يوليو 2025). عبر 18 نموذجًا، أصبح الأداء أقل موثوقية مع نمو طول الإدخال، حتى في مهام الاسترجاع البسيطة. جعلت عوامل التشتيت الأمر أسوأ، وفي LongMemEval حصل كل نموذج على درجة أعلى مع تلقين مركّز يبلغ نحو 300 رمز مقارنة بالتلقين الكامل الذي يبلغ نحو 113 ألف رمز. نتيجة أقدم تشير إلى الاتجاه نفسه: النماذج تسترجع المعلومات في بداية الإدخال الطويل ونهايته بشكل أفضل من وسطه (<a href="https://arxiv.org/abs/2307.03172">Liu وآخرون، «فقدان في المنتصف»، 2023</a>). لنظرة أعمق حول سبب حدوث التعفن واستراتيجيات الاسترجاع ضده، انظر <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">إبقاء الوكلاء الذكيين مستندين إلى الواقع: استراتيجيات هندسة السياق التي تمنع تعفن السياق</a>.</p>
<p>الأسماء الأربعة الأخرى تأتي من منشور درو برونيغ <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>كيف تفشل السياقات الطويلة</em></a> (22 يونيو 2025)، والذي ينسب إلى تقرير DeepMind Gemini 2.5 الفضل في لفت الانتباه إلى التسمم:</p>
<ul>
<li><strong>تسمم السياق.</strong> هلوسة أو حقيقة خاطئة تدخل إلى السياق ويتم الاستشهاد بها مرارًا وتكرارًا. سعى وكيل بوكيمون Gemini 2.5 إلى أهداف مستحيلة بعد أن دخلت معلومات مضللة حول حالة اللعبة إلى ملاحظاته.</li>
<li><strong>تشتت السياق.</strong> ينمو التاريخ حتى يعتمد النموذج عليه بدلًا من تدريبه، فيكرر إجراءات سابقة. يستشهد برونيغ بوكيل Gemini بعد نحو 100 ألف رمز (تجربة غير موثقة) ودراسة من Databricks حيث بدأت صحة Llama 3.1 405b في الانخفاض عند نحو 32 ألف رمز.</li>
<li><strong>ارتباك السياق.</strong> المحتوى الزائد عن الحاجة، غالبًا عدد كبير جدًا من الأدوات، يخفض جودة الإجابة. في إحدى الدراسات التي يستشهد بها، فشل نموذج Llama 3.1 8b المكمم في مهمة مع توفر 46 أداة ونجح في إنجازها مع 19 أداة.</li>
<li><strong>تصادم السياق.</strong> تتعارض أجزاء السياق مع بعضها، عادةً محاولة خاطئة مبكرة إلى جانب معلومة صحيحة لاحقة. عندما قسم باحثون من Microsoft وSalesforce استدلالات المعايير عبر عدة أدوار، انخفض الأداء بمتوسط 39% (<a href="https://arxiv.org/abs/2505.06120">Laban وآخرون، 2025</a>).</li>
</ul>
<p>تعامل مع هذه الأنماط كمفردات تصحيح أخطاء: افتح التتبّع، واقرأ السياق الدقيق للخطوة الفاشلة، وحدد أيًا من الأنماط الخمسة تراه.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">تقنيات هندسة السياق الفعّالة<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تقريبًا كل تقنية تفعل واحدًا من أربعة أمور: كتابة السياق خارج النافذة، أو اختياره للعودة إليها، أو ضغطه، أو عزله في نافذة منفصلة. هذا التصنيف مستمد من مقالة LangChain <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>هندسة السياق للوكلاء</em></a> (2 يوليو 2025)؛ ويصف دليل Anthropic المجموعة نفسها بأنها الانضغاط، وتدوين الملاحظات، والوكلاء الفرعيون، والاسترجاع في الوقت المناسب.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>خريطة من أربعة أعمدة للتقنيات: كتابة (ملاحظات منظمة، كتابات في الذاكرة، مخرجات أدوات منقولة خارج النافذة، ملفات قواعد)، اختيار (تحميل في الوقت المناسب، استرجاع المعرفة والأدوات والذاكرة والكود)، ضغط (انضغاط، مسح نتائج الأدوات، اقتطاع، مرشحات إخراج)، عزل (وكلاء فرعيون، صناديق رمل، حقول حالة، نطاق لكل مستأجر)، مع أنماط الفشل التي يعالجها كل منها.</span>
  </span>

<em>الشكل 4. تقنيات مجمعة حسب ما تفعله بنافذة السياق. العناصر التركوازية هي أعباء عمل قاعدة بيانات المتجهات.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">الاسترجاع والتحميل في الوقت المناسب (اختيار)</h3><p>أبقِ مراجع خفيفة في السياق، مثل مسارات الملفات أو المعرّفات أو استعلامات البحث، وحمّل المحتوى فقط عندما يحتاج إليه الوكيل. وكلاء البرمجة يفعلون ذلك باستخدام <code translate="no">grep</code> وقراءة الملفات. بالنسبة لأي شيء لا يمكن الوصول إليه بالاسم الدقيق (مستند تصميم يناقش «تحديد المعدل» دون استخدام مصطلح البحث الخاص بك، أو ذاكرة من ثلاثة أسابيع مضت، أو الأداة الصحيحة بين 200 أداة)، فأنت بحاجة إلى استرجاع دلالي: قم بتضمين الاستعلام، وابحث في فهرس، وضع أفضل النتائج القليلة في السياق. الاسترجاع الهجين الذي يجمع بين المتجهات الكثيفة و<a href="https://milvus.io/docs/full-text-search.md">البحث النصي الكامل BM25</a> يلتقط كلاً من إعادة الصياغة والمعرفات الدقيقة.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">الانضغاط والتلخيص (ضغط)</h3><p>عندما يقترب سجل المحادثة من عتبة معينة، لخّصه واستمر من الملخص. توصي Anthropic بالبدء بأخف شكل: مسح نتائج الأدوات القديمة التي تصرف الوكيل بناءً عليها بالفعل. الانضغاط يفقد بعض المعلومات، والملخص السيئ يمكن أن يسمم كل خطوة لاحقة، لذا أبقِ الجولات الأخيرة حرفيًا، واحفظ القرارات والأسئلة المفتوحة صراحة، واختبر موجه الملخص الخاص بك مقابل سجلات التتبع بالطريقة نفسها التي تختبر بها أي شيء آخر.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>قبل الانضغاط وبعده: عند حد 75% تحتوي النافذة على تعليمات، ومعرفة، وجولات أقدم طويلة حرفية، ونتائج أدوات مستخدمة بالفعل؛ بعد مسح نتائج الأدوات المستهلكة وتلخيص الجولات الأقدم، تحتوي على ملخص قصير للقرارات والأسئلة المفتوحة، ومراجع للنتائج الممسوحة، والجولات الأخيرة حرفيًا، ومساحة خالية.</span>
  </span>

<em>الشكل 5. الانضغاط، الخطوة الأخف أولاً. الارتفاعات توضيحية فقط.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">الوكلاء الفرعيون والعزل (عزل)</h3><p>سلّم مهمة مركزة إلى وكيل فرعي له نافذة نظيفة خاصة به، واطلب منه إرجاع نتيجة مكثفة فقط. تشير Anthropic إلى أن الوكلاء الفرعيين الذين يستكشفون بعشرات الآلاف من الرموز يعيدون عادةً من 1000 إلى 2000 رمز إلى الوكيل الرئيسي. العزل هو أقوى علاج للتصادم: المحاولات الفاشلة تبقى في نافذة الوكيل الفرعي ولا تصل أبدًا إلى النافذة الرئيسية. الثمن هو إجمالي رموز أكبر وخطر فقدان التفاصيل عند تسليم المهمة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>وكيل رئيسي يرسل مهام مركزة إلى ثلاثة وكلاء فرعيين (ابحث في قاعدة الكود، اقرأ مستندات التصميم، أعد إنتاج الفشل)؛ يستكشف كل منهم في نافذته الخاصة بعشرات الآلاف من الرموز ويعيد نتيجة من 1000 إلى 2000 رمز، وبالتالي لا تصل الطرق المسدودة أبدًا إلى نافذة الوكيل الرئيسي.</span>
  </span>

<em>الشكل 6. العزل باستخدام الوكلاء الفرعيين.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">اختيار الأدوات عبر الاسترجاع (اختيار)</h3><p>بدلاً من إرسال كل مخطط أداة في كل استدعاء، قم بفهرسة أوصاف الأدوات واسترجع القلة التي تطابق الطلب الحالي. ذكر بحث RAG-MCP أن دقة اختيار الأدوات بلغت 43.13% مقابل خط أساس 13.62% عندما كانت قائمة الأدوات الكاملة في الموجّه، مع خفض رموز الموجّه بأكثر من النصف (<a href="https://arxiv.org/abs/2505.03275">غان وسون، مايو 2025</a>). اجمع التطابق الدلالي مع عوامل تصفية صارمة: الصلاحيات، المستأجر، مستوى المخاطر. التصميم أدناه يوضح كيف.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">ملاحظات منظمة (كتابة)</h3><p>دع الوكيل يحتفظ بخطته وملاحظات العمل خارج النافذة ويعيد قراءتها عند الحاجة. الملاحظات تنجو من الانضغاط، وتصبح المسودة سجلًا صغيرًا يعيد الوكيل كتابته بدلاً من سجل نصي يتضخم باستمرار. بالنسبة للذاكرة التي يجب أن تستمر عبر الجلسات، اكتب الحقائق الدائمة في مخزن مع توثيق المصدر (من، ومتى، ومن أي مصدر) حتى يمكن العثور على ملاحظة خاطئة وإزالتها. <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقالنا عن ذاكرة الوكلاء</a> يعرض تصميم Milvus لذلك: سجل أحداث إلحاقي فقط وويكي منسقة يعاد بناؤها دون اتصال.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">مطابقة التقنيات مع أنماط الفشل</h3><table>
<thead>
<tr><th>العرض في سجل التتبع</th><th>نمط الفشل المحتمل</th><th>أول شيء لتجربته</th></tr>
</thead>
<tbody>
<tr><td>تم اختيار أداة خاطئة، أو أداة مختلقة من اسم مشابه</td><td>الالتباس</td><td>استرجع أفضل k من الأدوات؛ وشدد أوصاف الأدوات</td></tr>
<tr><td>الوكيل يكرر إجراءً قام بتجربته بالفعل</td><td>التشتت</td><td>امسح نتائج الأدوات المستهلكة؛ والجأ إلى الانضغاط مبكرًا</td></tr>
<tr><td>يستشهد الوكيل بـ«حقيقة» جاءت من خطأ سابق له</td><td>التسمم</td><td>تحقق قبل كتابة الملاحظات أو الذاكرة؛ وأعد التشغيل من ملخص نظيف</td></tr>
<tr><td>الإجابة النهائية تخلط تخمينًا خاطئًا مبكرًا مع أدلة لاحقة</td><td>التصادم</td><td>اشذ المحاولات الفاشلة؛ وادفع بالاستكشاف إلى وكيل فرعي</td></tr>
<tr><td>الجودة تنخفض كلما طالت الجلسة، دون وجود عنصر سيء واحد محدد</td><td>الاضمحلال</td><td>اخفض عتبة الانضغاط؛ واسترجع عددًا أقل من المقاطع الأفضل</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">كيف تخصص ميزانية للرموز عبر نافذة السياق<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>امنح كل مكوّن ميزانية رموز صريحة، وقِس الأداء مقابلها في كل استدعاء، واحتفظ بهامش أمان للإخراج والقفزات المفاجئة. بدون ميزانية، فإن الأجزاء التي تنمو (نتائج الأدوات وسجل المحادثة) تزاحم بصمت الأجزاء المهمة (التعليمات والأدلة المسترجعة).</p>
<p>إليك مثال محلول لنافذة سعتها 128 ألف رمز. التخصيصات هي نقطة بداية لتعديلها من سجلات التتبع الخاصة بك، وليست قيمًا مثالية مقاسة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>شريط مكدس بمقياس حقيقي لنافذة سعتها 128 ألف رمز: تعليمات 2K، تعريفات الأدوات 4K، معرفة مسترجعة 24K، ذاكرة 3K، حالة محادثة 16K، مسودة 3K، نتائج أدوات حالية 20K، احتياطي إخراج 16K و40K هامش أمان، مع حد انضغاط عند 96K.</span>
  </span>

<em>الشكل 7. ميزانية رموز توضيحية، مرسومة بمقياس حقيقي. يبدأ الانضغاط عند 75% من النافذة.</em></p>
<table>
<thead>
<tr><th>المكوّن</th><th style="text-align:right">الميزانية (رموز)</th><th style="text-align:right">الحصة</th><th>كيف تبقى ضمن الميزانية</th></tr>
</thead>
<tbody>
<tr><td>التعليمات</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>موجه نظام قصير؛ التفاصيل في ملفات تُحمّل عند الحاجة</td></tr>
<tr><td>تعريفات الأدوات</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>أفضل k من الأدوات المسترجعة، وليس كل أداة متصلة</td></tr>
<tr><td>المعرفة المسترجعة</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>بحث هجين، من 8 إلى 12 مقطعًا بعد إعادة الترتيب</td></tr>
<tr><td>الذاكرة</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>مصفاة حسب المستخدم والأحدثية، مع إزالة التكرار</td></tr>
<tr><td>حالة المحادثة</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>ملخص متجدد بالإضافة إلى الجولات القليلة الأخيرة حرفيًا</td></tr>
<tr><td>المسودة / الخطة</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>سجل ملاحظات واحد يقوم الوكيل بإعادة كتابته</td></tr>
<tr><td>نتائج الأدوات الحالية</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>اقتطع المخرجات الكبيرة؛ وامسحها بعد الاستخدام</td></tr>
<tr><td>احتياطي الإخراج</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>، بما في ذلك التفكير المنطقي</td></tr>
<tr><td>هامش الأمان</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>يمتص القفزات المفاجئة؛ يبدأ الانضغاط قبل بلوغ الحد</td></tr>
<tr><td><strong>الإجمالي</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>استخدم عداد الرموز الخاص بمزود الخدمة وسجّل الأرقام لكل مكوّن مع كل تتبع، بدلاً من التقدير. اكتب العتبات كقواعد قابلة للتنفيذ («اضغط عند 75%»، «على الأكثر 12 مقطعًا مسترجعًا»)، وليس على هيئة «أبقِ السياق صغيرًا». هامش الأمان مقصود: نظرًا لاضمحلال السياق، فإن ترك آخر 30% فارغًا أقل تكلفة من تصحيح أخطاء ما يحدث عند امتلائه. لم ننشر بعد أرقامًا مقاسة لكل مكوّن؛ سجّل أرقامك بنفسك واضبط التخصيصات بناءً عليها.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">أين يتناسب البحث المتجهي مع هندسة السياق؟<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>البحث المتجهي هو خطوة «الاختيار» لأي شيء لا يمكنك البحث عنه بمفتاح دقيق. في أنظمة الوكلاء، يظهر في أربعة مواضع، وكلها تخدم الأجزاء الديناميكية المتغيرة لكل خطوة من الميزانية أعلاه.</p>
<table>
<thead>
<tr><th>الاستخدام</th><th>ما الذي تتم فهرسته</th><th>عامل التصفية الذي تحتاجه عادة</th><th>ملاحظات</th></tr>
</thead>
<tbody>
<tr><td>استرجاع الأدوات</td><td>اسم الأداة + الوصف</td><td>الصلاحيات، مستوى المخاطر، المستأجر</td><td>أكبر مكسب بمجرد تجاوز بضع عشرات من الأدوات</td></tr>
<tr><td>استرجاع المعرفة</td><td>مقاطع من المستندات والتذاكر والويكي</td><td>المنتج، الإصدار، مستوى الوصول</td><td>البحث الهجين الكثيف + BM25 يساعد في المعرفات الدقيقة</td></tr>
<tr><td>استرجاع الذاكرة</td><td>حقائق، قرارات، ملخصات حلقات</td><td>معرف المستخدم، النطاق الزمني</td><td>انظر <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقال ذاكرة الوكلاء</a></td></tr>
<tr><td>البحث في الكود</td><td>مقاطع الدوال والملفات</td><td>المستودع، الفرع، المسار</td><td>يكمل <code translate="no">grep</code> ولا يستبدله</td></tr>
</tbody>
</table>
<p>خاصيتان مهمتان هنا أكثر من السرعة الخام. أولًا، <strong>البحث المصفى</strong>: استرجاع الوكلاء يحمل دائمًا نطاقًا (هذا المستخدم، هذا المستأجر، أدوات القراءة فقط)، و<a href="https://milvus.io/docs/filtered-search.md">البحث المصفى في Milvus</a> يطبق عوامل تصفية عددية كجزء من استعلام المتجهات. بالنسبة للذاكرة لكل مستخدم على نطاق واسع، فإن <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a> و<a href="https://milvus.io/docs/multi_tenancy.md">استراتيجيات تعدد المستأجرين</a> يحافظان على بقاء بيانات كل مستأجر منفصلة. ثانيًا، <strong>الاسترجاع الهجين</strong>: يمكن لـMilvus تشغيل بحث كثيف وبحث متفرق (BM25) في طلب واحد ودمجهما مع معيد ترتيب مثل RRF، كما هو موضح في <a href="https://milvus.io/docs/multi-vector-search.md">البحث الهجين متعدد المتجهات</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">كيفية بناء خطوة التحديد على Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>خطوة التحديد هي خدمة صغيرة تعمل قبل كل استدعاء للنموذج: فهي تحدد الأدوات والمستندات والذكريات التي تدخل النافذة، وتفرض ميزانية التوكنات المذكورة أعلاه. فيما يلي طريقة واحدة لبنائها باستخدام Milvus كمخزن وحيد. إنه تصميم مرجعي، وليس نظامًا خضع لقياس الأداء.</p>
<h3 id="Architecture" class="common-anchor-header">البنية<button data-href="#Architecture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="بنية مُجمِّع السياق: لكل خطوة من خطوات الوكيل، يُبنى استعلام من رسالة المستخدم وخطوة الخطة الحالية؛ يسترجع المُجمِّع الأدوات من مجموعة tool_registry مع مرشح سياسة، والمعرفة من مجموعة knowledge_chunks مع بحث هجين ومطابقة كلمات مفتاحية، والذاكرة من مجموعتي memory_wiki وmemory_events؛ خطوة الميزانية تُبقي كل مكوّن تحت حد التوكنات الخاص به، وتُرتب الأجزاء المستقرة أولًا، وترسل السياق المُجمَّع إلى النموذج مع تسجيل عدد التوكنات لكل مكوّن" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>بنية مُجمِّع السياق: لكل خطوة من خطوات الوكيل، يُبنى استعلام من رسالة المستخدم وخطوة الخطة الحالية؛ يسترجع المُجمِّع الأدوات من مجموعة tool_registry مع مرشح سياسة، والمعرفة من مجموعة knowledge_chunks مع بحث هجين ومطابقة كلمات مفتاحية، والذاكرة من مجموعتي memory_wiki وmemory_events؛ خطوة الميزانية تُبقي كل مكوّن تحت حد التوكنات الخاص به، وتُرتب الأجزاء المستقرة أولًا، وترسل السياق المُجمَّع إلى النموذج مع تسجيل عدد التوكنات لكل مكوّن</span>
  </span>

<em>الشكل 8. مُجمِّع سياق على Milvus. مفاهيمي.</em></p>
<p>لكل خطوة، يقوم المُجمِّع بما يلي:</p>
<ol>
<li><strong>يبني استعلامًا</strong> من أحدث رسالة للمستخدم وخطوة الخطة الحالية للوكيل، وليس من السجل الكامل.</li>
<li><strong>يختار الأدوات</strong> من <code translate="no">tool_registry</code>، مُصفّاة حسب السياسة.</li>
<li><strong>يختار المعرفة</strong> من <code translate="no">knowledge_chunks</code>، حسب المعنى وحسب المعرف الدقيق.</li>
<li><strong>يختار الذاكرة</strong> من مجموعتي الذاكرة الموضحتين في مقال <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">ذاكرة الوكيل بعد مقال Anthropic حول «الحلم»</a>: ابحث في الويكي عن الاتجاه، ونفّذ grep على سجل الأحداث للتفاصيل.</li>
<li><strong>يطبق الميزانية</strong>: يُقتطع كل مكوّن إلى حده، وتوضع الأجزاء المستقرة أولًا ليعمل التخزين المؤقت للبادئة، ويُسجَّل عدد توكنات كل مكوّن مع التتبع.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">المخطط<button data-href="#Schema" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><code translate="no">tool_registry</code>، صف واحد لكل أداة قابلة للاستدعاء:</p>
<table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>الخادم بالإضافة إلى اسم الأداة، بحيث إعادة تسجيل خادم تنفذ upsert بدلًا من التكرار</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>خادم MCP أو مجموعة الدوال التي تنتمي إليها الأداة</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR، محلل ومطابقة مفعّلان</td><td>الاسم بالإضافة إلى الوصف؛ مدخل إلى BM25 ومطابقة الكلمات المفتاحية</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>تضمين الوصف</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>يولده <a href="https://milvus.io/docs/full-text-search.md">دالة BM25</a> في Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> أو <code translate="no">write</code>؛ مرشح السياسة الرئيسي</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>مصفوفة من VARCHAR</td><td>أدوار الوكيل أو المستأجرين التي قد ترى الأداة</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>إيقاف تشغيل أداة دون حذفها</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>التوكنات التي تكلفها التعريف الكامل في المطالبة، تُحسب مرة واحدة عند التسجيل</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>تعريف الأداة الكامل الذي يُمرَّر إلى النموذج</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>، صف واحد لكل جزء من التوثيق أو التذاكر أو الكود:</p>
<table>
<thead>
<tr><th>الحقل</th><th>النوع</th><th>الغرض</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR، مفتاح أساسي</td><td>معرف المستند بالإضافة إلى موضع الجزء</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>من أين جاء الجزء، للاستشهادات وإعادة الإدخال</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>مرشحات النطاق؛ تبقى الإصدارات القديمة قابلة للبحث ولكن خارج النتائج الافتراضية</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>من يُسمح له برؤيته؛ يُصفّى في كل استعلام</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR، محلل ومطابقة مفعّلان</td><td>الجزء؛ مدخل إلى BM25 ومطابقة الكلمات المفتاحية</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>متجهات</td><td>التضمين وBM25 للبحث الهجين</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>مصفوفة من VARCHAR</td><td>رموز الأخطاء وأرقام التذاكر وأسماء الرموز المستخرجة عند الإدخال، للاستعلامات الدقيقة</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>التوكنات التي يكلفها الجزء، تُحسب عند الإدخال</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>الحداثة، لكسر التعادل وفحوصات المحتوى القديم</td></tr>
</tbody>
</table>
<p>حقلان يقومان بمعظم العمل. **<code translate="no">token_count</code> و<code translate="no">token_cost</code>** يسمحان للمُجمِّع بملء ميزانية بجمع الأرقام المخزنة بدلًا من ترميز المرشحين في كل استدعاء. **حقول السياسة** (<code translate="no">risk</code> و<code translate="no">allowed_roles</code> و<code translate="no">access_level</code>) تحوّل الأذونات إلى <a href="https://milvus.io/docs/filtered-search.md">بحث مُصفّى</a>: خطوة تشخيصية تُصفّى على <code translate="no">risk == "read"</code> لا ترى أبدًا أداة كتابة، مهما كان تشابه وصفها. بالنسبة للعديد من المستأجرين، يبقي <a href="https://milvus.io/docs/use-partition-key.md">مفتاح التقسيم</a> على حقل المستأجر و<a href="https://milvus.io/docs/multi_tenancy.md">استراتيجيات تعدد المستأجرين</a> بيانات كل مستأجر منفصلة.</p>
<h3 id="Write-path" class="common-anchor-header">مسار الكتابة<button data-href="#Write-path" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><strong>الأدوات</strong> تُكتب عند اتصال خادم MCP أو تغيّره. يضمّن المُجمِّع الاسم والوصف، ويحسب توكنات التعريف الكامل، وينفذ upsert حسب <code translate="no">tool_id</code>. يحدث التسجيل نادرًا، لذا فهذه العملية رخيصة.</li>
<li><strong>المعرفة</strong> تُدخل عبر خط أنابيب: تقسيم إلى أجزاء، تضمين، عدّ التوكنات، إدراج. التحميل الأول الكبير يكون أسرع كاستيراد مجمع (<a href="https://milvus.io/docs/integrate_with_spark.md">موصل Spark</a> يكتب Parquet ويستورده)؛ التحديثات اللاحقة هي عمليات إدراج أو upsert حسب <code translate="no">chunk_id</code>.</li>
<li><strong>الذاكرة</strong> يكتبها الوكيل أثناء عمله، في سجل أحداث للإلحاق فقط، وتُهذَّب دون اتصال. هذا التصميم مغطى في <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">مقال الذاكرة</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">مسار القراءة: ما يحدث في كل خطوة<button data-href="#Read-path-what-happens-on-every-step" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ol>
<li><strong>الأدوات.</strong> نفّذ <a href="https://milvus.io/docs/multi-vector-search.md">بحثًا هجينًا</a> (كثيفًا بالإضافة إلى BM25، مدمجًا مع RRF) على <code translate="no">tool_registry</code>، مُصفًّى حسب <code translate="no">enabled</code> و<code translate="no">risk</code> والدور. تجوّل في النتائج بالترتيب وأضف الأدوات طالما مجموع <code translate="no">token_cost</code> يبقى تحت ميزانية الأدوات (4,000 توكن في المثال أعلاه). أدرج دائمًا أداة ميتا صغيرة <code translate="no">search_tools</code>، حتى يتمكن الوكيل من طلب المزيد من الأدوات عندما لا تكون النتائج العلوية كافية.</li>
<li><strong>المعرفة.</strong> نفّذ بحثًا هجينًا على <code translate="no">knowledge_chunks</code>، مُصفًّى حسب المنتج والإصدار ومستوى الوصول. عندما يحتوي الطلب على معرف دقيق (رمز خطأ، اسم دالة، رقم تذكرة)، نفّذ أيضًا استعلامًا حرفيًا، حتى لا يضيع الجزء الذي يحتويه أبدًا بسبب إعادة صياغة تحصل على درجة أعلى. <a href="https://milvus.io/docs/keyword-match.md">مطابقة الكلمات المفتاحية</a> البسيطة ليست كافية وحدها: يمكن للمحلل تقسيم <code translate="no">PAY-1042</code> إلى <code translate="no">pay</code> و<code translate="no">1042</code> ومطابقة أي من الرمزين. استخرج المعرفات إلى <a href="https://milvus.io/docs/array_data_type.md">حقل مصفوفة</a> <code translate="no">identifiers</code> عند الإدخال وصفِّ عليه، أو استخدم <a href="https://milvus.io/docs/phrase-match.md">مطابقة العبارة</a> أو نمط <code translate="no">LIKE</code> على النص المفهرس بـ NGRAM. أعد الترتيب، ثم أضف الأجزاء طالما مجموع <code translate="no">token_count</code> يبقى تحت ميزانية المعرفة.</li>
<li><strong>الذاكرة.</strong> ابحث في ويكي الذاكرة عن الموضوع ذي الصلة، ثم نفّذ grep على سجل الأحداث داخل الأحداث التي تستشهد بها الصفحة، ضمن ميزانية الذاكرة.</li>
<li><strong>التجميع.</strong> ضع التعليمات وتعريفات الأدوات أولًا، لأنها الأقل تغييرًا، ثم المعرفة والذاكرة وحالة المحادثة والمسودة. سجّل عدد توكنات كل مكوّن مع التتبع.</li>
<li><strong>الضغط عند الحاجة.</strong> إذا تجاوز المجموع عتبة الضغط (75% من النافذة في المثال)، امسح نتائج الأدوات المستهلكة أولًا، ثم لخّص الجولات الأقدم.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="مثال عملي لملء ميزانية أدوات بسعة 4,000 توكن: البحث الهجين يرتب الأدوات للقراءة فقط، تُزال أداة كتابة بواسطة المرشح، يضيف المُجمِّع تكاليف التوكنات المخزنة بترتيب الرتبة ويتوقف قبل الأداة التي ستتجاوز 4,000، مرسلًا ست أدوات بمجموع 3,850 توكنًا بالإضافة إلى أداة ميتا search_tools" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>مثال عملي لملء ميزانية أدوات بسعة 4,000 توكن: البحث الهجين يرتب الأدوات للقراءة فقط، تُزال أداة كتابة بواسطة المرشح، يضيف المُجمِّع تكاليف التوكنات المخزنة بترتيب الرتبة ويتوقف قبل الأداة التي ستتجاوز 4,000، مرسلًا ست أدوات بمجموع 3,850 توكنًا بالإضافة إلى أداة ميتا search_tools</span>
  </span>

<em>الشكل 9. ملء ميزانية الأدوات من تكاليف التوكنات المخزنة. أرقام توضيحية.</em></p>
<p>النمط نفسه يغطي البحث في الكود: فهرسة الدوال وأجزاء الملفات مع المستودع والفرع والمسار كمرشحات، واستخدام مطابقة الكلمات المفتاحية لأسماء الرموز. بالنسبة للكود المنظم، لا تزال فهارس الرموز والـ grep البسيطة أول خطوة أرخص؛ البحث الدلالي يثبت قيمته في المستودعات الكبيرة أو غير المألوفة. يستعرض ملخصنا لـ<a href="https://milvus.io/blog/claude-code-context-management-tools.md">أدوات مفتوحة المصدر لإدارة سياق Claude Code</a> كلا النهجين.</p>
<p><strong>لماذا استرجاع الأدوات أصلًا؟</strong> مع عشرات الأدوات يمكنك إرسالها جميعًا. يثمر النمط بمجرد أن تدفعك خوادم MCP المتصلة إلى عشرات أو مئات الأدوات، ومن هنا تنبع نتائج الارتباك المذكورة أعلاه. لم نشغّل بعد معيارنا الخاص لاختيار الأدوات، لذا فإن أرقام RAG-MCP أعلاه هي أفضل مرجع عام لحجم التأثير.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">قائمة مراجعة لهندسة السياق في الإنتاج<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>سجّل السياق المُجمَّع لكل استدعاء للنموذج، مع عدد التوكنات لكل مكوّن.</li>
<li>خصص ميزانية لكل مكوّن؛ واضغط جيدًا أسفل حجم النافذة.</li>
<li>ضع المحتوى المستقر أولًا ليعمل التخزين المؤقت للبادئة.</li>
<li>استرجع الأدوات والمستندات والذكريات في كل خطوة، مع مرشحات النطاق.</li>
<li>امسح نتائج الأدوات المستهلكة؛ وانقل المخرجات الكبيرة خارج النافذة واحتفظ بمرجع.</li>
<li>تحقق قبل الكتابة إلى الملاحظات أو الذاكرة، واحتفظ بسجل المصدر.</li>
<li>ادفع الاستكشاف المزعج إلى الوكلاء الفرعيين.</li>
<li>صنّف الفشل (التدهور، التسميم، التشتيت، الارتباك، التعارض) قبل تغيير المطالبات.</li>
</ol>
<p>الوكلاء الذين يعملون عبر جلسات متعددة يحتاجون أيضًا إلى ذاكرة دائمة، وهي مشكلة تخزين بقدر ما هي مشكلة سياق. **<a href="https://cloud.zilliz.com/signup">ابنِ خطوة التحديد وذاكرة الوكيل على Zilliz Cloud — الخطة المجانية</a>**، أو شغّل <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> محليًا في Docker.</p>
<h2 id="FAQ" class="common-anchor-header">الأسئلة الشائعة<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">ما هي هندسة السياق بعبارات بسيطة؟<button data-href="#What-is-context-engineering-in-simple-terms" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>هندسة السياق هي اختيار ما يراه نموذج الذكاء الاصطناعي في كل مرة يتم استدعاؤه. بالنسبة للوكيل، يعني ذلك انتقاء التعليمات، وتعريفات الأدوات، والمستندات المسترجعة، والذكريات، وسجل المحادثة، والملاحظات التي تدخل إلى نافذة السياق، مع استبعاد كل ما عدا ذلك. الهدف هو منح النموذج معلومات كافية لنجاح الخطوة التالية دون إغراقه في رموز غير ذات صلة أو متناقضة.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">هل تحل هندسة السياق محل هندسة المطالبات؟</h3>
<p>لا. هندسة المطالبات جزء من هندسة السياق. ما زلت بحاجة إلى تعليمات واضحة ومنظمة جيدًا، لكن في أنظمة الوكلاء، عادةً ما تكون التعليمات حصة صغيرة من الرموز. معظم السياق هو تعريفات الأدوات والبيانات المسترجعة والسجل، لذلك تأتي معظم مشكلات الجودة من ما يتم اختياره والاحتفاظ به، وهو الجزء الخاص بهندسة السياق من المهمة.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">ما هو تدهور السياق؟</h3>
<p>تدهور السياق هو الانخفاض في دقة نماذج اللغة الكبيرة مع زيادة طول الإدخال، حتى عندما تظل المهمة بسيطة. صاغت شركة Chroma هذا المصطلح في تقرير فني صدر في يوليو 2025، اختبرت فيه 18 نموذجًا ووجدت أن الأداء أصبح أقل موثوقية مع الإدخالات الأطول ومع المحتوى المشتت. الدرس العملي هو إرسال رموز أقل وأكثر صلة بدلاً من الاعتماد على نافذة سياق كبيرة. نتعمق في هذا الموضوع في <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">إبقاء وكلاء الذكاء الاصطناعي مرتبطين بالواقع</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">كم يجب أن يكون حجم سياق الوكيل؟</h3>
<p>حدّد حجمه بناءً على الميزانية، وليس الحد الأقصى للنموذج. نقطة بداية عملية هي تخصيص حدود صريحة للرموز لكل مكوّن (التعليمات، الأدوات، المعرفة المسترجعة، الذاكرة، السجل، الملاحظات، المخرجات) وتشغيل الضغط عند حوالي 70-80% من النافذة، مع إبقاء الباقي كمساحة احتياطية. ثم قِس عدد الرموز الفعلي لكل مكوّن في التتبعات واضبط من هناك.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">كيف تساعد قاعدة البيانات المتجهة في هندسة السياق؟</h3>
<p>تتولى قاعدة البيانات المتجهة خطوة "الاختيار" للمحتوى الذي لا يمكن العثور عليه بمفتاح دقيق. فهي تسترجع الأدوات القليلة ذات الصلة، أو أجزاء المستندات، أو مقاطع التعليمات البرمجية، أو الذكريات المناسبة للخطوة الحالية، بعد تصفيتها حسب المستخدم أو المستأجر أو الصلاحية، بحيث تصل هذه العناصر فقط إلى النموذج. وهذا يبقي الأجزاء الديناميكية من السياق صغيرة، مما يعالج ارتباك السياق وتدهوره.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">هل يجب أن أستخدم الوكلاء الفرعيين أم الضغط للمهام الطويلة؟</h3>
<p>استخدم الضغط عندما ينمو سجل وكيل واحد لكن العمل يبقى في مسار واحد؛ فهو يحافظ على الاستمرارية على حساب بعض التفاصيل. استخدم الوكلاء الفرعيين عندما تكون للمهمة أجزاء قابلة للفصل، مثل البحث في قاعدة بيانات برمجية أو قراءة مستندات كثيرة، لأن كل وكيل فرعي يستكشف في نافذة نظيفة ويعيد نتيجة قصيرة فقط. تستخدم العديد من الوكلاء في الإنتاج كلا الأسلوبين.</p>
