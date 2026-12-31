---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Как я развернул Milvus 3.0 на GKE с помощью Milvus Operator и GCS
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
  Я использовал GCS и встроенный Woodpecker для развертывания Milvus на GKE без
  запуска MinIO, Kafka или Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Первоначально опубликовано на японском языке автором <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero на Qiita</a> в рамках <a href="https://qiita.com/advent-calendar/2026/milvus">адвент-календаря Milvus 2026</a>.</em></p>
<p>Когда мне понадобилось настроить векторный поиск, я решил попробовать развернуть Milvus самостоятельно на Google Kubernetes Engine (GKE).</p>
<p>С помощью Docker Compose я мог запустить Milvus локально за считанные минуты. Но как только я начал задумываться о развёртывании кластера на Kubernetes, у меня возникло несколько вопросов.</p>
<ul>
<li><p>Придётся ли мне самому запускать MinIO?</p></li>
<li><p>Понадобятся ли мне также Kafka или Pulsar?</p></li>
<li><p>Могу ли я просто использовать Google Cloud Storage (GCS)?</p></li>
</ul>
<p>К тому же мне совсем не хотелось возиться с JSON-ключами сервисных аккаунтов. И, честно говоря, запуск базы данных на Kubernetes казался большим объёмом работы.</p>
<p>Большинство приложений, с которыми я работаю, не имеют состояния. Я хотел, чтобы список того, чем нужно управлять, был как можно короче.</p>
<p>Я использовал <strong>Milvus Operator</strong> для управления кластером и <strong>Workload Identity</strong> для предоставления доступа к <strong>GCS</strong>. Хранение данных в GCS и использование <strong>Woodpecker</strong> для журнала упреждающей записи означали, что мне не нужно было запускать MinIO, Kafka или Pulsar. Я расскажу о том, как я собрал всё это на GKE, с какими подводными камнями столкнулся и как проверил подключение со своего компьютера как через REST API, так и через Python SDK.</p>
<h2 id="What-I-Built" class="common-anchor-header">Что я собрал<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Вот как выглядел мой кластер.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>На диаграмме путь поиска упрощён. StreamingNode не всегда работает с тем же QueryNode.</span>
  </span>
</p><table>
<thead>
<tr><th>Компонент</th><th>Моя конфигурация</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Управление развертыванием</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Объектное хранилище</td><td>Google Cloud Storage</td></tr>
<tr><td>Журнал упреждающей записи (WAL)</td><td>Woodpecker во встроенном режиме</td></tr>
<tr><td>Метаданные</td><td>3 узла etcd</td></tr>
<tr><td>Аутентификация GCS</td><td>Workload Identity</td></tr>
<tr><td>Тип сервиса</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Я зафиксировал Milvus и Milvus Operator на версиях, которые тестировал. Если вам интересно, почему я запустил два StreamingNode и два QueryNode, я расскажу об этом в <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>шаге 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Почему я выбрал такую конфигурацию<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Управление развертыванием с помощью Milvus Operator</h3><p>Кластер Milvus состоит из множества компонентов. От мысли, что придётся вручную управлять всеми этими Deployment, Service и StatefulSet, голова идёт кругом, правда? У меня так и было.</p>
<p>Именно здесь на помощь приходит <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a>. После его установки вы можете определить пользовательский ресурс Kubernetes (CR), как показано ниже.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Оператор считывает CR, а затем создаёт и управляет ресурсами Kubernetes, необходимыми Milvus. Если вы уже работали с Kubernetes, это покажется вам знакомым.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Использование GCS вместо MinIO</h3><p>Поскольку я уже работал в Google Cloud, я хотел использовать GCS для объектного хранилища. Milvus поддерживает внешнее объектное хранилище, поэтому я мог направить его прямо на bucket GCS. Это избавило меня от необходимости настраивать MinIO внутри кластера и следить за тем, сколько дискового пространства у него осталось.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Пропускаем Kafka и Pulsar с Woodpecker</h3><p>Это была моя любимая часть всей настройки.</p><p>Milvus использует журнал упреждающей записи (WAL) для обеспечения долговечности данных и восстановления после сбоев. В распределённых развёртываниях традиционно используются Kafka или Pulsar для WAL.</p>
<p>Я остановился на <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a> — облачной нативной системе WAL. Во встроенном режиме Woodpecker запускается внутри StreamingNode и записывает журнал в объектное хранилище. Это означало, что я мог использовать GCS и для WAL.</p>
<p>Вот что у меня в итоге получилось.</p>
<table>
<thead>
<tr><th>Компонент</th><th>Пришлось ли мне запускать его в кластере?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Да</td></tr>
<tr><td>etcd</td><td>Да</td></tr>
<tr><td>MinIO</td><td>Нет</td></tr>
<tr><td>Kafka</td><td>Нет</td></tr>
<tr><td>Pulsar</td><td>Нет</td></tr>
<tr><td>Отдельный сервер Woodpecker</td><td>Нет</td></tr>
</tbody>
</table>
<p>Вот с таким списком я уже мог жить.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Шаг 0. Проверьте ваш кластер GKE<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Я начал с существующего стандартного кластера GKE. Вот что вам понадобится, чтобы повторить это.</p>
<ul>
<li><p>Проект Google Cloud для тестирования с включённым API IAM Service Account Credentials</p></li>
<li><p>Стандартный кластер GKE с включённой Workload Identity Federation for GKE</p></li>
<li><p>StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>CLI <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">плагин аутентификации GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>) и <code translate="no">kubectl</code></p></li>
<li><p>Разрешение на настройку управления доступом и идентификацией (IAM) и установку пользовательских определений ресурсов (CRD)</p></li>
</ul>
<p>Вот пулы узлов, которые я использовал. Количество узлов указано суммарно для каждого пула во всех зонах.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Пул узлов</th><th>Тип машины</th><th>Узлы</th><th>Компоненты</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div><p>QueryNodes обрабатывают поисковые запросы. Я выделил им отдельный пул узлов, чтобы можно было масштабировать их независимо по мере роста поискового трафика. Оба пода StreamingNode попали в <code translate="no">default-pool</code>. Я использовал анти-сродство подов, чтобы держать их на разных узлах Kubernetes.</p>
<p>Если вы просто хотите попробовать, достаточно одного пула узлов с достаточным количеством CPU и памяти. Настройте параметры <code translate="no">nodeSelector</code> в YAML-файле из <a href="#Step-4-Configure-the-Milvus-Cluster">Шага 4</a> в соответствии с вашим окружением. Вам всё равно понадобятся <strong>как минимум три подходящих узла Kubernetes</strong>, если вы хотите разместить каждый из трёх подов etcd на отдельном узле, как это сделал я.</p>
<blockquote>
<p><strong>Примечание о стоимости.</strong> Это тестовая конфигурация. Узлы GKE, Persistent Disk и GCS влекут за собой расходы. Рекомендую использовать отдельный тестовый проект.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Установите переменные окружения</h3><p>Обновите эти значения для вашего окружения.</p>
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
<p>Если вы используете зональный кластер, установите для <code translate="no">LOCATION</code> имя зоны.</p>
<p>Подключитесь к GKE и проверьте текущий контекст, пулы узлов, зоны и StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Если вы работаете с несколькими кластерами Kubernetes, на секунду проверьте, к какому из них вы подключены. Обнаружить, что вы выбрали не тот кластер, уже <em>после</em> развертывания базы данных, — не самое приятное.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Шаг 1. Установка Milvus Operator<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Я использовал <code translate="no">kubectl apply</code> с манифестом из проекта Milvus Operator. Вам не понадобится устанавливать Helm CLI локально. Тег релиза в URL фиксирует Operator на проверенной мной версии.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Дождитесь запуска Operator, затем проверьте, что Kubernetes зарегистрировал ресурсы Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Вы должны увидеть что-то вроде этого.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Я использовал ресурс <code translate="no">Milvus</code> из группы <code translate="no">milvus.io/v1beta1</code>. Полные инструкции по установке можно найти в <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">руководстве по развертыванию Milvus Operator</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Шаг 2. Создание корзины GCS для Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Создайте отдельную корзину для Milvus в том же регионе, что и ваш кластер GKE.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Я использовал следующий путь для данных Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Шаг 3. Предоставление Milvus доступа к GCS с помощью Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Теперь подам Milvus нужен способ аутентификации в GCS. Я мог бы сгенерировать JSON-ключ для сервисного аккаунта и сохранить его в Kubernetes Secret. Я хотел избежать управления долгоживущим ключом, поэтому использовал Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="Под Milvus использует сервисный аккаунт Kubernetes, связанный с сервисным аккаунтом Google. IAM управляет тем, что этот сервисный аккаунт Google может делать в бакете." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Под Milvus использует сервисный аккаунт Kubernetes, связанный с сервисным аккаунтом Google. IAM управляет тем, что этот сервисный аккаунт Google может делать в бакете.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Проверьте, что Workload Identity включён</h3><p>Начните с кластера.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Если Workload Identity включён, вы должны увидеть имя пула рабочих нагрузок, подобное этому.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Теперь проверьте узлы.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Ищите значение <code translate="no">true</code> на узлах, где вы планируете запускать Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Создайте сервисный аккаунт Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Предоставьте доступ к бакету</h3><p>Сначала разрешите сервисному аккаунту Google (GSA) читать метаданные бакета и просматривать список объектов.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Затем предоставьте ему доступ на чтение и запись к объектам в <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Здесь стоит обратить внимание на одну деталь. GCS предоставляет разрешение <code translate="no">storage.objects.list</code> на уровне бакета. Даже с указанным выше условием по префиксу аккаунт может видеть имена объектов и метаданные, возвращаемые при перечислении объектов <strong>во всём бакете</strong>. Именно поэтому я использовал отдельный бакет для Milvus.</p>
<p>Подробнее см. <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">IAM-условия в Cloud Storage</a>.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Создайте сервисный аккаунт Kubernetes</h3><p>Создайте пространство имён и сервисный аккаунт Kubernetes (KSA), который будут использовать поды Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Свяжите два сервисных аккаунта</h3><p>Разрешите KSA действовать от имени GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Затем добавьте аннотацию к KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>На этом аутентификация была завершена. Мне не нужно было создавать JSON-ключ, ключ доступа или секретный ключ.</p>
<p>Если у вас по-прежнему нет доступа к GCS, см. раздел <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>«Где я застрял»</strong></a> ниже. Google также описывает эту настройку в <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation для GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Шаг 4. Настройка кластера Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Наконец, пришло время настроить Milvus!</p>
<p>Сохраните следующее как <code translate="no">milvus.yaml</code>. Если вы изменили <code translate="no">NAMESPACE</code> или <code translate="no">KSA_NAME</code> в <a href="#Set-the-Environment-Variables">шаге 0</a>, обновите здесь <code translate="no">metadata.namespace</code> или <code translate="no">spec.components.serviceAccountName</code>. Если ваши пулы узлов имеют другие имена, обновите все три записи <code translate="no">nodeSelector</code>, включая запись для etcd. Команда <code translate="no">sed</code> в <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">шаге 5</a> заменяет только имя корзины.</p>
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
<p>Это довольно много YAML! Давайте подробнее рассмотрим пять его частей.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Почему в конфигурации указано MinIO, если я использую GCS?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>Когда я впервые это увидел, я подумал: «Погодите, мне вообще нужен MinIO?»</p>
<p>Milvus использует раздел <code translate="no">minio</code> для настройки подключения к объектному хранилищу. Чуть выше в файле я указал оператору использовать внешнее хранилище.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>При <code translate="no">external: true</code> оператор не разворачивает MinIO в кластере. Указанный endpoint — это S3-совместимый интерфейс для GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Как Woodpecker использует тот же bucket</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Снова <code translate="no">minio</code>! Это указывает встроенному Woodpecker использовать то же объектное хранилище, что и Milvus. В моём случае WAL тоже попадает в GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Почему я разместил три пода etcd на отдельных узлах</h3><p>etcd хранит метаданные кластера, поэтому я хотел убедиться, что все три члена работают на разных узлах Kubernetes. Для этого я использовал жёсткую анти-аффинность подов.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>Кроме того, я выделил каждому члену собственный постоянный диск с использованием StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Почему QueryNode получает собственный пул узлов</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Благодаря размещению QueryNode в отдельном пуле я могу выделять им больше ресурсов по мере роста поискового трафика, не масштабируя другие компоненты.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Почему я также запустил два пода StreamingNode</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Это та часть, которую я упустил сначала. Я планировал два QueryNode для обработки поиска. Одного StreamingNode должно быть достаточно, верно?</p>
<p>Оказалось, что в моей конфигурации Milvus v3.0.6 StreamingNode также участвуют в поиске. Я изучил <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">код QueryCoord</a> и обнаружил, что он также проверяет количество доступных StreamingNode при назначении реплик.</p>
<p><strong>Чтобы загрузить коллекцию с двумя репликами в такой конфигурации, мне нужно как минимум два QueryNode и два StreamingNode.</strong> Поля <code translate="no">replicas</code> в моём YAML задают количество подов для каждого компонента. Количество реплик для коллекции настраивается отдельно.</p>
<p>Каждый под StreamingNode запрашивает <code translate="no">500m</code> CPU и <code translate="no">2Gi</code> памяти. В сумме это одно ядро CPU и <code translate="no">4Gi</code> памяти. Из-за правила анти-аффинности мне понадобилось два разных узла в <code translate="no">default-pool</code>, каждый с достаточным местом для одного пода.</p>
<p>Подробнее о том, как работает поиск, см. в разделе <a href="https://milvus.io/docs/data_processing.md">Обработка данных в Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Шаг 5. Разверните кластер и проверьте его работоспособность<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Сначала проверьте YAML с помощью серверного пробного запуска (dry run).</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Для нового ресурса Milvus успешный пробный запуск (dry run) выглядит так. Он сообщает, что API-сервер принял манифест. Поды ещё не запланированы.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Для первого развёртывания я использовал <code translate="no">kubectl create</code>. Если ресурс Milvus с таким же именем уже существует, команда останавливается с ошибкой и не трогает его. Я добавил <code translate="no">--save-config</code>, чтобы использовать <code translate="no">kubectl apply</code> для будущих изменений.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Теперь управление берёт на себя Operator. Давайте посмотрим, как поднимаются поды.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Через некоторое время я увидел вот что.</p>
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
<p>Считая Milvus и etcd вместе, у меня получилось десять подов, все в статусе <code translate="no">Running</code>. Когда все десять подов покажут <code translate="no">1/1</code> в колонке <code translate="no">READY</code>, нажмите <code translate="no">Ctrl+C</code>, чтобы остановить наблюдение.</p>
<table>
<thead>
<tr><th>Компонент</th><th>Поды</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>Итого</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>И посмотрите на это. Ни MinIO, ни Kafka, ни Pulsar в списке!</p>
<p>Далее проверьте статус самого Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Когда в <code translate="no">STATUS</code> указано <code translate="no">Healthy</code>, кластер прошёл проверку работоспособности Milvus Operator.</p>
<p>Теперь проверьте запросы на постоянные тома (PVC).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>В моём кластере постоянные тома использовали только три пода etcd.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Шаг 6. Проверьте размещение подов и доступность сервиса<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Оказались ли поды на тех узлах, которые я имел в виду?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Я сравнил колонку <code translate="no">NODE</code> в списке подов со списком узлов и проверил три вещи.</p>
<ul>
<li><p>Три пода etcd работали на трёх разных узлах в <code translate="no">default-pool</code>.</p></li>
<li><p>Два пода StreamingNode работали на двух разных узлах в <code translate="no">default-pool</code>.</p></li>
<li><p>Два пода QueryNode работали на двух разных узлах в <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Мне не нужно было открывать доступ к Milvus извне кластера, поэтому я установил для сервиса тип <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>Здесь нужно использовать сервис <code translate="no">demo-milvus</code>. Его тип <code translate="no">TYPE</code> — <code translate="no">ClusterIP</code>, а в поле <code translate="no">EXTERNAL-IP</code> указано <code translate="no">&lt;none&gt;</code>. Kubernetes не назначил ему внешний IP-адрес.</p>
<p>На тот момент Milvus имел статус <code translate="no">Healthy</code>, и я проверил размещение подов, PVC для etcd и то, как Service был доступен снаружи.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Шаг 7. Подключение к Milvus с вашего компьютера<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Пришло время проверить, смогу ли я подключиться со своего компьютера.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Настройка переадресации портов</h3><p>С помощью <code translate="no">kubectl port-forward</code> я мог оставить Service как <code translate="no">ClusterIP</code> и при этом подключиться к Milvus локально.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Оставьте этот терминал открытым и выполните следующие команды во втором терминале. В этой тестовой среде я не включал аутентификацию Milvus. Я использовал REST API и Python SDK, чтобы запросить у Milvus список коллекций.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Проверка подключения через REST API</h3><pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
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
<p>Значение <code translate="no">code</code>, равное <code translate="no">0</code>, означает, что запрос выполнен успешно. Я только что развернул Milvus, поэтому база данных была пуста. Именно поэтому <code translate="no">data</code> вернулся в виде пустого массива.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Проверка подключения через PyMilvus</h3><p>Давайте получим тот же список с помощью Python SDK.</p>
<blockquote>
<p>В качестве меры предосторожности я бы проверил известные уязвимости и зафиксировал конкретный стабильный релиз, который без проблем проработал не менее двух недель.</p>
</blockquote>
<p><strong>Примечание редактора.</strong> <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">Предупреждение о безопасности PyMilvus</a> касается Python SDK. Используемый здесь сервер Milvus v3.0.6 не затронут. Чтобы избежать PyMilvus 3.0.6, команда установки в этой английской редакции закрепляет PyMilvus 3.0.7, как и рекомендуется в предупреждении.</p>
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
<p>Я получил <code translate="no">[]</code>, как и в случае с REST API. Мой компьютер смог связаться с Milvus в GKE!</p>
<p>Когда закончите, вернитесь к первому терминалу и нажмите <code translate="no">Ctrl+C</code>, чтобы остановить переадресацию портов.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Где я застрял<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Я включил Workload Identity, но всё равно не мог получить доступ к GCS</h3><p>Включение Workload Identity в кластере GKE было лишь первым шагом. Вот всё, что мне нужно было проверить.</p>
<ul>
<li><p>Пул рабочих нагрузок в кластере GKE</p></li>
<li><p>Сервер метаданных GKE в каждом пуле узлов</p></li>
<li><p>Аннотация в сервисном аккаунте Kubernetes</p></li>
<li><p>Привязка IAM для сервисного аккаунта Google</p></li>
<li><p>Политика IAM для корзины GCS</p></li>
</ul>
<p>Особенно легко упустить пул узлов, добавленный позже.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Перед развёртыванием Milvus я запустил задание Kubernetes с тем же сервисным аккаунтом, который будут использовать поды Milvus. Я поручил ему проверить пять операций.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Операция</th><th>Проверяемое разрешение</th></tr>
</thead>
<tbody>
<tr><td>Получить метаданные корзины</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Создать объект</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Список объектов</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Прочитать объект</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Удалить объект</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Сначала протестировав это, стало гораздо легче понять, нужно ли мне смотреть на конфигурацию Milvus или на настройки IAM.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Мой тестовый контейнер не мог найти Python</h3><p>Я использовал образ контейнера Google Cloud CLI для проверки доступа к GCS и сразу же столкнулся с этой ошибкой.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Я рассудил, что если Google Cloud CLI работает, то я уж точно смогу запустить <code translate="no">python3</code>. В образе действительно был Python. Просто его каталога не было в <code translate="no">PATH</code>.</p>
<p>Наконец мне удалось запустить Python, но тут я увидел это.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Я исправил это, указав в <code translate="no">SSL_CERT_FILE</code> путь к пакету сертификатов ЦС внутри контейнера.</p>
<p>Вот так прошла быстрая проверка подключения. А ведь я ещё даже не запускал Milvus!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Очистка<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Когда закончите тестирование, не забудьте удалить созданные ресурсы.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Я добавил эти два параметра в YAML, чтобы защититься от случайного удаления данных.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Это означает, что ресурсы etcd и PVC сохраняются даже после удаления ресурса Milvus CR.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Чтобы удалить всю тестовую среду, проверьте ресурсы etcd, которыми управлял Operator, а также постоянные диски, корзину GCS, настройки IAM и узлы GKE. Особое внимание уделите дискам: за них продолжает начисляться плата, даже когда они простаивают.</p><h2 id="What-I-Learned" class="common-anchor-header">Что я узнал<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Оглядываясь на вопросы, которые у меня были в начале, вот как я в итоге запустил Milvus 3.0 на GKE.</p>
<table>
<thead>
<tr><th>Что я хотел сделать</th><th>Что я использовал</th></tr>
</thead>
<tbody>
<tr><td>Упростить управление кластером в Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Передать управление объектным хранилищем Google Cloud</td><td>GCS</td></tr>
<tr><td>Избежать запуска Kafka или Pulsar</td><td>Встроенный Woodpecker</td></tr>
<tr><td>Избежать управления долгоживущими ключами</td><td>Workload Identity</td></tr>
<tr><td>Масштабировать поиск независимо</td><td>Выделенный пул узлов для QueryNodes</td></tr>
<tr><td>Подготовиться к загрузке коллекции с двумя репликами</td><td>Два QueryNodes и два StreamingNodes</td></tr>
<tr><td>Не выставлять Service в публичный интернет</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Я подходил к этому с мыслью, что запуск распределённой векторной базы данных на Kubernetes будет непростым делом.</p>
<p>Когда я попробовал, Milvus Operator взял на себя управление компонентами, а использование GCS и Woodpecker оставило мне гораздо меньше инфраструктуры для обслуживания.</p>
<p>Прежде чем запускать это в продакшене, я бы всё ещё хотел проработать резервное копирование, мониторинг, аутентификацию, контроль сетевого доступа, резервирование для каждого компонента и нагрузочное тестирование.</p>
<p>Но для первой попытки самостоятельно разместить Milvus это оказалось гораздо проще, чем я ожидал.</p>
<p>Если вы хотите запустить векторную базу данных на GKE или подумываете о самостоятельном размещении Milvus, надеюсь, это поможет!</p>
<h2 id="References" class="common-anchor-header">Ссылки<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Документация Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator на GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Установка кластера Milvus с помощью Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Настройка объектного хранилища с помощью Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation для GKE</a></p></li>
</ul>
