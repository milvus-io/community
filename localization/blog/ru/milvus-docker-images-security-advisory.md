---
id: milvus-docker-images-security-advisory.md
title: >-
  Проверьте, использовали ли вы образ Docker Milvus с тегом «latest» в период с
  22 по 31 декабря 2026 года.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Некоторые Docker-образы Milvus с тегом «latest» содержали код для кражи
  учётных данных в период с 22 по 31 декабря 2026 года. Если вы использовали
  только официальные теги версий, никаких действий не требуется.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Последнее обновление: 31 декабря 2026 года. Наше расследование продолжается.</em></p>
<p>В период с 22 по 31 декабря 2026 года неуполномоченная сторона разместила вредоносные образы в репозиториях <code translate="no">milvusdb</code> на Docker Hub под тегом <code translate="no">latest</code>. Эти образы содержат код, который похищает учетные данные. Мы восстановили теги <code translate="no">latest</code> к 02:52:45 UTC 31 декабря.</p>
<p><strong>Если вы использовали только официальные теги версий, например <code translate="no">milvusdb/milvus:v3.0.8</code>, никаких действий не требуется.</strong> Мы не обнаружили вредоносного кода в проверенных нами образах с тегами версий.</p>
<blockquote>
<p><strong>Если вы запускали затронутый образ <code translate="no">latest</code> в этот период или не можете исключить этого, остановите контейнер и смените все учетные данные, к которым он мог иметь доступ.</strong></p>
</blockquote><h2 id="Impact" class="common-anchor-header">Влияние<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Затронуты:</strong> <code translate="no">linux/amd64</code> образы, полученные с тегом <code translate="no">latest</code> или без тега, в период с <strong>09:08 UTC 22 декабря по 02:52:45 UTC 31 декабря 2026 года</strong>.</p><table>
<thead>
<tr><th>Образ</th><th>Статус</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Подтверждено наличие вредоносного кода</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Подтверждено наличие вредоносного кода</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Подтверждено наличие вредоносного кода</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Подтверждено наличие вредоносного кода</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Сообщено нам, но пока не подтверждено. Считайте затронутым</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Сообщено нам, но пока не подтверждено. Считайте затронутым</td></tr>
</tbody>
</table>
<p>Восстановление тегов не изменяет образы, которые у вас уже есть. Кэшированные копии, внутренние зеркала, приватные теги, созданные из <code translate="no">latest</code>, образы, построенные на его основе, и запущенные контейнеры всё ещё могут содержать вредоносный код.</p><p><strong>Кэш Google для Docker Hub:</strong> когда мы в последний раз проверяли 31 декабря, <code translate="no">mirror.gcr.io</code> всё ещё обслуживал вредоносный образ для <code translate="no">milvusdb/milvus-backup:latest</code>. Google Kubernetes Engine и Cloud Build проверяют этот кэш раньше, чем Docker Hub. Используйте тег версии вместо <code translate="no">latest</code>.</p>
<p><strong>Что делает код:</strong> вредоносная программа запускается вместе с контейнером, собирает учётные данные и отправляет их на внешний сервер. Она повторяет это примерно каждые шесть часов. Она ищет:</p>
<ul>
<li>Переменные окружения, включая ключи API и пароли</li>
<li>Файлы конфигурации Milvus и файлы <code translate="no">.env</code></li>
<li>Файлы учётных данных AWS, Google Cloud и Azure, а также временные учётные данные из сервиса метаданных AWS или Google Cloud</li>
<li>Токены сервисных аккаунтов Kubernetes, файлы kubeconfig и любые Secrets, которые может прочитать сервисный аккаунт</li>
</ul>
<p>В проанализированном нами образе <code translate="no">milvusdb/milvus</code> мы не обнаружили кода для удалённого управления или выхода из контейнера. Украденные учётные данные всё равно могут дать злоумышленнику доступ к другим системам.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Рекомендуемые действия<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p><strong>1. Проверьте свои образы, не запуская их.</strong> Эта команда выводит список локальных Docker-образов, содержащих настройки вредоносной программы, включая большинство образов, созданных на основе затронутого образа.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>В Kubernetes выведите список используемых образов и сравните их с дайджестами в разделе <a href="#Technical-details">Технические подробности</a>.</p><pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Пустой результат отражает лишь то, что есть сейчас. Также проверьте логи pull, записи CI, зеркала реестра и историю развертывания, начиная с 22 декабря.</p><p><strong>2. Изолируйте затронутые рабочие нагрузки.</strong> Сохраните digest образа и журналы для расследования, затем остановите затронутые контейнеры. Если вы только скачали образ и никогда не запускали его, удалите его с хостов, из кэшей и зеркал.</p>
<p><strong>3. Смените учётные данные.</strong> Смените всё, к чему контейнер мог иметь доступ, включая ключи API, пароли баз данных и объектного хранилища, облачные учётные данные и токены сервисных аккаунтов Kubernetes. <strong>Если вы запускали <code translate="no">milvus-operator:latest</code>, считайте каждый Secret, который мог прочитать его сервисный аккаунт, раскрытым, что может включать весь кластер.</strong></p>
<p><strong>4. Выполните повторное развёртывание с тега версии.</strong> Пересоберите все образы, которые использовали затронутый образ в качестве базового. Зафиксируйте образы на теге версии или проверенном digest и избегайте <code translate="no">latest</code>.</p>
<p><strong>5. Просмотрите журналы начиная с 22 декабря.</strong> Ищите подключения к указанному ниже сетевому адресу, неожиданное использование облачных учётных данных и запросы, перечисляющие секреты Kubernetes.</p>
<h2 id="Our-response" class="common-anchor-header">Наши действия<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы получили сообщение в 01:09 UTC 31 декабря и восстановили все шесть тегов <code translate="no">latest</code> к 02:52:45 UTC того же дня. Затем мы проверили образы с тегами версий и проследили, когда были загружены вредоносные файлы.</p>
<table>
<thead>
<tr><th>Время (UTC)</th><th>Событие</th></tr>
</thead>
<tbody>
<tr><td>22 декабря, 09:08</td><td>Первый вредоносный файл загружен для <code translate="no">milvus</code></td></tr>
<tr><td>22 декабря, 09:53–09:55</td><td>Вредоносные файлы загружены для <code translate="no">milvus</code> (вторая версия), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> и <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 декабря, 10:50</td><td>Вторая вредоносная версия загружена для <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 декабря, 02:52</td><td>Все шесть тегов <code translate="no">latest</code> восстановлены</td></tr>
</tbody>
</table>
<p>Мы всё ещё расследуем, каким образом неавторизованная сторона получила доступ. <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">Инцидент PyMilvus</a> также начался 22 декабря. Мы не установили, связаны ли эти два инцидента.</p>
<h2 id="Technical-details" class="common-anchor-header">Технические подробности<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Индикатор</th><th>Значение</th></tr>
</thead>
<tbody>
<tr><td>Вредоносный файл</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Переменная окружения</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Сетевой адрес</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>Значение SHA-256 этого файла в образе <code translate="no">milvusdb/milvus</code>, который мы проанализировали, — <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. В других образах хеш может отличаться.</p>
<p><strong>Digest образов.</strong> Ваши инструменты могут показывать либо digest индекса, либо digest <code translate="no">linux/amd64</code>. Не скачивайте эти образы для проверки.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, первая версия<br>
Индекс: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, вторая версия<br>
Индекс: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Индекс: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, первая версия<br>
Индекс: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, вторая версия<br>
Индекс: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Индекс (по сообщениям): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (по сообщениям)<br>
Индекс: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (по сообщениям)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Этот список может быть неполным. Отсутствие дайджеста в списке не доказывает, что образ безопасен, если он был получен из <code translate="no">latest</code> в затронутый период.</p>
<h2 id="Contact" class="common-anchor-header">Контакты<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Чтобы сообщить о совпадении или предполагаемой компрометации, отправьте электронное письмо на <a href="mailto:security@zilliz.com">security@zilliz.com</a> с указанием имени образа, дайджеста и приблизительного времени использования. Пожалуйста, не включайте учетные данные или другие конфиденциальные данные в письма или в публичные задачи GitHub.</p>
<p>Мы искренне приносим извинения за этот инцидент и за ту работу, которую он повлёк за собой для наших пользователей. Мы будем обновлять эту страницу по мере получения новой информации.</p>
