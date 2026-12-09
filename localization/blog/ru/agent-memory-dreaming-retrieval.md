---
id: agent-memory-dreaming-retrieval.md
title: 'Память агентов после эссе Anthropic "Dreaming": что меняется для поиска'
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  Эссе Anthropic о памяти агентов разделяет память на четыре уровня и
  показывает, что курируемые вики в сочетании с поиском превосходят поиск по
  отдельности. Что это значит для стеков извлечения данных.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Память агента</strong> — это то, что агент узнаёт из собственной работы и сохраняет между сеансами. В статье Anthropic от 6 ноября 2026 года она разделяется на четыре уровня (транскрипты, заметки, представления, инжектируемый контекст) плюс офлайн-этап «сновидений», который их курирует. Главный результат для разработчиков поисковых систем: курируемая память в сочетании с поиском показала более высокие результаты, чем поиск по отдельности.</p>
<p><em>Последнее обновление: ноябрь 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Основные выводы<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Статья Anthropic «<a href="https://www.anthropic.com/research/components-of-agent-memory">Компоненты памяти агента</a>» (от 6 ноября 2026 г.) определяет четырёхуровневую иерархию памяти и исключает из «памяти агента» обновление весов, обучение в контексте и сжатие.</li>
<li>На корпусе документации из ~350 000 файлов вики, созданная в процессе сновидений, в сочетании с поиском соответствовала 61% оцениваемых критериев, тогда как поиск по отдельности — 53%, и использовала примерно на 20 000 токенов меньше на каждый вопрос (Anthropic, 6 ноября 2026 г.).</li>
<li>Поиск никуда не делся. В лучшей конфигурации из статьи под курируемыми уровнями сохранялся слой поиска.</li>
<li>«Сновидения» — это реальный API: асинхронная задача для одного хранилища памяти и от 1 до 100 прошлых сеансов, доступная в режиме предварительной исследовательской версии в Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">документация Anthropic</a>, доступ получен 19 ноября 2026 г.).</li>
<li>Если вы создаёте собственную реализацию, Milvus может быть единственным хранилищем: коллекция событий с режимом append-only, по которой вы ищете детали с помощью grep, вики-коллекция, по которой вы ищете направление, и Spark-задача, которая офлайн пересобирает вики. Схема приведена ниже.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Что именно опубликовала Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic опубликовала инженерное эссе, а не новую модель. Автор — Лэнс Мартин; материал датирован 6 ноября 2026 года. В нём объясняется, как функции памяти Claude сочетаются друг с другом, и приводятся результаты экспериментов на нескольких бенчмарках. Сама функция «сновидений» была анонсирована ранее, на Code with Claude в мае 2026 года (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 мая 2026 г.</a>); именно ноябрьское эссе представило публике архитектуру и численные результаты.</p>
<p>Её определение намеренно узкое: это не тонкая настройка, не обучение в контексте и не сжатие (сводки, заменяющие более старые обращения в новом окне контекста).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers</span>
  </span>

<em>Рисунок 1. Иерархия памяти, описанная в статье Anthropic. Ширина уровней показана условно.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Каковы четыре уровня памяти агента?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Четыре уровня идут от сырых и больших к курируемым и компактным. Снизу вверх:</p>
<ol>
<li><strong>Транскрипты.</strong> Доступный для поиска журнал событий о том, что делал агент.</li>
<li><strong>Заметки памяти.</strong> Ключевые наблюдения, которые агент записывает во время сеанса, обычно в виде файлов в папке или хранилище памяти.</li>
<li><strong>Представления памяти.</strong> Структурированные формы, созданные из заметок, например вики со связанными страницами.</li>
<li><strong>Инжектируемый контекст.</strong> Небольшой слой, загружаемый в каждый новый сеанс, чтобы агенту не приходилось его искать. В статье отмечается, что автопамять Claude Code загружает только первые 200 строк или 25 КБ файла <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Сновидения</strong> — это процесс, связывающий уровни. Между сеансами Claude перечитывает транскрипты и существующие заметки, исправляет заметки, оказавшиеся неверными, строит представления и продвигает важное в инжектируемый контекст. Статья приписывает эту идею исследованиям вычислений во время сна из Letta и UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Превосходит ли курируемая память поиск?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>В собственных задачах статьи курируемая память в сочетании с поиском превзошла поиск по отдельности, а иногда курируемая память сама по себе тоже работала лучше. Приведённые ниже числа взяты из статьи Anthropic от 6 ноября; статья не публикует доверительные интервалы, и некоторые сравнения основаны на небольшом количестве запусков.</p>
<table>
<thead>
<tr><th>Задача (Anthropic, 6 ноября 2026 г.)</th><th>Только поиск</th><th>Курируемая память</th><th>Курируемая + поиск</th></tr>
</thead>
<tbody>
<tr><td>Документация Stainless, ~350 тыс. файлов (~420 млн токенов), 25 вопросов</td><td>53%</td><td>48% (вики после 128 сеансов сновидений; 13% в начале)</td><td><strong>61%</strong>, примерно на 20 тыс. токенов меньше на вопрос</td></tr>
<tr><td>Задача о слиянии Harvey LAB, вопросы по нескольким документам</td><td>73%</td><td><strong>87%</strong> (вики)</td><td>не сообщается</td></tr>
<tr><td>Задача с базой данных CL-Bench, среднее вознаграждение Opus 5.5</td><td>0.655 (без памяти)</td><td><strong>0.838</strong> (с памятью)</td><td>н/д</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%</span>
  </span>

<em>Рисунок 2. Опубликованные в статье Anthropic показатели, приведённые в масштабе.</em></p>
<p>Два предостережения из той же статьи: в другой задаче Harvey вики разрослась до 1,77× исходного корпуса (203 КБ против 115 КБ), а запись только неудач снизила прирост Opus 5 в CL-Bench на 0,234. Важно, что именно агент решает записывать.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Тождественна ли память агента RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Нет, но их объединяет этап поиска. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> извлекает данные из корпуса, написанного кем-то другим; память агента извлекает то, что агент записал о своей собственной работе, и добавляет путь записи и этап курирования.</p>
<p>В статье поиск сохраняется в общей схеме (доступные для поиска транскрипты и поиск в лучшем результате для Stainless), но <strong>не</strong> уточняется, как именно работает этот поиск. Упоминаются файловый, текстовый и транскриптный поиск, но не упоминаются эмбеддинги или векторный поиск. Управляемые хранилища памяти Anthropic монтируются в песочницу агента как каталог в <code translate="no">/mnt/memory/</code> и читаются стандартными файловыми инструментами агента (<a href="https://platform.claude.com/docs/en/managed-agents/memory">документация по памяти</a>, доступ получен 19 ноября 2026 г.). Поэтому любое утверждение, что «Anthropic использует векторный поиск для памяти», следует считать необоснованным.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Как построить память агента на Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Управляемые хранилища памяти Anthropic — это файлы в песочнице. Для собственной реализации памяти файлы вообще не нужны: Milvus может быть единственным хранилищем — и для сырой истории, и для курируемой вики. В приведённой ниже схеме используются две коллекции и два способа их поиска: <strong>ищите в вики направление, ищите детали в журнале событий с помощью grep.</strong> Это эталонная схема, а не протестированная система; пороговые значения, названные отправными точками, требуют настройки на ваших данных.</p>
<h3 id="Architecture" class="common-anchor-header">Архитектура</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias</span>
  </span>

<em>Рисунок 3. Две коллекции, два способа поиска, одна офлайн-задача. Концептуальная схема.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> — это сырая основа: каждое обращение, вызов инструмента и заметка, только добавление. Это источник истины.</li>
<li><strong><code translate="no">memory_wiki</code></strong> — это результат сновидений: одна страница на тему плюс несколько инжектируемых фактов. Сеансы читают её через <a href="https://milvus.io/docs/manage-aliases.md">алиас</a>, указывающий на текущую версию.</li>
<li><strong>В онлайн-режиме</strong> сеанс добавляет записи в <code translate="no">memory_events</code>, ищет в вики нужную тему и использует grep по событиям для получения точных деталей.</li>
<li><strong>В офлайн-режиме</strong> задача сновидений читает снимок <code translate="no">memory_events</code>, создаёт новую версию вики как новую коллекцию и переключает алиас. Сеансы никогда её не ждут.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Схема: две коллекции</h3><p><code translate="no">memory_events</code>, заполняется онлайн и никогда не редактируется:</p><table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, первичный ключ</td><td>Уникально для каждого события</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">ключ секционирования</a></td><td>Один арендатор на агента или пользователя; каждый запрос фильтруется по нему</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Сессия, к которой относится событие</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Эпоха в миллисекундах; временные окна и упорядочивание</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> или <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, включены анализатор и сопоставление</td><td>Содержимое; входные данные для BM25, сопоставление по ключевым словам (<code translate="no">TEXT_MATCH</code> требует и <code translate="no">enable_analyzer</code>, и <code translate="no">enable_match</code>) и сопоставление по подстроке</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Эмбеддинг <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Создаётся <a href="https://milvus.io/docs/full-text-search.md">функцией BM25</a> Milvus из <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Имя инструмента, код возврата, пути к файлам, коды ошибок</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, записывается одним прогоном сновидения, далее только для чтения:</p>
<table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, первичный ключ</td><td>Стабилен для каждой темы, поэтому страница сохраняет свой id между версиями</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, ключ секционирования</td><td>Та же граница арендатора, что и у событий</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (страница темы) или <code translate="no">injected</code> (короткий факт, загружаемый при старте сессии)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Содержимое страницы; на <code translate="no">text</code> включён анализатор</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>векторы</td><td>Эмбеддинг и BM25 страницы для гибридного поиска</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY of VARCHAR</td><td>События, на которых основана страница: путь от сводки к свидетельствам</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Сколько свидетельств, из скольких сессий, насколько свежих</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Какой прогон создал эту версию</td></tr>
</tbody>
</table>
<p>Индексы: векторный индекс на <code translate="no">dense</code> и разрежённый инвертированный индекс на <code translate="no">sparse</code> в обеих коллекциях; в <code translate="no">memory_events</code> — <a href="https://milvus.io/docs/ngram.md">NGRAM-индекс</a> на <code translate="no">text</code> для сопоставления по подстроке, а также скалярные индексы на <code translate="no">kind</code> и <code translate="no">created_at</code>.</p>
<p>Почему две коллекции вместо одной с полем уровня:</p>
<ul>
<li><strong>Разные жизненные циклы.</strong> События поступают по одному, весь день. Вики пересчитывается пакетно. Разделение означает, что перезапись сновидения никогда не конкурирует с живыми записями.</li>
<li><strong>Атомарная публикация и откат.</strong> Каждый прогон записывает полностью новую коллекцию вики; алиас переключается только после прохождения проверок, а предыдущая версия остаётся для отката.</li>
<li><strong>Сырой журнал остаётся неизменным.</strong> Ничего в <code translate="no">memory_events</code> не нужно помечать или переписывать после сновидения. Какие события поглотила страница, записывается один раз в <code translate="no">source_event_ids</code>.</li>
<li><strong>Это соответствует тому, как пакетные движки работают с Milvus.</strong> Массовый импорт новой коллекции — естественный результат работы Spark-задания и гораздо дешевле построчных обновлений.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Путь записи</h3><p>Онлайн записывается только <code translate="no">memory_events</code>. Каждый ход и вызов инструмента становится одной строкой (длинный вывод инструмента разбивается на части), а заметка — это строка с <code translate="no">kind = note</code>. Ваше приложение вычисляет <code translate="no">dense</code> во время записи; Milvus вычисляет BM25-вектор и поддерживает NGRAM-индекс, поэтому новый код ошибки или путь к файлу становится доступным для поиска сразу после добавления строки. Заметки не дедуплицируются при записи; это работа задания сновидения, что сохраняет горячий путь простой вставкой.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Поиск: вики для направления, grep для деталей</h3><p>Две коллекции отвечают на разные вопросы, и агент использует обе.</p>
<p><strong>Ищите в вики направление.</strong> «Что мы знаем о релизах?» или «что связано с этим сбоем?» — это семантический вопрос. <a href="https://milvus.io/docs/multi-vector-search.md">Гибридный поиск</a> по <code translate="no">memory_wiki</code> (dense плюс BM25, объединённые <a href="https://milvus.io/docs/rrf-ranker.md">ранкером RRF</a>) возвращает нужные страницы тем, а ближайшие другие страницы показывают, что связано. Каждый результат несёт <code translate="no">source_event_ids</code>: где находятся свидетельства.</p>
<p><strong>Ищите в событиях детали с помощью grep.</strong> «Что именно вывел подписант?» или «какая команда это исправила?» требует исходного текста, а не сводки. В <code translate="no">memory_events</code> это фильтрация, а не поиск по сходству:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">сопоставление по ключевым словам</a> (<code translate="no">TEXT_MATCH</code>) для целых токенов, таких как <code translate="no">E1042</code>;</li>
<li>шаблоны <code translate="no">LIKE</code>, ускоряемые NGRAM-индексом, для фрагментов, например части пути или имени функции;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">JSON-фильтры</a> по <code translate="no">meta</code>, например только неудачные вызовы инструментов;</li>
<li>временные диапазоны и <code translate="no">session_id</code>, результаты в порядке времени.</li>
</ul>
<p><strong>Комбинируйте их.</strong> Типичный процесс поиска сначала обращается к вики, затем ищет только внутри событий, на которые ссылается страница, или в сессиях вокруг них. Вики подсказывает агенту, куда смотреть; grep читает, что фактически произошло. Если в вики ещё ничего нет (тема новее последнего сновидения), агент ищет и выполняет гибридный поиск непосредственно по последним событиям. Инъекционные факты не ищутся вовсе; они загружаются при старте сессии простым фильтром по <code translate="no">kind == "injected"</code>.</p>
<p>Это повторяет лучшую конфигурацию из эссе: курируемая память сверху, поиск по сырому материалу снизу. Сводка может быть устаревшей или ошибочной; события — это то, что произошло. Мы пока не измеряли вклад каждой части на реальных стенограммах агентов, поэтому считайте разделение отправной точкой для проверки на вашей собственной нагрузке.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Запуск сновидения офлайн с помощью Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="Один прогон сновидения в виде задания Spark: чтение снимка событий и текущей вики, кластеризация по агентам, анализ тем, запись страниц с помощью LLM, проверка каждого утверждения по указанным событиям, затем массовый импорт новой коллекции вики и переключение алиаса" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Один прогон сновидения в виде задания Spark: чтение снимка событий и текущей вики, кластеризация по агентам, анализ тем, запись страниц с помощью LLM, проверка каждого утверждения по указанным событиям, затем массовый импорт новой коллекции вики и переключение алиаса</span>
  </span>

<em>Рисунок 4. Один прогон сновидения в виде задания Spark. Концептуально.</em></p>
<p>Сновидение — это пакетное задание над большой таблицей, для чего и предназначен Spark. <a href="https://milvus.io/docs/integrate_with_spark.md">Коннектор Spark для Milvus</a> читает коллекцию в DataFrame и записывает DataFrame обратно через массовый импорт, в том числе в Zilliz Cloud; настройка для Databricks задокументирована. Один прогон:</p>
<ol>
<li><strong>Чтение.</strong> Загрузите снимок <code translate="no">memory_events</code> с момента последнего прогона, а также текущую версию вики в DataFrames. Задание работает с фиксированной копией, поэтому живые сессии продолжают запись.</li>
<li><strong>Кластеризация.</strong> Для каждого агента кластеризуйте векторы событий с помощью Spark MLlib (например, k-means). События, близкие к существующей странице вики, присоединяются к теме этой страницы вместо создания новой, поэтому id страниц остаются стабильными.</li>
<li><strong>Анализ.</strong> Оцените каждую тему по размеру, свежести и количеству задействованных сессий. Найдите почти дублирующиеся заметки и пары, которые близки, но расходятся, например два разных исправления одной ошибки; порядок времени и свидетельства решают, что актуально.</li>
<li><strong>Запись страниц.</strong> Для каждой изменённой темы вызывайте LLM из исполнителей, чтобы написать или обновить одну страницу: что верно сейчас, как это делать, известные сбои. Каждое утверждение ссылается на id событий, из которых оно взято.</li>
<li><strong>Проверка.</strong> Сверьте каждое утверждение с событиями, на которые оно ссылается, тем же grep, который запустил бы агент. Утверждения без доказательств отбрасываются. Это тот самый шаг «сверки заметок со стенограммами», который описано в эссе.</li>
<li><strong>Публикация.</strong> Создайте эмбеддинги страниц, перенесите неизменённые страницы вперёд, запишите результат как новую коллекцию <code translate="no">memory_wiki_&lt;run&gt;</code> через массовый импорт, проверьте количество строк и несколько известных запросов, затем переключите алиас. Сохраните предыдущую версию для отката. Самые используемые факты между сессиями становятся строками <code translate="no">injected</code> в рамках фиксированного бюджета (эквивалент в Claude Code — первые 200 строк или 25 КБ <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Запускайте это еженощно или после заданного числа новых сессий на агента. Каждый прогон пересчитывает только агентов с новыми событиями; всё остальное копируется вперёд. Любой движок, который может прочитать снимок коллекции и массово импортировать новую коллекцию, подходит под ту же схему; здесь мы используем Spark, потому что его коннектор к Milvus публичен и задокументирован.</p>
<p>Следите за объёмом генерируемого. В одной из задач Harvey в эссе Anthropic вики выросла до 1,77x исходного корпуса, поэтому ограничивайте длину страниц и отслеживайте соотношение вики к событиям для каждого агента.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Использовать управляемое сновидение Anthropic или строить своё?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Используйте управляемое сновидение, если вы уже запускаете Claude Managed Agents и хотите курирование без владения собственным конвейером. Стройте своё, если вам нужна другая модель, собственный поиск или контроль над обработкой данных. Факты, которые определяют решение, из <a href="https://platform.claude.com/docs/en/managed-agents/dreams">документации по сновидениям</a> Anthropic по состоянию на 19 ноября 2026 года:</p>
<table>
<thead>
<tr><th>Вопрос</th><th>Управляемое сновидение (Anthropic)</th><th>Собственная реализация (например, Milvus + задание сновидения на Spark)</th></tr>
</thead>
<tbody>
<tr><td>Статус</td><td>Исследовательский предварительный доступ; доступ по запросу</td><td>Всё, что вы выпустите</td></tr>
<tr><td>Входные данные</td><td>Одно хранилище памяти плюс от 1 до 100 сессий</td><td>Всё, что вы журналируете</td></tr>
<tr><td>Результат</td><td>Новое хранилище памяти; исходные данные не изменяются</td><td>По вашему выбору; сохраняйте старые версии для отката</td></tr>
<tr><td>Время выполнения</td><td>От нескольких минут до нескольких часов, асинхронно</td><td>Зависит от вашего задания</td></tr>
<tr><td>Стоимость</td><td>Стандартные тарифы на токены для выбранной модели</td><td>Токены модели плюс хранение индексов и вычисления</td></tr>
<tr><td>Обработка данных</td><td>Не подходит для ZDR, кроме самоприхостинговых Managed Agents; не соответствует HIPAA</td><td>Ваша инфраструктура, ваша политика</td></tr>
<tr><td>Поиск по памяти</td><td>Файловые инструменты в песочнице; документированного векторного индекса нет</td><td>Гибридный поиск по вики, grep (ключевые слова, подстроки, JSON-фильтры) по событиям</td></tr>
</tbody>
</table>
<p>В документации также есть рецепт для запуска собственного сновидения. Эти два подхода можно комбинировать: управляемое или собственное сновидение курирует память, а Milvus сохраняет каждый слой доступным для поиска.</p>
<h2 id="Try-it" class="common-anchor-header">Попробуйте<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Соберите прототип полной архитектуры на <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> в Docker или на <a href="https://cloud.zilliz.com/signup">бесплатном кластере Zilliz Cloud</a> (Zilliz Cloud — это управляемый Milvus). Milvus Lite здесь слишком ограничен: архитектура опирается на NGRAM-индекс и массовый импорт Spark, для которых нужен серверный запуск. По базе данных см. <a href="https://github.com/milvus-io/milvus">Milvus на GitHub</a>; по офлайн-заданию — <a href="https://milvus.io/docs/integrate_with_spark.md">руководство по коннектору Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Что такое память агента?</h3><p>Память агента — это знания, которые ИИ-агент получает из собственной работы и сохраняет между сессиями. В эссе Anthropic от 6 ноября 2026 года она организована в четыре уровня: доступные для поиска стенограммы, заметки памяти, которые пишет агент, структурированные представления, такие как вики, и небольшой инъекционный контекст, загружаемый в начале каждой сессии. Она исключает тонкую настройку, обучение в контексте и компактизацию.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Что такое «сновидения» Клода?</h3><p>Сновидение — это автономный процесс, в рамках которого Клод просматривает прошлые стенограммы сессий и существующее хранилище памяти, после чего формирует реорганизованное хранилище: дубликаты объединяются, устаревшие или противоречащие записи заменяются, добавляются новые выводы. В Claude API это асинхронная задача над одним хранилищем памяти и 1–100 сессиями, доступная в режиме исследовательского предпросмотра по состоянию на ноябрь 2026 года. Исходное хранилище никогда не изменяется.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Заменяет ли память агента RAG или векторный поиск?</h3><p>Согласно собственным результатам Anthropic — нет. На корпусе документации из примерно 350 000 файлов «вики» на основе сновидений с поиском достигла 61% оценочных критериев против 53% для поиска в одиночку, а одна лишь «вики» — 48%. Курируемая память сокращает объём поиска, который приходится выполнять агенту, однако лучший результат сохранял поисковый слой поверх исходного материала.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Как построить память агента на базе Milvus?</h3><p>Используйте две коллекции. Коллекция <code translate="no">memory_events</code>, доступная только для добавления, хранит каждый ход, вызов инструмента и заметку; агенты ищут в ней точные детали с помощью поиска по ключевым словам, подстроке и JSON-фильтров. Коллекция <code translate="no">memory_wiki</code> содержит одну страницу на тему; агенты ищут в ней с помощью гибридного плотного и BM25-поиска, чтобы найти направление и связанные темы. Автономное задание Spark кластеризует события, записывает и проверяет страницы «вики», массово импортирует их как новую версию коллекции и переключает алиас, поэтому сессии никогда не блокируются, а любую версию можно откатить.</p>
