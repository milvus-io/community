---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: كيف قمت بنشر Milvus 3.0 على GKE باستخدام Milvus Operator وGCS
author: mangohero
date: 2026-12-30T00:00:00.000Z
cover: >-
  raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-cover.jpeg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, Kubernetes, GKE'
meta_keywords: >-
  deploy Milvus on GKE, Milvus Operator, GCS instead of MinIO, GKE Workload
  Identity, Woodpecker WAL
meta_title: |
  How I Deployed Milvus 3.0 on GKE with Milvus Operator and GCS
desc: >-
  لقد استخدمت GCS وWoodpecker المدمج لنشر Milvus على GKE دون تشغيل MinIO أو
  Kafka أو Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>نُشرت هذه المقالة في الأصل باللغة اليابانية بواسطة <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero على Qiita</a> ضمن <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a>.</em></p>
<p>عندما احتجت إلى إعداد البحث المتجهي، قررت تجربة استضافة Milvus بنفسي على Google Kubernetes Engine (GKE).</p>
<p>باستخدام Docker Compose، تمكنت من تشغيل Milvus محليًا في وقت قصير. ولكن ما إن بدأت التفكير في نشر مجموعة (Cluster) على Kubernetes، حتى راودتني بعض الأسئلة.</p>
<ul>
<li><p>هل كان يتعين عليّ تشغيل MinIO بنفسي؟</p></li>
<li><p>وهل كنت سأحتاج إلى Kafka أو Pulsar أيضًا؟</p></li>
<li><p>هل كان بإمكاني الاكتفاء باستخدام Google Cloud Storage (GCS)؟</p></li>
</ul>
<p>كما أنني لم أرغب في تتبع مفاتيح JSON الخاصة بحسابات الخدمة. وبصراحة، بدا لي تشغيل قاعدة بيانات على Kubernetes أمرًا شاقًا للغاية.</p>
<p>معظم التطبيقات التي أعمل معها هي تطبيقات عديمة الحالة (Stateless). أردت أن تكون قائمة الأشياء التي يتعين عليّ إدارتها قصيرة قدر الإمكان.</p>
<p>استخدمت <strong>Milvus Operator</strong> لإدارة المجموعة، و<strong>Workload Identity</strong> لمنحها الوصول إلى <strong>GCS</strong>. كان استخدام GCS للتخزين و<strong>Woodpecker</strong> لسجل الكتابة المسبقة (Write-Ahead Log) يعني أنني لم أعد بحاجة إلى تشغيل MinIO أو Kafka أو Pulsar. سأوضح لك كيف جمعتها معًا على GKE، وما العقبات التي واجهتني، وكيف تحققت من الاتصال من جهاز الكمبيوتر الخاص بي باستخدام كل من REST API وPython SDK.</p>
<h2 id="What-I-Built" class="common-anchor-header">ما قمت ببنائه<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>هذا ما بدت عليه مجموعتي.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>يعمل هذا الرسم البياني على تبسيط مسار البحث. لا تعمل دائمًا عقدة StreamingNode مع نفس عقدة QueryNode.</span>
  </span>
</p><table>
<thead>
<tr><th>المكوّن</th><th>الإعداد الخاص بي</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>إدارة النشر</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>تخزين الكائنات</td><td>Google Cloud Storage</td></tr>
<tr><td>سجل الكتابة المسبقة (WAL)</td><td>Woodpecker في الوضع المضمّن</td></tr>
<tr><td>البيانات الوصفية</td><td>3 أعضاء etcd</td></tr>
<tr><td>مصادقة GCS</td><td>Workload Identity</td></tr>
<tr><td>نوع الخدمة</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>لقد ثبّتّ Milvus و Milvus Operator على الإصدارات التي اختبرتها. إذا كنت تتساءل عن سبب تشغيلي لعقدتي StreamingNode بالإضافة إلى عقدتي QueryNode، فسأوضح ذلك في <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>الخطوة 4</strong></a>.</p><h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">لماذا اخترت هذا الإعداد<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">إدارة النشر باستخدام Milvus Operator</h3><p>يتكون كتلة Milvus من عدة أجزاء متحركة. هل يسبب لك التفكير في إدارة كل تلك الـ Deployments والـ Services والـ StatefulSets بنفسك بعض الدوار؟ لقد سبّب ذلك لي الدوار بالفعل.</p>
<p>هنا يأتي دور <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. بمجرد تثبيته، يمكنك تعريف مورد مخصص (CR) في Kubernetes مثل هذا المورد.</p><pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>يقرأ المشغّل (Operator) المورد المخصص (CR)، ثم ينشئ ويدير موارد Kubernetes التي يحتاجها Milvus. إذا كنت تعمل بالفعل مع Kubernetes، فيجب أن يبدو هذا مألوفًا جدًا بالنسبة لك.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">استخدام GCS بدلاً من MinIO</h3><p>نظرًا لأنني كنت بالفعل على Google Cloud، أردت استخدام GCS للتخزين الكائني. يدعم Milvus التخزين الكائني الخارجي، لذا كان بإمكاني توجيهه مباشرةً إلى حاوية GCS. وقد أنقذني ذلك من إعداد MinIO داخل المجموعة وتتبّع مقدار مساحة القرص المتبقية لديه.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">تخطي Kafka وPulsar باستخدام Woodpecker</h3><p>كان هذا الجزء المفضل لدي في الإعداد بأكمله.</p><p>تستخدم Milvus سجل كتابة مسبق (WAL) للحفاظ على ديمومة البيانات والتعافي من الأعطال. تستخدم النشرات الموزعة تقليديًا Kafka أو Pulsar لتسجيل الكتابة المسبقة.</p>
<p>اخترت <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>، وهو نظام WAL سحابي أصلي. في الوضع المدمج، يعمل Woodpecker داخل StreamingNode ويكتب السجل إلى تخزين الكائنات. وهذا يعني أنني تمكنت من استخدام GCS لـ WAL أيضًا.</p>
<p>إليك ما توصلت إليه.</p>
<table>
<thead>
<tr><th>المكوّن</th><th>هل كان عليّ تشغيله في المجموعة؟</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>نعم</td></tr>
<tr><td>etcd</td><td>نعم</td></tr>
<tr><td>MinIO</td><td>لا</td></tr>
<tr><td>Kafka</td><td>لا</td></tr>
<tr><td>Pulsar</td><td>لا</td></tr>
<tr><td>خادم Woodpecker منفصل</td><td>لا</td></tr>
</tbody>
</table>
<p>الآن هذه قائمة يمكنني التعايش معها.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">الخطوة 0: تحقق من مجموعة GKE الخاصة بك<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بدأت بمجموعة GKE Standard موجودة. إليك ما ستحتاجه للمتابعة.</p>
<ul>
<li><p>مشروع Google Cloud للاختبار مع تفعيل واجهة برمجة تطبيقات بيانات اعتماد حساب الخدمة في IAM</p></li>
<li><p>مجموعة GKE Standard مع تفعيل اتحاد هوية أعباء العمل لـ GKE</p></li>
<li><p>فئة التخزين <code translate="no">premium-rwo</code></p></li>
<li><p>أداة سطر الأوامر <code translate="no">gcloud</code>، <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">المكوّن الإضافي لمصادقة GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>)، و<code translate="no">kubectl</code></p></li>
<li><p>صلاحية تكوين إدارة الهوية والوصول (IAM) وتثبيت تعريفات الموارد المخصصة (CRDs)</p></li>
</ul>
<p>إليك مجموعات العقد التي استخدمتها. أعداد العقد هي إجمالي لكل مجموعة عبر جميع المناطق.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>مجموعة العقد</th><th>نوع الجهاز</th><th>العقد</th><th>المكوّنات</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div>
<p>تتعامل QueryNodes مع طلبات البحث. منحتهم مجموعة عقد خاصة بهم حتى أتمكن من توسيع نطاقها بشكل مستقل مع نمو حركة البحث. تم وضع كلتا حجرتي StreamingNode في <code translate="no">default-pool</code>. استخدمت خاصية عدم التقارب للحجرات (pod anti-affinity) لإبقائها على عقد Kubernetes منفصلة.</p>
<p>إذا كنت تريد فقط تجربة هذا، فستكفي مجموعة عقد واحدة بموارد معالجة وذاكرة كافية. اضبط إعدادات <code translate="no">nodeSelector</code> في ملف YAML في <a href="#Step-4-Configure-the-Milvus-Cluster">الخطوة 4</a> لتتوافق مع بيئتك. ستظل بحاجة إلى <strong>ثلاث عقد Kubernetes مؤهلة على الأقل</strong> إذا كنت تريد وضع كل من حجرات etcd الثلاث على عقدة منفصلة، كما فعلت.</p>
<blockquote>
<p><strong>ملاحظة حول التكلفة.</strong> هذا إعداد تجريبي. جميع عقد GKE والقرص الدائم وGCS تتكبد رسومًا. أوصي باستخدام مشروع اختبار مخصص.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">تعيين متغيرات البيئة</h3><p>حدّث هذه القيم بما يتوافق مع بيئتك.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> PROJECT_ID=<span class="hljs-string">"your-project-id"</span>
<span class="hljs-built_in">export</span> CLUSTER_NAME=<span class="hljs-string">"your-gke-cluster"</span>
<span class="hljs-built_in">export</span> LOCATION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> REGION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> BUCKET_NAME=<span class="hljs-string">"your-unique-milvus-bucket"</span>

<span class="hljs-built_in">export</span> NAMESPACE=<span class="hljs-string">"milvus-demo"</span>
<span class="hljs-built_in">export</span> KSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_EMAIL=<span class="hljs-string">"<span class="hljs-variable">${GSA_NAME}</span>@<span class="hljs-variable">${PROJECT_ID}</span>.iam.gserviceaccount.com"</span>
<button class="copy-code-btn"></button></code></pre>
<p>إذا كنت تستخدم مجموعة أحادية المنطقة (zonal cluster)، فاضبط <code translate="no">LOCATION</code> على اسم المنطقة.</p>
<p>اتصل بـ GKE وتحقق من السياق الحالي ومجموعات العقد والمناطق وفئة التخزين.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>إذا كنت تعمل مع عدة مجموعات Kubernetes، فتوقف لثانية للتحقق من المجموعة التي أنت متصل بها. فاكتشاف أنك اخترت المجموعة الخاطئة بعد نشر قاعدة بيانات ليس بالأمر الممتع.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">الخطوة 1. تثبيت Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>استخدمت <code translate="no">kubectl apply</code> مع ملف البيان (manifest) من مشروع Milvus Operator. لن تحتاج إلى تثبيت Helm CLI محليًا. علامة الإصدار في الرابط تثبّت الـ Operator على الإصدار الذي اختبرته.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>انتظر حتى يبدأ الـ Operator، ثم تحقق من أن Kubernetes قد سجّل موارد Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>يجب أن ترى شيئًا مشابهًا لهذا.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>استخدمت مورد <code translate="no">Milvus</code> تحت <code translate="no">milvus.io/v1beta1</code>. يمكنك العثور على تعليمات التثبيت الكاملة في <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">دليل نشر Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">الخطوة 2. إنشاء دلو GCS لـ Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أنشئ دلوًا مخصصًا لـ Milvus في نفس المنطقة التي توجد بها مجموعة GKE الخاصة بك.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>استخدمت المسار التالي لبيانات Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">الخطوة 3. منح Milvus حق الوصول إلى GCS باستخدام Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>الآن تحتاج حِزم Milvus (Pods) إلى وسيلة للمصادقة على GCS. كان بإمكاني إنشاء مفتاح JSON لحساب خدمة وتخزينه في Kubernetes Secret. أردت تجنب إدارة مفتاح طويل الأمد، لذلك استخدمت Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>يستخدم بود ميلفوس حساب خدمة Kubernetes مرتبطًا بحساب خدمة Google. تتحكم IAM في ما يمكن أن يفعله حساب خدمة Google هذا في السلة.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">التحقق من تمكين Workload Identity</h3><p>ابدأ بالعنقود.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>إذا كان Workload Identity مفعّلاً، فسترى اسم Workload Pool يشبه هذا.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>الآن تحقق من العقد.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>ابحث عن <code translate="no">true</code> على العقد حيث تخطط لتشغيل Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">إنشاء حساب خدمة Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">منح الوصول إلى السلة</h3><p>أولاً، اسمح لحساب خدمة Google (GSA) بقراءة بيانات تعريف السلة وسرد الكائنات.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>بعد ذلك، امنحه حق الوصول للقراءة والكتابة إلى الكائنات الموجودة تحت <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>هناك تفصيل جدير بالملاحظة هنا. يمنح GCS الوصول إلى <code translate="no">storage.objects.list</code> على مستوى السلة. حتى مع شرط البادئة أعلاه، يمكن للحساب رؤية أسماء الكائنات والبيانات الوصفية التي يتم إرجاعها عند سرد الكائنات **عبر السلة بأكملها**. لهذا السبب استخدمت سلة مخصصة لـ Milvus.</p>
<p>راجع <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">شروط IAM في Cloud Storage</a> للحصول على التفاصيل.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">إنشاء حساب خدمة Kubernetes</h3><p>أنشئ مساحة الأسماء (namespace) وحساب خدمة Kubernetes (KSA) الذي ستستخدمه بودات Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">ربط حسابَي الخدمة</h3><p>اسمح لـ KSA بالعمل بصفته GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>ثم أضف التعليق التوضيحي إلى KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>هذا اعتنى بالمصادقة. لم أضطر إلى إنشاء مفتاح JSON أو مفتاح وصول أو مفتاح سري.</p>
<p>إذا كنت لا تزال غير قادر على الوصول إلى GCS، فانظر <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>«أين علقت»</strong></a> أدناه. كما توثّق Google الإعداد في <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">اتحاد هوية عبء العمل لـ GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">الخطوة 4. قم بتكوين مجموعة Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أخيرًا، حان الوقت لتكوين Milvus!</p>
<p>احفظ ما يلي باسم <code translate="no">milvus.yaml</code>. إذا غيّرت <code translate="no">NAMESPACE</code> أو <code translate="no">KSA_NAME</code> في <a href="#Set-the-Environment-Variables">الخطوة 0</a>، فحدّث <code translate="no">metadata.namespace</code> أو <code translate="no">spec.components.serviceAccountName</code> هنا ليتطابق. إذا كانت مجموعات العقد لديك بأسماء مختلفة، فحدّث جميع إدخالات <code translate="no">nodeSelector</code> الثلاثة، بما في ذلك إدخال etcd. أمر <code translate="no">sed</code> في <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">الخطوة 5</a> يستبدل اسم الحاوية فقط.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: demo
  namespace: milvus-demo

spec:
  mode: cluster

  components:
    image: milvusdb/milvus:v3.0.6
    serviceAccountName: milvus-runtime

    nodeSelector:
      cloud.google.com/gke-nodepool: default-pool
      iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

    proxy:
      replicas: 1
      serviceType: ClusterIP
      resources:
        requests:
          cpu: 250m
          memory: 512Mi

    mixCoord:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 1Gi

    dataNode:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    streamingNode:
      replicas: 2

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: streamingnode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    queryNode:
      replicas: 2

      nodeSelector:
        cloud.google.com/gke-nodepool: milvus-query
        iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: querynode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: <span class="hljs-string">"2"</span>
          memory: 6Gi
        limits:
          memory: 10Gi

  dependencies:
    msgStreamType: woodpecker

    woodpecker:
      external: <span class="hljs-literal">false</span>

    storage:
      external: <span class="hljs-literal">true</span>
      <span class="hljs-built_in">type</span>: S3
      endpoint: storage.googleapis.com:443

    etcd:
      inCluster:
        chartVersion: etcd-v8
        deletionPolicy: Retain
        pvcDeletion: <span class="hljs-literal">false</span>

        values:
          replicaCount: 3

          nodeSelector:
            cloud.google.com/gke-nodepool: default-pool

          podAntiAffinityPreset: hard

          pdb:
            create: <span class="hljs-literal">true</span>
            minAvailable: 2

          persistence:
            enabled: <span class="hljs-literal">true</span>
            storageClass: premium-rwo
            size: 10Gi

          resources:
            requests:
              cpu: 250m
              memory: 512Mi

  config:
    minio:
      bucketName: <span class="hljs-string">"YOUR_BUCKET_NAME"</span>
      rootPath: milvus-data
      cloudProvider: gcp
      useIAM: <span class="hljs-literal">true</span>
      useSSL: <span class="hljs-literal">true</span>

    woodpecker:
      storage:
        <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>هذا قدر كبير من YAML! دعنا نلقي نظرة فاحصة على خمسة أجزاء منه.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">لماذا يقول التكوين MinIO إذا كنت أستخدم GCS؟</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>في المرة الأولى التي رأيت فيها هذا، فكرت: “انتظر، هل أحتاج إلى MinIO بعد كل هذا؟”</p>
<p>يستخدم Milvus قسم <code translate="no">minio</code> لتهيئة الاتصال بتخزين الكائنات. وفي الجزء الأعلى قليلاً من الملف، أخبرتُ المشغِّل باستخدام تخزين خارجي.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>مع ضبط <code translate="no">external: true</code>، لا يقوم المشغِّل بنشر MinIO في الكتلة. نقطة النهاية هنا هي الواجهة المتوافقة مع S3 لخدمة GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">كيف يشارك Woodpecker نفس الـ Bucket</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>يظهر <code translate="no">minio</code> مرة أخرى! هذا يخبر Woodpecker المضمّن (embedded) أن يستخدم نفس تخزين الكائنات الذي يستخدمه Milvus. في حالتي، تذهب سجلات WAL أيضًا إلى GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">لماذا وضعت ثلاث بودات etcd على عُقد منفصلة</h3><p>يحتفظ etcd بالبيانات الوصفية للكتلة، لذلك أردت التأكد من أن جميع الأعضاء الثلاثة يعملون على عُقد Kubernetes مختلفة. استخدمت قاعدة anti-affinity الصارمة للبودات لتحقيق ذلك.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>كما منحت كل عضو قرصًا دائمًا خاصًا به باستخدام StorageClass من نوع <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">لماذا يحصل QueryNode على Node Pool خاص به</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>مع وجود QueryNodes في تجمع خاص بها، يمكنني منحها موارد أكثر مع نمو حركة البحث دون الحاجة إلى زيادة موارد المكونات الأخرى.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">لماذا قمت أيضًا بتشغيل بودتين من StreamingNode</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>هذا هو الجزء الذي غفلت عنه في البداية. كنت قد خططت لتشغيل عقدتي QueryNode لمعالجة عمليات البحث. قد تظن أن عقدة StreamingNode واحدة تكفي، أليس كذلك؟</p>
<p>اتضح أنه في إعداد Milvus v3.0.6 الخاص بي، تشارك StreamingNodes أيضًا في عمليات البحث. لقد بحثت في <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">كود QueryCoord</a> ووجدت أنه يتحقق أيضًا من عدد StreamingNodes المتاحة عند تعيين النسخ المتماثلة (replicas).</p>
<p><strong>لتحميل مجموعة (collection) بنسختين متماثلتين في هذا الإعداد، سأحتاج إلى عقدتي QueryNode على الأقل وعقدتي StreamingNode.</strong> تحدد حقول <code translate="no">replicas</code> في ملف YAML عدد البودات لكل مكوّن. وتقوم بتعيين عدد النسخ للمجموعة بشكل منفصل.</p>
<p>تطلب كل بودة من StreamingNode مقدار <code translate="no">500m</code> من وحدات المعالجة المركزية و <code translate="no">2Gi</code> من الذاكرة. أي ما مجموعه نواة معالجة واحدة و <code translate="no">4Gi</code> من الذاكرة. وبسبب قاعدة anti-affinity، كنت بحاجة إلى عقدتين مختلفتين في <code translate="no">default-pool</code>، بحيث تتسع كل منهما لبودة واحدة.</p>
<p>لمزيد من التفاصيل حول كيفية عمل عمليات البحث، راجع <a href="https://milvus.io/docs/data_processing.md">معالجة البيانات في Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">الخطوة 5: نشر الكتلة والتحقق من صحتها<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>أولاً، تحقق من ملف YAML باستخدام تشغيل تجريبي من جانب الخادم (dry run).</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>بالنسبة لمورد Milvus جديد، تبدو عملية التشغيل التجريبي الناجحة (dry run) بهذا الشكل. فهي تُخبرك أن خادم API قبلَ البيان (manifest). لم تتم جدولة البودات بعد.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>استخدمت <code translate="no">kubectl create</code> في أول عملية نشر. إذا كان هناك مورد Milvus بنفس الاسم موجودًا بالفعل، يتوقف الأمر مع ظهور خطأ ويتركه دون تغيير. أضفتُ <code translate="no">--save-config</code> حتى أتمكن من استخدام <code translate="no">kubectl apply</code> للتغييرات المستقبلية.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>الآن يتولّى المشغِّل (Operator) المهمة. لنراقب ظهور البودات.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>بعد قليل، هذا ما رأيته.</p>
<pre><code translate="no" class="language-plaintext">NAME                                  READY   STATUS    RESTARTS
demo-etcd-0                           1/1     Running   0
demo-etcd-1                           1/1     Running   0
demo-etcd-2                           1/1     Running   0
demo-milvus-datanode-xxxxx            1/1     Running   0
demo-milvus-mixcoord-xxxxx            1/1     Running   0
demo-milvus-proxy-xxxxx               1/1     Running   0
demo-milvus-querynode-0-xxxxx         1/1     Running   0
demo-milvus-querynode-0-yyyyy         1/1     Running   0
demo-milvus-streamingnode-xxxxx       1/1     Running   0
demo-milvus-streamingnode-yyyyy       1/1     Running   0
<button class="copy-code-btn"></button></code></pre>
<p>عند جمع Milvus و etcd معًا، كان لديّ عشرة بودات، جميعها بحالة <code translate="no">Running</code>. وبمجرد أن تُظهر البودات العشرة <code translate="no">1/1</code> في عمود <code translate="no">READY</code>، اضغط <code translate="no">Ctrl+C</code> لإيقاف المراقبة.</p>
<table>
<thead>
<tr><th>المكوّن</th><th>البودات</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>المجموع</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>وانظر إلى ذلك. لا يوجد MinIO أو Kafka أو Pulsar في القائمة على الإطلاق!</p>
<p>بعد ذلك، تحقق من حالة Milvus نفسها.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>عندما تكون قيمة <code translate="no">STATUS</code> هي <code translate="no">Healthy</code>، يكون العنقود قد اجتاز فحص الصحة الخاص بالمشغِّل.</p>
<p>الآن تحقق من طلبات وحدات التخزين الدائمة (PVCs).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>في عنقودي، كانت بودات etcd الثلاثة هي الوحيدة التي تستخدم وحدات تخزين دائمة.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">الخطوة 6. التحقق من مواضع البودات وكشف الخدمة<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>هل استقرت البودات على العُقد التي كنت أنويها؟</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>قارنت عمود <code translate="no">NODE</code> في قائمة البودات بقائمة العُقد، وتحققت من ثلاثة أمور.</p>
<ul>
<li><p>عملت بودات etcd الثلاثة على ثلاث عُقد مختلفة في <code translate="no">default-pool</code>.</p></li>
<li><p>عمل بودا StreamingNode على عُقدتين مختلفتين في <code translate="no">default-pool</code>.</p></li>
<li><p>عمل بودا QueryNode على عُقدتين مختلفتين في <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>لم أكن بحاجة إلى كشف Milvus خارج العنقود، لذلك عيّنتُ نوع الخدمة إلى <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>الخدمة التي يجب استخدامها هنا هي <code translate="no">demo-milvus</code>. نوعها <code translate="no">TYPE</code> هو <code translate="no">ClusterIP</code>، ويُظهر <code translate="no">EXTERNAL-IP</code> القيمة <code translate="no">&lt;none&gt;</code>. لم تخصص Kubernetes لها عنوان IP خارجي.</p>
<p>في هذه المرحلة، كانت Milvus في حالة <code translate="no">Healthy</code>، وقد تأكدت من مواضع البودات، ووحدات تخزين etcd PVCs، وكيفية كشف الخدمة.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">الخطوة 7: الاتصال بـ Milvus من جهازك<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>حان الوقت لمعرفة ما إذا كان بإمكاني الاتصال فعليًا من جهازي.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">إعداد إعادة توجيه المنافذ</h3><p>باستخدام <code translate="no">kubectl port-forward</code>، يمكنني ترك الخدمة كنوع <code translate="no">ClusterIP</code> والاستمرار في الاتصال بـ Milvus محليًا.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>اترك هذا الطرفية مفتوحة وقم بتشغيل الأوامر التالية في طرفية ثانية. لم أكن قد فعّلت مصادقة Milvus في بيئة الاختبار هذه. استخدمت REST API وPython SDK لسؤال Milvus عن قائمة المجموعات.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">اختبار الاتصال باستخدام REST API</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
  -X POST \
  http://127.0.0.1:19530/v2/vectordb/collections/list \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"dbName":"default"}'</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-json">{
  <span class="hljs-string">"code"</span>: <span class="hljs-number">0</span>,
  <span class="hljs-string">"data"</span>: []
}
<button class="copy-code-btn"></button></code></pre>
<p>تعني قيمة <code translate="no">code</code> التي تساوي <code translate="no">0</code> أن الطلب نجح. لقد نشرت Milvus للتو، لذا كانت قاعدة البيانات فارغة. لهذا السبب عادت قيمة <code translate="no">data</code> كمصفوفة فارغة.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">اختبار الاتصال باستخدام PyMilvus</h3><p>دعونا نحصل على القائمة نفسها باستخدام Python SDK.</p>
<blockquote>
<p>كإجراء احترازي، سأتحقق من الثغرات الأمنية المعروفة وأثبّت إصدارًا ثابتًا محددًا تم استخدامه دون مشاكل لمدة أسبوعين على الأقل.</p>
</blockquote>
<p><strong>ملاحظة المحرر.</strong> يتعلق <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">التنبيه الأمني لـ PyMilvus</a> بحزمة Python SDK. خادم Milvus v3.0.6 المستخدم هنا لم يتأثر. لتجنب PyMilvus 3.0.6، يستخدم أمر التثبيت في هذه النسخة الإنجليزية تثبيت PyMilvus 3.0.7 كما هو موصى به في التنبيه.</p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<div style="line-break: anywhere;">
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://127.0.0.1:19530"</span>, db_name=<span class="hljs-string">"default"</span>)
<span class="hljs-keyword">try</span>:
    <span class="hljs-built_in">print</span>(client.list_collections(timeout=<span class="hljs-number">10</span>))
<span class="hljs-keyword">finally</span>:
    client.close()
<button class="copy-code-btn"></button></code></pre>
</div>
<p>حصلت على <code translate="no">[]</code>، تمامًا كما حدث مع REST API. لقد أصبح بإمكان جهازي التواصل مع Milvus على GKE!</p>
<p>عند الانتهاء، ارجع إلى الطرفية الأولى واضغط <code translate="no">Ctrl+C</code> لإيقاف إعادة توجيه المنافذ.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">أين علقت<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">فعّلت Workload Identity لكن ما زلت غير قادر على الوصول إلى GCS</h3><p>كان تفعيل Workload Identity على مجموعة GKE مجرد الخطوة الأولى. إليك كل ما كان عليّ التحقق منه.</p>
<ul>
<li><p>مجموعة workloads على مجموعة GKE</p></li>
<li><p>خادم البيانات الوصفية (metadata server) الخاص بـ GKE على كل مجموعة عقد (node pool)</p></li>
<li><p>التعليق التوضيحي (annotation) على حساب خدمة Kubernetes</p></li>
<li><p>ربط IAM على حساب خدمة Google</p></li>
<li><p>سياسة IAM على دلو GCS</p></li>
</ul>
<p>من السهل بشكل خاص تجاهل مجموعة عقد أضفتها لاحقًا.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>قبل نشر Milvus، قمت بتشغيل وظيفة Kubernetes (Job) باستخدام نفس حساب الخدمة الذي ستستخدمه حِزم Milvus. طلبت منها تجربة هذه العمليات الخمس.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>العملية</th><th>الصلاحية للتحقق</th></tr>
</thead>
<tbody>
<tr><td>الحصول على بيانات تعريف الدلو</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>إنشاء كائن</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>سرد الكائنات</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>قراءة كائن</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>حذف كائن</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>اختبار هذه العمليات أولاً جعل من الأسهل بكثير تحديد ما إذا كنت بحاجة إلى النظر في إعدادات Milvus أو إعدادات IAM الخاصة بي.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">حاوية الاختبار الخاصة بي لم تتمكن من العثور على Python</h3><p>استخدمت صورة حاوية لـ Google Cloud CLI لاختبار الوصول إلى GCS، فاصطدمت مباشرة بهذا الخطأ.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>اعتقدت أنه إذا كان Google Cloud CLI يعمل، فبالتأكيد يمكنني تشغيل <code translate="no">python3</code>. الصورة كانت تحتوي بالفعل على Python. لكن دليلها لم يكن ضمن <code translate="no">PATH</code>.</p>
<p>تمكنت أخيرًا من تشغيل Python، لكن استقبلني هذا.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>أصلحت ذلك بتعيين المتغير <code translate="no">SSL_CERT_FILE</code> إلى مسار حزمة شهادات CA داخل الحاوية.</p>
<p>هكذا انتهى الأمر بفحص اتصال سريع. لم أكن قد بدأت Milvus حتى بعد!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">التنظيف<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>عند الانتهاء من الاختبار، تذكّر حذف الموارد التي أنشأتها.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>لقد وضعت هذين الإعدادين في ملف YAML للحماية من حذف البيانات عن طريق الخطأ.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>هذا يعني أن موارد etcd وPVCs تبقى موجودة حتى بعد حذف مورد Milvus المخصص (CR).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>لإزالة بيئة الاختبار بالكامل، تحقق من موارد etcd التي كان يديرها المشغّل (Operator)، بالإضافة إلى الأقراص الدائمة، ودلو GCS، وإعدادات IAM، وعُقد GKE. انتبه بشكل خاص لتلك الأقراص، فستظل تُدفع فواتيرها حتى عندما تكون خاملة.</p><h2 id="What-I-Learned" class="common-anchor-header">ما تعلمته<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>بالنظر إلى الأسئلة التي كانت لدي عندما بدأت، إليك كيف انتهى بي الأمر بتشغيل Milvus 3.0 على GKE.</p>
<table>
<thead>
<tr><th>ما أردت القيام به</th><th>ما استخدمته</th></tr>
</thead>
<tbody>
<tr><td>جعل الكتلة أسهل في الإدارة على Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>ترك إدارة تخزين الكائنات إلى Google Cloud</td><td>GCS</td></tr>
<tr><td>تجنب تشغيل Kafka أو Pulsar</td><td>Woodpecker المدمج</td></tr>
<tr><td>تجنب إدارة المفاتيح طويلة الأمد</td><td>Workload Identity</td></tr>
<tr><td>توسيع نطاق البحث بشكل مستقل</td><td>مجموعة عقد مخصصة لـ QueryNodes</td></tr>
<tr><td>الاستعداد لتحميل مجموعة مع نسختين متماثلتين</td><td>عقدتا QueryNode وعقدتا StreamingNode</td></tr>
<tr><td>إبقاء الخدمة بعيدة عن الإنترنت العام</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>دخلت إلى هذا وأنا أعتقد أن تشغيل قاعدة بيانات متجهات موزعة على Kubernetes سيكون أمرًا شاقًا.</p>
<p>بمجرد أن جربت ذلك، تولى Milvus Operator إدارة المكونات، واستخدام GCS و Woodpecker ترك لي بنية تحتية أقل بكثير للعناية بها.</p>
<p>قبل تشغيل هذا في بيئة الإنتاج، ما زلت أرغب في العمل على النسخ الاحتياطية والمراقبة والمصادقة وضوابط الوصول إلى الشبكة والتكرار لكل مكون واختبار الحمل.</p>
<p>لكن كمحاولة أولى لاستضافة Milvus بنفسي، كان الأمر أسهل بكثير مما توقعت.</p>
<p>إذا كنت تبحث عن تشغيل قاعدة بيانات متجهات على GKE أو تفكر في استضافة Milvus بنفسك، آمل أن يساعدك هذا!</p>
<h2 id="References" class="common-anchor-header">المراجع<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">وثائق Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator على GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">تثبيت مجموعة Milvus باستخدام Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">تكوين تخزين الكائنات باستخدام Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation لـ GKE</a></p></li>
</ul>
