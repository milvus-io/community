---
id: milvus-3-0-embedding-model-migration.md
title: كيفية تبديل نماذج التضمين في ميلفوس دون إعادة بناء مجموعتك
author: Jack Li
date: 2026-10-22T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/How_to_Switch_Embedding_Models_cover_image_1f20d44e26.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, embedding model migration, RAG retrieval, vector field updates,
  embedding model evaluation
meta_title: |
  How to Switch Embedding Models in Milvus Without Rebuilding Your Collection
desc: >-
  تعلّم كيفية ترقية نماذج التضمين في Milvus 3.0 مع إبقاء البحث متاحًا عبر
  الإنترنت، مع إعادة ملء المتجهات، وتقييم الاسترجاع، والنشر التدريجي، والتراجع.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>ترقية نموذج التضمين تعني إعادة توليد المتجهات لمستنداتك الحالية بينما تستمر طلبات البحث في الوصول. كما تحتاج إلى تقييم النموذج البديل والاحتفاظ بطريقة للتراجع إذا كانت جودة الاسترجاع أو زمن الاستجابة أقل من المطلوب.</p>
<p>يتيح لك ميلفوس 3.0 إضافة حقول المتجهات وإزالتها عبر الإنترنت. يمكنك إبقاء النموذج الحالي يخدم الاستعلامات أثناء ملء حقل منفصل بمتجهات النموذج البديل، وتقييم النتائج، وتحويل حركة المرور تدريجيًا. يتبع هذا البرنامج التعليمي تلك العملية لقاعدة معرفة مستندات، مع الترقية من BGE-small-en-v1.5 إلى BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">الشكل 1. المراحل الست لترحيل نموذج التضمين.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">إعداد التجربة<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يستخدم المثال مجموعة بيانات SciFact من BEIR: 5,183 مستندًا علميًا و300 استعلام اختبار مع أحكام الملاءمة. يشكل عنوان كل مستند وملخصه مقطعًا نصيًا واحدًا، يُخزن ككيان واحد. تبقى المفاتيح الأساسية والتقطيع وإعداد النص كما هي طوال عملية الترحيل بحيث يعزل التقييم تغيير النموذج.</p>
<p>استخدم البيئة التالية لإعادة إنتاج التجربة المرفقة:</p>
<ul>
<li>ميلفوس 3.0.2 و PyMilvus 3.0.2.</li>
<li>لينكس x86_64، بايثون 3.12، و uv. تقوم أوامر الإعداد بتثبيت التبعيات المثبتة بالإصدارات.</li>
<li>استدلال بوحدة المعالجة المركزية (CPU) بصيغة FP32 عبر Sentence Transformers و <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>وصول إلى الشبكة لتنزيل مجموعة بيانات SciFact ونموذجي BGE في التشغيل الأول.</li>
</ul>
<p>ابدأ بمثيل ميلفوس 3.0.2 يمكن الوصول إليه. إذا كنت بحاجة إلى مثيل جديد، اتبع إعداد Docker Compose في المستودع المرفق. ثم احصل على الكود وشغّل التجربة:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>استبدل <code translate="no">--uri</code> بنقطة نهاية ميلفوس الخاصة بك إذا لزم الأمر. يقوم النص البرمجي بتنزيل البيانات وتشغيل عملية الترحيل الكاملة في مجموعة اختبار مخصصة، بما في ذلك التقييم وتحويل حركة المرور وفحوصات التراجع وإزالة الحقل القديم.</p>
<p>ينتهي التشغيل الناجح بحالة <code translate="no">0</code>. تحقق من <code translate="no">artifacts/LATEST_SUCCESS</code> للعثور على دليل التشغيل وتأكد من أن ملف <code translate="no">summary.json</code> يحتوي على <code translate="no">"success": true</code>.</p>
<p>توضح المقاطع البرمجية أدناه المراحل التي ينفذها النص البرمجي. لست بحاجة إلى تنفيذها مرة أخرى بعد تشغيله. تشترك جميعها في نفس العميل ومثيلات النماذج واسم المجموعة. توضح أمثلة HTTP في الخطوة 5 واجهة النص البرمجي؛ إذ يتحكم التشغيل الآلي في تلك الطلبات بنفسه.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">الخطوة 1 بناء الاسترجاع باستخدام النموذج الحالي<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>الدور</strong></th><th><strong>النموذج</strong></th><th><strong>الأبعاد</strong></th></tr>
</thead>
<tbody>
<tr><td>النموذج الحالي</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>النموذج البديل</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>الجدول 1. نماذج التضمين وأبعاد مخرجاتها.</p>
<p>يقبل كلا النموذجين ما يصل إلى 512 رمزًا لكل مدخل؛ ويتم اقتطاع المدخلات الأطول. تستخدم مقاييس الاسترجاع المذكورة هذا الحد وإعداد النص الموصوف أعلاه.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">تهيئة النماذج والعميل</h3><p>حمّل كلا النموذجين باستخدام <code translate="no">SentenceTransformerEmbeddingFunction</code>. يثبت الكود مراجع الإصدارات الخاصة بهما عبر <code translate="no">MODEL_REVISIONS</code> في المستودع. في جميع أنحاء البرنامج التعليمي، تشير <code translate="no">model_a</code> و <code translate="no">vector_a</code> والمسار <code translate="no">"A"</code> إلى BGE-small-en-v1.5؛ بينما تشير نظيراتها من الفئة B إلى BGE-base-en-v1.5.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> torch
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> DataType, MilvusClient
<span class="hljs-keyword">from</span> pymilvus.model.dense <span class="hljs-keyword">import</span> SentenceTransformerEmbeddingFunction
<span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> MODEL_REVISIONS

torch.set_num_threads(<span class="hljs-number">2</span>)

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)
name = <span class="hljs-string">"scifact_model_upgrade"</span>
prefix = <span class="hljs-string">"Represent this sentence for searching relevant passages: "</span>

options = <span class="hljs-built_in">dict</span>(
    device=<span class="hljs-string">"cpu"</span>,
    batch_size=<span class="hljs-number">8</span>,
    normalize_embeddings=<span class="hljs-literal">True</span>,
    query_instruction=prefix,
    doc_instruction=<span class="hljs-string">""</span>,
    cache_folder=<span class="hljs-string">"./models"</span>,
)

model_a = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-small-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"A"</span>],
    **options,
)

model_b = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-base-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"B"</span>],
    **options,
)

model_a.model.max_seq_length = <span class="hljs-number">512</span>
model_b.model.max_seq_length = <span class="hljs-number">512</span>
<button class="copy-code-btn"></button></code></pre>
<p>يتم تكوين تعليمات الاستعلام مرة واحدة عبر <code translate="no">query_instruction</code>. استخدم <code translate="no">encode_queries()</code> لنص الاستعلام و <code translate="no">encode_documents()</code> لنص المستند؛ تطبق هذه الدوال إعدادات التعليمات المناسبة.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">إنشاء المجموعة وإدراج المستندات</h3><p>تُخزن المجموعة الأولية معرّف المستند والعنوان والنص المصدر ومتجه النموذج الحالي:</p>
<table>
<thead>
<tr><th><strong>الحقل</strong></th><th><strong>النوع</strong></th><th><strong>المحتويات</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>VARCHAR مفتاح أساسي</td><td>معرّف مستند SciFact، دون تغيير أثناء الترحيل</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>عنوان المستند المعروض في نتائج البحث</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>العنوان وسطر جديد والملخص المستخدم كمدخل للتضمين</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR بأبعاد 384</td><td>تضمين مولّد بواسطة BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">الجدول 2. حقول المجموعة الأولية.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>تقوم دالة <code translate="no">load_data()</code> المساعدة في المستودع بتنزيل النص الكامل من BEIR. حوّل كل مستند إلى كيان، وولّد تضمين النموذج الحالي له، وأدرج السجلات في دفعات:</p>
<pre><code translate="no" class="language-sql"><span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> load_data

docs, queries, qrels = load_data()

rows = [
    {
        <span class="hljs-string">"id"</span>: d[<span class="hljs-string">"_id"</span>],
        <span class="hljs-string">"title"</span>: d[<span class="hljs-string">"title"</span>],
        <span class="hljs-string">"text"</span>: d[<span class="hljs-string">"title"</span>] + <span class="hljs-string">"\n"</span> + d[<span class="hljs-string">"text"</span>],
    }
    <span class="hljs-keyword">for</span> d <span class="hljs-keyword">in</span> docs
]

<span class="hljs-keyword">for</span> start <span class="hljs-keyword">in</span> <span class="hljs-built_in">range</span>(<span class="hljs-number">0</span>, <span class="hljs-built_in">len</span>(rows), <span class="hljs-number">32</span>):
    batch = rows[start:start + <span class="hljs-number">32</span>]
    vectors = model_a.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
    client.insert(
        name,
        data=[
            {**r, <span class="hljs-string">"vector_a"</span>: v.tolist()}
            <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
        ],
    )
<button class="copy-code-btn"></button></code></pre>
<p>أنشئ فهرس HNSW على <code translate="no">vector_a</code> وحمّل المجموعة. ستقوم الدالة المساعدة أيضًا بإنشاء فهرس الحقل البديل في الخطوة 2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-function">def <span class="hljs-title">create_vector_index</span>(<span class="hljs-params">field</span>):
    <span class="hljs-keyword">params</span></span> = client.prepare_index_params()
    <span class="hljs-keyword">params</span>.add_index(
        field_name=field,
        index_name=field + <span class="hljs-string">"_hnsw"</span>,
        index_type=<span class="hljs-string">"HNSW"</span>,
        metric_type=<span class="hljs-string">"COSINE"</span>,
        <span class="hljs-keyword">params</span>={<span class="hljs-string">"M"</span>: <span class="hljs-number">16</span>, <span class="hljs-string">"efConstruction"</span>: <span class="hljs-number">100</span>},
    )
    client.create_index(name, index_params=<span class="hljs-keyword">params</span>)

client.flush(name)
create_vector_index(<span class="hljs-string">"vector_a"</span>)
client.load_collection(name)
<button class="copy-code-btn"></button></code></pre>
<p>المجموعة جاهزة لعمليات البحث التي تشفر الاستعلامات باستخدام BGE-small-en-v1.5 وتستهدف <code translate="no">vector_a</code>. أبقِ هذا الزوج يخدم الطلبات أثناء تحضير النموذج البديل.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">الخطوة 2 إضافة حقل المتجه البديل<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يُنتج BGE-small-en-v1.5 متجهات بأبعاد 384؛ بينما يُنتج BGE-base-en-v1.5 متجهات بأبعاد 768. لذلك يحتاج النموذج البديل إلى حقل وفهرس خاصين به. ستؤدي كتابة متجهاته إلى <code translate="no">vector_a</code> إلى فشل التحقق من الأبعاد. وحتى عندما تتطابق الأبعاد، لا ينبغي عمومًا لتضمينات النماذج المختلفة مشاركة مساحة استرجاع واحدة.</p>
<p>أبقِ <code translate="no">vector_a</code>، ثم أضف <code translate="no">vector_b</code> وأنشئ الفهرس الخاص به:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>يجب أن تستخدم الحقول المضافة <code translate="no">nullable=True</code>. لا تحتوي السجلات الحالية على متجه النموذج البديل بعد، لذا يمثل ميلفوس تلك القيمة كـ <code translate="no">NULL</code>. لا يؤدي إضافة الحقل إلى تشغيل استدلال التضمين؛ بل يجب على التطبيق حساب المتجهات وكتابتها. لا تزال الاستعلامات تستخدم النموذج الحالي و <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">الخطوة 3 التعبئة اللاحقة لمتجهات النموذج البديل<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>اقرأ النص المصدر في دفعات، وشّفره باستخدام BGE-base-en-v1.5، واكتب المتجهات إلى <code translate="no">vector_b</code> باستخدام المفاتيح الأساسية الحالية. عيّن <code translate="no">partial_update=True</code> للحفاظ على العنوان والنص المصدر وقيم <code translate="no">vector_a</code> المحذوفة من كل عملية upsert.</p>
<p>إذا كان نظام آخر يحتفظ بالنص المصدر، فاسترجع منه وطابقه مع سجلات ميلفوس باستخدام المفتاح الأساسي.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
    name,
    <span class="hljs-built_in">filter</span>=<span class="hljs-string">""</span>,
    output_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"text"</span>],
    batch_size=<span class="hljs-number">32</span>,
    consistency_level=<span class="hljs-string">"Strong"</span>,
)

first_batch = <span class="hljs-literal">True</span>

<span class="hljs-keyword">try</span>:
    <span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
        batch = iterator.<span class="hljs-built_in">next</span>()
        <span class="hljs-keyword">if</span> <span class="hljs-keyword">not</span> batch:
            <span class="hljs-keyword">break</span>

        vectors = model_b.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
        client.upsert(
            name,
            data=[
                {<span class="hljs-string">"id"</span>: r[<span class="hljs-string">"id"</span>], <span class="hljs-string">"vector_b"</span>: v.tolist()}
                <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
            ],
            partial_update=<span class="hljs-literal">True</span>,
        )

        <span class="hljs-keyword">if</span> first_batch:
            client.flush(name)
            client.load_collection(
                name,
                load_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"text"</span>, <span class="hljs-string">"vector_a"</span>, <span class="hljs-string">"vector_b"</span>],
            )
            client.refresh_load(name)
            first_batch = <span class="hljs-literal">False</span>
<span class="hljs-keyword">finally</span>:
    iterator.close()
<button class="copy-code-btn"></button></code></pre>
<p>بعد الدفعة الأولى، يتضمن المثال <code translate="no">vector_b</code> في الحقول المُحمّلة ويحدّث التحميل. تتحقق تجربة المصدر من إمكانية استرجاع السجلات المعبّأة بأثر رجعي عبر هذا الحقل، بينما تُستبعَد السجلات التي لا يزال <code translate="no">vector_b</code> فيها <code translate="no">NULL</code> من عمليات البحث عليه.</p>
<p>يستخدم التقييم مجموعة مستندات ثابتة. في تطبيق حي، يجب عليك أيضًا مزامنة المستندات التي تم إنشاؤها أو تغييرها أثناء التعبئة الخلفية. أبقِ متجهات النموذج الحالي محدّثة طوال نافذة التراجع، وتأكد من أن متجهات نموذج الاستبدال قد اكتملت قبل تحويل حركة المرور.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">الخطوة 4: التحقق من التعبئة الخلفية ومقارنة الاسترجاع<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>قبل إرسال حركة المرور إلى نموذج الاستبدال، تأكد من كتابة جميع المتجهات المطلوبة، واكتمال المزامنة التزايدية، وجهوزية الفهرس الجديد، وتحميل <code translate="no">vector_b</code>. ابحث في الحقل الجديد للتحقق من الاسترجاع. يتحقق النص البرمجي الكامل أيضًا من النصوص والمتجهات المخزنة سجلًا بسجل. استمر في استخدام النموذج الحالي إذا فشل أي فحص.</p>
<p>المقتطف التالي يستدعي flush للمجموعة، ويحدّث التحميل، وينتظر حتى 180 ثانية لاكتمال فهرس حقل الاستبدال:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time

client.flush(name)
client.refresh_load(name)

deadline = time.monotonic() + <span class="hljs-number">180</span>
<span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
    state = client.describe_index(name, <span class="hljs-string">"vector_b_hnsw"</span>)
    <span class="hljs-keyword">if</span> (
        state.get(<span class="hljs-string">"state"</span>) == <span class="hljs-string">"Finished"</span>
        <span class="hljs-keyword">and</span> state.get(<span class="hljs-string">"pending_index_rows"</span>, <span class="hljs-number">0</span>) == <span class="hljs-number">0</span>
    ):
        <span class="hljs-keyword">break</span>
    <span class="hljs-keyword">if</span> time.monotonic() &gt; deadline:
        <span class="hljs-keyword">raise</span> TimeoutError(<span class="hljs-built_in">str</span>(state))
    time.sleep(<span class="hljs-number">1</span>)
<button class="copy-code-btn"></button></code></pre>
<p>حالة جاهزية الفهرس لا تؤكد بحد ذاتها أن كل مستند يحتوي على متجه استبدال. أكمل فحوصات التعبئة الخلفية قبل التقييم أو تحويل حركة المرور.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">تقييم كلا النموذجين على نفس الاستعلامات</h3><p>تقارن التجربة مقياسين عبر جميع استعلامات اختبار SciFact البالغ عددها 300:</p>
<ul>
<li><strong>Recall@10</strong> يقيس نسبة المستندات ذات الصلة المسترجعة في أفضل 10 نتائج.</li>
<li><strong>nDCG@10</strong> يراعي كلاً من الصلة وموضع الترتيب ضمن تلك النتائج.</li>
</ul>
<p>يتم حساب متوسط المقياسين عبر الاستعلامات. قم بتشفير كل استعلام باستخدام النموذج الذي أنشأ متجهات المستندات للحقل الهدف. بالنسبة لنموذج الاستبدال، استدعِ <code translate="no">encode_queries()</code> مع نص الاستعلام الخام؛ فهو يطبّق التعليمات المكوّنة أثناء التهيئة، لذا لا تُضِف التعليمات مرة أخرى في البداية.</p>
<pre><code translate="no" class="language-python">query_ids = <span class="hljs-built_in">sorted</span>(qrels, key=<span class="hljs-built_in">int</span>)
query_vectors_b = model_b.encode_queries([
    queries[qid] <span class="hljs-keyword">for</span> qid <span class="hljs-keyword">in</span> query_ids
])
results_b = client.search(
    name,
    anns_field=<span class="hljs-string">"vector_b"</span>,
    data=[v.tolist() <span class="hljs-keyword">for</span> v <span class="hljs-keyword">in</span> query_vectors_b],
    limit=<span class="hljs-number">10</span>,
    search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
    consistency_level=<span class="hljs-string">"Strong"</span>,
)
<button class="copy-code-btn"></button></code></pre>
<p>بالنسبة لخط الأساس، قم بتشفير الاستعلامات نفسها باستخدام <code translate="no">model_a</code> وابحث في <code translate="no">vector_a</code>. يحسب النص البرمجي الكامل المقياسين ويحفظ أحكام الصلة ومعرّفات المستندات المسترجعة ونتائج كل استعلام، مما يتيح لك فحص التحسينات والتراجعات الفردية.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">الشكل 2. جودة الاسترجاع على SciFact قبل ترقية النموذج وبعدها.
</p><p>في تجربة المصدر، ارتفع Recall@10 من 0.8362 إلى 0.8742، وارتفع nDCG@10 من 0.7127 إلى 0.7404. تنطبق هذه النتائج على مجموعة المستندات ومجموعة الاستعلامات والإعدادات هذه. قم بتقييم نموذج الاستبدال على عبء العمل الخاص بك قبل نقل حركة مرور الإنتاج.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">الخطوة 5: نقل حركة المرور والاحتفاظ بإمكانية التراجع<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بمجرد اجتياز التحقق، أرسل حصة صغيرة من الطلبات إلى نموذج الاستبدال. راقب جودة الاسترجاع ووقت الاستجابة ومعدلات الخطأ قبل زيادة تلك الحصة. خلال فترة الملاحظة، أبقِ النموذج الحالي متاحًا للاستدلال ومتجهات مستنداته محدّثة.</p>
<p>اربط كل نموذج بحقل المتجهات المستهدف لديه كإصدار استرجاع واحد. حدّد هذا الزوج في بداية الطلب واستخدمه لكل من تشفير الاستعلام والبحث، بحيث لا يمكن لتغيير المسار الافتراضي أن يغيّر إعدادات الطلب في منتصف التنفيذ.</p>
<pre><code translate="no" class="language-python">routes = {
    <span class="hljs-string">"A"</span>: (model_a, <span class="hljs-string">"vector_a"</span>),
    <span class="hljs-string">"B"</span>: (model_b, <span class="hljs-string">"vector_b"</span>),
}

<span class="hljs-keyword">def</span> <span class="hljs-title function_">search</span>(<span class="hljs-params">question, version</span>):
    model, field = routes[version]  <span class="hljs-comment"># Fix the model-field pair at request start.</span>
    vector = model.encode_queries([question])[<span class="hljs-number">0</span>].tolist()
    <span class="hljs-keyword">return</span> client.search(
        name,
        data=[vector],
        anns_field=field,
        limit=<span class="hljs-number">10</span>,
        output_fields=[<span class="hljs-string">"title"</span>],
        search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
        consistency_level=<span class="hljs-string">"Strong"</span>,
    )
<button class="copy-code-btn"></button></code></pre>
<p>تقبل واجهة HTTP الخاصة بالتجربة إصدارًا صريحًا. يؤدي تعيين <code translate="no">version</code> إلى <code translate="no">"B"</code> إلى تحديد BGE-base-en-v1.5 و<code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>يعمل خادم HTTP فقط أثناء تنشيط سكربت التجربة. توضح هذه الأوامر واجهته؛ يمكن لتغييرات التوجيه اليدوية أثناء تشغيل آلي أن تتعارض مع التجربة.</p>
<p>تتحقق التجربة من التوجيه المختلط للإصدارات عبر 30 طلبًا: 6 منها تستخدم نموذج الاستبدال و24 تستخدم النموذج الحالي. هذا يتحقق من سلوك التوجيه في ظل تزامن منخفض؛ ولا يثبت جاهزية الإنتاج أو يقيس جودة الاسترجاع مع مستخدمين حقيقيين.</p>
<p>في بيئة الإنتاج، خصّص حركة المرور باستمرار حسب المستخدم أو المستأجر أو الجلسة. عندما يجتاز التوزيع التدريجي التحقق، اجعل إصدار الاسترجاع البديل هو الافتراضي:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>إذا كانت جودة الاسترجاع أو زمن الاستجابة أو معدلات الخطأ دون المستوى المطلوب خلال فترة الملاحظة، وجّه الطلبات اللاحقة إلى النموذج الحالي:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>احتفظ بحقلي المتجهات معًا، وعالج المشكلة، وأعد التحقق من الخطوة 4 قبل محاولة التبديل مرة أخرى.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">الخطوة 6: إزالة حقل المتجهات القديم<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بعد فترة الملاحظة، تأكد من عدم الحاجة إلى التراجع بعد الآن. وجّه جميع الطلبات إلى نموذج الاستبدال، وتوقف عن كتابة متجهات النموذج الحالي، وانتظر انتهاء جميع الطلبات قيد التنفيذ التي تستخدم النموذج الحالي. ثم أزل <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>تحقق من أن <code translate="no">describe_collection()</code> لم يعد يُدرج <code translate="no">vector_a</code> وأن <code translate="no">list_indexes()</code> لم يعد يُدرج <code translate="no">vector_a_hnsw</code>. في تجربة المصدر، أدى الحذف إلى إزالة الحقل والفهرس المرتبط به مع الحفاظ على <code translate="no">vector_b</code> ومعرّفات المستندات والعناوين والنص المصدر. بقيت السجلات الجديدة التي تحتوي على متجهات نموذج الاستبدال فقط قابلة للبحث.</p>
<p>إن حذف الحقل ينهي مسار التراجع البسيط: إذ لم يعد تغيير المسار وحده قادرًا على استعادة استرجاع النموذج الحالي. تستخدم التجربة فترة ملاحظة ثابتة في ظل تزامن منخفض؛ بينما يتطلب النشر في الإنتاج عدّ الطلبات أو آلية تصريف لتأكيد اكتمال طلبات الإصدار القديم.</p>
<p>تُستعاد المساحة الفعلية في تخزين الكائنات لاحقًا عبر عمليات الخلفية. أثناء الترحيل، خصّص ميزانية لكلتا مجموعتي المتجهات والفهارس، بالإضافة إلى تكلفة الاستدلال الإضافية لتوليد التضمينات.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">إكمال الترحيل<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>يكتمل الترحيل عندما تستخدم عمليات البحث BGE-base-en-v1.5 مع <code translate="no">vector_b</code>، وعندما تملأ عمليات الكتابة الجديدة هذا الحقل، وعندما تتم إزالة الحقل والفهرس غير المستخدمين. إن إبقاء إصدارَي الاسترجاع متاحين طوال مراحل التعبئة الخلفية والتقييم والتوزيع يمنحك الوقت للتحقق من نموذج الاستبدال قبل الالتزام به. استخدم التسلسل نفسه مع مجموعة مستندات ومجموعة استعلامات ممثلة عند التخطيط لترقية النموذج الخاص بك.</p><h2 id="References" class="common-anchor-header">المراجع<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">تعليمات كاملة للتجربة وإعادة الإنتاج</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">مكتبة تكامل نماذج Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR ومجموعة بيانات SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">مواصفات نموذج BGE وتعليمات الاستعلام</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">تغييرات مخطط مجموعة Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">التحديثات الجزئية في Milvus</a></p>
