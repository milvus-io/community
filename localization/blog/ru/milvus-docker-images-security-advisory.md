---
id: milvus-docker-images-security-advisory.md
title: Уведомление о безопасности для шести образов Docker Milvus с тегом latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Мы расследуем сообщение о шести образах Docker Hub с тегом latest. Перед
  запуском проверьте свои записи о загрузке и кешированные образы на
  соответствие указанным дайджестам.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 декабря 2026 г. · Расследование продолжается</em></p>
<p>Мы расследуем сообщение о потенциально несанкционированных публикациях в шесть репозиториев <code translate="no">milvusdb</code> на Docker Hub 22–23 декабря 2026 года. Сообщение касается образов Linux AMD64 (<code translate="no">linux/amd64</code>) с тегом <code translate="no">latest</code>. Мы не подтвердили независимо, что содержали указанные образы и подвергли ли они какие-либо данные риску.</p>
<p><strong>Если вы загружали, зеркалировали, строили образы из каких-либо из перечисленных ниже образов или запускали их с 22 декабря, проверьте свои записи, прежде чем использовать эти образы снова.</strong> Включите развертывания, в которых не был указан ни тег, ни дайджест и которые по умолчанию использовали <code translate="no">latest</code>. Проверьте также CI-раннеры, зеркала реестров и перетегированные копии.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Какие образы мне следует проверить?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Указанные выше даты относятся к сообщениям о публикациях. Мы не установили точное окно воздействия. Приведенные ниже дайджесты — это идентификаторы из сообщения. Совпадение требует расследования.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (индекс)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (индекс)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (индекс)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (индекс)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (индекс)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (манифест)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>31 декабря мы проверили, что все шесть тегов <code translate="no">latest</code> на Docker Hub указывают на дайджесты, отличные от указанных выше. Новая загрузка не может сообщить вам, какой образ вы использовали ранее. Кэшированные копии и образы, построенные на их основе, могут сохраняться после изменения тега.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Как проверить, не запуская контейнер<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Сначала сохраните свои записи.</strong> Сохраните журналы загрузок, ссылки на образы, записи сборки CI, журналы аудита реестра и историю развертываний. Избегайте загрузки или запуска подозрительного образа для проверки.</p></li>
<li><p><strong>Проверьте локальные копии.</strong> Если вы используете Docker, выведите список образов, уже находящихся на хосте. Эта команда не загружает и не запускает образы. Пустой результат не исключает более раннего использования.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Сравнивайте дайджесты одного типа.</strong> Мультиплатформенный индекс указывает на отдельные манифесты платформ. Идентификатор образа Kubernetes или локальный идентификатор образа Docker может отличаться от дайджеста индекса. Если у вас есть только дайджест платформы, используйте свой реестр или записи сборки, чтобы определить родительский индекс. Отсутствие или иной тип дайджеста оставляет результат неопределенным. См. <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">как работают дайджесты образов Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">Что делать, если вы обнаружили совпадение или не можете исключить воздействие<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Приостановите использование любой копии, которую вы не можете проверить. Для новых развертываний используйте дайджест, подтвержденный доверенной записью о релизе.</p><ul>
<li><strong>Только скачан (pulled) или кэширован.</strong> Изолируйте соответствующую копию и сохраните её метаданные для расследования. Само по себе скачивание не подтверждает, что контейнер запускался.</li>
<li><strong>Использован при сборке.</strong> Определите производные образы и места их развёртывания. Пересоберите их в чистом окружении. Если на этапе сборки выполнялся код из образа, примените следующий шаг также к сборочному окружению.</li>
<li><strong>Запускался образ, либо нельзя исключить выполнение.</strong> Привлеките команду безопасности, изолируйте затронутые рабочие нагрузки и сохраните доказательства. Просмотрите журналы доступа, отзовите или смените учётные данные, доступные этим рабочим нагрузкам, и выполните повторное развёртывание из проверенного образа.</li>
</ul>
<p>Это расследование не связано с <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">предупреждением о безопасности PyMilvus Python SDK</a>. Мы не установили связи между этими двумя сообщениями.</p>
<h2 id="Contact" class="common-anchor-header">Контакты<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Напишите на <a href="mailto:security@zilliz.com">security@zilliz.com</a>, указав имя образа, digest, платформу и приблизительное время pull или запуска, включая часовой пояс. Пожалуйста, не указывайте учётные данные, сырые журналы и другую конфиденциальную информацию. Мы будем обновлять эту страницу по мере проверки дополнительных сведений.</p>
