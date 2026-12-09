---
id: context-engineering-guide.md
title: 'Инженерия контекста для ИИ-агентов: практическое руководство'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  Context engineering explained: how it differs from prompt engineering, why
  agent context fails, a token budget, and how to build the select step on
  Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Контекстная инженерия — это работа по определению того, какие токены LLM видит на каждом вызове: инструкции, определения инструментов, извлечённые знания, память, состояние диалога и заметки. Промпт-инженерия настраивает формулировку одной инструкции; контекстная инженерия строит систему, которая собирает, обрезает и обновляет всё вокруг неё, шаг за шагом, в рамках фиксированного бюджета токенов.</strong></p>
<p><em>Последнее обновление: ноябрь 2026 г.</em></p>
<p>Агент, работающий 50 шагов, совершает 50 вызовов модели, каждый с разным контекстом. Многие сбои агентов — это не «модель недостаточно умна», а «модели показали неправильные вещи»: 40 схем инструментов, которые ей не нужны, устаревшая ошибка с шага 3, сводка, в которой потеряно единственное важное ограничение. Это руководство охватывает, что входит в контекст агента, как он ломается, способы исправления, проработанный бюджет токенов и как построить шаг выбора на базе <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: схему, путь записи и путь чтения на каждом шаге.</p>
<p><strong>Ключевые выводы</strong></p>
<ul>
<li>Контекстная инженерия определяет <em>что видит модель</em>; промпт-инженерия определяет <em>как сформулирована одна инструкция</em>. Первая включает второе.</li>
<li>Более длинный контекст не бесплатен. Chroma измерила падение точности при росте входных данных на 18 моделях, даже на простых задачах (<a href="https://www.trychroma.com/research/context-rot">Chroma, июль 2025</a>).</li>
<li>Плохой контекст отказывает известными способами: гниение, отравление, отвлечение, путаница и конфликт. У каждого своё исправление.</li>
<li>Большинство техник сводятся к четырём действиям: выписать контекст, выбрать его обратно, сжать его или изолировать в отдельном окне.</li>
<li>Выделите каждому компоненту бюджет токенов и оставьте запас. Ретрив (инструменты, документы, память, код) — это то, как вы сохраняете динамические части небольшими.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Что такое контекстная инженерия?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Контекстная инженерия — это практика курирования полного набора токенов, которые LLM получает во время инференса, чтобы следующий шаг с большой вероятностью удался. Anthropic описывает её как стратегии «курирования и поддержания оптимального набора токенов» во время инференса (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 сентября 2025</a>).</p>
<p>Термин распространился в июне 2025 года. CEO Shopify Тоби Лютке <a href="https://x.com/tobi/status/1935533422589399127">написал</a>, что предпочитает «контекстную инженерию» промпт-инженерии, потому что она лучше называет ключевой навык: давать модели всё необходимое, чтобы задача была правдоподобно решаема. Андрей Карпати <a href="https://x.com/karpathy/status/1937902205765607626">согласился неделю спустя</a>, описав промышленные LLM-приложения как заполнение контекстного окна именно той информацией, которая нужна для следующего шага.</p>
<p>Это важнее для агентов, чем для чат-ботов, из-за цикла: агент собирает контекст при каждом вызове инструмента, и каждый результат инструмента становится входными данными для следующего вызова. Что бы вы ни впустили, накапливается.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Сравнение: промпт-инженерия настраивает один вызов (инструкция, модель, ответ); контекстная инженерия пересобирает контекст на каждом шаге цикла агента, где инструкции остаются фиксированными, инструменты, знания и память перевыбираются на каждом шаге, а каждый результат инструмента добавляется в состояние следующего шага</span>
  </span>

<em>Рисунок 1. Один промпт против контекста, пересобираемого на каждом шаге. Концептуально.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Контекстная инженерия против промпт-инженерии: в чём разница?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Промпт-инженерия оптимизирует текст инструкции. Контекстная инженерия оптимизирует весь входной набор и систему, которая его производит. Вы по-прежнему пишете хорошие промпты внутри системы с контекстной инженерией; вы просто перестаёте ожидать, что промпт несёт информацию, которую он не может вместить.</p>
<table>
<thead>
<tr><th></th><th>Промпт-инженерия</th><th>Контекстная инженерия</th></tr>
</thead>
<tbody>
<tr><td>Основной вопрос</td><td>Как мне это сформулировать?</td><td>Что модель должна видеть на этом шаге?</td></tr>
<tr><td>Единица работы</td><td>Один промпт или шаблон</td><td>Каждый вызов модели в многошаговом запуске</td></tr>
<tr><td>Основные входные данные</td><td>Инструкции, примеры, формат вывода</td><td>Инструкции + инструменты + извлечённые данные + память + история + заметки</td></tr>
<tr><td>Типичный сбой</td><td>Неоднозначная или недостаточно специфицированная инструкция</td><td>Отсутствующий факт, нерелевантные токены, устаревшее или противоречивое состояние</td></tr>
<tr><td>Инструменты, которые вы используете</td><td>Шаблоны промптов, few-shot примеры, эвалы</td><td>Ретрив, векторный поиск, суммаризаторы, хранилища памяти, субагенты, счётчики токенов, трейсы</td></tr>
<tr><td>Как вы отлаживаете</td><td>Переписать и повторно запустить промпт</td><td>Просмотреть собранный контекст в трейсе, затем исправить пайплайн, который его построил</td></tr>
</tbody>
</table>
<p>Эмпирическое правило: если задачу можно решить с помощью информации, которую можно вставить в один промпт, промпт-инженерии достаточно. Как только агенту требуются внешние знания, непрерывность между ходами или больше инструментов, чем удобно помещается, узкое место смещается к контексту.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Что входит в контекстное окно агента?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Контекстное окно агента состоит из шести частей, плюс место, зарезервированное для ответа. Некоторые части статичны и меняются редко; остальные собираются вашим кодом на каждом шаге.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Диаграмма контекстного окна агента: файлы промптов, реестр инструментов, индекс знаний, хранилище памяти, журнал сессии и хранилище заметок питают шесть расположенных друг над другом блоков в окне (инструкции, определения инструментов, извлечённые знания, память, состояние диалога, черновик) с зарезервированным местом для вывода внизу.</span>
  </span>

<em>Рисунок 2. Шесть частей контекста агента и откуда берётся каждая. Бирюзовые части обычно обслуживаются векторным индексом.</em></p>
<ol>
<li><strong>Инструкции.</strong> Системный промпт, роль, правила, формат вывода и проектные файлы, такие как <code translate="no">AGENTS.md</code> или <code translate="no">CLAUDE.md</code>. Стабильны в рамках сессии, поэтому ставьте их первыми: провайдеры, поддерживающие кэширование промптов, переиспользуют неизменный префикс.</li>
<li><strong>Определения инструментов.</strong> Имя, описание и JSON-схема для каждого вызываемого инструмента. Их легко недооценить: подключите несколько MCP-серверов, и вы сможете отправлять десятки схем при каждом вызове.</li>
<li><strong>Извлечённые знания.</strong> Документация, тикеты, фрагменты кода, строки базы данных, полученные для этого шага.</li>
<li><strong>Память.</strong> Факты и предпочтения, которые переживают сессию: что пользователь решил на прошлой неделе, какой подход уже провалился. Сторону хранения мы рассматриваем в статье <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Память агента после эссе Anthropic «Dreaming»</a>.</li>
<li><strong>Состояние диалога.</strong> Ходы пользователя, собственные сообщения агента, вызовы инструментов и их результаты. Это часть, которая растёт с каждым ходом.</li>
<li><strong>Черновик.</strong> План агента, список задач и рабочие заметки, которые в идеале хранятся как одна запись, которую агент может переписывать, а не разбросаны по всей истории.</li>
</ol>
<p>Оставшееся место предназначено для вывода модели, включая любые токены рассуждений. Никогда не планируйте заполнять окно на 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Почему длинные контексты дают сбой?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Длинные контексты дают сбой, потому что модели используют не все токены одинаково, и потому что плохие токены, попав в окно, продолжают влиять на последующие шаги. Пять поименованных видов сбоев покрывают большую часть того, что идёт не так.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Пять карточек, описывающих режимы сбоев контекста: гниение контекста (точность падает при росте входных данных), отравление, отвлечение, путаница и конфликт; на каждой — пример и исправление.</span>
  </span>

<em>Рисунок 3. Гниение контекста — общий эффект длины; остальные четыре описывают, какой именно плохой токен попал в контекст.</em></p>
<p><strong>Гниение контекста.</strong> Термин происходит из технического отчёта Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Гниение контекста: как рост входных токенов влияет на производительность LLM</em></a> (Hong, Troynikov, Huber; 14 июля 2025). На 18 моделях производительность становилась менее надёжной по мере роста длины входных данных, даже на простых задачах поиска. Отвлекающие факторы ухудшали результат, а на LongMemEval каждая модель показала более высокий результат на сфокусированном промпте объёмом около 300 токенов, чем на полном промпте объёмом около 113k токенов. Более ранний результат указывает в ту же сторону: модели лучше извлекают информацию из начала и конца длинного входного текста, чем из середины (<a href="https://arxiv.org/abs/2307.03172">Liu et al., «Потерянные в середине», 2023</a>). Для более глубокого рассмотрения причин гниения и стратегий поиска против него см. статью <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Удержание ИИ-агентов на земле: стратегии контекстной инженерии, предотвращающие гниение контекста</a>.</p>
<p>Остальные четыре названия взяты из поста Дрю Бройнига <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>Как длинные контексты дают сбой</em></a> (22 июня 2025), в котором упоминается отчёт DeepMind Gemini 2.5 как источник термина «отравление»:</p>
<ul>
<li><strong>Отравление контекста.</strong> Галлюцинация или неверный факт попадают в контекст и упоминаются снова и снова. Покемон-агент Gemini 2.5 преследовал невозможные цели после того, как в его заметки попала дезинформация о состоянии игры.</li>
<li><strong>Отвлекающий контекст.</strong> История становится такой длинной, что модель опирается на неё вместо своего обучения, повторяя прошлые действия. Бройниг ссылается на агента Gemini за пределами примерно 100k токенов (по неподтверждённым данным) и на исследование Databricks, где правильность Llama 3.1 405b начала падать около 32k токенов.</li>
<li><strong>Путаница контекста.</strong> Избыточный контент, часто слишком много инструментов, снижает качество ответов. В одном упомянутом им исследовании квантованная Llama 3.1 8b не справилась с задачей при 46 доступных инструментах и справилась при 19.</li>
<li><strong>Конфликт контекста.</strong> Части контекста противоречат друг другу, как правило, ранняя ошибочная попытка соседствует с более поздней правильной информацией. Когда исследователи из Microsoft и Salesforce разделили промпты бенчмарков на несколько ходов, производительность в среднем упала на 39% (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Относитесь к ним как к словарю отладки: откройте трейс, прочитайте точный контекст шага, на котором произошёл сбой, и назовите, какой из пяти случаев вы видите.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Техники контекстной инженерии, которые работают<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Почти каждый приём делает одно из четырёх: выносит контекст за пределы окна, возвращает его в окно, сжимает его или изолирует в отдельном окне. Эта группировка взята из материала LangChain <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>«Инженерия контекста для агентов»</em></a> (2 июля 2025 года); руководство Anthropic описывает тот же набор как компактизацию, ведение заметок, субагентов и извлечение по требованию.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Четырёхколоночная карта приёмов: запись (структурированные заметки, записи в память, выгруженные результаты инструментов, файлы правил), выбор (загрузка по требованию, извлечение знаний, инструментов, памяти и кода), сжатие (компактизация, очистка результатов инструментов, обрезка, фильтры вывода), изоляция (субагенты, песочницы, поля состояния, ограничение по тенанту), с указанием видов отказов, которые устраняет каждый приём.</span>
  </span>

<em>Рисунок 4. Приёмы, сгруппированные по их воздействию на окно контекста. Бирюзовые элементы — задачи векторной базы данных.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Извлечение и загрузка по требованию (выбор)</h3><p>Держите в контексте лёгкие ссылки: пути к файлам, идентификаторы или поисковые запросы — и загружайте содержимое только тогда, когда оно нужно агенту. Кодинг-агенты делают это с помощью <code translate="no">grep</code> и чтения файлов. Для всего, что нельзя найти по точному имени (проектный документ, в котором обсуждается «rate limiting», но нет вашего поискового термина; воспоминание трёхнедельной давности; нужный инструмент среди 200), нужен семантический поиск: создайте эмбеддинг запроса, выполните поиск по индексу и поместите несколько лучших результатов в контекст. Гибридный поиск, объединяющий плотные векторы с <a href="https://milvus.io/docs/full-text-search.md">полнотекстовым поиском BM25</a>, находит и перефразировки, и точные идентификаторы.</p>
<p>Поиск — также основное средство от путаницы. Несколько более релевантных фрагментов лучше, чем множество фрагментов.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Компактизация и суммаризация (сжатие)</h3><p>Когда история приближается к порогу, суммаризируйте её и продолжайте с получившейся сводки. Anthropic рекомендует начинать с самой лёгкой формы: очистки старых результатов инструментов, которые агент уже отработал. Компактизация приводит к потере информации, и неудачная сводка может отравить все последующие шаги; поэтому храните недавние ходы дословно, явно фиксируйте решения и открытые вопросы и проверяйте промпт суммаризатора на трассах так же, как проверяете всё остальное.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>До и после компактизации: после срабатывания триггера на 75% в окне находятся инструкции, знания, длинные дословные старые ходы и уже использованные результаты инструментов; после очистки использованных результатов инструментов и суммаризации старых ходов в нём остаются краткая сводка решений и открытых вопросов, ссылки на очищенные результаты, дословные недавние ходы и свободное место.</span>
  </span>

<em>Рисунок 5. Компактизация, начиная с самого лёгкого шага. Высоты указаны условно.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Субагенты и изоляция (изоляция)</h3><p>Поручите узкую задачу субагенту с собственным чистым окном и попросите его вернуть только сжатый результат. Anthropic сообщает, что субагенты, исследовательская работа которых стоит десятков тысяч токенов, обычно возвращают ведущему агенту от 1 000 до 2 000 токенов. Изоляция — самое надёжное решение при конфликтах: неудачные попытки остаются в окне субагента и никогда не попадают в основное окно. Плата — больший суммарный расход токенов и риск потери деталей при передаче результата.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Ведущий агент отправляет узкие задачи трём субагентам (найти в кодовой базе, прочитать проектную документацию, воспроизвести сбой); каждый исследует задачу в собственном окне, расходуя десятки тысяч токенов, и возвращает результат объёмом от 1 000 до 2 000 токенов, так что тупики никогда не попадают в окно ведущего агента.</span>
  </span>

<em>Рисунок 6. Изоляция с помощью субагентов.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Выбор инструментов через поиск (выбор)</h3><p>Вместо того чтобы при каждом вызове отправлять схемы всех инструментов, индексируйте описания инструментов и извлекайте лишь те, что соответствуют текущему запросу. В статье RAG-MCP сообщается о точности выбора инструмента 43,13% против базовых 13,62%, когда полный список инструментов находился в промпте, при этом число токенов промпта сократилось более чем вдвое (<a href="https://arxiv.org/abs/2505.03275">Gan and Sun, May 2025</a>). Объединяйте семантическое соответствие с жёсткими фильтрами: права доступа, тенант, уровень риска. На схеме ниже показано, как.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Структурированные заметки (запись)</h3><p>Пусть агент хранит свой план и рабочие заметки за пределами окна и перечитывает их по мере необходимости. Заметки переживают компактизацию, а черновик превращается в небольшую запись, которую агент переписывает, вместо бесконечно растущей стенограммы. Для памяти, которая должна жить между сессиями, записывайте устойчивые факты в хранилище с указанием происхождения (кто, когда, из какого источника), чтобы неверную заметку можно было найти и удалить. В нашей <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статье о памяти агентов</a> показана схема Milvus для этого: журнал событий с добавлением и курируемая вики, пересобираемая в автономном режиме.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Подбор приёмов под виды отказов</h3><table>
<thead>
<tr><th>Симптом в трассе</th><th>Вероятный вид отказа</th><th>Что попробовать первым</th></tr>
</thead>
<tbody>
<tr><td>Выбран неверный инструмент либо инструмент выдуман по похожему названию</td><td>Путаница</td><td>Извлекайте top-k инструментов; уточните описания инструментов</td></tr>
<tr><td>Агент повторяет действие, которое уже пробовал</td><td>Отвлечение</td><td>Очищайте использованные результаты инструментов; компактизируйте раньше</td></tr>
<tr><td>Агент приводит «факт», который взялся из его же более ранней ошибки</td><td>Отравление</td><td>Проверяйте данные перед записью заметок или памяти; начните заново с чистой сводки</td></tr>
<tr><td>Итоговый ответ смешивает раннее неверное предположение с более поздними данными</td><td>Конфликт</td><td>Отсекайте неудачные попытки; переносите исследование в субагента</td></tr>
<tr><td>Качество падает по мере удлинения сессии, без какой-то одной явной причины</td><td>Деградация</td><td>Снизьте порог компактизации; извлекайте меньше фрагментов, но лучшего качества</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Как распределять бюджет токенов по окну контекста<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Выделите каждому компоненту явный бюджет токенов, сверяйтесь с ним при каждом вызове и оставляйте запас для вывода и всплесков. Без бюджета растущие части (результаты инструментов и история) незаметно вытесняют значимые части (инструкции и извлечённые свидетельства).</p>
<p>Вот проработанный пример для окна на 128K токенов. Эти пропорции — отправная точка для корректировки по вашим собственным трассам, а не измеренные оптимумы.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Масштабированная столбчатая диаграмма окна на 128K токенов: инструкции 2K, определения инструментов 4K, извлечённые знания 24K, память 3K, состояние диалога 16K, черновик 3K, текущие результаты инструментов 20K, резерв на вывод 16K и запас 40K, с триггером компактизации на 96K.</span>
  </span>

<em>Рисунок 7. Примерный бюджет токенов, выдержанный в масштабе. Компактизация срабатывает при заполнении 75% окна.</em></p>
<table>
<thead>
<tr><th>Компонент</th><th style="text-align:right">Бюджет (токены)</th><th style="text-align:right">Доля</th><th>Как удерживается в рамках бюджета</th></tr>
</thead>
<tbody>
<tr><td>Инструкции</td><td style="text-align:right">2 000</td><td style="text-align:right">1,6%</td><td>Короткий системный промпт; детали — в файлах, загружаемых по требованию</td></tr>
<tr><td>Определения инструментов</td><td style="text-align:right">4 000</td><td style="text-align:right">3,1%</td><td>Извлекаются top-k инструментов, а не все подключённые</td></tr>
<tr><td>Извлечённые знания</td><td style="text-align:right">24 000</td><td style="text-align:right">18,8%</td><td>Гибридный поиск, 8–12 фрагментов после реранжирования</td></tr>
<tr><td>Память</td><td style="text-align:right">3 000</td><td style="text-align:right">2,3%</td><td>Фильтрация по пользователю и давности, дедупликация</td></tr>
<tr><td>Состояние диалога</td><td style="text-align:right">16 000</td><td style="text-align:right">12,5%</td><td>Скользящая сводка плюс несколько последних ходов дословно</td></tr>
<tr><td>Черновик / план</td><td style="text-align:right">3 000</td><td style="text-align:right">2,3%</td><td>Одна запись заметок, которую агент переписывает</td></tr>
<tr><td>Текущие результаты инструментов</td><td style="text-align:right">20 000</td><td style="text-align:right">15,6%</td><td>Обрезайте большие выводы; очищайте после использования</td></tr>
<tr><td>Резерв на вывод</td><td style="text-align:right">16 000</td><td style="text-align:right">12,5%</td><td><code translate="no">max_tokens</code>, включая рассуждения</td></tr>
<tr><td>Запас</td><td style="text-align:right">40 000</td><td style="text-align:right">31,3%</td><td>Поглощает всплески; компактизация срабатывает до достижения лимита</td></tr>
<tr><td><strong>Итого</strong></td><td style="text-align:right"><strong>128 000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Считайте токены счётчиком вашего провайдера и записывайте значения по компонентам вместе с каждой трассой, а не прикидывайте на глаз. Формулируйте пороги как выполнимые правила («компактизировать на 75%», «не более 12 извлечённых фрагментов»), а не как «держите контекст небольшим». Запас оставлен намеренно: с учётом деградации контекста пустые последние 30% обходятся дешевле, чем отладка того, что происходит при их заполнении. Мы ещё не публиковали измеренные значения по компонентам; записывайте свои и корректируйте распределение на их основе.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Какое место в инженерии контекста занимает векторный поиск?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Векторный поиск — это шаг «выбора» для всего, что нельзя найти по точному ключу. В агентных системах он проявляется в четырёх местах, и все они обслуживают динамические, пошаговые части бюджета выше.</p>
<table>
<thead>
<tr><th>Применение</th><th>Что индексируется</th><th>Какой фильтр обычно нужен</th><th>Примечания</th></tr>
</thead>
<tbody>
<tr><td>Поиск инструментов</td><td>Название и описание инструмента</td><td>Права доступа, уровень риска, тенант</td><td>Наибольший выигрыш, когда инструментов больше нескольких десятков</td></tr>
<tr><td>Поиск знаний</td><td>Фрагменты документов, тикетов и вики</td><td>Продукт, версия, уровень доступа</td><td>Гибрид dense + BM25 помогает находить точные идентификаторы</td></tr>
<tr><td>Поиск по памяти</td><td>Факты, решения, сводки эпизодов</td><td>ID пользователя, временной диапазон</td><td>См. <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статью о памяти агентов</a></td></tr>
<tr><td>Поиск по коду</td><td>Функции и фрагменты файлов</td><td>Репозиторий, ветка, путь</td><td>Дополняет <code translate="no">grep</code>, не заменяет его</td></tr>
</tbody>
</table>
<p>Здесь важнее «сырой» скорости два свойства. Первое — <strong>фильтруемый поиск</strong>: поиск для агентов почти всегда имеет область действия (этот пользователь, этот тенант, инструменты только для чтения), и <a href="https://milvus.io/docs/filtered-search.md">фильтруемый поиск в Milvus</a> применяет скалярные фильтры как часть векторного запроса. Для пользовательской памяти в масштабе <a href="https://milvus.io/docs/use-partition-key.md">ключ партиционирования</a> и <a href="https://milvus.io/docs/multi_tenancy.md">стратегии мультитенантности</a> хранят данные каждого тенанта отдельно. Второе — <strong>гибридный поиск</strong>: Milvus может выполнять плотный и разреженный (BM25) поиск в одном запросе и объединять их реранкером, например RRF, как описано в материале о <a href="https://milvus.io/docs/multi-vector-search.md">многовекторном гибридном поиске</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Как построить шаг отбора на Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Шаг отбора — это небольшой сервис, который запускается перед каждым вызовом модели: он решает, какие инструменты, документы и воспоминания попадут в окно, и следит за соблюдением указанного выше бюджета токенов. Ниже описан один из способов построить его, используя только Milvus в качестве хранилища. Это референсная схема, а не система, протестированная в бенчмарках.</p>
<h3 id="Architecture" class="common-anchor-header">Архитектура<button data-href="#Architecture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Архитектура контекст-ассемблера: для каждого шага агента из сообщения пользователя и текущего шага плана формируется запрос; ассемблер получает инструменты из коллекции tool_registry с фильтром по политике, знания из коллекции knowledge_chunks с помощью гибридного поиска и сопоставления ключевых слов, а воспоминания — из коллекций memory_wiki и memory_events; шаг бюджетирования удерживает каждый компонент в пределах его лимита токенов, размещает сначала стабильные части и отправляет собранный контекст модели, записывая количество токенов по каждому компоненту.</span>
  </span>

<em>Рисунок 8. Контекст-ассемблер на Milvus. Концептуальная схема.</em></p>
<p>На каждом шаге ассемблер:</p>
<ol>
<li><strong>Строит запрос</strong> на основе последнего сообщения пользователя и текущего шага плана агента, а не всей истории.</li>
<li><strong>Выбирает инструменты</strong> из <code translate="no">tool_registry</code>, отфильтрованные по политике.</li>
<li><strong>Выбирает знания</strong> из <code translate="no">knowledge_chunks</code> по смыслу и по точному идентификатору.</li>
<li><strong>Выбирает воспоминания</strong> из двух коллекций памяти, описанных в <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">«Память агента после эссе Anthropic “Dreaming”»</a>: ищите направление в вики, а детали — с помощью grep по журналу событий.</li>
<li><strong>Применяет бюджет</strong>: каждый компонент обрезается до своего лимита, стабильные части идут первыми, чтобы работало кэширование префиксов, а количество токенов по каждому компоненту записывается в трассировку.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Схема данных<button data-href="#Schema" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><code translate="no">tool_registry</code> — по одной строке на каждый вызываемый инструмент:</p>
<table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, первичный ключ</td><td>Имя сервера плюс имя инструмента, чтобы повторная регистрация сервера выполняла upsert, а не создавала дубликат</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>MCP-сервер или функциональная группа, к которой относится инструмент</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, включены анализатор и поиск по совпадению</td><td>Имя плюс описание; входные данные для BM25 и сопоставления по ключевым словам</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Эмбеддинг поля <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Создается <a href="https://milvus.io/docs/full-text-search.md">функцией BM25</a> в Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> или <code translate="no">write</code>; основной фильтр политики</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY of VARCHAR</td><td>Какие роли агента или тенанты могут видеть инструмент</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Отключить инструмент без его удаления</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Токены, которые полное определение занимает в промпте; подсчитывается один раз при регистрации</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>Полное определение инструмента, передаваемое модели</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code> — по одной строке на каждый фрагмент документации, тикетов или кода:</p>
<table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, первичный ключ</td><td>Идентификатор документа плюс позиция фрагмента</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Откуда взят фрагмент, для цитирования и повторной загрузки</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Фильтры области видимости; старые версии остаются доступными для поиска, но не попадают в результаты по умолчанию</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Кто может его видеть; фильтруется при каждом запросе</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, включены анализатор и поиск по совпадению</td><td>Фрагмент текста; входные данные для BM25 и сопоставления по ключевым словам</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>векторы</td><td>Эмбеддинг и BM25 для гибридного поиска</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>Коды ошибок, номера тикетов и имена символов, извлеченные при загрузке, для точного поиска</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Токены, которые занимает фрагмент; подсчитывается при загрузке</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Свежесть, для разрешения спорных ситуаций и проверки устаревшего содержимого</td></tr>
</tbody>
</table>
<p>Большую часть работы выполняют два поля. <strong><code translate="no">token_count</code> и <code translate="no">token_cost</code></strong> позволяют ассемблеру заполнять бюджет, складывая сохраненные числа, а не токенизируя кандидатов при каждом вызове. <strong>Поля политик</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) превращают разрешения в <a href="https://milvus.io/docs/filtered-search.md">фильтруемый поиск</a>: диагностический шаг с фильтром <code translate="no">risk == "read"</code> никогда не увидит инструмент записи, каким бы похожим ни было его описание. Для многих тенантов <a href="https://milvus.io/docs/use-partition-key.md">ключ секционирования</a> по полю тенанта и <a href="https://milvus.io/docs/multi_tenancy.md">стратегии мультитенантности</a> хранят данные каждого тенанта отдельно.</p>
<h3 id="Write-path" class="common-anchor-header">Путь записи<button data-href="#Write-path" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><strong>Инструменты</strong> записываются, когда MCP-сервер подключается или изменяется. Ассемблер встраивает имя и описание, подсчитывает токены полного определения и выполняет upsert по <code translate="no">tool_id</code>. Регистрация происходит редко, поэтому это дешево.</li>
<li><strong>Знания</strong> загружаются конвейером: разбиение на фрагменты, эмбеддинг, подсчет токенов, вставка. Большая первичная загрузка проходит быстрее как массовый импорт (<a href="https://milvus.io/docs/integrate_with_spark.md">коннектор Spark</a> записывает Parquet и импортирует его); последующие обновления — это вставки или upsert по <code translate="no">chunk_id</code>.</li>
<li><strong>Воспоминания</strong> записываются агентом в процессе работы в журнал событий, допускающий только добавление, и курируются офлайн. Эта схема подробно описана в <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статье о памяти</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Путь чтения: что происходит на каждом шаге<button data-href="#Read-path-what-happens-on-every-step" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ol>
<li><strong>Инструменты.</strong> Выполняйте <a href="https://milvus.io/docs/multi-vector-search.md">гибридный поиск</a> (плотные векторы плюс BM25, объединенные с помощью RRF) по <code translate="no">tool_registry</code> с фильтрами по <code translate="no">enabled</code>, <code translate="no">risk</code> и роли. Проходите по результатам по порядку и добавляйте инструменты, пока сумма <code translate="no">token_cost</code> остается в пределах бюджета инструментов (в примере выше — 4 000 токенов). Всегда включайте один небольшой мета-инструмент <code translate="no">search_tools</code>, чтобы агент мог запросить дополнительные инструменты, если лучшие результаты не подошли.</li>
<li><strong>Знания.</strong> Выполняйте гибридный поиск по <code translate="no">knowledge_chunks</code> с фильтрами по продукту, версии и уровню доступа. Если запрос содержит точный идентификатор (код ошибки, имя функции, номер тикета), также выполняйте поиск по точному значению, чтобы фрагмент, содержащий его, не потерялся из-за перефразирования, получившего более высокий балл. Простого <a href="https://milvus.io/docs/keyword-match.md">совпадения по ключевым словам</a> недостаточно: анализатор может разбить <code translate="no">PAY-1042</code> на <code translate="no">pay</code> и <code translate="no">1042</code> и сопоставить любой из этих токенов. Извлекайте идентификаторы в <a href="https://milvus.io/docs/array_data_type.md">поле-массив</a> <code translate="no">identifiers</code> при загрузке и фильтруйте по нему либо используйте <a href="https://milvus.io/docs/phrase-match.md">сопоставление фраз</a> или шаблон <code translate="no">LIKE</code> по тексту с NGRAM-индексом. Выполните реранжирование, затем добавляйте фрагменты, пока сумма <code translate="no">token_count</code> остается в пределах бюджета знаний.</li>
<li><strong>Воспоминания.</strong> Найдите в вики памяти подходящую тему, затем выполните grep по журналу событий в пределах событий, на которые ссылается эта страница, в рамках бюджета памяти.</li>
<li><strong>Сборка.</strong> Разместите инструкции и определения инструментов первыми, так как они меняются меньше всего, затем знания, воспоминания, состояние диалога и черновик. Записывайте количество токенов каждого компонента вместе с трассировкой.</li>
<li><strong>Компактизация при необходимости.</strong> Если общий объем превышает порог компактизации (в примере — 75% окна), сначала очистите использованные результаты инструментов, затем суммируйте более старые обращения.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Пример заполнения бюджета инструментов в 4 000 токенов: гибридный поиск ранжирует инструменты только для чтения, инструмент записи отсеивается фильтром, ассемблер добавляет сохраненные стоимости токенов в порядке ранжирования и останавливается перед инструментом, который пересек бы 4 000, отправляя шесть инструментов на общую сумму 3 850 токенов плюс мета-инструмент search_tools.</span>
  </span>

<em>Рисунок 9. Заполнение бюджета инструментов на основе сохраненных стоимостей токенов. Иллюстративные числа.</em></p>
<p>Тот же принцип применим к поиску по коду: индексируйте функции и фрагменты файлов с фильтрами по репозиторию, ветке и пути и используйте сопоставление по ключевым словам для имен символов. Для структурированного кода индексы символов и обычный <code translate="no">grep</code> по-прежнему остаются самым дешевым первым шагом; семантический поиск оправдывает себя в больших или незнакомых репозиториях. В нашем обзоре <a href="https://milvus.io/blog/claude-code-context-management-tools.md">инструментов с открытым исходным кодом для управления контекстом Claude Code</a> сравниваются оба подхода.</p>
<p><strong>Зачем вообще извлекать инструменты?</strong> При дюжине инструментов можно было бы отправлять их все. Схема окупается, когда подключенные MCP-серверы доводят число инструментов до десятков или сотен — именно отсюда берутся приведенные выше результаты путаницы. Мы еще не проводили собственный бенчмарк выбора инструментов, поэтому приведенные выше цифры RAG-MCP — лучшая публичная оценка масштаба эффекта.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Чек-лист по контекстной инженерии в продакшене<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Записывайте собранный контекст для каждого вызова модели, с количеством токенов по каждому компоненту.</li>
<li>Каждому компоненту — свой бюджет; компактизируйте значительно ниже размера окна.</li>
<li>Размещайте стабильное содержимое первым, чтобы работало кэширование префиксов.</li>
<li>Извлекайте инструменты, документы и воспоминания на каждом шаге, с фильтрами области видимости.</li>
<li>Очищайте использованные результаты инструментов; выносите большие выходные данные за пределы окна и сохраняйте ссылку на них.</li>
<li>Проверяйте данные перед записью в заметки или память и сохраняйте их происхождение.</li>
<li>Выносите шумные исследования в под-агентов.</li>
<li>Классифицируйте сбой (деградация, отравление, отвлечение, путаница, конфликт) перед изменением промптов.</li>
</ol>
<p>Агентам, работающим в течение нескольких сессий, также требуется долговременная память — это проблема хранения не меньше, чем проблема контекста. <strong><a href="https://cloud.zilliz.com/signup">Создайте шаг отбора и память агента в Zilliz Cloud — бесплатный тариф</a></strong> или запустите <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> локально в Docker.</p>
<h2 id="FAQ" class="common-anchor-header">Часто задаваемые вопросы<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Что такое контекстная инженерия простыми словами?<button data-href="#What-is-context-engineering-in-simple-terms" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Контекстная инженерия — это выбор того, что видит модель ИИ при каждом вызове. Для агента это означает отбор инструкций, определений инструментов, извлечённых документов, воспоминаний, истории разговора и заметок, которые попадают в контекстное окно, и исключение всего остального. Цель — дать модели достаточно информации для успешного выполнения следующего шага, не перегружая её нерелевантными или противоречивыми токенами.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">Заменяет ли контекстная инженерия промпт-инженерию?</h3><p>Нет. Промпт-инженерия является частью контекстной инженерии. Вам по-прежнему нужны чёткие, хорошо структурированные инструкции, но в агентных системах инструкции обычно составляют лишь небольшую долю токенов. Большую часть контекста занимают определения инструментов, извлечённые данные и история, поэтому большинство проблем с качеством возникает из-за того, что отбирается и сохраняется, — а это как раз задача контекстной инженерии.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Что такое деградация контекста?</h3><p>Деградация контекста — это снижение точности LLM по мере роста длины входных данных, даже когда сама задача остаётся простой. Термин ввела компания Chroma в техническом отчёте за июль 2025 года, где протестировала 18 моделей и обнаружила, что производительность становится менее надёжной при более длинных входных данных и отвлекающем содержимом. Практический вывод: отправлять меньше, но более релевантных токенов, а не полагаться на большое контекстное окно. Мы подробнее рассматриваем эту тему в статье <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Удержание ИИ-агентов в реальности</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Насколько большим должен быть контекст моего агента?</h3><p>Определяйте размер по бюджету, а не по максимуму модели. Рабочая отправная точка — выделить явные лимиты токенов для каждого компонента (инструкции, инструменты, извлечённые знания, память, история, заметки, выходные данные) и запускать компактизацию при заполнении примерно 70–80% окна, оставляя остальное как запас. Затем измеряйте реальное количество токенов по каждому компоненту в своих трассировках и корректируйте на основе этих данных.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Как векторная база данных помогает в контекстной инженерии?</h3><p>Векторная база данных выполняет шаг «выбора» для содержимого, которое нельзя найти по точному ключу. Она извлекает несколько релевантных инструментов, фрагментов документов, фрагментов кода или воспоминаний для текущего шага, отфильтрованных по пользователю, тенанту или разрешению, так что до модели доходят только они. Это позволяет держать динамические части контекста небольшими, что решает проблемы контекстной путаницы и деградации контекста.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Следует ли использовать субагентов или компактизацию для длинных задач?</h3><p>Используйте компактизацию, когда история одного агента растёт, но работа представляет собой единый поток; она сохраняет непрерывность ценой некоторых деталей. Используйте субагентов, когда задача имеет разделяемые части, например поиск по кодовой базе или чтение множества документов, потому что каждый субагент исследует в чистом окне и возвращает лишь краткий результат. Многие агенты в продакшене используют оба подхода.</p>
