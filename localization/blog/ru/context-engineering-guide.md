---
id: context-engineering-guide.md
title: 'Инженерия контекста для ИИ-агентов: Практическое руководство'
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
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
  Контекстная инженерия: объясняем, чем она отличается от промпт-инженерии,
  почему контекст агентов не работает, токен-бюджет и как построить этап выбора
  на Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Контекстная инженерия — это работа по определению того, какие токены LLM видит при каждом вызове: инструкции, определения инструментов, извлеченные знания, память, состояние разговора и заметки. Инженерия промптов настраивает формулировку одной инструкции; контекстная инженерия строит систему, которая собирает, обрезает и обновляет всё, что ее окружает, шаг за шагом, в рамках фиксированного бюджета токенов.</strong></p>
<p><em>Последнее обновление: ноябрь 2026</em></p>
<p>Агент, который работает 50 шагов, совершает 50 вызовов модели, каждый с разным контекстом. Многие сбои агентов связаны не с тем, что «модель недостаточно умна», а с тем, что «модели показали не то»: 40 схем инструментов, которые ей не нужны, устаревшая ошибка с шага 3, сводка, потерявшая единственное важное ограничение. В этом руководстве рассматривается, что входит в контекст агента, как он дает сбои, способы исправления, проработанный бюджет токенов и как построить этап выбора на базе <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: схема, путь записи и путь чтения на каждом шаге.</p>
<p><strong>Ключевые выводы</strong></p>
<ul>
<li>Контекстная инженерия определяет <em>что видит модель</em>; инженерия промптов определяет <em>как сформулирована одна инструкция</em>. Первая включает вторую.</li>
<li>Более длинный контекст не бесплатен. Chroma зафиксировала снижение точности по мере роста входных данных на 18 моделях, даже на простых задачах (<a href="https://www.trychroma.com/research/context-rot">Chroma, июль 2025</a>).</li>
<li>Плохой контекст дает сбои известных типов: гниение, отравление, отвлечение, путаница и конфликт. У каждого типа свое исправление.</li>
<li>Большинство техник сводятся к четырем приемам: выгружать контекст, выбирать его обратно, сжимать его или изолировать в отдельном окне.</li>
<li>Выделяйте каждому компоненту бюджет токенов и оставляйте запас. Извлечение (инструменты, документы, память, код) — вот что позволяет держать динамические части небольшими.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Что такое контекстная инженерия?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Контекстная инженерия — это практика курирования полного набора токенов, которые LLM получает во время инференса, чтобы следующий шаг с высокой вероятностью оказался успешным. Anthropic описывает ее как стратегии «курирования и поддержания оптимального набора токенов» во время инференса (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 сентября 2025</a>).</p>
<p>Термин получил распространение в июне 2025 года. Генеральный директор Shopify Тоби Лютке <a href="https://x.com/tobi/status/1935533422589399127">написал</a>, что предпочитает «контекстную инженерию» инженерии промптов, потому что она точнее называет ключевой навык: дать модели всё необходимое, чтобы задача была в принципе решаема. Андрей Карпати <a href="https://x.com/karpathy/status/1937902205765607626">согласился неделей позже</a>, описав промышленные LLM-приложения как заполнение контекстного окна ровно той информацией, которая нужна для следующего шага.</p>
<p>Для агентов это важнее, чем для чат-ботов, из-за цикла: агент собирает контекст при каждом вызове инструмента, и каждый результат инструмента становится входными данными для следующего вызова. Всё, что вы пропускаете внутрь, накапливается.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Сравнение: инженерия промптов настраивает один вызов (инструкция, модель, ответ); контекстная инженерия перестраивает контекст на каждом шаге цикла агента, где инструкции остаются фиксированными, инструменты, знания и память выбираются заново на каждом шаге, а результат каждого инструмента добавляется в состояние следующего шага</span>
  </span>

<em>Рисунок 1. Один промпт против контекста, перестраиваемого на каждом шаге. Схематично.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Контекстная инженерия против инженерии промптов: в чем разница?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Инженерия промптов оптимизирует текст инструкции. Контекстная инженерия оптимизирует весь вход и систему, которая его формирует. Вы по-прежнему пишете хорошие промпты внутри системы с контекстной инженерией; вы просто перестаете ждать, что промпт будет содержать информацию, которую он не в состоянии вместить.</p><table>
<thead>
<tr><th></th><th>Инженерия промптов</th><th>Инженерия контекста</th></tr>
</thead>
<tbody>
<tr><td>Основной вопрос</td><td>Как мне это сформулировать?</td><td>Что модель должна увидеть на этом шаге?</td></tr>
<tr><td>Единица работы</td><td>Один промпт или шаблон</td><td>Каждый вызов модели в многошаговом процессе</td></tr>
<tr><td>Основные входные данные</td><td>Инструкции, примеры, формат вывода</td><td>Инструкции + инструменты + извлечённые данные + память + история + заметки</td></tr>
<tr><td>Типичный сбой</td><td>Неоднозначная или недостаточно конкретная инструкция</td><td>Отсутствующий факт, нерелевантные токены, устаревшее или противоречивое состояние</td></tr>
<tr><td>Используемые инструменты</td><td>Шаблоны промптов, примеры few-shot, эвалы</td><td>Поиск, векторный поиск, суммаризаторы, хранилища памяти, субагенты, счётчики токенов, трассировки</td></tr>
<tr><td>Как вы отлаживаете</td><td>Переписываете и запускаете промпт заново</td><td>Изучаете собранный контекст в трассировке, затем исправляете конвейер, который его построил</td></tr>
</tbody>
</table>
<p>Эмпирическое правило: если задачу можно решить с помощью информации, которую можно вставить в один промпт, достаточно инженерии промптов. Как только агенту требуются внешние знания, непрерывность между ходами или больше инструментов, чем удобно помещается, узкое место смещается к контексту.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Что попадает в контекстное окно агента?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Контекстное окно агента состоит из шести частей, плюс зарезервированное место для ответа. Некоторые из них статичны и редко меняются; остальные собираются на каждом шаге вашим кодом.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Схема контекстного окна агента: файлы промптов, реестр инструментов, индекс знаний, хранилище памяти, журнал сессии и хранилище заметок питают шесть расположенных друг над другом блоков в окне (инструкции, определения инструментов, извлечённые знания, память, состояние разговора, черновик) с зарезервированным местом для вывода внизу.</span>
  </span>

<em>Рисунок 2. Шесть частей контекста агента и откуда берётся каждая из них. Бирюзовые части обычно обслуживаются векторным индексом.</em></p>
<ol>
<li><strong>Инструкции.</strong> Системный промпт, роль, правила, формат вывода и файлы проекта, такие как <code translate="no">AGENTS.md</code> или <code translate="no">CLAUDE.md</code>. Стабильны на протяжении сессии, поэтому помещайте их первыми: провайдеры, поддерживающие кэширование промптов, повторно используют неизменённый префикс.</li>
<li><strong>Определения инструментов.</strong> Название, описание и JSON-схема для каждого вызываемого инструмента. Их легко недооценить: подключите несколько MCP-серверов — и вы будете отправлять десятки схем при каждом вызове.</li>
<li><strong>Извлечённые знания.</strong> Документация, тикеты, фрагменты кода, строки базы данных, полученные для этого шага.</li>
<li><strong>Память.</strong> Факты и предпочтения, которые переживают сессию: что пользователь решил на прошлой неделе, какой подход уже провалился. Хранение мы рассматриваем в статье <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">«Память агента после эссе Anthropic "Сновидения"»</a>.</li>
<li><strong>Состояние разговора.</strong> Реплики пользователя, собственные сообщения агента, вызовы инструментов и их результаты. Это та часть, которая растёт с каждым ходом.</li>
<li><strong>Черновик.</strong> План агента, список задач и рабочие заметки — в идеале хранящиеся как одна запись, которую он может переписывать, а не разбросанные по всей истории.</li>
</ol>
<p>Оставшееся место предназначено для вывода модели, включая токены рассуждений. Никогда не планируйте заполнять окно на 100%.</p><h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Почему длинные контексты дают сбой?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Длинные контексты дают сбой, потому что модели используют не каждый токен одинаково, и потому что плохие токены, попав в окно, продолжают влиять на последующие шаги. Пять названных режимов сбоя охватывают большинство ситуаций, когда что-то идёт не так.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Пять карточек, описывающих режимы отказа контекста: контекстная гниль (точность падает с ростом входных данных), отравление, отвлечение, путаница и столкновение — каждая с примером и исправлением.</span>
  </span>

<em>Рисунок 3. Контекстная гниль — это общий эффект длины; остальные четыре описывают, какой именно плохой токен попал в контекст.</em></p>
<p><strong>Контекстная гниль.</strong> Термин происходит из технического отчета Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Контекстная гниль: как увеличение входных токенов влияет на производительность LLM</em></a> (Hong, Troynikov, Huber; 14 июля 2025 г.). Среди 18 моделей производительность становилась менее надежной по мере роста длины входных данных, даже в простых задачах поиска. Отвлекающие факторы ухудшали ситуацию, а на LongMemEval каждая модель показала более высокий результат на сфокусированном промпте из примерно 300 токенов, чем на полном промпте из примерно 113 тысяч токенов. Более ранний результат указывает в ту же сторону: модели лучше извлекают информацию из начала и конца длинного входа, чем из середины (<a href="https://arxiv.org/abs/2307.03172">Liu et al., «Потерянные в середине», 2023</a>). Для более глубокого понимания причин гнили и стратегий поиска против неё см. <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Удержание ИИ-агентов в реальности: стратегии контекстной инженерии, предотвращающие контекстную гниль</a>.</p>
<p>Остальные четыре названия взяты из поста Дрю Бройнига <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>Как длинные контексты выходят из строя</em></a> (22 июня 2025 г.), в котором отмечается, что именно отчет DeepMind Gemini 2.5 указал на отравление:</p>
<ul>
<li><strong>Отравление контекста.</strong> Галлюцинация или неверный факт попадает в контекст и многократно цитируется. Агент Pokemon на Gemini 2.5 преследовал невозможные цели после того, как в его заметки попала дезинформация о состоянии игры.</li>
<li><strong>Отвлечение контекста.</strong> История становится настолько длинной, что модель опирается на неё вместо своего обучения, повторяя прошлые действия. Бройниг приводит пример агента Gemini за пределами примерно 100 тысяч токенов (неподтверждённый случай) и исследование Databricks, где корректность Llama 3.1 405b начинала падать около 32 тысяч токенов.</li>
<li><strong>Путаница контекста.</strong> Лишнее содержимое, часто слишком много инструментов, снижает качество ответов. В одном исследовании, на которое он ссылается, квантованная Llama 3.1 8b не справилась с задачей при наличии 46 инструментов и успешно решила её с 19.</li>
<li><strong>Столкновение контекста.</strong> Части контекста противоречат друг другу, обычно ранняя ошибочная попытка соседствует с более поздней правильной информацией. Когда исследователи из Microsoft и Salesforce разбили эталонные промпты на несколько ходов, производительность в среднем упала на 39% (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Относитесь к этим названиям как к словарю для отладки: откройте трассировку, прочитайте точный контекст шага, на котором произошёл сбой, и назовите, к какой из пяти категорий он относится.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Методы контекстной инженерии, которые работают<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Почти каждый метод делает одну из четырёх вещей: выносит контекст за пределы окна, выбирает его обратно, сжимает его или изолирует в отдельном окне. Эта группировка взята из <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Контекстная инженерия для агентов</em></a> LangChain (2 июля 2025 г.); руководство Anthropic описывает тот же набор как уплотнение, ведение заметок, субагентов и своевременный поиск.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Четырёхколоночная карта техник: запись (структурированные заметки, запись в память, выгрузка вывода инструментов, файлы правил), выбор (загрузка по требованию, поиск знаний, инструментов, памяти и кода), сжатие (компактизация, очистка результатов инструментов, обрезка, фильтры вывода), изоляция (субагенты, песочницы, поля состояния, разграничение по арендаторам), с указанием типов сбоев, которые устраняет каждая техника.</span>
  </span>

<em>Рисунок 4. Техники, сгруппированные по их воздействию на контекстное окно. Бирюзовые элементы — рабочие нагрузки векторной базы данных.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Поиск и загрузка по требованию (select)</h3><p>Держите в контексте лёгкие ссылки, например пути к файлам, идентификаторы или поисковые запросы, и загружайте содержимое только тогда, когда агенту оно нужно. Программирующие агенты делают это с помощью <code translate="no">grep</code> и чтения файлов. Для всего, что нельзя найти по точному имени (проектный документ, в котором обсуждается «ограничение скорости» без использования вашего поискового термина, память трёхнедельной давности, нужный инструмент среди 200), вам нужен семантический поиск: преобразуйте запрос в вектор, выполните поиск по индексу и поместите несколько лучших результатов в контекст. Гибридный поиск, объединяющий плотные векторы с <a href="https://milvus.io/docs/full-text-search.md">полнотекстовым поиском BM25</a>, находит как перефразировки, так и точные идентификаторы.</p>
<p>Поиск — также основное средство устранения путаницы. Меньше фрагментов, но более релевантных, — лучше, чем больше.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Компактизация и суммаризация (compress)</h3><p>Когда история приближается к пороговому значению, обобщите её и продолжайте работу на основе сводки. Anthropic рекомендует начинать с самого лёгкого варианта: очистки старых результатов инструментов, с которыми агент уже работал. Компактизация сопряжена с потерей информации, и неудачная сводка может отравить все последующие шаги, поэтому храните недавние ходы дословно, явно фиксируйте решения и открытые вопросы и тестируйте промпт суммаризатора на трассах так же, как вы тестируете всё остальное.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>До и после компактизации: при срабатывании порога 75% окно содержит инструкции, знания, длинные старые ходы дословно и уже использованные результаты инструментов; после очистки использованных результатов инструментов и суммаризации старых ходов оно содержит краткую сводку решений и открытых вопросов, ссылки на очищенные результаты, недавние ходы дословно и свободное место</span>
  </span>

<em>Рисунок 5. Компактизация: сначала самый лёгкий шаг. Высоты показаны условно.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Субагенты и изоляция (isolate)</h3><p>Передайте узкую задачу субагенту с собственным чистым окном и попросите его вернуть только сжатый результат. Anthropic сообщает, что субагенты, исследующие задачу с применением десятков тысяч токенов, обычно возвращают ведущему агенту от 1 000 до 2 000 токенов. Изоляция — самое надёжное средство от конфликтов: неудачные попытки остаются в окне субагента и никогда не попадают в основное окно. Плата за это — большее суммарное количество токенов и риск потери деталей при передаче.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Ведущий агент отправляет узкие задачи трём субагентам (найти в кодовой базе, прочитать проектные документы, воспроизвести сбой); каждый исследует в собственном окне с десятками тысяч токенов и возвращает результат объёмом от 1 000 до 2 000 токенов, поэтому тупиковые ветви никогда не попадают в окно ведущего агента</span>
  </span>

<em>Рисунок 6. Изоляция с помощью субагентов.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Выбор инструментов с помощью поиска (select)</h3><p>Вместо того чтобы отправлять схему каждого инструмента при каждом вызове, индексируйте описания инструментов и извлекайте те немногие, которые соответствуют текущему запросу. В статье RAG-MCP сообщается о точности выбора инструментов 43,13% по сравнению с базовым значением 13,62% при полном списке инструментов в подсказке, при этом токены подсказки сокращаются более чем вдвое (<a href="https://arxiv.org/abs/2505.03275">Gan and Sun, May 2025</a>). Сочетайте семантическое соответствие с жёсткими фильтрами: разрешения, арендатор, уровень риска. Ниже показано, как это сделать.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Структурированные заметки (запись)</h3><p>Позвольте агенту хранить свой план и рабочие заметки за пределами окна и перечитывать их при необходимости. Заметки переживают сжатие, а черновик становится небольшой записью, которую агент переписывает, а не постоянно растущим протоколом. Для памяти, которая должна сохраняться между сеансами, записывайте долговечные факты в хранилище с указанием происхождения (кто, когда, из какого источника), чтобы ошибочную заметку можно было найти и удалить. Наша <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статья о памяти агента</a> показывает дизайн Milvus для этого: журнал событий с добавлением и курируемая вики, перестраиваемая офлайн.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Подбор методов к сбоям</h3><table>
<thead>
<tr><th>Симптом в трассе</th><th>Вероятный режим сбоя</th><th>Что попробовать в первую очередь</th></tr>
</thead>
<tbody>
<tr><td>Выбран неверный инструмент или инструмент, галлюцинированный из-за похожего названия</td><td>Путаница</td><td>Извлеките top-k инструментов; ужесточите описания инструментов</td></tr>
<tr><td>Агент повторяет действие, которое он уже пробовал</td><td>Отвлечение</td><td>Очищайте результаты использованных инструментов; выполняйте сжатие раньше</td></tr>
<tr><td>Агент ссылается на «факт», который произошёл из его собственной более ранней ошибки</td><td>Отравление</td><td>Проверяйте перед записью заметок или памятью; перезапускайте с чистого резюме</td></tr>
<tr><td>Финальный ответ смешивает раннюю неверную догадку с более поздними доказательствами</td><td>Конфликт</td><td>Отсекайте неудачные попытки; передавайте исследование субагенту</td></tr>
<tr><td>Качество снижается по мере удлинения сеанса, без какого-либо одного плохого элемента</td><td>Деградация</td><td>Снизьте порог сжатия; извлекайте меньше, но более качественных фрагментов</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Как распределять бюджет токенов в контекстном окне<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Выделите каждому компоненту явный бюджет токенов, сверяйтесь с ним при каждом вызове и оставляйте запас для вывода и всплесков. Без бюджета растущие части (результаты инструментов и история) молча вытесняют те, которые важны (инструкции и извлечённые данные).</p>
<p>Вот проработанный пример для окна на 128K токенов. Распределения — это отправная точка для настройки по вашим собственным трассам, а не измеренные оптимумы.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Столбчатая диаграмма с накоплением в масштабе для окна на 128K токенов: инструкции 2K, определения инструментов 4K, извлечённые знания 24K, память 3K, состояние диалога 16K, черновик 3K, текущие результаты инструментов 20K, резерв вывода 16K и запас 40K, с триггером сжатия на 96K.</span>
  </span>

<em>Рисунок 7. Иллюстративный бюджет токенов, изображённый в масштабе. Сжатие срабатывает при 75% окна.</em></p><table>
<thead>
<tr><th>Компонент</th><th style="text-align:right">Бюджет (токены)</th><th style="text-align:right">Доля</th><th>Как укладывается в бюджет</th></tr>
</thead>
<tbody>
<tr><td>Инструкции</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>Короткий системный промпт; детали в файлах, загружаемых по требованию</td></tr>
<tr><td>Определения инструментов</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>Извлекаются top-k инструментов, а не все подключенные</td></tr>
<tr><td>Извлеченные знания</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>Гибридный поиск, 8–12 переранжированных фрагментов</td></tr>
<tr><td>Память</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Отфильтровано по пользователю и давности, дедуплицировано</td></tr>
<tr><td>Состояние диалога</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>Скользящее резюме плюс последние несколько реплик дословно</td></tr>
<tr><td>Черновик / план</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>Одна запись в заметках, которую агент переписывает</td></tr>
<tr><td>Текущие результаты инструментов</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>Усекать большие результаты; очищать после использования</td></tr>
<tr><td>Резерв вывода</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>, включая рассуждения</td></tr>
<tr><td>Запас</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>Поглощает всплески; компактизация срабатывает до достижения лимита</td></tr>
<tr><td><strong>Итого</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table><p>Подсчитывайте токены с помощью счётчика вашего провайдера и записывайте показатели по каждому компоненту в каждый трейс, а не оценивайте на глаз. Формулируйте пороги как enforceable-правила («сжимать при 75%», «не более 12 извлечённых чанков»), а не как «держать контекст компактным». Запас намеренно избыточен: учитывая «гниение» контекста, пустые последние 30% обходятся дешевле, чем отладка последствий его переполнения. Мы пока не публиковали измеренные показатели по компонентам; ведите собственные журналы и корректируйте распределения на их основе.</p><h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Какое место векторный поиск занимает в контекстной инженерии?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Векторный поиск — это шаг «выбора» для всего, что нельзя найти по точному ключу. В агентных системах он встречается в четырёх местах, и все они обслуживают динамические, пошаговые части бюджета, описанного выше.</p>
<table>
<thead>
<tr><th>Применение</th><th>Что индексируется</th><th>Какой фильтр обычно нужен</th><th>Примечания</th></tr>
</thead>
<tbody>
<tr><td>Поиск инструментов</td><td>Название инструмента + описание</td><td>Права доступа, уровень риска, тенант</td><td>Наибольший выигрыш достигается, когда число инструментов превышает несколько десятков</td></tr>
<tr><td>Поиск знаний</td><td>Фрагменты документов, тикетов и вики</td><td>Продукт, версия, уровень доступа</td><td>Гибридный dense + BM25 помогает с точными идентификаторами</td></tr>
<tr><td>Поиск в памяти</td><td>Факты, решения, сводки эпизодов</td><td>ID пользователя, временной диапазон</td><td>См. <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статью о памяти агентов</a></td></tr>
<tr><td>Поиск по коду</td><td>Функции и фрагменты файлов</td><td>Репозиторий, ветка, путь</td><td>Дополняет <code translate="no">grep</code>, а не заменяет его</td></tr>
</tbody>
</table>
<p>Здесь важнее сырой скорости два свойства. Во-первых, фильтруемый поиск: поиск для агентов почти всегда несёт область применения (этот пользователь, этот тенант, инструменты только для чтения), и <a href="https://milvus.io/docs/filtered-search.md">фильтруемый поиск в Milvus</a> применяет скалярные фильтры как часть векторного запроса. Для памяти в расчёте на пользователя в масштабе <a href="https://milvus.io/docs/use-partition-key.md">ключ партиции</a> и <a href="https://milvus.io/docs/multi_tenancy.md">стратегии мультитенантности</a> хранят данные каждого тенанта отдельно. Во-вторых, гибридный поиск: Milvus может выполнять плотный и разреженный (BM25) поиск в одном запросе и объединять их с помощью реранкера, такого как RRF, как описано в <a href="https://milvus.io/docs/multi-vector-search.md">мультивекторном гибридном поиске</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Как создать шаг select в Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Шаг отбора — это небольшой сервис, который выполняется перед каждым вызовом модели: он определяет, какие инструменты, документы и воспоминания попадут в окно контекста, и контролирует указанный выше бюджет токенов. Ниже показан один из способов построить его на Milvus как единственном хранилище. Это эталонная схема, а не протестированная на производительность система.</p>
<h3 id="Architecture" class="common-anchor-header">Архитектура</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Архитектура контекстного сборщика: для каждого шага агента запрос формируется из сообщения пользователя и текущего шага плана; сборщик извлекает инструменты из коллекции tool_registry с фильтром политик, знания из коллекции knowledge_chunks с помощью гибридного поиска и сопоставления по ключевым словам, а память — из коллекций memory_wiki и memory_events; шаг бюджетирования удерживает каждый компонент в пределах его лимита токенов, сначала упорядочивает стабильные части и отправляет собранный контекст модели, записывая количество токенов по каждому компоненту</span>
  </span>

<em>Рисунок 8. Контекстный сборщик на Milvus. Концептуальная схема.</em></p>
<p>На каждом шаге сборщик:</p><ol>
<li><strong>Строит запрос</strong> на основе последнего сообщения пользователя и текущего шага плана агента, а не всей истории.</li>
<li><strong>Выбирает инструменты</strong> из <code translate="no">tool_registry</code>, отфильтрованные по политике.</li>
<li><strong>Выбирает знания</strong> из <code translate="no">knowledge_chunks</code> по смыслу и по точному идентификатору.</li>
<li><strong>Выбирает память</strong> из двух коллекций памяти, описанных в <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">эссе Anthropic «Память агента после “Dreaming”»</a>: ищет направление в вики, а детали — в журнале событий.</li>
<li><strong>Применяет бюджет</strong>: каждый компонент сокращается до своего лимита, стабильные части идут первыми, чтобы работало кэширование префиксов, а количество токенов по каждому компоненту записывается в журнал вместе с трассировкой.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Схема</h3><p><code translate="no">tool_registry</code> — одна строка на каждый вызываемый инструмент:</p><table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, первичный ключ</td><td>Имя сервера плюс имя инструмента, поэтому повторная регистрация сервера выполняет upsert вместо дублирования</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Сервер MCP или функциональная группа, к которой принадлежит инструмент</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, анализатор и сопоставление включены</td><td>Имя плюс описание; входные данные для BM25 и сопоставления по ключевым словам</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Эмбеддинг описания</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Сгенерировано <a href="https://milvus.io/docs/full-text-search.md">функцией BM25</a> Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td>read или write; основной фильтр политик</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>массив VARCHAR</td><td>Какие роли агентов или тенанты могут видеть инструмент</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Отключить инструмент без удаления</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Токены, которые полное определение стоит в промпте, учитываются один раз при регистрации</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>Полное определение инструмента, передаваемое модели</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code> — одна строка на фрагмент документации, тикетов или кода:</p><table>
<thead>
<tr><th>Поле</th><th>Тип</th><th>Назначение</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, первичный ключ</td><td>Идентификатор документа плюс позиция чанка</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Откуда взят чанк, для цитирования и повторной загрузки</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Фильтры области действия; старые версии остаются доступными для поиска, но вне результатов по умолчанию</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Кто может его видеть; фильтруется при каждом запросе</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, включены анализатор и сопоставление</td><td>Чанк; входные данные для BM25 и сопоставления по ключевым словам</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>векторы</td><td>Эмбеддинг и BM25 для гибридного поиска</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>Коды ошибок, номера тикетов и имена символов, извлечённые при загрузке, для точного поиска</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Стоимость чанка в токенах, подсчитанная при загрузке</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Актуальность, для разрешения равных результатов и проверки устаревшего содержимого</td></tr>
</tbody>
</table>
<p>Основную работу выполняют два поля. <strong><code translate="no">token_count</code> и <code translate="no">token_cost</code></strong> позволяют сборщику заполнять бюджет, суммируя сохранённые числа, вместо токенизации кандидатов при каждом вызове. <strong>Поля политики</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) превращают разрешения в <a href="https://milvus.io/docs/filtered-search.md">поиск с фильтрацией</a>: диагностический шаг, который фильтрует по <code translate="no">risk == "read"</code>, никогда не видит инструмент записи, каким бы похожим ни было его описание. Для многих арендаторов <a href="https://milvus.io/docs/use-partition-key.md">ключ секционирования</a> по полю арендатора и <a href="https://milvus.io/docs/multi_tenancy.md">стратегии мультитенантности</a> позволяют изолировать данные каждого арендатора.</p>
<h3 id="Write-path" class="common-anchor-header">Путь записи</h3><ul>
<li><strong>Инструменты</strong> записываются при подключении или изменении MCP-сервера. Сборщик встраивает имя и описание, подсчитывает токены полного определения и выполняет upsert по <code translate="no">tool_id</code>. Регистрация происходит редко, поэтому это дёшево.</li>
<li><strong>Знания</strong> загружаются конвейером: чанкинг, эмбеддинг, подсчёт токенов, вставка. Большая первичная загрузка выполняется быстрее как массовый импорт (<a href="https://milvus.io/docs/integrate_with_spark.md">коннектор Spark</a> записывает Parquet и импортирует его); последующие обновления — это вставки или upsert по <code translate="no">chunk_id</code>.</li>
<li><strong>Память</strong> записывается агентом по мере работы в журнал событий только на добавление и курируется офлайн. Этот подход описан в <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">статье о памяти</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Путь чтения: что происходит на каждом шаге</h3><ol>
<li><strong>Инструменты.</strong> Выполните <a href="https://milvus.io/docs/multi-vector-search.md">гибридный поиск</a> (плотный плюс BM25, объединённые с помощью RRF) по <code translate="no">tool_registry</code>, с фильтрацией по <code translate="no">enabled</code>, <code translate="no">risk</code> и роли. Просматривайте результаты по порядку и добавляйте инструменты, пока сумма <code translate="no">token_cost</code> остаётся в пределах бюджета инструментов (4 000 токенов в примере выше). Всегда включайте один небольшой метаинструмент <code translate="no">search_tools</code>, чтобы агент мог запросить дополнительные инструменты, когда лучшие результаты не подходят.</li>
<li><strong>Знания.</strong> Выполните гибридный поиск по <code translate="no">knowledge_chunks</code>, с фильтрацией по продукту, версии и уровню доступа. Если запрос содержит точный идентификатор (код ошибки, имя функции, номер тикета), также выполните поиск по точному значению, чтобы содержащий его чанк не был потерян из-за перефразирования с более высоким баллом. Простое <a href="https://milvus.io/docs/keyword-match.md">сопоставление по ключевым словам</a> само по себе недостаточно: анализатор может разбить <code translate="no">PAY-1042</code> на <code translate="no">pay</code> и <code translate="no">1042</code> и сопоставить любой из токенов. Извлекайте идентификаторы в <a href="https://milvus.io/docs/array_data_type.md">поле-массив</a> <code translate="no">identifiers</code> при загрузке и фильтруйте по нему, либо используйте <a href="https://milvus.io/docs/phrase-match.md">поиск по фразе</a> или шаблон <code translate="no">LIKE</code> по тексту с NGRAM-индексом. Повторно ранжируйте, затем добавляйте чанки, пока сумма <code translate="no">token_count</code> остаётся в пределах бюджета знаний.</li>
<li><strong>Память.</strong> Найдите нужную тему в вики памяти, затем выполните grep по журналу событий внутри событий, на которые ссылается эта страница, в пределах бюджета памяти.</li>
<li><strong>Сборка.</strong> Сначала разместите инструкции и определения инструментов, поскольку они меняются реже всего, затем знания, память, состояние разговора и черновик. Записывайте количество токенов каждого компонента вместе с трассировкой.</li>
<li><strong>Сжатие при необходимости.</strong> Если общее значение превышает порог сжатия (75% окна в примере), сначала очистите использованные результаты инструментов, затем обобщите более старые ходы.</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Пример заполнения бюджета инструментов в 4 000 токенов: гибридный поиск ранжирует инструменты только для чтения, инструмент записи отсеивается фильтром, сборщик добавляет сохранённые стоимости токенов в порядке ранжирования и останавливается перед инструментом, который превысил бы 4 000, отправляя шесть инструментов на общую сумму 3 850 токенов плюс мета-инструмент search_tools</span>
  </span>

<em>Рисунок 9. Заполнение бюджета инструментов на основе сохранённых стоимостей токенов. Иллюстративные числа.</em></p>
<p>Тот же подход применим к поиску по коду: индексируйте функции и фрагменты файлов с фильтрами по репозиторию, ветке и пути, а для имён символов используйте сопоставление по ключевым словам. Для структурированного кода индексы символов и обычный <code translate="no">grep</code> по-прежнему остаются самым дешёвым первым шагом; семантический поиск оправдывает себя в больших или незнакомых репозиториях. Наш обзор <a href="https://milvus.io/blog/claude-code-context-management-tools.md">инструментов с открытым исходным кодом для управления контекстом Claude Code</a> сравнивает оба подхода.</p>
<p><strong>Зачем вообще извлекать инструменты?</strong> При дюжине инструментов можно отправить их все. Эта схема окупается, когда подключённые MCP-серверы доводят количество инструментов до десятков или сотен — и именно отсюда берутся приведённые выше результаты о путанице. Мы пока не проводили собственный бенчмарк выбора инструментов, поэтому приведённые выше показатели RAG-MCP — лучший публичный ориентир для оценки масштаба эффекта.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Чек-лист по контекстному инжинирингу в продакшене<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Логируйте собранный контекст для каждого вызова модели с количеством токенов по каждому компоненту.</li>
<li>Задавайте бюджет для каждого компонента; ужимайте содержимое заметно ниже размера окна.</li>
<li>Размещайте стабильное содержимое первым, чтобы работало кэширование префиксов.</li>
<li>Извлекайте инструменты, документы и воспоминания на каждом шаге с фильтрами области действия.</li>
<li>Очищайте результаты использованных инструментов; выносите крупные выходные данные за пределы окна и сохраняйте ссылку на них.</li>
<li>Проверяйте данные перед записью в заметки или память и сохраняйте происхождение (provenance).</li>
<li>Выносите шумные исследования во вспомогательные агенты.</li>
<li>Классифицируйте сбой (деградация, отравление, отвлечение, путаница, конфликт), прежде чем менять промпты.</li>
</ol>
<p>Агентам, работающим в нескольких сеансах, также требуется долговременная память — это проблема хранения не в меньшей степени, чем проблема контекста. <strong><a href="https://cloud.zilliz.com/signup">Создайте этап выбора и память агента на Zilliz Cloud — бесплатный тариф</a></strong> или запустите <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> локально в Docker.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Что такое контекстный инжиниринг простыми словами?</h3><p>Контекстный инжиниринг — это выбор того, что видит модель ИИ при каждом вызове. Для агента это означает подбор инструкций, определений инструментов, извлечённых документов, воспоминаний, истории разговора и заметок, которые попадают в контекстное окно, и исключение всего остального. Цель — дать модели достаточно информации, чтобы следующий шаг завершился успешно, не заваливая её нерелевантными или противоречащими токенами.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">Заменяет ли контекстный инжиниринг промпт-инжиниринг?</h3><p>Нет. Промпт-инжиниринг — часть контекстного инжиниринга. Чёткие, хорошо структурированные инструкции по-прежнему нужны, но в агентных системах инструкции обычно составляют небольшую долю токенов. Основную часть контекста занимают определения инструментов, извлечённые данные и история, поэтому большинство проблем с качеством возникает из-за того, что отбирается и сохраняется, — а это как раз та часть работы, которая относится к контекстному инжинирингу.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Что такое деградация контекста?</h3><p>Контекстная деградация (context rot) — это снижение точности LLM по мере роста длины входных данных, даже когда задача остаётся простой. Компания Chroma ввела этот термин в техническом отчёте за июль 2025 года, в котором протестировала 18 моделей и обнаружила, что с более длинными входами и отвлекающим контентом производительность становится менее надёжной. Практический вывод: отправлять меньше, но более релевантных токенов, а не полагаться на большое контекстное окно. Подробнее мы рассматриваем эту тему в <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">статье «Удержание ИИ-агентов в контексте»</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Каким должен быть размер контекста моего агента?</h3><p>Определяйте размер исходя из бюджета, а не из максимума модели. Рабочая отправная точка — установить явные лимиты токенов для каждого компонента (инструкции, инструменты, извлечённые знания, память, история, заметки, вывод) и запускать компактизацию при заполнении 70–80% окна, оставляя остальное про запас. Затем измеряйте фактическое количество токенов по каждому компоненту в своих трейсах и корректируйте на основе этих данных.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Как векторная база данных помогает с контекстной инженерией?</h3><p>Векторная база данных выполняет шаг «выбора» для контента, который нельзя найти по точному ключу. Она извлекает несколько релевантных инструментов, фрагментов документов, фрагментов кода или воспоминаний для текущего шага, отфильтрованных по пользователю, тенанту или правам доступа, чтобы до модели доходили только они. Это позволяет сохранять динамические части контекста небольшими, что решает проблемы контекстной путаницы и деградации.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Стоит ли использовать субагентов или компактизацию для длительных задач?</h3><p>Используйте компактизацию, когда история одного агента разрастается, но работа представляет собой единый поток действий; это сохраняет непрерывность ценой некоторой детализации. Используйте субагентов, когда задача состоит из отдельных частей, например поиска по кодовой базе или чтения множества документов, потому что каждый субагент работает в чистом окне и возвращает только краткий результат. Многие продакшен-агенты используют оба подхода.</p>
