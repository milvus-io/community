---
id: ecommerce-search-with-milvus.md
title: كيفية بناء محرك بحث للتجارة الإلكترونية بمستوى الإنتاج باستخدام Milvus
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: >-
  تعلّم كيفية بناء محرك بحث للتجارة الإلكترونية جاهز للإنتاج باستخدام Milvus، مع
  البحث متعدد الوسائط والتصفية وإعادة الترتيب والتجميع.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>التجارة الإلكترونية هي واحدة من أكثر حالات استخدام محركات البحث تطلبًا، حيث تتطلب مجموعة واسعة من الإمكانات. في جانب، هناك المتسوقون الذين يتوقعون العثور على المنتجات المناسبة في جزء من الثانية، حتى عبر كتالوج يضم ملايين العناصر. وفي الجانب الآخر، هناك التجار الذين يريدون مساعدة المتسوقين في العثور على ما يحتاجون إليه مع إظهار المنتجات التي يرغبون في الترويج لها. إن تحديد المنتجات التي سيتم عرضها وترتيبها يعني الموازنة بين الصلة والسعر وتقييمات العملاء ومجموعة من الاعتبارات التجارية الأخرى.</p>
<p>تلبية هذه المتطلبات على نطاق واسع تمثل أربعة تحديات رئيسية لفرق البحث في التجارة الإلكترونية. تعالج Milvus هذه التحديات من خلال الجمع بين الاسترجاع والتصفية وإعادة الترتيب والتجميع في محرك واحد.</p>
<table>
<thead>
<tr><th><strong>تحدي البحث في التجارة الإلكترونية</strong></th><th><strong>كيف تساعد Milvus</strong></th></tr>
</thead>
<tbody>
<tr><td>غالبًا ما يعبّر المتسوقون عن ما يريدون باستخدام بضع كلمات رئيسية فقط أو صورة مرفوعة.</td><td><strong>الاسترجاع متعدد الوسائط</strong> يتيح للمتسوقين البحث عن صور المنتجات باستخدام نص أو صورة. بالنسبة للاستعلامات النصية، يمكن للبحث الهجين أيضًا مطابقة الكلمات الرئيسية في عناوين المنتجات.</td></tr>
<tr><td>غالبًا ما تكون قواعد التصفية الصارمة ضرورية لاستبعاد المنتجات الموجودة في فئة خاطئة أو بخصائص خاطئة.</td><td><strong>مرشحات السمات والنص</strong> يمكنها تقييد النتائج حسب الفئة، أو فرض حد للعرض، أو اشتراط عبارة في وصف المنتج.</td></tr>
<tr><td>غالبًا ما يتضمن الترتيب قواعد عمل معقدة تزن الصلة إلى جانب السعر وتقييمات العملاء وتاريخ الإدراج.</td><td><strong>سلسلة الوظائف</strong> تحسب إشارات العمل وتمررها إلى نموذج الترتيب إلى جانب درجة الصلة.</td></tr>
<tr><td>يجب أن تعكس أعداد العلامات التجارية وأسعار البداية عوامل التصفية الحالية للمتسوق.</td><td><strong>تجميع البحث</strong> يجمع المرشحات المُصفاة حسب العلامة التجارية ويحسب العدد والسعر الأدنى لكل مجموعة.</td></tr>
</tbody>
</table><p>لنرَ ما يحدث عندما يكتب متسوق <em>مكتب جوز داكن مدمج</em> في مربع البحث المدعوم بـ Milvus على موقع متجر أثاث.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. البحث في صور المنتجات والعناوين<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>لنأخذ بعين الاعتبار <em>مكتب ستوديو الجوز المخصص من Timbermark</em> (SKU 101) في كتالوج المتجر. يحتوي عنوانه على <em>الجوز</em> و<em>مكتب</em> لكنه لا يوضح الكثير عن مدى داكنية الطلاء. وهنا تكمن أهمية صورة المنتج.</p>
<p>يقوم نموذج بأسلوب CLIP بتعيين النصوص والصور في فضاء متجهات مشترك، بحيث يمكن للمتسوقين البحث في نفس فهرس صور المنتجات باستخدام وصف أو صورة مرفوعة.</p>
<p>في مثالنا، نرمز صور المنتجات عند تحميل الكتالوج ونرمز نص المتسوق في وقت البحث. يقارن Milvus متجه الاستعلام مع تضمينات الصور ويستخدم BM25 للبحث في عناوين المنتجات.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>استرجاع صورة المنتج والعنوان لمكتب جوز داكن مدمج</span>
  </span>
</p><p>يستخدم كل من BM25 وتشابه جيب التمام مقاييس تسجيل مختلفة. يدمج دمج الرتب التبادلي (RRF) النتائج بناءً على ترتيب كل منتج في القائمتين.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. التصفية حسب الفئة وخصائص المنتج والنص<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>غالبًا ما يتطلب البحث في التجارة الإلكترونية تصفية دقيقة حسب فئة المنتج وخصائصه مثل الحجم والخامة. تدعم Milvus عدة طرق لتطبيق هذه المرشحات أثناء الاسترجاع، اعتمادًا على كيفية تخزين معلومات المنتج في الكتالوج.</p>
<table>
<thead>
<tr><th><strong>المرشح</strong></th><th><strong>حالة الاستخدام</strong></th><th><strong>مثال</strong></th></tr>
</thead>
<tbody>
<tr><td>سكالار</td><td>الفئات والوسوم</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>مواصفات المنتج</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>الكلمات المفتاحية في الأوصاف</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>العبارات في الأوصاف</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>لنفترض أن المتسوق لا يملك سوى 120 سم من المساحة لمكتب. وبما أن الأبعاد مخزنة في حقل JSON، فإن مرشح نطاق بسيط على العرض يستبعد أي شيء أعرض من ذلك.</p>
<p>أما الخامة فهي أكثر تعقيدًا بعض الشيء. بعض البائعين يحددونها في حقل مخصص، بينما يذكرها آخرون فقط في وصف المنتج.</p>
<p>بالنسبة لمتسوق يبحث عن <em>مكتب من الخشب الصلب</em>، قد يُرجع مرشح الكلمات المفتاحية <em>مكتبًا مغلفًا بقوائم من الخشب الصلب</em>. يحتوي الوصف على الكلمات الثلاث جميعها، لكن <em>الخشب الصلب</em> يصف القوائم فقط. يتحقق مرشح العبارات أيضًا من ترتيب الكلمات والمسافات بينها، لذا فهو يستبعد هذا العرض في هذا المثال.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>مطابقة الكلمات المفتاحية والعبارات لمكاتب الخشب الصلب</span>
  </span>
</p>
<p>تحدد معلمة <code translate="no">slop</code> مدى إزاحة الكلمات عن مواضعها في المطابقة التامة. إعدادها على 2 يسمح أيضًا بأوصاف مثل <em>مكتب من الخشب الصلب للمكاتب المنزلية</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. إعادة ترتيب المنتجات بإشارات الأعمال<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>عندما يتطابق مكتبان مع الاستعلام بالتساوي، فهل يجب أن يتفوق المكتب الأرخص سعرًا على المكتب الذي يتمتع بتقييمات أفضل؟</p>
<p>لنفترض أن بائع التجزئة درّب نموذج XGBoost للقيام بهذه المقايضة. مع سلسلة الدوال، تُعدّ Milvus المدخلات وتشغّل النموذج على الخادم أثناء البحث.</p>
<p>يستخدم النموذج خمسة مدخلات، بما في ذلك درجة التشابه الدلالي وتقييم العملاء. وتحسب سلسلة الدوال الثلاثة المتبقية من بيانات الكتالوج.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>المدخلات الخمسة لنموذج إعادة الترتيب XGBoost</span>
  </span>
</p>
<ul>
<li><strong>الشعبية</strong> تجمع بين النقرات والمبيعات على مدار الثلاثين يومًا الماضية، مع وزن منفصل لكل منهما.</li>
<li><strong>التقارب السعري</strong> يفضل الأسعار الأقل. في العرض التوضيحي، تنخفض هذه الميزة خطيًا إلى 0.5 عند 500 دولار وتبقى ثابتة فوق هذا السعر.</li>
<li><strong>الحداثة</strong> تمنح القوائم الأحدث درجة أعلى.</li>
</ul>
<p>تحسب استدعاءات <code translate="no">.map()</code> الثلاثة الأولى هذه الميزات. ويمرر الاستدعاء الأخير جميع المدخلات الخمسة إلى XGBoost ويكتب تنبؤ النموذج في <code translate="no">$score</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>عند الترتيب حسب التشابه الدلالي فقط، يأتي المكتب الذي يبلغ سعره 7,999 دولارًا (SKU 101) في المرتبة الأولى.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>ترتيب المكاتب حسب التشابه الدلالي وبعد إعادة الترتيب باستخدام XGBoost</span>
  </span>
</p>
<p>عندما يأخذ XGBoost في الاعتبار السعر وتقييمات العملاء وإشارات الأعمال الأخرى، ينخفض هذا المكتب إلى المرتبة السادسة، وينتقل المكتب الذي يبلغ سعره 155.90 دولارًا (SKU 102) من الثاني إلى الأول.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">كيف تجعل سلسلة الدوال منطق الترتيب أسهل في الصيانة</h3><p>في سير عمل «التعلم للترتيب» الأصلي في Elasticsearch، يشير طلب البحث إلى النموذج المنشور حسب المعرّف. للتحقق من كيفية حساب ميزة مثل الشعبية، يحتاج المطورون إلى البحث عن قالب الاستعلام الخاص بها في إعدادات النموذج.</p>
<p>مع Milvus، يمكن للمطورين رؤية كيفية دمج النقرات والمبيعات في درجة شعبية وكيفية تمرير تلك الدرجة إلى XGBoost، كل ذلك ضمن نفس سلسلة الدوال. وهذا يجعل منطق الترتيب أسهل في الفهم والصيانة. إعادة الترتيب عبر XGBoost مع سلسلة الدوال مدمجة في Milvus مفتوح المصدر.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. بناء عوامل تصفية العلامات التجارية باستخدام تجميع البحث<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في صفحة نتائج البحث عن <em>مكتب خشب الجوز الداكن المضغوط</em>، يساعد الشريط الجانبي المتسوقين على مقارنة العلامات التجارية قبل تضييق نطاق البحث. يظهر كل اسم علامة تجارية بجوار عدد المطابقات وسعر البداية.</p>
<p>تعرض قائمة المنتجات المكاتب الأعلى ترتيبًا، بينما تلخص مرشحات العلامة التجارية مجموعة أوسع من المرشحين. بالنسبة للشريط الجانبي، نقوم بتشغيل بحث متجه منفصل على صور المنتجات باستخدام نفس مرشحات الفئة والسمات. يعمل <code translate="no">SearchAggregation</code> على تجميع المرشحين حسب العلامة التجارية.</p>
<p>في هذا المثال، يحتفظ <code translate="no">TopHits(size=2)</code> بما يصل إلى مرشحين لكل علامة تجارية.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>بالنسبة لـ Timbermark، يصبح السعر الأدنى من بين السعرين هو سعر البداية الذي يراه المتسوقون في الشريط الجانبي.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>مرشحات العلامة التجارية مع عدد المنتجات المطابقة وأسعار البداية</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">كيف يقلل Milvus من زمن استجابة البحث من البداية إلى النهاية<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>في بنية بحث التجارة الإلكترونية التقليدية، غالبًا ما يجلب التطبيق منتجات أكثر بكثير مما يعرضه. يحتاج إلى بيانات حول كل مرشح لحساب عدد الأوجه وتحضير المدخلات لخدمة تسجيل منفصلة. مع نمو مجموعة المرشحين، يستغرق نقل تلك البيانات بين الخدمات جزءًا أكبر من ميزانية زمن الاستجابة.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>تدفق البيانات في بحث التجارة الإلكترونية مع وبدون إعادة الترتيب والتجميع من جانب الخادم</span>
  </span>
</p>
<p>تشغيل الاسترجاع والتصفية وإعادة الترتيب والتجميع داخل Milvus يُبقي النتائج الوسيطة على الخادم ويلغي الرحلة ذهابًا وإيابًا إلى خدمة تسجيل منفصلة.</p>
<p>بالنسبة لفرق التجارة الإلكترونية، فإن الوقت الموفر في نقل البيانات يترك مساحة أكبر لتحسين جودة البحث. يمكنهم استخدام ذلك الوقت لتقييم مجموعة أوسع من المنتجات أو تشغيل نموذج ترتيب أكثر تطورًا مع تحقيق نفس هدف زمن الاستجابة.</p>
<h2 id="References" class="common-anchor-header">المراجع<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">عرض تفاعلي لإعادة ترتيب نتائج التجارة الإلكترونية</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">مستودع المصدر للعرض التجريبي</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">مرجع سلسلة الوظائف</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">مطابقة الكلمات الرئيسية</a>، <a href="https://milvus.io/docs/phrase-match.md">مطابقة العبارات</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">حقول JSON</a>، <a href="https://milvus.io/docs/json-operators.md">عوامل تشغيل JSON</a>، <a href="https://milvus.io/docs/json-indexing.md">فهرسة JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">مرجع تجميع البحث</a></li>
</ul>
