---
id: milvus-function-chain.md
title: >-
  Milvus Function Chain: поиск и повторное ранжирование с вашей бизнес-логикой в
  одном запросе
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  Цепочка функций Milvus 3.0 выполняет логику реранжирования — от учета
  устаревания данных до модели XGBoost — в рамках одного поискового запроса.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Предположим, кто-то ищет «темный деревянный письменный стол для небольшого офиса». Векторный поиск возвращает несколько столов, чьи фотографии и описания соответствуют запросу. Однако ближайшее совпадение может значительно выходить за бюджет покупателя или иметь достаточно плохих отзывов, чтобы заставить его колебаться.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Рисунок 2: Результаты семантического поиска по запросу «Темный деревянный стол для небольшого офиса». Лучшее семантическое совпадение стоит $7,999, и за 30 дней продано 10 единиц.</span>
  </span>
</p>
<p>Ближайшее семантическое совпадение не всегда лучший результат для бизнеса. Цена, продажи и оценки покупателей влияют на то, какой стол должен появиться первым. Та же проблема возникает в корпоративной базе знаний, где версия документа, дата последнего обновления и источник могут значить не меньше, чем семантическая релевантность.</p>
<p>Часть этих требований относится к фильтрации. Если покупатель задает максимальную цену или минимальный рейтинг, можно исключить товары за пределами этих ограничений. Ранжирование — другое дело: несколько позиций могут соответствовать условиям, а их порядок определяют такие сигналы, как предпочтение по цене, рейтинги и продажи.</p>
<p>Разработчики часто выполняли такое ранжирование в приложении. Они получают кандидатов из векторной базы данных, вычисляют признаки для каждого, вызывают модель ранжирования и изменяют порядок результатов. Если вы когда-нибудь вытягивали из Milvus гораздо больший top-K только для того, чтобы в собственном коде отсортировать его по рейтингу или дате размещения, вы знаете цену: лишняя передача данных, дополнительный сервис для сопровождения и кандидаты, которые вообще не попадают в top-K. <strong>Milvus 3.0 представляет Function Chain — механизм, который встраивает вычисление признаков, комбинирование оценок и переранжирование моделями непосредственно в поисковый запрос.</strong> Вы можете применять бизнес-ранжирование во время поиска, не поддерживая отдельный конвейер ранжирования в приложении. Он работает вместе с фильтрами в том же поисковом запросе: фильтр сужает круг кандидатов, а Function Chain определяет их порядок.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Рисунок 3: С Function Chain Milvus получает кандидатов, вычисляет бизнес-признаки, оценивает их с помощью XGBoost и возвращает переранжированные результаты — всё в одном запросе.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Перенос переранжирования в базу данных<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Когда вы запрашиваете три лучших результата, по одной лишь семантической близости первыми тремя могут быть A, B и C. С учетом атрибутов товара тройка лучших может стать E, C и A. Если приложение получает только A, B и C, у него никогда не будет возможности оценить E.</p>
<p>Выполнение логики ранжирования внутри базы данных позволяет применить эти сигналы к более широкому пулу до того, как он будет сужен до результатов, получаемых приложением. Тогда такой более подходящий товар, как E, может попасть в итоговую выборку. Приложению также нужно передавать меньше кандидатов и координировать меньше шагов.</p>
<p>Начнем с простого примера: <strong>переранжирование кандидатов путем комбинирования семантической релевантности со свежестью товара</strong>. Сырая метка времени размещения лишь фиксирует, когда товар был размещен. Она не находится на той же шкале, что и оценка сходства, и не может выразить, как быстро старые товары должны терять вес. Поэтому в примере используется <code translate="no">decay</code>, чтобы превратить метку времени размещения в оценку <code translate="no">freshness</code> в диапазоне от 0 до 1, а затем <code translate="no">num_combine</code> — чтобы задать веса: 0,8 для семантической релевантности и 0,2 для <code translate="no">freshness</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>Два вызова <code translate="no">.map()</code> выполняют разные задачи. Первый применяет экспоненциальное затухание к <code translate="no">release_epoch</code> и сохраняет результат в <code translate="no">freshness</code>. При масштабе 180 дней товар, размещенный 180 дней назад, получает оценку свежести 0,5.</p>
<p>Второй вызов <code translate="no">.map()</code> читает исходный <code translate="no">$score</code> и только что вычисленный <code translate="no">freshness</code>, вычисляет их взвешенную сумму и записывает ее обратно в <code translate="no">$score</code>. Поскольку цепочка выполняется на этапе L0, Milvus затем самостоятельно сортирует кандидатов по новому <code translate="no">$score</code>.</p>
<p><code translate="no">freshness</code> существует только внутри цепочки, поэтому заранее хранить его в коллекции не нужно. Чтобы добавить еще один сигнал ранжирования, добавьте еще один шаг <code translate="no">.map()</code> и используйте признаки, вычисленные ранее в цепочке.</p>
<p>Перед настройкой весов проверьте диапазон оценок и направление ранжирования результатов векторного поиска, особенно при использовании различных <a href="https://milvus.io/docs/metric.md">метрик расстояния</a>.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Что умеет вычислять Function Chain<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Помимо <code translate="no">decay</code> и <code translate="no">num_combine</code>, Function Chain также поддерживает округление и скоринг на основе моделей:</p>
<table>
<thead>
<tr><th>Возможность</th><th>Как использовать</th><th>Этапы</th></tr>
</thead>
<tbody>
<tr><td>Комбинирование числовых сигналов (<code translate="no">num_combine</code>)</td><td>Комбинируйте клики и продажи в оценку популярности или назначайте разные веса оценкам релевантности и качества.</td><td>L0, L1, L2</td></tr>
<tr><td>Применение затухания (<code translate="no">decay</code>)</td><td>Преобразуйте предпочтения по времени, расстоянию или цене в непрерывные оценки. Чем дальше результат от предпочтительного значения, тем ниже его оценка.</td><td>L0, L1, L2</td></tr>
<tr><td>Округление числовых значений (<code translate="no">round_decimal</code>)</td><td>Округляйте значения до того количества десятичных знаков, которое требуется для следующего вычисления.</td><td>L0, L1, L2</td></tr>
<tr><td>Скоринг с помощью XGBoost (<code translate="no">xgboost</code>)</td><td>Оценивайте кандидатов обученной моделью XGBoost по множеству структурированных признаков, улавливая зависимости, которые трудно выразить фиксированными весами.</td><td>L0</td></tr>
<tr><td>Переранжирование текста (<code translate="no">rerank_model</code>)</td><td>Используйте поддерживаемый сервис переранжирования, чтобы оценить, насколько хорошо текст каждого кандидата отвечает на запрос.</td><td>L2</td></tr>
</tbody>
</table>
<p>Затухание полезно, когда предпочтение меняется постепенно. Например, в поиске новостей старые статьи могут терять значимость шаг за шагом, а не отсекаться резко.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Рисунок 4: Экспоненциальное затухание превращает возраст товара в оценку свежести: 1,00 для только что размещенного, 0,50 через 180 дней и 0,25 через 360 дней.</span>
  </span>
</p>
<p>Тот же принцип применим к другим числовым полям, таким как расстояние и цена. Настройка опорной точки, масштаба затухания и веса формирует различные политики ранжирования. Поиск по историческим записям может быть сосредоточен на дате, важной для пользователя, а поиск свежих новостей может придавать свежести больший вес.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">От правил, написанных вручную, к переранжированию на основе моделей<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Правил, написанных вручную, часто достаточно, когда у вас немного сигналов с понятными взаимосвязями. Когда в ранжировании участвует множество признаков, взаимодействующих нелинейно, фиксированные веса с трудом отражают реальную бизнес-цель.</p>
<p>Function Chain может выполнять обученную модель XGBoost, связывая вычисление признаков со скорингом модели. В поиске электронной коммерции вы можете использовать <code translate="no">num_combine</code> для вывода популярности из кликов и продаж, использовать <code translate="no">decay</code> для оценки ценового предпочтения и свежести, а затем передать эти признаки вместе с семантической оценкой и рейтингом в XGBoost для получения новой оценки ранжирования.</p>
<p>Вы можете обучить модель XGBoost в автономном режиме, экспортировать ее в формат UBJ, зарегистрировать в Milvus как файловый ресурс и выполнить инференс на этапе L0. Модель напрямую использует признаки, вычисленные в цепочке, поэтому приложению не нужно заново собирать данные кандидатов. В статье <a href="https://milvus.io/docs/rerank-with-xgboost.md">Переранжирование с помощью XGBoost</a> шаги описаны подробно.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Рисунок 5: Function Chain превращает поля товара в признаки (ценовое соответствие, свежесть и популярность) и передает их вместе с семантической оценкой и рейтингом в модель XGBoost.</span>
  </span>
</p>
<p>Помимо XGBoost, вы можете использовать <code translate="no">rerank_model</code> для вызова поддерживаемой модели или сервиса переранжирования текста, например cross-encoder, Voyage AI или Cohere. Эти модели читают запрос и текст каждого кандидата вместе, поэтому могут точнее определить, какой отрывок действительно отвечает на вопрос.</p>
<p>Эти два типа моделей решают разные задачи. XGBoost лучше подходит для комбинирования структурированных бизнес-признаков, а текстовые реранкеры сосредоточены на том, насколько хорошо содержание соответствует запросу. Выбирайте функции и модели, соответствующие вашей цели ранжирования.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Выбор этапа переранжирования: L0, L1 или L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Помимо выбора способа оценки кандидата, Function Chain позволяет выбрать момент оценки. Поиск в Milvus выполняется поэтапно: каждый QueryNode ищет в своих сегментах и объединяет их результаты, затем Proxy объединяет результаты всех QueryNode. Function Chain может подключаться в трех точках этого потока:</p>
<table>
<thead>
<tr><th>Этап</th><th>Где выполняется</th><th>Для чего использовать</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>В каждом сегменте, до объединения результатов сегментов узлом QueryNode</td><td>Переоценивайте кандидатов на раннем этапе, чтобы бизнес-сигналы определяли, какие из них останутся, или выполняйте скоринг с помощью XGBoost.</td></tr>
<tr><td>L1</td><td>В каждом узле QueryNode, после объединения результатов его сегментов</td><td>Изменяйте порядок или сокращайте кандидатов локально, прежде чем отправлять их выше по потоку. Требуется Milvus 3.0.1 или более поздней версии.</td></tr>
<tr><td>L2</td><td>В Proxy, после объединения результатов всех QueryNode</td><td>Применяйте итоговое ранжирование по нескольким сигналам или вызывайте внешнюю модель переранжирования.</td></tr>
</tbody>
</table><p>L0 и L1 выполняются до того, как Milvus глобально объединяет результаты, и Milvus повторно сортирует кандидатов по <code translate="no">$score</code> после каждого из них. Введение бизнес-оценки на более раннем этапе может изменить, какие кандидаты попадут в итоговый Top-K. Вспомните стол E: если его цена и рейтинг должны вывести его в тройку лучших, эти сигналы должны применяться, пока E всё ещё находится в пуле.</p>
<p>L2 выполняется после того, как Milvus объединил результаты. Он уточняет ранжирование по объединённому пулу кандидатов, который может быть больше итогового Top-K, но не может восстановить кандидатов, отсеянных на более раннем этапе. Для большинства политик ранжирования достаточно одной цепочки L2. Обращайтесь к L0 или L1, когда сигнал должен изменить, какие кандидаты выживут.</p>
<p><strong>Для правила свежести и нативного скоринга XGBoost, описанных выше, Milvus выполняет вычисления на сервере.</strong> Приложение отправляет один поисковый запрос с функциональной цепочкой и получает результаты после повторного ранжирования. <strong>Если вы используете внешний API повторного ранжирования, Milvus выполняет этот вызов от имени приложения.</strong> Приложение по-прежнему отправляет один запрос, но внешний вызов добавляет собственные сетевую задержку и стоимость инференса.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Рис. 6: Оркестрация на стороне приложения требует отдельного сервиса повторного ранжирования и дополнительного сетевого обхода. С помощью Function Chain приложение отправляет один поисковый запрос, и Milvus возвращает результаты после повторного ранжирования.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain или встроенный ранкер?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Если вы уже используете функцию повторного ранжирования Milvus, такую как Weighted, RRF, Decay, Boost или Model Ranker, она продолжит работать. Встроенный ранкер — более простой выбор, когда одна стандартная стратегия покрывает ваши потребности. Function Chain предназначен для случаев, когда ранжирование перерастает один шаг:</p>
<ul>
<li><p>Вы хотите объединить несколько сигналов последовательно, например свежесть, популярность и семантический балл.</p></li>
<li><p>Вы хотите применить бизнес-оценку или внешнюю модель повторного ранжирования после <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">объединения гибридного поиска</a> (Milvus 3.0.3 или новее).</p></li>
<li><p>Вы хотите пересчитать или сократить кандидатов на раннем этапе, на L0 или L1, или оценить их с помощью XGBoost.</p></li>
</ul>
<p>Действует несколько правил. Function Chain требует Milvus 3.0 или новее. В обычном поисковом запросе его нельзя комбинировать со встроенным ранкером, поисковым итератором или <code translate="no">order_by</code>. И в отличие от Decay Ranker, <code translate="no">fn.decay</code> возвращает только коэффициент затухания, поэтому вы комбинируете его с <code translate="no">$score</code> самостоятельно через <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Выбор между Function Chain и функциями повторного ранжирования</a> показывает, как преобразовать существующий ранкер.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Помимо поиска в электронной коммерции<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain применяется всегда, когда сигналы, выходящие за рамки семантического сходства, должны влиять на порядок результатов. В поиске по новостям и сообществам время публикации, качество контента и популярность помогают ранжировать посты.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Рис. 7: Поиск новостей, который ранжирует статьи по новизне, популярности и соответствию интересам читателя.</span>
  </span>
</p>
<p>В корпоративной базе знаний версия документа, время обновления и надёжность источника могут иметь такое же значение, как и семантическая релевантность.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Рис. 8: Поиск по базе знаний, где два руководства одинаково релевантны, и последняя версия должна быть первой.</span>
  </span>
</p>
<p>Для поиска инструментов агента ранжирование может учитывать, когда применяется каждый инструмент, его историческую успешность и стоимость вызова. Для поиска в памяти важнее, насколько запись новая и насколько тесно она связана с текущей задачей. Во всех этих сценариях поиск поставляет кандидатов, а бизнес-признаки и модели определяют итоговый порядок.</p>
<p>Вы можете напрямую сравнить ранжирование только по семантике и повторное ранжирование на основе сигналов в демо-примере поиска в электронной коммерции: <a href="https://demos.milvus.io/function-chain-rerank/">попробуйте демо Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Заключение<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Семантический поиск находит то, что релевантно. Function Chain позволяет вам решать, что будет первым, используя сигналы, которые ваш бизнес уже отслеживает, в пределах одного поискового запроса. Начните с простого правила, например свежести, переходите к XGBoost, когда сигналов становится много, и выбирайте этап в зависимости от того, должен ли сигнал определять, какие кандидаты выживут, или только как будут упорядочены итоговые результаты.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Попробуйте Function Chain на собственном поиске<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Попробуйте демо Function Chain</a>, чтобы увидеть, как бизнес-сигналы меняют ранжирование.</p></li>
<li><p>Следуйте руководству <a href="https://milvus.io/docs/get-started-with-function-chain.md">Начало работы с Function Chain</a>, чтобы создать свою первую цепочку, и обратитесь к <a href="https://milvus.io/docs/function-chain-reference.md">Справочнику Function Chain</a> для получения информации о каждом операторе и правиле этапа.</p></li>
<li><p><a href="https://milvus.io/slack">Присоединяйтесь к Slack-сообществу Milvus</a>, чтобы поделиться своим решением ранжирования и задать вопросы.</p></li>
<li><p><a href="https://milvus.io/office-hours">Запишитесь на бесплатную сессию Milvus Office Hours</a>, чтобы обсудить требования к ранжированию с нашими инженерами.</p></li>
</ul>
