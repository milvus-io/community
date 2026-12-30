---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Уведомление о безопасности: инцидент в цепочке поставок PyMilvus Python SDK
  (3.0.6 и 3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 и 3.1.0rc122 содержали вредоносный код. Если вы установили одну
  из этих версий, обновитесь до 3.0.7 и пересоберите все затронутые окружения.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Последнее обновление: 24 декабря 2026 г.</em></p>
<p>22 декабря 2026 года неуполномоченная сторона использовала CI-аккаунт PyMilvus для публикации двух релизов PyMilvus, Python SDK для Milvus, содержащих вредоносный код. Мы удалили оба релиза, ротировали учётные данные аккаунта и усилили контроль над процессом публикации.</p>
<p><strong>По результатам нашего расследования на текущий момент, мы не нашли доказательств того, что вредоносный код успешно передал какие-либо данные.</strong></p>
<blockquote>
<p><strong>Если вы установили <code translate="no">pymilvus==3.0.6</code> из PyPI или <code translate="no">pymilvus==3.1.0rc122</code> из TestPyPI, обновитесь до PyMilvus 3.0.7 и пересоберите все затронутые окружения.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Влияние<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Затронуты</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), доступен менее 40 минут</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Установки из исходного кода ветки <code translate="no">master</code> в период с 07:06 до 07:25 UTC 22 декабря</li>
</ul>
<p><strong>Не затронуты</strong></p>
<ul>
<li>Все остальные релизы PyMilvus, включая 2.6.x</li>
<li>Сервер Milvus, включая версию сервера 3.0.6</li>
<li>Java, Go и Node.js SDK</li>
</ul>
<p>При импорте затронутые версии пытаются прочитать переменные окружения и локальные учётные данные для облачных сервисов, Git и AI-инструментов. Согласно нашему анализу, ошибка во вредоносном коде привела к его сбою до отправки данных. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Независимое тестирование в песочнице компанией Upwind</a> пришло к тому же выводу.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Рекомендуемые действия<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Если вы никогда не устанавливали затронутые версии, никаких действий не требуется. В противном случае выполните следующие шаги.</p>
<p><strong>1. Проверьте установленную версию.</strong> Не выполняйте импорт PyMilvus для проверки, поскольку импорт затронутой версии запускает вредоносный код.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Также проверьте lock-файлы, образы контейнеров и конвейеры сборки. Такие библиотеки, как <code translate="no">langchain-milvus</code>, могут устанавливать PyMilvus как зависимость.</p>
<p><strong>2. Обновитесь до версии 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Удалите оставшиеся копии.</strong> Обновите lock-файлы, пересоберите затронутые образы и виртуальные окружения, очистите кеши пакетов и внутренние зеркала.</p>
<p><strong>4. В качестве меры предосторожности ротируйте учётные данные.</strong> Если затронутая версия была импортирована или вы не уверены, ротируйте все учётные данные, которые были доступны из этого окружения.</p>
<h2 id="Our-response" class="common-anchor-header">Наш ответ<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы получили сообщение в 07:41 UTC 22 декабря. К 08:02 UTC мы удалили оба релиза и ротировали учётные данные CI-аккаунта.</p>
<p>На момент инцидента создание релиза на GitHub автоматически запускало публикацию в PyPI без отдельного шага утверждения. Теперь каждый производственный релиз требует утверждения назначенным мейнтейнером, и администраторы не могут обойти это требование. Мы также ограничили круг лиц, которые могут создавать, изменять или удалять теги релизов.</p>
<p>Подробную хронологию см. в <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">примечаниях к релизу PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Проверка PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы собрали PyMilvus 3.0.7 из незатронутой ветки <code translate="no">3.0</code>, проверили оба файла пакета на соответствие исходному коду и подтвердили отсутствие вредоносного кода. Чтобы проверить загруженный файл, выполните <code translate="no">python -m pip hash &lt;файл&gt;</code> и сравните значение SHA-256.</p>
<table>
<thead>
<tr><th>Файл</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Технические детали<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Элемент</th><th>Детали</th></tr>
</thead>
<tbody>
<tr><td>Сетевой адрес</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>Вредоносный файл <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>ID в OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Загрузки версии 3.0.6</td><td>2 624, согласно <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">публичным данным о загрузках PyPI</a>. Это число может включать автоматические сборки, зеркала и повторные загрузки. Оно не отражает количество пострадавших пользователей.</td></tr>
</tbody>
</table>
<p>Хеши затронутых пакетов перечислены в <a href="https://github.com/milvus-io/pymilvus/issues/4037">GitHub issue #4037</a>. Если ваши журналы показывают подключение к указанному выше сетевому адресу, считайте учётные данные в этом окружении скомпрометированными и свяжитесь с нами.</p>
<h2 id="Contact" class="common-anchor-header">Контакты<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>По вопросам или для сообщения о предполагаемой компрометации пишите на <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Пожалуйста, не включайте учётные данные или другие конфиденциальные данные в электронные письма или публичные GitHub issues.</p>
<p>Мы искренне приносим извинения за этот инцидент и за дополнительную работу, которую он создал для наших пользователей. Мы благодарим Лидора Махлуфа и команду исследователей безопасности Upwind за оперативное сообщение и анализ.</p>
