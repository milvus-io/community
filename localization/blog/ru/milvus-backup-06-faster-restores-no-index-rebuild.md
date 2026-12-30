---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Ускоренное восстановление без перестроения индекса'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  Milvus Backup 0.6 восстанавливает ваши индексы вместе с данными, поэтому
  коллекции готовы к загрузке сразу же. Узнайте, что нового, как использовать и
  как выполнить обновление.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Когда вы восстанавливаете коллекцию Milvus, получение данных обратно — лишь часть ожидания. Индексы должны быть перестроены, прежде чем кто-то сможет выполнять поиск, а на большой коллекции это может занять много времени.</p>
<p><strong>Milvus Backup 0.6 сохраняет ваши индексы вместе с вашими данными.</strong> Начиная с Milvus 3.0.1, при восстановлении возвращаются и данные, и индексы, так что коллекция готова к загрузке. В нашем тесте восстановление также выполнялось в 1,6 раза быстрее.</p>
<p>Milvus Backup 0.6 также проще в настройке благодаря более понятному конфигурационному файлу и готовым пресетам для типовых задач резервного копирования.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">Что нового в Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Ваши индексы возвращаются вместе с данными</h3><p>До сих пор Milvus Backup сохранял ваши данные и описания индексов. Чтобы восстановить коллекцию, Milvus должен был импортировать данные по строкам и перестраивать индексы. Milvus Backup 0.6 добавляет формат снимков (snapshot), который включает файлы индексов, поэтому для восстановления достаточно просто скопировать файлы обратно.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restoring a binlog backup vs. a snapshot backup" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Восстановление из резервной копии binlog по сравнению со снимком состояния</span>
  </span>
</p>
<p>Мы восстановили одни и те же три коллекции в обоих форматах. В каждой было 10 миллионов векторов размерностью 768.</p>
<table>
<thead>
<tr><th></th><th>Формат binlog</th><th>Новый формат снимков</th></tr>
</thead>
<tbody>
<tr><td>Время восстановления</td><td>505 секунд</td><td>324 секунды</td></tr>
<tr><td>Восстановлено данных</td><td>92 ГБ</td><td>92 ГБ</td></tr>
<tr><td>Восстановлено индексов</td><td>Нет. Их всё равно нужно было перестраивать.</td><td>32 ГБ</td></tr>
</tbody>
</table>
<p><em>Протестировано с Milvus Backup 0.6.0 и Milvus 3.0.1.</em></p>
<p>В Milvus 3.0 Milvus Backup по умолчанию использует формат снимков. Такие резервные копии занимают больше места, поскольку включают индексы и должны восстанавливаться в тот же самый сервис хранения. Если вы переходите к другому облачному провайдеру, добавьте <code translate="no">--format binlog</code> при создании резервной копии.</p>
<p>В Milvus 2.5 и 2.6 резервные копии остаются в формате binlog, но восстановление всё равно может быть быстрее. Milvus Backup 0.6.1 и более поздние версии объединяют множество мелких задач импорта в меньшее количество более крупных.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">Настройка стала проще</h3><p><strong>Более понятный конфигурационный файл.</strong> Параметры теперь сгруппированы по тому, что они контролируют: подключение к Milvus, хранилище, которое использует Milvus, и место, куда сохраняются резервные копии. Числовые коды стали словами, поэтому <code translate="no">tlsMode: 1</code> теперь выглядит как <code translate="no">tlsMode: server</code>. Если параметр ведёт себя не так, как вы ожидаете, <code translate="no">config show</code> покажет его значение и источник.</p>
<p><strong>Пресеты для типовых задач.</strong> Сообщите команде <code translate="no">create</code>, для чего предназначена резервная копия, и она выберет подходящие параметры:</p>
<ul>
<li><p><code translate="no">--for clone</code> копирует данные в другой кластер.</p></li>
<li><p><code translate="no">--for archive</code> сохраняет резервную копию на длительный срок в формате binlog для максимальной совместимости.</p></li>
<li><p><code translate="no">--for secondary</code> настраивает дополнительный кластер для репликации.</p></li>
</ul>
<p><strong>Индикаторы выполнения.</strong> Начиная с Milvus Backup 0.6.1 команды <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> и <code translate="no">migrate</code> показывают ход выполнения в терминале.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Как использовать Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Эти шаги создают резервную копию коллекции с именем <code translate="no">demo_vectors</code> и восстанавливают её как копию, чтобы оригинал не изменялся. Для восстановления с индексами мы рекомендуем Milvus 3.0.8 или более позднюю версию.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Шаг 1. Установите Milvus Backup</h3><p>Скачайте последнюю версию со <a href="https://github.com/zilliztech/milvus-backup/releases">страницы релизов</a> или используйте Homebrew на macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Шаг 2. Настройте конфигурационный файл</h3><p>Сохраните <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">пример конфигурации</a> как <code translate="no">backup-v2.yaml</code>. Затем укажите адрес вашего Milvus, хранилище, которое использует Milvus, и место для сохранения резервных копий.</p>
<p>Если вы уже используете Milvus Backup, вместо этого преобразуйте существующий файл, как описано в разделе об обновлении ниже.</p>
<p>Затем проверьте, что Milvus Backup может подключиться к Milvus и хранилищу:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Шаг 3. Создайте резервную копию коллекции</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Шаг 4. Восстановите копию и проверьте её</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Это создаст коллекцию с именем <code translate="no">demo_vectors_recover</code>. В Milvus 2.x добавьте <code translate="no">--rebuild_index</code>, чтобы перестроить индексы в процессе восстановления.</p>
<p>Загрузите новую коллекцию, сравните количество строк с оригиналом и выполните несколько поисковых запросов на обеих. Зафиксируйте время от запуска восстановления до первого результата поиска, потому что именно столько займёт реальное восстановление.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Как обновиться до Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Обновление Milvus Backup не изменяет вашу базу данных Milvus, и вы по-прежнему можете восстанавливать более ранние резервные копии. Установите Milvus Backup 0.6 в отдельный каталог и сохраните старую версию, пока не протестируете новую.</p>
<p>Эти шаги написаны для Milvus Backup 0.5. Если вы используете более раннюю версию, следуйте тем же шагам и убедитесь, что можете восстановить одну из существующих резервных копий перед переходом.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Шаг 1. Преобразуйте конфигурационный файл</h3><p>Milvus Backup 0.6 по-прежнему может читать ваш существующий конфигурационный файл, но поддержка старого формата будет удалена в одном из будущих релизов. Вам не нужно вручную переписывать каждый параметр. Вместо этого выполните команду миграции:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Эта команда создаёт новый конфигурационный файл и отчёт о миграции. В отчёте перечислены все изменения, требующие ручной настройки, например изменения переменных окружения. Новый формат принимает учётные данные только из переменных окружения, таких как <code translate="no">MILVUS_USER</code> и <code translate="no">MILVUS_PASSWORD</code>, поэтому переместите остальные параметры в файл.</p>
<p>После миграции выполните следующую команду, чтобы увидеть действующую конфигурацию и источник каждого значения:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Если значение отличается от ожидаемого, сначала проверьте, не переопределяет ли его параметр с более высоким приоритетом. Приоритет параметров задаётся в следующем порядке — от высшего к низшему:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Шаг 2. Обновите свои скрипты</h3><p>Milvus Backup 0.6 больше не принимает следующие устаревшие флаги:</p>
<table>
<thead>
<tr><th>Команда</th><th>Удалённые флаги</th><th>Используйте вместо</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Три изменения не вызывают ошибку, поэтому проверьте их самостоятельно:</p>
<ul>
<li><p>Для команды <code translate="no">restore</code> параметр <code translate="no">--filter</code> принимает имя новой коллекции, например <code translate="no">demo_vectors_recover</code>, а не исходной.</p></li>
<li><p>В Milvus 3.0 новые резервные копии используют формат снимков. Чтобы сохранить формат binlog, добавьте <code translate="no">--format binlog</code>.</p></li>
<li><p>Внешние коллекции пропускаются при резервном копировании.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Шаг 3. Проверьте одну коллекцию перед переходом</h3><p>Создайте и восстановите резервную копию одной коллекции с помощью новой версии, выполнив шаги из предыдущего раздела. Когда восстановленная копия будет выглядеть правильно, перенесите запланированные задания на Milvus Backup 0.6. Ваши более ранние резервные копии не преобразуются в формат снимков, поэтому создайте новую резервную копию для более быстрого восстановления.</p>
<p>В <a href="https://milvus.io/docs/milvus_backup_upgrade.md">руководстве по обновлению</a> описано больше деталей, а в <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">примечаниях к выпуску</a> перечислены все изменения. Мы уже работаем над тем, чтобы сделать восстановление из снимков ещё быстрее. Если вы хотите увидеть что-то ещё, <a href="https://github.com/zilliztech/milvus-backup/issues">расскажите нам на GitHub</a>.</p>
