---
id: milvus-function-chain.md
title: 'Milvus Function Chain: البحث وإعادة الترتيب مع منطق أعمالك في طلب واحد'
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  سلسلة الوظائف في Milvus 3.0 تشغّل منطق إعادة الترتيب، من اضمحلال الحداثة إلى
  نموذج XGBoost، داخل طلب بحث واحد.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>لنفترض أن شخصًا ما يبحث عن «مكتب خشبي داكن لمساحة مكتب صغيرة». يعرض البحث المتجهي عدة مكاتب تتوافق صورها وأوصافها مع الاستعلام. ومع ذلك، قد تكون النتيجة الأكثر تطابقًا خارج ميزانية المتسوق تمامًا، أو قد يكون لديها ما يكفي من التقييمات السيئة لتجعله يتردد.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>الشكل 2: نتائج البحث الدلالي عن «مكتب خشبي داكن لمساحة مكتب صغيرة». أقوى تطابق دلالي تبلغ تكلفته 7,999 دولارًا وتم بيع 10 وحدات منه في 30 يومًا.</span>
  </span>
</p>
<p>أقرب تطابق دلالي ليس دائمًا أفضل نتيجة للعمل. حيث تؤثر السعر والمبيعات وتقييمات العملاء جميعًا على أي مكتب يجب أن يظهر أولاً. تظهر المشكلة نفسها في قاعدة المعرفة المؤسسية، حيث يمكن لإصدار المستند وتاريخ آخر تحديث ومصدره أن تكون بنفس أهمية الملاءمة الدلالية.</p>
<p>بعض هذه المتطلبات تنتمي إلى عامل تصفية. إذا حدد المتسوق سعرًا أقصى أو حدًا أدنى للتقييم، يمكنك استبعاد المنتجات خارج تلك الحدود. أما الترتيب فهو مختلف: فقد تتأهل عدة عناصر، وتحسم الإشارات مثل تفضيل السعر والتقييمات والمبيعات ترتيبها.</p>
<p>غالبًا ما تعامل المطورون مع هذا الترتيب في التطبيق. فهم يسترجعون المرشحين من قاعدة البيانات المتجهية، ويحسبون الميزات لكل عنصر، ويستدعون نموذج ترتيب، ويعيدون ترتيب النتائج. إذا سبق لك سحب قيمة Top-K أكبر بكثير من Milvus فقط لإعادة ترتيبها حسب التقييم أو تاريخ الإدراج في الكود الخاص بك، فأنت تعرف التكلفة: نقل بيانات إضافي، وخدمة إضافية للصيانة، ومرشحون لا يصلون إلى قائمة Top-K إطلاقًا. <strong>يقدّم Milvus 3.0 سلسلة الدوال (Function Chain)، التي تجلب حساب الميزات ودمج الدرجات وإعادة الترتيب بالنماذج إلى طلب البحث نفسه.</strong> يمكنك تطبيق الترتيب التجاري أثناء البحث دون الحفاظ على سير عمل ترتيب منفصل في تطبيقك. وهو يعمل جنبًا إلى جنب مع عوامل التصفية في نفس طلب البحث: تعمل عامل التصفية على تضييق نطاق المرشحين، وتحدد سلسلة الدوال ترتيبهم.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>الشكل 3: مع سلسلة الدوال، يسترجع Milvus المرشحين، ويحسب ميزات العمل، ويقيّمها باستخدام XGBoost، ويعيد النتائج المعاد ترتيبها، كل ذلك في طلب واحد.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">نقل إعادة الترتيب إلى قاعدة البيانات<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>عندما تطلب أفضل ثلاث نتائج، قد تكون الثلاث الأولى هي A وB وC بناءً على التشابه الدلالي وحده. وبمجرد أخذ سمات المنتج في الاعتبار، قد تكون الثلاث الأولى هي E وC وA. إذا استلم التطبيق A وB وC فقط، فلن تتاح له فرصة تقييم E أبدًا.</p>
<p>يتيح لك تشغيل منطق الترتيب داخل قاعدة البيانات تطبيق تلك الإشارات على مجموعة أكبر قبل تضييقها إلى النتائج التي يستلمها التطبيق. وبهذا يمكن لعنصر أفضل ملاءمة مثل E أن يُدرج في النتائج النهائية. كما يقل عدد المرشحين التي يحتاج التطبيق لنقلها ويقل عدد الخطوات التي يحتاج لتنسيقها.</p>
<p>ابدأ بمثال بسيط: <strong>إعادة ترتيب المرشحين من خلال الجمع بين الملاءمة الدلالية وحداثة العنصر</strong>. فالطابع الزمني الخام للإدراج يسجل فقط متى تم إدراج العنصر. وهو لا يقع على نفس مقياس درجة التشابه، ولا يمكنه التعبير عن مدى سرعة فقدان العناصر الأقدم لأهميتها. لذلك يستخدم المثال دالة <code translate="no">decay</code> لتحويل الطابع الزمني للإدراج إلى درجة <code translate="no">freshness</code> بين 0 و1، ثم يستخدم <code translate="no">num_combine</code> لترجيح الملاءمة الدلالية عند 0.8 و<code translate="no">freshness</code> عند 0.2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>يؤدي استدعاءا <code translate="no">.map()</code> مهمتين مختلفتين. يطبق الأول الاضمحلال الأسي على <code translate="no">release_epoch</code> ويخزن النتيجة في <code translate="no">freshness</code>. مع ضبط المقياس على 180 يومًا، يحصل العنصر المُدرج قبل 180 يومًا على درجة حداثة تبلغ 0.5.</p>
<p>يقرأ استدعاء <code translate="no">.map()</code> الثاني درجة <code translate="no">$score</code> الأصلية ودرجة <code translate="no">freshness</code> المحسوبة حديثًا، ويأخذ مجموعهما الموزون، ويكتبه مرة أخرى إلى <code translate="no">$score</code>. ونظرًا لأن السلسلة تعمل في مرحلة L0، يعيد Milvus بعد ذلك فرز المرشحين حسب <code translate="no">$score</code> الجديد من تلقاء نفسه.</p>
<p>درجة <code translate="no">freshness</code> موجودة فقط داخل السلسلة، لذلك لا تحتاج إلى تخزينها في المجموعة مسبقًا. لإضافة إشارة ترتيب أخرى، أضف خطوة <code translate="no">.map()</code> أخرى وأعد استخدام الميزات المحسوبة مسبقًا في السلسلة.</p>
<p>قبل تعيين الأوزان، تحقق من نطاق الدرجات واتجاه الترتيب لنتائج البحث المتجهي لديك، خاصة عند استخدام <a href="https://milvus.io/docs/metric.md">مقاييس مسافة</a> مختلفة.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">ما يمكن لسلسلة الدوال حسابه<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>إلى جانب <code translate="no">decay</code> و<code translate="no">num_combine</code>، تدعم سلسلة الدوال أيضًا التقريب والتقييم القائم على النماذج:</p>
<table>
<thead>
<tr><th>القدرة</th><th>كيفية استخدامها</th><th>المراحل</th></tr>
</thead>
<tbody>
<tr><td>دمج الإشارات الرقمية (<code translate="no">num_combine</code>)</td><td>دمج النقرات والمبيعات في درجة شعبية، أو تعيين أوزان مختلفة لدرجات الملاءمة والجودة.</td><td>L0، L1، L2</td></tr>
<tr><td>تطبيق الاضمحلال (<code translate="no">decay</code>)</td><td>تحويل الوقت أو المسافة أو تفضيلات السعر إلى درجات مستمرة. كلما ابتعدت النتيجة عن القيمة المفضلة، انخفضت درجتها.</td><td>L0، L1، L2</td></tr>
<tr><td>تقريب القيم الرقمية (<code translate="no">round_decimal</code>)</td><td>تقريب القيم إلى عدد المنازل العشرية التي يتطلبها الحساب التالي.</td><td>L0، L1، L2</td></tr>
<tr><td>التقييم باستخدام XGBoost (<code translate="no">xgboost</code>)</td><td>تقييم المرشحين باستخدام نموذج XGBoost مُدرَّب على ميزات هيكلية متعددة، لالتقاط علاقات لا يمكن للأوزان الثابتة التعبير عنها بسهولة.</td><td>L0</td></tr>
<tr><td>إعادة ترتيب النص (<code translate="no">rerank_model</code>)</td><td>استخدام خدمة إعادة ترتيب مدعومة لتقييم مدى جودة إجابة نص كل مرشح على الاستعلام.</td><td>L2</td></tr>
</tbody>
</table>
<p>الاضمحلال مفيد عندما يتغير التفضيل تدريجيًا. في البحث الإخباري، على سبيل المثال، يمكن للمقالات الأقدم أن تفقد أهميتها خطوة بخطوة بدلاً من الوصول إلى حد فاصل حاد.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>الشكل 4: يحول الاضمحلال الأسي عمر المنتج إلى درجة حداثة: 1.00 عند الإدراج الجديد، و0.50 بعد 180 يومًا، و0.25 بعد 360 يومًا.</span>
  </span>
</p>
<p>ينطبق النمط نفسه على الحقول الرقمية الأخرى مثل المسافة والسعر. يؤدي ضبط النقطة المرجعية ومقياس الاضمحلال والوزن إلى تشكيل سياسات ترتيب مختلفة. يمكن للبحث في السجلات التاريخية أن يتمحور حول تاريخ يهتم به المستخدم، بينما يمكن للبحث عن الأخبار الحديثة أن يمنح الحداثة وزنًا أكبر.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">من القواعد المكتوبة يدويًا إلى إعادة الترتيب القائمة على النماذج<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>غالبًا ما تكون القواعد المكتوبة يدويًا كافية عندما يكون لديك عدد قليل من الإشارات بعلاقات واضحة. ولكن بمجرد أن يتضمن الترتيب العديد من الميزات التي تتفاعل بطرق غير خطية، تجد الأوزان الثابتة صعوبة في التقاط هدف العمل الفعلي.</p>
<p>يمكن لسلسلة الدوال تشغيل نموذج XGBoost مُدرَّب، لربط حساب الميزات بتقييم النموذج. في البحث التجاري الإلكتروني، يمكنك استخدام <code translate="no">num_combine</code> لاشتقاق الشعبية من النقرات والمبيعات، واستخدام <code translate="no">decay</code> لتقييم تفضيل السعر والحداثة، وتمرير تلك الميزات جنبًا إلى جنب مع الدرجة الدلالية والتقييم إلى XGBoost لإنتاج درجة ترتيب جديدة.</p>
<p>يمكنك تدريب نموذج XGBoost دون اتصال بالإنترنت، وتصديره بتنسيق UBJ، وتسجيله في Milvus كمورد ملفات، وتشغيل الاستدلال في مرحلة L0. يستهلك النموذج الميزات المحسوبة في السلسلة مباشرة، لذلك لا يحتاج التطبيق إلى إعادة تجميع بيانات المرشحين. يشرح دليل <a href="https://milvus.io/docs/rerank-with-xgboost.md">إعادة الترتيب باستخدام XGBoost</a> الخطوات بالتفصيل.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>الشكل 5: تحول سلسلة الدوال حقول المنتج إلى ميزات (تقارب السعر، والحداثة، والشعبية) وتمررها، مع الدرجة الدلالية والتقييم، إلى نموذج XGBoost.</span>
  </span>
</p>
<p>إلى جانب XGBoost، يمكنك استخدام <code translate="no">rerank_model</code> لاستدعاء نموذج أو خدمة إعادة ترتيب نصي مدعومة، مثل الترميز المتقاطع (cross-encoder) أو Voyage AI أو Cohere. تقرأ هذه النماذج الاستعلام ونص كل مرشح معًا، لذا يمكنها تحديد أي مقطع يجيب فعليًا على السؤال بدقة أكبر.</p>
<p>يعالج نوعا النماذج احتياجات مختلفة. XGBoost أكثر ملاءمة لدمج الميزات التجارية الهيكلية، بينما تركز معيدات ترتيب النص على مدى تطابق المحتوى مع الاستعلام. اختر الدوال والنماذج التي تتوافق مع هدف الترتيب لديك.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">اختيار وقت تنفيذ إعادة الترتيب: L0 أو L1 أو L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>إلى جانب اختيار كيفية تقييم المرشح، تتيح لك سلسلة الدوال اختيار وقت تقييمه. يعمل بحث Milvus على مراحل: يبحث كل QueryNode في مقاطعه (segments) ويجمع نتائجها، ثم يجمع الـ Proxy النتائج من جميع عقد QueryNode. يمكن لسلسلة الدوال الالتحام بثلاث نقاط في هذا التدفق:</p>
<table>
<thead>
<tr><th>المرحلة</th><th>أين تعمل</th><th>استخدمها من أجل</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>على كل مقطع، قبل أن يجمع QueryNode نتائج المقاطع</td><td>إعادة تقييم المرشحين مبكرًا بحيث تحدد إشارات العمل أيها يبقى، أو التقييم باستخدام XGBoost.</td></tr>
<tr><td>L1</td><td>على كل QueryNode، بعد جمع نتائج مقاطعه</td><td>إعادة ترتيب المرشحين أو اقتطاعهم محليًا قبل إرسالهم إلى الأعلى. يتطلب Milvus 3.0.1 أو إصدارًا أحدث.</td></tr>
<tr><td>L2</td><td>في الـ Proxy، بعد دمج النتائج من جميع عقد QueryNode</td><td>تطبيق ترتيب نهائي متعدد الإشارات أو استدعاء نموذج إعادة ترتيب خارجي.</td></tr>
</tbody>
</table><p>تعمل L0 وL1 قبل أن يدمج Milvus النتائج عالميًا، ويقوم Milvus بإعادة فرز المرشحين حسب <code translate="no">$score</code> بعد كل منهما. وبالتالي فإن إدخال درجة أعمال في مرحلة مبكرة يمكن أن يغيّر المرشحين الذين يصلون إلى أفضل Top-K النهائية. تذكّر المكتب E: إذا كان سعره وتقييمه يجب أن يضعاه في المراكز الثلاثة الأولى، فيجب تطبيق هذه الإشارات بينما يكون E ما زال في المجموعة.</p>
<p>تعمل L2 بعد أن يدمج Milvus النتائج. وهي تحسّن الترتيب عبر مجموعة المرشحين المدمجة، التي قد تكون أكبر من أفضل Top-K النهائية، لكنها لا تستطيع استعادة المرشحين الذين تم إسقاطهم في مرحلة مبكرة. بالنسبة لمعظم سياسات الترتيب، تكفي سلسلة L2 واحدة. اللجوء إلى L0 أو L1 عندما تحتاج إشارة إلى تغيير المرشحين الذين يبقون.</p>
<p><strong>بالنسبة لقاعدة الحداثة وتسجيل XGBoost الأصلي أعلاه، يجري Milvus الحساب على الخادم.</strong> يرسل التطبيق طلب بحث واحدًا مع سلسلة وظائف (Function Chain) ويستقبل النتائج المعاد ترتيبها. <strong>إذا كنت تستخدم واجهة برمجة تطبيقات إعادة ترتيب خارجية، فإن Milvus يقوم بهذا الاستدعاء نيابةً عن التطبيق.</strong> ما زال التطبيق يرسل طلبًا واحدًا، لكن الاستدعاء الخارجي يضيف زمن انتقال الشبكة وتكلفة الاستدلال الخاصة به.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>الشكل 6: تتطلب التنسيقات من جانب التطبيق خدمة إعادة ترتيب منفصلة ورحلة ذهاب وإياب إضافية. باستخدام Function Chain، يرسل التطبيق طلب بحث واحدًا ويعيد Milvus النتائج المعاد ترتيبها.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain أم أداة ترتيب مدمجة؟<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>إذا كنت تستخدم بالفعل إحدى دوال إعادة الترتيب في Milvus، مثل Weighted أو RRF أو Decay أو Boost أو Model Ranker، فستستمر في العمل. إن أداة الترتيب المدمجة هي الخيار الأبسط عندما تغطي استراتيجية قياسية واحدة احتياجاتك. أما Function Chain فهي مخصصة عندما يتجاوز الترتيب خطوة واحدة:</p>
<ul>
<li><p>تريد الجمع بين عدة إشارات بالتتابع، مثل الحداثة والرواج والدرجة الدلالية.</p></li>
<li><p>تريد تسجيل الأعمال أو نموذج إعادة ترتيب خارجي بعد دمج <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">البحث الهجين</a> (Milvus 3.0.3 أو أحدث).</p></li>
<li><p>تريد إعادة تسجيل المرشحين أو تقليصهم مبكرًا، عند L0 أو L1، أو تسجيلهم باستخدام XGBoost.</p></li>
</ul>
<p>تنطبق بعض القواعد. تتطلب Function Chain استخدام Milvus 3.0 أو أحدث. في طلب بحث عادي، لا يمكن دمجها مع أداة ترتيب مدمجة أو مكرر بحث أو <code translate="no">order_by</code>. وعلى عكس Decay Ranker، فإن <code translate="no">fn.decay</code> يُرجع عامل الانحلال فقط، لذلك يمكنك دمجه مع <code translate="no">$score</code> بنفسك عبر <code translate="no">num_combine</code>. يوضح <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">الاختيار بين Function Chain ودوال إعادة الترتيب</a> كيفية تحويل أداة ترتيب قائمة.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">ما بعد البحث في التجارة الإلكترونية<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>تُطبَّق Function Chain كلما كانت الإشارات التي تتجاوز التشابه الدلالي يجب أن تساعد في ترتيب النتائج. في البحث عن الأخبار والمجتمعات، يساعد وقت النشر وجودة المحتوى والرواج في ترتيب المنشورات.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>الشكل 7: بحث إخباري يرتب المقالات حسب الحداثة والرواج ومدى توافقها مع اهتمامات القارئ.</span>
  </span>
</p>
<p>في قاعدة المعرفة المؤسسية، يمكن أن يكون إصدار المستند ووقت التحديث ومصداقية المصدر بنفس أهمية الصلة الدلالية.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>الشكل 8: بحث في قاعدة المعرفة حيث يكون دليلان متساويين في الصلة، ويجب أن يحتل الإصدار الأحدث المرتبة الأولى.</span>
  </span>
</p>
<p>بالنسبة لاسترجاع أدوات الوكلاء، يمكن أن يزن الترتيب متى تنطبق كل أداة، ومعدل نجاحها التاريخي، وتكلفة استدعائها. أما بالنسبة لاسترجاع الذاكرة، فإن مدى حداثة السجل ومدى ارتباطه بالمهمة الحالية أكثر أهمية. في كل هذه السيناريوهات، يوفّر الاسترجاع المرشحين، بينما تحدد ميزات الأعمال والنماذج الترتيب النهائي.</p>
<p>يمكنك مقارنة الترتيب الدلالي فقط مع إعادة الترتيب المستندة إلى الإشارات مباشرةً في عرض البحث للتجارة الإلكترونية: <a href="https://demos.milvus.io/function-chain-rerank/">جرّب عرض Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">الاستنتاج<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يجد البحث الدلالي ما هو ذو صلة. تتيح لك Function Chain تحديد ما يأتي أولاً، باستخدام الإشارات التي يتتبعها نشاطك التجاري بالفعل، داخل طلب البحث نفسه. ابدأ بقاعدة بسيطة مثل الحداثة، وانتقل إلى XGBoost عندما تتعدد الإشارات، واختر المرحلة بناءً على ما إذا كانت الإشارة يجب أن تحدد المرشحين الذين يبقون أو فقط كيفية ترتيب النتائج النهائية.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">جرّب Function Chain في بحثك الخاص<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">جرّب عرض Function Chain</a> لترى كيف تغيّر إشارات الأعمال الترتيب.</p></li>
<li><p>اتبع <a href="https://milvus.io/docs/get-started-with-function-chain.md">ابدأ مع Function Chain</a> لبناء أول سلسلة لديك، وراجع <a href="https://milvus.io/docs/function-chain-reference.md">مرجع Function Chain</a> لكل عامل وقاعدة مرحلة.</p></li>
<li><p>انضم إلى <a href="https://milvus.io/slack">مجتمع Milvus على Slack</a> لمشاركة إعداد الترتيب الخاص بك وطرح الأسئلة.</p></li>
<li><p><a href="https://milvus.io/office-hours">احجز جلسة Milvus Office Hours المجانية</a> لمناقشة متطلبات الترتيب لديك مع مهندسينا.</p></li>
</ul>
