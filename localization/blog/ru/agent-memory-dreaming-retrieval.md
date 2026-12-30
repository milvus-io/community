---
id: agent-memory-dreaming-retrieval.md
title: 'Память агента после эссе Anthropic "Dreaming": что меняется для поиска'
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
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
  показывает, что курируемые вики плюс поиск превосходят поиск сам по себе. Что
  это значит для стеков поиска.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Память агента</strong> — это то, что агент узнаёт из собственной работы и сохраняет из сеанса в сеанс. В эссе Anthropic от 6 ноября 2026 года она разделена на четыре уровня (транскрипты, заметки, представления, инжектируемый контекст) плюс офлайн-этап «сновидений» (dreaming), который их курирует. Главный результат для разработчиков систем поиска: курируемая память в сочетании с поиском показала более высокие результаты, чем один только поиск.</p>
<p><em>Последнее обновление: ноябрь 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Основные выводы<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>В эссе Anthropic «<a href="https://www.anthropic.com/research/components-of-agent-memory">Компоненты памяти агента</a>» (6 ноября 2026) определяется четырёхуровневая иерархия памяти, а обновление весов, обучение в контексте и компактизация исключаются из понятия «память агента».</li>
<li>На корпусе документации из ~350 000 файлов вики по итогам сновидений в сочетании с поиском соответствовала 61% оцениваемых критериев против 53% для одного поиска и использовала примерно на 20 000 токенов меньше на каждый вопрос (Anthropic, 6 ноября 2026).</li>
<li>Поиск никуда не делся. В лучшей конфигурации из эссе под курируемыми уровнями сохраняется уровень поиска.</li>
<li>Сновидения — это реальный API: асинхронная задача, работающая с одним хранилищем памяти и 1–100 прошлых сеансов, в режиме исследовательского предпросмотра в Claude API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">документация Anthropic</a>, доступ 19 ноября 2026).</li>
<li>Если вы создаёте собственную реализацию, Milvus может быть единственным хранилищем: коллекция событий с добавлением (append-only), в которой вы ищете детали с помощью grep, коллекция вики, которую вы используете для поиска направления, и задание Spark, пересобирающее вики в офлайне. Описание архитектуры — ниже.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Что именно опубликовала Anthropic?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic опубликовала инженерное эссе, а не новую модель. Написанное Лэнсом Мартином и датированное 6 ноября 2026 года, оно объясняет, как сочетаются функции памяти Claude, и описывает эксперименты на нескольких бенчмарках. Сама функция сновидений была анонсирована ранее, на Code with Claude в мае 2026 года (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 мая 2026</a>); именно ноябрьское эссе представило публике архитектуру и цифры.</p>
<p>Определение здесь намеренно узкое: это не тонкая настройка, не обучение в контексте и не компактизация (сводки, заменяющие более старые реплики в новом окне контекста).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="Четырёхуровневая пирамида: транскрипты в основании, затем заметки памяти, представления памяти, такие как вики, и инжектируемый контекст наверху, а также процесс сновидений, который читает транскрипты и переписывает верхние уровни" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Четырёхуровневая пирамида: транскрипты в основании, затем заметки памяти, представления памяти, такие как вики, и инжектируемый контекст наверху, а также процесс сновидений, который читает транскрипты и переписывает верхние уровни</span>
  </span>

<em>Рисунок 1. Иерархия памяти, описанная в эссе Anthropic. Ширина уровней носит иллюстративный характер.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Каковы четыре уровня памяти агента?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Четыре уровня идут от сырых и крупных к курируемым и малым. Снизу вверх:</p><ol>
<li><strong>Транскрипты.</strong> Поисковый журнал событий, описывающий действия агента.</li>
<li><strong>Заметки памяти.</strong> Ключевые наблюдения, которые агент записывает во время сеанса, обычно в виде файлов в папке или хранилище памяти.</li>
<li><strong>Представления памяти.</strong> Структурированные формы, созданные на основе заметок, например вики со связанными страницами.</li>
<li><strong>Внедрённый контекст.</strong> Небольшой слой, загружаемый в каждый новый сеанс, чтобы агенту не приходилось его искать. В эссе отмечается, что автопамять Claude Code загружает только первые 200 строк или 25 КБ <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Сновидение</strong> — это процесс, который связывает уровни. Между сеансами Claude перечитывает транскрипты и существующие заметки, исправляет заметки, оказавшиеся ошибочными, строит представления и продвигает важное во внедрённый контекст. В эссе эта идея приписывается исследованиям вычислений во время сна из Letta и UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Превосходит ли курируемая память поиск?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>На задачах самого эссе курируемая память в сочетании с поиском превзошла поиск по отдельности, и одна курируемая память иногда тоже оказывалась лучше. Приведённые ниже цифры принадлежат Anthropic и взяты из эссе от 6 ноября; в эссе не публикуются доверительные интервалы, а некоторые сравнения основаны на небольшом числе запусков.</p>
<table>
<thead>
<tr><th>Задача (Anthropic, 6 ноября 2026 г.)</th><th>Только поиск</th><th>Курируемая память</th><th>Курируемая память + поиск</th></tr>
</thead>
<tbody>
<tr><td>Документы Stainless, ~350K файлов (~420M токенов), 25 вопросов</td><td>53%</td><td>48% (вики после 128 сеансов сновидений; 13% в начале)</td><td><strong>61%</strong>, ~20K меньше токенов на вопрос</td></tr>
<tr><td>Задача слияния Harvey LAB, вопросы по нескольким документам</td><td>73%</td><td><strong>87%</strong> (вики)</td><td>не сообщается</td></tr>
<tr><td>Задача базы данных CL-Bench, средняя награда Opus 5.5</td><td>0.655 (без памяти)</td><td><strong>0.838</strong> (с памятью)</td><td>н/д</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Горизонтальная столбчатая диаграмма в масштабе: по документам Stainless — вики до сновидений 13%, вики после 128 сновидений 48%, только поиск 53%, вики плюс поиск 61%; по Harvey LAB — только поиск 73%, вики 87%</span>
  </span>

<em>Рисунок 2. Сообщённые результаты из эссе Anthropic, изображённые в масштабе.</em></p>
<p>Два предостережения из того же эссе: в другой задаче Harvey вики разрослась до 1.77x исходного корпуса (203 КБ против 115 КБ), а запись только неудач снизила прирост CL-Bench для Opus 5 на 0.234. То, что агент решает записывать, имеет значение.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Память агента и RAG — это одно и то же?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Нет, но их объединяет этап поиска. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> выполняет поиск по корпусу, который написал кто-то другой; память агента выполняет поиск по тому, что агент записал о своей собственной работе, и добавляет путь записи и этап курирования.</p>
<p>В эссе поиск остаётся в картине (поисковые транскрипты и поиск в лучшем результате Stainless), но <strong>не</strong> говорится, как именно работает этот поиск. Упоминаются поиск по файлам, тексту и транскриптам, но не упоминаются эмбеддинги или векторный поиск. Управляемые хранилища памяти Anthropic монтируются в песочницу агента как каталог в <code translate="no">/mnt/memory/</code> и читаются стандартными файловыми инструментами агента (<a href="https://platform.claude.com/docs/en/managed-agents/memory">документация по памяти</a>, дата обращения: 19 ноября 2026 г.). Поэтому считайте любое утверждение о том, что «Anthropic использует векторный поиск для памяти», необоснованным.</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Как построить память агента на Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Управляемая память Anthropic хранит файлы в песочнице. Самодельной памяти файлы не нужны вовсе: Milvus может быть единственным хранилищем — и для необработанной истории, и для курируемой вики. В представленной ниже архитектуре используются две коллекции и два способа поиска по ним: <strong>искать направление в вики, а детали — в журнале событий.</strong> Это эталонная схема, а не бенчмаркированная система; значения порогов, названные отправными точками, требуют настройки на ваших данных.</p>
<h3 id="Architecture" class="common-anchor-header">Архитектура</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Архитектура: сеанс агента ищет направление в коллекции memory_wiki (псевдоним, указывающий на актуальную версию), ищет точные детали в коллекции memory_events, а также добавляет в memory_events реплики, вызовы инструментов и заметки; офлайн-задание Spark dream job читает снимок memory_events, массово импортирует новую версию вики и переключает псевдоним.</span>
  </span>

<em>Рисунок 3. Две коллекции, два способа поиска, одно офлайн-задание. Концептуальная схема.</em></p><ul>
<li><strong><code translate="no">memory_events</code></strong> — это исходная база: каждый ход, вызов инструмента и заметка, только добавление. Это источник истины.</li>
<li><strong><code translate="no">memory_wiki</code></strong> — это результат сновидения: одна страница на тему плюс несколько внедрённых фактов. Сессии читают его через <a href="https://milvus.io/docs/manage-aliases.md">псевдоним</a>, указывающий на текущую версию.</li>
<li><strong>Онлайн</strong> — сессия добавляет записи в <code translate="no">memory_events</code>, ищет в вики нужную тему и выполняет grep по событиям для поиска точных деталей.</li>
<li><strong>Офлайн</strong> — задача сновидения читает снимок <code translate="no">memory_events</code>, строит новую версию вики как новую коллекцию и переключает псевдоним. Сессии никогда не ждут её.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Схема: две коллекции</h3><p><code translate="no">memory_events</code>, записываемый онлайн, никогда не редактируется:</p>
<table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, первичный ключ</td><td>Уникален для каждого события</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">ключ партиции</a></td><td>Один тенант на агента или пользователя; каждый запрос фильтруется по нему</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Сессия, к которой относится событие</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Эпоха в миллисекундах; временные окна и упорядочивание</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> или <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, включены анализатор и сопоставление</td><td>Содержимое; вход для BM25, сопоставление по ключевым словам (<code translate="no">TEXT_MATCH</code> требует и <code translate="no">enable_analyzer</code>, и <code translate="no">enable_match</code>) и сопоставление подстрок</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Эмбеддинг поля <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Сгенерировано <a href="https://milvus.io/docs/full-text-search.md">функцией BM25</a> в Milvus из <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Имя инструмента, код возврата, пути к файлам, коды ошибок</td></tr>
</tbody>
</table><p><code translate="no">memory_wiki_&lt;run&gt;</code>, написанный одним «прогоном мечты», после чего доступен только для чтения:</p><table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, первичный ключ</td><td>Стабилен для каждой темы, поэтому страница сохраняет свой id при смене версий</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, ключ партиционирования</td><td>Та же граница тенанта, что и у событий</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (страница темы) или <code translate="no">injected</code> (короткий факт, загружаемый при старте сессии)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Страница; для <code translate="no">text</code> включён анализатор</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>векторы</td><td>Эмбеддинг и BM25 страницы для гибридного поиска</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY из VARCHAR</td><td>События, на основе которых построена страница: путь от сводки обратно к подтверждающим данным</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Сколько подтверждающих данных, из скольких сессий, насколько свежие</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Какой запуск создал эту версию</td></tr>
</tbody>
</table>
<p>Индексы: векторный индекс по <code translate="no">dense</code> и разрежённый инвертированный индекс по <code translate="no">sparse</code> в обеих коллекциях; в <code translate="no">memory_events</code> — <a href="https://milvus.io/docs/ngram.md">NGRAM-индекс</a> по <code translate="no">text</code> для поиска подстрок, а также скалярные индексы по <code translate="no">kind</code> и <code translate="no">created_at</code>.</p>
<p>Почему две коллекции вместо одной с полем слоя:</p>
<ul>
<li><strong>Разные жизненные циклы.</strong> События приходят по одному в течение всего дня. Вики пересчитывается массово. Их разделение означает, что перезапись dream никогда не конкурирует с живыми записями.</li>
<li><strong>Атомарная публикация и откат.</strong> Каждый запуск записывает полностью новую коллекцию wiki; алиас перемещается только после успешных проверок, а предыдущая версия остаётся для отката.</li>
<li><strong>Журнал исходных данных остаётся неизменяемым.</strong> Ничего в <code translate="no">memory_events</code> не нужно помечать или перезаписывать после прогона dream. Какие события поглотила страница, фиксируется один раз в <code translate="no">source_event_ids</code>.</li>
<li><strong>Это соответствует тому, как пакетные движки записывают данные в Milvus.</strong> Массовый импорт новой коллекции — естественный результат задачи Spark и намного дешевле, чем построчное обновление.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Путь записи</h3><p>В онлайне записывается только <code translate="no">memory_events</code>. Каждый ход и вызов инструмента становится одной строкой (длинный вывод инструмента разбивается на части), а заметка — это строка с <code translate="no">kind = note</code>. Ваше приложение вычисляет <code translate="no">dense</code> во время записи; Milvus вычисляет вектор BM25 и поддерживает NGRAM-индекс, поэтому новый код ошибки или путь к файлу можно найти grep-ом, как только строка появляется. Заметки не дедуплицируются при записи; это работа задачи «dream», которая сохраняет горячий путь как простую вставку.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Поиск: вики — для направления, grep — для деталей</h3>
<p>Две коллекции отвечают на разные вопросы, и агент использует обе.</p>
<p><strong>Поиск по вики — для направления.</strong> «Что мы знаем о релизах?» или «что связано с этим сбоем?» — это семантический вопрос. <a href="https://milvus.io/docs/multi-vector-search.md">Гибридный поиск</a> по <code translate="no">memory_wiki</code> (dense плюс BM25, объединённый с помощью <a href="https://milvus.io/docs/rrf-ranker.md">ранкера RRF</a>) возвращает нужные страницы тем, а ближайшие другие страницы показывают, что связано. Каждый результат содержит <code translate="no">source_event_ids</code>: где находятся доказательства.</p>
<p><strong>grep по событиям — для деталей.</strong> «Что именно вывел signer?» или «какая команда это исправила?» требует исходного текста, а не сводки. В <code translate="no">memory_events</code> это фильтрация, а не поиск по сходству:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">поиск по ключевым словам</a> (<code translate="no">TEXT_MATCH</code>) для целых токенов, таких как <code translate="no">E1042</code>;</li>
<li>шаблоны <code translate="no">LIKE</code>, ускоряемые NGRAM-индексом, для фрагментов, таких как часть пути или имя функции;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">JSON-фильтры</a> по <code translate="no">meta</code>, например, только неудачные вызовы инструментов;</li>
<li>временные диапазоны и <code translate="no">session_id</code>, возвращаемые в порядке времени.</li>
</ul>
<p><strong>Комбинируйте их.</strong> Типичное извлечение сначала ищет в вики, затем выполняет grep только внутри событий, на которые ссылается эта страница, или сессий вокруг них. Вики подсказывает агенту, куда смотреть; grep читает, что на самом деле произошло. Если в вики ещё ничего нет (тема новее, чем последний dream), агент выполняет grep и гибридный поиск непосредственно по недавним событиям. Внедрённые факты не ищутся вовсе; они загружаются при старте сессии с помощью простого фильтра по <code translate="no">kind == "injected"</code>.</p><p>Это отражает оптимальную конфигурацию из эссе: курируемая память сверху, а поиск по необработанному материалу — снизу. Сводка может быть устаревшей или ошибочной; события — это то, что произошло на самом деле. Мы ещё не измерили, какой вклад вносит каждая часть на реальных транскриптах агентов, поэтому рассматривайте разделение как отправную точку для тестирования на вашей собственной рабочей нагрузке.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Запуск dreaming в офлайн-режиме с помощью Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="Один прогон «сна» как Spark-задание: прочитать снимок событий и текущую вики, кластеризовать по агентам, проанализировать темы, написать страницы с помощью LLM, сверить каждое утверждение с процитированными событиями, затем массово импортировать новую коллекцию вики и переключить алиас" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Один прогон «сна» как Spark-задание: прочитать снимок событий и текущую вики, кластеризовать по агентам, проанализировать темы, написать страницы с помощью LLM, сверить каждое утверждение с процитированными событиями, затем массово импортировать новую коллекцию вики и переключить алиас</span>
  </span>

<em>Рисунок 4. Один прогон «сна» как Spark-задание. Концептуально.</em></p>
<p>Сновидение — это пакетное задание над большой таблицей, именно для этого и предназначен Spark. <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-коннектор для Milvus</a> читает коллекцию в DataFrame и записывает DataFrame обратно через массовый импорт, в том числе в Zilliz Cloud; настройка Databricks задокументирована. Один прогон:</p><ol>
<li><strong>Чтение.</strong> Загрузите снимок <code translate="no">memory_events</code> с момента последнего запуска, а также текущую версию вики в DataFrames. Задание работает с фиксированной копией, поэтому активные сеансы продолжают запись.</li>
<li><strong>Кластеризация.</strong> Для каждого агента кластеризуйте векторы событий с помощью Spark MLlib (например, k-means). События, близкие к существующей вики-странице, присоединяются к теме этой страницы, а не создают новую, поэтому идентификаторы страниц остаются стабильными.</li>
<li><strong>Анализ.</strong> Оцените каждую тему по размеру, актуальности и количеству задействованных сеансов. Найдите почти дублирующиеся заметки и пары, которые близки, но противоречат друг другу, например два разных исправления одной и той же ошибки; порядок по времени и доказательства определяют, какое из них актуально.</li>
<li><strong>Запись страниц.</strong> Для каждой изменённой темы вызывайте LLM из исполнителей, чтобы написать или обновить одну страницу: что сейчас верно, как это сделать, известные сбои. Каждое утверждение ссылается на идентификаторы событий, из которых оно получено.</li>
<li><strong>Проверка.</strong> Проверяйте каждое утверждение на соответствие событиям, на которые оно ссылается, с помощью того же grep, который запустил бы агент. Утверждения без доказательств отбрасываются. Это шаг «сверки заметок с транскриптами», описанный в эссе.</li>
<li><strong>Публикация.</strong> Встройте страницы, перенесите неизменённые страницы вперёд, запишите результат как новую коллекцию <code translate="no">memory_wiki_&lt;run&gt;</code> с помощью массового импорта, проверьте количество строк и несколько известных запросов, затем переключите псевдоним. Сохраните предыдущую версию для отката. Наиболее часто используемые факты между сеансами становятся строками <code translate="no">injected</code> в рамках фиксированного бюджета (эквивалент Claude Code — первые 200 строк или 25 КБ <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Запускайте его ночью или после определённого количества новых сеансов на агента. Каждый запуск пересчитывает только агентов с новыми событиями; всё остальное копируется вперёд. Любой движок, который может читать снимок коллекции и массово импортировать новую коллекцию, подходит под ту же схему; мы используем Spark, потому что его коннектор Milvus является публичным и документированным.</p>
<p>Следите за размером того, что вы генерируете. В одной задаче Harvey из эссе Anthropic вики выросла до 1,77x от исходного корпуса, поэтому ограничьте длину страниц и отслеживайте соотношение вики к событиям для каждого агента.</p><h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Стоит ли использовать управляемый режим снов Anthropic или создать собственный?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Используйте управляемый режим снов, если вы уже запускаете управляемые агенты Claude и хотите курирование без собственного конвейера. Создавайте собственный, если вам нужна другая модель, собственный поиск или контроль над обработкой данных. Факты, которые определяют выбор, из <a href="https://platform.claude.com/docs/en/managed-agents/dreams">документации Anthropic о снах</a> по состоянию на 19 ноября 2026 года:</p>
<table>
<thead>
<tr><th>Вопрос</th><th>Управляемый режим снов (Anthropic)</th><th>Собственная реализация (например, Milvus + задание снов в Spark)</th></tr>
</thead>
<tbody>
<tr><td>Статус</td><td>Предварительный просмотр исследований; доступ по запросу</td><td>Всё, что вы выпускаете</td></tr>
<tr><td>Входные данные</td><td>Одно хранилище памяти плюс от 1 до 100 сеансов</td><td>Всё, что вы регистрируете</td></tr>
<tr><td>Выходные данные</td><td>Новое хранилище памяти; входные данные никогда не изменяются</td><td>На ваш выбор; сохраняйте старые версии для отката</td></tr>
<tr><td>Время выполнения</td><td>От минут до нескольких часов, асинхронно</td><td>Зависит от вашей задачи</td></tr>
<tr><td>Стоимость</td><td>Стандартные тарифы на токены для выбранной модели</td><td>Токены модели плюс хранение индекса и вычисления</td></tr>
<tr><td>Обработка данных</td><td>Не соответствует требованиям ZDR, кроме самостоятельно размещённых управляемых агентов; не соответствует HIPAA</td><td>Ваша инфраструктура, ваша политика</td></tr>
<tr><td>Поиск по памяти</td><td>Файловые инструменты в песочнице; векторный индекс не описан в документации</td><td>Гибридный поиск по вики, grep (ключевое слово, подстрока, JSON-фильтры) по событиям</td></tr>
</tbody>
</table>
<p>В документации также есть ссылка на рецепт из кулинарной книги по запуску собственного сна. Эти два подхода можно комбинировать: управляемый или самостоятельно запущенный сон курирует память, а Milvus сохраняет каждый слой доступным для поиска.</p><h2 id="Try-it" class="common-anchor-header">Попробуйте<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Создайте прототип полного решения на <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> в Docker или на <a href="https://cloud.zilliz.com/signup">бесплатном кластере Zilliz Cloud</a> (Zilliz Cloud — это управляемый Milvus). Milvus Lite здесь слишком ограничен: решение опирается на NGRAM-индекс и массовый импорт через Spark, для которых требуется серверное развертывание. Документацию по базе данных см. на странице <a href="https://github.com/milvus-io/milvus">Milvus на GitHub</a>; по офлайн-задаче — в <a href="https://milvus.io/docs/integrate_with_spark.md">руководстве по Spark-коннектору</a>.</p>
<h2 id="FAQ" class="common-anchor-header">Часто задаваемые вопросы<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Что такое память агента?</h3><p>Память агента — это знания, которые ИИ-агент получает в ходе своей работы и сохраняет между сессиями. В эссе Anthropic от 6 ноября 2026 года она организована в четыре уровня: доступные для поиска транскрипты, заметки памяти, которые пишет агент, структурированные представления, такие как вики, и небольшой внедряемый контекст, загружаемый в начале каждой сессии. Она исключает тонкую настройку (fine-tuning), обучение в контексте (in-context learning) и компактизацию.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Что такое dreaming в Claude?</h3><p>Dreaming — это офлайн-процесс, в котором Claude просматривает транскрипты прошлых сессий и существующее хранилище памяти, а затем создает реорганизованное хранилище: дубликаты объединяются, устаревшие или противоречивые записи заменяются, добавляются новые выводы. В Claude API это асинхронное задание, работающее с одним хранилищем памяти и 1–100 сессиями; по состоянию на ноябрь 2026 года оно доступно в режиме исследовательского предпросмотра (research preview). Исходное хранилище никогда не изменяется.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Заменяет ли память агента RAG или векторный поиск?</h3><p>Судя по собственным результатам Anthropic — нет. На корпусе документации объемом около 350 000 файлов вики после dreaming в сочетании с поиском достигла 61% оцениваемых критериев, тогда как один только поиск — 53%, а одна вики — 48%. Курируемая память сокращает объем поиска, который приходится выполнять агенту, но лучший результат достигается при сохранении поискового слоя поверх исходного материала.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Как построить память агента на Milvus?</h3><p>Используйте две коллекции. Коллекция <code translate="no">memory_events</code> с режимом append-only хранит каждый ход диалога, вызов инструмента и заметку; агенты ищут в ней точные детали методом grep, используя сопоставление по ключевым словам, подстроке и JSON-фильтры. Коллекция <code translate="no">memory_wiki</code> хранит по одной странице на тему; агенты ищут по ней с помощью гибридного поиска (dense и BM25), чтобы найти направление и связанные темы. Офлайн-задание Spark кластеризует события, создает и проверяет вики-страницы, выполняет их массовый импорт как новой версии коллекции и переключает алиас, поэтому сессии никогда не блокируются, а каждую версию можно откатить.</p>
